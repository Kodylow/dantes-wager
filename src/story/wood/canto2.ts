import type { Act, Cast, Line, Pose, Shot } from '../types.ts';
import { face, over } from '../frame.ts';
import { v } from '../../sim/math.ts';
import type { V3 } from '../../sim/types.ts';

/** Canto 2: he has good reasons not to go, and then he learns who sent for him. The hillside falls 9 m between z 42.4 and z 100. The lawn of Limbo is laid far under the wood, where nobody walks. */
const say = (who: string, a: number, b: number, text: string, plain: string): Line => ({ who, text, ref: [2, a, b], plain });
const W = Math.PI / 2, E = -W, S = Math.PI, N = 0, D = 'Dante', V = 'Virgil', B = 'Beatrice';
const gy = (z: number) => -9 * (z - 42.4) / 57.6, on = (x: number, z: number, up = 0) => v(x, gy(z) + up, z);
const son = (z: number, yaw: number, o: Partial<Cast> = {}, x = -0.4): Cast => ({ who: 'dante', p: on(x, z), yaw, ...o }), sage = (z: number, yaw: number, o: Partial<Cast> = {}, x = 0.8): Cast => ({ who: 'virgil', p: on(x, z), yaw, ...o });
/** The rest of it is told at the foot of the hill, past the boughs, where the ground is level at -9: every place on the hillside goes this much further. What is far off, or under the wood, stays where it is. */
const FOOT = 36, foot = <T>(x: T): T => { if (Array.isArray(x)) return x.map(foot) as T; if (!x || typeof x !== 'object') return x; const p = x as Record<string, unknown>; if (typeof p.x === 'number' && typeof p.y === 'number' && typeof p.z === 'number') return (p.y < -100 || p.z > 120 ? x : v(p.x, p.y - gy(p.z) + Math.max(-9, gy(p.z + FOOT)), p.z + FOOT)) as T; return Object.fromEntries(Object.entries(p).map(([k, q]) => [k, foot(q)])) as T; };
/** A pale lamp beyond the lens, for his eyes. */
const lamp = (x: number, y: number, z: number) => ({ at: 0, glow: { p: v(x, y, z), colour: 0xe6e2cf, power: 3, radius: 5, secs: 40 } });
/** Down the hill between two moments of a shot. */
const go = (at: number, by: number, x: number, z: number, yaw?: number): Act => ({ at, by, to: on(x, z), yaw });

