#!/bin/zsh
# Double-click in Finder to reopen the built playtest on the same save origin.
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
url=http://127.0.0.1:4173/
if [[ ! -f dist/index.html || ! -f node_modules/vite/bin/vite.js ]]; then
  print -u2 "Build the playtest first. See docs/FRIENDS-PLAYTEST.md."
  exit 1
fi
if curl -fsS --max-time 2 "$url" 2>/dev/null | cmp -s - dist/index.html; then
  if [[ ${1:-} != --check ]]; then open "$url"; fi
  print "Dante’s Wager is running at $url"
  exit 0
fi
if [[ ${1:-} == --check ]]; then exit 1; fi
print "Keep this window open while playing. Press Control-C to stop."
exec node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort --open
