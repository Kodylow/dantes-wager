import type { Solid, V3 } from '../../types.ts';
import { rng, v } from '../../math.ts';

/** Every measure of the Minotaur's fight, in metres and seconds, shared by the sim and the picture. All of it is in the fight's own frame: the middle of the court is the origin,
 *  Dante comes in from +Z, the passage and the slide are at -Z, and yaw 0 faces -Z as everywhere in the game. `world` in asterion.ts turns a point of this frame into the level's. */
export const A = {
  /** On all fours: `p` is under the middle of the body. On two legs it is under the hips. */
  size: { half: 1.5, long: 3, tall: 5, head: 3.9, front: 4.6, hump: { f: 1.3, y: 5.3 }, scale: 4.4 },
  /** The court is square. `keep`: how near its edge the middle of him goes. */
  court: { half: 20, keep: 16.4 },
  /** The Labyrinth: six by six, each cell wide enough to step out of his way in. */ cell: 20 / 3, cells: 6, wall: { tall: 7, thick: 1.1 }, pier: { half: 0.95, tall: 9 },
  slide: { z0: -26, stride: 3, wide: 12, drop: 0.36, n: 72 },
} as const;

/** His clips: seconds, and the second at which the blow falls. `loop` ones run round. */
export const CLIPS = {
  birth: { dur: 3 }, 'quad-idle': { dur: 2.4, loop: true }, idle: { dur: 3, loop: true }, walk: { dur: 1.5, loop: true }, charge: { dur: 0.6, loop: true }, 'charge-in': { dur: 0.8 }, skid: { dur: 1.7 },
  gore: { dur: 1.5, hit: 0.55 }, rear: { dur: 2.4, hit: 1.55 }, bite: { dur: 1.6, hit: 0.52 }, buck: { dur: 3, loop: true }, 'stagger-run': { dur: 0.87, loop: true }, backhandL: { dur: 1.7, hit: 0.72 }, backhandR: { dur: 1.7, hit: 0.72 }, slam: { dur: 2.1, hit: 0.98 }, grab: { dur: 1.8, hit: 0.62 },
  stuck: { dur: 1.6, loop: true }, unhorn: { dur: 1.9, hit: 0.62 }, hook: { dur: 1.6, hit: 0.7 }, straight: { dur: 1.4, hit: 0.56 }, headbutt: { dur: 1.5, hit: 0.6 }, stagger1: { dur: 0.9 }, stagger2: { dur: 1.5 }, stagger3: { dur: 2.3 }, kneel: { dur: 1.8 },
} as const satisfies Record<string, { dur: number; hit?: number; loop?: true }>;
export type ClipId = keyof typeof CLIPS;

/** A wall that he comes through. `of`: the ruins of the first court, or the Labyrinth. `at`: seconds into the rising when it comes up. */
export interface Wall { id: string; of: 'ruin' | 'maze'; p: V3; yaw: number; /** Length, height, thickness. */ w: number; h: number; d: number; at: number }
/** What is left of a wall or pier. `up` 0 to 1 out of the ground; `broken`: where, which way it was driven, and how long ago. */
export interface Stand { up: number; broken: { at: V3; dir: V3; t: number } | null }
const ruin = (i: number, x: number, z: number, w: number, h: number, yaw: number): Wall => ({ id: `ruin${i}`, of: 'ruin', p: v(x, 0, z), yaw, w, h, d: 1, at: 0 });
const RUINS = [ruin(0, -8, 5, 6, 3.6, 0.2), ruin(1, 8.5, 6, 5.5, 4.2, -0.35), ruin(2, -11, -5, 6, 4, 1.35), ruin(3, 10.5, -5.5, 6, 3.4, 1.8), ruin(4, 14.5, -14.5, 6, 4.4, -0.7), ruin(5, 7.5, 13, 5, 3.2, -0.25), ruin(6, 14, 13, 5, 3.8, 0.8), ruin(7, -14.5, 13.5, 5, 3.6, -0.7)];

