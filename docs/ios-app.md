# The iPhone app

`ios/` holds an Xcode project that builds Daylight as an iPhone app. It is the same app as the website: one copy of
`app.js`, `style.css` and the pages, put inside the app at build time, with a small Swift shell around it that gives
the page what a browser cannot.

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
| `Daylight/WebViewController.swift` | The full-screen web view and the page's requests to the phone (share, calendar, reminders, haptics, links out) |
| `Daylight/Files.swift` | Serves the bundled web app at `daylight-app://local/`, fetches county data from the website with a saved and a bundled fallback, and makes the page's requests to other sites |
| `Daylight/Location.swift` | Location, under one iPhone permission prompt in Daylight's name |
| `Daylight/Reminders.swift` | Reminders for plans, as notifications scheduled on the phone |
| `Daylight/bridge.js` | Runs before the page's scripts and defines `window.DaylightNative`. `app.js` uses it when it is there and behaves as before on the website |
| `scripts/copy-web.sh` | Build step: copies the web app into `Daylight.app/web/` and points the pages at the bundled map library |
| `scripts/make-icon.swift` | Draws the app icon |
| `vendor/leaflet/` | The map library, the same files the website loads from unpkg.com |
| `Config/Daylight.xcconfig` | Bundle ID, version and build number |
| `Info.plist`, `Daylight/PrivacyInfo.xcprivacy` | Location purpose text, the `daylight://` link scheme, launch color; the privacy manifest (no tracking, nothing collected, no required-reason APIs) |

What the app adds over the website:

- Opens with no network: the app, the county list and Arlington's pack are inside it. The last paper and county data
  fetched are kept on the phone.
- Location asked once, in Daylight's name, with the reason shown.
- The iPhone share sheet, and backups saved through it (Files, AirDrop, Mail).
- "Add to Calendar" opens the iPhone's own event sheet.
- Reminders for plans as notifications, which open the event when tapped.
- Places open in Apple Maps. Links to other sites open in Safari.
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
- `ITSAppUsesNonExemptEncryption` is `false`: the app only uses the system's HTTPS.

## Testing

Debug builds on a simulator have two hooks that are compiled out of Release builds (checked: the archived binary
contains neither):

- The app watches its temporary folder for `eval.js`, runs it in the page and writes the result to `eval.out`.
- Launching with the environment variable `DAYLIGHT_OFFLINE=1` makes every request the app makes fail, to test the
  saved and bundled fallbacks. Map tiles are loaded by the web view itself and are not affected.

`?now=2026-12-06T12:10` fakes the clock, as on the website.

Checked on simulators:

| Device | What was checked |
|---|---|
| iPhone 18 Pro Max, iOS 27.2 | Launch, all five tabs, calendar sheet, reminder banner and tap, share sheet, backup export, links out, Apple Maps hand-off, `daylight://` link, saved state across a reinstall, landscape, search keyboard and its Search key, alerts, the game page and its link back, a missing page, launch with no network, first-run welcome, the location prompt, "Don't Allow", choosing a county by ZIP |
| iPhone 16 Pro, iOS 18.5 | Launch, location prompt, Guide, map with tiles and the location dot, a weather request, calendar sheet |
| iPhone Duo, iOS 27.2 | Closed, half-open and open, changing between them while the app runs. Guide, Explore and Paper by day and at night, share sheet on the open screen |
| Release archive for a real iPhone, unsigned | Builds. 1.9 MB |

Not checked:

- A physical iPhone. Real GPS, real notifications delivered while the app is closed, haptics and performance on older
  phones have only been exercised in the simulator, or not at all (haptics).
- Declining notifications when setting a reminder.
- VoiceOver and Dynamic Type in the app.
- iPad. The app is iPhone only.

Known limits:

- The game page (`game/`) is not laid out around the iPhone Duo's side status strip.
- Once, right after a fresh install on the iPhone Duo simulator, the page was given zero safe-area insets and drew
  under the status strip. It did not happen again in six attempts.
- On the iPhone Duo's closed screen the system reserves an 84-point column down the right side for the clock and
  camera. The app keeps its content out of that column for the full height of the screen.

## The decision: the Apple Developer Program

Everything above is free. Putting the app on other people's phones is not: TestFlight and the App Store both need a
membership in the Apple Developer Program, **$99 a year**, bought at developer.apple.com with your Apple account.
Nothing has been bought and no account has been changed.

If you enroll, what is left is:

1. In Xcode, switch the team in `Config/Local.xcconfig` to the paid team's ID.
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
  answer is the list above: it works with no network and uses location, calendar, notifications, the share sheet and
  Maps natively. Say so in the review notes.
- **OpenStreetMap tiles.** The map uses `tile.openstreetmap.org`, which is run by volunteers and does not allow heavy
  use by apps. The app identifies itself as `Daylight/1.0` in its requests, as the policy asks. If the app gets a
  real audience it should move to a tile provider with a free tier (or a paid plan).
- **National Weather Service.** NWS asks apps to put a contact address in their requests. The app sends
  `Daylight/1.0 (iPhone app)` with no contact, because no contact details are published for Daylight. Adding a
  website address there would be enough.
- **Links from the website into the app.** `daylight://` links work now. Ordinary `https://robdon3.github.io/daylight/`
  links cannot open the app: that needs a file at the root of `robdon3.github.io`, which this repository cannot
  serve. It would take a `robdon3.github.io` repository or a domain of your own.

Possible later work: a Home Screen widget with the day's light and weather, a Share extension, iPad layout.
