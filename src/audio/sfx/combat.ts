import { T } from '../../sim/tuning.ts';
import { swell, VOWEL, type Clip, type Mode } from './dsp.ts';
import type { Recipe } from './foley.ts';

/** Blade through air: a narrow band that climbs then falls as the edge passes. */
const whoosh = (c: Clip, dur: number, lo: number, hi: number, body: number) => {
  c.noise({ dur: dur * 0.5, f: [lo, hi], q: 1.6, amp: 1, env: u => u ** 2.2 }); c.noise({ at: dur * 0.5, dur: dur * 0.5, f: [hi, lo * 0.8], q: 1.4, amp: 1, env: u => (1 - u) ** 2 });
  c.noise({ dur, f: [lo * 0.4, lo * 0.55], q: 0.8, amp: body, env: swell(0.5, 1.6) }); c.noise({ at: dur * 0.2, dur: dur * 0.5, kind: 'hp', f: 5200, amp: 0.13, env: swell(0.6, 2) });
};
const meat = (c: Clip, at: number, g: number, deep: number) => {
  c.tone({ at, dur: 0.28, f: [deep * 3.2, deep], tau: 0.05, amp: 1.5 * g, curve: 0.35 }); c.noise({ at, dur: 0.14, kind: 'lp', f: [2200, 350], tau: 0.028, amp: 2 * g });
  c.noise({ at: at + 0.006, dur: 0.16, f: [750, 420], q: 1.8, tau: 0.04, amp: 1.5 * g, rough: 150 }); c.noise({ at, dur: 0.02, kind: 'hp', f: 2400, tau: 0.004, amp: 0.9 * g });
};
/** Open bell on D4: hum, prime, fifth, octave, ninth and a bright inharmonic crown. No third, so it agrees with every mode the score uses. Pairs a hair apart make it breathe. */
const RING: Mode[] = [[293.7, 0.34, 2.6], [587.3, 0.75, 2.9], [880, 0.6, 2.3], [1174.7, 0.62, 1.9], [1320, 0.26, 1.4], [1762, 0.42, 1.25], [2356, 0.38, 0.95], [2966, 0.2, 0.7], [3548, 0.24, 0.55], [4790, 0.2, 0.36], [6410, 0.14, 0.22], [8300, 0.1, 0.13]];
const ring = (c: Clip, side: number) => c.modes(0.003, 0.42, RING.flatMap(([f, g, t], i): Mode[] => { const d = 0.35 + i * 0.13; return [[f - d * side, g, t], [f + d * (0.6 + side * 0.2), g * 0.55, t * 0.85]]; }));

