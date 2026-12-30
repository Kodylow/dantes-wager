import type { Cast, Line, Pose, Scene, Shot } from './types.ts';
import type { V3 } from '../sim/types.ts';
import { carried } from '../render/cine/beats.ts';
import { MID, SEA, WEST as SHIFT } from '../levels/styx.ts';
import { cutIn, looks, over } from './frame.ts';
import { refused } from './styx/refused.ts';

const v = (x: number, y: number, z: number): V3 => ({ x, y, z });
const say = (who: string, canto: number, a: number, b: number, text: string): Line => ({ who, text, ref: [canto, a, b] });
const on = (who: string, x: number, y: number, z: number, yaw: number, pose: Pose = 'stand', to?: V3): Cast => ({ who, p: v(x, y, z), yaw, pose, to });
/** Yaw that faces along (dx, dz). */
const face = (dx: number, dz: number) => Math.atan2(-dx, -dz);
/** The same shots further down the lake, for scenes that happen where the boat stops and on the far shore. */
const down = (m: number, shots: Shot[], w = 0): Shot[] => {
  const q = (p: V3) => v(p.x - w, p.y, p.z - m), eyes = <T extends { eyes?: Cast['eyes'] | null }>(o: T): T => o.eyes && typeof o.eyes === 'object' ? { ...o, eyes: q(o.eyes) } : o;
  return shots.map(s => ({ ...s, from: q(s.from), to: s.to && q(s.to), look: q(s.look), lookTo: s.lookTo && q(s.lookTo),
    film: s.film && { ...s.film, focus: s.film.focus && typeof s.film.focus === 'object' ? q(s.film.focus) : s.film.focus, beats: s.film.beats?.map(b => carried(b, -w, -m)) },
    cast: s.cast?.map(c => ({ ...eyes(c), p: q(c.p), to: c.to && q(c.to), then: c.then?.map(a => ({ ...eyes(a), ...(a.to ? { to: q(a.to) } : {}) })) })) }));
};
/** The gate of Dis: when it begins to go, and when both leaves strike the wall behind them. */
const WEST = face(-1, 0), SOUTH = face(0, 1), NORTH = 0;

/** Where the head of whoever stands there is. */
const head = (p: V3) => v(p.x, p.y + 1.62, p.z);
/** The red of the city on a face, from over the water. */
const CITY = { colour: 0xff9a6a, power: 5 };

/** Things that move inside a shot but are not people (the boat, the gate, the crowd on the wall, the one who walks on
 *  the water) are driven from `src/render/props/styx/` by scene id and shot index. Keep the order in step with it. */
const brow = [on('dante', 3, 38, -10.6, NORTH), on('virgil', 5.1, 38, -10.4, NORTH)];
const fen: Shot[] = [
  ...over(say('dante', 7, 106, 106, 'A marsh it makes, which has the name of Styx,'),
    { dur: 3.8, cue: [0, 0.6], from: v(4, 42.5, 3), to: v(4, 40.8, -3.4), look: v(6, 22, -60), lookTo: v(7.4, 16, -80), fov: 50, cast: brow },
    { ...looks('dante', v(3, 38, -10.6), NORTH, v(6, 30, -60), -28, 3), cue: [0.6, 0.99] }),
  { dur: 6, cue: [1, 1.99], from: v(-5, 1.5, -54), to: v(-6.6, 1.3, -56), look: v(-13, 0.9, -62), fov: 34, line: say('dante', 7, 112, 113, 'They smote each other not alone with hands, But with the head and with the breast and feet,') },
  ...over(say('virgil', 7, 115, 116, 'Son, thou now beholdest The souls of those whom anger overcame;'),
    { ...looks('virgil', v(5.1, 38, -10.4), 0.8, head(v(3, 38, -10.6)), -34, 2.8), cue: [2, 2.5] },
    { ...looks('dante', v(3, 38, -10.6), NORTH, v(-4, 32, -50), 30, 2.8, { h: 0.36 }), cue: [2.5, 2.99] }),
];

