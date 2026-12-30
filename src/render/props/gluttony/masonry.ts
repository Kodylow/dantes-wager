import type { Solid } from '../../../sim/types.ts';
import { G } from '../../../levels/gluttony/plan.ts';
import { add, fbm, noise, Soup, type P3 } from './mesh.ts';

type Rand = () => number;
/** Lowest height worth drawing at this z: what lies under the mire is never seen. */
export const floorAt = (z: number) => z > G.field.near ? -2 : z > G.nave.z + 31 ? -0.1 : z > G.shades.near ? G.nave.y - 0.1 : z > G.shades.far ? G.shades.y - 0.1 : -Infinity;
interface Frame { o: P3; u: P3; v: P3; n: P3; w: number }
export const sides = (s: Solid): Frame[] => {
  const c = Math.cos(s.yaw), k = Math.sin(s.yaw), X: P3 = [c, 0, -k], Z: P3 = [k, 0, c], neg = (a: P3): P3 => [-a[0], -a[1], -a[2]], m: P3 = [s.c.x, 0, s.c.z], up: P3 = [0, 1, 0];
  return [{ o: add(m, Z, s.h.z), u: X, v: up, n: Z, w: s.h.x }, { o: add(m, Z, -s.h.z), u: neg(X), v: up, n: neg(Z), w: s.h.x }, { o: add(m, X, s.h.x), u: neg(Z), v: up, n: X, w: s.h.z }, { o: add(m, X, -s.h.x), u: Z, v: up, n: neg(X), w: s.h.z }];
};
const topOf = (s: Solid) => s.c.y + s.h.y;

