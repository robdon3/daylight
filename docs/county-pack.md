# County pack format

Every U.S. county has an automatic Daylight edition. A pack is what makes an edition official: four small JSON files in
`data/<id>/`, plus one entry in the `PACKS` list at the top of `app.js`.

```js
{ id: 'arlington-va', fips: '51013', st: 'VA', name: 'Arlington County', admin: 'Virginia',
  bbox: [38.827, -77.173, 38.935, -77.031], center: [38.8816, -77.0910] }
```

`fips` is the five-digit county code. `bbox` is south, west, north, east. Inside it the app uses the pack; outside it
falls back to the automatic edition.

## The files

| File | What it holds | How it is made |
|---|---|---|
| `places.json` | Every place on the map: `[kind, name, lat, lon, {a: address, w: website, p: phone, h: hours, x: detail}]` | `tools/build_pack.py --places`, from OpenStreetMap and any county open data |
| `events.json` | Upcoming events and the list of calendars they came from | `tools/build_pack.py --events`, from the calendars in `SOURCES` |
| `guide.json` | The service guide: sections of `{t: title, d: one line, u: link, near: place kind}` and a `calendars` list of outside calendars | Written by hand with the county |
| `paper.json` | The paper's sources: `news` (newsrooms and press-release feeds), `river` (a USGS gauge), `tide` (a NOAA station), `bikeshare` (a GBFS feed) | Written by hand with the county |

## Calendars

A calendar goes in `SOURCES` in `tools/build_pack.py`. Two kinds are supported today:

- **LibCal** (many public libraries): the public event list.
- **The Events Calendar** (many WordPress sites): the public JSON feed. Give it a `live` entry and phones also re-read it
  directly between builds.

Each event becomes `{id, t: title, s: start, e: end, v: venue, r: room, u: link, c: category, d: description}`. Events
get map coordinates when their venue name matches a place in `places.json`.

## News

Each entry in `paper.json` `news` is a site whose post list a browser may read:

```json
{"name": "County newsroom", "rest": "https://news.example.gov", "role": "news", "n": 6, "days": 4, "skip": "^Sponsored"}
```

`role` picks the section: `news`, `schools`, `library` or `features`. The paper shows the headline, the first sentence
and a link, never the full article.

## Keeping it fresh

`.github/workflows/refresh-data.yml` rebuilds events several times a day (it is scheduled hourly; GitHub runs it when it has capacity) and places every Monday, and commits only when a source
changed. Nothing else needs to run.
