import type { Enemy } from '../../sim/sim.ts';
import type { RivalPhase } from '../../sim/rivals/rivals.ts';
import type { V3 } from '../../sim/types.ts';
import { layers, type Layer } from './blows.ts';
import { swell, VOWEL, type Clip } from './dsp.ts';
import type { Recipe } from './foley.ts';
import type { PlayOpt } from './mixer.ts';

/** The giants, hounds and archers who come back. Each has a voice for what only he does, so that it can be known with the eyes shut, and none of it is a word.
 *  Whoever has lost his head speaks from wherever it is. The times are those of sim/rivals/forms.ts, and a test holds the two together. */
const great = (c: Clip, at: number, dur: number, f0: (u: number) => number, amp: number, peak: number, rough = 3) => { for (const [k, g] of [[1, 1], [0.5, 0.8], [1.5, 0.3]] as const) c.throat({ at, dur, amp: amp * g, f0: u => k * f0(u), v0: VOWEL.o, v1: VOWEL.u, breath: 0.4, rough, env: swell(peak, 0.8) }); };
export const RIVALS: Record<string, Recipe> = {
  /** Something heavy is lifted by someone who has no breath to spare for it. */
  r_heave: { dur: 0.9, db: -14, takes: 3, make: c => { const f = c.r(0.92, 1.08); great(c, 0, 0.85, u => (56 + 40 * u * u) * f, 1.4, 0.72); c.noise({ dur: 0.85, f: [380, 1100], q: 0.8, amp: 0.7, rough: 24, env: swell(0.75, 1) }); c.drive(1.9); } },
  /** One turn of a head along the ground: the mouth comes up, and goes under. */
  r_growl: { dur: 0.42, db: -13, takes: 5, make: c => { const f = c.r(0.88, 1.12); for (const [k, g] of [[1, 1], [0.5, 0.9]] as const) c.throat({ dur: 0.4, amp: 1.5 * g, f0: u => k * (62 + 14 * Math.sin(Math.PI * u)) * f, v0: VOWEL.m, v1: VOWEL.a, breath: 0.35, rough: 5, env: swell(0.45, 0.7) }); c.noise({ dur: 0.4, f: [260, 700], q: 0.9, amp: 0.6, rough: 38, env: swell(0.45, 0.9) }); c.drive(2.6); } },
  /** With the whole back in it. */
  r_grunt: { dur: 0.6, db: -13, takes: 4, make: c => { const f = c.r(0.92, 1.08); great(c, 0, 0.55, u => (92 - 34 * u) * f, 1.5, 0.14); c.noise({ dur: 0.45, f: [1200, 380], q: 0.7, amp: 0.8, rough: 26, env: swell(0.1, 1) }); c.drive(2.3); } },
  /** It climbs for a second, and what it climbs to is the stamp. */
  r_groan: { dur: 1.15, db: -12, takes: 2, make: c => { const f = c.r(0.95, 1.05); great(c, 0, 1.1, u => (66 + 92 * u ** 1.5) * f, 1.7, 0.88, 4); c.tone({ dur: 1.1, f: [44, 72], amp: 0.12, rich: 0.5, env: swell(0.88, 1) }); c.noise({ dur: 1.1, f: [240, 1300], q: 0.7, amp: 0.6, rough: 30, env: swell(0.9, 1.6) }); c.drive(2.2); } },
  /** The mouth is in the dirt. */
  r_grope: { dur: 1.1, db: -17, takes: 4, make: c => { const f = c.r(0.88, 1.12); for (const k of [1, 0.5]) c.throat({ dur: 1.05, amp: 1.4, f0: u => k * (70 + 16 * Math.sin(u * 7)) * f, v0: VOWEL.m, v1: VOWEL.u, breath: 0.5, rough: 3, env: u => swell(0.35, 0.9)(u) * (0.65 + 0.35 * Math.sin(u * 19)) }); c.filter('lp', 520); c.noise({ dur: 1, f: [300, 200], q: 1.2, amp: 0.1, rough: 14, env: swell(0.4, 1) }); } },
  /** All teeth. It has no lungs behind it, so it is thin and does not stop for breath. */
  r_snarl: { dur: 0.34, db: -14, takes: 5, make: c => { const f = c.r(0.9, 1.1); c.throat({ dur: 0.32, amp: 1.4, f0: u => (128 + 60 * Math.sin(Math.PI * u)) * f, v0: VOWEL.e, v1: VOWEL.a, breath: 0.5, rough: 7, env: swell(0.4, 0.6) }); c.noise({ dur: 0.32, f: [1700, 2600], q: 0.8, amp: 0.8, rough: 46, env: swell(0.4, 0.7) }); c.drive(2.8); } },
  /** The windpipe, open, with something in it. */
  r_gurgle: { dur: 1, db: -17, takes: 4, make: c => { let t = 0.03; while (t < 0.85) { const u = t / 0.9, f = c.r(170, 460); c.tone({ at: t, dur: c.r(0.05, 0.1), f: [f, f * c.r(1.5, 2.4)], amp: 0.5 + c.rnd(), env: x => Math.sin(Math.PI * x) * (0.4 + 0.6 * Math.sin(Math.PI * u)) }); t += c.r(0.025, 0.07); } c.noise({ dur: 0.95, f: [700, 420], q: 1.4, amp: 1.1, rough: 20, env: swell(0.3, 0.8) }); } },
  /** Up, and held, and at the top it splits. */
  r_howl: { dur: 1.7, db: -11, takes: 2, make: c => { const f = c.r(0.95, 1.05), way = (u: number) => (150 + 190 * Math.min(1, u / 0.5) ** 0.7 - 60 * Math.max(0, u - 0.75) * 4) * f; for (const [k, g] of [[1, 1], [0.5, 0.7], [1.06, 0.5]] as const) c.throat({ dur: 1.65, amp: 1.4 * g, f0: u => k * way(u), v0: VOWEL.u, v1: VOWEL.a, breath: 0.3, rough: 2, env: swell(0.55, 0.6) }); c.noise({ dur: 1.6, f: [500, 1500], q: 1, amp: 0.4, rough: 30, env: swell(0.6, 1) }); c.drive(1.8); } },
  /** Through teeth that have a bowstring between them. */
  r_teeth: { dur: 1.05, db: -16, takes: 3, make: c => { const f = c.r(0.94, 1.06), env = swell(0.9, 0.9); c.throat({ dur: 1, amp: 1.2, f0: u => (84 + 34 * u) * f, v0: VOWEL.m, v1: VOWEL.e, breath: 0.45, rough: 4, env }); c.noise({ dur: 1, f: [2600, 3900], q: 1.6, amp: 0.5, rough: 28, env }); c.drive(1.6); } },
  /** In through the nose, and stopped. He does not breathe while he aims. */
  r_breath: { dur: 0.36, db: -19, takes: 4, make: c => { const f = c.r(0.9, 1.1); c.noise({ dur: 0.3, f: [900 * f, 2300 * f], q: 1.3, amp: 1.2, env: u => u < 0.85 ? (u / 0.85) ** 0.8 : (1 - u) / 0.15 }); c.throat({ dur: 0.28, amp: 0.25, f0: () => 98 * f, v0: VOWEL.e, v1: VOWEL.m, breath: 0.9, env: swell(0.7, 1) }); } },
  /** Four coughs of it, falling. There is no pleasure in it. */
  r_laugh: { dur: 1.1, db: -14, takes: 3, make: c => { const f = c.r(0.94, 1.06); [0, 0.19, 0.37, 0.58].forEach((at, i) => { c.throat({ at, dur: 0.17 + i * 0.02, amp: 1.5 * 0.86 ** i, f0: u => (128 - 11 * i - 22 * u) * f, v0: VOWEL.a, v1: VOWEL.o, breath: 0.6, rough: 3, env: swell(0.16, 1) }); c.noise({ at, dur: 0.15, f: [1800, 900], q: 0.9, amp: 0.45 * 0.86 ** i, rough: 18, env: swell(0.12, 1) }); }); c.drive(1.5); } },
};

