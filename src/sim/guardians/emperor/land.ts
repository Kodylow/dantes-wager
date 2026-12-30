import type { V3 } from '../../types.ts';
import { v } from '../../math.ts';
import { SHAPE } from './land-shape.ts';

/** "All the land, that whilom here emerged, / For fear of him made of the sea a veil, / And came to our hemisphere" (34.122-124). It is the day of his fall again round Dante, and what was too slow to flee is caught at the middle with the sea that it had drawn over itself, frozen as it ran. Each piece lies on the little sphere bent to it, is ground he can run on, and stays until a blow of the hand tears it off: "and back recoiled".
 *  Its own frame: x to the side, z along, metres over the ground; height straight out from the middle of the ball. No quaternions here and no state of Dante's; `sphere.ts` lays these on the ball. */
/** A whaleback of bare rock, a whirlpool frozen as it turned, a sea that stood up to break, a natural arch, a tor with a way up it, a stack. */
export type Kind = 'back' | 'whirl' | 'wave' | 'arch' | 'tor' | 'stack';
/** THE SWITCH. Off: the ball is ice alone, 17 m to its middle. On: it is 25 m, the lands lie on it and are solid. The rules are done and tried by the bots. */
export const LANDS: boolean = true;
/** `waits` in the sky until its time; `falls` until `t` reaches `due`; `lies`; `torn` off, `t` seconds ago, by a blow that went along `fling`. All directions are of length 1 and in the ball's own frame: `n` where it lies, `f` the way its z points, `from` whence it comes. */
export interface Land { id: number; kind: Kind; n: V3; f: V3; from: V3; t: number; due: number; state: 'waits' | 'falls' | 'lies' | 'torn'; fling: V3 }
export interface Slab { under: number; top: number }

/** The first four lie there when he comes to his feet; then what comes while he runs, and seconds on the ball at which each is seen to come. */
export const COMING: readonly { kind: Kind; at: number }[] = [{ kind: 'back', at: -1 }, { kind: 'whirl', at: -1 }, { kind: 'arch', at: -1 }, { kind: 'wave', at: -1 }, { kind: 'arch', at: 3.2 }, { kind: 'tor', at: 8 }, { kind: 'stack', at: 13 }, { kind: 'back', at: 17.5 }, { kind: 'whirl', at: 22 }, { kind: 'tor', at: 27 }];
export const W = {
  /** Seconds from when it is seen to when it lands, metres a second, what it takes of one who is under it. */ due: 2.5, v: 32, dmg: 14,
  /** Metres from its middle that it covers, for landing, tearing and keeping apart. */ size: { back: 6.5, whirl: 4.8, wave: 5.6, arch: 6.8, tor: 6, stack: 2 } as Record<Kind, number>,
  /** What he steps up without a leap; how tall he is among them. */ step: 0.5, tall: 1.7,
} as const;

/** What of it stands over a place: from so high to so high. Read from the sculpture itself (`land-shape.ts`), between the marks as the ground runs there. */
export function over(kind: Kind, x: number, z: number): Slab[] {
  const S = SHAPE[kind], i = x * 4 + S.nx, j = z * 4 + S.nz, w = 2 * S.nx + 1, l = 2 * S.nz + 1, a = Math.floor(i), b = Math.floor(j), u = i - a, t = j - b, at = (p: number, q: number, k: number) => p < 0 || q < 0 || p >= w || q >= l ? 0 : (S.rows.charCodeAt((q * w + p) * 3 + k) - 35) / 14, n = [a + (u > 0.5 ? 1 : 0), b + (t > 0.5 ? 1 : 0)] as const;
  // Between four marks the ground runs on, unless one of them is a step away: that is an edge, and it stands where the nearest mark has it.
  const run = (k: number) => { const h = at(n[0], n[1], k); if (h < 0.12) return 0; let sum = 0, much = 0; for (const [p, q, m] of [[a, b, (1 - u) * (1 - t)], [a + 1, b, u * (1 - t)], [a, b + 1, (1 - u) * t], [a + 1, b + 1, u * t]] as const) { const y = at(p, q, k); if (y >= 0.12 && Math.abs(y - h) < 0.45) { sum += y * m; much += m; } } return much ? sum / much : h; };
  const out: Slab[] = [], low = run(0), high = run(2); if (low > 0) out.push({ under: 0, top: low }); if (high > 0) out.push({ under: run(1), top: high }); return out;
}
/** The bulk of it, for the lens to keep out of and see round: limbs from place to place and how thick they are. */
export const BULK: Record<Kind, readonly { a: V3; b: V3; r: number }[]> = {
  back: [{ a: v(0, -1, -4), b: v(0, -1, 4), r: 2.1 }],
  whirl: [{ a: v(-3.4, -0.4, -2.4), b: v(-3.4, -0.4, 2.4), r: 1.2 }, { a: v(3.4, -0.4, -2.4), b: v(3.4, -0.4, 2.4), r: 1.2 }, { a: v(-2.4, -0.4, 3.4), b: v(2.4, -0.4, 3.4), r: 1.2 }, { a: v(-2.4, -0.4, -3.4), b: v(2.4, -0.4, -3.4), r: 1.2 }, { a: v(0, 0, 0), b: v(0, 2.3, 0), r: 1.1 }],
  wave: [{ a: v(-4, 1, 0), b: v(4, 1, 0), r: 1.7 }],
  arch: [{ a: v(0, 0.4, -5), b: v(0, 3.4, -2.4), r: 0.9 }, { a: v(0, 3.9, -2), b: v(0, 3.9, 2), r: 0.9 }, { a: v(0, 0.4, 5), b: v(0, 2.8, 2.6), r: 1.1 }],
  tor: [{ a: v(-1.6, 0, 0), b: v(1.6, 0, 0), r: 2.7 }, { a: v(0, 0.4, 4), b: v(0, -0.6, 7), r: 1.3 }],
  stack: [{ a: v(0, 0, 0), b: v(0, 4.6, 0), r: 1.2 }],
};