const MID = (A.cells - 1) / 2, cellNo = (x: number) => Math.max(0, Math.min(A.cells - 1, Math.round(x / A.cell + MID)));
export const cellAt = (i: number, j: number) => v((i - MID) * A.cell, 0, (j - MID) * A.cell);
export const cellOf = (p: V3) => ({ i: cellNo(p.x), j: cellNo(p.z) });
/** Knossos: a true maze, one way between any two places, until he makes others. */
const MAZE: Wall[] = (() => {
  const r = rng(1204), n = A.cells, open = new Set<string>(), seen = new Set(['3,3']), path = [[3, 3]];
  while (path.length) { const [i, j] = path[path.length - 1], ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => [i + x, j + z]).filter(([x, z]) => x >= 0 && z >= 0 && x < n && z < n && !seen.has(`${x},${z}`)); if (!ways.length) { path.pop(); continue; } const [x, z] = ways[Math.floor(r() * ways.length)]; seen.add(`${x},${z}`); open.add(x !== i ? `x${Math.min(i, x)}${j}` : `z${i}${Math.min(j, z)}`); path.push([x, z]); }
  const out: Wall[] = [], add = (id: string, p: V3, yaw: number) => { if (!open.has(id)) out.push({ id, of: 'maze', p, yaw, w: A.cell, h: A.wall.tall, d: A.wall.thick, at: 0.1 + Math.hypot(p.x, p.z) * 0.1 }); };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = cellAt(i, j); if (i < n - 1) add(`x${i}${j}`, v(c.x + A.cell / 2, 0, c.z), Math.PI / 2); if (j < n - 1) add(`z${i}${j}`, v(c.x, 0, c.z + A.cell / 2), 0); }
  return out;
})();
export const WALLS: readonly Wall[] = [...RUINS, ...MAZE];
/** The wall between two neighbouring cells, if the maze has one there. */
export const between = (i: number, j: number, x: number, z: number) => x !== i ? `x${Math.min(i, x)}${j}` : `z${i}${Math.min(j, z)}`;
/** The piers of the double axe. They stand when all else has fallen, and hold a horn fast. */
export const PIERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => ({ id: `pier${i}`, p: v(x * 2 * A.cell, 0, z * 2 * A.cell), at: 1.2 + i * 0.12 }));

