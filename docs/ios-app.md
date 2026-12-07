# The iPhone app

`ios/` holds an Xcode project that builds Daylight as an iPhone app. It is the same app as the website: one copy of
`app.js`, `style.css` and the pages, put inside the app at build time, with a Swift shell around it that gives the
page what a browser cannot: Apple's map, the iPhone's tab bar, and a place in iPhone search, Siri and Shortcuts,
widgets, Apple Intelligence on the phone, and the Home Screen.

Status on December 6, 2026: it builds, runs on the simulators and archives. It has not been run on a physical iPhone
and nothing has been uploaded to Apple. The one decision left is at the end of this page.

## Open and run it

1. Open `ios/Daylight.xcodeproj` in Xcode 27 or later.
2. Pick an iPhone simulator and press Run.

To run on your own iPhone, Xcode needs to know your Apple team. Put it in `ios/Config/Local.xcconfig`, which is not in
the repository:

```
DEVELOPMENT_TEAM = XXXXXXXXXX
```

Then plug in the phone, choose it as the destination and press Run. Xcode asks to register the phone with your Apple
account the first time. On this Mac the team is already set (a free Personal Team). That step was left for you: it
adds a device and a signing certificate to your Apple account.

With a free Personal Team the app installed on your phone stops opening after 7 days and has to be installed again
from Xcode. There is no TestFlight and no App Store without the paid program.

## How it is put together

| File | What it does |
|---|---|
| `Daylight/App.swift` | Starts the app, makes the one window, receives `daylight://` links |
| `Daylight/WebViewController.swift` | The full-screen web view, the tab bar, and the page's requests to the phone (share, calendar, reminders, haptics, links out) |
| `Daylight/MapLayer.swift` | Apple's map (MapKit) behind the page, showing through where the page has its map: pins, county borders, the blue dot, two glass buttons |
| `web/map.js` | Loaded only in the app, between the map library and `app.js`. Answers `app.js`'s map calls (`L.map`, `L.marker` and the rest) and hands the drawing to `MapLayer` |
| `web/native.css` | Loaded only in the app, after `style.css`: room for the tab bar, inset sheets, a see-through page over the map and the sky |
| `Daylight/Places.swift` | For an open place: travel time, Look Around, and Apple's own page for it |
| `Daylight/Sky.swift`, `Daylight/Sky.shader` | The sky behind the header, drawn with Metal |
| `Daylight/System.swift` | iPhone search (Core Spotlight), the first two Siri actions (daylight left, open a section), and a small file of things kept for them |
| `Daylight/Intents.swift` | The rest of what Siri, Shortcuts and iPhone search can ask Daylight: today's brief, what is on, the headlines, sunrise and sunset, a question about the day, and opening a saved place, an event or a story. Also the card shown under each answer |
| `Daylight/Mind.swift` | The on-device model that is part of Apple Intelligence (FoundationModels, iOS 26 and later): the summary at the top of the paper and answers to questions, from the day's facts only. Without the model the app does without |
| `Shared/Day.swift` | The day as the page last had it (place, weather, events, headlines, saved places, listed companies), kept as a file in the folder the app shares with its widgets. Siri, Shortcuts, the widgets and the model all answer from it, so none needs the page or the network |
| `Shared/Sun.swift` | Sunrise and sunset, the same arithmetic as `sunTimes()` in `app.js` |
| `Widgets/Widgets.swift` | The widget extension: "Daylight Left" (small, and three Lock Screen sizes) and "Today" (medium and large). They read `Day` and work out the sun themselves; they fetch nothing |
| `Daylight/Files.swift` | Serves the bundled web app at `daylight-app://local/`, fetches county data from the website with a saved and a bundled fallback, and makes the page's requests to other sites |
| `Daylight/Location.swift` | Location, under one iPhone permission prompt in Daylight's name |
| `Daylight/Reminders.swift` | Reminders for plans, as notifications scheduled on the phone |
| `Daylight/bridge.js` | Runs before the page's scripts and defines `window.DaylightNative`. `app.js` uses it when it is there and behaves as before on the website |
| `scripts/copy-web.sh` | Build step: copies the web app into `Daylight.app/web/`, points the pages at the bundled map library and adds `native.css` and `map.js` to `index.html` |
| `scripts/make-icon.swift` | Draws the app icon |
| `vendor/leaflet/` | The map library, the same files the website loads from unpkg.com. In the app it does the arithmetic (points, bounds, the projection); Apple draws the map |
| `Config/Daylight.xcconfig` | Bundle ID, version and build number |
| `Config/Daylight.entitlements`, `Config/Widgets.entitlements`, `Config/Widgets-Info.plist` | The shared folder (app group `group.io.github.robdon3.daylight`) for the app and the widget extension, and the extension's Info.plist |
| `../tools/build_companies.py`, `../data/companies.json` | The companies listed on the New York Stock Exchange or Nasdaq, by the county of their headquarters. Built from Wikipedia's S&P 500, 400 and 600 lists, Wikidata, Nasdaq Trader's symbol directory and the Census Bureau. A copy is put in the app at build time; the website's copy is read first |
| `Info.plist`, `Daylight/PrivacyInfo.xcprivacy` | Location purpose text, the `daylight://` link scheme, launch color, the three Home Screen quick actions; the privacy manifest (no tracking, nothing collected, no required-reason APIs) |