/** Coursed stone on all four sides and flags on top. `holds` sets some stones proud: the ladder of a climbable face. */
/** One face of old coursed work: its joints are the scan's, and the whole of it has settled out of true. */
function wall(out: Soup, f: Frame, bot: number, top: number) {
  const nu = Math.max(1, Math.round(f.w * 2 / 1.4)), nv = Math.max(1, Math.round((top - bot) / 1.4)), at = (i: number, j: number): P3 => { const u = (i / nu * 2 - 1) * f.w, y = bot + (top - bot) * j / nv, p = add(add(f.o, f.u, u), f.v, y); return add(p, f.n, -0.01 - 0.1 * (i > 0 && i < nu ? noise(p[0] * 0.6, y * 0.6, p[2] * 0.6) : 0.1)); };
  const norm = (i: number, j: number): P3 => { const a = at(Math.max(0, i - 1), j), b = at(Math.min(nu, i + 1), j), c = at(i, Math.max(0, j - 1)), d = at(i, Math.min(nv, j + 1)), u: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v: P3 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], n: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) out.smooth([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], [norm(i, j), norm(i + 1, j), norm(i + 1, j + 1), norm(i, j + 1)], 0.95 + 0.1 * noise(i, j, f.w));
}
export function build(out: Soup, s: Solid, r: Rand, o: { course: number; long: number; holds?: boolean; ruin?: number; face?: Soup; top?: boolean; skip?: (n: P3) => boolean }) {
  const top = topOf(s), bot = Math.max(s.c.y - s.h.y, floorAt(s.c.z)), ruin = o.ruin ?? 0.05; if (top <= bot) return;
  (out.core ?? out).box([s.c.x, (top + bot) / 2 - 0.05, s.c.z], s.h.x - (o.face ? 0.16 : 0.05), (top - bot) / 2 - 0.05, s.h.z - (o.face ? 0.16 : 0.05), s.yaw, 0.35);
  if (o.face) for (const f of sides(s)) if (!o.skip?.(f.n)) wall(o.face, f, bot, top - 0.02);
  for (const f of sides(s)) if (!o.skip?.(f.n)) for (let y = top, row = 0; y > bot + 0.05; row++) {
    const h = Math.min(y - bot, o.course * (0.8 + r() * 0.4)), cy = y - h / 2; y -= h;
    for (let x = -f.w - (row % 2) * o.long * 0.5; x < f.w - 0.05;) {
      const l = o.long * (0.65 + r() * 0.7), a = Math.max(-f.w, x), b = Math.min(f.w, x + l); x += l; if (b - a < 0.08) continue; if (row > 0 && r() < ruin) continue; if (o.face && row > 0 && a > -f.w && b < f.w && r() > 0.05) continue;
      const proud = o.holds && row > 0 && r() < 0.36 ? 0.1 + r() * 0.1 : 0;
      out.stone(add(add(f.o, f.u, (a + b) / 2), f.v, cy), f.u, f.v, f.n, (b - a) / 2 - 0.012, h / 2 - 0.012, 0.02 + r() * 0.05 + proud, Math.min(0.035, h / 6, (b - a) / 6), 0.8 + r() * 0.35, (r() - 0.5) * 0.02);
    }
  }
  // Whatever can be climbed ends in a lip rubbed pale by hands. Nothing else in the circle is this white.
  if (o.holds) for (const f of sides(s)) for (let x = -f.w; x < f.w - 0.05;) { const l = Math.min(0.5 + r() * 0.5, f.w - x), h = 0.13 + r() * 0.07; out.stone(add(add(f.o, f.u, x + l / 2), f.v, top - h), f.u, f.v, f.n, l / 2 - 0.008, h, 0.1 + r() * 0.05, 0.05, 3 + r() * 0.8, (r() - 0.5) * 0.03); x += l; }
  if (o.top === false) return;
  const c = Math.cos(s.yaw), k = Math.sin(s.yaw), X: P3 = [c, 0, -k], Z: P3 = [-k, 0, -c], mid: P3 = [s.c.x, top - 0.012, s.c.z], q = Math.max(o.long, Math.sqrt(s.h.x * s.h.z) / 9), nz = Math.max(1, Math.round(2 * s.h.z / q)), dz = s.h.z / nz;
  for (let j = 0; j < nz; j++) for (let x = -s.h.x - r() * q * 0.5; x < s.h.x - 0.05;) { const l = q * (0.7 + r() * 0.7), a = Math.max(-s.h.x, x), b = Math.min(s.h.x, x + l); x += l; if (b - a > 0.08) out.stone(add(add(mid, X, (a + b) / 2), Z, -s.h.z + dz * (2 * j + 1)), X, Z, [0, 1, 0], (b - a) / 2 - 0.012, dz - 0.012, 0.002 + r() * 0.012, 0.022, 0.75 + r() * 0.45); }
}

