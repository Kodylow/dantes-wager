import type { Recipe } from './foley.ts';
import { cry, layers, type Layer } from './blows.ts';
import { swell, VOWEL } from './dsp.ts';
import type { Said } from './minos.ts';

/** "The pilot of the livid fen" (3.98). A hoarse old man who has shouted over water since there was water; and his ship, which has a voice of her own and is asked for more than timber can give. */
export const CHARON: Record<string, Recipe> = {
  /** Timbers as thick as a man, twisted: she groans before she does anything. */
  c_groan: { dur: 2.2, db: -15, takes: 3, make: c => { let t = 0.02; const f = c.r(62, 84); while (t < 2) { const u = t / 2.1, e = Math.sin(Math.PI * u ** 0.8); c.modes(t, 0.25 + 0.7 * e, [[f * (1 + 0.35 * u), 1, 0.09], [f * 2.7 * (1 + 0.3 * u), 0.6, 0.06], [f * 5.1, 0.35, 0.03], [f * 9.4, 0.12, 0.015]]); t += c.r(0.014, 0.05) * (1.7 - e); } c.noise({ dur: 2, f: [240, 520], q: 1.4, amp: 0.35, rough: 17, env: swell(0.6, 0.9) }); c.drive(1.6); } },
  /** She breaks: the long grain goes one fibre after another, and then all of it. */
  c_break: { dur: 2.8, db: -10, takes: 2, make: c => { let t = 0; while (t < 1.9) { const u = t / 1.9, big = c.r(0, 1) > 0.75; c.modes(t, (big ? 1.2 : 0.4) * (1 - 0.6 * u), [[c.r(90, 160), 1, 0.12], [c.r(300, 620), 0.8, 0.05], [c.r(1200, 2600), 0.5, 0.018]]); c.noise({ at: t, dur: 0.07, f: c.r(1500, 3400), q: 0.7, tau: 0.02, amp: big ? 0.9 : 0.4 }); t += c.r(0.012, 0.06) * (0.7 + 1.6 * u); } c.noise({ dur: 2.7, kind: 'lp', f: [900, 160], amp: 1.1, rough: 22, env: u => Math.exp(-3 * u) }); c.tone({ dur: 2.2, f: [58, 33], amp: 1, rich: 0.5, env: u => Math.exp(-3.4 * u) }); c.drive(2); } },
  /** A river lifted and let fall. */
  c_water: { dur: 2.4, db: -13, takes: 3, make: c => { const env = (u: number) => Math.min(1, u * 14) * Math.exp(-3.1 * u); c.noise({ dur: 2.3, kind: 'lp', f: [2600, 420], amp: 1.1, rough: 9, env }); c.noise({ dur: 2.3, f: [3800, 1500], q: 0.5, amp: 0.5, rough: 31, env: swell(0.25, 1.2) }); c.tone({ dur: 0.9, f: [84, 38], amp: 0.8, env }); let t = 0.3; while (t < 2.1) { c.modes(t, c.r(0.05, 0.16) * (1.2 - t / 2.2), [[c.r(500, 1500), 1, 0.03]]); t += c.r(0.02, 0.09); } } },
  /** "Woe unto you!" (3.84), without the words: hoarse, cracked, from the bottom of the chest. */
  c_cry: { dur: 3, db: -10, takes: 2, make: c => { const env = swell(0.16, 0.8); for (const [k, g] of [[1, 1.3], [0.5, 0.9], [1.503, 0.45], [2.02, 0.25]] as const) c.throat({ dur: 2.9, amp: g, f0: u => k * (96 + 66 * Math.sin(Math.PI * u ** 0.5) + 5 * Math.sin(u * 60)), v0: VOWEL.o, v1: VOWEL.a, breath: 0.65, rough: 3.6, env }); c.noise({ dur: 2.8, f: [900, 2100], q: 0.7, amp: 0.7, rough: 43, env }); c.drive(2.5); } },
  /** The breath of effort of a man who has pulled that oar since the first death. */
  c_heave: { dur: 1.2, db: -14, takes: 3, make: c => { const f = c.r(0.92, 1.08), env = swell(0.25, 1); for (const [k, g] of [[1, 1.1], [0.5, 0.9]] as const) c.throat({ dur: 1.1, amp: g, f0: u => k * f * (72 + 30 * Math.sin(Math.PI * u ** 0.6)), v0: VOWEL.u, v1: VOWEL.a, breath: 0.75, rough: 3, env }); c.noise({ dur: 1.1, f: [700, 1500], q: 0.8, amp: 0.6, rough: 31, env }); c.drive(1.8); } },
  /** Hurt, and more angry than hurt. */
  c_pain: { dur: 1.8, db: -12, takes: 3, make: c => { const f = c.r(0.94, 1.08), env = swell(0.1, 1); for (const [k, g] of [[1, 1.3], [0.5, 0.7], [1.49, 0.45]] as const) c.throat({ dur: 1.7, amp: g, f0: u => k * f * (124 + 120 * Math.sin(Math.PI * u ** 0.42)), v0: VOWEL.a, v1: VOWEL.o, breath: 0.6, rough: 3.4, env }); c.noise({ dur: 1.5, f: [2000, 800], q: 0.7, amp: 0.7, rough: 44, env }); c.drive(2.6); } },
  /** "Quieted were the fleecy cheeks" (3.97): the breath goes out of him and is let go. */
  c_still: { dur: 3, db: -20, takes: 1, make: c => { const env = swell(0.2, 1.4); c.throat({ dur: 2.9, amp: 0.7, f0: u => 66 - 22 * u, v0: VOWEL.o, v1: VOWEL.u, breath: 0.95, rough: 1.6, env }); c.noise({ dur: 2.9, f: [700, 260], q: 0.6, amp: 0.8, rough: 6, env }); } },
};