type Voice = (rnd: () => number) => Layer[];
/** `at`: when it begins, in seconds of the move. `to`: the moment it leads up to or falls on. */
export interface Mark { at: number; to: number; ls: Voice }
const say = (f: Parameters<typeof layers>[1]): Voice => rnd => layers(rnd, f), brief = (...to: number[]): Mark[] => to.map(t => ({ at: t - 0.34, to: t, ls: say(add => add('r_breath', 11)) }));
const grunt = (to: number, rate: number): Mark => ({ at: to - 0.1, to, ls: say(add => { add('r_grunt', 5, { rate }); add('v_troll', -5, { rate: 0.5 * rate }); }) });
/** What he alone does, by body and blow. */
export const OWN: Record<string, Record<string, Mark[]>> = {
  brute: {
    bowl: [{ at: 0.24, to: 0.98, ls: say(add => { add('r_heave', 6); add('v_beast', -7, { at: 0.1, rate: 0.42 }); }) }],
    thrash: [grunt(0.8, 1), grunt(1.4, 0.86)],
    quake: [{ at: 0.08, to: 1.08, ls: say(add => { add('r_groan', 6, { wet: 1.4 }); add('v_troll', -5, { at: 0.55, rate: 0.46, slide: 1.3 }); }) }],
  },
  hound: {
    bay: [{ at: 0.04, to: 0.95, ls: say(add => { add('r_howl', 1, { wet: 2 }); add('v_beast', -10, { at: 0.7, rate: 0.7 }); }) }],
    leap: [{ at: 0.24, to: 0.42, ls: say(add => { add('v_yelp', -4, { rate: 0.92 }); add('r_breath', 3, { at: 0.03, rate: 0.8 }); }) }],
  },
  archer: { fan: [{ at: 0.06, to: 1.05, ls: say(add => add('r_teeth', 11)) }], volley: brief(0.95, 1.4, 1.85) },
};
/** The voice he has for what he is doing. The hound yelps only on three legs; whole, it leaps as any hound does. */
export const marks = (e: Enemy): Mark[] | undefined => { const B = e.rival; if (!B || !e.act || e.act.id === 'leap' && B.cut !== 'leg') return; return OWN[B.r.kind]?.[e.act.id]; };
/** A head on its way, one turn of it, and what is heard of him while it is gone. */
export const AWAY: Record<string, { turn: Voice; every: number; blind: Voice; rest: number; from: 'head' | 'body'; body?: Voice }> = {
  brute: { turn: say(add => { add('r_growl', 2); add('v_beast', -13, { rate: 0.44 }); }), every: 0.26, blind: say(add => add('r_grope', 4)), rest: 1.25, from: 'head', body: say(add => { add('t_leather', -11, { rate: 0.55 }); add('t_scrape', -17, { at: 0.12, rate: 0.6 }); }) },
  hound: { turn: say(add => { add('r_snarl', 4); add('v_beast', -13, { rate: 0.95 }); }), every: 0.2, blind: say(add => add('r_gurgle', 3)), rest: 1.05, from: 'body' },
};
/** Where he is heard from: his mouth. */
export const mouth = (e: Enemy): V3 => e.rival?.head?.p ?? e.p;
export const laugh: Voice = say(add => { add('r_laugh', 7, { wet: 1.3 }); });

