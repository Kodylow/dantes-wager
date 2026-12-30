#!/bin/sh
# Build the page people try things in, with every canto open, into the folder given. tools/preview.sh /somewhere [what the page's store holds]: with the second, pictures come from the store (docs/BUILD.md, "The preview")
set -e
out=${1:?give a folder}; rm -rf "$out"; VITE_PREVIEW=1 VITE_BUILD="$(git describe --always --dirty --abbrev=9) $(date -u +%FT%RZ)" npx vite build --outDir "$out" --emptyOutDir
sed -i.bak "s/ crossorigin//g; s#<title>Dante’s Wager</title>#<title>Dante’s Wager preview</title><meta name=\"claude:search\" content=\"A third-person action-adventure game that descends through the circles of Hell in the poem by Dante. The player runs, climbs, fights and watches scenes with lines from the poem. An early preview build with every canto open.\">#" "$out/index.html" && rm "$out/index.html.bak"
node "$(dirname "$0")/pack-preview.mjs" "$out" ${2:+--store "$2"}
