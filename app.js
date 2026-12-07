'use strict';
/* DAYLIGHT: a companion for where you live. The places, the people and what's happening, on one map.
   One page, no account, no server of its own. Everything you save stays in this browser. */

// ------------------------------------------------------------------ what's on the map
// [id, title, color, kinds]
const GROUPS = [
  ['outdoors', 'Outdoors', '#2f9e5b', ['park', 'nature', 'garden', 'cgarden', 'playground', 'dogpark', 'viewpoint']],
  ['active', 'Sport & fitness', '#e4572e', ['sportscentre', 'fitness', 'pool', 'pitch', 'track', 'icerink', 'golf', 'bowling', 'outgym']],
  ['community', 'Community & clubs', '#8a52d9', ['community', 'club', 'nonprofit', 'support', 'worship', 'cowork']],
  ['culture', 'Arts & history', '#12909c', ['library', 'museum', 'gallery', 'theatre', 'cinema', 'arts', 'artwork', 'memorial', 'historic', 'sight', 'books']],
  ['food', 'Food & drink', '#b9770e', ['cafe', 'restaurant', 'fastfood', 'bar', 'bakery', 'icecream', 'market']],
  ['civic', 'Government & civic', '#3b7dd8', ['townhall', 'govoffice', 'court', 'police', 'fire', 'post', 'school', 'college', 'recycling']],
  ['daily', 'Everyday needs', '#6b7280', ['grocery', 'pharmacy', 'hospital', 'clinic', 'bank', 'laundry', 'hardware', 'bikeshop', 'vet', 'childcare', 'toilets', 'water']],
  ['transit', 'Getting around', '#d6457a', ['metro', 'rail', 'bus', 'bikeshare', 'carshare', 'bikefix']],
  ['travel', 'Stay & drive', '#0f766e', ['hotel', 'carrental', 'fuel', 'charging']],
];
const KIND = { park: 'Park', nature: 'Nature area', garden: 'Garden', cgarden: 'Community garden', playground: 'Playground', dogpark: 'Dog park',
  viewpoint: 'Viewpoint', sportscentre: 'Sports center', fitness: 'Gym', pool: 'Pool', pitch: 'Field or court', track: 'Track', icerink: 'Ice rink',
  golf: 'Golf', bowling: 'Bowling', outgym: 'Outdoor gym', community: 'Community center', club: 'Club', nonprofit: 'Association or nonprofit',
  support: 'Social services', worship: 'Place of worship', cowork: 'Coworking', library: 'Library', museum: 'Museum', gallery: 'Gallery',
  theatre: 'Theater', cinema: 'Cinema', arts: 'Arts or music venue', artwork: 'Public art', memorial: 'Memorial', historic: 'Historic place',
  sight: 'Sight', books: 'Bookshop', cafe: 'Cafe', restaurant: 'Restaurant', bar: 'Bar or pub', bakery: 'Bakery', icecream: 'Ice cream',
  market: 'Market', townhall: 'Government center', govoffice: 'Government office', court: 'Courthouse', police: 'Police', fire: 'Fire station',
  post: 'Post office', school: 'School', college: 'College', recycling: 'Recycling center', grocery: 'Grocery', pharmacy: 'Pharmacy',
  hospital: 'Hospital', clinic: 'Clinic', bank: 'Bank', laundry: 'Laundry', hardware: 'Hardware', bikeshop: 'Bike shop', vet: 'Vet',
  childcare: 'Childcare', toilets: 'Public toilets', water: 'Drinking water', metro: 'Metro station', rail: 'Rail station', bus: 'Bus station',
  bikeshare: 'Bikeshare dock', carshare: 'Car share', charging: 'EV charging', bikefix: 'Bike repair stand', fastfood: 'Quick bite', hotel: 'Hotel', carrental: 'Car rental', fuel: 'Gas station' };
const GROUP_OF = {};
GROUPS.forEach(([id, title, color, kinds]) => kinds.forEach((k) => { GROUP_OF[k] = { id, title, color }; }));
const NEAR_GROUPS = ['outdoors', 'active', 'community', 'culture', 'civic'];          // what "Near me" shows
const WIDE = ['park', 'nature', 'garden', 'cgarden', 'golf', 'pitch', 'track'];       // big places: you're "there" from farther off
const QUICK = [['library', 'Library'], ['park', 'Park'], ['metro', 'Metro'], ['grocery', 'Grocery'], ['pharmacy', 'Pharmacy'],
  ['toilets', 'Toilets'], ['post', 'Post office'], ['bikeshare', 'Bikeshare']];
const ECAT = { library: ['Library', '#12909c'], schools: ['Schools', '#3b7dd8'], community: ['Community', '#8a52d9'], mine: ['My plan', '#e09600'] };
// counties with a prepared data pack (places, events, guide). Anywhere else, places are read live around you.
const PACKS = [{ id: 'arlington-va', fips: '51013', st: 'VA', name: 'Arlington County', admin: 'Virginia', bbox: [38.827, -77.173, 38.935, -77.031], center: [38.8816, -77.0910] }];
const WMO = { 0: 'clear', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'fog', 51: 'light drizzle',
  53: 'drizzle', 55: 'heavy drizzle', 56: 'freezing drizzle', 57: 'freezing drizzle', 61: 'light rain', 63: 'rain',
  65: 'heavy rain', 66: 'freezing rain', 67: 'freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow',
  77: 'snow grains', 80: 'showers', 81: 'showers', 82: 'heavy showers', 85: 'snow showers', 86: 'snow showers',
  95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with hail' };
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
// live lookups outside a pack: [tag, values, kind, needs a name]
const LIVE_RULES = [
  ['amenity', 'library', 'library'], ['amenity', 'community_centre|social_centre', 'community'], ['club', '.+', 'club'],
  ['amenity', 'place_of_worship', 'worship'], ['amenity', 'social_facility', 'support'], ['office', 'association|ngo|charity|foundation', 'nonprofit'],
  ['tourism', 'museum', 'museum'], ['tourism', 'gallery', 'gallery'], ['amenity', 'theatre', 'theatre'], ['amenity', 'cinema', 'cinema'],
  ['amenity', 'arts_centre|music_venue|events_venue', 'arts'], ['tourism', 'artwork', 'artwork', 1], ['tourism', 'viewpoint', 'viewpoint'],
  ['tourism', 'attraction', 'sight', 1], ['historic', 'memorial|monument', 'memorial', 1], ['amenity', 'cafe', 'cafe'],
  ['amenity', 'restaurant', 'restaurant'], ['amenity', 'bar|pub|biergarten', 'bar'], ['shop', 'bakery', 'bakery'], ['amenity', 'ice_cream', 'icecream'], ['amenity', 'marketplace', 'market'],
  ['amenity', 'townhall', 'townhall'], ['amenity', 'courthouse', 'court'], ['office', 'government', 'govoffice', 1], ['amenity', 'police', 'police'],
  ['amenity', 'fire_station', 'fire'], ['amenity', 'post_office', 'post'], ['amenity', 'school', 'school', 1], ['amenity', 'college|university', 'college', 1],
  ['shop', 'supermarket|greengrocer', 'grocery'], ['amenity', 'pharmacy', 'pharmacy'], ['amenity', 'hospital', 'hospital'], ['amenity', 'clinic', 'clinic'],
  ['amenity', 'bank', 'bank'], ['shop', 'laundry|dry_cleaning', 'laundry'], ['shop', 'hardware|doityourself', 'hardware'], ['shop', 'bicycle', 'bikeshop'],
  ['shop', 'books', 'books'], ['amenity', 'toilets', 'toilets'], ['amenity', 'drinking_water', 'water'], ['railway', 'station', 'rail', 1],
  ['amenity', 'bicycle_rental', 'bikeshare'], ['amenity', 'bus_station', 'bus'], ['leisure', 'park', 'park', 1], ['leisure', 'nature_reserve', 'nature', 1],
  ['leisure', 'garden', 'garden', 1], ['leisure', 'playground', 'playground'], ['leisure', 'dog_park', 'dogpark'],
  ['leisure', 'sports_centre|stadium', 'sportscentre', 1], ['leisure', 'fitness_centre', 'fitness', 1], ['leisure', 'swimming_pool', 'pool', 1],
  ['leisure', 'pitch', 'pitch', 1], ['leisure', 'track', 'track', 1], ['leisure', 'ice_rink', 'icerink'], ['leisure', 'golf_course', 'golf'],
  ['amenity', 'fast_food', 'fastfood', 1], ['tourism', 'hotel|motel|guest_house|hostel', 'hotel', 1], ['amenity', 'car_rental', 'carrental', 1],
  ['amenity', 'fuel', 'fuel', 1], ['amenity', 'charging_station', 'charging'],
].map(([k, v, kind, named]) => [k, new RegExp(`^(${v})$`), kind, !!named]);
const NAMELESS = { playground: 'Playground', dogpark: 'Dog park', toilets: 'Public toilets', water: 'Drinking fountain', charging: 'EV charging' };

// ------------------------------------------------------------------ small helpers
const K_ME = 'daylight.me', K_OLD = 'daylight.state', K_WEATHER = 'daylight.weather', K_LIVE = 'daylight.live', K_PAPER = 'daylight.paper', K_BRIEF = 'daylight.brief';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
// Wide: a phone on its side, a tablet, a desktop window. Things sit side by side instead of stacked. The same test is in style.css.
const wideQ = matchMedia('(min-width: 700px), (min-width: 540px) and (orientation: landscape)');
const wide = () => wideQ.matches;
const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)');      // no gliding for people who asked for less motion
const glide = () => (calm.matches ? 'auto' : 'smooth');
const NATIVE = window.DaylightNative || null;      // the iPhone app (ios/): its own share sheet, calendar, reminders and location. Not there on the website
// The iPhone Duo's closed screen keeps the clock and battery down one side, over the page instead of over the sky: dark there by day, white everywhere else.
const edgeProbe = NATIVE ? document.body.appendChild(document.createElement('i')) : null;
if (edgeProbe) edgeProbe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;width:calc(var(--safe-l) + var(--safe-r));height:var(--safe-t)';
function statusText() {
  if (!NATIVE) return;
  const side = edgeProbe.offsetWidth > 0 && edgeProbe.offsetHeight === 0;
  const style = side && me.town && document.documentElement.dataset.theme === 'light' && $('#sky').classList.contains('compact') ? 'dark' : 'light';
  if (style !== statusText.last) NATIVE.statusBar(statusText.last = style);
}
if (NATIVE) addEventListener('resize', statusText);
const SITE = NATIVE ? 'https://robdon3.github.io/daylight/' : location.origin + location.pathname;      // links you share open the website
const HERE = NATIVE ? 'on this phone' : 'in this browser';
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;      // opened from the Home Screen: no address bar, no reload button, no back button
// An install made before version 25 draws under the status bar; iOS lays that page out shorter than the screen (style.css, --lift),
// while 100vh there is the true height. A newer install starts below the status bar and needs none of it. The safe-area inset at
// the top tells the two apart. (Not the window height: that changes with the fix itself, and a check built on it undoes itself.)
// On a cold launch the iPhone reports no inset and the short height at first, and corrects them a moment later with no resize
// event. So the probes stay in the page and are watched, and the last answer is remembered so the next launch starts out right.
let fitTop = null, fitFull = null;
const fitBegan = performance.now();
function fitScreen() {
  if (!installed) return false;
  if (!fitTop) {
    const probe = (h) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;top:0;left:0;width:1px;height:${h};visibility:hidden;pointer-events:none`; document.body.append(d); return d; };
    fitTop = probe('env(safe-area-inset-top,0px)'); fitFull = probe('100vh');
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => refit()); ro.observe(fitTop); ro.observe(fitFull); }
  }
  if (innerHeight < innerWidth) return false;      // sideways there is no status bar to judge by: leave it as it was
  const root = document.documentElement, was = root.classList.contains('installed');
  const under = fitTop.getBoundingClientRect().height > 0, full = Math.round(fitFull.getBoundingClientRect().height);
  const settled = performance.now() - fitBegan > 1500, size = `${innerWidth}x${screen.height}:`;      // counted from when this script started: over a slow connection the script itself arrives late
  let before = ''; try { before = localStorage.getItem('daylight.fit') || ''; } catch {}
  const guess = !under && !settled && before.startsWith(size) && /^\d{3,4}px$/.test(before.slice(size.length)) ? before.slice(size.length) : '';      // last launch's true height, until the phone reports its own
  if (under || settled) { try { localStorage.setItem('daylight.fit', under ? size + full + 'px' : ''); } catch {} }
  root.classList.toggle('installed', under || !!guess);
  if (guess) root.style.setProperty('--full', guess); else root.style.removeProperty('--full');
  return root.classList.contains('installed') !== was;
}
function refit() { if (fitScreen()) relayout(); }      // the map and the cards have to be told the screen grew
fitScreen();
[150, 400, 1200, 3000].forEach((ms) => setTimeout(refit, ms));
addEventListener('pageshow', () => setTimeout(refit, 60));
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(refit, 60); });
let barSaved = null;
function tintBar(color, sun) {       // the system colors an opaque status bar from the page behind the app, or (newer iOS) from #app itself, read once at launch
  document.documentElement.style.setProperty('--bar', color);
  const keep = sun ? JSON.stringify(sun) : '';      // what index.html needs to pick this color before the first paint of the next launch
  if (keep !== barSaved) { barSaved = keep; try { keep ? localStorage.setItem('daylight.bar', keep) : localStorage.removeItem('daylight.bar'); } catch {} }
  if (!installed) return;
  document.documentElement.style.background = color; document.body.style.background = color;
}
const FAKE_NOW = new URLSearchParams(location.search).get('now');   // ?now=2026-06-01T15:30 for testing
const now = () => (FAKE_NOW ? new Date(FAKE_NOW) : new Date());
const dayKey = (d = now()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clock = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const parseLocal = (s) => { const [d, t = '00:00'] = s.split('T'); const [y, m, da] = d.split('-').map(Number); const [h, mi] = t.split(':').map(Number); return new Date(y, m - 1, da, h || 0, mi || 0); };
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function readJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }      // false: storage is full or blocked
function dropKey(k) { try { localStorage.removeItem(k); } catch { /* blocked */ } }
async function fetchJSON(url, opts = {}, timeout = 12000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(timer); }
}
function km(a, b, c, d) {
  const p = Math.PI / 180;
  const h = 0.5 - Math.cos((c - a) * p) / 2 + Math.cos(a * p) * Math.cos(c * p) * (1 - Math.cos((d - b) * p)) / 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
const metersBetween = (a, b) => km(a.lat, a.lon, b.lat, b.lon) * 1000;
const farText = (m) => (m < 300 ? `${Math.max(10, Math.round(m * 3.281 / 10) * 10)} ft` : m < 16000 ? `${(m / 1609).toFixed(1)} mi` : `${Math.round(m / 1609)} mi`);
const distLabel = (p) => (pos && p && p.lat != null ? (metersBetween(pos, p) < 60 ? 'right here' : farText(metersBetween(pos, p))) : '');
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const bearing = (a, b) => {          // the compass direction from one spot to another, in degrees clockwise from north
  const r = Math.PI / 180, dl = (b.lon - a.lon) * r;
  const y = Math.sin(dl) * Math.cos(b.lat * r), x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos(dl);
  return (Math.atan2(y, x) / r + 360) % 360;
};
const COMPASS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
function wayTo(p) {                  // which way to walk; nothing when it is right here or your position is not known
  if (!pos || !p || p.lat == null || metersBetween(pos, p) < 60) return null;
  const d = bearing(pos, p);
  return { d, word: COMPASS[Math.round(d / 45) % 8] };
}
const arrowTo = (p) => { const w = wayTo(p); return w ? `<svg class="dir" viewBox="0 0 12 12" width="11" height="11" style="transform:rotate(${Math.round(w.d)}deg)" aria-hidden="true"><path d="M6 1l4 9-4-2.4L2 10z" fill="currentColor"/></svg>` : ''; };   // points the way on the map, which has north at the top
const awayText = (p) => {           // close things in minutes on foot, the rest in miles
  if (!pos || !p || p.lat == null) return '';
  const m = metersBetween(pos, p);
  return m < 60 ? 'right here' : m <= 1600 ? `${Math.max(1, Math.round(m * 1.25 / 80))} min walk` : farText(m);
};

// is it open? Reads the common shapes of OpenStreetMap opening hours; anything it cannot read is left unsaid
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hoursSeen = new Map();
function weekHours(text) {
  if (hoursSeen.has(text)) return hoursSeen.get(text);
  const s = String(text || '').trim();
  let out = null;
  if (/^24\/7$/.test(s)) out = DAYS.map(() => [[0, 1440]]);
  else if (s) {
    const week = DAYS.map(() => []), D = '(?:Mo|Tu|We|Th|Fr|Sa|Su)', T = '\\d{1,2}:\\d{2}';
    const rule = new RegExp(`^(${D}(?:\\s*[-,]\\s*${D})*)?\\s*((?:${T}\\s*-\\s*${T}\\s*,?\\s*)+|off|closed)$`, 'i');
    const parts = s.replace(/(\d|off|closed)\s*,\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)\b)/gi, '$1 & ').split(/\s*([;&])\s*/);
    let ok = true, shut = false;        // shut: the hours say, in so many words, that it is closed
    for (let i = 0; i < parts.length && ok; i += 2) {
      const part = parts[i].trim(), adds = parts[i - 1] === '&';
      if (!part || /^PH\b/i.test(part)) continue;
      const m = rule.exec(part);
      if (!m) { ok = false; break; }
      const days = new Set();
      if (!m[1]) DAYS.forEach((_, d) => days.add(d));
      else for (const bit of m[1].split(',')) {
        const [a, b] = bit.trim().split(/\s*-\s*/).map((x) => DAYS.findIndex((d) => d.toLowerCase() === x.toLowerCase()));
        if (b == null) days.add(a); else for (let d = a; ; d = (d + 1) % 7) { days.add(d); if (d === b) break; }
      }
      if (/^(off|closed)$/i.test(m[2])) shut = true;
      const spans = /^(off|closed)$/i.test(m[2]) ? [] : m[2].split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
        const [a, b] = x.split('-').map((t) => { const [h, mm] = t.trim().split(':').map(Number); return h * 60 + mm; });
        return [a, b <= a ? b + 1440 : b];
      });
      for (const d of days) week[d] = adds ? week[d].concat(spans) : spans.slice();
    }
    if (ok && (shut || week.some((d) => d.length))) out = week.map((d) => d.sort((a, b) => a[0] - b[0]));
  }
  hoursSeen.set(text, out);
  return out;
}
const hm = (m) => { m = ((m % 1440) + 1440) % 1440; if (!m) return 'midnight'; if (m === 720) return 'noon'; const h = Math.floor(m / 60); return `${h % 12 || 12}${m % 60 ? ':' + pad(m % 60) : ''} ${h < 12 ? 'AM' : 'PM'}`; };
function openState(p) {
  const week = p && p.hours ? weekHours(p.hours) : null;
  if (!week) return null;
  if (week.every((d) => d.length === 1 && d[0][0] === 0 && d[0][1] >= 1440)) return { open: true, text: 'Open 24 hours' };
  const t = now(), d = (t.getDay() + 6) % 7, m = t.getHours() * 60 + t.getMinutes();
  const late = week[(d + 6) % 7].find(([, b]) => b > 1440 && m < b - 1440);       // still open from last night
  const cur = week[d].find(([a, b]) => m >= a && m < b);
  if (cur || late) {
    const end = cur ? cur[1] : late[1] - 1440, left = end - m;
    return left <= 45 ? { open: true, soon: true, text: `Closes at ${hm(end)}` } : { open: true, text: `Open until ${hm(end)}` };
  }
  for (let i = 0; i < 8; i++) {
    const next = week[(d + i) % 7].find(([a]) => i > 0 || a > m);
    if (next) return { open: false, text: i === 0 ? `Closed until ${hm(next[0])}` : i === 1 ? `Closed until ${hm(next[0])} tomorrow` : `Closed until ${DAY_NAMES[(d + i) % 7]} ${hm(next[0])}` };
  }
  return { open: false, text: 'Closed' };
}

// ------------------------------------------------------------------ what you keep (this browser only)
function freshMe() { return { v: 1, town: null, useLocation: false, saved: {}, been: {}, notes: {}, circles: [], plans: [] }; }
let me = (() => {
  const m = readJSON(K_ME);
  if (m && m.v === 1) return { ...freshMe(), ...m };
  const n = freshMe(), old = readJSON(K_OLD);          // first run after the game: carry over your town and the places you found
  if (old && old.town) { n.town = old.town; n.useLocation = !!old.useLocation; n.carry = Object.keys(old.discovered || {}).map((k) => k.split('|')[1]); }
  return n;
})();
let saveWarned = false, saveBroken = false;
const save = () => { saveBroken = !writeJSON(K_ME, me); if (saveBroken && !saveWarned) { saveWarned = true; toast(`Could not save. Storage ${HERE} is full or blocked.`); } };
let pos = null;                         // where you are right now {lat, lon, acc}; kept in memory only
let wx = readJSON(K_WEATHER);
if (wx && Date.now() - wx.at > 3600e3) wx = null;      // an old reading is not "right now"; a fresh one is asked for at once
let tab = 'guide';                 // the app opens on the Guide: what fits right now, before the map
let pack = null, guide = null, eventsMeta = null, paperCfg = null, loadState = 'idle', loadedFor = '';
let places = [], byId = new Map(), placeByName = new Map(), events = [];
const origin = () => (!me.away && pos) || me.town || { lat: PACKS[0].center[0], lon: PACKS[0].center[1] };
function packFor(o) {              // the pack whose box holds this spot, unless this exact spot is known to be in another county (the box overlaps its neighbors)
  const p = PACKS.find((x) => o.lat > x.bbox[0] - 0.02 && o.lat < x.bbox[2] + 0.02 && o.lon > x.bbox[1] - 0.02 && o.lon < x.bbox[3] + 0.02) || null;
  return p && me.county && me.county.fips !== p.fips && me.county.key === placeKey(o) ? null : p;
}

// ------------------------------------------------------------------ the real world
function sunTimes(lat, lon, d) {   // NOAA equations. {rise:null,set:null} in polar day or night
  const doy = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 0)) / 864e5);
  const g = 2 * Math.PI / 365 * (doy - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g)
    + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const la = lat * Math.PI / 180;
  const x = Math.cos(90.833 * Math.PI / 180) / (Math.cos(la) * Math.cos(decl)) - Math.tan(la) * Math.tan(decl);
  if (x < -1 || x > 1) return { rise: null, set: null, dark: x > 1 };
  const ha = Math.acos(x) * 180 / Math.PI;
  const base = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return { rise: new Date(base + (720 - 4 * (lon + ha) - eq) * 60000), set: new Date(base + (720 - 4 * (lon - ha) - eq) * 60000) };
}
async function getWeather() {
  const o = origin(), t = Date.now();
  const key = `${o.lat.toFixed(1)},${o.lon.toFixed(1)}`;
  const w = readJSON(K_WEATHER);
  if (w && w.key === key && t - w.at < 2700e3) return w;
  try {
    const q = new URLSearchParams({ latitude: o.lat.toFixed(2), longitude: o.lon.toFixed(2),
      current: 'temperature_2m,weather_code,wind_speed_10m', temperature_unit: 'fahrenheit', wind_speed_unit: 'mph' });
    const cur = (await fetchJSON('https://api.open-meteo.com/v1/forecast?' + q, {}, 8000)).current;
    const n = { key, at: t, temp: Math.round(cur.temperature_2m), code: cur.weather_code, wind: Math.round(cur.wind_speed_10m) };
    n.text = WMO[n.code] || 'weather';
    n.rough = n.code >= 61 || n.temp < 25 || n.temp > 97 || n.wind > 30;      // rain, snow or storm (not drizzle), bitter cold, extreme heat, or a gale
    writeJSON(K_WEATHER, n);
    return n;
  } catch { return w && w.key === key && t - w.at < 6 * 3600e3 ? w : null; }
}
async function reverseName(p) {    // a name for "where I am"; coordinates rounded to about half a mile
  try {
    const j = await fetchJSON('https://nominatim.openstreetmap.org/reverse?' +
      new URLSearchParams({ format: 'jsonv2', zoom: 10, lat: p.lat.toFixed(2), lon: p.lon.toFixed(2) }), {}, 8000);
    const a = j.address || {};
    return { name: a.city || a.town || a.village || a.county || 'Your area', admin: a.state || a.country || '' };
  } catch { return { name: 'Your area', admin: '' }; }
}
function setPos(p) { pos = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy || 0 }; return pos; }
function locate(timeout = 8000, precise = false) {
  return new Promise((res) => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition((p) => res(setPos(p)), () => res(null),
      { enableHighAccuracy: precise, timeout, maximumAge: precise ? 10000 : 300000 });
  });
}
let watchId = null, watchFine = false;
function startWatch() {            // follow you while the app is open, so the map keeps up and places you reach get stamped
  if (!me.useLocation || !navigator.geolocation || document.hidden) return;
  const fine = tab === 'map';                      // the precise fix costs battery: only while the map and your dot are on screen
  if (watchId !== null && fine === watchFine) return;
  stopWatch(); watchFine = fine;
  watchId = navigator.geolocation.watchPosition((p) => { setPos(p); onMove(); }, () => {},
    { enableHighAccuracy: fine, maximumAge: fine ? 15000 : 120000, timeout: 30000 });
}
function stopWatch() { if (watchId !== null) { navigator.geolocation.clearWatch(watchId); watchId = null; } }
function onMove() {
  const got = stampNear();
  if (got.length) toast(`Been there: ${got[0].name}${got.length > 1 ? ` and ${got.length - 1} more` : ''}`);
  if (tab === 'map' && map) { moveMe(); if (got.length) drawMarkers(); }
}
function stampNear() {             // standing at a place marks it "been there"
  if (!pos || pos.acc > 100) return [];
  const got = [];
  for (const p of places) {
    if (me.been[p.id] || Math.abs(p.lat - pos.lat) > 0.002 || Math.abs(p.lon - pos.lon) > 0.003) continue;
    if (metersBetween(pos, p) <= (WIDE.includes(p.kind) ? 120 : 45) + Math.min(pos.acc, 30)) { me.been[p.id] = dayKey(); got.push(p); }
  }
  if (got.length) save();
  return got;
}

// ------------------------------------------------------------------ data: a county pack, or a live lookup around you
function setPlaces(rows) {
  places = rows.map(([kind, name, lat, lon, x = {}]) => ({ id: `${kind}:${name}@${lat.toFixed(4)},${lon.toFixed(4)}`, kind, name, lat, lon,
    addr: x.a || '', web: x.w || '', phone: x.p || '', hours: x.h || '', extra: x.x || '', g: GROUP_OF[kind] })).filter((p) => p.g);
  byId = new Map(places.map((p) => [p.id, p]));
  placeByName = new Map();
  places.forEach((p) => { const k = p.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (!placeByName.has(k)) placeByName.set(k, p); });
  if (me.carry) {                                         // places found in the game count as "been there"
    const names = new Set(me.carry);
    places.forEach((p) => { if (names.has(p.name) && !me.been[p.id]) me.been[p.id] = dayKey(); });
    delete me.carry; save();
  }
}
const withTimes = (e) => {
  const S = parseLocal(e.s);
  const E = e.e ? parseLocal(e.e) : e.ad ? addDays(S, 1) : new Date(S.getTime() + (e.mine ? 5400e3 : 3600e3));
  return { ...e, S, E: E > S ? E : new Date(S.getTime() + 3600e3), off: /(^\W*|\s[–—-]\s*)(cancel+ed|postponed)\b/i.test(e.t || '') };
};
function setEvents(rows) { events = (rows || []).map(withTimes); }
function overpass(q, timeout) {   // ask one map server; if it is slow or down, ask the next too. First good answer wins
  return new Promise((resolve, reject) => {
    let i = 0, pending = 0, won = false, timer;
    const next = () => {
      clearTimeout(timer);
      if (won || i >= OVERPASS.length) return;
      const url = OVERPASS[i++];
      pending++;
      fetchJSON(url, { method: 'POST', body: 'data=' + encodeURIComponent(q),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, timeout)
        .then((j) => { if (!Array.isArray(j.elements)) throw new Error('bad answer'); pending--; if (!won) { won = true; clearTimeout(timer); resolve(j.elements); } })
        .catch(() => { pending--; if (won) return; if (i < OVERPASS.length) next(); else if (!pending) reject(new Error("the map servers didn't answer")); });
      timer = setTimeout(next, 5000);
    };
    next();
  });
}
async function liveRows(o, fresh) {  // no pack here: read what's within about two miles from OpenStreetMap
  const c = readJSON(K_LIVE);
  if (!fresh && c && c.v === 2 && km(c.lat, c.lon, o.lat, o.lon) < 1.5 && Date.now() - c.at < 14 * 864e5) return c.rows;
  let rows = [];
  for (const reach of [3500, 12000]) {             // towns fill up within two miles; the countryside needs a wider circle
  const a = `(around:${reach},${o.lat.toFixed(3)},${o.lon.toFixed(3)})`;
  const sel = ['["leisure"~"^(park|nature_reserve|garden|playground|dog_park|sports_centre|stadium|fitness_centre|swimming_pool|pitch|track|ice_rink|golf_course)$"]',
    '["amenity"~"^(library|community_centre|social_centre|place_of_worship|social_facility|theatre|cinema|arts_centre|music_venue|events_venue|cafe|restaurant|bar|pub|biergarten|marketplace|townhall|courthouse|police|fire_station|post_office|school|college|university|pharmacy|hospital|clinic|bank|toilets|drinking_water|bicycle_rental|bus_station|fast_food|ice_cream|car_rental|fuel|charging_station)$"]',
    '["club"]', '["office"~"^(association|ngo|government|charity|foundation)$"]', '["tourism"~"^(museum|gallery|artwork|attraction|viewpoint|hotel|motel|guest_house|hostel)$"]',
    '["historic"~"^(memorial|monument)$"]["name"]', '["shop"~"^(bakery|supermarket|greengrocer|laundry|dry_cleaning|hardware|doityourself|bicycle|books)$"]',
    '["railway"="station"]'];
  let els;
  try { els = await overpass(`[out:json][timeout:25];(${sel.map((s) => `nwr${s}${a};`).join('')});out center tags 2500;`, 30000); }
  catch (e) { if (rows.length) break; throw e; }      // the wider pass failed: the few places already found are better than none
  const seen = new Set();
  rows = [];
  for (const e of els) {
    const t = e.tags || {};
    const rule = LIVE_RULES.find(([k, re]) => t[k] && re.test(t[k]));
    const lat = e.lat || (e.center && e.center.lat), lon = e.lon || (e.center && e.center.lon);
    if (!rule || !lat || t.access === 'private') continue;
    const kind = rule[2] === 'rail' && (t.station === 'subway' || t.subway === 'yes') ? 'metro' : rule[2];
    const name = t.name || (rule[3] ? '' : NAMELESS[kind] || '');
    const key = `${kind}|${name}|${lat.toFixed(3)},${lon.toFixed(3)}`;
    if (!name || seen.has(key)) continue;
    seen.add(key);
    const x = {};
    if (t['addr:street']) x.a = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ');
    if (/^https?:/.test(t.website || '')) x.w = t.website.slice(0, 120);
    if (t.phone) x.p = t.phone.slice(0, 24);
    if (t.opening_hours) x.h = t.opening_hours.slice(0, 80);      // kept short: this list is stored on the phone
    const what = [t.cuisine, t.sport, t.denomination || t.religion].filter(Boolean).join(', ').replace(/;/g, ', ').replace(/_/g, ' ').slice(0, 44);      // what it serves or is for
    if (what) x.x = what;
    rows.push([kind, name, +lat.toFixed(5), +lon.toFixed(5), x]);
  }
  if (rows.length >= 60) break;
  }
  writeJSON(K_LIVE, { v: 2, lat: o.lat, lon: o.lon, at: Date.now(), rows });
  return rows;
}
const liveKey = (o) => `live:${o.lat.toFixed(2)},${o.lon.toFixed(2)}`;
let loadJob = null, browse = null, liveSpot = null;   // browse: a spot you panned to and asked to load
let loadKey = '', loadAgain = false, loadOk = true;
function loadData(force, fresh) {  // one load at a time; picks the pack for where you are. fresh: do not settle for the saved copy
  const o = browse || origin(), p = browse ? null : packFor(o);
  const key = p ? p.id : liveKey(o);
  if (loadJob) { if (key !== loadKey) loadAgain = true; return loadJob; }      // you moved on while this was loading: load again when it ends
  if (!force && key === loadedFor && places.length) return Promise.resolve();
  loadState = 'loading'; loadKey = key;
  loadJob = (async () => {
    try {
      if (p) {
        const base = `data/${p.id}/`;
        const [pl, ev, gd, pp] = await Promise.all([fetchJSON(base + 'places.json', {}, 30000),
          fetchJSON(base + 'events.json', {}, 30000).catch(() => null), fetchJSON(base + 'guide.json', {}, 30000).catch(() => null),
          fetchJSON(base + 'paper.json', {}, 30000).catch(() => null)]);
        pack = p; guide = gd; paperCfg = pp; eventsMeta = ev ? { at: ev.at, sources: ev.sources } : null;
        setPlaces(pl.places); setEvents(ev && ev.events);
        if (!me.county || me.county.fips !== p.fips) { me.county = { fips: p.fips, name: p.name, st: p.st, state: p.admin, lat: p.center[0], lon: p.center[1], key: placeKey(o) }; save(); countyFacts(); }
      } else {
        pack = null; guide = null; paperCfg = null;
        const same = eventsMeta && eventsMeta.auto && me.county && eventsMeta.auto === me.county.fips;
        if (!same) eventsMeta = null;
        const who = browse ? null : resolveCounty().then(() => { newsrooms(); if ($('#sheet').hidden && !typingNow()) render(); printPaper().then(() => { markTabs(); }); return countyDir(); });
        let rows;
        try { rows = await liveRows(o, fresh); } finally { if (who) who.then(autoCalendars).catch(() => {}); }      // even if the map servers are down, the calendar is ours to read
        setPlaces(rows); if (!same) setEvents([]); liveSpot = { lat: o.lat, lon: o.lon };
      }
      loadedFor = key; loadState = 'ready'; liveAt = 0; loadOk = true;
    } catch (e) { loadState = places.length ? 'ready' : 'failed'; loadOk = false; }
    loadJob = null;
    if (loadAgain) { loadAgain = false; return loadData(true); }
    mapFresh = !browse; render(); refreshLive();
  })();
  return loadJob;
}

// ------------------------------------------------------------------ events and plans
const planFor = (id) => me.plans.find((p) => p.id === id);
function allEvents() {             // the public calendars plus your own plans, soonest first
  const mine = me.plans.map(withTimes);
  const ids = new Set(mine.map((e) => e.id));
  return [...mine, ...events.filter((e) => !ids.has(e.id))].sort((a, b) => a.S - b.S);
}
const findEvent = (id) => allEvents().find((e) => e.id === id);
function rangeOf(r) {
  const t = now(), d0 = startOfDay(t);
  if (r === 'today') return [t, addDays(d0, 1)];
  if (r === 'tomorrow') return [addDays(d0, 1), addDays(d0, 2)];
  if (r === 'weekend') { const wd = t.getDay(), sat = wd === 0 ? addDays(d0, -1) : addDays(d0, 6 - wd); return [wd === 0 || wd === 6 ? t : sat, addDays(sat, 2)]; }
  if (r === 'week') return [t, addDays(d0, 8)];
  return [t, addDays(d0, 400)];
}
const inRange = (e, [a, b]) => e.E > a && e.S < b;
function whenText(e, long) {
  const day = e.S.toLocaleDateString([], long ? { weekday: 'long', month: 'long', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' });
  if (e.ad) { const last = new Date(e.E.getTime() - 60000); return dayKey(last) !== dayKey(e.S) ? `${day} to ${last.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}` : `${day} · all day`; }
  return `${day} · ${clock(e.S)}${e.e ? ' – ' + clock(e.E) : ''}`;
}
const eventsAt = (p) => allEvents().filter((e) => e.E > now() && e.lat != null && Math.abs(e.lat - p.lat) < 0.0008 && Math.abs(e.lon - p.lon) < 0.001);
const catOf = (e) => (e.mine ? 'mine' : e.c);
function icsFor(e) {
  const f = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const clean = (s) => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daylight//EN', 'BEGIN:VEVENT', `UID:${e.id}@daylight`, `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(e.S)}`, `DTEND:${f(e.E)}`, `SUMMARY:${clean(e.t)}`, `LOCATION:${clean([e.v, e.a].filter(Boolean).join(', '))}`,
    `DESCRIPTION:${clean([e.d || e.n, e.u].filter(Boolean).join(' '))}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
// Reminders belong to the iPhone app: a notification on this phone an hour before (ten minutes if it is sooner than that; 9 AM for an all-day event).
// me.remind maps an event's id to the moment of its reminder.
const remindAt = (e) => { const S = e.S.getTime(), soon = Date.now() + 2 * 60000; return e.ad ? (S + 9 * 3600e3 > soon ? S + 9 * 3600e3 : 0) : S - 3600e3 > soon ? S - 3600e3 : S - 600e3 > soon ? S - 600e3 : 0; };
const reminded = (id) => !!(me.remind && me.remind[id] > Date.now());
const remindLabel = (at) => new Date(at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
function dropRemind(id) { if (NATIVE && me.remind && me.remind[id]) { delete me.remind[id]; NATIVE.unremind(id).catch(() => {}); } }
async function setRemind(e) {      // true when the phone has it scheduled
  const at = remindAt(e);
  if (!NATIVE || !at) return false;
  await NATIVE.remind({ id: e.id, title: e.t, body: `${whenText(e)}${e.v ? ' at ' + e.v : ''}`, at });
  me.remind = Object.fromEntries(Object.entries(me.remind || {}).filter(([, t]) => t > Date.now()).concat([[e.id, at]]));
  return true;
}
const b64 = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
const stopLabel = (st) => [st.at != null ? hm(st.at) : '', st.w || '', st.n].filter(Boolean).join(' · ');      // "12:30 PM · Lunch · the place"
const inviteLink = (e) => `${SITE}#m=${b64(JSON.stringify({ t: e.t, s: e.s, e: e.e || '', v: e.v || '', lat: e.lat, lon: e.lon, n: e.n || '', u: e.u || '', st: (e.stops || []).slice(0, 8).map((x) => [stopLabel(x), x.lat, x.lon]) }))}`;

// ------------------------------------------------------------------ sky
const STARS = [[22, 18], [58, 44], [96, 12], [131, 58], [170, 26], [205, 8], [238, 49], [272, 20], [301, 62], [333, 30], [362, 12], [78, 78], [318, 88], [190, 70]];
const ARC = { x0: 34, x1: 356, base: 112, h: 84 };
const arcXY = (f) => [ARC.x0 + (ARC.x1 - ARC.x0) * f, ARC.base - Math.sin(Math.PI * f) * ARC.h];
function arcPath(a, b) {
  const pts = [];
  for (let i = 0; i <= 24; i++) { const [x, y] = arcXY(a + (b - a) * i / 24); pts.push(`${x.toFixed(1)},${y.toFixed(1)}`); }
  return 'M' + pts.join('L');
}
let lightMsg = '';
function renderSky() {
  const el = $('#sky');
  if (!me.town) { el.innerHTML = ''; tintBar('#0b1026'); statusText(); return; }
  const t = now(), o = origin(), { rise, set, dark } = sunTimes(o.lat, o.lon, t);
  let f = null, phase = dark ? 'night' : 'day', msg = dark ? 'The sun does not rise here today.' : 'The sun does not set here today.', short = '';
  if (rise) {
    f = (t - rise) / (set - rise);
    const near = (d) => Math.abs(t - d) < 40 * 60000;
    phase = near(rise) ? 'dawn' : near(set) ? 'dusk' : f > 0 && f < 1 ? 'day' : 'night';
    const hm = (ms) => `${Math.floor(ms / 3600e3)}h ${pad(Math.floor(ms % 3600e3 / 60000))}m`;
    if (f < 0) { msg = `First light in ${hm(rise - t)}`; short = `sun up ${clock(rise)}`; }
    else if (f > 1) {
      const r2 = sunTimes(o.lat, o.lon, addDays(t, 1)).rise;
      msg = `The sun is down. First light ${r2 ? clock(r2) : 'tomorrow'}.`; short = `sun up ${r2 ? clock(r2) : 'tomorrow'}`;
    } else { msg = `${hm(set - t)} of light left`; short = `${hm(set - t)} of light`; }
  }
  lightMsg = msg;
  const up = f === null ? !dark : f >= 0 && f <= 1;
  const root = document.documentElement;
  root.dataset.theme = up ? 'light' : 'dark';
  root.dataset.phase = phase;
  root.dataset.wx = wx && (wx.code >= 3 || wx.rough) ? 'grey' : 'clear';
  const dayTop = root.dataset.wx === 'grey' ? '#34415b' : '#1c5088';
  const top = { night: '#0b1026', dawn: '#19234e', dusk: '#181c46', day: dayTop }[phase];      // the top of the sky as drawn, under the scrim that keeps white text readable
  $('meta[name="theme-color"]').setAttribute('content', top); tintBar(top, rise ? { r: +rise, s: +set, d: dayTop } : { c: top });
  let art = '';
  if (rise) {
    const fc = Math.min(1, Math.max(0, f)), [sx, sy] = arcXY(fc);
    if (!up) {
      art += STARS.map(([x, y]) => `<circle class="star" cx="${x}" cy="${y}" r="1.2" fill="#fff"/>`).join('');
      art += `<path d="${arcPath(0, 1)}" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="1.5" stroke-dasharray="2 6"/>`;
      art += `<g transform="translate(316 30)"><circle r="13" fill="#f3ecd2"/><circle cx="6" cy="-4" r="11.5" fill="#141a3c"/></g>`;
    } else {
      art += `<path d="${arcPath(fc, 1)}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5" stroke-dasharray="2 6"/>`;
      art += `<path d="${arcPath(0, fc)}" fill="none" stroke="#ffd766" stroke-width="3" stroke-linecap="round"/>`;
      art += `<circle class="sun-glow" cx="${sx}" cy="${sy}" r="22" fill="#ffe08a" opacity=".38"/>`;
      art += `<circle cx="${sx}" cy="${sy}" r="11" fill="#fff3c4" stroke="#ffc94a" stroke-width="3"/>`;
    }
    art += `<line x1="14" x2="376" y1="${ARC.base}" y2="${ARC.base}" stroke="rgba(255,255,255,.5)" stroke-width="1"/>`;
    art += `<text x="${ARC.x0}" y="${ARC.base + 17}" text-anchor="middle" font-size="12" fill="#fff">${clock(rise)}</text>`;
    art += `<text x="${ARC.x1}" y="${ARC.base + 17}" text-anchor="middle" font-size="12" fill="#fff">${clock(set)}</text>`;
  }
  const where = pack ? `${pack.name}, ${pack.admin}` : `${me.town.name}${me.town.admin ? ', ' + me.town.admin : ''}`;
  const full = tab === 'guide' && !wide();
  const alert = paper && paper.key === paperKey() && paper.nws && paper.nws.alerts[0];
  // the weather sits in its own slot so a narrow screen can never cut it off; the weekday is the first thing to go
  const line = alert ? esc(`⚠ ${alert.event}`) : full ? esc(t.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }))
    : `<span class="dt"><span class="wk">${esc(t.toLocaleDateString([], { weekday: 'short' }))}, </span>${esc(t.toLocaleDateString([], { month: 'short', day: 'numeric' }))}${short ? ' ·' : ''}</span>${short ? `<span class="lt">${esc(short)}</span>` : ''}`;      // two pieces: where both do not fit, the date gives way and the light stays whole (style.css, .sky-date.fit)
  const temp = wx && !full ? `<span class="sky-wx" title="${esc(wx.text)}" aria-label="${wx.temp} degrees, ${esc(wx.text)}">${wx.temp}°</span>` : '';
  el.innerHTML = `
    <div class="sky-top"><span class="wordmark">DAYLIGHT</span>
      <span class="sky-date${alert ? ' alert' : full ? '' : ' fit'}"${alert ? ' role="button" tabindex="0" data-act="tab" data-tab="paper"' : ''}>${line}</span>${temp}
      ${installed ? `<button class="gear" data-act="reload" aria-label="Reload Daylight"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg></button>` : ''}
      <button class="gear" data-act="settings" aria-label="Settings">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>
      </button></div>
    <svg class="arc" viewBox="0 0 390 134" aria-hidden="true">${art}</svg>
    <div class="sky-msg">${esc(msg)}</div>
    <div class="sky-sub">${esc(wx ? `${wx.temp}°F, ${wx.text}` : 'weather unavailable')}  ·  ${esc(where)}</div>`;
  el.classList.toggle('compact', !full);
  statusText();
  if (NATIVE && NATIVE.sky) {        // the iPhone app draws the sky itself, behind this header: it is told how tall the header is and where the sun is in its day
    const s = { band: Math.round(el.getBoundingClientRect().bottom), up, grey: root.dataset.wx === 'grey', toRise: rise ? Math.round((t - rise) / 60000) : null, toSet: rise ? Math.round((t - set) / 60000) : null,
      lat: +o.lat.toFixed(3), lon: +o.lon.toFixed(3), name: pack ? pack.name : me.town.name };
    const key = JSON.stringify(s);
    if (key !== renderSky.sent) { renderSky.sent = key; NATIVE.sky(s); }
  }
}