const hold = [on('dante', 29.3, -5.2, -119.5, NORTH), on('virgil', 31.2, -5.2, -120.3, face(-1, -0.6))];
const sullen: Shot[] = [
  ...over(say('virgil', 7, 118, 119, 'Beneath the water people are who sigh And make this water bubble at the surface,'),
    { dur: 3.4, cue: [0, 0.5], from: v(27.6, -2.8, -111.5), to: v(28.2, -3.1, -112.5), look: v(30.4, -4, -121), fov: 38, cast: hold },
    { ...looks('virgil', v(31.2, -5.05, -120.3), 1.2, head(v(29.3, -5.05, -119.5)), 32, 3.2, { colour: 0xb8e0c8 }), cue: [0.5, 0.99] }),
  { dur: 7.5, cue: [1, 1.99], from: v(53.6, -7, -102), to: v(55, -7.2, -103.6), look: v(63, -9, -112), fov: 40, line: say('the sullen', 7, 121, 122, 'We sullen were In the sweet air, which by the sun is gladdened,') },
  { dur: 7.5, cue: [2, 2.99], from: v(59.2, -8, -104.8), to: v(59.6, -7.9, -105.6), look: v(61, -8.4, -109), lookTo: v(61.2, -7.5, -109), fov: 42, line: say('the sullen', 7, 123, 124, 'Bearing within ourselves the sluggish reek; Now we are sullen in this sable mire.') },
  ...over(say('virgil', 7, 126, 126, 'For with unbroken words they cannot say it.'),
    { ...looks('dante', v(29.3, -5.05, -119.5), NORTH, v(30.4, -4.4, -124), 28, 3.2, { h: 0.36, colour: 0xb8e0c8 }), cue: [3, 3.6] },
    { dur: 2.8, cue: [3.6, 3.99], from: v(32.5, -3.3, -115.5), to: v(32.4, -3.2, -115), look: v(29.8, -4, -121), fov: 42, cast: hold }),
];

const crown = [on('dante', 11.2, 34, -213.6, NORTH), on('virgil', 12.9, 34, -212.6, NORTH)];
const phlegyas: Shot[] = [
  ...over(say('dante', 8, 4, 5, 'By reason of two flamelets we saw placed there, And from afar another answer them,'),
    { dur: 3.8, cue: [0, 0.6], from: v(20, 37.4, -199), to: v(19, 37.2, -200), look: v(-10, 32, -240), fov: 44, cast: [on('dante', 10.6, 34, -207, face(-1, -1)), on('virgil', 12.4, 34, -208, face(-1, -1), 'point')] },
    { ...looks('dante', v(10.6, 34, -207), face(-1, -1), v(-14, 31, -246), 28, 3, { colour: 0xffb27a, power: 5 }), cue: [0.6, 0.99] }),
  { dur: 6, cue: [1, 1.99], from: v(1, 2.8, -224), to: v(2, 3, -225), look: v(70, 1.5, -256), lookTo: v(15, 1.8, -237), fov: 42, line: say('dante', 8, 13, 14, 'Cord never shot an arrow from itself That sped away athwart the air so swift,') },
  { dur: 4, cue: [2, 2.99], from: v(9.8, 2.9, -230.6), to: v(10.1, 2.9, -229.8), look: v(12.2, 3.6, -225), fov: 26, line: say('phlegyas', 8, 18, 18, 'Now art thou arrived, fell soul?') },
  ...over(say('virgil', 8, 19, 20, 'Phlegyas, Phlegyas, thou criest out in vain For this once,'),
    { ...looks('virgil', v(12.9, 34, -212.6), NORTH, v(11.6, 31, -226), 28, 3, { colour: 0xffb27a, power: 16 }), cue: [3, 3.5] },
    { dur: 3.4, cue: [3.5, 3.99], from: v(14.6, 37.4, -207.6), to: v(14, 37, -208.4), look: v(11.6, 30, -226), fov: 42, cast: crown }),
];