What the app adds over the website:

- Opens with no network: the app, the county list and Arlington's pack are inside it. The last paper and county data
  fetched are kept on the phone.
- Location asked once, in Daylight's name, with the reason shown.
- The iPhone share sheet, and backups saved through it (Files, AirDrop, Mail).
- "Add to Calendar" opens the iPhone's own event sheet.
- Reminders for plans as notifications, which open the event when tapped.
- Places open in Apple Maps. Links to other sites open in Safari.
- **The tab bar** is the iPhone's own (`UITabBar`). On iOS 26 and later the system draws it as a Liquid Glass capsule
  that floats over the page; on iOS 18 it is the classic bar. The page's own tab strip is hidden on narrow screens and
  the page tells the bar which tab is current and when to step aside (a sheet is open, the welcome screen, the wide
  layout, which keeps the page's side rail). The Paper tab carries a dot for new stories and a red mark for a
  weather warning.
- **Explore is Apple Maps** (`MKMapView`). The page still decides what is on the map and where it looks; Apple draws
  it and handles the panning and pinching. Places are dots in their category's color, events are Apple's markers, your
  position is Apple's blue dot. The map follows the page's day and night. The search field, filters and cards stay
  the page's own and sit over the map; a touch anywhere else goes to the map.
- **A place's sheet has a "From Apple Maps" section**: minutes on foot or by car from where you are
  (`MKDirections`), Look Around where Apple has it, and Apple's own page for the place (hours, phone, photos) when
  Apple has a place within 150 m whose name shares a word with it. The button carries Apple's name for the place, so
  a wrong match can be seen before it is opened.
- **Directions are drawn on Daylight's own map.** "Directions" on a place's sheet asks Apple Maps for the way from
  where you are (`MKDirections`, in `Places.route`), on foot under a mile and a half and by car beyond it. The page
  draws the line, moves the map to show all of it, and puts a bar where the cards were: the time and distance, Walk
  and Drive, the turns ("Steps"; on a wide screen they are listed in the side panel), a link that starts the same
  trip in the Maps app, and a button that ends it and brings the cards back. Daylight does not speak the turns or
  follow you along the way; for that the trip is handed to the Maps app. The bar says so plainly when Daylight does
  not know where you are, when Apple has no way there, and when the answer did not arrive. Since v47 the website
  draws directions the same way, with the same bar, from a different source: see "The website alongside the app".
- **Liquid Glass only on the controls**, as Apple's guidance asks: the tab bar and the two map buttons (locate, and
  "Update map"). Content stays plain. Sheets are inset from the screen's edge with corners that follow the screen's.
- **The sky behind the header is drawn with Metal**: one full-screen shader that blends the website's night, dawn,
  dusk, clear and overcast colors by the minutes to sunrise and sunset. It draws only when something changes, not
  every frame.