// ------------------------------------------------------------------ views
const PIN = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 22s-7-6.4-7-12a7 7 0 0 1 14 0c0 5.6-7 12-7 12zm0-9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/></svg>';
function viewWelcome() {
  return `<div class="welcome"><div class="pitch">
    <h1>DAYLIGHT</h1>
    <p class="tag">A companion for where you live.</p>
    <ul class="steps">
      <li>Parks, clubs, libraries and offices near you, on one map.</li>
      <li>What's happening this week, from the calendars that publish it.</li>
      <li>A plain guide to getting things done in your county.</li>
      <li>Your circles, your plans, the places you've been.</li>
    </ul></div><div class="start">
    ${/^#[mp]=/.test(location.hash) ? `<p class="fine" style="margin-bottom:10px">You were sent a ${location.hash[1] === 'm' ? 'plan' : 'place'}. Choose where you are to open it.</p>` : ''}
    <button class="primary" data-act="ob-locate">Use my location</button>
    <div class="or">or find any county, city or ZIP in the United States</div>
    <form data-form="where"><input id="pq" type="search" aria-label="County, city or ZIP code" placeholder="Loudoun County, Austin, 60614…" autocomplete="off" enterkeyhint="search"><button>Go</button></form>
    <div class="sugg" id="pres"></div>
    <div class="err" id="ob-err" role="alert"></div>
    <p class="fine">No account. What you save stays ${HERE}. Your location is used on this device to sort what's near you.</p>
  </div></div>`;
}
function eventRow(e) {
  const [label, color] = ECAT[catOf(e)] || ['Event', '#6b7280'];
  const sub = [e.v, e.r, distLabel(e)].filter(Boolean).join(' · ');
  return `<li><button class="row${e.off ? ' off' : ''}" style="--c:${color}" data-act="event" data-id="${esc(e.id)}">
    <span class="when"><b>${e.ad ? 'All day' : esc(clock(e.S))}</b>${esc(e.S.toLocaleDateString([], { weekday: 'short' }))}</span>
    <span class="main"><b>${esc(e.t)}</b><small>${esc(sub || e.who || e.g || '')}</small></span>
    <span class="tag">${esc(label)}${planFor(e.id) && !e.mine ? ' ★<span class="sr"> in my plans</span>' : ''}</span></button></li>`;
}
function placeRow(p) {
  const sub = [KIND[p.kind], p.extra || p.addr, distLabel(p)].filter(Boolean).join(' · ');
  return `<li><button class="row" style="--c:${p.g.color}" data-act="place" data-id="${esc(p.id)}">
    <span class="main"><b>${esc(p.name)}</b><small>${esc(sub)}</small></span><span class="go">›</span></button></li>`;
}
let range = 'today', ecat = 'all', eq = '', eshow = 80;
function viewEvents() {
  const q = eq.trim(), t = now();
  const list = searchIn(allEvents().filter((e) => inRange(e, rangeOf(range)) && (ecat === 'all' || catOf(e) === ecat || (ecat === 'mine' && planFor(e.id)))),
    q, (e) => `${e.t} ${e.v || ''} ${e.g || ''} ${e.who || ''}`);
  const pills = [['today', 'Today'], ['tomorrow', 'Tomorrow'], ['weekend', 'Weekend'], ['week', '7 days'], ['all', 'All']]
    .map(([k, l]) => `<button class="pill${range === k ? ' on' : ''}" data-act="range" data-k="${k}" aria-pressed="${range === k}">${l}</button>`).join('');
  const cats = [['all', 'Everything'], ['library', 'Library'], ['schools', 'Schools'], ['community', 'Community'], ['mine', 'My plans']]
    .map(([k, l]) => `<button class="pill soft${ecat === k ? ' on' : ''}" data-act="ecat" data-k="${k}" aria-pressed="${ecat === k}">${l}</button>`).join('');
  let body = '', day = '';
  for (const e of list.slice(0, eshow)) {
    const d = e.S < t ? t : e.S, k = dayKey(d);
    if (k !== day) { if (day) body += '</ul>'; day = k; body += `<h3 class="dayhead">${esc(d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }))}</h3><ul class="rows">`; }
    body += eventRow(e);
  }
  if (day) body += '</ul>';
  if (list.length > eshow) body += `<button class="ghost" data-act="more-events">Show more (${list.length - eshow} left)</button>`;
  const fipsNow = me.county && me.county.fips, narrowed = q || ecat !== 'all';
  if (!list.length) body = `<p class="empty">${loadState === 'loading' || (!pack && !eventsMeta && fipsNow && (dirDone !== fipsNow || (dir && dir.fips === fipsNow && dir.cals.length && calFailed !== fipsNow))) ? 'Loading the calendars…'
    : !eventsMeta && fipsNow && (calFailed === fipsNow || !dir || dir.fips !== fipsNow) ? `The calendars for ${esc(hereName())} could not be read just now. <button class="near" data-act="refresh">Try again</button>`
    : !eventsMeta ? (me.county ? `No event calendar is listed for ${esc(hereName())}. Your own plans show here. The Guide has links that search other event sites.` : me.outside ? 'Daylight covers United States counties. No calendar is listed for this place. Your own plans show here.' : 'The county for this place is not known yet. Your own plans show here.')
    : narrowed ? 'No events match. Clear the search or the category.' : range === 'all' ? 'No events are listed.' : 'No events in this period. Try a longer one.'}</p>`;
  const src = eventsMeta ? `<h2 class="sec">Where this comes from</h2>
    <p class="fine">${eventsMeta.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a> (${s.ok ? s.n : 'not reachable'}${s.liveAt ? ', live at ' + esc(clock(new Date(s.liveAt))) : ''})`).join(', ')}.
    ${eventsMeta.sources.some((s) => s.liveAt) ? 'Calendars marked live were read by your phone just now; the others were last read' : 'Last read'} ${esc(new Date(eventsMeta.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}.
    Always check the organizer's page before you go. <span class="ev" role="button" tabindex="0" data-act="refresh" style="text-decoration:underline;cursor:pointer">Refresh now</span></p>` : '';
  const cals = (guide || countyGuide()).calendars || [];
  const more = cals.length ? `<h2 class="sec">More calendars <span>open on their own sites</span></h2><ul class="rows">${cals.map(linkRow).join('')}</ul>` : '';
  return `<div class="split"><aside class="side"><button class="primary slim" data-act="meetup">Make a plan</button>
    <input class="field" style="margin-top:10px" type="search" id="eq" aria-label="Search events" placeholder="Search what's happening" value="${esc(eq)}" autocomplete="off">
    <div class="pills">${pills}</div><div class="pills">${cats}</div></aside><div class="main-col">
    <h2 class="sec">${esc(plural(list.length, 'event'))} <span>${esc({ today: 'rest of today', tomorrow: 'tomorrow', weekend: 'this weekend', week: 'next 7 days', all: 'next two months' }[range])}</span></h2>
    ${body}${src}${more}</div></div>`;
}
function linkRow(i) {
  const tel = i.u.startsWith('tel:'), app = tel || i.u.startsWith('stocks:');      // a link that another app takes: no new tab for it
  return `<li><div class="row" style="--c:${tel ? 'var(--warn)' : 'var(--line)'}">
    <a class="main" href="${esc(i.u)}"${app ? '' : ' target="_blank" rel="noopener"'} style="text-decoration:none"><b>${esc(i.t)}</b>${i.d ? `<small style="white-space:normal">${esc(i.d)}</small>` : ''}</a>
    ${i.near && places.some((p) => p.kind === i.near) ? `<button class="near" data-act="nearest" data-kind="${esc(i.near)}">Nearest</button>` : '<span class="go">›</span>'}</div></li>`;
}
// Companies listed on the New York Stock Exchange or Nasdaq whose headquarters is in this county (data/companies.json, built by tools/build_companies.py).
// Each one opens in Apple's Stocks: the iPhone app hands Apple's address to the Stocks app, and a browser on an iPhone, iPad or Mac is given the Stocks app's own link.
// In any other browser Apple's page for the symbol opens, and that page sends you on to Yahoo Finance.
let companies = null, companiesJob = null;
function loadCompanies() {
  if (companies || companiesJob) return;
  companiesJob = fetchJSON('data/companies.json', {}, 15000).then((j) => { companies = j && j.counties ? j : { counties: {} }; }, () => { companies = { counties: {} }; })
    .then(() => { companiesJob = null; if (companiesHere().length) { nativeDay(); if (tab === 'guide' && $('#sheet').hidden) render(); } });
}
const companiesHere = () => { const f = me.county ? me.county.fips : pack ? pack.fips : ''; return (companies && f && companies.counties[f]) || []; };
const STOCKS_APP = !NATIVE && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
const stockLink = (t) => STOCKS_APP ? `stocks://?symbol=${encodeURIComponent(t)}` : `https://stocks.apple.com/symbol/${encodeURIComponent(t)}`;
const STOCKS_SAY = NATIVE || STOCKS_APP ? 'in Apple’s Stocks' : 'on Apple’s Stocks page, which leads on to Yahoo Finance';
const stockRow = ([t, n]) => linkRow({ t: n, d: t, u: stockLink(t) });
// The stories in today's paper that name a place on the map, each with that place. A name counts when it is at least two words and ten letters,
// is spelled in the story exactly as on the map, and belongs to one place only (a chain with several branches says nothing about which).
function storyPlaces() {
  if (!paper || paper.key !== paperKey() || !places.length) return [];
  const key = `${paper.at}|${places.length}|${loadedFor}`;
  if (storyPlaces.key === key) return storyPlaces.hits;
  const names = new Map();
  for (const p of places) {
    if (p.name.length < 10 || !/\S\s+\S/.test(p.name)) continue;
    const had = names.get(p.name);      // the same name twice at one spot (a grocery and its pharmacy) is one place; at two spots it is a chain
    if (had === undefined) names.set(p.name, p); else if (had && (Math.abs(had.lat - p.lat) > 0.003 || Math.abs(had.lon - p.lon) > 0.004)) names.set(p.name, null);
  }
  const hits = [], letter = /[A-Za-z0-9]/;
  for (const x of paper.posts) {
    const text = `${x.t} ${x.x || ''}`.replace(/[’‘]/g, "'");
    for (const [name, p] of names) {
      if (!p) continue;
      const at = text.indexOf(name.replace(/[’‘]/g, "'"));
      if (at < 0 || letter.test(text[at - 1] || '') || letter.test(text[at + name.length] || '')) continue;
      hits.push({ x, p });
    }
  }
  storyPlaces.key = key; storyPlaces.hits = hits;
  return hits;
}
function viewGuide() {
  const today = allEvents().filter((e) => inRange(e, rangeOf('today'))).slice(0, 3);
  const quick = QUICK.filter(([k]) => places.some((p) => p.kind === k)).map(([k, label]) =>
    `<button data-act="nearest" data-kind="${k}" style="--k:${GROUP_OF[k].color}"><i></i>${esc(label)}</button>`).join('');
  const plan = dayPlan(), cue = airCue();
  const opt = (x, b) => `<button class="dopt" data-act="go-filter" data-k="${x.k}">${x.color ? `<i style="--k:${x.color}"></i>` : ''}<span>${esc(x.label)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</span></button>`;
  const day = plan.length ? `<div class="day">${plan.map((b) => `<div class="dblock${b.on ? ' on' : ''}"><span class="dname">${b.on ? 'Now · ' : ''}${esc(b.name)}${b.on ? '' : `<small>from ${esc(hm(b.from))}</small>`}</span><div class="dopts">${b.items.map((x) => opt(x, b)).join('')}</div></div>`).join('')}</div>` : '';
  const nowCard = `<div class="now"><div class="now-a"><b class="big">${esc(wx ? `${wx.temp}° and ${wx.text}` : lightMsg)}</b>
    ${cue ? `<p>${esc(cue)}</p>` : ''}
    ${wx && Date.now() - wx.at > 3600e3 ? `<p>Weather as of ${esc(clock(new Date(wx.at)))}. It could not be updated.</p>` : ''}
    ${plan.quiet && plan.length ? '<p style="margin-top:12px">Little is listed open at this hour. Later today:</p>' : ''}
    ${day || (loadState === 'loading' ? '<p style="margin-top:12px">Finding what is near you…</p>' : loadState === 'failed' ? `<p style="margin-top:12px">${navigator.onLine === false ? 'You are offline, so the places near you could not load.' : 'The map servers did not answer, so the places near you did not load.'} <button class="near" data-act="refresh">Try again</button></p>` : '')}
    </div>${plan.length || quick ? `<div class="now-b">${plan.length ? '<button class="ghost" data-act="plan-day">Plan my day</button>' : ''}${quick ? `<p>${pos && !me.away ? 'Nearest to you:' : `Nearest to the middle of ${esc(me.town ? me.town.name : 'town')}:`}</p><div class="quick" style="margin-top:6px">${quick}</div>` : ''}</div>` : ''}</div>`;      // two halves, so a wide screen can set them side by side
  const next = today.length ? `<h2 class="sec">Next up today <span role="button" tabindex="0" aria-label="All of today's events" data-act="tab" data-tab="events" style="cursor:pointer">all ›</span></h2><ul class="rows">${today.map(eventRow).join('')}</ul>` : '';
  const g = guide || countyGuide();
  const block = (sc) => `<h2 class="sec">${esc(sc.t)}</h2><ul class="rows">${sc.items.map(linkRow).join('')}</ul>`;
  const hand = handoffs();
  if (!companies) loadCompanies();
  const cos = companiesHere();
  const stocks = cos.length ? `<h2 class="sec">Listed companies based here${cos.length > 5 ? ` <span role="button" tabindex="0" aria-label="All ${cos.length} companies" data-act="companies" style="cursor:pointer">all ${cos.length} ›</span>` : ''}</h2>
    <ul class="rows">${cos.slice(0, 5).map(stockRow).join('')}</ul><p class="fine" style="margin:6px 2px 0">Each opens ${STOCKS_SAY}. The headquarters are as Wikipedia and Wikidata list them.</p>` : '';
  const more = hand.length ? `<h2 class="sec lead">Other services</h2><p class="fine" style="margin:-4px 2px 2px">These links open other sites, most with ${esc(cityName())} already filled in. Daylight is not affiliated with them.</p>${hand.map(block).join('')}` : '';
  const waiting = !pack && !browse ? packFor(origin()) : null;      // this place has its own guide, and it has not arrived
  const abroad = !me.county && me.outside === placeKey(origin()) ? '<p class="empty">Daylight covers United States counties. The map and the weather work here; the guide, the paper and the calendars do not.</p>' : '';
  const foot = waiting ? (loadState === 'failed' ? `<p class="fine" style="margin-top:18px">The ${esc(waiting.name)} guide did not load. <button class="near" data-act="refresh">Try again</button></p>` : '')
    : `<p class="fine" style="margin-top:18px">${g.auto ? `${esc(g.name)} has not set up its own guide here yet. ${g.listed ? 'The local listings come from Wikidata, a public directory anyone can correct; the rest are national services.' : 'This one is built from national services.'}` : `Links go to the official pages of ${esc(g.name)} and the organizations named.`} Daylight is not affiliated with any of them.</p>`;
  return `${abroad}<h2 class="sec">Right now</h2>${nowCard}${next}${abroad ? '' : g.sections.map(block).join('') + stocks + more + foot}`;
}
function viewMine() {
  const upcoming = allEvents().filter((e) => planFor(e.id) && e.E > now());
  const unsaved = saveBroken ? `<p class="empty" role="alert">Your last change was not saved: storage ${HERE} is full or blocked. Settings, then Clear downloaded data, frees room.</p>` : '';
  const plans = upcoming.length ? `<ul class="rows">${upcoming.map(eventRow).join('')}</ul>` : '<p class="empty">Nothing planned yet. Plan your day below, or save something from Happening.</p>';
  const count = (c) => c.people.split(',').filter((x) => x.trim()).length;
  const circles = me.circles.length ? `<ul class="rows">${me.circles.map((c) => `<li><button class="row" style="--c:#8a52d9" data-act="circle" data-id="${esc(c.id)}">
      <span class="main"><b>${esc(c.name)}</b><small>${esc([c.people ? (count(c) === 1 ? '1 person' : `${count(c)} people`) : '', c.spot, c.when].filter(Boolean).join(' · ') || 'Add people, a usual spot and a usual time')}</small></span>
      <span class="go">›</span></button></li>`).join('')}</ul>` : '<p class="empty">A circle is a group you meet regularly: running friends, a book club, neighbors.</p>';
  const saved = places.filter((p) => me.saved[p.id]);
  if (pos) saved.sort((a, b) => metersBetween(pos, a) - metersBetween(pos, b));
  const been = GROUPS.map(([id, title, color]) => {
    const all = places.filter((p) => p.g.id === id), n = all.filter((p) => me.been[p.id]).length;
    return all.length ? `<div class="stat" style="--k:${color}"><b>${esc(title)}</b><span>${n} of ${all.length}</span><div class="bar"><i style="width:${Math.max(n ? 2 : 0, n / all.length * 100).toFixed(1)}%"></i></div></div>` : '';
  }).join('');
  return `${unsaved}<h2 class="sec">My plans <span>${upcoming.length || ''}</span></h2>${plans}
    <button class="ghost" data-act="plan-day">Plan my day</button>
    <button class="ghost" data-act="meetup">Make a plan</button>
    <h2 class="sec">My circles</h2>${circles}
    <button class="ghost" data-act="circle" data-id="">New circle</button>
    <h2 class="sec">Saved places <span>${saved.length || ''}</span></h2>
    ${saved.length ? `<ul class="rows">${saved.map(placeRow).join('')}</ul>` : '<p class="empty">Tap any place on the map and save it.</p>'}
    <h2 class="sec">Where I've been <span>${plural(places.filter((p) => me.been[p.id]).length, 'place')}</span></h2>
    ${been ? `<div class="stats">${been}</div>` : '<p class="empty">Places you visit with location on are listed here.</p>'}
    <h2 class="sec">My shortcuts</h2>
    ${(me.links || []).length ? `<ul class="rows">${me.links.map((l) => `<li><div class="row" style="--c:var(--line)">
      <a class="main" href="${esc(l.u)}" target="_blank" rel="noopener" style="text-decoration:none"><b>${esc(l.t)}</b><small>${esc(l.u.replace(/^https?:\/\/(www\.)?/, ''))}</small></a>
      <button class="near" data-act="drop-link" data-id="${esc(l.id)}" aria-label="Remove ${esc(l.t)}">Remove</button></div></li>`).join('')}</ul>` : '<p class="empty">Keep the things you open most one tap away: a bank, a gym, a game account, a rewards card.</p>'}
    <button class="ghost" data-act="add-link">Add a shortcut</button>
    <h2 class="sec">More</h2>
    <ul class="rows"><li><a class="row" style="--c:var(--sun)" href="game/"><span class="main"><b>The daily five</b><small style="white-space:normal">The original Daylight game: five small missions a day.</small></span><span class="go">›</span></a></li></ul>
    <button class="ghost" data-act="settings">Settings and privacy</button>`;
}
// ------------------------------------------------------------------ the feed
// The county comes to you, a round of cards at a time: places, events, stories from the paper, a county service and a few
// questions about where things are. The order is worked out here, by plain rules, from the hour, the weather, how near things
// are and what you have opened before. What it keeps (me.feed) stays on this device with everything else you save.
const FEED_BASE = { outdoors: 3, culture: 3, food: 2.5, community: 2, active: 2, civic: 0.5, transit: 0.3 };      // how much a group belongs in a feed before anything else is known; the groups left out never appear
const FEED_SKIP = new Set(['govoffice', 'court', 'police', 'fire', 'post', 'school', 'recycling', 'bus', 'bikeshare', 'carshare', 'bikefix', 'support', 'cowork', 'fastfood']);
const FEED_ASK = new Set(['library', 'museum', 'gallery', 'theatre', 'cinema', 'arts', 'metro', 'rail', 'park', 'nature', 'garden', 'townhall', 'hospital', 'college', 'pool',
  'sportscentre', 'market', 'community', 'viewpoint', 'memorial', 'historic', 'golf', 'icerink']);      // places a question can be about: the ones a county is known by
const FEED_OPEN_AIR = new Set(['artwork', 'memorial', 'historic', 'sight', 'viewpoint', 'pitch', 'track', 'golf', 'outgym']);
const FEED_LEVELS = [[0, 'Newcomer'], [10, 'Neighbor'], [40, 'Regular'], [120, 'Local'], [300, 'Old hand']];      // by places found
const dayNo = (d = now()) => Math.round(startOfDay(d).getTime() / 864e5);
const hash36 = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i); return (h >>> 0).toString(36); };      // a short stand-in for a long id, so the record stays small
function seeded(text) {            // chance that can be repeated: the same text gives the same run of numbers
  let a = 2166136261;
  for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 16777619);
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function feedMe() {                // what the feed keeps: the places you found, what it showed lately, what you tend to open, your answers, and today's tallies
  if (!me.feed) me.feed = { like: {}, seen: {}, found: {}, q: { asked: 0, right: 0, run: 0, best: 0 }, run: 0, last: 0, day: null };
  const f = me.feed, d = dayNo();
  if (!f.day || f.day.d !== d) {
    const gap = f.last ? d - f.last : 0;
    f.run = gap === 1 ? f.run + 1 : 1;
    f.last = d;
    f.day = { d, cards: 0, found: 0, asked: 0, right: 0, rounds: 0 };
    for (const k of Object.keys(f.like)) { f.like[k] *= 0.93 ** Math.min(Math.max(gap, 1), 60); if (Math.abs(f.like[k]) < 0.2) delete f.like[k]; }      // what it picked up fades, so an old habit does not rule the feed for good
    for (const k of Object.keys(f.seen)) if (d - f.seen[k] > 45) delete f.seen[k];
    save();
  }
  return f;
}
function feedLike(k, by) { const f = feedMe(); f.like[k] = Math.max(-9, Math.min(12, (f.like[k] || 0) + by)); }
function feedFound(p) {            // a place is found when you open it, from any tab
  if (feedFound.last === p.id) return;      // the same sheet drawn again after Save or Been there
  feedFound.last = p.id;
  const f = feedMe(), k = hash36(p.id);
  if (!f.found[k]) { f.found[k] = f.day.d; f.day.found++; feedLike(p.g.id, 1); } else feedLike(p.g.id, 0.3);
  save();
}
function feedLevel(n) {
  let i = 0;
  while (i + 1 < FEED_LEVELS.length && n >= FEED_LEVELS[i + 1][0]) i++;
  const next = FEED_LEVELS[i + 1];
  return { name: FEED_LEVELS[i][1], next: next ? next[1] : '', left: next ? next[0] - n : 0 };
}
const feedSpan = (mins) => (mins < 60 ? plural(Math.max(1, mins), 'minute') : `${plural(Math.floor(mins / 60), 'hour')}${mins % 60 ? ' ' + plural(mins % 60, 'minute') : ''}`);

let feed = null, feedIO = null, feedSaver = null;      // feed: this sitting { key, at, rounds: [[card, …], …], had: the cards dealt so far, dry: nothing left to deal }
const feedFrom = () => (pos && !me.away ? pos : origin());
function feedCtx() {               // what a round is worked out from, gathered once
  const f = feedMe(), t = now(), o = feedFrom(), sun = sunTimes(o.lat, o.lon, t), dist = new Map();
  let evs = null;
  return { f, t, o, sun, d: f.day.d, m: t.getHours() * 60 + t.getMinutes(), had: feed.had, rnd: seeded(`${feed.key}|${feed.rounds.length}|${f.day.rounds}`),
    dark: sun.rise ? t < sun.rise || t > sun.set : !!sun.dark, rough: !!(wx && wx.rough),
    fair: !!(wx && !wx.rough && wx.code <= 3 && wx.temp >= 50 && wx.temp <= 88 && !(wx.wind > 20)),
    far: (p) => { let v = dist.get(p); if (v == null) dist.set(p, v = metersBetween(o, p)); return v; },
    ago: (k) => (f.seen[k] == null ? 999 : f.day.d - f.seen[k]),
    event: (id) => { if (!evs) evs = new Map(allEvents().map((e) => [e.id, e])); return evs.get(id); } };
}
const feedHour = (k, m) => (k === 'cafe' || k === 'bakery' ? (m < 660 ? 1.5 : m < 1020 ? 0.5 : -1)      // coffee in the morning, dinner in the evening, a bar at night
  : k === 'restaurant' ? (m >= 660 && m < 870 ? 1 : m >= 1020 && m < 1290 ? 1.5 : -0.5)
  : k === 'bar' ? (m >= 1020 || m < 120 ? 1.5 : -2) : k === 'icecream' ? (m >= 720 && m < 1290 ? 0.5 : -1) : 0);
