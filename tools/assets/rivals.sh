#!/bin/sh
# sh tools/assets/rivals.sh : draws the clips of those who come back again, for both bodies, and packs them into public/assets/anim.
set -e; W=$(mktemp -d); for w in brute umbra; do python3 tools/assets/rivals.py $w public/assets/body/$w.glb $W/rival-$w.glb; sh tools/assets/pack.sh $W/rival-$w.glb public/assets/anim/rival-$w.glb; cp $W/rival-$w.json public/assets/anim/; done; rm -r $W
