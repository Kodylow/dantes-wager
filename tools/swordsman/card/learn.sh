# learn.sh <folder of clips> <folder for what is learnt> <minutes> [more]
set -e; mkdir -p /root/l && cd /root/l && cp /mnt/tool/*.py . ; uv venv -q -p 3.12 v; . v/bin/activate; uv pip install -q torch --index-url https://download.pytorch.org/whl/cu128; uv pip install -q mujoco-warp==4.2.0 mujoco==4.2.0 scipy numpy
c=$1; o=$2; m=$3; shift 3; python learn.py /mnt/$o /mnt/$c/*.npz --minutes $m "$@" 2>&1 | grep -v "^Module\|iterations"