/** Living rock. Broken inward from its box so nobody ever walks into air that looks solid. High cliffs keep going up past what can be reached. */
export function crag(out: Soup, s: Solid) {
  const top = topOf(s), bot = Math.max(s.c.y - s.h.y, floorAt(s.c.z) - 1, top - 70), tall = top > floorAt(s.c.z) + 14 || s.h.y > 15, cell = tall ? 1.1 : 0.5, deep = tall ? 3.4 : 0.55;
  const dent = (p: P3, n: P3, y: number): P3 => { const strata = fbm(p[0] * 0.13 + 9, p[1] * 0.5, p[2] * 0.13), crack = Math.pow(1 - Math.abs(noise(p[0] * 0.35, p[1] * 0.07, p[2] * 0.35) * 2 - 1), 3), edge = Math.min(1, (top - y) / 0.9); if (tall) { /* Beds that break off in steps, and splits between them. */ const b = (p[1] + fbm(p[0] * 0.09, 3, p[2] * 0.09) * 7) / 2.6, i = Math.floor(b), q = b - i, step = noise(i * 7.3, p[0] * 0.11, p[2] * 0.11), f = Math.min(1, q / 0.18) * Math.min(1, (1 - q) / 0.5), split = Math.pow(1 - Math.abs(noise(p[0] * 0.8, p[1] * 0.12 + i, p[2] * 0.8) * 2 - 1), 6); return add(p, n, -deep * (strata * 0.55 + crack * 0.4) - (1 - step * f) * 1.1 - split * 0.7); }
    return add(p, n, -deep * edge * (strata * 0.6 + crack * 0.5)); };
  const peak = (x: number, z: number) => tall ? 11 * Math.pow(fbm(x * 0.06, 3, z * 0.06), 1.5) + 2.5 * noise(x * 0.4, 1, z * 0.4) : 0;
  for (const f of sides(s)) {
    const nu = Math.max(2, Math.ceil(2 * f.w / cell)), nv = Math.max(2, Math.ceil((top - bot) / cell));
    const at = (i: number, j: number): P3 => { const u = (i / nu * 2 - 1) * f.w, y = bot + (top - bot) * j / nv, base = add(add(f.o, f.u, u), [0, 1, 0], y), p = dent(base, f.n, y); return j === nv ? add(p, [0, 1, 0], peak(base[0], base[2])) : p; };
    const pts = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => at(i, j))), norms = pts.map((c, i) => c.map((_, j) => { const a = pts[Math.max(0, i - 1)][j], b = pts[Math.min(nu, i + 1)][j], d = c[Math.max(0, j - 1)], e = c[Math.min(nv, j + 1)], u = b.map((v, k) => v - a[k]), v = e.map((q, k) => q - d[k]), n: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l] as P3; }));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) out.smooth([pts[i][j], pts[i + 1][j], pts[i + 1][j + 1], pts[i][j + 1]], [norms[i][j], norms[i + 1][j], norms[i + 1][j + 1], norms[i][j + 1]], 0.8 + noise(i * 0.37, j * 0.3, s.c.x) * 0.4);
  }
  const nx = Math.max(2, Math.ceil(2 * s.h.x / cell)), nz = Math.max(2, Math.ceil(2 * s.h.z / cell)), at = (i: number, k: number): P3 => { const x = s.c.x + (i / nx * 2 - 1) * s.h.x, z = s.c.z + (k / nz * 2 - 1) * s.h.z; return [x, top + peak(x, z) + (tall ? 0 : -0.03 * noise(x * 2, 0, z * 2)), z]; };
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { out.tri(at(i, k), at(i, k + 1), at(i + 1, k + 1), 0.95); out.tri(at(i, k), at(i + 1, k + 1), at(i + 1, k), 1); }
}