const HER_IN_SKY = v(0, 46, 140), up = (x: number, z: number) => on(x, z, 1.62);
export const refusal: Shot[] = [
  // The strap on his arm, and fingers that are not steady.
  ...over(say(D, 3, 5, 'and I the only one\nMade myself ready to sustain the war,\nBoth of the way and likewise of the woe,', 'and I alone was arming myself for the war: against the road, and against pity.'),
    { dur: 3.4, from: on(-2.6, 60.6, 1.7), to: on(-2.4, 61, 1.7), look: on(0, 68, 1.3), fov: 32, cast: [son(65, S, { eyes: on(-0.7, 65.35, 1.05) }), sage(68, S, { then: [go(0, 1, 0.8, 70.6, S)] })], film: { focus: 'dante', soft: 0.5 } },
    { dur: 2.2, from: on(-1.75, 66.35, 1.42), to: on(-1.65, 66.25, 1.42), look: on(-0.5, 65.2, 1.17), fov: 25, cast: [son(65, S, { eyes: on(-0.7, 65.35, 1.05), hand: on(-0.66, 65.3, 1.08) })], film: { exact: true, focus: on(-0.62, 65.28, 1.1), hand: 1.4 } },
    { dur: 2.6, ...face(up(-0.4, 65), 30, { h: 0.29, fov: 20 }), cast: [son(65, S, { eyes: on(-0.7, 65.35, 1.05), then: [{ at: 0.5, eyes: on(0, 96, 0) }] })], film: { cut: 'cut', focus: 'dante', beats: [{ at: 0.6, sound: { name: 'r_breath', p: on(-0.4, 65), db: 0 } }] } }),
  // Six of Virgil's steps, and then none.
  ...over(say(D, 10, 12, '“Poet, who guidest me,\nRegard my manhood, if it be sufficient,\nEre to the arduous pass thou dost confide me.', 'Poet. Look at my strength. Is it enough, before you trust me to that road?'),
    { dur: 3.6, from: on(-1.6, 62.4, 1.85), to: on(-1.5, 62.6, 1.85), look: on(0.4, 71, 1.15), fov: 27, cast: [son(65, S, { eyes: 'virgil' }), sage(70.6, S, { then: [go(0, 0.6, 0.8, 73.6, S)] })], film: { cut: 'cut', focus: 'virgil', beats: [0.05, 0.18, 0.32, 0.46].map(at => ({ at, sound: { name: 'step_sand', p: on(0.8, 72), db: 1 } })) } },
    { dur: 3.9, ...face(up(-0.4, 65), 42, { h: 0.31, fov: 19, push: 0.1 }), cast: [son(65, S, { eyes: on(0.8, 73.6, 1.7), then: [{ at: 0.45, eyes: on(-0.4, 65.4, 1.1) }, { at: 0.75, eyes: on(0.8, 73.6, 1.7) }] })], film: { focus: 'dante' } }),
  { dur: 2.4, ...face(up(0.8, 73.6), 212, { h: 0.27, fov: 20 }), cast: [sage(73.6, 2.6, { eyes: on(4, 80, 1.6), then: [{ at: 0.2, yaw: N, eyes: on(-0.4, 65, 1.62) }] })], film: { focus: 'virgil' } },
  ...over(say(D, 31, 32, 'But I, why thither come, or who concedes it?\nI not Aeneas am, I am not Paul,', 'But I, why should I go? Who allows it? I am not Aeneas. I am not Paul.'),
    { dur: 3, ...face(up(-0.4, 65), 30, { h: 0.33, fov: 18, push: 0.1 }), cast: [son(65, S, { eyes: on(0.8, 73.6, 1.7) })], film: { focus: 'dante', hand: 1.4 } },
    { dur: 2.2, ...face(up(0.8, 73.6), 196, { h: 0.31, fov: 18 }), cast: [sage(73.6, N, { eyes: on(-0.4, 65, 1.62) })], film: { focus: 'virgil' } },
    { dur: 2.9, ...face(up(-0.4, 65), 96, { h: 0.29, fov: 20, push: 0.06, x: -0.25 }), cast: [son(65, S, { eyes: on(3, 68, 1), then: [{ at: 0.4, yaw: 2.2, eyes: on(6, 62, 0.4) }] })], film: { focus: 'dante', hand: 1.4 } }),
  { dur: 4, from: on(0.6, 54.5, 3.4), to: on(0.5, 53.6, 3.9), look: on(0.2, 70, 0.9), fov: 28, cast: [son(65, 2.2, { eyes: on(4, 60, 0.4) }), sage(73.6, N, { eyes: 'dante' })], line: say(D, 33, 33, 'Nor I, nor others, think me worthy of it.', 'Nobody thinks me worthy of it. Least of all me.'), film: { focus: 'dante', soft: 0.3 } },
  // All the steps, back again, and he stands very close.
  { dur: 3.4, from: on(-2.1, 63.2, 1.6), to: on(-2, 63.3, 1.6), look: on(0, 66.8, 1.42), fov: 30, cast: [son(65, 2.2, { eyes: on(4, 60, 0.4), then: [{ at: 0.72, yaw: S, eyes: 'virgil' }] }), sage(70.4, N, { eyes: 'dante', then: [go(0, 0.86, -0.3, 65.95, N)] })], film: { focus: 'virgil', beats: [0.05, 0.2, 0.36, 0.52, 0.68, 0.84].map(at => ({ at, sound: { name: 'step_sand', p: on(0.2, 68), db: 1 } })) } },
  ...over(say(V, 43, 45, '“If I have well thy language understood,”\nReplied that shade of the Magnanimous,\n“Thy soul attainted is with cowardice,', 'If I have understood you, your soul is struck with cowardice.'),
    { dur: 3.4, ...face(on(-0.3, 65.95, 1.74), 224, { h: 0.33, fov: 20 }), cast: [sage(65.95, N, { eyes: on(-0.4, 65, 1.62) }, -0.3)], film: { focus: 'virgil' } },
    { dur: 3.2, ...face(up(-0.4, 65), 44, { h: 0.36, fov: 18, push: 0.1 }), cast: [son(65, S, { eyes: on(-0.3, 65.95, 1.62), then: [{ at: 0.45, eyes: on(-0.3, 65.7, 0) }] })], film: { focus: 'dante' } }),
];