const D = on('dante', 10.6, 1.2, -238, WEST), V = on('virgil', 12.4, 1.2, -236.6, WEST);
/** The one full of mire, when he has hold of the boat. */
const MIRED = v(6.6, 2.7, -237.3);
const argenti: Shot[] = [
  ...over(say('dante', 8, 31, 32, 'While we were running through the dead canal, Uprose in front of me one full of mire,'),
    { dur: 3.6, cue: [0, 0.5], from: v(27, 5, -230), to: v(25, 4.5, -231.6), look: v(9, 1.6, -241), fov: 40, cast: [D, V] },
    { ...looks('dante', v(10.6, 1.2, -238), WEST, v(0, 2.2, -240), -28, 3, CITY), cue: [0.5, 0.99] }),
  { dur: 4.6, cue: [1.1, 1.99], from: v(9.9, 3.8, -239.4), to: v(9.4, 3.5, -239), look: v(6.5, 2.5, -237.4), fov: 32, cast: [D, V], line: say('argenti', 8, 33, 33, 'Who ’rt thou that comest ere the hour?') },
  ...over(say('dante', 8, 37, 38, 'With weeping and with wailing, Thou spirit maledict, do thou remain;'),
    { ...looks('dante', v(10.6, 1.2, -238), WEST, MIRED, -30, 3.4, { ...CITY, h: 0.36, push: 0.14 }), cue: [2, 2.5] },
    { dur: 2.8, cue: [2.5, 2.99], from: v(9.4, 3.2, -238.9), to: v(9, 3.1, -238.7), look: v(6.5, 2.5, -237.2), fov: 32 }),
  { dur: 4.4, cue: [3, 3.99], from: v(13.4, 4, -233.8), to: v(12.8, 3.9, -234), look: v(6.6, 2.4, -238), fov: 34, cast: [on('dante', 10.9, 1.2, -238.6, WEST), on('virgil', 10.4, 1.2, -237.2, WEST, 'reach', v(8.7, 1.2, -237.6))], line: say('virgil', 8, 42, 42, 'Away there with the other dogs!') },
  ...over(say('virgil', 8, 44, 45, 'Disdainful soul, Blessed be she who bore thee in her bosom.'),
    { dur: 3.4, cue: [4, 4.5], from: v(13.6, 3, -242.4), to: v(13.4, 3, -242), look: v(10.6, 2.4, -237.8), fov: 30, cast: [on('dante', 10.3, 1.2, -238, face(0.7, 0.4), 'embrace'), on('virgil', 11, 1.2, -237.6, face(-0.7, -0.4), 'embrace')] },
    { dur: 3.6, cue: [4.5, 4.99], from: v(12.9, 3, -241.2), to: v(12.7, 3, -240.9), look: v(10.62, 2.75, -237.8), fov: 15, cast: [on('dante', 10.3, 1.2, -238, face(0.7, 0.4), 'embrace'), on('virgil', 11, 1.2, -237.6, face(-0.7, -0.4), 'embrace')] }),
  { dur: 6, cue: [5, 5.99], from: v(0, 2.8, -225), to: v(-1.4, 2.4, -224), look: v(-8, 0.4, -219.8), fov: 34, line: say('dante', 8, 58, 59, 'A little after that, I saw such havoc Made of him by the people of the mire,') },
];

const hymn: Shot[] = [
  { dur: 5.5, from: v(118.6, 7, -161.6), to: v(119, 6.6, -160.8), look: v(122.4, 5, -156), fov: 36, line: say('virgil', 7, 125, 125, 'This hymn do they keep gurgling in their throats,') },
  ...over(say('dante', 7, 129, 129, 'With eyes turned unto those who gorge the mire;'),
    { ...looks('dante', v(120.6, 4.4, -159.6), face(1.8, 2.8), v(122.6, 5.4, -156), 30, 3), cue: [1, 1.5] },
    { dur: 3, cue: [1.5, 1.99], from: v(126.4, 5.1, -160.6), to: v(126, 5.5, -160.2), look: v(121.6, 5, -157.4), fov: 38, cast: [on('dante', 120.6, 4.4, -159.6, face(1.8, 2.8)), on('virgil', 119.8, 4.4, -158, face(2.8, 1.4))] }),
];
const kings: Shot[] = [
  { dur: 6, from: v(-1.8, 29.6, -95.4), to: v(-2.6, 29.6, -96.2), look: v(-6, 28.8, -101), fov: 38, line: say('virgil', 8, 49, 50, 'How many are esteemed great kings up there, Who here shall be like unto swine in mire,') },
  { dur: 4.6, from: v(-2.6, 32, -91), to: v(-2, 33.4, -88), look: v(-9, 26, -112), fov: 46, line: say('virgil', 8, 51, 51, 'Leaving behind them horrible dispraises!') },
];

