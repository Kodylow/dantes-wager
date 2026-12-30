import type { V3 } from '../../types.ts';
import { clamp, v } from '../../math.ts';

/** "All the land, that whilom here emerged, / For fear of him made of the sea a veil, / And came to our hemisphere" (34.122-124). It is the day of his fall again round Dante, and what was too slow to flee is caught at the middle with the sea that it had drawn over itself, frozen as it ran. Each piece lies on the little sphere bent to it, is ground he can run on, and stays until a blow of the hand tears it off: "and back recoiled".
 *  Its own frame: x to the side, z along, metres over the ground; height straight out from the middle of the ball. No quaternions here and no state of Dante's; `sphere.ts` lays these on the ball. */
/** A whaleback of bare rock, a whirlpool frozen as it turned, a sea that stood up to break, a natural arch, a tor with a way up it, a stack. */
export type Kind = 'back' | 'whirl' | 'wave' | 'arch' | 'tor' | 'stack';
/** THE SWITCH. Off: the ball is ice alone, 17 m to its middle. On: it is 25 m, the lands lie on it and are solid. The rules are done and tried by the bots; it must stay off until the picture draws them, or he would run into things nobody can see. */
export const LANDS: boolean = false;
/** `waits` in the sky until its time; `falls` until `t` reaches `due`; `lies`; `torn` off, `t` seconds ago, by a blow that went along `fling`. All directions are of length 1 and in the ball's own frame: `n` where it lies, `f` the way its z points, `from` whence it comes. */
export interface Land { id: number; kind: Kind; n: V3; f: V3; from: V3; t: number; due: number; state: 'waits' | 'falls' | 'lies' | 'torn'; fling: V3 }
export interface Slab { under: number; top: number }

/** The first four lie there when he comes to his feet; then what comes while he runs, and seconds on the ball at which each is seen to come. */
export const COMING: readonly { kind: Kind; at: number }[] = [{ kind: 'back', at: -1 }, { kind: 'whirl', at: -1 }, { kind: 'arch', at: -1 }, { kind: 'wave', at: -1 }, { kind: 'arch', at: 3.2 }, { kind: 'tor', at: 8 }, { kind: 'stack', at: 13 }, { kind: 'back', at: 17.5 }, { kind: 'whirl', at: 22 }, { kind: 'tor', at: 27 }];
export const W = {
  /** Seconds from when it is seen to when it lands, metres a second, what it takes of one who is under it. */ due: 2.5, v: 32, dmg: 14,
  /** Metres from its middle that it covers, for landing, tearing and keeping apart. */ size: { back: 6.5, whirl: 4.8, wave: 5.6, arch: 6.8, tor: 6, stack: 2 } as Record<Kind, number>,
  /** What he steps up without a leap; how tall he is among them. */ step: 0.5, tall: 1.7,
  hull: { long: 5.6, half: 2.8, high: 2.2, beam: 10 }, ring: { r: 4.1, thick: 0.62, high: 1, core: 1.7, stack: 2.3 }, wall: { high: 2.5, half: 0.5 }, arch: { half: 1.75, long: 6.6, rise: 3.3, thick: 0.75 }, drum: { r: 3.2, high: 3, ramp: 8.6, half: 1.35 },
} as const;

