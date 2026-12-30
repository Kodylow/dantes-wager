import type { Recipe } from './foley.ts';
import { layers, type Layer } from './blows.ts';
import { swell, VOWEL, type Clip } from './dsp.ts';

/** Nimrod, who is a man, and a hunter, and the Tower of Babel. Sixty metres of burnt brick with a kiln inside it and a horn on a strap. See docs/NIMROD.md.
 *  He has three materials and each has one sound: brick (dry, high, many), clay (it tears), and fire (behind both, let out where he is cut). And the horn, which is louder than any of them. */
const patter = (c: Clip, at: number, dur: number, n: number, amp: number, f: [number, number] = [380, 3400]) => c.grains({ at, dur, n, f, tau: [0.004, 0.018], amp, noisy: 1, env: u => (1 - u) ** 1.2 });
export const NIMROD: Record<string, Recipe> = {
  /** "Then I heard the blare of a loud horn, / So loud it would have made each thunder faint" (31.12-13). A ram's horn the length of a ship: it cracks on the way up to its note, then the note splits in two. */
  n_horn: { dur: 4.6, db: -10, takes: 1, make: c => {
    const env = (u: number) => Math.min(1, u * 14) * Math.min(1, (1 - u) * 2.2) * (0.86 + 0.14 * Math.sin(u * 95)), up = (f: number): [number, number] => [f * 0.72, f];
    c.tone({ dur: 0.22, f: up(58.3), rich: 1.7, amp: 0.9, env: u => Math.min(1, u * 5) }); c.tone({ at: 0.2, dur: 4.2, f: [58.3, 56.2], rich: 1.7, amp: 1.1, am: [19, 0.35], env }); c.tone({ at: 0.24, dur: 4.1, f: [87.6, 85.1], rich: 1.5, amp: 0.8, am: [23, 0.3], env }); c.tone({ at: 0.5, dur: 3.6, f: [123.5, 118], rich: 1.3, amp: 0.4, am: [31, 0.4], env });
    c.noise({ at: 0.05, dur: 4.2, f: [500, 1300], q: 0.7, amp: 0.7, rough: 45, env }); c.drive(2.6); c.noise({ at: 0.1, dur: 4.2, kind: 'lp', f: [120, 50], amp: 1.2, rough: 10, env }); c.drive(1.4); } },
  /** The breath that goes in first. Everything loose near him goes with it, and it stops dead. */
  n_breath: { dur: 1.5, db: -14, takes: 1, make: c => { const env = (u: number) => u ** 1.5 * Math.min(1, (1 - u) * 18); c.noise({ dur: 1.46, f: [170, 1500], q: 0.8, amp: 1.2, rough: 24, env }); c.throat({ dur: 1.46, amp: 1.4, f0: u => 30 + 34 * u, v0: VOWEL.u, v1: VOWEL.a, breath: 0.8, rough: 2, env }); c.grains({ dur: 1.4, n: 60, f: [400, 3000], tau: [0.002, 0.008], amp: 0.6, noisy: 1, env }); } },
  /** One baked brick. */
  n_brick: { dur: 0.35, db: -20, takes: 6, make: c => { const f = c.r(520, 760); c.modes(0.001, 1, [[f, 1, 0.06], [f * 2.31, 0.7, 0.045], [f * 3.9, 0.5, 0.03]]); c.noise({ dur: 0.06, f: 2600, q: 0.6, tau: 0.01, amp: 0.9 }); patter(c, 0.02, 0.24, 12, 0.4); } },
  /** A whole course of them letting go of its pitch. */
  n_course: { dur: 2, db: -14, takes: 3, make: c => { for (let i = 0; i < 26; i++) { const at = c.rnd() ** 1.6 * 1.5, f = c.r(300, 900), a = c.r(0.25, 0.9) * (1 - at / 2); c.modes(at, a, [[f, 1, 0.07], [f * 2.3, 0.6, 0.05]]); } c.tone({ dur: 0.8, f: [92, 38], tau: 0.16, amp: 1.5 }); c.noise({ dur: 1.7, kind: 'lp', f: [1500, 260], tau: 0.4, amp: 0.8, rough: 34 }); patter(c, 0, 1.8, 150, 0.9); c.drive(1.6); } },
  /** Something his size, hurt, or only moving: a voice an octave under any throat, with stone in it. */
  n_groan: { dur: 3.4, db: -12, takes: 2, make: c => { for (const [k, g] of [[1, 1.3], [0.5, 1], [1.26, 0.5]] as const) c.throat({ dur: 3.3, amp: g, f0: u => k * (44 + 30 * Math.sin(Math.PI * u ** 0.5)), v0: VOWEL.u, v1: VOWEL.a, breath: 0.35, rough: 3, env: swell(0.25, 0.9) }); c.drive(2.2); c.noise({ dur: 3.2, f: [160, 420], q: 0.8, amp: 0.5, rough: 12, env: swell(0.35, 1) }); patter(c, 0.4, 2.6, 60, 0.35, [200, 1600]); } },
};
type Add = Parameters<Parameters<typeof layers>[1]>[0];
/** Farther, or later, or both. */
const run = (add: Add, n: string, db: number, at: number[], o: Partial<Layer> = {}, by = 0) => at.forEach((t, i) => add(n, db + by * i, { ...o, at: t }));
const every = (a: number, b: number, s: number) => Array.from({ length: Math.ceil((b - a) / s) }, (_, i) => a + i * s);
interface Said { ls: Layer[]; /** Heard as if beside him, wherever it is. */ near?: boolean; /** Everything else steps back: dB, seconds. */ hush?: [number, number] }

