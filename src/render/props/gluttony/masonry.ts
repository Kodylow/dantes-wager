import type { Solid } from '../../../sim/types.ts';
import { G } from '../../../levels/gluttony/plan.ts';
import { add, fbm, noise, Soup, type P3 } from './mesh.ts';

type Rand = () => number;
/** Lowest height worth drawing at this z: what lies under the mire is never seen. */
export const floorAt = (z: number) => z > G.field.near ? -2 : z > G.nave.z + 31 ? -0.1 : z > G.shades.near ? G.nave.y - 0.1 : z > G.shades.far ? G.shades.y - 0.1 : -Infinity;
interface Frame { o: P3; u: P3; v: P3; n: P3; w: number }
const sides = (s: Solid): Frame[] => {
  const c = Math.cos(s.yaw), k = Math.sin(s.yaw), X: P3 = [c, 0, -k], Z: P3 = [k, 0, c], neg = (a: P3): P3 => [-a[0], -a[1], -a[2]], m: P3 = [s.c.x, 0, s.c.z], up: P3 = [0, 1, 0];
  return [{ o: add(m, Z, s.h.z), u: X, v: up, n: Z, w: s.h.x }, { o: add(m, Z, -s.h.z), u: neg(X), v: up, n: neg(Z), w: s.h.x }, { o: add(m, X, s.h.x), u: neg(Z), v: up, n: X, w: s.h.z }, { o: add(m, X, -s.h.x), u: Z, v: up, n: neg(X), w: s.h.z }];
};
const topOf = (s: Solid) => s.c.y + s.h.y;

/** Coursed stone on all four sides and flags on top. `holds` sets some stones proud: the ladder of a climbable face. */
export function build(out: Soup, s: Solid, r: Rand, o: { course: number; long: number; holds?: boolean; ruin?: number; top?: boolean; skip?: (n: P3) => boolean }) {
  const top = topOf(s), bot = Math.max(s.c.y - s.h.y, floorAt(s.c.z)), ruin = o.ruin ?? 0.05; if (top <= bot) return;
  (out.core ?? out).box([s.c.x, (top + bot) / 2 - 0.05, s.c.z], s.h.x - 0.05, (top - bot) / 2 - 0.05, s.h.z - 0.05, s.yaw, 0.35);
  for (const f of sides(s)) if (!o.skip?.(f.n)) for (let y = top, row = 0; y > bot + 0.05; row++) {
    const h = Math.min(y - bot, o.course * (0.8 + r() * 0.4)), cy = y - h / 2; y -= h;
    for (let x = -f.w - (row % 2) * o.long * 0.5; x < f.w - 0.05;) {
      const l = o.long * (0.65 + r() * 0.7), a = Math.max(-f.w, x), b = Math.min(f.w, x + l); x += l; if (b - a < 0.08) continue; if (row > 0 && r() < ruin) continue;
      const proud = o.holds && row > 0 && r() < 0.36 ? 0.1 + r() * 0.1 : 0;
      out.stone(add(add(f.o, f.u, (a + b) / 2), f.v, cy), f.u, f.v, f.n, (b - a) / 2 - 0.012, h / 2 - 0.012, 0.02 + r() * 0.05 + proud, Math.min(0.035, h / 6, (b - a) / 6), 0.72 + r() * 0.5, (r() - 0.5) * 0.02);
    }
  }
  if (o.top === false) return;
  const c = Math.cos(s.yaw), k = Math.sin(s.yaw), X: P3 = [c, 0, -k], Z: P3 = [-k, 0, -c], mid: P3 = [s.c.x, top - 0.012, s.c.z], q = Math.max(o.long, Math.sqrt(s.h.x * s.h.z) / 9), nz = Math.max(1, Math.round(2 * s.h.z / q)), dz = s.h.z / nz;
  for (let j = 0; j < nz; j++) for (let x = -s.h.x - r() * q * 0.5; x < s.h.x - 0.05;) { const l = q * (0.7 + r() * 0.7), a = Math.max(-s.h.x, x), b = Math.min(s.h.x, x + l); x += l; if (b - a > 0.08) out.stone(add(add(mid, X, (a + b) / 2), Z, -s.h.z + dz * (2 * j + 1)), X, Z, [0, 1, 0], (b - a) / 2 - 0.012, dz - 0.012, 0.002 + r() * 0.012, 0.022, 0.75 + r() * 0.45); }
}

