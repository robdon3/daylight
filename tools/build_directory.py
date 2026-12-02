#!/usr/bin/env python3
"""Build a small directory for every US county: its newsrooms, towns, schools, libraries, hospitals and
sights with their official websites (from Wikidata), and which of those sites publish a post list a phone
can read directly (a WordPress site's public /wp-json feed with cross-origin access). The app reads
data/dir/<FIPS>.json for the county you are in, so the phone never has to search for any of this itself.

Also checks the statewide and regional newsrooms in NEWSROOMS and writes the ones that answer to
data/newsrooms.json; those give every county some real headlines even when nothing local is readable.

Standard library only.  python3 tools/build_directory.py [--cache DIR] [--only-newsrooms] [--limit-probes N]
"""
import argparse, concurrent.futures as cf, datetime as dt, hashlib, html, json, math, pathlib, re, sys, time, urllib.error, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = 'Mozilla/5.0 (compatible; county-directory-build/1.0)'
ORIGIN = 'https://example.org'          # any origin: we only want to know whether the site answers other origins at all

TYPES = {   # Wikidata "instance of" -> the group it is listed under
  'news': ['Q11032', 'Q1110794', 'Q2305295', 'Q1153191', 'Q17232649', 'Q4736543', 'Q1616075'],
  'schools': ['Q15726209', 'Q398141', 'Q7884983', 'Q3918', 'Q902104', 'Q1336920', 'Q189004'],
  'library': ['Q28564', 'Q7075', 'Q16860836'],
  'towns': ['Q1093829', 'Q15127012', 'Q751708', 'Q1549591'],
  'health': ['Q16917'],
  'see': ['Q33506', 'Q207694', 'Q43501', 'Q167346', 'Q3469910', 'Q842478', 'Q16735822', 'Q588140'],
  'go': ['Q1248784', 'Q644371', 'Q7835189'],
}
TV = 'Q1616075'
OTHER_LANGUAGE = re.compile(r'telemundo|univision|noticias|entravision', re.I)      # the app's pages are in English for now; a Spanish-language station would mix the two
DISTRICTS = {'Q15726209', 'Q398141', 'Q7884983'}
CALLSIGN = re.compile(r'^[KW][A-Z]{2,3}(-(TV|DT|CD|LD|LP))?\b')      # a broadcast station, not a cable network that happens to be based here
KEEP = {'news': 8, 'towns': 10, 'schools': 8, 'library': 4, 'health': 6, 'see': 8, 'go': 3}      # links kept per county
TRY = {'news': 10, 'towns': 6, 'library': 3, 'schools': 4}                                        # sites checked for a readable feed
ROLE = {'news': 'news', 'towns': 'gov', 'library': 'library', 'schools': 'schools', 'county': 'gov'}
CALS = {'towns': 'community', 'county': 'community', 'library': 'library', 'see': 'community', 'schools': 'schools', 'news': 'community'}   # where to look for an events calendar, in order
SEE_TRY = 6
FRESH = {'news': 45, 'gov': 150, 'library': 150, 'schools': 150}                                  # days since the last post

