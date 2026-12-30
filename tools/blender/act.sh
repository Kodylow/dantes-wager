# sh act.sh <job name> [takes of each]   inside a rented machine, with the job folder at /mnt: act.py, enc.py, req.txt, <job>.npz. Leaves <job>.tar there.
set -e; cd /root; (apt-get update -qq; apt-get install -y -qq git cmake g++) >/dev/null 2>&1
uv venv -q -p 3.12 v; . v/bin/activate; uv pip install -q torch --index-url https://download.pytorch.org/whl/cu128
git clone -q --depth 1 https://github.com/nv-tlabs/kimodo; uv pip install -q -r /mnt/req.txt
export HF_HOME=/root/hf; hf download -q LocalAI-io/Llama-3-Kimodo-GGML Llama-3-Kimodo-Q8_0.gguf tokenizer.gguf --local-dir /root/enc
export KIMODO=/root/kimodo ENC=/root/enc/Llama-3-Kimodo-Q8_0.gguf TOK=/root/enc/tokenizer.gguf ENC_PY=/mnt/enc.py PYTHONHASHSEED=1
for j in $1; do python /mnt/act.py run /mnt/$j.npz /root/out-$j ${2:-8} 2>&1 | grep -v Warn; (cd /root/out-$j; tar cf /mnt/$j.tar *.npz); done
