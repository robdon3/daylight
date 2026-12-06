#!/usr/bin/env python3
"""Builds data/companies.json: the companies listed on the New York Stock Exchange or Nasdaq, by the county their headquarters is in.

The iPhone app shows them in the Guide and opens each one in Apple's Stocks app.

Public sources, no keys:
  - Wikipedia's lists of the S&P 500, 400 and 600 companies: ticker, name and headquarters city. These lists are kept current,
    so they are believed first. The city is placed with Open-Meteo's geocoder.
  - Wikidata, for listed companies outside those three indexes: ticker and headquarters.
  - Nasdaq Trader's symbol directory: what is listed today. A company is kept only if its ticker is listed now
    and the listing's name matches, so companies that were bought or delisted drop out.
  - The Census Bureau's TIGERweb: which county a headquarters' coordinates fall in.

Run it from the repository's top folder:  python3 tools/build_companies.py
A headquarters given only as a city counts for the county that holds the city's own coordinates (New York City: New York County).
"""
import json, re, sys, time, urllib.parse, urllib.request, pathlib
from html.parser import HTMLParser

UA = {'User-Agent': 'county-companion/1.0'}
ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / 'tools' / '.cache'

QUERY = """
SELECT ?co ?coLabel ?ticker ?hq ?coord WHERE {
  VALUES ?ex { wd:Q13677 wd:Q82059 }
  ?co p:P414 ?st . ?st ps:P414 ?ex ; pq:P249 ?ticker .
  FILTER NOT EXISTS { ?st pq:P582 [] }
  ?co p:P159 ?hs . ?hs ps:P159 ?hq .
  FILTER NOT EXISTS { ?hs pq:P582 [] }
  FILTER NOT EXISTS { ?hs wikibase:rank wikibase:DeprecatedRank }
  ?hq wdt:P17 wd:Q30 ; wdt:P625 ?coord .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}"""


def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception as e:      # a slow answer or a refusal: wait and ask again
            if i == tries - 1:
                print(f'failed: {url[:90]}', file=sys.stderr)
                raise
            time.sleep(5 + 10 * i)


def listed():
    """Ticker -> the listing's name, for common stock listed today (no funds, no test issues)."""
    out = {}
    for name, sym, etf, test in (('nasdaqlisted', 0, 6, 3), ('otherlisted', 0, 4, 6)):
        rows = get(f'https://www.nasdaqtrader.com/dynamic/SymDir/{name}.txt').splitlines()[1:]
        for row in rows:
            f = row.split('|')
            if len(f) < 7 or f[etf] == 'Y' or f[test] == 'Y' or not re.fullmatch(r'[A-Z]{1,5}', f[sym]):
                continue
            out[f[sym]] = f[1]
    return out


STOP = {'the', 'inc', 'corp', 'corporation', 'company', 'co', 'group', 'holdings', 'holding', 'ltd', 'plc', 'llc', 'and', 'of', 'international', 'technologies', 'industries'}


def words(s):
    return [w for w in re.sub(r"[^a-z0-9 ]", ' ', s.lower().replace('&', ' and ').replace("'", '')).split() if w not in STOP]


def same(label, security):
    """Whether Wikidata's name for the company and the exchange's name for the listing are the same company."""
    a, b = words(label), words(security)
    if not a or not b:
        return False
    return a[0] == b[0] or ''.join(a).startswith(''.join(b[:2])) or ''.join(b).startswith(''.join(a[:2]))


def county_of(lon, lat, memo):
    key = f'{lon:.3f},{lat:.3f}'
    if key not in memo:
        q = urllib.parse.urlencode({'geometry': f'{lon},{lat}', 'geometryType': 'esriGeometryPoint', 'inSR': 4326, 'spatialRel': 'esriSpatialRelIntersects',
                                    'outFields': 'GEOID', 'returnGeometry': 'false', 'f': 'json'})
        got = json.loads(get('https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/1/query?' + q)).get('features') or []
        memo[key] = got[0]['attributes']['GEOID'] if got else ''
        time.sleep(0.05)
    return memo[key]


class Tables(HTMLParser):
    """The text of every top-level table on a page, as rows of cells."""
    def __init__(self):
        super().__init__()
        self.tables, self.row, self.cell, self.depth, self.skip = [], None, None, 0, False

    def handle_starttag(self, tag, attrs):
        if tag == 'table':
            self.depth += 1
            if self.depth == 1:
                self.tables.append([])
        elif tag == 'tr' and self.depth == 1:
            self.row = []
        elif tag in ('td', 'th') and self.depth == 1 and self.row is not None:
            self.cell = []
        elif tag in ('style', 'sup'):
            self.skip = True

    def handle_endtag(self, tag):
        if tag == 'table':
            self.depth -= 1
        elif tag == 'tr' and self.depth == 1 and self.row is not None:
            self.tables[-1].append(self.row)
            self.row = None
        elif tag in ('td', 'th') and self.depth == 1 and self.cell is not None:
            self.row.append(re.sub(r'\s+', ' ', ''.join(self.cell)).strip())
            self.cell = None
        elif tag in ('style', 'sup'):
            self.skip = False

    def handle_data(self, data):
        if self.cell is not None and not self.skip:
            self.cell.append(data)


