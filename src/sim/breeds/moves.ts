import type { CastMove } from '../arsenal/types.ts';
import type { Hit } from '../combat/moves.ts';

/** What each circle has that no other has. See docs/CIRCLES.md. */
export type BreedId = 'carried' | 'clasped' | 'hurler';
const hit = (from: number, to: number, way: Hit['way'], dmg: number, poise: number, react: Hit['react'], push: number, stop: number, reach: number, arc: number): Hit => ({ from, to, way, dmg, poise, react, push, stop, reach, arc });
const still = { from: 0, to: 0, m: 0 }, own = { near: 0, far: 0, go: still, warp: 0, weight: 0 };
/** Weight 0: the ring on the ground never picks these. The breed begins them itself and moves the body through them. */
export const BREED_MOVES: Record<BreedId, Record<string, CastMove>> = {
  carried: {
    /** Hangs, turns, comes down through him and climbs away. */
    swoop: { ...own, tell: 'white', dur: 1.62, hits: [hit(0.96, 1.08, 'thrust', 22, 26, 'stagger', 2.2, 5, 1.7, 1.3)], track: 0.78, open: 1.1 },
    /** Thrown by the giant: he did not choose it. */
    missile: { ...own, tell: 'white', dur: 1.02, hits: [hit(0.52, 0.66, 'thrust', 40, 60, 'down', 4, 8, 1.7, 1.4)], track: 0.3, open: 0.68 },
  },
  clasped: { whirl: { ...own, tell: 'red', dur: 2.5, hits: [hit(1.06, 1.22, 'left', 22, 60, 'down', 3.4, 8, 2.1, Math.PI)], track: 0.82, open: 1.34 } },
  hurler: { heave: { ...own, tell: 'white', dur: 2.2, hits: [], track: 1.1, open: 1.3 } },
};
export const BREED = {
  /** The Carried. `r`, `h`: how far from him and how high they ride. `v`: metres a second. `gap`: seconds between two dives, by how many ride. `foot`: seconds on foot before the wind has him again. */
  carried: { r: [7.5, 11], h: [2.5, 4.4], turn: 1.05, v: 12, pull: 30, gap: [2.4, 1.9, 1.5, 1.25, 1.1], foot: [5, 8], far: 14, warn: 0.5, lift: 9 },
  clasped: { r: 6.5, h: 2.7, spin: 7.5, half: 0.62, v: 10, every: [3.4, 5], foot: 9, heal: 9, whole: 0.25, meet: 2.1, /** Up on their stone: metres above it, how much faster they mend, how long they stay if nobody comes, and how near is near. */ hover: 1.5, brood: 2.2, stay: 26, found: 8 },
  hurler: { every: [4.2, 6], near: 5, far: 24, reach: 16, take: 0.4, loose: 1.15 },
  /** What the storm does to a body thrown up into it: taken after so many metres. */
  storm: { side: 0.8, up: 0.95, top: 12, take: 8 },
} as const;