- **iPhone search** finds your saved places and coming plans (Core Spotlight; the index stays on the phone) and opens
  them in Daylight.
- **Siri and Shortcuts**: ten actions, eight of them with spoken phrases that work without setup: "How much Daylight
  is left", "Today in Daylight", "What's happening this weekend in Daylight", "Headlines in Daylight", "Sunset in
  Daylight", "Ask Daylight", "Show (a saved place) in Daylight", "Open Paper in Daylight". Each answers from the
  copy of the day on the phone, with no network, speaks its answer to Siri and shows it as a card in Shortcuts and
  iPhone search. Events, saved places and stories are things Shortcuts can pass from one step to the next.
- **Apple Intelligence, on the phone**: where the iPhone has it (iOS 26 or later, turned on), the Paper opens with
  three sentences on the day, and "Ask Daylight" answers a question about it. The model is given the day's facts as
  Daylight has them and told to use nothing else; what it writes is marked as written by Apple Intelligence and as
  possibly wrong. For a question it is asked twice: first what the question is about (weather, daylight, events,
  news, companies), then for the answer from those facts alone, which keeps a small model on the subject. The
  weather facts hold the Weather Service's forecast for the next three periods (this afternoon, tonight, tomorrow). Nothing is sent anywhere. Settings has a switch for the summary. On other iPhones neither appears,
  and "Ask Daylight" gives the plain brief instead.
- **Widgets**: "Daylight Left" on the Home Screen (small) and the Lock Screen (inline, circular, rectangular), and
  "Today" (medium, large) with the light, the weather, what is on next and the top story. The count of daylight
  left keeps itself current. A tap on an event opens it; a tap on a headline opens the Paper.
- **What is on screen**: while a place or an event is open the app tells the system which one, so Siri can be asked
  about "this".
- **Listed companies**: the Guide lists the companies on the stock exchanges whose headquarters are in the county.
  A tap opens the company in Apple's Stocks app, by that app's own link (`stocks://?symbol=`). If the app has been
  removed, Daylight says so. It does not open Apple's web address for a stock, which forwards to Yahoo Finance.
- **Places in the news**: a place whose full name appears in a story in the paper gets that story on its sheet, and
  the paper lists such places. Only names of two or more words that belong to one place in the county are matched,
  so chains and one-word names are left out. This is in the website too.
- **Home Screen quick actions** (touch and hold the icon): Explore the Map, Today's Paper, What's Happening.
- Weather, news and place lookups are made by the app, so they do not depend on each site allowing a web page to read it.
- Alerts, the keyboard and the share sheet follow the page: light by day, dark after sunset.
- `daylight://` links open the app.

Changes to `app.js`, `style.css` or the pages reach the app only in a new build. County data (`data/dir`, `data/cal`,
the pack files) is read from the website first, so data updates arrive without one. Because old builds stay on
people's phones, the data files have to stay readable by them: add fields, do not rename or remove them.

## Settings that matter