# Statewide and regional newsrooms whose post lists were readable from a browser on 2026-12-02.
# [name, site, state, scope ("s" statewide, "r" regional), lat, lon, "tv" if a TV station]
NEWSROOMS = [
  ['Alabama Daily News', 'https://aldailynews.com', 'AL', 's'], ['WHNT News 19', 'https://whnt.com', 'AL', 'r', 34.73, -86.59, 'tv'],
  ['KTOO', 'https://ktoo.org', 'AK', 's'],
  ['Arizona Luminaria', 'https://azluminaria.org', 'AZ', 's'],
  ['Arkansas Times', 'https://arktimes.com', 'AR', 's'], ['KARK', 'https://www.kark.com', 'AR', 'r', 34.75, -92.29, 'tv'],
  ['CalMatters', 'https://calmatters.org', 'CA', 's'], ['KTLA', 'https://ktla.com', 'CA', 'r', 34.05, -118.24, 'tv'],
  ['KRON4', 'https://www.kron4.com', 'CA', 'r', 37.77, -122.42, 'tv'], ['FOX40', 'https://fox40.com', 'CA', 'r', 38.58, -121.49, 'tv'],
  ['The Colorado Sun', 'https://coloradosun.com', 'CO', 's'], ['FOX31 Denver', 'https://kdvr.com', 'CO', 'r', 39.74, -104.99, 'tv'],
  ['CT Mirror', 'https://ctmirror.org', 'CT', 's'], ['WTNH News 8', 'https://www.wtnh.com', 'CT', 'r', 41.31, -72.92, 'tv'],
  ['Spotlight Delaware', 'https://spotlightdelaware.org', 'DE', 's'],
  ['Washington City Paper', 'https://washingtoncitypaper.com', 'DC', 's'], ['DC News Now', 'https://www.dcnewsnow.com', 'DC', 'r', 38.91, -77.04, 'tv'],
  ['Florida Bulldog', 'https://floridabulldog.org', 'FL', 's'], ['WFLA', 'https://www.wfla.com', 'FL', 'r', 27.95, -82.46, 'tv'],
  ['Capitol Beat', 'https://capitol-beat.org', 'GA', 's'], ['WSAV', 'https://www.wsav.com', 'GA', 'r', 32.08, -81.09, 'tv'],
  ['WJBF', 'https://www.wjbf.com', 'GA', 'r', 33.47, -81.97, 'tv'],
  ['Honolulu Civil Beat', 'https://www.civilbeat.org', 'HI', 's'], ['KHON2', 'https://www.khon2.com', 'HI', 'r', 21.31, -157.86, 'tv'],
  ['Idaho Education News', 'https://www.idahoednews.org', 'ID', 's'],
  ['Capitol News Illinois', 'https://capitolnewsillinois.com', 'IL', 's'], ['WGN-TV', 'https://wgntv.com', 'IL', 'r', 41.88, -87.63, 'tv'],
  ['WCIA', 'https://www.wcia.com', 'IL', 'r', 40.12, -88.24, 'tv'],
  ['Mirror Indy', 'https://mirrorindy.org', 'IN', 'r', 39.77, -86.16], ['FOX59', 'https://fox59.com', 'IN', 'r', 39.77, -86.16, 'tv'],
  ['WANE 15', 'https://www.wane.com', 'IN', 'r', 41.08, -85.14, 'tv'],
  ['WHO 13', 'https://who13.com', 'IA', 'r', 41.59, -93.62, 'tv'],
  ['KSNT', 'https://www.ksnt.com', 'KS', 'r', 39.05, -95.68, 'tv'], ['KSN', 'https://www.ksn.com', 'KS', 'r', 37.69, -97.34, 'tv'],
  ['FOX 56', 'https://fox56news.com', 'KY', 'r', 38.04, -84.50, 'tv'], ['LINK nky', 'https://linknky.com', 'KY', 'r', 39.08, -84.51],
  ['WGNO', 'https://wgno.com', 'LA', 'r', 29.95, -90.07, 'tv'], ['KLFY', 'https://www.klfy.com', 'LA', 'r', 30.22, -92.02, 'tv'],
  ['The Lens', 'https://thelensnola.org', 'LA', 'r', 29.95, -90.07],
  ['The Maine Monitor', 'https://themainemonitor.org', 'ME', 's'],
  ['Maryland Matters', 'https://www.marylandmatters.org', 'MD', 's'],
  ['CommonWealth Beacon', 'https://commonwealthbeacon.org', 'MA', 's'], ['WWLP 22News', 'https://www.wwlp.com', 'MA', 'r', 42.10, -72.59, 'tv'],
  ['Bridge Michigan', 'https://bridgemi.com', 'MI', 's'], ['WOOD TV8', 'https://www.woodtv.com', 'MI', 'r', 42.96, -85.67, 'tv'],
  ['WLNS 6', 'https://www.wlns.com', 'MI', 'r', 42.73, -84.56, 'tv'],
  ['MinnPost', 'https://www.minnpost.com', 'MN', 's'],
  ['Mississippi Today', 'https://mississippitoday.org', 'MS', 's'], ['WJTV', 'https://www.wjtv.com', 'MS', 'r', 32.30, -90.18, 'tv'],
  ['FOX 2 St. Louis', 'https://fox2now.com', 'MO', 'r', 38.63, -90.20, 'tv'], ['FOX4 Kansas City', 'https://fox4kc.com', 'MO', 'r', 39.10, -94.58, 'tv'],
  ['OzarksFirst', 'https://www.ozarksfirst.com', 'MO', 'r', 37.21, -93.29, 'tv'],
  ['Montana Free Press', 'https://montanafreepress.org', 'MT', 's'],
  ['Flatwater Free Press', 'https://flatwaterfreepress.org', 'NE', 's'],
  ['8 News Now', 'https://www.8newsnow.com', 'NV', 'r', 36.17, -115.14, 'tv'], ['This Is Reno', 'https://thisisreno.com', 'NV', 'r', 39.53, -119.81],
  ['InDepthNH', 'https://indepthnh.org', 'NH', 's'],
  ['NJ Spotlight News', 'https://www.njspotlightnews.org', 'NJ', 's'],
  ['Searchlight New Mexico', 'https://searchlightnm.org', 'NM', 's'], ['KRQE News 13', 'https://www.krqe.com', 'NM', 'r', 35.08, -106.65, 'tv'],
  ['NEWS10 ABC', 'https://www.news10.com', 'NY', 'r', 42.65, -73.76, 'tv'], ['PIX11', 'https://pix11.com', 'NY', 'r', 40.71, -74.01, 'tv'],
  ['RochesterFirst', 'https://www.rochesterfirst.com', 'NY', 'r', 43.16, -77.61, 'tv'], ['WIVB News 4', 'https://www.wivb.com', 'NY', 'r', 42.89, -78.88, 'tv'],
  ['Carolina Public Press', 'https://carolinapublicpress.org', 'NC', 's'], ['CBS 17', 'https://www.cbs17.com', 'NC', 'r', 35.78, -78.64, 'tv'],
  ['WNCT', 'https://www.wnct.com', 'NC', 'r', 35.61, -77.37, 'tv'],
  ['KX News', 'https://www.kxnet.com', 'ND', 'r', 46.81, -100.78, 'tv'],
  ['Signal Ohio', 'https://signalohio.org', 'OH', 's'], ['NBC4 Columbus', 'https://www.nbc4i.com', 'OH', 'r', 39.96, -83.00, 'tv'],
  ['FOX 8 Cleveland', 'https://fox8.com', 'OH', 'r', 41.50, -81.69, 'tv'],
  ['Oklahoma Watch', 'https://oklahomawatch.org', 'OK', 's'], ['KFOR', 'https://kfor.com', 'OK', 'r', 35.47, -97.52, 'tv'],
  ['KOIN 6', 'https://www.koin.com', 'OR', 'r', 45.52, -122.68, 'tv'],
  ['abc27', 'https://www.abc27.com', 'PA', 'r', 40.27, -76.88, 'tv'], ['WTAJ', 'https://www.wtaj.com', 'PA', 'r', 40.52, -78.39, 'tv'],
  ['PublicSource', 'https://www.publicsource.org', 'PA', 'r', 40.44, -80.00],
  ['WPRI 12', 'https://www.wpri.com', 'RI', 'r', 41.82, -71.41, 'tv'],
  ['Count on 2', 'https://www.counton2.com', 'SC', 'r', 32.78, -79.93, 'tv'], ['WSPA 7News', 'https://www.wspa.com', 'SC', 'r', 34.95, -81.93, 'tv'],
  ['WBTW News13', 'https://www.wbtw.com', 'SC', 'r', 34.20, -79.76, 'tv'],
  ['KELOLAND News', 'https://www.keloland.com', 'SD', 'r', 43.55, -96.73, 'tv'],
  ['WKRN News 2', 'https://www.wkrn.com', 'TN', 'r', 36.16, -86.78, 'tv'], ['WATE 6', 'https://www.wate.com', 'TN', 'r', 35.96, -83.92, 'tv'],
  ['WREG News Channel 3', 'https://wreg.com', 'TN', 'r', 35.15, -90.05, 'tv'],
  ['The Texas Tribune', 'https://www.texastribune.org', 'TX', 's'], ['KXAN', 'https://www.kxan.com', 'TX', 'r', 30.27, -97.74, 'tv'],
  ['CW39 Houston', 'https://cw39.com', 'TX', 'r', 29.76, -95.37, 'tv'], ['KTSM 9', 'https://www.ktsm.com', 'TX', 'r', 31.76, -106.49, 'tv'],
  ['ABC4 Utah', 'https://www.abc4.com', 'UT', 'r', 40.76, -111.89, 'tv'],
  ['VTDigger', 'https://vtdigger.org', 'VT', 's'], ['MyChamplainValley', 'https://www.mychamplainvalley.com', 'VT', 'r', 44.48, -73.21, 'tv'],
  ['Cardinal News', 'https://cardinalnews.org', 'VA', 's'], ['8News', 'https://www.wric.com', 'VA', 'r', 37.54, -77.44, 'tv'],
  ['WAVY', 'https://www.wavy.com', 'VA', 'r', 36.84, -76.30, 'tv'], ['WFXR', 'https://www.wfxrtv.com', 'VA', 'r', 37.27, -79.94, 'tv'],
  ['Salish Current', 'https://salish-current.org', 'WA', 'r', 48.75, -122.48], ['PubliCola', 'https://publicola.com', 'WA', 'r', 47.61, -122.33],
  ['Mountain State Spotlight', 'https://mountainstatespotlight.org', 'WV', 's'], ['WOWK 13 News', 'https://www.wowktv.com', 'WV', 'r', 38.42, -82.45, 'tv'],
  ['WBOY 12News', 'https://www.wboy.com', 'WV', 'r', 39.28, -80.34, 'tv'],
  ['Wisconsin Watch', 'https://wisconsinwatch.org', 'WI', 's'],
  ['WyoFile', 'https://wyofile.com', 'WY', 's'],
]


