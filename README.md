# Daylight

A companion for where you live: the places, the people and what's happening, on one map.

**Open it:** https://robdon3.github.io/daylight/ (on an iPhone: Safari, Share, Add to Home Screen)

## What it does

- **Guide.** Opens with the shape of your day: what fits the part of the day you are in (lunch at midday, coffee in the
  afternoon, the gym or a drink after work), counted for what is open within a walk. Then how to get things done in the county, with "nearest" buttons, and hand-offs that open the usual apps for
  food, hotels, cars, jobs and buying and selling with your town already filled in.
- **Feed.** The county comes to you, a round of about a dozen cards at a time: an event that is on or about to start, a place
  that is open and near, two stories from the paper, a county service, the forecast, and two questions about where things are
  (which way is the library, which of two parks is nearer, is this cafe open). Each card says why it is there, and
  "How the feed is ordered" lists the rules: the hour, the weather, daylight, distance, and what you have opened before.
  "Fewer like this" turns a kind of place down. It keeps a small tally: places found (a place is found when you open it),
  answers right, days in a row, and three small things to do today. There is no timer, nothing to lose and nothing
  is sent anywhere: what the Feed keeps is on the device with everything else you save.
- **Explore.** A map of what is around you in nine groups, from parks and libraries to food, hotels and transit. County borders are
  drawn on it, and a button moves the app to whichever county you browse into. One tap
  filters it to an idea: breakfast, lunch, dinner, coffee, drinks, dessert, tonight, date night, with kids, free, rainy day, outside. Search places, or type a county, city
  or ZIP to go there. Save places, keep notes, share a place by link. Cards show which
  way each place is from you, and a second tap on the locate button turns on the phone's compass to show which way you face.
- **Paper.** A daily front page for the county, laid out like a newspaper: the National Weather Service forecast and
  alerts, local, regional and statewide news from the newsrooms a phone can read, today's agenda, a numbers box (weather, air, sun and moon, river
  gauge, tides), federal disaster declarations and a verse. Nobody writes it: it is assembled on the phone from the
  sources named under each item. Share the edition by link.
- **Happening.** What is on today, tomorrow and this weekend, from the calendars that publish a feed, plus your own plans.
- **Mine.** "Plan my day" drafts a plan with one stop for each part of the day (your saved places first, then the
  nearest that are open at that hour), which you swap or skip before saving. Plans with several stops that you share as a link, circles, saved places, where you've been, and shortcuts
  to anything else you use.

The original Daylight game (five small missions a day) is still here, under Mine, The daily five.

## Where it works

Every county in the United States has an automatic edition: places read live from OpenStreetMap, the paper built from
national services (National Weather Service, USGS, FEMA, Open-Meteo) plus whatever news can be read for that county,
and a guide built from the county's own institutions and national services. `data/us-counties.json` is the list of
counties, built by `tools/build_counties.py` from Census Bureau files.

News, events and links for a county come from a directory built ahead of time by `tools/build_directory.py`:

- `data/dir/<FIPS>.json` lists the county's newsrooms, towns, schools, libraries, hospitals and sights with their official
  websites, taken from Wikidata, and names the ones whose recent posts a phone can read directly (a WordPress site's
  public post list). Those become the county's news, local government, school and library items in the paper.
