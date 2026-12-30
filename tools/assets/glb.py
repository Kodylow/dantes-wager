"""Reads and writes binary glTF without a library, so nothing is resampled or renamed on the way."""
import json, struct, io, numpy as np
from PIL import Image
CT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
class Glb:
    def __init__(s, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.g = json.loads(b[20:20 + n]); s.b = b[28 + n:]
    def acc(s, i):
        a = s.g['accessors'][i]; v = s.g['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); k = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', dt.itemsize * k)
        r = np.lib.stride_tricks.as_strided(np.frombuffer(s.b, np.uint8, offset=o), (a['count'], dt.itemsize * k), (st, 1)).copy().view(dt).reshape(a['count'], k)
        return r
    def image(s, tex):
        v = s.g['bufferViews'][s.g['images'][s.g['textures'][tex].get('source', s.g['textures'][tex].get('extensions', {}).get('EXT_texture_webp', {}).get('source'))]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(s.b[o:o + v['byteLength']]))
    def maps(s, mat, size=1024):
        """Base colour with alpha, roughness, metalness and normal, as float arrays, whatever way the source stored them."""
        m = s.g['materials'][mat]; r = lambda i, mode: np.asarray(s.image(i['index']).convert(mode).resize((size, size), Image.LANCZOS), np.float32) / 255 if i else None
        sg = m.get('extensions', {}).get('KHR_materials_pbrSpecularGlossiness'); N = r(m.get('normalTexture'), 'RGB')
        if sg:
            d = r(sg.get('diffuseTexture'), 'RGBA'); sp = r(sg.get('specularGlossinessTexture'), 'RGBA'); k = np.clip((sp[..., :3].max(-1) - .1) / .35, 0, 1)
            base = d.copy(); base[..., :3] = d[..., :3] * (1 - k[..., None]) + np.maximum(sp[..., :3], d[..., :3]) * k[..., None]; return base, 1 - sp[..., 3], k, N
        p = m['pbrMetallicRoughness']; d = r(p.get('baseColorTexture'), 'RGBA'); mr = r(p.get('metallicRoughnessTexture'), 'RGB'); mr = np.ones((size, size, 3), np.float32) if mr is None else mr; return d, mr[..., 1] * p.get('roughnessFactor', 1), mr[..., 2] * p.get('metallicFactor', 1), N
class Out:
    def __init__(s): s.g = {'asset': {'version': '2.0', 'generator': 'inferno tools/assets'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'accessors': [], 'bufferViews': []}; s.b = bytearray()
    def view(s, data, target=None):
        while len(s.b) % 4: s.b.append(0)
        v = {'buffer': 0, 'byteOffset': len(s.b), 'byteLength': len(data)}; s.b += data
        if target: v['target'] = target
        s.g['bufferViews'].append(v); return len(s.g['bufferViews']) - 1
    def acc(s, a, kind, target=None, mm=False):
        a = np.ascontiguousarray(a); ct = {'f': 5126, 'u1': 5121, 'u2': 5123, 'u4': 5125}[a.dtype.kind if a.dtype.kind == 'f' else a.dtype.str[1:]]
        if a.dtype.kind == 'f': a = a.astype('<f4')
        x = {'bufferView': s.view(a.tobytes(), target), 'componentType': ct, 'count': len(a), 'type': kind}
        if mm: x['min'] = np.atleast_1d(a.min(0)).tolist(); x['max'] = np.atleast_1d(a.max(0)).tolist()
        s.g['accessors'].append(x); return len(s.g['accessors']) - 1
    def png(s, arr, name):
        f = io.BytesIO(); Image.fromarray((np.clip(arr, 0, 1) * 255 + .5).astype(np.uint8)).save(f, 'PNG', compress_level=1); s.g.setdefault('images', []).append({'name': name, 'mimeType': 'image/png', 'bufferView': s.view(f.getvalue())}); s.g.setdefault('textures', []).append({'source': len(s.g['images']) - 1}); return {'index': len(s.g['textures']) - 1}
    def save(s, path):
        while len(s.b) % 4: s.b.append(0)
        s.g['buffers'] = [{'byteLength': len(s.b)}]; j = json.dumps(s.g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
        open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(s.b)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(s.b), b'BIN\0') + s.b)