FAILED = []       # lookups that gave up; with any of these the build stops before writing, so a bad day cannot thin the directory


def log(*a): print(*a, file=sys.stderr, flush=True)


GAVE_UP = False


def sparql(query, tries=6):
    global GAVE_UP
    if GAVE_UP: return None      # one query already failed through every retry: this run cannot be published, so do not spend hours on the rest
    data = urllib.parse.urlencode({'format': 'json', 'query': query}).encode()
    for i in range(tries):
        try:
            req = urllib.request.Request('https://query.wikidata.org/sparql', data=data, headers={'User-Agent': UA, 'Accept': 'application/sparql-results+json'})
            with urllib.request.urlopen(req, timeout=120) as r:
                return json.load(r)['results']['bindings']
        except urllib.error.HTTPError as e:
            wait = int(e.headers.get('Retry-After') or 0) or (60 if e.code == 429 else 25) * (i + 1)
            log(f'  wikidata {e.code}, waiting {wait}s')
            time.sleep(min(wait, 300))
        except Exception as e:
            log(f'  wikidata {e!r}, waiting {20 * (i + 1)}s'); time.sleep(20 * (i + 1))
    GAVE_UP = True
    return None


def qid(uri): return uri.rsplit('/', 1)[1]


def clean_site(u):
    u = u.strip()
    if not re.match(r'^https?://[^/\s]+', u) or '?' in u or len(urllib.parse.urlparse(u).path.strip('/').split('/')) > 2: return None
    return u


