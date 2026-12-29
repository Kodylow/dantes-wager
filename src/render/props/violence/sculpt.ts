import { BufferGeometry, Color, Float32BufferAttribute } from 'three/webgpu';
/** Modelling with distance fields: describe a body as soft-joined lumps and get back one continuous skin, with no seams between parts. */
export type Vec = [number, number, number];
export interface Lump { d(x: number, y: number, z: number): number; k: number; cut?: boolean; lo: Vec; hi: Vec }
const cl = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x;
const box = (a: Vec, b: Vec, r: number): { lo: Vec; hi: Vec } => ({ lo: [0, 1, 2].map(i => Math.min(a[i], b[i]) - r) as Vec, hi: [0, 1, 2].map(i => Math.max(a[i], b[i]) + r) as Vec });
/** A limb from a to b, thick ra at one end and rb at the other. */
export const limb = (a: Vec, b: Vec, ra: number, rb = ra, k = 0.08): Lump => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l = bx * bx + by * by + bz * bz || 1e-9;
  return { ...box(a, b, Math.max(ra, rb)), k, d: (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], u = cl((px * bx + py * by + pz * bz) / l); return Math.hypot(px - bx * u, py - by * u, pz - bz * u) - (ra + (rb - ra) * u); } };
};
export const egg = (c: Vec, r: Vec, k = 0.08): Lump => { const m = Math.min(...r); return { lo: [c[0] - r[0], c[1] - r[1], c[2] - r[2]], hi: [c[0] + r[0], c[1] + r[1], c[2] + r[2]], k, d: (x, y, z) => (Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]) - 1) * m }; };
export const block = (c: Vec, h: Vec, round = 0.1, k = 0.05, yaw = 0): Lump => {
  const co = Math.cos(yaw), si = Math.sin(yaw), R = Math.hypot(h[0], h[2]);
  return { lo: [c[0] - R, c[1] - h[1], c[2] - R], hi: [c[0] + R, c[1] + h[1], c[2] + R], k, d: (x, y, z) => { const X = x - c[0], Z = z - c[2], q = Math.abs(X * co - Z * si) - h[0] + round, w = Math.abs(y - c[1]) - h[1] + round, e = Math.abs(X * si + Z * co) - h[2] + round; return Math.hypot(Math.max(q, 0), Math.max(w, 0), Math.max(e, 0)) + Math.min(0, Math.max(q, w, e)) - round; } };
};
/** Chain of limbs through points: spines, tails, folds of cloth. */
export const chain = (p: Vec[], r: number[], k = 0.08): Lump[] => p.slice(1).map((b, i) => limb(p[i], b, r[i], r[i + 1], k));
export const cut = (l: Lump, k = 0.04): Lump => ({ ...l, cut: true, k });
export const mirror = (ls: Lump[]): Lump[] => [...ls, ...ls.map(l => ({ ...l, d: (x: number, y: number, z: number) => l.d(-x, y, z), lo: [-l.hi[0], l.lo[1], l.lo[2]] as Vec, hi: [-l.lo[0], l.hi[1], l.hi[2]] as Vec }))];

export function sculpt(lumps: Lump[], cell: number, paint?: (x: number, y: number, z: number, ny: number) => Color): BufferGeometry {
  const f = (x: number, y: number, z: number) => {
    let d = 1e3;
    for (const l of lumps) { const e = l.d(x, y, z), k = l.k; if (l.cut) { const h = cl(0.5 - 0.5 * (d + e) / k); d = d + (-e - d) * h + k * h * (1 - h); } else { const h = cl(0.5 + 0.5 * (e - d) / k); d = d + (e - d) * (1 - (1 - h)) - k * h * (1 - h); if (h <= 0) d = Math.min(d, e + 0); } }
    return d;
  };
  const lo = [0, 1, 2].map(i => Math.min(...lumps.filter(l => !l.cut).map(l => l.lo[i])) - cell * 2), hi = [0, 1, 2].map(i => Math.max(...lumps.filter(l => !l.cut).map(l => l.hi[i])) + cell * 2);
  const B = 4, n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell / B) * B + 1), at = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k), v = new Float32Array(n[0] * n[1] * n[2]).fill(1);
  // Only refine blocks the surface can pass through.
  const half = cell * B / 2, reach = half * 1.75 + cell;
  for (let k = 0; k < n[2]; k += B) for (let j = 0; j < n[1]; j += B) for (let i = 0; i < n[0]; i += B) {
    const c = f(lo[0] + i * cell + half, lo[1] + j * cell + half, lo[2] + k * cell + half), near = Math.abs(c) < reach * 1.6;
    for (let c2 = k; c2 < Math.min(k + B, n[2]); c2++) for (let b = j; b < Math.min(j + B, n[1]); b++) for (let a = i; a < Math.min(i + B, n[0]); a++) v[at(a, b, c2)] = near ? f(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c2 * cell) : c;
  }
  const id = new Int32Array(v.length).fill(-1), pos: number[] = [], idx: number[] = [];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let m = 0; const s = C.map(([a, b, c], q) => { const w = v[at(i + a, j + b, k + c)]; if (w < 0) m |= 1 << q; return w; }); if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, t = 0; for (const [a, b] of E) if ((s[a] < 0) !== (s[b] < 0)) { const u = s[a] / (s[a] - s[b]); x += C[a][0] + (C[b][0] - C[a][0]) * u; y += C[a][1] + (C[b][1] - C[a][1]) * u; z += C[a][2] + (C[b][2] - C[a][2]) * u; t++; }
    id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / t) * cell, lo[1] + (j + y / t) * cell, lo[2] + (k + z / t) * cell);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = v[at(i, j, k)] < 0, quad = (p: number, q: number, r: number, s: number, flip: boolean) => { if (p < 0 || q < 0 || r < 0 || s < 0) return; flip ? idx.push(p, r, q, p, s, r) : idx.push(p, q, r, p, r, s); };
    if (a !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !a);
    if (a !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !a);
    if (a !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !a);
  }
  const nor: number[] = [], col: number[] = [], e = cell * 0.5;
  for (let i = 0; i < pos.length; i += 3) { const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; nor.push(a / l, b / l, c / l); if (paint) { const q = paint(x, y, z, b / l); col.push(q.r, q.g, q.b); } else col.push(1, 1, 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
