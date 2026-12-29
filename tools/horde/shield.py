"""python3 -I tools/horde/shield.py <folder of kite_shield> : its wood and its trim side by side, 512 each. Colour; and slopes in red and green with roughness in blue."""
import sys
from PIL import Image
D = sys.argv[1]; get = lambda t, k: Image.open(f'{D}/kite_shield_{t}_{k}_1k.jpg').convert('RGB').resize((512, 512), Image.LANCZOS)
c, n = Image.new('RGB', (1024, 512)), Image.new('RGB', (1024, 512))
for i, t in enumerate(('body', 'clamps_trim')):
    c.paste(get(t, 'diff'), (i * 512, 0)); r, g, _ = get(t, 'nor_gl').split(); n.paste(Image.merge('RGB', (r, g, get(t, 'arm').split()[1])), (i * 512, 0))
c.save('public/assets/horde/shield-c.webp', quality=82, method=5); n.save('public/assets/horde/shield-n.webp', quality=84, method=5)
