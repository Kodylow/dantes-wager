/** What keeps a face from being a mask: he blinks, his eyes dart and settle, he draws breath, his brows never rest quite even; he bares his teeth when he strikes and shuts his eyes when he is struck; and when he speaks his lips follow his own voice.
 *  Only numbers go in and come out, so it can be tested and needs no picture. */
import type { Mood } from '../../story/types.ts';
import { C, CONTROLS, type Control, LIPS, MOODS } from './controls.ts';

export interface Acting {
  /** What is on his mind. */ mood: Mood;
  /** 0 to 1: the fight is in him. It dies away slowly. */ ire: number;
  /** 0 to 1: he is putting his weight into a blow at this moment. */ strike: number;
  /** 0 to 1: he has just been hit. */ hurt: number;
  /** 0 to 1: how hard he is breathing. */ toil: number;
  /** Where he looks from his own head, in radians, left and up; null when at nothing. */ gaze: readonly [number, number] | null;
  /** The mouth of what he is saying, in the order of LIPS, or null. `soon`: seconds until he begins, while he draws breath for it. */ lips: ArrayLike<number> | null; soon?: number;
  /** He is dead. */ dead?: boolean;
}
export const REST: Acting = { mood: 'calm', ire: 0, strike: 0, hurt: 0, toil: 0, gaze: null, lips: null };
const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** Shutting takes 70 ms, he stays shut for 35, opening takes 150. */
const SHUT = 0.07, HELD = 0.035, OPEN = 0.15;
export const lid = (t: number) => t < 0 ? 0 : t < SHUT ? sm(t / SHUT) : t < SHUT + HELD ? 1 : t < SHUT + HELD + OPEN ? 1 - sm((t - SHUT - HELD) / OPEN) ** 0.8 : 0;
const LIP = LIPS.map(n => C[n]), SNARL: Partial<Record<Control, number>> = { noseL: 0.72, noseR: 0.5, upperUpL: 0.62, upperUpR: 0.34, browDownL: 0.9, browDownR: 0.78, squint: 0.45, cheek: 0.3, lowerDown: 0.12 }, EFFORT: Partial<Record<Control, number>> = { jaw: 0.3, stretch: 0.62, lowerDown: 0.5, upperUpL: 0.72, upperUpR: 0.58, noseL: 0.85, noseR: 0.72, browDownL: 1, browDownR: 0.92, squint: 0.6, cheek: 0.55 };
/** Brows and mouth corners drift by themselves, each at its own slow pace. */
const DRIFT: [Control, number, number][] = [['browDownL', 0.07, 0.21], ['browDownR', 0.07, 0.17], ['browIn', 0.05, 0.13], ['frownL', 0.05, 0.11], ['frownR', 0.05, 0.15], ['squint', 0.08, 0.19], ['press', 0.09, 0.09], ['suck', 0.1, 0.07]];
/** How fast each part answers, a second: lids and lips at once, brows with weight. */
const RATE = CONTROLS.map(n => /blink|look/.test(n) ? 60 : /brow|squint|cheek|nose|suck/.test(n) ? 11 : 16);

const LEAST = CONTROLS.map(n => n.startsWith('brow') ? -0.3 : 0);

