/** node tools/assets/plain.mjs in.glb out.glb : undoes the packing of pack.sh for animation files, so that Python can read and change the clips. */
import { readFileSync, writeFileSync } from 'node:fs'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const [src, out] = process.argv.slice(2), b = readFileSync(src), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), bin = b.subarray(28 + n); await MeshoptDecoder.ready; const parts = []; let at = 0;
for (const v of j.bufferViews) {
  const x = v.extensions?.EXT_meshopt_compression, d = x ? new Uint8Array(x.count * x.byteStride) : bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength); if (x) MeshoptDecoder.decodeGltfBuffer(d, x.count, x.byteStride, bin.subarray(x.byteOffset ?? 0, (x.byteOffset ?? 0) + x.byteLength), x.mode, x.filter);
  delete v.extensions; v.buffer = 0; v.byteOffset = at; v.byteLength = d.length; const p = Buffer.alloc((d.length + 3) & ~3); p.set(d); parts.push(p); at += p.length;
}
j.buffers = [{ byteLength: at }]; for (const k of ['extensionsUsed', 'extensionsRequired']) if (j[k]) { j[k] = j[k].filter(e => e !== 'EXT_meshopt_compression'); if (!j[k].length) delete j[k]; }
let s = JSON.stringify(j); s += ' '.repeat((4 - Buffer.byteLength(s) % 4) % 4); const t = Buffer.from(s), h = Buffer.alloc(20), k = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + t.length + at, 8); h.writeUInt32LE(t.length, 12); h.write('JSON', 16); k.writeUInt32LE(at, 0); k.write('BIN\0', 4); writeFileSync(out, Buffer.concat([h, t, k, ...parts]));