const close = (line: Line, o: { v?: Partial<Cast>; d?: Partial<Cast> } = {}): Shot[] => over(line,
  { dur: 3.2, ...face(on(-0.3, 65.95, 1.74), 226, { h: 0.33, fov: 20 }), cast: [sage(65.95, N, { eyes: on(-0.4, 65, 1.62) }, -0.3)], film: { focus: 'virgil' } },
  { dur: 2.8, ...face(up(-0.4, 65), 42, { h: 0.34, fov: 18, push: 0.08 }), cast: [son(65, S, { eyes: on(-0.3, 65.95, 1.62), ...o.d })], film: { focus: 'dante' } },
  { dur: 3, from: on(-3.4, 65.2, 1.6), to: on(-3.2, 65.25, 1.6), look: on(-0.35, 65.48, 1.42), fov: 28, cast: [son(65, S, { eyes: 'virgil' }), sage(65.95, N, { eyes: 'dante', ...o.v }, -0.3)], film: { focus: 'virgil' } });
/** Virgil meets the answer that the player gave, in words from the same speech. */
export const toShame = close(say(V, 46, 48, 'Which many times a man encumbers so,\nIt turns him back from honoured enterprise,\nAs false sight doth a beast, when he is shy.', 'It turns a man back from an honourable thing, as a shadow turns a frightened horse.'), { d: { then: [{ at: 0.5, eyes: on(-0.4, 65.6, 0) }] } });
export const toFear = close(say(V, 49, 51, 'That thou mayst free thee from this apprehension,\nI’ll tell thee why I came, and what I heard\nAt the first moment when I grieved for thee.', 'Then I will tell you why I came, and set you free of that fear.'), { v: { then: [{ at: 0.15, hand: on(-0.6, 65.1, 1.42) }] } });
export const toWho: Shot[] = [{ dur: 4, ...face(on(-0.3, 65.95, 1.74), -36, { h: 0.31, fov: 20 }), cast: [sage(65.95, N, { eyes: on(-0.4, 65, 1.62), then: [{ at: 0.2, yaw: S, eyes: HER_IN_SKY }] }, -0.3)], line: say(V, 55, 55, 'Her eyes where shining brighter than the Star;', 'Her eyes were brighter than that star.'), film: { focus: 'virgil' } }];

