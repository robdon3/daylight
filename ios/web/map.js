// Apple's map in place of the web map. Only the iPhone app loads this, between the map library and app.js (ios/scripts/copy-web.sh adds it).
// app.js goes on asking the map library for a map, markers and lines. Here those few calls are answered by a stand-in that keeps
// where the map is looking and hands the drawing to the app: an MKMapView behind the page, showing through where #map is.
// The library's own arithmetic (L.latLng, L.latLngBounds, L.point, the Web Mercator projection) is kept, and Apple's map uses the same projection,
// so a point on the screen and a place on the ground agree between the two.
(() => {
  'use strict';
  const N = window.DaylightNative;
  if (!N || !N.map || typeof L === 'undefined') return;
  const crs = L.CRS.EPSG3857, $ = (s) => document.querySelector(s);
  const round = (n, p = 1e5) => Math.round(n * p) / p;
  const soon = (fn) => { let waiting = false; return () => { if (!waiting) { waiting = true; Promise.resolve().then(() => { waiting = false; fn(); }); } }; };
  const seen = (el) => !!el && !el.hidden && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };

  class Mark {                         // a marker or a dot
    constructor(at, o, kind) { this.at = L.latLng(at); this.o = o || {}; this.kind = kind; this.fns = {}; this.host = null; }
    on(name, fn) { this.fns[name] = fn; return this; }
    addTo(host) { this.host = host; host.marks.add(this); host.changed(); return this; }
    remove() { if (this.host) { this.host.marks.delete(this); this.host.changed(); this.host = null; } return this; }
    setLatLng(at) { this.at = L.latLng(at); if (this.host) this.host.changed(); return this; }
    spec() {
      const o = this.o, a = round(this.at.lat), b = round(this.at.lng);
      if (this.kind === 'dot') return { k: 'dot', a, o: b, r: o.radius || 5, f: o.fillColor || '#888', c: o.color || '#fff', w: o.weight || 1 };
      const n = o.nat || {};
      return { k: n.kind || 'event', a, o: b, t: n.text || '', n: n.name || '', c: n.color || '', m: !!n.mine, e: !!n.event, l: !!n.low };
    }
  }
  class Line {                         // a county's outline, or a route
    constructor(feature, o) {
      const g = feature.geometry || feature, s = (o && o.style) || {};
      const polys = g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : g.type === 'LineString' ? [[g.coordinates]] : [];      // a line is the way to a place
      this.rings = polys.flat().map((ring) => ring.flatMap(([x, y]) => [round(y), round(x)]));
      this.style = { c: s.color || '#7a4f00', w: s.weight || 2, p: s.opacity == null ? 1 : s.opacity, d: s.dashArray ? String(s.dashArray).split(/[ ,]+/).map(Number) : [] };
      this.id = `${(feature.properties && feature.properties.GEOID) || ''}|${JSON.stringify(this.style)}|${this.rings.length}|${this.rings.reduce((n, r) => n + r.length, 0)}`;
    }
    addTo(host) { host.lines.add(this); host.changed(); return this; }
  }
  class Group {                        // a set of markers or lines that is cleared and refilled together
    constructor() { this.marks = new Set(); this.lines = new Set(); this.map = null; }
    addTo(map) { this.map = map; map.groups.add(this); map.changed(); return this; }
    clearLayers() { this.marks.clear(); this.lines.clear(); this.changed(); return this; }
    changed() { if (this.map) this.map.changed(); }
  }

  class AppleMap {
    constructor(el) {
      this.el = typeof el === 'string' ? document.getElementById(el) : el;
      this.c = L.latLng(38.88, -77.1); this.z = 12;
      this.fns = {}; this.marks = new Set(); this.lines = new Set(); this.groups = new Set(); this.byId = new Map();
      this.sent = { frame: '', pins: '', lines: '' };
      this.attributionControl = { setPrefix() {} };
      this.panes = {};
      this.changed = soon(() => this.draw());
      this.layout = soon(() => this.frame());
      this.el.classList.add('apple-map');
      const watch = new MutationObserver(this.layout);
      for (const s of ['#mapwrap', '#sheet', '#backdrop']) if ($(s)) watch.observe($(s), { attributes: true, attributeFilter: ['hidden', 'class', 'style'], childList: true, subtree: s === '#mapwrap' });
      if (window.ResizeObserver) { const ro = new ResizeObserver(this.layout); for (const s of ['#map', '#maptop', '#deck', '#deckhead', '#sheet']) if ($(s)) ro.observe($(s)); }
      addEventListener('resize', this.layout);
      N.mapHooks = {
        moved: (lat, lon, zoom, done) => { this.c = L.latLng(lat, lon); this.z = zoom; if (done) this.fire('moveend'); },
        tapped: (id) => { const m = this.byId.get(id); if (m && m.fns.click) m.fns.click(); },
        control: (id) => { const b = document.getElementById(id); if (b && !b.hidden) b.click(); },
      };
      this.frame();
    }
    // where it is looking
    getContainer() { return this.el; }
    getSize() { return L.point(this.el.clientWidth, this.el.clientHeight); }
    getZoom() { return this.z; }
    getCenter() { return L.latLng(this.c.lat, this.c.lng); }
    corner() { return crs.latLngToPoint(this.c, this.z).subtract(this.getSize().divideBy(2)); }
    latLngToContainerPoint(at) { return crs.latLngToPoint(L.latLng(at), this.z).subtract(this.corner()); }
    containerPointToLatLng(p) { return crs.pointToLatLng(L.point(p).add(this.corner()), this.z); }
    getBounds() { const s = this.getSize(); return L.latLngBounds(this.containerPointToLatLng([0, s.y]), this.containerPointToLatLng([s.x, 0])); }
    // moving it
    setView(at, zoom, o) { this.c = L.latLng(at); if (zoom != null) this.z = Math.max(3, Math.min(19.5, zoom)); return this.go(!!(o && o.animate)); }
    panTo(at, o) { return this.setView(at, this.z, o); }
    panBy(by, o) { this.c = crs.pointToLatLng(crs.latLngToPoint(this.c, this.z).add(L.point(by)), this.z); return this.go(!!(o && o.animate)); }
    go(animate) {
      this.glide = this.glide || animate;
      if (!this.going) { this.going = true; Promise.resolve().then(() => { this.going = false; N.map('view', { lat: this.c.lat, lon: this.c.lng, zoom: this.z, animate: !!this.glide }); this.glide = false; }); }
      return this;
    }
    invalidateSize() { this.frame(); return this; }
    on(name, fn) { (this.fns[name] = this.fns[name] || []).push(fn); return this; }
    fire(name) { (this.fns[name] || []).forEach((fn) => fn()); }
    createPane(name) { return (this.panes[name] = this.panes[name] || { style: {} }); }
    getPane(name) { return this.panes[name] || this.createPane(name); }
    compass(on) { N.map('heading', { on: !!on }); }

    // Where the map is on the page, and which parts of it the page keeps for itself (the search field, the filters, the cards, an open sheet):
    // a touch anywhere else over the map goes to Apple's map.
    frame() {
      const shown = seen(this.el) && this.el.clientWidth > 0, [x, y, w, h] = box(this.el);
      const covers = shown ? ['#search', '#chips', '#deck', '#deckhead', '#routebar', '#sheet'].map($).filter(seen).map(box) : [];
      const blocked = seen($('#backdrop'));
      const controls = [];
      if (shown && !blocked) {
        const there = (el) => el && !el.hidden && el.getClientRects().length > 0;      // native.css hides both from view (the app draws them in glass); they still hold their place
        const here = $('#here'), loc = $('#locate');
        if (there(here)) controls.push({ id: 'here', title: here.textContent.trim(), box: box(here) });
        if (there(loc)) controls.push({ id: 'locate', title: loc.getAttribute('aria-label') || '', box: box(loc) });
      }
      const top = seen($('#maptop')) && getComputedStyle($('#maptop')).position === 'absolute' ? Math.max(0, $('#maptop').getBoundingClientRect().bottom - y) : 0;
      const deck = seen($('#deckwrap')) && getComputedStyle($('#deckwrap')).position === 'absolute' ? $('#deckwrap').getBoundingClientRect() : null;
      const bottom = deck ? Math.max(0, y + h - deck.top - 16) : 0;
      const state = { shown, x, y, w, h, covers, blocked, controls, top: Math.round(top), bottom: Math.round(bottom) };
      const key = JSON.stringify(state);
      if (key !== this.sent.frame) { this.sent.frame = key; N.map('frame', state); }
    }
    // what is on it
    draw() {
      const pins = [], lines = [];
      this.byId.clear();
      const take = (host) => {
        for (const m of host.marks) { const s = m.spec(); s.i = Object.values(s).join('|'); if (!this.byId.has(s.i)) pins.push(s); this.byId.set(s.i, m); }
        for (const l of host.lines) lines.push(l);
      };
      take(this); this.groups.forEach(take);
      const pk = pins.map((p) => p.i).join('\n'), lk = lines.map((l) => l.id).join('\n');
      if (pk !== this.sent.pins) { this.sent.pins = pk; N.map('pins', { pins }); }
      if (lk !== this.sent.lines) { this.sent.lines = lk; N.map('lines', { lines: lines.map((l) => ({ i: l.id, ...l.style, r: l.rings })) }); }
    }
  }

  const nothing = () => ({ addTo() { return this; }, remove() { return this; } });
  L.map = (el) => new AppleMap(el);
  L.tileLayer = nothing; L.canvas = nothing; L.svg = nothing; L.control.zoom = nothing;
  L.layerGroup = () => new Group();
  L.marker = (at, o) => new Mark(at, o, 'marker');
  L.circleMarker = (at, o) => new Mark(at, o, 'dot');
  L.geoJSON = (feature, o) => new Line(feature, o);
  document.documentElement.classList.add('apple-maps');
})();
