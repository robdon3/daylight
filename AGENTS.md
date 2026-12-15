# Daylight

A free companion for a U.S. county: places, events, services, and a daily paper, on one map. The live site is [https://robdon3.github.io/daylight/](https://robdon3.github.io/daylight/). This repository is public and stays public.

Read this file before changing the product. Longer references, which should stay in step with the code:

- [README.md](README.md) is what the site does, where data comes from, and the privacy table.
- [docs/county-pack.md](docs/county-pack.md) is the format of an official county edition.
- [docs/ios-app.md](docs/ios-app.md) is the iPhone app: files, what was tested, and what is left before an App Store release. Read it before editing `ios/`.

The app version in the tree is **47** (`version.json`, `APP_V` in `app.js`). Scheduled data jobs have kept committing after that. They do not bump the app version.

## Direction

Daylight started as a small open-world game (five missions a day) set on a real map. That game is still in `game/` and is linked from Mine as "The daily five". New work goes into the companion.

The product to build is a tool for living in a county: social circles, recreation, societies, meetups, government events, and a guide to getting ordinary things done. It should work in any U.S. county, search places and counties well, and be something a county government could adopt. Useful moments include a date, something to do nearby, saving a place, sharing a plan, and sharing the paper. Connect things, people, places, and life events: hotels, cars, food, jobs, buying and selling, and the other services people already use, as hand-offs, not as accounts inside Daylight.

Stay free and serverless. GitHub is the only host. Do not add a paid service, a card, or a backend.

The Feed tab is the one place game-like elements belong. It brings a round of cards to the person so the county can be browsed idly. Keep that calm: a short tally (places found, answers right, days in a row, three small things today), a "Why:" line, and a way to forget what it has picked up. State stays in `me.feed` in local storage. No timers, losses, or nagging, and nothing from the Feed is sent anywhere.

## Where things live

Plain HTML, CSS, and JavaScript. No bundler. One copy of the web app serves the site and, copied in at build time, the iPhone app.

| Path | Role |
|---|---|
| `index.html`, `app.js`, `style.css`, `sw.js`, `manifest.webmanifest` | The website. `app.js` holds the UI. |
| `counties.html` | Pitch page for county governments. It has no contact details. |
| `game/` | The original daily-five game. Leave it as the companion's side door. |
| `data/us-counties.json` | Every U.S. county. Built by `tools/build_counties.py` from Census files. |
| `data/arlington-va/` | The one curated pack: `places.json`, `events.json`, `guide.json`, `paper.json`. Arlington's FIPS code is `51013`, listed in `PACKS` at the top of `app.js`. |
| `data/dir/<FIPS>.json` | Institutions and their sites, from Wikidata, plus which sites publish a WordPress post list a phone can read. |
| `data/cal/<FIPS>.json` | Compact events from The Events Calendar feeds. The raw feeds are large; the phone must not read them live. |
| `data/newsrooms.json` | Regional and statewide newsrooms. A county with nothing local falls back to the nearest regional room and the state's. |
| `data/companies.json` | Exchange-listed companies by the county of their headquarters. Built by `tools/build_companies.py`. No prices and no advice. |
| `tools/build_pack.py` | Arlington places and events (`--places`, `--events`). |
| `tools/build_directory.py` | The national directory. `--cache DIR` makes a full run resumable (Wikidata rate-limits; a full local build takes on the order of an hour). `--only-events` re-reads calendars. Also `--only-newsrooms` and `--limit-probes`. |
| `tools/bump.py` | The release number. See below. |
| `.github/workflows/refresh-data.yml` | Arlington events on an hourly schedule (`17 * * * *`; GitHub runs it when it has capacity) and places on Mondays (`41 8 * * 1`). Commits as `daylight-data` only when a source changed, and pushes to `main`. |
| `.github/workflows/refresh-directory.yml` | Full directory rebuild Sundays (`23 6 * * 0`); calendars only on Wednesdays (`37 9 * * 3`). Same commit and push behavior. A failed directory build is discarded. |
| `ios/` | The native iPhone app. See below. |

Links: `?c=<FIPS>` opens a county, `?tab=` opens a tab, `#p=` is a place, `#m=` is a plan.

Outside a pack's bounding box, places come live from Overpass. The phone itself re-reads the paper, weather, and the Arlington school and EcoAction calendars, and bikeshare when a dock is opened. Library events and the map's packed places come from the GitHub jobs, because the library's LibCal feed sends no CORS header. County pages on arlingtonva.us are linked from the guide. Do not scrape that site; it blocks scripted requests. `apsva.us` returns 403 to a `localhost` Origin, so that live calendar can only be checked on the published site.

There is no Daylight server. Plans, notes, saved places, circles, shortcuts, and visits stay in the browser or on the phone. Meetups are local and shared by link. "My shortcuts" are links the person adds. Hand-off links open other services with the town already filled in.

Account linking, payment or rewards cards, a marketplace, and push notifications need a backend and those companies' sign-in. They are not built. Do not add them.

### Tabs

The page opens on Guide. Order, in `index.html` and in `WebViewController.tabs`:

1. **Guide** (`guide`) — the shape of the day, county services, nearest offices, hand-offs, listed companies.
2. **Feed** (`feed`) — a round of about a dozen cards (places, events, stories, a Guide link, the forecast, a listed company in the app, two questions).
3. **Explore** (`map`) — the map, idea filters, search for a place or a county, city, or ZIP.
4. **Paper** (`paper`) — the front page, assembled in the browser from the feeds named under each item. Nobody writes it. Sports scores and markets are not part of it.
5. **Happening** (`events`) — calendars plus the person's own plans.
6. **Mine** (`mine`) — Plan my day, plans, circles, saved places, been-there, shortcuts, and the link to the game.

### iPhone app

`ios/Daylight.xcodeproj` is a UIKit shell with one `WKWebView`. `ios/scripts/copy-web.sh` copies the web files into the app at build time and serves them from `daylight-app://local/`. `ios/Daylight/bridge.js` defines `window.DaylightNative`. `app.js` reads that as `NATIVE`, which is null on the website. Behavior that only the app can do stays behind `NATIVE`, so a web change does not silently change the site, and a site change still has a path in the app.

`ios/web/map.js` stands in for Leaflet's `L.map` / `L.marker` and hands drawing to `ios/Daylight/MapLayer.swift` (MapKit). The website keeps Leaflet and OpenStreetMap tiles. `ios/web/native.css` is app-only. The tab bar is a system `UITabBar` (Liquid Glass on iOS 26 and later, pinned to the safe area on iOS 18). The header sky in the app is a Metal shader kept as text (`ios/Daylight/Sky.shader`) and compiled at launch, so a missing Metal Toolchain does not block the build. If the shader fails, the page draws its own sky.

Also in the app only: Look Around, travel time, and Apple's place page (`Places.swift`); directions drawn on Daylight's map (`MKDirections` via `Places.route`; spoken turn-by-turn stays a hand-off to the Maps app); Core Spotlight, App Intents, and Home Screen quick actions; reminders as local notifications; an on-device model (`Mind.swift`, FoundationModels, iOS 26 and later) for the Paper's "In brief" block and "Ask Daylight". The page hands the app a copy of the day (`NATIVE.day`) only once `loadState === 'ready'`. `ios/Shared/Day.swift` keeps that copy for the app group shared with the widget extension (`ios/Widgets/`). Ten App Intents answer from it, each with a snippet card as well as a dialog.

`ios/Shared/Sun.swift` must use the same arithmetic as `sunTimes()` in `app.js`. If they drift, Siri and the screen disagree by minutes.

The website's matching pieces, added so the two stay similar: directions in `webRoute` (`ROUTER` in `app.js`, FOSSGIS's public Valhalla server, POST, at most one request a second) and listed companies in the Guide and Feed (`stocks://` on Apple browsers, Apple's symbol page elsewhere). A browser cannot host the on-device summary, Ask Daylight, Siri, widgets, reminders, Look Around, or travel time. Say so by leaving them in the app, and record the split in `docs/ios-app.md` when it changes.

iPhone only, deployment target iOS 18.0. The bundle id is in `ios/Config/Daylight.xcconfig`. The Apple team id belongs only in `ios/Config/Local.xcconfig`, which is gitignored. Device build output stays under `ios/build/`, also gitignored. Never commit a team id, an Apple account email, or a device identifier.

On a question, `Mind.swift` first sorts the subject (weather, daylight, events, news, companies) and answers from those facts only. The paper summary gets the current forecast period. Wording of a fact label changes what the model writes. After any edit to `Mind.facts`, re-run the simulator checks named in `docs/ios-app.md` (`debug-ask` and the brief).

## Release and test

GitHub Pages builds the live site from the `main` branch at `/`. A push to `main` is a production deploy.

`main` moves on its own. The data workflows push to it, and other sessions merge app changes there too. Before publishing:

1. `git pull --rebase origin main`
2. If the change touches the app (anything a phone caches: `app.js`, `index.html`, `style.css`, `sw.js`, or another shell file), run `python3 tools/bump.py` **after** the rebase. It increments `APP_V` in `app.js`, the `?v=` query on `style.css` and `app.js` in `index.html`, the cache name in `sw.js`, and `version.json`. Open copies poll `version.json` and reload. Skipping the bump leaves phones on stale files. Bumping before the rebase makes those four files conflict.
3. Data-only commits from the workflows do not need a bump.

Run the site from the repo root with `python3 -m http.server`. `?now=YYYY-MM-DDTHH:MM` fakes the clock. There is no flag for location; override `navigator.geolocation` in the page when a test needs a position.

Test a UI change the way it is actually opened:

- At phone width, and on the wide layout (left rail).
- As an installed Home Screen web app, not only in a browser tab. Installed, there is no browser reload, back button, or pull-to-refresh, so the app provides its own. The header has a reload control, pages pull down to refresh, and sheets drag down to close. iOS lays an installed web app out shorter than the screen; `--lift` in `style.css` closes that gap. It is computed, not a fixed inset.
- Cold launch twice: the status-bar strip takes the background of the fixed element at the top (`#app`), once, at launch, and does not follow later theme changes. The inline script in `index.html` sets `--bar`, `data-theme`, and `data-phase` before first paint from `localStorage['daylight.bar']`. `apple-mobile-web-app-status-bar-style` is `default`. On iOS 26.1 and later, `black-translucent` gets a system blur over the top of the page. iOS reads that meta when the icon is added; removing the icon also clears that install's saved data.
- `#app` stays `position: fixed`. Without a fixed element at the top, iOS blurs the top of the page.
- After a release, load the live site once. The risky moment is the first load, when old saved files meet new ones.

The foldable layout (iPhone Duo) gets no fold events, and `screen.width` / `screen.height` stay the outer screen in both postures. Size from the viewport. The hinge layout is the block in `style.css` under `@media (max-width: 1000px) and (min-height: 521px) and (max-height: 720px)`. A second rule, `min-width: 441px` and `max-width: 539px` with `max-height: 720px`, sets `#app`'s background for the first moments of an unfolded launch, which is when iOS samples the status column. Safe-area insets can be 0 at load and update a few seconds later. The Paper masthead stays centered across the hinge.

After editing `app.js` or `style.css`, rebuild the iPhone app so `copy-web.sh` runs, and check it on the iPhone 18 Pro Max and iPhone Duo simulators as well as the website. Xcode 27 or later. A Linux checkout cannot run Xcode or the Simulator; say what was not run. `copy-web.sh` uses BSD `sed -i ''` and is meant to run inside that Mac build.

Do not point test traffic at the live origin. Requests made while probing other servers should use a neutral origin such as `example.org`.

## Design

These principles came from a set of references chosen for how Daylight should help someone move through a day. Apply them to every UX change.

1. **Things you can touch.** Direct manipulation for ordinary tasks. What a person can do is on screen. No buried menus, and no chat box. "Ask Daylight" is the on-device model in the iPhone app, limited to the day's facts, labeled as generated, and optional. It is not a general chat, and the website does not grow one.
2. **Adapt by a visible rule.** Hour, weather, and place decide what is shown. Keep a familiar base (the six tabs) and let the contents change. The Guide is where that adaptation lives: the day-rhythm block and "Plan my day" are the pattern. Prefer another clear rule over a new model.
3. **Calm and honest.** No nagging and no manufactured urgency. Say what is unknown or left out. Red is for a real warning, such as a weather alert. The Feed's tally never punishes.
4. **Orient the person.** Show which way a place is, which way they face, and how far it is. Direction and distance beat a bare pin.
5. **Follow the day.** A day falls into blocks (morning, midday, afternoon, after work, evening). At each change, offer what is near and open, with weather as a cue. Compose around the area actually on screen, including the installed-web-app height and a fold, not a nominal desktop canvas.

The reference set, and the reading that produced the five rules: a talk on direct manipulation and keeping actions in front of the person (Enrico Tartarotti, "The Weird Future Of User Interfaces"); a lecture on cynicism whose useful point here is to stay serious about what is true and to let things be, in a day full of competing claims; a film on dynamic symmetry, used as "relate proportions to the real canvas"; a 1967 Army film on the compass (orient the map, give direction and distance, use steering marks); two office-day vlogs (Jemima Grace; Jason Lai) for the rhythm of a weekday.

## Copy

Plain and factual. Short labels and cues ("Cold out: dress for it."). No flourish, no fake intimacy, and no line that pretends a person wrote the paper. Each news item is a headline, its opening line, the source, and a link to the original. Nothing is scraped and nothing is rewritten into a new article.

When Daylight does not know something (no location, no route, a source that failed, a company headquarters that may be stale), the screen says that in one plain sentence and offers the next real action. Listed companies never show a price or a recommendation. Generated text in the iPhone app is marked as written on the phone and as possibly wrong.

## Constraints

- Free and serverless. GitHub Pages and the two Actions workflows are the infrastructure. Do not add a host, a database, a push service, or a paid API. Do not buy the Apple Developer Program, a domain, or anything else unless that purchase is explicitly requested.
- This repository stays public. Do not make it private. Do not commit secrets, signing material, team ids, account emails, or device identifiers.
- No accounts, no ads, no tracking. The privacy table in the README is the list of what each request sends. Update that table when a request is added or dropped.
- Do not show prices or give advice about the companies in `data/companies.json`.
- Keep `Sun.swift` and `sunTimes()` the same.
- Keep website and app behavior aligned in the same change whenever a browser can do the thing.
- A county pack is four small JSON files plus a `PACKS` entry. Do not invent a pack for a county that has not supplied its feeds. Automatic editions stay marked as unofficial; `counties.html` says Daylight is independent.
- FOSSGIS, which runs the website's router and one of the Overpass mirrors, asks a site that uses its servers to show an operator email. Daylight publishes none. Leave that as a known gap until a contact address is deliberately added. The same is true of the National Weather Service user agent in the app (`Daylight/1.0 (iPhone app)` with no contact). Do not invent an address.
- The on-device model and widgets need the app group. Registering that group, a second app id, or a physical device touches an Apple account. Leave those steps alone unless asked.

## Open work

Checked against this tree on 2026-12-15. The app is still v47 (2026-12-06). Data refreshes have continued since then.

**Directory sources.** `tools/build_directory.py` still builds official sites from Wikidata only. Wikidata was accepted as the source to ship on, with a move to better files later. Ready and not yet wired in, governments first:

- Census Bureau Government Units Listing 2026 (`WEB_ADDRESS`, `FIPS_STATE` + `FIPS_COUNTY`): `www2.census.gov/programs-surveys/gus/datasets/2026/gov_units_2026.zip`
- IPEDS HD2024 (`WEBADDR`, `COUNTYCD`) for colleges
- NCES CCD has `WEBSITE` and needs the EDGE geocode join to get a county
- The IMLS public-library survey has no website column, no current federal hospital file has websites, and no bulk newsroom list is openly downloadable

**County pitch.** `counties.html` still has no contact details. An operator email would also close the FOSSGIS and NWS gaps above. Do not add one until an address is supplied.

**iPhone distribution.** `docs/ios-app.md` records simulator runs and an unsigned archive, and says a physical-device run and an App Store upload were not part of that write-up. A free Personal Team can install on a registered phone for 7 days and then the app stops opening. TestFlight and the App Store need the paid Apple Developer Program ($99 a year). Nothing has been bought. If that program is ever started, the checklist at the end of `docs/ios-app.md` is the list: team switch in the gitignored xcconfig, App Store Connect, archive, TestFlight, listing, privacy answers. The name "Daylight" alone may already be taken; the doc suggests "Daylight: County Companion" as a spare. Ordinary `https://robdon3.github.io/daylight/` links cannot open the app. That needs a file this repository cannot serve, at the root of the GitHub Pages user site, or a domain of its own.

**Not brought to the website, on purpose.** On-device summary and Ask Daylight, Siri and Shortcuts, widgets, reminders, Look Around, and travel time.

**Noted as untested around v47.** The website installed to a Home Screen after the directions change; Android; the `stocks://` link from a browser (simulators have no Stocks app); a route while moving; a route outside Arlington; VoiceOver; the directions bar in daylight colors; Lock Screen widgets (the simulator's Lock Screen editor did not open). The "Open Daylight" shortcut lists Feed and was built, not run. Apple News has no interface for other apps. Headquarters in `data/companies.json` can be stale (the source note names RTX and ExxonMobil as examples).

**Later, from the iPhone write-up.** A Control Center control, a Live Activity for a plan that is about to start, Visual Intelligence, a layered icon from Icon Composer, Dynamic Type, a Share extension, and an iPad layout. The game page is not laid out around the Duo's side status strip.

**Product gaps still open.** Better place search. Coverage is uneven where Wikidata is thin or a newsroom publishes no readable post list. Shared meetups beyond a link, and any notification, wait on a backend that this project has chosen not to add.
