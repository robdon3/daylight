// The iPhone app's half of Daylight, as the page sees it. The app runs this before any of the page's own scripts.
// app.js finds window.DaylightNative and uses it; on the website it is not there and app.js does what it always did.
(() => {
  'use strict';
  const port = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.daylight;
  if (!port || window.DaylightNative) return;
  const ask = (what, more) => port.postMessage({ ...(more || {}), do: what });      // a promise: the app's answer, or an Error with its reason
  document.documentElement.classList.add('native');

  // Where you are. The page keeps calling navigator.geolocation; the answers come from the iPhone, under one permission prompt in Daylight's name.
  const watchers = new Map();
  let watchSeq = 0, watchFine = false;
  const position = (p) => ({ coords: { latitude: p.lat, longitude: p.lon, accuracy: p.acc, altitude: null, altitudeAccuracy: null, heading: null, speed: null }, timestamp: p.at });
  const failure = (e) => { const code = +(/geo:(\d)/.exec(String(e && e.message)) || [0, 2])[1]; return { code, message: ['', 'Location is off for Daylight', 'No position', 'Timed out'][code] || '', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }; };
  const follow = () => { const fine = [...watchers.values()].some((w) => w.fine); if (watchers.size && fine === watchFine && follow.on) return; follow.on = watchers.size > 0; watchFine = fine; ask('watch', { on: follow.on, high: fine }).catch(() => {}); };
  const geolocation = {
    getCurrentPosition(ok, fail, o) {
      o = o || {};
      ask('locate', { high: !!o.enableHighAccuracy, timeout: Number.isFinite(o.timeout) ? o.timeout : 0, maxAge: Number.isFinite(o.maximumAge) ? o.maximumAge : 0 })
        .then((p) => ok(position(p)), (e) => { if (fail) fail(failure(e)); });
    },
    watchPosition(ok, fail, o) { const id = ++watchSeq; watchers.set(id, { ok, fine: !!(o && o.enableHighAccuracy) }); follow(); return id; },
    clearWatch(id) { if (watchers.delete(id)) follow(); },
  };
  try { Object.defineProperty(navigator, 'geolocation', { value: geolocation, configurable: true }); } catch (e) { /* the page falls back to typing a town */ }

  // Weather, places, news and events come from other sites. In a browser each of those sites has to allow the page to read it;
  // the app reads them itself and hands the page the answer, so the page's own fetch() of another site goes through the app.
  const pageFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    let url;
    try { url = new URL(typeof input === 'string' ? input : input.url, location.href); } catch (e) { return pageFetch(input, init); }
    if (typeof input !== 'string' || url.origin === location.origin || url.protocol !== 'https:') return pageFetch(input, init);
    init = init || {};
    const headers = {};
    try { new Headers(init.headers || {}).forEach((v, k) => { headers[k] = v; }); } catch (e) { /* none */ }
    return new Promise((resolve, reject) => {
      const stopped = () => reject(new DOMException('The request was stopped.', 'AbortError'));
      if (init.signal) { if (init.signal.aborted) return stopped(); init.signal.addEventListener('abort', stopped, { once: true }); }
      ask('fetch', { url: url.href, method: init.method || 'GET', body: typeof init.body === 'string' ? init.body : null, headers, cache: init.cache || '' }).then((r) => {
        const empty = r.status === 204 || r.status === 205 || r.status === 304;
        resolve(new Response(empty ? null : r.body, { status: r.status >= 200 && r.status <= 599 ? r.status : 502, headers: r.type ? { 'Content-Type': r.type } : {} }));
      }, () => reject(new TypeError('Load failed')));
    });
  };

  // The page is light by day and dark after sunset, whatever the phone's own setting. The app's own parts
  // (alerts, the share sheet, the keyboard) follow the page, so it is told whenever the page changes.
  let theme = '';
  const tellTheme = () => { const now = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; if (now !== theme) { theme = now; ask('theme', { theme }).catch(() => {}); } };
  new MutationObserver(tellTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const inbox = [];
  let reader = null;
  window.DaylightNative = {
    version: 3,
    ready: () => { tellTheme(); ask('ready').catch(() => {}); },                                   // the first screen is drawn: lift the launch color
    chrome: (state) => { ask('chrome', state).catch(() => {}); },                     // { tabs, covered, tab, badge }: the system tab bar over the page
    map: (what, more) => ask('map', { ...(more || {}), what }),                        // Apple's map behind the page: web/map.js is the only caller
    mapHooks: null,                                                                    // set by web/map.js: the app calls moved(), tapped() and control() on it
    place: (p) => ask('place', p),                                                     // { name, lat, lon, from }: resolves { minutes, by, look, card } from Apple Maps
    route: (r) => ask('route', r),                                                     // { lat, lon, from: [lat, lon], by: 'walk' | 'drive' }: resolves { minutes, meters, line: [lat, lon, …], steps: [{ text, meters }], notes } or { error }
    placeShow: (what) => { ask('placeshow', { what }).catch(() => {}); },              // 'look' (Look Around) or 'card' (Apple's page for the place), for the place last asked about
    sky: (s) => { ask('sky', s).catch(() => {}); },                                    // { band, up, toRise, toSet, grey, lat, lon, name }: the sky the app draws behind the header
    spotlight: (s) => { ask('spotlight', s).catch(() => {}); },                        // { items, keep }: saved places and plans, for iPhone search
    day: (d) => { ask('day', { day: JSON.stringify(d) }).catch(() => {}); },         // the day as the page has it, for Siri, Shortcuts, the widgets and Apple Intelligence (Shared/Day.swift has the shape)
    showing: (s) => { ask('showing', s).catch(() => {}); },                            // { kind: 'place' | 'event', id, title, ... } while its sheet is open; {} when it closes
    mind: () => ask('mind'),                                                           // resolves { state }: 'ready' when Apple Intelligence's on-device model can be used
    brief: () => ask('brief'),                                                         // resolves { text }: a few sentences on the day, written on the phone; rejects when there is no model
    statusBar: (style) => { ask('status', { style }).catch(() => {}); },             // 'light' or 'dark' clock and battery
    share: (title, text, url) => ask('share', { title, text, url }),                   // the iPhone share sheet
    saveFile: (name, text, type) => ask('file', { name, text, type }),                 // the share sheet with a file: Save to Files, AirDrop, Mail
    addToCalendar: (event) => ask('calendar', event),                                  // { title, start, end, allDay, location, notes, url }: resolves 'saved' or 'canceled'
    remind: (r) => ask('remind', r),                                                   // { id, title, body, at }: rejects 'denied' when notifications are off
    unremind: (id) => ask('unremind', { id }),
    reminders: () => ask('reminders'),                                                 // the ids still waiting
    haptic: (kind) => { ask('haptic', { kind: kind || 'tap' }).catch(() => {}); },    // 'tap', 'tick' or 'done'
    open: (url) => { ask('open', { url }).catch(() => {}); },
    listen: (fn) => { reader = fn; inbox.splice(0).forEach(fn); },                     // things that happen outside the page: { event: id } when a reminder is tapped
    // called by the app
    deliver: (what) => { if (reader) reader(what); else inbox.push(what); },
    moved: (lat, lon, acc, at) => { const p = position({ lat, lon, acc, at }); watchers.forEach((w) => { try { w.ok(p); } catch (e) { /* the page's own trouble */ } }); },
  };
})();
