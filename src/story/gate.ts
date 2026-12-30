import type { Act, Cast, Line, Scene, Shot } from './types.ts';
import { STOPS } from '../levels/gate/barge.ts';
import { v } from '../sim/math.ts';
import { face, over } from './frame.ts';

/** Canto III, in the poem's order except where the player's own act stands between two lines. */
const L = (who: string, a: number, b: number, text: string, plain: string): Line => ({ who, text, ref: [3, a, b], plain });
const LUKEWARM = 'https://www.theascent.io/p/the-spiritual-harm-of-being-lukewarm (free preview)';
const N = 0, S = Math.PI, W = Math.PI / 2, E = -W, D = 'Dante', V = 'Virgil', G = 'The Gate', C = 'Charon';
const son = (x: number, y: number, z: number, yaw = N, o: Partial<Cast> = {}): Cast => ({ who: 'dante', p: v(x, y, z), yaw, ...o }), sage = (x: number, y: number, z: number, yaw = N, o: Partial<Cast> = {}): Cast => ({ who: 'virgil', p: v(x, y, z), yaw, ...o });
const go = (at: number, by: number, x: number, y: number, z: number, yaw?: number): Act => ({ at, by, to: v(x, y, z), yaw });
const steps = (y: number, z: number, x: number, ...at: number[]) => at.map(t => ({ at: t, sound: { name: 'step_rock', p: v(x, y, z), db: 1 } }));

