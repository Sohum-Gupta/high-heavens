#!/bin/bash
# Double-click this on a Mac to host High Heavens. It needs nothing installed:
# if Node.js is missing, it gets its own copy. Everything it writes stays in
# this folder, under var/.
set -e
cd "$(dirname "$0")"

# The newest version first. Without a connection the game starts as it is. Then
# this file starts over, because it may have changed too.
if [ -d .git ] && [ -z "$HIGH_HEAVENS_UPDATED" ] && command -v git >/dev/null; then
  echo "Looking for a newer version..."
  if ! curl -sI -m 6 -o /dev/null https://github.com ||
    ! GIT_TERMINAL_PROMPT=0 git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=10 pull --ff-only --quiet 2>/dev/null; then
    echo "Starting the version you have."
  fi
  HIGH_HEAVENS_UPDATED=1 exec "./Play High Heavens.command" "$@"
fi

VERSION=v24.24.0
KEEP="$PWD/var"

good() {
  "$1" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' 2>/dev/null
}
NODE=
for candidate in "$(command -v node || true)" /opt/homebrew/bin/node /usr/local/bin/node "$KEEP/node-$VERSION/bin/node"; do
  if [ -n "$candidate" ] && good "$candidate"; then NODE="$candidate"; break; fi
done

if [ -z "$NODE" ]; then
  if [ "$(uname -m)" = arm64 ]; then
    CHIP=arm64 SUM=a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14
  else
    CHIP=x64 SUM=584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272
  fi
  echo "Getting Node.js, once (about 50 MB)..."
  mkdir -p "$KEEP/node-$VERSION"
  FILE="$KEEP/node.tar.gz"
  curl -fL --progress-bar -o "$FILE" "https://nodejs.org/dist/$VERSION/node-$VERSION-darwin-$CHIP.tar.gz"
  echo "$SUM  $FILE" | shasum -a 256 -c - >/dev/null || { echo "The download was damaged. Try again."; rm "$FILE"; exit 1; }
  tar -xzf "$FILE" --strip-components 1 -C "$KEEP/node-$VERSION"
  rm "$FILE"
  NODE="$KEEP/node-$VERSION/bin/node"
fi
exec "$NODE" scripts/play.js "$@"