- Bundle ID `io.github.robdon3.daylight`, version 1.0, build 1. The App Store wants a higher build number for every upload.
- iPhone only. Portrait and landscape.
- iOS 18.0 or later. 18.5 is the oldest system installed here to test on; the app was also tested on iOS 27.2.
- Swift 6.
- No third-party code other than Leaflet. No analytics, no accounts, no in-app purchases.
- Apple frameworks used: UIKit, WebKit, MapKit, Metal, Core Location, EventKit UI, UserNotifications, Core Spotlight,
  App Intents, WidgetKit, SwiftUI (widgets and Siri's cards), FoundationModels (iOS 26 and later). MapKit needs no key
  or paid account in a native app.
- Two targets: the app, and the widget extension `io.github.robdon3.daylight.widgets` inside it. Both carry the app
  group `group.io.github.robdon3.daylight`. On a simulator the group works as it is. On a real iPhone it has to be
  registered with the team that signs the app (Xcode does this with automatic signing). If the app is signed without
  it, the app keeps the day in its own folder: Siri, Shortcuts and the summary still work, and the widgets say to
  open Daylight.
- Apple's News app has no way for another app to open a place's news or search it, so Daylight does not hand off to
  it. Apple's Weather has none either; the weather links go where the website's do.
- The Metal shader is kept as text (`Sky.shader`) and compiled when the app starts, because building `.metal` files
  needs Xcode's separate Metal Toolchain download, which is not installed on this Mac. If the shader fails to
  compile, or the phone has no Metal, the page draws its own sky as on the website.
- `ITSAppUsesNonExemptEncryption` is `false`: the app only uses the system's HTTPS.

## Testing

Debug builds on a simulator have hooks that are compiled out of Release builds (checked: the archived binary
contains none of them):

- The app watches its temporary folder for `eval.js`, runs it in the page and writes the result to `eval.out`.
- Launching with the environment variable `DAYLIGHT_OFFLINE=1` makes every request the app makes fail, to test the
  saved and bundled fallbacks. Apple's map loads its own tiles and is not affected.
- `DaylightNative.map('check', {lat, lon})` returns where Apple's map puts that spot, its size, and how many pins,
  borders and buttons it has, to compare with the page's own arithmetic.
- The messages `debug-light` (what Siri would be told at a given time), `debug-search` (what Daylight has in
  iPhone search), `debug-day` (the copy of the day: where it is kept, the brief's lines, the facts given to the
  model, the model's state) and `debug-ask` (the model's answer to a question).
- A shader that fails to compile writes the reason to `sky.err` in the temporary folder.

`?now=2026-12-06T12:10` fakes the clock, as on the website.

Checked on simulators:

| Device | What was checked |
|---|---|
| iPhone 18 Pro Max, iOS 27.2 | Launch, all five tabs, calendar sheet, reminder banner and tap, share sheet, backup export, links out, Apple Maps hand-off, `daylight://` link, saved state across a reinstall, landscape, search keyboard and its Search key, alerts, the game page and its link back, a missing page, launch with no network, first-run welcome, the location prompt, "Don't Allow", choosing a county by ZIP |
| iPhone 16 Pro, iOS 18.5 | Launch, location prompt, Guide, map with tiles and the location dot, a weather request, calendar sheet |
| iPhone Duo, iOS 27.2 | Closed, half-open and open, changing between them while the app runs. Guide, Explore and Paper by day and at night, share sheet on the open screen |
| Release archive for a real iPhone, unsigned | Builds. 2.2 MB |

Checked for the Apple Maps, tab bar, Metal and system work (December 6, 2026):

| Device | What was checked |
|---|---|
| iPhone 18 Pro Max, iOS 27.2 | Glass tab bar and switching tabs; Apple map with 457 pins, borders, panning, a pin tap, the page's search, filters and cards over it; a point on the page and on Apple's map agree to under a tenth of a point; night map; the locate button, blue dot and "Near me"; travel time from the simulated position; Look Around; Apple's place page; inset sheet; landscape (side rail, no tab bar, map in its half); the sky at midday, before sunset, after sunset and at night; quick actions from a running app and from a cold start; the Siri answer at four times of day against the page's own times; the saved place in the search index and the page opening it; launch with no network; first-run welcome with no tab bar |
| iPhone Duo, iOS 27.2 | Closed and open, and changing between them while Explore is showing: tab bar when closed, side rail when open, map and page still agreeing, the chosen place's name kept on the map and clear of the status strip |
| iPhone 16 Pro, iOS 18.5 | Classic tab bar down to the screen's edge, Apple map with pins, the plain locate button, an inset sheet |

Checked for the Siri, Apple Intelligence, widget and Stocks work (December 6, 2026):

| Device | What was checked |
|---|---|
| iPhone 18 Pro Max, iOS 27.2 | The copy of the day arriving in the shared folder (137 events, 12 stories). In the Shortcuts app: Daylight's shortcuts listed; Today, What's Happening (this weekend), Headlines, Sunrise and Sunset, Daylight Left and Ask About Today run, each showing its card. The on-device model available in the simulator: the summary at the top of the Paper, the Settings switch turning it off and on, and a dozen test questions (one outside the facts answered "Daylight does not have that."). The small and medium widgets on the Home Screen with real data; a tap on a widget's event opening that event from a cold start; the widget's paper link changing section in a running app. An opened place being remembered for Siri. The Guide's listed companies and their links. A place's "In the paper" rows and the paper's "Places in the news", with a test story |
| iPhone 16 Pro, iOS 18.5 | Builds and runs; the day is kept; no summary, no Settings switch, the model reported as absent; listed companies shown |
| The website, in a browser | No listed companies, no summary and no mention of Apple Intelligence; the paper and Settings as before |
| Release archive for a real iPhone, unsigned | Builds with the widget extension inside. 2.7 MB. None of the debug hooks are in the binary |

Checked for the Feed tab (December 6, 2026):

| Device | What was checked |
|---|---|
| iPhone 18 Pro Max, iOS 27.2 | Six items in the glass tab bar with their labels whole; `daylight://tab/feed`; a round of cards; answering questions, right and wrong; opening a place from a card, the sheet closing back to the same spot with the card marked found and the tally moved; a second round with a listed company in it |
| iPhone 16 Pro, iOS 18.5 | Six items in the classic tab bar; the Feed tab opened by tap; the first round |
| iPhone Duo, iOS 27.2 | Closed: six items in the tab bar, the tally and cards clear of the side column. Open: the side rail with Feed in it, tally on the left, cards on the right |
| The website, in a browser | At phone and desktop widths, by day and after dark: questions, places found, "Fewer like this" (that kind then limited to one a round), "Next round", new stories joining from the paper, the sheet of rules and "Forget what it has picked up"; the other five tabs as before |

Checked for directions (December 6, 2026):

| Device | What was checked |
|---|---|
| iPhone 18 Pro Max, iOS 27.2 | "Directions" on a place's sheet by tap: the map shown, the line drawn and all of it in view, the bar with time and distance; Drive; "Steps" and "Back to the map"; ending directions, with the cards back and the place still chosen; "Apple Maps" leaving for the Maps app; the three messages (location off; no way there, with a destination at sea; the answer not arriving) |
| iPhone 16 Pro, iOS 18.5 | A walking route drawn from Apple's blue dot, with the bar |
| iPhone Duo, iOS 27.2 | Closed: the bar above the tab bar. Open: the turns listed in the side panel beside the map. Unfolding with a route up: the filters and the panel redrawn, the whole route back in view |
| The website, in a browser | At v46: "Directions" was still the link to Apple Maps. Since v47 the website has its own directions (below) |

Not checked for directions: a physical iPhone, a route while moving (the line does not follow you; it is the way
from where you were when you asked), a long drive across several counties, VoiceOver on the bar and the list of
turns, "Try again" after a failed answer, the bar in daylight colors, and what the Maps app shows after the hand-over (on the simulator Maps stopped
at its own first-run screens).

Not checked for the Feed: the app with location on (the simulator gave the page no position; "near you" and the
distances on the cards were seen in a browser with a position set by hand), its haptics, VoiceOver on the cards,
a second day (days in a row, and what it has picked up fading, were read in the code), and a physical iPhone.

Not checked:

- Siri by voice, on any device. The actions were run from the Shortcuts app.
- The widgets on the Lock Screen and the large "Today" widget on the Home Screen: the simulator's Lock Screen editor
  did not open. They build, and the large one appears in the widget gallery.
- The widgets after sunset (their dark colors) and at the moment of sunset.
- Opening a company in Apple's Stocks app: the simulators have no Stocks app, so what was seen there is the
  message that Stocks is not on the phone. The link is the one Apple's own page at `stocks.apple.com/symbol/`
  sends an iPhone to.
- Asking Siri about "this place" with a place open. The app reports the open place to the system; what Siri does
  with it was not tried.
- The shared folder on a real iPhone, which needs the app group registered with the signing team.
- A first run with no place chosen yet: Siri's actions should say to open Daylight and choose a place, and the
  widgets should say the same. Read in the code, not seen on screen.
- The on-device model's answers are short and usually right, and can be wrong: in testing it once called an event
  that had not begun "on now", and asked "What is on tonight?" in the afternoon it listed the afternoon's events.
  Its text is always marked. Checked on December 6, 2026 with ten questions (rain tonight, weather tomorrow, what is
  on this afternoon, tonight and tomorrow, the news, sunset, companies, one it cannot know): eight answered
  correctly, the one it cannot know got "Daylight does not have that.", and "What is on tonight?" was the miss.

- A physical iPhone. Real GPS, real notifications delivered while the app is closed, haptics and performance on older
  phones have only been exercised in the simulator, or not at all (haptics).
- Declining notifications when setting a reminder.
- VoiceOver and Dynamic Type in the app.
- The compass wedge on the blue dot (which way you face). The simulator has no compass.
- Saying the Siri phrases aloud, and running the shortcuts from the Shortcuts app. The answer's text was checked
  through the debug message, and the phrases were built into the app without errors.
- A Daylight result in the iPhone's search screen. The saved place is in the index (checked by query) and the page
  opens it when told to, but the simulator's search screen listed only web results for the name.
- Look Around and Apple's place page on iOS 18.
- iPad. The app is iPhone only.

Known limits:

- The game page (`game/`) is not laid out around the iPhone Duo's side status strip.
- Once, right after a fresh install on the iPhone Duo simulator, the page was given zero safe-area insets and drew
  under the status strip. It did not happen again in six attempts.
- On the iPhone Duo's closed screen the system reserves an 84-point column down the right side for the clock and
  camera. The app keeps its content out of that column for the full height of the screen.

## The website alongside the app

The website and the app are the same page, so most of what the app does the website does too. This is where they
stood at v47 (December 6, 2026), after the two pieces that could be brought over were.

| In the iPhone app | On the website |
|---|---|
| Directions drawn on the map, from Apple Maps | The same bar, line and list of turns since v47, from an OpenStreetMap routing server (below) |
| Listed companies in the Guide and the Feed, opening Apple's Stocks | The same list since v47. On an iPhone, iPad or Mac the link is the Stocks app's own (`stocks://?symbol=`); in any other browser it is Apple's page for the symbol, which leads on to Yahoo Finance, and the page says so |
| Travel time on a place's sheet, Look Around, Apple's page for a place | Not there. They are Apple Maps services for apps. The sheet shows the distance and direction, and Directions gives the time |
| The summary at the top of the Paper, and Ask Daylight | Not there. They are written by the model on the iPhone; a web page has no such model to ask, and Daylight has no server to run one |
| Siri, Shortcuts, widgets, iPhone search | Not there. Only an installed app can offer them |
| A reminder before an event | Not there. A web page cannot schedule a notification without a server to send it. The event's calendar file is offered instead |
| Apple's map, the system tab bar, the drawn sky, haptics | The website's own map (Leaflet, OpenStreetMap tiles), tab row and header |

**Directions on the website.** `webRoute` in `app.js` asks `valhalla1.openstreetmap.de`, a public Valhalla server
run by FOSSGIS e.V. on donations, and returns the same shape `Places.route` does in the app, so everything after
it (the line, the bar, the turns, the messages) is shared. The request is sent only when Directions is tapped or
Walk/Drive is switched, never more than once a second, and is posted so that the two positions are not part of an
address. The server's terms (fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen) ask for: OpenStreetMap
credit with a link to report map errors (on the list of turns), at most one request a second, no heavy traffic,
and commercial use only where routing is a small part of the offering. They also ask that a website using the
servers show an email address for its operator. Daylight shows none, and the same terms already cover one of the
four Overpass servers it reads places from. A county that adopts Daylight at any scale should run its own router;
the address is one constant, `ROUTER`.

Checked for v47:

| Where | What was checked |
|---|---|
| The website in a desktop browser, phone size | "Directions" on a place's sheet: the map shown, the line drawn and all of it in view, the bar with time and distance; Walk and Drive; "Steps" with the credit and the link to report an error; the messages for no way, no answer (and "Try again", which then loaded), a busy server and location refused; ending directions. Listed companies in the Guide, the full list, the Feed and Settings |
| The website in a desktop browser, wide | The turns and the credit listed in the side panel beside the map; the company link as the Stocks app's own |
| Safari on the iPhone 18 Pro Max simulator, iOS 27.2 | Directions from a place's sheet: Safari's two location questions, then a walking route drawn from where the simulator is, with the bar |
| The iPhone app on the same simulator | Unchanged: the route still comes from Apple Maps and a company still goes to the Stocks app |
| The live site after release, Safari on the same simulator | The Guide loading at v47; Directions from a place's sheet, Safari's location question allowed, the walking route drawn with the bar |

Not checked for v47: the website installed to a Home Screen, any Android phone, the `stocks://` link opening the
Stocks app from a browser (the simulators have no Stocks app), a route while moving, a route in another county than
Arlington, VoiceOver, and the bar in daylight colors.

The "Open Daylight" shortcut has Feed among its sections. That was built, not run.

## The decision: the Apple Developer Program

Everything above is free. Putting the app on other people's phones is not: TestFlight and the App Store both need a
membership in the Apple Developer Program, **$99 a year**, bought at developer.apple.com with your Apple account.
Nothing has been bought and no account has been changed.

If you enroll, what is left is:

1. In Xcode, switch the team in `Config/Local.xcconfig` to the paid team's ID. Automatic signing then registers the
   widget extension's ID and the app group.
2. Create the app in App Store Connect with the bundle ID above. App names are unique on the App Store; "Daylight"
   alone may be taken, so have a second choice such as "Daylight: County Companion".
3. Product > Archive in Xcode, then Distribute App > App Store Connect.
4. Try it through TestFlight on your own phone first.
5. Fill in the listing: description, keywords, category, age rating, screenshots (the iPhone 18 Pro Max simulator
   produces the 1320 × 2868 size Apple asks for), a support URL and a privacy policy URL. The README's Privacy
   section can be the privacy policy: `https://github.com/robdon3/daylight#privacy`.
6. Answer the privacy questions (below) and submit for review.

Things to settle before submitting:

- **Privacy answers.** The app has no server and keeps nothing about anyone. It does send a rounded position to
  public services to get weather and nearby places (the README lists each one). Apple's "Data Not Collected" applies
  when data is only used to answer the request and is not kept; that fits Daylight, but the answer is your statement
  to Apple. The cautious alternative is to declare Coarse Location, used for App Functionality, not linked to the
  person, not used for tracking.
- **App Review guideline 4.2 (minimum functionality).** Apps that are a website in a wrapper get rejected. Daylight's
  answer is the list above: it works with no network, its map is Apple Maps, its tab bar is the system's, and it
  uses location, calendar, notifications, the share sheet, iPhone search, Siri and Shortcuts, widgets, the on-device
  model and quick actions natively. Say so in the review notes.
- **Apple Intelligence.** The summary and the answers are generated on the phone and labeled as such. Apple's
  guidelines for generated text apply: it is labeled, limited to the day's facts, and can be turned off.
- **Listed companies.** The list names companies and opens Apple's Stocks. It shows no prices and gives no advice.
  Headquarters come from Wikipedia and Wikidata and can be out of date; `python3 tools/build_companies.py` rebuilds it.
- **Map tiles.** The app's map is Apple Maps, so the app no longer loads tiles from `tile.openstreetmap.org` (the
  website still does). The places on the map are still OpenStreetMap's, and the credit stays in Settings and on each
  place's sheet. Apple's own credit ("Maps", "Legal") is on the map and must stay visible.
- **National Weather Service.** NWS asks apps to put a contact address in their requests. The app sends
  `Daylight/1.0 (iPhone app)` with no contact, because no contact details are published for Daylight. Adding a
  website address there would be enough.
- **Links from the website into the app.** `daylight://` links work now. Ordinary `https://robdon3.github.io/daylight/`
  links cannot open the app: that needs a file at the root of `robdon3.github.io`, which this repository cannot
  serve. It would take a `robdon3.github.io` repository or a domain of your own.

Possible later work: a Control Center control and a Live Activity for a plan that is about to start, Visual
Intelligence (pointing the camera at a place), a layered Liquid Glass icon made in Icon Composer, text that follows the iPhone's Dynamic Type setting, a Share
extension, iPad layout.
