import type { Matrix4 } from 'three/webgpu';
import type { Solid } from '../../../sim/types.ts';
import { ID, type Soup, V } from './build.ts';

/** Ships' sides where the level has boxes. Clinker work: each strake laps the one below it, the side swells and comes in again under water,
 *  planks are gone here and there, and the ribs stand behind the gaps. It never swells where he climbs or sets his foot. */
const OAK = 0x86705c, DARK = 0x54453a, PALE = 0xd8c39c, WEED = 0x5f6650;
type Rand = () => number;
/** How far the side stands out at `u` (-1 to 1 along it) and `h` (0 at the rail, 1 at the bottom). */
const swell = (u: number, h: number) => (1 - Math.abs(u) ** 3.2) * Math.sin(Math.PI * Math.min(1, 0.06 + h * 1.05));

/** One side of a hull. Frame `m`: x along it, y up, z out. `out`: metres it swells. `torn`: how much of it is gone, 0 to 1. */
export function flank(b: Soup, m: Matrix4, w: number, bot: number, top: number, out: number, r: Rand, o: { torn?: number; ladder?: boolean; windows?: boolean } = {}) {
  const H = top - bot, rows = Math.max(1, Math.round(H / 0.36)), rh = H / rows, torn = o.torn ?? 0.05, z = (x: number, y: number) => 0.02 + out * swell(x / w, (top - y) / Math.max(H, 3.4)), P = (x: number, y: number, k: number) => V(x, y, z(x, y) + k).applyMatrix4(m);
  const holes: [number, number, number, number][] = []; for (let i = 0; i < Math.round(w * H * torn * 0.5); i++) holes.push([-w + r() * w * 2, bot + H * (0.25 + r() * 0.6), 0.5 + r() * 1.1, 0.25 + r() * 0.55]);
  const gone = (x: number, y: number) => holes.some(([a, c, l, h]) => ((x - a) / l) ** 2 + ((y - c) / h) ** 2 < 1);
  for (let j = 0; j < rows; j++) {
    const y1 = top - j * rh, y0 = y1 - rh * 1.12, wale = j === 1 || j === Math.round(rows * 0.45) && rows > 5, thick = wale ? 0.17 : 0.085, damp = Math.max(0, Math.min(1, (0.9 - y0) / 1.6)), col = damp > 0.55 && r() < 0.6 ? WEED : wale ? DARK : OAK;
    for (let x = -w - r() * 2; x < w - 0.03;) {
      const end = Math.min(w, x + 2 + r() * 3.2), k = (wale ? 0.75 : 0.42 + r() * 0.5) * (1 - damp * 0.35), start = Math.max(-w, x), n = Math.max(1, Math.ceil((end - start) / (out > 0.3 ? 1.1 : 2.2))), drop = r() < 0.12 ? (r() - 0.5) * 0.09 : 0; x = end; if (end - start < 0.06) continue;
      for (let i = 0; i < n; i++) {
        const a = start + (end - start) * i / n + (i ? 0 : 0.014), c = start + (end - start) * (i + 1) / n - (i === n - 1 ? 0.014 : 0); if (gone((a + c) / 2, (y0 + y1) / 2)) continue;
        const d0 = drop * i / n, d1 = drop * (i + 1) / n, A = P(a, y0 + d0, thick), B = P(c, y0 + d1, thick), C = P(c, y1 + d1, thick * 0.3), D = P(a, y1 + d0, thick * 0.3), a0 = P(a, y0 + d0, -0.05), b0 = P(c, y0 + d1, -0.05);
        b.tri(A, B, C, col, k); b.tri(A, C, D, col, k); b.tri(a0, b0, B, col, k * 0.45); b.tri(a0, B, A, col, k * 0.45);
        if (gone(a - 0.5, (y0 + y1) / 2)) { const e = P(a, y1, -0.05); b.tri(a0, A, D, col, k * 1.5); b.tri(a0, D, e, col, k * 1.5); } if (gone(c + 0.5, (y0 + y1) / 2)) { const e = P(c, y1, -0.05); b.tri(B, b0, C, col, k * 1.5); b.tri(C, b0, e, col, k * 1.5); }   // the broken end is pale
      }
      if (y1 > 0.2) for (const q of [start + 0.12, end - 0.12]) b.stud(m, q, y1 - rh * 0.55, z(q, y1 - rh * 0.55) + thick * 0.75, 0.028, 0.028, 0.02, 0x8d8790, 0.7);   // rivet heads at each butt
    }
  }
  if (out > 0.3) for (const [a] of holes) for (const q of [-0.45, 0.45]) { let p = P(a + q, top - 0.2, -0.16); for (let i = 1; i <= 5; i++) { const n = P(a + q, top - 0.2 - (H - 0.3) * i / 5, -0.16); b.bar(p, n, 0.1, 0.1, DARK, 0.8, 4); p = n; } }
  // The rail he steps over is worn round and split.
  for (let x = -w; x < w - 0.05;) { const e = Math.min(w, x + 1.6 + r() * 2.8); b.bar(V(x + 0.01, top - 0.09, z(x, top) + 0.03).applyMatrix4(m), V(e - 0.02, top - 0.09, z(e, top) + 0.03).applyMatrix4(m), 0.1, 0.095, DARK, 0.85 + r() * 0.4, 6); x = e; }
  if (o.windows && w > 2.6 && top > 4.5) for (const x of w > 4.4 ? [-w * 0.55, 0, w * 0.55] : [-w * 0.42, w * 0.42]) { const y = top - 1.75; b.box(m, x, y, 0.13, 0.42, 0.5, 0.03, 0x060506, 1); for (const s of [-1, 1]) { b.box(m, x + s * 0.47, y, 0.17, 0.07, 0.62, 0.07, DARK, 1.2); b.box(m, x, y + s * 0.56, 0.18, 0.6, 0.07, 0.08, DARK, 1.2); b.box(m, x + s * 0.14, y, 0.15, 0.02, 0.5, 0.03, DARK, 0.9); } b.box(m, x + 0.02, y - 0.1, 0.16, 0.42, 0.025, 0.03, DARK, 0.9, 0.05); }
  // Shrouds: what a sailor climbs. Pale rope, the same sign on every hull.
  if (o.ladder) { const n = w > 4 ? 2 : 1, low = Math.max(bot, -0.4); for (let i = 0; i < n; i++) { const x = n === 1 ? 0 : (i - 0.5) * w * 1.05, foot = 0.62, head = 0.34, half = (y: number) => head + (foot - head) * (top - y) / (top - low); for (const q of [-1, 0, 1]) b.bar(V(x + q * foot, low, z(x, low) + 0.2).applyMatrix4(m), V(x + q * head, top + 0.04, z(x, top) + 0.2).applyMatrix4(m), 0.026, 0.024, PALE, 0.95, 4); for (let y = low + 0.2; y < top - 0.05; y += 0.4) { const sag = r() * 0.05; b.bar(V(x - half(y), y, z(x, y) + 0.22).applyMatrix4(m), V(x + half(y), y - sag, z(x, y) + 0.22).applyMatrix4(m), 0.022, 0.022, PALE, 0.85, 3); } } }
}

