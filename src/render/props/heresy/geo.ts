import { BufferAttribute, BufferGeometry, IcosahedronGeometry, Matrix4, Mesh, type Material, type Object3D } from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import type { Kind } from './matter.ts';
import { UNSEEN } from '../../arena/place.ts';
const perlin = new ImprovedNoise();
export const noise = (x: number, y: number, z: number) => perlin.noise(x, y, z);

const make = (pos: number[], idx: number[], nor?: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); if (nor) g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); else g.computeVertexNormals(); return g; };

/** A cut block with worn, rounded arrises (44 triangles). Centred; `c` is the chamfer. */
export function block(w: number, h: number, d: number, c = 0.05): BufferGeometry {
  c = Math.min(c, w / 3, h / 3, d / 3); const pos: number[] = [], nor: number[] = [], idx: number[] = [], H = [w / 2, h / 2, d / 2], id = (x: number, y: number, z: number, a: number) => ((x > 0 ? 4 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 1 : 0)) * 3 + a;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let a = 0; a < 3; a++) { const s = [x, y, z]; for (let i = 0; i < 3; i++) { pos.push(s[i] * (H[i] - (i === a ? 0 : c))); nor.push(i === a ? s[i] : 0); } }
  const P = (i: number) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  const tri = (a: number, b: number, e: number) => { const A = P(a), B = P(b), C = P(e), u = B.map((v, i) => v - A[i]), v = C.map((q, i) => q - A[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * (A[0] + B[0] + C[0]) + n[1] * (A[1] + B[1] + C[1]) + n[2] * (A[2] + B[2] + C[2]) < 0) idx.push(a, e, b); else idx.push(a, b, e); };
  const quad = (a: number, b: number, e: number, f: number) => { tri(a, b, e); tri(a, e, f); }, S = [-1, 1];
  for (const s of S) { quad(id(s, -1, -1, 0), id(s, 1, -1, 0), id(s, 1, 1, 0), id(s, -1, 1, 0)); quad(id(-1, s, -1, 1), id(1, s, -1, 1), id(1, s, 1, 1), id(-1, s, 1, 1)); quad(id(-1, -1, s, 2), id(1, -1, s, 2), id(1, 1, s, 2), id(-1, 1, s, 2)); }
  for (const s of S) for (const t of S) { quad(id(-1, s, t, 1), id(1, s, t, 1), id(1, s, t, 2), id(-1, s, t, 2)); quad(id(s, -1, t, 0), id(s, 1, t, 0), id(s, 1, t, 2), id(s, -1, t, 2)); quad(id(s, t, -1, 0), id(s, t, 1, 0), id(s, t, 1, 1), id(s, t, -1, 1)); for (const r of S) tri(id(s, t, r, 0), id(s, t, r, 1), id(s, t, r, 2)); }
  return make(pos, idx, nor);
}
/** One stone of a laid face: middle along the wall, middle in height, its size, and how far it stands out of the wall. */
export interface Laid { at: number; y: number; w: number; h: number; out: number }
/** Stones laid in a wall that faces +Z, each a worn cushion of its own with its corners knocked out of true (10 triangles). Only what is seen: they are set into a core behind. */
export function laid(stones: Laid[], r: () => number, deep = 0.3): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const q of stones) {
    const o = pos.length / 3, c = Math.min(0.055, q.w * 0.2, q.h * 0.2), tx = (r() - 0.5) * 0.07, ty = (r() - 0.5) * 0.07;
    for (const front of [1, 0]) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const j = () => (r() - 0.5) * 0.05, k = front ? c + 0.02 * r() : 0; pos.push(q.at + sx * (q.w / 2 - k) + (front ? j() : 0), q.y + sy * (q.h / 2 - k) + (front ? j() : 0), front ? q.out + (sx * tx + sy * ty) : q.out - c * 1.3 - 0.02);
      const n = front ? [sx * 0.22 - tx, sy * 0.22 - ty, 1] : [sx * 0.8, sy * 0.8, 0.35], l = Math.hypot(...n); nor.push(n[0] / l, n[1] / l, n[2] / l);
    }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3); for (let e = 0; e < 4; e++) { const a = o + e, b = o + (e + 1) % 4; idx.push(a + 4, b + 4, b, a + 4, b, a); }
    // A stone that stands proud shows its sides as well.
    if (q.out > 0.06) { const e0 = pos.length / 3; for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, n = [[0, -1], [1, 0], [0, 1], [-1, 0]][e]; for (const [v, z] of [[e, 0], [f, 0], [f, 1], [e, 1]]) { const i = (o + 4 + v) * 3; pos.push(pos[i], pos[i + 1], z ? q.out - deep : pos[i + 2]); nor.push(n[0], n[1], 0); } const b = e0 + e * 4; idx.push(b, b + 2, b + 1, b, b + 3, b + 2); } }
  }
  return make(pos, idx, nor);
}
export interface Ring { y: number; rx: number; rz: number; x?: number; z?: number; sq?: number }
/** Cloth or flesh as a stack of soft-cornered rings. `fold(a, u)` pushes the surface out along its radius. */
export function loft(rings: Ring[], seg = 48, sub = 5, fold: (a: number, u: number) => number = () => 0, cap = true): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], rows: Ring[] = [], cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sub; k++) { const R = (j: number) => rings[Math.max(0, Math.min(rings.length - 1, j))], t = k / sub, f = (n: (r: Ring) => number) => cr(n(R(i - 1)), n(R(i)), n(R(i + 1)), n(R(i + 2)), t); rows.push({ y: f(r => r.y), rx: f(r => r.rx), rz: f(r => r.rz), x: f(r => r.x ?? 0), z: f(r => r.z ?? 0), sq: f(r => r.sq ?? 2) }); }
  rows.push(rings[rings.length - 1]);
  rows.forEach((r, j) => { for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / (r.sq ?? 2), k = 1 + fold(a, j / (rows.length - 1)); pos.push((r.x ?? 0) + Math.sign(c) * Math.abs(c) ** e * r.rx * k, r.y, (r.z ?? 0) + Math.sign(s) * Math.abs(s) ** e * r.rz * k); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  if (cap) { const r = rows[rows.length - 1], n = pos.length / 3, o = (rows.length - 1) * seg; pos.push(r.x ?? 0, r.y, r.z ?? 0); for (let i = 0; i < seg; i++) idx.push(o + i, n, o + (i + 1) % seg); }
  return make(pos, idx);
}
/** A sleeve: a loft along a curve given as points with radii. */
export function tube(pts: [number, number, number, number][], seg = 28, sub = 7, fold: (a: number, u: number) => number = () => 0): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], N = (pts.length - 1) * sub, cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const at = (u: number) => { const f = Math.min(u * (pts.length - 1), pts.length - 1 - 1e-6), i = Math.floor(f), P = (j: number) => pts[Math.max(0, Math.min(pts.length - 1, j))]; return [0, 1, 2, 3].map(k => cr(P(i - 1)[k], P(i)[k], P(i + 1)[k], P(i + 2)[k], f - i)); };
  for (let j = 0; j <= N; j++) {
    const u = j / N, p = at(u), q = at(Math.min(1, u + 0.01)), o = at(Math.max(0, u - 0.01)); let t = [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; const l = Math.hypot(...t); t = t.map(x => x / l);
    const up = [0, 0, 1], n = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]], m = Math.hypot(...n) || 1, A = n.map(x => x / m), B = [t[1] * A[2] - t[2] * A[1], t[2] * A[0] - t[0] * A[2], t[0] * A[1] - t[1] * A[0]];
    for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, r = p[3] * (1 + fold(a, u)); for (let k = 0; k < 3; k++) pos.push(p[k] + (A[k] * Math.cos(a) + B[k] * Math.sin(a)) * r); }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; idx.push(a, b, a + seg, b, b + seg, a + seg); }
  return make(pos, idx);
}
/** A broken boulder: facets kept hard. */
export function boulder(r: number, seed: number, detail = 3): BufferGeometry {
  const g = mergeVertices(new IcosahedronGeometry(r, detail).deleteAttribute('uv').deleteAttribute('normal')), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + noise(x * 1.1 + seed, y * 1.1, z * 1.1) * 0.55 + Math.round(noise(x * 2.6, y * 2.6 + seed, z * 2.6) * 5) / 5 * 0.22; p.setXYZ(i, x * r * k, y * r * k * 0.9, z * r * k); }
  g.computeVertexNormals(); return g;
}
/** A cliff with a dead-flat top (the player stands on it) and torn sides that bulge outward below the lip. */
export function cliff(w: number, h: number, d: number, seed: number, topped = true): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], N = 4 * Math.ceil((w + d) / 3), rows = Math.ceil(h / 1.1);
  for (let j = 0; j <= rows; j++) for (let i = 0; i < N; i++) {
    const s = i / N * 4, e = Math.floor(s), t = (s - e) * 2 - 1, x = [t, 1, -t, -1][e] * w / 2, z = [-1, t, 1, -t][e] * d / 2, y = -j / rows * h, nx = [0, 1, 0, -1][e], nz = [-1, 0, 1, 0][e], k = Math.min(1, j / 2) * (0.35 + Math.max(-0.3, noise(x * 0.35 + seed, y * 0.3, z * 0.35)) * 2.4 + Math.abs(noise(x * 1.1, y * 0.25 + seed, z * 1.1)) * 1.1);
    pos.push(x + nx * k, y, z + nz * k);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); }
  const side = make(pos, idx).toNonIndexed(); side.computeVertexNormals(); side.setIndex([...Array(side.getAttribute('position').count).keys()]);
  if (!topped) return side; const top = block(w, 0.02, d, 0.001).translate(0, -0.01, 0); return mergeGeometries([side, top]);
}
/** Collects parts, then merges them by material and by stretch of the level, so culling still works. */
export class Bag {
  private parts = new Map<string, { m: Material; g: BufferGeometry[]; cast: boolean }>();
  add(m: Material, g: BufferGeometry, x = 0, y = 0, z = 0, ry = 0, cast = true, chunk = `${Math.round(x / 130)},${Math.round(z / 125)}`) { const k = `${m.uuid}|${cast}|${chunk}`; let e = this.parts.get(k); if (!e) this.parts.set(k, e = { m, g: [], cast }); g.applyMatrix4(new Matrix4().makeRotationY(ry).setPosition(x, y, z)); e.g.push(g); return this; }
  into(o: Object3D) { for (const { m, g, cast } of this.parts.values()) { const q = new Mesh(mergeGeometries(g), m); q.castShadow = cast; q.receiveShadow = true; o.add(q); } return o; }
  /** The same in far fewer drawings, for a whole city: kinds of stone that share their scans are drawn as one, and one plain form throws all the shadows of a stretch. */
  fuse<T extends Object3D>(o: T, kinds: Map<Material, Kind>, ghost: Material): T {
    const seen = new Map<string, { m: Material; g: BufferGeometry[] }>(), shade = new Map<string, BufferGeometry[]>();
    for (const [key, { m, g, cast }] of this.parts) { const [, , chunk] = key.split('|'), k = kinds.get(m), as = k?.as ?? m, id = `${as.uuid}|${k?.wide ? 'all' : chunk}`; let e = seen.get(id); if (!e) seen.set(id, e = { m: as, g: [] });
      for (const q of g) {
        if (cast) { const c = new BufferGeometry(); c.setAttribute('position', q.getAttribute('position')); c.setIndex(q.index); let l = shade.get(chunk); if (!l) shade.set(chunk, l = []); l.push(c); }
        if (k) { const n = q.getAttribute('position').count, tint = new Float32Array(n * 3), stuff = new Float32Array(n * 2); for (let i = 0; i < n; i++) { tint.set(k.tint, i * 3); stuff.set(k.stuff, i * 2); } q.setAttribute('tTint', new BufferAttribute(tint, 3)); q.setAttribute('tStuff', new BufferAttribute(stuff, 2)); } e.g.push(q);
      } }
    for (const { m, g } of seen.values()) { const q = new Mesh(mergeGeometries(g), m); q.receiveShadow = true; o.add(q); }
    for (const g of shade.values()) { const q = new Mesh(mergeGeometries(g), ghost); q.castShadow = true; q.layers.set(UNSEEN); o.add(q); } return o;
  }
}