/** A banquet table: one long slab on a stepped plinth, its cloth rotted to a fringe. */
export function table(stone: Soup, s: Solid, r: Rand) {
  const top = topOf(s), slab = { ...s, c: { ...s.c, y: top - 0.17 }, h: { ...s.h, y: 0.17 } }; build(stone, slab, r, { course: 0.4, long: 2.3, ruin: 0 });
  const low: Solid = { ...s, c: { ...s.c, y: s.c.y - 0.17 }, h: { x: s.h.x - 0.45, y: s.h.y - 0.17, z: s.h.z - 0.6 } }; build(stone, low, r, { course: 0.45, long: 1.1, top: false });
}
/** What keeps a long wall from being one flat sheet: shallow piers on a plinth, two string courses, and hangings rotted between them. `n` is the way it faces. */
export function dress(stone: Soup, linen: Soup, s: Solid, n: P3, bot: number, r: Rand, o: { bay: number; hang: number }) {
  const f = sides(s).find(q => q.n[0] * n[0] + q.n[2] * n[2] > 0.9)!, top = topOf(s), bays = Math.max(1, Math.round(f.w * 2 / o.bay)), w = f.w * 2 / bays, at = (u: number, y: number, out: number): P3 => add(add(add(f.o, f.u, u), f.v, y), f.n, out);
  for (let i = 0; i <= bays; i++) { const u = Math.max(-f.w + 0.45, Math.min(f.w - 0.45, -f.w + i * w)); for (let y = bot; y < top - 0.4;) { const h = Math.min(top - y, 0.62 + r() * 0.3), low = y < bot + 0.7; stone.stone(at(u, y + h / 2, 0), f.u, f.v, f.n, low ? 0.62 : 0.46, h / 2 - 0.004, low ? 0.32 : 0.22, 0.016, 0.85 + r() * 0.35, 0); y += h; } }
  for (const t of [0.38, 0.8]) for (let u = -f.w; u < f.w - 0.1;) { const l = Math.min(1.5 + r() * 0.9, f.w - u); if (r() > 0.1) stone.stone(at(u + l / 2, bot + (top - bot) * t, 0), f.u, f.v, f.n, l / 2 - 0.012, 0.15, 0.13 + r() * 0.03, 0.04, 0.85 + r() * 0.35, 0); u += l; }
  for (let i = 0; i < bays; i++) if (r() < o.hang) { const mid = -f.w + (i + 0.5) * w, half = Math.min(1.5, w * 0.3), y0 = bot + (top - bot) * 0.8 - 0.2, seed = r() * 50, n0 = 32, m = 6, len = (y0 - bot) * (0.5 + r() * 0.35), sag = r() * 0.8, nails = 4;
    // Nailed up at a few points: it swags between them, falls from each in a deep fold, and the folds open toward the hem.
    const fold = (x: number, d: number) => { const q = (x + 1) / 2 * nails, w1 = noise(x * 2.2 + seed, d * 1.1, 2) - 0.5; return 0.62 * Math.cos((q + w1 * 0.5 * d) * 6.28318) + (0.2 + 0.35 * d) * Math.sin(x * 11 + w1 * 7 + seed); };
    const p = (a: number, d: number): P3 => { const x = a / n0 * 2 - 1, q = (x + 1) / 2 * nails, dip = Math.sin((q % 1) * Math.PI), torn = 0.5 + 0.55 * noise(a * 0.22, seed, 1) + 0.24 * noise(a * 0.8, seed, 4); return at(mid + x * half * (1 - 0.14 * d), y0 - sag * (1 - x * x) * 0.35 - dip * 0.2 * (1 - d) - len * d * torn, 0.17 + 0.105 * (1 + fold(x, d)) * (0.45 + 0.6 * d)); };
    const nor = (a: number, d: number): P3 => { const A = p(a - 0.5, d), B = p(a + 0.5, d), C = p(a, d - 0.04), D = p(a, d + 0.04), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - D[0], C[1] - D[1], C[2] - D[2]], k: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = (Math.hypot(...k) || 1) * (k[0] * f.n[0] + k[2] * f.n[2] < 0 ? -1 : 1); return [k[0] / l, k[1] / l, k[2] / l]; };
    for (let a = 0; a < n0; a++) for (let b = 0; b < m; b++) { const c = b / m, d = (b + 1) / m; linen.smooth([p(a, d), p(a + 1, d), p(a + 1, c), p(a, c)], [nor(a, d), nor(a + 1, d), nor(a + 1, c), nor(a, c)], [[a, d], [a + 1, d], [a + 1, c], [a, c]].map(([i, j]) => 0.74 + 0.3 * fold(i / n0 * 2 - 1, j))); } }
}
/** A squared beam, split and sagging at its ends. */
export function timber(out: Soup, s: Solid, r: Rand) {
  const n = s.h.x > 1 && s.h.z > 1 ? 3 : 1, alongZ = s.h.z >= s.h.x, w = (alongZ ? s.h.x : s.h.z) / n;
  for (let i = 0; i < n; i++) { const o = (2 * i + 1 - n) * w, t = 0.8 + r() * 0.4, e = r() * 0.3, y = topOf(s) - s.h.y; out.box([s.c.x + (alongZ ? o : 0), y, s.c.z + (alongZ ? 0 : o)], alongZ ? w - 0.015 : s.h.x + e, s.h.y, alongZ ? s.h.z + e : w - 0.015, s.yaw, t); }
  for (let i = 0; i < 3; i++) { const u = (r() - 0.5) * 1.6; out.box([s.c.x + (alongZ ? 0 : u * s.h.x), s.c.y, s.c.z + (alongZ ? u * s.h.z : 0)], (alongZ ? s.h.x : 0.07) + 0.02, s.h.y + 0.012, (alongZ ? 0.07 : s.h.z) + 0.02, s.yaw, 0.35); }
}

