import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from 'three/webgpu';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Shed, snap } from './snap.ts';

/** The head as the game fetches it, without its pictures. */
async function head() {
  await MeshoptDecoder.ready; const b = readFileSync('public/assets/body/nimrod-head.glb'), l = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + l).toString()), bin = b.subarray(28 + l), g = new BufferGeometry(), pr = J.meshes[0].primitives[0], nd = J.nodes.find((n: { mesh?: number }) => n.mesh === 0);
  const read = (i: number) => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], e = v.extensions.EXT_meshopt_compression, out = new Uint8Array(e.count * e.byteStride); MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, bin.subarray(e.byteOffset ?? 0, (e.byteOffset ?? 0) + e.byteLength), e.mode, e.filter); return { a, d: new DataView(out.buffer), s: e.byteStride as number, out }; };
  const P = read(pr.attributes.POSITION), N = read(pr.attributes.NORMAL), n = P.a.count as number, p = new Float32Array(n * 3), q = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { p[i * 3 + c] = P.d.getInt16(i * P.s + c * 2, true) / 32767 * nd.scale[c] + nd.translation[c]; q[i * 3 + c] = N.s === 4 ? N.d.getInt8(i * 4 + c) / 127 : N.d.getInt16(i * N.s + c * 2, true) / 32767; }
  g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('normal', new BufferAttribute(q, 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(n * 2), 2)); g.setIndex(new BufferAttribute(new Uint16Array(read(pr.indices).out.buffer), 1)); return g;
}
describe('the horn on the crown of Nimrod', () => {
  it('comes off as one closed piece and takes nothing of the crown with it', async () => {
    const g = await head(), was = g.index!.count, c = snap(g), S = g.getAttribute('snap'), P = g.getAttribute('position'), ix = g.index!; let min = 99, max = -99, x = 99, tris = 0, left = 0;
    const half = new Map<string, number>(), key = (i: number) => [P.getX(i), P.getY(i), P.getZ(i)].map(q => Math.round(q * 2000)).join();
    for (let t = 0; t < ix.count; t += 3) { const v = [0, 1, 2].map(k => ix.getX(t + k)), on = v.map(i => S.getX(i)); expect(new Set(on).size).toBe(1); if (!on[0]) { const m = [0, 1, 2].map(k => v.reduce((a, i) => a + P.getComponent(i, k), 0) / 3); if (m[0] > 5 && m[1] > 29.2) left++; continue; } tris++; for (const i of v) { min = Math.min(min, P.getY(i)); max = Math.max(max, P.getY(i)); x = Math.min(x, P.getX(i)); } for (let k = 0; k < 3; k++) { const e = [key(v[k]), key(v[(k + 1) % 3])].sort().join('|'); half.set(e, (half.get(e) ?? 0) + 1); } }
    expect(left, 'horn that stays behind').toBe(0); expect(tris).toBeGreaterThan(500); expect(tris).toBeLessThan(2400); expect(ix.count - was).toBeLessThan(1500); expect(max - min).toBeGreaterThan(2.5); expect(x).toBeGreaterThan(4); expect(c.distanceTo(new Vector3(4.8, 28.7, 2))).toBeLessThan(0.7); expect([...half.values()].filter(q => q % 2).length).toBe(0);
  });
  it('goes with the head, then falls by itself and lies still', () => {
    const c = new Vector3(4.8, 28.7, 2), s = new Shed(c), h = new Matrix4().makeTranslation(1, 0, 0), p = new Vector3(), flat = () => 0; s.update(h, 0, flat, 1 / 60); s.update(h, 0, flat, 1 / 60); expect(p.copy(c).applyMatrix4(s.m).x).toBeCloseTo(5.8); let y = p.y, jump = 0;
    for (let i = 1; i < 600; i++) { h.makeTranslation(1, -i * 0.05, 0); const x = p.x, z = p.z; s.update(h, i / 60, flat, 1 / 60); p.copy(c).applyMatrix4(s.m); jump = Math.max(jump, Math.hypot(p.x - x, p.y - y, p.z - z)); y = p.y; } expect(jump).toBeLessThan(0.5); expect(y).toBeCloseTo(0.45, 2); const a = p.clone(); s.update(h, 7, flat, 1 / 60); expect(p.copy(c).applyMatrix4(s.m).distanceTo(a)).toBeLessThan(0.002);
  });
});
