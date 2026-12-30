import type { Recipe } from './foley.ts';
import { layers, type Layer } from './blows.ts';
import { swell, VOWEL, type Clip } from './dsp.ts';

/** Geryon, in the air. Three voices for three bodies: a just man's, low and kind and a little too smooth; when the hide is off, only breath and a shriek; and last the pit itself, which is stone. Everything he strikes is struck beside a man who is falling, so there is wind in all of it. See docs/GERYON.md. */
const man = (c: Clip, at: number, dur: number, lo: number, hi: number, amp: number, from = VOWEL.u, to = VOWEL.a, breath = 0.3) => { for (const [k, g] of [[1, 1], [0.5, 0.7], [1.498, 0.28]] as const) c.throat({ at, dur, amp: amp * g, f0: u => k * (lo + (hi - lo) * Math.sin(Math.PI * u)), v0: from, v1: to, breath, rough: 1, env: swell(0.3, 1) }); };
export const FALL: Record<string, Recipe> = {
  /** The voice that belongs to the face: nobody would be afraid of it. */
  ge_fair: { dur: 2.6, db: -17, takes: 2, make: c => { man(c, 0, 2.5, 88, 104, 1.3, VOWEL.o, VOWEL.u, 0.2); man(c, 0.1, 2.3, 132, 156, 0.4, VOWEL.u, VOWEL.o, 0.2); } },
  /** The same voice when it is cut: it goes up and it does not come back a man's. */
  ge_cry: { dur: 1.9, db: -13, takes: 3, make: c => { man(c, 0, 1.7, c.r(120, 140), c.r(280, 330), 1.3, VOWEL.a, VOWEL.o, 0.5); c.noise({ dur: 1.6, f: [2600, 700], q: 0.8, amp: 0.9, rough: 38, env: swell(0.12, 1) }); c.drive(2.4); } },
  /** What was in the hide has no man in it at all. */
  ge_shriek: { dur: 2.4, db: -13, takes: 3, make: c => { const f = c.r(0.92, 1.08); for (const [k, g] of [[1, 1], [1.34, 0.6], [0.5, 0.8]] as const) c.throat({ dur: 2.2, amp: g, f0: u => f * k * (190 + 420 * Math.sin(Math.PI * u ** 0.55) - 60 * u), v0: VOWEL.a, v1: VOWEL.a, breath: 0.8, rough: 5, env: swell(0.1, 0.9) }); c.noise({ dur: 2.1, f: [3400, 1200], q: 1.1, amp: 1, rough: 46, env: swell(0.14, 1) }); c.drive(2.6); } },
  /** Ninety feet of scales, going past. */
  ge_scales: { dur: 1.5, db: -19, takes: 4, make: c => { let t = 0.02; while (t < 1.35) { const u = t / 1.4; c.modes(t, 0.25 + 0.75 * Math.sin(Math.PI * u), [[c.r(900, 1500), 1, 0.012], [c.r(2300, 3600), 0.7, 0.008]]); t += c.r(0.008, 0.02); } c.noise({ dur: 1.45, f: [500, 2400], q: 0.7, amp: 0.8, rough: 60, env: swell(0.4, 1) }); } },
  /** Breath through a dead beast's skull. */
  ge_hiss: { dur: 1.8, db: -19, takes: 3, make: c => { c.noise({ dur: 1.7, f: [1700, 4200], q: 1.4, amp: 1.2, rough: 24, env: swell(0.25, 1) }); c.noise({ dur: 1.7, f: [360, 620], q: 6, amp: 0.9, env: swell(0.4, 1) }); } },
  /** Rock that has decided to move. */
  ge_grind: { dur: 2.6, db: -14, takes: 2, make: c => { c.noise({ dur: 2.5, kind: 'lp', f: [260, 120], amp: 1.8, rough: 17, env: swell(0.3, 1) }); c.noise({ dur: 2.5, f: [700, 420], q: 0.9, amp: 0.7, rough: 11, env: swell(0.3, 1) }); c.tone({ dur: 2.4, f: [44, 33], amp: 1, rich: 0.6, env: swell(0.3, 1) }); c.drive(2); } },
};
type Add = Parameters<Parameters<typeof layers>[1]>[0];
const run = (add: Add, n: string, db: number, at: number[], o: Partial<Layer> = {}, by = 0) => at.forEach((t, i) => add(n, db + by * i, { ...o, at: t }));
const every = (a: number, b: number, s: number) => Array.from({ length: Math.ceil((b - a) / s) }, (_, i) => a + i * s);
export interface Said { ls: Layer[]; near?: boolean; hush?: [number, number] }
/** What one of his cues sounds like. `k` is the cue's own number. Undefined: nothing to hear. */
export function geryonFall(what: string, k: number | undefined, rnd: () => number): Said | undefined {
  const near = (f: (add: Add) => void, hush?: [number, number]): Said => ({ ls: layers(rnd, f), near: true, hush }), there = (f: (add: Add) => void, hush?: [number, number]): Said => ({ ls: layers(rnd, f), hush });
  switch (what) {
    // The ride down that is a trap.
    case 'seat-up': return near(add => { add('t_leather', -4, { rate: 0.8 }); add('ge_scales', -6, { rate: 0.6 }); add('ge_fair', -7, { rate: 0.8, at: 0.4, wet: 1.6 }); });
    case 'seat-back': return near(add => { add('ge_grind', -8, { rate: 1.3 }); add('gust', -5, { at: 0.8, rate: 0.6 }); add('ge_scales', -5, { at: 0.5, rate: 0.5 }); add('b_vast', -6, { at: 0.2 }); });
    case 'seat-circle': return near(add => { run(add, 'gust', -9, [0, 2.4, 4.8], { rate: 0.5 }); add('ge_scales', -11, { at: 1.4, rate: 0.45 }); add('ge_fair', -11, { at: 3.4, rate: 0.75, wet: 2 }); });
    case 'seat-smile': return near(add => { add('ge_fair', -2, { rate: 0.7, wet: 1.8 }); }, [12, 1.8]);
    case 'seat-over': return near(add => { add('gust', 3, { rate: 0.7 }); add('ge_scales', 2, { rate: 0.7 }); add('t_leather', 0, { rate: 0.6 }); add('b_sub', 0, { at: 0.5 }); add('t_swish', 1, { at: 0.5, rate: 0.35 }); }, [10, 0.8]);
    case 'phase-hang': return near(add => { add('t_leather', 1, { rate: 0.5 }); add('t_snap', -4, { rate: 0.5 }); add('gust', 2, { rate: 0.7 }); });
    case 'swing': return near(add => { add('t_leather', -5, { rate: 0.6 }); add('t_swish', -5, { rate: 0.4 }); });
    case 'grip': return near(add => { add('t_leather', -3, { rate: 0.9 }); add('ge_scales', -9, { rate: 1.2 }); });
    case 'slip': return near(add => { add('t_leather', 0, { rate: 1.2 }); add('ge_scales', -4, { rate: 1.4 }); add('v_strain', -4); });
    case 'look': return there(add => { add('ge_fair', -6, { rate: 0.9 }); });
    case 'noose': return there(add => { add('t_swish', 2, { rate: 0.4 }); add('t_leather', -2, { rate: 0.5 }); });
    case 'noose-cut': case 'cord': return near(add => { add('w_crack', 2, { rate: 0.55 }); add('t_rip', 1, { rate: 0.6 }); add('t_steel', -5); add('b_deep', -4); if (what === 'cord') { add('ge_cry', -1, { at: 0.06, rate: 1 + 0.06 * (k ?? 0) }); add('b_vast', -1); } }, what === 'cord' ? [12, 0.45] : undefined);
    case 'thrown': case 'phase-fall': return near(add => { add('gust', 4, { rate: 0.9 }); add('t_swish', 2, { rate: 0.3 }); add('b_sub', 0); if (what !== 'thrown') { run(add, 'gust', 0, [0.5, 1.2], { rate: 1.1 }); add('ge_scales', -2, { at: 0.2 }); } }, [8, 0.5]);
    // The wind has him.
    case 'dash': return near(add => { add('gust', -4, { rate: 1.6 }); add('t_swish', -4, { rate: 0.55 }); add('cloak', 0, { rate: 0.9 }); });
    case 'clang': return near(add => { add('t_steel', 0, { rate: 0.8 }); add('t_ring', -5, { rate: 0.8, wet: 1.8 }); add('t_iron', -3); });
    case 'cut': case 'wound': return near(add => { add('t_rip', 0, { rate: 0.7 }); add('t_meat', 0, { rate: 0.7 }); add('t_wet', -3, { rate: 0.7 }); add('b_deep', -4); add(what === 'wound' ? 'ge_shriek' : 'ge_cry', -5, { at: 0.05 }); }, [9, 0.3]);
    case 'flinch': case 'flinched': case 'turned': return near(add => { add('t_punch', 0, { rate: 0.6 }); add('t_leather', -4, { rate: 0.7 }); add('gust', -5, { rate: 1.2 }); });
    case 'feint': case 'gale-tell': return there(add => { add('ge_hiss', 0, { rate: 0.7 }); add('ge_scales', -5, { rate: 0.7 }); });
    case 'rake-tell': case 'sting-tell': return there(add => { add('ge_scales', 0, { rate: 0.8 }); add('t_leather', -3, { rate: 0.45 }); add('t_swish', 0, { at: 0.35, rate: 0.25 }); if (what === 'sting-tell') add('t_rattle', -2, { rate: 0.7 }); });
    case 'rake': return near(add => { add('t_swish', 3, { rate: 0.3 }); add('gust', 2, { rate: 1 }); add('ge_scales', 0); add('b_vast', -4); }, [5, 0.3]);
    case 'gale': return near(add => { run(add, 'gust', 5, [0, 0.5, 1, 1.5], { rate: 0.75 }, -1.2); add('ge_fair', -1, { rate: 0.6, wet: 2 }); add('b_sub', 0); }, [10, 1.4]);
    case 'lifted': case 'blown': return near(add => { add('gust', 3, { rate: 1.3 }); add('cloak', 1, { rate: 0.7 }); });
    case 'spur-tell': return near(add => { run(add, 't_rocks', -5, [0, 0.4, 0.8], { rate: 0.7 }, 2); add('gust', 0, { at: 0.4, rate: 0.7 }); });
    case 'spur': return near(add => { add('b_sub', 3); add('b_vast', 4); add('t_stone', 4, { rate: 0.4 }); add('t_rocks', 3, { rate: 0.55 }); add('t_rubble', 1, { at: 0.1, rate: 0.7 }); run(add, 't_rocks', -4, [0.4, 0.75, 1.2], { rate: 0.8 }, -2); add('t_blaze', 0, { at: 0.02, rate: 0.7 }); }, [14, 0.5]);
    case 'crushed': case 'dashed': case 'struck': return near(add => { add('t_punch', 3, { rate: 0.55 }); add('t_bone', 1, { rate: 0.8 }); add('b_vast', 1); add(what === 'struck' ? 't_meat' : 't_stone', 0, { rate: 0.6 }); }, [12, 0.35]);
    case 'locusts': return there(add => { for (const t of every(0, 1.4, 0.055)) add('t_leather', -9 + 5 * Math.sin(t * 2.2), { at: t, rate: 1.7 }); add('t_rattle', -2, { rate: 1.3 }); run(add, 't_iron', -7, [0.1, 0.5, 0.9], { rate: 1.3 }); });
    case 'locust': case 'mauled': case 'stung': return near(add => { add('t_punch', -1, { rate: 0.8 }); add('t_iron', -4, { rate: 1.1 }); add('t_flesh', -1); if (what === 'stung') { add('t_wet', 0, { rate: 0.6 }); add('b_vast', 0); add('t_steam', -3, { rate: 0.7 }); } }, [9, 0.3]);
    case 'locust-cut': return there(add => { add('t_iron', 0, { rate: 1.1 }); add('t_snap', 0, { rate: 0.8 }); add('t_wet', -3); add('v_yelp', -6, { rate: 1.4 }); });
    // The hide, all of it, with him inside.
    case 'skin-off': return near(add => { run(add, 't_rip', 5, [0, 0.28, 0.6, 0.95], { rate: 0.34 }, -0.6); add('ge_cry', 2, { rate: 0.7, wet: 2 }); add('t_wet', 1, { rate: 0.4 }); add('b_sub', 1); run(add, 't_leather', 1, [0.4, 0.7, 1, 1.25], { rate: 0.35 }); }, [14, 1]);
    case 'skin-cut': return near(add => { add('t_rip', 2, { rate: 0.6, dull: 2400 }); add('t_leather', 0, { rate: 0.6, dull: 1500 }); add('t_steel', -8, { dull: 3000 }); });
    case 'skin-out': return near(add => { add('t_rip', 4, { rate: 0.45 }); add('gust', 4, { at: 0.08, rate: 1 }); add('t_leather', 1, { rate: 0.5 }); add('ge_shriek', -5, { at: 0.5, wet: 2.4, dull: 3000 }); }, [10, 0.6]);
    case 'phase-blind': return near(add => { add('gust', 0, { rate: 0.5 }); add('ge_hiss', -6, { at: 0.7, rate: 0.6, wet: 2 }); }, [18, 2.6]);
    case 'breathe': return there(add => { add('ge_hiss', 1, { rate: 0.75 }); });
    case 'heard': return there(add => { add('ge_hiss', 3, { rate: 1.3 }); add('t_bone', -1, { rate: 0.7 }); });
    case 'comes': case 'lunge': return there(add => { add('ge_shriek', 2); add('gust', 3, { rate: 0.8 }); add('ge_scales', 2, { rate: 0.8 }); add('b_vast', 0); }, [8, 0.5]);
    case 'missed': return near(add => { add('t_bone', 4, { rate: 0.5 }); add('gust', 3, { rate: 1.2 }); add('ge_scales', 1); add('t_swish', 1, { rate: 0.3 }); }, [6, 0.3]);
    // On what was in it.
    case 'pale-on': return near(add => { add('t_wet', 1, { rate: 0.6 }); add('t_steel', -2); add('t_punch', 0, { rate: 0.6 }); add('ge_shriek', 0, { at: 0.05 }); }, [9, 0.4]);
    case 'pale-arch': case 'end-turn': return near(add => { add('gust', 2, { rate: 0.8 }); add('ge_shriek', -4, { rate: 0.8 }); add('t_rocks', -2, { at: 0.3, rate: 0.6 }); });
    case 'pale-blood': return near(add => { add('t_water', 4, { rate: 0.45 }); add('t_water', 2, { at: 0.35, rate: 0.6 }); add('b_vast', 2); add('t_wet', 1, { at: 0.2, rate: 0.5 }); add('ge_shriek', -6, { at: 0.8, dull: 1400 }); }, [10, 0.8]);
    case 'pale-wall': case 'scraped': return near(add => { run(add, 't_rocks', 0, every(0, 0.9, 0.13), { rate: 0.75 }); add('t_stone', 2, { rate: 0.5 }); add('ge_grind', 0, { rate: 1.4 }); });
    case 'pale-neck': return near(add => { add('t_steel', 0, { rate: 0.75 }); add('t_meat', 2, { rate: 0.6 }); add('t_wet', 0, { rate: 0.6 }); add('ge_shriek', 0, { at: 0.06, rate: 1.1 }); }, [10, 0.4]);
    case 'pale-slit': return near(add => { run(add, 't_rip', 1, [0, 0.35, 0.7, 1.05], { rate: 0.42 }); run(add, 't_bone', -5, every(0.1, 1.3, 0.14), { rate: 1.1 }); add('t_wet', 1, { rate: 0.5 }); add('ge_shriek', 2, { at: 0.1, rate: 0.8 }); }, [12, 0.9]);
    case 'pale-off': return near(add => { add('t_swish', 2, { rate: 0.35 }); add('gust', 2, { rate: 1.1 }); add('ge_shriek', -5, { at: 0.2, rate: 0.6, dull: 1600, wet: 2.6 }); }, [8, 0.6]);
    // The rock is his third body.
    case 'phase-walls': return near(add => { add('b_sub', 3, { rate: 0.7 }); add('ge_grind', 4, { rate: 0.8 }); add('ge_grind', 1, { at: 1.3, rate: 0.65 }); run(add, 't_rubble', 0, [0.2, 0.9, 1.7, 2.5], { rate: 0.55 }); add('ge_fair', 2, { at: 0.7, rate: 0.5, wet: 2.6 }); run(add, 'b_vast', 1, [0.6, 1.3, 2.1], { rate: 0.7 }); }, [16, 2.4]);
    case 'ring-tell': return near(add => { add('ge_grind', 1); add('b_vast', -1, { rate: 0.7 }); run(add, 't_rocks', -5, [0.2, 0.6], { rate: 0.7 }); });
    case 'ring': return near(add => { add('b_sub', 2); add('t_stone', 3, { rate: 0.38 }); add('t_rocks', 0, { rate: 0.6 }); }, [8, 0.3]);
    case 'through': return near(add => { add('gust', 5, { rate: 0.8 }); add('t_swish', 3, { rate: 0.2 }); add('t_stone', 2, { at: 0.14, rate: 0.36 }); add('b_sub', 2, { at: 0.14 }); }, [8, 0.4]);
    case 'coil': case 'overtaken': return near(add => { add('t_stone', 4, { rate: 0.4 }); add('t_bone', 1); add('b_sub', 2); add('ge_grind', 0, { rate: 1.2 }); }, [12, 0.4]);
    case 'stab-tell': return there(add => { add('ge_grind', 1, { rate: 1.5 }); add('t_steel', -4, { rate: 0.4 }); add('t_swish', 0, { at: 0.5, rate: 0.2 }); });
    case 'stab': case 'pinned': return near(add => { add('t_block', 4, { rate: 0.34 }); add('t_stone', 3, { rate: 0.45 }); add('b_vast', 3); add('t_steel', 0, { rate: 0.45 }); if (what === 'pinned') { add('ge_fair', 2, { at: 0.1, rate: 0.62, wet: 2.4 }); add('t_rubble', 0, { at: 0.15, rate: 0.6 }); add('t_wet', 0, { rate: 0.4 }); } }, [11, 0.5]);
    case 'phase-neck': return near(add => { add('ge_grind', 3, { rate: 0.6 }); add('b_sub', 2, { rate: 0.7 }); add('ge_fair', 1, { at: 0.8, rate: 0.45, wet: 3 }); add('gust', 3, { rate: 0.7 }); }, [14, 2]);
    case 'arrow': return near(add => { add('gust', 5, { rate: 1.3 }); add('t_swish', 4, { rate: 0.28 }); add('b_vast', 1); }, [8, 0.5]);
    // One thrust, and then he is made to carry them.
    case 'end-throat': return near(add => { add('t_steel', 2, { rate: 0.7 }); add('t_stone', 1, { rate: 0.6 }); add('t_meat', 3, { rate: 0.45 }); add('b_sub', 4); add('ge_fair', 3, { at: 0.12, rate: 0.55, wet: 3 }); add('ge_cry', 2, { at: 0.12, rate: 0.6 }); }, [20, 1.2]);
    case 'end-three': return near(add => { for (const [i, t] of [0, 0.75, 1.5].entries()) { add('t_meat', 2, { at: t, rate: 0.6 - 0.06 * i }); add('t_bone', 2, { at: t, rate: 0.6 }); add('b_vast', 3, { at: t, rate: 0.9 - 0.08 * i }); add(['ge_shriek', 'ge_cry', 'ge_fair'][i], 1, { at: t + 0.04, rate: 0.7 }); } run(add, 't_rip', 0, [0.3, 1.05, 1.8], { rate: 0.4 }); }, [16, 1.8]);
    case 'end-groan': return near(add => { add('ge_fair', 4, { rate: 0.42, wet: 3 }); add('ge_cry', -1, { rate: 0.4, wet: 3 }); add('ge_grind', 2, { rate: 0.6 }); add('b_sub', 2, { rate: 0.6 }); }, [14, 2.2]);
    case 'end-fold': return near(add => { run(add, 't_leather', 1, [0, 0.5, 1.1, 1.8], { rate: 0.32 }); add('t_rubble', 2, { rate: 0.5 }); add('ge_scales', 0, { rate: 0.5 }); run(add, 't_rocks', -3, [0.7, 1.4, 2.2], { rate: 0.6 }); add('gust', 1, { at: 1.6, rate: 0.6 }); });
    case 'end-bear': return near(add => { run(add, 'gust', -5, [0, 1.9, 3.8, 5.4], { rate: 0.5 }, -1.5); run(add, 'ge_hiss', -9, [1, 4], { rate: 0.5 }); });
    case 'end-set': return near(add => { add('t_stone', 2, { rate: 0.5, at: 1.2 }); add('b_vast', 1, { at: 1.2 }); add('ge_scales', -2, { at: 1, rate: 0.6 }); add('t_rocks', -4, { at: 1.4, rate: 0.7 }); });
    // "Like an arrow from the string" (17.136).
    case 'end-away': return near(add => { add('w_crack', 3, { rate: 0.4 }); add('gust', 4, { rate: 1.4 }); add('t_swish', 3, { rate: 0.25 }); add('gust', -5, { at: 0.8, rate: 0.7 }); });
    case 'end-rest': return near(add => { add('t_leather', -8, { rate: 0.8 }); add('t_rocks', -14, { at: 0.6, rate: 0.9 }); });
  }
  return undefined;
}