/** How far a clustered pier reaches at an angle: a square core, a shaft on each face, a thin one at each corner. Unit half-width 1.2. */
const bunch = (a: number) => { const c = Math.cos(a), s = Math.sin(a), x = Math.abs(c), z = Math.abs(s), hit = (u: number, v: number, q: number) => { const p = u * x + v * z, k = q * q - (u * u + v * v - p * p); return k > 0 ? p + Math.sqrt(k) : 0; }; return Math.max(0.83 / Math.max(x, z), hit(0.76, 0, 0.44), hit(0, 0.76, 0.44), hit(0.82, 0.82, 0.25)); };
/** A clustered pier in courses, on a moulded base, broken off by a slanting crack between `low` and `high`. */
export function cluster(out: Soup, x: number, y: number, z: number, low: number, high: number, k: number, sides: number, step: number, seed: number) {
  const lean = noise(seed, 3, 7) * 6.28, cos = Array.from({ length: sides + 1 }, (_, i) => Math.cos(i / sides * 6.28318)), sin = Array.from({ length: sides + 1 }, (_, i) => Math.sin(i / sides * 6.28318)), R = Array.from({ length: sides + 1 }, (_, i) => bunch(i / sides * 6.28318) * k);
  const crack = (px: number, pz: number) => low + (high - low) * Math.max(0, Math.min(1, 0.5 + (px * Math.cos(lean) + pz * Math.sin(lean)) / (2.6 * k) + (noise(px * 2.4 + seed, 2, pz * 2.4) - 0.5) * 0.7));
  const at = (i: number, grow: number, h: number): P3 => { const r = R[i] + grow, px = cos[i] * r, pz = sin[i] * r; return [x + px, y + Math.min(h, crack(px, pz)), z + pz]; };
  const side = (i: number): P3 => { const a = (i + sides - 1) % sides, b = (i + 1) % sides, dx = cos[b] * R[b] - cos[a] * R[a], dz = sin[b] * R[b] - sin[a] * R[a], l = Math.hypot(dx, dz) || 1; return [dz / l, 0, -dx / l]; }, N = Array.from({ length: sides + 1 }, (_, i) => side(i % sides));
  const band = (g0: number, h0: number, g1: number, h1: number, tint: number) => { const l = Math.hypot(h1 - h0, g1 - g0) || 1, up = (g0 - g1) / l, flat = (h1 - h0) / l, n = (i: number): P3 => [N[i][0] * flat, up, N[i][2] * flat]; if (h0 > high) return; for (let i = 0; i < sides; i++) out.smooth([at(i + 1, g0, h0), at(i, g0, h0), at(i, g1, h1), at(i + 1, g1, h1)], [n(i + 1), n(i), n(i), n(i + 1)], tint); };
  // The base: a square slab, then two rolls with a hollow between them.
  const b = 0.3 * k; out.box([x, y + b / 2, z], 1.3 * k, b / 2, 1.3 * k, 0, 0.8);
  const roll: [number, number][] = [[0.13, 0], [0.19, 0.07], [0.19, 0.15], [0.12, 0.22], [0.05, 0.26], [0.04, 0.36], [0.09, 0.42], [0.09, 0.49], [0, 0.55]]; roll.slice(1).forEach(([g, h], i) => band(roll[i][0] * k, b + roll[i][1] * k, g * k, b + h * k, 0.86));
  for (let h = b + 0.55 * k, i = 0; h < high; i++) { const t = step * (0.8 + noise(i, seed, 1) * 0.4), g = (noise(i, seed, 5) - 0.5) * 0.05 * k, c = 0.72 + noise(i, seed, 9) * 0.42; band(g - 0.035, h, g, h + 0.05, c * 0.6); band(g, h + 0.05, g, h + t - 0.05, c); band(g, h + t - 0.05, g - 0.035, h + t, c * 0.8); h += t; }
  // Where it broke: raw stone, rising and falling.
  const M = 4, in_ = (i: number, j: number): P3 => { const q = j / M, px = cos[i] * R[i] * q, pz = sin[i] * R[i] * q; return [x + px, y + crack(px, pz), z + pz]; };
  for (let i = 0; i < sides; i += 2) for (let j = 0; j < M; j++) { const e = Math.min(sides, i + 2); if (j) out.quad(in_(i, j), in_(e, j), in_(e, j + 1), in_(i, j + 1), 1.15); else out.tri(in_(0, 0), in_(e, 1), in_(i, 1), 1.15); }
}

