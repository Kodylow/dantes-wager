import type { V3 } from '../../sim/types.ts';
import { clamp } from '../../sim/math.ts';
import type { Shot } from '../../story/types.ts';

/** Something violent that happens inside a shot. `at` is how far through the shot, 0 to 1, the same clock the props read as `scene.u`, so a fist and the floor it breaks stay together
 *  however long the line takes to read. Everything that is given happens at once. */
export interface Beat {
  at: number;
  /** The camera is struck: 1 is a giant's footfall ten metres off, 2 the end of a wall. It dies away over `secs`. */
  shake?: number; secs?: number;
  /** Time drops to this share of its speed for so many real seconds: [0.2, 0.6]. */
  slow?: [number, number];
  /** Flame that keeps burning. */
  fire?: Blaze | Blaze[];
  /** Thrown matter: dust, sparks, smoke, a flash. */
  burst?: Burst | Burst[];
  /** Light from above, standing on one spot. */
  shaft?: Shaft;
  /** Light with no flame: it swells as fast as a blow and dies over `secs`. */
  glow?: Glow | Glow[];
  /** Broken stone, thrown and left lying. */
  rubble?: Rubble | Rubble[];
  /** Sounds, by the names in src/audio/sfx. `p` places it; `db` and `rate` bend it; `after` waits, in seconds. */
  sound?: Noise | Noise[];
}
/** `n` tongues over a bed `wide` by `deep` metres, each `size` across and three times as tall. They take `rise` seconds to stand and burn for `secs`. */
export interface Blaze { p: V3; wide?: number; deep?: number; yaw?: number; size: number; n?: number; rise?: number; secs: number; /** Metres a second the tongues climb as they are thrown up. */ lift?: number; power?: number }
/** `wide` metres across. It falls in `rise` seconds. `sign`: metres of the cross that opens in it, if any. */
export interface Shaft { /** Radians from vertical and linear brightness for natural light. */
  tilt?: number; strength?: number; p: V3; wide: number; high?: number; rise?: number; secs: number; colour?: number; sign?: number }
/** A glow this long, in seconds, is no fire but a lamp set for one picture: it burns full from the first frame and goes at the cut. Left standing, the lamps of a long talk would outnumber the lights there are, and the newest face stay dark. */
export const LAMP = 40;
export interface Glow { p: V3; colour: number; power: number; radius: number; secs: number }
/** `size`: metres across, roughly, of what it leaves in the air. `up`: thrown upward instead of outward. */
export interface Burst { p: V3; what: 'dust' | 'sparks' | 'smoke' | 'flash' | 'spray' | 'embers'; size: number; n?: number; up?: boolean; wide?: number; deep?: number; /** What it is made of, for dust, spray and embers. Left out, the level's own. */ tint?: number }
export interface Rubble { p: V3; n: number; /** Metres across of the largest. */ size: number; /** Metres a second. */ speed: number; wide?: number; deep?: number; /** Which way it is mostly thrown; upward if left out. */ dir?: V3; /** Height of the floor it comes to rest on. */ floor: number; tone?: 'stone' | 'ice' | 'earth' | 'bronze' | 'gold' }
export interface Noise { name: string; p?: V3; db?: number; rate?: number; after?: number; ref?: number }

/** The same beat somewhere else, for scenes written about one place and played in another. */
export const carried = (b: Beat, x: number, z: number): Beat => { const one = <T extends { p: V3 }>(o: T): T => ({ ...o, p: { ...o.p, x: o.p.x + x, z: o.p.z + z } }), go = <T extends { p?: V3 }>(q: T | T[] | undefined) => q && list(q).map(o => o.p ? { ...o, p: { ...o.p, x: o.p.x + x, z: o.p.z + z } } : o); return { ...b, shaft: b.shaft && one(b.shaft), glow: go(b.glow), fire: go(b.fire), burst: go(b.burst), rubble: go(b.rubble), sound: go(b.sound) }; };
export const list = <T>(x: T | T[] | undefined): T[] => x === undefined ? [] : Array.isArray(x) ? x : [x];
/** The beats passed between two moments of a shot. The first frame of a shot also gives those at 0. */
export const passed = (s: Shot, from: number, to: number): Beat[] => (s.film?.beats ?? []).filter(b => (b.at > from || from === 0 && b.at === 0) && b.at <= to);

/** Slow motion and blows to the camera, in the director's own hands. */
export class Force {
  private hits: { k: number; t: number; secs: number; seed: number }[] = []; private slow = { depth: 1, hold: 0, t: 9 }; private n = 0;
  clear() { this.hits.length = 0; this.slow.t = 9; this.slow.hold = 0; }
  take(b: Beat) { if (b.shake) this.hits.push({ k: b.shake, t: 0, secs: b.secs ?? 0.5 + b.shake * 0.35, seed: ++this.n * 7.3 }); if (b.slow) this.slow = { depth: b.slow[0], hold: b.slow[1], t: 0 }; }
  /** Share of normal speed now. It drops at once, as a blow lands, and comes back over a third of a second. */
  rate(dt: number) { const s = this.slow; if (s.t > s.hold + 0.35) return 1; s.t += dt; const k = s.t < s.hold ? 1 : clamp(1 - (s.t - s.hold) / 0.35, 0, 1); return 1 + (s.depth - 1) * k * k * (3 - 2 * k); }
  /** Radians of pitch, yaw and roll, and metres up. `dt` is real time: the hand that holds the camera does not slow down with the world. */
  shake(dt: number): [number, number, number, number] {
    let x = 0, y = 0, z = 0, h = 0; for (const q of this.hits) {
      q.t += dt; const left = clamp(1 - q.t / q.secs, 0, 1) ** 2 * q.k, a = q.t * 31 + q.seed; if (!left) continue;
      x += left * 0.011 * (Math.sin(a) + 0.5 * Math.sin(a * 2.17 + 1)); y += left * 0.008 * (Math.sin(a * 0.83 + 2) + 0.5 * Math.sin(a * 1.9)); z += left * 0.006 * Math.sin(a * 0.71 + 4); h += left * 0.035 * Math.sin(a * 1.13 + 3);
    }
    this.hits = this.hits.filter(q => q.t < q.secs); return [x, y, z, h];
  }
}