const feedAir = (p) => p.g.id === 'outdoors' || FEED_OPEN_AIR.has(p.kind);
function feedPlaces(ctx) {
  const out = [], indoors = ideaOf('rainy')[3];
  for (const p of places) {
    const base = FEED_BASE[p.g.id], k = 'p:' + hash36(p.id);
    if (base == null || FEED_SKIP.has(p.kind) || ctx.had.has(k)) continue;
    const ago = ctx.ago(k), m = ctx.far(p);
    if (ago < 3 || m > 12000) continue;                       // shown in the last three days, or too far to be "here"
    const st = p.hours ? openState(p) : null;
    let s = base + 3 * Math.exp(-m / 1500) + 3 * Math.tanh((ctx.f.like[p.g.id] || 0) / 4) + feedHour(p.kind, ctx.m) + ctx.rnd() * 2;
    if (st) s += st.open ? (st.soon ? 0 : 1.5) : -2.5;
    if (feedAir(p)) s += ctx.dark || ctx.rough ? -2.5 : ctx.fair ? 1 : 0;
    if (ctx.rough && indoors.includes(p.kind)) s += 1;
    s += (p.hours ? 0.4 : 0) + (p.web ? 0.2 : 0) + (p.extra ? 0.2 : 0) + (p.addr ? 0.2 : 0);      // a place the map says more about makes a better card
    if (ago < 14) s -= 2;
    if (ctx.f.found[hash36(p.id)]) s -= 0.5;
    if (me.saved[p.id] && st && st.open) s += 1;
    if (isChain(p)) s -= 2.5;      // a chain is the same everywhere: the places only this county has come first
    out.push({ k, type: 'place', id: p.id, g: p.g.id, s });
  }
  return out;
}
function feedEvents(ctx) {
  const end = addDays(startOfDay(ctx.t), 2), soon = new Date(ctx.t.getTime() + 10 * 60000), byTitle = new Map();
  for (const e of allEvents()) {
    const k = 'e:' + hash36(e.id);
    if (e.off || e.E < soon || e.S >= end || ctx.had.has(k) || ctx.ago(k) < 1) continue;
    const mins = (e.S - ctx.t) / 60000, today = e.S < addDays(startOfDay(ctx.t), 1);
    let s = mins <= 0 ? 4 : mins <= 120 ? 5 : today ? 3.5 : ctx.m >= 1020 ? 3.2 : 2.5;      // about to start, on now, later today, tomorrow (which matters more by evening)
    if (e.ad) s = Math.min(s, 2.5);
    if (e.lat != null) s += 2 * Math.exp(-metersBetween(ctx.o, e) / 2000);
    if (e.mine || planFor(e.id)) s += 3;
    s += 1.5 * Math.tanh((ctx.f.like['e:' + catOf(e)] || 0) / 4) + ctx.rnd() * 1.5;
    const had = byTitle.get(e.t);                             // a storytime at five branches is one card: the best of them
    if (!had || had.s < s) byTitle.set(e.t, { k, type: 'event', id: e.id, cat: catOf(e), s });
  }
  return [...byTitle.values()];
}
function feedStories(ctx) {        // from the paper, newest first, each shown once
  if (!paper || paper.key !== paperKey()) return [];
  const named = new Map(storyPlaces().map((h) => [h.x.u, h.p.id])), out = [];
  for (const x of paper.posts) {
    const k = 's:' + hash36(x.u), h = (Date.now() - x.at) / 3600e3;
    if (ctx.had.has(k) || ctx.f.seen[k] != null) continue;
    out.push({ k, type: 'story', u: x.u, t: x.t, x: x.x || '', src: x.src || '', at: x.at, named: named.get(x.u) || '', s: Math.max(1.5, 4.5 - h / 8) + (h < 3 ? 1 : 0) + (named.has(x.u) ? 0.5 : 0) + ctx.rnd() });
  }
  return out;
}
function feedLinks(ctx) {          // one thing the county does for you, from the Guide
  const out = [];
  for (const sc of (guide || countyGuide()).sections || []) for (const i of sc.items || []) {
    const k = 'g:' + hash36(i.u);
    if (!/^https?:/.test(i.u) || !i.d || ctx.had.has(k) || ctx.ago(k) < 30) continue;
    out.push({ k, type: 'link', u: i.u, t: i.t, x: i.d, sec: sc.t, s: 2 + ctx.rnd() * 2 });
  }
  return out;
}
function feedCos(ctx) {            // a company with its headquarters here
  const cos = companiesHere();
  return cos.map(([t, n]) => ({ k: 'c:' + t, type: 'co', t, n, total: cos.length, s: 1.5 + ctx.rnd() * 2 })).filter((c) => !ctx.had.has(c.k) && ctx.ago(c.k) >= 30);
}
function feedSky(ctx) {            // a weather warning, the sun about to set or rise, the forecast for this part of the day
  const out = [], day = dayKey(ctx.t), p = paper && paper.key === paperKey() ? paper : null;
  const add = (kind, c) => { const k = `y:${kind}:${day}`; if (!ctx.had.has(k) && ctx.f.seen[k] == null) out.push({ k, type: 'sky', ...c }); };
  if (p && p.nws) for (const a of p.nws.alerts) { const k = `y:w${hash36(a.event)}:${day}`; if (!ctx.had.has(k)) out.push({ k, type: 'alert', t: a.event, x: a.headline || '', s: 9 }); }
  if (ctx.sun.rise) {
    const toSet = (ctx.sun.set - ctx.t) / 60000, toRise = (ctx.sun.rise - ctx.t) / 60000;
    if (toSet > 0 && toSet <= 90) add('set', { at: ctx.sun.set.getTime(), set: true, x: `The sun sets at ${clock(ctx.sun.set)}.`, s: 6 });
    else if (toRise > 0 && toRise <= 60) add('rise', { at: ctx.sun.rise.getTime(), set: false, x: `The sun rises at ${clock(ctx.sun.rise)}.`, s: 6 });
  }
  if (p && p.nws && p.nws.periods[0]) add('f' + hash36(p.nws.periods[0].name), { t: p.nws.periods[0].name, x: p.nws.periods[0].text, src: 'National Weather Service', s: 3.2 });
  return out;
}
function feedQuestions(ctx, n) {   // made from the map: which way a place is, which of two is nearer, whether one is open, when the sun sets
  const pick = (a) => a[Math.floor(ctx.rnd() * a.length)], from = pos && !me.away ? 'you' : `the middle of ${me.town ? me.town.name : 'town'}`;
  const pool = places.filter((p) => FEED_ASK.has(p.kind) && p.name.length > 5 && !isChain(p) && ctx.far(p) < 9000 && ctx.far(p) > 150);
  const fresh = (k) => !ctx.had.has(k) && ctx.ago(k) > 6;
  const make = {
    way: () => {
      const c = pool.filter((p) => ctx.far(p) >= 400 && fresh('q:way:' + hash36(p.id)));
      if (!c.length) return null;
      const p = pick(c), i = Math.round(bearing(ctx.o, p) / 45) % 8, set = [0, 1, 2, 3].map((j) => (i % 2) + 2 * j);      // north, east, south, west, or the four between them
      return { k: 'q:way:' + hash36(p.id), type: 'q', text: `Which way is ${p.name} from ${from}?`, opts: set.map((j) => cap(COMPASS[j])), right: set.indexOf(i), tell: `${p.name} is ${farText(ctx.far(p))} to the ${COMPASS[i]}.`, ids: [p.id] };
    },
    near: () => {
      const byKind = {};
      pool.forEach((p) => (byKind[p.kind] = byKind[p.kind] || []).push(p));
      const kinds = Object.keys(byKind).filter((k) => byKind[k].length > 1);
      for (let tries = 0; tries < 6 && kinds.length; tries++) {
        const list = byKind[pick(kinds)], a = pick(list), bs = list.filter((b) => b.name !== a.name && (ctx.far(b) > ctx.far(a) * 1.4 || ctx.far(a) > ctx.far(b) * 1.4));      // clearly nearer, not a coin toss
        if (!bs.length) continue;
        const b = pick(bs), two = ctx.rnd() < 0.5 ? [a, b] : [b, a], k = 'q:near:' + hash36(a.id + b.id);
        if (!fresh(k)) continue;
        const [nr, fr] = ctx.far(two[0]) < ctx.far(two[1]) ? two : [two[1], two[0]];
        return { k, type: 'q', text: `Which is nearer to ${from}?`, opts: two.map((p) => p.name), right: two.indexOf(nr), tell: `${nr.name} is ${farText(ctx.far(nr))} away. ${fr.name} is ${farText(ctx.far(fr))}.`, ids: two.map((p) => p.id) };
      }
      return null;
    },
    open: () => {
      const c = places.filter((p) => p.hours && FEED_BASE[p.g.id] != null && !FEED_SKIP.has(p.kind) && !isChain(p) && ctx.far(p) < 5000 && fresh('q:open:' + hash36(p.id)) && openState(p));
      if (!c.length) return null;
      const p = pick(c);
      return { k: 'q:open:' + hash36(p.id), type: 'q', live: 'open', text: `Is ${p.name} open right now?`, opts: ['Open', 'Closed'], ids: [p.id] };      // the answer is worked out when you give yours
    },
    sun: () => {
      const k = 'q:sun:' + dayKey(ctx.t);
      if (!ctx.sun.rise || !fresh(k)) return null;
      const set = ctx.t < ctx.sun.set, at = set ? ctx.sun.set : sunTimes(ctx.o.lat, ctx.o.lon, addDays(ctx.t, 1)).rise;
      if (!at) return null;
      const offs = [-45, -25, 25, 45].sort(() => ctx.rnd() - 0.5).slice(0, 2), times = [0, ...offs].sort((a, b) => a - b);
      return { k, type: 'q', text: set ? 'When does the sun set today?' : 'When does the sun rise tomorrow?', opts: times.map((x) => clock(new Date(at.getTime() + x * 60000))), right: times.indexOf(0), tell: `The sun ${set ? 'sets' : 'rises'} at ${clock(at)}.`, ids: [] };
    },
  };
  const out = [];
  for (const kind of ['way', 'near', 'open', 'sun'].sort(() => ctx.rnd() - 0.5)) { if (out.length >= n) break; const q = make[kind](); if (q) out.push(q); }
  return out;
}
const feedTop = (list, n, capOf, most = () => 2) => {      // the best n, with no more than two from one group
  const out = [], seen = {};
  for (const c of list.sort((a, b) => b.s - a.s)) {
    if (out.length >= n) break;
    const g = capOf ? capOf(c) : '';
    if (capOf && (seen[g] || 0) >= most(g)) continue;
    seen[g] = (seen[g] || 0) + 1; out.push(c);
  }
  return out;
};
function feedDeal() {              // one round: what is on, what is near and open, what is new, and two questions
  const ctx = feedCtx(), sky = feedSky(ctx), alerts = sky.filter((c) => c.type === 'alert');
  const rest = [...feedTop(sky.filter((c) => c.type === 'sky'), 1), ...feedTop(feedEvents(ctx), 3, (c) => c.cat), ...feedTop(feedStories(ctx), 2), ...feedTop(feedLinks(ctx), 1), ...(feed.rounds.length % 2 ? feedTop(feedCos(ctx), 1) : [])];
  const pool = [...rest, ...feedTop(feedPlaces(ctx), Math.max(4, 9 - rest.length), (c) => c.g, (g) => ((ctx.f.like[g] || 0) <= -3 ? 1 : 2))].sort((a, b) => b.s - a.s), cards = [];
  while (pool.length) {            // best first, but never two of a kind in a row while there is something else to show
    const last = cards.length ? cards[cards.length - 1].type : '', i = Math.max(0, pool.findIndex((c) => c.type !== last));
    cards.push(pool.splice(i, 1)[0]);
  }
  if (!cards.length && !alerts.length) return [];
  const qs = feedQuestions(ctx, 2);
  if (qs[0]) cards.splice(Math.min(2, cards.length), 0, qs[0]);
  if (qs[1]) cards.splice(Math.min(6, cards.length), 0, qs[1]);
  cards.unshift(...alerts);
  cards.forEach((c) => { feed.had.add(c.k); delete c.s; });
  ctx.f.day.rounds++; save();
  return cards;
}
function feedSit() {               // a sitting lasts until the place or the day changes
  const key = `${loadedFor}|${dayKey()}`;
  if (!feed || feed.key !== key) feed = { key, at: Date.now(), rounds: [], had: new Set(), dry: false, topped: false };
  if (!feed.rounds.length && (places.length || loadState === 'ready' || loadState === 'failed')) { const r = feedDeal(); if (r.length) feed.rounds.push(r); }
  const first = feed.rounds[0];
  if (first && !feed.topped && paper && paper.key === paperKey()) {      // the paper arrived after the first round was dealt: its stories and any warning join that round
    feed.topped = true;
    if (feed.rounds.length === 1 && !first.some((c) => c.type === 'story')) {
      const ctx = feedCtx();
      feedTop(feedStories(ctx), 2).forEach((c, i) => { feed.had.add(c.k); delete c.s; first.splice(Math.min(first.length, 3 + i * 3), 0, c); });
      feedSky(ctx).filter((c) => c.type === 'alert').forEach((c) => { feed.had.add(c.k); delete c.s; first.unshift(c); });
    }
  }
}
const feedFind = (k) => (feed ? feed.rounds.flat().find((c) => c.k === k) : null);
const feedFresh = () => (feed && feed.rounds.length && paper && paper.key === paperKey() ? paper.posts.filter((x) => x.at > feed.at && !feed.had.has('s:' + hash36(x.u))).length : 0);      // stories published since this sitting began
function feedWhyPlace(p, ctx) {    // the rule that did most to put this place here, in a few words
  const st = p.hours ? openState(p) : null, near = ctx.far(p) < 900 ? (pos && !me.away ? 'near you' : `${farText(ctx.far(p))} from the middle of town`) : '';
  const hour = st && st.open && feedHour(p.kind, ctx.m) >= 1 ? (p.kind === 'bar' ? 'evening' : ctx.m < 660 ? 'morning' : ctx.m < 870 ? 'lunchtime' : 'dinnertime') : '';
  if (me.saved[p.id]) return st && st.open ? 'you saved it and it is open' : 'you saved it';
  if (ctx.rough && ideaOf('rainy')[3].includes(p.kind)) return 'it is indoors and the weather is rough';
  if (feedAir(p) && ctx.fair && !ctx.dark) return near ? `it is dry and light out, and it is ${near}` : 'it is dry and light out';
  if ((ctx.f.like[p.g.id] || 0) >= 3) return 'you often open places like this';
  if (hour) return `it is open and it is ${hour}`;
  if (st && st.open && near) return `it is open now and ${near}`;
  if (near) return `it is ${near}`;
  if (st && st.open) return 'it is open now';
  return ctx.f.found[hash36(p.id)] ? 'you opened it before' : 'you have not opened it yet';
}
function feedCard(c, ctx) {
  const k = esc(c.k), eye = (text, more = '') => `<span class="feye"><i></i>${esc(text)}${more}</span>`;
  const foot = (why, btn = '') => `<div class="ffoot"><span>Why: ${esc(why)}.</span>${btn}</div>`, less = `<button class="fless" data-act="feed-less" data-k="${k}">Fewer like this</button>`;
  if (c.type === 'place') {
    const p = byId.get(c.id);
    if (!p) return '';
    const st = p.hours ? openState(p) : null, d = distLabel(p);
    return `<li class="fcard" data-k="${k}" style="--c:${p.g.color}"><button class="fmain" data-act="place" data-id="${esc(p.id)}">
      ${eye(KIND[p.kind], `${d ? ` · ${arrowTo(p)}${esc(d)}` : ''}${me.saved[p.id] ? ' · ★ saved' : ctx.f.found[hash36(p.id)] ? ' · ✓ found' : ''}`)}
      <b class="ftitle">${esc(p.name)}</b><span class="fsub">${esc([st && st.text, p.extra || p.addr].filter(Boolean).join(' · ') || p.g.title)}</span></button>${foot(feedWhyPlace(p, ctx), less)}</li>`;
  }
  if (c.type === 'event') {
    const e = ctx.event(c.id);
    if (!e || e.E <= ctx.t) return '';
    const [label, color] = ECAT[catOf(e)] || ['Event', '#6b7280'], mins = Math.round((e.S - ctx.t) / 60000);
    const today = mins <= 0 || dayKey(e.S) === dayKey(ctx.t), tomorrow = !today && dayKey(e.S) === dayKey(addDays(ctx.t, 1));
    const when = mins <= 0 ? (e.ad ? 'Today · all day' : `On now until ${clock(e.E)}`) : `${today ? 'Today' : tomorrow ? 'Tomorrow' : e.S.toLocaleDateString([], { weekday: 'long' })} · ${e.ad ? 'all day' : clock(e.S)}`;
    const why = e.mine || planFor(e.id) ? 'it is in your plans' : mins <= 0 ? 'it is on now' : mins <= 120 ? `it starts in ${feedSpan(mins)}` : today ? 'it is later today' : tomorrow ? 'it is tomorrow' : 'it is coming up';
    return `<li class="fcard" data-k="${k}" style="--c:${color}"><button class="fmain" data-act="event" data-id="${esc(e.id)}">${eye(`${label} · ${when}`)}
      <b class="ftitle">${esc(e.t)}</b><span class="fsub">${esc([e.v, e.r, distLabel(e)].filter(Boolean).join(' · ') || e.who || e.g || '')}</span></button>${foot(why, less)}</li>`;
  }
  if (c.type === 'story') {
    const p = c.named ? byId.get(c.named) : null;
    return `<li class="fcard" data-k="${k}" style="--c:var(--sun)"><a class="fmain" href="${esc(c.u)}" target="_blank" rel="noopener">${eye(`${c.src || 'News'} · ${stamp(c.at)}`)}
      <b class="ftitle">${esc(c.t)}</b>${c.x ? `<span class="fsub">${esc(firstSentences(c.x, 170))}</span>` : ''}</a>${foot(p ? `it names ${p.name}` : Date.now() - c.at < 3 * 3600e3 ? 'it is new in the paper' : 'it is in today’s paper',
    p ? `<button class="fless" data-act="place" data-id="${esc(p.id)}">Open the place</button>` : '')}</li>`;
  }
  if (c.type === 'link') return `<li class="fcard" data-k="${k}" style="--c:var(--line)"><a class="fmain" href="${esc(c.u)}" target="_blank" rel="noopener">${eye(`Guide · ${c.sec}`)}
      <b class="ftitle">${esc(c.t)}</b><span class="fsub">${esc(c.x)}</span></a>${foot('it is one of the services in the Guide')}</li>`;
  if (c.type === 'co') return `<li class="fcard" data-k="${k}" style="--c:var(--line)"><a class="fmain" href="${esc(stockLink(c.t))}"${STOCKS_APP ? '' : ' target="_blank" rel="noopener"'}>${eye(`Listed company · ${c.t}`)}
      <b class="ftitle">${esc(c.n)}</b><span class="fsub">Its headquarters is in ${esc(hereName())}. Opens ${STOCKS_SAY}.</span></a>${foot(c.total > 1 ? `it is one of ${c.total} listed companies based here` : 'it is the listed company based here')}</li>`;
  if (c.type === 'alert') return `<li class="fcard alert" data-k="${k}"><button class="fmain" data-act="tab" data-tab="paper">${eye('Weather warning')}
      <b class="ftitle">${esc(c.t)}</b>${c.x ? `<span class="fsub">${esc(c.x)}</span>` : ''}</button><div class="ffoot"><span>From the National Weather Service. The Paper has the forecast.</span></div></li>`;
  if (c.type === 'sky') {
    const mins = c.at ? Math.round((c.at - ctx.t) / 60000) : 0;
    const t = c.at ? (mins > 0 ? `${c.set ? 'Sunset' : 'Sunrise'} in ${feedSpan(mins)}` : c.set ? 'The sun has set' : 'The sun is up') : c.t;
    return `<li class="fcard" data-k="${k}" style="--c:var(--sun)"><div class="fmain">${eye(c.src ? `Forecast · ${c.src}` : 'Sky')}<b class="ftitle">${esc(t)}</b><span class="fsub">${esc(c.x)}</span></div></li>`;
  }
  const done = c.a != null;        // a question
  return `<li class="fcard fq" data-k="${k}"><div class="fmain">${eye('Question')}<b class="ftitle">${esc(c.text)}</b></div>
    <div class="fopts${c.opts.length === 3 ? ' three' : ''}">${c.opts.map((o, i) => `<button data-act="feed-answer" data-k="${k}" data-i="${i}"${done ? ' disabled' : ''} class="${done && i === c.right ? 'right' : ''}${done && i === c.a ? ' picked' : ''}">${done && i === c.right ? '✓ ' : ''}${esc(o)}</button>`).join('')}</div>
    ${done ? `<p class="ftell"><b>${c.a === c.right ? 'Right.' : 'Not this time.'}</b> ${esc(c.tell)}${c.run >= 3 ? ` ${c.run} right in a row.` : ''}${c.ids.some((id) => byId.get(id)) ? `<span class="fgo">${c.ids.filter((id) => byId.get(id)).map((id) => `<button class="near" data-act="place" data-id="${esc(id)}">${esc(byId.get(id).name)}</button>`).join('')}</span>` : ''}</p>` : ''}</li>`;
}
function viewFeed() {
  const f = feedMe();
  feedSit();
  const ctx = feedCtx(), found = Object.keys(f.found).length, lv = feedLevel(found);
  const read = !!me.paperRead && dayKey(new Date(me.paperRead)) === dayKey(new Date());
  const goals = [['Open 3 places', f.day.found, 3], ['Answer 3 questions', f.day.asked, 3], ['Read today’s paper', read ? 1 : 0, 1]];
  const score = `<div class="fscore" role="group" aria-label="Your tally"><div><b>${found}</b><span>${found === 1 ? 'place' : 'places'} found</span></div>
    <div><b>${f.q.asked ? `${f.q.right} of ${f.q.asked}` : '0'}</b><span>${f.q.asked ? 'answers right' : 'answers yet'}</span></div>
    <div><b>${f.run}</b><span>${f.run === 1 ? 'day so far' : 'days in a row'}</span></div></div>
    <div class="fhead"><b>Today’s three${goals.every(([, n, of]) => n >= of) ? ' · done' : ''}</b><button data-act="feed-how">${esc(lv.name)} · how the feed is ordered</button></div>
    <div class="fthree">${goals.map(([t, n, of]) => `<span${n >= of ? ' class="done"' : ''}><i>${n >= of ? '✓' : '○'}</i><span>${esc(t)}<small>${n >= of ? 'done' : `${Math.min(n, of)} of ${of}`}</small></span></span>`).join('')}</div>`;
  let body = '';
  feed.rounds.forEach((round, i) => { body += `<h2 class="sec" id="fr${i}">Round ${i + 1}${i ? '' : ` <span>${esc(hereName())}</span>`}</h2><ul class="fcards">${round.map((c) => feedCard(c, ctx)).join('')}</ul>`; });
  if (!feed.rounds.length) body = `<p class="empty">${loadState === 'failed' ? `${navigator.onLine === false ? 'You are offline, so the places near you could not load.' : 'The map servers did not answer, so the places near you did not load.'} <button class="near" data-act="refresh">Try again</button>`
    : loadState === 'ready' ? 'Nothing is listed near here yet.' : 'Gathering what is around you…'}</p>`;
  const fresh = feedFresh();
  const end = !feed.rounds.length ? '' : feed.dry ? '<div class="fend"><p>That is everything listed near here for now. Events and stories arrive through the day.</p></div>'
    : `<div class="fend"><p>End of round ${feed.rounds.length}. Today: ${esc(plural(f.day.found, 'place'))} found${f.day.asked ? `, ${f.day.right} of ${f.day.asked} answers right` : ''}.</p><button class="ghost" data-act="feed-more">Next round</button></div>`;
  return `<div class="split"><aside class="side">${score}</aside><div class="main-col">${fresh ? `<button class="pill on fnew" data-act="feed-new">${fresh} new in the paper · show</button>` : ''}${body}${end}</div></div>`;
}
function feedWatch() {             // a card that stays on screen for a moment has been seen: it will not be dealt again for a few days
  if (feedIO) { feedIO.disconnect(); feedIO = null; }
  if (tab !== 'feed' || !me.town || !('IntersectionObserver' in window)) return;
  const f = feedMe(), timers = new Map();
  feedIO = new IntersectionObserver((rows) => {
    for (const r of rows) {
      const k = r.target.dataset.k;
      if (!r.isIntersecting) { clearTimeout(timers.get(k)); timers.delete(k); continue; }
      if (f.seen[k] === f.day.d || timers.has(k)) continue;
      timers.set(k, setTimeout(() => {
        timers.delete(k);
        if (tab !== 'feed' || document.hidden) return;
        f.seen[k] = f.day.d; f.day.cards++;
        clearTimeout(feedSaver); feedSaver = setTimeout(save, 1500);
      }, 900));
    }
  }, { root: $('#view'), threshold: 0.6 });
  document.querySelectorAll('#view .fcard[data-k]').forEach((el) => feedIO.observe(el));
}
function feedSheet() {
  const f = feedMe(), found = Object.keys(f.found).length, lv = feedLevel(found);
  const name = (k) => (k.startsWith('e:') ? `${(ECAT[k.slice(2)] || ['other'])[0].toLowerCase()} events` : ((GROUPS.find((g) => g[0] === k) || [0, k])[1]).toLowerCase());
  const more = Object.keys(f.like).filter((k) => f.like[k] >= 1).sort((a, b) => f.like[b] - f.like[a]).map(name), fewer = Object.keys(f.like).filter((k) => f.like[k] <= -1).map(name);
  const here = GROUPS.filter(([id]) => FEED_BASE[id] != null).map(([id, title, color]) => {
    const all = places.filter((p) => p.g.id === id && !FEED_SKIP.has(p.kind)), n = all.filter((p) => f.found[hash36(p.id)]).length;
    return all.length ? `<div class="stat" style="--k:${color}"><b>${esc(title)}</b><span>${n} of ${all.length}</span><div class="bar"><i style="width:${Math.max(n ? 2 : 0, n / all.length * 100).toFixed(1)}%"></i></div></div>` : '';
  }).join('');
  openSheet(`<h3>How the feed is ordered</h3>
    <p class="fine">The order is worked out ${HERE}, by these rules. What you open is not sent anywhere.</p>
    <ol class="frules">
      <li>An event comes first when it starts within two hours or is on now. Your own plans come before the rest.</li>
      <li>A place ranks higher when it is open, when it is near, and when it fits the hour: coffee in the morning, dinner in the evening.</li>
      <li>Parks and other outdoor places drop after dark and in rough weather. Indoor places rise when it rains.</li>
      <li>Stories come from the paper, newest first, each one once.</li>
      <li>Opening or saving a place brings more of its kind. “Fewer like this” brings fewer: at most one of that kind in a round. Both fade over a few weeks.</li>
      <li>A card you have seen stays away for a few days.</li>
      <li>Some chance is mixed in, so two rounds are not the same.</li>
    </ol>
    <h4>What it has picked up from you</h4>
    <p class="fine">${more.length || fewer.length ? `${more.length ? `More of: ${esc(more.join(', '))}. ` : ''}${fewer.length ? `Fewer of: ${esc(fewer.join(', '))}.` : ''}` : 'Nothing yet. It learns from the places you open and save.'}</p>
    <button class="ghost" data-act="feed-forget">Forget what it has picked up</button>
    <h4>Your tally</h4>
    <div class="sh-meta"><span><b>${esc(lv.name)}</b>${lv.next ? ` · ${lv.left} more ${lv.left === 1 ? 'place' : 'places'} to ${esc(lv.next)}` : ''}</span>
      <span>${found} ${found === 1 ? 'place' : 'places'} found · ${f.q.right} of ${f.q.asked} answers right${f.q.best >= 3 ? ` · best run ${f.q.best}` : ''} · ${f.day.cards} ${f.day.cards === 1 ? 'card' : 'cards'} seen today</span></div>
    ${here ? `<h4>Found in ${esc(hereName())}</h4><div class="stats">${here}</div>` : ''}
    <p class="fine" style="margin-top:12px">A place is found when you open it in Daylight. “Been there”, under Mine, is for places you have stood at with location on.</p>`);
}
const TAB_NAME = { guide: 'Guide', feed: 'Feed', map: 'Explore', paper: 'Paper', events: 'Happening', mine: 'Mine' };
function render() {                 // draw the current tab; whatever had focus keeps it
  const fk = focusKey($('#app'));
  draw();
  document.title = me.town ? `${TAB_NAME[tab]} · Daylight` : 'Daylight';
  if (fk && lost()) refocus($('#app'), fk);
}
function draw() {
  const ob = !me.town;
  $('#app').classList.toggle('onboarding', ob);
  renderSky();
  markTabs();
  nativeIndex();
  nativeDay();
  const onMap = !ob && tab === 'map';
  $('#mapwrap').hidden = !onMap;
  $('#view').hidden = onMap;
  if (ob) { if (!$('#pq')) { $('#view').innerHTML = viewWelcome(); loadCounties().catch(() => {}); } return; }
  startWatch();                                    // the precise fix only while the map is the page on screen
  if (onMap) { feedWatch(); return showMap(); }
  const keep = $('#view').dataset.tab === tab ? $('#view').scrollTop : 0;
  $('#view').innerHTML = `<div class="page page-${tab}">${tab === 'paper' ? '' : `<h1 class="sr">${TAB_NAME[tab]}</h1>`}${tab === 'paper' ? viewPaper() : tab === 'events' ? viewEvents() : tab === 'guide' ? viewGuide() : tab === 'feed' ? viewFeed() : viewMine()}</div>`;
  $('#view').dataset.tab = tab;
  $('#view').scrollTop = keep;
  if (tab === 'paper') showBrief();
  feedWatch();
}

