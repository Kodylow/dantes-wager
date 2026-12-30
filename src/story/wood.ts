import type { Cast, Line, Pose, Scene, Shot } from './types.ts';
import { errand, ladies, refusal, toFear, toShame, toWho, yes } from './wood/canto2.ts';
import { face, over, part } from './frame.ts';
import { v } from '../sim/math.ts';
import type { V3 } from '../sim/types.ts';
import type { Beat } from '../render/cine/beats.ts';

const say = (who: string, canto: number, a: number, b: number, text: string): Line => ({ who, text, ref: [canto, a, b] });
const at = (who: string, x: number, y: number, z: number, yaw: number, pose?: Pose, to?: V3): Cast => ({ who, p: v(x, y, z), yaw, pose, to });
const E = -Math.PI / 2, W = Math.PI / 2, S = Math.PI, N = 0;                 // facing +x, -x, +z, -z
const D = 'Dante', V = 'Virgil';

/** Feet on the ground, every so often: what a walk sounds like in a shot `secs` long. */
const feet = (name: string, p: V3, to: V3, from: number, by: number, n: number, db = -4, rate = 1): Beat[] => Array.from({ length: n }, (_, i) => { const k = (i + 0.5) / n; return { at: from + (by - from) * k, sound: { name, p: v(p.x + (to.x - p.x) * k, p.y, p.z + (to.z - p.z) * k), db: db + (i % 2), rate: rate * (i % 2 ? 0.97 : 1.03) } }; });
const plain = (l: Line, p: string): Line => ({ ...l, plain: p });
// He walks in out of a street that is no longer there, asleep on his feet, and a branch stops him.
const ME = 'dante', WAY = v(0.4, 0, 14.4), DREAM = v(0.4, 0, 4);
/** The branch across his chest: where he holds it, where his push takes it, where it breaks, and when, through the third shot. src/render/props/wood/life.ts bends and drops it by the same numbers. */
export const SNAG = { at: v(1.35, 1.44, 13.88), hold: v(0.12, 1.31, 14), bent: v(0.12, 1.29, 13.73), turn: -0.22, push: 0.38, snap: 0.52, shot: 2 };
const eye = (who: 'dante' | 'virgil', x: number, y: number, z: number, pose: 'stand' | 'beg' | 'kneel' = 'stand') => v(x, y + (who === 'virgil' ? 1.62 : pose === 'stand' ? 1.62 : pose === 'beg' ? 1.29 : 1.12), z);
/** What takes hold of the branch, from the first look at it to his own two hands. */
const breaks = [{ at: 0.1, eyes: DREAM }, { at: 0.22, eyes: SNAG.hold }, { at: 0.25, hand: SNAG.hold }, { at: SNAG.push, by: SNAG.snap, hand: SNAG.bent }, { at: SNAG.snap + 0.03, hand: null }, { at: 0.68, pose: 'hands' as Pose, eyes: v(0.4, 1.1, 14) }, { at: 0.9, pose: 'stand' as Pose, eyes: v(-7, 2, 12) }];
const waking: Shot[] = [
  { dur: 4.6, from: v(2.3, 0.24, 24.4), to: v(2.2, 0.24, 20.6), look: v(0.4, 0.3, 25.3), lookTo: v(0.4, 0.3, 21.3), fov: 30, cue: [0, 0.9], cast: [at(ME, 0.4, 0.02, 26, N, 'stand', v(0.4, 0.02, 21.6))], line: plain(say(D, 1, 1, 1, 'Midway upon the journey of our life'), 'Halfway along the road we all must travel,'), film: { black: [0.12, 0.4], path: 'line', exact: true, focus: v(0.4, 0.16, 23.8), soft: 0.32, hand: 0.35, beats: [
    ...feet('step_sand', v(0.4, 0, 26), v(0.4, 0, 21.6), 0, 1, 7, 0), { at: 0.02, sound: { name: 'bellfar', db: -2 } }, { at: 0.5, sound: { name: 'bellfar', db: -10, rate: 0.98 } }] } },
  ...over(plain(say(D, 1, 10, 12, 'I cannot well repeat how there I entered,\nSo full was I of slumber at the moment\nIn which I had abandoned the true way.'), 'How did I get here? I was half asleep when I strayed from the path.'),
    { dur: 3.2, from: v(1.5, 1.75, 24.6), to: v(1.4, 1.72, 21.8), look: v(0.3, 1.42, 18), lookTo: v(0.3, 1.42, 15), fov: 30, cue: [0.9, 0.99], cast: [at(ME, 0.4, 0.02, 21.6, N, 'stand', v(0.4, 0.02, 18.8))], film: { path: 'line', exact: true, focus: 'dante', beats: feet('step_sand', v(0.4, 0, 21.6), v(0.4, 0, 18.8), 0, 1, 4) } },
    { dur: 3.2, ...face(v(0.4, 1.58, 18.8), 158, { h: 0.27, fov: 22, to: v(0.4, 1.58, 16.4), push: 0.1 }), cue: [1, 1.5], cast: [{ ...at(ME, 0.4, 0.02, 18.8, N, 'stand', v(0.4, 0.02, 16.4)), eyes: v(0.4, 0, 10) }], film: { key: 0.35, path: 'line', exact: true, focus: 'dante', hand: 0.8, beats: feet('step_sand', v(0.4, 0, 18.8), v(0.4, 0, 16.4), 0, 1, 4) } },
    { dur: 3.3, from: v(5.6, 1.5, 17.2), to: v(5.2, 1.45, 17), look: v(0.3, 1.0, 14.9), lookTo: v(0.3, 1.05, 14.4), fov: 28, cue: [1.5, 1.99], cast: [{ ...at(ME, 0.4, 0.02, 16.4, N), eyes: v(0.4, 0, 10), then: [{ at: 0, by: 0.86, to: WAY, yaw: N }] }], film: { path: 'line', focus: 'dante', beats: [...feet('step_sand', v(0.4, 0, 16.4), WAY, 0, 0.84, 3), { at: 0.86, shake: 0.5, secs: 0.5, burst: { p: v(0.4, 1.3, 14), what: 'dust', size: 0.7, n: 5, wide: 0.6 }, sound: { name: 'timber', p: SNAG.at, db: 0, rate: 1.9 } }] } }),
  // He wakes, standing, takes hold of what stopped him, and breaks it.
  { dur: 2.7, ...face(v(0.4, 1.58, 14.4), 148, { h: 0.24, fov: 24, push: 0.05 }), cue: [2, 2.36], cast: [{ ...at(ME, 0.4, 0.02, 14.4, N), eyes: v(0.4, 0.2, 13.4), then: part(0, 0.36, breaks) }], film: { key: 0.35, focus: 'dante', hand: 1.4 } },
  { dur: 1.7, from: v(1.0, 1.55, 12.95), to: v(0.9, 1.52, 13.05), look: v(0.08, 1.16, 13.95), fov: 24, cue: [2.36, 2.62], cast: [{ ...at(ME, 0.4, 0.02, 14.4, N), eyes: SNAG.hold, hand: SNAG.hold, then: part(0.36, 0.62, breaks) }], film: { cut: 'cut', exact: true, focus: SNAG.hold, hand: 1.8, beats: [
    { at: 0.08, sound: { name: 'timber', p: SNAG.hold, db: -3, rate: 1.7 } }, { at: (SNAG.snap - 0.36) / 0.26, shake: 0.6, secs: 0.35, burst: { p: SNAG.at, what: 'dust', size: 0.35, n: 6, wide: 0.15 }, sound: { name: 'timber', p: SNAG.at, db: 6, rate: 2.6 } }, { at: (SNAG.snap - 0.36) / 0.26 + 0.28, sound: { name: 'step_sand', p: v(0.3, 0, 13.6), db: 0, rate: 0.8 } }] } },
  { dur: 2.6, from: v(-0.75, 1.62, 12.75), to: v(-0.65, 1.6, 12.85), look: v(0.36, 1.26, 14.15), fov: 30, cue: [2.62, 2.99], cast: [{ ...at(ME, 0.4, 0.02, 14.4, N), eyes: SNAG.bent, then: part(0.62, 1, breaks) }], film: { cut: 'cut', focus: v(0.4, 1.1, 14.05), hand: 1.2 } },
  // Every way looks the same.
  ...over(plain(say(D, 1, 2, 3, 'I found myself within a forest dark,\nFor the straightforward pathway had been lost.'), 'I woke in a dark wood. The straight path was gone.'),
    { dur: 3.3, from: v(-1.6, 1.25, 16), to: v(2, 1.3, 16.4), look: v(0.4, 1.6, 14.4), fov: 38, cue: [3, 3.5], cast: [{ ...at(ME, 0.4, 0.02, 14.4, N), then: [{ at: 0.12, yaw: 1.4 }, { at: 0.4, yaw: 2.9 }, { at: 0.72, yaw: -1.9 }] }], film: { path: 'arc', focus: 'dante', soft: 0.7, hand: 0.8, roll: [0, -0.035], beats: [0.16, 0.44, 0.76].flatMap(u => feet('step_sand', WAY, WAY, u, u + 0.1, 2, -5)) } },
    { dur: 3.4, from: v(0.9, 9.5, 24.5), to: v(0.9, 10.4, 25.6), look: v(0.4, 0.9, 14.2), fov: 32, cue: [3.5, 3.99], cast: [{ ...at(ME, 0.4, 0.02, 14.4, -1.9), then: [{ at: 0.3, yaw: -0.5 }, { at: 0.7, yaw: 0.9 }] }], film: { cut: 'cut', focus: 'dante', hand: 0, rim: 1.25, soft: 0.1,
      beats: [{ at: 0.04, burst: { what: 'dust', p: WAY, size: 0.32, n: 12, wide: 1.6, tint: 0x897967 } }] } }),
  { dur: 3.4, ...face(v(0.4, 1.58, 14.4), -104, { h: 0.27, fov: 20, push: 0.12, x: 0.2 }), cue: [4, 4.99], cast: [{ ...at(ME, 0.4, 0.02, 14.4, 0.9), eyes: v(-9, 1.4, 9), then: [{ at: 0.42, yaw: 0.6, eyes: v(-4, 1.4, 4) }, { at: 0.6, pose: 'level' }] }], film: { focus: 'dante', hand: 1.7, beats: [{ at: 0.3, sound: { name: 'timber', p: v(-7, 0, 2), db: -2, rate: 1.2 } }, { at: 0.42, sound: { name: 'g_growl', p: v(-8, 0, 0), db: -2, rate: 1.3 } }] } },
];
// Out of the thorns on his hands and knees, and the light is there.
const OUT = v(-4, -2, -99), PEAK = v(0, 60, -220);
const hill: Shot[] = [
  { dur: 3.4, from: v(-2.3, -1.25, -101.6), to: v(-2.5, -1.3, -101.5), look: v(-4, -1.6, -97.8), lookTo: v(-4, -1.45, -98.9), fov: 28, cast: [{ ...at(ME, -4, -2, -97.4, N, 'crawl', OUT), then: [{ at: 0.6, eyes: PEAK }] }], film: { focus: 'dante', exact: true, hand: 1.6, beats: [...feet('step_sand', v(-4, -2, -97.4), OUT, 0, 1, 6, -3, 0.8), { at: 0.05, sound: { name: 'timber', p: OUT, db: -6, rate: 1.7 } }, { at: 0.3, sound: { name: 'r_breath', p: OUT, db: 2 } }] } },
  ...over(plain(say(D, 1, 16, 17, 'Upward I looked, and I beheld its shoulders,\nVested already with that planet’s rays'), 'I looked up. Sunlight already lay across the shoulders of the hill.'),
    { dur: 3, ...face(v(-4, -0.71, -99), 142, { h: 0.27, fov: 20, y: 0.05, up: -0.1 }), cast: [{ ...at(ME, -4, -2, -99, N, 'beg'), eyes: PEAK }], film: { focus: 'dante', beats: [{ at: 0, glow: { p: v(-3.4, 1.4, -101.6), colour: 0xffdca8, power: 4, radius: 6, secs: 40 } }] } },
    { dur: 3.8, from: v(-5.3, -0.9, -94.8), to: v(-5.1, -0.4, -94.8), look: v(-3, 0.9, -110), lookTo: v(-1.6, 2.4, -115), fov: 38, cast: [{ ...at(ME, -4, -2, -99, N, 'beg'), eyes: PEAK, then: [{ at: 0.2, pose: 'stand' }] }], film: { focus: PEAK, soft: 0.35, hand: 0, rim: 1.35, key: 0.6,
      beats: [{ at: 0.12, shaft: { p: v(-3.2, -2, -105), wide: 3.8, tilt: 0.48, strength: 0.18, high: 19, rise: 0.95, secs: 3.4, colour: 0xffdda6 },
        burst: { what: 'dust', p: v(-2.6, -1, -104), size: 0.22, wide: 1.5, n: 18, tint: 0xf3cd8d } }] } }),
];
/** Where she is while he looks at her: she goes where he goes. src/render/props/wood/life.ts moves her by it. */
export const DANCE = (u: number) => { const e = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }; return -3 * e((u - 0.1) / 0.32) + 6 * e((u - 0.5) / 0.4); };
const CAT = v(1.4, 18.6, -210.4);
const leopard: Shot[] = [
  ...over(plain(say(D, 1, 32, 33, 'A panther light and swift exceedingly,\nWhich with a spotted skin was covered o’er!'), 'A leopard, light and very quick, in a coat all over spots,'),
    { dur: 3.1, from: v(1.3, 14.9, -196.8), to: v(1.2, 14.8, -197.6), look: v(0.5, 16.2, -210), fov: 32, cue: [0, 0.99], cast: [{ ...at(ME, 0, 13, -199.6, N, 'level'), eyes: CAT, then: [{ at: 0.05, by: 0.7, to: v(0, 13, -201.6), pose: 'level', yaw: N }] }], film: { focus: CAT, soft: 0.6 } },
    { dur: 3.6, from: v(5.2, 18.5, -205.6), to: v(4.7, 18.5, -205.9), look: v(1.4, 18.55, -210.4), fov: 24, cue: [2, 2.99], film: { focus: CAT, hand: 0.7 } }),
  { dur: 2.6, ...face(v(0, 14.58, -202), 152, { h: 0.27, fov: 20 }), cue: [1, 1.99], cast: [{ ...at(ME, 0, 13, -202, N, 'level'), eyes: CAT, then: [{ at: 0.42, pose: 'sink' }] }], film: { key: 0.35, focus: 'dante' } },
  { dur: 5, from: v(-1.6, 14.7, -194.4), to: v(-0.8, 14.7, -194.2), look: v(0, 15.6, -207), fov: 36, cue: [3.06, 3.96], cast: [{ ...at(ME, 0, 13, -202.4, N, 'sink'), eyes: CAT, then: [{ at: 0.08, by: 0.44, to: v(-2.2, 13, -202.4), yaw: N }, { at: 0.5, by: 0.92, to: v(2.2, 13, -202.2), yaw: N }] }], line: plain(say(D, 1, 34, 34, 'And never moved she from before my face,'), 'and she would not leave my sight.'), film: { soft: 0.4 } },
];
const lion: Shot[] = [
  ...over(plain(say(D, 1, 44, 45, 'But not so much, that did not give me fear\nA lion’s aspect which appeared to me.'), 'But then a lion.'),
    { dur: 3, from: v(87.2, 21.5, -410), to: v(87.0, 21.45, -410.8), look: v(85.9, 26.4, -438), fov: 30, cast: [at('dante', 86, 20, -414, N)], film: { focus: v(86, 29, -438), soft: 0.35 } },
    { dur: 3, ...face(v(86, 21.58, -414), 150, { h: 0.27, fov: 20, push: 0.1 }), cast: [{ ...at(ME, 86, 20, -414, N), eyes: v(86, 29, -438), then: [{ at: 0.4, pose: 'level' }] }], film: { key: 0.35, focus: 'dante' } }),
  ...over(plain(say(D, 1, 46, 47, 'He seemed as if against me he were coming\nWith head uplifted, and with ravenous hunger,'), 'He came with his head high, mad with hunger,'),
    { dur: 3.1, from: v(88.6, 28.4, -430.2), to: v(88.1, 28.6, -430.8), look: v(86, 30.4, -437.4), fov: 30, film: { focus: v(86, 30.4, -437), hand: 1.4 } },
    { dur: 3.3, from: v(92.6, 27.6, -430.6), to: v(91.6, 27.8, -431.2), look: v(86, 29.9, -439), fov: 36, film: { hand: 1.2 } }),
  { dur: 3.7, from: v(84.9, 21.5, -408.4), to: v(85, 21.5, -409.2), look: v(86, 24, -428), fov: 36, cast: [{ ...at(ME, 86, 20, -416, N, 'level'), eyes: v(86, 29, -438), then: [{ at: 0.3, by: 0.75, to: v(86, 20, -414), yaw: N }] }], line: plain(say(D, 1, 48, 48, 'So that it seemed the air was afraid of him;'), 'and the air itself seemed to fear him.') },
];
/** The she-wolf's charge: when she starts, when she leaves the shelf, when she lands. */
export const LEAP = [0.18, 0.46, 0.6];
const SHE = v(4, 75, -574), HER = v(4, 74.6, -570);
const wolf: Shot[] = [
  { dur: 2.8, from: v(5.0, 73.9, -559.6), to: v(4.8, 73.8, -561), look: v(3.6, 76.6, -600), fov: 34, cue: [0, 0.95], cast: [{ ...at(ME, 4, 72, -564.4, N), eyes: v(4, 84, -600), then: [{ at: 0, by: 0.85, to: v(4, 72, -566.6), yaw: N }] }] },
  ...over(plain(say(D, 1, 49, 50, 'And a she-wolf, that with all hungerings\nSeemed to be laden in her meagreness,'), 'And a she-wolf. In her leanness she seemed to carry every craving there is.'),
    { dur: 3.4, from: v(6.2, 73.1, -561.2), to: v(6, 73, -561.8), look: v(3.7, 77, -580), fov: 36, cue: [1.4, 2.6], cast: [at('dante', 4, 72, -567, N)], film: { focus: v(4, 78, -584), soft: 0.4 } },
    { dur: 2.7, ...face(v(4, 73.58, -567), 150, { h: 0.27, fov: 20, push: 0.1 }), cue: [2.6, 2.7], cast: [{ ...at(ME, 4, 72, -567, N), eyes: v(4, 80, -584) }], film: { focus: 'dante' } }),
  { dur: 3.7, from: v(8.6, 79.4, -572), to: v(7.8, 79.6, -572.4), look: v(3.2, 79.3, -582.4), fov: 31, cue: [2.6, 2.99], line: plain(say(D, 1, 51, 51, 'And many folk has caused to live forlorn!'), 'She has made many people live in misery.'), film: { focus: v(4, 80.4, -581), hand: 0.8 } },
  // One leap, in three pictures: the run, his face under it, and where she comes down.
  ...over(plain(say(D, 1, 52, 53, 'She brought upon me so much heaviness,\nWith the affright that from her aspect came,'), 'One look from her, and I could hardly lift my arms.'),
    { dur: 2.6, from: v(6.6, 72.7, -562.4), to: v(6.4, 72.6, -562.8), look: v(4, 78, -577), lookTo: v(4, 78.4, -576), fov: 46, cue: [3, 3.46], cast: [{ ...at('dante', 4, 72, -567.6, N), eyes: SHE }], film: { path: 'line', hand: 2.2, exact: true, focus: SHE, beats: [
      { at: 0.08, sound: { name: 'g_growl', p: SHE, db: 4 } }, { at: 0.39, shake: 0.4, secs: 1.2, sound: { name: 'g_snarl', p: SHE, db: 5 } }, { at: 0.6, shake: 0.5, secs: 0.6, sound: { name: 'g_step', p: SHE, db: 4 } }, { at: 0.8, shake: 0.7, secs: 0.6, sound: { name: 'g_step', p: SHE, db: 6 } }] } },
    { dur: 1.5, from: v(9.6, 72.6, -567.2), to: v(9.2, 72.6, -567), look: v(4, 77.2, -572), fov: 60, cue: [3.46, 3.6], cast: [{ ...at('dante', 4, 72, -567.6, N), eyes: SHE, then: [{ at: 0.2, by: 1, to: v(3.8, 72, -566.2), yaw: N }] }], film: { path: 'line', hand: 1.4, exact: true, focus: SHE, beats: [
      { at: 0, burst: { p: v(4, 76, -576.5), what: 'dust', size: 5, n: 18, wide: 4, deep: 1 }, rubble: { p: v(4, 76, -575), n: 26, size: 0.5, speed: 4, wide: 5, deep: 0.6, dir: v(0, 0.4, 1), floor: 72 }, sound: { name: 'gust', p: SHE, db: 4 } }] } },
    { dur: 2.7, from: v(6.8, 72.5, -558.8), to: v(6.2, 72.5, -559.6), look: v(4, 76.7, -574), lookTo: v(4, 76.7, -572), fov: 50, cue: [3.6, 3.99], cast: [{ ...at('dante', 3.8, 72, -566.2, N), then: [{ at: 0, by: 0.3, to: v(3.6, 72, -565.5), yaw: N }] }], film: { path: 'line', hand: 2.4, exact: true, focus: SHE, beats: [
      { at: 0, shake: 2.2, secs: 1.6, burst: [{ p: v(4, 72.1, -571.5), what: 'dust', size: 7, n: 30, wide: 5, deep: 3 }], rubble: { p: v(4, 72.1, -571.5), n: 30, size: 0.4, speed: 6, wide: 4, deep: 2, floor: 72 }, sound: [{ name: 'g_slam', p: SHE, db: 3 }, { name: 'land_crush', p: SHE, db: 3 }] },
      { at: 0.23, shake: 1, secs: 2, burst: { p: v(4, 75.6, -569), what: 'spray', size: 2, n: 24, wide: 0.6, deep: 0.6 }, sound: [{ name: 'g_roar', p: SHE, db: 6, rate: 1.15 }, { name: 'g_howl', p: SHE, db: 0, after: 0.2 }] }] } }),
  // She does not bite. She comes on until the point rests on her, and waits, and it is his own arm that drops.
  { dur: 3.6, from: v(11.4, 73.6, -564.4), to: v(10.6, 73.6, -564.4), look: v(4, 75.1, -567.8), fov: 43, cue: [4.1, 4.62], cast: [{ ...at(ME, 3.6, 72, -565.5, N, 'level'), eyes: HER }], film: { focus: 'dante', hand: 1.6, beats: [{ at: 0.2, sound: { name: 'g_step', p: HER, db: 1 } }, { at: 0.7, sound: { name: 'g_step', p: HER, db: 1 } }] } },
  { dur: 3, ...face(v(3.6, 73.58, -565.5), 146, { h: 0.27, fov: 20, push: 0.1 }), cue: [4.1, 4.14], cast: [{ ...at(ME, 3.6, 72, -565.5, N, 'level'), eyes: HER, then: [{ at: 0.4, pose: 'sink' }, { at: 0.7, eyes: v(3.6, 72, -567.5) }] }], film: { focus: 'dante', hand: 1.4, beats: [{ at: 0.05, sound: { name: 'g_growl', p: HER, db: 2, rate: 0.8 } }] } },
  { dur: 3.6, from: v(1.9, 73.1, -559.8), to: v(2.1, 73.1, -560.4), look: v(4, 74.9, -570), fov: 42, cue: [5, 5.99], cast: [{ ...at(ME, 3.6, 72, -565.5, N, 'sink'), eyes: v(3.6, 72, -567.5) }], line: plain(say(D, 1, 54, 54, 'That I the hope relinquished of the height.'), 'And I lost the hope of the height.'), film: { focus: HER, soft: 0.4 } },
  { dur: 3.4, from: v(7, 73.3, -559.4), to: v(6.6, 73.2, -556.6), look: v(3.7, 74, -567), lookTo: v(4, 74.6, -566), fov: 38, cue: [6.05, 6.5], cast: [{ ...at(ME, 3.6, 72, -565.5, N, 'sink'), eyes: HER, then: [{ at: 0.02, by: 0.55, to: v(3.4, 72, -562.8), yaw: N }, { at: 0.66, pose: 'stand', yaw: S, to: v(3.4, 72, -559.4), eyes: null }] }], film: { focus: 'dante', hand: 1.8, beats: [0.3, 0.6].map(u => ({ at: u, shake: 0.4, secs: 0.5, sound: { name: 'g_step', p: HER, db: 1 } })) } },
];
/** She is in front of him, coming up the way home. */
const ahead: Shot[] = [
  { dur: 2.4, from: v(-57.2, 27.9, -277.4), to: v(-57, 27.8, -276.9), look: v(-53.4, 26.6, -252), fov: 32, cue: [0, 0.7], cast: [{ ...at('dante', -58, 26.2, -273, -2.8), eyes: v(-50, 25, -245) }], film: { focus: v(-50, 25, -245), soft: 0.5, beats: [{ at: 0.3, sound: { name: 'g_growl', p: v(-50, 25, -245), db: 3 } }] } },
  { dur: 3.2, from: v(-49.6, 26.7, -258.2), to: v(-49.2, 26.4, -260), look: v(-52, 27.4, -250.6), lookTo: v(-54, 27.6, -252), fov: 34, cue: [1, 1.9], film: { hand: 1.6, beats: [0.2, 0.6].map(u => ({ at: u, shake: 0.4, secs: 0.5, sound: { name: 'g_step', p: v(-52, 25, -250), db: 2 } })) } },
];
/** Dante at the feet of the man he has read since he was a boy. The wolf comes from the west, the hill stands in the north, and the way is south and down. src/render/props/wood/life.ts moves her by the same shots. */
const him = (o: Partial<Cast> = {}): Cast => ({ who: 'virgil', p: v(0, 0, 14), yaw: W, eyes: 'dante', ...o }), low = (o: Partial<Cast> = {}): Cast => ({ who: 'dante', p: v(-2.6, 0, 14), yaw: E, pose: 'beg', eyes: 'virgil', ...o });
const AT = v(-0.8, 0, 14.12), HEM = v(-0.2, 0.92, 13.86), SHOULDER = v(-0.66, 1.0, 13.98), WRIST = v(-0.36, 1.04, 13.95), SHE_IS = v(-13, 2.6, 16), DOWN = v(0, -3, 60);
const held = (o: Partial<Cast> = {}) => low({ p: AT, hand: HEM, ...o });
/** Their two faces: his on his knees, then with a hand on the robe, and the poet's over him. */
const D1 = eye('dante', -2.52, 0, 14, 'beg'), D2 = eye('dante', -0.74, 0, 14.12, 'beg'), D3 = eye('dante', -0.8, 0, 14.12), V1 = eye('virgil', 0, 0, 14);
/** A pale lamp beyond the lens: it stands in his eyes and is seen by nobody. */
const lamp = (x: number, y: number, z: number, power = 3): Beat => ({ at: 0, glow: { p: v(x, y, z), colour: 0xe6e2cf, power, radius: 5, secs: 40 } });
/** The wolf's own shot, in which she comes one step: life.ts keeps time by it. */
export const STEPS = 11;
// The camera keeps to the south side of the two of them, so he always looks right and the poet left.
export const virgil: Shot[] = [
  // He runs out of the trees with her behind him, and goes down. The hem of a robe is already there.
  { dur: 4, from: v(3.6, 0.8, 15.3), to: v(3.3, 0.72, 15.2), look: v(-7, 1.15, 13.6), lookTo: v(-2.6, 0.95, 14), fov: 25, cast: [low({ p: v(-16, 0, 12.8), pose: 'stand', eyes: SHE_IS, then: [{ at: 0, by: 0.72, to: v(-2.6, 0, 14), yaw: E }, { at: 0.36, eyes: null }, { at: 0.72, pose: 'kneel' }] }), him({ eyes: DOWN })], film: { focus: 'dante', hand: 2, soft: 0.8 } },
  { dur: 2.8, from: v(-2.7, 0.42, 15.9), to: v(-2.6, 0.5, 15.8), look: v(0, 0.3, 14), lookTo: v(0, 1.42, 14), fov: 25, cast: [him()], film: { focus: 'virgil', rim: 1.8, path: 'line' } },
  ...over(plain(say(D, 1, 65, 66, '“Have pity on me,” unto him I cried,\n“Whiche’er thou art, or shade or real man!”'), 'Have pity on me! Whatever you are. A shade, or a living man.'),
    { dur: 2.9, ...face(D1, 64, { h: 0.3, fov: 21, push: 0.08 }), cast: [low(), him()], film: { focus: 'dante', hand: 1.6, beats: [lamp(-1.5, 1.75, 14.9)] } },
    { dur: 2.5, ...face(V1, -84, { h: 0.18, fov: 20, x: 0.12, up: -0.35 }), cast: [low(), him()], film: { focus: 'virgil', rim: 1.6 } }),
  { dur: 3.4, ...face(V1, -64, { h: 0.31, fov: 19 }), cast: [him()], line: plain(say(V, 1, 67, 67, 'Not man; man once I was,'), 'Not a man. I was one.'), film: { focus: 'virgil' } },
  ...over(plain(say(V, 1, 73, 75, 'A poet was I, and I sang that just\nSon of Anchises, who came forth from Troy,\nAfter that Ilion the superb was burned.'), 'I was a poet. I sang of a just man who came from Troy, after proud Ilium burned.'),
    { dur: 3.6, ...face(V1, -36, { h: 0.3, fov: 19, x: -0.1 }), cast: [him({ then: [{ at: 0.2, eyes: v(40, 4, 30) }] })], film: { focus: 'virgil' } },
    // He knows the man before the man has finished.
    { dur: 3.4, ...face(D1, 66, { h: 0.36, fov: 18, push: 0.1 }), cast: [low({ eyes: v(-1.6, 0, 14), then: [{ at: 0.3, eyes: 'virgil' }] })], film: { cut: 'cut', focus: 'dante', beats: [lamp(-1.5, 1.75, 14.9)] } },
    { dur: 3.4, from: v(-1.6, 1, 21), to: v(-1.6, 1.02, 20.4), look: v(-1.3, 1.02, 14), fov: 25, cast: [low(), him({ eyes: v(40, 4, 30), then: [{ at: 0.5, eyes: 'dante' }] })], film: { focus: 'virgil', soft: 0.5 } }),
  ...over(plain(say(D, 1, 79, 80, 'Now, art thou that Virgilius and that fountain\nWhich spreads abroad so wide a river of speech?'), 'You are that Virgil? The spring that pours so wide a river of speech?'),
    { dur: 3.6, ...face(D1, 70, { h: 0.33, fov: 18, push: 0.12 }), cast: [low()], film: { focus: 'dante', beats: [lamp(-1.45, 1.75, 14.8)] } },
    { dur: 2.6, ...face(V1, -76, { h: 0.3, fov: 17 }), cast: [low({ p: v(-2.75, 0, 13.9) }), him()], film: { focus: 'virgil' } }),
  { dur: 4, ...face(D1, 40, { h: 0.31, fov: 20, push: 0.12, y: 0.1 }), cast: [low({ pose: 'kneel', eyes: v(-1.6, 0, 14), then: [{ at: 0.2, pose: 'beg', eyes: 'virgil' }] })], line: plain(say(D, 1, 85, 85, 'Thou art my master, and my author thou,'), 'You are my master. My author.'), film: { cut: 'cut', focus: 'dante', beats: [lamp(-1.45, 1.75, 15.2)] } },
  { dur: 2.4, from: v(-1.2, 1.5, 15.7), look: v(-16, 2.2, 16.2), fov: 15, film: { focus: v(-16, 2.4, 16.2), hand: 1.7, beats: [{ at: 0.1, sound: { name: 'g_growl', p: SHE_IS, db: 3 } }, { at: 0.55, shake: 0.35, secs: 0.6, sound: { name: 'g_step', p: SHE_IS, db: 2 } }] } },
  ...over(plain(say(D, 1, 88, 90, 'Behold the beast, for which I have turned back;\nDo thou protect me from her, famous Sage,\nFor she doth make my veins and pulses tremble.”'), 'See the beast that I turned back from. Help me. She makes the blood shake in my veins.'),
    { dur: 2.9, from: v(1.5, 1.05, 17.6), to: v(1.4, 1.05, 17.4), look: v(-1.2, 0.98, 14), fov: 25, cast: [low({ eyes: SHE_IS, then: [{ at: 0.05, by: 0.45, to: AT, pose: 'stand', yaw: E }, { at: 0.45, pose: 'beg', hand: HEM }] }), him({ then: [{ at: 0.3, eyes: 'dante' }, { at: 0.6, hand: WRIST }] })], film: { focus: 'dante', hand: 2 } },
    { dur: 2.2, from: v(0.35, 1.2, 15.75), to: v(0.27, 1.17, 15.65), look: v(-0.3, 0.88, 13.95), fov: 20, cast: [held({ eyes: SHE_IS }), him({ hand: WRIST })], film: { cut: 'cut', exact: true, focus: HEM, hand: 1.6 } },
    { dur: 3.6, ...face(D2, 58, { h: 0.32, fov: 19, push: 0.1 }), cast: [held({ eyes: SHE_IS, then: [{ at: 0.3, eyes: 'virgil' }] }), him()], film: { cut: 'cut', focus: 'dante', hand: 1.6, beats: [lamp(0.4, 1.8, 15.1)] } }),
];
/** The same hour, from the other road on. life.ts counts its shots on from the ones above. */
const road: Shot[] = [
  { dur: 3.4, ...face(V1, -62, { h: 0.29, fov: 20 }), cue: [0, 0.99], cast: [held(), him({ then: [{ at: 0.12, hand: SHOULDER }] })], line: plain(say(V, 1, 91, 91, 'Thee it behoves to take another road,'), 'You must take another road.'), film: { focus: 'virgil' } },
  ...over(plain(say(V, 1, 113, 114, 'Thou follow me, and I will be thy guide,\nAnd lead thee hence through the eternal place,'), 'Follow me. I will be your guide, through a place that has no end.'),
    { dur: 3.4, ...face(D2, 60, { h: 0.3, fov: 19 }), cue: [3, 3.3], cast: [held({ then: [{ at: 0.6, hand: null }] }), him({ hand: SHOULDER })], film: { cut: 'cut', exact: true, focus: 'dante', beats: [lamp(0.4, 1.8, 15.1)] } },
    { dur: 3.8, from: v(-3.1, 1.45, 11.6), to: v(-3, 1.42, 11.8), look: v(-0.3, 1.12, 14.4), fov: 34, cue: [3.3, 3.99], cast: [low({ p: AT }), him({ then: [{ at: 0.1, yaw: S, pose: 'point', eyes: DOWN }] })], film: { cut: 'cut', focus: 'virgil' } }),
  ...over(plain(say(D, 1, 130, 133, '“Poet, I thee entreat,\nBy that same God whom thou didst never know,\nSo that I may escape this woe and worse,\nThou wouldst conduct me there where thou hast said,'), 'Poet. By the God you never knew, take me where you said.'),
    { dur: 2.7, ...face(D3, 58, { h: 0.31, fov: 19, push: 0.08 }), cue: [4, 4.01], cast: [low({ p: AT, pose: 'stand' })], film: { cut: 'cut', focus: 'dante', beats: [lamp(0.4, 2, 15.1)] } },
    { dur: 2.7, ...face(V1, -58, { h: 0.33, fov: 18 }), cue: [4, 4.01], cast: [him({ then: [{ at: 0.35, eyes: v(-1, 1.0, 14.8) }] })], film: { focus: 'virgil' } },
    { dur: 2.8, from: v(-0.3, 1.4, 17.8), to: v(-0.35, 1.4, 17.5), look: v(-0.42, 1.34, 14), fov: 24, cue: [4, 4.01], cast: [low({ p: AT, pose: 'stand', hand: v(-0.24, 1.12, 13.95), then: [{ at: 0.8, hand: null }] }), him({ eyes: v(-1, 1.0, 14.8), then: [{ at: 0.3, eyes: 'dante' }] })], film: { focus: 'dante' } }),
  { dur: 4.4, from: v(1.9, 1.5, 9.6), to: v(2, 1.7, 10), look: v(0.3, 1.0, 18), lookTo: v(0.5, 0.8, 21), fov: 32, cue: [4.1, 4.9], cast: [low({ p: AT, pose: 'stand', then: [{ at: 0.3, to: v(-0.6, 0, 18.5), yaw: S }] }), him({ yaw: S, eyes: v(0, 1.5, 60), then: [{ at: 0, to: v(1.1, 0, 21.5) }] })], line: plain(say(D, 1, 136, 136, 'Then he moved on, and I behind him followed.'), 'Then he walked on, and I went after him.'), film: { focus: 'dante', soft: 0.6 } },
];
/** What is said to him as he walks: no picture, only the words, one after another. */
const words = (...l: Line[]): Shot[] => l.map(line => ({ dur: 1, from: v(0, 1.6, 30), look: v(0, 1.6, 40), line }));
const voice = (a: number, b: number, text: string, p: string) => plain(say('A voice', 2, a, b, text), p), hers = (a: number, b: number, text: string, p: string) => plain(say('Beatrice', 2, a, b, text), p);
const bitter = words(plain(say(D, 1, 7, 7, 'So bitter is it, death is little more;'), 'It was bitter. Death is hardly more so.'));
const sea = words(
  plain(say(D, 1, 22, 24, 'And even as he, who, with distressful breath,\nForth issued from the sea upon the shore,\nTurns to the water perilous and gazes;'), 'And like a man who has dragged himself out of the sea, and turns to look at the water,'),
  plain(say(D, 1, 25, 27, 'So did my soul, that still was fleeing onward,\nTurn itself back to re-behold the pass\nWhich never yet a living person left.'), 'my mind, still running, looked back at the pass that no one leaves alive.'));