/** Keeps each of them talking. `put` sets layers down in the fight. */
export class RivalVoices {
  private on = new Map<string, { act: unknown; i: number; next: number }>(); private put: (ls: Layer[], o: PlayOpt) => void; private rnd: () => number;
  constructor(put: (ls: Layer[], o: PlayOpt) => void, rnd: () => number) { this.put = put; this.rnd = rnd; }
  reset() { this.on.clear(); }
  phase(what: RivalPhase, e: Enemy | undefined) { if (what === 'caught' && e?.rival?.r.kind === 'archer') this.put(laugh(this.rnd), { p: e.p, ref: 10 }); }
  update(e: Enemy, time: number, grip: PlayOpt['grip']) {
    const B = e.rival; if (!B || e.state === 'dead') { this.on.delete(e.id); return; } let o = this.on.get(e.id); if (!o) this.on.set(e.id, o = { act: null, i: 0, next: 0 });
    if (o.act !== e.act) { o.act = e.act; o.i = 0; } const l = marks(e); while (l && o.i < l.length && e.act!.t >= l[o.i].at) this.put(l[o.i++].ls(this.rnd), { p: mouth(e), ref: B.r.kind === 'archer' ? 14 : 9, grip });
    const A = AWAY[B.r.kind], H = B.head; if (!A) return; if (!H) { o.next = 0; return; } if (time < o.next) return;
    // While it flies or rolls, each turn of it is set down where it is by then: it goes past the ear as it goes past the eye.
    if (B.sent) { o.next = time + A.every * (0.92 + this.rnd() * 0.16); this.put(A.turn(this.rnd), { p: { ...H.p }, ref: 9 }); return; }
    o.next = time + A.rest * (0.85 + this.rnd() * 0.4); this.put(A.blind(this.rnd), { p: A.from === 'head' ? { ...H.p } : e.p, ref: 7 }); if (A.body) this.put(A.body(this.rnd), { p: e.p, ref: 6 });
  }
}
