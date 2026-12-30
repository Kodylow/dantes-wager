#!/bin/bash
# bash tools/card/run.sh NAME COMMAND...: runs a tool of ours on a rented graphics card (Hugging Face Jobs), on this folder as it is now, and brings back what it wrote to shots/.
# Real WebGPU on an NVIDIA card through Vulkan, in headless Chromium. CARD=t4-small ($0.40 an hour) or rtx-pro-6000 ($2.75) or l4x1; LIMIT=15m.
# Needs: pip install -U huggingface_hub; export HF_TOKEN=hf_dummy (the key is added on the way out). Our private bucket; write the cost down.
set -e; n=$1; shift; B=hf://buckets/kodylow/inferno-renders; export HF_TOKEN=${HF_TOKEN:-hf_dummy}; T=$(mktemp -d); lock=$(md5sum package-lock.json | cut -c1-10)
hf buckets list $B/card/modules-$lock.tar 2>/dev/null | grep -q modules || { tar -C "$(dirname "$(readlink -f node_modules)")" -cf $T/m.tar --exclude=node_modules/.vitest-cache --exclude=node_modules/.vite node_modules; hf buckets cp $T/m.tar $B/card/modules-$lock.tar >/dev/null; }
tar -cf $T/game.tar --exclude=node_modules --exclude=shots --exclude=dist --exclude=.git .; hf buckets cp $T/game.tar $B/card/$n/game.tar >/dev/null; printf '%q ' "$@" > $T/cmd; hf buckets cp $T/cmd $B/card/$n/cmd >/dev/null; hf buckets cp tools/card/inside.sh $B/card/$n/inside.sh >/dev/null; rm -rf $T
j=$(hf jobs run -d --name inferno-card-$n --flavor ${CARD:-t4-small} --timeout ${LIMIT:-15m} --scheduling-timeout 10m -v $B/card:/mnt mcr.microsoft.com/playwright:v1.63.0-noble bash /mnt/$n/inside.sh $n $lock 2>&1 | grep -oE '[0-9a-f]{24}' | head -1); echo "job $j"
while :; do sleep 8; s=$(hf jobs inspect $j 2>/dev/null | grep -oE "'stage': '[A-Z]+'" | cut -d"'" -f4 | head -1 || true); case $s in COMPLETED|ERROR|CANCELED|DELETED) break;; esac; done
echo "$s"; hf jobs logs $j 2>/dev/null | tail -${LINES_:-60}; mkdir -p shots; hf buckets sync $B/card/$n/shots shots >/dev/null 2>&1; ls -d shots/* | tail -5