const morning = words(
  plain(say(D, 1, 37, 38, 'The time was the beginning of the morning,\nAnd up the sun was mounting with those stars'), 'It was morning. The sun was climbing,'),
  plain(say(D, 1, 39, 40, 'That with him were, what time the Love Divine\nAt first in motion set those beauteous things;'), 'with the same stars around it as when Love first set them moving.'),
  plain(say(D, 1, 41, 43, 'So were to me occasion of good hope,\nThe variegated skin of that wild beast,\nThe hour of time, and the delicious season;'), 'Even she gave me reason to hope.'));
const star = words(
  voice(61, 61, 'A friend of mine, and not the friend of fortune,', 'My friend, who was never fortune’s friend,'),
  voice(62, 63, 'Upon the desert slope is so impeded\nUpon his way, that he has turned through terror,', 'is stopped on the empty hillside. He has turned back in terror.'),
  voice(64, 65, 'And may, I fear, already be so lost,\nThat I too late have risen to his succour,', 'And I fear he is already so lost that I have risen too late to help him.'),
  voice(72, 72, 'Love moved me, which compelleth me to speak.', 'Love moved me, and love makes me speak.'));
const hound = words(
  plain(say('A voice', 1, 101, 102, 'And more they shall be still, until the Greyhound\nComes, who shall make her perish in her pain.'), 'There will be more, until the Hound comes, and makes her die in pain.'),
  plain(say('A voice', 1, 103, 104, 'He shall not feed on either earth or pelf,\nBut upon wisdom, and on love and virtue;'), 'He will not feed on land or money, but on wisdom, and love, and courage.'),
  plain(say('A voice', 1, 106, 108, 'Of that low Italy shall he be the saviour,\nOn whose account the maid Camilla died,\nEuryalus, Turnus, Nisus, of their wounds;'), 'He will save that humbled Italy for which Camilla died, and Euryalus, and Turnus, and Nisus, of their wounds.'));
