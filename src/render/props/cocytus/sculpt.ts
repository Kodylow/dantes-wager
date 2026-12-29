import { BufferAttribute, BufferGeometry } from 'three/webgpu';
/** A small sculpting kit: describe a body as blended distance fields, then skin it with surface nets.
 *  It gives muscle and stone one continuous surface, which stacked capsules never do. */
export type Field = (x: number, y: number, z: number) => number;
type P3 = [number, number, number];
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Capsule whose radius runs from ra to rb. */
export const limb = (a: P3, b: P3, ra: number, rb = ra): Field => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = dx * dx + dy * dy + dz * dz || 1; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / l)); return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t); }; };
export const egg = (c: P3, r: P3): Field => { const m = Math.min(...r); return (x, y, z) => { const k = Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]); return (k - 1) * (k > 1 ? m + (k - 1) * m * 0.3 : m); }; };
export const block = (c: P3, h: P3, r: number): Field => (x, y, z) => { const qx = Math.abs(x - c[0]) - h[0] + r, qy = Math.abs(y - c[1]) - h[1] + r, qz = Math.abs(z - c[2]) - h[2] + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
export interface Part { f: Field; k: number; cut?: boolean }
export const add = (f: Field, k = 0.6): Part => ({ f, k }), cut = (f: Field, k = 0.3): Part => ({ f, k, cut: true });
export const join = (parts: Part[]): Field => (x, y, z) => { let d = 1e3; for (const p of parts) { const v = p.f(x, y, z); d = p.cut ? -smin(-d, v, p.k) : smin(d, v, p.k); } return d; };

const hash = (x: number, y: number, z: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483629); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Value noise, -1..1. */
export const noise = (x: number, y: number, z: number) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const l = (a: number, b: number, t: number) => a + (b - a) * t; return 2 * l(l(l(hash(i, j, k), hash(i + 1, j, k), u), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w) - 1; };
export const fbm = (x: number, y: number, z: number, o = 3) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s; };

/** Surface nets over [lo, hi] at `cell` metres. Vertex colour holds baked occlusion, sampled from the same field. */
export function skinField(f: Field, lo: P3, hi: P3, cell: number, ao = cell * 4): BufferGeometry {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = n, g = new Float32Array(nx * ny * nz), at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[at(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const pos: number[] = [], idx: number[] = [], ids = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const edge = (a: number, b: number, c0: P3, c1: P3) => { const A = g[a], B = g[b]; if (A < 0 === B < 0) return; const t = A / (A - B); sx += c0[0] + (c1[0] - c0[0]) * t; sy += c0[1] + (c1[1] - c0[1]) * t; sz += c0[2] + (c1[2] - c0[2]) * t; c++; };
    for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) { edge(at(i, j + u, k + v), at(i + 1, j + u, k + v), [0, u, v], [1, u, v]); edge(at(i + u, j, k + v), at(i + u, j + 1, k + v), [u, 0, v], [u, 1, v]); edge(at(i + u, j + v, k), at(i + u, j + v, k + 1), [u, v, 0], [u, v, 1]); }
    if (!c) continue; ids[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + sx / c) * cell, lo[1] + (j + sy / c) * cell, lo[2] + (k + sz / c) * cell);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[at(i, j, k)] < 0;
    if (s !== g[at(i + 1, j, k)] < 0) quad(ids[at(i, j - 1, k - 1)], ids[at(i, j, k - 1)], ids[at(i, j, k)], ids[at(i, j - 1, k)], !s);
    if (s !== g[at(i, j + 1, k)] < 0) quad(ids[at(i - 1, j, k - 1)], ids[at(i - 1, j, k)], ids[at(i, j, k)], ids[at(i, j, k - 1)], !s);
    if (s !== g[at(i, j, k + 1)] < 0) quad(ids[at(i - 1, j - 1, k)], ids[at(i, j - 1, k)], ids[at(i, j, k)], ids[at(i - 1, j, k)], !s);
  }
  const m = pos.length / 3, nor = new Float32Array(m * 3), col = new Float32Array(m * 3), e = cell * 0.6;
  for (let i = 0; i < m; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    nor.set([a, b, c], i * 3); let o = 0; for (const d of [ao * 0.35, ao]) o += Math.max(0, Math.min(1, f(x + a * d, y + b * d, z + c * d) / d)); const t = 0.25 + 0.75 * (o / 2); col.set([t, t, t], i * 3);
  }
  const G = new BufferGeometry(); G.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); G.setAttribute('normal', new BufferAttribute(nor, 3)); G.setAttribute('color', new BufferAttribute(col, 3)); G.setIndex(idx); return G;
}
