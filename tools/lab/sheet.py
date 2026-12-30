"""python3 tools/lab/sheet.py OUT.png COLUMNS WIDTH IMAGE...: many stills on one sheet."""
import sys
from PIL import Image
o, c, w, f = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
im = [Image.open(n).convert('RGB') for n in f]; h = round(w * im[0].height / im[0].width)
s = Image.new('RGB', (c * w, -(-len(im) // c) * h))
for i, m in enumerate(im): s.paste(m.resize((w, h)), (i % c * w, i // c * h))
s.save(o)