const silent = words(
  plain(say(D, 1, 55, 57, 'And as he is who willingly acquires,\nAnd the time comes that causes him to lose,\nWho weeps in all his thoughts and is despondent,'), 'Like a man who loves to win, when the hour comes to lose,'),
  plain(say(D, 1, 58, 58, 'E’en such made me that beast withouten peace,'), 'so I became. That beast knows no peace,'),
  plain(say(D, 1, 59, 60, 'Which, coming on against me by degrees\nThrust me back thither where the sun is silent.'), 'and she drove me back, a little at a time, to where the sun is silent.'));
const dusk = words(
  plain(say(D, 2, 1, 3, 'Day was departing, and the embrowned air\nReleased the animals that are on earth\nFrom their fatigues;'), 'The day was going. The brown air was sending every living thing home from its work,'));
const beast = words(
  plain(say(V, 1, 94, 96, 'Because this beast, at which thou criest out,\nSuffers not any one to pass her way,\nBut so doth harass him, that she destroys him;'), 'This beast lets no one pass. She hinders him until she kills him.'),
  plain(say(V, 1, 99, 99, 'And after food is hungrier than before.'), 'And when she has eaten, she is hungrier than before.'));
const mountain = words(
  plain(say(V, 1, 76, 78, 'But thou, why goest thou back to such annoyance?\nWhy climb’st thou not the Mount Delectable,\nWhich is the source and cause of every joy?”'), 'And you? Why go back to so much misery? Why not climb the lovely mountain, where every joy begins?'),
  plain(say(V, 1, 121, 123, 'To whom, then, if thou wishest to ascend,\nA soul shall be for that than I more worthy;\nWith her at my departure I will leave thee;'), 'If you would climb to them, a worthier soul than I will take you. I will leave you with her.'),
  plain(say(V, 1, 124, 126, 'Because that Emperor, who reigns above,\nIn that I was rebellious to his law,\nWills that through me none come into his city.'), 'The Emperor who reigns there will not have me in his city. I did not live by his law.'));
