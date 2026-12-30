# job.sh <levels>: hangs the cloak, then the hood and its mantle over it, on a rented card. /mnt is the bucket's cloth/ folder with *.py and the body's arrays in it.
mkdir -p /w /mnt/out; cp /mnt/*.* /w; cd /w; uv venv -q /v; . /v/bin/activate; uv pip install -q numpy pillow scipy warp-lang
(time python cloak.py /w ${1:-4}) > /mnt/out/cloak.log 2>&1; (time python hood.py /w ${1:-4}) > /mnt/out/hood.log 2>&1; cp hood-*.npz cloak-*.npz hood.png cloak.png /mnt/out/