/** A point on a line of the writing: `i` from 1, `x` from -1 at its left end to 1 at its right. */
const word = (i: number, x: number) => v(x * 20, 57.9 - (i - 1) * 2.38, 4);
/** What a man sees who reads the lines `a` to `b`: his eyes go along each and drop back to the next. */
const reads = (a: number, b: number, till = 0.92): Act[] => { const n = b - a + 1; return Array.from({ length: n * 4 }, (_, k) => ({ at: till * k / (n * 4), eyes: word(a + Math.floor(k / 4), -0.75 + (k % 4) * 0.5) })); };
const ember = (at: number, power: number, secs = 7) => ({ at, glow: { p: v(-0.9, 2.5, 32.7), colour: 0xff6a2c, power, radius: 9, secs } });
/** Which lines are read aloud in which shot, for the letters, which are dark until they are spoken (props/gate/portal.ts); and the shot in which they go out again. */
export const READ: Record<number, [number, number]> = { 1: [1, 1], 2: [2, 3], 3: [4, 5], 4: [6, 6], 5: [7, 8], 6: [9, 9] }, UNREAD = 13;
/** The cold light of the plain on a face that has its back to it. */
const pale = (x: number, y: number, z: number, power = 8) => ({ at: 0, glow: { p: v(x, y, z), colour: 0xb9cbe0, power, radius: 7, secs: 40 } });
/** Their faces before the Gate: where he reads it, where he has stepped back, and the poet beside him and come close. */
const D1 = v(-0.7, 1.62, 34), D2 = v(-0.7, 1.62, 34.7), V1 = v(0.8, 1.62, 32.8);
const reader = (o: Partial<Cast> = {}) => son(-0.7, 0, 34, N, { eyes: word(9, 0), ...o }), back = (o: Partial<Cast> = {}) => son(-0.7, 0, 34.7, -0.7, { eyes: 'virgil', ...o });
// Every picture says by `cue` which line is being read, for the letters light as they are heard (portal.ts).
const inscription: Shot[] = [
  { dur: 4.4, from: v(2.6, 0.7, 40.8), to: v(2.2, 0.75, 40.4), look: v(-1, 3.4, 20), lookTo: v(-0.4, 14, 4), fov: 56, cue: [0, 0.99], cast: [son(-0.7, 0, 36.6, N, { to: v(-0.7, 0, 34), eyes: v(0, 50, 4) }), sage(0.9, 0, 35.4, N, { to: v(0.8, 0, 32.8) })], film: { focus: v(0, 30, 4), soft: 0, beats: steps(0, 36, -0.5, 0.14, 0.36, 0.58, 0.8) } },
  ...over(L(G, 1, 1, 'Through me the way is to the city dolent;', 'Through me the way into the city of grief.'),
    { dur: 3.6, from: v(-17, 56.6, 16), to: v(3, 56.6, 16), look: v(-13, 56.4, 4), lookTo: v(7, 56.4, 4), fov: 42, cue: [1, 1.9], film: { soft: 0 } },
    { dur: 2.6, ...face(D1, 168, { h: 0.3, fov: 20, up: -0.2 }), cue: [1.9, 1.99], cast: [reader({ eyes: word(1, -0.4), then: [{ at: 0.4, eyes: word(1, 0.4) }] })], film: { focus: 'dante', beats: [ember(0, 8, 12)] } }),
  // He reads as people read who have not read for long: with his whole head.
  ...over(L(G, 2, 3, 'Through me the way is to eternal dole;\nThrough me the way among the people lost.', 'Through me the way into eternal pain.\nThrough me the way among the lost.'),
    { dur: 4.6, from: v(12, 53.4, 17), to: v(-7, 53.4, 17), look: v(9, 54, 4), lookTo: v(-7, 54, 4), fov: 42, cue: [2, 2.8], film: { soft: 0 } },
    { dur: 3.6, ...face(D1, 206, { h: 0.27, fov: 20, up: -0.3 }), cue: [2.8, 2.99], cast: [reader({ eyes: word(3, -0.75), then: reads(3, 3) }), sage(0.8, 0, 32.8, N, { eyes: word(2, 0) })], film: { focus: 'dante', beats: [ember(0, 9, 12)] } }),
  ...over(L(G, 4, 5, 'Justice incited my sublime Creator;\nCreated me divine Omnipotence,', 'Justice moved my high maker. Divine power made me,'),
    { dur: 5, from: v(16, 48, 15), to: v(-4, 48.2, 15), look: v(11, 49.6, 4), lookTo: v(-7, 48.8, 4), fov: 42, cue: [3, 3.85], film: { soft: 0 } },
    // The poet has walked under these words before.
    { dur: 3, ...face(V1, 152, { h: 0.29, fov: 20, up: -0.2 }), cue: [3.85, 3.99], cast: [sage(0.8, 0, 32.8, N, { eyes: word(5, 0), then: [{ at: 0.6, eyes: 'dante' }] }), reader()], film: { focus: 'virgil', beats: [ember(0, 10, 12)] } }),
  // On that last word he flinches, as he has at nothing yet.
  ...over(L(G, 6, 6, 'The highest Wisdom and the primal Love.', 'and the highest wisdom, and the first love.'),
    { dur: 3.4, from: v(-3, 45.3, 11.5), to: v(8, 45.3, 11.5), look: v(0, 45.8, 4), lookTo: v(11, 45.8, 4), fov: 40, cue: [4, 4.85], film: { soft: 0 } },
    { dur: 3.4, ...face(D1, 156, { h: 0.35, fov: 18, push: 0.1 }), cue: [4.85, 4.99], cast: [reader({ eyes: word(6, 0.75), then: [{ at: 0.4, eyes: v(-1.2, 0.2, 32.6), hand: v(-0.72, 1.28, 33.72) }] })], film: { focus: 'dante', beats: [ember(0, 7), ember(0.35, 15, 5)] } }),
  ...over(L(G, 7, 8, 'Before me there were no created things,\nOnly eterne, and I eternal last.', 'Before me nothing was made that is not eternal, and I last for ever.'),
    { dur: 5, from: v(-15, 38.5, 14), to: v(2, 39.5, 15), look: v(-9, 43.6, 4), lookTo: v(4, 42.6, 4), fov: 46, cue: [5, 5.85], film: { soft: 0 } },
    // What reads it, seen from where it is written.
    { dur: 3.6, from: v(2.4, 40, 9), to: v(1.6, 38, 10), look: v(-0.1, 0.6, 33.4), fov: 13, cue: [5.85, 5.99], cast: [reader(), sage(0.8, 0, 32.8, N, { eyes: word(8, 0) })], film: { soft: 0 } }),
  ...over(L(G, 9, 9, 'All hope abandon, ye who enter in!', 'Leave behind all hope, you who enter.'),
    { dur: 4.4, from: v(-1.5, 0.9, 38.8), to: v(-1.2, 0.8, 37.6), look: v(-0.2, 26, 4), lookTo: v(0, 32, 4), fov: 58, cue: [6, 6.85], cast: [reader(), sage(0.8, 0, 32.8, N, { eyes: word(9, 0) })], film: { soft: 0 } },
    { dur: 3.4, ...face(D1, 176, { h: 0.38, fov: 17, up: -0.15, push: 0.12 }), cue: [6.85, 6.99], cast: [reader()], film: { focus: 'dante', beats: [ember(0, 12, 12)] } }),
  { dur: 2.2, from: v(-2.6, 0.42, 33.5), to: v(-2.55, 0.42, 33.7), look: v(-0.65, 0.34, 34.5), fov: 28, cue: [7, 7.99], cast: [reader({ then: [go(0.3, 0.62, -0.7, 0, 34.7, N)] })], film: { exact: true, focus: v(-0.7, 0.2, 34.4), beats: [pale(-2.4, 2, 33.2), ...steps(0, 34.6, -0.7, 0.42, 0.56)] } },
  { dur: 3.6, ...face(D2, 116, { h: 0.31, fov: 19 }), cue: [8, 8.99], cast: [back({ eyes: word(9, 0), then: [{ at: 0.2, eyes: 'virgil' }] }), sage(0.8, 0, 32.8, 2.4, { eyes: 'dante' })], line: L(D, 12, 12, 'Their sense is, Master, hard to me!', 'Master, what they say is hard for me.'), film: { focus: 'dante', beats: [pale(0.6, 2.1, 33.9)] } },
  ...over(L(V, 14, 15, 'Here all suspicion needs must be abandoned,\nAll cowardice must needs be here extinct.', 'Here you must leave all doubt behind.\nHere all cowardice must die.'),
    { dur: 3.8, ...face(V1, -12, { h: 0.32, fov: 19 }), cue: [9, 9.7], cast: [back(), sage(0.8, 0, 32.8, 2.4, { eyes: 'dante' })], film: { focus: 'virgil', beats: [pale(0, 2.2, 35, 4)] } },
    { dur: 3, ...face(D2, 122, { h: 0.34, fov: 18, push: 0.1 }), cue: [9.7, 9.99], cast: [back({ then: [{ at: 0.6, eyes: v(-0.5, 1.15, 33) }] })], film: { focus: 'dante', beats: [pale(0.6, 2.1, 33.9)] } }),
  // The first time that they touch by Virgil's will and not by need.
  ...over(L(D, 19, 20, 'And after he had laid his hand on mine\nWith joyful mien, whence I was comforted,', 'He laid his hand on mine, with a glad face that gave me courage,'),
    { dur: 2.8, from: v(2.3, 1.5, 36), to: v(2.1, 1.5, 35.9), look: v(-0.2, 1.3, 34.1), fov: 32, cue: [10, 10.99], cast: [back({ eyes: v(-1.2, 0.2, 33.6), hand: v(-0.52, 1.08, 34.36) }), sage(0.8, 0, 32.8, 2.4, { eyes: 'dante', then: [go(0, 0.62, -0.1, 0, 33.95, 2.5), { at: 0.66, hand: v(-0.5, 1.13, 34.33) }] })], film: { focus: 'virgil' } },
    { dur: 2.2, from: v(-1.95, 1.3, 33.75), to: v(-1.85, 1.28, 33.8), look: v(-0.45, 1.05, 34.32), fov: 17, cue: [11, 11.4], cast: [back({ eyes: v(-0.5, 1.05, 34.3), hand: v(-0.52, 1.08, 34.36) }), sage(-0.1, 0, 33.95, 2.5, { eyes: 'dante', hand: v(-0.5, 1.13, 34.33) })], film: { cut: 'cut', exact: true, focus: v(-0.5, 1.1, 34.33) } },
    { dur: 3.2, ...face(D2, 118, { h: 0.33, fov: 18, push: 0.08 }), cue: [11.4, 11.99], cast: [back({ eyes: v(-0.5, 1.05, 34.3), hand: v(-0.52, 1.08, 34.36), then: [{ at: 0.12, eyes: 'virgil' }] }), sage(-0.1, 0, 33.95, 2.5, { eyes: 'dante', hand: v(-0.5, 1.13, 34.33) })], film: { focus: 'dante', beats: [pale(0.6, 2.1, 33.9)] } }),
  ...over(L(D, 21, 21, 'He led me in among the secret things.', 'and led me in among the hidden things.'),
    { dur: 3.6, from: v(0.3, 1.5, 37.8), to: v(0.25, 1.9, 39.4), look: v(-0.1, 1.9, 26), lookTo: v(0, 5.5, 4), fov: 46, cue: [12, 12.99], cast: [son(-0.7, 0, 34.7, N, { then: [go(0.06, 1, -0.7, 0, 30, N)] }), sage(0.3, 0, 33.6, N, { then: [go(0, 1, 0.6, 0, 28, N)] })], film: { cut: 'cut', soft: 0, beats: steps(0, 32, 0, 0.14, 0.32, 0.5, 0.68, 0.86) } },
    // Nobody is reading it now.
    { dur: 3.4, from: v(0.25, 1.9, 39.4), to: v(0.2, 2.2, 40.4), look: v(0, 28, 4), lookTo: v(0, 30, 4), fov: 56, cue: [13, 13.99], cast: [son(-0.7, 0, 30, N, { to: v(-0.7, 0, 25) }), sage(0.6, 0, 28, N, { to: v(0.6, 0, 23) })], film: { cut: 'cut', soft: 0, beats: [{ at: 0.1, sound: { name: 'gust', p: v(0, 40, 8), db: 2, rate: 0.5 } }] } }),
];

