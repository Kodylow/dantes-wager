import type { Recipe } from './foley.ts';
import { cry, layers, type Layer } from './blows.ts';
import { swell, VOWEL } from './dsp.ts';
import type { Said } from './minos.ts';

/** "Of Cerberus the demon, who so thunders / Over the souls that they would fain be deaf" (6.32-33). Three voices, a middle one, a deep one and a cracked one, never in tune with each other; the wet inside of him; and a chain with links as big as houses. `k` on the voices is which head. */
const PITCH = [1.18, 0.86, 1];
export const WORM: Record<string, Recipe> = {
  /** A dog's bark, from a chest a church would fit in: the attack is all spit and the end is all stone. */
  w_bark: { dur: 1.5, db: -9, takes: 4, make: c => { const f = c.r(0.93, 1.07), env = (u: number) => Math.min(1, u * 26) * Math.exp(-4.4 * u); for (const [k, g] of [[1, 1.4], [0.5, 1], [1.23, 0.7], [1.98, 0.3]] as const) c.throat({ dur: 1.3, amp: g, f0: u => k * f * (62 + 88 * Math.exp(-6 * u)), v0: VOWEL.a, v1: VOWEL.o, breath: 0.5, rough: 4, env }); c.noise({ dur: 0.4, f: [2400, 500], q: 0.6, amp: 1.2, rough: 48, env }); c.tone({ dur: 0.9, f: [92, 34], amp: 0.9, env }); c.drive(2.8); } },
  /** Before a bite. It is under the feet before it is in the ear. */
  w_growl: { dur: 2.2, db: -14, takes: 3, make: c => { const f = c.r(0.94, 1.06), env = swell(0.35, 0.9); for (const [k, g] of [[1, 1.3], [0.5, 1], [1.33, 0.5]] as const) c.throat({ dur: 2.1, amp: g, f0: u => k * f * (38 + 16 * u + 3 * Math.sin(u * 90)), v0: VOWEL.o, v1: VOWEL.a, breath: 0.35, rough: 4.5, env }); c.noise({ dur: 2.1, f: [260, 900], q: 0.9, amp: 0.6, rough: 29, env }); c.drive(2.4); } },
  /** All three at once, and none of them for the others. */
  w_howl: { dur: 4.4, db: -8, takes: 2, make: c => { for (const [at, p, g] of [[0, 0.86, 1.2], [0.28, 1.18, 0.9], [0.6, 1, 1]] as const) { const env = swell(0.2, 0.8); for (const [k, a] of [[1, 1.2], [0.5, 0.8], [1.51, 0.4]] as const) c.throat({ at, dur: 3.6, amp: a * g, f0: u => k * p * (66 + 118 * Math.sin(Math.PI * u ** 0.42) + 6 * Math.sin(u * 44 * p)), v0: VOWEL.o, v1: VOWEL.a, breath: 0.45, rough: 3.4, env }); } c.noise({ dur: 4.2, f: [600, 1900], q: 0.6, amp: 0.6, rough: 37, env: swell(0.25, 0.9) }); c.drive(2.4); } },
  /** Bitten by his own brother. */
  w_yelp: { dur: 1.7, db: -11, takes: 3, make: c => { const f = c.r(0.92, 1.1), env = swell(0.06, 1.1); for (const [k, g] of [[1, 1.2], [0.5, 0.8], [1.47, 0.45]] as const) c.throat({ dur: 1.6, amp: g, f0: u => k * f * (150 + 210 * Math.exp(-(((u - 0.12) * 9) ** 2)) - 60 * u), v0: VOWEL.a, v1: VOWEL.u, breath: 0.55, rough: 3.2, env }); c.noise({ dur: 1.4, f: [2200, 700], q: 0.7, amp: 0.6, rough: 41, env }); c.drive(2.4); } },
  /** Jaws, each tooth as long as a man, shut on each other. */
  w_jaws: { dur: 1.2, db: -9, takes: 3, make: c => { for (let i = 0; i < 9; i++) { const t = 0.001 + i * c.r(0.006, 0.016); c.modes(t, i ? 0.5 : 1.3, [[c.r(210, 330), 1, 0.07], [c.r(700, 1100), 0.7, 0.035], [c.r(1900, 3100), 0.4, 0.014]]); } c.noise({ dur: 0.16, f: [3000, 700], q: 0.5, tau: 0.04, amp: 1.1 }); c.tone({ dur: 0.9, f: [88, 31], amp: 1.3, env: u => Math.exp(-5 * u) }); c.drive(2.1); } },
  /** Sod and root coming up in one piece, the size of a barn floor. */
  w_sod: { dur: 2.8, db: -11, takes: 3, make: c => { const env = (u: number) => Math.min(1, u * 9) * Math.exp(-2.6 * u); c.noise({ dur: 2.7, kind: 'lp', f: [1100, 240], amp: 1.2, rough: 26, env }); let t = 0.02; while (t < 2) { c.noise({ at: t, dur: 0.08, f: c.r(500, 1800), q: 1.2, tau: 0.024, amp: 0.8 * (1.1 - t / 2.2) }); t += c.r(0.012, 0.07); } c.tone({ dur: 2, f: [54, 29], amp: 0.9, env }); c.drive(1.8); } },
  /** Something very large going by under a field. */
  w_under: { dur: 2.6, db: -14, takes: 2, make: c => { const env = swell(0.5, 1); c.noise({ dur: 2.5, kind: 'lp', f: [180, 620], amp: 1.3, rough: 14, env }); c.tone({ dur: 2.5, f: [31, 44], amp: 1, rich: 0.6, env }); let t = 0.1; while (t < 2.4) { c.modes(t, c.r(0.1, 0.4) * Math.sin(Math.PI * t / 2.5), [[c.r(140, 420), 1, 0.03]]); t += c.r(0.02, 0.07); } c.drive(1.7); } },
  /** The inside of him: a wet wall closing on another. */
  w_gullet: { dur: 2.2, db: -12, takes: 3, make: c => { const env = swell(0.35, 1.1); c.noise({ dur: 2.1, kind: 'lp', f: [420, 150], amp: 1.3, rough: 9, env }); let t = 0.05; while (t < 2) { const f = c.r(110, 380); c.tone({ at: t, dur: 0.12, f: [f, f * c.r(1.3, 2.2)], tau: 0.03, amp: 0.4 * Math.sin(Math.PI * t / 2.1) }); c.noise({ at: t, dur: 0.05, f: c.r(700, 2200), q: 2, tau: 0.012, amp: 0.3 }); t += c.r(0.015, 0.09); } c.tone({ dur: 2, f: [46, 32], amp: 0.8, env }); } },
  /** Iron, one link taking the weight of the next. Struck low and rung long. */
  w_link: { dur: 3.4, db: -10, takes: 3, make: c => { const f = c.r(66, 78); c.modes(0.001, 1.3, [[f, 1, 1.6], [f * 1.53, 0.8, 1.2], [f * 2.61, 0.7, 0.8], [f * 4.17, 0.5, 0.45], [f * 7.9, 0.35, 0.2], [f * 13.1, 0.2, 0.09]]); c.modes(c.r(0.1, 0.17), 0.6, [[f * 1.07, 1, 1.2], [f * 2.9, 0.6, 0.5]]); c.noise({ dur: 0.5, f: [2600, 900], q: 0.5, tau: 0.09, amp: 0.8, rough: 40 }); c.tone({ dur: 1.1, f: [70, 30], amp: 0.9, env: u => Math.exp(-4 * u) }); c.drive(1.7); } },
  /** "And quiet grows soon as his food he gnaws" (6.29). */
  w_sleep: { dur: 4.4, db: -17, takes: 1, make: c => { const env = swell(0.3, 1); for (const [k, g] of [[1, 1], [0.5, 0.9]] as const) c.throat({ dur: 4.2, amp: g, f0: u => k * (52 - 16 * u), v0: VOWEL.o, v1: VOWEL.u, breath: 0.95, rough: 1.8, env }); c.noise({ dur: 4.2, f: [520, 190], q: 0.6, amp: 0.9, rough: 5, env }); } },
};