/** Her bow, beyond the last plank he can stand on: both sides drawn in to a stem that rears up. Base at (x, z), pointing along `yaw` (0 is towards +Z). */
export function prow(b: Soup, x: number, z: number, yaw: number, beam: number, top: number, long: number, rise: number, r: Rand, torn = 0.16) {
  const c = Math.cos(yaw), s = Math.sin(yaw), foot = -2.6, N = 9, wide = (t: number, h: number) => beam / 2 * Math.pow(Math.max(0, 1 - t ** 2.1), 0.8) * (0.42 + 0.58 * Math.pow(Math.max(0, 1 - h), 0.6)), rail = (t: number) => top + rise * t * t, at = (t: number, h: number, sd: number, k = 0) => { const w = wide(t, h) + k, l = t * long * (1 - 0.12 * h), y = rail(t) + (foot - rail(t)) * h; return V(x + (sd * w) * c + l * s, y, z - (sd * w) * s + l * c); };
  const rows = Math.max(6, Math.round((top + rise * 0.4 - foot) / 0.42));
  for (const sd of [-1, 1]) for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) {
    const near = 1 - i / N; if (r() < torn * (0.5 + near * near * 2.4) * (j < 2 ? 0.7 : 1)) continue; const t0 = i / N, t1 = (i + 1) / N, h0 = j / rows, h1 = (j + 1.1) / rows, k = 0.4 + r() * 0.5, col = j > rows * 0.62 && r() < 0.5 ? WEED : j === 1 ? DARK : OAK, th = j === 1 ? 0.14 : 0.07;
    const A = at(t0, h1, sd, th), B = at(t1, h1, sd, th), C = at(t1, h0, sd, 0.01), D = at(t0, h0, sd, 0.01), e = at(t0, h1, sd, -0.05), f = at(t1, h1, sd, -0.05), g = at(t1, h0, sd, -0.06), h = at(t0, h0, sd, -0.06), q = sd > 0 ? [[A, B, C, D], [e, f, B, A]] : [[B, A, D, C], [f, e, A, B]];
    for (const [p, o, u, v] of q as [typeof A, typeof A, typeof A, typeof A][]) { b.tri(p, o, u, col, k); b.tri(p, u, v, col, k); } const back = sd > 0 ? [f, e, h, g] : [e, f, g, h]; b.tri(back[0]!, back[1]!, back[2]!, col, k * 0.4); b.tri(back[0]!, back[2]!, back[3]!, col, k * 0.4);
  }
  for (const sd of [-1, 1]) { for (let i = 0; i < N; i++) b.bar(at(i / N, 0, sd), at((i + 1) / N, 0, sd), 0.13, 0.12, DARK, 1, 6); for (let i = 0; i < N - 1; i++) { const t = (i + 0.5) / N; let p = at(t, -0.04 - r() * 0.05, sd, -0.18); for (let j = 1; j <= 5; j++) { const n = at(t, j / 5, sd, -0.18); b.bar(p, n, 0.12, 0.12, DARK, 0.7, 5); p = n; } } }
  let p = at(0.94, 1, 0); for (let j = 1; j <= 8; j++) { const n = at(1, 1 - j / 8, 0); b.bar(p, n, 0.24, 0.23, DARK, 0.95, 7); p = n; } const top1 = p.clone().add(V(s * 0.5, 1.5, c * 0.5)), tip = top1.clone().add(V(-s * 0.55, 0.55, -c * 0.55)); b.bar(p, top1, 0.23, 0.17, DARK, 1, 7); b.bar(top1, tip, 0.17, 0.07, DARK, 1, 7);
  for (let i = 1; i < 6; i++) { const t = i / 7; b.bar(at(t, 0.12, -1, -0.1), at(t, 0.12, 1, -0.1), 0.1, 0.1, DARK, 0.6, 5); }   // deck beams, and no deck on them
}