def indexed():
    """Ticker -> (name, 'City, State') from Wikipedia's lists of the S&P 500, 400 and 600."""
    out = {}
    for page in ('List of S&P 500 companies', 'List of S&P 400 companies', 'List of S&P 600 companies'):
        q = urllib.parse.urlencode({'action': 'parse', 'page': page, 'prop': 'text', 'format': 'json', 'formatversion': 2})
        parser = Tables()
        parser.feed(json.loads(get('https://en.wikipedia.org/w/api.php?' + q))['parse']['text'])
        for table in parser.tables:
            head = table[0] if table else []
            if 'Symbol' in head and 'Headquarters Location' in head:
                sym, name, hq = head.index('Symbol'), head.index('Security'), head.index('Headquarters Location')
                for row in table[1:]:
                    if len(row) > max(sym, name, hq) and ',' in row[hq]:
                        out[row[sym].strip().upper()] = (row[name], row[hq])
                break
    return out


def city_at(place, memo):
    """'Saint Paul, Minnesota' -> (lon, lat), or None. United States only; the state has to match.
    Where two headquarters are given ('Columbus, Ohio; Detroit, Michigan') the first counts."""
    if memo.get(place) is None:
        first = re.split(r';| and (?=[A-Z][^;]*,)', place)[0].strip()
        city, state = [x.strip() for x in first.split(',', 1)]
        state = state.split(',')[0].strip()
        got = json.loads(get('https://geocoding-api.open-meteo.com/v1/search?' + urllib.parse.urlencode({'name': city, 'count': 20, 'countryCode': 'US', 'language': 'en'}))).get('results') or []
        hit = next((g for g in got if g.get('admin1') == state or (state in ('D.C.', 'Washington, D.C.', 'District of Columbia') and g.get('admin1') in ('Washington, D.C.', 'District of Columbia'))), None)
        memo[place] = [hit['longitude'], hit['latitude']] if hit else article_at(first)
        time.sleep(0.05)
    return memo[place]


def article_at(place):
    """The coordinates on Wikipedia's article of that name ('Arlington County, Virginia'), for places the geocoder does not know: counties and townships."""
    q = urllib.parse.urlencode({'action': 'query', 'prop': 'coordinates', 'titles': place, 'redirects': 1, 'format': 'json', 'formatversion': 2})
    pages = json.loads(get('https://en.wikipedia.org/w/api.php?' + q)).get('query', {}).get('pages') or []
    at = (pages[0].get('coordinates') or [None])[0] if pages else None
    time.sleep(1)
    return [at['lon'], at['lat']] if at else None


def main():
    CACHE.mkdir(exist_ok=True)
    memo_file, city_file = CACHE / 'county-of.json', CACHE / 'city-at.json'
    memo = json.loads(memo_file.read_text()) if memo_file.exists() else {}
    cities = json.loads(city_file.read_text()) if city_file.exists() else {}
    now = listed()
    by_county, seen, dropped, unplaced = {}, set(), 0, []

    def add(fips, ticker, name):
        if fips and ticker not in seen:
            seen.add(ticker)
            by_county.setdefault(fips, []).append([ticker, name])

    # the index lists first: their headquarters are kept up to date
    index = indexed()
    for ticker, (name, place) in sorted(index.items()):
        if ticker not in now:
            dropped += 1
            continue
        try:
            at = city_at(place, cities)
        except Exception:
            at = None
        if not at:
            unplaced.append(f'{ticker} {place}')
            continue
        add(county_of(at[0], at[1], memo), ticker, name)
    city_file.write_text(json.dumps(cities))
    memo_file.write_text(json.dumps(memo))
    print(f'{len(seen)} of {len(index)} index companies placed; not placed: {unplaced[:12]}', file=sys.stderr)

    # then everything else that is listed, from Wikidata
    rows = json.loads(get('https://query.wikidata.org/sparql?format=json&query=' + urllib.parse.quote(QUERY)))['results']['bindings']
    names = {name for name, _ in index.values()}
    for b in rows:
        ticker, label = b['ticker']['value'].strip().upper(), b['coLabel']['value']
        if ticker in index or ticker in seen or label in names:
            continue
        if ticker not in now or not same(label, now[ticker]) or re.fullmatch(r'Q\d+', label):
            dropped += 1
            continue
        m = re.match(r'Point\(([-\d.]+) ([-\d.]+)\)', b['coord']['value'])
        if m:
            add(county_of(float(m.group(1)), float(m.group(2)), memo), ticker, label)
    memo_file.write_text(json.dumps(memo))
    for fips in by_county:
        by_county[fips].sort(key=lambda c: c[1].lower())
    out = {'at': time.strftime('%Y-%m-%d'),
           'from': "Wikipedia's S&P 500, 400 and 600 lists and Wikidata (headquarters), Nasdaq Trader symbol directory (current listings), U.S. Census Bureau (counties)",
           'counties': dict(sorted(by_county.items()))}
    (ROOT / 'data' / 'companies.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(f'{sum(len(v) for v in by_county.values())} companies in {len(by_county)} counties; {dropped} not listed today or not matched', file=sys.stderr)


if __name__ == '__main__':
    main()