const places = words(
  plain(say(V, 1, 115, 117, 'Where thou shalt hear the desperate lamentations,\nShalt see the ancient spirits disconsolate,\nWho cry out each one for the second death;'), 'You will hear the screams of those who have no hope, and who beg for a second death.'),
  plain(say(V, 1, 118, 120, 'And thou shalt see those who contented are\nWithin the fire, because they hope to come,\nWhene’er it may be, to the blessed people;'), 'And you will see others who are content in the fire, because they hope to come, one day, among the blessed.'));
const boughs = words(
  hers(67, 69, 'Bestir thee now, and with thy speech ornate,\nAnd with what needful is for his release,\nAssist him so, that I may be consoled.', 'Go to him. Help him, so that I may be comforted.'),
  plain(say(V, 2, 82, 84, 'But the cause tell me why thou dost not shun\nThe here descending down into this centre,\nFrom the vast place thou burnest to return to.’'), 'Tell me why you are not afraid to come down here.'),
  hers(88, 90, 'Of those things only should one be afraid\nWhich have the power of doing others harm;\nOf the rest, no; because they are not fearful.', 'We should fear only what has the power to harm. Nothing else is to be feared.'));
const lady = words(
  hers(58, 60, '‘O spirit courteous of Mantua,\nOf whom the fame still in the world endures,\nAnd shall endure, long-lasting as the world;', 'Courteous soul of Mantua, whose fame still lasts, and will last as long as the world:'),
  hers(91, 93, 'God in his mercy such created me\nThat misery of yours attains me not,\nNor any flame assails me of this burning.', 'God in his grace has made me so that your misery does not touch me, nor any flame of this burning.'));
