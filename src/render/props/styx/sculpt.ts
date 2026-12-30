import { type Group as Stand, Group, type Matrix4 } from 'three/webgpu';
import level, { SEA, WEST } from '../../../levels/styx.ts';
import type { Solid } from '../../../sim/types.ts';
import { Copies, has, single, stood, type Dress } from '../pieces.ts';

/** What was drawn from our own words and made into figures, set where the level has boxes. Everything here lies inside its box or a hand's breadth outside it, but for what stands in open water.
 *  Without the figures the older stones and plates of `world.ts` are drawn. */
const STONES = ['malebolge/pier1', 'malebolge/pier2', 'malebolge/masonry1', 'malebolge/masonry2'];
const roll = (a: number, b: number, c: number) => { const q = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return q - Math.floor(q); };
const kindOf = (s: Solid) => s.id.split(':')[0], shown = (s: Solid) => s.c.y + s.h.y - Math.max(-1.4, s.c.y - s.h.y);
/** Whether these faces are laid in sculpted stone or iron, so that `world.ts` leaves them out. */
export const clad = (s: Solid) => kindOf(s) === 'stone' && shown(s) >= 3 && Math.min(s.h.x, s.h.z) >= 0.95 && has(...STONES);
export const plated = (s: Solid) => kindOf(s) === 'iron' && shown(s) > 5 && s.h.y >= 0.7 && Math.min(s.h.x, s.h.z) >= 1.4 && has('block');

