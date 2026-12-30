import type { Recipe } from './foley.ts';
import { cry, layers, type Layer } from './blows.ts';
import { swell, VOWEL } from './dsp.ts';

/** "There standeth Minos horribly, and snarls" (5.4). An old king's dry voice, and under it the tail: a mile of scales on stone, which is heard all through the fight because it is what he sees with. */
export const MINOS: Record<string, Recipe> = {
  /** Scales, each the size of a shield, running over a stone edge one after another. */
  k_run: { dur: 2.4, db: -16, takes: 3, make: c => { let t = 0.02; const f = c.r(300, 380); while (t < 2.2) { const u = t / 2.3, e = Math.sin(Math.PI * u ** 0.7); c.modes(t, 0.2 + 0.6 * e, [[f * c.r(0.92, 1.1), 1, 0.03], [f * 2.4, 0.5, 0.02], [f * 4.3, 0.3, 0.012]]); c.noise({ at: t, dur: 0.05, f: 2400, q: 0.6, tau: 0.012, amp: 0.4 * e }); t += c.r(0.035, 0.055) * (1.6 - e); } c.noise({ dur: 2.3, kind: 'lp', f: [260, 620], amp: 0.9, rough: 20, env: swell(0.5, 0.9) }); c.noise({ dur: 2.3, f: [900, 1700], q: 0.6, amp: 0.35, rough: 38, env: swell(0.5, 0.9) }); } },
  /** The whole length of it drawn tight round something: hide on hide, and it groans like a hawser. */
  k_tight: { dur: 2.6, db: -15, takes: 2, make: c => { let t = 0.02; const f = c.r(88, 104); while (t < 2.4) { const u = t / 2.5; c.modes(t, 0.4 + 0.6 * u, [[f * (1 + 0.7 * u), 1, 0.07], [f * 2.2 * (1 + 0.6 * u), 0.6, 0.05], [f * 5.6, 0.2, 0.02]]); t += c.r(0.016, 0.034) * (1.6 - u); } c.tone({ dur: 2.5, f: [44, 71], amp: 0.8, rich: 0.8, env: swell(0.8, 0.9) }); c.noise({ dur: 2.5, f: [300, 1100], q: 0.7, amp: 0.4, rough: 26, env: swell(0.85, 1) }); c.drive(1.7); } },
  /** His snarl: teeth shut, all of it in the chest and the nose. */
  k_snarl: { dur: 1.7, db: -13, takes: 3, make: c => { const f = c.r(0.94, 1.06), env = swell(0.35, 1); for (const [k, g] of [[1, 1.2], [0.5, 0.9], [1.5, 0.3]] as const) c.throat({ dur: 1.6, amp: g, f0: u => k * f * (58 + 16 * Math.sin(Math.PI * u)), v0: VOWEL.u, v1: VOWEL.o, breath: 0.4, rough: 3.4, env }); c.noise({ dur: 1.6, f: [1900, 2700], q: 0.9, amp: 0.4, rough: 27, env }); c.drive(2); } },
  /** His voice when it is let out: it fills a hall, and it is used to being obeyed. */
  k_roar: { dur: 3.6, db: -10, takes: 2, make: c => { const env = swell(0.22, 0.8); for (const [k, g] of [[1, 1.4], [0.5, 1.1], [1.498, 0.5], [2.01, 0.2]] as const) c.throat({ dur: 3.5, amp: g, f0: u => k * (70 + 52 * Math.sin(Math.PI * u ** 0.55)), v0: VOWEL.o, v1: VOWEL.a, breath: 0.4, rough: 2.6, env }); c.noise({ dur: 3.4, f: [500, 1500], q: 0.6, amp: 0.7, rough: 36, env }); c.tone({ dur: 3.4, f: [50, 41], amp: 0.8, rich: 0.6, env }); c.drive(2.4); } },
  /** He has no eyes. He draws the air off a man, and knows what he has done. */
  k_snuff: { dur: 1.6, db: -16, takes: 2, make: c => { for (const [at, dur, g] of [[0, 0.32, 0.7], [0.42, 0.34, 0.85], [0.86, 0.7, 1.2]] as const) { const env = (u: number) => u ** 1.3 * Math.min(1, (1 - u) * 9); c.noise({ at, dur, f: [380, 1500], q: 0.9, amp: g, rough: 24, env }); c.throat({ at, dur, amp: g * 0.6, f0: () => 34, v0: VOWEL.u, v1: VOWEL.o, breath: 0.95, rough: 2, env }); } } },
  /** Struck: a sound no judge ought to make. */
  k_pain: { dur: 1.9, db: -12, takes: 3, make: c => { const f = c.r(0.94, 1.08), env = swell(0.12, 1); for (const [k, g] of [[1, 1.4], [0.5, 0.8], [1.51, 0.4]] as const) c.throat({ dur: 1.8, amp: g, f0: u => k * f * (92 + 110 * Math.sin(Math.PI * u ** 0.45)), v0: VOWEL.a, v1: VOWEL.o, breath: 0.4, rough: 3, env }); c.noise({ dur: 1.5, f: [1600, 600], q: 0.7, amp: 0.6, rough: 40, env }); c.drive(2.6); } },
};

