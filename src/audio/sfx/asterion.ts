import type { V3 } from '../../sim/types.ts';
import type { Recipe } from './foley.ts';
import { contact, crash, cry, layers, quake, severed, type Layer } from './blows.ts';
import { swell, VOWEL, type Clip } from './dsp.ts';

/** The Minotaur, remade: a bull "as far as the shoulders" (Diodorus 4.77.1), five metres high on all fours, who fills "the labyrinth with his huge bellowings" (Seneca, Phaedra 1170ff). See docs/BOSSES.md.
 *  In the Labyrinth he is heard before he is seen, so `Stalker` is the heart of this: his breath and his feet from where he truly is, and from those alone a player can tell which way he is, how near, and whether he has begun to run. */
const bull = (c: Clip, at: number, dur: number, lo: number, hi: number, amp: number, peak = 0.4, from = VOWEL.u, to = VOWEL.a) => { for (const [k, g] of [[1, 1], [0.5, 0.8], [1.5, 0.35]] as const) c.throat({ at, dur, amp: amp * g, f0: u => k * (lo + (hi - lo) * Math.sin(Math.PI * u ** 0.6)), v0: from, v1: to, breath: 0.45, rough: 3, env: swell(peak, 0.8) }); };
export const ASTERION: Record<string, Recipe> = {
  /** Air going into a chest the size of a cart: through wet nostrils, with a flutter in them. */
  m_in: { dur: 1.1, db: -19, takes: 3, make: c => { const env = swell(0.7, 1.2), f = c.r(0.9, 1.1); c.noise({ dur: 1.05, f: [320 * f, 900 * f], q: 1.1, amp: 1, rough: 22, env }); c.noise({ dur: 1.05, f: [1500, 2600], q: 0.8, amp: 0.3, rough: 30, env }); c.throat({ dur: 1, amp: 0.5, f0: () => 34 * f, v0: VOWEL.u, v1: VOWEL.o, breath: 0.8, env }); } },
  /** And out: a blast, and under it the voice he is not using. */
  m_out: { dur: 1.5, db: -17, takes: 3, make: c => { const env = swell(0.12, 1.1), f = c.r(0.9, 1.1); c.noise({ dur: 1.4, f: [1100 * f, 260], q: 0.8, amp: 1.2, rough: 18, env }); c.noise({ dur: 0.7, f: [2600, 1200], q: 0.7, amp: 0.4, rough: 26, env }); c.throat({ dur: 1.4, amp: 1.5, f0: u => (46 - 12 * u) * f, v0: VOWEL.o, v1: VOWEL.u, breath: 0.5, rough: 4, env }); c.drive(1.4); } },
  /** The bellow. It begins a man's and ends a bull's, and it breaks in the middle. */
  m_bellow: { dur: 3.8, db: -10, takes: 2, make: c => { bull(c, 0, 3.6, 62, 148, 1.5); bull(c, 0.5, 2.6, 118, 236, 0.5, 0.3, VOWEL.o, VOWEL.a); c.noise({ at: 0.1, dur: 3.3, f: [340, 1300], q: 0.6, amp: 0.8, rough: 34, env: swell(0.4, 0.9) }); c.tone({ dur: 3.4, f: [48, 41], amp: 0.8, rich: 0.6, env: swell(0.35, 0.8) }); c.drive(2.6); } },
  /** Short, and angry. */
  m_grunt: { dur: 0.8, db: -15, takes: 4, make: c => { bull(c, 0, 0.75, c.r(52, 62), c.r(84, 108), 1.5, 0.18, VOWEL.o, VOWEL.a); c.noise({ dur: 0.6, f: [900, 350], q: 0.7, amp: 0.7, rough: 28, env: swell(0.12, 1) }); c.drive(2); } },
  /** Hurt: the same throat, driven up until it cracks. */
  m_pain: { dur: 1.8, db: -12, takes: 3, make: c => { bull(c, 0, 1.7, c.r(80, 92), c.r(200, 240), 1.5, 0.14, VOWEL.a, VOWEL.o); c.noise({ dur: 1.4, f: [1500, 500], q: 0.7, amp: 0.7, rough: 40, env: swell(0.1, 1) }); c.drive(2.6); } },
  /** One foot, cloven, and four tons over it. The clack is all that says it is horn. */
  m_hoof: { dur: 0.5, db: -16, takes: 6, make: c => { const f = c.r(0.88, 1.12); c.tone({ dur: 0.3, f: [118 * f, 43 * f], tau: 0.06, amp: 1.5, curve: 0.3 }); for (const at of [0, c.r(0.014, 0.024)]) { c.modes(at, 0.6, [[640 * f, 1, 0.05], [1480 * f, 0.7, 0.035], [2750 * f, 0.35, 0.02]]); c.noise({ at, dur: 0.05, f: 2200, q: 0.7, tau: 0.008, amp: 0.7 }); } c.noise({ at: 0.02, dur: 0.4, kind: 'lp', f: [380, 120], tau: 0.09, amp: 0.7, rough: 20 }); c.grains({ at: 0.05, dur: 0.35, n: 14, f: [900, 3600], tau: [0.003, 0.012], amp: 0.22, noisy: 1, env: u => (1 - u) ** 2 }); c.drive(1.4); } },
  /** Old timber under a weight it was not built for: it sticks and slips. */
  m_creak: { dur: 2.2, db: -17, takes: 3, make: c => { let t = 0.02; const f = c.r(210, 300); while (t < 2) { const u = t / 2.1; c.modes(t, 0.35 + 0.65 * Math.sin(Math.PI * u), [[f * (1 + 0.35 * u), 1, 0.05], [f * 2.7, 0.55, 0.03], [f * 5.1, 0.25, 0.015]]); t += c.r(0.012, 0.03) * (1.7 - Math.sin(Math.PI * u)); } } },
};