type Add = Parameters<Parameters<typeof layers>[1]>[0];
const run = (add: Add, n: string, db: number, at: number[], o: Partial<Layer> = {}, by = 0) => at.forEach((t, i) => add(n, db + by * i, { ...o, at: t }));
/** What happens once is as loud as he gets. */
const ONCE = /^(cry|stands|hull|halves|blade-snaps|phase-.*|stave-(wheel|break)|over-(turn|land)|vex-.*)$/;
/** What one of his cues sounds like. `k` is the cue's own number. Undefined: nothing to hear. */
export function charon(what: string, k: number | undefined, rnd: () => number): Said | undefined { const x = said(what, k, rnd); return x && !ONCE.test(what) ? { ...x, ls: x.ls.map(l => ({ ...l, db: l.db - 4 })) } : x; }
function said(what: string, k: number | undefined, rnd: () => number): Said | undefined {
  const near = (f: (add: Add) => void, hush?: [number, number], more: Layer[] = []): Said => ({ ls: [...layers(rnd, f), ...more], near: true, hush }), there = (f: (add: Add) => void, hush?: [number, number], more: Layer[] = []): Said => ({ ls: [...layers(rnd, f), ...more], hush });
  switch (what) {
    case 'phase-wake': return there(add => { add('c_heave', 2, { rate: 0.8, wet: 2 }); add('c_groan', 0, { at: 0.4, wet: 1.6 }); add('c_water', -6, { at: 0.6 }); }, [6, 1]);
    case 'phase-deck': return there(add => { add('c_cry', 0, { wet: 2 }); add('b_sub', -2); }, [12, 1.4]);
    case 'phase-rise': return there(add => { add('c_pain', 1, { rate: 0.85, wet: 2 }); add('c_groan', 0, { at: 0.5, rate: 0.7 }); add('b_vast', -2, { at: 0.8, rate: 0.7 }); }, [10, 1.4]);
    case 'phase-hull': return near(add => { add('c_groan', 1, { rate: 0.7 }); add('b_deep', 0); });
    case 'phase-halves': return near(add => { add('c_groan', 2, { rate: 0.6 }); add('c_water', 0); });
    case 'phase-keel': return near(add => { add('c_water', 0, { rate: 0.8 }); add('c_heave', 0, { at: 0.7, wet: 1.6 }); });
    case 'phase-won': return near(add => { add('gust', -10, { rate: 0.5, wet: 2, dull: 700 }); }, [16, 3]);

    // I. On the deck. The oar is heard coming; what he means to do with it has one sound each.
    case 'sweep-tell': return there(add => { add('c_heave', 0); add('c_groan', -2, { rate: 1.2 }); add('c_water', -8, { at: 0.2 }); });
    case 'sweep': return there(add => { add('t_swish', 4, { rate: 0.18 }); add('gust', 0, { rate: 1.1 }); add('t_scrape', -4, { rate: 0.4 }); run(add, 'moan', -9, [0.1, 0.34], { rate: 1.2 }); });
    case 'chop-tell': return there(add => { add('c_heave', 1, { rate: 0.85 }); add('t_swish', -6, { at: 0.4, rate: 0.2 }); add('c_water', -10, { at: 0.1 }); });
    case 'chop': return there(add => { add('t_great', 1, { rate: 0.6 }); add('timber', 2, { rate: 0.7 }); add('t_snap', 0, { rate: 0.4 }); add('b_vast', 2); run(add, 't_snap', -5, [0.05, 0.12, 0.22], { rate: 0.7 }, -1); }, [8, 0.3]);
    case 'grab-tell': return there(add => { add('c_heave', -1, { rate: 1.1 }); add('t_swish', -5, { at: 0.3, rate: 0.3 }); });
    case 'grab': return there(add => { add('t_punch', 1, { rate: 0.5 }); add('timber', 0, { rate: 0.8 }); add('t_leather', -2, { rate: 0.5 }); add('b_deep', 0); run(add, 'moan', -8, [0.08], { rate: 1.3 }); });
    case 'hurl': return there(add => { add('c_heave', 2, { rate: 1.1 }); add('t_swish', 0, { rate: 0.4 }); add('wail', -7, { at: 0.15, rate: 1.2 }); });
    case 'hurl-tell': case 'fell-tell': return there(add => { add('c_heave', 1, { rate: 0.9 }); add('c_groan', -1, { rate: 1.1 }); });
    case 'mast-hit': { const u = k ?? 0.5; return there(add => { add('t_great', -1 + 2 * u, { rate: 0.7 }); add('timber', 1, { rate: 0.75 }); add('t_snap', -3 + 3 * u, { at: 0.04, rate: 0.4 }); add('c_groan', -4 + 4 * u, { at: 0.2 }); add('b_deep', 0); }); }
    case 'mast-falls': return near(add => { add('c_break', 0, { rate: 0.9 }); add('c_groan', 2, { rate: 0.8 }); add('t_swish', -1, { at: 0.8, rate: 0.15 }); });
    case 'mast-down': return near(add => { add('t_great', 2, { rate: 0.5 }); add('c_break', 0, { rate: 1.2 }); add('b_vast', 3); run(add, 't_iron', -5, [0.1, 0.24, 0.42], { rate: 0.6 }); }, [10, 0.4]);
    case 'cut': { const u = k ?? 0.5; return there(add => { add('t_snap', -1, { rate: 0.9 - 0.4 * u }); add('timber', -3, { rate: 1.1 }); add('c_groan', -10 + 8 * u, { at: 0.08, rate: 1.3 }); }); }
    case 'blade-snaps': return near(add => { add('c_break', 3, { rate: 1.1 }); add('t_snap', 2, { rate: 0.3 }); add('b_vast', 0); add('c_pain', -1, { at: 0.35, wet: 2 }); add('c_water', -3, { at: 1.2 }); }, [12, 0.8]);

    // II. He stands up. The water says how big he is before the eye does.
    case 'stands': return near(add => { add('c_water', 4, { rate: 0.6 }); add('c_water', 2, { at: 0.5, rate: 0.75 }); add('c_groan', 0, { at: 0.2, rate: 0.6 }); add('b_vast', 2, { rate: 0.8 }); add('b_sub', 1, { at: 0.4 }); }, [14, 1.4]);
    case 'cry': return near(add => { add('c_cry', 3, { wet: 2.4 }); add('gust', -1, { rate: 0.7 }); add('b_sub', 0); add('thunder', -6, { at: 1 }); }, [16, 1.8]);
    case 'hull': return near(add => { add('c_break', 4, { rate: 0.8 }); add('t_great', 2, { rate: 0.45 }); add('b_vast', 3); add('c_water', 1, { at: 0.1 }); }, [14, 0.8]);
    case 'plank': return there(add => { add('t_snap', 0, { rate: 0.5 }); add('timber', -3, { rate: 0.9 }); add('c_water', -9, { at: 0.5 }); });
    case 'hands': return near(add => { add('splash_water', 0); add('r_gurgle', 0, { rate: 0.9 }); add('t_wet', -4, { at: 0.1 }); run(add, 'moan', -7, [0.1, 0.4], { rate: 1.1 }); }, undefined, cry('hero', 'pain', 0.7, rnd, 0.05));
    case 'pike-tell': return there(add => { add('c_heave', 2, { rate: 0.8 }); add('c_water', -5, { at: 0.2 }); });
    case 'pike': return there(add => { add('c_break', 0, { rate: 1.3 }); add('t_great', 1, { rate: 0.6 }); add('b_vast', 2); add('c_water', -3, { at: 0.06 }); }, [8, 0.3]);
    case 'heave-tell': return near(add => { add('c_groan', 3, { rate: 0.8 }); add('c_heave', 1, { rate: 0.75 }); });
    case 'heave': return near(add => { add('c_groan', 3, { rate: 0.6 }); add('c_water', 2, { at: 0.2, rate: 0.8 }); add('b_deep', 0); });
    case 'swat-tell': return there(add => { add('c_heave', 1); add('t_swish', -4, { at: 0.4, rate: 0.2 }); });
    case 'swat': return there(add => { add('t_swish', 4, { rate: 0.2 }); add('gust', 0, { rate: 1.3 }); add('t_scrape', -3, { at: 0.05, rate: 0.5 }); });
    case 'pulled-free': return there(add => { add('c_groan', 0, { rate: 1.4 }); add('t_snap', -3, { at: 0.2, rate: 0.7 }); });

    // III.
    case 'halves': return near(add => { add('c_break', 5, { rate: 0.7 }); add('c_break', 2, { at: 0.4, rate: 0.95 }); add('c_water', 2, { at: 0.3, rate: 0.7 }); add('b_vast', 3); add('b_sub', 2, { at: 0.2 }); }, [16, 1.2]);
    case 'fist-tell': return there(add => { add('c_heave', 1, { rate: 1.05 }); add('t_swish', -4, { at: 0.35, rate: 0.25 }); });
    case 'rung': return there(add => { add('c_break', -2, { rate: 1.4 }); add('t_punch', 1, { rate: 0.45 }); add('b_deep', 1); add('t_snap', 0, { rate: 0.5 }); });

    // IV.
    case 'fist': return there(add => { add('t_punch', 2, { rate: 0.4 }); add('t_great', 0, { rate: 0.6 }); add('timber', 0, { rate: 0.7 }); add('b_vast', 2); add('c_water', -5, { at: 0.1 }); }, [8, 0.3]);
    case 'turned': return near(add => { add('clang', 0, { rate: 0.7 }); add('t_steel', 0, { rate: 0.8 }); add('t_punch', -2, { at: 0.04, rate: 0.5 }); add('c_pain', -3, { at: 0.15 }); }, [10, 0.4]);
    case 'rake-tell': return there(add => { add('c_heave', 0, { rate: 0.95 }); add('t_scrape', -3, { at: 0.2, rate: 0.5 }); });
    case 'rake': return there(add => { add('t_scrape', 3, { rate: 0.35 }); add('t_swish', 1, { rate: 0.25 }); add('c_groan', -2, { rate: 1.3 }); });
    case 'rock-tell': return near(add => { add('c_groan', 3, { rate: 0.75 }); add('c_heave', 1, { rate: 0.8 }); });
    case 'rock': return near(add => { add('c_groan', 3, { rate: 0.6 }); add('c_water', 2, { rate: 0.8 }); add('b_deep', 0); });

    // On him.
    case 'stave-run': return near(add => { run(add, 'land_soft', -2, [0.08, 0.18, 0.28, 0.38, 0.48, 0.58, 0.68, 0.78, 0.88], { rate: 1.1 }); add('leap', 0, { at: 1 }); add('c_groan', -4, { rate: 1.2 }); }, undefined, cry('hero', 'strike', 0.7, rnd, 1));
    case 'stave-fist': return near(add => { add('t_flesh', 3, { at: 0.14, rate: 0.6 }); add('t_bone', -1, { at: 0.16, rate: 0.6 }); add('t_wet', -3, { at: 0.2, rate: 0.6 }); add('c_pain', 1, { at: 0.26, wet: 2 }); }, [10, 0.5]);
    case 'stave-lift': return near(add => { add('gust', -1, { rate: 0.9 }); add('c_heave', 1, { rate: 0.8 }); add('c_water', -5, { at: 0.2 }); });
    case 'stave-beard': return near(add => { add('leap', 1); add('gust', -5, { at: 0.2 }); add('grab', 0, { at: 0.72 }); add('t_leather', -3, { at: 0.72, rate: 1.3 }); add('c_heave', -1, { at: 0.8, rate: 1.2 }); });
    case 'stave-heave': return near(add => { add('t_flesh', 1, { at: 0.12, rate: 0.8 }); add('sizzle', -3, { at: 0.14 }); add('t_fire', -4, { at: 0.14 }); add('c_pain', -4, { at: 0.2, rate: 1.1 }); }, undefined, cry('hero', 'strike', 0.8, rnd));
    case 'stave-wheel': return near(add => { add('t_flesh', 3, { at: 0.12, rate: 0.5 }); add('jet', 2, { at: 0.16 }); add('verb_off', 0, { at: 0.35, rate: 0.5 }); add('sizzle', 1, { at: 0.3, rate: 0.6 }); add('c_pain', 4, { at: 0.24, rate: 0.85, wet: 2.2 }); add('b_vast', 0, { at: 0.16 }); }, [16, 1]);
    case 'stave-thrown': return near(add => { add('t_swish', 3, { rate: 0.3 }); add('gust', 1, { rate: 1.3 }); add('land_crush', 1, { at: 1.05 }); add('timber', -2, { at: 1.05 }); }, undefined, cry('hero', 'pain', 1, rnd, 1.08));
    case 'stave-break': return near(add => { add('c_groan', 4, { rate: 0.5 }); add('c_heave', 1, { rate: 0.7, wet: 2 }); run(add, 't_snap', -1, [0.35, 0.6, 0.78, 0.9, 1], { rate: 0.4 }, 0.7); }, [12, 1]);
    case 'over-top': return near(add => { run(add, 'grab', -1, [0.12, 0.45]); add('c_groan', 0, { rate: 0.8 }); });
    case 'tip-tell': return near(add => { add('c_groan', 5, { rate: 0.7 }); add('c_heave', 1, { rate: 0.8 }); add('gust', -4); });
    case 'over-tip': return near(add => { add('c_groan', 4, { rate: 0.55 }); add('c_water', 2, { at: 0.2, rate: 0.8 }); add('b_deep', 0, { at: 0.3 }); });
    case 'over-turn': return near(add => { add('c_groan', 4, { rate: 0.5 }); add('c_break', 1, { at: 0.5, rate: 0.8 }); add('c_water', 3, { at: 0.7, rate: 0.6 }); add('c_water', 3, { at: 1.5, rate: 0.7 }); add('gust', 0, { rate: 0.8 }); }, [10, 1.6]);
    case 'over-land': return near(add => { add('c_water', 4, { rate: 0.55 }); add('b_vast', 3); add('t_great', 0, { rate: 0.45 }); add('land_hard', 0, { at: 0.38 }); }, [12, 0.8]);

    // "Charon, vex thee not" (3.94). From here on there are no blows, and everything else gives way to it.
    case 'vex-raise': return there(add => { add('c_cry', -1, { rate: 0.9, wet: 2 }); add('c_groan', -4, { at: 0.4 }); add('c_water', -6, { at: 0.5 }); }, [8, 1]);
    case 'vex-lower': return near(add => { add('cloth', 0); add('t_steel', -12, { at: 0.5, rate: 0.7 }); }, [16, 2]);
    case 'vex-word': return near(add => { add('c_heave', -8, { at: 1.2, rate: 0.8, wet: 2 }); add('c_water', -12, { at: 2.6, rate: 0.7 }); }, [18, 5]);
    case 'vex-quiet': return near(add => { add('c_still', 3, { wet: 1.8 }); add('c_water', -10, { at: 1.2, rate: 0.6 }); }, [14, 2.4]);
    case 'vex-quake': return near(add => { add('t_rubble', 4, { rate: 0.4 }); add('collapse', 2, { rate: 0.5 }); add('b_sub', 3); add('b_vast', 2, { at: 0.6, rate: 0.6 }); add('thunder', 2, { at: 0.3 }); add('gust', 3, { at: 0.6, rate: 0.5 }); add('c_groan', 2, { at: 1, rate: 0.6 }); add('thunder', 3, { at: 1.9, rate: 0.8 }); add('t_rubble', 2, { at: 2.2, rate: 0.35 }); }, [10, 3]);
    case 'vex-sleep': return near(add => { add('verb_off', -2, { rate: 0.5 }); add('land_soft', 1, { at: 0.85, rate: 0.7 }); add('land_hard', -4, { at: 1.55, rate: 0.7, dull: 900 }); add('heart', -4, { at: 1.9 }); add('heart', -9, { at: 2.9, dull: 500 }); }, [20, 3.4]);
    case 'caught': return near(add => { add('t_punch', 2, { rate: 0.6 }); add('timber', -1, { rate: 0.7 }); }, [8, 0.3], cry('hero', 'pain', 1, rnd, 0.04));
    case 'shaken': return near(add => { add('t_leather', 0, { rate: 0.6 }); add('c_heave', -3); }, undefined, cry('hero', 'pain', 0.6, rnd, 0.05));
  }
  return undefined;
}
