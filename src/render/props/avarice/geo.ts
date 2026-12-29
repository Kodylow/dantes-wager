import { BoxGeometry, BufferGeometry, CircleGeometry, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Tick } from '../types.ts';
import * as TSL from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';
import { readScan } from '../../skins/scans.ts';

export type Rand = () => number;
/** Smooth value noise in -1..1, by position, so shared edges move together. */
const h3 = (x: number, y: number, z: number) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
export function noise(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z), m = (a: number, b: number, t: number) => a + (b - a) * t;
  const e = (i: number, j: number) => m(h3(X, Y + i, Z + j), h3(X + 1, Y + i, Z + j), u);
  return m(m(e(0, 0), e(1, 0), v), m(e(0, 1), e(1, 1), v), w);
}
export const fbm = (x: number, y: number, z: number) => noise(x, y, z) * 0.6 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.12;
export function warp(g: BufferGeometry, f: (p: Vector3) => void): BufferGeometry {
  const a = g.getAttribute('position'), p = new Vector3(); for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); f(p); a.setXYZ(i, p.x, p.y, p.z); } a.needsUpdate = true; return g;
}
/** Cut stone: hard facets, like an engraver's plane. */
export function facet(g: BufferGeometry): BufferGeometry { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; }
export function join(list: BufferGeometry[]): BufferGeometry { const l = list.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; }); const m = mergeGeometries(l, false); if (!m) throw new Error('avarice: cannot merge'); return m; }
export const put = (g: BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
  g.applyMatrix4(new Matrix4().makeScale(sx, sy, sz)); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z);
};
export const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
export function boulder(r: number, detail: number, seed: number, rough = 0.22): BufferGeometry {
  return facet(warp(new IcosahedronGeometry(r, detail), p => { const n = p.clone().normalize(), k = 1 + rough * fbm(n.x * 1.7 + seed, n.y * 1.7, n.z * 1.7 - seed); p.multiplyScalar(k); }));
}
/** The same boulder, worn round: for the weights, which have been rolled since the world began. Unit size, pitted, its skin from `WEIGHT`. */
export function worn(detail: number, seed: number, rough = 0.2): BufferGeometry {
  const raw = new IcosahedronGeometry(1, detail); raw.deleteAttribute('uv'); raw.deleteAttribute('normal'); const g = warp(mergeVertices(raw, 1e-4), p => { const n = p.clone().normalize(), f = fbm(n.x * 1.7 + seed, n.y * 1.7, n.z * 1.7 - seed), pit = Math.max(0, fbm(n.x * 5 - seed, n.y * 5, n.z * 5) - 0.12); p.multiplyScalar(1 + rough * f - 0.09 * pit); });
  g.computeVertexNormals(); const out = g.toNonIndexed(); out.setAttribute('uv', new Float32BufferAttribute(new Float32Array(out.getAttribute('position').count * 2), 2)); return out;
}
export function strip(rows: Vector3[][]): BufferGeometry {
  const pos: number[] = [], uv: number[] = [];
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) { const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], d = rows[i + 1][j + 1]; for (const q of [a, c, b, b, c, d]) { pos.push(q.x, q.y, q.z); uv.push(0, 0); } }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
const mats = new Map<string, MeshStandardNodeMaterial>();
export function mat(key: string, make: () => MeshStandardNodeMaterial) { let m = mats.get(key); if (!m) mats.set(key, m = make()); return m; }
/** Struck gold, worn. There is no sky to reflect down here, so it carries a little light of its own. */
export const GOLD = () => mat('gold', () => new MeshStandardNodeMaterial({ color: 0xc9913a, roughness: 0.34, metalness: 0.6, emissive: 0x2a1804, emissiveIntensity: 0.5 }));
type N = any; const { cross, dFdx, dFdy, dot, mix, normalGeometry, normalView, positionGeometry, positionView, sign, smoothstep, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>;
/** Scanned rock that turns with the thing it is on. `size`: how many metres one unit of the shape stands for. */
export const WEIGHT = (size: number) => mat(`weight${size}`, () => {
  const m = new MeshStandardNodeMaterial({ metalness: 0.12 }), p = positionGeometry.mul(size), k = normalGeometry.abs().pow(4), q = readScan('rock', p, k.div(k.x.add(k.y).add(k.z).max(1e-4)), mx_noise_float(p.mul(0.19)).mul(0.5).add(0.5)), lum = dot(q.c, vec3(0.3, 0.59, 0.11));
  // Gold leaf, where hands and chests have not yet worn it away.
  const leaf = smoothstep(0.12, 0.34, mx_noise_float(p.mul(0.55).add(4)).add(lum.mul(0.16)).sub(0.1)); m.colorNode = mix(vec3(0.115, 0.088, 0.062).mul(mix(q.c, vec3(lum), 0.5)), vec3(0.30, 0.185, 0.062).mul(lum.mul(0.5).add(0.5)), leaf); m.roughnessNode = mix(q.r, q.r.mul(0.6), leaf); m.metalnessNode = leaf.mul(0.4).add(0.05);
  // The slope is known in the shape's own space, so it is read off the screen, where the shape is already turned.
  const x = dFdx(positionView), y = dFdy(positionView), n = normalView, a = cross(y, n), b = cross(n, x), det = dot(x, a); m.normalNode = n.mul(det.abs()).sub(a.mul(dot(q.g, dFdx(p))).add(b.mul(dot(q.g, dFdy(p)))).mul(sign(det)).mul(1.1)).normalize(); return m;
});
export const CLOTH = () => mat('cloth', () => new MeshStandardNodeMaterial({ color: 0x6a4312, roughness: 0.95, side: 2 }));
/** One coin, 9 cm across: larger than any mint made them, so that they still read from a leap away. */
export const coin = () => join([put(new CylinderGeometry(0.045, 0.045, 0.009, 9, 1, true), 0, 0, 0), put(new CircleGeometry(0.045, 9), 0, 0.0045, 0, 0, -Math.PI / 2)]);
/** Many small things in patches of ground, so that only the patches near the player are drawn. Turn it by `userData.tick`. */
export function scatter(g: BufferGeometry, m: MeshStandardNodeMaterial, at: Matrix4[], reach: number, shadow = 0): Group {
  const root = new Group(), cells = new Map<string, Matrix4[]>(), size = 26; for (const t of at) { const k = `${Math.floor(t.elements[12] / size)},${Math.floor(t.elements[14] / size)}`; const l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]); }
  const all = [...cells.values()].map(l => { const o = new InstancedMesh(g, m, l.length), c = new Vector3(); l.forEach((t, i) => { o.setMatrixAt(i, t); c.x += t.elements[12] / l.length; c.y += t.elements[13] / l.length; c.z += t.elements[14] / l.length; }); o.computeBoundingSphere(); o.receiveShadow = true; root.add(o); return { o, c }; });
  const tick: Tick = (_t, _dt, sim) => { const p = sim.player.p; for (const { o, c } of all) { const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z); o.visible = d < reach; o.castShadow = d < shadow; } }; root.userData.tick = tick; return root;
}
