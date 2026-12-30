# job-coat.sh <levels>: hangs the skirts of the coat on a rented card. /mnt is the bucket's coat/ folder.
mkdir -p /w /mnt/out; cp /mnt/*.* /w; cd /w; uv venv -q /v; . /v/bin/activate; uv pip install -q numpy pillow scipy warp-lang
(time python coat.py /w ${1:-4}) > /mnt/out/coat.log 2>&1; cp coat*-3.npz coat.png /mnt/out/