/** The slide. The Labyrinth goes down the mountain in islands, one before another, each eight slabs from the last: six of stone and two of fire. */
export interface Step { i: number; p: V3; yaw: number; gap: boolean; bar: boolean }
const bend = (u: number) => 6 * Math.sin(u * 0.11);
/** The middle of the way `u` slabs down it. */
export const wayAt = (u: number): V3 => v(bend(Math.max(0, u)), -A.slide.drop * Math.max(0, u), A.slide.z0 - u * A.slide.stride);
export const wayYaw = (u: number) => u < 0 ? 0 : Math.atan2(-(bend(u + 0.5) - bend(u - 0.5)), A.slide.stride);
/** How far down the way a point is, in slabs. */
export const alongOf = (p: V3) => (A.slide.z0 - p.z) / A.slide.stride;
/** A piece of the palace that carries him. `a`, `b`: its first and last slab. `c`: the middle of its floor, at rest. On those with `duel` the bull turns and fights. */
export interface Isle { k: number; a: number; b: number; c: V3; yaw: number; duel: boolean; /** Seams the fire comes up by. `f`: metres forward of the middle; `r0`, `r1`: from where to where across it, metres to the right. */ rifts: { f: number; r0: number; r1: number; at: number }[] }
export const PITCH = 8, STONE = 6, /** One row of its floor, metres: a little more than a slab, so that a leap over the fire is five metres and not six. */ ROW = 3.15, ISLE = { long: STONE * ROW / 2, wide: A.slide.wide / 2 } as const;
const DUELS = [2, 6];
export const ISLES: Isle[] = Array.from({ length: A.slide.n / PITCH }, (_, k) => { const a = k * PITCH, mid = a + (STONE - 1) / 2, s = k % 2 ? 1 : -1, W = ISLE.wide; return { k, a, b: a + STONE - 1, c: wayAt(mid), yaw: wayYaw(mid), duel: DUELS.includes(k), rifts: k === 0 ? [] : DUELS.includes(k) ? [{ f: 0, r0: s > 0 ? 0.6 : -W, r1: s > 0 ? W : -0.6, at: 0 }, { f: -4.5, r0: s > 0 ? -W : 0.6, r1: s > 0 ? -0.6 : W, at: 1.9 }, ...(k > 3 ? [{ f: 4.4, r0: s > 0 ? -W : 0.6, r1: s > 0 ? -0.6 : W, at: 3.1 }] : [])] : [{ f: k % 3 ? -2 : 3.4, r0: s > 0 ? 0 : -W, r1: s > 0 ? W : 0, at: k * 0.7 }] }; });
/** The island that slab is of. */
export const isleOf = (u: number) => ISLES[Math.max(0, Math.min(ISLES.length - 1, Math.floor(u / PITCH + 0.5 / PITCH)))];
/** What an island is doing: metres to its right, and up; metres it leans up for each metre forward, and to the right; 0 to 1 how far it has swung off out of his way. */
export interface Lean { x: number; y: number; pitch: number; roll: number; off: number }
export const OFF = { x: 15, y: -3.4 } as const;
/** A place on an island: `f` metres forward of its middle, `r` to its right, on its floor. */
export function onIsle(s: Isle, l: Lean, f: number, r: number): V3 { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), x = r + l.x + l.off * OFF.x * (s.k % 2 ? 1 : -1); return v(s.c.x + x * c - f * n, s.c.y - f * A.slide.drop / A.slide.stride + l.y + l.off * OFF.y + f * l.pitch + r * l.roll, s.c.z - x * n - f * c); }
/** And back: how far forward and to the right of its middle a point is. */
export function toIsle(s: Isle, l: Lean, p: { x: number; z: number }) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), x = p.x - s.c.x, z = p.z - s.c.z; return { f: -x * n - z * c, r: x * c - z * n - l.x - l.off * OFF.x * (s.k % 2 ? 1 : -1) }; }
/** The fire's clock: seconds from one time to the next, of warning, and of burning. */
export const RIFT = { every: 4, warn: 1.15, burn: 1.1 } as const;
/** Less than 0: nothing; 0 to 1: it glows and spits; 1 to 2: it stands up out of the stone. */
export const riftNow = (t: number, at: number) => { const q = ((t + at) % RIFT.every + RIFT.every) % RIFT.every; return q < RIFT.warn ? q / RIFT.warn : q < RIFT.warn + RIFT.burn ? 1 + (q - RIFT.warn) / RIFT.burn : -1; };
const BARS = [11, 35, 43, 67], LEVEL: Lean = { x: 0, y: 0, pitch: 0, roll: 0, off: 0 };
export const STEPS: Step[] = Array.from({ length: A.slide.n }, (_, i) => {
  const s = ISLES[Math.floor(i / PITCH)], o = i - s.a - STONE, n = ISLES[s.k + 1]; if (o < 0) return { i, p: onIsle(s, LEVEL, (i - s.a - (STONE - 1) / 2) * ROW, 0), yaw: s.yaw, gap: false, bar: BARS.includes(i) };
  // Over the fire: from the brink of one to the brink of the next.
  const a = onIsle(s, LEVEL, ISLE.long, 0), b = n ? onIsle(n, LEVEL, -ISLE.long, 0) : wayAt(A.slide.n), k = (o + 0.5) / (PITCH - STONE); return { i, p: v(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k), yaw: Math.atan2(a.x - b.x, a.z - b.z), gap: true, bar: false };
});
/** The boxes an island is walked on: so many across, and so many to a slab. Small ones, so that a lean is a slope to the foot. */
export const CELLS = { across: 6, along: 2 } as const;
/** The mouth of the passage, where the way ends. Its floor belongs to the level. */
export const PASSAGE = { p: v(wayAt(A.slide.n).x, wayAt(A.slide.n).y, wayAt(A.slide.n).z - 3.4), w: 12, d: 10 };

/** What is done to him. 1 is his own doing: he bites it, a third deeper each time. */
export type Wound = 'forearm' | 'hump' | 'shoulder' | 'cheek' | 'ribs';
/** The ids his body is made with. */
export const WOUND_ID: Record<Wound, number> = { forearm: 1, hump: 2, shoulder: 3, cheek: 4, ribs: 5 };
export const WOUNDS = Object.keys(WOUND_ID) as Wound[];
/** A run of steps with Dante on him or face to face with him, each carried by a button. */
/** What the poem says of him, word for word (Longfellow). */
export const SAID = { breathes: { text: 'The infamy of Crete', ref: [12, 12, 12] }, sent: { text: 'Get thee gone, beast', ref: [12, 19, 19] }, staggers: { text: 'Who cannot walk, but staggers here and there', ref: [12, 24, 24] }, run: { text: 'Run to the passage', ref: [12, 26, 26] } } as const satisfies Record<string, { text: string; ref: [number, number, number] }>;
export type RideId = 'neck' | 'bout' | 'taken';
/** One of the fourteen. */
export interface Soul { p: V3; yaw: number; /** Seconds since he was caught, or -1 while he runs. */ dead: number; vel: V3; to: V3 }

export const box = (id: string, c: V3, hx: number, hy: number, hz: number, yaw = 0): Solid => ({ id, c: { ...c }, h: v(hx, hy, hz), yaw, skin: 'masonry', hidden: true });