def base_of(u):
    p = urllib.parse.urlparse(u)
    return 'https://' + p.netloc.lower()


def gather(cache):
    """Every listed kind of thing in the United States that has a website, with the place it sits in."""
    f = cache / 'items.json' if cache else None
    if f and f.exists(): return json.loads(f.read_text())
    items = {}
    for bucket, qids in TYPES.items():
        for t in qids:
            part = cache / f'type-{t}.json' if cache else None
            rows = json.loads(part.read_text()) if part and part.exists() else sparql('''SELECT ?item ?label ?site ?n ?loc WHERE { ?item wdt:P31 wd:%s; wdt:P17 wd:Q30; wdt:P856 ?site; wikibase:sitelinks ?n; rdfs:label ?label. FILTER(LANG(?label) = "en")
              OPTIONAL { ?item wdt:P159|wdt:P291|wdt:P131|wdt:P276 ?loc } FILTER NOT EXISTS { ?item wdt:P576 ?gone } FILTER NOT EXISTS { ?item wdt:P2669 ?stopped } }''' % t)
            if rows is None: log(f'  gave up on {t}'); FAILED.append(t); continue
            fresh_rows = not (part and part.exists())
            if part and fresh_rows: part.write_text(json.dumps(rows))
            if fresh_rows: time.sleep(4)          # be gentle with the query service, cache or no cache
            for r in rows:
                site = clean_site(r['site']['value'])
                if not site: continue
                it = items.setdefault(qid(r['item']['value']), {'name': r['label']['value'], 'site': site, 'n': int(r['n']['value']), 'bucket': bucket, 'tv': t == TV, 'district': t in DISTRICTS, 'locs': []})
                if t == TV: it['tv'] = True
                if t in DISTRICTS: it['district'] = True
                if bucket == 'towns': it['locs'].append(qid(r['item']['value']))        # a town is its own place
                if 'loc' in r: it['locs'].append(qid(r['loc']['value']))
            log(f'{bucket} {t}: {len(rows)} rows, {len(items)} things so far')
    for it in items.values(): it['locs'] = sorted(set(it['locs']))
    if f and not FAILED: f.write_text(json.dumps(items))
    return items


def counties_of(places, cache):
    """Which county (FIPS) each place is in, walking up 'located in' from the place."""
    f = cache / 'places.json' if cache else None
    done = json.loads(f.read_text()) if f and f.exists() else {}
    todo = [p for p in places if p not in done]
    for i in range(0, len(todo), 150):
        chunk = todo[i:i + 150]
        # fixed-length steps, not an open-ended path: the open one makes the service walk every county in the country
        rows = sparql('''SELECT ?p ?fips WHERE { hint:Query hint:optimizer "None". VALUES ?p { %s }
          { ?p wdt:P882 ?fips } UNION { ?p wdt:P131 ?a. ?a wdt:P882 ?fips } UNION { ?p wdt:P131 ?a. ?a wdt:P131 ?b. ?b wdt:P882 ?fips }
          UNION { ?p wdt:P131 ?a. ?a wdt:P131 ?b. ?b wdt:P131 ?c. ?c wdt:P882 ?fips } }''' % ' '.join('wd:' + p for p in chunk))
        if rows is None: FAILED.append(f'places {i}'); continue
        for p in chunk: done.setdefault(p, [])
        for r in rows:
            fp = r['fips']['value']
            if re.fullmatch(r'\d{5}', fp) and fp not in done[qid(r['p']['value'])]: done[qid(r['p']['value'])].append(fp)
        if i % 3000 == 0: log(f'places resolved: {i + len(chunk)} of {len(todo)}')
        if f and i % 1500 == 0: f.write_text(json.dumps(done))
        time.sleep(1.5)
    if f: f.write_text(json.dumps(done))
    return done


def county_sites(cache):
    f = cache / 'county_sites.json' if cache else None
    if f and f.exists(): return json.loads(f.read_text())
    rows = sparql('SELECT ?fips ?site WHERE { ?c wdt:P882 ?fips; wdt:P856 ?site }')
    if rows is None: FAILED.append('county sites'); return {}
    out = {}
    for r in rows:
        s = clean_site(r['site']['value'])
        if s and re.fullmatch(r'\d{5}', r['fips']['value']): out.setdefault(r['fips']['value'], s)
    if f: f.write_text(json.dumps(out))
    return out