- `data/cal/<FIPS>.json` is what those institutions' event calendars list for the month ahead, boiled down to a few
  hundred bytes an event (the calendars' own feeds run to half a megabyte, too much to ask of a phone).
- `data/newsrooms.json` lists statewide and regional newsrooms that answer the same way. A county with nothing readable
  of its own gets the nearest regional newsroom and its state's, with stories that name the county or its towns first.

Coverage is uneven: a county whose newsrooms don't publish a readable list, or that Wikidata knows little about, falls
back to regional and statewide news. Nothing is scraped and nothing is rewritten; every item is a headline, its opening
line and a link to the original.

Arlington County, Virginia also has a full pack: its library, school and community calendars, local newsrooms, farmers
markets, bikeshare docks and a guide to County services. [docs/county-pack.md](docs/county-pack.md) describes the format,
and [counties.html](counties.html) is the page for county governments.

Links: `?c=51107` opens a county by its five-digit code, `?tab=paper` opens a tab, and shared places and plans travel in
the link itself.

## How it stays current

Nothing is pushed to the phone; there is no server to push from. Daylight asks again each time it is opened or brought
back to the front, and every five minutes while it stays open.

| What | How fresh | Where it comes from |
|---|---|---|
| The paper (news, forecast, alerts, river, tides) | Re-read when older than 30 minutes | Straight from each source, by the phone |
| School and community events | Re-read when older than 30 minutes | Straight from each calendar, by the phone |
| Library events | Several times a day (the job is scheduled hourly; GitHub runs it when it has capacity, about every 9 hours on average so far) | A scheduled job on GitHub (`.github/workflows/refresh-data.yml`), because the library's calendar only answers servers |
| Bikeshare docks | Live when you open a dock | Capital Bikeshare's open feed |
| Places on the map | Rebuilt every Monday | The same scheduled job |
| Each county's directory of newsrooms and links | Rebuilt every Sunday | A second scheduled job (`.github/workflows/refresh-directory.yml`) |
| Events outside Arlington | Re-read every Sunday and Wednesday | The same second job |
| The app itself | Checks `version.json` on open and every ten minutes, and reloads itself when a newer one is out | GitHub Pages |

The Paper tab shows a dot when there are stories you haven't read or a weather alert is active, and marks items that are
new since your last read. Run `python3 tools/bump.py` before each push that changes the app, so phones pick it up.

## How it's built

Plain HTML, CSS and JavaScript. No build step, no account, no server. `data/arlington-va/` holds the county pack:

| File | From | Built by |
|---|---|---|
| `places.json` | OpenStreetMap, Arlington County open data | `python3 tools/build_pack.py --places` |
| `events.json` | Public calendar feeds (see `SOURCES` in the script) | `python3 tools/build_pack.py --events` |
| `guide.json` | Written by hand; links to official pages | |
| `paper.json` | Written by hand; the paper's sources (newsrooms, river gauge, tide station) | |

`.github/workflows/refresh-data.yml` is the scheduled job that rebuilds the pack on GitHub. It commits only when a
source actually changed, so pull before you push.

Installed on an iPhone's Home Screen it has no browser bar, so the header carries its own reload button, pages
pull down to refresh, and sheets drag down to close. Test changes there too: an installed web app is laid out in a
box shorter than the screen, which `--lift` in `style.css` corrects. Since iOS 26.1 a web app that draws under the
status bar (`black-translucent`) gets a system blur over the top of its page, so the app uses the `default` status bar
style and colors the bar from the header. iOS reads that setting when the icon is added, so an older install keeps the
blur until it is removed and added again (which also clears what that install had saved).

Run it locally with `python3 -m http.server` in this folder. `?now=2026-11-23T10:30` fakes the clock for testing.

`ios/` is an Xcode project that builds the same app for the iPhone: the web app is copied into it at build time and a
Swift shell gives it Apple Maps in place of the web map, directions drawn on that map, the iPhone's own tab bar, location prompt, share sheet,
calendar and reminders, a place in iPhone search, Siri and Shortcuts, Home Screen and Lock Screen widgets, a summary
of the paper written on the phone by Apple Intelligence, the Home Screen's quick actions, and lets it open with no
network. [docs/ios-app.md](docs/ios-app.md) says how to run it and what is left before the App Store.

## Privacy

There is no Daylight server and no tracking. Circles, plans, notes, saved places, shortcuts and visits live only in the
browser's storage. The app keeps one to two megabytes on the phone: itself, the last area of the map, the last paper
and the last few counties opened.

To show anything, the app asks other services for data. Each one sees the phone's internet address, plus:

| What | Service | What is sent |
|---|---|---|
| Weather, air quality | Open-Meteo | Your position rounded to about half a mile, or the place you picked |
| Forecast, alerts, earthquakes | National Weather Service, USGS | The same half-mile position |
| Which county you are in | National Weather Service | Your position rounded to about a block |
| Nearby places, outside Arlington | Overpass servers for OpenStreetMap (four volunteer-run mirrors) | Your position rounded to about a block |
| Map tiles | OpenStreetMap on the website, Apple Maps in the iPhone app | The map squares you look at |
| Travel time, Look Around and Apple's page for a place, in the iPhone app when you open a place | Apple Maps | That place's name and position, and for the travel time your own position |
| Directions, when you ask for them | Apple Maps in the iPhone app; on the website an OpenStreetMap routing server (Valhalla) run by the volunteer group FOSSGIS in Germany | Where you are and where you are going |
| County borders (can be turned off in Settings) | U.S. Census Bureau's boundary service | The edges of the map view |
| Place names, when you use your location or update the map to a new area | OpenStreetMap Nominatim | That spot rounded to about half a mile |
| Finding a place | Open-Meteo geocoding | The county, city or ZIP you typed |
| News | The newsrooms listed for the county in `data/dir`, `data/newsrooms.json` or `paper.json` | The county's name as a search word, and this site's address |
| County facts, river, tides, disasters, verse | Wikidata, USGS, NOAA, FEMA, bible-api.com | The county's code, or a gauge or station number |
| Bikeshare docks, when you open one | Lyft's public feed | Nothing beyond the request |
| Siri, Shortcuts, widgets, the summary at the top of the paper and answers to questions, in the iPhone app | None. They read a copy of the day kept on the phone; the summary and answers are written on the phone by Apple Intelligence | Nothing |
| Listed companies | This site (`data/companies.json`, one list for the whole country); Apple's Stocks when you tap one, or in a browser that is not on an Apple device, Apple's page for the symbol, which leads on to Yahoo Finance | Nothing beyond the request; Stocks or that page gets the ticker symbol |
| The map software | unpkg.com (pinned to the published file by its checksum) | Nothing beyond the request |
| Hand-off links and shortcuts | The site you tap | What is in the link: your town's name, or for the forecast link a half-mile position |

Daylight is not affiliated with Arlington County or any organization it links to. Check the organizer's page before
you go: times change.