type Add = Parameters<Parameters<typeof layers>[1]>[0];
const run = (add: Add, n: string, db: number, at: number[], o: Partial<Layer> = {}, by = 0) => at.forEach((t, i) => add(n, db + by * i, { ...o, at: t }));
const every = (a: number, b: number, s: number) => Array.from({ length: Math.ceil((b - a) / s) }, (_, i) => a + i * s);
export interface Said { ls: Layer[]; /** Heard as if beside him, wherever it is. */ near?: boolean; /** Everything else steps back: dB, seconds. */ hush?: [number, number] }

/** What happens once is as loud as he gets. The rest stays under it, and his feet and voice a little less so, for they are what Dante steers by. */
const ONCE = /^(burst|gored|mortal|horn-breaks|fury|bite|tear|neck-(drive|home|sword)|bout-(rib|jaw|mortal|hurl)|gate|phase-.*|taken-.*)$/, GUIDE = /^(hoof|snort|burst-tell|charge.*|creak|lunge-tell|bound-tell|rift-tell|groans)$/;
/** What one of his cues sounds like. `k` is the cue's own number. Undefined: nothing to hear. */
export function asterion(what: string, k: number | undefined, rnd: () => number): Said | undefined { const x = said(what, k, rnd); return x && !ONCE.test(what) ? { ...x, ls: x.ls.map(l => ({ ...l, db: l.db - (GUIDE.test(what) ? 2 : 5) })) } : x; }
function said(what: string, k: number | undefined, rnd: () => number): Said | undefined {
  const L = (f: (add: Add) => void) => layers(rnd, f), near = (f: (add: Add) => void, hush?: [number, number], more: Layer[] = []): Said => ({ ls: [...L(f), ...more], near: true, hush }), there = (f: (add: Add) => void, hush?: [number, number], more: Layer[] = []): Said => ({ ls: [...L(f), ...more], hush });
  // Dante, struck by something that weighs as much as a house.
  const struck = (dmg: number) => contact({ by: 'brute', on: 'hero', react: 'launch', dmg }, rnd), hide = (dmg: number) => contact({ by: 'hero', on: 'umbra', react: 'stagger', dmg }, rnd);
  switch (what) {
    // I. The cow. Before anything else, wood that ought to be still.
    case 'creak': return there(add => { add('m_creak', 2, { rate: 0.7, wet: 1.6 }); add('m_creak', -3, { at: 0.55, rate: 0.55, wet: 1.6 }); add('t_block', -9, { at: 0.2, rate: 0.5 }); add('m_out', -12, { at: 0.75, dull: 500 }); }, [8, 1]);
    case 'roll': return there(add => { run(add, 't_block', -3, [0, 0.21, 0.4, 0.57, 0.73, 0.9, 1.09, 1.3], { rate: 0.42 }); add('t_rubble', -4, { rate: 0.6 }); add('t_rubble', -6, { at: 0.8, rate: 0.55 }); add('m_creak', 0, { rate: 0.9 }); add('b_vast', -4, { at: 0.05 }); });
    case 'split': return near(add => { add('t_snap', 0, { rate: 0.4 }); add('m_creak', 2, { rate: 0.6 }); run(add, 't_snap', -5, [0.18, 0.3, 0.39, 0.46, 0.52], { rate: 0.55 }, 1); add('m_grunt', -6, { at: 0.2, dull: 700 }); }, [10, 0.6]);
    case 'burst': return near(add => { add('b_sub', 2); add('b_vast', 2); add('t_snap', 4, { rate: 0.34 }); add('t_block', 4, { rate: 0.4 }); run(add, 't_snap', 0, [0.04, 0.09, 0.15, 0.24], { rate: 0.55 }, -1); run(add, 't_block', -4, [0.32, 0.5, 0.66, 0.92], { rate: 0.6 }, -1.5); add('m_bellow', 4, { at: 0.12, wet: 2 }); }, [16, 1.2]);
    case 'shell-falls': return there(add => { run(add, 't_block', 0, [0, 0.07, 0.2, 0.36], { rate: 0.5 }, -1.5); add('t_snap', -2, { rate: 0.5 }); add('m_creak', -8); add('m_grunt', -4, { at: 0.1 }); });
    // What he is about to do has one voice each, so that it can be known with the eyes shut.
    case 'snort': return there(add => { add('m_out', 3, { rate: 1.35 }); add('m_grunt', -8, { at: 0.05 }); });
    case 'charge-tell': return there(add => { add('m_bellow', 0, { rate: 1.25, wet: 1.6 }); add('t_scrape', -3, { at: 0.12, rate: 0.5 }); add('t_scrape', -2, { at: 0.5, rate: 0.5 }); add('t_rocks', -8, { at: 0.52, rate: 0.9 }); });
    case 'charge': return there(add => { add('m_grunt', 3, { rate: 0.8 }); add('t_rocks', -3, { rate: 0.8 }); add('b_deep', 0); });
    case 'lunge-tell': return there(add => { add('m_grunt', 4, { rate: 0.75, wet: 1.6 }); add('t_scrape', -3, { at: 0.2, rate: 0.5 }); });
    case 'bound-tell': return there(add => { add('m_in', 5, { rate: 0.9 }); add('m_bellow', 0, { at: 0.4, rate: 1.1, wet: 1.6 }); add('t_rocks', -2, { at: 0.48, rate: 0.7 }); add('t_swish', 0, { at: 0.75, rate: 0.22 }); });
    case 'gore-tell': return there(add => { add('m_grunt', 1); add('t_scrape', -7, { at: 0.08, rate: 0.55 }); });
    case 'rear-tell': return there(add => { add('m_in', 5, { rate: 1.1 }); add('m_grunt', 0, { at: 0.5, rate: 0.7 }); add('t_swish', -5, { at: 0.9, rate: 0.3 }); });
    case 'slam-tell': return there(add => { add('m_in', 4, { rate: 1.3 }); add('m_grunt', 1, { at: 0.35, rate: 0.75 }); });
    case 'grab-tell': return there(add => { add('m_out', 4, { rate: 0.8 }); add('t_leather', -5, { rate: 0.5 }); });
    case 'backhandL-tell': case 'backhandR-tell': return there(add => { add('m_grunt', 0, { rate: 1.1 }); add('t_swish', -4, { at: 0.42, rate: 0.35 }); });
    case 'hook-tell': return there(add => { add('m_grunt', -1, { rate: 1.05 }); add('t_leather', -8, { at: 0.2, rate: 0.6 }); });
    case 'straight-tell': return there(add => { add('m_out', 2, { rate: 1.9 }); add('t_leather', -8, { at: 0.1, rate: 0.7 }); });
    case 'headbutt-tell': return there(add => { add('m_in', 4, { rate: 1.8 }); add('t_leather', -8, { at: 0.2, rate: 0.55 }); });
    case 'tear-tell': return there(add => { add('m_bellow', 2, { rate: 0.9, wet: 2.2 }); });
    case 'whiff': return there(add => { add('t_swish', 3, { rate: 0.3 }); add('gust', -4, { rate: 1.3 }); });
    // The run. Feet are the clock of this fight: heard far off, felt near by.
    case 'hoof': { const u = k ?? 0.5; return there(add => { add('m_hoof', -7 + 9 * u, { rate: 1.05 - 0.15 * u }); add(u > 0.7 ? 'b_deep' : 'b_low', -13 + 10 * u, { rate: 0.85 }); if (u > 0.7) add('t_rocks', -16, { at: 0.05, rate: 1.2 }); }); }
    case 'skid': return there(add => { run(add, 't_scrape', 0, [0, 0.16, 0.34], { rate: 0.42 }, -2); add('t_rubble', -2, { rate: 0.8 }); add('m_grunt', -3, { at: 0.1 }); });
    // The one warning there is that a wall is about to stop being one.
    case 'burst-tell': return there(add => { add('t_rubble', -2, { rate: 0.7 }); run(add, 't_rocks', -5, [0.05, 0.2, 0.32, 0.42], { rate: 1.1 }, 1.5); add('b_vast', -4, { rate: 0.7 }); });
    case 'wall': { const h = Math.min(1, k ?? 0.6); return there(add => { add('t_stone', 1 + 3 * h, { rate: 0.6 - 0.14 * h }); add('t_rocks', 1 + 2 * h, { rate: 0.75 - 0.15 * h }); add('b_vast', -4 + 5 * h); add('t_rubble', -2, { at: 0.06, rate: 0.7 }); add('t_rubble', -7, { at: 0.5, rate: 0.9 }); add('t_stone', -9, { at: 0.34, rate: 0.8 }); }); }
    case 'through': return near(add => { add('t_stone', 2, { rate: 0.6 }); add('t_punch', 2, { rate: 0.7 }); add('t_rocks', 0, { rate: 0.85 }); add('t_leather', -5); add('b_deep', 1); }, [8, 0.15], cry('hero', 'pain', 0.8, rnd, 0.06));
    case 'gored': return near(add => { add('t_bone', 2, { rate: 0.75 }); add('b_vast', 2); add('t_rip', -1, { rate: 0.75 }); add('m_grunt', 2, { at: 0.05 }); }, [14, 0.35], struck(46));
    case 'wrenched': return near(add => { add('t_scrape', -1, { rate: 0.8 }); add('t_leather', -3, { rate: 0.7 }); add('t_swish', -5, { at: 0.08, rate: 0.6 }); }, undefined, cry('hero', 'strike', 1, rnd));
    case 'thrown': return near(add => { add('t_swish', 1, { rate: 0.4 }); add('gust', -5, { rate: 1.4 }); add('m_grunt', 0); });
    // III. Horn into stone. It rings right up through his skull.
    case 'pier': { const c = k ?? 1; return there(add => { add('b_sub', 0); add('t_stone', 4, { rate: 0.42 }); add('t_bone', 3, { rate: 0.5 }); add('t_great', -4, { rate: 0.35, wet: 2.4 }); add('t_rocks', -2 + c, { at: 0.04, rate: 0.7 }); add('t_rubble', -6 + 1.5 * c, { at: 0.2, rate: 0.8 }); add('m_pain', 0, { at: 0.12, rate: 0.85 }); }, [12, 0.5]); }
    case 'stuck': return there(add => { add('m_grunt', 3); run(add, 't_scrape', -5, [0.1, 0.42, 0.75], { rate: 0.6 }); add('m_out', 2, { at: 0.5, rate: 1.4 }); add('t_stone', -7, { at: 0.45, rate: 0.7 }); });
    case 'wrench': return there(add => { add('t_stone', 2, { rate: 0.55 }); add('t_scrape', 0, { rate: 0.5 }); add('t_rubble', -2, { at: 0.05, rate: 0.8 }); add('m_grunt', 4, { rate: 0.8 }); });
    case 'horn-cut': { const u = Math.min(1, k ?? 0.5); return near(add => { add('t_block', 1 + 2 * u, { rate: 0.95 - 0.35 * u }); add('t_bone', -3 + 5 * u, { rate: 0.9 - 0.2 * u }); add('t_steel', -8); add('t_snap', -12 + 11 * u, { at: 0.01, rate: 0.8 }); add('b_deep', -5 + 4 * u); }); }
    case 'horn-cracks': return near(add => { add('t_snap', 3, { rate: 0.4 }); run(add, 't_bone', -2, [0.05, 0.16, 0.31, 0.42], { rate: 0.7 }, 0.8); add('m_pain', 1, { at: 0.1 }); }, [12, 0.5]);
    case 'horn-breaks': return near(add => { add('t_snap', 5, { rate: 0.3 }); add('t_bone', 5, { rate: 0.45 }); add('b_sub', 2); add('t_rip', 1, { at: 0.02, rate: 0.5 }); add('t_wet', 0, { at: 0.07, rate: 0.6 }); add('t_block', -5, { at: 0.85, rate: 0.5 }); add('m_pain', 5, { at: 0.12, rate: 0.72, wet: 2 }); }, [18, 1]);
    // Steel on him: the hide turns it like oak, or it does not.
    case 'glance': return near(add => { add('t_block', -5, { rate: 0.8 }); add('t_leather', -4, { rate: 0.6 }); add('t_steel', -12); });
    case 'cut': return near(add => { add('t_rip', -4 + 5 * (k ?? 0.5), { rate: 0.7 }); add('t_wet', -7, { at: 0.05, rate: 0.7 }); if ((k ?? 0) > 0.7) add('m_grunt', -3, { at: 0.08 }); }, undefined, hide((k ?? 0.5) > 0.7 ? 38 : 20));
    // IV. Bare hands. Knuckle, meat, and what is under the meat; and no ring anywhere.
    case 'fist': { const u = Math.min(1, k ?? 0.5); return near(add => { add('t_punch', -1 + 4 * u, { rate: 0.95 - 0.2 * u }); add('t_flesh', 0 + 2 * u, { rate: 0.8 }); add('t_bone', -9 + 9 * u, { rate: 0.95 }); add('b_deep', -5 + 5 * u); if (u > 0.7) add('m_grunt', -4, { at: 0.06, rate: 1.1 }); }, undefined, u > 0.7 ? cry('hero', 'strike', 0.6, rnd) : []); }
    case 'stagger1': return there(add => { add('m_pain', -1, { rate: 1.05 }); add('t_wet', -5, { rate: 0.7 }); });
    case 'stagger2': return there(add => { add('m_pain', 2, { rate: 0.85 }); add('t_bone', 2, { rate: 0.6 }); add('m_hoof', -2, { at: 0.35 }); add('m_hoof', -3, { at: 0.62 }); });
    case 'stagger3': return there(add => { add('m_pain', 3, { rate: 0.7, wet: 1.8 }); add('b_vast', 1, { at: 0.5 }); add('t_stone', -2, { at: 0.5, rate: 0.6 }); add('m_out', 2, { at: 1.1, rate: 0.7 }); }, [10, 0.4]);
    case 'struck': return near(add => { add('b_vast', 0); add('t_punch', 1, { rate: 0.6 }); }, [10, 0.2], struck(34));
    case 'blocked': return near(add => { add('t_block', 2, { rate: 0.6 }); add('t_punch', 0, { rate: 0.7 }); add('b_deep', 0); add('t_leather', -5); });
    case 'parried': return near(add => { add('t_punch', 2, { rate: 0.65 }); add('t_bone', 1, { rate: 0.7 }); add('t_flesh', 2, { rate: 0.7 }); add('b_deep', 1); add('m_grunt', 1, { at: 0.07, rate: 1.2 }); }, [12, 0.25]);
    case 'slam': { const r = Math.min(1, k ?? 0.7); return { ls: [...quake(0.5 + 0.5 * r, rnd), ...L(add => { add('b_sub', -2 + 2 * r); add('t_rocks', -3 + 2 * r, { at: 0.02, rate: 0.75 }); add('t_rubble', -5, { at: 0.08, rate: 0.8 }); })] }; }
    case 'caught': return near(add => { add('t_flesh', 1, { rate: 0.6 }); add('t_leather', 0, { rate: 0.6 }); add('t_punch', 0, { rate: 0.7 }); add('m_out', 4, { at: 0.25 }); }, [8, 0.4], cry('hero', 'pain', 0.5, rnd, 0.05));
    case 'loosed': return near(add => { add('m_pain', 0, { rate: 1.1 }); add('t_rip', 0, { rate: 0.7 }); add('t_wet', -3, { at: 0.04 }); });
    case 'crushed': return near(add => { add('t_bone', 4, { rate: 0.65 }); run(add, 't_bone', 0, [0.07, 0.13], { rate: 0.8 }); add('t_punch', 1, { rate: 0.5 }); add('b_vast', 1); }, [16, 0.4], cry('hero', 'pain', 1, rnd, 0.05));
    case 'slipped': return near(add => { add('t_leather', -3, { rate: 0.7 }); add('t_swish', -4, { rate: 0.5 }); add('m_grunt', 1); }, undefined, crash('hero', 'ground', 7, rnd));
    // "He bit himself, even as one whom anger racks within" (12.14-15). The bellow goes on into the arm.
    case 'fury': return near(add => { add('m_bellow', 5, { wet: 2.2 }); add('b_sub', -3); }, [14, 0.8]);
    case 'bite': { const u = Math.min(1, (k ?? 1) / 3); return near(add => { add('t_bone', 1 + 4 * u, { rate: 0.75 - 0.15 * u }); add('t_rip', 1 + 2 * u, { rate: 0.6 }); add('t_wet', 1, { at: 0.05, rate: 0.6 }); add('t_wet', -1, { at: 0.32, rate: 0.5 }); add('t_rip', -3 + 4 * u, { at: 0.45, rate: 0.5 }); add('m_grunt', 3, { at: 0.12, rate: 0.7, dull: 900 }); add('m_grunt', 2, { at: 0.55, rate: 0.65, dull: 1100 }); }, [14, 0.7]); }
    // II. He takes hold of the hill and pulls, and Knossos comes up out of it.
    case 'tear': return near(add => { add('b_sub', 2, { rate: 0.8 }); add('t_stone', 4, { rate: 0.38 }); add('t_rubble', 2, { rate: 0.5 }); add('t_rocks', 2, { rate: 0.55 }); add('b_vast', 2, { at: 0.35 }); if ((k ?? 1) > 1) { add('t_rubble', 1, { at: 0.5, rate: 0.42, wet: 1.8 }); add('m_bellow', 0, { at: 0.4, rate: 0.8, wet: 2.4 }); } }, [12, 0.9]);
    case 'wall-rises': return there(add => { add('t_scrape', -1, { rate: 0.3 }); add('t_rubble', -5, { rate: 0.6 }); add('t_stone', -1, { at: 0.46, rate: 0.5 }); add('b_vast', -3, { at: 0.46 }); });
    case 'feed-tell': return there(add => { add('m_grunt', 0, { rate: 0.8 }); }, undefined, cry('umbra', 'pain', 1, rnd, 0.1).map(l => ({ ...l, db: l.db + 5 })));
    case 'slain': return there(add => { add('t_punch', 0, { rate: 0.7 }); add('t_bone', 1, { rate: 0.85 }); }, undefined, [...severed(['armL'], rnd), ...cry('umbra', 'die', 1, rnd, 0.02).map(l => ({ ...l, db: l.db + 4, wet: 2 })), ...((k ?? 9) === 0 ? L(add => add('m_bellow', -4, { at: 0.9, rate: 0.75, wet: 3 })) : [])]);
    // The leap, and his own horn.
    case 'neck-leap': return near(add => { add('t_swish', 1, { rate: 0.45 }); add('t_leather', -4, { rate: 0.8 }); add('gust', -7, { rate: 1.4 }); }, [8, 0.5], cry('hero', 'strike', 1, rnd));
    case 'neck-grip': return near(add => { add('t_leather', 0, { rate: 0.6 }); add('t_flesh', -2, { rate: 0.6 }); add('m_grunt', 3, { at: 0.08 }); run(add, 'm_hoof', -3, [0.12, 0.33, 0.56]); });
    case 'neck-drive': return near(add => { add('t_rip', 4, { rate: 0.5 }); add('t_meat', 3, { rate: 0.5 }); add('t_punch', 1, { rate: 0.6 }); add('t_wet', 1, { at: 0.08, rate: 0.6 }); add('b_vast', 0); add('m_pain', 3, { at: 0.08 }); }, [14, 0.4], cry('hero', 'strike', 1, rnd));
    case 'neck-hold': return near(add => { add('m_grunt', 4, { rate: 1.1 }); run(add, 'm_hoof', 0, [0, 0.17, 0.37, 0.6]); add('t_leather', -2, { rate: 0.55 }); });
    case 'neck-home': return near(add => { add('t_bone', 5, { rate: 0.5 }); add('t_rip', 4, { rate: 0.4 }); add('t_snap', 1, { at: 0.02, rate: 0.5 }); add('b_sub', 2); add('t_wet', 2, { at: 0.1, rate: 0.5 }); add('m_pain', 5, { at: 0.06, rate: 0.75, wet: 2 }); }, [18, 0.7], cry('hero', 'strike', 1, rnd));
    case 'neck-sword': return near(add => { add('t_steel', 2, { rate: 0.65 }); add('t_rip', 3, { rate: 0.55 }); add('t_scrape', -2, { at: 0.04, rate: 0.5 }); add('b_vast', 1); add('m_pain', 2, { at: 0.07, rate: 0.95 }); }, [14, 0.4]);
    case 'neck-thrown': return near(add => { add('t_swish', 2, { rate: 0.38 }); add('m_grunt', 4, { rate: 0.75 }); add('t_leather', -4); });
    // His hand closes, and there is nothing in it.
    case 'unarmed': return near(add => { add('t_great', -4, { rate: 0.5, wet: 2.4, dull: 2600 }); add('b_low', -6); }, [16, 0.8]);
    case 'bout-close': return near(add => { add('m_out', 5, { rate: 0.7 }); add('m_hoof', -1, { at: 0.2 }); add('b_deep', -3, { at: 0.2 }); }, [14, 0.7]);
    case 'bout-rib': return near(add => { add('t_bone', 5, { rate: 0.6 }); add('t_snap', 1, { at: 0.01, rate: 0.6 }); add('t_punch', 3, { rate: 0.6 }); add('b_vast', 1); add('m_out', 4, { at: 0.05, rate: 1.6 }); }, [16, 0.35], cry('hero', 'strike', 1, rnd));
    case 'bout-jaw': return near(add => { add('t_bone', 5, { rate: 0.72 }); add('t_flesh', 3, { rate: 0.6 }); add('t_punch', 3, { rate: 0.66 }); add('t_wet', -1, { at: 0.06 }); run(add, 't_rocks', -15, [0.32, 0.4, 0.51], { rate: 2 }); add('b_vast', 1); add('m_pain', 1, { at: 0.06, rate: 1.1 }); }, [16, 0.35], cry('hero', 'strike', 1, rnd));
    case 'bout-seize': return near(add => { add('t_block', 1, { rate: 0.7 }); add('t_leather', 0, { rate: 0.55 }); add('t_scrape', -6, { at: 0.1, rate: 0.5 }); add('m_grunt', 3, { at: 0.15, rate: 0.8 }); });
    // "In which he has received the mortal blow" (12.23). The world stops to look.
    // The horn goes in a quarter of a second after the button (`K.entry`), and the blow is heard then.
    case 'bout-mortal': return near(add => { const at = 0.24; add('t_swish', 0, { rate: 0.4 }); add('b_sub', 4, { at }); add('b_vast', 4, { at, rate: 0.8 }); add('t_punch', 4, { at, rate: 0.42 }); add('t_bone', 6, { at, rate: 0.42 }); add('t_snap', 3, { at: at + 0.01, rate: 0.38 }); add('t_wet', 1, { at: at + 0.12, rate: 0.5 }); add('t_great', -5, { at, rate: 0.3, wet: 2.8 }); add('m_out', 5, { at: 1.1, rate: 0.55 }); }, [22, 1.2], cry('hero', 'strike', 1, rnd));
    case 'bout-entry': return near(add => { add('t_wet', -2, { rate: 0.42 }); add('t_rip', -4, { rate: 0.45 }); });
    case 'bout-hurl': return near(add => { add('m_bellow', 6, { rate: 0.9, wet: 2.2 }); add('t_swish', 2, { at: 0.5, rate: 0.35 }); add('b_sub', 0, { at: 0.5 }); }, [16, 0.8]);
    // "Who cannot walk, but staggers here and there" (12.24): hooves that find no beat, and a chest with a hole in it.
    case 'mortal': return near(add => { add('m_pain', 4, { rate: 0.62, wet: 2 }); run(add, 'm_hoof', 1, [0.5, 0.74, 1.35, 1.48, 2.1], { rate: 0.85 }); run(add, 't_scrape', -5, [0.6, 1.4, 2.15], { rate: 0.5 }); add('m_out', 5, { at: 1.6, rate: 0.55 }); }, [14, 1.2]);
    case 'knee': return there(add => { add('b_vast', 1); add('t_stone', 0, { rate: 0.55 }); add('t_rubble', -4, { at: 0.06, rate: 0.8 }); add('m_out', 5, { at: 0.2, rate: 0.6 }); });
    case 'driven': return near(add => { add('m_grunt', 4, { rate: 0.7 }); add('m_hoof', 2, { at: 0.12 }); add('b_deep', 1, { at: 0.12 }); });
    // V. The mountain lets go.
    // Before that, and before all: he lies along the edge, and something in him wakes.
    case 'stirs': return there(add => { add('m_in', 4, { rate: 0.7, wet: 1.6 }); add('m_grunt', 1, { at: 0.7, rate: 0.6, wet: 1.6 }); add('t_scrape', -5, { at: 0.9, rate: 0.4 }); add('t_rocks', -9, { at: 1.1, rate: 1.2 }); }, [10, 1.2]);
    // The islands. Rock that carries weight on one side says so; a seam that is about to open hisses first.
    case 'groans': return there(add => { add('t_scrape', 1, { rate: 0.28, wet: 1.6 }); add('b_low', 0, { rate: 0.7 }); add('t_rocks', -9, { at: 0.3, rate: 1.1 }); });
    case 'teeters': return near(add => { add('m_in', 5, { rate: 1.5 }); run(add, 't_scrape', 0, [0, 0.2, 0.45], { rate: 0.6 }); run(add, 't_rocks', -5, [0.1, 0.35, 0.6], { rate: 1.4 }); add('m_out', 4, { at: 0.55, rate: 1.3 }); });
    case 'rift-tell': return there(add => { add('t_snap', 1, { rate: 0.5 }); run(add, 't_snap', -4, [0.2, 0.42, 0.6], { rate: 0.7 }, 1); add('gust', 2, { at: 0.1, rate: 1.9 }); });
    case 'rift': return there(add => { add('gust', 6, { rate: 0.6 }); add('b_vast', 1, { rate: 0.8 }); add('t_rocks', -5, { at: 0.05, rate: 0.8 }); });
    case 'seared': return there(add => { add('gust', 1, { rate: 1.2 }); add('m_pain', 2, { at: 0.05, rate: 1 }); });
    case 'burnt': return near(add => { add('gust', 3, { rate: 1.3 }); add('t_leather', -3, { rate: 0.7 }); }, undefined, cry('hero', 'pain', 0.8, rnd, 0.05));
    case 'gate': return near(add => { add('t_stone', 4, { rate: 0.4 }); add('t_rocks', 3, { rate: 0.55 }); add('b_sub', 2); add('t_rubble', 1, { at: 0.08, rate: 0.6 }); add('t_leather', -4); }, [14, 0.4], cry('hero', 'pain', 1, rnd, 0.05));
    case 'phase-slide': return near(add => { add('b_sub', 3, { rate: 0.7 }); run(add, 'b_vast', 0, every(0, 2.8, 0.45), { rate: 0.7 }, 0.4); run(add, 't_rubble', 0, [0.1, 0.8, 1.6, 2.3], { rate: 0.42, wet: 1.8 }); add('t_stone', 1, { at: 0.3, rate: 0.36 }); add('m_bellow', 0, { at: 0.9, rate: 0.85, wet: 2.4 }); }, [12, 0.8]);
    case 'phase-horns': return near(add => { run(add, 't_rubble', 1, [0, 0.4, 0.95], { rate: 0.5, wet: 1.6 }); add('b_vast', 2); add('t_stone', 1, { at: 0.1, rate: 0.5 }); add('t_stone', -1, { at: 0.6, rate: 0.6 }); });
    // A great many of these, one behind another, so each is short.
    case 'slab-falls': { const q = (k ?? 0) % 3; return there(add => { add(q ? 't_rocks' : 't_stone', -2, { rate: 0.55 + 0.1 * q }); add('b_vast', -6, { rate: 0.85 + 0.06 * q }); if (q === 1) add('t_rubble', -5, { at: 0.08, rate: 0.6 }); }); }
    case 'rock-tell': return there(add => { add('t_swish', 0, { rate: 0.25 }); add('gust', -5, { rate: 1.6, slide: 0.7 }); add('t_rocks', -4, { rate: 0.7 }); });
    // He gets a hand to the lip, and holds, and then there is only his voice going down.
    case 'taken-leap': return there(add => { add('m_bellow', 4, { rate: 1.05, wet: 2 }); add('m_hoof', 2); }, [8, 0.4]);
    case 'taken-lip': return near(add => { add('t_stone', 2, { rate: 0.5 }); run(add, 't_scrape', 1, [0.05, 0.5, 1.05], { rate: 0.4 }, -1.5); add('m_out', 5, { at: 0.35, rate: 0.8 }); add('m_out', 4, { at: 1.1, rate: 0.7 }); run(add, 't_rocks', -10, [0.6, 0.85, 1.25], { rate: 1.5 }); }, [16, 1.5]);
    case 'taken-gone': return near(add => { add('m_bellow', 6, { rate: 0.95, slide: 0.55, wet: 3 }); add('t_rubble', 3, { rate: 0.4, wet: 2 }); add('b_sub', 3, { rate: 0.7 }); run(add, 'b_vast', 1, every(0.3, 2.6, 0.4), { rate: 0.7 }, -0.8); run(add, 't_rocks', -1, [0.4, 0.9, 1.5, 2.1], { rate: 0.6, wet: 2.4 }, -2.5); }, [14, 0.8]);
  }
  return undefined;
}

