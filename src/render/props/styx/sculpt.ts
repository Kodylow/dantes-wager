import { Group, type Matrix4 } from 'three/webgpu';
import level, { SEA, WEST } from '../../../levels/styx.ts';
import type { Solid } from '../../../sim/types.ts';
import { Copies, has, stood, type Dress } from '../pieces.ts';

/** What was drawn from our own words and made into figures, set where the level has boxes. Everything here lies inside its box or a hand's breadth outside it, but for what stands in open water.
 *  Without the figures the older stones and plates of `world.ts` are drawn. */
const STONES = ['malebolge/pier1', 'malebolge/pier2', 'malebolge/masonry1', 'malebolge/masonry2'];
const roll = (a: number, b: number, c: number) => { const q = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return q - Math.floor(q); };
const kindOf = (s: Solid) => s.id.split(':')[0], shown = (s: Solid) => s.c.y + s.h.y - Math.max(-1.4, s.c.y - s.h.y);
/** Whether these faces are laid in sculpted stone or iron, so that `world.ts` leaves them out. */
export const clad = (s: Solid) => kindOf(s) === 'stone' && shown(s) >= 3 && Math.min(s.h.x, s.h.z) >= 0.95 && has(...STONES);
export const plated = (s: Solid) => kindOf(s) === 'iron' && shown(s) > 5 && s.h.y >= 0.7 && Math.min(s.h.x, s.h.z) >= 1.4 && has('block');