/** Dante before the gate, and where the Furies stand. */
const DF = v(-90.4, 3, -263.4), THREE = v(-84, 25, -321);
const furies: Shot[] = [
  { dur: 6.4, cue: [0, 0.99], from: v(-84, 5, -300), to: v(-84, 5.4, -304), look: v(-84, 12, -322), lookTo: v(-84, 25, -321), fov: 50, line: say('dante', 9, 37, 38, 'in a moment saw I swift uprisen The three infernal Furies stained with blood,') },
  { dur: 5, cue: [1, 1.99], from: v(-87.6, 20, -310.6), to: v(-86.8, 21, -311.4), look: v(-84, 24.8, -320.5), fov: 38, line: say('the Furies', 9, 52, 52, 'Medusa come, so we to stone will change him!') },
  ...over(say('virgil', 9, 55, 55, 'Turn thyself round, and keep thine eyes close shut,'),
    { ...looks('dante', DF, NORTH, THREE, 28, 2.6, { ...CITY, h: 0.36, push: 0.14 }), cue: [2, 2.4] },
    { dur: 3.4, cue: [2.4, 2.99], from: v(-97, 5.4, -254.6), to: v(-96.4, 5.2, -255.4), look: v(-89, 5, -272), fov: 42, cast: [{ ...on('dante', DF.x, DF.y, DF.z, NORTH), eyes: THREE }, on('virgil', -92, 3, -262, face(1.6, -1.4), 'reach')] }),
  ...over(say('virgil', 9, 56, 57, 'For if the Gorgon appear, and thou shouldst see it, No more returning upward would there be.'),
    { ...looks('virgil', v(-92, 3, -262), face(1.6, -1.4), head(DF), 30, 3.4, { ...CITY, power: 45 }), cue: [3, 3.5] },
    { ...looks('dante', DF, NORTH, THREE, -26, 3, { ...CITY, h: 0.38, power: 45 }), cue: [3.5, 3.99] }),
];