/** The ledge over the ring. In which shots the banner passes on its line, and one tall thing that runs with its wings folded round it like a coat. */
const y0 = -46;
export const BANNER = 7, FOLDED = 4;
const cry = (at: number, name: string, x: number, db: number, rate = 1) => ({ at, sound: { name, p: v(x, -48, -112), db, rate } });
const D3 = v(0, y0 + 1.62, -90), D4 = v(7.6, y0 + 1.62, -91.6), V3 = v(1.4, y0 + 1.62, -90.8), V4 = v(6.85, y0 + 1.62, -91.3), hears = (o: Partial<Cast> = {}) => son(0, y0, -90, -0.3, o);
const neutrals: Shot[] = [
  // Black. All of it is heard before any of it is seen.
  ...over(L(D, 22, 24, 'There sighs, complaints, and ululations loud\nResounded through the air without a star,\nWhence I, at the beginning, wept thereat.', 'There sighs, and weeping, and loud screams rang through the air without a star, and at first it made me weep.'),
    { dur: 4.4, from: v(0.9, y0 + 1.3, -92.6), to: v(0.8, y0 + 1.3, -92.4), look: v(-0.02, y0 + 1.16, -90), fov: 26, cue: [0, 0.6], cast: [hears({ pose: 'weep' })], film: { cut: 'dip', focus: 'dante', black: [0.55, 0.85], beats: [pale(1.4, -44.1, -91.9), cry(0.02, 'moan', -14, 3), cry(0.15, 'wail', 12, 3), cry(0.32, 'wail', -6, 5, 0.8), cry(0.48, 'moan', 20, 5, 1.2), cry(0.66, 'wail', 2, 7), cry(0.8, 'gust', 0, 5)] } },
    { dur: 3.6, from: v(-34, -47.4, -101), to: v(-24, -47.2, -101), look: v(-14, -49.6, -111), lookTo: v(-4, -49.6, -112), fov: 34, cue: [1, 1.9] },
    { dur: 3, ...face(D3, 152, { h: 0.31, fov: 19, push: 0.1 }), cue: [2, 2.4], cast: [hears({ pose: 'weep', then: [{ at: 0.1, pose: 'stand', eyes: v(-4, -50, -108) }] })], film: { focus: 'dante', beats: [pale(1.5, -44.1, -91.6)] } }),
  ...over(L(D, 32, 33, 'Master, what is this which now I hear?\nWhat folk is this, which seems by pain so vanquished?', 'Master, what am I hearing? Who are these people, so beaten down by pain?'),
    { dur: 3.2, ...face(D3, 146, { h: 0.32, fov: 19 }), cue: [2.4, 2.8], cast: [hears({ eyes: v(-4, -50, -108), then: [{ at: 0.3, eyes: 'virgil', yaw: E + 0.5 }] }), sage(1.4, y0, -90.8, 0.5, { eyes: v(4, -44, -80) })], film: { focus: 'dante', beats: [pale(1.5, -44.1, -91.6)] } },
    // He doesn't look at them.
    { dur: 3, ...face(V3, -128, { h: 0.31, fov: 19 }), cue: [2.8, 2.99], cast: [sage(1.4, y0, -90.8, 0.5, { eyes: v(4, -44.4, -84) }), son(0, y0, -90, E + 0.5, { eyes: 'virgil' })], film: { focus: 'virgil', beats: [pale(-0.6, -43.9, -92.2, 5)] } }),
  ...over(L(V, 34, 36, 'This miserable mode\nMaintain the melancholy souls of those\nWho lived withouten infamy or praise.', 'These are the sad souls who lived without disgrace and without praise.'),
    { dur: 3, ...face(V3, -110, { h: 0.33, fov: 18, x: 0.1 }), cue: [3, 3.99], cast: [sage(1.4, y0, -90.8, 0.5, { eyes: v(4, -44.4, -84), then: [{ at: 0.4, eyes: 'dante' }] }), son(0, y0, -90, E + 0.5, { eyes: 'virgil' })], film: { focus: 'virgil', beats: [pale(-0.6, -43.9, -92.2, 5)] } },
    { dur: 4, from: v(4, -48.6, -101.4), to: v(8, -48.4, -101.4), look: v(20, -48, -113), lookTo: v(25, -47.6, -113), fov: 40, cue: [4, 4.8], film: { soft: 0.3 } }),
  ...over(L(D, 52, 54, 'And I, who looked again, beheld a banner,\nWhich, whirling round, ran on so rapidly,\nThat of all pause it seemed to me indignant;', 'I looked, and saw a banner that ran in circles, so fast that it seemed unable to rest.'),
    { dur: 2.6, ...face(D3, 168, { h: 0.31, fov: 19, x: -0.15 }), cue: [6, 6.5], cast: [hears({ eyes: 'virgil', then: [{ at: 0.25, eyes: v(-30, -47, -112) }] })], film: { focus: 'dante', beats: [pale(0.6, -44, -92)] } },
    { dur: 5.4, from: v(-12, -45, -95), to: v(-8, -44.4, -94), look: v(-36, -47.6, -112), lookTo: v(-2, -47.6, -112), fov: 54, cue: [7, 7.99], film: { soft: 0 } }),
  // He takes a step to see better, and another. His feet are in time with theirs.
  { dur: 3, from: v(-0.7, -45.7, -89.2), to: v(1, -45.7, -89.2), look: v(-0.6, -45.62, -92), lookTo: v(1.4, -45.62, -92), fov: 32, cue: [8, 8.99], cast: [son(-1.4, y0, -91.6, -1.2, { eyes: v(14, -50, -110), then: [go(0.04, 1, 2, y0, -91.6, E)] })], film: { cut: 'cut', exact: true, focus: 'dante', soft: 0.3, beats: steps(y0, -91.6, 0, 0.14, 0.32, 0.5, 0.68, 0.86) } },
  ...over(L(D, 55, 57, 'And after it there came so long a train\nOf people, that I ne’er would have believed\nThat ever Death so many had undone.', 'And behind it so long a line of people. I would not have believed that death had undone so many.'),
    { dur: 5, from: v(0, -40, -80), to: v(0, -26, -69), look: v(2, -54, -112), lookTo: v(8, -68, -132), fov: 56, cue: [9, 9.8], cast: [son(3.2, y0, -91.6, E, { eyes: v(14, -50, -110), then: [go(0, 1, 7.4, y0, -91.6, E)] })], film: { soft: 0 } },
    { dur: 3.8, ...face(D4, 130, { h: 0.33, fov: 19, push: 0.12, y: 0.12 }), cue: [9.8, 9.99], cast: [son(7.4, y0, -91.6, E, { to: v(7.6, y0, -91.6), eyes: v(16, -50, -110) })], film: { focus: 'dante', beats: [pale(8.8, -44, -93.4)] } }),
  ...over(L(V, 51, 51, 'Let us not speak of them, but look, and pass.', 'Let us not speak of them. Look, and pass on.'),
    { dur: 2.6, from: v(9.6, -44.4, -93.4), to: v(9.5, -44.4, -93.3), look: v(7.1, -44.7, -91.45), fov: 30, cue: [10, 10.99], cast: [son(7.6, y0, -91.6, E, { eyes: v(16, -50, -110), then: [{ at: 0.6, eyes: 'virgil' }] }), sage(5.6, y0, -91.2, E, { eyes: 'dante', then: [go(0, 0.5, 6.85, y0, -91.3, E), { at: 0.42, hand: v(7.42, -44.56, -91.45) }] })], film: { focus: 'virgil', beats: [pale(9.2, -44, -92.4), ...steps(y0, -91.6, 6.5, 0.12, 0.3, 0.46)] } },
    { dur: 3, ...face(V4, 84, { h: 0.27, fov: 18, x: -0.3, y: 0.05 }), cue: [11, 11.99], cast: [son(7.6, y0, -91.6, E, { eyes: 'virgil' }), sage(6.85, y0, -91.3, E, { eyes: 'dante', hand: v(7.42, -44.56, -91.45), then: [{ at: 0.5, eyes: v(30, -44, -92) }] })], film: { exact: true, focus: 'virgil', beats: [pale(9.3, -44, -91.4)] } }),
];

