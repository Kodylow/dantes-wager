import type { V3 } from '../../types.ts';
import { clamp, v } from '../../math.ts';

/** What fell in after Dante when the centre gave way: the wreck of every fight he has won. Each lies on the little sphere bent to it, is ground he can run on, and stays until a blow of the hand tears it off.
 *  Its own frame: x to the side, z along, metres over the ground; height straight out from the middle of the ball. No quaternions here and no state of Dante's; `sphere.ts` lays these on the ball. */
export type Kind = 'ship' | 'coils' | 'wheel' | 'maze' | 'bridge' | 'tower' | 'axe';
/** THE SWITCH. Off: the ball is ice alone, 17 m to its middle, as it is drawn now. On: it is 25 m, the wrecks lie on it and are solid. The rules are done and tried by the bots; the picture (`place-sphere.ts`) does not draw them yet, so it must stay off until it does, or he would run into things nobody can see. */
export const WRECKS: boolean = false;
/** `waits` in the sky until its time; `falls` until `t` reaches `due`; `lies`; `torn` off, `t` seconds ago, by a blow that went along `fling`. All directions are of length 1 and in the ball's own frame: `n` where it lies, `f` the way its z points, `from` whence it comes. */
export interface Wreck { id: number; kind: Kind; n: V3; f: V3; from: V3; t: number; due: number; state: 'waits' | 'falls' | 'lies' | 'torn'; fling: V3 }
export interface Slab { under: number; top: number }

/** In the order he won them, as far as the first four go; then what comes while he runs, and seconds on the ball at which each is seen to come. */
export const COMING: readonly { kind: Kind; at: number }[] = [{ kind: 'ship', at: -1 }, { kind: 'coils', at: -1 }, { kind: 'wheel', at: -1 }, { kind: 'maze', at: -1 }, { kind: 'bridge', at: 3.2 }, { kind: 'tower', at: 8 }, { kind: 'axe', at: 13 }, { kind: 'bridge', at: 17.5 }, { kind: 'coils', at: 22 }, { kind: 'tower', at: 27 }];
export const W = {
  /** Seconds from when it is seen to when it lands, metres a second, what it takes of one who is under it. */ due: 2.5, v: 32, dmg: 14,
  /** Metres from its middle that it covers, for landing, tearing and keeping apart. */ size: { ship: 6.5, coils: 4.8, wheel: 5.2, maze: 5.6, bridge: 6.8, tower: 6, axe: 2 } as Record<Kind, number>,
  /** What he steps up without a leap; how tall he is among them. */ step: 0.5, tall: 1.7,
  hull: { long: 5.6, half: 2.8, high: 2.2, beam: 10 }, ring: { r: 4.1, thick: 0.62, high: 1, core: 1.7, stack: 2.3 }, wheel: { r: 5.2, hub: 0.5, rim: 0.55, half: 0.45 }, wall: { high: 2.5, half: 0.5 }, arch: { half: 1.75, long: 6.6, rise: 3.3, thick: 0.75 }, drum: { r: 3.2, high: 3, ramp: 8.6, half: 1.35 },
} as const;

