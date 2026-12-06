#!/bin/sh
# Puts the web app inside Daylight.app (in web/), so the iPhone app opens with no network at all.
# Xcode runs this on every build. The web files stay where they are, in the folder above ios/: there is one copy of the app's code.
set -eu

SRC="${SRCROOT}/.."
DST="${TARGET_BUILD_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}/web"

rm -rf "$DST"
mkdir -p "$DST/data" "$DST/vendor" "$DST/game"

cp "$SRC/app.js" "$SRC/style.css" "$SRC/version.json" "$DST/"
rsync -a --exclude .DS_Store "$SRC/icons" "$DST/"
rsync -a --exclude .DS_Store --exclude index.html "$SRC/game/" "$DST/game/"
rsync -a --exclude .DS_Store "${SRCROOT}/vendor/leaflet" "$DST/vendor/"

# County data. The app asks the website for the current copy first and falls back to these.
# The per-county directories and calendars (data/dir, data/cal) are fetched for the county you are in, never bundled: 15 MB for 3,143 counties.
cp "$SRC/data/us-counties.json" "$SRC/data/newsrooms.json" "$DST/data/"
rsync -a --exclude .DS_Store "$SRC/data/arlington-va" "$DST/data/"

# The pages load the map library from unpkg.com on the web. In the app it comes from the copy in ios/vendor/leaflet (the same files, checked against the same checksums).
localize() {      # localize <page> <path back to web/>
  sed -E -e "s#https://unpkg\.com/leaflet@[0-9.]+/dist/#$2vendor/leaflet/#g" -e 's# integrity="[^"]*"##g' -e 's# crossorigin=""##g' "$SRC/$1" > "$DST/$1"
  if grep -q "unpkg.com" "$DST/$1"; then echo "error: $1 still loads something from unpkg.com" >&2; exit 1; fi
  if ! grep -q "$2vendor/leaflet/leaflet.js" "$DST/$1"; then echo "error: $1 does not load the bundled map library" >&2; exit 1; fi
}
localize index.html ""
localize game/index.html "../"