/** He sits with his back turned and his head down. He was a great man once, and the poem leaves him unnamed. */
const HIM = v(-53, -9, -138);
const D5 = v(-50.9, -8.38, -135.6), knows = (o: Partial<Cast> = {}) => son(-50.9, -10, -135.6, 0.75, { eyes: HIM, ...o });
const refusal: Shot[] = [
  ...over(L(D, 58, 60, 'When some among them I had recognised,\nI looked, and I beheld the shade of him\nWho made through cowardice the great refusal.', 'I knew some of them. Then I saw the shade of the one who, out of cowardice, made the great refusal.'),
    { dur: 4, from: v(-46.8, -7.9, -134.4), to: v(-47.2, -8.1, -134.8), look: v(-52.6, -10, -137.4), fov: 40, cast: [son(-49.4, -10, -133.8, 0.7, { eyes: HIM, then: [go(0.05, 0.9, -50.9, -10, -135.6, 0.75)] })], film: { focus: 'dante', soft: 0.4 } },
    { dur: 3.4, from: v(-48.7, -8.1, -135.3), to: v(-48.8, -8.1, -135.4), look: v(-52.6, -9.1, -137.8), fov: 26, cast: [knows()], film: { focus: HIM, exact: true } },
    { dur: 3.6, ...face(D5, -150, { h: 0.32, fov: 18, push: 0.1 }), cast: [knows()], film: { focus: 'dante', beats: [pale(-51.8, -7.9, -137, 3)] } }),
  // He draws breath to say the name, and does not say it.
  { dur: 3.8, ...face(D5, -124, { h: 0.34, fov: 18 }), cast: [knows({ hand: v(-51.35, -8.85, -136.05), then: [{ at: 0.4, hand: null, eyes: v(-51.6, -10, -136.2) }, { at: 0.7, yaw: 0.75 + S }] })], film: { focus: 'dante', beats: [pale(-51.8, -7.9, -137, 3)] } },
  { dur: 5, from: v(-47, -8.5, -132.6), to: v(-46.8, -8.5, -132.4), look: v(-51.4, -8.95, -136.6), fov: 30, line: L(D, 64, 64, 'These miscreants, who never were alive,', 'These wretches, who were never alive.'), cast: [son(-50.9, -10, -135.6, 0.75 + S, { then: [go(0.05, 0.95, -49.3, -10, -134, 0.75 + S)] })], film: { focus: HIM } },
];