def probe(base):
    """Does this site hand its recent posts to a page on another origin? Returns the date of its newest post."""
    for b in dict.fromkeys([base, base.replace('://www.', '://') if '://www.' in base else base.replace('://', '://www.')]):
        try:
            req = urllib.request.Request(b + '/wp-json/wp/v2/posts?per_page=1&_fields=link,date_gmt', headers={'User-Agent': UA, 'Origin': ORIGIN, 'Accept': 'application/json'})
            with urllib.request.urlopen(req, timeout=8) as r:
                if r.status != 200 or r.headers.get('Access-Control-Allow-Origin') not in ('*', ORIGIN): continue
                if urllib.parse.urlparse(r.geturl()).netloc.lower() != urllib.parse.urlparse(b).netloc.lower(): continue      # a redirect to another host would fail in a browser
                j = json.loads(r.read(4000).decode('utf-8', 'replace'))
                if isinstance(j, list) and j and str(j[0].get('link', '')).startswith('https://') and j[0].get('date_gmt'):
                    return b, j[0]['date_gmt'][:10]
        except Exception:
            pass
    return None, None


def probe_cal(base):
    """Does this site publish an events calendar a phone can read (The Events Calendar's public feed)? Returns how many events are coming up."""
    for b in dict.fromkeys([base, base.replace('://www.', '://') if '://www.' in base else base.replace('://', '://www.')]):
        try:
            req = urllib.request.Request(b + '/wp-json/tribe/events/v1/events?per_page=1&start_date=now', headers={'User-Agent': UA, 'Origin': ORIGIN, 'Accept': 'application/json'})
            with urllib.request.urlopen(req, timeout=25) as r:
                if r.status != 200 or r.headers.get('Access-Control-Allow-Origin') not in ('*', ORIGIN): continue
                if urllib.parse.urlparse(r.geturl()).netloc.lower() != urllib.parse.urlparse(b).netloc.lower(): continue
                j = json.loads(r.read(60000).decode('utf-8', 'replace'))
                ev = (j.get('events') or [None])[0] if isinstance(j, dict) else None
                if ev and str(ev.get('url', '')).startswith('https://') and ev.get('start_date'): return b, int(j.get('total') or 1)
        except Exception:
            pass
    return None, 0


def text(v, n):
    t = html.unescape(re.sub(r'<[^>]+>', ' ', str(v or '')))
    t = re.sub(r'\s+', ' ', html.unescape(t)).strip()
    return t if len(t) <= n else t[:n - 1].rstrip() + '…'


def fetch_events(job):
    """The next month of one calendar, boiled down to what the app shows. A phone would have to download the full feed (often half a megabyte); this keeps a few hundred bytes an event."""
    base, cat, until = job
    prefix = hashlib.sha1(base.encode()).hexdigest()[:7] + '-'
    today = dt.date.today()
    rows = []
    for page in (1, 2, 3):                         # up to 150 events: a busy calendar fills one page in two days
        q = urllib.parse.urlencode({'per_page': 50, 'page': page, 'start_date': 'now', 'end_date': until + ' 23:59:59'})
        j = None
        for wait in (45, 90):                      # these feeds are big and some sites are slow: one patient second try
            try:
                req = urllib.request.Request(f'{base}/wp-json/tribe/events/v1/events?{q}', headers={'User-Agent': UA, 'Accept': 'application/json'})
                with urllib.request.urlopen(req, timeout=wait) as r: j = json.loads(r.read(6_000_000).decode('utf-8', 'replace'))
                break
            except Exception:
                time.sleep(2)
        if not isinstance(j, dict):
            if page == 1: return None              # the calendar could not be read at all
            break
        rows += j.get('events') or []
        try:
            if page >= int(j.get('total_pages') or 1): break
        except (TypeError, ValueError):
            break
    out = []
    for r in rows:
        try:
            try:                                   # a show that opened years ago and runs for years is not "what's on this week"
                d0 = dt.date.fromisoformat(str(r['start_date'])[:10]); d1 = dt.date.fromisoformat(str(r.get('end_date') or r['start_date'])[:10])
            except ValueError:
                continue
            if d1 < today or (d0 < today - dt.timedelta(days=2) and (d1 - d0).days > 14): continue
            v = r.get('venue') if isinstance(r.get('venue'), dict) else {}
            ev = {'id': prefix + str(r['id']), 't': text(r.get('title'), 110), 's': str(r['start_date']).replace(' ', 'T')[:16], 'u': r.get('url'), 'c': cat, 'src': prefix[:-1]}
            if not ev['t'] or not re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d', ev['s']) or not str(ev['u']).startswith('https://'): continue
            end = str(r.get('end_date') or '').replace(' ', 'T')[:16]
            if end and end != ev['s']: ev['e'] = end
            if r.get('all_day'): ev['ad'] = True
            if text(v.get('venue'), 70): ev['v'] = text(v.get('venue'), 70)
            if text(v.get('address'), 70): ev['a'] = text(v.get('address'), 70)
            g = text(((r.get('categories') or [{}])[0] or {}).get('name'), 32)
            if g: ev['g'] = g
            d = text(r.get('description'), 150)
            if d: ev['d'] = d
            try:
                la, lo = float(v.get('geo_lat')), float(v.get('geo_lng'))
                if (la or lo) and 17 < la < 72 and -180 < lo < -64 and not (abs(la - 37.0902) < 0.001 and abs(lo + 95.7129) < 0.001): ev['lat'], ev['lon'] = round(la, 5), round(lo, 5)      # not the map-service placeholder for "somewhere in the United States"
            except (TypeError, ValueError):
                pass
            out.append(ev)
        except Exception:
            continue
    return out