const STONE: Dress = { grey: 0.5, tint: [2.5, 2.2, 2.1], grain: 1.5 }, IRON: Dress = { grey: 0.2, tint: [2.3, 2.1, 2.15] };
export function sculpt(): Group {
  const g = new Group(), put = new Map<string, Matrix4[]>(), add = (n: string, m: Matrix4) => { const l = put.get(n); if (l) l.push(m); else put.set(n, [m]); };
  level.solids.forEach((s, i) => {
    const w = s.h.x * 2, d = s.h.z * 2, top = s.c.y + s.h.y, bot = Math.max(-1.6, s.c.y - s.h.y);
    if (clad(s)) {
      // A pillar is stood up out of whole drums, from the top down; the last goes under water.
      if (Math.max(w, d) <= 6.6 && Math.max(w, d) / Math.min(w, d) < 1.7) { const tall = (w + d) / 2 * 1.75; for (let y = top - 0.03, k = 0; y > bot; y -= tall, k++) { const odd = roll(i, k, 1) > 0.5; add(STONES[roll(i, k, 2) > 0.5 ? 1 : 0]!, stood(STONES[roll(i, k, 2) > 0.5 ? 1 : 0]!, [s.c.x, y, s.c.z], odd ? [d * 1.09, tall * 1.01, w * 1.09] : [w * 1.09, tall * 1.01, d * 1.09], s.yaw + (odd ? Math.PI / 2 : 0) + (roll(i, k, 3) > 0.5 ? Math.PI : 0), true)); } return; }
      for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
        const L = nx ? d : w, n = Math.max(1, Math.round(L / 7)), l = L / n, H = top - 0.24 - bot, rows = Math.max(1, Math.round(H / 5)), h = H / rows;
        for (let a = 0; a < n; a++) for (let b = 0; b < rows; b++) { const u = (a + 0.5) * l - L / 2, name = STONES[2 + (roll(i, a + nx * 7, b + nz * 5) > 0.5 ? 1 : 0)]!; add(name, stood(name, [s.c.x + nx * (w / 2 - 0.42) + (nx ? 0 : u), bot + b * h, s.c.z + nz * (d / 2 - 0.42) + (nx ? u : 0)], [l * 1.02, h * 1.02, 1.05], Math.atan2(nx, nz) + (roll(a, b, i) > 0.5 ? Math.PI : 0))); }
      }
    }
    if (plated(s)) for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
      const L = nx ? d : w, n = Math.max(1, Math.round(L / 3)), l = L / n, H = top - 0.12 - Math.max(-1, bot), rows = Math.max(1, Math.round(H / 3.1)), h = H / rows;
      // One plate of the figure's flank: its outer skin alone stands proud of the fire. The joints between them are where it shows.
      for (let a = 0; a < n; a++) for (let b = 0; b < rows; b++) { const u = (a + 0.5) * l - L / 2, q = 0.03 + roll(i, a, b) * 0.05; add('block', stood('block', [s.c.x + nx * (w / 2 - 0.16 + q) + (nx ? 0 : u), Math.max(-1, bot) + b * h + 0.03, s.c.z + nz * (d / 2 - 0.16 + q) + (nx ? u : 0)], [0.42, h - 0.09, l - 0.09], Math.atan2(nx, nz) + (roll(b, a, i) > 0.5 ? Math.PI / 2 : -Math.PI / 2))); }
    }
    // The shore of each island goes on under the scum in banks nobody would trust.
    if (kindOf(s) === 'mud' && has('mud')) for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) { const L = nx ? d : w, n = Math.max(1, Math.round(L / 3.6)); for (let a = 0; a < n; a++) { const e = roll(i, a, nx * 3 + nz), u = (a + 0.3 + e * 0.4) * L / n - L / 2, out = 0.5 + roll(a, i, 9) * 0.9; add('mud', stood('mud', [s.c.x + nx * (w / 2 + out) + (nx ? 0 : u), -0.42 - e * 0.12, s.c.z + nz * (d / 2 + out) + (nx ? u : 0)], [3 + e * 1.4, 0.9 + e * 0.3, 4.4 + e * 1.6], Math.atan2(nx, nz) + Math.PI / 2 + (e - 0.5) * 0.9)); } }
  });
  if (has('mooring')) for (const [x, z, h, a] of [[15.2, -47.4, 2.6, 0.12], [21.6, -53.6, 3.2, -0.1], [14.6, -53.2, 2.2, 0.2], [33, -76.4, 2.9, 0.09], [45.4, -147.4, 3, -0.14], [56.6, -148.6, 2.5, 0.2], [57.2, -157.4, 3.4, 0.07], [64, -158, 2.8, -0.12], [41.8, -159.6, 2.4, 0.22], [33.4, -178.4, 3, 0.1], [27.6, -184.2, 2.5, -0.17], [26.4, -178.6, 3.3, 0.06], [-0.4, -186, 2.8, 0.13], [25.8, -186.4, 2.4, -0.1], [2.6, -183.4, 3.2, 0.1], [21.4, -324.5, 3.2, 0.1], [0.8, -340, 3, -0.12]] as const) add('mooring', stood('mooring', [x, -1.6, z], [0.44, h + 1.6, 0.44], x * 3 + z, false, [a, a * 0.7]));
  // Skiffs that got this far and no further.
  if (has('boat')) for (const [x, z, y, yaw, a, b] of [[13.5, -38.8, -0.75, 0.6, 0.1, 0.16], [21, -78.5, -0.9, 2.1, -0.12, 0.2], [45, -96, -0.8, 1.1, 0.08, -0.22], [46.8, -166.5, -0.85, 2.7, 0.14, 0.12], [17, -160, -0.7, 0.2, -0.1, -0.16], [31.5, -190, -0.95, 1.7, 0.2, 0.1], [-6, -196, -0.8, 2.4, 0.1, -0.2], [40, -330, -0.8, 0.9, 0.12, 0.18], [-8, -350, -0.85, 2.2, -0.12, 0.14]] as const) add('boat', stood('boat', [x, y, z], [6, 1.75, 5.85], yaw, false, [a, b]));
  // Great ships, heeled over and going under, where only the eye can go.
  if (has('malebolge/galley')) for (const [x, z, y, yaw, a, b, k] of [[-25, -75, -3.4, 0.7, 0.32, 0.12, 1.15], [88, -98, -4, -0.5, -0.4, -0.14, 1.3], [-22, -140, -3.6, 2.2, 0.28, -0.16, 1.2], [120, -146, -4.6, 0.3, -0.36, 0.2, 1.35], [74, -222, -3.6, 1.2, 0.42, 0.12, 1.2], [52, -262, -4, 0.6, -0.3, -0.18, 1.25], [-20, -268, -3.8, 2.5, 0.36, 0.14, 1.2], [58, -372, -4.2, 0.9, -0.34, 0.16, 1.3]] as const) add('malebolge/galley', stood('malebolge/galley', [x, y, z], [24.5 * k, 10.6 * k, 9.05 * k], yaw, false, [a, b]));
  if (has('spikes')) { const y = 2.75, X = -85 - WEST, Z = -268 - SEA; for (let k = -3; k <= 3; k++) { add('spikes', stood('spikes', [X - 9.35, y, Z + k * 2.6], [2.8, 1.5, 0.5], Math.PI / 2, false, [0, 0])); if (Math.abs(k) < 3) add('spikes', stood('spikes', [X + k * 2.6, y, Z + 9.35], [2.8, 1.5, 0.5])); } }
  const look: Record<string, [Dress, number]> = { block: [IRON, 11], mud: [{ grey: 0.5, tint: [2.6, 2.5, 2.7], rough: 0.8 }, 12], mooring: [{ grey: 0.55, tint: [0.75, 0.72, 0.8] }, 12], boat: [{ grey: 0.3, tint: [1.9, 1.75, 1.7] }, 12], spikes: [{ grey: 0.4, tint: [0.9, 0.8, 0.8] }, 12], 'malebolge/galley': [{ grey: 0.3, tint: [2.2, 1.95, 1.85] }, 14] };
  // Cut into stretches of road, so that what is behind him costs nothing.
  for (const [n, all] of put) { const lots = new Map<string, Matrix4[]>(); for (const m of all) { const k = `${Math.floor(m.elements[14]! / 60)},${m.elements[12]! < -30 ? 0 : 1}`, l = lots.get(k); if (l) l.push(m); else lots.set(k, [m]); } for (const l of lots.values()) { const [d, reach] = look[n] ?? [STONE, 10]; const c = new Copies(n, l, d, reach, !/mud|block|pier|masonry/.test(n) /* the plain heart inside throws the shadow */); c.name = `styx:${n}`; g.add(c); } }
  return g;
}
