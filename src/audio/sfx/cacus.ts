import type { Recipe } from './foley.ts';
import { contact, cry, layers, type Layer } from './blows.ts';
import { swell, VOWEL, type Clip } from './dsp.ts';

/** Cacus (Inferno 25.16-33). Four that are one: a man who screams, a horse of seven metres, a dragon that lies on his shoulders, and the snakes along his back, who are never quite silent. See docs/CACUS.md. */
const man = (c: Clip, at: number, dur: number, lo: number, hi: number, amp: number, from = VOWEL.a, to = VOWEL.e) => { for (const [k, g] of [[1, 1], [1.26, 0.4], [0.5, 0.7]] as const) c.throat({ at, dur, amp: amp * g, f0: u => k * (lo + (hi - lo) * Math.sin(Math.PI * u ** 0.5)) * (1 + 0.02 * Math.sin(u * 60)), v0: from, v1: to, breath: 0.4, rough: 3, env: swell(0.2, 0.7) }); };
const scales = (c: Clip, at: number, dur: number, n: number, amp: number) => c.grains({ at, dur, n, f: [1800, 7200], tau: [0.001, 0.004], amp, noisy: 1, env: u => Math.sin(Math.PI * u) });
export const CACUS: Record<string, Recipe> = {
  /** "Come crying out: Where is, where is the scoffer?" No words; but it goes up twice, as the question does, and there is a horse in it. */
  c_scream: { dur: 2.6, db: -10, takes: 2, make: c => { man(c, 0, 0.8, 130, 300, 1.4, VOWEL.e, VOWEL.a); man(c, 0.85, 1.6, 150, 390, 1.6, VOWEL.e, VOWEL.a); c.throat({ at: 0.9, dur: 1.5, amp: 0.7, f0: u => 760 - 420 * u + 40 * Math.sin(u * 130), v0: VOWEL.e, v1: VOWEL.a, breath: 0.5, rough: 4, env: swell(0.15, 0.9) }); c.noise({ dur: 2.4, f: [900, 2600], q: 0.7, amp: 0.4, rough: 36, env: swell(0.4, 0.8) }); c.drive(2.4); } },
  /** Hurt, all of him at once. */
  c_pain: { dur: 1.6, db: -12, takes: 3, make: c => { man(c, 0, 1.3, c.r(140, 160), c.r(280, 340), 1.4, VOWEL.a, VOWEL.o); c.throat({ at: 0.04, dur: 1.3, amp: 0.9, f0: u => 900 - 600 * u + 60 * Math.sin(u * 110), v0: VOWEL.e, v1: VOWEL.a, breath: 0.45, rough: 4, env: swell(0.1, 0.9) }); c.drive(2.4); } },
  /** Air through a horse's nose: it flutters. */
  c_snort: { dur: 0.9, db: -16, takes: 4, make: c => { const f = c.r(0.85, 1.1); c.noise({ dur: 0.8, f: [1300 * f, 420], q: 0.8, amp: 1.2, rough: 26, env: swell(0.1, 1) }); c.noise({ dur: 0.7, kind: 'lp', f: [380, 160], amp: 1, rough: 24, env: swell(0.12, 1) }); c.throat({ dur: 0.6, amp: 0.5, f0: () => 52 * f, v0: VOWEL.o, v1: VOWEL.u, breath: 0.7, rough: 4, env: swell(0.1, 1) }); } },
  /** One round hoof as wide as a shield, and what weighs on it. */
  c_hoof: { dur: 0.55, db: -15, takes: 6, make: c => { const f = c.r(0.88, 1.12); c.tone({ dur: 0.36, f: [96 * f, 36 * f], tau: 0.08, amp: 1.7, curve: 0.3 }); c.modes(0, 0.8, [[410 * f, 1, 0.055], [980 * f, 0.6, 0.035], [1900 * f, 0.25, 0.02]]); c.noise({ dur: 0.05, f: 1500, q: 0.7, tau: 0.01, amp: 0.9 }); c.noise({ at: 0.015, dur: 0.4, kind: 'lp', f: [420, 110], tau: 0.1, amp: 0.8, rough: 20 }); c.grains({ at: 0.04, dur: 0.4, n: 18, f: [900, 3600], tau: [0.003, 0.012], amp: 0.25, noisy: 1, env: u => (1 - u) ** 2 }); c.drive(1.5); } },
  /** "I do not think Maremma has so many": hundreds, none of them loud. */
  c_snakes: { dur: 2.4, db: -19, takes: 3, make: c => { for (let i = 0; i < 9; i++) { const at = c.rnd() * 1.5, d = c.r(0.4, 0.9); c.noise({ at, dur: d, f: [c.r(3600, 6200), c.r(3000, 7000)], q: 1.4, amp: c.r(0.3, 0.9), env: swell(0.2, 1.2) }); } scales(c, 0, 2.3, 240, 0.5); } },
  /** One of them, and it means you. */
  c_strike: { dur: 0.6, db: -14, takes: 3, make: c => { c.noise({ dur: 0.4, f: [2600, 7200], q: 1, amp: 1.2, env: u => u * u * Math.min(1, (1 - u) * 9) }); c.modes(0.36, 0.8, [[c.r(900, 1100), 1, 0.03], [c.r(2300, 2700), 0.7, 0.02]]); c.noise({ at: 0.36, dur: 0.16, f: 800, q: 0.8, tau: 0.03, amp: 1.2 }); scales(c, 0, 0.5, 60, 0.6); } },
  /** They draw tight. */
  c_coil: { dur: 1.2, db: -17, takes: 3, make: c => { c.noise({ dur: 1.1, f: [300, 760], q: 2.6, amp: 1, rough: 48, env: swell(0.6, 1) }); c.noise({ dur: 1.1, f: [1400, 2200], q: 1.6, amp: 0.4, rough: 70, env: swell(0.7, 1) }); scales(c, 0, 1.1, 170, 0.8); } },
  /** The dragon: a throat with a stove behind it. */
  c_dragon: { dur: 1.7, db: -12, takes: 3, make: c => { for (const [k, g] of [[1, 1], [1.41, 0.6], [2.03, 0.3]] as const) c.throat({ dur: 1.6, amp: g * 1.4, f0: u => k * (96 + 120 * Math.sin(Math.PI * u ** 0.7)), v0: VOWEL.o, v1: VOWEL.a, breath: 0.6, rough: 5, env: swell(0.3, 0.8) }); c.noise({ dur: 1.6, f: [700, 3000], q: 0.6, amp: 0.8, rough: 52, env: swell(0.45, 0.7) }); c.drive(2.6); } },
  /** And what comes out of it. */
  c_jet: { dur: 1.9, db: -11, takes: 2, make: c => { const env = (u: number) => Math.min(1, u * 12) * (1 - u) ** 0.6; c.noise({ dur: 1.8, f: [420, 900], q: 0.4, amp: 1.6, rough: 30, env }); c.noise({ dur: 1.8, kind: 'lp', f: [180, 110], amp: 1.6, rough: 15, env }); c.noise({ dur: 1.7, f: [2400, 3800], q: 0.6, amp: 0.5, rough: 60, env }); c.grains({ dur: 1.7, n: 120, f: [700, 5200], tau: [0.001, 0.005], amp: 0.8, noisy: 1, env }); c.drive(1.7); } },
  /** Olive wood, very old and very hard, on a head. */
  c_mace: { dur: 1, db: -10, takes: 6, make: c => { const f = c.r(0.9, 1.1); c.tone({ dur: 0.5, f: [150 * f, 40 * f], tau: 0.1, amp: 2, curve: 0.3 }); c.modes(0, 1, [[290 * f, 1, 0.07], [640 * f, 0.8, 0.045], [1500 * f, 0.5, 0.02]]); c.noise({ dur: 0.05, f: 1900, q: 0.6, tau: 0.009, amp: 1.7 }); c.noise({ at: 0.012, dur: 0.3, f: [700, 300], q: 0.8, tau: 0.05, amp: 1.2, rough: 60 }); c.grains({ at: 0.01, dur: 0.18, n: 22, f: [1400, 4200], tau: [0.001, 0.005], amp: 0.8, noisy: 1 }); c.drive(2); } },
  /** "And ashes wholly / Behoved it that in falling he became" (24.101-102). Something heavy that weighs nothing. */
  c_ash: { dur: 3, db: -17, takes: 1, make: c => { c.noise({ dur: 2.9, kind: 'lp', f: [2600, 300], amp: 1, rough: 8, env: swell(0.15, 1.2) }); c.noise({ dur: 2.8, f: [5200, 1700], q: 0.6, amp: 0.4, env: swell(0.2, 1.4) }); c.grains({ dur: 2.8, n: 340, f: [1200, 6800], tau: [0.001, 0.004], amp: 0.35, noisy: 1, env: u => (1 - u) ** 1.5 }); } },
};

