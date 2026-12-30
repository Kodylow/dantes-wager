"""python sheet.py OUTDIR FALL KICK BREATH SPRAY : four solved airs (from puff.py) on two sheets, two by two."""
import sys
from PIL import Image
out, *four = sys.argv[1:]
for s in 'ab':
    S = Image.new('RGBA', (3072, 1536))
    for i, f in enumerate(four): c = Image.open(f'{f}-{s}.png').split(); S.paste(Image.merge('RGBA', [x.resize((1536, 768), Image.LANCZOS) for x in c]), (1536 * (i % 2), 768 * (i // 2)))
    S.save(f'{out}/air-{s}.webp', quality=82, alpha_quality=80, exact=False, method=6)