/** What is left of an arch where it sprang from its pier: a clustered shaft, stones leaning out over it course by course, and the flat bed one lands on. */
export function springer(out: Soup, s: Solid, r: Rand, foot: number) {
  const top = topOf(s), h = Math.min(3, (top - foot) * 0.42), bed = 0.42, p = 1.02, n = 5; cluster(out, s.c.x, foot, s.c.z, top - bed - h + 0.1 - foot, top - bed - h + 0.1 - foot, 0.88, 48, 0.8, s.c.x);
  const half = (H: number, t: number) => p + Math.max(0, H - p) * (1 - Math.sqrt(Math.max(0, 1 - t * t)));
  for (const f of sides(s)) { const own = Math.abs(f.n[0]) > 0.5 ? s.h.x : s.h.z, mid: P3 = [s.c.x, 0, s.c.z];
    for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, d0 = half(own, t0 * 0.96), d1 = half(own, t1 * 0.96), y0 = top - bed - h * (1 - t0), y1 = top - bed - h * (1 - t1), w = half(f.w, (t0 + t1) / 2 * 0.96) + 0.05, l = Math.hypot(d1 - d0, y1 - y0), v: P3 = [f.n[0] * (d1 - d0) / l, (y1 - y0) / l, f.n[2] * (d1 - d0) / l], m: P3 = [f.n[0] * (y1 - y0) / l, -(d1 - d0) / l, f.n[2] * (y1 - y0) / l], many = Math.max(1, Math.round(w * 2 / 1.1)), o = add(add(mid, f.n, (d0 + d1) / 2), [0, 1, 0], (y0 + y1) / 2);
      for (let q = 0; q < many; q++) { const a = -w + (q + (k % 2 && many > 1 ? 0.35 * (q ? 1 : 0) : 0)) / many * w * 2, b = q === many - 1 ? w : -w + (q + 1 + (k % 2 && many > 1 ? 0.35 : 0)) / many * w * 2; out.stone(add(o, f.u, (a + b) / 2), f.u, v, m, (b - a) / 2 - 0.01, l / 2 + 0.02, 0.05 + r() * 0.07, 0.035, 0.72 + r() * 0.45, (r() - 0.5) * 0.03); } } }
  (out.core ?? out).box([s.c.x, top - bed - h * 0.3, s.c.z], (p + s.h.x) / 2 - 0.1, h * 0.3, (p + s.h.z) / 2 - 0.1, 0, 0.3);
  build(out, { ...s, c: { ...s.c, y: top - bed / 2 }, h: { ...s.h, y: bed / 2 } }, r, { course: bed, long: 1.2, ruin: 0 });
}
/** A wall that ends in the air: broken courses above what anyone can reach, so its top is a ruin against the sky and not a ruled line. */
export function ragged(out: Soup, s: Solid, r: Rand, high: (u: number) => number) {
  const long = s.h.x > s.h.z, w = long ? s.h.x : s.h.z, n = Math.max(3, Math.round(w * 2 / 1.1)), top = topOf(s);
  for (let i = 0; i < n; i++) { const u = -w + (i + 0.5) / n * w * 2, h = high(u); if (h < 0.25) continue; build(out, { id: s.id, yaw: 0, c: { x: s.c.x + (long ? u : 0), y: top + h / 2, z: s.c.z + (long ? 0 : u) }, h: { x: long ? w / n : s.h.x - 0.1, y: h / 2, z: long ? s.h.z - 0.1 : w / n } }, r, { course: 0.62, long: 1.2, ruin: 0.07 }); }
}
