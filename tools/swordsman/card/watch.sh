# watch.sh <folder with films> <folder for takes>, both under /mnt
set -e; cd /root; (apt-get update -qq; apt-get install -y -qq git ffmpeg) >/dev/null 2>&1; mkdir -p gemx w; tar xzf /mnt/gemx-src.tgz -C gemx; cd gemx
uv venv -q -p 3.12 /root/v; . /root/v/bin/activate; uv pip install -q torch torchvision --index-url https://download.pytorch.org/whl/cu128; SETUPTOOLS_SCM_PRETEND_VERSION=1 uv pip install -q -e . pyyaml huggingface_hub onnxruntime timm
hf download -q nvidia/GEM-X body_s240000.ckpt motion_native77_e774_s292175.ckpt motion_stats_raw.npz vitpose.pth --local-dir /root/w
hf download -q nvidia/SOMA-X SOMA_neutral.npz SOMA_template_rig.usda SOMA_procedural_transforms.json --revision v0.3.3 --local-dir /root/soma
nvidia-smi --query-gpu=name --format=csv,noheader; python /mnt/watch.py /mnt/$1 /mnt/$2