/** What happens once is as loud as this game goes. What he does all day stays under it, or the horn would have nothing to be louder than. */
const ONCE = /^(roar|horn|punch|fist-bursts|severed|pierced|ripped|pierce-roar|phase-babel|ruin-(?!heave).*)$/;
export function nimrod(what: string, k: number | undefined, rnd: () => number): Said | undefined { const x = said(what, k, rnd); return x && !ONCE.test(what) ? { ...x, ls: x.ls.map(l => ({ ...l, db: l.db - 4.5 })) } : x; }
/** What one of his cues sounds like. `k` is the cue's own number. Undefined: nothing to hear. */
function said(what: string, k: number | undefined, rnd: () => number): Said | undefined {
  const L = (f: (add: Add) => void) => layers(rnd, f), near = (f: (add: Add) => void, hush?: [number, number]): Said => ({ ls: L(f), near: true, hush }), there = (f: (add: Add) => void, hush?: [number, number]): Said => ({ ls: L(f), hush });
  switch (what) {
    // He comes up out of the well as a cliff would.
    case 'rise': return near(add => { add('b_sub', 0, { rate: 0.8 }); run(add, 't_rubble', -3, [0, 0.9, 1.7, 2.6, 3.4], { rate: 0.6, wet: 1.8 }); add('n_groan', -9, { at: 0.5, rate: 0.7, dull: 900, wet: 2.4 }); run(add, 'n_course', -6, [0.7, 1.7], { rate: 0.7, wet: 1.6 }); add('b_vast', 2, { at: 0.65 }); add('b_vast', 3, { at: 1.65 }); }, [8, 2]);
    case 'roar': return near(add => { add('n_horn', 1, { wet: 2.4 }); add('n_groan', 0, { rate: 0.85, wet: 2 }); add('b_sub', 0); }, [18, 2.6]);
    case 'slam-tell': return there(add => { add('n_groan', -8, { rate: 1.5, dull: 2400 }); run(add, 'n_brick', -7, [0.05, 0.14, 0.27, 0.36], { rate: 0.7 }); add('t_swish', -1, { at: 0.55, rate: 0.22 }); });
    case 'sweep-tell': return there(add => { add('t_rubble', -4, { rate: 0.62 }); add('n_groan', -11, { rate: 1.3, dull: 1800 }); run(add, 't_stone', -8, [0.2, 0.5, 0.8], { rate: 0.5 }); });
    case 'grab-tell': return there(add => { add('n_groan', -6, { rate: 1.7 }); run(add, 'n_brick', -5, [0.1, 0.2, 0.3, 0.4, 0.5], { rate: 0.85 }, 0.8); });
    case 'gale-tell': return undefined; // The breath itself follows in the same instant.
    // A fist of brick on a stone floor: the fist, the floor, and then what is under the floor.
    case 'slam': return near(add => { add('b_sub', 2); add('b_vast', 4, { rate: 0.8 }); add('t_punch', 2, { rate: 0.4 }); add('t_stone', 3, { rate: 0.42 }); add('t_rocks', 2, { rate: 0.6 }); add('n_course', -3, { rate: 0.85, at: 0.01 }); add('t_rubble', -3, { at: 0.12, rate: 0.8 }); }, [14, 0.35]);
    case 'sweep': return near(add => { add('gust', 4, { rate: 0.6 }); add('t_swish', 2, { rate: 0.2 }); run(add, 't_rubble', 0, [0.05, 0.45, 0.85], { rate: 0.75 }, -1.5); run(add, 't_stone', -5, every(0.1, 1.2, 0.17), { rate: 0.6 }, -0.6); add('b_vast', -1, { at: 0.2 }); }, [8, 0.8]);
    case 'crack': return there(add => { add('t_stone', 1, { rate: 0.55 }); add('t_snap', -2, { rate: 0.42 }); add('t_rocks', -6, { at: 0.05, rate: 0.8 }); });
    case 'give': return there(add => { run(add, 't_snap', -3, [0, 0.16, 0.38, 0.55], { rate: 0.4 }, 0.8); add('t_rubble', -5, { rate: 0.8 }); add('b_deep', -4, { rate: 0.8 }); });
    // It drops out from under, and the dark takes a long time to say so.
    case 'flag-closes': return there(add => { add('t_rocks', -3, { rate: 0.45 }); add('t_stone', 0, { at: 0.9, rate: 0.55 }); add('b_low', -6, { at: 0.9 }); });
    case 'flag-falls': return there(add => { add('t_rubble', 0, { rate: 0.6 }); add('t_rocks', -1, { rate: 0.55 }); add('t_stone', -9, { at: 1.25, rate: 0.5, dull: 900, wet: 3 }); add('b_vast', -8, { at: 1.25, dull: 400, wet: 3 }); });
    case 'inhale': case 'ruin-breath': return near(add => { add('n_breath', what === 'inhale' ? 2 : 5, { rate: what === 'inhale' ? 1.08 : 1 }); }, [what === 'inhale' ? 8 : 16, 1.4]);
    case 'horn': return near(add => { add('n_horn', 5, { rate: k ? 1.12 : 1, wet: 2 }); add('gust', 5, { at: 0.12, rate: 0.7 }); add('gust', 3, { at: 1.1, rate: 0.8 }); add('b_sub', 2); run(add, 't_rocks', -9, [0.3, 0.7, 1.2, 1.7], { rate: 0.9 }); }, [22, k ? 2 : 2.5]);
    case 'spent': return there(add => { add('n_groan', -9, { rate: 1.25, dull: 1600 }); add('t_steam', -5, { rate: 0.5 }); });
    // Every cut goes through clay into brick, and the more open he is the more of the fire comes out.
    case 'cut': case 'strap-cut': { const u = Math.min(1, k ?? 0.5); if (what === 'strap-cut') return near(add => { add('t_steel', 0, { rate: 0.8 }); add('t_rip', 2, { rate: 0.6 }); add('t_leather', 0, { rate: 0.5 }); add('b_deep', -3); }, [8, 0.15]); return near(add => { add('t_stone', -4, { rate: 1.05 }); add('t_steel', -7, { rate: 0.9 }); add('n_brick', -2 + 2 * u, { at: 0.01 }); add('t_rocks', -9 + 4 * u, { at: 0.03, rate: 1.2 }); add('t_fire', -16 + 12 * u, { at: 0.04 }); add('b_low', -5 + 3 * u); }, [5 + 4 * u, 0.1]); }
    case 'opened': return near(add => { add('n_groan', 0, { rate: 1.15 }); add('t_blaze', 1, { rate: 0.8 }); add('n_course', -2); add('b_vast', 0); }, [12, 0.5]);
    case 'caught': return near(add => { add('t_punch', 1, { rate: 0.6 }); run(add, 'n_brick', -3, [0, 0.05, 0.11, 0.18], { rate: 0.75 }); add('t_rocks', -4, { rate: 0.7 }); add('b_vast', -1); add('t_leather', -4, { rate: 0.7 }); }, [10, 0.4]);
    case 'crushed': return near(add => { add('t_bone', 3, { rate: 0.7 }); add('t_punch', 2, { rate: 0.5, dull: 2000 }); add('t_rocks', 0, { rate: 0.6 }); add('b_sub', 0); }, [16, 0.4]);
    case 'loosed': return near(add => { add('n_course', 0, { rate: 1.15 }); add('t_blaze', -4); add('n_groan', -6, { rate: 1.5 }); add('t_punch', -4); });
    case 'thrown': return near(add => { add('t_swish', 2, { rate: 0.4 }); add('n_groan', -5, { rate: 1.4 }); add('gust', -4, { rate: 1.3 }); });
    // The hand comes off at the wrist, and is a building falling down.
    case 'severed': return near(add => { add('t_snap', 4, { rate: 0.34 }); add('t_rip', 3, { rate: 0.45 }); add('n_course', 3, { rate: 0.7 }); add('t_blaze', 3, { rate: 0.6 }); add('b_sub', 1); add('n_horn', -9, { at: 0.2, rate: 1.5 }); add('n_groan', 3, { at: 0.12, rate: 1.05, wet: 2 }); add('b_vast', 4, { at: 1.1 }); add('t_rubble', 3, { at: 1.1, rate: 0.55 }); add('n_course', 1, { at: 1.12, rate: 0.6 }); }, [18, 1.6]);
    case 'flayed': return near(add => { add('t_rubble', 0, { rate: 0.7 }); add('n_groan', -2, { rate: 1.2 }); add('t_fire', -2, { rate: 0.7 }); });
    case 'flay-mount': case 'pierce-mount': case 'strap-mount': case 'ruin-mount': return near(add => { add('t_leather', -2, { rate: 0.7 }); add('t_stone', -7, { rate: 1.1 }); add('n_brick', -7, { at: 0.08 }); add('t_swish', -6, { rate: 0.6 }); });
    case 'flay-stab': case 'pierce-stab': return near(add => { add('t_steel', 0, { rate: 0.7 }); add('t_stone', 1, { rate: 0.75 }); add('n_brick', 1, { rate: 0.8 }); add('t_meat', -2, { rate: 0.5 }); add('t_fire', -4, { at: 0.05 }); add('b_vast', 1); add('n_groan', -7, { at: 0.1, rate: 1.5 }); }, [14, 0.35]);
    // Clay off burnt brick: wet above, dry under it, for as long as his arm is long.
    case 'flay-tear': return near(add => { add('t_rip', 4, { rate: 0.38 }); add('t_rip', 1, { at: 0.32, rate: 0.46 }); add('t_rip', 2, { at: 0.7, rate: 0.4 }); add('t_meat', 0, { rate: 0.42 }); run(add, 'n_brick', -5, every(0.1, 1.15, 0.075), { rate: 0.95 }, 0.3); add('t_rubble', -1, { at: 0.2, rate: 0.8 }); add('t_blaze', 0, { at: 0.55, rate: 0.75 }); add('n_groan', 2, { at: 0.15, rate: 1.1, wet: 1.8 }); add('b_vast', 1); }, [14, 1.1]);
    case 'flay-leave': case 'ruin-rest': case 'pierce-run': return near(add => { add('t_leather', -5, { rate: 0.8 }); add('t_rocks', -10, { rate: 0.9 }); });
    // His palm comes down on his own arrow.
    case 'pierced': return near(add => { add('t_punch', 3, { rate: 0.42 }); add('t_rip', 4, { rate: 0.42 }); add('t_block', 2, { rate: 0.4 }); add('t_snap', 1, { rate: 0.5 }); add('b_sub', 2); add('n_course', 0, { at: 0.03 }); add('n_groan', 3, { at: 0.15, rate: 1.2, wet: 2 }); add('t_blaze', -2, { at: 0.1 }); }, [18, 0.8]);
    case 'pierce-through': return near(add => { add('t_rip', 2, { rate: 0.55 }); add('n_course', -1, { rate: 1.2 }); add('t_blaze', 0, { rate: 0.9 }); add('t_swish', 0, { rate: 0.4 }); }, [8, 0.4]);
    case 'pierce-roar': return near(add => { add('n_groan', 5, { rate: 1, wet: 2.2 }); add('n_groan', 0, { at: 0.2, rate: 1.4, wet: 2 }); add('t_blaze', 2, { rate: 0.6 }); add('b_sub', 0); }, [14, 1.2]);
    // Shafts as long as masts, loosed at God.
    case 'cast-tell': return there(add => { run(add, 't_leather', 0, [0, 0.3, 0.6], { rate: 0.4 }, 1.2); add('n_groan', -8, { rate: 1.35 }); add('t_block', -5, { at: 0.5, rate: 0.35 }); });
    case 'loose': return near(add => { add('w_crack', 5, { rate: 0.42 }); add('t_swish', 4, { rate: 0.24 }); add('b_vast', 1); add('t_block', 1, { rate: 0.45 }); }, [8, 0.25]);
    case 'shaft-tell': return there(add => { add('t_swish', 2, { rate: 0.18 }); add('t_swish', 3, { at: 0.6, rate: 0.3 }); add('gust', -4, { at: 0.2, rate: 1.5, slide: 0.7 }); });
    case 'shaft': return there(add => { add('t_block', 4, { rate: 0.36 }); add('t_stone', 2, { rate: 0.5 }); add('b_vast', 3, { rate: 0.9 }); add('t_punch', 0, { rate: 0.5 }); add('t_water', -5, { at: 0.12, rate: 0.6 }); }, [6, 0.12]);
    case 'shaft-breaks': return there(add => { add('t_snap', 3, { rate: 0.4 }); add('t_block', 1, { rate: 0.55 }); add('t_rubble', -6, { at: 0.1 }); });
    case 'spout-tell': return there(add => { add('t_steam', 0, { rate: 0.45 }); add('t_fire', -4, { at: 0.3, rate: 0.6 }); add('n_groan', -10, { rate: 1.3 }); });
    // The kiln, let out at the wrist.
    case 'spout': return near(add => { run(add, 't_blaze', 0, every(0, 2.4, 0.42), { rate: 0.7 }); run(add, 't_fire', -5, every(0.2, 2.5, 0.38), { rate: 0.6 }); add('b_vast', 0); add('gust', -3, { rate: 0.7 }); }, [6, 2.4]);
    // The tower. It goes up round him in three seconds, course upon course, each a little higher than the last, and has no top.
    case 'phase-babel': return near(add => { add('b_sub', 2, { rate: 0.75 }); add('t_rubble', 3, { rate: 0.5 }); add('n_groan', -2, { rate: 0.75, wet: 2 }); every(0.1, 3, 0.13).forEach((t, i) => add('n_brick', -5 + i * 0.12, { at: t, rate: 0.55 + i * 0.045 })); every(0.2, 3, 0.55).forEach((t, i) => { add('n_course', -4, { at: t, rate: 0.7 + i * 0.12 }); add('b_vast', -1 + i * 0.6, { at: t, rate: 0.75 + i * 0.07 }); }); add('gust', 3, { at: 1.2, rate: 0.8, slide: 1.5 }); }, [12, 2.8]);
    case 'collapse': return there(add => { add('t_snap', 3, { rate: 0.3 }); add('b_sub', 2); add('n_course', 3, { rate: 0.65 }); run(add, 't_rubble', 0, [0.1, 0.6, 1.2], { rate: 0.55 }); }, [10, 0.6]);
    // It falls a stone at a time and never stops, so each one must be small and no two alike.
    case 'stone-falls': return there(add => { const q = (k ?? 0) % 3; add(q ? 't_rocks' : 'n_course', q ? -3 : -4, { rate: 0.6 + 0.12 * q }); add('n_brick', -5, { at: rnd() * 0.12, rate: 0.7 }); add('t_stone', -12, { at: 0.8 + rnd() * 0.4, rate: 0.5, dull: 1000, wet: 2.6 }); });
    case 'punch-tell': return near(add => { run(add, 'n_brick', -7, [0, 0.13, 0.24, 0.35, 0.44, 0.52, 0.6, 0.67, 0.73], { rate: 0.8 }, 1); add('t_rubble', -7, { rate: 0.6, dull: 900 }); });
    // It comes through the wall with the kiln behind it, and the wall goes on falling.
    case 'punch': return near(add => { add('b_sub', 3); add('b_vast', 4, { rate: 0.75 }); add('n_course', 5, { rate: 0.75 }); add('t_punch', 4, { rate: 0.4 }); add('t_rocks', 2, { rate: 0.65 }); add('t_blaze', 3, { at: 0.03, rate: 0.55 }); run(add, 't_blaze', -1, [0.4, 0.8, 1.25], { rate: 0.7 }, -2); run(add, 'n_course', 0, [0.35, 0.8, 1.3], { rate: 0.8 }, -2.5); add('b_deep', -2, { at: 0.5, rate: 0.7 }); }, [18, 0.6]);
    case 'strap-part': case 'strap-parts': { const go = what === 'strap-part'; return near(add => { add('t_rip', go ? 4 : 0, { rate: 0.4 }); add('w_crack', go ? 5 : -2, { at: 0.02, rate: 0.4 }); add('t_leather', 0, { rate: 0.4 }); add('b_vast', 0); if (go) add('n_groan', -4, { at: 0.1, rate: 1.3 }); }, go ? [14, 0.5] : undefined); }
    case 'ruin-swing': return near(add => { add('t_swish', 4, { rate: 0.18 }); run(add, 't_leather', -1, [0, 0.4, 0.8], { rate: 0.4 }); add('gust', 0, { rate: 0.9 }); add('n_horn', -20, { at: 0.2, rate: 1.4, dull: 700 }); });
    case 'ruin-turn': return near(add => { add('t_block', 4, { rate: 0.34 }); add('t_bone', 3, { rate: 0.42 }); add('t_stone', 1, { rate: 0.5 }); add('b_vast', 3); add('n_groan', 0, { at: 0.12, rate: 1.4, dull: 1200 }); }, [14, 0.6]);
    // The blast goes in. For an instant it is his horn, stopped; then it is every wound he has.
    case 'ruin-burst': return near(add => { add('n_horn', 4, { rate: 0.8, dull: 1500, wet: 2.4 }); add('b_sub', 4, { at: 0.32, rate: 0.8 }); add('t_blaze', 5, { at: 0.32, rate: 0.55 }); add('n_course', 5, { at: 0.34, rate: 0.6 }); run(add, 't_blaze', 2, [0.55, 0.8, 1.1, 1.45], { rate: 0.75 }); run(add, 'n_course', 1, [0.6, 0.95, 1.3], { rate: 0.8 }); add('n_groan', 4, { at: 0.36, rate: 0.9, wet: 2.4 }); add('t_snap', 4, { at: 0.32, rate: 0.3 }); }, [30, 1.9]);
    case 'slipped': return near(add => { add('t_leather', 1, { rate: 0.8 }); add('t_swish', -1, { rate: 0.6 }); add('t_stone', -3, { at: 0.1, rate: 0.8 }); });
    case 'pierce-fling': return near(add => { add('t_swish', 4, { rate: 0.32 }); add('gust', 0, { rate: 1.1 }); add('n_groan', -2, { rate: 1.3 }); add('t_leather', -1, { rate: 0.6 }); }, [10, 0.4]);
    case 'pierce-lift': return near(add => { add('t_block', 3, { rate: 0.36 }); add('b_vast', 1, { rate: 0.8 }); run(add, 'n_course', -1, [0.1, 0.35, 0.6], { rate: 0.7 }); add('t_leather', -2, { rate: 0.8 }); }, [12, 0.6]);
    // The Pendent Rock: it breaks across, stands a moment, and goes.
    case 'pendent-mount': case 'pendent-break': return near(add => { add('t_snap', 4, { rate: 0.26 }); add('b_sub', 3, { rate: 0.8 }); add('t_block', 4, { at: 0.12, rate: 0.3 }); run(add, 'n_course', 1, [0.15, 0.4, 0.62, 0.8], { rate: 0.6 }); add('n_groan', 0, { at: 0.2, rate: 0.8, wet: 2 }); }, [16, 1]);
    case 'pendent-slide': return near(add => { run(add, 't_rocks', 0, every(0, 1.5, 0.14), { rate: 0.7 }); run(add, 'n_course', 1, every(0.1, 1.5, 0.3), { rate: 0.68 }); add('t_stone', 2, { rate: 0.34 }); run(add, 't_swish', -2, [0.3, 0.7, 1.1], { rate: 0.5 }); add('b_vast', 1, { at: 0.3, rate: 0.7 }); }, [14, 1.4]);
    case 'pendent-leap': return near(add => { add('t_leather', 1, { rate: 0.7 }); add('t_swish', 2, { rate: 0.45 }); add('gust', 0, { rate: 0.9 }); add('n_course', 2, { at: 0.1, rate: 0.55 }); add('b_sub', 1, { at: 0.5, rate: 0.8 }); }, [10, 0.8]);
    // The strap goes with a crack like a whip, and the bronze rings once, small and clear, over all the rest.
    case 'ring': return near(add => { add('t_ring', 2, { rate: 0.6, wet: 2.6 }); add('t_leather', 1, { rate: 0.6 }); add('t_swish', 0, { at: 0.05, rate: 0.7 }); });
    case 'raft': return near(add => { add('t_stone', 4, { rate: 0.4 }); add('t_leather', 1, { rate: 0.7 }); add('b_vast', 2, { rate: 0.8 }); run(add, 't_rubble', 0, [0.1, 0.6, 1.1], { rate: 0.6 }); }, [14, 0.6]);
    case 'ruin-fall': return near(add => { run(add, 'n_course', 2, every(0, 2.6, 0.32), { rate: 0.62 }); run(add, 't_rubble', 2, every(0.1, 2.8, 0.45), { rate: 0.5 }); run(add, 'b_vast', 0, every(0, 2.4, 0.4), { rate: 0.8 }, 0.7); add('n_horn', -10, { at: 0.2, rate: 0.6, dull: 900, wet: 3 }); add('b_sub', 4, { at: 2.6, rate: 0.7 }); add('t_rubble', 3, { at: 2.6, rate: 0.42 }); add('t_stone', 3, { at: 2.6, rate: 0.4 }); }, [18, 3]);
    // A hand as long as a cart, snatched back off the blade.
    case 'recoil': return there(add => { add('n_groan', -3, { rate: 1.6 }); add('t_rubble', -3, { rate: 0.85 }); add('t_swish', -1, { at: 0.08, rate: 0.26 }); add('t_blaze', -8, { rate: 1.1 }); });
    case 'ripped': return near(add => { add('t_block', 2, { rate: 0.36 }); add('t_rip', 5, { rate: 0.36 }); add('t_rip', 1, { at: 0.24, rate: 0.5 }); add('n_course', 1, { at: 0.05, rate: 0.85 }); add('b_sub', 0); add('n_groan', 4, { at: 0.1, rate: 1.25, wet: 2 }); add('t_blaze', 0, { at: 0.12, rate: 0.7 }); }, [14, 0.8]);
    // Once for each press of the button, so each is one pull and no more.
    case 'flay-heave': return near(add => { add('t_rip', 1, { rate: 0.5 }); add('t_leather', -5, { rate: 0.7 }); add('n_brick', -4, { at: 0.06, rate: 0.95 }); add('t_wet', -4, { at: 0.04, rate: 0.6 }); });
    case 'strap-heave': return near(add => { add('t_rip', 0, { rate: 0.6 }); add('t_steel', -3, { rate: 0.75 }); add('t_leather', 0, { rate: 0.5 }); add('b_deep', -5); });
    case 'ruin-heave': return near(add => { add('t_block', 0, { rate: 0.4 }); add('t_leather', -2, { rate: 0.5 }); add('t_stone', -5, { at: 0.05, rate: 0.6 }); add('b_deep', -4); });
    // The other hand. Air first, for it is the size of a barn door; then either all of it or only the air.
    case 'swat-tell': return near(add => { add('n_groan', -5, { rate: 1.6 }); add('t_rubble', -7, { rate: 0.7 }); add('gust', 1, { at: 0.35, rate: 0.65 }); add('t_swish', 0, { at: 0.6, rate: 0.2 }); });
    case 'swat': return near(add => { add('b_vast', 3, { rate: 0.85 }); add('t_punch', 4, { rate: 0.42 }); add('t_stone', 2, { rate: 0.45 }); add('n_course', 0, { rate: 0.9 }); add('t_bone', -2, { rate: 0.8 }); }, [14, 0.45]);
    case 'swat-miss': return near(add => { add('t_swish', 5, { rate: 0.2 }); add('gust', 3, { at: 0.04, rate: 0.9 }); add('t_stone', -3, { at: 0.3, rate: 0.5 }); add('t_rubble', -5, { at: 0.34 }); });
    case 'fist-bursts': return near(add => { add('t_stone', 4, { rate: 0.4 }); add('n_course', 5, { rate: 0.7 }); add('b_sub', 3, { rate: 0.9 }); add('b_vast', 4, { at: 0.02, rate: 0.8 }); add('t_blaze', 4, { at: 0.04, rate: 0.5 }); run(add, 't_blaze', 0, [0.35, 0.7, 1.1, 1.6], { rate: 0.75 }, -2); run(add, 'n_course', 1, [0.3, 0.75, 1.3], { rate: 0.85 }, -2.5); add('n_groan', 2, { at: 0.18, rate: 1.3, wet: 2 }); add('b_vast', -2, { at: 0.8, dull: 500 }); }, [18, 0.9]);
    // Ephialtes against his chains, far off and vast; and what falls from the rim.
    case 'shake': return near(add => { run(add, 't_ring', 2, [0, 0.35, 0.7, 1.05, 1.4], { rate: 0.4, wet: 2 }, -1); add('n_groan', 2, { rate: 0.62, wet: 2.6 }); add('b_sub', 2); add('b_vast', 1, { at: 0.5, rate: 0.7 }); run(add, 't_rocks', -7, [0.5, 0.9, 1.3], { rate: 0.8 }); }, [9, 2]);
    case 'rubble': return there(add => { add('t_stone', 3, { rate: 0.5 }); add('t_rocks', 0, { rate: 0.7 }); add('t_rubble', -4, { at: 0.06, rate: 0.8 }); add('b_vast', -5); });
    case 'merlon': return near(add => { add('t_stone', 4, { rate: 0.42 }); add('t_rocks', 3, { rate: 0.6 }); add('t_rubble', 0, { at: 0.05, rate: 0.7 }); run(add, 't_rocks', -5, [0.4, 0.75, 1.2], { rate: 0.8 }, -2); add('b_vast', 1); }, [8, 0.3]);
  }
  return undefined;
}
