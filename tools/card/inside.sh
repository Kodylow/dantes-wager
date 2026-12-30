#!/bin/bash
# What the rented machine does; started by run.sh.
t=$SECONDS; mkdir /w; cd /w; tar xf /mnt/$1/game.tar & (mkdir -p /m; tar -C /m -xf /mnt/modules-$2.tar) & (which ffmpeg >/dev/null || (apt-get update -qq; apt-get install -y -qq ffmpeg) >/dev/null 2>&1) & (mkdir -p /opt/node22/lib; npm i --silent --prefix /opt/node22/lib playwright@1.63.0 >/dev/null 2>&1) & wait
ln -s /m/node_modules /w/node_modules; mkdir -p shots; echo "ready after $((SECONDS - t)) s"; nvidia-smi --query-gpu=name --format=csv,noheader
export INFERNO_CARD=1 VK_ICD_FILENAMES=/etc/vulkan/icd.d/nvidia_icd.json; bash -c "$(cat /mnt/$1/cmd)"; cp -r shots /mnt/$1/; echo "all done after $((SECONDS - t)) s"