export const COMBAT: Record<string, Recipe> = {
  swing_0: { dur: 0.32, db: -24, takes: 3, make: c => whoosh(c, 0.3, 700, c.r(2300, 2700), 0.7) },
  swing_1: { dur: 0.32, db: -24, takes: 3, make: c => whoosh(c, 0.3, 850, c.r(2800, 3200), 0.6) },
  swing_2: { dur: 0.5, db: -21, takes: 3, make: c => whoosh(c, 0.48, 420, c.r(1700, 2000), 1.3) },
  guard: { dur: 0.3, db: -31, takes: 2, make: c => { c.noise({ dur: 0.16, f: [600, 1500], q: 0.8, amp: 0.8, env: swell(0.5) }); c.modes(0.05, 0.05, [[1870, 1, 0.16], [3120, 0.8, 0.12], [4900, 0.5, 0.08]], 0.01); } },
  hit: { dur: 0.42, db: -17, takes: 4, make: c => { meat(c, 0.001, 1, c.r(60, 72)); c.drive(1.9); c.noise({ at: 0.05, dur: 0.3, f: [1500, 700], q: 0.7, amp: 0.07, rough: 60, env: u => 1 - u }); } },
  hit_heavy: { dur: 0.7, db: -14, takes: 3, make: c => { meat(c, 0.001, 1.2, c.r(44, 50)); c.grains({ at: 0.004, dur: 0.06, n: 26, f: [450, 2200], tau: [0.003, 0.009], amp: 2 }); c.noise({ dur: 0.2, f: [900, 380], q: 0.9, tau: 0.05, amp: 1.3 }); c.tone({ dur: 0.4, f: [105, 42], tau: 0.09, amp: 0.6 }); c.drive(2.3); c.noise({ at: 0.07, dur: 0.5, f: [1100, 500], q: 0.6, amp: 0.08, rough: 45, env: u => (1 - u) ** 2 }); } },
  /** Blade on a brute's hide: stone and iron answer. */
  clang: { dur: 0.6, db: -19, takes: 3, make: c => { c.modes(0.001, 0.4, [[c.r(410, 440), 1, 0.3], [c.r(980, 1060), 0.8, 0.22], [c.r(1720, 1840), 0.6, 0.16], [c.r(2900, 3100), 0.4, 0.1]]); c.noise({ dur: 0.05, f: 2600, tau: 0.008, amp: 1.2 }); c.tone({ dur: 0.15, f: [170, 80], tau: 0.035, amp: 1 }); } },
  /** An umbra coming apart: a blow, then the shape let out as breath and ash. */
  kill: { dur: 1.5, db: -14, takes: 3, make: c => { meat(c, 0.001, 1.2, 46); c.drive(2); c.noise({ at: 0.06, dur: 1.3, f: [2200, 380], q: 0.7, amp: 0.32, rough: 40, env: u => (1 - u) ** 2.2 * Math.min(1, u * 14) }); c.throat({ at: 0.05, dur: 1.2, amp: 1.1, f0: u => 150 * (1 - 0.45 * u), v0: VOWEL.a, v1: VOWEL.u, breath: 0.75, env: u => (1 - u) ** 2 * Math.min(1, u * 10) }); c.grains({ at: 0.15, dur: 1.1, n: 40, f: [2500, 7500], tau: [0.0008, 0.003], amp: 0.09, env: u => 1 - u }); } },
  parry_l: { dur: 3, db: -13, takes: 1, make: c => strikeSteel(c, 1) }, parry_r: { dur: 3, db: -13, takes: 1, make: c => strikeSteel(c, -1) },
  hurt: { dur: 0.7, db: -15, takes: 3, make: c => { c.tone({ dur: 0.35, f: [170, 48], tau: 0.06, amp: 1.5, curve: 0.5 }); c.noise({ dur: 0.22, kind: 'lp', f: [2400, 420], tau: 0.045, amp: 1.6 }); c.noise({ dur: 0.14, f: 820, q: 1.2, tau: 0.035, amp: 1.1 }); c.drive(2); c.throat({ at: 0.03, dur: 0.28, amp: 0.7, f0: u => 135 - 40 * u, v0: VOWEL.o, v1: VOWEL.m, breath: 0.8, env: u => (1 - u) ** 1.6 * Math.min(1, u * 12) }); c.modes(0.02, 0.012, [[3140, 1, 0.6]], 0.05); } },
  /** Parry me: bright steel drawn upward, then a glint 0.26 s before the blow, one reaction time ahead of the 0.2 s window. */
  warn_steel: { dur: T.enemy.umbra.windup + 0.35, db: -20, takes: 1, make: c => { const D = T.enemy.umbra.windup, g = D - 0.26; c.noise({ dur: g + 0.03, f: [1500, 4200], q: 5, amp: 0.9, env: u => u ** 1.5 * (1 - u ** 14) }); c.tone({ dur: g + 0.02, f: [740, 1480], rich: 0.3, amp: 0.1, env: u => u * u * (1 - u ** 10) }); c.modes(g, 0.36, [[2349, 1, 0.42], [2355, 0.6, 0.4], [3520, 0.7, 0.3], [5274, 0.45, 0.2], [7040, 0.25, 0.1]], 0.001); } },
  /** Get out of the way: everything below 400 Hz, rough and quickening, two knocks, then a held breath before the blow. */
  warn_doom: { dur: T.enemy.brute.windup + 0.1, db: -15, takes: 1, make: c => {
    const D = T.enemy.brute.windup; c.tone({ dur: D - 0.12, f: [58, 87], rich: 1, am: [17, 0.75], amp: 0.8, env: u => Math.min(1, u * 9) * (0.55 + 0.45 * u) * Math.min(1, (1 - u) * 14) }); c.tone({ dur: D - 0.12, f: [61.5, 92], rich: 0.8, am: [23, 0.6], amp: 0.6, env: u => u * Math.min(1, (1 - u) * 14) });
    c.throat({ dur: D - 0.12, amp: 1.6, f0: u => 52 + 34 * u, v0: VOWEL.u, v1: VOWEL.o, breath: 0.45, rough: 1, env: u => Math.min(1, u * 6) * Math.min(1, (1 - u) * 12) }); for (const at of [D - 0.42, D - 0.27]) c.tone({ at, dur: 0.14, f: [130, 55], tau: 0.035, amp: 1.7 }); c.drive(1.8); c.filter('lp', 900); } },
  /** An archer: gut and yew taking the strain, a glint at full draw. The shot itself is `shoot`. */
  warn_bow: { dur: T.enemy.archer.windup + 0.15, db: -23, takes: 1, make: c => { const D = T.enemy.archer.windup; let t = 0.03; while (t < D - 0.2) { const u = t / D; c.modes(t, 0.3 + 0.5 * u, [[230 + 260 * u, 1, 0.05], [640 + 700 * u, 0.7, 0.035], [1500 + 1300 * u, 0.4, 0.02]]); t += c.r(0.016, 0.03) * (1.5 - u); } c.noise({ dur: D - 0.12, f: [700, 1900], q: 5, amp: 0.25, env: u => u * u }); c.modes(D - 0.2, 0.55, [[1760, 1, 0.35], [2637, 0.7, 0.25], [3951, 0.4, 0.15]], 0.002); } },
  /** A hound gathering itself: a wet snarl that ends in a snap as it leaves the ground. Bright at the end, so it can be answered. */
  warn_hound: { dur: T.enemy.hound.windup + 0.3, db: -19, takes: 2, make: c => { const D = T.enemy.hound.windup; c.throat({ dur: D + 0.08, amp: 1.6, f0: u => 82 + 95 * u, v0: VOWEL.o, v1: VOWEL.e, breath: 0.4, rough: 2.5, env: u => Math.min(1, u * 7) * (0.35 + 0.65 * u) * Math.min(1, (1 - u) * 9) }); c.drive(1.7); c.noise({ at: D - 0.06, dur: 0.1, f: [1800, 3200], q: 1.2, amp: 0.3, env: swell(0.4) }); c.modes(D - 0.04, 0.35, [[2349, 1, 0.24], [3520, 0.7, 0.18], [5274, 0.4, 0.12]], 0.001); } },
  shoot: { dur: 0.55, db: -21, takes: 3, make: c => { c.modes(0, 0.7, [[c.r(150, 175), 1, 0.14], [c.r(330, 370), 0.6, 0.1], [c.r(820, 900), 0.35, 0.05]]); c.noise({ dur: 0.04, f: 1800, tau: 0.007, amp: 0.8 }); c.noise({ at: 0.03, dur: 0.45, f: [4200, 1900], q: 5, amp: 0.5, env: u => (1 - u) ** 1.5 * Math.min(1, u * 12) }); } },
  swipe: { dur: 0.3, db: -24, takes: 3, make: c => whoosh(c, 0.24, 420, 1500, 1) },
  swipe_big: { dur: 0.5, db: -18, takes: 2, make: c => { whoosh(c, 0.42, 170, 750, 1.6); c.tone({ at: 0.14, dur: 0.3, f: [90, 40], tau: 0.09, amp: 0.8 }); } },
  /** Cloth falling, a blade going in, a body set down. */
  takedown: { dur: 1, db: -16, takes: 2, make: c => { c.noise({ dur: 0.16, f: [400, 1500], q: 0.8, amp: 0.8, env: u => u ** 1.6 }); meat(c, 0.15, 1, 52); c.noise({ at: 0.15, dur: 0.12, f: [3600, 6200], q: 3, amp: 0.45, env: swell(0.15, 1.2) }); c.tone({ at: 0.48, dur: 0.3, f: [105, 48], tau: 0.06, amp: 0.9 }); c.noise({ at: 0.48, dur: 0.16, kind: 'lp', f: 800, tau: 0.035, amp: 0.9 }); c.noise({ at: 0.5, dur: 0.4, f: [1300, 700], q: 0.5, amp: 0.25, rough: 40, env: u => (1 - u) ** 2 }); } },
  wrath: { dur: 1.9, db: -13, takes: 1, make: c => { c.throat({ dur: 1.8, amp: 1.7, f0: u => 62 + 70 * Math.sin(Math.PI * Math.min(1, u * 1.4)) * (1 - u * 0.4), v0: VOWEL.o, v1: VOWEL.a, breath: 0.4, rough: 1.5, env: u => Math.min(1, u * 7) * (1 - u) ** 1.2 }); c.noise({ dur: 1.7, f: [220, 900], q: 0.6, amp: 0.9, rough: 30, env: swell(0.25, 1.4) }); c.tone({ dur: 1.6, f: [44, 58], rich: 0.8, am: [13, 0.5], amp: 0.7, env: swell(0.2, 1) }); c.drive(2.4); } },
  alert: { dur: 0.9, db: -21, takes: 3, make: c => { const p = c.r(0.94, 1.06); c.throat({ dur: 0.8, amp: 1.2, f0: u => p * (95 + 60 * Math.sin(Math.PI * u ** 0.6)), v0: VOWEL.u, v1: VOWEL.a, breath: 0.7, rough: 1, env: swell(0.22, 1.3) }); c.noise({ dur: 0.6, f: [600, 2200], q: 1, amp: 0.25, env: swell(0.3) }); } },
};
function strikeSteel(c: Clip, side: number) { ring(c, side); c.noise({ dur: 0.03, kind: 'hp', f: 3800, tau: 0.004, amp: 0.8 }); c.noise({ dur: 0.22, f: [2800, 7600], q: 1.6, tau: 0.045, amp: 0.38 }); c.tone({ dur: 0.12, f: [240, 105], tau: 0.026, amp: 0.8 }); }
