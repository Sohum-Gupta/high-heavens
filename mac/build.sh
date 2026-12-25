#!/bin/bash
# Makes the Mac app. It needs Apple's free command line tools
# (xcode-select --install), and nothing else.
#
#   mac/build.sh                 put High Heavens in ~/Applications, ready to use
#   mac/build.sh <folder>        put it there instead
#   mac/build.sh --update <app>  make that app again if an update changed it
#   mac/build.sh --check         make a separate copy, test it, and remove it
#
# The app plays from this folder, so this folder has to stay where it is. What
# this script writes while it works stays in here too, under var/.
set -euo pipefail
cd "$(dirname "$0")/.."
FOLDER="$HOME/Applications"
ID=com.github.sohum-gupta.high-heavens
FLAGS=()

xcode-select -p >/dev/null 2>&1 || {
  echo "Install Apple's command line tools first: xcode-select --install" >&2
  exit 1
}
STAMP="$(git rev-parse HEAD:mac)"
case "${1:-}" in
  --update)
    FOLDER="$(dirname "$2")"
    made="$(/usr/libexec/PlistBuddy -c 'Print :HighHeavensSource' "$2/Contents/Info.plist" 2>/dev/null || true)"
    if [ "$made" = "$STAMP" ]; then exit 0; fi
    ;;
  --check)
    ID="$ID.check"
    FLAGS=(-D CHECK)
    ;;
  ?*) FOLDER="$(cd "$1" && pwd)" ;;
esac
APP="$FOLDER/High Heavens.app"
if [ "${1:-}" = --update ]; then APP="$2"; fi

mkdir -p var/tmp
WORK="$(mktemp -d "$PWD/var/tmp/app.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT
export TMPDIR="$WORK/" xcrun_nocache=1

NEW="$WORK/new.app"
mkdir -p "$NEW/Contents/MacOS" "$NEW/Contents/Resources" "$WORK/icon.iconset"
swiftc -O -module-cache-path "$WORK/modules" -target "$(uname -m)-apple-macos13.0" ${FLAGS[@]+"${FLAGS[@]}"} \
  -o "$NEW/Contents/MacOS/High Heavens" mac/main.swift mac/check.swift
for size in 16 32 128 256 512; do
  sips -z $size $size mac/icon.png --out "$WORK/icon.iconset/icon_${size}x$size.png" >/dev/null
  sips -z $((size * 2)) $((size * 2)) mac/icon.png \
    --out "$WORK/icon.iconset/icon_${size}x$size@2x.png" >/dev/null
done
iconutil -c icns -o "$NEW/Contents/Resources/icon.icns" "$WORK/icon.iconset"
# The folder's name goes into XML, where an & would mean something else.
HERE="$(sed 's/&/\&amp;/g; s/</\&lt;/g' <<<"$PWD")"
VERSION="$(sed -n 's/.*"version": "\(.*\)".*/\1/p' package.json)"
cat >"$NEW/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key><string>High Heavens</string>
  <key>CFBundleIconFile</key><string>icon</string>
  <key>CFBundleIdentifier</key><string>$ID</string>
  <key>CFBundleName</key><string>High Heavens</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>$VERSION</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.board-games</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSHumanReadableCopyright</key><string>A fan-made table for High Heavens by Ryan Lesser and Wild Power Games, for private play. The game, its art and its figures belong to the publisher, all rights reserved.</string>
  <key>NSAppTransportSecurity</key>
  <dict><key>NSAllowsArbitraryLoadsInWebContent</key><true/></dict>
  <key>NSLocalNetworkUsageDescription</key><string>To join a friend's game on the same Wi-Fi.</string>
  <key>HighHeavensGame</key><string>$HERE</string>
  <key>HighHeavensSource</key><string>$STAMP</string>
</dict>
</plist>
PLIST
# Without a signature of some kind an Apple chip will not run it. This one says
# only that it was made on this Mac.
codesign --force --sign - "$NEW" 2>/dev/null

if [ "${1:-}" = --check ]; then
  APP="$WORK/High Heavens Check.app"
  mv "$NEW" "$APP"
  export PORT="${PORT:-5870}" DATA_DIR="$WORK/data" HIGH_HEAVENS_UPDATED=1
  "$APP/Contents/MacOS/High Heavens"
  exit
fi
mkdir -p "$(dirname "$APP")"
# An open app keeps running from the old one until it quits.
if [ -e "$APP" ]; then mv "$APP" "$WORK/old.app"; fi
mv "$NEW" "$APP"
echo "High Heavens is in $(dirname "$APP")."