def fetch_all_events(jobs, cache, today):
    f = cache / f'events-{today.isoformat()}.json' if cache else None
    done = json.loads(f.read_text()) if f and f.exists() else {}
    todo = [j for j in jobs if j[0] not in done]
    log(f'reading {len(todo)} calendars')
    with cf.ThreadPoolExecutor(12) as ex:
        for i, (job, res) in enumerate(zip(todo, ex.map(fetch_events, todo))):
            done[job[0]] = res
            if i and i % 200 == 0:
                log(f'  {i} of {len(todo)} calendars read')
                if f: f.write_text(json.dumps(done))
    if f: f.write_text(json.dumps(done))
    return done


def write_calendars(county_cals, events_of, today):
    """data/cal/<FIPS>.json: what is on in the next month, from the calendars found for that county."""
    out = ROOT / 'data/cal'
    out.mkdir(parents=True, exist_ok=True)
    asked = {base for cals in county_cals.values() for _, base, _ in cals}
    down = sum(1 for b in asked if events_of.get(b) is None)
    if asked and down > 0.4 * len(asked):          # the runner is being refused, not the calendars emptying: change nothing
        log(f'{down} of {len(asked)} calendars could not be read; leaving the event files as they are'); return False
    where = {r[0]: (r[2], r[3]) for r in json.loads((ROOT / 'data/us-counties.json').read_text())['counties']}
    def near(fp, e):                               # a pin belongs within about 150 km of its county
        if fp not in where or 'lat' not in e: return True
        la, lo = where[fp]
        return ((e['lat'] - la) * 111) ** 2 + ((e['lon'] - lo) * 111 * math.cos(math.radians(la))) ** 2 < 150 ** 2
    now = dt.datetime.now(dt.timezone.utc)
    stamp = now.strftime('%Y-%m-%dT%H:%MZ')
    keep, total = set(), 0
    for fp, cals in sorted(county_cals.items()):
        sources, events, seen = [], [], set()
        f = out / f'{fp}.json'
        if f.exists() and any(events_of.get(base) is None for _, base, _ in cals):      # a site was down: keep last time's list, for a while
            try: age = (now - dt.datetime.strptime(json.loads(f.read_text())['at'].rstrip('Z'), '%Y-%m-%dT%H:%M').replace(tzinfo=dt.timezone.utc)).days
            except Exception: age = 99
            if age <= 10: keep.add(f.name); continue
        for name, base, cat in cals:
            got = events_of.get(base)
            if not got: continue
            sources.append({'id': got[0]['src'], 'name': name, 'url': base, 'n': len(got)})
            for e in got:
                if e['id'] not in seen: seen.add(e['id']); events.append(e if near(fp, e) else {k: v for k, v in e.items() if k not in ('lat', 'lon')})
        if not events: continue
        events.sort(key=lambda e: e['s'])
        per_day, spread = {}, []                   # a very busy calendar must not spend the whole list on two days
        for e in events:
            per_day[e['s'][:10]] = per_day.get(e['s'][:10], 0) + 1
            if per_day[e['s'][:10]] <= 12: spread.append(e)
        doc = {'v': 1, 'at': stamp, 'sources': sources, 'events': spread[:120]}
        old = json.loads(f.read_text()) if f.exists() else None
        if not old or old.get('sources') != doc['sources'] or old.get('events') != doc['events']:      # the time alone is not a change worth a commit
            f.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + '\n')
        keep.add(f.name); total += len(doc['events'])
    if len(keep) >= 0.6 * len(list(out.glob('*.json'))):
        for old in out.glob('*.json'):
            if old.name not in keep: old.unlink()
    log(f'wrote calendars for {len(keep)} counties, {total} events')
    return True


def events_only(today):
    """Re-read the calendars already listed in data/dir, without looking anything else up."""
    county_cals = {}
    for f in sorted((ROOT / 'data/dir').glob('[0-9]*.json')):
        cals = json.loads(f.read_text()).get('cals') or []
        if cals: county_cals[f.stem] = cals
    until = (today + dt.timedelta(days=30)).isoformat()
    jobs = list({c[1]: (c[1], c[2], until) for cals in county_cals.values() for c in cals}.values())
    if not write_calendars(county_cals, fetch_all_events(jobs, None, today), today): sys.exit(1)


def probe_cals(bases, cache):
    f = cache / 'cals.json' if cache else None
    done = json.loads(f.read_text()) if f and f.exists() else {}
    todo = [b for b in bases if b not in done]
    log(f'checking {len(todo)} sites for a readable events calendar')
    with cf.ThreadPoolExecutor(16) as ex:
        for i, (b, res) in enumerate(zip(todo, ex.map(probe_cal, todo))):
            done[b] = list(res)
            if i and i % 500 == 0:
                log(f'  {i} of {len(todo)} checked, {sum(1 for v in done.values() if v[0])} calendars')
                if f: f.write_text(json.dumps(done))
    if f: f.write_text(json.dumps(done))
    return done