const enter = words(plain(say(D, 2, 141, 142, 'Thus said I to him; and when he had moved,\nI entered on the deep and savage way.'), 'So I said to him. And I set out on the deep and savage road.'));
const POEM = 'Longfellow’s translation, Inferno';
const scenes: Scene[] = [
  { id: 'wood.waking', canto: '1', teach: { point: 'He did not choose the wood, and he does not know how he lost the road. No great sin is named: only love going slowly cold, until one day a man looks up.', source: 'https://www.theascent.io/p/dantes-inferno-ep-1-intro-and-canto-dfa' }, shots: waking },
  { id: 'wood.bitter', canto: '1', talk: true, teach: { point: 'He says it before he tells anything else: only thinking of that wood is nearly as bitter as dying.', source: `${POEM} 1.7` }, shots: bitter },
  { id: 'wood.hill', canto: '1', teach: { point: 'He can see the light, and thinks that seeing it is the same as reaching it. He has not yet met what stands between.', source: `${POEM} 1.13–30` }, shots: hill },
  { id: 'wood.sea', canto: '1', talk: true, teach: { point: 'A man half drowned does not run on at once. He turns and looks at what nearly had him.', source: `${POEM} 1.22–27` }, shots: sea },
  { id: 'wood.leopard', canto: '1', teach: { point: 'The first beast does no harm. She is only always in front of him.', source: `${POEM} 1.31–36` }, shots: leopard },
  { id: 'wood.morning', canto: '1', talk: true, teach: { point: 'It is dawn in spring, the hour and season of the first day. For a moment he hopes, even with her in the way.', source: `${POEM} 1.37–43` }, shots: morning },
  { id: 'wood.star', canto: '2', talk: true, teach: { point: 'Someone saw him turn back before he knew he was seen.', source: `${POEM} 2.61–72, words Virgil will report later` }, shots: star },
  { id: 'wood.hound', canto: '1', talk: true, teach: { point: 'Two Trojans, a Latin and a girl of the Volsci. They died on both sides of one war, and the poem mourns them in one breath.', source: `${POEM} 1.100–111, words Virgil will say later` }, shots: hound },
  { id: 'wood.lion', canto: '1', teach: { point: 'The second beast frightens the air itself.', source: `${POEM} 1.44–48` }, shots: lion },
  { id: 'wood.wolf', canto: '1', teach: { point: 'It is the hungry one that breaks him. Ascend reads her as incontinence: desire without a bridle.', source: 'https://www.theascent.io/p/the-spiritual-harm-of-loving-money' }, shots: wolf },
  { id: 'wood.ahead', canto: '1', teach: { point: 'She does not chase him down the hill. She only comes on, a step at a time, and he gives the ground himself.', source: `${POEM} 1.55–60` }, shots: ahead },
  { id: 'wood.silent', canto: '1', talk: true, teach: { point: 'He compares himself to one who loves to gain, in the hour that he loses it all. She only comes on, a step at a time, and he gives the ground himself.', source: `${POEM} 1.55–60` }, shots: silent },
  { id: 'wood.virgil', canto: '1', teach: { point: 'Help comes at the bottom, not at the top. He begs a stranger for his life, and it is the poet he has read since he was young.', source: `${POEM} 1.61–90` }, shots: virgil },
  { id: 'wood.road', canto: '1', teach: { point: 'The way up goes down first. He cannot get past the wolf, so somebody takes him another way.', source: `${POEM} 1.91–114` }, shots: road },
  { id: 'wood.dusk', canto: '2', talk: true, teach: { point: 'Every creature goes home to rest, and he is the only one who is setting out.', source: `${POEM} 2.1–3` }, shots: dusk },
  { id: 'wood.beast', canto: '1', talk: true, teach: { point: 'She is never filled. To eat makes her hungrier, and that is what wanting without an end is like.', source: `${POEM} 1.94–99` }, shots: beast },
  { id: 'wood.mountain', canto: '1', talk: true, teach: { point: 'Virgil can bring him to the foot of joy and no further. There somebody worthier takes him on.', source: `${POEM} 1.76–78, 121–126` }, shots: mountain },
  { id: 'wood.places', canto: '1', talk: true, teach: { point: 'Three places in nine lines, and that is the whole poem. The guide can go into two of them.', source: `${POEM} 1.115–133` }, shots: places },
  { id: 'wood.refusal', canto: '2', teach: { point: 'He agrees, and then thinks better of it. Fear can sound exactly like humility.', source: `${POEM} 2.31–48` }, shots: refusal,
    choice: { prompt: 'What holds you?', options: [{ id: 'unworthy', text: 'I am not worthy of it.', ire: 18, note: 'He called it humility.' }, { id: 'afraid', text: 'I am afraid.', ire: 30, note: 'He called it by its name.' }, { id: 'sent', text: 'Who sent you to me?', ire: 24, note: 'He asked who cared.' }] } },
  { id: 'wood.answer-afraid', canto: '2', teach: { point: 'Virgil does not scold him for it. He answers fear with a story: who sent him, and why.', source: `${POEM} 2.49–51` }, shots: toFear },
  { id: 'wood.answer-unworthy', canto: '2', teach: { point: 'Shying from a good thing is not modesty.', source: `${POEM} 2.45–48` }, shots: toShame },
  { id: 'wood.answer-sent', canto: '2', teach: { point: 'He asks who sent Virgil. It is the right question: his courage will come from the answer.', source: `${POEM} 2.49–54` }, shots: toWho },
  { id: 'wood.errand', canto: '2', teach: { point: 'She came down into Hell herself, and asked a poet for his help. She gives one reason, and it is love.', source: `${POEM} 2.52–72` }, shots: errand },
  { id: 'wood.boughs', canto: '2', talk: true, teach: { point: 'Asked why she is not afraid to come down into Hell, she says that only what can harm is to be feared.', source: `${POEM} 2.67–69, 82–90` }, shots: boughs },
  { id: 'wood.lady', canto: '2', talk: true, teach: { point: 'The fire of that place cannot touch her. She came where it is of her own will, for his sake.', source: `${POEM} 2.58–60, 91–93` }, shots: lady },
  { id: 'wood.ladies', canto: '2', teach: { point: 'Mary asked Lucy, Lucy asked Beatrice, and Beatrice came down to Virgil. He is rescued by a chain of people who love him, and he had no part in it. The poem calls the first only “a gentle lady in Heaven”.', source: `${POEM} 2.82–117` }, shots: ladies },
  { id: 'wood.answer', canto: '2', teach: { point: 'What moves him is not a better argument. It is learning that he is loved.', source: `${POEM} 2.49–142` }, shots: yes },
  { id: 'wood.enter', canto: '2', talk: true, teach: { point: 'He goes first, now. The road is no easier than it was an hour ago.', source: `${POEM} 2.141–142` }, shots: enter },
];
export default scenes;