export class Life {
  /** What to show, in the order of CONTROLS. */ readonly out = new Float32Array(CONTROLS.length);
  /** Which way both eyes point from the head: left and up, in radians. */ yaw = 0; pitch = 0;
  private now = new Float32Array(CONTROLS.length); private s: number; private t = 0; private next = 1.4; private wink = -1; private shift = 0; private dart: [number, number] = [0, 0]; private wander: [number, number] = [0, 0]; private to: [number, number] = [0, 0]; private stray = 0; private breath = 0; private voice = 0; private loud = 0;
  constructor(seed = 1) { this.s = (seed * 7919 + 17) % 2147483647 || 1; this.breath = this.rnd(); }
  private rnd() { return (this.s = this.s * 16807 % 2147483647) / 2147483647; }
  /** He blinks now, if his eyes are open. */
  blink() { if (this.wink < 0) this.wink = 0; }
  /** The eyes and brows are where they should be at once: after a cut. */
  settle(a: Acting) { this.wink = -1; this.next = 0.6 + this.rnd() * 2; this.step(a, 0, true); }
  step(a: Acting, dt: number, now = false): Float32Array {
    this.t += dt; const o = this.out, w = this.now, talks = a.lips !== null, fight = clamp(a.ire);
    // --- eyes: a new point every so often, reached in a fiftieth of a second, and a little after the one before
    this.shift -= dt; if (this.shift <= 0) { const calm = 1 - fight; this.shift = 0.28 + this.rnd() * (a.gaze ? 1.5 : 2.4) * (0.45 + 0.55 * calm); const r = this.rnd(), k = 0.012 + 0.035 * this.rnd(), at = this.rnd() * Math.PI * 2; /* to one eye, the other, or the mouth of whom he looks at */ this.dart = a.gaze ? r < 0.7 ? [(this.rnd() < 0.5 ? 1 : -1) * 0.022 + Math.cos(at) * 0.008, Math.sin(at) * 0.01] : [Math.cos(at) * 0.012, -0.05] : [Math.cos(at) * k, Math.sin(at) * k * 0.6]; }
    // Who speaks looks away to think, and comes back for the end of what he says. Who listens does not.
    this.stray -= dt; if (this.stray <= 0) { const off = a.gaze ? talks && this.rnd() < 0.45 : this.rnd() < 0.6; this.wander = off && fight < 0.3 ? [(this.rnd() - 0.5) * (a.gaze ? 0.42 : 0.3), (this.rnd() - 0.62) * 0.2] : [0, 0]; this.stray = off ? 0.5 + this.rnd() * 1.1 : 1.4 + this.rnd() * 3; }
    const g = a.gaze ?? [0, 0], far = [clamp(g[0] + this.dart[0] + this.wander[0], -0.62, 0.62), clamp(g[1] + this.dart[1] + this.wander[1], -0.42, 0.34)] as [number, number], leap = Math.hypot(far[0] - this.to[0], far[1] - this.to[1]); this.to = far;
    if (leap > 0.2 && this.rnd() < 0.6) this.blink(); const k = now ? 1 : 1 - Math.exp(-dt * 55); this.yaw += (far[0] - this.yaw) * k; this.pitch += (far[1] - this.pitch) * k;
    // --- lids
    this.next -= dt; if (this.next <= 0) { this.blink(); this.next = this.rnd() < 0.12 ? 0.32 : (talks ? 1.3 : 2) + this.rnd() * (talks ? 2.8 : fight > 0.4 ? 5.5 : 4); } if (this.wink >= 0) { this.wink += dt; if (this.wink > SHUT + HELD + OPEN + 0.02) this.wink = -1; }
    // --- breath: 13 a minute at rest, 36 after a hard fight, a gasp before he speaks
    this.breath = (this.breath + dt * (0.22 + 0.38 * clamp(a.toil))) % 1; const b = this.breath, air = b < 0.4 ? sm(b / 0.4) : 1 - sm((b - 0.4) / 0.6), gasp = a.soon !== undefined && a.soon > 0 && a.soon < 0.35 ? Math.sin(Math.PI * (1 - a.soon / 0.35)) : 0;
    const want = this.want; want.fill(0); const lay = (m: Partial<Record<Control, number>>, q: number) => { for (const n in m) want[C[n as Control]] += m[n as Control]! * q; }, snarl = fight * (1 - a.hurt);
    lay(MOODS[a.mood], (1 - fight) * (1 - a.hurt)); lay(SNARL, snarl * (1 - a.strike) * (0.72 + 0.28 * Math.sin(this.t * 1.9))); lay(EFFORT, a.strike * (1 - a.hurt)); lay(MOODS.pain, a.hurt); for (const [n, q, f] of DRIFT) want[C[n]] += q * Math.sin(this.t * f * 6.283 + C[n]) * Math.sin(this.t * f * 2.17 + 1.3 * C[n]);
    const hard = clamp(a.toil); want[C.jaw] += air * (0.015 + 0.13 * hard) + gasp * 0.16; want[C.lowerDown] += air * 0.12 * hard; want[C.noseL] += air * 0.05 * (1 + hard); want[C.noseR] += air * 0.05 * (1 + hard); want[C.suck] += air * 0.12 * (1 + 2 * hard); want[C.browIn] += gasp * 0.15;
    // --- speech: the lips are the voice's; what he feels stays round them. The brow goes up with the loud syllables.
    this.voice += ((talks ? 1 : 0) - this.voice) * (now ? 1 : 1 - Math.exp(-dt * 14)); if (talks) { const j = a.lips![0]; this.loud += (j - this.loud) * (1 - Math.exp(-dt * 9)); want[C.browIn] += 0.5 * this.loud; want[C.browOutL] += 0.45 * this.loud; want[C.browOutR] += 0.32 * this.loud; want[C.squint] += 0.1; } else this.loud *= Math.exp(-dt * 6);
    if (a.dead) { want.fill(0); want[C.jaw] = 0.16; want[C.blinkL] = 0.45; want[C.blinkR] = 0.55; this.yaw *= 0.9; }
    for (let i = 0; i < w.length; i++) w[i] += (want[i] - w[i]) * (now ? 1 : 1 - Math.exp(-dt * (a.strike > 0.4 || a.hurt > 0.4 ? RATE[i] * 2 : RATE[i])));
    o.set(w); if (this.voice > 0.001) LIP.forEach((c, i) => { const own = w[c], said = talks ? a.lips![i] : 0; o[c] = own * (1 - this.voice * (c === C.jaw || c === C.close ? 1 : 0.65)) + said * this.voice; });
    // The lids lie on the eye: they go down with it and up with it.
    const down = clamp(-this.pitch / 0.42), up = clamp(this.pitch / 0.34); o[C.lookDown] += down; o[C.lookUp] += up; const shut = a.dead ? 0 : lid(this.wink), late = a.dead ? 0 : lid(this.wink - 0.012); o[C.blinkL] = Math.max(o[C.blinkL], shut); o[C.blinkR] = Math.max(o[C.blinkR], late); const s = Math.max(shut, late); o[C.lookDown] *= 1 - s; o[C.wide] *= 1 - s; o[C.squint] *= 1 - s;
    for (let i = 0; i < o.length; i++) o[i] = clamp(o[i], LEAST[i], 1.1); return o;
  }
  private want = new Float32Array(CONTROLS.length);
}