/** Living rock. Broken inward from its box so nobody ever walks into air that looks solid. High cliffs keep going up past what can be reached. */
export function crag(out: Soup, s: Solid) {
  const top = topOf(s), bot = Math.max(s.c.y - s.h.y, floorAt(s.c.z) - 1, top - 70), tall = top > floorAt(s.c.z) + 14 || s.h.y > 15, cell = tall ? 2 : 0.8, deep = tall ? 3.4 : 0.55;
  const dent = (p: P3, n: P3, y: number): P3 => { const strata = fbm(p[0] * 0.13 + 9, p[1] * 0.5, p[2] * 0.13), crack = Math.pow(1 - Math.abs(noise(p[0] * 0.35, p[1] * 0.07, p[2] * 0.35) * 2 - 1), 3), edge = Math.min(1, (top - y) / 0.9); return add(p, n, -deep * (tall ? 1 : edge) * (strata * 0.6 + crack * 0.5)); };
  const peak = (x: number, z: number) => tall ? 11 * Math.pow(fbm(x * 0.06, 3, z * 0.06), 1.5) + 2.5 * noise(x * 0.4, 1, z * 0.4) : 0;
  for (const f of sides(s)) {
    const nu = Math.max(2, Math.ceil(2 * f.w / cell)), nv = Math.max(2, Math.ceil((top - bot) / cell));
    const at = (i: number, j: number): P3 => { const u = (i / nu * 2 - 1) * f.w, y = bot + (top - bot) * j / nv, base = add(add(f.o, f.u, u), [0, 1, 0], y), p = dent(base, f.n, y); return j === nv ? add(p, [0, 1, 0], peak(base[0], base[2])) : p; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const t = 0.7 + noise(i * 1.7, j * 1.3, s.c.x) * 0.6; out.tri(at(i, j), at(i + 1, j), at(i + 1, j + 1), t); out.tri(at(i, j), at(i + 1, j + 1), at(i, j + 1), t * 0.92); }
  }
  const nx = Math.max(2, Math.ceil(2 * s.h.x / cell)), nz = Math.max(2, Math.ceil(2 * s.h.z / cell)), at = (i: number, k: number): P3 => { const x = s.c.x + (i / nx * 2 - 1) * s.h.x, z = s.c.z + (k / nz * 2 - 1) * s.h.z; return [x, top + peak(x, z) + (tall ? 0 : -0.03 * noise(x * 2, 0, z * 2)), z]; };
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { out.tri(at(i, k), at(i, k + 1), at(i + 1, k + 1), 0.95); out.tri(at(i, k), at(i + 1, k + 1), at(i + 1, k), 1); }
}

/** A banquet table: one long slab on a stepped plinth, its cloth rotted to a fringe. */
export function table(stone: Soup, linen: Soup, s: Solid, r: Rand) {
  const top = topOf(s), slab = { ...s, c: { ...s.c, y: top - 0.17 }, h: { ...s.h, y: 0.17 } }; build(stone, slab, r, { course: 0.4, long: 2.3, ruin: 0 });
  const low: Solid = { ...s, c: { ...s.c, y: s.c.y - 0.17 }, h: { x: s.h.x - 0.45, y: s.h.y - 0.17, z: s.h.z - 0.6 } }; build(stone, low, r, { course: 0.45, long: 1.1, top: false });
  for (const f of sides(s)) { if (f.w < 1) continue; const n = Math.ceil(f.w * 2 / 0.16), seed = s.c.x * 3 + s.c.z + f.n[0] * 7; let on = r() < 0.75;
    const at = (i: number, j: number): P3 => { const u = -f.w + i * 0.16, fold = Math.sin(u * 5 + noise(u, seed, 0) * 6), len = 0.35 + 0.95 * noise(u * 0.9, seed, 2) + 0.25 * noise(u * 6, seed, 5); return add(add(add(f.o, f.u, u), [0, 1, 0], top + 0.03 - len * j / 3), f.n, (j ? 0.09 : 0.03) + 0.05 * fold * j / 3); };
    for (let i = 0; i < n; i++) { if (r() < 0.05) on = !on; if (on) for (let j = 0; j < 3; j++) linen.quad(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j), 0.75 + 0.35 * noise(i * 0.4, j, seed)); } }
}
/** A squared beam, split and sagging at its ends. */
export function timber(out: Soup, s: Solid, r: Rand) {
  const n = s.h.x > 1 && s.h.z > 1 ? 3 : 1, alongZ = s.h.z >= s.h.x, w = (alongZ ? s.h.x : s.h.z) / n;
  for (let i = 0; i < n; i++) { const o = (2 * i + 1 - n) * w, t = 0.8 + r() * 0.4, e = r() * 0.3, y = topOf(s) - s.h.y; out.box([s.c.x + (alongZ ? o : 0), y, s.c.z + (alongZ ? 0 : o)], alongZ ? w - 0.015 : s.h.x + e, s.h.y, alongZ ? s.h.z + e : w - 0.015, s.yaw, t); }
  for (let i = 0; i < 3; i++) { const u = (r() - 0.5) * 1.6; out.box([s.c.x + (alongZ ? 0 : u * s.h.x), s.c.y, s.c.z + (alongZ ? u * s.h.z : 0)], (alongZ ? s.h.x : 0.07) + 0.02, s.h.y + 0.012, (alongZ ? 0.07 : s.h.z) + 0.02, s.yaw, 0.35); }
}
