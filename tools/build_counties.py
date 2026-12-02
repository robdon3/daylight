#!/usr/bin/env python3
"""Builds data/us-counties.json: every US county (and equivalent) with its center point and population.

Sources: the Census Bureau's Gazetteer file (names and internal points) and its county population estimates.
Run it when the Census publishes a new year; the list changes rarely.
"""
import csv
import io
import json
import os
import urllib.request
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAZ = ['https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_Gaz_counties_national.zip',
       'https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_counties_national.zip']
POP = ['https://www2.census.gov/programs-surveys/popest/datasets/2020-2025/counties/totals/co-est2025-alldata.csv',
       'https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/counties/totals/co-est2024-alldata.csv']
EXTRA_STATES = {'72': ['PR', 'Puerto Rico'], '11': ['DC', 'District of Columbia']}


def first(urls):
    for u in urls:
        try:
            req = urllib.request.Request(u, headers={'User-Agent': 'DaylightCountyCompanion/1.0'})
            with urllib.request.urlopen(req, timeout=60) as r:
                print('  read', u.rsplit('/', 1)[1])
                return r.read()
        except Exception as e:  # noqa: BLE001
            print('  not there:', u.rsplit('/', 1)[1], e)
    raise SystemExit('no source answered')


def main():
    z = zipfile.ZipFile(io.BytesIO(first(GAZ)))
    gaz = z.read(z.namelist()[0]).decode('utf-8-sig')
    rows = list(csv.reader(io.StringIO(gaz), delimiter='|' if '|' in gaz.split('\n', 1)[0] else '\t'))
    print('  columns:', [h.strip() for h in rows[0]])
    head = [h.strip() for h in rows[0]]
    col = {h: i for i, h in enumerate(head)}
    pops, states = {}, dict(EXTRA_STATES)
    text = first(POP).decode('latin-1')
    for r in csv.DictReader(io.StringIO(text)):
        year = max(k for k in r if k.startswith('POPESTIMATE'))
        if r['COUNTY'] == '000':
            continue
        pops[r['STATE'] + r['COUNTY']] = int(r[year])
    counties = []
    # The Census point for a county is the middle of its land. Where that lands far from anyone (an island chain that
    # crosses the date line), open on the main town instead.
    moved = {'02016': (53.874, -166.532)}      # Aleutians West: Unalaska
    for r in rows[1:]:
        if len(r) < len(head):
            continue
        fips, usps = r[col['GEOID']].strip(), r[col['USPS']].strip()
        states.setdefault(fips[:2], [usps, ''])
        counties.append([fips, r[col['NAME']].strip(), round(float(r[col['INTPTLAT']]), 3), round(float(r[col['INTPTLONG']]), 3),
                         pops.get(fips, 0)])
    for c in counties:
        if c[0] in moved: c[2], c[3] = moved[c[0]]
    for r in csv.DictReader(io.StringIO(text)):
        if r['COUNTY'] == '000' and r['STATE'] in states:
            states[r['STATE']][1] = r['STNAME']
    counties.sort(key=lambda c: c[0])
    out = {'v': 1, 'states': states, 'counties': counties}
    path = os.path.join(ROOT, 'data', 'us-counties.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(f'  wrote data/us-counties.json: {len(counties)} counties, {len(states)} states, {os.path.getsize(path) // 1024} KB')


if __name__ == '__main__':
    main()
