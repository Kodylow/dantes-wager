import type { Solid } from '../../../sim/types.ts';
import { clamp } from './stone-geo.ts';
/** Fills `out` for a point of stone and the way it faces: how deep it lies, 0 to 1, and how much of the open air it sees, 1 for all of it. */
export type Air = (x: number, y: number, z: number, nx: number, ny: number, nz: number, out: [number, number]) => void;
const CELL = 6, REACH = 5;
/**
 * The light from all round that still gets in where stones meet, worked out once as the level loads. It steps out from the point along its normal, a hand, a stride and a room's height,
 * and asks at each step how near the nearest stone is: in the open that is as far as it has stepped, in a corner or under an arch it is less.
 */
export function airAmong(solids: readonly Solid[]): Air {
  const cells = new Map<number, number[]>(), key = (i: number, j: number) => (i + 4096) * 8192 + j + 4096, box: number[] = [];
  solids.forEach((s, n) => {
    const c = Math.cos(s.yaw), k = Math.sin(s.yaw), rx = Math.abs(c) * s.h.x + Math.abs(k) * s.h.z + REACH, rz = Math.abs(k) * s.h.x + Math.abs(c) * s.h.z + REACH; box.push(s.c.x, s.c.y, s.c.z, s.h.x, s.h.y, s.h.z, c, k);
    for (let i = Math.floor((s.c.x - rx) / CELL); i <= Math.floor((s.c.x + rx) / CELL); i++) for (let j = Math.floor((s.c.z - rz) / CELL); j <= Math.floor((s.c.z + rz) / CELL); j++) { const q = key(i, j), l = cells.get(q); if (l) l.push(n * 8); else cells.set(q, [n * 8]); }
  });
  const near = (l: number[], x: number, y: number, z: number) => {
    let best = 1e9; for (const b of l) {
      const Y = Math.abs(y - box[b + 1]) - box[b + 4]; if (Y >= best) continue;
      const dx = x - box[b], dz = z - box[b + 2], c = box[b + 6], k = box[b + 7], X = Math.abs(dx * c - dz * k) - box[b + 3], Z = Math.abs(dx * k + dz * c) - box[b + 5]; if (X >= best || Z >= best) continue;
      const m = Math.max(X, Y, Z), d = m <= 0 ? m : Math.sqrt(Math.max(X, 0) ** 2 + Math.max(Y, 0) ** 2 + Math.max(Z, 0) ** 2); if (d < best) best = d;
    } return best;
  };
  return (x, y, z, nx, ny, nz, out) => {
    const l = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!l) { out[0] = 0; out[1] = 1; return; }
    // Rock gnawed back behind its own box starts from where it is.
    const own = Math.min(0, near(l, x, y, z)); let shut = 0;
    for (const [h, k] of STEPS) shut += k * clamp(1 - (near(l, x + nx * h, y + ny * h, z + nz * h) - own) / (h * 0.85), 0, 1);
    out[0] = clamp(-own * 1.6 - 0.1, 0, 0.7) * 0.6 + shut * 0.4; out[1] = 1 - 0.85 * shut;
  };
}
const STEPS = [[0.4, 0.38], [1.5, 0.36], [4.2, 0.26]] as const;
