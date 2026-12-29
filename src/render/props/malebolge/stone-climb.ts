import type { Solid } from '../../../sim/types.ts';
import { hash, smooth, Soup } from './stone-geo.ts';

/** How far behind its box a climbable wall's core stands: what shows where a stone has fallen out. */
export const CORE = 0.42;
/**
 * A wall that can be climbed is a ruin of its own courses: no two of one height, stones pushed out to make a ledge, stones lost to make a gap for a hand.
 * Laid blocks are squarish; living rock comes away in long thin beds. The four sides share their courses, so the corners bond.
 * `tight`: a wall that cannot be climbed. Its stones are great and close-set, with nothing to hold; only its corners have come away.
 */
export function courses(o: Soup, s: Solid, id: number, tint: readonly number[], free: (x: number, y: number, z: number) => boolean, tight = false) {
  const { x: hx, y: hy, z: hz } = s.h, H = hy * 2, top = s.c.y + hy, cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), laid = s.skin === 'masonry' || s.skin === 'marble';
  for (let d = 0.05, r = 0; d < H - 0.05; r++) {
    const a = hash(r, id, 61), tall = Math.min(H - d, tight && laid ? 0.7 + a * 0.5 : laid ? 0.42 + a * a * 0.62 : 0.26 + a * a * 0.8), thin = hash(r, id, 62) > 0.78;
    // Now and then a whole bed stands proud: a ledge to rest the feet on.
    const ledge = !tight && r > 0 && !thin && hash(r, id, 63) > 0.8 ? 0.1 : 0;
    for (const [side, ax, az, half, depth] of [[0, 1, 0, hz, hx], [1, -1, 0, hz, hx], [2, 0, 1, hx, hz], [3, 0, -1, hx, hz]] as const) for (let u = -half, i = 0; u < half - 0.01; i++) {
      const b = hash(i, r, id * 5 + side), c = hash(i + 50, r, id * 5 + side), e = hash(i + 90, r, id * 5 + side); let w = tight && laid ? 1.1 + b * 1.7 : laid ? 0.5 + b * b * 1.5 : 0.8 + b * 2.4; if (half - u - w < 0.45) w = half - u;
      const u0 = u, u1 = u + w, edge = i === 0 || u1 > half - 0.01, m = (u0 + u1) / 2; u = u1;
      const at = (q: number, y: number, out: number): [number, number, number] => { const X = ax ? ax * (depth + out) : q, Z = az ? az * (depth + out) : q; return [s.c.x + X * cos + Z * sin, top - y, s.c.z - X * sin + Z * cos]; };
      if (![u0 + 0.1, m, u1 - 0.1].some(q => free(...at(q, d + tall / 2, 0.12)))) continue;
      if (tight ? edge && half > 1 && d > 1.4 && hash(r >> 1, id * 3 + (u0 < 0 ? 1 : 2) * (ax ? ax * az + 5 : 9), 4) > 0.86 : !edge && r > 0 && c < 0.13 && w < 1.7) continue;                                                                  // fallen out
      const out = tight ? (r ? (c - 0.5) * 0.05 : -0.01) : (r === 0 ? -0.01 : (c - 0.5) * 0.11) + (r > 0 && c > 0.8 ? 0.06 + e * 0.13 : 0) + (e > 0.2 ? ledge : 0) - (r > 0 && !edge && c < 0.24 ? 0.16 : 0);
      // A broken corner here and there, and never a dead straight edge.
      const j = (n: number) => (hash(i * 7 + n, r, id * 3 + side) - 0.5), chip = (n: number) => hash(i * 11 + n, r, id + side) > 0.82 ? 0.1 + hash(n, i, r) * 0.16 : 0, g = 0.012 + e * 0.02, k = Math.min(0.055, tall * 0.13), f = ax > 0 || az < 0, deep = smooth(0, 1, d) * Math.min(20, d), hand = tight ? 0.12 : out > 0.05 ? 0.75 : out > 0 ? 0.2 : 0.06;
      const L = u0 + (i ? g : 0), R = u1 - (u1 < half - 0.01 ? g : 0), T = d + g * 0.6, B = d + tall - g * 0.6, tone = 0.84 + hash(i, r, id + 77 + side) * 0.34, col = tint.map(q => q * tone);
      const ring = (z: number, q: number, wear: number, bite: boolean) => ([[L + q, T + q, 1, 1], [R - q, T + q, -1, 1], [R - q, B - q, -1, -1], [L + q, B - q, 1, -1]] as const).map(([x, y, sx, sy], n) => { const v = at(x + (bite ? sx * chip(n) * Math.min(1, w) + j(n) * 0.03 : 0), y + (bite ? sy * chip(n + 4) * tall * 0.6 + j(n + 4) * 0.03 : 0), z + (bite ? j(n + 8) * 0.07 : 0)); return o.vert(v[0], v[1], v[2], col, sy > 0 ? wear : 0, 1, laid ? 1 : 0, deep); });
      const skin = (p: number[], q: number[]) => { for (let n = 0; n < 4; n++) { const n1 = (n + 1) % 4; if (f) o.quad(p[n], p[n1], q[n1], q[n]); else o.quad(p[n], q[n], q[n1], p[n1]); } };
      const back = ring(-CORE, 0, 0, false), rim = ring(out - k, 0, hand * 0.7, true), rim2 = ring(out - k, 0, hand * 0.7, true), face = ring(out, k, hand, true); skin(back, rim); skin(rim2, face); if (f) o.quad(face[0], face[1], face[2], face[3]); else o.quad(face[0], face[3], face[2], face[1]);
    }
    d += tall;
  }
}