/** What the sim tells the ear about him: see `Asterion.heard`. */
export interface Heard { p: V3; loud: number; what: 'breath' | 'hooves' | 'bellow' | 'none'; hidden: boolean }
export interface Prey { phase: string; heard: Heard; act: { kind: string } | null; souls: { p: V3; dead: number }[]; ride: unknown }
/** Something to be heard from a place. */
export interface Trace { ls: Layer[]; p: V3 }
/** Busy with something that has a sound of its own. */
const LOUD = /^(charge|fury|tear|birth|roll|feed|skid|unhorn|stuck)$/;
/** He breathes: slowly while he listens for you, fast when he is spent, and through stone louder than he should, because it is the only thing you have. And when he comes near them, the damned give him away. */
export class Stalker {
  private due = 0; private out = false; private cried = 1; private far = 99;
  reset() { this.due = 0; this.out = false; this.cried = 1; this.far = 99; }
  /** Call once a frame, in real seconds. `ear`: where Dante listens from. */
  update(g: Prey, ear: V3, dt: number, rnd: () => number): Trace[] {
    const h = g.heard, to: Trace[] = []; if (g.phase === 'sleep' || g.phase === 'won' || h.what === 'none' || g.ride) return to;
    const d = Math.hypot(h.p.x - ear.x, h.p.z - ear.z), closing = this.far - d > 0; this.far = d;
    if (g.phase === 'maze' && (this.cried -= dt) <= 0) {
      const s = g.souls.filter(s => s.dead < 0 && Math.hypot(s.p.x - h.p.x, s.p.z - h.p.z) < 11).sort((a, b) => Math.hypot(a.p.x - h.p.x, a.p.z - h.p.z) - Math.hypot(b.p.x - h.p.x, b.p.z - h.p.z))[0]; this.cried = s ? 1.7 + rnd() * 2 : 0.4;
      if (s) to.push({ p: s.p, ls: cry('umbra', 'pain', 0.5 + 0.5 * rnd(), rnd).map(l => ({ ...l, db: l.db + 1, wet: 2 })) });
    }
    if (h.what !== 'breath' || LOUD.test(g.act?.kind ?? '')) { this.due = Math.min(this.due, 0.25); return to; }
    if ((this.due -= dt) > 0) return to;
    const spent = g.act?.kind === 'open', near = Math.min(1, Math.max(0, 1 - (d - 5) / 22)), pace = spent ? 1.7 : 1 + 0.35 * near, base = -5 + 7 * h.loud + (h.hidden ? 6 : 0) + (spent ? 3 : 0);
    this.out = !this.out; const n = this.out ? 'm_out' : 'm_in', rate = pace * (0.96 + 0.08 * rnd()) * (this.out ? 0.9 : 1);
    const ls: Layer[] = [{ n, db: base - (this.out ? 0 : 3), rate, wet: h.hidden ? 1.8 : 1 }]; // Close, on the far side of a wall, there is a floor under it as well.
    if (this.out && near > 0.55) ls.push({ n: 'b_low', db: base - 9, rate: 0.6 }); if (this.out && h.hidden && closing && near > 0.4 && rnd() < 0.4) ls.push({ n: 't_scrape', db: base - 12, at: 0.5, rate: 0.6, wet: 2 });
    to.push({ p: h.p, ls }); this.due = (this.out ? 1.25 : 0.95) / pace + (this.out && !spent ? 0.5 * (1 - near) : 0); return to;
  }
}