type Add = Parameters<Parameters<typeof layers>[1]>[0];
const run = (add: Add, n: string, db: number, at: number[], o: Partial<Layer> = {}, by = 0) => at.forEach((t, i) => add(n, db + by * i, { ...o, at: t }));
export interface Said { ls: Layer[]; /** Heard as if beside him, wherever it is. */ near?: boolean; /** Everything else steps back: dB, seconds. */ hush?: [number, number] }

/** What happens once is as loud as he gets. */
const ONCE = /^(roar|opened|crushed|phase-.*|seam-(stab|roof|plunge)|weigh-loose|gorge-(bite|ninth|pit))$/;
/** What one of his cues sounds like. `k` is the cue's own number. Undefined: nothing to hear. */
export function minos(what: string, k: number | undefined, rnd: () => number): Said | undefined { const x = said(what, k, rnd); return x && !ONCE.test(what) ? { ...x, ls: x.ls.map(l => ({ ...l, db: l.db - 4 })) } : x; }
function said(what: string, k: number | undefined, rnd: () => number): Said | undefined {
  const near = (f: (add: Add) => void, hush?: [number, number], more: Layer[] = []): Said => ({ ls: [...layers(rnd, f), ...more], near: true, hush }), there = (f: (add: Add) => void, hush?: [number, number], more: Layer[] = []): Said => ({ ls: [...layers(rnd, f), ...more], hush });
  switch (what) {
    // The pillars move, and then you know what they are.
    case 'stir': return near(add => { add('k_run', 0, { rate: 0.6, wet: 2 }); add('k_tight', -4, { at: 0.5, rate: 0.7, wet: 2 }); add('t_rubble', -8, { at: 0.8, rate: 0.6 }); add('b_vast', -4, { at: 0.1, rate: 0.7 }); }, [8, 1.4]);
    case 'snarl': return there(add => { add('k_snarl', 3, { wet: 2 }); add('k_run', -8, { at: 0.3, rate: 0.8 }); }, [6, 0.8]);
    case 'phase-court': case 'phase-duel': return near(add => { add('k_roar', 1, { wet: 2.2 }); add('b_sub', 0); add('t_great', -2, { rate: 0.7 }); }, [14, 1.6]);
    case 'phase-judge': case 'phase-coils': return near(add => { add('k_roar', 0, { rate: 0.85, wet: 2.2 }); add('k_tight', -2, { rate: 0.8 }); add('t_rubble', -5, { at: 0.4, rate: 0.6 }); add('b_sub', 0); }, [12, 1.4]);
    case 'phase-won': return near(add => { add('gust', -4, { rate: 0.7, wet: 2 }); add('k_snarl', -12, { at: 1.6, rate: 0.8, wet: 3, dull: 900 }); }, [10, 2]);

    // I. What he means to do has one voice each, so that it can be known with the eyes shut.
    case 'noose-tell': return there(add => { add('k_run', 2, { rate: 1.25 }); add('t_swish', -4, { at: 0.35, rate: 0.28 }); });
    case 'noose': return there(add => { add('t_leather', 1, { rate: 0.4 }); add('t_punch', 0, { rate: 0.5 }); add('b_deep', 1); add('k_tight', -4, { rate: 1.5 }); });
    case 'knotted': return there(add => { add('k_tight', 0, { rate: 1.3 }); add('t_leather', -3, { at: 0.1, rate: 0.5 }); });
    case 'pulled-free': return there(add => { add('k_run', 0, { rate: 1.4 }); add('t_rocks', -6, { rate: 0.9 }); });
    case 'lash-tell': return there(add => { add('k_run', 3, { rate: 0.8 }); add('t_scrape', -4, { at: 0.2, rate: 0.4 }); });
    case 'lash': return there(add => { add('t_swish', 4, { rate: 0.2 }); add('gust', -3, { rate: 1.3 }); add('k_run', -2, { rate: 1.6 }); run(add, 't_rocks', -7, [0.1, 0.24, 0.4], { rate: 0.8 }, -1); });
    case 'gavel-tell': return there(add => { add('k_snarl', 2, { rate: 0.9 }); add('t_swish', -4, { at: 0.7, rate: 0.2 }); });
    case 'gavel': return there(add => { add('t_great', 2, { rate: 0.6 }); add('t_stone', 1, { rate: 0.45 }); add('b_vast', 3); add('t_rubble', -3, { at: 0.08, rate: 0.7 }); add('t_rocks', -5, { at: 0.2, rate: 0.7 }); }, [8, 0.3]);
    case 'topple-tell': return there(add => { add('k_tight', 2, { rate: 1.1 }); add('t_rubble', -3, { rate: 0.6 }); run(add, 't_stone', -8, [0.15, 0.42, 0.66], { rate: 0.5 }); });
    case 'topple': return there(add => { add('t_great', 2, { rate: 0.5 }); add('t_punch', 1, { rate: 0.4 }); add('b_vast', 3); add('t_leather', -1, { at: 0.03, rate: 0.35 }); add('t_rubble', -2, { at: 0.1, rate: 0.6 }); }, [8, 0.3]);
    case 'cut': { const u = k ?? 0.5; return there(add => { add('t_rip', -1, { rate: 0.7 }); add('t_wet', -5, { at: 0.04, rate: 0.7 }); add('k_pain', -7 + 5 * u, { at: 0.12, rate: 1.1 - 0.15 * u, wet: 1.8 }); }); }
    case 'opened': return near(add => { add('t_rip', 3, { rate: 0.5 }); add('t_wet', -1, { rate: 0.5 }); add('k_pain', 3, { at: 0.08, rate: 0.85, wet: 2 }); add('k_run', -2, { at: 0.3, rate: 1.2 }); add('b_vast', 0); }, [12, 0.8]);

    // II. The sentences.
    case 'gird': return there(add => { add('k_tight', 3, { rate: 0.9, wet: 1.6 }); add('k_run', -1, { at: 0.2, rate: 0.7 }); add('k_snarl', -4, { at: 0.8 }); add('b_deep', -2, { at: 1.5 }); });
    case 'drawn-up': return near(add => { add('k_run', 1, { rate: 0.6 }); add('t_rubble', 0, { rate: 0.6 }); add('t_great', 0, { at: 0.5, rate: 0.6 }); add('b_vast', 0, { at: 0.5 }); add('t_rocks', -4, { at: 0.8, rate: 0.8 }); });
    case 'verdict': return there(add => { add('bellfar', 0, { wet: 1.6 }); add('k_snarl', 0, { at: 0.1 }); });
    case 'sin-dark': return near(add => { add('verb_off', 0, { rate: 0.6 }); add('sigh', -4, { at: 0.5, wet: 2.4 }); add('k_run', -9, { at: 1.2, rate: 0.7, dull: 1200 }); }, [14, 2]);
    case 'sin-wind': return near(add => { add('gust', 4, { rate: 0.6 }); add('gust', 2, { at: 0.5, rate: 0.85 }); add('wail', -8, { at: 0.4, wet: 2 }); });
    case 'gust': return near(add => { add('gust', 2, { rate: 0.8 }); add('t_swish', -4, { rate: 0.25 }); });
    case 'borne': return there(add => { add('t_swish', 0, { rate: 0.3 }); add('moan', -9, { rate: 1.3 }); });
    case 'sin-hail': return near(add => { add('thunder', -2); run(add, 't_ice', -8, [0.3, 0.42, 0.5, 0.63, 0.7, 0.82, 0.9], { rate: 1.2 }); add('splash_mud', -6, { at: 0.5 }); });
    case 'hailstone': return there(add => { add('t_ice', 0, { rate: 0.7 }); add('t_stone', -5, { rate: 0.8 }); add('b_low', -4); });
    case 'sin-weights': return near(add => { add('boulder', 0); add('t_great', -4, { rate: 0.7 }); add('moan', -10, { at: 0.4 }); });
    case 'stone-rolls': return there(add => { add('boulder', 2, { rate: 0.9 }); add('b_deep', -3); add('t_rubble', -5, { rate: 0.6 }); });
    case 'sin-mire': return near(add => { add('sink', 0, { rate: 0.7 }); add('splash_mud', 0, { rate: 0.6 }); run(add, 'bubble', -4, [0.4, 0.7, 0.85, 1.2, 1.5], { rate: 0.8 }); });
    case 'hands': return there(add => { add('splash_mud', 0); add('r_gurgle', 0, { rate: 0.9 }); add('t_wet', -5, { at: 0.1 }); });
    case 'sin-tombs': return near(add => { add('lid', 0, { rate: 0.8 }); add('t_scrape', -2, { at: 0.2, rate: 0.4 }); add('t_fire', -6, { at: 0.6 }); });
    case 'lids': return near(add => { run(add, 't_scrape', -2, [0, 0.12, 0.3], { rate: 0.45 }); add('sizzle', -6, { at: 0.2 }); add('b_deep', -5); });
    case 'lids-open': return near(add => { add('t_blaze', 3, { rate: 0.8 }); add('jet', 0); run(add, 't_stone', -3, [0, 0.07, 0.16], { rate: 0.6 }); add('b_vast', -1); });
    case 'sin-flakes': return near(add => { add('t_blaze', -1, { rate: 0.6 }); add('burn', -2, { at: 0.3 }); add('gust', -7, { rate: 0.6 }); });
    case 'sin-ditches': return near(add => { add('t_rubble', 1, { rate: 0.5 }); add('b_vast', 1); add('timber', -8); });
    case 'ditch-tell': return near(add => { add('t_rubble', 0, { rate: 0.7 }); run(add, 't_snap', -7, [0.1, 0.24, 0.35], { rate: 0.45 }); });
    case 'ditch': return there(add => { add('t_great', 1, { rate: 0.5 }); add('t_stone', 0, { rate: 0.45 }); add('collapse', 0, { rate: 0.8 }); add('b_vast', 0); });
    case 'sin-ice': return near(add => { add('t_freeze', 3, { rate: 0.7 }); add('t_ice', -2, { at: 0.3, rate: 0.5 }); add('gust', -6, { rate: 0.5 }); });
    case 'frozen': return near(add => { add('t_freeze', 4, { rate: 0.9 }); add('t_ice', 0, { at: 0.12, rate: 0.6 }); add('heart', -2, { at: 0.5 }); }, [12, 1.2]);
    case 'crack': return near(add => { add('t_ice', 1, { rate: 0.8 }); add('t_snap', -4, { rate: 0.7 }); });
    case 'shattered': return near(add => { add('t_ice', 4, { rate: 0.6 }); run(add, 't_ice', -2, [0.04, 0.1, 0.18, 0.29], { rate: 1.2 }, -1.5); add('b_deep', 0); });
    case 'thrown-up': return near(add => { add('t_punch', 0, { rate: 0.6 }); add('t_leather', -3, { rate: 0.5 }); }, undefined, cry('hero', 'pain', 0.7, rnd, 0.05));

    // III. The coils turn under him the whole way up.
    case 'slide': return there(add => { add('k_run', 3, { rate: 0.7 }); add('k_tight', 0, { rate: 0.8 }); add('b_deep', -6); });

    // IV.
    case 'sting-tell': return there(add => { add('k_run', 1, { rate: 1.7 }); add('t_swish', -7, { at: 0.3, rate: 0.5 }); });
    case 'sting': return there(add => { add('t_punch', 1, { rate: 0.6 }); add('t_leather', 0, { rate: 0.45 }); add('b_deep', 0); });
    case 'turned': return near(add => { add('clang', 0, { rate: 0.7 }); add('t_steel', 0, { rate: 0.8 }); add('t_punch', -4, { at: 0.06, rate: 0.6 }); }, [10, 0.4]);
    case 'clap-tell': return there(add => { add('k_snarl', 2, { rate: 0.8 }); add('t_swish', -5, { at: 0.5, rate: 0.2 }); });
    case 'clap': return there(add => { add('t_punch', 3, { rate: 0.35 }); add('b_vast', 3); add('t_great', 0, { rate: 0.7 }); add('gust', -4, { rate: 1.4 }); }, [8, 0.3]);
    case 'roar-tell': return there(add => { add('n_breath', 0, { rate: 1.1 }); });
    case 'roar': return near(add => { add('k_roar', 3, { wet: 2.4 }); add('gust', -3, { rate: 0.7 }); add('b_sub', 0); }, [16, 1.8]);
    case 'crushed': return near(add => { add('t_bone', 1, { rate: 0.6 }); add('b_vast', 1); add('t_punch', 0, { rate: 0.5 }); }, [12, 0.4], cry('hero', 'pain', 1, rnd, 0.05));

    // On him.
    case 'seam-mount': return near(add => { add('leap', 0); add('t_leather', -4, { at: 0.55, rate: 0.7 }); }, undefined, cry('hero', 'strike', 0.8, rnd, 0.1));
    case 'seam-stab': return near(add => { add('t_flesh', 3, { at: 0.12, rate: 0.6 }); add('t_punch', 0, { at: 0.13, rate: 0.7 }); add('t_wet', -2, { at: 0.18, rate: 0.6 }); add('k_pain', 0, { at: 0.24, wet: 2 }); }, [10, 0.5]);
    case 'seam-drag': return near(add => { add('t_rip', 1, { rate: 0.4 }); add('k_run', 4, { rate: 1.5 }); add('k_run', 1, { at: 0.8, rate: 1.9 }); add('gust', -4, { at: 0.4, rate: 1.2 }); add('k_pain', -6, { at: 0.5, rate: 0.8, dull: 1600, wet: 2.4 }); });
    case 'rib-tell': return near(add => { add('t_rubble', -2, { rate: 0.9 }); add('gust', 0, { rate: 1.5 }); });
    case 'seam-rib': return near(add => { add('t_swish', 2, { rate: 0.4 }); add('t_stone', -2, { at: 0.14, rate: 0.7 }); });
    case 'seam-roof': return near(add => { add('t_great', 4, { rate: 0.5 }); add('t_stone', 2, { rate: 0.45 }); add('b_vast', 3); add('collapse', 1, { at: 0.1 }); add('gust', 2, { at: 0.5, rate: 0.6 }); add('thunder', -2, { at: 0.8 }); }, [14, 0.6]);
    case 'seam-heave': return near(add => { add('t_rip', 1, { rate: 0.55 }); add('t_wet', -4, { rate: 0.7 }); }, undefined, cry('hero', 'strike', 0.7, rnd));
    case 'seam-slit': return near(add => { add('t_rip', 4, { rate: 0.4 }); add('t_flesh', 0, { rate: 0.6 }); add('k_pain', -1, { at: 0.1, rate: 0.9, wet: 2.2 }); });
    case 'seam-plunge': return near(add => { add('t_rip', 4, { rate: 0.35 }); add('t_rip', 1, { at: 0.55, rate: 0.45 }); add('k_run', 2, { rate: 2 }); add('gust', 1, { rate: 1.4 }); add('k_pain', 1, { at: 0.3, rate: 0.8, wet: 2.2 }); }, [8, 0.8]);
    case 'seam-leave': return near(add => { add('t_swish', -2, { rate: 0.6 }); add('land_hard', 1, { at: 0.55 }); add('t_wet', -5, { at: 0.1 }); });
    case 'weigh-caught': return near(add => { add('t_leather', 3, { rate: 0.4 }); add('k_tight', 2, { rate: 1.6 }); add('b_deep', 0); }, [10, 0.5], cry('hero', 'pain', 0.9, rnd, 0.1));
    case 'weigh-lift': return near(add => { add('k_run', 0, { rate: 0.7 }); add('gust', -3, { at: 0.5, rate: 0.7 }); add('k_tight', -4, { at: 0.9 }); });
    case 'weigh-snuff': return near(add => { add('k_snuff', 5, { wet: 1.2 }); add('heart', -2, { at: 0.35 }); add('heart', 0, { at: 1.05 }); }, [16, 1.7]);
    case 'weigh-heave': return near(add => { add('t_flesh', 1, { rate: 0.8 }); add('t_rip', -3, { at: 0.05, rate: 0.8 }); }, undefined, cry('hero', 'strike', 0.8, rnd));
    case 'weigh-loose': return near(add => { add('t_flesh', 3, { rate: 0.6 }); add('t_rip', 2, { at: 0.05, rate: 0.5 }); add('k_pain', 2, { at: 0.12, wet: 2 }); add('k_run', 0, { at: 0.3, rate: 1.4 }); }, [10, 0.5]);
    case 'weigh-leap': return near(add => { add('leap', 1); add('gust', -4, { at: 0.2 }); add('land_hard', 0, { at: 0.92 }); });
    case 'gorge-seize': return near(add => { add('t_leather', 0, { at: 0.25, rate: 0.7 }); add('k_run', -3, { at: 0.3, rate: 1.3 }); });
    case 'gorge-heave': return near(add => { add('t_leather', 0, { rate: 0.6 }); add('k_tight', -4, { rate: 1.7 }); add('t_scrape', -6, { rate: 0.6 }); }, undefined, cry('hero', 'strike', 0.9, rnd));
    case 'gorge-haul': return near(add => { add('k_run', 2, { rate: 1.1 }); add('k_snarl', 0, { at: 0.3, rate: 1.1 }); });
    case 'gorge-beard': return near(add => { add('leap', 1); add('t_leather', -3, { at: 0.66, rate: 1.3 }); run(add, 'grab', -2, [0.68, 0.9, 1.12]); add('k_snarl', -2, { at: 0.5 }); });
    case 'claw-tell': return near(add => { add('t_swish', 0, { rate: 0.2 }); add('k_snarl', -1, { rate: 1.1 }); });
    case 'gorge-claw': return near(add => { add('t_swish', 3, { rate: 0.28 }); add('gust', -3, { rate: 1.5 }); });
    case 'gorge-jam': return near(add => { add('t_punch', 1, { rate: 0.5 }); add('t_leather', 0, { rate: 0.4 }); add('k_roar', -4, { at: 0.1, rate: 1.2, dull: 900 }); });
    case 'gorge-bite': return near(add => { add('t_bone', 4, { rate: 0.4 }); add('g_bite', 3, { rate: 0.5 }); add('t_wet', 2, { at: 0.06, rate: 0.5 }); add('b_vast', 3); add('k_pain', 3, { at: 0.22, rate: 0.8, dull: 1500, wet: 2 }); }, [18, 1]);
    case 'gorge-ninth': return near(add => { add('k_tight', 5, { rate: 0.8 }); add('k_run', 2, { at: 0.2, rate: 0.6 }); run(add, 't_bone', 0, [0.9, 1.3, 1.9], { rate: 0.45 }); add('t_great', 0, { at: 1.2, rate: 0.5 }); add('b_sub', 1, { at: 0.9 }); }, [10, 1.5]);
    case 'gorge-away': return near(add => { add('leap', 1); add('gust', 0, { at: 0.2, rate: 0.9 }); });
    case 'gorge-pit': return near(add => { add('collapse', 4, { rate: 0.6 }); add('t_great', 3, { at: 0.3, rate: 0.45 }); add('collapse', 2, { at: 1.1, rate: 0.8 }); add('t_stone', 0, { at: 1.6, rate: 0.5 }); add('gust', 2, { rate: 0.6 }); add('b_sub', 2, { at: 0.2 }); add('land_crush', 2, { at: 3.45 }); }, [10, 2]);
    case 'gorge-rest': return near(add => { add('t_rubble', -5, { rate: 0.8 }); add('r_breath', -2, { at: 0.4 }); add('gust', -7, { rate: 0.6 }); });
    case 'caught': return near(add => { add('t_punch', 2, { rate: 0.6 }); add('t_stone', -1, { rate: 0.7 }); }, [8, 0.3], cry('hero', 'pain', 1, rnd, 0.04));
    case 'shaken': return near(add => { add('t_leather', 0, { rate: 0.6 }); add('k_snarl', -3); }, undefined, cry('hero', 'pain', 0.6, rnd, 0.05));
  }
  return undefined;
}