const STONE: Dress = { grey: 0.5, tint: [2.5, 2.2, 2.1], grain: 1.5 }, IRON: Dress = { grey: 0.2, tint: [2.3, 2.1, 2.15] };
const OAK: Dress = { grey: 0.35, tint: [1.55, 1.42, 1.4] }, SAIL: Dress = { grey: 0.45, tint: [1.7, 1.6, 1.6] };
const CA = 'violence/pieces/cliff-a', CB = 'violence/pieces/cliff-b', CLIFF: Dress = { grey: 0.6, tint: [1.15, 1.08, 1.05], grain: 1.7 };
export const rocky = () => has(CA, CB);
/** The malign gray shores (7.108): the wall of the circle above, and the gully the fount has cut in it. From, to, metres to one lump, bulge. */
export const SHORES: [[number, number, number], [number, number, number], number, number][] = [[[-62, -2, 63], [66, 118, 92], 3.4, 9], [[-60, -2, 6], [-12.5, 96, 66], 3, 4.5], [[13, -2, 10], [64, 88, 66], 3, 4.5], [[-150, -2, -4], [-56, 84, 80], 5, 12], [[60, -2, -2], [170, 92, 80], 5, 12], [[-34, -2, -7], [-11, 62, 9], 2.4, 4], [[15, -2, -9], [38, 55, 12], 2.4, 4]];
/** The hulks nobody will reach, clear of every leap: x, z, yaw, length, and how far she has rolled. `marsh.ts` raises masts over them. */
export const WRECKS: [number, number, number, number, number][] = [[-24, -74, 0.7, 26, 0.2], [90, -74, -0.5, 30, -0.25], [108, -112, 0.9, 24, 0.3], [-20, -132, 2.2, 34, -0.2], [118, -140, 0.3, 30, 0.2], [70, -212, 1.2, 32, -0.3], [-42, -178, 0.2, 28, 0.25], [-60, -226, 1.4, 30, 0.2], [48, -240, 0.6, 26, -0.2], [104, -205, 2, 28, 0.2], [8, -122, 1.1, 18, 0.35], [-16, -282, 0.5, 26, 0.3], [46, -296, 2.4, 32, -0.25], [-34, -322, 1.7, 28, 0.2], [58, -352, 0.9, 30, 0.25]];
/** Yards that `marsh.ts` has hung on far masts, each a place for a sail. */
export const YARDS: Matrix4[] = [];
export const hoist = (a: { x: number; y: number; z: number }, e: { x: number; y: number; z: number }) => { const L = Math.hypot(e.x - a.x, e.z - a.z); YARDS.push(stood('sail', [(a.x + e.x) / 2, (a.y + e.y) / 2 + L * 0.03, (a.z + e.z) / 2], [L * 1.02, L * 0.5, L * 0.13], Math.atan2(-(e.z - a.z), e.x - a.x), true, [0, Math.atan2(e.y - a.y, L)])); };
export const wrecked = () => has('bow', 'stern', 'hull1', 'hull2', 'ribs1', 'ribs2', 'sail');
/** A bow whose cut end stands at (x, z) and which points along `yaw` (0 is towards +Z). `y`: her keel. */
const bowAt = (x: number, y: number, z: number, yaw: number, long: number, tall: number, beam: number, lean: [number, number] = [0, 0]) => stood('bow', [x + Math.sin(yaw) * long / 2, y, z + Math.cos(yaw) * long / 2], [long, tall, beam], yaw + Math.PI / 2, false, lean);
/** The bow and the sail of the ship that goes down under him: they move with her. */
export function listing(at: { x: number; z: number; w: number; d: number; top: number }, yard: [number, number, number]): Stand | null {
  if (!wrecked()) return null; const g = new Group(), put = (n: string, m: Matrix4, d: Dress) => { const o = single(n, d); o.applyMatrix4(m); g.add(o); };
  put('bow', bowAt(at.x, at.top - 7.2, at.z + at.d / 2 - 0.35, 0, 12.5, 17.5, at.w + 1.2), OAK); put('sail', stood('sail', yard, [10.5, 5.2, 1.5], 0.06, true, [0, -0.08]), SAIL); return g;
}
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
  if (rocky()) {
    const face = (x: number, z: number, nx: number, nz: number, L: number, top: number, bot: number, wide: number, tall: number, thick: number, out: number, k: number) => {
      const n = Math.max(1, Math.round(L / wide)), l = L / n; for (let a = 0; a < n; a++) for (let y = top, b = 0; y > bot; b++) {
        const e = roll(a + k, b, x + z), f = roll(b, a + k, x - z), h = tall * (0.8 + e * 0.5), u = (a + 0.5) * l - L / 2 + (b ? (f - 0.5) * l * 0.4 : 0), o = out + (b ? f * Math.min(thick, 3) * 0.3 : 0);
        add(e > 0.45 ? CB : CA, stood(e > 0.45 ? CB : CA, [x + nx * o + (nx ? 0 : u), y - (b ? 0 : f * 0.05 * tall * (tall > 12 ? 1 : 0)), z + nz * o + (nx ? u : 0)], [l * (wide > 10 ? 1.16 : 1.3), h, thick], Math.atan2(nx, nz) + (f > 0.5 ? Math.PI : 0) + (e - 0.5) * 0.14, true)); y -= h * 0.8;
      }
    };
    SHORES.forEach(([lo, hi], i) => { const X = (lo[0] + hi[0]) / 2, Z = (lo[2] + hi[2]) / 2, big = 17; const shy = i ? 6 : 0; face(X + Math.sign(X) * shy / 2, lo[2], 0, -1, hi[0] - lo[0] - shy, hi[1], -2, big, 24, 9, i ? -1 : -5, i); if (i && X < 0) face(hi[0], Z, 1, 0, hi[2] - lo[2], hi[1], -2, big, 24, 8, -3.2, i + 20); if (i && X > 0) face(lo[0], Z, -1, 0, hi[2] - lo[2], hi[1], -2, big, 24, 8, -3.2, i + 40); });
    // The steps he comes down by. The brink of each stays where his foot finds it.
    level.solids.forEach((s, i) => { if (kindOf(s) !== 'rock' || s.h.y < 2) return; const top = s.c.y + s.h.y, bot = Math.max(-2, s.c.y - s.h.y); for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) { const L = nx ? s.h.z * 2 : s.h.x * 2; if (s.climb && nz > 0) continue; face(s.c.x + nx * (nx ? s.h.x : 0), s.c.z + nz * (nz ? s.h.z : 0), nx, nz, L, top + 0.02, bot, 6, 8, 2.6, -0.75, i * 7 + nx + nz * 3); } });
  }
  if (has('mooring')) for (const [x, z, h, a] of [[15.2, -47.4, 2.6, 0.12], [21.6, -53.6, 3.2, -0.1], [14.6, -53.2, 2.2, 0.2], [33, -76.4, 2.9, 0.09], [45.4, -147.4, 3, -0.14], [56.6, -148.6, 2.5, 0.2], [57.2, -157.4, 3.4, 0.07], [64, -158, 2.8, -0.12], [41.8, -159.6, 2.4, 0.22], [33.4, -178.4, 3, 0.1], [27.6, -184.2, 2.5, -0.17], [26.4, -178.6, 3.3, 0.06], [-0.4, -186, 2.8, 0.13], [25.8, -186.4, 2.4, -0.1], [2.6, -183.4, 3.2, 0.1], [21.4, -324.5, 3.2, 0.1], [0.8, -340, 3, -0.12]] as const) add('mooring', stood('mooring', [x, -1.6, z], [0.44, h + 1.6, 0.44], x * 3 + z, false, [a, a * 0.7]));
  // Skiffs that got this far and no further.
  if (has('boat')) for (const [x, z, y, yaw, a, b] of [[13.5, -38.8, -0.75, 0.6, 0.1, 0.16], [21, -78.5, -0.9, 2.1, -0.12, 0.2], [45, -96, -0.8, 1.1, 0.08, -0.22], [46.8, -166.5, -0.85, 2.7, 0.14, 0.12], [17, -160, -0.7, 0.2, -0.1, -0.16], [31.5, -190, -0.95, 1.7, 0.2, 0.1], [-6, -196, -0.8, 2.4, 0.1, -0.2], [40, -330, -0.8, 0.9, 0.12, 0.18], [-8, -350, -0.85, 2.2, -0.12, 0.14]] as const) add('boat', stood('boat', [x, y, z], [6, 1.75, 5.85], yaw, false, [a, b]));
  // Great ships, heeled over and going under, where only the eye can go.
  if (has('malebolge/galley') && !wrecked()) for (const [x, z, y, yaw, a, b, k] of [[-25, -75, -3.4, 0.7, 0.32, 0.12, 1.15], [88, -98, -4, -0.5, -0.4, -0.14, 1.3], [-22, -140, -3.6, 2.2, 0.28, -0.16, 1.2], [120, -146, -4.6, 0.3, -0.36, 0.2, 1.35], [74, -222, -3.6, 1.2, 0.42, 0.12, 1.2], [52, -262, -4, 0.6, -0.3, -0.18, 1.25], [-20, -268, -3.8, 2.5, 0.36, 0.14, 1.2], [58, -372, -4.2, 0.9, -0.34, 0.16, 1.3]] as const) add('malebolge/galley', stood('malebolge/galley', [x, y, z], [24.5 * k, 10.6 * k, 9.05 * k], yaw, false, [a, b]));
  if (wrecked()) {
    const { x, z } = { x: 66.2, z: -170 }; add('bow', bowAt(x + 0.5, -3.6, z, -Math.PI / 2, 12, 14.5, 14.6)); add('bow', bowAt(64, -5.6, -188.2, Math.PI, 12, 18, 13)); add('bow', bowAt(8, -5.2, -325.4, 0, 10, 13, 11)); add('bow', bowAt(42.7, -5.6, -54, Math.PI / 2, 11, 17.5, 11));
    add('stern', stood('stern', [98, -4.6, -188.3], [11, 14.4, 13.4], Math.PI / 2)); add('stern', stood('stern', [31, -4, -350.2], [10, 11, 9.6], Math.PI / 2));   // the ends of ships whose decks he does stand on
    // Drowned hulls close by the road.
    for (const [n, x, z, y, L, yaw, a, b] of [['hull2', 13, -72, -2.1, 15, 2.5, 0.22, 0.05], ['hull1', 53, -88, -2.4, 17, 0.5, -0.32, 0.06], ['hull1', 40, -167, -2.2, 15, 1.9, 0.3, -0.06], ['hull2', 84, -196, -2.6, 18, -0.4, 0.26, 0.08], ['hull2', -10, -196, -2.4, 17, 0.9, -0.3, 0.04]] as const) add(n, stood(n, [x, y, z], [L, L * 0.39, L * 0.4], yaw, false, [a, b]));
    WRECKS.forEach(([x, z, yaw, L, roll], i) => {
      const k = i % 5; if (k === 3) { add('stern', stood('stern', [x, -4.5, z], [L * 0.5, L * 0.36, L * 0.46], yaw, false, [roll, 0.16])); return; }
      if (k === 1) { add('bow', bowAt(x, -4.2, z, yaw, L * 0.62, L * 0.62, L * 0.5, [roll, 0.1])); return; }
      const n = k % 4 ? 'hull1' : 'hull2'; add(n, stood(n, [x, -L * 0.13, z], [L, L * 0.39, L * 0.38], yaw + Math.PI / 2, false, [roll, 0.07 * (i % 2 ? 1 : -1)]));
    });
    // What is left of the drowned ship's side, round the fight; and frames along the shore.
    for (let i = 0; i < 3; i++) { add(i % 2 ? 'ribs1' : 'ribs2', stood(i % 2 ? 'ribs1' : 'ribs2', [70 + i * 7.2, -1.5, -161.9], [7.4, 4.1, 1.7], 0, false, [-0.12, 0])); add(i % 2 ? 'ribs2' : 'ribs1', stood(i % 2 ? 'ribs2' : 'ribs1', [70 + i * 7.2, -1.5, -178.1], [7.4, 4.1, 1.7], Math.PI, false, [-0.12, 0])); }
    for (const [x, z, yaw, L, s] of [[17.6, -62.5, 0.9, 7, -1.2], [48.4, -66, 1.7, 9, -1.4], [19.4, -94.5, 0.35, 8, -1.3], [41.6, -92, 1.2, 8, -1.4], [40.6, -143, 0.5, 8, -1.2], [21, -145, 2.4, 7, -1.3], [49.5, -163, 0.3, 8, -1.4], [35.5, -190, 0.2, 9, -1.3], [2.6, -172.5, 0.5, 8, -1.4], [-7, -340, 1.5, 9, -1.3], [23, -346, 1.3, 7, -1.4]] as const) { const n = roll(x, z, 4) > 0.5 ? 'ribs1' : 'ribs2'; add(n, stood(n, [x, s, z], [L, L * 0.44, L * 0.24], yaw, false, [(roll(z, x, 2) - 0.5) * 0.5, 0.06])); }
    // Sails, where there is a yard for them.
    for (const m of YARDS) add('sail', m);
    for (const [x, y, z, L, yaw] of [[69, 11.35, -154, 9.6, 0], [41, 5.95, -66, 9.4, Math.PI / 2], [76.6, 6.3, -181.2, 8.6, 0], [86.4, 6.3, -178.9, 8.2, Math.PI]] as const) add('sail', stood('sail', [x, y, z], [L, L * 0.46, L * 0.14], yaw, true));
  }
  if (has('spikes')) { const y = 2.75, X = -85 - WEST, Z = -268 - SEA; for (let k = -3; k <= 3; k++) { add('spikes', stood('spikes', [X - 9.35, y, Z + k * 2.6], [2.8, 1.5, 0.5], Math.PI / 2, false, [0, 0])); if (Math.abs(k) < 3) add('spikes', stood('spikes', [X + k * 2.6, y, Z + 9.35], [2.8, 1.5, 0.5])); } }
  const look: Record<string, [Dress, number]> = { [CA]: [CLIFF, 14], [CB]: [CLIFF, 12], block: [IRON, 11], mud: [{ grey: 0.5, tint: [2.6, 2.5, 2.7], rough: 0.8 }, 12], mooring: [{ grey: 0.55, tint: [0.75, 0.72, 0.8] }, 12], boat: [{ grey: 0.3, tint: [1.9, 1.75, 1.7] }, 12], bow: [OAK, 16], stern: [OAK, 14], hull1: [{ grey: 0.45, tint: [1.7, 1.6, 1.6] }, 14], hull2: [{ grey: 0.5, tint: [1.3, 1.2, 1.25] }, 14], ribs1: [OAK, 12], ribs2: [OAK, 12], sail: [SAIL, 14], spikes: [{ grey: 0.4, tint: [0.9, 0.8, 0.8] }, 12], 'malebolge/galley': [{ grey: 0.3, tint: [2.2, 1.95, 1.85] }, 14] };
  // Cut into stretches of road, so that what is behind him costs nothing.
  for (const [n, all] of put) { const lots = new Map<string, Matrix4[]>(); for (const m of all) { const k = `${Math.floor(m.elements[14]! / 60)},${m.elements[12]! < -30 ? 0 : 1}`, l = lots.get(k); if (l) l.push(m); else lots.set(k, [m]); } for (const l of lots.values()) { const [d, reach] = look[n] ?? [STONE, 10]; const c = new Copies(n, l, d, reach, !/mud|block|pier|masonry|cliff/.test(n) /* the plain heart inside throws the shadow */); c.name = `styx:${n}`; g.add(c); } }
  return g;
}