/** The hard secret of the wheels. They have no faces to show, and no line of their own: Virgil names them, and that is all they get. */
const PIN = v(-265.4, -15, -58);
const choir: Shot[] = [
  { dur: 7, from: v(-271.5, -15.4, -64.5), to: v(-270, -15.8, -64), look: v(-265.5, -16.6, -58.5), fov: 44, line: L(V, 40, 40, 'The heavens expelled them, not to be less fair;', 'Heaven drove them out, to keep its beauty whole.'), cast: [son(-265.6, -18, -61.6, S, { eyes: PIN })] },
  { dur: 8, from: v(-262.5, -14.6, -67), to: v(-256, -9, -80), look: v(-266.4, -16.6, -59), fov: 50, line: L(V, 41, 42, 'Nor them the nethermore abyss receives,\nFor glory none the damned would have from them.', 'And deep Hell will not take them in, or the damned would have someone to look down on.'), cast: [son(-265.6, -18, -61.6, S, { eyes: PIN, then: [{ at: 0.6, eyes: v(-265.6, -18, -60.6) }] })] },
];

/** Where the oar falls on the deck, the first time and the second, and when; where it is held out across the water; and the shots of each, and of his coming (props/gate.ts). */
export const OAR = v(-64.5, -39, -377), OAR2 = v(-57.5, -39, -375.6), LAND = [0.36, 0.78], ACROSS = v(-60, -29.4, -359), CHARON = { comes: 4, holds: 7, strikes: 10 };
const shade = (who: string, x: number, z: number, pose: Cast['pose']): Cast => ({ who, p: v(x, -39, z), yaw: Math.PI + x * 0.3, pose });
const FACE = v(-60, -32, -384), y1 = -20;
const D6 = v(-60.8, y1 + 1.62, -296.6), V6 = v(-60.15, y1 + 1.62, -297.3), HELD = v(-60.58, y1 + 1.43, -296.64), stands = (o: Partial<Cast> = {}) => son(-60.8, y1, -296.6, N, { eyes: FACE, ...o }), beside = (o: Partial<Cast> = {}) => sage(-58.7, y1, -299, N, { eyes: FACE, ...o });
const RAIN = v(-90, -46, -304), souls = [shade('shade', -66.4, -375.6, 'weep'), shade('shade beneath', -62.4, -376, 'kneel'), shade('shade of the east', -59.6, -374.4, 'weep'), shade('shade of the west', -55.8, -377.4, 'kneel'), shade('shade that lags', -60.6, -378.4, 'fallen')];
/** The oar falls twice in one count, `CHARON.strikes`, cut here into two pictures. */
const HALF = 0.43, first = (u: number) => u / HALF, then = (u: number) => (u - HALF) / (0.99 - HALF);
const charon: Shot[] = [
  ...over(L(D, 82, 83, 'And lo! towards us coming in a boat\nAn old man, hoary with the hair of eld,', 'And there, coming towards us in a boat, was an old man, white with years.'),
    { dur: 2.4, ...face(D6, 160, { h: 0.27, fov: 20 }), cue: [4, 4.15], cast: [stands({ eyes: v(-60.8, y1, -298.6), then: [{ at: 0.4, eyes: FACE }] }), beside()], film: { cut: 'dip', focus: 'dante', beats: [pale(-60, -17.6, -299.4), { at: 0.25, sound: { name: 'timber', p: v(-60, -40, -350), db: 4 } }] } },
    { dur: 4.6, from: v(-55.4, -17.5, -291.4), to: v(-55.8, -17.6, -292), look: v(-59.4, -26, -384), lookTo: v(-59.6, -28, -384), fov: 30, cue: [4.15, 4.99], cast: [stands(), beside()], film: { soft: 0, beats: [{ at: 0.1, sound: { name: 'creak', p: v(-60, -40, -350), db: 4 } }, { at: 0.6, sound: { name: 'timber', p: v(-60, -40, -350), db: 5, rate: 0.9 } }] } }),
  ...over(L(C, 84, 85, 'Woe unto you, ye souls depraved!\nHope nevermore to look upon the heavens;', 'Woe to you, crooked souls! Never hope to see the sky.'),
    { dur: 4, from: v(-50, -52, -314), to: v(-51.4, -51.4, -317), look: v(-60, -40, -384), lookTo: v(-60, -34, -384), fov: 34, cue: [5, 5.7], film: { focus: FACE, soft: 0 } },
    // They hear it on the bank.
    { dur: 3, from: v(-104, -42.1, -301.4), to: v(-101, -42.2, -301.2), look: v(-112, -42.8, -290), lookTo: v(-110, -42.9, -289.5), fov: 40, cue: [5.7, 5.99], film: { beats: [cry(0.1, 'wail', -108, 6)] } }),
  ...over(L(C, 86, 87, 'I come to lead you to the other shore,\nTo the eternal shades in heat and frost.', 'I come to take you to the other shore, into eternal darkness, into fire and ice.'),
    { dur: 4.4, from: v(-57.6, -30.5, -365), to: v(-57.9, -30.8, -367.5), look: v(-60.2, -32.2, -384), fov: 36, cue: [6, 6.7], film: { focus: FACE, soft: 0 } },
    { dur: 2.8, ...face(D6, 192, { h: 0.31, fov: 19, push: 0.1 }), cue: [6.7, 6.99], cast: [stands(), beside()], film: { focus: 'dante', beats: [pale(-61.6, -17.6, -299)] } }),
  // The oar comes up out of the water and is held out level over all their heads, at one man.
  ...over(L(C, 88, 89, 'And thou, that yonder standest, living soul,\nWithdraw thee from these people, who are dead!', 'And you there, you living soul, get away from these. They are dead!'),
    { dur: 4.6, from: v(-59.75, -18.05, -293.2), to: v(-59.8, -18.1, -293.6), look: v(-60.6, -30.5, -384), fov: 20, cue: [7, 7.8], cast: [stands()], film: { focus: FACE, soft: 0.5, exact: true, beats: [{ at: 0.05, sound: { name: 'creak', p: v(-60, -36, -370), db: 4 } }, { at: 0.28, shake: 0.4, secs: 1, sound: { name: 'gust', p: v(-60, -28, -340), db: 5 } }] } },
    // He is afraid, and he does not move.
    { dur: 3.4, ...face(D6, 166, { h: 0.35, fov: 18, push: 0.1 }), cue: [7.8, 7.99], cast: [stands({ then: [{ at: 0.4, hand: v(-60.9, -18.8, -296.92) }] }), beside({ yaw: 2.2, eyes: 'dante' })], film: { focus: 'dante', hand: 1.4, beats: [pale(-60, -17.6, -299.4)] } }),
  // The oar: up, and it waits, and down; and then again (props/gate.ts lifts it on the same count).
  ...over(L(D, 109, 111, 'Charon the demon, with the eyes of glede,\nBeckoning to them, collects them all together,\nBeats with his oar whoever lags behind.', 'Charon the demon, with eyes like coals, beckons to them and gathers them all in, and beats with his oar whoever lingers.'),
    { dur: 4.3, from: v(-54, -37.4, -367), to: v(-54.8, -37.6, -368), look: v(-60.6, -34.2, -384), lookTo: v(-60.6, -34.4, -383), fov: 58, cue: [10, 10 + HALF], cast: souls, film: { path: 'line', hand: 1.6, exact: true, focus: v(-60, -34, -383), beats: [
      { at: first(0.12), sound: [{ name: 'creak', p: OAR, db: 2 }, { name: 'n_breath', p: v(-60, -28, -384) }] }, { at: first(LAND[0] - 0.02), slow: [0.35, 0.35], sound: { name: 'gust', p: OAR, db: 4 } },
      { at: first(LAND[0]), shake: 1.7, secs: 1.3, burst: [{ p: OAR, what: 'dust', size: 7, n: 24, wide: 4, deep: 6 }, { p: OAR, what: 'spray', size: 6, n: 60, wide: 5, deep: 6 }], rubble: { p: OAR, n: 34, size: 0.6, speed: 7, wide: 3, deep: 5, floor: OAR.y, tone: 'earth' }, sound: [{ name: 'land_crush', p: OAR, db: 5 }, { name: 'timber', p: OAR, db: 3 }, { name: 'wail', p: OAR, db: 0, after: 0.2 }] }] } },
    { dur: 5.4, from: v(-66.4, -37.9, -368.6), to: v(-65.4, -37.8, -369.6), look: v(-59, -35.6, -380), lookTo: v(-58.4, -36.6, -378), fov: 52, cue: [10 + HALF, 10.99], cast: souls, film: { path: 'line', hand: 1.8, exact: true, focus: OAR2, beats: [
      { at: then(0.5), sound: { name: 'n_breath', p: v(-60, -28, -384) } },
      { at: then(LAND[1]), shake: 2.3, secs: 1.8, slow: [0.3, 0.6], burst: [{ p: OAR2, what: 'dust', size: 9, n: 28, wide: 5, deep: 6 }, { p: OAR2, what: 'spray', size: 8, n: 80, wide: 5, deep: 6 }], rubble: { p: OAR2, n: 50, size: 0.7, speed: 8, wide: 3, deep: 5, floor: OAR.y, tone: 'earth' }, sound: [{ name: 'land_crush', p: OAR2, db: 6 }, { name: 'collapse', p: OAR2, db: 1 }, { name: 'moan', p: OAR2, db: 2, after: 0.3 }] }] } }),
  ...over(L(D, 112, 114, 'As in the autumn-time the leaves fall off,\nFirst one and then another, till the branch\nUnto the earth surrenders all its spoils;', 'As in autumn the leaves come away, one and then another, till the branch sees all it wore upon the ground,'),
    { dur: 4.4, from: v(-112, -46.4, -311), to: v(-107, -46.8, -312), look: v(-96, -46.6, -301), lookTo: v(-91, -47.2, -302), fov: 42, cue: [11, 11.8] },
    { dur: 3, ...face(D6, 232, { h: 0.31, fov: 19 }), cue: [11.8, 11.99], cast: [stands({ yaw: 1.2, eyes: v(-80, -21, -301) }), beside({ yaw: 2.2, eyes: 'dante' })], film: { focus: 'dante', beats: [pale(-62.4, -17.6, -298.8)] } }),
  { dur: 4.6, from: v(-96, -52.4, -315), to: v(-92, -52.6, -314), look: v(-88, -44.6, -302), lookTo: v(-82, -45.6, -302.5), fov: 46, cue: [12, 12.99], line: L(D, 115, 116, 'In similar wise the evil seed of Adam\nThrow themselves from that margin one by one,', 'so they threw themselves from that shore, one by one.'), film: { soft: 0.3 } },
  // "My son" mends what was cold between them.
  ...over(L(V, 124, 126, 'And ready are they to pass o’er the river,\nBecause celestial Justice spurs them on,\nSo that their fear is turned into desire.', 'My son, justice spurs them on, so that their fear turns into desire.'),
    { dur: 3, from: v(-62.6, -18.45, -300.2), to: v(-62.5, -18.45, -300), look: v(-60.2, -18.7, -297), fov: 32, cue: [13, 13.4], cast: [stands({ eyes: RAIN, then: [{ at: 0.6, eyes: 'virgil' }] }), sage(-58.7, y1, -299, 2.2, { eyes: 'dante', then: [go(0, 0.6, -60.15, y1, -297.3, 2.4), { at: 0.62, hand: HELD }] })], film: { focus: 'virgil', beats: [pale(-61.7, -18.1, -298.8)] } },
    { dur: 2.8, ...face(V6, -10, { h: 0.31, fov: 19 }), cue: [13.4, 13.7], cast: [stands({ yaw: -0.6, eyes: 'virgil' }), sage(-60.15, y1, -297.3, 2.4, { eyes: 'dante', hand: HELD })], film: { focus: 'virgil', beats: [pale(-60.4, -17.6, -295.4, 5)] } },
    { dur: 3, ...face(D6, 166, { h: 0.34, fov: 18, push: 0.08 }), cue: [13.7, 13.99], cast: [stands({ yaw: -0.4, eyes: 'virgil', then: [{ at: 0.5, eyes: FACE }] }), sage(-60.15, y1, -297.3, 2.4, { eyes: 'dante', hand: HELD })], film: { exact: true, focus: 'dante', beats: [pale(-62, -17.5, -298.6)] } }),
];