type Add = Parameters<Parameters<typeof layers>[1]>[0];
const run = (add: Add, n: string, db: number, at: number[], o: Partial<Layer> = {}, by = 0) => at.forEach((t, i) => add(n, db + by * i, { ...o, at: t }));
export interface Said { ls: Layer[]; /** Heard as if beside him, wherever it is. */ near?: boolean; /** Everything else steps back: dB, seconds. */ hush?: [number, number] }
/** What happens once is as loud as he gets. The rest stays under it; his hooves, his cry and his dragon a little less so, for they are what Dante steers by. */
const ONCE = /^(home|mace|unfelt|transfixed|hill|doom|crash|phase-.*|tip-breaks|end-drive|end-fall|after-burns)$/, GUIDE = /^(hoof|charge.*|scream|.*-tell|lurk|snort)$/;
export function cacus(what: string, k: number | undefined, rnd: () => number): Said | undefined { const x = said(what, k, rnd); return x && !ONCE.test(what) ? { ...x, ls: x.ls.map(l => ({ ...l, db: l.db - (GUIDE.test(what) ? 2 : 4.5) })) } : x; }
/** What one of his cues sounds like. `k` is the cue's own number. Undefined: nothing to hear. */
function said(what: string, k: number | undefined, rnd: () => number): Said | undefined {
  const L = (f: (add: Add) => void) => layers(rnd, f), near = (f: (add: Add) => void, hush?: [number, number], more: Layer[] = []): Said => ({ ls: [...L(f), ...more], near: true, hush }), there = (f: (add: Add) => void, hush?: [number, number], more: Layer[] = []): Said => ({ ls: [...L(f), ...more], hush });
  const struck = (dmg: number) => contact({ by: 'brute', on: 'hero', react: 'launch', dmg }, rnd), hide = (dmg: number) => contact({ by: 'hero', on: 'umbra', react: 'stagger', dmg }, rnd), sore = () => cry('hero', 'pain', 0.8, rnd);
  switch (what) {
    case 'comes': return there(add => { add('c_snakes', 5, { wet: 1.4 }); add('c_snakes', 3, { at: 0.8, rate: 0.8 }); add('b_sub', -2, { at: 0.9 }); }, [8, 1.4]);
    case 'scream': return there(add => { add('c_scream', 5, { wet: 2 }); add('c_snakes', 0); add('c_dragon', -2, { at: 1 }); }, [12, 1.6]);
    case 'hoof': return there(add => { add('c_hoof', k && k > 0.6 ? 2 : -7, { rate: k && k > 0.6 ? 0.92 : 1.05 }); if (k && k > 0.6) add('b_low', -9); });
    // Each thing he is about to do has its own voice, so that it can be known with the eyes shut.
    case 'charge-tell': return there(add => { add('c_scream', 1, { rate: 1.15, wet: 1.6 }); run(add, 'c_hoof', -5, [0.36, 0.62]); });
    case 'charge': return there(add => { add('c_snort', 2, { rate: 0.8 }); add('t_rocks', -4, { rate: 0.8 }); add('b_deep', -2); });
    case 'rear-tell': return there(add => { add('c_pain', -1, { rate: 0.82 }); add('c_snort', 0, { at: 0.5 }); add('c_dragon', -6, { at: 0.4 }); });
    case 'swat-tell': return there(add => { add('c_snort', 3); add('c_snakes', -3); });
    case 'kick-tell': return there(add => { add('c_snort', 3, { rate: 0.75 }); add('t_scrape', -3, { at: 0.12, rate: 0.5 }); });
    case 'gout-tell': case 'sweep-tell': return there(add => { add('c_dragon', 3, { rate: 0.85, wet: 1.5 }); add('t_fire', -4, { at: 0.4 }); });
    case 'cutR-tell': case 'cutL-tell': return there(add => { add('t_fire', 0, { rate: 0.7 }); add('t_steel', -6, { rate: 0.4 }); add('c_snort', -2); });
    case 'cleave-tell': return there(add => { add('c_scream', -3, { rate: 0.85 }); add('t_fire', 2, { at: 0.3, rate: 0.6 }); });
    case 'doom-tell': return there(add => { add('c_scream', 4, { rate: 0.78, wet: 2 }); add('c_dragon', 2, { at: 0.3 }); }, [10, 1.4]);
    case 'swing': return there(add => { add('t_swish', 4, { rate: 0.3 }); add('gust', -4, { rate: 1.3 }); });
    case 'swing-fire': return there(add => { add('t_swish', 4, { rate: 0.26 }); add('t_blaze', 2, { rate: 0.9 }); add('t_steel', -8, { rate: 0.35 }); });
    case 'cleave': return near(add => { add('t_steel', 2, { rate: 0.42 }); add('t_stone', 2, { rate: 0.5 }); add('t_blaze', 1); add('b_vast', 0); }, [9, 0.3]);
    case 'stuck': return there(add => { add('t_scrape', 0, { rate: 0.4 }); add('c_snort', -2, { at: 0.3 }); });
    case 'stamp': return near(add => { add('c_hoof', 4, { rate: 0.7 }); add('c_hoof', 3, { at: 0.05, rate: 0.75 }); add('b_vast', 1); add('t_rocks', -1, { rate: 0.7 }); }, [9, 0.3]);
    case 'kick': return there(add => { add('t_swish', 4, { rate: 0.4 }); add('c_hoof', -3, { at: 0.3 }); });
    case 'off': case 'wheels': return there(add => { add('c_snort', 1); add('t_scrape', -2, { rate: 0.5 }); });
    case 'skid': return there(add => { add('t_scrape', 2, { rate: 0.42 }); add('t_rocks', -2, { rate: 0.8 }); run(add, 'c_hoof', -4, [0.05, 0.2, 0.42]); });
    case 'spit': return there(add => { add('c_dragon', -4, { rate: 1.4 }); add('t_blaze', 0, { at: 0.1, rate: 1.2 }); });
    case 'lays-fire': return there(add => { add('c_jet', 0, { rate: 0.9 }); add('c_dragon', -4); });
    case 'gout': return there(add => { add('c_jet', 4); add('t_blaze', 1); });
    case 'sweep': return there(add => { add('c_jet', 4, { rate: 0.8, wet: 1.6 }); add('c_jet', 2, { at: 1.3, rate: 0.85, wet: 1.6 }); add('t_blaze', 0); });
    case 'lurk': return there(add => { add('c_snort', -4, { wet: 2.2, dull: 2600 }); add('drip', -6, { at: 0.5 }); });
    case 'snort': return there(add => { add('c_snort', 4); add('c_snakes', -4); });
    // What is done to him.
    case 'cut': return near(add => { add('c_snakes', -9); add('b_low', -6); }, [4, 0.1], hide(22 + 12 * (k ?? 0.5)));
    case 'glance': return there(add => { add('t_steel', -4, { rate: 1.2 }); add('c_strike', -5); });
    case 'fist': return near(add => { add('t_punch', 1, { rate: 0.7 }); add('c_snort', -8, { at: 0.04 }); }, [4, 0.1]);
    case 'hamstring': return near(add => { add('t_steel', 0, { rate: 0.8 }); add('t_rip', 3, { rate: 0.7 }); add('c_pain', 2, { at: 0.05 }); add('b_deep', -1); }, [10, 0.3], hide(40));
    case 'belly': return near(add => { add('t_rip', 4, { rate: 0.6 }); add('c_pain', 3, { at: 0.04 }); add('b_deep', 0); }, [11, 0.35], hide(44));
    case 'deep': return near(add => { add('t_rip', 2, { rate: 0.6 }); add('c_pain', 1, { at: 0.05 }); add('b_deep', -1); }, [9, 0.3], hide(38));
    case 'stumble': return there(add => { run(add, 'c_hoof', -1, [0, 0.13, 0.4]); add('c_pain', -2, { rate: 0.9 }); add('t_scrape', -2, { rate: 0.5 }); });
    case 'stun': return there(add => { add('c_pain', 1, { rate: 0.72 }); add('c_snakes', -2, { at: 0.4 }); });
    case 'under': return near(add => { add('t_swish', 2, { rate: 0.35 }); add('c_hoof', 1); add('c_hoof', 0, { at: 0.12 }); }, [8, 0.4]);
    // What he does to Dante.
    case 'trampled': return near(add => { add('c_hoof', 4); add('c_hoof', 2, { at: 0.09 }); add('b_vast', -2); }, [12, 0.4], [...struck(32), ...sore()]);
    case 'struck': return near(add => { add('b_deep', -2); add('t_punch', 1, { rate: 0.6 }); }, [9, 0.3], struck(24));
    case 'seared': return near(add => { add('t_blaze', 0, { rate: 1.1 }); add('t_steam', -4); }, [6, 0.2], sore());
    case 'parried': return near(add => { add('parry_l', 3); add('t_steel', 1, { rate: 0.6 }); add('b_deep', -4); }, [10, 0.25]);
    case 'blocked': return near(add => { add('t_steel', -2, { rate: 0.7 }); add('t_punch', -3); });
    case 'ditch': case 'driven': return near(add => { add('c_snakes', 6); run(add, 'c_strike', 1, [0, 0.13, 0.31]); }, [9, 0.6], sore());
    case 'coil': return near(add => { add('c_strike', 3); add('c_coil', 4, { at: 0.15 }); }, [8, 0.5]);
    case 'tear': return near(add => { add('c_coil', 0, { rate: 1.3 }); add('t_leather', -1); });
    case 'loosed': return near(add => { add('t_rip', 1); add('c_snakes', 1); });
    case 'constricted': return near(add => { add('c_coil', 4, { rate: 0.8 }); add('t_bone', -1); }, [8, 0.4], sore());
    case 'slipped': return near(add => { add('c_strike', 2); add('t_leather', -2); }, [6, 0.3], sore());
    case 'choked': return near(add => { add('t_steam', -4, { rate: 0.6, dull: 1500 }); }, [5, 0.4], sore());
    // The hall.
    case 'pillar': return near(add => { add('b_vast', 3); add('t_stone', 4, { rate: 0.4 }); run(add, 't_rubble', 1, [0.05, 0.5, 1.1], { rate: 0.6 }, -1.5); run(add, 't_stone', 0, [0.3, 0.6, 0.85], { rate: 0.5 }, -1); }, [13, 0.8]);
    case 'rubble': return there(add => { const t = k ?? 1; add('t_rocks', -8, { rate: 0.7 }); add('t_stone', 1, { at: t, rate: 0.55 }); add('t_rubble', -2, { at: t, rate: 0.8 }); });
    case 'hill': return near(add => { add('b_sub', 5); add('b_vast', 5); run(add, 't_rubble', 4, [0, 0.4, 0.9, 1.5, 2.2], { rate: 0.5, wet: 1.8 }, -1); run(add, 't_stone', 3, [0.1, 0.35, 0.7, 1.2, 1.8], { rate: 0.38 }, -0.6); add('gust', 2, { at: 1.4, rate: 0.7 }); }, [18, 2.4]);
    // Going round, and up, and down.
    case 'unarmed': return near(add => { add('t_steel', 1, { rate: 0.7 }); add('c_coil', 1); }, [10, 0.8]);
    case 'drawn': return near(add => { add('t_scrape', 3, { rate: 1.1 }); add('t_steel', 2, { at: 0.35, rate: 0.55 }); add('t_rip', 0); add('c_pain', 0, { rate: 0.85 }); }, [12, 0.8]);
    case 'kindled': return near(add => { add('c_jet', 2, { rate: 1.1 }); add('t_blaze', 3, { rate: 0.7 }); add('c_dragon', 0); }, [10, 0.8]);
    case 'doom': return near(add => { add('b_sub', 5); add('b_vast', 4); add('c_hoof', 4, { rate: 0.6 }); add('t_stone', 4, { rate: 0.35 }); add('t_rubble', 1, { at: 0.12, rate: 0.55 }); }, [16, 0.9]);
    case 'landed': return near(add => { add('t_punch', -2, { rate: 0.7 }); add('splash_water', 4); add('t_bone', -4, { at: 0.06 }); });
    case 'out': return near(add => { add('gust', 3); add('c_scream', -1, { at: 0.2, wet: 2 }); });
    case 'over-him': return near(add => { add('c_jet', 5); add('t_blaze', 3); }, [12, 0.6]);
    case 'road-burns': return there(add => { add('t_blaze', 4, { rate: 0.7 }); add('c_jet', 2); });
    case 'retaken': return near(add => { add('t_steel', 4, { rate: 0.8 }); add('t_leather', 0); add('c_pain', -1, { at: 0.08 }); }, [12, 0.6]);
    case 'rent': return near(add => { add('t_rip', 3, { rate: (k ?? 1) > 1 ? 0.45 : 0.55 }); add('t_bone', 0, { rate: 0.6, at: 0.1 }); add('c_pain', 3, { at: 0.08, rate: 0.9 }); }, [15, 0.6], hide(46));
    case 'home': return near(add => { add('t_rip', 5, { rate: 0.5 }); add('t_bone', 3, { rate: 0.7 }); add('t_steel', 2, { rate: 0.5 }); add('c_pain', 6, { at: 0.06, rate: 0.85, wet: 2 }); add('b_sub', 3); }, [18, 0.9], hide(60));
    case 'crash': return near(add => { add('b_sub', 5); add('b_vast', 4); add('t_stone', 3, { rate: 0.4 }); add('c_pain', 1, { at: 0.1, rate: 0.7 }); run(add, 't_scrape', 3, [0.15, 0.7, 1.3, 1.9], { rate: 0.35 }, -1.5); add('t_rubble', 1, { at: 0.2, rate: 0.6 }); }, [16, 1]);
    case 'wrested': return near(add => { add('t_stone', 2, { rate: 0.7 }); add('t_rocks', 0); add('m_creak', 1, { rate: 1.2 }); }, [9, 0.4]);
    case 'mace': { const u = Math.min(1, (k ?? 1) / 10); return near(add => { add('c_mace', 1 + 3 * u, { rate: 1.02 - 0.2 * u }); add('t_bone', -4 + 5 * u, { rate: 0.9 - 0.25 * u }); add('c_coil', -4 + 4 * u, { at: 0.1 }); if (u < 0.75) add('c_pain', -2 - 8 * u, { at: 0.06, rate: 0.9 - 0.3 * u }); add('b_deep', -2 + 4 * u); }, [10 + 6 * u, 0.3]); }
    // He is past feeling them. No voice, and hardly a room.
    case 'unfelt': return near(add => { add('c_mace', -1, { rate: 0.8, dull: 1500 }); add('b_low', -4); }, [16, 0.5]);
    case 'transfixed': return near(add => { add('c_strike', 5, { rate: 0.75 }); add('t_rip', 1); add('t_bone', -2); }, [16, 0.8]);
    case 'dropped': return there(add => { add('t_block', 0, { rate: 0.7 }); add('t_block', -6, { at: 0.3, rate: 0.75 }); });
    case 'whole': return there(add => { add('c_snort', 1); add('c_snakes', 1); });
    case 'phase-road': return there(add => add('c_snakes', 0)); case 'phase-blade': return near(add => { add('t_blaze', 1, { rate: 0.7 }); add('c_scream', 0, { at: 0.1 }); }); case 'phase-cave': return near(add => { add('drip', 2); add('c_dragon', -5, { dull: 900, wet: 3 }); }); case 'phase-roof': return near(add => { add('c_scream', 2, { wet: 2 }); add('gust', -2); });
    // The steps of what they do together.
    case 'theft-bitten': return near(add => { add('t_rip', 3, { rate: 0.6 }); run(add, 'c_strike', 1, [0.12, 0.24]); add('c_coil', 2, { at: 0.3 }); add('c_pain', 0); }, [12, 0.7]);
    case 'theft-pull': case 'theft-drag': return near(add => { add('t_leather', 2, { rate: 0.8 }); add('c_coil', 3); add('c_snort', -2); }, [8, 0.4]);
    case 'theft-let': return near(add => { add('c_strike', 3); add('t_swish', 0, { rate: 0.6 }); }, [10, 0.6]);
    case 'theft-look': return there(add => { add('c_snort', 1, { rate: 0.8 }); add('c_snakes', 1); }, [12, 2]);
    case 'tip-breaks': return near(add => { add('b_sub', 5); run(add, 't_stone', 4, [0, 0.2, 0.45, 0.8], { rate: 0.36 }); run(add, 't_rubble', 2, [0.1, 0.6, 1.1], { rate: 0.5 }); }, [16, 1.2]);
    case 'haul-caught': return near(add => { add('t_leather', 3, { rate: 0.8 }); add('c_coil', 3); add('c_snakes', 1); }, [8, 0.4]); case 'haul-drags': return near(add => { add('g_slide', 0, { rate: 1.3 }); add('c_snort', -2); }); case 'haul-stamp': return near(add => { add('c_snort', 0, { rate: 0.8 }); }); case 'flung': case 'haul-thrown': return near(add => { add('gust', 0, { rate: 1.3 }); add('t_leather', -2); });
    case 'tip-slab': return near(add => { add('t_stone', 3, { rate: 0.5 }); add('gust', 1, { rate: 0.6, at: 0.2 }); run(add, 't_rocks', 0, [0.3, 0.6, 0.9], { rate: 0.7 }); }); case 'tip-chute': return near(add => { add('g_slide', 2, { rate: 0.9 }); run(add, 't_rubble', 1, [0.1, 0.5, 0.9], { rate: 0.7 }); });
    case 'tip-slides': return near(add => { add('g_slide', 3); run(add, 't_rocks', 0, [0.2, 0.6, 1, 1.4], { rate: 0.8 }); });
    case 'tip-leaps': case 'sky-dive': return near(add => { add('leap', 2); add('t_leather', -2); });
    case 'sky-light': return near(add => { add('b_vast', 2); add('c_scream', 1, { at: 0.9, wet: 2 }); });
    case 'back-catch': return near(add => { add('t_leather', 2, { rate: 0.8 }); add('c_pain', 0); add('c_hoof', 1); }, [9, 0.4]);
    case 'back-haul': case 'back-climb': return near(add => { add('t_leather', 1); add('c_snakes', 1); add('c_snort', -4); });
    case 'back-tear': return near(add => { add('t_rip', 1); add('c_strike', 0, { at: 0.05 }); add('c_coil', 1); }, [7, 0.3]);
    case 'back-duck': return near(add => { add('t_leather', 0); add('c_dragon', 3); }, [9, 0.3]);
    case 'back-horns': return near(add => { add('t_bone', 0, { rate: 0.8 }); add('c_dragon', 5, { rate: 1.2 }); add('t_leather', 1); }, [11, 0.5]);
    case 'back-snakes': return near(add => { add('c_dragon', 1); add('c_jet', 4, { at: 0.32 }); add('c_snakes', 6, { at: 0.5, rate: 1.4 }); add('t_steam', 0, { at: 0.7 }); }, [9, 0.6]);
    case 'back-ahead': return near(add => { add('c_dragon', 1); add('c_jet', 4, { at: 0.28 }); }, [7, 0.5]);
    case 'back-him': return near(add => { add('c_dragon', 1); add('c_jet', 5, { at: 0.32, rate: 0.85 }); add('c_scream', 4, { at: 0.6, rate: 0.9 }); }, [12, 0.8]);
    case 'end-reach': return near(add => { add('t_swish', 1, { rate: 0.4 }); add('t_fire', 1); });
    case 'end-sword': return near(add => { add('t_leather', 2); add('c_snort', 1); add('t_steel', -2, { at: 0.2, rate: 0.6 }); });
    case 'end-drive': return near(add => { add('t_swish', 2, { rate: 0.7 }); add('b_low', -2); }, [14, 0.5]);
    case 'end-falter': return near(add => { add('c_pain', 1, { rate: 0.75 }); run(add, 'c_hoof', 0, [0.1, 0.33, 0.7, 0.86]); });
    case 'end-fall': return near(add => { add('c_pain', 3, { rate: 0.66 }); run(add, 'c_hoof', 1, [0, 0.12, 0.31]); }, [10, 0.6]);
    case 'end-rolls': return near(add => { add('t_punch', -2); add('t_leather', 0); add('t_rocks', -6, { at: 0.2 }); });
    case 'end-club': return near(add => { add('t_leather', 1); add('m_creak', 0); });
    case 'end-blow': return near(add => { add('t_swish', 1, { rate: 0.55 }); add('t_leather', -4); });
    case 'end-on': return near(add => add('b_low', -4, { at: 0.2 }), [14, 3]);
    case 'after-bite': return near(add => { add('c_snakes', 4); add('c_coil', 1); }, [14, 1.6]);
    case 'after-burns': return near(add => { add('c_jet', 2, { rate: 0.7 }); add('t_blaze', 4, { rate: 0.6 }); add('c_ash', 3, { at: 0.8 }); add('c_pain', -4, { at: 0.2, rate: 0.6, dull: 1400 }); }, [12, 1]);
    case 'after-ash': return near(add => add('c_ash', 0, { rate: 0.8 }), [14, 2]);
    case 'after-again': return near(add => { add('c_ash', 3, { rate: 1.25 }); add('c_snakes', -1, { at: 1.2 }); add('b_sub', -4, { at: 0.6 }); }, [10, 1.6]);
    case 'after-gone': return there(add => { add('c_snort', 2, { at: 0.35 }); });
  }
  return undefined;
}
