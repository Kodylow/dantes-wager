#!/bin/bash
# bake.sh NAME RAW SCRIPT [ARGS]: from bosses/, writes bosses/out/NAME.glb and its log
(apt-get update -qq; apt-get install -y -qq libxrender1 libxi6 libxkbcommon0 libsm6 libice6 libgl1 libegl1 libxxf86vm1 libxfixes3 libgomp1) >/dev/null 2>&1
n=$1 r=$2 s=$3; mkdir -p /w /mnt/bosses/out; cp -r /mnt/bosses/tools /w/; cp /mnt/$r /w/raw.npz; cd /w; export KEEP=/w/keep TILE=${TILE:-2048}
U="uv run -q --python 3.13 --with bpy==5.3.1 --with numpy --with scipy --with scikit-image --with pillow --with xatlas --with fast-simplification python"
( while sleep 30; do cp /w/log /mnt/bosses/out/$n.log 2>/dev/null; done ) &
{ if [ $s = asterion ]; then $U tools/assets/asterion.py shape raw.npz && $U tools/assets/asterion.py body out.glb; else $U tools/assets/$s.py $n raw.npz out.glb; fi; } 2>&1 | tee /w/log | grep -vi "fra:\|^$" | tail -400
ls -l out.glb; cp /w/log /mnt/bosses/out/$n.log; cp out.glb /mnt/bosses/out/$n.glb && echo COPIED; [ $s = asterion ] && cp -r keep /mnt/bosses/out/$n-keep; kill %1