/** Everything here happens aboard, at the end of the crossing: places are given as if the barge were at its berth. */
const a = (x: number, y: number, z: number) => v(x, y, z + STOPS[3]);
const Dp = a(-60, -39, -374.4), Vp = a(-58.4, -39, -374.6), F = a(-60, -32, -384), deck = (x: number, z: number) => a(x, -39, z);
/** Where the blade stops, a hand from his breast; when each eye goes out; and the shot in which the plain begins to shake. */
export const CHEST = a(-60, -37.4, -376.3), SWOON = { oar: [0, 3], eyes: [4.3, 4.62], quake: 5 };
const D7 = a(-60, -37.38, -374.4), V7 = a(-59.35, -37.38, -376.5), aboard = (o: Partial<Cast> = {}): Cast => ({ who: 'dante', p: Dp, yaw: 0, eyes: F, ...o }), poet = (o: Partial<Cast> = {}): Cast => ({ who: 'virgil', p: Vp, yaw: 0, eyes: F, ...o }), LAID = a(-59.9, -37.6, -376.8), PLAIN = a(-90, -44, -376);
const cold = (x: number, z: number, power = 5) => ({ at: 0, glow: { p: a(x, -36.7, z), colour: 0xb9cbe0, power, radius: 7, secs: 40 } });
const swoon: Shot[] = [
  // He has crossed, and did not withdraw. The oar swings round and stops at his breast.
  ...over(L(C, 91, 93, 'By other ways, by other ports\nThou to the shore shalt come, not here, for passage;\nA lighter vessel needs must carry thee.', 'By another road, by other harbours, you will come to shore. A lighter boat must carry you.'),
    { dur: 3.8, from: a(-56.7, -37.35, -368.4), to: a(-56.9, -37.4, -368.9), look: a(-60.2, -34.9, -384), fov: 58, cue: [0, 0.6], cast: [aboard(), poet()], film: { focus: 'dante', soft: 0.3, beats: [{ at: 0.04, sound: { name: 'creak', p: a(-60, -36, -382), db: 4 } }, { at: 0.4, shake: 0.7, secs: 1, sound: { name: 'gust', p: Dp, db: 6 } }] } },
    { dur: 2.6, ...face(D7, 150, { h: 0.31, fov: 19 }), cue: [0.6, 0.8], cast: [aboard({ then: [{ at: 0.2, eyes: CHEST }, { at: 0.6, eyes: F }] }), poet()], film: { exact: true, focus: 'dante', beats: [cold(-58.6, -376.6)] } },
    { dur: 3.6, from: a(-58.6, -36.4, -371), to: a(-58.7, -36.2, -372), look: a(-60, -32.4, -384), fov: 34, cue: [0.8, 0.99], film: { focus: F, soft: 0.2 } }),
  // Almost kindly. He walks in past the oar, and puts his hand on it.
  { dur: 4, from: a(-56.9, -37.4, -378.4), to: a(-57.1, -37.42, -378.3), look: a(-59.4, -37.62, -375.6), fov: 34, cue: [2, 2.99], cast: [aboard({ eyes: 'virgil' }), poet({ then: [{ at: 0, by: 0.5, to: deck(-59.35, -376.5), yaw: 0.1 }, { at: 0.54, hand: LAID }] })], line: L(V, 94, 94, 'Vex thee not, Charon;', 'Charon, do not torment yourself.'), film: { focus: 'virgil', beats: [cold(-57.4, -377.6, 4)] } },
  ...over(L(V, 95, 96, 'It is so willed there where is power to do\nThat which is willed; and farther question not.', 'It is willed where the power is to do what is willed. Ask no more.'),
    { dur: 3.6, ...face(V7, 152, { h: 0.3, fov: 19, up: -0.2 }), cue: [3, 3.5], cast: [poet({ p: deck(-59.35, -376.5), yaw: 0.1, hand: LAID }), aboard({ eyes: 'virgil' })], film: { exact: true, focus: 'virgil', beats: [cold(-58, -378.6)] } },
    { dur: 4.2, from: a(-57, -37.35, -371.6), to: a(-57.15, -37.4, -372), look: a(-60.2, -34.5, -384), fov: 58, cue: [3.5, 3.99], cast: [poet({ p: deck(-59.35, -376.5), yaw: 0.1, hand: LAID }), aboard()], film: { focus: F, soft: 0.5 } }),
  ...over(L(D, 97, 99, 'Thereat were quieted the fleecy cheeks\nOf him the ferryman of the livid fen,\nWho round about his eyes had wheels of flame.', 'Then the old man’s shaggy cheeks were still, and the wheels of flame round his eyes.'),
    { dur: 5.6, from: a(-58, -30.6, -366), to: a(-58.4, -31, -370), look: a(-60, -32.5, -384), fov: 34, cue: [4, 4.75], film: { soft: 0, beats: [{ at: 0.4, sound: { name: 'gust', p: F, db: 0, rate: 0.7 } }, { at: 0.83, sound: { name: 'gust', p: F, db: 0, rate: 0.6 } }] } },
    { dur: 2.8, ...face(D7, 208, { h: 0.32, fov: 18 }), cue: [4.75, 4.99], cast: [aboard({ then: [{ at: 0.55, eyes: PLAIN }] })], film: { exact: true, focus: 'dante', beats: [cold(-58.8, -376.8)] } }),
  // From here the camera stands off the port side; the dressing reads that and lets the light in.
  ...over(L(D, 130, 131, 'This being finished, all the dusk champaign\nTrembled so violently,', 'When he had finished, the dark plain shook, so hard that the fear of it still bathes me in sweat.'),
    { dur: 3.6, from: a(-92, -44, -340), to: a(-94, -43.4, -339), look: a(-60, -42, -366), fov: 48, cue: [5, 5.5], film: { hand: 2, beats: [{ at: 0.05, shake: 1.2, secs: 3 }] } },
    { dur: 3, from: a(-63.4, -37.3, -371.4), to: a(-63.3, -37.3, -371.5), look: a(-59.6, -37.8, -375), fov: 34, cue: [5.5, 5.95], cast: [aboard({ eyes: PLAIN }), poet({ p: deck(-58.6, -373.6), eyes: 'dante' })], film: { hand: 3, focus: 'dante', beats: [cold(-62, -372.6), { at: 0, shake: 0.8, secs: 3 }] } }),
  // His eyes close first.
  ...over(L(D, 133, 134, 'The land of tears gave forth a blast of wind,\nAnd fulminated a vermilion light,', 'The earth of tears let out a wind, and it flashed with a crimson light,'),
    { dur: 3.4, from: a(-94, -43.4, -339), to: a(-95, -43, -338), look: a(-60, -42, -366), fov: 48, cue: [5.95, 6.4], film: { hand: 2.4, beats: [{ at: 0.1, shake: 0.8, secs: 2, sound: { name: 'gust', p: Dp, db: 6 } }] } },
    { dur: 3.8, ...face(D7, 222, { h: 0.34, fov: 18, push: 0.1 }), cue: [6.4, 6.99], cast: [aboard({ eyes: PLAIN, yaw: 0.4, then: [{ at: 0.6, eyes: a(-60.2, -39, -375.4) }] })], film: { focus: 'dante', hand: 2, beats: [{ at: 0, glow: { p: a(-61.6, -37, -376.4), colour: 0xff3a1c, power: 9, radius: 8, secs: 40 } }] } }),
  { dur: 4.6, from: a(-62.6, -37.9, -372.9), to: a(-62.4, -37.7, -372.7), look: a(-60, -38.75, -374.5), fov: 44, cue: [7, 7.99], line: L(D, 136, 136, 'And as a man whom sleep hath seized I fell.', 'and I fell, like a man whom sleep has taken.'), cast: [{ who: 'dante', p: Dp, yaw: 0, then: [{ at: 0.1, pose: 'kneel' }, { at: 0.4, pose: 'fallen' }] }], film: { focus: 'dante' } },
];

