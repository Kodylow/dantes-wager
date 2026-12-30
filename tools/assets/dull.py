"""python3 tools/assets/dull.py body.glb...: halves the picture that says how rough and how metal a body is, down to 1024. It carries the least of what the eye sees and takes a third of the graphics card's memory; fine scratches are laid over it by skin.ts. Everything else in the file stays byte for byte. With `--all` first, every picture of a body that is only seen from afar, down to 2048."""
import io, json, struct, sys
from PIL import Image
def halve(path, least=1024, every=False):
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:28 + n + struct.unpack('<I', d[20 + n:24 + n])[0]]
    src = lambda t: (lambda q: q.get('extensions', {}).get('EXT_texture_webp', q).get('source'))(j['textures'][t['index']]); mats = j.get('materials', [])
    seen = {src(t) for m in mats for t in (m.get('pbrMetallicRoughness', {}).get('baseColorTexture'), m.get('normalTexture'), m.get('emissiveTexture')) if t}
    todo = {j['images'][i]['bufferView'] for m in mats if (t := m.get('pbrMetallicRoughness', {}).get('metallicRoughnessTexture')) and (i := src(t)) not in seen}; new = {}
    if every: todo = {i['bufferView'] for i in j['images']}
    for v in todo:
        q = j['bufferViews'][v]; im = Image.open(io.BytesIO(b[q.get('byteOffset', 0):q.get('byteOffset', 0) + q['byteLength']])).convert('RGB')
        if im.width > least: f = io.BytesIO(); im.resize((im.width // 2, im.height // 2), Image.BOX).save(f, 'WEBP', quality=86 if every else 90, method=6); new[v] = f.getvalue()
    if not new: return False
    at = [(q.get('extensions', {}).get('EXT_meshopt_compression') or q, i) for i, q in enumerate(j['bufferViews'])]; out = bytearray()
    for q, i in sorted((x for x in at if x[0].get('buffer', 0) == 0), key=lambda x: x[0].get('byteOffset', 0)):
        o = q.get('byteOffset', 0); part = new.get(i) or b[o:o + q['byteLength']]; out += b'\0' * (-len(out) % 16); q['byteOffset'] = len(out); q['byteLength'] = len(part); out += part
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(out)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(out), 0x004E4942) + out); return True
every = '--all' in sys.argv
for p in sys.argv[1:]: p.startswith('--') or print(p.split('/')[-1], 'halved' if halve(p, 2048 if every else 1024, every) else 'left')