type Add = Parameters<Parameters<typeof layers>[1]>[0];
const run = (add: Add, n: string, db: number, at: number[], o: Partial<Layer> = {}, by = 0) => at.forEach((t, i) => add(n, db + by * i, { ...o, at: t }));
/** What happens once is as loud as he gets. */
const ONCE = /^(cry|field-goes|phase-.*|gulp-(shut|down)|burst-(out|stands)|earth-.*)$/;
/** What one of his cues sounds like. `k` is the cue's own number. Undefined: nothing to hear. */
export function worm(what: string, k: number | undefined, rnd: () => number): Said | undefined { const x = said(what, k, rnd); return x && !ONCE.test(what) ? { ...x, ls: x.ls.map(l => ({ ...l, db: l.db - 4 })) } : x; }
function said(what: string, k: number | undefined, rnd: () => number): Said | undefined {
  const near = (f: (add: Add) => void, hush?: [number, number], more: Layer[] = []): Said => ({ ls: [...layers(rnd, f), ...more], near: true, hush }), there = (f: (add: Add) => void, hush?: [number, number], more: Layer[] = []): Said => ({ ls: [...layers(rnd, f), ...more], hush });
  const voice = PITCH[Math.floor(rnd() * 2.999)];
  switch (what) {
    // He is the ground, so he is heard everywhere at once until he shows where he is.
    case 'phase-wake': return near(add => { add('w_under', 3, { rate: 0.7 }); add('w_growl', -2, { at: 0.8, rate: 0.6, dull: 500 }); add('b_sub', 0, { at: 0.4 }); add('heart', -4, { at: 1.6, rate: 0.6 }); }, [14, 2]);
    case 'phase-field': return near(add => { add('w_growl', 0, { rate: 0.8 }); add('b_deep', -2); });
    case 'phase-throat': return near(add => { add('w_gullet', 2, { rate: 0.7, wet: 2.4 }); add('w_growl', -4, { at: 0.6, rate: 0.5, dull: 400 }); add('moan', -10, { at: 1.4, dull: 800, wet: 2.4 }); }, [14, 2]);
    case 'phase-stand': return near(add => { add('w_howl', 0, { at: 0.6, wet: 2 }); add('w_sod', 1); });
    case 'phase-chain': return near(add => { add('w_link', 2, { rate: 0.8 }); add('w_link', -1, { at: 0.5, rate: 1.05 }); add('gust', -4); });
    case 'phase-back': return near(add => { add('w_howl', 1, { rate: 1.05, wet: 1.8 }); add('thunder', -4, { at: 1.1 }); }, [10, 1.4]);
    case 'phase-won': return near(add => { add('w_sleep', 1, { wet: 1.6 }); add('gust', -12, { at: 1, rate: 0.5, dull: 600 }); }, [18, 4]);
    case 'neck': return there(add => { add('w_sod', 3, { rate: 0.8 }); add('w_growl', 2, { at: 0.35, rate: PITCH[k ?? 0] }); add('b_vast', 1, { rate: 0.9 }); }, [8, 0.4]);
    case 'cry': return near(add => { add('w_howl', 4, { wet: 2.4 }); add('b_sub', 0); add('thunder', -5, { at: 1.4 }); add('gust', -2, { at: 0.5, rate: 0.7 }); }, [16, 2.4]);

    // Three mouths. Each blow is a growl that says it is coming, and a sound for what the mouth does when it gets there.
    case 'bite-tell': return there(add => { add('w_growl', 3, { rate: 1.1 * voice }); add('g_inhale', -4, { at: 0.2, rate: 0.7 }); });
    case 'bite': return there(add => { add('w_jaws', 3, { rate: voice }); add('w_bark', -1, { rate: voice }); add('b_vast', 0); add('w_sod', -4, { at: 0.05 }); }, [8, 0.3]);
    case 'torn': { const u = k ?? 0.5; return there(add => { add('w_jaws', 2, { rate: 0.8 }); add('t_flesh', 4, { rate: 0.4 }); add('t_wet', 2, { at: 0.06, rate: 0.5 }); add('t_bone', 0, { at: 0.04, rate: 0.5 }); add('w_yelp', 1 + 2 * u, { at: 0.14, rate: voice, wet: 1.8 }); add('w_growl', -1, { at: 0.5, rate: 1.3 }); }, [10, 0.5]); }
    case 'cut': { const u = k ?? 0.5; return there(add => { add('t_flesh', 0, { rate: 0.75 }); add('t_wet', -3, { at: 0.05, rate: 0.7 }); add('w_yelp', -9 + 7 * u, { at: 0.1, rate: 1.2 * voice }); }); }
    case 'sweep-tell': return there(add => { add('w_growl', 2, { rate: 0.75 }); add('w_under', -4); });
    case 'sweep': return there(add => { add('t_swish', 4, { rate: 0.16 }); add('gust', 1, { rate: 0.9 }); add('w_sod', 0, { at: 0.1, rate: 1.1 }); add('w_growl', -2, { rate: 1.2 }); });
    case 'dive-tell': return there(add => { add('w_sod', 1, { rate: 0.9 }); add('w_growl', 0, { rate: 0.7, dull: 900 }); });
    case 'under': return there(add => { add('w_under', 4); add('w_growl', -4, { at: 0.4, rate: 0.7, dull: 500 }); });
    case 'bursts': return there(add => { add('w_sod', 4, { rate: 1.1 }); add('w_jaws', 1, { at: 0.12, rate: 0.9 }); add('w_bark', 2, { at: 0.05 }); add('b_vast', 2); }, [10, 0.4]);
    case 'bucks': return near(add => { add('w_under', 3, { rate: 1.3 }); add('w_sod', -1); add('b_deep', 1); });
    case 'held': return near(add => { add('t_steel', 0, { rate: 0.7 }); add('w_jaws', -5, { at: 0.02, rate: 1.3 }); add('w_growl', 0, { at: 0.08, rate: 1.2 }); add('t_leather', -3, { at: 0.1, rate: 0.6 }); }, [8, 0.3], cry('hero', 'strike', 0.8, rnd, 0.1));

    // Inside. There is no air in it.
    case 'swallow-tell': return near(add => { add('w_gullet', 0, { rate: 0.8 }); add('g_inhale', -2, { rate: 0.5, dull: 700 }); });
    case 'swallow': return near(add => { add('w_gullet', 4, { rate: 0.9 }); add('b_deep', 0); add('t_wet', 0, { at: 0.3, rate: 0.35 }); });
    case 'fangs-tell': return there(add => { add('w_growl', 1, { rate: 1.3, dull: 700 }); add('t_punch', -4, { at: 0.3, rate: 0.4 }); });
    case 'fangs': return there(add => { add('w_jaws', 2, { rate: 0.75 }); add('t_flesh', 3, { rate: 0.35 }); add('t_wet', 2, { at: 0.07, rate: 0.45 }); add('jet', -2, { at: 0.12 }); if (k) add('w_yelp', 0, { at: 0.18, rate: 0.7, dull: 1200, wet: 2.4 }); }, [8, 0.4]);

    // The chain, and the back of him.
    case 'snap-tell': return there(add => { add('gust', 0, { rate: 0.7 }); add('t_swish', -2, { at: 0.3, rate: 0.14 }); });
    case 'snap': return there(add => { add('t_swish', 3, { rate: 0.18 }); add('w_link', 3, { at: 0.06, rate: 1.15 }); add('t_great', 0, { at: 0.06, rate: 0.5 }); }, [8, 0.3]);
    case 'yank-tell': return there(add => { add('w_link', -2, { rate: 1.25 }); add('w_growl', 0, { rate: 0.9 }); });
    case 'yank': return there(add => { add('w_link', 3, { rate: 0.75 }); run(add, 'w_link', -2, [0.14, 0.3, 0.52], { rate: 0.95 }, -2); add('b_vast', 1); }, [8, 0.3]);
    case 'link-falls': return there(add => { add('w_link', 1, { rate: 0.85 }); add('t_rubble', -1, { at: 0.2, rate: 0.6 }); });
    case 'shake-tell': return near(add => { add('w_growl', 3, { rate: 0.7 }); add('w_link', -5, { at: 0.4 }); });
    case 'shake': return near(add => { add('w_under', 3, { rate: 1.5 }); add('cloth', 2, { rate: 0.3 }); add('w_bark', 0, { rate: 0.8 }); run(add, 'w_link', -5, [0.1, 0.35, 0.6], { rate: 1.2 }); });

    // "He rends the spirits, flays, and quarters them" (6.18).
    case 'gulp-open': return near(add => { add('w_sod', 4, { rate: 0.75 }); add('w_growl', 3, { at: 0.2, rate: 0.6 }); add('g_inhale', 0, { at: 0.5, rate: 0.5 }); add('b_vast', 1); }, [12, 1]);
    case 'gulp-shut': return near(add => { add('w_jaws', 4, { rate: 0.6 }); add('b_vast', 3); add('w_gullet', 1, { at: 0.3 }); }, [18, 1.6]);
    case 'gulp-down': return near(add => { add('w_gullet', 4, { rate: 0.8 }); add('g_gulp', 0, { rate: 0.5 }); run(add, 't_wet', -2, [0.3, 0.7, 1.05], { rate: 0.4 }); add('land_hard', -2, { at: 1.35, dull: 900 }); }, undefined, cry('hero', 'pain', 0.8, rnd, 0.2));
    case 'burst-heave': return near(add => { add('t_flesh', 1, { at: 0.08, rate: 0.7 }); add('t_wet', 0, { at: 0.12, rate: 0.6 }); add('w_gullet', -5, { at: 0.1 }); }, undefined, cry('hero', 'strike', 0.7, rnd));
    case 'burst-slit': return near(add => { add('t_flesh', 4, { at: 0.12, rate: 0.4 }); add('jet', 2, { at: 0.2 }); add('w_yelp', 2, { at: 0.24, rate: 0.7, dull: 1500, wet: 2.4 }); add('t_leather', 0, { at: 0.4, rate: 0.3 }); }, [10, 0.6]);
    case 'burst-out': return near(add => { add('jet', 3, { rate: 0.7 }); add('gust', 2, { at: 0.1 }); add('w_yelp', 3, { at: 0.1, rate: 0.85, wet: 2 }); add('land_hard', 0, { at: 1.34 }); add('t_wet', -2, { at: 1.34 }); }, [12, 0.8]);
    case 'burst-stands': return near(add => { add('w_sod', 5, { rate: 0.55 }); add('w_sod', 3, { at: 0.9, rate: 0.75 }); add('b_vast', 3, { rate: 0.7 }); add('b_sub', 2, { at: 0.5 }); add('t_rubble', 2, { at: 1.1, rate: 0.4 }); run(add, 'w_link', 1, [1.5, 2.1, 2.5, 3.2], { rate: 0.8 }); add('w_howl', 2, { at: 2.6, rate: 0.85, wet: 2.2 }); }, [14, 1.6]);
    case 'field-goes': return near(add => { add('collapse', 2, { rate: 0.6 }); add('t_rubble', 2, { rate: 0.4 }); add('gust', 1, { at: 0.5, rate: 0.6 }); });

    // Two fistfuls of earth, and a leap between them.
    case 'earth-scoop': return near(add => { add('g_earth', 2, { at: 0.12, rate: 0.8 }); add('g_earth', 5, { at: 0.24 }); add('w_growl', -6, { at: 0.4, rate: 0.9 }); }, [12, 1.4]);
    case 'earth-first': return near(add => { add('swing_2', -2, { at: 0.3, rate: 0.7 }); add('g_earth', 5, { at: 0.95, rate: 0.7 }); add('g_gulp', 4, { at: 1.1, rate: 0.5 }); add('w_growl', -2, { at: 1.3, rate: 0.6 }); }, [14, 2]);
    case 'earth-leap': return near(add => { add('leap', 1); add('gust', 3, { at: 0.12 }); add('w_howl', 0, { at: 0.2, rate: 1.1, wet: 1.8 }); }, undefined, cry('hero', 'strike', 0.9, rnd));
    case 'earth-whirl': return near(add => { add('gust', 4, { rate: 0.8 }); add('gust', 2, { at: 0.9, rate: 1.1 }); add('thunder', 1, { at: 1.2 }); add('w_bark', 0, { at: 1.7, rate: 1.1 }); });
    case 'miss-tell': return near(add => { add('w_growl', 4, { rate: 1.2 }); add('g_inhale', 1, { rate: 0.8 }); }, [10, 1]);
    case 'earth-miss': return near(add => { add('w_jaws', 5, { at: 0.12, rate: 0.7 }); add('t_swish', 2, { rate: 0.3 }); add('b_vast', 2, { at: 0.12 }); }, [12, 0.6]);
    case 'earth-dive': return near(add => { add('t_swish', 3, { at: 0.1, rate: 0.25 }); add('gust', 2, { rate: 1.3 }); add('w_bark', 3, { at: 0.1, rate: 0.9 }); add('land_hard', 1, { at: 0.76 }); }, undefined, cry('hero', 'strike', 1, rnd));
    case 'earth-heave': return near(add => { add('g_earth', 5, { at: 0.12, rate: 0.6 }); add('t_wet', 0, { at: 0.12, rate: 0.5 }); add('w_growl', 0, { at: 0.16, rate: 1.4, dull: 900 }); }, undefined, cry('hero', 'strike', 0.8, rnd));
    case 'earth-ram': return near(add => { add('g_earth', 6, { at: 0.14, rate: 0.5 }); add('g_gulp', 6, { at: 0.35, rate: 0.4 }); add('t_flesh', 2, { at: 0.14, rate: 0.4 }); add('w_yelp', 2, { at: 0.3, rate: 0.6, dull: 900 }); add('b_vast', 1, { at: 0.14 }); }, [16, 1.4], cry('hero', 'strike', 1, rnd, 0.08));
    case 'earth-sinks': return near(add => { add('w_sleep', 3, { rate: 1.1, wet: 2 }); add('w_under', 1, { at: 0.8, rate: 0.6 }); run(add, 'w_link', -5, [1.2, 2, 3.1], { rate: 0.7 }, -2); add('w_sod', 1, { at: 2.6, rate: 0.5 }); add('b_sub', 0, { at: 3 }); }, [16, 4]);
    case 'earth-quiet': return near(add => { add('w_sleep', 0, { at: 0.6, rate: 0.85, wet: 1.6 }); add('cloth', -4, { at: 0.8 }); add('heart', -6, { at: 1.4, rate: 0.6, dull: 500 }); }, [18, 4]);

    case 'caught': return near(add => { add('w_jaws', 3); add('t_flesh', -1, { rate: 0.8 }); add('t_wet', -4, { at: 0.06 }); }, [8, 0.4], cry('hero', 'pain', 1, rnd, 0.05));
    case 'swept': return near(add => { add('t_punch', 2, { rate: 0.5 }); add('gust', 0, { rate: 1.2 }); }, [8, 0.3], cry('hero', 'pain', 0.8, rnd, 0.05));
    case 'shaken': return near(add => { add('t_leather', 0, { rate: 0.6 }); add('w_growl', -3); }, undefined, cry('hero', 'pain', 0.6, rnd, 0.05));
  }
  return undefined;
}
