import type { V3 } from '../../types.ts';
import { clamp, lerp, v } from '../../math.ts';

/** Measures that rules and picture share for the fall with Geryon (docs/GERYON.md). Metres and seconds.
 *  The frame falls with Dante: he stays near its middle and the shaft goes up past him. `depth` is how far he has fallen; a thing fixed to the rock at depth `s` stands at y = depth - s. */
export const F = {
  /** The shaft: half its breadth, and how far from its middle Dante may go. */ wall: 46, room: 9,
  /** Metres a second downward: wide, as he is, and head first. */ fall: { wide: 20, own: 26, dive: 34 },
  /** The river of blood that falls beside them, on the right (17.118-119). */ river: { x: 31, z: -12, r: 6.5 },
  /** The rock he lies on at first: its edge, and the place to mount him. */ brink: 33, mount: v(6.2, 0, 40), /** Seconds in which he comes up out of the dark and over it. */ rise: 4.4,
  /** Of his body: metres from brow to fork, one joint to the metre. */ long: 36,
  /** Where Dante sits, and Virgil behind him: joints. */ seat: 11, virgil: 13.4,
  /** The four cords that hold the hide on: joints. */ cords: [10, 13, 16, 19] as readonly number[],
  /** Of the third body: thickness of a coil, and how high one turn of it stands. */ coil: { r: 8, turn: 26 },
} as const;
/** How high his back stands over the middle of him, and half his breadth, joint by joint: off the sculpture. */
const BACK = [1.2, 1.9, 2.2, 2.2, 2.2, 2.2, 2.25, 2.6, 2.78, 2.76, 2.5, 2.27, 2.04, 1.77, 1.66, 1.5, 1.48, 1.34, 1.22, 1.18, 1.06, 1.02, 0.98, 1, 0.97, 0.83, 0.66, 0.36, 0.2, 0.15, 0.15, 0.2, 0.3, 0.4, 0.4, 0.3, 0.1];
export const back = (i: number, x = 0) => { i = clamp(i, 0, 36); const k = Math.min(35, Math.floor(i)); return lerp(BACK[k], BACK[k + 1], i - k) - 0.15 * x * x; };
export const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
export const mix = (a: V3, b: V3, k: number): V3 => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
export const add = (a: V3, b: V3, k = 1): V3 => v(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k);
export const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: V3, b: V3): V3 => v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const len = (a: V3) => Math.hypot(a.x, a.y, a.z);
export const dist = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const unit = (a: V3, or: V3 = v(0, 0, 1)): V3 => { const l = len(a); return l > 1e-6 ? v(a.x / l, a.y / l, a.z / l) : or; };
/** What is left of `a` across `t`. */
export const across = (a: V3, t: V3, or: V3 = v(1, 0, 0)): V3 => { const q = add(a, t, -dot(a, t)); return len(q) > 1e-4 ? unit(q) : unit(add(or, t, -dot(or, t))); };

export type RideId = 'seat' | 'skin' | 'pale' | 'end';
type Ask = 'attack' | 'interact' | 'jump' | 'dodge';
export interface Beat { dur: number; ask?: Ask; n?: number; /** It comes whether he is ready or not: answer inside this many seconds. */ fuse?: number; /** What a slow answer costs. */ dmg?: number; cue: string; hint?: string }
/** What is staged. A beat that asks waits for its button, `n` times. */
export const RIDES: Record<RideId, Beat[]> = {
  // He mounts; the beast goes backward like a boat from the shore (17.100-105); a hundred slow circles; the just man looks round, and smiles, and rolls over.
  seat: [{ dur: 1.5, cue: 'up' }, { dur: 4.2, cue: 'back' }, { dur: 7.2, cue: 'circle' }, { dur: 2, cue: 'smile' }, { dur: 1.5, cue: 'over' }],
  // The hide comes off whole and has him. He cuts his way out from inside.
  skin: [{ dur: 1.5, cue: 'off' }, { dur: 0.55, ask: 'attack', n: 4, cue: 'cut', hint: '{attack} {attack} {attack} Cut your way out' }, { dur: 1.3, cue: 'out' }],
  // On the thing that was in it: through the arch, through the blood, along the wall, and open from the neck down.
  pale: [{ dur: 1.0, cue: 'on' }, { dur: 0.8, ask: 'dodge', fuse: 1.5, dmg: 16, cue: 'arch', hint: '{dodge} Down' }, { dur: 1.9, cue: 'blood' }, { dur: 0.9, ask: 'jump', fuse: 1.5, dmg: 16, cue: 'wall', hint: '{jump} Off the stone' }, { dur: 0.7, ask: 'attack', n: 3, cue: 'neck', hint: '{attack} {attack} {attack} Open it' }, { dur: 2.2, cue: 'slit' }, { dur: 1.1, cue: 'off' }],
  // One thrust through all three; and he is made to do his errand.
  end: [{ dur: 1.0, cue: 'turn' }, { dur: 1.5, cue: 'throat' }, { dur: 2.4, cue: 'three' }, { dur: 2.6, cue: 'groan' }, { dur: 3, cue: 'fold' }, { dur: 6.5, cue: 'bear' }, { dur: 2.6, cue: 'set' }, { dur: 2, cue: 'away' }, { dur: 2.5, cue: 'rest' }],
};