/** What of it stands over a place: from so high to so high. */
export function over(kind: Kind, x: number, z: number): Slab[] {
  const a = Math.abs(x), b = Math.abs(z);
  if (kind === 'ship') { const H = W.hull, end = clamp((z + H.long + 1.2) / 2.6, 0, 1), w = H.half * Math.sqrt(end); if (z > -H.long - 1 && z < H.long && a < w) return [{ under: 0, top: H.high * Math.sqrt(1 - (a / w) ** 2) * (0.45 + 0.55 * end) }]; /* Past the break only the keel goes on. */ return z >= H.long && z < H.beam && a < 0.42 ? [{ under: H.high - 0.45, top: H.high }] : []; }
  if (kind === 'coils') { const R = W.ring, l = Math.hypot(x, z), way = Math.atan2(x, z); if (l < R.core) return [{ under: 0, top: R.stack }]; return Math.abs(l - R.r) < R.thick && !(way > 2.2 && way < 2.9) ? [{ under: 0, top: R.high * Math.sqrt(1 - ((l - R.r) / R.thick) ** 2 * 0.8) }] : []; }
  if (kind === 'wheel') { const H = W.wheel; if (b > H.half + 0.25) return []; if (a < 1.75) return [{ under: 0, top: H.hub + H.r }]; const rim = Math.sqrt(Math.max(0, H.r * H.r - a * a)) + H.hub; return a > 4.2 && a < H.r + 0.4 ? [{ under: 0, top: Math.max(0.6, rim) }] : a <= 4.2 ? [{ under: Math.max(0, a + H.hub - 0.3), top: rim }] : []; }
  if (kind === 'maze') { const H = W.wall; if (b < H.half && x > -5.2 && x < 5.2 && !(x > 0.7 && x < 3)) return [{ under: 0, top: H.high }]; if (Math.abs(x + 4.8) < H.half && z > 0 && z < 5.6) return [{ under: 0, top: H.high - 0.25 * z }]; return []; }
  if (kind === 'bridge') { const A = W.arch; if (a > A.half || b > A.long) return []; const top = A.rise * (1 - (z / A.long) ** 2); return [{ under: b > 3.9 ? 0 : top - A.thick, top }]; }
  if (kind === 'tower') { const D = W.drum, l = Math.hypot(x, z); if (l < D.r) return [{ under: 0, top: l > D.r - 0.7 && z < -1 ? D.high + 1.5 : D.high }]; return z > 0 && z < D.ramp && a < D.half ? [{ under: 0, top: D.high * clamp((D.ramp - z) / (D.ramp - D.r + 0.3), 0, 1) }] : []; }
  return a < 1.35 && b < 0.95 ? [{ under: 0, top: 1.35 }] : a < 0.2 && b < 0.2 ? [{ under: 0, top: 5 }] : [];
}
/** The bulk of it, for the lens to keep out of and see round: limbs from place to place and how thick they are. */
export const BULK: Record<Kind, readonly { a: V3; b: V3; r: number }[]> = {
  ship: [{ a: v(0, 0, -5), b: v(0, 0, 5), r: 2.6 }, { a: v(0, 0.9, 5), b: v(0, 0.9, 9), r: 1.9 }, { a: v(0, 1, -5.8), b: v(0, 4.4, -7.4), r: 0.5 }],
  coils: [{ a: v(-3.4, 0, -2.4), b: v(-3.4, 0, 2.4), r: 1.1 }, { a: v(3.4, 0, -2.4), b: v(3.4, 0, 2.4), r: 1.1 }, { a: v(-2.4, 0, 3.4), b: v(2.4, 0, 3.4), r: 1.1 }, { a: v(-2.4, 0, -3.4), b: v(2.4, 0, -3.4), r: 1.1 }, { a: v(0, 0, 0), b: v(0, 3.6, 0), r: 1.7 }],
  wheel: [{ a: v(-4, 1.2, 0), b: v(4, 1.2, 0), r: 1.1 }, { a: v(-2.6, 3.4, 0), b: v(2.6, 3.4, 0), r: 1.2 }, { a: v(0, 0, 0), b: v(0, 5, 0), r: 0.9 }],
  maze: [{ a: v(-4.8, 1, 0), b: v(0.4, 1, 0), r: 1.7 }, { a: v(3.2, 1, 0), b: v(5, 1, 0), r: 1.7 }, { a: v(-4.8, 0.8, 0), b: v(-4.8, 0.4, 5.2), r: 1.6 }],
  bridge: [{ a: v(-1.3, 2.6, -2.6), b: v(-1.3, 2.6, 2.6), r: 1 }, { a: v(1.3, 2.6, -2.6), b: v(1.3, 2.6, 2.6), r: 1 }, { a: v(0, 0.6, 4.6), b: v(0, 0, 6), r: 1.8 }, { a: v(0, 0.6, -4.6), b: v(0, 0, -6), r: 1.8 }],
  tower: [{ a: v(0, 0, 0), b: v(0, 1.2, 0), r: 3.3 }, { a: v(-1.8, 3, -2.3), b: v(1.8, 3, -2.3), r: 1.6 }, { a: v(0, 0.4, 4), b: v(0, -0.6, 8), r: 1.5 }],
  axe: [{ a: v(0, 0, 0), b: v(0, 1, 0), r: 1.3 }, { a: v(-1.6, 4.4, 0), b: v(1.6, 4.4, 0), r: 1 }],
};
