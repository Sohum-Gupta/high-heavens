#!/bin/bash
# Opens the real app and uses it as a person would, and takes pictures of the
# screen. It opens windows and closes the game, so it is only for GitHub's Macs:
#
#   mac/try.sh <folder for the pictures>
set -uo pipefail
[ -n "${GITHUB_ACTIONS:-}" ] || { echo "Only for GitHub's Macs."; exit 1; }
cd "$(dirname "$0")/.."
SHOTS="$1"
APP="$SHOTS/try/High Heavens.app"
bad=0
say() { echo "[$SECONDS s] $*"; }
wrong() { say "FAILED: $*"; bad=1; }
shot() { screencapture -x "$SHOTS/screen-$1.png"; }
serves() { curl -sf -m 2 http://localhost:4747/api/health >/dev/null; }
wait_for() { # seconds, then a command
  local end=$((SECONDS + $1)); shift
  until "$@"; do [ $SECONDS -lt $end ] || return 1; sleep 0.3; done
}
left() { pgrep -fl "MacOS/High Heavens|scripts/play.js|cloudflared|caffeinate -i -w"; }
nothing_left() { ! left >/dev/null; }
menu() { osascript -e "tell application \"System Events\" to tell process \"High Heavens\" to click menu item \"$2\" of menu 1 of menu bar item \"$1\" of menu bar 1" >/dev/null; }
quit() { osascript -e 'tell application "High Heavens" to quit'; }

mkdir -p "$SHOTS/try"
mac/build.sh "$SHOTS/try"
codesign --verify --strict "$APP" || wrong "the signature"

say "With the launcher still running"
NO_BROWSER=1 node scripts/play.js >"$SHOTS/launcher.log" 2>&1 &
launcher=$!
wait_for 15 serves || wrong "the launcher did not start"
open "$APP"
sleep 5
shot 1-launcher-still-running
kill $launcher; wait $launcher
wait_for 15 serves || wrong "the app did not go on after the launcher closed"
say "The app has the game"
sleep 8
shot 2-window

say "Menus and full screen"
menu Game "Join a Friend with a Link..."; sleep 1; shot 3-join
osascript -e 'tell application "System Events" to key code 53'; sleep 1
menu View "Enter Full Screen"; sleep 4; shot 4-full-screen
osascript -e 'tell application "System Events" to keystroke "f" using {command down, control down}'; sleep 3
shot 5-window-again

say "An update of the app while it is open"
echo "// tried" >>mac/check.swift
git -c user.name=try -c user.email=try@example.com commit -qam "Try an update"
mac/build.sh --update "$APP" || wrong "the update"
serves || wrong "the game stopped during the update"

say "Quit"
quit
wait_for 8 nothing_left || { wrong "still running after quitting:"; left; }

say "Open again, without internet"
open --env CLOUDFLARED=/usr/bin/false --env https_proxy=http://127.0.0.1:9 "$APP"
wait_for 20 serves || wrong "it does not start without internet"
sleep 7
shot 6-no-internet
menu Game "Close Window"
wait_for 8 nothing_left || { wrong "still running after closing the window:"; left; }

say "Crash"
open "$APP"
wait_for 20 serves || wrong "it does not open a third time"
pkill -9 -f "MacOS/High Heavens"
wait_for 8 nothing_left || { wrong "still running after a crash:"; left; }
echo "--- app.log"; cat var/app.log

say "The app for friends, as if downloaded with a browser"
spctl --status
mkdir "$SHOTS/given"
mac/build.sh --share "$SHOTS/given" || wrong "the apps for friends"
ls -la "$SHOTS/given"
ditto -x -k "$SHOTS/given/High Heavens.zip" "$SHOTS/given"
GIVEN="$SHOTS/given/High Heavens.app"
codesign --verify --strict "$GIVEN" || wrong "its signature"
"$GIVEN/Contents/Resources/bin/node" --version || wrong "its Node.js"
stamp=$(printf %x "$(date +%s)")
xattr -r -w com.apple.quarantine "0081;$stamp;Safari;" "$GIVEN"
open "$GIVEN" & sleep 6; shot 7-given-first-warning
serves && say "It opened without a warning"
pkill -f "High Heavens.app/Contents/MacOS"; osascript -e 'tell application "System Events" to key code 53'; sleep 1
# What "Open Anyway" in System Settings leaves behind: only the app is let in.
xattr -w com.apple.quarantine "01c1;$stamp;Safari;" "$GIVEN"
xattr -w com.apple.quarantine "01c1;$stamp;Safari;" "$GIVEN/Contents/MacOS/High Heavens"
open "$GIVEN"
wait_for 20 serves || wrong "the app for friends does not start"
sleep 8; shot 8-given
ls "$HOME/Library/Application Support/High Heavens"
pgrep -fl "Resources/bin/cloudflared" || wrong "it has no tunnel of its own"
osascript -e 'tell application "System Events" to keystroke "q" using command down'
wait_for 8 nothing_left || { wrong "still running after quitting:"; left; }

say "Hosting on Cloudflare, until it asks to sign in"
answer() { osascript -e "tell application \"System Events\" to tell process \"High Heavens\" to click button \"$1\" of (first window whose subrole is \"AXDialog\" or subrole is \"AXSystemDialog\")" 2>&1; }
open "$GIVEN"
wait_for 20 serves || wrong "it does not open for this"
sleep 5; menu Game "Host on Cloudflare..." & sleep 2; shot 9-cloud-question
osascript -e 'tell application "System Events" to keystroke return'; wait
signing_in() { pgrep -f "wrangler.js login" >/dev/null; }
wait_for 90 signing_in || wrong "it never asked to sign in"
sleep 4; open "$GIVEN"; sleep 1; shot 10-cloud-sign-in
answer Cancel; osascript -e 'tell application "System Events" to tell process "High Heavens" to click button "Cancel" of window 1'
sleep 2; signing_in && wrong "Cancel does not stop it"
shot 11-cloud-canceled
quit; wait_for 8 nothing_left || { wrong "still running after quitting:"; left; }

say "Up and down again, with a stand-in for Cloudflare"
node scripts/hosting-test.js serve 8799 >"$SHOTS/stand-in.log" &
standin=$!
stands() { [ "$(tail -1 "$SHOTS/stand-in.log")" = "$1" ]; }
open --env CLOUDFLARE_API_TOKEN=test-key --env CLOUDFLARE_API_BASE_URL=http://127.0.0.1:8799/client/v4 \
  --env "NODE_OPTIONS=--import data:text/javascript,const%20real=fetch;globalThis.fetch=(u,o)=>String(u).includes('.workers.dev/')?Promise.resolve(new%20Response('{}')):real(u,o)" "$GIVEN"
wait_for 20 serves || wrong "it does not open with the stand-in"
sleep 5; menu Game "Host on Cloudflare..." & sleep 2
osascript -e 'tell application "System Events" to keystroke return'; wait $!
wait_for 90 stands up || wrong "the game was not sent"
sleep 10; shot 12-cloud-up # the made-up address cannot open, and the app says so
osascript -e 'tell application "System Events" to keystroke return'; sleep 2
quit & sleep 3; shot 13-cloud-quit
osascript -e 'tell application "System Events" to tell process "High Heavens" to click button "Take It Down and Quit" of window 1' || answer "Take It Down and Quit"
wait_for 30 stands down || wrong "it was not taken down"
wait_for 15 nothing_left || { wrong "still running after taking it down:"; left; shot 14-cloud-left; }
kill $standin
cat "$HOME/Library/Application Support/High Heavens/app.log"
[ $bad = 0 ] && say "ALL WELL"
exit $bad
