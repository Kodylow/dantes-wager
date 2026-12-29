import { BufferAttribute, BufferGeometry } from 'three/webgpu';
/** Small geometry kit for this level: a flat-shaded triangle soup with a per-face tint, and a mesher for soft bodies. */
export type P3 = readonly [number, number, number];
export const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Soup {
  /** Where the plain blocks behind coursed stone go. They cast its shadow, so the thousands of stones in front need not. */
  core?: Soup;
  private p: number[] = []; private n: number[] = []; private c: number[] = [];
  tri(a: P3, b: P3, c: P3, tint = 1) { const n = unit(cross(sub(b, a), sub(c, a))); this.p.push(...a, ...b, ...c); this.n.push(...n, ...n, ...n); this.c.push(tint, tint, tint); }
  quad(a: P3, b: P3, c: P3, d: P3, tint = 1) { this.tri(a, b, c, tint); this.tri(a, c, d, tint); }
  /** A quad with a normal at each corner, for things turned or bent. */
  smooth(v: [P3, P3, P3, P3], m: [P3, P3, P3, P3], tint = 1) { for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...v[i]); this.n.push(...m[i]); this.c.push(tint); } }
  /** A dressed stone seen from its face: flat front, bevelled edges, no back. u × v = n. */
  stone(o: P3, u: P3, v: P3, n: P3, hu: number, hv: number, out: number, bevel: number, tint: number, lean = 0) {
    const at = (x: number, y: number, z: number): P3 => add(add(add(o, u, x), v, y), n, z), iu = hu - bevel, iv = hv - bevel, f = out, k = -0.06;
    const A = at(-iu, -iv, f + lean), B = at(iu, -iv, f - lean), C = at(iu, iv, f - lean), E = at(-iu, iv, f + lean), a = at(-hu, -hv, k), b = at(hu, -hv, k), c = at(hu, hv, k), e = at(-hu, hv, k);
    this.quad(A, B, C, E, tint); this.quad(a, b, B, A, tint * 0.8); this.quad(b, c, C, B, tint * 0.9); this.quad(c, e, E, C, tint); this.quad(e, a, A, E, tint * 0.9);
  }
  box(c: P3, hx: number, hy: number, hz: number, yaw = 0, tint = 1) {
    const s = Math.sin(yaw), k = Math.cos(yaw), q = (x: number, y: number, z: number): P3 => [c[0] + x * k + z * s, c[1] + y, c[2] - x * s + z * k], X = hx, Y = hy, Z = hz;
    this.quad(q(-X, -Y, Z), q(X, -Y, Z), q(X, Y, Z), q(-X, Y, Z), tint); this.quad(q(X, -Y, -Z), q(-X, -Y, -Z), q(-X, Y, -Z), q(X, Y, -Z), tint);
    this.quad(q(X, -Y, Z), q(X, -Y, -Z), q(X, Y, -Z), q(X, Y, Z), tint); this.quad(q(-X, -Y, -Z), q(-X, -Y, Z), q(-X, Y, Z), q(-X, Y, -Z), tint);
    this.quad(q(-X, Y, Z), q(X, Y, Z), q(X, Y, -Z), q(-X, Y, -Z), tint); this.quad(q(-X, -Y, -Z), q(X, -Y, -Z), q(X, -Y, Z), q(-X, -Y, Z), tint);
  }
  /** Tapered tube through points: bones, roots, chains, columns. */
  tube(pts: P3[], rad: (t: number) => number, sides = 7, tint = 1, cap = true) {
    let up: P3 = [0.31, 0.2, 0.93]; const rings: P3[][] = [];
    pts.forEach((p, i) => {
      const d = unit(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), r = rad(i / (pts.length - 1)); let x = cross(up, d); if (Math.hypot(...x) < 0.05) x = cross([1, 0, 0], d); x = unit(x); const y = cross(d, x); up = y;
      rings.push(Array.from({ length: sides }, (_, k) => { const a = k / sides * Math.PI * 2; return add(add(p, x, Math.cos(a) * r), y, Math.sin(a) * r); }));
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) { const j = (k + 1) % sides; const o = (h: number, q: number): P3 => unit(sub(rings[h][q], pts[h])), flat = rad(0) < 1e-6; if (flat) this.quad(rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k], tint); else this.smooth([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]], [o(i, k), o(i, j), o(i + 1, j), o(i + 1, k)], tint); }
    if (cap) for (const [ring, c, s] of [[rings[0], pts[0], -1], [rings[rings.length - 1], pts[pts.length - 1], 1]] as const) for (let k = 0; k < sides; k++) { const j = (k + 1) % sides; if (s > 0) this.tri(ring[k], ring[j], c, tint); else this.tri(ring[j], ring[k], c, tint); }
  }
  /** Solid of revolution about an axis through `o`: jugs, cups, platters. */
  lathe(o: P3, axis: P3, prof: [number, number][], sides: number, tint = 1, from = 0, to = 1) {
    const d = unit(axis), x = unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), y = cross(d, x);
    const at = (r: number, h: number, k: number): P3 => { const a = (from + (to - from) * k / sides) * Math.PI * 2; return add(add(add(o, d, h), x, Math.cos(a) * r), y, Math.sin(a) * r); };
    // Round about its axis, and round along it wherever the outline turns gently; sharp turns stay sharp.
    const seg = prof.slice(1).map(([r1, h1], i) => { const [r0, h0] = prof[i], l = Math.hypot(r1 - r0, h1 - h0) || 1; return [(h1 - h0) / l, (r0 - r1) / l]; }), soft = (i: number, j: number) => { const a = seg[i], b = seg[j]; if (!b || a[0] * b[0] + a[1] * b[1] < 0.6) return a; const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
    const norm = (n: number[], k: number): P3 => { const a = (from + (to - from) * k / sides) * Math.PI * 2; return unit(add(add(add([0, 0, 0], d, n[1]), x, Math.cos(a) * n[0]), y, Math.sin(a) * n[0])); };
    for (let i = 0; i + 1 < prof.length; i++) for (let k = 0; k < sides; k++) { const a = soft(i, i - 1), b = soft(i, i + 1); this.smooth([at(...prof[i], k), at(...prof[i], k + 1), at(...prof[i + 1], k + 1), at(...prof[i + 1], k)], [norm(a, k), norm(a, k + 1), norm(b, k + 1), norm(b, k)], tint); }
  }
  get empty() { return !this.p.length; }
  geometry() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('tint', new BufferAttribute(new Float32Array(this.c), 1)); return g; }
}

