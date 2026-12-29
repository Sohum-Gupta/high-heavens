#!/bin/bash
# Gets the app from the public download page, as anybody would, and opens it. Only
# for GitHub's Macs:
#
#   mac/given.sh <folder for the pictures>
set -uo pipefail
[ -n "${GITHUB_ACTIONS:-}" ] || { echo "Only for GitHub's Macs."; exit 1; }
cd "$1"
file=High-Heavens.zip
[ "$(uname -m)" = arm64 ] || file=High-Heavens-Intel.zip
curl -fsSL -o given.zip "https://github.com/$GITHUB_REPOSITORY/releases/download/mac-app/$file" || exit 1
ditto -x -k given.zip . || exit 1
APP="$PWD/High Heavens.app"
codesign --verify --strict "$APP" || exit 1
file "$APP/Contents/MacOS/High Heavens" "$APP/Contents/Resources/bin/"*
open "$APP"
bad=1
for _ in $(seq 40); do
  curl -sf -m 2 http://localhost:4747/api/health && bad=0 && break
  sleep 1
done
echo
sleep 20
screencapture -x given.png
pgrep -fl "Resources/bin/" || bad=1
osascript -e 'tell application "High Heavens" to quit'
sleep 4
if pgrep -fl "High Heavens.app"; then echo "FAILED: still running"; bad=1; fi
cat "$HOME/Library/Application Support/High Heavens/app.log"
sips -Z 1100 -s format jpeg -s formatOptions 70 given.png --out small.jpg >/dev/null
echo "PICTURE given-$(uname -m).png"; base64 -i small.jpg | fold -w 3000; echo "END"
[ $bad = 0 ] && echo "ALL WELL"
exit $bad