def probe_all(bases, cache, limit=0):
    f = cache / 'probes.json' if cache else None
    done = json.loads(f.read_text()) if f and f.exists() else {}
    todo = [b for b in bases if b not in done]
    if limit: todo = todo[:limit]
    log(f'checking {len(todo)} sites for a readable post list')
    with cf.ThreadPoolExecutor(24) as ex:
        for i, (b, res) in enumerate(zip(todo, ex.map(probe, todo))):
            done[b] = list(res)
            if i and i % 500 == 0:
                log(f'  {i} of {len(todo)} checked, {sum(1 for v in done.values() if v[0])} readable')
                if f: f.write_text(json.dumps(done))
    if f: f.write_text(json.dumps(done))
    return done


def fresh(date, days, today):
    try: return (today - dt.date.fromisoformat(date)).days <= days
    except Exception: return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache'); ap.add_argument('--only-newsrooms', action='store_true'); ap.add_argument('--only-events', action='store_true'); ap.add_argument('--limit-probes', type=int, default=0)
    a = ap.parse_args()
    cache = pathlib.Path(a.cache) if a.cache else None
    if cache: cache.mkdir(parents=True, exist_ok=True)
    today = dt.date.today()
    if a.only_events: events_only(today); return

    # the statewide and regional list: keep only the ones that still answer
    rooms = []
    with cf.ThreadPoolExecutor(16) as ex:
        for row, (b, date) in zip(NEWSROOMS, ex.map(probe, [r[1] for r in NEWSROOMS])):
            if b and fresh(date, 30, today): rooms.append([row[0], b] + row[2:])
            else: log(f'  not readable now: {row[0]} ({row[1]})')
    def write_rooms():
        if len(rooms) < 0.6 * len(NEWSROOMS): log('too few newsrooms answered; keeping the list we have'); return
        (ROOT / 'data').mkdir(exist_ok=True)
        (ROOT / 'data/newsrooms.json').write_text(json.dumps({'v': 1, 'at': today.isoformat(), 'rooms': rooms}, ensure_ascii=False, separators=(',', ':')) + '\n')
        log(f'newsrooms: {len(rooms)} readable ({len(NEWSROOMS)} listed by hand), {len({r[2] for r in rooms})} states and DC covered')
    if a.only_newsrooms: write_rooms(); return

    items = gather(cache)
    place_fips = counties_of(sorted({p for it in items.values() for p in it['locs']}), cache)
    csite = county_sites(cache)
    if FAILED: log(f'lookups failed ({", ".join(FAILED[:6])}); nothing written'); sys.exit(1)
    by_county = {}
    for it in items.values():
        for fp in sorted({fp for p in it['locs'] for fp in place_fips.get(p, [])}):
            by_county.setdefault(fp, {}).setdefault(it['bucket'], []).append(it)
    for fp in csite: by_county.setdefault(fp, {})
    for groups in by_county.values():
        for b in groups: groups[b].sort(key=lambda it: -it['n'])

    index = json.loads((ROOT / 'data/us-counties.json').read_text())
    cname = {r[0]: re.sub(r' (County|Parish|Borough|Census Area|Municipality|city|City and Borough|Municipio)$', '', r[1]) for r in index['counties']}
    for fp, groups in by_county.items():
        words = [w for w in {cname.get(fp, '')} | {t['name'] for t in groups.get('towns', [])} if len(w) >= 4]
        named = re.compile(r'\b(' + '|'.join(re.escape(w) for w in words) + r')\b', re.I) if words else None
        for it in groups.get('news', []):          # local means a broadcast station or a paper named for the county or one of its towns.
            it.setdefault('local', set())          # "Little known" is not enough: that let in obscure sites that merely list an address here
            if (it.get('tv') and CALLSIGN.match(it['name'])) or (named and named.search(it['name'])): it['local'].add(fp)
        news = groups.get('news', [])
        if news:
            news.sort(key=lambda it: (fp not in it['local'], not (named and named.search(it['name'])), not it.get('tv'), -it['n']))
    want = []
    for fp, groups in by_county.items():
        for b, n in TRY.items(): want += [base_of(it['site']) for it in groups.get(b, [])[:n]]
        if fp in csite: want.append(base_of(csite[fp]))
    probes = probe_all(list(dict.fromkeys(want)), cache, a.limit_probes)
    # calendars: any of those sites that turned out to be readable, plus the museums and halls
    cal_want = [b for b in dict.fromkeys(want) if probes.get(b, [None])[0]]
    for groups in by_county.values(): cal_want += [base_of(it['site']) for it in groups.get('see', [])[:SEE_TRY]]
    cals = probe_cals(list(dict.fromkeys(cal_want)), cache)

    # every TV station found with a readable feed also serves the counties around it
    where = {r[0]: (r[2], r[3]) for r in index['counties']}
    have = {urllib.parse.urlparse(r[1]).netloc.replace('www.', '') for r in rooms}
    for it in sorted(items.values(), key=lambda it: -it['n']):
        if not it.get('tv') or not CALLSIGN.match(it['name']): continue
        b, date = probes.get(base_of(it['site']), [None, None])
        fps = sorted({fp for pl in it['locs'] for fp in place_fips.get(pl, [])})
        host = urllib.parse.urlparse(b).netloc.replace('www.', '') if b else ''
        if not b or host in have or OTHER_LANGUAGE.search(host) or not fps or fps[0] not in where or not fresh(date, 30, today): continue
        st = (index['states'].get(fps[0][:2]) or [''])[0]
        if not st: continue
        have.add(host); rooms.append([it['name'], b, st, 'r', round(where[fps[0]][0], 2), round(where[fps[0]][1], 2), 'tv'])
    write_rooms()

    out = ROOT / 'data/dir'
    out.mkdir(parents=True, exist_ok=True)
    before = len(list(out.glob('[0-9]*.json')))
    docs, with_feed = {}, 0
    for fp, groups in sorted(by_county.items()):
        if fp not in where: continue                 # codes that are no longer counties (old Connecticut counties, metro areas)
        feeds, seen = [], set()
        def is_local(it): return fp in it.get('local', ())
        def add(name, site, kind, tv=False):
            b, date = probes.get(base_of(site), [None, None])
            role = ROLE[kind]
            if b and b not in seen and not OTHER_LANGUAGE.search(b) and fresh(date, FRESH[role], today):
                seen.add(b); feeds.append([name, b, role] + (['tv'] if tv else []))
        for b in TRY:
            for it in groups.get(b, [])[:TRY[b]]:
                if b == 'news' and not is_local(it): continue
                if b == 'schools' and not it.get('district'): continue          # a district's announcements, not a college's blog
                add(it['name'], it['site'], b, bool(it.get('tv') and CALLSIGN.match(it['name'])))
        if fp in csite: add('County government', csite[fp], 'county')
        readable = {f[1] for f in feeds}
        links = {}
        for b, n in KEEP.items():
            rows = sorted(groups.get(b, []), key=lambda it: (base_of(it['site']) not in readable, b == 'news' and not is_local(it), -it['n']))      # the ones we can read first, then the local ones
            if b == 'news': rows = [it for it in rows if is_local(it) and not OTHER_LANGUAGE.search(it['name'] + ' ' + it['site'])]      # listing a site under "Local news" vouches for it, so the same rule applies
            seen_names, picked = set(), []
            for it in rows:
                if it['name'].lower() in seen_names: continue
                seen_names.add(it['name'].lower()); picked.append([it['name'], it['site']])
                if len(picked) == n: break
            if picked: links[b] = picked
        found, seen_cal = [], set()
        for kind, cat in CALS.items():
            rows = [('County government', csite[fp])] if kind == 'county' and fp in csite else [(it['name'], it['site']) for it in groups.get(kind, [])[:TRY.get(kind, SEE_TRY)]]
            for name, site in rows:
                b, n = cals.get(base_of(site), [None, 0])
                if b and b not in seen_cal: seen_cal.add(b); found.append([name, b, cat])
        if not links and not feeds and not found: continue
        docs[f'{fp}.json'] = {'v': 1, 'links': links, 'feeds': feeds[:8], 'cals': found[:5]}
        with_feed += bool(feeds)
    def count(key): return sum(1 for f in out.glob('[0-9]*.json') if json.loads(f.read_text()).get(key))
    had_feeds, had_cals = count('feeds'), count('cals')
    now_feeds, now_cals = sum(1 for d in docs.values() if d['feeds']), sum(1 for d in docs.values() if d['cals'])
    # a bad day must not thin the directory: fewer counties, or sites refusing this machine so that feeds or calendars vanish
    if len(docs) < 0.7 * before or now_feeds < 0.7 * had_feeds or now_cals < 0.7 * had_cals:
        log(f'{len(docs)} counties, {now_feeds} with feeds, {now_cals} with calendars, against {before}, {had_feeds}, {had_cals} on file; leaving everything as it is'); sys.exit(1)
    county_cals = {name[:5]: doc['cals'] for name, doc in docs.items() if doc.get('cals')}
    until = (today + dt.timedelta(days=30)).isoformat()
    jobs = list({c[1]: (c[1], c[2], until) for cals in county_cals.values() for c in cals}.values())
    events_of = fetch_all_events(jobs, cache, today)
    for doc in docs.values():                        # a calendar with nothing coming up is not worth a request from the phone
        doc['cals'] = [c for c in doc['cals'] if events_of.get(c[1]) is None or events_of.get(c[1])]
    keep = set(docs)
    for name, doc in docs.items():
        f = out / name
        text = json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + '\n'
        if not f.exists() or f.read_text() != text: f.write_text(text)       # untouched files stay out of the commit
    for old in out.glob('*.json'):
        if old.name not in keep: old.unlink()
    ok = write_calendars({name[:5]: doc['cals'] for name, doc in docs.items() if doc.get('cals')}, events_of, today)
    log(f'wrote {len(keep)} county directories; {with_feed} have at least one readable local feed')
    if not ok: sys.exit(1)


if __name__ == '__main__':
    main()