/** A mast that he climbs: round, banded with iron, with pegs driven in. */
export function mast(b: Soup, s: Solid, r: Rand) {
  const R = Math.min(s.h.x, s.h.z), top = s.c.y + s.h.y, bot = Math.max(-3, s.c.y - s.h.y), a = V(s.c.x, bot, s.c.z), z = V(s.c.x, top - 0.02, s.c.z), n = 14; b.bar(a, z, R * 1.06, R * 1.0, OAK, 0.72, n);
  for (let i = 0; i < n; i++) { const q = i / n * 6.2832, x = s.c.x + Math.cos(q) * R * 1.03, w = s.c.z + Math.sin(q) * R * 1.03, l = 1 + r() * 5; if (r() < 0.6) { const y = bot + r() * (top - bot - l); b.bar(V(x, y, w), V(x, y + l, w), 0.035, 0.02, 0x15100d, 1, 3); } }
  for (let y = Math.max(bot, 0) + 1.2; y < top - 0.4; y += 2.3) { let p = V(s.c.x + R * 1.1, y, s.c.z); for (let i = 1; i <= n; i++) { const q = i / n * 6.2832, o = V(s.c.x + Math.cos(q) * R * 1.1, y, s.c.z + Math.sin(q) * R * 1.1); b.bar(p, o, 0.07, 0.07, 0x4a4650, 0.9, 4); p = o; } }
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (let y = Math.max(bot, 0) + 0.4, i = 0; y < top - 0.2; y += 0.42, i++) { const e = i % 2 ? 0.16 : -0.16, p = V(s.c.x + dx * R * 0.9 + dz * e, y, s.c.z + dz * R * 0.9 + dx * e); b.bar(p, p.clone().add(V(dx * 0.42, 0.03, dz * 0.42)), 0.035, 0.03, PALE, 0.95, 5); }
  b.box(ID, s.c.x, top - 0.05, s.c.z, R * 0.74, 0.05, R * 0.74, OAK, 0.9);
}
