import { BoxGeometry, CircleGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import type { Tick } from '../types.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
/** A soul leaning its chest into a weight, facing +x. Six tapered limbs, cheap enough to draw by the thousand. */
export function pusher(lean: number): BufferGeometry {
  const c = (r0: number, r1: number, l: number, x: number, y: number, z: number, rz: number, sz = 1) => put(new CylinderGeometry(r1, r0, l, 5, 1, true), x, y, z, 0, 0, rz, 1, 1, sz);
  return join([c(0.15, 0.23, 0.72, 0.1, 1.08, 0, -lean, 1.25), put(new IcosahedronGeometry(0.15, 0), 0.52, 1.5, 0), c(0.07, 0.055, 0.66, 0.6, 1.3, 0.23, -1.5), c(0.07, 0.055, 0.66, 0.57, 1.18, -0.23, -1.35), c(0.06, 0.12, 0.95, -0.24, 0.42, 0.12, -0.55), c(0.06, 0.12, 0.85, 0.08, 0.42, -0.13, 0.25)]);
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
export const PALE = () => mat('pale', () => new MeshStandardNodeMaterial({ color: 0x8d8478, roughness: 1 }));
/** One coin, 9 cm across: larger than any mint made them, so that they still read from a leap away. */
export const coin = () => join([put(new CylinderGeometry(0.045, 0.045, 0.009, 9, 1, true), 0, 0, 0), put(new CircleGeometry(0.045, 9), 0, 0.0045, 0, 0, -Math.PI / 2)]);
/** Many small things in patches of ground, so that only the patches near the player are drawn. Turn it by `userData.tick`. */
export function scatter(g: BufferGeometry, m: MeshStandardNodeMaterial, at: Matrix4[], reach: number, shadow = 0): Group {
  const root = new Group(), cells = new Map<string, Matrix4[]>(), size = 26; for (const t of at) { const k = `${Math.floor(t.elements[12] / size)},${Math.floor(t.elements[14] / size)}`; const l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]); }
  const all = [...cells.values()].map(l => { const o = new InstancedMesh(g, m, l.length), c = new Vector3(); l.forEach((t, i) => { o.setMatrixAt(i, t); c.x += t.elements[12] / l.length; c.y += t.elements[13] / l.length; c.z += t.elements[14] / l.length; }); o.computeBoundingSphere(); o.receiveShadow = true; root.add(o); return { o, c }; });
  const tick: Tick = (_t, _dt, sim) => { const p = sim.player.p; for (const { o, c } of all) { const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z); o.visible = d < reach; o.castShadow = d < shadow; } }; root.userData.tick = tick; return root;
}