/** The lawn, thirteen hundred years grey. Virgil sits at its middle; she comes down before him. src/render/props/wood/lawn.ts lays it and moves her light. */
export const LAWN = v(0, -300, 0), HER = v(2.5, 0, -0.7);
const l = (x: number, y: number, z: number): V3 => v(LAWN.x + x, LAWN.y + y, LAWN.z + z), FACE = l(HER.x, 1.62, HER.z);
const guide = (o: Partial<Cast> = {}): Cast => ({ who: 'virgil', p: l(0, 0, 0), yaw: -1.3, eyes: FACE, ...o });
const shades = ([[-5, -4.5, 0.6, 'sit'], [-7.5, 2, -1, 'sit'], [4.8, -8, 2.6, 'stand'], [-3, -9, 0.2, 'stand'], [8.6, -4.5, 1.2, 'sit'], [-9, -7, -0.4, 'weep']] as [number, number, number, Pose][]).map(([x, z, yaw, pose], i): Cast => ({ who: `shade#${i + 1}`, p: l(x, 0, z), yaw, pose }));
const lit = (power: number, at = 0) => ({ at, glow: { p: l(HER.x - 0.5, 1.7, HER.z + 0.1), colour: 0xffe2b0, power, radius: 13, secs: 40 } });
/** Virgil's face on the lawn, sitting and on his feet, and Dante under the crag where she knows him to be. */
const SITS = l(0, 1.14, 0), RISEN = l(0, 1.62, 0), LOST = v(-6.5, 0, 14);
const weeping = (o: Partial<Cast> = {}): Cast => ({ who: 'dante', p: LOST, yaw: E, pose: 'weep', ...o });
// lawn.ts lays the place and moves her light by `cue`: shot 0 is her coming, 1 to 7 she stands there, 13 is Dante in the wood.
export const errand: Shot[] = [
  { dur: 3.8, from: l(4.2, 1.0, 6.2), to: l(3.7, 0.96, 5.5), look: l(-0.3, 0.75, 0), fov: 32, cue: [0, 0.34], cast: [guide({ pose: 'sit', eyes: l(0.6, 0, 1) }), ...shades], line: say(V, 52, 52, 'Among those was I who are in suspense,', 'I was among those who hang between Heaven and Hell.'), film: { cut: 'dip', focus: 'virgil', soft: 0.6 } },
  // He has not had a shadow since he died.
  ...over(say(V, 53, 54, 'And a fair, saintly Lady called to me\nIn such wise, I besought her to command me.', 'A lady called me, so blessed and so lovely that I begged her to command me.'),
    { dur: 2.6, ...face(SITS, 62, { h: 0.29, fov: 20, push: 0.1 }), cue: [0.34, 0.62], cast: [guide({ pose: 'sit', eyes: l(0.6, 0, 1), then: [{ at: 0.4, eyes: l(HER.x, 4, HER.z) }] })], film: { cut: 'cut', focus: 'virgil', beats: [lit(6, 0.35), { at: 0.35, sound: { name: 'bellfar', db: -6, rate: 1.5 } }] } },
    { dur: 3.4, from: l(-2.0, 1.3, 2.7), to: l(-1.85, 1.35, 2.55), look: l(1.6, 1.25, -0.5), fov: 32, cue: [0.62, 0.99], cast: [guide({ pose: 'sit', then: [{ at: 0.35, pose: 'stand' }] })], film: { focus: FACE, soft: 0.6, beats: [lit(10)] } }),
  ...over(say(B, 61, 63, 'A friend of mine, and not the friend of fortune,\nUpon the desert slope is so impeded\nUpon his way, that he has turned through terror,', 'my friend, who was never fortune’s friend, is stopped on the empty hillside. He has turned back in terror.'),
    { dur: 2.6, from: l(-1.2, 1.66, 0.9), to: l(-1.05, 1.66, 0.82), look: l(2.3, 1.36, -0.62), fov: 26, cue: [3, 3.9], cast: [guide()], film: { focus: FACE, soft: 0.7, beats: [lit(9)] } },
    { dur: 3.3, from: l(1.02, 1.5, 0.12), to: l(1.12, 1.5, 0.06), look: l(2.5, 1.53, -0.7), fov: 17, cue: [4, 4.9], film: { focus: FACE, beats: [lit(9)] } },
    { dur: 3.2, from: v(-0.6, 5.6, 22), to: v(-1.2, 5.2, 21.2), look: v(-6.3, 0.9, 14), fov: 26, cue: [13, 13.9], cast: [weeping()], film: { cut: 'cut', focus: 'dante', soft: 0.3 } }),
  ...over(say(B, 64, 65, 'And may, I fear, already be so lost,\nThat I too late have risen to his succour,', 'And I fear he is already so lost that I have risen too late to help him.'),
    { dur: 3, from: l(0.6, 0.95, 1.5), to: l(0.75, 0.97, 1.35), look: l(2.45, 1.32, -0.65), fov: 25, cue: [5, 5.9], film: { cut: 'cut', focus: FACE, beats: [lit(9)] } },
    { dur: 3.1, ...face(RISEN, 66, { h: 0.34, fov: 18, push: 0.1 }), cue: [6, 6.9], cast: [guide()], film: { focus: 'virgil', beats: [lit(9)] } }),
  ...over(say(B, 70, 72, 'Beatrice am I, who do bid thee go;\nI come from there, where I would fain return;\nLove moved me, which compelleth me to speak.', 'I am Beatrice, who sends you. Love moved me, and love makes me speak.'),
    { dur: 3.2, from: l(0.85, 1.52, 0.6), to: l(1.0, 1.52, 0.5), look: l(2.5, 1.57, -0.7), fov: 15, cue: [7, 7.9], film: { focus: FACE, beats: [lit(9)] } },
    { dur: 3.3, from: l(1.2, 1.2, 7.6), to: l(1.2, 1.18, 7), look: l(1.2, 1.0, 0), fov: 28, cue: [6, 6.9], cast: [guide(), ...shades], film: { focus: 'virgil', soft: 0.6, beats: [lit(9)] } }),
];
/** Where the three ladies begin in lawn.ts's count. */
export const LADIES = 8;
export const ladies: Shot[] = [
  ...over(say(B, 94, 96, 'A gentle Lady is in Heaven, who grieves\nAt this impediment, to which I send thee,\nSo that stern judgment there above is broken.', 'There is a gentle lady in Heaven who grieves for him, so that hard judgment is broken there above.'),
    { dur: 2.6, from: l(-1.2, 1.66, 1.1), to: l(-1.05, 1.66, 1), look: l(2.3, 1.3, -0.62), fov: 28, cue: [0, 0.9], cast: [guide()], film: { cut: 'cut', focus: FACE, beats: [lit(9)] } },
    { dur: 3.6, from: l(0.4, 0.8, 4.2), look: l(1.9, 1.7, -0.6), lookTo: l(2.6, 9, -3), fov: 40, cue: [3, 3.9], film: { soft: 0, beats: [lit(9), { at: 0.12, shaft: { p: l(HER.x + 1.3, 0, HER.z - 1.1), wide: 1.3, high: 60, rise: 1.8, secs: 40, colour: 0xdfeaff }, sound: { name: 'bellfar', db: -4, rate: 2 } }] } },
    { dur: 2.4, ...face(RISEN, 80, { h: 0.31, fov: 20 }), cue: [3.9, 3.99], cast: [guide({ eyes: l(HER.x, 9, -2) })], film: { focus: 'virgil', beats: [lit(12)] } }),
  ...over(say(B, 100, 102, 'Lucia, foe of all that cruel is,\nHastened away, and came unto the place\nWhere I was sitting with the ancient Rachel.', 'She called on Lucy, and Lucy, who hates all cruelty, came to me:'),
    { dur: 3.8, from: l(-0.6, 1.4, 3), to: l(-0.3, 1.4, 2.8), look: l(3.1, 1.3, -0.3), fov: 30, cue: [4, 4.6], film: { focus: FACE, beats: [lit(9)] } },
    { dur: 2.4, ...face(RISEN, 70, { h: 0.33, fov: 19, push: 0.1 }), cue: [4.6, 4.7], cast: [guide()], film: { focus: 'virgil', beats: [lit(12)] } },
    { dur: 2.8, from: l(-1.7, 1.62, 1.75), to: l(-1.5, 1.62, 1.65), look: l(2.6, 1.3, -0.45), fov: 32, cue: [4.7, 4.99], cast: [guide()], film: { focus: FACE, soft: 0.6, beats: [lit(9)] } }),
  // Under her words he is where they left him.
  ...over(say('Lucia', 103, 107, '“Beatrice” said she, “the true praise of God,\nWhy succourest thou not him, who loved thee so,\nFor thee he issued from the vulgar herd?\nDost thou not hear the pity of his plaint?\nDost thou not see the death that combats him', 'Beatrice, why do you not help the man who loved you so much? Do you not hear him weeping? Do you not see the death he is fighting?'),
    { dur: 3.6, from: v(-0.4, 7.5, 21), to: v(-1.4, 5.8, 20), look: v(-6.5, 0.6, 14), fov: 32, cue: [5, 5.3], cast: [weeping()], film: { cut: 'cut', focus: 'dante', beats: [{ at: 0.3, sound: { name: 'r_breath', p: v(-6.5, 1, 14), db: 0 } }] } },
    { dur: 3.6, from: v(-4.2, 0.9, 15.9), to: v(-4.4, 0.9, 15.75), look: v(-6.3, 1.22, 14), fov: 25, cue: [5.3, 5.5], cast: [weeping()], film: { focus: 'dante', beats: [lamp(-4.9, 1.7, 15), { at: 0.4, sound: { name: 'r_breath', p: v(-6.5, 1, 14), db: 1 } }] } },
    { dur: 3, from: v(-3.9, 0.6, 12.2), to: v(-4, 0.6, 12.3), look: v(-7, 1.32, 14.2), fov: 34, cue: [5.5, 5.7], cast: [weeping()], film: { focus: v(-14, 1.5, 16), soft: 0.5, beats: [{ at: 0.2, sound: { name: 'g_step', p: v(-16, 0, 16), db: 0 } }, { at: 0.5, sound: { name: 'g_growl', p: v(-16, 1, 16), db: 0 } }] } },
    { dur: 4, from: l(0.85, 1.52, 0.45), to: l(1.1, 1.52, 0.3), look: l(2.5, 1.57, -0.7), fov: 15, cue: [4.95, 4.99], film: { cut: 'cut', focus: FACE, beats: [lit(9)] } }),
  ...over(say(V, 115, 117, 'After she thus had spoken unto me,\nWeeping, her shining eyes she turned away;\nWhereby she made me swifter in my coming;', 'And when she had said this, she turned away her shining eyes, in tears. So I came all the faster.'),
    { dur: 3.6, from: l(1.3, 1.5, 1.0), to: l(1.42, 1.5, 0.86), look: l(2.5, 1.55, -0.7), fov: 17, cue: [6, 6.99], film: { cut: 'cut', focus: FACE, beats: [lit(9)] } },
    foot<Shot>({ dur: 3, ...face(up(-0.3, 65.95), -40, { h: 0.31, fov: 20 }), cue: [7, 7.9], cast: [sage(65.95, 2.4, { eyes: HER_IN_SKY, then: [{ at: 0.7, eyes: on(-0.4, 65, 1.62), yaw: N }] }, -0.3)], film: { cut: 'dip', focus: 'virgil' } }),
    foot<Shot>({ dur: 2.4, ...face(up(-0.4, 65), 40, { h: 0.33, fov: 19, push: 0.08 }), cue: [7, 7.9], cast: [son(65, S, { eyes: on(-0.3, 65.95, 1.62) })], film: { focus: 'dante' } })),
];

