import type { Solid } from '../../../sim/types.ts';
import { DEPTH, DIKE, dikeTop, DITCH, FIRST } from '../../../levels/malebolge/layout.ts';
import { clamp, hash, noise, smooth, Soup } from './stone-geo.ts';

/** The rings run straight past the playable strips, then curl away toward the well on both sides. */
const EAST = 70, WEST = -370, FAR = 420;
const C = [0.1, 0.103, 0.115] as const;
export const bend = (x: number) => { const d = x > EAST ? x - EAST : x < WEST ? WEST - x : 0; return d * d / 620; };
const zOf = (n: number) => FIRST - n * (DITCH + DIKE) + DIKE;

export function vista(stones: Solid[]): Soup[] {
  const out = [0, 1, 2, 3].map(() => new Soup()), pick = (x: number) => out[x < WEST ? 0 : x < -150 ? 1 : x < EAST ? 2 : 3];
  /** Is there anything playable within `m` metres of this stretch of dike? Rings keep clear of it, so nothing false looks walkable. */
  const busy = (x: number, za: number, zb: number, m: number) => stones.some(s => { const r = Math.max(s.h.x, s.h.z); return Math.abs(s.c.x - x) < (s.yaw ? r : s.h.x) + m && s.c.z + s.h.z > zb - 2 && s.c.z - s.h.z < za + 2; });
  // Broken dikes.
  for (let n = 0; n <= 10; n++) {
    const za = n ? zOf(n) : FIRST + 40, zb = n === 10 ? zOf(10) - 34 : n ? za - DIKE : FIRST, y = dikeTop(n), hi = 16, lo = 26, w = za - zb;
    // Outline from the outer foot, over the top, to the inner foot, stepped like quarried beds.
    const prof: [number, number, number][] = [[2.5, -hi, 0], [1.2, -11, 0], [1.8, -10.5, 0.2], [0.5, -5.5, 0], [0.9, -5, 0.3], [0, -1.6, 0], [0.2, -1.2, 0.3], [-0.5, 0, 1], [-w * 0.35, 0.2, 0], [-w * 0.65, -0.1, 0], [-w + 0.5, 0, 1], [-w - 0.2, -1.4, 0.3], [-w, -1.9, 0], [-w - 1, -7, 0.3], [-w - 0.6, -7.6, 0], [-w - 1.9, -14, 0.2], [-w - 1.4, -14.6, 0], [-w - 3, -lo, 0]];
    let run: number[] = [];
    const flush = () => { for (let i = 0; i + 1 < run.length; i++) { const o = pick(run[i]); o.grid(1, prof.length - 1, (a, j) => {
      const x = run[i + a], end = (i + a === 0 || i + a === run.length - 1) && x > WEST - FAR + 9 && x < EAST + FAR - 9, [dz, dy, e] = prof[j], b = bend(x), k = (noise(x * 0.31, dy * 0.5, n * 7) - 0.5) * 2 + (hash(Math.floor(x / 6), Math.floor(j / 2), n) - 0.5) * 1.7 + (hash(Math.round(x), j, n) - 0.5) * 0.4;
      const ruin = Math.floor(smooth(0.55, 0.85, noise(x * 0.07, n * 3.1, 8) + hash(Math.round(x / 5), n, 9) * 0.12) * 5) * 1.9 + (end ? 5 : 0) + (busy(x, za, zb, 13) ? 9 : 0), top = dy > -2;                // stretches have fallen in
      return o.vert(x + (end ? 0 : (hash(j, Math.round(x), n) - 0.5) * 1.1), y + dy - (top ? ruin : 0) + (top ? 0 : (hash(Math.round(x), n, j) - 0.5) * 0.8), za + dz - b + (Math.abs(dy) > 0.5 ? k : k * 0.35), C, e * 0.7, 0, 0, Math.max(0, -dy - 1));
    }); } run = []; };
    for (let x = WEST - FAR; x <= EAST + FAR; x += Math.abs(bend(x)) > 60 ? 9 : x > 80 || x < -380 ? 6 : 4.4) { if (busy(x, za, zb, 1.5)) flush(); else run.push(x); } flush();
  }
  // Ditch beds, a little below the playable ones, so nothing opens on empty air. The tenth is open where its floor has fallen in.
  for (let n = 1; n <= 10; n++) if (n !== 2 && n !== 5) { const za = zOf(n) + DITCH + 3, y = dikeTop(n - 1) - DEPTH - 1.6; for (let x = WEST - FAR; x < EAST + FAR; x += 14) if (n < 10 || x < -300 || x > -259) pick(x).grid(1, 4, (a, j) => { const X = x + a * 14, z = za - j * 9 - bend(X); return pick(x).vert(X, y + (noise(X * 0.2, n, z * 0.2) - 0.5) * 1.8, z, [0.07, 0.068, 0.068], 0, 0, 0, 0); }, false); }
  // Bridges, set like the spokes of a wheel. Every one that crosses the sixth ditch is down (23.136).
  for (const [i, x0] of [-560, -480, -408, -205, -150, -95, -10, 128, 200, 290].entries()) for (let n = 1; n <= 10; n++) {
    const za = zOf(n) + DITCH, zb = zOf(n), b = bend(x0); if (busy(x0, za + 8, zb - 8, 14)) continue;
    const o = pick(x0), y0 = dikeTop(n - 1), y1 = dikeTop(n), broken = n === 6 || hash(i, n, 3) < 0.35, N = 14, half = 3;
    const part = (from: number, to: number) => { if (to <= from) return; const at = (j: number, side: number, low: boolean) => { const t = j / N, z = za + 1 - (za - zb + 2) * t - b, deck = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 2.4 + (hash(j, i, n) - 0.5) * 0.4, arch = Math.abs(((t * 2) % 1) * 2 - 1); return o.vert(x0 + side * (half + (hash(j, i + 40, n + (low ? 9 : 0)) - 0.5) * 0.8), low ? deck - 1.6 - Math.pow(arch, 3) * 14 : deck, z, C, low ? 0 : 0.8, 0, 1, low ? 5 : 0); };
      o.grid(to - from, 1, (a, s) => at(from + a, s ? 1 : -1, false)); o.grid(to - from, 1, (a, s) => at(from + a, s ? 1 : -1, true), true); for (const s of [-1, 1]) o.grid(to - from, 1, (a, l) => at(from + a, s, !!l), s < 0); for (const [j, f] of [[from, true], [to, false]] as const) o.grid(1, 1, (a, l) => at(j, a ? 1 : -1, !!l), f); };
    if (broken) { const g = 3 + Math.floor(hash(i, n, 4) * 3); part(0, g); part(N - g + 1, N); } else part(0, N);
  }
  // The high hard bank (18.8) where the road begins; the sky's own cliffs carry it round.
  const o = [out[0], out[1], out[2], out[3]], zc = FIRST + 44;
  for (let x = -207; x < 207; x += 9) { const s = pick(x); s.grid(1, 16, (a, j) => {
    const X = x + a * 9, away = smooth(82, 100, Math.abs(X)), y = -28 + j * 8.5 * (1 - smooth(85, 205, Math.abs(X)) * 0.8), but = Math.pow(noise(X * 0.045, 1, 4), 2) * 26, z = zc + 16 - away * 10 - bend(X) - away * but * (1 - j / 26) + j * 1.1 + (hash(j, Math.round(X), 2) - 0.5) * 3 + (hash(j, 77, 1) - 0.5) * 4;
    return s.vert(X, y + (hash(Math.round(X), j, 6) - 0.5) * 3, z, C, 0, 0, 0, clamp(0, 0, 1));
  }, true); }
  return o;
}