// ------------------------------------------------------------------ anywhere in America
// One small list of every county ships with the app. Everything else about a county is asked for when you are there,
// and only the latest answer is kept, so Daylight stays a few hundred kilobytes on the phone.
const K_RIVER = 'daylight.river';
let countyIndex = null, countyJob = null, locHits = [], locFor = '', locTimer = null;
function loadCounties() {
  if (countyIndex) return Promise.resolve(countyIndex);
  if (!countyJob) countyJob = fetchJSON('data/us-counties.json', {}, 20000).then((j) => { countyIndex = j; return j; }).finally(() => { countyJob = null; });
  return countyJob;
}
function countyObj(r) {
  const st = countyIndex.states[r[0].slice(0, 2)] || ['', ''];
  return { fips: r[0], name: r[1], st: st[0], state: st[1], lat: r[2], lon: r[3], pop: r[4] };
}
const countyByFips = (f) => { const r = countyIndex && countyIndex.counties.find((x) => x[0] === f); return r ? countyObj(r) : null; };
function findCounties(q, limit = 5) {              // "loudoun", "orange ca", "cook county illinois"
  const words = normName(q).split(' ').filter(Boolean);
  if (!words.length || !countyIndex) return [];
  const out = [];
  for (const r of countyIndex.counties) {
    if (!r[5]) { const st = countyIndex.states[r[0].slice(0, 2)] || ['', '']; r[5] = normName(`${r[1]} ${st[0]} ${st[1]}`); }
    if (words.every((w) => r[5].includes(w))) out.push(r);
  }
  out.sort((a, b) => (b[5].startsWith(words[0]) - a[5].startsWith(words[0])) || b[4] - a[4]);
  return out.slice(0, limit).map(countyObj);
}
async function findTowns(q) {                      // cities, towns and ZIP codes
  const j = await fetchJSON('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name: q.trim(), count: 6, language: 'en', countryCode: 'US' }), {}, 8000);
  const zip = /^\d{5}$/.test(q.trim()), seen = new Set();
  return (j.results || []).filter((x) => (zip || /^PPL/.test(x.feature_code || 'PPL')) && !seen.has(`${x.name}|${x.admin1}|${x.admin2}`) && seen.add(`${x.name}|${x.admin1}|${x.admin2}`))
    .map((x) => ({ town: true, name: x.name, admin: x.admin1 || '', countyName: x.admin2 || '', lat: x.latitude, lon: x.longitude, pop: x.population || 0 }));
}
function nearestCounty(o) {
  let best = null, d = 200;
  for (const r of countyIndex.counties) { const k = km(o.lat, o.lon, r[2], r[3]); if (k < d) { d = k; best = r; } }
  return best ? countyObj(best) : null;
}
const placeKey = (o) => `${o.lat.toFixed(2)},${o.lon.toFixed(2)}`;
async function resolveCounty() {                   // which county is this place in? Asked of the Weather Service, once per place
  const o = origin(), key = placeKey(o);
  if (me.county && me.county.key === key && !me.county.guess) return me.county;
  if (!me.county && me.outside === key) return null;
  let c = null, guess = false, outside = false;
  try {
    await loadCounties();
    const pt = await fetchJSON(`https://api.weather.gov/points/${o.lat.toFixed(3)},${o.lon.toFixed(3)}`, {}, 9000);      // about a block: enough to tell which side of a county line
    const m = /([A-Z]{2})C(\d{3})$/.exec(pt.properties.county || '');
    const sf = m && Object.keys(countyIndex.states).find((k) => countyIndex.states[k][0] === m[1]);
    c = sf ? countyByFips(sf + m[2]) : null;
  } catch (e) { outside = /HTTP 404/.test(String(e && e.message)); }      // 404: the Weather Service does not cover this spot, so it is not in the United States
  if (!c && !outside && countyIndex) { c = nearestCounty(o); guess = !!c; }      // the Weather Service did not answer: the nearest county is a guess, asked again next time
  if (placeKey(origin()) !== key) return me.county;      // you moved on while this was being asked
  me.county = c ? { ...c, key, ...(guess ? { guess: 1 } : {}) } : null;
  me.outside = c ? '' : outside ? key : '';
  save();
  if (c) countyFacts();
  return me.county;
}
async function countyFacts() {                     // official website, county seat and encyclopedia page, from Wikidata
  const c = me.county;
  if (!c || c.facts) return;
  const q = `SELECT ?site ?seatLabel ?sc ?wp WHERE { ?c wdt:P882 "${c.fips}". OPTIONAL { ?c wdt:P856 ?site } OPTIONAL { ?c wdt:P36 ?seat. OPTIONAL { ?seat wdt:P625 ?sc } }
    OPTIONAL { ?wp schema:about ?c; schema:isPartOf <https://en.wikipedia.org/> } SERVICE wikibase:label { bd:serviceParam wikibase:language "en" } } LIMIT 1`;
  try {
    const j = await fetchJSON('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), {}, 10000);
    const b = j.results.bindings[0] || {};
    if (me.county !== c) return;
    c.facts = 1;
    if (b.site && /^https?:\/\//.test(b.site.value)) c.site = b.site.value.replace(/^http:/, 'https:');
    if (b.seatLabel) c.seat = b.seatLabel.value;
    const pt = b.sc && /Point\(([-\d.]+) ([-\d.]+)\)/.exec(b.sc.value);
    if (pt) c.seatAt = [+(+pt[2]).toFixed(4), +(+pt[1]).toFixed(4)];
    if (b.wp) c.wiki = b.wp.value;
    if (c.seatAt && me.town && me.town.mid && !browse && me.away && c.key === placeKey(me.town)) {      // opened on the middle of the county because this answer was slow: move to the county seat now
      delete me.town.mid; me.town.lat = c.seatAt[0]; me.town.lon = c.seatAt[1]; c.key = placeKey(me.town);
      save(); mapFresh = true; centered = true; getWeather().then((w) => { wx = w; renderSky(); }); loadData(true);
    }
    save();
    if (tab === 'guide' && $('#sheet').hidden) render();
  } catch { /* fine without */ }
}
const hereName = () => (pack ? pack.name : me.county ? me.county.name : me.town ? me.town.name : 'your area');
function cityName() {                              // a town name other services will recognize
  const c = me.county, t = me.town ? me.town.name : '';
  if (t && (!c || t !== c.name) && !/ (County|Parish|Borough|Municipio|Census Area)$/.test(t)) return t;
  return c ? c.seat || c.name.replace(/ (County|Parish|city|City and Borough|Borough|Census Area|Municipality|Municipio)$/, '') : t;
}
async function goToPlace(p) {                      // p: {name, admin, lat, lon, county?}; a place you picked, so it wins over GPS
  const first = !me.town;
  me.town = { name: p.name, admin: p.admin || '', lat: p.lat, lon: p.lon };
  me.county = p.county ? { ...p.county, key: placeKey(p) } : null;
  me.away = !p.here; browse = null;
  save();
  places = []; byId = new Map(); placeByName = new Map(); events = []; eventsMeta = null; guide = null; paperCfg = null; pack = null; loadedFor = ''; loadState = 'loading';   // nothing from the last place may linger
  closeSheet(); resetSearch(); filter = 'near'; chosen = null; chosenAuto = true; mapFresh = true; centered = true;
  if (p.seat && me.county) {                       // a county was picked: open on its county seat
    toast(`Opening ${p.name}…`);
    await Promise.race([countyFacts(), new Promise((r) => setTimeout(r, 6000))]);
    const at = me.county && me.county.seatAt;
    if (at) { me.town.lat = at[0]; me.town.lon = at[1]; me.county.key = placeKey(me.town); save(); }
    else if (me.county && !me.county.facts) { me.town.mid = 1; save(); }
  }
  paper = paper && paper.key === paperKey() ? paper : null;
  if (!['map', 'paper', 'guide', 'feed'].includes(tab)) tab = 'map';
  render();
  wx = await getWeather();
  await loadData(true);
  if (map && tab === 'map') {                       // a touch on the map while this was loading can leave it looking at the old place
    const o = origin(), c = map.getCenter();
    if (km(c.lat, c.lng, o.lat, o.lon) > 60) map.setView([o.lat, o.lon], 14, { animate: false });
  }
  if (first) { readInvite(); openShared(); }      // a plan or place someone sent you, waiting for a place to be chosen
}
let locState = '';                // '', 'wait' while towns and ZIPs are looked up, 'done', 'failed'
function searchLocs(q, done) {                     // counties at once from the bundled list; towns and ZIPs a moment later
  clearTimeout(locTimer);
  const text = q.trim();
  locFor = text;
  if (text.length < 2) { locHits = []; locState = ''; return done(); }
  locState = text.length < 3 ? '' : 'wait';
  loadCounties().then(() => { if (locFor !== text) return; locHits = findCounties(text).concat(locHits.filter((h) => h.town)); done(); }).catch(() => {});
  if (text.length < 3) return;
  locTimer = setTimeout(() => findTowns(text).then((towns) => { if (locFor !== text) return; locState = 'done'; locHits = locHits.filter((h) => !h.town).concat(towns); done(); })
    .catch(() => { if (locFor !== text) return; locState = 'failed'; done(); }), 350);
}
const locLabel = (h) => (h.town ? `${h.name}${h.admin ? ', ' + h.admin : ''}` : `${h.name}, ${h.state}`);
const locSub = (h) => (h.town ? ['City or ZIP', h.countyName, h.pop ? `${h.pop.toLocaleString()} people` : ''] : ['County', h.pop ? `${h.pop.toLocaleString()} people` : '']).filter(Boolean).join(' · ');
function pickLoc(i) {
  const h = locHits[i];
  if (!h) return;
  if (!h.town) return goToPlace({ name: h.name, admin: h.state, lat: h.lat, lon: h.lon, county: h, seat: true });
  const c = countyIndex && h.countyName ? findCounties(`${h.countyName} ${h.admin}`, 1)[0] : null;
  goToPlace({ name: h.name, admin: h.admin, lat: h.lat, lon: h.lon, county: c && normName(c.name).startsWith(normName(h.countyName)) ? c : null });
}
function placePicker() {
  locHits = []; locFor = '';
  loadCounties().catch(() => {});
  openSheet(`<h3>Where to?</h3>
    <p class="fine">Any county, city or ZIP code in the United States.</p>
    <form data-form="where"><label class="lab" for="pq">Place</label>
      <input class="field" id="pq" type="search" placeholder="Loudoun County, Austin, 60614…" autocomplete="off" enterkeyhint="search"></form>
    <div class="sugg" id="pres"></div>
    <button class="ghost" data-act="ob-locate">Use my location</button>
    <div class="fine" id="ob-err" role="alert" style="min-height:1.4em;margin-top:6px"></div>`);
  setTimeout(() => { const el = $('#pq'); if (el) el.focus(); }, 60);
}
function showLocHits() {
  const el = $('#pres');
  if (el) el.innerHTML = locHits.map((h, i) => `<button type="button" data-act="pick-loc" data-i="${i}"><b>${esc(locLabel(h))}</b> <small>${esc(locSub(h))}</small></button>`).join('')
    || (locState === 'wait' ? '<p class="fine">Looking…</p>' : locState === 'failed' ? '<p class="fine">Cities and ZIPs could not be looked up just now. County names still work.</p>'
      : locState === 'done' ? '<p class="fine">Nothing by that name. Try the county name, or a ZIP code.</p>' : '');
  if (el && locState && locState !== 'wait') announce(locHits.length ? `${plural(locHits.length, 'place')} found` : locState === 'failed' ? 'Cities and ZIPs could not be looked up' : 'Nothing by that name');      // the count, not every row on every keystroke
}

// what a county gets with no pack at all: built from its name, its state and public national services
function countyGuide() {
  const c = me.county, o = origin(), st = c ? c.st.toLowerCase() : '', city = cityName();
  const glance = c ? [c.site && { t: 'Official county website', d: c.site.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), u: c.site },
    { t: `About ${c.name}`, d: [c.seat ? `County seat: ${c.seat}.` : '', c.pop ? `About ${c.pop.toLocaleString()} people.` : ''].filter(Boolean).join(' '),
      u: c.wiki || `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(`${c.name}, ${c.state}`)}` }].filter(Boolean) : [];
  const mine = c && dir && dir.fips === c.fips ? dir.links : {}, host = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '');
  const group = (t, key, n, near) => (mine[key] && mine[key].length ? { t, items: mine[key].filter((x) => /^https?:\/\//.test(x[1])).slice(0, n).map(([name, u]) => ({ t: name, d: host(u), u, near })) } : null);
  const press = c && rooms ? roomsNear(rooms, c, o) : { state: [], region: [] };
  const news = [...(mine.news || []).filter((x) => /^https?:\/\//.test(x[1])).slice(0, 6).map(([name, u]) => ({ t: name, d: host(u), u })),
    ...press.region.slice(0, 1).map((r) => ({ t: r[0], d: 'Regional news', u: r[1] })), ...press.state.slice(0, 1).map((r) => ({ t: r[0], d: `Statewide news, ${c.state}`, u: r[1] }))]
    .filter((x, i, all) => all.findIndex((y) => host(y.u) === host(x.u)) === i);
  return { auto: true, listed: Object.keys(mine).length > 0, name: hereName(), sections: [
    glance.length ? { t: `${c.name} at a glance`, items: glance } : null,
    news.length ? { t: 'Local news', items: news } : null,
    group('Cities and towns', 'towns', 8), group('Schools and colleges', 'schools', 6), group('Libraries', 'library', 4, 'library'),
    group('Hospitals', 'health', 5), group('Things to see', 'see', 6), group('Getting around', 'go', 3),
    { t: 'Get things done', items: [
      c && c.state ? { t: `${c.state} state services`, d: 'Licenses, taxes, benefits and the state\'s agencies.', u: `https://www.usa.gov/states/${c.state.toLowerCase().replace(/[^a-z]+/g, '-')}` } : null,
      { t: 'Find your local governments', d: 'City, county and state offices for your address.', u: 'https://www.usa.gov/local-governments', near: 'townhall' },
      { t: 'Driver’s license and registration', d: 'Your state’s motor vehicle office.', u: 'https://www.usa.gov/state-motor-vehicle-services' },
      { t: 'Register to vote', d: 'Check or update your registration.', u: 'https://vote.gov/' },
      { t: 'Benefits and help', d: 'Food, housing, health and money programs.', u: 'https://www.usa.gov/benefits' },
      { t: 'Help near you: 211', d: 'Local help with food, rent and bills.', u: 'https://211.org/' },
      { t: 'Library', d: 'Find the nearest branch on the map.', u: `https://www.google.com/search?q=${encodeURIComponent(`${hereName()} public library`)}`, near: 'library' }].filter(Boolean) },
    { t: 'Safety', items: [
      { t: 'Emergency: call 911', u: 'tel:911' },
      { t: 'Crisis line: call or text 988', u: 'tel:988' },
      { t: 'Forecast and warnings', d: 'The National Weather Service page for this spot.', u: `https://forecast.weather.gov/MapClick.php?lat=${o.lat.toFixed(2)}&lon=${o.lon.toFixed(2)}` },
      { t: 'Get ready for emergencies', d: 'Ready.gov checklists.', u: 'https://www.ready.gov/' }] },
  ].filter(Boolean), calendars: city && st ? [
    { t: `Eventbrite: ${city}`, d: 'Ticketed and free public events.', u: `https://www.eventbrite.com/d/${st}--${encodeURIComponent(city.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}/events/` },
    { t: `Meetup groups near ${city}`, d: 'Clubs and circles that meet regularly.', u: `https://www.meetup.com/find/?location=us--${st}--${encodeURIComponent(city)}&source=EVENTS` }] : [] };
}
function handoffs() {                              // the same town, handed to the apps that do each job
  const c = me.county || {}, city = cityName(), state = c.state || (me.town && me.town.admin) || '';
  if (!city) return [];
  const short = encodeURIComponent(`${city}${c.st ? ', ' + c.st : ''}`), long = encodeURIComponent(`${city}${state ? ', ' + state : ''}`);
  return [
    { t: 'Eat and drink', items: [
      { t: 'Find a place to eat', d: 'Reviews and menus on Yelp.', u: `https://www.yelp.com/search?find_desc=Restaurants&find_loc=${short}`, near: 'restaurant' },
      { t: 'Reserve a table', d: 'OpenTable.', u: `https://www.opentable.com/s?term=${short}` },
      { t: 'Order delivery', d: 'DoorDash.', u: 'https://www.doordash.com/' },
      { t: 'Order delivery', d: 'Uber Eats.', u: 'https://www.ubereats.com/' }] },
    { t: 'Stay and drive', items: [
      { t: 'Hotels', d: 'Booking.com.', u: `https://www.booking.com/searchresults.html?ss=${long}`, near: 'hotel' },
      { t: 'Homes to rent', d: 'Airbnb.', u: `https://www.airbnb.com/s/${encodeURIComponent(city)}--${c.st || ''}/homes` },
      { t: 'Rent a car', d: 'Kayak.', u: `https://www.kayak.com/cars/${encodeURIComponent(city)},${c.st || ''}`, near: 'carrental' },
      { t: 'Roads, closures and traffic cameras', d: 'Your state’s 511, from the Federal Highway Administration’s list.', u: 'https://www.fhwa.dot.gov/trafficinfo/', near: 'fuel' }] },
    { t: 'Work', items: [
      { t: 'Jobs nearby', d: 'Indeed.', u: `https://www.indeed.com/jobs?l=${short}` },
      { t: 'Jobs nearby', d: 'LinkedIn.', u: `https://www.linkedin.com/jobs/search/?location=${long}` },
      { t: 'Local government jobs', d: 'GovernmentJobs.com.', u: `https://www.governmentjobs.com/jobs?location=${short}` },
      { t: 'Federal jobs', d: 'USAJOBS.', u: `https://www.usajobs.gov/Search/Results?l=${long}` }] },
    { t: 'Buy and sell', items: [
      { t: 'Facebook Marketplace', u: 'https://www.facebook.com/marketplace/' },
      { t: 'Craigslist', u: 'https://www.craigslist.org/' },
      { t: 'OfferUp', u: 'https://offerup.com/' },
      { t: 'Nextdoor: for sale and free', u: 'https://nextdoor.com/for_sale_and_free/' }] },
    { t: 'News', items: [
      { t: `Headlines about ${hereName()}`, d: 'Google News.', u: `https://news.google.com/search?q=${encodeURIComponent(`"${hereName()}" ${state}`)}&hl=en-US&gl=US&ceid=US:en` }] },
  ];
}

// "what should we do?": each idea is a set of place kinds plus a test for events
const KIDS = /bab(y|ies)|child|kid|famil|teen|preschool|toddler|storytime/i;
const evening = (e) => !e.ad && e.S.getHours() >= 17;
const IDEAS = [
  ['tonight', 'Tonight', '#e09600', ['restaurant', 'bar', 'cinema', 'theatre', 'arts', 'icecream', 'bowling'], (e) => inRange(e, [now(), addDays(startOfDay(now()), 1)])],
  ['date', 'Date night', '#d6457a', ['restaurant', 'cafe', 'bar', 'icecream', 'cinema', 'theatre', 'arts', 'museum', 'gallery', 'garden', 'viewpoint', 'bowling', 'icerink', 'books'],
    (e) => evening(e) && !KIDS.test(`${e.t} ${e.who || ''} ${e.g || ''}`)],
  ['kids', 'With kids', '#2f9e5b', ['playground', 'library', 'park', 'pool', 'icerink', 'museum', 'icecream', 'nature'], (e) => KIDS.test(`${e.t} ${e.who || ''} ${e.g || ''}`)],
  ['free', 'Free', '#12909c', ['park', 'nature', 'garden', 'playground', 'library', 'artwork', 'memorial', 'historic', 'viewpoint', 'dogpark', 'outgym', 'track'], (e) => e.c === 'library'],
  ['rainy', 'Rainy day', '#3b7dd8', ['library', 'museum', 'gallery', 'cinema', 'theatre', 'arts', 'bowling', 'icerink', 'sportscentre', 'fitness', 'pool', 'books', 'cafe', 'community'],
    (e) => e.c === 'library'],
  ['outside', 'Outside', '#2f9e5b', ['park', 'nature', 'garden', 'viewpoint', 'dogpark', 'pitch', 'track', 'golf', 'cgarden', 'playground'], null],
  ['breakfast', 'Breakfast', '#e4572e', ['cafe', 'bakery', 'restaurant', 'fastfood'], null, (p) => mealFit(p, 'breakfast')],
  ['lunch', 'Lunch', '#e4572e', ['restaurant', 'fastfood', 'cafe'], null, (p) => mealFit(p, 'lunch')],
  ['dinner', 'Dinner', '#e4572e', ['restaurant', 'fastfood', 'bar'], null, (p) => mealFit(p, 'dinner')],
  ['coffee', 'Coffee', '#8a5a2b', ['cafe', 'bakery', 'fastfood', 'restaurant'], null, (p) => (p.kind === 'cafe' ? !onlyOther(p, COFFEE) : COFFEE.test(`${p.name} ${p.extra || ''}`.replace(/\bcaf[eé]\b/gi, ' ')))],      // a restaurant called "Cafe" is not a coffee shop
  ['drinks', 'Drinks', '#8a52d9', ['bar', 'restaurant'], null, (p) => p.kind === 'bar' || DRINKS.test(`${p.name} ${p.extra || ''}`.replace(NOT_A_BAR, ' '))],
  ['dessert', 'Dessert', '#d6457a', ['icecream', 'bakery', 'cafe', 'fastfood'], null, (p) => p.kind === 'icecream' || p.kind === 'bakery' || SWEET.test(`${p.name} ${p.extra || ''}`.replace(/(crab|rice|fish|potato|johnny|hot) ?cakes?|pizza[^,]*\bpie\b|(pot|meat|shepherd'?s) pies?/gi, ' '))],      // a crab cake is not dessert, nor a pizza pie
];
const COFFEE = /coffee|espresso|roastery|\bcaf[eé]\b|starbucks|dunkin|peet'?s/i;
const DRINKS = /\b(bar|pub|tavern|taproom|brewery|brewing|brewpub|gastropub|saloon|lounge|cocktails?|wine|beer garden|biergarten|cantina|distillery)\b/i;
const NOT_A_BAR = /bar[- ]?b[- ]?q(ue)?|(burger|salad|sushi|juice|noodle|taco|poke|snack|coffee|espresso|candy|dessert|bagel|sandwich|pizza|ramen|smoothie|tea|milk|oxygen|nail) bar/gi;
const SWEET = /ice cream|gelato|frozen yogurt|froyo|dessert|donut|doughnut|cookie|cupcake|cheesecake|\bcakes?\b|cakery|pastry|chocolate|\bcand(y(?!['’]s)|ies)\b|bubble tea|boba|crepe|creamery|\bpie\b|sweets?\b/i;
const onlyOther = (p, re) => { const what = (p.extra || '').split(',').map((x) => x.trim()).filter(Boolean); return what.length > 0 && !re.test(`${p.name} ${p.extra}`) && what.every((x) => SNACK.test(x)); };   // a cafe that is really a juice or bubble tea counter
const ideaOf = (k) => IDEAS.find((i) => i[0] === k);

// meals: the right kind of place and, where its hours are known, open for at least part of the meal
const MEALS = { breakfast: [390, 630], lunch: [660, 870], dinner: [1020, 1290] };      // 6:30-10:30 AM, 11 AM-2:30 PM, 5-9:30 PM, in minutes
const MORNING = /breakfast|brunch|bagel|donut|doughnut|pancake|waffle|diner|coffee|bakery|pastry|crepe|biscuit/i;
const SNACK = /^(coffee( shop)?|tea|bubble tea|juice|smoothie|donut|doughnut|ice cream|frozen yogurt|dessert|cookie|pretzel|candy|açaí|pastry|cake|chocolate)$/i;
const mealOver = (meal) => { const t = now(); return meal !== 'dinner' && t.getHours() * 60 + t.getMinutes() >= MEALS[meal][1]; };      // today's is done: think about tomorrow's. A late dinner is still tonight's
let planPlus = null;                 // set while "Plan my day" is choosing: 0 today, 1 tomorrow
function mealFit(p, meal) {
  const [a, b] = MEALS[meal], t = now();
  const plus = planPlus != null ? planPlus : meal === 'dinner' && t.getHours() < 4 ? -1 : mealOver(meal) ? 1 : 0;      // before 4 AM, dinner still means last night's
  const day = ((t.getDay() + 6) % 7 + plus + 7) % 7;
  const week = p.hours ? weekHours(p.hours) : null;
  const open = week ? week[day].some(([s, e]) => s <= (meal === 'breakfast' ? (day >= 5 ? 630 : 540) : b - 45) && e >= a + 45) : null;       // null: the hours are not on the map. Breakfast means open by 9, or by 10:30 on a weekend
  if (open === false) return false;
  const what = (p.extra || '').split(',').map((x) => x.trim()).filter(Boolean), snack = what.length > 0 && what.every((x) => SNACK.test(x));
  if (meal === 'breakfast') {
    const morning = MORNING.test(`${p.name} ${p.extra || ''}`);
    if (snack && !morning) return false;           // a bubble tea or juice counter is not breakfast; a coffee shop is
    return p.kind === 'cafe' || p.kind === 'bakery' || morning || open === true;   // a restaurant counts only if it serves breakfast food or is known to be open
  }
  if (snack) return false;                         // a bubble tea counter is not lunch
  if (p.kind === 'cafe') return what.length > 0;   // a cafe that lists food
  if (p.kind === 'bar') return what.length > 0;    // a bar with a kitchen
  return true;
}
function mealRank(p, meal) {                       // within a meal: places made for it first, and open now ahead of closed
  const made = meal !== 'breakfast' || p.kind === 'cafe' || p.kind === 'bakery' || MORNING.test(`${p.name} ${p.extra || ''}`) ? 0 : 2;
  const st = mealOver(meal) ? null : openState(p);
  return made + (st && !st.open ? 1 : 0);
}
function placeRank(p) {                            // how the current filter orders places before distance: meals have their own rule; coffee, drinks and dessert put open places first
  if (MEALS[filter]) return mealRank(p, filter);
  const idea = ideaOf(filter), st = idea && idea[5] ? openState(p) : null;
  return st && !st.open ? 1 : 0;
}
// The shape of a day: what people reach for at each part of it. The part you are in leads, and the rest of the day follows.
const DAY = [['Morning', 300, 660, ['breakfast', 'coffee']], ['Midday', 660, 870, ['lunch', 'air']], ['Afternoon', 870, 1020, ['coffee', 'air', 'dessert']],
  ['After work', 1020, 1170, ['active', 'drinks', 'dinner']], ['Evening', 1170, 1440, ['dinner', 'tonight', 'dessert']]];
const TIMED = ['breakfast', 'lunch', 'dinner', 'coffee', 'drinks', 'dessert'];      // kinds of place whose opening hours the map usually lists
const partLabel = (name, d) => (name === 'After work' && [0, 6].includes(d.getDay()) ? 'Early evening' : name);      // nobody is leaving work on a Saturday
const partKeys = (name, keys, m, air) => keys.map((k) => (k === 'air' ? air : k === 'dinner' && name === 'Evening' && m >= 1290 ? 'drinks' : k));      // kitchens close around 9:30: drinks then
function dayPlan() {
  const t = now(), m = t.getHours() * 60 + t.getMinutes(), air = wx && wx.rough ? 'rainy' : 'outside';
  let i = DAY.findIndex(([, a, b]) => m >= a && m < b);
  const early = i < 0;                             // the small hours: the morning is still ahead
  if (early) i = 0;
  const walk = pos && !me.away, near = (p) => !walk || metersBetween(pos, p) <= 1600;
  const count = (k, on) => {                       // now: only places the map lists as open. Later in the day: is there anything at all
    const [, label, color] = filterMeta(k), list = placesOf(k).filter(near);
    if (!on) return { k, label, color, n: list.length, note: '' };
    if (!TIMED.includes(k)) return { k, label, color, n: list.length, note: `${list.length}${walk ? ' within a walk' : ' nearby'}` };
    const open = list.filter((p) => { const st = openState(p); return st && st.open; }).length, unknown = list.filter((p) => !openState(p)).length;
    return { k, label, color, n: open + unknown, note: open ? `${open} open now${walk ? ' within a walk' : ''}` : `${unknown} with no hours listed` };
  };
  const blocks = DAY.slice(i).map(([name, from, , keys], j) => {
    const on = j === 0 && !early;
    return { name: partLabel(name, t), from, on, walk, items: partKeys(name, keys, on ? m : 0, air).map((k) => count(k, on)).filter((x) => x.n) };
  }).filter((b) => b.items.length);
  if (early) {                                     // after midnight: what is listed open at this hour, if anything
    const late = ['drinks', 'dinner', 'coffee'].map((k) => count(k, true)).filter((x) => /open now/.test(x.note)).map((x) => (x.k === 'dinner' ? { ...x, label: 'Food' } : x));      // nobody calls it dinner at 3 AM
    if (late.length) blocks.unshift({ name: 'Late night', from: 0, on: true, walk, items: late });
    else blocks.quiet = true;
  }
  return blocks;
}
const DAY_AT = { Morning: 480, Midday: 750, Afternoon: 930, 'After work': 1050, Evening: 1170 };      // a usual time for each part of the day
let dayDraft = null;
function openAt(p, min, plus = 0) {              // is this place open at that time of day? null when the map does not say
  const week = p.hours ? weekHours(p.hours) : null;
  if (!week) return null;
  const d = ((now().getDay() + 6) % 7 + plus) % 7;
  return week[d].some(([a, b]) => min >= a && (min + 30 <= b || b >= 1440)) || week[(d + 6) % 7].some(([, b]) => b > 1440 && min + 30 <= b - 1440);
}
function draftDay(plus, auto) {
  const t = now(), m = t.getHours() * 60 + t.getMinutes(), air = !plus && wx && wx.rough ? 'rainy' : 'outside', day = addDays(t, plus);      // today's weather says nothing about tomorrow
  const parts = DAY.filter(([, , b]) => plus || m < b - 20).map(([name, , b, keys]) => {
    const at = plus || m < DAY_AT[name] ? DAY_AT[name] : Math.min(b - 15, Math.ceil((m + 10) / 15) * 15);      // the part you are in starts from now
    return { name, label: partLabel(name, day), use: true, k: 0, pid: null, keys: partKeys(name, keys, plus ? 0 : at, air), at };
  });
  dayDraft = { plus, parts, made: Date.now(), auto: !!auto, day: dayKey() };
  if (!parts.length && !plus) draftDay(1, true);       // today is over: plan tomorrow
}
let chainOf = null, chainFor = null;
function isChain(p) {                             // the map has no "chain" tag: a name on three or more places here is one
  if (chainFor !== places) { chainFor = places; chainOf = new Map(); for (const q of places) chainOf.set(q.name, (chainOf.get(q.name) || 0) + 1); }
  return p.kind === 'fastfood' || chainOf.get(p.name) >= 3;
}
const OUTDOOR_SPORT = ['pitch', 'track', 'golf', 'outgym'];
function dayCands(part) {                         // places for one part of the day, best first
  const o = origin(), key = part.keys[part.k], rough = !dayDraft.plus && wx && wx.rough;
  let list;
  planPlus = dayDraft.plus;
  try { list = placesOf(key); } finally { planPlus = null; }
  const cost = (p) => {                           // distance, with a handicap in meters for each reason to prefer somewhere else
    const d = metersBetween(o, p);
    return d - (me.saved[p.id] && d < 3000 ? 1e6 : 0)                            // a saved place nearby always leads
      + (openAt(p, part.at, dayDraft.plus) === true ? 0 : 400)                   // listed open then, over a nearer place whose hours are not on the map
      + (MEALS[key] && mealRank(p, key) >= 2 ? 400 : 0)                          // made for this meal, over merely open
      + (isChain(p) ? 300 : 0)                                                   // a local place over a chain, for a day you are planning
      + (rough && OUTDOOR_SPORT.includes(p.kind) ? 5000 : 0);                    // no outdoor court in bad weather
  };
  return list.filter((p) => openAt(p, part.at, dayDraft.plus) !== false).map((p) => [cost(p), p]).sort((a, b) => a[0] - b[0]).slice(0, 12).map(([, p]) => p);
}
function daySheet() {
  if (!dayDraft) draftDay(0);
  const d = dayDraft, used = new Set(), names = new Set(), keep = $('#sheet').hidden ? 0 : $('#sheet').scrollTop;
  const rows = d.parts.map((part, idx) => {
    const cands = dayCands(part).filter((p) => !used.has(p.id)), p = cands.find((x) => x.id === part.pid) || cands.find((x) => !names.has(x.name)) || cands[0] || null;      // not two branches of the same place in one day
    part.pid = part.pick = p ? p.id : null;
    if (p && part.use) { used.add(p.id); names.add(p.name); }
    const label = filterMeta(part.keys[part.k])[1], st = p ? openAt(p, part.at, d.plus) : null;
    const kinds = part.keys.length > 1 ? `<div class="pkinds">${part.keys.map((k, j) => `<button class="pill${j === part.k ? ' on' : ''}" data-act="day-kind" data-i="${idx}" data-j="${j}" aria-pressed="${j === part.k}">${esc(filterMeta(k)[1])}</button>`).join('')}</div>` : '';
    const pick = p ? `<div class="ppick" style="--c:${p.g.color}"><b>${esc(p.name)}</b><small>${esc([me.saved[p.id] ? 'Saved' : '', st === true ? 'Listed open then' : 'Hours not listed', cap(p.extra) || p.addr, awayText(p)].filter(Boolean).join(' · '))}</small></div>
        <div class="pbtns">${cands.length > 1 ? `<button class="near" data-act="day-next" data-i="${idx}">Another</button>` : ''}<button class="near" data-act="show-on-map" data-id="${esc(p.id)}">On the map</button></div>`
      : `<p class="fine" style="margin:8px 0 0">Nothing listed for ${esc(label.toLowerCase())} around here at that hour.</p>`;
    return `<li class="pday${part.use ? '' : ' skip'}"><div class="phead"><b>${esc(part.label || part.name)}</b><span>${esc(hm(part.at))}</span><button class="near" data-act="day-skip" data-i="${idx}">${part.use ? 'Skip' : 'Add back'}</button></div>
      ${part.use ? kinds + pick : ''}</li>`;
  });
  const n = d.parts.filter((x) => x.use && x.pick).length;
  openSheet(`<h3>Plan my day</h3>
    <div class="pkinds" style="margin:0 0 10px"><button class="pill${d.plus ? '' : ' on'}" data-act="day-when" data-plus="0" aria-pressed="${!d.plus}">Today</button><button class="pill${d.plus ? ' on' : ''}" data-act="day-when" data-plus="1" aria-pressed="${!!d.plus}">Tomorrow</button></div>
    <p class="fine">${d.auto ? 'Today is nearly over, so this is tomorrow. ' : ''}One pick for each part of the day: saved places near you first, then places listed open at that time, nearest first.${!d.plus && wx && wx.rough ? ' In this weather, indoor places come first.' : ''} Swap any of them and skip what you don't want.</p>
    <ol class="pdays">${rows.join('')}</ol>
    <button class="primary" data-act="day-save"${n ? '' : ' disabled'}>${n ? `Save a plan with ${plural(n, 'stop')}` : 'Nothing picked'}</button>`);
  $('#sheet').scrollTop = keep;
}
function saveDay() {
  const d = dayDraft, day = addDays(now(), d.plus), dk = dayKey(day), hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const stops = d.parts.filter((x) => x.use && x.pick && byId.get(x.pick)).map((x) => { const p = byId.get(x.pick); return { n: p.name, lat: p.lat, lon: p.lon, pid: p.id, at: x.at, w: filterMeta(x.keys[x.k])[1] }; });
  if (!stops.length) return;
  const end = stops[stops.length - 1].at + 75;
  const plan = { id: 'm' + uid(), mine: true, t: `${day.toLocaleDateString([], { weekday: 'long' })}: my day`, s: `${dk}T${hhmm(stops[0].at)}`,
    e: `${end >= 1440 ? dayKey(addDays(day, 1)) : dk}T${hhmm(end % 1440)}`, v: stops[0].n, lat: stops[0].lat, lon: stops[0].lon, pid: stops[0].pid, n: '', stops };
  me.plans.push(plan); save(); dayDraft = null;
  render(); eventSheet(plan.id); toast('Plan saved. It is under Mine and on your map.');
}
function airCue() {                                // one plain line on what the weather means for going out
  if (!wx) return '';
  const h = now().getHours();
  if (wx.rough) {
    const why = wx.code >= 95 ? 'Thunderstorms' : wx.code >= 71 && wx.code <= 77 || wx.code === 85 || wx.code === 86 ? 'Snowing' : wx.code >= 61 ? 'Raining' : wx.temp > 97 ? 'Very hot' : wx.temp < 25 ? 'Very cold' : 'Very windy';
    return `${why}. Indoor ideas are shown in place of outdoor ones.`;
  }
  if (wx.code <= 3 && wx.temp >= 50 && wx.temp <= 88 && !(wx.wind > 20) && h >= 7 && h < 19) return 'Dry and mild right now.';
  if (wx.temp < 40) return 'Cold out.';
  return '';
}
function ideaOrder() {                             // lead with the food and drink that suit the hour, then the hour and the weather
  const t = now(), h = t.getHours(), m = h * 60 + t.getMinutes(), first = wx && wx.rough ? 'rainy' : h >= 15 ? 'tonight' : 'outside';
  const food = m < 630 ? ['breakfast', 'coffee', 'lunch', 'dinner', 'dessert', 'drinks'] : m < 870 ? ['lunch', 'coffee', 'dinner', 'dessert', 'drinks', 'breakfast']
    : m < 1020 ? ['coffee', 'dinner', 'dessert', 'drinks', 'breakfast', 'lunch'] : m < 1290 ? ['dinner', 'drinks', 'dessert', 'coffee', 'breakfast', 'lunch']
    : ['drinks', 'dessert', 'dinner', 'breakfast', 'coffee', 'lunch'];
  const rank = (k) => { const i = food.indexOf(k); return i >= 0 ? (i < 3 ? i : i + 1) : k === first ? 3 : 10; };      // three to eat or drink, the idea for the hour, then the rest
  return IDEAS.slice().sort((x, y) => rank(x[0]) - rank(y[0]));
}

// one-tap links to the things you already use; Daylight only stores the label and the address you type
function linkSheet() {
  openSheet(`<h3>Add a shortcut</h3>
    <p class="fine">Anything you open often: your bank, your gym, a game account, a rewards card, an assistant. Daylight keeps the link on this phone and just opens it.</p>
    <form data-form="link"><label class="lab" for="lt">Name</label><input class="field" id="lt" name="t" required maxlength="30" placeholder="Gym schedule">
      <label class="lab" for="lu">Web address</label><input class="field" id="lu" name="u" required inputmode="url" autocapitalize="off" autocomplete="off" placeholder="example.com/schedule">
      <button class="primary">Add</button></form>`);
}

// two national feeds any county's paper can carry
const titleCase = (s) => String(s).toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\b(At|Near|Of|And|The|Nr|Ab|Bl)\b/g, (m) => m.toLowerCase())
  .replace(/, ([A-Za-z]{2})\.?$/, (m, st) => ', ' + st.toUpperCase()).replace(/^./, (m) => m.toUpperCase());
async function femaRecent(fips) {                  // federal disaster declarations covering this county in the past year
  const since = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const filter = `fipsStateCode eq '${fips.slice(0, 2)}' and fipsCountyCode eq '${fips.slice(2)}' and declarationDate ge '${since}'`;
  const j = await fetchJSON(`https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries?$filter=${encodeURIComponent(filter)}&$orderby=${encodeURIComponent('declarationDate desc')}&$top=20&$select=disasterNumber,declarationTitle,declarationDate,incidentType`, {}, 9000);
  const seen = new Set();
  return (j.DisasterDeclarationsSummaries || []).filter((d) => !seen.has(d.disasterNumber) && seen.add(d.disasterNumber)).slice(0, 4)
    .map((d) => ({ type: d.incidentType || 'Disaster', title: titleCase(d.declarationTitle || ''), at: Date.parse(d.declarationDate) }));
}
async function quakesNear(c) {                     // felt-size earthquakes within about 75 miles, past week
  const q = new URLSearchParams({ format: 'geojson', starttime: new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), latitude: c.lat.toFixed(2), longitude: c.lon.toFixed(2),
    maxradiuskm: 120, minmagnitude: 2.5, orderby: 'time', limit: 3 });
  const j = await fetchJSON('https://earthquake.usgs.gov/fdsnws/event/1/query?' + q, {}, 9000);
  return (j.features || []).map((f) => ({ mag: f.properties.mag, place: String(f.properties.place || '').replace(/^\d+ km [A-Z]+ of /, ''), at: f.properties.time }));
}
function showStorage() {                           // how much room Daylight takes, in plain numbers
  const el = $('#storage');
  if (!el) return;
  const mine = Math.max(1, Math.round(JSON.stringify(me).length / 1024));
  const say = (bytes) => { el.textContent = `${bytes ? `Daylight is using about ${(bytes / 1048576).toFixed(1)} MB on this phone: the app itself, the last area of the map and the last edition of the paper. ` : ''}Your own things (plans, circles, notes, saved places) take ${mine} KB. Nothing piles up: each new area or edition replaces the one before.`; };
  if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then((e) => say(e.usage || 0)).catch(() => say(0)); else say(0);
}
const QS = new URLSearchParams(location.search);
let linkCounty = null;
async function openShared() {                      // #p= points at one place: show it on the map
  const m = /^#p=(.+)$/.exec(location.hash);
  if (!m || !me.town) return;
  let d = null;
  try { d = JSON.parse(unb64(m[1])); } catch { return; }
  if (!d || typeof d.lat !== 'number' || typeof d.lon !== 'number') return;
  history.replaceState(null, '', location.pathname + location.search);
  await loadData();
  const near = places.filter((p) => Math.abs(p.lat - d.lat) < 0.003 && Math.abs(p.lon - d.lon) < 0.004);
  const hit = near.find((p) => p.name === d.n && p.kind === d.k) || near.find((p) => p.name === d.n);
  focus = hit || { lat: d.lat, lon: d.lon };
  if (hit) filter = hit.g.id;
  tab = 'map'; render();
  if (hit) placeSheet(hit.id); else toast(`${String(d.n || 'That place').slice(0, 40)} is around here`);
}
async function readLink() {                        // ?c=<county code> opens straight into that county
  const want = QS.get('c');
  if (want && /^\d{5}$/.test(want) && (!me.county || me.county.fips !== want)) {
    await loadCounties().catch(() => {});
    const c = countyByFips(want);
    if (c && !me.town) await goToPlace({ name: c.name, admin: c.state, lat: c.lat, lon: c.lon, county: c, seat: true });
    else if (c) {
      linkCounty = c;
      return openSheet(`<h3>${esc(c.name)}, ${esc(c.state)}</h3>
        <p>This link is for ${esc(c.name)}. You're set to ${esc(hereName())}.</p>
        <button class="primary" data-act="switch-county">Go to ${esc(c.name)}</button>
        <button class="ghost" data-act="close-sheet">Stay in ${esc(hereName())}</button>`);
    }
  }
  return openShared();
}

// ------------------------------------------------------------------ staying current
// Nothing is pushed to the phone. Daylight asks again each time it is opened, and every five minutes while it stays open.
const APP_V = 47;
const K_BIKES = 'daylight.bikes';
let liveAt = 0, liveJob = null, vCheckAt = 0, vToasted = false, bikeStatus = null, newSince = 0;
const normName = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const typingNow = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes((document.activeElement || {}).tagName);

async function tribeLive(src) {    // a calendar that publishes The Events Calendar's JSON feed and lets a browser read it
  const out = [], until = dayKey(addDays(now(), src.live.days || 60));
  for (let page = 1; page <= (src.live.pages || 3); page++) {
    const q = new URLSearchParams({ per_page: src.live.per || 50, page, start_date: 'now', end_date: `${until} 23:59:59`, via: location.host });
    const j = await fetchJSON(`${src.live.base}/wp-json/tribe/events/v1/events?${q}`, {}, 10000);
    for (const r of j.events || []) {
      const v = r.venue && !Array.isArray(r.venue) ? r.venue : {};
      const e = { id: src.live.prefix + r.id, t: plain(r.title).slice(0, 120), s: String(r.start_date).replace(' ', 'T').slice(0, 16),
        e: String(r.end_date || '').replace(' ', 'T').slice(0, 16), u: r.url, c: src.live.cat, src: src.id, d: firstSentences(plain(r.description), 260) };
      if (r.all_day) e.ad = true;
      if (v.venue) e.v = plain(v.venue).slice(0, 80);
      if (v.address) e.a = plain(v.address).slice(0, 80);
      const g = (r.categories || [])[0];
      if (g && g.name) e.g = plain(g.name).slice(0, 40);
      const la = parseFloat(v.geo_lat), lo = parseFloat(v.geo_lng), hit = e.v ? placeByName.get(normName(e.v)) : null;
      if (isFinite(la) && isFinite(lo) && (la || lo)) { e.lat = +la.toFixed(5); e.lon = +lo.toFixed(5); }
      else if (hit) { e.lat = hit.lat; e.lon = hit.lon; }
      if (e.t && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(e.s) && /^https?:\/\//.test(e.u || '')) out.push(e);
    }
    if (page >= (j.total_pages || 1)) break;
  }
  return out;
}
function refreshLive(force) {      // re-read the calendars that answer a phone directly; the others keep their last snapshot
  if (liveJob) return liveJob;
  const srcs = ((eventsMeta && eventsMeta.sources) || []).filter((s) => s.live && s.live.type === 'tribe');
  if (!srcs.length || (!force && Date.now() - liveAt < (tab === 'events' ? 30 : 120) * 60000)) return Promise.resolve();      // half an hour while you are reading the calendar, two hours otherwise
  liveJob = Promise.all(srcs.map((s) => tribeLive(s).then((list) => ({ s, list })).catch(() => null))).then((got) => {
    let changed = false;
    for (const g of got) {
      if (!g || (!g.list.length && g.s.n > 3)) continue;      // an empty answer from a busy calendar is more likely a hiccup than the truth
      events = events.filter((e) => e.src !== g.s.id).concat(g.list.map(withTimes));
      g.s.n = g.list.length; g.s.ok = true; g.s.liveAt = Date.now(); changed = true;
    }
    liveAt = Date.now();
    if (changed && $('#sheet').hidden && !typingNow()) { if (tab === 'map') { drawMarkers(); renderDeck(); } else render(); }
  }).finally(() => { liveJob = null; });
  return liveJob;
}
async function checkVersion() {    // a newer Daylight has shipped: load it, unless you are in the middle of something
  if (Date.now() - vCheckAt < 10 * 60000) return;
  vCheckAt = Date.now();
  try {
    const j = await fetchJSON('version.json?t=' + Date.now(), { cache: 'no-store' }, 6000);
    if (!(j.v > APP_V)) return;
    if (!$('#sheet').hidden || typingNow()) { vCheckAt = 0; return; }
    if (sessionStorage.getItem('daylight.tried') === String(j.v)) { if (!vToasted) { vToasted = true; toast('A new version is ready. Close and reopen Daylight.'); } return; }
    sessionStorage.setItem('daylight.tried', String(j.v));
    try { sessionStorage.setItem('daylight.tab', tab); } catch { /* fine */ }      // come back to the tab you were on
    location.replace(`${location.pathname}?u=${j.v}${location.hash}`);
  } catch { /* offline, or no version file */ }
}
async function bikesAt(p) {        // live counts for one bikeshare dock, from the system's open feed
  const cfg = pack && paperCfg && paperCfg.bikeshare;
  if (!cfg) return null;
  let info = readJSON(K_BIKES);
  if (!info || info.id !== pack.id || Date.now() - info.at > 7 * 864e5) {
    const j = await fetchJSON(cfg.info, {}, 15000), b = pack.bbox;
    info = { id: pack.id, at: Date.now(), st: j.data.stations.filter((s) => s.lat > b[0] - 0.03 && s.lat < b[2] + 0.03 && s.lon > b[1] - 0.03 && s.lon < b[3] + 0.03)
      .map((s) => [s.station_id, +s.lat.toFixed(5), +s.lon.toFixed(5), s.name]) };
    writeJSON(K_BIKES, info);
  }
  let best = null, near = 90;
  for (const s of info.st) { const d = km(p.lat, p.lon, s[1], s[2]) * 1000; if (d < near) { near = d; best = s; } }
  if (!best) return null;
  if (!bikeStatus || Date.now() - bikeStatus.at > 90000) {
    const j = await fetchJSON(cfg.status, {}, 15000);
    bikeStatus = { at: Date.now(), map: new Map(j.data.stations.map((s) => [s.station_id, s])) };
  }
  const s = bikeStatus.map.get(best[0]);
  return s ? { name: best[3], bikes: s.num_bikes_available || 0, ebikes: s.num_ebikes_available || 0, docks: s.num_docks_available || 0,
    open: s.is_renting !== 0 && s.is_installed !== 0, at: (s.last_reported || 0) * 1000, by: cfg.name } : null;
}
function showBikes(p) {
  bikesAt(p).then((b) => {
    const el = $('#livebox');
    if (!el || el.dataset.id !== p.id) return;
    el.innerHTML = !b ? 'No live count for this dock.' : !b.open ? '<b>This dock is out of service right now.</b>'
      : `<b>${esc(plural(b.bikes, 'bike'))}</b>${b.ebikes ? ` (${b.ebikes} electric)` : ''} · <b>${esc(plural(b.docks, 'open dock'))}</b>
        <span class="fine">${esc(b.by)}${b.at ? ' · ' + esc(clock(new Date(b.at))) : ''}</span>`;
  }).catch(() => { const el = $('#livebox'); if (el && el.dataset.id === p.id) el.textContent = 'The live count could not be reached.'; });
}
const paperUnread = () => !!paper && paper.key === paperKey() && (paper.posts.some((x) => x.at > (me.paperRead || 0)) || !!(paper.nws && paper.nws.alerts.length));
function markTabs() {
  document.querySelectorAll('#tabs button').forEach((b) => { b.classList.toggle('on', b.dataset.tab === tab); if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const pt = $('#tabs [data-tab="paper"]');
  const warn = !!(paper && paper.key === paperKey() && paper.nws && paper.nws.alerts.length);
  if (pt) {
    const dot = tab !== 'paper' && (paperUnread() || warn);
    pt.classList.toggle('dot', dot); pt.classList.toggle('alert', warn);
    if (dot) pt.setAttribute('aria-label', warn ? 'Paper, weather warning' : 'Paper, new stories'); else pt.removeAttribute('aria-label');
  }
  nativeChrome();
}
// The iPhone app has the system's tab bar over the page in place of the row of tabs. It is told which section is showing,
// whether this layout has a bar at all (the wide layout keeps its rail) and when a sheet is in front of it.
function nativeChrome() {
  if (!NATIVE || !NATIVE.chrome) return;
  const warn = !!(paper && paper.key === paperKey() && paper.nws && paper.nws.alerts.length);
  const s = { tabs: !!me.town && !wide(), covered: !$('#sheet').hidden, tab, badge: tab === 'paper' ? '' : warn ? 'alert' : paperUnread() ? 'dot' : '' };
  const key = JSON.stringify(s);
  if (key !== nativeChrome.last) { nativeChrome.last = key; NATIVE.chrome(s); }
}
// The iPhone app puts your saved places and your plans in iPhone search. The list is kept on the phone.
function nativeIndex() {
  if (!NATIVE || !NATIVE.spotlight) return;
  clearTimeout(nativeIndex.timer);
  nativeIndex.timer = setTimeout(() => {
    const items = [];
    for (const p of places) if (me.saved[p.id]) items.push({ id: 'p:' + p.id, title: p.name, text: ['Saved place', KIND[p.kind], p.addr].filter(Boolean).join(' · '), lat: p.lat, lon: p.lon });
    for (const pl of me.plans) { const e = withTimes(pl); if (e.E >= now()) items.push({ id: 'e:' + pl.id, title: pl.t, text: ['Your plan', whenText(e), pl.v].filter(Boolean).join(' · ') }); }
    const keep = [...Object.keys(me.saved).map((id) => 'p:' + id), ...me.plans.filter((pl) => withTimes(pl).E >= now()).map((pl) => 'e:' + pl.id)];      // saved places of counties that are not loaded stay findable
    const key = JSON.stringify([items, keep]);
    if (key !== nativeIndex.last) { nativeIndex.last = key; NATIVE.spotlight({ items, keep }); }
  }, 1500);
}
// The iPhone app keeps a copy of the day (where Daylight is set, the weather, what is on, the headlines, your saved places), so that
// Siri, Shortcuts, the widgets and Apple Intelligence can answer from it without the page. The copy stays on the phone.
function nativeDay(atOnce) {
  if (!NATIVE || !NATIVE.day || !me.town || loadState !== 'ready') return;      // not before the county's places and calendars are in: an empty copy would say nothing is on
  clearTimeout(nativeDay.timer);
  const send = () => {
    const o = origin(), t = now(), p = paper && paper.key === paperKey() ? paper : null, c = me.county, n = (p && p.nums) || {};
    const d = {
      place: { name: pack ? pack.name : me.town.name, county: c ? c.name : '', st: c ? c.st : pack ? pack.st : '', fips: c ? c.fips : pack ? pack.fips : '', lat: +o.lat.toFixed(3), lon: +o.lon.toFixed(3) },
      wx: wx ? { temp: wx.temp, text: wx.text, hi: n.hi == null ? null : n.hi, lo: n.lo == null ? null : n.lo, rain: n.rain == null ? null : n.rain, forecast: p && p.nws ? p.nws.periods.map((x) => `${x.name}: ${x.text}`).join('\n') : '' } : null,
      alerts: p && p.nws ? p.nws.alerts.map((a) => ({ event: a.event, headline: a.headline || '' })) : [],
      events: allEvents().filter((e) => !e.off && e.E > t && e.S < addDays(startOfDay(t), 9)).slice(0, 300).map((e) => ({ id: e.id, t: e.t, s: e.S.getTime(), e: e.E.getTime(), ad: !!e.ad, v: e.v || '', mine: !!e.mine })),
      stories: p ? [...p.posts].sort((a, b) => b.at - a.at).slice(0, 12).map((x) => ({ t: x.t, x: (x.x || '').slice(0, 240), u: x.u, src: x.src || '', at: x.at })) : [],
      companies: companiesHere().slice(0, 40).map(([t, n]) => ({ t, n })),
      saved: places.filter((x) => me.saved[x.id]).slice(0, 80).map((x) => ({ id: x.id, name: x.name, kind: KIND[x.kind] || '', addr: x.addr || '', lat: x.lat, lon: x.lon })),
    };
    const key = JSON.stringify(d);
    if (key !== nativeDay.last) { nativeDay.last = key; NATIVE.day({ at: Date.now(), ...d }); }
  };
  if (atOnce) send(); else nativeDay.timer = setTimeout(send, 1200);
}
// The iPhone app can put a few sentences on the day at the top of the paper. They are written on the phone, by the language model that is
// part of Apple Intelligence, from the weather, events and stories the paper already has. Nothing is sent anywhere. Where the phone has
// no such model, or it is turned off (or you turn this off in Settings), the paper is as it always was.
let mindState = '';
if (NATIVE && NATIVE.mind) NATIVE.mind().then((m) => { mindState = (m && m.state) || ''; }).catch(() => {});
const briefKey = () => (paper && paper.key === paperKey() ? `${paper.key}|${paper.posts.length ? [...paper.posts].sort((a, b) => b.at - a.at)[0].u : ''}|${paper.nws ? paper.nws.alerts.map((a) => a.event).join() : ''}|${now().getHours() >> 2}` : '');
function showBrief() {
  const el = $('#inbrief'), key = briefKey();
  if (!el || !key || !NATIVE || !NATIVE.brief) return;
  const put = (text) => { const box = $('#inbrief'); if (!box || briefKey() !== key) return; box.innerHTML = `<h2>IN BRIEF</h2><p>${esc(text)}</p><p class="src">Written on this iPhone by Apple Intelligence from the items below. It can be wrong.</p>`; box.hidden = false; };
  const had = readJSON(K_BRIEF);
  if (had && had.key === key) { put(had.text); return; }
  if (showBrief.job === key) return;
  showBrief.job = key;
  nativeDay(true);                 // the app writes from its copy of the day: make sure it has this one
  NATIVE.brief().then((r) => { if (r && r.text) { writeJSON(K_BRIEF, { key, text: r.text }); put(r.text); } }).catch(() => {}).finally(() => { if (showBrief.job === key) showBrief.job = ''; });
}
// The iPhone app is told which place or event is open, so that "this" means it when Siri is asked something while it is on screen.
function nativeShowing(s) {
  if (!NATIVE || !NATIVE.showing) return;
  const key = JSON.stringify(s || null);
  if (key !== nativeShowing.last) { nativeShowing.last = key; NATIVE.showing(s || {}); }
}
function openFound(k, tries) {       // a saved place or a plan tapped in iPhone search: open it once its county has loaded
  const id = k.slice(2), there = k[0] === 'e' ? findEvent(id) : byId.get(id);
  if (there) { if (k[0] === 'e') eventSheet(id); else placeSheet(id); }
  else if (tries > 0) setTimeout(() => openFound(k, tries - 1), 500);
}
function openPaper() { newSince = me.paperRead || 0; me.paperRead = Date.now(); save(); }

// ------------------------------------------------------------------ the paper
// A daily front page with no writer: every line is taken from a named source and laid out by rule.
let paper = readJSON(K_PAPER), paperJob = null, paperNone = '';      // paperNone: the edition that could not be fetched at all
const PROVERBS = [33, 22, 35, 27, 23, 35, 27, 36, 18, 32, 31, 28, 25, 35, 33, 33, 28, 24, 29, 30, 31, 29, 35, 34, 28, 28, 27, 28, 27, 33, 31];   // verses per chapter
const plain = (h) => { const d = document.createElement('textarea'); d.innerHTML = String(h || '').replace(/<[^>]+>/g, ' '); return d.value.replace(/\s+/g, ' ').trim(); };
function firstSentences(text, max = 210) {       // the opening of an excerpt, ending on a whole sentence whenever there is one
  const cutOff = /(\[…\]|\[\.\.\.\]|…|\.\.\.|Read more.*|Continue reading.*)$/i.test(text.trim());
  const t = text.replace(/\s*(\[…\]|\[\.\.\.\]|…|\.\.\.|Read more.*|Continue reading.*)$/i, '').trim();
  if (t.length <= max && !cutOff) return t;
  let end = -1;                                   // a sentence end: two lowercase letters or digits, a stop, then a capital (so "U.S." and "St." don't count)
  for (const m of t.matchAll(/[a-z0-9)][a-z0-9)”"’']*[.!?]["”’']?(?=\s+[A-Z“"0-9])/g)) { const i = m.index + m[0].length; if (i <= max && (m[0].length > 2 || m[0][0] === ')')) end = i; }
  if (end > 50) return t.slice(0, end);
  const cut = t.slice(0, max);
  return (t.length > max ? cut.slice(0, cut.lastIndexOf(' ')) : t) + '…';
}
const paperConf = () => paperCfg || (me.county ? { auto: true, title: 'THE DAYLIGHT', edition: `${me.county.name.toUpperCase()}, ${me.county.st} EDITION`, news: [], river: { county: me.county.fips } } : { auto: true, news: [] });
const paperSpot = () => (pack ? { lat: pack.center[0], lon: pack.center[1] } : { lat: +origin().lat.toFixed(2), lon: +origin().lon.toFixed(2) });
const paperKey = () => `${pack ? pack.id : me.county ? me.county.fips : liveKey(paperSpot())}|${dayKey()}|${me.verse === false ? 0 : 1}`;

const WIRE = /\/(sports|national|us-world|world|entertainment|nexstar|ap-[a-z]|video|contests?|sponsored|press-releases?|bestreviews|reviews|horoscopes?|automotive|lottery|weather-blog|podcasts?)[-\/]/i;
async function wpPosts(src) {      // a WordPress site's own public post list
  const n = src.n || 4, via = `&via=${encodeURIComponent(location.host)}`;   // "via" keeps a shared cache from handing us an answer addressed to another site
  const url = (extra, per) => `${src.rest}/wp-json/wp/v2/posts?per_page=${per}&_fields=title,link,date_gmt,excerpt${src.query ? '&' + src.query : ''}${extra}${via}`;
  const [rows, found] = await Promise.all([fetchJSON(url('', src.tv ? 30 : n * 2), {}, 8000),
    src.search ? fetchJSON(url('&search=' + encodeURIComponent(src.search), 6), {}, 8000).catch(() => []) : []]);
  const skip = src.skip ? new RegExp(src.skip, 'i') : null, oldest = Date.now() - (src.days || 7) * 864e5;
  const shape = (p) => ({ t: plain(p.title && p.title.rendered), x: firstSentences(plain(p.excerpt && p.excerpt.rendered)), u: p.link,
    at: Date.parse(p.date_gmt + 'Z'), src: src.name, role: src.role });
  const junk = src.prefer ? /\/(contests?|giveaways?|sponsored|classifieds?|obituar(y|ies)|horoscopes?|press-releases?)[-\/]|^(win |sponsored|giveaway|photos?:|asking eric|dear abby|ask amy|horoscopes?|today in history|crossword|letters?( to the editor)?:|editorial:|column:|obituar)/i : null;   // found sources are not hand-tuned, so drop the obvious non-news
  const spanish = (t) => /[¿¡]/.test(t) || (t.match(/\b(de|del|los|las|el|por|para|con|una|que|cómo|años|sus)\b/gi) || []).length >= 3;   // bilingual newsrooms post each story twice; the pages here are in English
  const ok = (p) => p.t && /^https:\/\//.test(p.u || '') && !(skip && skip.test(p.t)) && !(junk && (junk.test(p.u) || junk.test(p.t) || spanish(p.t)));
  let list = rows.map(shape).filter((p) => ok(p) && p.at > oldest);
  if (src.tv) {                                      // a station's feed mixes in national wire copy and sports: keep what it files as local
    const local = list.filter((p) => /\/local/i.test(p.u.replace(/^https?:\/\/[^/]+/, '')));      // in the path, not the station's own address
    list = local.length >= 2 ? local : list.filter((p) => !WIRE.test(p.u));
  }
  if (src.prefer) {                                  // stories that name this county or its towns go first
    const hit = (p) => (src.prefer.test(`${p.t} ${p.x}`) ? 1 : 0);
    const more = (Array.isArray(found) ? found : []).map(shape).filter((p) => ok(p) && p.at > Date.now() - 30 * 864e5 && hit(p) && !list.some((q) => q.u === p.u));
    list = [...more, ...list].sort((x, y) => hit(y) - hit(x) || y.at - x.at);
  }
  return list.slice(0, n);
}

// ---- a paper for any county: the county's own readable newsrooms, the nearest regional one, and a statewide one
let dir = null, rooms = null, autoScope = 'local';
async function countyDir() {        // the ready-made directory for this county (tools/build_directory.py): who is here, and whose news a phone can read
  const c = me.county, fips = c && c.fips;
  if (!c || pack) return null;
  if (dir && dir.fips === fips) { dirDone = fips; return dir; }
  let d = null;
  try {
    const r = await fetch(`data/dir/${fips}.json`);
    if (r.status === 404) d = {};                    // nothing is listed for this county
    else if (r.ok) d = await r.json();
  } catch { /* offline or cut short: ask again next time rather than remember an empty answer */ }
  if (!me.county || me.county.fips !== fips) return null;
  const got = { fips, links: (d && d.links) || {}, feeds: (d && d.feeds) || [], cals: (d && d.cals) || [] };
  dirDone = fips;
  if (!d) { if (tab === 'events' && $('#sheet').hidden && !typingNow()) render(); return got; }
  dir = got;
  if (tab === 'guide' && $('#sheet').hidden && !typingNow()) render();
  return dir;
}
let calFailed = '', dirDone = '';      // the county whose calendar file could not be read; the county whose directory has been asked for
async function autoCalendars() {    // what's on, from the calendars this county's own institutions publish; read ahead of time by the build job into one small file
  const c = me.county;
  if (eventsMeta && eventsMeta.auto && (!c || eventsMeta.auto !== c.fips)) { eventsMeta = null; setEvents([]); }      // you crossed into another county: its neighbor's events do not come along
  if (pack || !c || !dir || dir.fips !== c.fips || !dir.cals.length) return;
  if (eventsMeta && eventsMeta.auto === c.fips && Date.now() - eventsMeta.readAt < 3 * 3600e3) return;
  let j = null;
  try { j = await fetchJSON(`data/cal/${c.fips}.json`, {}, 10000); calFailed = ''; } catch { calFailed = c.fips; if (tab === 'events' && $('#sheet').hidden && !typingNow()) render(); return; }
  if (!j || !Array.isArray(j.events)) { calFailed = c.fips; if (tab === 'events' && $('#sheet').hidden && !typingNow()) render(); return; }
  if (!me.county || me.county.fips !== c.fips || pack) return;
  eventsMeta = { at: j.at, auto: c.fips, readAt: Date.now(), sources: (j.sources || []).filter((s) => /^https:\/\//.test(s.url || '')).map((s) => ({ ...s, ok: true })) };
  setEvents(j.events.filter((e) => e && e.t && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(e.s || '') && /^https:\/\//.test(e.u || '')).map((e) => {
    const hit = e.lat == null && e.v ? placeByName.get(normName(e.v)) : null;       // no coordinates given: match the venue to a place on the map
    return { ...e, c: ECAT[e.c] ? e.c : 'community', ...(hit ? { lat: hit.lat, lon: hit.lon } : {}) };
  }));
  if ($('#sheet').hidden && !typingNow()) { if (tab === 'map') { drawMarkers(); renderDeck(); } else render(); }
}
async function newsrooms() {        // statewide and regional newsrooms, checked by the same script
  if (!rooms) { try { rooms = (await fetchJSON('data/newsrooms.json', {}, 8000)).rooms || []; } catch { return []; } }
  return rooms;
}
function roomsNear(all, c, o) {     // the regional newsrooms worth reading from here, nearest first, and the statewide ones
  const state = all.filter((r) => r[3] === 's' && r[2] === c.st);
  const far = all.filter((r) => r[3] === 'r').map((r) => [km(o.lat, o.lon, r[4], r[5]), r]).sort((x, y) => x[0] - y[0]);
  let region = far.filter(([d, r]) => d < 180 && (r[2] === c.st || d < 65)).map(([, r]) => r);      // a station across the state line only if it is close
  if (!region.length && !state.length) region = far.filter(([, r]) => r[2] === c.st).slice(0, 1).map(([, r]) => r);
  return { state, region };
}
async function autoNews() {
  const c = me.county;
  if (!c) return [];
  const [d, all] = await Promise.all([countyDir(), newsrooms()]);
  if (!me.county || me.county.fips !== c.fips) return [];
  const o = paperSpot(), town = cityName();
  const words = [c.name.replace(/ city$/, ''), c.seat, town].filter((w) => w && w.length > 3).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));   // an independent city is "Alexandria city" on the list but "Alexandria" in a headline
  const prefer = words.length ? new RegExp(`\\b(${[...new Set(words)].join('|')})\\b`, 'i') : null;
  const out = [], hosts = new Set(), left = { news: 3, gov: 2, library: 1, schools: 1 };
  const add = (name, rest, role, extra) => {
    const h = rest.replace(/^https?:\/\/(www\.)?/, '');
    if (hosts.has(h)) return false;
    hosts.add(h); out.push({ name, rest, role, prefer, ...extra });
    return true;
  };
  for (const [name, rest, role, kind] of (d ? d.feeds : [])) {
    if (!(left[role] > 0)) continue;
    if (add(name, rest, role, role === 'news' ? { n: 4, tv: kind === 'tv', days: kind === 'tv' ? 3 : 7 } : { n: 2, days: 30 })) left[role]--;
  }
  const local = out.some((s) => s.role === 'news'), { state, region } = roomsNear(all, c, o);
  for (const r of region.slice(0, 1)) add(r[0], r[1], local ? 'region' : 'news', { n: local ? 3 : 5, tv: r[6] === 'tv', days: 3, search: c.name });
  const front = out.some((s) => s.role === 'news');                 // with nothing nearer, the statewide newsroom is the front page
  for (const r of state.slice(0, 1)) add(r[0], r[1], front ? 'state' : 'news', { n: front ? 3 : 5, days: front ? 7 : 14, search: c.name });
  autoScope = local ? 'local' : front ? 'region' : 'state';
  return out;
}

async function nwsReport(c) {      // the National Weather Service forecast and any active alerts (United States only)
  const pt = await fetchJSON(`https://api.weather.gov/points/${c.lat.toFixed(4)},${c.lon.toFixed(4)}`, {}, 9000);
  const [fc, al] = await Promise.all([fetchJSON(pt.properties.forecast, {}, 9000),
    fetchJSON(`https://api.weather.gov/alerts/active?point=${c.lat.toFixed(4)},${c.lon.toFixed(4)}`, {}, 9000).catch(() => null)]);
  return { at: Date.parse(fc.properties.updateTime || fc.properties.updated) || Date.now(),
    periods: fc.properties.periods.slice(0, 3).map((p) => ({ name: p.name, text: p.detailedForecast })),
    alerts: ((al && al.features) || []).slice(0, 3).map((f) => ({ event: f.properties.event, headline: f.properties.headline || f.properties.event })) };
}
async function dayNumbers(c) {
  const q = new URLSearchParams({ latitude: c.lat.toFixed(2), longitude: c.lon.toFixed(2), timezone: 'auto', forecast_days: 1,
    daily: 'temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max,wind_speed_10m_max', temperature_unit: 'fahrenheit', wind_speed_unit: 'mph' });
  const d = (await fetchJSON('https://api.open-meteo.com/v1/forecast?' + q, {}, 9000)).daily;
  return { hi: Math.round(d.temperature_2m_max[0]), lo: Math.round(d.temperature_2m_min[0]), uv: d.uv_index_max[0], rain: d.precipitation_probability_max[0], wind: Math.round(d.wind_speed_10m_max[0]) };
}
async function airNow(c) {
  const q = new URLSearchParams({ latitude: c.lat.toFixed(2), longitude: c.lon.toFixed(2), current: 'us_aqi', timezone: 'auto' });
  return Math.round((await fetchJSON('https://air-quality-api.open-meteo.com/v1/air-quality?' + q, {}, 9000)).current.us_aqi);
}
async function riverNow(r) {       // U.S. Geological Survey stream gauge: height and flow
  let site = r.site, name = r.name;
  if (!site && r.county) {                         // no gauge named: use the county's biggest river, and remember which
    const saved = readJSON(K_RIVER);
    if (saved && saved.fips === r.county) { site = saved.site; name = saved.name; }
    else {
      const all = await fetchJSON(`https://waterservices.usgs.gov/nwis/iv/?format=json&countyCd=${encodeURIComponent(r.county)}&parameterCd=00060&siteStatus=active`, {}, 12000);
      let best = null;
      for (const ts of all.value.timeSeries) {
        const v = ts.values[0].value.slice(-1)[0], q = v ? +v.value : -1;
        if (q > (best ? best.q : 0)) best = { q, site: ts.sourceInfo.siteCode[0].value, name: titleCase(ts.sourceInfo.siteName) };
      }
      writeJSON(K_RIVER, { fips: r.county, site: best ? best.site : '', name: best ? best.name : '' });
      site = best && best.site; name = best && best.name;
    }
    if (!site) return null;
  }
  const j = await fetchJSON(`https://waterservices.usgs.gov/nwis/iv/?format=json&sites=${encodeURIComponent(site)}&parameterCd=00065,00060`, {}, 9000);
  const out = { name };
  for (const ts of j.value.timeSeries) {
    const v = ts.values[0].value.slice(-1)[0], code = ts.variable.variableCode[0].value;
    if (!v) continue;
    if (code === '00065') out.ft = +v.value; else if (code === '00060') out.cfs = +v.value;
    out.at = Date.parse(v.dateTime);
  }
  return out.ft != null || out.cfs != null ? out : null;
}
async function tidesToday(t) {     // NOAA tide predictions for the day
  const q = new URLSearchParams({ product: 'predictions', application: 'daylight', date: 'today', station: t.station, interval: 'hilo',
    datum: 'MLLW', time_zone: 'lst_ldt', units: 'english', format: 'json' });
  const j = await fetchJSON('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?' + q, {}, 9000);
  return { name: t.name, list: (j.predictions || []).map((p) => ({ hi: p.type === 'H', at: p.t.replace(' ', 'T'), ft: +p.v })) };
}
async function verseOfDay() {      // Proverbs: the chapter is the day of the month, the passage changes each day of the year
  const d = now(), ch = d.getDate(), n = PROVERBS[ch - 1];
  const v = 1 + ((d.getFullYear() * 372 + d.getMonth() * 31 + ch) * 7) % (n - 1);
  const j = await fetchJSON(`https://bible-api.com/proverbs+${ch}:${v}-${v + 1}?translation=web`, {}, 9000);
  return j.text ? { ref: j.reference, text: j.text.replace(/\s+/g, ' ').trim() } : null;
}
function printPaper(force) {       // gather everything at once; a source that fails just leaves its space out
  if (paperJob) return paperJob;
  if (!force && paper && paper.key === paperKey() && Date.now() - paper.at < 30 * 60000) return Promise.resolve();
  const cfg = paperConf(), c = paperSpot(), key = paperKey(), safe = (p) => p.catch(() => null), was = paper, had = !force && paper && paper.key === key ? paper : null;      // had: today's edition, already printed   // the key is fixed now: the place can change while the sources answer
  paperJob = (cfg.auto ? autoNews().catch(() => []) : Promise.resolve(cfg.news)).then((news) => { cfg.news = news; return Promise.all([
    Promise.all(cfg.news.map((s) => safe(wpPosts(s)))), safe(nwsReport(c)), safe(dayNumbers(c)), safe(airNow(c)),
    cfg.river ? safe(riverNow(cfg.river)) : null, cfg.tide ? safe(tidesToday(cfg.tide)) : null, me.verse === false ? null : had && had.verse ? had.verse : safe(verseOfDay()),
    me.county ? (had && had.fema ? had.fema : safe(femaRecent(me.county.fips))) : null, safe(quakesNear(c))]); })
    .then(([posts, nws, nums, aqi, river, tide, verse, fema, quakes]) => {
      const got = posts.filter(Boolean).flat();
      if (key !== paperKey()) return;                                                      // you moved on while it was printing
      if (!got.length && !nws && !nums) { if (!paper || paper.key !== key) paperNone = key; return; }      // nothing answered: keep the edition you have, and print no empty one
      paperNone = '';
      paper = { key, at: Date.now(), posts: got, scope: cfg.auto ? autoScope : 'local', missing: cfg.news.filter((s, i) => !posts[i]).map((s) => s.name), nws, nums, aqi, river, tide, verse, fema, quakes };
      writeJSON(K_PAPER, paper);
    }).finally(() => { paperJob = null; if (key !== paperKey()) { printPaper(); return; } if ((tab === 'paper' || tab === 'feed') && $('#sheet').hidden && (paper !== was || paperNone === key)) render(); else { markTabs(); renderSky(); nativeDay(); } });      // nothing new: the page stays as it is, or it would ask again without end
  return paperJob;
}
function moonText(d) {
  const syn = 29.530588853, age = ((((d - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % syn) + syn) % syn, f = age / syn;
  const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  return `${names[Math.floor(f * 8 + 0.5) % 8]}, ${Math.round((1 - Math.cos(2 * Math.PI * f)) / 2 * 100)}%`;
}
const aqiWord = (a) => (a <= 50 ? 'good' : a <= 100 ? 'moderate' : a <= 150 ? 'unhealthy for some' : a <= 200 ? 'unhealthy' : 'very unhealthy');
function stamp(ms) {               // "3:30 PM", "3:30 PM Sat", or "Nov 19"
  const d = new Date(ms), t = now(), days = Math.round((startOfDay(t) - startOfDay(d)) / 864e5);
  if (days <= 0) return clock(d);
  return days < 6 ? `${clock(d)} ${d.toLocaleDateString([], { weekday: 'short' })}` : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
function viewPaper() {
  const t = now(), cfg = paperConf();
  const fresh = paper && paper.key === paperKey();
  const none = !fresh && paperNone === paperKey() && !paperJob;
  if (fresh ? Date.now() - paper.at > 30 * 60000 : !none) printPaper();
  const dayName = t.toLocaleDateString([], { weekday: 'long' }).toUpperCase();
  const mast = `<header class="mast"><h1>${esc(cfg.title || 'THE DAYLIGHT')}</h1>
    <div class="edition">${esc(cfg.edition || `${(me.town ? me.town.name : 'LOCAL').toUpperCase()} EDITION`)} · ${esc(dayName)} ${esc(t.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase())}${fresh ? ' · ' + esc(clock(new Date(paper.at))) : ''}</div></header>`;
  if (none) return `<article class="paper">${mast}<div class="loading"><div>Today's paper could not be fetched. ${navigator.onLine === false ? 'You are offline.' : 'The sources did not answer.'}</div><button class="ghost" data-act="paper-refresh">Try again</button></div></article>`;
  if (!fresh) return `<article class="paper">${mast}<div class="loading"><div class="spinner"></div><div>Loading today's paper…</div></div></article>`;
  const p = paper, o = paperSpot(), sec = (title, body) => (body ? `<section><h2>${esc(title)}</h2>${body}</section>` : '');
  let n = 0;
  const isNew = (x) => newSince > 0 && x.at > newSince;
  const item = (x, lead) => `<a class="item${lead ? ' lead' : ''}" href="${esc(x.u)}" target="_blank" rel="noopener">${isNew(x) ? '<span class="new">new</span> ' : ''}<b>${lead ? '' : `${++n}. `}${esc(/[.!?]$/.test(x.t) ? x.t : x.t + '.')}</b> ${esc(x.x)} <span class="src">${esc(x.src)} · ${esc(stamp(x.at))}</span></a>`;
  const newN = p.posts.filter(isNew).length;
  const status = `<p class="since">${newN ? `<b>${newN} new</b> since you last read, ${esc(stamp(newSince))} · ` : newSince ? 'Nothing new since you last read · ' : ''}<span class="ev" role="button" tabindex="0" data-act="paper-refresh">fetch the latest</span> · <span class="ev" role="button" tabindex="0" data-act="share-paper">share this edition</span></p>`;
  const by = (role) => p.posts.filter((x) => x.role === role).sort((a, b) => b.at - a.at);

  // weather: alerts first and in bold, then the forecast in the Weather Service's own words
  const { rise, set } = sunTimes(o.lat, o.lon, t);
  let weather = '';
  if (p.nws) {
    weather = `<p>${p.nws.alerts.map((a) => `<b>${esc(a.headline)}.</b> `).join('')}${p.nws.periods.map((x) => `<b>${esc(x.name)}:</b> ${esc(x.text)}`).join(' ')}
      <span class="src">National Weather Service · ${esc(stamp(p.nws.at))}</span></p>`;
  } else if (wx) weather = `<p>${esc(`${wx.temp}°F and ${wx.text} now.`)}${p.nums ? esc(` High ${p.nums.hi}°, low ${p.nums.lo}°.`) : ''} <span class="src">Open-Meteo</span></p>`;

  // news: the lead is the newest story an outlet has flagged as breaking, else simply the newest
  const news = by('news');
  const flagged = news.find((x) => /^(BREAKING|NEW|DEVELOPING|UPDATED?)\b/i.test(x.t) && Date.now() - x.at < 864e5);
  const lead = flagged || news[0];
  const rest = news.filter((x) => x !== lead);

  // the day's agenda, run together the way a paper lists scores
  const agenda = (label, win) => {
    const evs = allEvents().filter((e) => !e.off && inRange(e, win));
    if (!evs.length) return '';
    const groups = [['mine', 'Your plans'], ['library', 'Library'], ['schools', 'Schools'], ['community', 'Community']].map(([k, name]) => {
      const list = evs.filter((e) => catOf(e) === k);
      if (!list.length) return '';
      const shown = list.slice(0, 8).map((e) => `<span class="ev" role="button" tabindex="0" data-act="event" data-id="${esc(e.id)}">${e.ad ? '' : esc(clock(e.S)) + ' '}${esc(e.t)}${e.v ? ', ' + esc(e.v.replace(/ Library$/, '')) : ''}</span>`).join(' · ');
      return `<b>${esc(name)}:</b> ${shown}${list.length > 8 ? ` · <span class="ev" role="button" tabindex="0" data-act="tab" data-tab="events">and ${list.length - 8} more</span>` : ''}. `;
    }).join('');
    return sec(label, `<p>${groups}</p>`);
  };
  const tomorrow = addDays(t, 1);

  // the numbers box
  const row = (k, v) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
  let nums = '';
  if (p.nums || p.aqi != null) nums += `<h3>WEATHER · ${esc(t.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase())}</h3>`
    + (p.nums ? row('High / low', `${p.nums.hi}° / ${p.nums.lo}°`) + row('Chance of rain', `${p.nums.rain == null ? '–' : p.nums.rain + '%'}`) + row('Wind, peak', `${p.nums.wind} mph`) + row('UV index', (p.nums.uv || 0).toFixed(1)) : '')
    + (p.aqi != null ? row('Air quality', `${p.aqi} ${aqiWord(p.aqi)}`) : '');
  if (rise) {
    const len = set - rise, y = sunTimes(o.lat, o.lon, addDays(t, -1)), diff = y.rise ? Math.round((len - (y.set - y.rise)) / 1000) : 0;
    nums += `<h3>SUN AND MOON</h3>` + row('Sunrise', clock(rise)) + row('Sunset', clock(set))
      + row('Daylight', `${Math.floor(len / 3600e3)}h ${pad(Math.floor(len % 3600e3 / 60000))}m`) + row('Change from yesterday', `${diff < 0 ? '−' : '+'}${Math.floor(Math.abs(diff) / 60)}m ${pad(Math.abs(diff) % 60)}s`)
      + row('Moon', moonText(t));
  }
  if (p.river) nums += `<h3>${esc(p.river.name.toUpperCase())} · ${esc(stamp(p.river.at))}</h3>` + (p.river.ft != null ? row('Gauge height', `${p.river.ft.toFixed(2)} ft`) : '') + (p.river.cfs != null ? row('Flow', `${Math.round(p.river.cfs).toLocaleString()} cfs`) : '');
  if (p.tide && p.tide.list.length) nums += `<h3>TIDES · ${esc(p.tide.name.toUpperCase())}</h3>` + p.tide.list.map((x) => row(`${x.hi ? 'High' : 'Low'} ${clock(parseLocal(x.at))}`, `${(Math.abs(x.ft) < 0.05 ? 0 : x.ft).toFixed(1)} ft`)).join('');
  if (p.quakes && p.quakes.length) nums += '<h3>EARTHQUAKES · PAST WEEK</h3>' + p.quakes.map((q) => row(`M ${(+q.mag).toFixed(1)} ${q.place}`.slice(0, 30), stamp(q.at))).join('');
  const numsBox = nums ? `<div class="nums">${nums}</div><p class="src">${esc(['Open-Meteo', p.river ? 'U.S. Geological Survey' : '', p.tide ? 'NOAA' : ''].filter(Boolean).join(', '))}. Sun and moon are computed on your phone.</p>` : '';

  const list = (role) => by(role).map((x) => item(x)).join('');
  const headlines = `https://news.google.com/search?q=${encodeURIComponent(`"${hereName()}" ${me.county ? me.county.state : ''}`)}&hl=en-US&gl=US&ceid=US:en`;
  const noNews = !p.posts.length ? `<p>${cfg.news && cfg.news.length ? 'The newsrooms could not be reached just now. The rest of the page is current.' : `No newsroom is listed for ${esc(hereName())}, so this edition carries the weather, the numbers and your own plans.`}
    <a class="ev" href="${esc(headlines)}" target="_blank" rel="noopener">Search today's headlines</a>${me.county && me.county.site ? ` · <a class="ev" href="${esc(me.county.site)}" target="_blank" rel="noopener">official county site</a>` : ''}</p>` : '';
  const fema = p.fema && p.fema.length ? sec('DISASTER DECLARATIONS · PAST YEAR', p.fema.map((d) => `<p><b>${esc(d.type)}.</b> ${esc(d.title)}, declared ${esc(new Date(d.at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }))}. <span class="src">FEMA</span></p>`).join('')) : '';
  const named = storyPlaces().filter((h, i, all) => all.findIndex((o) => o.p === h.p) === i).slice(0, 6);
  const onMap = named.length ? sec('PLACES IN THE NEWS', named.map((h) => `<p><span class="ev" role="button" tabindex="0" data-act="place" data-id="${esc(h.p.id)}"><b>${esc(h.p.name)}.</b></span> ${esc(h.x.t)} <span class="src">${esc(h.x.src)}</span></p>`).join('')) : '';
  const verse = p.verse ? sec(`VERSE · ${p.verse.ref.toUpperCase()}`, `<p class="verse">“${esc(p.verse.text)}”</p><p class="src">World English Bible</p>`) : '';
  return `<article class="paper">${mast}${status}
    ${NATIVE && NATIVE.brief && me.brief !== false ? '<section id="inbrief" hidden></section>' : ''}
    ${sec(`LOCAL WEATHER · ${dayName}`, weather)}
    ${lead ? sec('LEAD', item(lead, true)) : sec('LEAD', noNews)}
    ${sec(`NEWS · ${(pack ? pack.name.replace(/ County$/, '') : p.scope === 'region' ? 'THE REGION' : p.scope === 'state' && me.county ? me.county.state : hereName().replace(/ County$/, '')).toUpperCase()}`, rest.map((x) => item(x)).join(''))}
    ${sec('AROUND THE REGION', list('region'))}
    ${sec(me.county && me.county.state ? me.county.state.toUpperCase() : 'STATE', list('state'))}
    ${agenda(`TODAY · ${dayName}`, rangeOf('today'))}
    ${agenda(`TOMORROW · ${tomorrow.toLocaleDateString([], { weekday: 'long' }).toUpperCase()}`, rangeOf('tomorrow'))}
    ${sec('THE NUMBERS', numsBox)}
    ${fema}
    ${sec('FROM TOWN AND COUNTY', list('gov'))}
    ${sec('SCHOOLS', list('schools'))}
    ${sec('LIBRARY', list('library'))}
    ${sec('AROUND TOWN', list('features'))}
    ${onMap}
    ${verse}
    <footer class="colophon">${p.missing && p.missing.length ? `Not reached this time: ${esc(p.missing.join(', '))}. ` : ''}Updated ${esc(clock(new Date(p.at)))}. Each item comes from the source named beside it. Tap one to read it there.
      <button class="ghost" data-act="paper-refresh">Fetch the latest</button></footer>
  </article>`;
}

// ------------------------------------------------------------------ explore (the map)
let map = null, layer = null, meMarker = null, canvas = null, filter = 'near', query = '', mapFresh = true, focus = null;
let hideShut = false;               // "hide places that are closed now", from the filter sheet
function placesOf(k) {             // the places one filter covers
  if (k === 'near') return places.filter((p) => NEAR_GROUPS.includes(p.g.id));
  if (k === 'saved') return places.filter((p) => me.saved[p.id]);
  if (k === 'events') return [];
  const idea = ideaOf(k);
  if (idea) return places.filter((p) => idea[3].includes(p.kind) && (!idea[5] || idea[5](p)));
  return places.filter((p) => p.g.id === k);
}
const notShut = (p) => { const st = openState(p); return !(st && !st.open); };       // open, or the map does not say
// ------------------------------------------------------------------ search that forgives
// "lifetime" finds Life Time, "la fitness" finds LAFitness, "starbuks" finds Starbucks. Case, accents, punctuation and
// spacing never matter; a near miss in spelling is used only when nothing matches as typed.
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/['\u2019`.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const FILLER = new Set(['and', 'the', 'of', 'in', 'at', 'near']);
function askWords(q) { const w = fold(q).split(' ').filter(Boolean), k = w.filter((x) => !FILLER.has(x)); return k.length ? k : w; }
function editDist(a, b) {            // letters added, dropped, changed or swapped
  let prev2 = null, prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
    }
    prev2 = prev; prev = cur;
  }
  return prev[b.length];
}
function wordHit(w, words, loose) {
  for (let i = 0; i < words.length; i++) {
    if (w.length < 3 ? words[i].startsWith(w) : words[i].includes(w)) return true;
    let run = words[i];                                // the word typed as one, written as two or three
    for (let k = i + 1; k < words.length && run.length < w.length; k++) run += words[k];
    if (run.length > words[i].length && run.startsWith(w)) return true;
  }
  if (w.length > 3 && w.endsWith('s') && wordHit(w.slice(0, -1), words, false)) return true;      // "gyms" is asking for a gym
  if (!loose || w.length < 4) return false;
  const max = w.length < 8 ? 1 : 2;
  for (let i = 0; i < words.length; i++) {
    for (const t of [words[i], i + 1 < words.length ? words[i] + words[i + 1] : '']) {
      if (t[0] !== w[0] || t.length < w.length - max) continue;
      if (t.length <= w.length + max && editDist(w, t) <= max) return true;
      if (t.length > w.length && editDist(w, t.slice(0, w.length)) <= max) return true;      // still typing it
    }
  }
  return false;
}
function searchIn(list, q, textOf) {               // everything that matches as typed; failing that, everything that nearly does
  const ask = askWords(q);
  if (!ask.length) return list;
  const rows = list.map((x) => [x, fold(textOf(x)).split(' ')]);
  for (const loose of [false, true]) {
    const hit = rows.filter(([, words]) => ask.every((w) => wordHit(w, words, loose)));
    if (hit.length) return hit.map(([x]) => x);
  }
  return [];
}
let foundFor = null, foundIn = null, found = [];
function shownPlaces() {
  const q = query.trim();
  if (q) {
    if (foundFor !== q || foundIn !== places) { found = searchIn(places, q, (p) => `${p.name} ${KIND[p.kind]} ${p.g.title} ${p.extra}`); foundFor = q; foundIn = places; }   // asked again on every pan of the map
    return found;
  }
  const list = placesOf(filter);
  return hideShut && filter !== 'saved' ? list.filter(notShut) : list;
}
function shownEvents() {           // events with a spot on the map, for the current chip
  const mine = (e) => e.mine && e.E > now(), idea = ideaOf(filter), live = allEvents().filter((e) => !e.off);
  if (!query.trim() && idea && idea[4]) return live.filter((e) => e.lat != null && e.E > now() && (mine(e) || (inRange(e, [now(), addDays(startOfDay(now()), 3)]) && idea[4](e))));
  if (query.trim() || !['near', 'events'].includes(filter)) return live.filter((e) => e.lat != null && mine(e));
  const win = filter === 'events' ? rangeOf('week') : [now(), addDays(startOfDay(now()), 2)];
  return live.filter((e) => e.lat != null && (inRange(e, win) || mine(e)));
}
// Choosing what the map shows: a short row with the few filters that suit the hour, and one sheet that holds them all in groups.
const SLIDERS = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';
const FOOD = ['breakfast', 'lunch', 'dinner', 'coffee', 'drinks', 'dessert'], TODO = ['tonight', 'date', 'kids', 'free', 'rainy', 'outside'];
function filterMeta(k) {           // [key, label, color] for any filter
  if (k === 'near') return ['near', me.away || !pos ? 'Around here' : 'Near me', ''];
  if (k === 'saved') return ['saved', 'Saved', '#ffc94a'];
  if (k === 'events') return ['events', 'Happening', '#ffc94a'];
  const idea = ideaOf(k), g = GROUPS.find(([id]) => id === k);
  return idea ? [k, idea[1], idea[2]] : g ? [k, g[1], g[2]] : [k, 'Here', ''];
}
const FUNNEL = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16l-6.2 7.6V19l-3.6-1.8v-4.6z"/></svg>';
let chipsFor = '';                   // the filter the row was last drawn for, to know when to bring a chip to the middle
function renderChips() { const fk = focusKey($('#chips')); drawChips(); if (fk && lost()) refocus($('#chips'), fk); }
function drawChips() {
  const chip = ([k, label, color]) => { const on = filter === k && !query; return `<button class="chip${on ? ' on' : ''}" data-act="filter" data-row="1" data-k="${k}" aria-pressed="${on}"${on && k !== 'near' ? ` aria-label="${esc(label)}, showing. Tap to clear"` : ''}>${color ? `<i style="--k:${color}"></i>` : ''}${esc(label)}${on && k !== 'near' ? '<span class="x" aria-hidden="true">×</span>' : ''}</button>`; };
  const where = `<button class="chip where" data-act="where" aria-label="Change place. Now showing ${esc(hereName())}">${PIN}${esc(hereName().replace(/ County$/, ' Co.'))}</button>`;
  const row = $('#chips'), swipe = !(wide() && innerHeight > 520);      // a phone swipes through every filter; a desktop window shows a few and keeps the rest in the panel
  const sep = '<span class="sep" aria-hidden="true"></span>';
  let chips;
  if (swipe) {
    const kinds = GROUPS.filter(([id]) => places.some((p) => p.g.id === id)).map(([id]) => id);
    chips = chip(filterMeta('near')) + ideaOrder().map((i) => chip(filterMeta(i[0]))).join('') + sep
      + chip(filterMeta('events')) + (Object.keys(me.saved).length ? chip(filterMeta('saved')) : '') + (kinds.length ? sep : '') + kinds.map((k) => chip(filterMeta(k))).join('');
  } else {
    const quick = ['near', ...ideaOrder().slice(0, 4).map((i) => i[0])];
    chips = (!query && !quick.includes(filter) ? chip(filterMeta(filter)) : '') + quick.map((k) => chip(filterMeta(k))).join('');
  }
  // the funnel stays put at the left edge while the filters slide past it, so the full list is always one tap away
  const all = `<button class="chip all${swipe ? ' pin' : ''}" data-act="filters" aria-label="All filters${hideShut ? '. Closed places are hidden' : ''}">${swipe ? FUNNEL : SLIDERS + 'Filters'}${hideShut ? '<span class="badge"></span>' : ''}</button>`;
  const at = row.scrollLeft, now = query ? '?' : filter;
  row.innerHTML = swipe ? all + where + chips : where + all + chips;      // on a phone the funnel is first, so it never moves
  row.scrollLeft = at;                               // stay where your thumb left it
  const on = row.querySelector('.chip.on');
  if (swipe && on && now !== chipsFor) {             // a new pick slides to the middle, with its neighbors in reach on both sides
    const left = filter === 'near' ? 0 : Math.max(0, on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2);
    if (chipsFor && row.scrollTo) row.scrollTo({ left, behavior: glide() }); else row.scrollLeft = left;
  }
  chipsFor = now;
}
function filterSheet() {           // every filter, grouped, with how many are on the part of the map you are looking at
  const box = seenBox(), inBox = (x) => !box || box.contains([x.lat, x.lon]);
  const count = (k) => (k === 'events' ? allEvents().filter((e) => !e.off && e.lat != null && inRange(e, rangeOf('week')) && inBox(e)).length
    : placesOf(k).filter((p) => inBox(p) && (!hideShut || k === 'saved' || notShut(p))).length);
  const tile = (k, sub) => { const [, label, color] = filterMeta(k), n = count(k), on = filter === k && !query;
    return `<button class="ftile${on ? ' on' : ''}${n ? '' : ' none'}" data-act="filter" data-k="${k}" aria-pressed="${on}"><i style="--k:${color || 'var(--mute)'}"></i><b>${esc(label)}${sub ? `<span>${esc(sub)}</span>` : ''}</b><small>${n || 'none'}</small></button>`; };
  const group = (title, keys) => (keys.length ? `<h4>${esc(title)}</h4><div class="ftiles">${keys.map((k) => tile(k)).join('')}</div>` : '');
  openSheet(`<h3>Show on the map</h3>
    <div class="ftiles${Object.keys(me.saved).length ? '' : ' solo'}">${tile('near', 'Parks, sport, community, arts, civic')}${Object.keys(me.saved).length ? tile('saved', 'Places you saved') : ''}</div>
    ${group('Eat and drink', FOOD)}
    ${group('Things to do', [...TODO, 'events'])}
    ${group('By kind of place', GROUPS.filter(([id]) => places.some((p) => p.g.id === id)).map(([id]) => id))}
    <label class="toggle" style="margin-top:10px"><span>Hide places that are closed now<br><span class="fine">Uses opening hours where the map has them.</span></span>
      <input type="checkbox" id="hideshut" ${hideShut ? 'checked' : ''}></label>
    <p class="fine">The numbers count what is on the part of the map you are looking at.</p>`);
}
// The row of cards and the pins are one thing seen twice: the card in front is the pin with the name on it.
// Swipe the cards and the map follows; tap a pin and its card comes to the front; tap the card (or the lit pin) for the details.
let chosen = null, chosenAuto = true, deckKeys = [], deckAt = 0, quiet = 0, selMarker = null, deckTimer = null;
const thingOf = (k) => (!k ? null : k[0] === 'p' ? byId.get(k.slice(2)) : findEvent(k.slice(2))) || null;
function evWhen(e) {
  const t = now();
  if (e.S <= t && e.E > t) return e.ad ? 'Today, all day' : `Now, until ${clock(e.E)}`;
  const day = dayKey(e.S) === dayKey(t) ? 'Today' : dayKey(e.S) === dayKey(addDays(t, 1)) ? 'Tomorrow' : e.S.toLocaleDateString([], { weekday: 'short' });
  return e.ad ? `${day}, all day` : `${day} ${clock(e.S)}`;
}
function filterName() {
  if (query.trim()) return `“${query.trim()}”`;
  if (filter === 'near') return me.away || !pos ? 'Around here' : 'Near me';
  if (filter === 'events') return 'Happening this week';
  if (filter === 'saved') return 'Saved';
  const idea = ideaOf(filter), g = GROUPS.find(([id]) => id === filter);
  return idea ? (MEALS[filter] && mealOver(filter) ? `${idea[1]} tomorrow` : idea[1]) : g ? g[1] : 'Here';
}
function renderDeck() { const fk = focusKey($('#deck')); drawDeck(); if (fk && lost()) refocus($('#deck'), fk); }
let deckSaid = '';
function drawDeck() {
  const deck = $('#deck');
  if (!$('#deckhead')) {               // an older saved copy of the page: give the row its header
    const w = document.createElement('div'); w.id = 'deckwrap'; w.innerHTML = '<div id="deckhead" hidden></div>';
    deck.before(w); w.append(deck);
  }
  const head = $('#deckhead');
  const c = map ? map.getCenter() : null, ref = c ? { lat: c.lat, lon: c.lng } : origin();
  const box = seenBox(), inView = (x) => !box || box.contains([x.lat, x.lon]);
  const d2 = (p) => (p.lat - ref.lat) ** 2 + ((p.lon - ref.lon) * 0.78) ** 2;
  const text = query.trim(), evOnly = filter === 'events' && !text;
  const allP = evOnly ? [] : shownPlaces(), seenP = allP.filter(inView);
  const allE = shownEvents(), seenE = allE.filter(inView);
  const evs = evOnly ? (seenE.length ? seenE : allE).slice(0, 16) : !text && (filter === 'near' || ideaOf(filter)) ? seenE.slice(0, 3) : [];
  const items = [...evs.map((e) => ({ k: 'e:' + e.id, e })), ...(seenP.length ? seenP : allP).slice().sort((x, y) => (text ? 0 : placeRank(x) - placeRank(y)) || d2(x) - d2(y)).slice(0, 16).map((p) => ({ k: 'p:' + p.id, p }))];

  let mine = thingOf(chosen);
  if (chosenAuto || !mine || (!(route && route.to.k === chosen) && map && !map.getBounds().contains([mine.lat, mine.lon]))) { chosen = items.length ? items[0].k : null; chosenAuto = true; mine = null; }
  else if (!items.some((it) => it.k === chosen)) items.unshift(chosen[0] === 'p' ? { k: chosen, p: mine } : { k: chosen, e: mine });   // the pin you tapped, even if it is not among the nearest

  const card = (it) => {
    const on = it.k === chosen ? ' class="on"' : '';
    if (it.e) {
      const e = it.e;
      return `<li data-k="${esc(it.k)}"${on}><button class="dcard ev" data-act="card" data-k="${esc(it.k)}">
        <span class="top"><i class="tear"></i><span class="what">${esc(evWhen(e))}</span><span class="away">${arrowTo(e)}${esc(awayText(e))}</span></span>
        <b>${esc(e.t)}</b><small>${esc([e.v, e.mine ? 'My plan' : (ECAT[catOf(e)] || ['Event'])[0]].filter(Boolean).join(' · '))}</small></button></li>`;
    }
    const p = it.p, st = openState(p), star = !!me.saved[p.id];
    return `<li data-k="${esc(it.k)}"${on}><button class="dcard" style="--c:${p.g.color}" data-act="card" data-k="${esc(it.k)}">
      <span class="top"><i class="dot"></i><span class="what">${esc(KIND[p.kind])}</span><span class="away">${arrowTo(p)}${esc(awayText(p))}</span></span>
      <b>${esc(p.name)}</b><small>${st ? `<em class="${st.open ? (st.soon ? 'soon' : 'open') : 'shut'}">${esc(st.text)}</em> · ` : ''}${esc(cap(p.extra) || p.addr || (me.been[p.id] ? 'Been there' : p.g.title))}</small></button>
      <button class="dstar${star ? ' on' : ''}" data-act="card-save" data-id="${esc(p.id)}" aria-pressed="${star}" aria-label="${star ? `Remove ${esc(p.name)} from saved` : `Save ${esc(p.name)}`}">${star ? '★' : '☆'}</button></li>`;
  };
  let cards = items.map(card).join(''), note = '';
  if (items.length) {
    const bits = [];
    if (evOnly) bits.push(seenE.length ? `${plural(seenE.length, 'event')} on this map` : `${plural(allE.length, 'event')}, soonest first`);
    else {
      if (seenP.length) bits.push(plural(seenP.length, 'place'));
      else if (allP.length) bits.push('nearest first');
      if (evs.length) bits.push(`${plural(evs.length, 'event')} soon`);
    }
    if (hideShut && !text && !evOnly && filter !== 'saved') bits.push('closed hidden');
    note = bits.join(' · ');
  }
  deckKeys = items.map((it) => it.k);
  if (!cards && text.length >= 2) {                // nothing here by that name: maybe it is somewhere to go
    if (locFor !== text) searchLocs(text, () => { if (tab === 'map' && query.trim() === locFor) renderDeck(); });
    cards = locHits.map((h, i) => `<li><button class="dcard go" data-act="pick-loc" data-i="${i}">
      <span class="top"><span class="what">Go to</span><span class="away">${h.town ? 'city or ZIP' : 'county'}</span></span><b>${esc(locLabel(h))}</b><small>${esc(locSub(h))}</small></button></li>`).join('');
    if (cards) note = 'not here, but you can go there';
  }
  deck.innerHTML = cards || `<li class="none"><div class="dcard"><b>${loadState === 'loading' ? 'Loading the map…' : loadState === 'failed' ? 'The places did not load.' : text ? 'Nothing by that name.' : !places.length ? 'No places are mapped near this spot.' : 'Nothing here.'}</b>
    <small>${loadState === 'failed' ? `${navigator.onLine === false ? 'You are offline.' : 'The map servers did not answer. Try again in a minute.'} <button class="near" data-act="refresh">Try again</button>` : loadState === 'loading' ? '' : text ? 'Type a county, city or ZIP to go there.' : !places.length ? 'Search for a town, or move the map and tap Update to this area.' : 'Try another filter or move the map.'}</small></div></li>`;
  const say = `${query.trim()}|${filter}|${loadState}`;      // tell a screen reader what a new filter or search found, once
  if (say !== deckSaid && loadState !== 'loading') { deckSaid = say; announce(loadState === 'failed' ? 'The places did not load.' : note ? `${filterName()}: ${note}` : `${filterName()}: nothing here`); }
  head.hidden = !note;
  head.innerHTML = note ? `<span class="what"><b>${esc(filterName())}</b>${esc(note)}</span><span id="deckpos"></span>` : '';
  deckTo(false); markChosen();
}
function deckTo(smooth) {            // bring the chosen card to the front of the row (or into sight, where the cards are a column)
  const deck = $('#deck'), li = [...deck.children].find((x) => x.dataset.k && x.dataset.k === chosen);
  const i0 = deckKeys.indexOf(chosen);
  if ($('#deckpos')) $('#deckpos').textContent = i0 >= 0 && deckKeys.length > 1 ? `${i0 + 1} of ${deckKeys.length}` : '';
  if (wide()) {
    deck.scrollLeft = 0;
    if (!li) deck.scrollTop = 0;
    else if (li.offsetTop < deck.scrollTop || li.offsetTop + li.offsetHeight > deck.scrollTop + deck.clientHeight) {
      const top = Math.max(0, li.offsetTop - 8);
      if (smooth && deck.scrollTo) deck.scrollTo({ top, behavior: glide() }); else deck.scrollTop = top;
    }
    return;
  }
  deck.scrollTop = 0;
  const left = Math.max(0, Math.min(li ? li.offsetLeft - 14 : 0, deck.scrollWidth - deck.clientWidth));
  deckAt = left;                     // where the row was put, so its own scrolling is not read as a swipe
  if (smooth && deck.scrollTo) deck.scrollTo({ left, behavior: glide() }); else deck.scrollLeft = left;
  const i = deckKeys.indexOf(chosen);
  if ($('#deckpos')) $('#deckpos').textContent = i >= 0 && deckKeys.length > 1 ? `${i + 1} of ${deckKeys.length}` : '';
}
function markChosen() {              // the chosen card's pin, ringed and named
  if (selMarker) { selMarker.remove(); selMarker = null; }
  const x = thingOf(chosen);
  if (!map || !x || x.lat == null) return;
  const ev = chosen[0] === 'e', name = ev ? x.t : x.name;
  const low = map.latLngToContainerPoint([x.lat, x.lon]).y < cover()[0] + (ev ? 70 : 50) - (wide() ? 0 : 28);   // no room above the pin: hang the name below it
  selMarker = L.marker([x.lat, x.lon], { icon: L.divIcon({ className: '', iconSize: [0, 0],
    html: `<div class="pin-sel${ev ? ' ev' : ''}${low ? ' low' : ''}" style="--c:${ev ? '#ffc94a' : x.g.color}"><span>${esc(name.length > 30 ? name.slice(0, 28) + '…' : name)}</span><i></i></div>` }), zIndexOffset: 900, keyboard: false,
    nat: { kind: 'chosen', name: name.length > 30 ? name.slice(0, 28) + '…' : name, color: ev ? '#ffc94a' : x.g.color, event: ev, low } })      // nat: what the marker is, for the iPhone app, which draws it on Apple's map
    .on('click', () => (ev ? eventSheet(x.id) : placeSheet(x.id))).addTo(map);
}
function choose(k, follow) {         // a card came to the front: light its pin, and bring it into view if it is off screen
  chosen = k; chosenAuto = false;
  for (const li of $('#deck').children) li.classList.toggle('on', li.dataset.k === k);
  const i = deckKeys.indexOf(k);
  if ($('#deckpos')) $('#deckpos').textContent = i >= 0 && deckKeys.length > 1 ? `${i + 1} of ${deckKeys.length}` : '';
  markChosen();
  if (follow) bringIntoView(thingOf(k));
}
function cover() {                   // how much of the map the search bar and the cards hide, top and bottom
  const s = map.getSize();
  return wide() ? [10, 10] : s.y < 420 ? [0, 0] : [126, 176 + (parseFloat(getComputedStyle($('#deckwrap')).bottom) || 0)];      // in the iPhone app the cards sit above the tab bar
}
function seenBox(side = 24) {        // the part of the map you can actually see
  if (!map) return null;
  const s = map.getSize(), [top, bottom] = cover();
  if (s.y - top - bottom - side < 90 || s.x - 2 * side < 90) return map.getBounds();
  return L.latLngBounds(map.containerPointToLatLng([side, top + side / 2]), map.containerPointToLatLng([s.x - side, s.y - bottom]));
}
function bringIntoView(x) {
  if (!map || !x || x.lat == null || seenBox(84).contains([x.lat, x.lon])) return;   // room for the name above the pin
  const [top, bottom] = cover(), pt = map.latLngToContainerPoint([x.lat, x.lon]);
  quiet = Date.now() + 1500;
  map.panTo(map.containerPointToLatLng(pt.add([0, (bottom - top) / 2])), { animate: !calm.matches });
}
let wentTo = null;
function goToOnly() {                // the search has come down to one place, or to several and you are near one: go to it, once
  const hits = query.trim() ? shownPlaces() : [];
  let p = hits.length === 1 ? hits[0] : null;
  if (!p && pos && hits.length > 1 && fold(query).length >= 3) {      // "starbucks": the nearest one to where you stand
    p = hits.reduce((x, y) => (metersBetween(pos, y) < metersBetween(pos, x) ? y : x));
    if (metersBetween(pos, p) > 40000) p = null;       // you are looking at somewhere far from where you are
  }
  if (!p) { wentTo = null; return; }
  chosen = 'p:' + p.id; chosenAuto = false;
  if (!map || wentTo === p.id) return;                 // already taken there; where you pan next is up to you
  wentTo = p.id; seat(p.lat, p.lon, Math.max(map.getZoom(), hits.length === 1 ? 17 : 16));
}
function pinTapped(k) {
  chosen = k; chosenAuto = false; renderDeck(); bringIntoView(thingOf(k));
  if (wide()) { if (k[0] === 'e') eventSheet(k.slice(2)); else placeSheet(k.slice(2)); }   // there is room beside the map, so show the details at once
}
function relayout() {                // the screen turned or the window changed shape
  if (!$('#sheet').hidden) { const modal = !(wide() && tab === 'map'); $('#sheet').setAttribute('aria-modal', String(modal)); $('#app').inert = modal; }      // an open sheet is a panel beside the wide map and a modal everywhere else
  fitScreen();
  scrollTo(0, 0);                    // iPhones can leave the page nudged sideways after a turn
  nativeChrome();
  if (tab !== 'map' || !map) { if (me.town && tab === 'guide') renderSky(); return; }
  map.invalidateSize(); drawMarkers(); renderChips(); renderDeck();      // the filters too: a wide screen shows a few, a narrow one swipes through all of them
}
function deckScrolled() {
  if (route) return;                 // the cards are put away while directions are up: the place you are going to stays the chosen one
  const deck = $('#deck');
  if (wide() || !deckKeys.length || Math.abs(deck.scrollLeft - deckAt) < 3) return;
  deckAt = -99;
  let best = null, gap = Infinity;
  for (const li of deck.children) { const g = Math.abs(li.offsetLeft - 14 - deck.scrollLeft); if (g < gap) { gap = g; best = li; } }
  if (best && best.dataset.k && best.dataset.k !== chosen) choose(best.dataset.k, true);
}
function showMap() {
  renderChips();
  if (typeof L === 'undefined') { $('#deck').innerHTML = '<li class="dcard" style="--c:var(--line)"><b>The map could not load.</b><small>It needs a connection the first time. <button class="near" data-act="reload">Reload</button></small></li>'; return; }
  if (!map) {
    canvas = L.canvas({ padding: 0.3, tolerance: 7 });
    map = L.map('map', { zoomControl: false, attributionControl: true, preferCanvas: true, renderer: canvas });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    layer = L.layerGroup().addTo(map);
    map.attributionControl.setPrefix(false);
    setZoomButtons();
    let t;
    map.on('moveend', () => { clearTimeout(t); t = setTimeout(() => { drawMarkers(); if (Date.now() < quiet) quiet = 0; else renderDeck(); offerHere(); loadBorders(); }, 120); });   // a move the cards asked for leaves the cards alone
    const o = origin();
    map.setView([o.lat, o.lon], pos ? 16 : 14);
    mapFresh = false; setTimeout(() => { if (map && !focus) { const q = origin(); seat(q.lat, q.lon, map.getZoom()); } }, 0);
  }
  map.getContainer().style.position = '';
  map.invalidateSize();
  if (focus) { seat(focus.lat, focus.lon, Math.max(map.getZoom(), 17)); focus = null; mapFresh = false; }
  else if (mapFresh) { mapFresh = false; const o = origin(); if (viewZoom) map.setView([o.lat, o.lon], viewZoom); else seat(o.lat, o.lon, pos ? 16 : 14); }
  moveMe(); drawMarkers(); renderDeck(); loadBorders(); drawRoute();
}
// ---- county borders: outlines of the counties in view, from the Census Bureau's boundary service (about 20 KB a view)
let borderLayer = null, borderRenderer = null, borderHave = new Map(), borderBox = null, borderTol = 0, borderJob = 0, borderSig = '', centerCounty = null;
const BORDERS = 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/1/query?';
function inRing(ring, x, y) {      // is the point inside this ring? (even-odd rule)
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
const inShape = (g, x, y) => (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]).some((poly) => inRing(poly[0], x, y) && !poly.slice(1).some((hole) => inRing(hole, x, y)));
async function loadBorders() {
  if (!map) return;
  const z = map.getZoom();
  if (me.borders === false || z < 8) { borderHave = new Map(); borderBox = null; drawBorders(); return; }
  const view = map.getBounds(), tol = z >= 13 ? 0.0003 : z >= 11 ? 0.001 : 0.004;     // finer lines the closer you look
  if (!(borderBox && borderTol === tol && borderBox.contains(view))) {
    const b = view.pad(0.6), job = ++borderJob;
    const q = new URLSearchParams({ geometry: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map((n) => n.toFixed(3)).join(','), geometryType: 'esriGeometryEnvelope',
      inSR: 4326, spatialRel: 'esriSpatialRelIntersects', outFields: 'GEOID,NAME', returnGeometry: true, outSR: 4326, geometryPrecision: 4, maxAllowableOffset: tol, f: 'geojson' });
    try {
      const j = await fetchJSON(BORDERS + q, {}, 12000);
      if (job !== borderJob) return;
      if (borderTol !== tol || borderHave.size > 120) borderHave = new Map();
      for (const f of j.features || []) if (f.properties && /^\d{5}$/.test(f.properties.GEOID || '') && f.geometry && /Polygon$/.test(f.geometry.type)) borderHave.set(f.properties.GEOID, f);
      borderBox = b; borderTol = tol;
    } catch { /* no borders this time; the map is fine without them */ }
  }
  drawBorders();
}
function drawBorders() {
  if (!map) return;
  if (!borderLayer) {
    map.createPane('borders');
    Object.assign(map.getPane('borders').style, { zIndex: 350, pointerEvents: 'none' });      // under the pins, over the map
    borderRenderer = L.svg({ pane: 'borders' });
    borderLayer = L.layerGroup().addTo(map);
  }
  const dark = document.documentElement.dataset.theme === 'dark', mine = me.county ? me.county.fips : '';
  const sig = `${[...borderHave.keys()].join()}|${mine}|${dark}|${borderTol}`;
  if (sig !== borderSig) {
    borderSig = sig;
    borderLayer.clearLayers();
    for (const [id, f] of borderHave) {            // the county the app is set to gets a solid line; its neighbors a dashed one
      const on = id === mine;
      L.geoJSON(f, { renderer: borderRenderer, pane: 'borders', interactive: false,
        style: { fill: false, color: dark ? '#ffd766' : '#7a4f00', weight: on ? 3 : 1.6, opacity: on ? 0.95 : 0.6, dashArray: on ? null : '5 6' } }).addTo(borderLayer);
    }
  }
  const c = map.getCenter();
  centerCounty = null;
  for (const [id, f] of borderHave) if (inShape(f.geometry, c.lng, c.lat)) { centerCounty = { fips: id, name: String(f.properties.NAME || '').slice(0, 60) }; break; }
  offerHere();
}

let viewZoom = 0;                  // keeps your zoom when you ask the app to follow the map
function offerHere() {             // looking at another county, or well away from what is loaded: offer to move the app here. Only ever on your tap
  const c = map.getCenter(), b = pack && pack.bbox, el = $('#here');
  const other = centerCounty && me.county && centerCounty.fips !== me.county.fips ? centerCounty : null;
  const far = pack ? (centerCounty ? false : c.lat < b[0] || c.lat > b[2] || c.lng < b[1] || c.lng > b[3]) : !!liveSpot && km(c.lat, c.lng, liveSpot.lat, liveSpot.lon) > 3;
  el.textContent = other && other.name ? `Update to ${other.name}` : 'Update to this area';
  el.hidden = !((other || far) && loadState === 'ready' && map.getZoom() >= 9);
}
async function goHere() {          // make the middle of the map the place: its county, its paper, its events and guide
  const c = map.getCenter(), at = { lat: +c.lat.toFixed(4), lon: +c.lng.toFixed(4) };
  $('#here').hidden = true;
  toast('Updating to this area…');
  const there = centerCounty;        // the county the map is over, from its borders
  const named = await reverseName(at);
  let county = null;
  if (there) { try { await loadCounties(); county = countyByFips(there.fips); } catch { /* the list could not load: the place still works */ } }
  viewZoom = map.getZoom();
  try { await goToPlace({ name: named.name === 'Your area' ? (county ? county.name : 'This area') : named.name, admin: named.admin || (county ? county.state : ''), lat: at.lat, lon: at.lon, county }); } finally { viewZoom = 0; }
}
let coneEl = null, heading = null, compassOn = false, compassHint = false, compassNo = false;
function onTurn(e) {                 // the phone turned: swing the wedge on your dot
  let h = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : e.absolute && e.alpha != null ? 360 - e.alpha : null;
  if (h == null || !isFinite(h) || tab !== 'map' || document.hidden) return;      // this fires many times a second: do nothing unless the wedge is on screen
  h = Math.round((h + ((screen.orientation && screen.orientation.angle) || 0) + 360) % 360);      // held sideways, the top of the phone is not the way you face
  if (h === heading && coneEl && coneEl.isConnected) return;
  heading = h;
  if (!coneEl || !coneEl.isConnected) coneEl = document.querySelector('.pin-me .cone');
  if (coneEl) { coneEl.hidden = false; coneEl.style.transform = `rotate(${h}deg)`; }
}
const hasCompass = () => (map && map.compass) || (typeof DeviceOrientationEvent !== 'undefined' && 'ontouchstart' in window);
function startCompass() {            // must be called straight from a tap: iPhones only ask permission then
  const on = (name) => { compassOn = true; addEventListener(name, onTurn, true); toast('Compass on. The wedge shows which way you face.'); };
  if (map && map.compass) { compassOn = true; map.compass(true); toast('Compass on. The wedge shows which way you face.'); return; }      // the iPhone app: the wedge is on Apple's blue dot
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    DeviceOrientationEvent.requestPermission().then((s) => { if (s === 'granted') on('deviceorientation'); else { compassNo = true; toast('Compass not allowed.'); } }).catch(() => { compassNo = true; toast('The compass could not be read.'); });
  } else on('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation');
}
function seat(lat, lon, zoom) {      // put a spot in the middle of the map you can see, between the filters and the cards, not behind them
  map.setView([lat, lon], zoom, { animate: false });
  const [top, bottom] = cover();
  if (bottom !== top) map.panBy([0, (bottom - top) / 2], { animate: false });
}
let zoomCtl = null;
function setZoomButtons() {
  const want = me.zoomBtns == null ? canHover : me.zoomBtns;
  if (!map || want === !!zoomCtl) return;
  if (want) zoomCtl = L.control.zoom({ position: 'bottomright' }).addTo(map); else { zoomCtl.remove(); zoomCtl = null; }
}
function moveMe() {
  if (!map || !pos) return;
  if (!meMarker) meMarker = L.marker([pos.lat, pos.lon], { icon: L.divIcon({ className: 'pin-me', iconSize: [18, 18], html: '<div class="cone" hidden></div>' }), interactive: false, zIndexOffset: 1000, nat: { kind: 'me' } }).addTo(map);
  else meMarker.setLatLng([pos.lat, pos.lon]);
}
function drawMarkers() {
  if (!map) return;
  layer.clearLayers();
  const b = map.getBounds().pad(0.25), c = map.getCenter();
  let list = shownPlaces().filter((p) => b.contains([p.lat, p.lon]));
  if (list.length > 450) list = list.sort((x, y) => ((x.lat - c.lat) ** 2 + (x.lon - c.lng) ** 2) - ((y.lat - c.lat) ** 2 + (y.lon - c.lng) ** 2)).slice(0, 450);
  const z = map.getZoom(), r = z >= 17 ? 8 : z >= 16 ? 7 : z >= 15 ? 6 : z >= 14 ? 5 : 4;     // smaller dots when a lot of county is on screen
  for (const p of list) {
    const been = me.been[p.id], star = me.saved[p.id];
    L.circleMarker([p.lat, p.lon], { renderer: canvas, radius: star ? r + 2 : r, color: been && !star ? '#ffc94a' : '#fff', weight: star ? 3 : been ? 2.5 : r < 6 ? 1 : 1.5,
      fillColor: p.g.color, fillOpacity: 0.92, nat: { name: p.name } }).on('click', () => pinTapped('p:' + p.id)).addTo(layer);
  }
  const spots = new Map();
  for (const e of shownEvents()) { const k = `${e.lat.toFixed(4)},${e.lon.toFixed(4)}`; if (!spots.has(k)) spots.set(k, []); spots.get(k).push(e); }
  for (const evs of spots.values()) {
    const mine = evs.some((e) => e.mine);
    L.marker([evs[0].lat, evs[0].lon], { icon: L.divIcon({ className: '', html: `<div class="pin-ev${mine ? ' mine' : ''}"><span>${evs.length > 1 ? evs.length : mine ? '★' : '•'}</span></div>`, iconSize: [30, 30], iconAnchor: [4, 28] }), zIndexOffset: 500,
      title: evs.length > 1 ? `${evs.length} events${evs[0].v ? ' at ' + evs[0].v : ''}` : evs[0].t,
      nat: { kind: 'event', text: evs.length > 1 ? String(evs.length) : '', mine, name: evs.length > 1 ? `${evs.length} events${evs[0].v ? ' at ' + evs[0].v : ''}` : evs[0].t } })
      .on('click', () => (evs.length === 1 ? pinTapped('e:' + evs[0].id) : venueSheet(evs))).addTo(layer);
  }
  for (const pl of me.plans) {                     // the later stops of your own plans, numbered
    if (!pl.mine || !pl.stops || pl.stops.length < 2 || withTimes(pl).E < now()) continue;
    pl.stops.forEach((st, i) => { if (i && st.lat != null) L.marker([st.lat, st.lon], { icon: L.divIcon({ className: '', html: `<div class="pin-ev mine"><span>${i + 1}</span></div>`, iconSize: [30, 30], iconAnchor: [4, 28] }), zIndexOffset: 480, nat: { kind: 'event', text: String(i + 1), mine: true, name: `Stop ${i + 1}: ${st.n || pl.t}` } })
      .on('click', () => eventSheet(pl.id)).addTo(layer); });
  }
  markChosen();
}

// ------------------------------------------------------------------ sheets and toasts
function focusKey(root) {             // a way to find the focused control again after its screen is redrawn
  const a = document.activeElement;
  if (!a || a === document.body || !root || !root.contains(a)) return null;
  if (a.id) return '#' + CSS.escape(a.id);
  if (!a.dataset || !a.dataset.act) return null;
  return `[data-act="${a.dataset.act}"]` + ['k', 'id', 'tab', 'i', 'j', 'kind', 'plus'].filter((k) => a.dataset[k] != null).map((k) => `[data-${k}="${CSS.escape(a.dataset[k])}"]`).join('');
}
function refocus(root, sel) {
  const el = sel && root ? root.querySelector(sel) : null;
  if (el) el.focus({ preventScroll: true });
  return !!el;
}
const lost = () => !document.activeElement || document.activeElement === document.body;
function announce(msg) {              // said to a screen reader, shown to no one
  const el = $('#live');
  if (!el) return;
  el.textContent = ''; setTimeout(() => { el.textContent = msg; }, 60);
}
let sheetFrom = null;
function openSheet(html) {
  const sh0 = $('#sheet'), was = !sh0.hidden, inside = was ? focusKey(sh0) : null;
  const out = was ? focusKey($('#app')) : null;      // the panel beside the map can be replaced from a second card: that card gets the focus back
  if (!was) sheetFrom = focusKey(document.body); else if (out) sheetFrom = out;
  $('#sheet').style.transform = ''; $('#sheet').style.transition = ''; $('#sheet').innerHTML = '<button class="sh-x" data-act="close-sheet" aria-label="Close">×</button>' + html; $('#sheet').hidden = false; $('#backdrop').hidden = false; $('#sheet').scrollTop = 0; 
  const sh = $('#sheet'), title = sh.querySelector('h3, .sh-text'), modal = !(wide() && tab === 'map');      // beside the map the sheet is a panel, not a modal
  if (title) { title.id = 'sheet-title'; title.tabIndex = -1; sh.setAttribute('aria-labelledby', 'sheet-title'); } else sh.removeAttribute('aria-labelledby');
  sh.setAttribute('aria-modal', String(modal)); $('#app').inert = modal;
  if (!(inside && refocus(sh, inside)) && title) title.focus({ preventScroll: true });
  nativeChrome();
  nativeShowing(null);      // placeSheet and eventSheet say what theirs is, after this
}
function closeSheet() {
  const was = !$('#sheet').hidden;
  $('#sheet').hidden = true; $('#backdrop').hidden = true; $('#app').inert = false;
  if (was) { refocus(document.body, sheetFrom); sheetFrom = null; }      // back to what opened it
  nativeChrome();
  nativeShowing(null);
  feedFound.last = null;
  if (was && tab === 'feed' && me.town) render();      // the tally and the found marks may have changed
}
function toast(msg) {
  announce(msg);
  const t = $('#toast');
  t.hidden = true; void t.offsetWidth;      // restart the animation
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 2600);
}
function placeSheet(id) {
  const p = byId.get(id);
  if (!p) return;
  const here = eventsAt(p).slice(0, 5), inNews = storyPlaces().filter((h) => h.p === p).map((h) => h.x).slice(0, 4);
  const web = p.web ? `<a class="ghost" href="${esc(p.web)}" target="_blank" rel="noopener">Website</a>` : '';
  const call = p.phone ? `<a class="ghost" href="tel:${esc(p.phone.replace(/[^+\d]/g, ''))}">Call</a>` : '';
  openSheet(`<div class="sh-kind" style="--c:${p.g.color}">${esc(KIND[p.kind])} · ${esc(p.g.title)}</div>
    <div class="sh-text">${esc(p.name)}</div>
    <div class="sh-meta">${p.extra ? `<span>${esc(p.extra)}</span>` : ''}${p.addr ? `<span><b>${esc(p.addr)}</b></span>` : ''}
      ${openState(p) ? `<span><b style="color:var(--${openState(p).open && !openState(p).soon ? 'ok' : 'warn'})">${esc(openState(p).text)}</b></span>` : ''}${p.hours ? `<span>Hours: ${esc(p.hours)}</span>` : ''}${awayText(p) ? `<span>${arrowTo(p)} ${esc(awayText(p))}${wayTo(p) ? ` to the ${wayTo(p).word}` : ''}</span>` : ''}
      ${me.been[id] ? `<span>Been there ${esc(me.been[id])}</span>` : ''}</div>
    <div class="btns">
      <button class="primary slim" data-act="route" data-id="${esc(id)}">Directions</button>
      <button class="ghost" data-act="show-on-map" data-id="${esc(id)}">Show on map</button>
      <button class="ghost${me.saved[id] ? ' on' : ''}" data-act="save-place" data-id="${esc(id)}">${me.saved[id] ? '★ Saved' : '☆ Save'}</button>
      <button class="ghost${me.been[id] ? ' on' : ''}" data-act="been" data-id="${esc(id)}">${me.been[id] ? '✓ Been there' : 'I’ve been here'}</button>
      <button class="ghost" data-act="add-to-plan" data-id="${esc(id)}">Add to a plan</button>
      <button class="ghost" data-act="share-place" data-id="${esc(id)}">Share</button>
      ${web}${call}
    </div>
    ${p.kind === 'bikeshare' && paperCfg && paperCfg.bikeshare ? `<div class="livebox" id="livebox" data-id="${esc(id)}">Checking the dock…</div>` : ''}
    ${NATIVE && NATIVE.place ? `<div class="applebox" id="applebox" data-id="${esc(id)}" hidden></div>` : ''}
    ${here.length ? `<h4>Happening here</h4><ul class="rows">${here.map(eventRow).join('')}</ul>` : ''}
    ${inNews.length ? `<h4>In the paper</h4><ul class="rows">${inNews.map((x) => linkRow({ t: x.t, d: `${x.src} · ${stamp(x.at)}`, u: x.u })).join('')}</ul>` : ''}
    <h4>My note</h4>
    <textarea class="field" id="pnote" data-id="${esc(id)}" maxlength="2000" aria-label="My note about this place" placeholder="Who you met, what to remember, when to come back.">${esc(me.notes[id] || '')}</textarea>
    <p class="fine" style="margin-top:12px">Place details come from OpenStreetMap and can be out of date.</p>`);
  if ($('#livebox')) showBikes(p);
  if ($('#applebox')) showApple(p);
  feedFound(p);
  nativeShowing({ kind: 'place', id, title: p.name, sub: KIND[p.kind] || '', addr: p.addr || '', lat: p.lat, lon: p.lon });
}
// The iPhone app asks Apple Maps about a place when its sheet opens: how long it takes to get there from where you are,
// whether there is a street-level view of it, and whether Apple has its own page for it. Nothing is asked until then.
function showApple(p) {
  NATIVE.place({ name: p.name, lat: p.lat, lon: p.lon, from: pos && !me.away ? [pos.lat, pos.lon] : null }).then((a) => {
    const el = $('#applebox');
    if (!el || el.dataset.id !== p.id || !a) return;
    const trip = a.minutes ? `<div class="sh-meta"><span><b>${esc(plural(a.minutes, 'minute'))}</b> ${a.by === 'walk' ? 'on foot' : 'by car'} from where you are</span></div>` : '';
    const btns = `${a.look ? '<button class="ghost" data-act="apple-show" data-what="look">Look Around</button>' : ''}${a.card ? `<button class="ghost" data-act="apple-show" data-what="card">Apple Maps: ${esc(a.card.length > 26 ? a.card.slice(0, 24) + '…' : a.card)}</button>` : ''}`;
    if (!trip && !btns) return;
    el.innerHTML = `<h4>From Apple Maps</h4>${trip}${btns ? `<div class="btns">${btns}</div>` : ''}`;
    el.hidden = false;
  }).catch(() => {});
}
// ---- directions: the way to a place, drawn on the map here, with the time, the distance and the turns in words.
// The iPhone app asks Apple Maps. The website asks a public OpenStreetMap routing server (Valhalla, run by FOSSGIS e.V. on donations),
// only when Directions is tapped, and never more than once a second: that is the server's rule.
// Spoken turn-by-turn stays with the Maps app, which the bar links to. The website has no router of its own and goes on handing the trip to Maps.
let route = null, routeLayer = null, routeJob = 0;      // route: { to: { k, lat, lon, name }, by, state: 'loading' | 'ok' | 'none' | 'failed' | 'nowhere', from, minutes, meters, steps, notes, line }
const ROUTER = 'https://valhalla1.openstreetmap.de/route';
const ROUTE_BY = NATIVE && NATIVE.route ? 'Apple Maps' : 'OpenStreetMap';
const ROUTE_SRC = ROUTE_BY === 'Apple Maps' ? 'The way is from Apple Maps.' : 'The way is worked out from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> data by a volunteer-run server (FOSSGIS). If a street is wrong, <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">report it to OpenStreetMap</a>.';
let routedAt = 0;
async function webRoute({ lat, lon, from, by }) {      // the same answer the iPhone app gives: minutes, meters, line (lat, lon, lat, lon…), steps, notes; or { error }
  const wait = routedAt + 1100 - Date.now();
  if (wait > 0) await new Promise((ok) => setTimeout(ok, wait));
  routedAt = Date.now();
  const ask = { locations: [{ lat: from[0], lon: from[1] }, { lat, lon }], costing: by === 'drive' ? 'auto' : 'pedestrian', units: 'kilometers', directions_options: { language: 'en-US' } };
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
  let res, d = null;
  try { res = await fetch(ROUTER, { method: 'POST', body: JSON.stringify(ask), signal: stop.signal }); d = await res.json(); } catch { return { error: 'failed' }; } finally { clearTimeout(timer); }      // posted, so that the two positions are not part of an address
  const leg = d && d.trip && d.trip.legs && d.trip.legs[0];
  if (!res.ok || !leg) return { error: d && [154, 170, 171, 442].includes(d.error_code) ? 'none' : 'failed' };      // too far for this way of going, cut off, nowhere near a road, no path
  const line = [], str = leg.shape || '';
  for (let i = 0, la = 0, lo = 0; i < str.length;) {      // the line comes packed: steps of a millionth of a degree, five bits to a character
    for (const which of [0, 1]) {
      let shift = 0, n = 0, c;
      do { c = str.charCodeAt(i++) - 63; n |= (c & 31) << shift; shift += 5; } while (c >= 32 && i < str.length);
      const step = n & 1 ? ~(n >> 1) : n >> 1;
      if (which) lo += step; else la += step;
    }
    line.push(Math.round(la / 10) / 1e5, Math.round(lo / 10) / 1e5);
  }
  const turns = leg.maneuvers || [], sum = d.trip.summary || {};
  return { minutes: Math.max(1, Math.round((sum.time || 0) / 60)), meters: Math.round((sum.length || 0) * 1000), line,
    steps: turns.map((m, i) => ({ text: m.instruction || '', meters: i ? Math.round((turns[i - 1].length || 0) * 1000) : 0 })).filter((x) => x.text),      // meters: how far you go before this turn
    notes: [sum.has_toll && 'This way has a toll.', sum.has_ferry && 'This way takes a ferry.'].filter(Boolean) };
}
const routeLink = (r) => `https://maps.apple.com/?daddr=${r.to.lat},${r.to.lon}&dirflg=${r.by === 'drive' ? 'd' : 'w'}&q=${encodeURIComponent(r.to.name)}`;
async function startRoute(to, by) {
  const job = ++routeJob;
  route = { to, by: by || (route && route.to.k === to.k ? route.by : ''), state: 'loading', from: route && route.to.k === to.k ? route.from : null };
  drawRoute();
  let from = route.from || (pos && !me.away ? { lat: pos.lat, lon: pos.lon } : null);
  if (!from && navigator.geolocation) {      // the page is not following the phone: ask once, for this
    try { const g = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { timeout: 8000, maximumAge: 120000 })); from = { lat: g.coords.latitude, lon: g.coords.longitude }; } catch { /* said below */ }
  }
  if (job !== routeJob) return;
  if (!from) { route.state = 'nowhere'; return drawRoute(); }
  route.from = from;
  if (!route.by) route.by = metersBetween(from, to) < 2400 ? 'walk' : 'drive';      // a walk up to about a mile and a half, a drive beyond
  drawRoute();
  let a = null;
  try { a = await (NATIVE && NATIVE.route ? NATIVE.route : webRoute)({ lat: to.lat, lon: to.lon, from: [from.lat, from.lon], by: route.by }); } catch { /* said below */ }
  if (job !== routeJob) return;
  if (!a || !Array.isArray(a.line) || a.line.length < 4) { route.state = a && a.error === 'none' ? 'none' : 'failed'; return drawRoute(); }
  Object.assign(route, { state: 'ok', minutes: a.minutes, meters: a.meters, steps: a.steps || [], notes: a.notes || [], line: a.line });
  drawRoute(true);
  announce(`${feedSpan(route.minutes)} ${route.by === 'walk' ? 'on foot' : 'by car'}, ${farText(route.meters)}, to ${to.name}.`);
}
function endRoute() {
  routeJob++; route = null;
  drawRoute();
  if (tab === 'map') renderDeck();
}
function drawRoute(fit) {            // the bar over the cards, and the line on the map
  const wrap = $('#deckwrap');
  if (!wrap) return;
  let bar = $('#routebar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'routebar'; bar.hidden = true; wrap.prepend(bar); }
  $('#mapwrap').classList.toggle('routing', !!route);
  bar.hidden = !route;
  if (map) {
    if (!routeLayer) routeLayer = L.layerGroup().addTo(map);
    routeLayer.clearLayers();
    if (route && route.state === 'ok') {
      const coords = [];
      for (let i = 0; i + 1 < route.line.length; i += 2) coords.push([route.line[i + 1], route.line[i]]);
      L.geoJSON({ type: 'Feature', properties: { GEOID: `route|${route.to.k}|${route.by}|${route.meters}` }, geometry: { type: 'LineString', coordinates: coords } },
        { interactive: false, style: { color: '#0a84ff', weight: 6, opacity: 0.92 } }).addTo(routeLayer);
      if (!meMarker) L.circleMarker([route.from.lat, route.from.lon], { radius: 6, fillColor: '#ffffff', fillOpacity: 1, color: '#0a84ff', weight: 3, interactive: false }).addTo(routeLayer);      // where the way starts, when the blue dot is not on the map
      if (fit) {                     // the whole way on the part of the map you can see
        const b = L.latLngBounds(coords.map(([x, y]) => [y, x])), s = map.getSize(), [top, bottom] = cover(), crs = L.CRS.EPSG3857;
        const nw = crs.latLngToPoint(b.getNorthWest(), 0), se = crs.latLngToPoint(b.getSouthEast(), 0);
        const w = Math.max(90, s.x - 110), h = Math.max(90, s.y - top - bottom - 80);
        const z = Math.min(17, Math.log2(Math.min(w / Math.max(1e-7, se.x - nw.x), h / Math.max(1e-7, se.y - nw.y))));
        const mid = L.point((nw.x + se.x) / 2, (nw.y + se.y) / 2).multiplyBy(2 ** z).add([0, (bottom - top) / 2]);
        quiet = Date.now() + 1500;
        map.setView(crs.pointToLatLng(mid, z), z, { animate: true });
      }
    }
  }
  if (!route) { bar.innerHTML = ''; return; }
  const r = route, how = r.by === 'drive' ? 'by car' : 'on foot';
  const line = r.state === 'ok' ? `<b>${esc(feedSpan(r.minutes))} ${how}</b><span>${esc(farText(r.meters))} · to ${esc(r.to.name)}</span>`
    : r.state === 'loading' ? `<b>Finding the way…</b><span>to ${esc(r.to.name)}</span>`
    : r.state === 'nowhere' ? `<b>Daylight does not know where you are.</b><span>${NATIVE ? 'Turn on location for Daylight' : 'Allow location for this site'} to get directions from where you are, or open the trip in Apple Maps.</span>`
    : r.state === 'none' ? `<b>${ROUTE_BY} has no way ${how} from where you are.</b><span>to ${esc(r.to.name)}</span>`
    : `<b>The directions did not load.</b><span>${navigator.onLine === false ? 'You are offline.' : `${ROUTE_BY === 'Apple Maps' ? 'Apple Maps' : 'The directions service'} did not answer.`} <button class="near" data-act="route-again">Try again</button></span>`;
  const pick = (by, label) => `<button class="pill${r.by === by ? ' on' : ''}" data-act="route-by" data-by="${by}" aria-pressed="${r.by === by}">${label}</button>`;
  bar.innerHTML = `<div class="rtop"><div class="rsay" role="status">${line}</div><button class="rx" data-act="route-end" aria-label="End directions">×</button></div>
    <div class="rbtns">${r.state === 'nowhere' ? '' : pick('walk', 'Walk') + pick('drive', 'Drive')}${r.state === 'ok' && r.steps.length ? '<button class="near" data-act="route-steps">Steps</button>' : ''}
      <a class="near" href="${esc(routeLink(r))}" target="_blank" rel="noopener">Apple Maps</a></div>
    ${r.state === 'ok' && r.steps.length ? `${routeSteps(r)}<p class="fine rsrc">${ROUTE_SRC}</p>` : ''}`;      // the turns are listed here where the screen is wide; on a narrow one they are behind "Steps"
}
const routeSteps = (r) => `<ol class="rsteps">${r.steps.map((s) => `<li><span>${esc(s.text)}</span>${s.meters >= 5 ? `<small>after ${esc(farText(s.meters))}</small>` : ''}</li>`).join('')}</ol>`;
function routeSheet() {
  const r = route;
  if (!r || r.state !== 'ok') return;
  openSheet(`<h3>${esc(feedSpan(r.minutes))} ${r.by === 'drive' ? 'by car' : 'on foot'} to ${esc(r.to.name)}</h3>
    <p class="fine">${esc(farText(r.meters))}, from where you are. ${ROUTE_SRC}</p>
    ${r.notes.length ? `<p class="fine">${r.notes.map(esc).join(' ')}</p>` : ''}
    ${routeSteps(r)}
    <div class="btns"><a class="primary slim" href="${esc(routeLink(r))}" target="_blank" rel="noopener">Start in Apple Maps</a><button class="ghost" data-act="close-sheet">Back to the map</button></div>
    <p class="fine" style="margin-top:12px">Daylight shows the way and the turns. For spoken directions as you go, start the trip in Apple Maps.</p>`);
}
function eventSheet(id) {
  const e = findEvent(id);
  if (!e) return;
  const [label, color] = ECAT[catOf(e)] || ['Event', '#6b7280'];
  const src = eventsMeta && eventsMeta.sources.find((s) => s.id === e.src);
  const circle = e.circle && me.circles.find((c) => c.id === e.circle);
  const kept = planFor(id);
  openSheet(`<div class="sh-kind" style="--c:${color}">${esc(label)}${e.g ? ' · ' + esc(e.g) : ''}</div>
    <div class="sh-text">${esc(e.t)}</div>
    <div class="sh-meta"><span><b>${esc(whenText(e, true))}</b></span>
      ${e.v ? `<span><b>${esc(e.v)}</b>${e.r ? ' · ' + esc(e.r) : ''}${e.a ? ' · ' + esc(e.a) : ''}${distLabel(e) ? ' · ' + esc(distLabel(e)) : ''}</span>` : ''}
      ${e.who ? `<span>For: ${esc(e.who)}</span>` : ''}${circle ? `<span>With: ${esc(circle.name)}${circle.people ? ' (' + esc(circle.people) + ')' : ''}</span>` : ''}</div>
    ${e.d || e.n ? `<p>${esc(e.d || e.n)}</p>` : ''}
    ${e.mine && e.stops && e.stops.length > 1 ? `<h4>Stops</h4><ol class="stops">${e.stops.map((st, i) => `<li><span${st.pid && byId.get(st.pid) ? ` class="ev" role="button" tabindex="0" data-act="place" data-id="${esc(st.pid)}"` : ''}>${esc(stopLabel(st))}</span>
      ${i ? `<button class="near" data-act="drop-stop" data-id="${esc(id)}" data-i="${i}" aria-label="Remove ${esc(st.n)}">Remove</button>` : ''}</li>`).join('')}</ol>` : ''}
    <div class="btns">
      ${e.u ? `<a class="primary slim" href="${esc(e.u)}" target="_blank" rel="noopener">Details and sign-up</a>` : ''}
      ${e.lat != null ? `<button class="ghost" data-act="show-event" data-id="${esc(id)}">Show on map</button>` : ''}
      ${e.mine ? `<button class="ghost" data-act="meetup" data-edit="${esc(id)}">Edit</button>` : `<button class="ghost${kept ? ' on' : ''}" data-act="keep" data-id="${esc(id)}">${kept ? '★ In my plans' : '☆ Add to my plans'}</button>`}
      <button class="ghost" data-act="ics" data-id="${esc(id)}">Add to calendar</button>
      ${NATIVE && (reminded(id) || remindAt(e)) ? `<button class="ghost${reminded(id) ? ' on' : ''}" data-act="remind" data-id="${esc(id)}">${reminded(id) ? 'Reminder ' + esc(remindLabel(me.remind[id])) : 'Remind me'}</button>` : ''}
      <button class="ghost" data-act="share" data-id="${esc(id)}">${e.mine ? 'Send invite' : 'Share'}</button>
      ${e.mine ? `<button class="ghost danger" data-act="drop-plan" data-id="${esc(id)}">Delete</button>` : ''}
    </div>
    ${src ? `<p class="fine">From the ${esc(src.name)} calendar. Check their page before you go: times change.</p>` : ''}`);
  nativeShowing({ kind: 'event', id, title: e.t, sub: whenText(e) });
}
function venueSheet(evs) {
  openSheet(`<h3>${esc(evs[0].v || 'Here')}</h3><ul class="rows">${evs.slice(0, 40).map(eventRow).join('')}</ul>`);
}
function suggest(text) {           // place names that match what you're typing
  const q = text.trim();
  if (q.length < 2) return [];
  const o = pos || origin();
  return searchIn(places, q, (p) => p.name).sort((a, b) => metersBetween(o, a) - metersBetween(o, b)).slice(0, 5);
}
function meetupSheet(opt = {}) {
  const old = opt.edit ? planFor(opt.edit) : null;
  const p = opt.place ? byId.get(opt.place) : old && old.pid ? byId.get(old.pid) : null;
  const d = old ? old.s.slice(0, 10) : dayKey(addDays(now(), 1)), tm = old ? old.s.slice(11, 16) : '18:00';
  openSheet(`<h3>${old ? 'Edit plan' : 'Make a plan'}</h3>
    <form data-form="meetup" data-edit="${esc(old ? old.id : '')}">
      <label class="lab" for="mt">What</label><input class="field" id="mt" name="t" required maxlength="80" placeholder="Date night, Saturday run, coffee with Sam" value="${esc(old ? old.t : '')}">
      <div class="two"><div><label class="lab" for="md">Day</label><input class="field" id="md" type="date" name="d" required value="${d}"></div>
        <div><label class="lab" for="mtm">Time</label><input class="field" id="mtm" type="time" name="tm" required value="${tm}"></div></div>
      <label class="lab" for="mwhere">Where</label><input class="field" name="v" id="mwhere" autocomplete="off" placeholder="Start typing a place" value="${esc(p ? p.name : old ? old.v || '' : '')}">
      <input type="hidden" name="pid" id="mpid" value="${esc(p ? p.id : '')}"><div class="sugg" id="msugg"></div>
      ${me.circles.length ? `<label class="lab" for="mcircle">Circle</label><select class="field" id="mcircle" name="circle"><option value="">No circle</option>${me.circles.map((c) => `<option value="${esc(c.id)}"${(old && old.circle === c.id) || opt.circle === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : ''}
      <label class="lab" for="mnote">Note</label><textarea class="field" id="mnote" name="n" maxlength="240" placeholder="What to bring, where exactly to meet.">${esc(old ? old.n || '' : '')}</textarea>
      <button class="primary">${old ? 'Save' : 'Save plan'}</button>
    </form>
    <p class="fine" style="margin-top:12px">It goes in your plans and on your map. To invite people, send them the link: the link holds the plan itself, and nothing is stored on a server.</p>`);
}
function circleSheet(id) {
  const c = me.circles.find((x) => x.id === id);
  openSheet(`<h3>${c ? 'Circle' : 'New circle'}</h3>
    <form data-form="circle" data-id="${esc(c ? c.id : '')}">
      <label class="lab" for="cname">Name</label><input class="field" id="cname" name="name" required maxlength="40" placeholder="Running friends" value="${esc(c ? c.name : '')}">
      <label class="lab" for="cpeople">People</label><input class="field" id="cpeople" name="people" maxlength="300" placeholder="Sam, Priya, Jo" value="${esc(c ? c.people || '' : '')}">
      <label class="lab" for="cspot">Usual spot</label><input class="field" id="cspot" name="spot" maxlength="80" placeholder="Bluemont Park" value="${esc(c ? c.spot || '' : '')}">
      <label class="lab" for="cwhen">Usual time</label><input class="field" id="cwhen" name="when" maxlength="60" placeholder="Saturdays at 8" value="${esc(c ? c.when || '' : '')}">
      <button class="primary">Save</button>
    </form>
    ${c ? `<button class="ghost" data-act="meetup" data-circle="${esc(c.id)}">Make a plan with this circle</button>
      <button class="ghost danger" data-act="drop-circle" data-id="${esc(c.id)}">Delete circle</button>` : ''}`);
}
let invite = null;
function inviteSheet(m) {
  invite = m;
  const e = withTimes({ ...m, mine: true });
  openSheet(`<div class="sh-kind" style="--c:#8a52d9">You're invited</div>
    <div class="sh-text">${esc(m.t)}</div>
    <div class="sh-meta"><span><b>${esc(whenText(e, true))}</b></span>${m.v ? `<span><b>${esc(m.v)}</b></span>` : ''}</div>
    ${m.n ? `<p>${esc(m.n)}</p>` : ''}
    ${m.stops ? `<h4>Stops</h4><ol class="stops">${m.stops.map((st) => `<li><span>${esc(st.n)}</span></li>`).join('')}</ol>` : ''}
    <button class="primary" data-act="accept-invite">Add to my plans</button>
    <button class="ghost" data-act="close-sheet">Not now</button>`);
}
function settingsSheet() {
  openSheet(`<h3>Settings</h3>
    <p class="fine">${esc(`${places.length.toLocaleString()} places${events.length ? ` and ${events.length} upcoming events` : ''} are loaded for ${hereName()}.${pack ? '' : ' The places are the ones around the spot you opened; move the map and tap the update button for another area.'}`)}</p>
    <label class="toggle"><span>Use my location<br><span class="fine">Sorts by what's near you and lists the places you visit.</span></span>
      <input type="checkbox" id="uselocation" ${me.useLocation ? 'checked' : ''}></label>
    <label class="toggle"><span>Zoom buttons on the map<br><span class="fine">Plus and minus buttons, for zooming without a pinch.</span></span>
      <input type="checkbox" id="usezoom" ${(me.zoomBtns == null ? canHover : me.zoomBtns) ? 'checked' : ''}></label>
    <label class="toggle"><span>County borders on the map<br><span class="fine">Outlines from the Census Bureau, read for the area in view.</span></span>
      <input type="checkbox" id="useborders" ${me.borders === false ? '' : 'checked'}></label>
    <label class="toggle"><span>Verse of the day in the paper<br><span class="fine">A passage from Proverbs, World English Bible.</span></span>
      <input type="checkbox" id="useverse" ${me.verse === false ? '' : 'checked'}></label>${NATIVE && NATIVE.brief && mindState === 'ready' ? `
    <label class="toggle"><span>Summary at the top of the paper<br><span class="fine">A few sentences written on this iPhone by Apple Intelligence. Nothing is sent anywhere.</span></span>
      <input type="checkbox" id="usebrief" ${me.brief === false ? '' : 'checked'}></label>` : ''}
    <h4>Place</h4>
    <p class="fine">Showing ${esc(hereName())}${me.county && !pack ? `, ${esc(me.county.state)}` : ''}${me.away ? '. You picked it, so it stays put until you tap the locate button.' : '.'}</p>
    <button class="ghost" data-act="where">Change place</button>
    <button class="ghost" data-act="refresh">Refresh places and events</button>
    <button class="ghost" data-act="export">Back up what I've saved</button>
    <button class="ghost danger" data-act="erase">Erase everything I've saved</button>
    <a class="ghost" href="${NATIVE ? SITE : ''}counties.html">For county governments</a>
    <h4>Storage on this phone</h4>
    <p class="fine" id="storage">Measuring…</p>
    <button class="ghost" data-act="clear-cache">Clear downloaded data</button>
    <button class="ghost" data-act="reload">Reload Daylight</button>
    <h4>Privacy</h4>
    <p class="fine">There is no account and no Daylight server, and Daylight does not track you. Your circles, plans, notes, saved places and visits are stored only ${HERE}. So is what the Feed keeps: the places you opened, your answers to its questions, and which kinds of place you open most.
      To show anything, the app asks other services for data. Each one sees your internet address, plus what is listed here:</p>
    <ul class="fine">
      <li><b>Weather and earthquakes</b> (Open-Meteo, National Weather Service, USGS): your position rounded to about half a mile, or the place you picked.</li>
      <li><b>Which county you are in</b> (National Weather Service) and <b>nearby places</b> outside Arlington (OpenStreetMap's Overpass servers, run by volunteer groups): your position rounded to about a block.</li>
      <li><b>The map</b> (${NATIVE && NATIVE.map ? 'Apple Maps' : 'OpenStreetMap'}) and <b>county borders</b> (U.S. Census Bureau; you can turn borders off above): the part of the map you are looking at.</li>${NATIVE && NATIVE.place ? `
      <li><b>Travel time, Look Around and Apple's page for a place</b> (Apple Maps), when you open a place: that place's name and position, and for the travel time your own position.</li>
      <li><b>Directions</b> (Apple Maps), when you ask for them: where you are and where you are going.</li>` : `
      <li><b>Directions</b> (an OpenStreetMap routing server run by the volunteer group FOSSGIS in Germany), when you ask for them: where you are and where you are going.</li>`}
      <li><b>Place names</b> (OpenStreetMap Nominatim), when you use your location or update the map to a new area: that spot rounded to about half a mile.</li>
      <li><b>Finding a place</b> (Open-Meteo): the county, city or ZIP you typed.</li>
      <li><b>The paper and the guide</b> (the newsrooms named in the paper, Wikidata, USGS, NOAA, FEMA): the county's name or code. The verse comes from bible-api.com.</li>
      <li><b>Bikeshare docks</b> (Lyft's public feed), when you open one. ${NATIVE ? `</li>
      <li><b>County listings and calendars</b> (the Daylight website, hosted by GitHub): the code of the county you open.` : `<b>The map software</b> itself loads from unpkg.com.`}</li>${NATIVE && NATIVE.day ? `
      <li><b>Siri, Shortcuts, the widgets and the summary in the paper</b>: nothing is sent. Daylight keeps a copy of the day on this iPhone (the weather, events, headlines and your saved places) for them to read. The summary and the answers to questions are written on this iPhone by Apple Intelligence, where the iPhone has it.</li>` : ''}
      <li><b>Listed companies</b> (the Daylight website): one list for the whole country, the same for everyone. Tapping a company opens it ${STOCKS_SAY}, with its ticker symbol.</li>
    </ul>
    <h4>Sources</h4>
    <p class="fine">Places and place names: © OpenStreetMap contributors${pack ? ', and Arlington County open data' : ''}.${NATIVE && NATIVE.map ? ' The map, travel times, directions and Look Around: Apple Maps.' : ' Directions: worked out from OpenStreetMap data by FOSSGIS’s Valhalla server.'} Weather: Open-Meteo and the National Weather Service.
      County borders and the list of counties: U.S. Census Bureau. Rivers and earthquakes: USGS. Tides: NOAA. Disaster declarations: FEMA. County facts and local listings: Wikidata.
      Events: the calendars named on the Happening tab. News: the outlets named under each item. Verse: World English Bible, from bible-api.com. Listed companies and their headquarters: Wikipedia, Wikidata and the Nasdaq Trader symbol directory.</p>`);
  showStorage();
}

// ------------------------------------------------------------------ actions
async function obLocate() {
  const err = $('#ob-err');
  if (err) err.textContent = 'Finding you…';
  const p = await locate(12000, true);
  if (!p) { if (err) err.textContent = 'Could not get your location. It may be off or not allowed. Type a county, city or ZIP instead.'; return; }
  const first = !me.town;
  me.useLocation = true; me.away = false; me.county = null;
  const pk = packFor(p);
  me.town = pk ? { name: pk.name, admin: pk.admin, lat: p.lat, lon: p.lon } : { ...(await reverseName(p)), lat: p.lat, lon: p.lon };
  save(); closeSheet(); mapFresh = true; if (!['map', 'paper', 'guide', 'feed'].includes(tab)) tab = 'map'; render(); startWatch();
  wx = await getWeather(); await loadData(true);
  if (first) { readInvite(); openShared(); }
}
function download(name, text, type) {
  if (NATIVE) { NATIVE.saveFile(name, text, type).catch(() => toast('Could not make the file.')); return; }      // the share sheet: Save to Files, AirDrop, Mail
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function shareText(title, text, url) {
  if (NATIVE) { NATIVE.share(title, text, url).catch(() => {}); return; }
  if (navigator.share) { try { await navigator.share({ title, text, url }); } catch { /* cancelled */ } return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('Link copied.'); } catch { prompt('Copy this link', url); }
}
function resetSearch() { query = ''; $('#search').value = ''; }
const ACTIONS = {
  tab: (el) => { if (NATIVE && el.dataset.tab !== tab && !el.quiet) NATIVE.haptic('tick'); if (el.dataset.tab === 'paper' && tab !== 'paper') openPaper(); tab = el.dataset.tab; render(); announce(TAB_NAME[tab]); if (me.town) startWatch(); },
  settings: () => settingsSheet(),
  where: () => placePicker(),
  'go-here': () => goHere(),
  'load-here': () => goHere(),          // the button's old name, for a page saved before this change
  'pick-loc': (el) => pickLoc(+el.dataset.i),
  'switch-county': () => { const c = linkCounty; linkCounty = null; if (c) goToPlace({ name: c.name, admin: c.state, lat: c.lat, lon: c.lon, county: c, seat: true }).then(openShared); },
  'add-link': () => linkSheet(),
  'drop-link': (el) => { me.links = (me.links || []).filter((l) => l.id !== el.dataset.id); save(); render(); },
  'share-place': (el) => {
    const p = byId.get(el.dataset.id);
    if (p) shareText(p.name, `${p.name} (${KIND[p.kind]})${p.addr ? ', ' + p.addr : ''}`, `${SITE}${me.county ? '?c=' + me.county.fips : ''}#p=${b64(JSON.stringify({ n: p.name, k: p.kind, lat: p.lat, lon: p.lon }))}`);
  },
  'share-paper': () => {
    const lead = paper && paper.posts.filter((x) => x.role === 'news').sort((a, b) => b.at - a.at)[0];
    shareText(`The Daylight: ${hereName()}`, lead ? `Today in ${hereName()}: ${lead.t}` : `Today's paper for ${hereName()}`, `${SITE}?${me.county ? 'c=' + me.county.fips + '&' : ''}tab=paper`);
  },
  'add-to-plan': (el) => {
    const p = byId.get(el.dataset.id), open = me.plans.filter((x) => x.mine && withTimes(x).E > now());
    if (!p) return;
    if (!open.length) return meetupSheet({ place: p.id });
    openSheet(`<h3>Add ${esc(p.name)} to…</h3><ul class="rows">${open.map((x) => `<li><button class="row" style="--c:#e09600" data-act="plan-add" data-plan="${esc(x.id)}" data-id="${esc(p.id)}">
      <span class="main"><b>${esc(x.t)}</b><small>${esc(whenText(withTimes(x)))}${x.v ? ' · starts at ' + esc(x.v) : ''}</small></span><span class="go">+</span></button></li>`).join('')}</ul>
      <button class="ghost" data-act="meetup" data-place="${esc(p.id)}">Start a new plan here</button>`);
  },
  'plan-add': (el) => {
    const pl = planFor(el.dataset.plan), p = byId.get(el.dataset.id);
    if (!pl || !p) return;
    if (!pl.stops) pl.stops = pl.v ? [{ n: pl.v, lat: pl.lat, lon: pl.lon, pid: pl.pid }] : [];
    if (pl.stops.length >= 8) return toast('A plan can have up to 8 stops.');
    pl.stops.push({ n: p.name, lat: p.lat, lon: p.lon, pid: p.id });
    if (!pl.v) { pl.v = p.name; pl.lat = p.lat; pl.lon = p.lon; pl.pid = p.id; }
    save(); eventSheet(pl.id); if (tab === 'map') drawMarkers(); else render(); toast(`Stop ${pl.stops.length} added`);
  },
  'drop-stop': (el) => { const pl = planFor(el.dataset.id); if (!pl || !pl.stops) return; pl.stops.splice(+el.dataset.i, 1); save(); eventSheet(pl.id); if (tab === 'map') drawMarkers(); },
  'clear-cache': async () => {
    if (window.caches) for (const k of await caches.keys()) if (k.startsWith('daylight-')) await caches.delete(k);      // only Daylight's own
    [K_LIVE, K_PAPER, K_BIKES, K_RIVER, K_WEATHER].forEach(dropKey);
    paper = null; closeSheet(); toast('Cleared. Fetching fresh…');
    await loadData(true); printPaper(true);
  },
  'paper-refresh': () => { toast('Fetching the latest…'); paperNone = ''; if (tab === 'paper') render(); printPaper(true).then(() => toast(paper && paper.key === paperKey() && Date.now() - paper.at < 20000 ? 'Up to date' : 'Nothing could be fetched. Check the connection.')); },
  'close-sheet': () => closeSheet(),
  reload: () => { try { sessionStorage.setItem('daylight.tab', tab); } catch { /* fine */ } location.reload(); },
  'ob-locate': () => obLocate(),
  locate: async () => {
    if (!map) return toast('The map did not load. Reload Daylight to try again.');
    if (map && pos && !me.away && !compassOn && !compassNo && hasCompass() && map.getZoom() >= 15) {      // already centered on you: a second tap turns the compass on
      const pt = map.latLngToContainerPoint([pos.lat, pos.lon]), s = map.getSize(), [top, bottom] = cover();
      if (Math.hypot(pt.x - s.x / 2, pt.y - (top + (s.y - top - bottom) / 2)) < 50) { startCompass(); return; }
    }
    toast('Finding you…');
    const p = await locate(10000, true);
    if (!p) return toast('Could not get your location. It may be off or not allowed.');
    if (!me.useLocation || me.away) { me.useLocation = true; me.away = false; save(); startWatch(); }
    stampNear(); moveMe(); seat(p.lat, p.lon, Math.max(map.getZoom(), 16));
    if (hasCompass() && !compassOn && !compassHint) { compassHint = true; toast('Tap again to show which way you face.'); }
    if (packFor(p) !== pack || (!pack && loadedFor !== liveKey(p))) loadData(true);
  },
  filter: (el) => {
    const k = el.dataset.k;
    filter = el.dataset.row && filter === k && !query ? 'near' : k;        // in the row, a second tap on the filter in use clears it
    closeSheet(); resetSearch(); chosenAuto = true; renderChips(); drawMarkers(); renderDeck();
  },
  filters: () => filterSheet(),
  'plan-day': () => {                // late in the evening, the day to plan is tomorrow. A draft you were just working on is kept
    const t = now();
    const m = t.getHours() * 60 + t.getMinutes();
    const old = dayDraft, stale = !old || Date.now() - old.made > 30 * 60000 || old.day !== dayKey(), late = !stale && !old.plus && old.parts.some((x) => x.at < m);
    if (stale || late) draftDay(m >= 1290 ? 1 : 0, m >= 1290);
    if (late && !dayDraft.plus) for (const x of dayDraft.parts) {      // a time has passed, so the times are set again: what you had picked for each part stays
      const o = old.parts.find((y) => y.name === x.name);
      if (o && o.keys.join() === x.keys.join()) Object.assign(x, { k: o.k, pid: o.pid, use: o.use });
    }
    daySheet();
  },
  'day-when': (el) => { draftDay(+el.dataset.plus); daySheet(); },
  'day-kind': (el) => { const x = dayDraft.parts[+el.dataset.i]; x.k = +el.dataset.j; x.pid = null; daySheet(); },
  'day-next': (el) => {              // the next candidate that no other part of the day is using
    const x = dayDraft.parts[+el.dataset.i], taken = new Set(dayDraft.parts.filter((y) => y !== x && y.use).map((y) => y.pid));
    let c = dayCands(x).filter((q) => !taken.has(q.id));
    if (c.length < 2) { const before = new Set(dayDraft.parts.slice(0, +el.dataset.i).filter((y) => y.use).map((y) => y.pid)); c = dayCands(x).filter((q) => !before.has(q.id)); }      // the only others are held by later parts: take one, and that part picks again
    const at = c.findIndex((q) => q.id === x.pid);
    x.pid = c.length ? c[(at + 1) % c.length].id : null; daySheet();
  },
  'day-skip': (el) => { const x = dayDraft.parts[+el.dataset.i]; x.use = !x.use; daySheet(); },
  'day-save': () => saveDay(),
  'go-filter': (el) => { filter = el.dataset.k; resetSearch(); chosenAuto = true; tab = 'map'; render(); },
  card: (el) => { const k = el.dataset.k; if (k !== chosen || wide()) { choose(k, wide()); deckTo(true); } if (k[0] === 'e') eventSheet(k.slice(2)); else placeSheet(k.slice(2)); },
  'card-save': (el) => {
    const id = el.dataset.id;
    if (me.saved[id]) delete me.saved[id]; else me.saved[id] = 1;
    save(); toast(me.saved[id] ? 'Saved. It is under Mine.' : 'Removed from saved');
    chosen = 'p:' + id; chosenAuto = false; renderChips(); drawMarkers(); renderDeck();
  },
  place: (el) => placeSheet(el.dataset.id),
  companies: () => { const cos = companiesHere(); if (cos.length) openSheet(`<h3>Listed companies based in ${esc(hereName())}</h3><ul class="rows">${cos.map(stockRow).join('')}</ul>
    <p class="fine" style="margin-top:12px">Companies on the New York Stock Exchange or Nasdaq${companies.at ? `, as of ${esc(companies.at)}` : ''}. Each opens ${STOCKS_SAY}. Headquarters: Wikipedia’s S&amp;P index lists and Wikidata, which anyone can correct. Listings: Nasdaq Trader.</p>`); },
  event: (el) => { const e = findEvent(el.dataset.id); if (e && tab === 'feed') feedLike('e:' + catOf(e), 0.5); eventSheet(el.dataset.id); },
  'feed-more': () => {
    const r = feedDeal();
    if (r.length) feed.rounds.push(r); else feed.dry = true;
    if (NATIVE) NATIVE.haptic('tick');
    render();
    const h = r.length && $(`#fr${feed.rounds.length - 1}`);
    if (h) h.scrollIntoView({ behavior: glide(), block: 'start' });
  },
  'feed-new': () => {
    const cs = feedStories(feedCtx()).filter((c) => c.at > feed.at).sort((a, b) => b.at - a.at);
    cs.forEach((c) => { feed.had.add(c.k); delete c.s; });
    feed.rounds[0].unshift(...cs); feed.at = Date.now();
    render(); $('#view').scrollTo({ top: 0, behavior: glide() });
  },
  'feed-less': (el) => {
    const c = feedFind(el.dataset.k);
    if (!c) return;
    const f = feedMe(), p = c.type === 'place' ? byId.get(c.id) : null, e = c.type === 'event' ? findEvent(c.id) : null;
    if (p) feedLike(p.g.id, -4);
    if (e) feedLike('e:' + catOf(e), -4);
    f.seen[c.k] = f.day.d;
    feed.rounds.forEach((r) => { const i = r.indexOf(c); if (i >= 0) r.splice(i, 1); });
    save(); render(); toast(p ? `Fewer ${p.g.title.toLowerCase()} places from now on.` : 'Fewer like this from now on.');
  },
  'feed-answer': (el) => {
    const c = feedFind(el.dataset.k);
    if (!c || c.a != null) return;
    const f = feedMe();
    if (c.live === 'open') { const p = byId.get(c.ids[0]), st = p && openState(p); if (!st) return; c.right = st.open ? 0 : 1; c.tell = `${st.text}.`; }
    c.a = +el.dataset.i;
    const ok = c.a === c.right;
    f.q.asked++; f.day.asked++;
    if (ok) { f.q.right++; f.day.right++; f.q.run++; f.q.best = Math.max(f.q.best, f.q.run); } else f.q.run = 0;
    c.run = f.q.run; f.seen[c.k] = f.day.d;
    save(); if (NATIVE) NATIVE.haptic(ok ? 'done' : 'tap');
    render(); announce(`${ok ? 'Right.' : 'Not this time.'} ${c.tell}`);
  },
  'feed-how': () => feedSheet(),
  'feed-forget': () => { const f = feedMe(); f.like = {}; f.seen = {}; save(); closeSheet(); if (tab === 'feed') render(); toast('Forgotten. The feed goes by its rules alone.'); },
  range: (el) => { range = el.dataset.k; eshow = 80; render(); },
  ecat: (el) => { ecat = el.dataset.k; eshow = 80; render(); },
  'more-events': () => { eshow += 120; render(); },
  nearest: (el) => {
    const k = el.dataset.kind, o = pos || origin();
    const best = places.filter((p) => p.kind === k).sort((a, b) => metersBetween(o, a) - metersBetween(o, b))[0];
    if (!best) return toast('None on the map here.');
    filter = best.g.id; resetSearch(); focus = best; chosen = 'p:' + best.id; chosenAuto = false; tab = 'map'; render(); placeSheet(best.id);
  },
  'apple-show': (el) => { if (NATIVE && NATIVE.placeShow) NATIVE.placeShow(el.dataset.what); },
  route: (el) => {                    // the way there, on the map here
    const p = byId.get(el.dataset.id);
    if (!p) return;
    if (!shownPlaces().includes(p)) { filter = p.g.id; resetSearch(); }
    focus = p; chosen = 'p:' + p.id; chosenAuto = false; tab = 'map'; closeSheet(); render();
    if (NATIVE) NATIVE.haptic('tick');
    startRoute({ k: 'p:' + p.id, lat: p.lat, lon: p.lon, name: p.name });
  },
  'route-by': (el) => { if (route && route.by !== el.dataset.by) { if (NATIVE) NATIVE.haptic('tick'); startRoute(route.to, el.dataset.by); } },
  'route-again': () => { if (route) startRoute(route.to, route.by); },
  'route-steps': () => routeSheet(),
  'route-end': () => endRoute(),
  'show-on-map': (el) => { const p = byId.get(el.dataset.id); if (!p) return; if (!shownPlaces().includes(p)) { filter = p.g.id; resetSearch(); } focus = p; chosen = 'p:' + p.id; chosenAuto = false; tab = 'map'; closeSheet(); render(); },
  'show-event': (el) => { const e = findEvent(el.dataset.id); if (!e) return; filter = 'events'; resetSearch(); focus = e; chosen = 'e:' + e.id; chosenAuto = false; tab = 'map'; closeSheet(); render(); },
  'save-place': (el) => { const id = el.dataset.id; if (me.saved[id]) delete me.saved[id]; else { me.saved[id] = 1; if (byId.get(id)) feedLike(byId.get(id).g.id, 2); } save(); placeSheet(id); if (tab === 'map') { renderChips(); drawMarkers(); renderDeck(); } else render(); },
  been: (el) => { const id = el.dataset.id; if (me.been[id]) delete me.been[id]; else me.been[id] = dayKey(); save(); placeSheet(id); if (tab === 'map') drawMarkers(); else render(); },
  keep: (el) => {
    const id = el.dataset.id, i = me.plans.findIndex((p) => p.id === id);
    if (i >= 0) { me.plans.splice(i, 1); dropRemind(id); }
    else { const e = events.find((x) => x.id === id); if (e) { const { S, E, ...rest } = e; me.plans.push(rest); } }
    save(); eventSheet(id); if (tab !== 'map') render();
  },
  remind: async (el) => {
    const id = el.dataset.id, e = findEvent(id);
    if (!NATIVE || !e) return;
    if (reminded(id)) { dropRemind(id); save(); eventSheet(id); return; }
    try { if (!await setRemind(e)) return; }
    catch (err) { toast(/denied/.test(String(err && err.message)) ? 'Notifications are off for Daylight. Turn them on in Settings, under Daylight.' : 'Could not set the reminder.'); return; }
    if (!e.mine && !planFor(id)) { const x = events.find((y) => y.id === id); if (x) { const { S, E, ...rest } = x; me.plans.push(rest); } }      // kept with your plans, so the reminder always has something to open
    save(); NATIVE.haptic('done'); eventSheet(id); if (tab !== 'map') render();
  },
  'drop-plan': (el) => { if (!confirm('Delete this plan?')) return; dropRemind(el.dataset.id); me.plans = me.plans.filter((p) => p.id !== el.dataset.id); save(); closeSheet(); render(); },
  ics: (el) => {
    const e = findEvent(el.dataset.id);
    if (!e) return;
    if (!NATIVE) { download('daylight-event.ics', icsFor(e), 'text/calendar'); return; }
    NATIVE.addToCalendar({ title: e.t, start: e.S.getTime(), end: e.E.getTime() - (e.ad ? 60000 : 0), allDay: !!e.ad, location: [e.v, e.a].filter(Boolean).join(', '), notes: e.d || e.n || '', url: e.u || '' })
      .then((r) => { if (r === 'saved') toast('Added to your calendar.'); }).catch(() => {});      // the iPhone's own new-event sheet, filled in
  },
  share: (el) => {
    const e = findEvent(el.dataset.id);
    if (e) shareText(e.t, `${e.t}: ${whenText(e)}${e.v ? ' at ' + e.v : ''}`, e.mine || !e.u ? inviteLink(e) : e.u);
  },
  meetup: (el) => meetupSheet({ place: el.dataset.place, edit: el.dataset.edit, circle: el.dataset.circle }),
  'pick-place': (el) => { const p = byId.get(el.dataset.id); if (!p) return; $('#mwhere').value = p.name; $('#mpid').value = p.id; $('#msugg').innerHTML = ''; },
  circle: (el) => circleSheet(el.dataset.id),
  'drop-circle': (el) => { if (!confirm('Delete this circle?')) return; me.circles = me.circles.filter((c) => c.id !== el.dataset.id); save(); closeSheet(); render(); },
  'accept-invite': () => {
    if (!invite) return;
    me.plans.push({ id: 'm' + uid(), mine: true, ...invite });
    invite = null; save(); history.replaceState(null, '', location.pathname + location.search); closeSheet(); tab = 'mine'; render(); toast('Added to your plans');
  },
  refresh: async () => { closeSheet(); toast('Refreshing…'); me.outside = ''; if (eventsMeta && eventsMeta.auto) eventsMeta.readAt = 0; dropKey(K_WEATHER); getWeather().then((w) => { wx = w; renderSky(); }); await loadData(true, true); await refreshLive(true); printPaper(true); toast(loadOk && loadState === 'ready' ? 'Up to date' : "Couldn't refresh. Showing what was saved."); },
  export: () => download(`daylight-backup-${dayKey()}.json`, JSON.stringify(me, null, 1), 'application/json'),
  erase: () => { if (!confirm(`Erase your circles, plans, notes, saved places and visits from this ${NATIVE ? 'phone' : 'browser'}? This cannot be undone.`)) return; Object.keys(me.remind || {}).forEach(dropRemind); const t = me.town; me = freshMe(); me.town = t; save(); closeSheet(); render(); toast('Erased'); },
};
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) { ev.preventDefault(); fn(el, ev); }
});
document.addEventListener('submit', (ev) => {
  const f = ev.target.closest('form[data-form]');
  if (!f) return;
  ev.preventDefault();
  const v = Object.fromEntries(new FormData(f));
  if (f.dataset.form === 'where') {
    if (locHits.length) return pickLoc(0);
    const err = $('#ob-err');
    if (err) err.textContent = 'Type a county, city or ZIP, then pick it from the list.';
    return;
  }
  if (f.dataset.form === 'link') {
    const u = /^https?:\/\//i.test(v.u.trim()) ? v.u.trim() : 'https://' + v.u.trim();
    try { if (!/\./.test(new URL(u).hostname)) throw new Error('no host'); } catch { return toast('That does not look like a web address.'); }
    me.links = (me.links || []).concat({ id: 'l' + uid(), t: v.t.trim(), u });
    save(); closeSheet(); render(); return toast('Shortcut added');
  }
  if (f.dataset.form === 'meetup') {
    const where = (v.v || '').trim(), hit = v.pid ? byId.get(v.pid) : null, p = hit && hit.name === where ? hit : null;
    const plan = { id: f.dataset.edit || 'm' + uid(), mine: true, t: v.t.trim(), s: `${v.d}T${v.tm}`, v: where, n: (v.n || '').trim(), circle: v.circle || '' };
    const was = planFor(plan.id);
    if (p) { plan.pid = p.id; plan.lat = p.lat; plan.lon = p.lon; }
    else if (was && was.v === where && was.lat != null) { plan.lat = was.lat; plan.lon = was.lon; if (was.pid) plan.pid = was.pid; }
    if (was && was.stops) { plan.stops = was.stops.slice(); plan.stops[0] = { ...(was.v === where ? was.stops[0] : {}), n: where, lat: plan.lat, lon: plan.lon, pid: plan.pid }; }
    if (was && was.e) { const E = new Date(parseLocal(was.e).getTime() + (parseLocal(plan.s) - parseLocal(was.s))); plan.e = `${dayKey(E)}T${pad(E.getHours())}:${pad(E.getMinutes())}`; }      // moved, not shortened
    me.plans = me.plans.filter((x) => x.id !== plan.id).concat(plan);
    if (reminded(plan.id)) { const e = findEvent(plan.id); dropRemind(plan.id); if (e) setRemind(e).then(() => { save(); if (!$('#sheet').hidden) eventSheet(plan.id); }).catch(() => {}); }      // the time may have moved: the reminder moves with it
    save(); render(); eventSheet(plan.id); toast(f.dataset.edit ? 'Saved' : 'Plan saved');
  }
  if (f.dataset.form === 'circle') {
    const c = { id: f.dataset.id || 'c' + uid(), name: v.name.trim(), people: (v.people || '').trim(), spot: (v.spot || '').trim(), when: (v.when || '').trim() };
    const i = me.circles.findIndex((x) => x.id === c.id);
    if (i >= 0) me.circles[i] = c; else me.circles.push(c);
    save(); closeSheet(); render(); toast('Circle saved');
  }
});
let typing;
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.id === 'pq') searchLocs(t.value, showLocHits);
  else if (t.id === 'search') { clearTimeout(typing); typing = setTimeout(() => { query = t.value; chosenAuto = true; renderChips(); goToOnly(); drawMarkers(); renderDeck(); }, 180); }
  else if (t.id === 'eq') { clearTimeout(typing); typing = setTimeout(() => { eq = t.value; eshow = 80; render(); const n = $('#eq'); if (n) { n.focus(); try { n.setSelectionRange(eq.length, eq.length); } catch { /* some browsers refuse on search fields */ } } }, 250); }
  else if (t.id === 'pnote') { const id = t.dataset.id; if (t.value.trim()) me.notes[id] = t.value; else delete me.notes[id]; save(); }
  else if (t.id === 'mwhere') { $('#mpid').value = ''; $('#msugg').innerHTML = suggest(t.value).map((p) => `<button type="button" data-act="pick-place" data-id="${esc(p.id)}">${esc(p.name)} <small>${esc(KIND[p.kind])}${distLabel(p) ? ' · ' + esc(distLabel(p)) : ''}</small></button>`).join(''); }
});
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'hideshut') { hideShut = ev.target.checked; renderChips(); drawMarkers(); renderDeck(); filterSheet(); $('#hideshut').focus(); return; }
  if (ev.target.id === 'usezoom') { me.zoomBtns = ev.target.checked; save(); setZoomButtons(); return; }
  if (ev.target.id === 'useborders') { me.borders = ev.target.checked; save(); borderBox = null; loadBorders(); return; }
  if (ev.target.id === 'usebrief') { me.brief = ev.target.checked; save(); if (tab === 'paper') render(); return; }
  if (ev.target.id === 'useverse') { me.verse = ev.target.checked; save(); paper = null; dropKey(K_PAPER); return; }
  if (ev.target.id !== 'uselocation') return;
  me.useLocation = ev.target.checked; save();
  if (me.useLocation) { startWatch(); locate(10000, true).then((p) => { if (p) { stampNear(); mapFresh = true; } else toast('Could not get your location. It may be off or not allowed.'); }); }
  else { stopWatch(); pos = null; if (meMarker) { meMarker.remove(); meMarker = null; } }
});

// ------------------------------------------------------------------ touch: what a phone app is expected to do
(() => {                             // pull down at the top of a page to refresh it
  const view = $('#view'), tip = document.createElement('div');
  tip.id = 'ptr'; tip.hidden = true; $('#app').append(tip);
  let y0 = null, pull = 0;
  view.addEventListener('touchstart', (e) => { y0 = me.town && view.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null; pull = 0; }, { passive: true });
  view.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    pull = view.scrollTop > 0 ? 0 : e.touches[0].clientY - y0;
    tip.hidden = pull < 28; tip.textContent = pull > 90 ? 'Release to refresh' : 'Pull to refresh'; tip.style.opacity = Math.min(1, pull / 90);
  }, { passive: true });
  const end = () => { if (y0 === null) return; y0 = null; tip.hidden = true; if (pull > 90) ACTIONS.refresh(); pull = 0; };
  view.addEventListener('touchend', end); view.addEventListener('touchcancel', () => { y0 = null; pull = 0; tip.hidden = true; });
})();
(() => {                             // drag a sheet down to close it
  const sh = $('#sheet');
  let y0 = null, dy = 0;
  sh.addEventListener('touchstart', (e) => { y0 = !wide() && sh.scrollTop <= 0 && e.touches.length === 1 && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  sh.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    if (String(window.getSelection ? getSelection() : '')) { y0 = null; dy = 0; sh.style.transform = ''; return; }      // you are selecting text, not closing the sheet
    dy = sh.scrollTop > 0 ? 0 : e.touches[0].clientY - y0;
    if (dy > 0) { sh.style.transition = 'none'; sh.style.transform = `translateY(${dy}px)`; }
  }, { passive: true });
  const end = () => {
    if (y0 === null) return;
    y0 = null; sh.style.transition = 'transform .18s ease-out';
    if (dy > 110) { sh.style.transform = 'translateY(100%)'; setTimeout(() => { closeSheet(); sh.style.transform = ''; sh.style.transition = ''; }, 170); } else sh.style.transform = '';
    dy = 0;
  };
  sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end);
})();

// ------------------------------------------------------------------ start
addEventListener('focusout', () => { if (installed || NATIVE) setTimeout(() => scrollTo(0, 0), 60); });      // the keyboard can leave the page nudged out of place
addEventListener('keydown', (e) => { if (e.key === 'Tab') document.body.classList.add('keys'); });
addEventListener('pointerdown', () => document.body.classList.remove('keys'));
const refitRoute = () => setTimeout(() => { if (route && route.state === 'ok' && tab === 'map') drawRoute(true); }, 700);      // the way stays whole on screen when the screen changes shape
wideQ.addEventListener('change', () => { relayout(); setTimeout(relayout, 350); refitRoute(); });
addEventListener('orientationchange', () => { setTimeout(relayout, 350); refitRoute(); });
if (canHover) $('#deck').addEventListener('mouseover', (e) => {      // with a mouse, pointing at a card points at its pin
  const li = e.target.closest('li[data-k]');
  if (li && wide() && li.dataset.k !== chosen && $('#sheet').hidden) choose(li.dataset.k, false);
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#sheet').hidden) { closeSheet(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('span[role="button"][data-act]')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Enter' && e.target.matches && e.target.matches('input[type="search"]') && !e.target.form) e.target.blur();      // these search as you type: the Search key only has to put the keyboard away
});
$('#deck').addEventListener('scroll', () => { clearTimeout(deckTimer); deckTimer = setTimeout(deckScrolled, 110); }, { passive: true });
function readInvite() {
  const m = /^#m=(.+)$/.exec(location.hash);
  if (!m || !me.town) return;
  try {
    const d = JSON.parse(unb64(m[1]));
    if (!d || !d.t || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(d.s)) return;
    const inv = { t: String(d.t).slice(0, 80), s: d.s, v: String(d.v || '').slice(0, 80), n: String(d.n || '').slice(0, 240), u: /^https:\/\//.test(d.u || '') ? d.u : '' };
    if (typeof d.lat === 'number' && typeof d.lon === 'number') { inv.lat = d.lat; inv.lon = d.lon; }
    if (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(d.e || '') && d.e > d.s) inv.e = d.e;
    const stops = Array.isArray(d.st) ? d.st.filter((x) => Array.isArray(x) && typeof x[1] === 'number' && typeof x[2] === 'number').slice(0, 8).map((x) => ({ n: String(x[0] || '').slice(0, 80), lat: x[1], lon: x[2] })) : [];
    if (stops.length > 1) inv.stops = stops;
    inviteSheet(inv);
  } catch { /* not an invite */ }
}
let centered = false;
async function wake() {        // on open and whenever the app comes back to the front
  render();
  if (!me.town) return;
  startWatch();
  if (me.useLocation) locate(8000).then((p) => {
    if (!p) return;
    stampNear();
    if (me.away) { if (tab === 'map' && map) moveMe(); return; }
    if (!centered) { centered = true; mapFresh = true; }
    if ($('#sheet').hidden) render();
    if (loadState === 'ready' && (packFor(p) !== pack || (!pack && loadedFor !== liveKey(p)))) loadData(true);
  });
  checkVersion();
  loadData().then(() => { refreshLive(); return printPaper(); }).then(() => { markTabs(); renderSky(); });
  wx = await getWeather();
  renderSky();
  if (tab === 'guide' && $('#sheet').hidden) render();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stopWatch(); else wake(); });
let ticks = 0;
setInterval(() => {
  if (!me.town || document.hidden) return;
  renderSky();
  if (++ticks % 5) return;                        // every five minutes while Daylight stays open
  checkVersion(); refreshLive();
  getWeather().then((w) => { wx = w; });
  printPaper().then(() => { markTabs(); });
  if ($('#sheet').hidden && !typingNow() && (tab === 'events' || tab === 'mine' || tab === 'guide' || tab === 'feed')) render();      // drop what has ended, and move the Guide and the Feed on with the day
}, 60000);
window.addEventListener('hashchange', readInvite);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
try { const was = sessionStorage.getItem('daylight.tab'); sessionStorage.removeItem('daylight.tab'); if (TAB_NAME[was]) tab = was; } catch { /* fine */ }      // a reload comes back to the tab you were on
if (TAB_NAME[QS.get('tab')]) tab = QS.get('tab');
if (tab === 'paper') openPaper();
wake().then(readInvite).then(readLink);
if (NATIVE) {
  requestAnimationFrame(() => requestAnimationFrame(() => NATIVE.ready()));      // the first screen is painted: the app lifts its launch color
  NATIVE.listen((o) => {
    if (!o) return;
    if (o.event && findEvent(o.event)) eventSheet(o.event);      // a reminder was tapped
    if (o.tab && TAB_NAME[o.tab] && me.town) {                   // the system tab bar: a tap on the section you are in goes back to its top
      if (o.stay) closeSheet();                                  // from the Home Screen menu or Siri: nothing left open in front of it
      if (o.tab !== tab) ACTIONS.tab({ dataset: { tab: o.tab }, quiet: true });
      else if (tab !== 'map' && !o.stay) $('#view').scrollTo({ top: 0, behavior: glide() });
    }
    if (typeof o.open === 'string' && /^[pe]:/.test(o.open) && me.town) openFound(o.open, 16);      // tapped in iPhone search, or asked for through Siri
    if (typeof o.say === 'string') toast(o.say.slice(0, 120));                                      // the app could not do what was asked, and says why
    if (typeof o.link === 'string' && /^https:\/\//.test(o.link)) NATIVE.open(o.link);              // a story from the paper, asked for through Siri or Shortcuts
  });
}