/** What is said on the way, over play. */
const words = (...l: Line[]): Shot[] => l.map(line => ({ dur: 1, from: v(0, 1.6, 36), look: v(0, 1.6, 26), line }));
const place = words(L(V, 16, 18, 'We to the place have come, where I have told thee\nThou shalt behold the people dolorous\nWho have foregone the good of intellect.', 'We have come where I told you. You will see the people in pain, who have lost the good of the mind.'));
const ring = words(
  L(D, 28, 30, 'Made up a tumult that goes whirling on\nFor ever in that air for ever black,\nEven as the sand doth, when the whirlwind breathes.', 'It was one great noise that turns for ever in that black air, as sand turns in a whirlwind.'),
  L(V, 37, 39, 'Commingled are they with that caitiff choir\nOf Angels, who have not rebellious been,\nNor faithful were to God, but were for self.', 'With them are the angels who did not rebel, and were not faithful. They stood for themselves.'));
const envy = words(
  L(D, 43, 44, 'O Master, what so grievous is\nTo these, that maketh them lament so sore?', 'What weighs on them so heavily, to make them cry like this?'),
  L(V, 46, 48, 'These have no longer any hope of death;\nAnd this blind life of theirs is so debased,\nThey envious are of every other fate.', 'They have no hope of death. And their blind life is so low that they envy every other fate.'));