/** What of it stands over a place: from so high to so high. */
export function over(kind: Kind, x: number, z: number): Slab[] {
  const a = Math.abs(x), b = Math.abs(z);
  if (kind === 'back') { const H = W.hull, end = clamp((z + H.long + 1.2) / 2.6, 0, 1), w = H.half * Math.sqrt(end); if (z > -H.long - 1 && z < H.long && a < w) return [{ under: 0, top: H.high * Math.sqrt(1 - (a / w) ** 2) * (0.45 + 0.55 * end) }]; /* Past the break only the keel goes on. */ return z >= H.long && z < H.beam && a < 0.42 ? [{ under: H.high - 0.45, top: H.high }] : []; }
  if (kind === 'whirl') { const R = W.ring, l = Math.hypot(x, z), way = Math.atan2(x, z); if (l < R.core) return [{ under: 0, top: R.stack }]; return Math.abs(l - R.r) < R.thick && !(way > 2.2 && way < 2.9) ? [{ under: 0, top: R.high * Math.sqrt(1 - ((l - R.r) / R.thick) ** 2 * 0.8) }] : []; }
  if (kind === 'wave') { const H = W.wall; if (b < H.half && x > -5.2 && x < 5.2 && !(x > 0.7 && x < 3)) return [{ under: 0, top: H.high }]; if (Math.abs(x + 4.8) < H.half && z > 0 && z < 5.6) return [{ under: 0, top: H.high - 0.25 * z }]; return []; }
  if (kind === 'arch') { const A = W.arch; if (a > A.half || b > A.long) return []; const top = A.rise * (1 - (z / A.long) ** 2); return [{ under: b > 3.9 ? 0 : top - A.thick, top }]; }
  if (kind === 'tor') { const D = W.drum, l = Math.hypot(x, z); if (l < D.r) return [{ under: 0, top: l > D.r - 0.7 && z < -1 ? D.high + 1.5 : D.high }]; return z > 0 && z < D.ramp && a < D.half ? [{ under: 0, top: D.high * clamp((D.ramp - z) / (D.ramp - D.r + 0.3), 0, 1) }] : []; }
  return a < 1.35 && b < 0.95 ? [{ under: 0, top: 1.35 }] : a < 0.2 && b < 0.2 ? [{ under: 0, top: 5 }] : [];
}
/** The bulk of it, for the lens to keep out of and see round: limbs from place to place and how thick they are. */
export const BULK: Record<Kind, readonly { a: V3; b: V3; r: number }[]> = {
  back: [{ a: v(0, 0, -5), b: v(0, 0, 5), r: 2.6 }, { a: v(0, 0.9, 5), b: v(0, 0.9, 9), r: 1.9 }, { a: v(0, 1, -5.8), b: v(0, 4.4, -7.4), r: 0.5 }],
  whirl: [{ a: v(-3.4, 0, -2.4), b: v(-3.4, 0, 2.4), r: 1.1 }, { a: v(3.4, 0, -2.4), b: v(3.4, 0, 2.4), r: 1.1 }, { a: v(-2.4, 0, 3.4), b: v(2.4, 0, 3.4), r: 1.1 }, { a: v(-2.4, 0, -3.4), b: v(2.4, 0, -3.4), r: 1.1 }, { a: v(0, 0, 0), b: v(0, 3.6, 0), r: 1.7 }],
  wave: [{ a: v(-4.8, 1, 0), b: v(0.4, 1, 0), r: 1.7 }, { a: v(3.2, 1, 0), b: v(5, 1, 0), r: 1.7 }, { a: v(-4.8, 0.8, 0), b: v(-4.8, 0.4, 5.2), r: 1.6 }],
  arch: [{ a: v(-1.3, 2.6, -2.6), b: v(-1.3, 2.6, 2.6), r: 1 }, { a: v(1.3, 2.6, -2.6), b: v(1.3, 2.6, 2.6), r: 1 }, { a: v(0, 0.6, 4.6), b: v(0, 0, 6), r: 1.8 }, { a: v(0, 0.6, -4.6), b: v(0, 0, -6), r: 1.8 }],
  tor: [{ a: v(0, 0, 0), b: v(0, 1.2, 0), r: 3.3 }, { a: v(-1.8, 3, -2.3), b: v(1.8, 3, -2.3), r: 1.6 }, { a: v(0, 0.4, 4), b: v(0, -0.6, 8), r: 1.5 }],
  stack: [{ a: v(0, 0, 0), b: v(0, 1, 0), r: 1.3 }, { a: v(-1.6, 4.4, 0), b: v(1.6, 4.4, 0), r: 1 }],
};