const pair = [on('dante', -91.2, 3, -261, SOUTH), on('virgil', -91.3, 3, -261.8, SOUTH, 'embrace')];
const GATE = v(-84, 9, -322), ASH = 0xffe9c0;
const messenger: Shot[] = [
  { dur: 6, from: v(-94.4, 5.2, -265.4), to: v(-93.8, 5, -264.8), look: v(-91.2, 4.1, -260.6), fov: 38, cast: pair, line: say('dante', 9, 58, 59, 'he turned me round Himself, and trusted not unto my hands'), film: { beats: [{ at: 0.62, shake: 0.7, secs: 2.6, sound: [{ name: 'thunder', p: v(-122, 2, -190), db: -4, rate: 0.6 }] }] } },
  // The noise of him comes first, and both shores shake. A long way off there is one light that is not fire.
  { dur: 8.5, from: v(-101, 4.4, -286), to: v(-103.5, 3.2, -276), look: v(-123.4, 4.5, -212), fov: 25, line: say('dante', 9, 64, 66, 'And now there came across the turbid waves The clangour of a sound with terror fraught, Because of which both of the margins trembled;'), film: { path: 'line', hand: 1.8, beats: [
    { at: 0, shake: 1.1, secs: 5, sound: [{ name: 'thunder', p: v(-122, 2, -205), db: 2, rate: 0.5 }, { name: 'g_inhale', p: v(-122, 2, -205), db: 2, rate: 0.5 }] },
    { at: 0.16, burst: [{ p: v(-116, 0.2, -236), what: 'spray', size: 5, n: 60, wide: 34, deep: 5, up: true }] },
    { at: 0.36, shake: 1.5, secs: 4, burst: [{ p: v(-113, 0.2, -250), what: 'spray', size: 6, n: 70, wide: 34, deep: 5, up: true }, { p: v(-112, 1, -252), what: 'dust', size: 12, n: 18, wide: 30, deep: 6 }], sound: { name: 'thunder', p: v(-113, 2, -250), db: 2, rate: 0.7 } },
    { at: 0.56, burst: [{ p: v(-108, 0.2, -266), what: 'spray', size: 7, n: 80, wide: 30, deep: 4, up: true }], sound: { name: 'thunder', p: v(-108, 2, -266), db: 4, rate: 0.8 } },
  ] } },
  // Everything in the marsh runs, and runs at us; and one man walks.
  { dur: 10, from: v(-110.6, 1.15, -262), to: v(-109.4, 1.3, -260.5), look: v(-119, 1.3, -236), lookTo: v(-114.6, 1.4, -246), fov: 32, line: say('dante', 9, 79, 81, 'More than a thousand ruined souls I saw, Thus fleeing from before one who on foot Was passing o’er the Styx with soles unwet.'), film: { path: 'line', hand: 1.2, focus: v(-116, 1.8, -242) } },
  { dur: 6, from: v(-112.4, 0.5, -261.6), to: v(-110.3, 0.55, -266), look: v(-110.6, 0.25, -257.4), lookTo: v(-107.7, 0.25, -263.4), fov: 34, film: { path: 'line', hand: 0.5 } },
  // On the bridge the fallen come at him. He does not see them. He minds the smell.
  { dur: 11.4, from: v(-84.1, 3.9, -267.6), to: v(-84.0, 3.85, -283.6), look: v(-84.8, 4.15, -260.4), lookTo: v(-84.8, 4.15, -276.4), fov: 48, line: say('dante', 9, 82, 84, 'From off his face he fanned that unctuous air, Waving his left hand oft in front of him, And only with that anguish seemed he weary.'), film: { path: 'line', hand: 0.8, exact: true, soft: 0, focus: v(-84.9, 4.8, -268), beats: [
    { at: 0.13, slow: [0.45, 0.8] }, { at: 0.47, slow: [0.22, 1.5], sound: { name: 'g_inhale', p: v(-86, 4, -270), db: -2, rate: 0.7 } }, { at: 0.8, slow: [0.35, 0.9] },
  ] } },
  { dur: 6.6, from: v(-93.6, 4.4, -261.9), to: v(-93.8, 4.35, -262), look: v(-90.9, 3.75, -269), fov: 40, cast: [on('dante', -92.2, 3, -265.6, face(1, 0.55), 'kneel'), on('virgil', -95, 3, -268.4, face(1, -0.2))], line: say('dante', 9, 88, 88, 'Ah! how disdainful he appeared to me!'), film: { hand: 0.6, soft: 0.25, focus: 'dante' } },
];
/** Where he stands before the gate, and where the tip of the rod comes to rest. */
export const DOORSTEP = v(-84, 3, -322.35), TOUCH = v(-84, 4.64, -324.4);
/** The shot in which the gate goes, and how many seconds into it. */
export const BLAST = { shot: 2, at: 2.1 };
const opened: Shot[] = [
  { dur: 10.6, from: v(-80.6, 3.7, -299.5), to: v(-82.7, 3.8, -308), look: v(-84.6, 6.2, -322), lookTo: v(-84.4, 7.4, -324), fov: 60, line: say('dante', 9, 85, 85, 'Well I perceived one sent from Heaven was he,'), film: { path: 'line', hand: 0.7, exact: true, beats: [{ at: 0.02, sound: { name: 'g_inhale', p: GATE, db: -4, rate: 0.5 } }] } },
  // The tip of the rod comes to rest on the iron. Then nothing at all, for as long as it takes to think that nothing will happen.
  { dur: 6.2, from: v(-82.1, 4.95, -322.3), to: v(-82.5, 4.9, -322.6), look: v(-83.9, 4.45, -323.7), lookTo: v(-83.95, 4.5, -324), fov: 46, line: say('dante', 9, 89, 90, 'He reached the gate, and with a little rod He opened it, for there was no resistance.'), film: { path: 'line', hand: 0.25, exact: true, focus: TOUCH, beats: [{ at: 0.64, sound: { name: 'clang', p: TOUCH, db: -16, rate: 2.1 } }, { at: 0.655, glow: { p: v(-84, 4.64, -324), colour: 0xffe6b0, power: 40, radius: 6, secs: 1.8 } }] } },
  { dur: 9.6, from: v(-83.6, 3.35, -314.6), to: v(-83, 3.8, -302.5), look: v(-84, 5.0, -322), lookTo: v(-84, 7.2, -322), fov: 64, film: { path: 'line', hand: 0.6, exact: true, focus: v(-84, 6, -321), beats: [
    { at: 0.01, sound: { name: 'g_inhale', p: GATE, db: 2, rate: 0.55 } },
    { at: BLAST.at / 9.6, shake: 3, secs: 3.4, slow: [0.13, 2.1], glow: [{ p: v(-84, 9, -323), colour: 0xfff0d0, power: 1500, radius: 90, secs: 1.1 }, { p: v(-84, 8, -329), colour: 0xffb060, power: 1200, radius: 60, secs: 3.5 }],
      burst: [{ p: v(-84, 9, -324), what: 'flash', size: 16, n: 3 }, { p: v(-84, 10, -324), what: 'embers', size: 26, n: 420, wide: 9, deep: 2, tint: ASH }, { p: v(-84, 8, -324), what: 'sparks', size: 18, n: 160, wide: 8, deep: 1 }],
      sound: [{ name: 'g_slam', p: GATE, db: 9, rate: 0.7 }, { name: 'thunder', p: GATE, db: 8, rate: 0.8 }, { name: 'g_steel', p: GATE, db: 5, rate: 0.35 }, { name: 'boulder', p: GATE, db: 5, after: 0.5 }] },
    { at: 0.24, fire: [{ p: v(-90.5, 3, -319.5), size: 0.9, n: 9, wide: 3, deep: 1.4, secs: 60 }, { p: v(-77.2, 3, -318.6), size: 1.1, n: 10, wide: 3, deep: 1.6, secs: 60 }, { p: v(-88.6, 3, -315), size: 0.5, n: 5, wide: 1.4, deep: 1, secs: 50 }, { p: v(-79.3, 3, -313.6), size: 0.5, n: 5, wide: 1.4, deep: 1, secs: 50 }], burst: [{ p: v(-90, 5, -321), what: 'smoke', size: 11, n: 20, wide: 5, deep: 3 }, { p: v(-78, 5, -321), what: 'smoke', size: 11, n: 20, wide: 5, deep: 3 }, { p: v(-84, 4, -323), what: 'dust', size: 13, n: 40, wide: 12, deep: 2 }, { p: v(-84, 23, -321), what: 'embers', size: 20, n: 260, wide: 50, deep: 2, tint: ASH }, { p: v(-84, 33, -321), what: 'embers', size: 20, n: 200, wide: 80, deep: 2, tint: ASH }] },
    { at: 0.44, shake: 1.4, secs: 2.4, burst: { p: v(-84, 3.4, -316), what: 'dust', size: 9, n: 26, wide: 26, deep: 9 }, sound: [{ name: 'boulder', p: GATE, db: 6 }, { name: 'g_steel', p: v(-88, 3, -316), db: 0, rate: 0.6, after: 0.3 }, { name: 'clang', p: v(-80, 3, -314), db: 2, rate: 0.5, after: 0.7 }] },
    { at: 0.69, sound: [{ name: 'clang', p: v(-89, 3, -312), db: -4, rate: 0.7 }, { name: 'clang', p: v(-78, 3, -311), db: -8, rate: 0.9, after: 0.6 }] },
  ] } },
  // From across the moat, the same moment: it goes out through the whole length of the wall, and everyone who stood on it is light and then is not.
  { dur: 4.8, from: v(-93, 6.5, -262), to: v(-92.4, 7.5, -264.5), look: v(-82, 17, -322), lookTo: v(-83, 20, -322), fov: 68, film: { path: 'line', hand: 1, exact: true, soft: 0, beats: [
    { at: 0.045, shake: 2.2, secs: 4, slow: [0.45, 1.6], glow: { p: v(-84, 12, -318), colour: 0xfff0d0, power: 3000, radius: 160, secs: 1.8 }, burst: [{ p: v(-84, 9, -323), what: 'embers', size: 26, n: 260, wide: 10, deep: 2, tint: ASH }, { p: v(-84, 5, -320), what: 'dust', size: 14, n: 24, wide: 14, deep: 3 }], sound: [{ name: 'thunder', p: GATE, db: 8, rate: 0.6 }, { name: 'g_slam', p: GATE, db: 6, rate: 0.5 }] },
    { at: 0.2, burst: [{ p: v(-60, 33, -320), what: 'embers', size: 20, n: 160, wide: 60, deep: 2, tint: ASH }, { p: v(-108, 33, -320), what: 'embers', size: 20, n: 160, wide: 60, deep: 2, tint: ASH }] }, { at: 0.42, shake: 0.9, secs: 3, sound: { name: 'boulder', p: GATE, db: 6, rate: 0.7 } },
  ] } },
  // The same moment from within: all of it goes round him, and his hand has not moved.
  { dur: 7, from: v(-82.7, 4.0, -331.6), to: v(-83, 4.2, -330.4), look: v(-84, 5.2, -322), fov: 58, film: { path: 'line', hand: 0.9, exact: true, focus: v(-84, 5.4, -322.4), beats: [{ at: 0, shake: 1.6, secs: 2.5, glow: { p: v(-84, 7, -317), colour: 0xfff0d0, power: 500, radius: 60, secs: 2.6 }, burst: [{ p: v(-84, 5, -326), what: 'embers', size: 10, n: 160, wide: 8, deep: 5, tint: ASH }], sound: [{ name: 'boulder', p: GATE, db: 2 }, { name: 'thunder', p: GATE, db: 0, rate: 0.5 }] }] } },
  // It is quite still before he speaks, and he does not raise his voice.
  { dur: 7, from: v(-85.7, 3.7, -328.4), to: v(-85.3, 3.8, -327.6), look: v(-83.9, 4.6, -322.3), fov: 44, line: say('the messenger', 9, 91, 91, 'O banished out of Heaven, people despised!'), film: { hand: 0.3, exact: true, focus: v(-84, 5.4, -322.4), beats: [{ at: 0.05, burst: { p: v(-84, 12, -318), what: 'embers', size: 14, n: 120, wide: 24, deep: 10, tint: 0xb9ad9a } }] } },
  { dur: 15.6, from: v(-84.5, 3.9, -312.6), to: v(-84.35, 4.1, -315), look: v(-84, 5.6, -323), fov: 52, line: say('the messenger', 9, 93, 96, 'Whence is this arrogance within you couched? Wherefore recalcitrate against that will, From which the end can never be cut off, And which has many times increased your pain?'), film: { path: 'line', hand: 0.3, exact: true, soft: 0.4, focus: v(-84, 5.4, -322.4) } },
  // And he goes, past the two of them, with other things to see to.
  { dur: 7, from: v(-87.9, 4.6, -300.2), to: v(-88, 4.6, -300), look: v(-86.4, 4.45, -307), fov: 42, cast: [on('dante', -87.6, 3, -302.7, face(1, 0.5)), on('virgil', -90.2, 3, -305.4, face(1, -0.4))], line: say('dante', 9, 100, 101, 'Then he returned along the miry road, And spake no word to us,'), film: { hand: 0.6, soft: 0.25, focus: 'dante' } },
  { dur: 7, from: v(-87.6, 5.2, -290), to: v(-86.9, 5, -293), look: v(-84.4, 7, -320), fov: 46, cast: [on('dante', -85.4, 3, -299, NORTH, 'stand', v(-84.9, 3, -305)), on('virgil', -83.6, 3, -299.8, NORTH, 'stand', v(-83.2, 3, -305.8))], line: say('dante', 9, 104, 105, 'And we our feet directed tow’rds the city, After those holy words all confident.') },
];
/** The two of them, on the bridge, while he speaks to the city: his light on their faces. */
const BD = v(-87.6, 3, -302.7), BV = v(-90.2, 3, -305.4), HE = v(-84, 4.9, -322), GOLD = { colour: 0xffe9c0, power: 7 };
const judged = cutIn(opened, {
  5: { own: { dur: 5 } },
  6: { own: { dur: 4.6 }, then: [
    looks('dante', BD, NORTH, HE, -28, 3, { ...GOLD, h: 0.36 }),
    { dur: 3.4, from: v(-81.4, 4, -327.4), to: v(-81.7, 4, -326.8), look: v(-84, 4.75, -322.3), fov: 30, film: { hand: 0.3, exact: true, focus: v(-84, 4.8, -322.4) } },
    looks('virgil', BV, NORTH, HE, -30, 2.8, GOLD)] },
});
const WRATH = 'Ascend, "The Spiritual Harm of Wrath" (public preview): https://www.theascent.io/p/the-spiritual-harm-of-wrath';
const HERESY = 'Ascend, "The Spiritual Harm of Heresy" (public preview): https://www.theascent.io/p/the-spiritual-harm-of-heresy';
const scenes: Scene[] = [
  { id: 'styx.fen', canto: '7.106–116', teach: { point: 'These are the wrathful: anger kept until it ate everything, themselves first.', source: `Inferno 7.109–116; ${WRATH}` }, shots: fen },
  { id: 'styx.sullen', canto: '7.118–126', teach: { point: 'Sullenness is the same fault turned inward. The sun shone on them and they would not have it.', source: 'Inferno 7.118–126, and the text of the lines themselves' }, shots: sullen },
  { id: 'styx.phlegyas', canto: '8.4–20', teach: { point: 'The guard of this circle is anger that has been cheated of its prey. He may carry Dante, but not keep him.', source: 'Inferno 8.1–24' }, shots: phlegyas },
  { id: 'styx.argenti', canto: '8.31–59', teach: { point: 'Dante has wept for the damned until now, and here Virgil embraces him for his anger. There is an anger that sees evil and calls it so.', source: `Inferno 8.31–60. That anger is a good and wrath its excess: ${WRATH}` }, shots: down(MID, argenti) },
  { id: 'styx.hymn', canto: '7.125–129', teach: { point: 'Whoever swallows grief for a lifetime ends with no words left for it.', source: 'Inferno 7.121–126' }, shots: hymn },
  { id: 'styx.kings', canto: '8.49–51', teach: { point: 'Rank does not come down here. Only what a man was.', source: 'Inferno 8.46–51' }, shots: kings },
  { id: 'styx.refused', canto: '8.67–130', teach: { point: 'Reason has opened every door so far. This one is shut in its face.', source: `Inferno 8.82–130; ${HERESY}` }, shots: refused },
  { id: 'styx.furies', canto: '9.37–57', teach: { point: 'Some things are not beaten by looking harder at them. Turning away is the brave act.', source: 'Inferno 9.34–63' }, shots: down(SEA, furies, SHIFT) },
  { id: 'styx.messenger', canto: '9.58–87', teach: { point: 'He is not fighting them. Evil is a lack, as the dark is a lack of light, and no candle has to fight the dark.', source: `Inferno 9.64–88; ${HERESY}` }, shots: down(SEA, messenger, SHIFT) },
  { id: 'styx.opened', canto: '9.89–105', teach: { point: 'Reason could not open this gate, and Virgil had tried. Grace does it with one touch, and does not stay to be thanked.', source: `Inferno 8.115–120 and 9.89–105; ${HERESY}` }, shots: down(SEA, judged, SHIFT) },
];
export default scenes;