const bank = words(
  L(D, 71, 71, 'People I saw on a great river’s bank;', 'I saw people on the bank of a great river.'),
  L(D, 72, 74, 'Master, now vouchsafe to me,\nThat I may know who these are, and what law\nMakes them appear so ready to pass over,', 'Master, who are those? What law makes them so eager to cross?'),
  L(V, 76, 78, 'These things shall all be known\nTo thee, as soon as we our footsteps stay\nUpon the dismal shore of Acheron.', 'You will know when we stand on the sad bank of Acheron.'),
  L(D, 79, 81, 'Then with mine eyes ashamed and downward cast,\nFearing my words might irksome be to him,\nFrom speech refrained I till we reached the river.', 'I lowered my eyes. I was afraid that I had tired him, and I did not speak again until the river.'));
const curse = words(L(D, 103, 105, 'God they blasphemed and their progenitors,\nThe human race, the place, the time, the seed\nOf their engendering and of their birth!', 'They cursed God, and their parents, and the human race, and the place, the time and the seed of their birth.'));

const scenes: Scene[] = [
  { id: 'gate.inscription', canto: 'Canto III, 1–21', teach: { point: 'The Gate says who made it: justice, power, wisdom and love. Hell has no hope in it because hope is what orders a life towards God.', source: LUKEWARM }, shots: inscription },
  { id: 'gate.neutrals', canto: 'Canto III, 22–57', teach: { point: 'They would not choose, so neither Heaven nor Hell will have them, and now they can never stop running after a sign that means nothing.', source: LUKEWARM }, shots: neutrals },
  { id: 'gate.refusal', canto: 'Canto III, 58–64', teach: { point: 'Refusing to choose is a choice. The poem leaves him unnamed, so we do too.', source: 'Inferno 3.58–64' }, shots: refusal },
  { id: 'gate.choir', canto: 'Canto III, 37–42', teach: { point: 'Among the runners are angels who took neither side. Standing aside from God and from his enemies, they stood for themselves.', source: 'Inferno 3.37–42' }, shots: choir },
  { id: 'gate.charon', canto: 'Canto III, 71–117', teach: { point: 'The damned press to cross: “their fear is turned into desire” (3.126). Dante is told he does not belong among them.', source: 'Inferno 3.82–129' }, shots: charon },
  { id: 'gate.swoon', canto: 'Canto III, 94–136', teach: { point: 'Charon is not beaten; he is told whose will it is. Dante does not walk into Hell by his own strength.', source: 'Inferno 3.94–136' }, shots: swoon },
  { id: 'gate.place', canto: 'Canto III, 16–18', talk: true, teach: { point: 'What the lost have lost is the good of the mind, which is God. Everything below follows from that.', source: 'Inferno 3.16–18' }, shots: place },
  { id: 'gate.ring', canto: 'Canto III, 28–39', talk: true, teach: { point: 'Among the runners are angels who took neither side.', source: 'Inferno 3.28–39' }, shots: ring },
  { id: 'gate.envy', canto: 'Canto III, 43–48', talk: true, teach: { point: 'They cannot even die. They would change places with anyone, even with those further down.', source: 'Inferno 3.43–48' }, shots: envy },
  { id: 'gate.bank', canto: 'Canto III, 71–81', talk: true, teach: { point: 'He asks too soon, is answered shortly, and is ashamed. He is still learning how to follow.', source: 'Inferno 3.71–81' }, shots: bank },
  { id: 'gate.curse', canto: 'Canto III, 103–105', talk: true, teach: { point: 'They curse everyone who gave them life, from God to their parents, and never themselves.', source: 'Inferno 3.103–105' }, shots: curse },
];
export default scenes;