/** At his boots, in the cold grass. */
export const FLOWER = foot(on(-0.75, 65.55));
/** `cue` counts for lawn.ts: the flower opens in shot 3. */
export const yes: Shot[] = foot<Shot[]>([
  ...over(say(V, 121, 121, 'What is it, then?  Why, why dost thou delay?', 'So what is it? Why? Why do you wait?'),
    { dur: 2.5, ...face(up(-0.3, 65.95), 226, { h: 0.33, fov: 20 }), cue: [0, 0.5], cast: [sage(65.95, N, { eyes: on(-0.4, 65, 1.62) }, -0.3)], film: { focus: 'virgil' } },
    { dur: 2.3, ...face(up(-0.4, 65), 42, { h: 0.34, fov: 18 }), cue: [0.5, 0.9], cast: [son(65, S, { eyes: on(-0.3, 65.95, 1.62) })], film: { focus: 'dante' } }),
  ...over(say(V, 123, 125, 'Daring and hardihood why hast thou not,\nSeeing that three such Ladies benedight\nAre caring for thee in the court of Heaven,', 'Where is your daring? Where is your freedom, when three such ladies care for you in the court of Heaven?'),
    { dur: 3, from: on(-3.2, 64.2, 1.5), to: on(-3, 64.3, 1.5), look: on(-0.3, 65.6, 1.42), fov: 30, cue: [1, 1.4], cast: [son(65, S, { eyes: 'virgil' }), sage(65.95, N, { eyes: 'dante', then: [{ at: 0.35, pose: 'point', yaw: 2.6, eyes: HER_IN_SKY }] }, -0.3)], film: { focus: 'virgil' } },
    { dur: 2.6, from: on(-0.9, 63.4, 1.5), to: on(-0.85, 63.6, 1.55), look: v(0, 40, 140), fov: 40, cue: [1.4, 1.6], cast: [son(65, S, { eyes: HER_IN_SKY })], film: { exact: true, focus: HER_IN_SKY, soft: 0.4 } },
    { dur: 3.4, ...face(up(-0.4, 65), 34, { h: 0.34, fov: 18, push: 0.1, up: 0.1 }), cue: [1.6, 1.9], cast: [son(65, S, { eyes: HER_IN_SKY })], film: { focus: 'dante', beats: [{ at: 0, glow: { p: on(0.4, 66.6, 2.6), colour: 0xdfe8ff, power: 3, radius: 5, secs: 20 } }] } }),
  // His hands, as when he woke. They are steady.
  { dur: 2.6, from: on(-1.4, 66.2, 1.62), to: on(-1.3, 66.05, 1.6), look: on(-0.4, 65.2, 1.02), fov: 33, cue: [2, 2.9], cast: [son(65, S, { pose: 'hands', eyes: on(-0.4, 65.4, 1.05) })], film: { focus: on(-0.4, 65.35, 1.15) } },
  ...over(say(D, 127, 129, 'Even as the flowerets, by nocturnal chill,\nBowed down and closed, when the sun whitens them,\nUplift themselves all open on their stems;', 'As little flowers, bowed and shut by the frost of night, straighten when the sun whitens them, all open on their stems,'),
    { dur: 6.6, from: on(-1.12, 66.35, 0.34), to: on(-0.98, 66.02, 0.28), look: on(-0.72, 65.5, 0.16), fov: 30, cue: [3, 3.8], cast: [son(65, S)], film: { focus: v(FLOWER.x, FLOWER.y + 0.2, FLOWER.z), exact: true, beats: [{ at: 0.25, glow: { p: on(-0.9, 66, 1), colour: 0xfff0d0, power: 2.5, radius: 4, secs: 12 } }] } },
    { dur: 3.4, ...face(up(-0.4, 65), 34, { h: 0.28, fov: 20, up: -0.55 }), cue: [3.8, 3.99], cast: [son(65, S, { eyes: on(-0.75, 65.55, 0.1) })], film: { focus: 'dante', beats: [{ at: 0, glow: { p: on(-0.9, 66.2, 0.9), colour: 0xfff0d0, power: 2.5, radius: 4, secs: 12 } }] } }),
  { dur: 4, ...face(up(-0.4, 65), 28, { h: 0.31, fov: 20, up: -0.25, push: 0.1 }), cue: [4, 4.9], cast: [son(65, S, { eyes: on(-0.75, 65.55, 0.1), then: [{ at: 0.35, eyes: v(0, 30, 140) }] })], line: say(D, 130, 131, 'Such I became with my exhausted strength,\nAnd such good courage to my heart there coursed,', 'so I did, with my tired courage.'), film: { focus: 'dante', beats: [{ at: 0.2, glow: { p: on(0.2, 66.5, 2.2), colour: 0xffe6c0, power: 3, radius: 5, secs: 20 } }] } },
  // He holds out his arm, as soldiers do.
  { dur: 3.7, from: on(3.1, 65.3, 1.5), to: on(2.7, 65.34, 1.46), look: on(-0.35, 65.48, 1.36), fov: 32, cue: [5, 5.9], cast: [son(65, S, { eyes: 'virgil', then: [{ at: 0.15, pose: 'offer' }] }), sage(65.95, N, { eyes: 'dante', then: [{ at: 0.4, pose: 'offer' }] }, -0.36)], line: say(D, 139, 139, '“Now go, for one sole will is in us both,', 'Go on, then. There is one will in the two of us.'), film: { focus: 'dante' } },
  { dur: 4.1, ...face(up(-0.4, 65), 46, { h: 0.33, fov: 19, push: 0.08 }), cue: [6, 6.9], cast: [son(65, S, { eyes: on(-0.36, 65.95, 1.62), pose: 'offer' })], line: say(D, 140, 140, 'Thou Leader, and thou Lord, and Master thou.”', 'You are my leader, my lord, my master.'), film: { focus: 'dante' } },
  // This time it is he who goes first, and Virgil who has to catch up.
  { dur: 4, from: on(-1.7, 61.4, 1.7), to: on(-1.5, 61, 2.1), look: on(-0.2, 72, 0.9), lookTo: on(-0.2, 76, 0.4), fov: 34, cue: [7, 7.9], cast: [son(65, S, { eyes: on(0, 96, 1), then: [go(0.04, 1, -0.4, 72.5, S)] }, -0.7), sage(66, N, { eyes: 'dante', then: [{ at: 0.3, yaw: S }, go(0.42, 1, 0.9, 71, S)] }, 0.6)], film: { focus: 'dante', soft: 0.3 } },
]);