const hash = (x: number, y: number, z: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1640531535); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Value noise, 0..1. */
export function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), m = (a: number, b: number, t: number) => a + (b - a) * t;
  const e = (i: number, j: number, k: number) => hash(X + i, Y + j, Z + k);
  return m(m(m(e(0, 0, 0), e(1, 0, 0), u), m(e(0, 1, 0), e(1, 1, 0), u), v), m(m(e(0, 0, 1), e(1, 0, 1), u), m(e(0, 1, 1), e(1, 1, 1), u), v), w);
}
export const fbm = (x: number, y: number, z: number) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15;

/** Capsule with two radii: distance from p. */
export const limb = (p: P3, a: P3, b: P3, ra: number, rb: number) => { const d = sub(b, a), q = sub(p, a), t = Math.max(0, Math.min(1, (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1))); return Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - (ra + (rb - ra) * t); };
export const melt = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** Naive surface nets: turns a distance function into a smooth mesh. */
export function skinOf(f: (p: P3) => number, lo: P3, hi: P3, cell: number): BufferGeometry {
  const N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = N, id = (i: number, j: number, k: number) => i + nx * (j + ny * k), val = new Float32Array(nx * ny * nz), vert = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = f([lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell]);
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let x = 0, y = 0, z = 0, n = 0; const v = C.map(c => val[id(i + c[0], j + c[1], k + c[2])]);
    for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; n++; }
    if (!n) continue; vert[id(i, j, k)] = pos.length / 3; const p: P3 = [lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell], h = cell * 0.5;
    pos.push(...p); nor.push(...unit([f([p[0] + h, p[1], p[2]]) - f([p[0] - h, p[1], p[2]]), f([p[0], p[1] + h, p[2]]) - f([p[0], p[1] - h, p[2]]), f([p[0], p[1], p[2] + h]) - f([p[0], p[1], p[2] - h])]));
  }
  const q = (a: number, b: number, c: number, d: number, flip: boolean) => { if (Math.min(a, b, c, d) < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = val[id(i, j, k)] < 0;
    if (a !== val[id(i + 1, j, k)] < 0) q(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !a);
    if (a !== val[id(i, j + 1, k)] < 0) q(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !a);
    if (a !== val[id(i, j, k + 1)] < 0) q(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !a);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('tint', new BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1)); g.setIndex(idx); return g;
}
