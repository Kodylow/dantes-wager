import { at } from '../levels/kit.ts';
import { APART, BALCONY, DAIS, DOWN, EMPTY, H, LAST, pol, SEAT, STAIR } from '../levels/limbo/castle.ts';
import { ORPHEUS, STONE } from '../levels/limbo/descent.ts';
import { face, over, toward } from './frame.ts';
import type { Act, Cast, Line, Scene, Shot } from './types.ts';

const V = 'Virgil', D = 'Dante';
const say = (who: string, a: number, b: number, text: string, plain: string): Line => ({ who, text, ref: [4, a, b], plain });
const son = (x: number, y: number, z: number, yaw = 0, o: Partial<Cast> = {}): Cast => ({ who: 'dante', p: at(x, y, z), yaw, ...o }), sage = (x: number, y: number, z: number, yaw = 0, o: Partial<Cast> = {}): Cast => ({ who: 'virgil', p: at(x, y, z), yaw, ...o });
const go = (from: number, by: number, x: number, y: number, z: number, yaw?: number): Act => ({ at: from, by, to: at(x, y, z), yaw });
/** A hand that is not steady: it shakes about a point for a while. */
const shakes = (x: number, y: number, z: number, from: number, till: number, n: number): Act[] => Array.from({ length: n }, (_, i) => ({ at: from + (till - from) * i / n, hand: at(x + Math.sin(i * 2.4) * 0.016, y + Math.cos(i * 3.1) * 0.02, z + Math.sin(i * 1.7) * 0.014) }));
/** A little light on a face that has its back to the fire. */
const warm = (p: Cast['p'], power = 4, colour = 0xffd2a0) => ({ at: 0, glow: { p, colour, power, radius: 6, secs: 40 } });
/** The light that broke in, still standing on the seat as the shot begins. */
const stands = (secs: number) => ({ at: 0, shaft: { p: off(EMPTY.a, 19, 0, -0.5), wide: 9, high: 110, rise: 0.01, secs, sign: 9 }, glow: { p: off(EMPTY.a, 18.2, 0, 4.5), colour: 0xffedc8, power: 420, radius: 45, secs: secs * 2.2 } });
/** The one green place in the grey field: where she stood when she came to fetch him (Canto 2). props/limbo/light.ts grows it. */
export const GREEN = at(1.35, 0, 235.2);
const dante = (x: number, y: number, z: number, yaw = 0, pose?: Cast['pose'], to?: Cast['to']): Cast => ({ who: 'dante', p: at(x, y, z), yaw, pose, to });
const virgil = (x: number, y: number, z: number, yaw = 0, pose?: Cast['pose'], to?: Cast['to']): Cast => ({ who: 'virgil', p: at(x, y, z), yaw, pose, to });
const S = H[7], back = LAST.a, off = (a: number, r: number, t = 0, y = 0) => pol(a, r, t, S + y);
/** From the middle of the summit toward the empty seat. */
const THRONE = off(EMPTY.a, 19, 0, 3), OUT = Math.atan2(-(THRONE.x), -(THRONE.z));
/** On a company's dais: `out` metres outward from its middle, `t` along it, `y` above it. */
const up = (c: keyof typeof DAIS, out: number, t: number, y: number) => pol(DAIS[c], SEAT.r + out, t, SEAT.y + y);
const six = (z: number, to?: number): Cast[] => [['homer', -4], ['horace', -2.4], ['ovid', -0.8], ['dante', 0.8], ['virgil', 2.4], ['lucan', 4]].map(([who, x]) => ({ who: who as string, p: at(x as number, 0, z + Math.abs((x as number) - 0.4) * 0.35), yaw: 0, to: to === undefined ? undefined : at(x as number, 0, to + Math.abs((x as number) - 0.4) * 0.35) }));
const four = (z: number, to: number): Cast[] => [['homer', 0, 0], ['horace', -1.9, -2], ['ovid', 1.7, -2.6], ['lucan', -0.2, -4.4]].map(([who, x, dz]) => ({ who: who as string, p: at(x as number, 0, z + (dz as number)), yaw: Math.PI, to: at(x as number, 0, to + (dz as number)) }));

const words = (...l: Line[]): Shot[] => l.map(line => ({ dur: 1, from: at(0, 1.6, 240), look: at(0, 1.6, 230), line }));
/** Their faces, standing, and a lens on one who speaks to the other: `side` keeps it on one side of the two of them. */
const eye = (p: Cast['p']) => at(p.x, p.y + 1.62, p.z), turned = (a: Cast['p'], b: Cast['p'], side: number) => toward(a, b) + side;
// On the brink: he behind, the poet before him with his back turned.
const W1 = at(-0.6, 12, 284.3), W2 = at(1, 12, 282.4), VALLEY = at(0, 8, 200);
// By the green place.
const G1 = at(-0.6, 0, 238.3), G2 = at(1.3, 0, 237.1);
// Before the poets.
const P1 = at(-0.6, 0, 180), P2 = at(1.1, 0, 179), Q1 = at(-0.7, 0, 179.2), Q2 = at(1.5, 0, 177.1);
// On the summit, asking; and then before the empty seat.
const A1 = off(back, 13.2, -0.8), A2 = off(back, 11.8, 0.9), T1 = off(EMPTY.a, 10.4, 1.7), T2 = off(EMPTY.a, 10.7, -1.6), T3 = off(EMPTY.a, 10.2, 0.6), SEATED = off(EMPTY.a, 19, 0, 1.4), OUTWARD = toward(T2, off(EMPTY.a, 19));
const asks = (o: Partial<Cast> = {}): Cast => ({ who: 'dante', p: A1, yaw: back * Math.PI / 180 - 0.6, eyes: 'virgil', ...o }), hears = (o: Partial<Cast> = {}): Cast => ({ who: 'virgil', p: A2, yaw: back * Math.PI / 180 + 0.2, eyes: SEATED, ...o });
/** The light breaks in halfway through one count, cut here into two pictures. */
const BREAKS = 0.5;

const scenes: Scene[] = [
  {
    id: 'limbo.wake', canto: '4.1-22',
    teach: { point: 'Virgil goes pale. Dante takes it for fear; it is pity, for the place is his own.', source: 'Inferno 4.13-21, 4.39' },
    shots: [
      { dur: 5.6, from: at(1.8, 12.5, 304.2), to: at(1.5, 12.6, 304.4), look: at(-0.1, 12.42, 306), fov: 34, line: say(D, 1, 2, 'Broke the deep lethargy within my head\nA heavy thunder,', 'A heavy thunder broke the deep sleep in my head.'), cast: [son(0, 12, 306.5, 0.3, { pose: 'wake', eyes: at(0, 12.4, 290) })], film: { cut: 'dip', focus: 'dante', black: [0.12, 0.3], beats: [{ at: 0.05, shake: 1.1, secs: 1.6, sound: { name: 'thunder', p: at(0, 0, 280), db: 5 } }] } },
      ...over(say(D, 7, 9, 'True is it, that upon the verge I found me\nOf the abysmal valley dolorous,\nThat gathers thunder of infinite ululations.', 'The truth is that I found myself on the brink of the valley of pain, where thunder gathers out of endless cries.'),
        { dur: 3, ...face(eye(W1), 168, { h: 0.31, fov: 19, push: 0.1 }), cast: [son(-0.6, 12, 285.2, 0, { to: W1, eyes: at(0, 6, 240) })], film: { focus: 'dante', beats: [warm(at(0.4, 14.6, 282.2), 3, 0xc8d4e4)] } },
        { dur: 5, from: at(3.2, 14, 288.6), to: at(2.6, 14.8, 289.6), look: at(0, 13.4, 270), lookTo: at(0, 16, 200), fov: 46, cast: [son(-0.6, 12, 284.3, 0, { eyes: at(0, 4, 240) }), sage(1, 12, 282.4, 0, { eyes: VALLEY })], film: { soft: 0, beats: [{ at: 0.2, sound: { name: 'gust', p: at(0, 4, 250), db: 3, rate: 0.7 } }] } }),
      // He says it to the dark, with his back to us.
      { dur: 3.6, from: at(1.9, 13.55, 285.1), to: at(1.8, 13.55, 284.9), look: at(0.9, 13.45, 282), fov: 28, line: say(V, 13, 13, 'Let us descend now into the blind world,', 'Now let us go down into the blind world.'), cast: [sage(1, 12, 282.4, 0, { eyes: VALLEY })], film: { focus: 'virgil' } },
      // His hand, for two seconds, before he puts it away.
      { dur: 4.6, from: at(-0.1, 13.2, 281.1), to: at(0, 13.18, 281.2), look: at(0.8, 13.02, 282.1), fov: 27, line: say(V, 15, 15, 'I will be first, and thou shalt second be.', 'I will be first, and you second.'), cast: [sage(1, 12, 282.4, 0, { eyes: VALLEY, hand: at(0.76, 13.12, 282.05), then: [...shakes(0.76, 13.12, 282.05, 0.05, 0.66, 22), { at: 0.68, eyes: at(0.76, 13.1, 282) }, { at: 0.74, hand: null }, { at: 0.86, eyes: VALLEY }] })], film: { exact: true, focus: at(0.8, 13.15, 282.1), soft: 0.6 } },
      ...over(say(D, 17, 18, 'How shall I come, if thou art afraid,\nWho’rt wont to be a comfort to my fears?', 'How can I come, if you are afraid? You, who have always been my comfort?'),
        { dur: 3.4, ...face(eye(W1), turned(W1, W2, -26), { h: 0.32, fov: 19, push: 0.08 }), cast: [son(-0.6, 12, 284.3, -0.6, { eyes: at(0.8, 13.1, 282.1), then: [{ at: 0.25, eyes: 'virgil' }] }), sage(1, 12, 282.4, 0, { eyes: VALLEY })], film: { focus: 'dante', beats: [warm(at(1.6, 14.4, 284), 3, 0xc8d4e4)] } },
        { dur: 2.6, ...face(eye(W2), 196, { h: 0.31, fov: 19 }), cast: [sage(1, 12, 282.4, 0, { eyes: VALLEY }), son(-0.6, 12, 284.3, -0.6, { eyes: 'virgil' })], film: { focus: 'virgil', beats: [warm(at(0.4, 14.4, 280.4), 3, 0xc8d4e4)] } }),
      ...over(say(V, 19, 21, 'The anguish of the people\nWho are below here in my face depicts\nThat pity which for terror thou hast taken.', 'The anguish of the people down here paints on my face the pity that you take for fear.'),
        { dur: 4.6, ...face(eye(W2), turned(W2, W1, 26), { h: 0.3, fov: 19, push: 0.08 }), cast: [sage(1, 12, 282.4, 2.1, { eyes: at(0.2, 13, 284.6), then: [{ at: 0.1, eyes: at(-0.6, 13.6, 284.3), yaw: 2.4 }] })], film: { focus: 'virgil', beats: [warm(at(1, 14.4, 284.8), 3, 0xc8d4e4)] } },
        { dur: 3, ...face(eye(W1), turned(W1, W2, -26), { h: 0.35, fov: 18, push: 0.1 }), cast: [son(-0.6, 12, 284.3, -0.6, { eyes: 'virgil', then: [{ at: 0.5, eyes: at(-0.1, 13, 283.4) }] })], film: { focus: 'dante', beats: [warm(at(1.6, 14.4, 284), 3, 0xc8d4e4)] } }),
      // He is walking before he has finished the sentence.
      { dur: 4.4, from: at(0.2, 14.2, 289), to: at(0.2, 15.2, 290.4), look: at(0.2, 12.9, 281), lookTo: at(0, 11, 274), fov: 40, line: say(V, 22, 22, 'Let us go on, for the long way impels us.', 'Let us go. The long road drives us on.'), cast: [sage(1, 12, 282.4, 2.4, { eyes: 'dante', then: [{ at: 0.02, yaw: 0, eyes: at(0, 4, 240) }, go(0.08, 0.95, 0.5, 12, 279, 0)] }), son(-0.6, 12, 284.3, -0.6, { eyes: 'virgil', then: [go(0.4, 1, -0.4, 12, 282, 0)] })], film: { focus: 'virgil', soft: 0.3 } },
    ],
  },
  {
    id: 'limbo.sighs', canto: '4.25-45',
    teach: { point: 'No torment, no fault, only the lack of one thing: to want the good for ever, and to know it will not come. Virgil is one of them.', source: 'Inferno 4.25-42' },
    shots: [
      // He has been waiting to be asked, and dreading it.
      ...over(say(V, 31, 32, 'Thou dost not ask\nWhat spirits these, which thou beholdest, are?', 'You do not ask me who these souls are?'),
        { dur: 3.6, from: at(-0.4, 1.5, 236.2), to: at(-0.4, 1.5, 235), look: at(0.4, 1.36, 241.4), lookTo: at(0.4, 1.36, 240), fov: 30, cast: [sage(0.95, 0, 241, 0, { eyes: at(1, 1.4, 230), then: [go(0, 1, 0.95, 0, 239, 0), { at: 0.35, eyes: 'dante' }] }), son(-0.7, 0, 242, 0, { eyes: at(-6, 1.4, 236), then: [go(0, 1, -0.7, 0, 240, 0)] })], film: { focus: 'virgil' } },
        { dur: 2.6, ...face(at(-0.7, 1.62, 240), 158, { h: 0.31, fov: 19 }), cast: [son(-0.7, 0, 240, 0, { eyes: at(-6, 1.4, 236), then: [{ at: 0.35, eyes: 'virgil' }] }), sage(0.95, 0, 239, 0, { eyes: 'dante' })], film: { focus: 'dante', beats: [warm(at(0.2, 2.4, 237.6), 3, 0xc8d4e4)] } }),
      // He is stating a law.
      ...over(say(V, 34, 35, 'they sinned not; and if they merit had,\n’Tis not enough, because they had not baptism', 'They did not sin. And if they have merit, it is not enough, for they had no baptism.'),
        { dur: 4, ...face(at(0.95, 1.62, 239), 146, { h: 0.31, fov: 19, to: at(1.15, 1.62, 237.95) }), cast: [sage(0.95, 0, 239, 0, { eyes: at(5, 1.4, 232), to: at(1.15, 0, 237.95) })], film: { path: 'line', focus: 'virgil', beats: [warm(at(2, 2.4, 235.6), 3, 0xc8d4e4)] } },
        { dur: 3.4, from: at(-9, 1.7, 229), to: at(-7.6, 1.7, 228.4), look: at(1, 1.3, 222), lookTo: at(2, 1.3, 221), fov: 34, film: { soft: 0.2 } }),
      // One patch of grass that is still green. He stands at the edge of it, and does not step on it.
      { dur: 3.6, from: at(0.75, 0.42, 232.5), to: at(0.85, 0.5, 232.8), look: at(1.15, 0.62, 236.6), fov: 40, cast: [sage(1.3, 0, 237.1, 0, { eyes: at(5, 1.4, 232), then: [{ at: 0.12, eyes: GREEN }] }), son(-0.6, 0, 238.3, 0, { eyes: 'virgil', then: [{ at: 0.5, eyes: GREEN }] })], film: { focus: GREEN, soft: 0.5, beats: [warm(at(0.9, 0.9, 234.2), 0.9, 0xd8efb0)] } },
      { dur: 4.4, ...face(eye(G2), 194, { h: 0.29, fov: 18, up: 0.06, push: 0.08 }), line: say(V, 39, 39, 'And among such as these am I myself.', 'And I am one of these myself.'), cast: [sage(1.3, 0, 237.1, 0, { eyes: at(1.35, 0.4, 234.4), then: [{ at: 0.6, eyes: at(1.6, 1.8, 228) }] })], film: { focus: 'virgil', beats: [warm(at(0.8, 2.4, 235), 3, 0xc8d4e4)] } },
      ...over(say(V, 41, 42, 'Lost are we and are only so far punished,\nThat without hope we live on in desire.', 'We are lost, and our only punishment is this: that without hope we live in longing.'),
        { dur: 3, ...face(eye(G1), 152, { h: 0.33, fov: 19, push: 0.08 }), cast: [son(-0.6, 0, 238.3, -0.6, { eyes: 'virgil' })], film: { focus: 'dante', beats: [warm(at(0.4, 2.4, 235.8), 3, 0xc8d4e4)] } },
        { dur: 5, from: at(2.9, 1.7, 239.5), to: at(2.8, 2.2, 240.7), look: at(0.7, 1.1, 236.4), lookTo: at(0.5, 1.9, 225), fov: 40, cast: [sage(1.3, 0, 237.1, 0, { eyes: at(1.6, 1.8, 220) }), son(-0.6, 0, 238.3, -0.6, { eyes: 'virgil' })], film: { focus: 'virgil', soft: 0.4 } }),
      // He puts out a hand, and lets it fall.
      ...over(say(D, 43, 43, 'Great grief seized on my heart when this I heard,', 'A great grief took my heart when I heard him.'),
        { dur: 3.6, from: at(-1.7, 1.5, 234.9), to: at(-1.6, 1.5, 235), look: at(0.42, 1.3, 237.7), fov: 36, cast: [sage(1.3, 0, 237.1, 0, { eyes: at(1.6, 1.8, 220) }), son(-0.6, 0, 238.3, -1.0, { eyes: 'virgil', then: [{ at: 0.15, hand: at(0.0, 1.3, 237.95) }, { at: 0.72, hand: null }] })], film: { focus: 'dante' } },
        { dur: 3, ...face(eye(G1), 158, { h: 0.35, fov: 18, push: 0.08 }), cast: [son(-0.6, 0, 238.3, -0.6, { eyes: 'virgil', then: [{ at: 0.35, eyes: at(-0.3, 0.7, 236.9) }] })], film: { focus: 'dante', beats: [warm(at(0.4, 2.4, 235.8), 3, 0xc8d4e4)] } }),
    ],
  },
  {
    id: 'limbo.poets', canto: '4.68-108',
    teach: { point: 'The highest honour the world can give, given to Dante, by men who cannot leave.', source: 'Inferno 4.80-102' },
    shots: [
      ...over(say(D, 68, 69, 'I saw a fire\nThat overcame a hemisphere of darkness.', 'I saw a fire that held back half a sphere of darkness.'),
        { dur: 2.8, ...face(at(-0.6, 1.62, 181.4), 170, { h: 0.31, fov: 19, to: eye(P1) }), cast: [son(-0.6, 0, 181.4, 0, { eyes: at(0, 24, 60), to: P1 })], film: { path: 'line', focus: 'dante', beats: [warm(at(0.6, 2.6, 177.6), 5)] } },
        { dur: 4.4, from: at(5, 1.2, 190), to: at(4, 1.3, 188), look: at(0, 9, 150), lookTo: at(0, 22, 60), fov: 54, cast: [son(-0.6, 0, 180, 0, { eyes: at(0, 30, 60) }), sage(1.1, 0, 181.4, 0, { eyes: at(0, 30, 60), then: [go(0, 0.8, 1.1, 0, 179, 0)] })], film: { soft: 0 } }),
      // Somebody has missed him.
      ...over(say('A voice', 80, 81, 'All honour be to the pre-eminent Poet;\nHis shade returns again, that was departed.', 'Honour the great poet! His shade is coming back, that had gone from us.'),
        { dur: 3.8, ...face(eye(P2), 190, { h: 0.28, fov: 19, up: 0.05, push: 0.08 }), cast: [sage(1.1, 0, 179, 0, { eyes: at(1.1, 0.4, 177), then: [{ at: 0.3, eyes: at(0, 1.7, 160) }] })], film: { focus: 'virgil', beats: [warm(at(0.4, 2.6, 176.6), 4)] } },
        { dur: 2.8, ...face(eye(P1), turned(P1, P2, 32), { h: 0.32, fov: 19 }), cast: [son(-0.6, 0, 180, -0.4, { eyes: at(0, 1.6, 160), then: [{ at: 0.3, eyes: 'virgil' }] }), sage(1.1, 0, 179, 0, { eyes: at(0, 1.7, 160) })], film: { focus: 'dante', beats: [warm(at(0.2, 2.6, 177.4), 5)] } }),
      ...over(say(V, 86, 88, 'Him with that falchion in his hand behold,\nWho comes before the three, even as their lord.\nThat one is Homer, Poet sovereign;', 'That is Homer, the sovereign poet. He comes first, with the sword in his hand.'),
        { dur: 3.8, from: at(3.1, 1.7, 180.6), to: at(2.8, 1.65, 180.3), look: at(0.2, 1.15, 168), fov: 32, cast: [...four(167, 171), sage(1.1, 0, 179, 0, { eyes: 'homer' }), son(-0.6, 0, 180, 0, { eyes: 'homer' })], film: { focus: 'homer', soft: 0.4 } },
        // The sword, and the hem of him, coming on.
        { dur: 2.8, from: at(1.4, 0.5, 177.2), to: at(1.4, 0.5, 177.4), look: at(0, 1.2, 171), lookTo: at(0, 1.2, 174), fov: 30, cast: four(171, 174), film: { focus: 'homer', soft: 0.5 } }),
      // We never see the smile. We see Dante see it.
      ...over(say(D, 97, 99, 'When they together had discoursed somewhat,\nThey turned to me with signs of salutation,\nAnd on beholding this, my Master smiled;', 'They talked a little together, and turned to me with a greeting. And my master smiled.'),
        { dur: 5, from: at(-1.9, 1.6, 180.9), to: at(-1.8, 1.6, 180.7), look: at(0.4, 1.25, 176.6), fov: 34, cast: [...four(175, 175).map((c, i): Cast => ({ ...c, to: undefined, yaw: i ? 2.4 : 2.7, eyes: 'virgil', then: [{ at: 0.56 + i * 0.05, eyes: at(-0.7, 1.6, 179.2), yaw: Math.PI }] })), sage(1.5, 0, 177.1, 0.2, { eyes: 'homer', then: [{ at: 0.86, eyes: at(-0.7, 1.6, 179.2), yaw: 2.5 }] })], film: { focus: 'homer', soft: 0.5 } },
        { dur: 3.6, ...face(eye(Q1), turned(Q1, Q2, 28), { h: 0.35, fov: 18, push: 0.1 }), cast: [son(-0.7, 0, 179.2, 0, { eyes: at(0, 1.6, 175), then: [{ at: 0.3, eyes: eye(Q2), yaw: -0.4 }] })], film: { focus: 'dante', beats: [warm(at(0.2, 2.6, 176.4), 5)] } }),
      // He walks taller, and rather too tall.
      ...over(say(D, 101, 102, 'they made me one of their own band;\nSo that the sixth was I, ’mid so much wit.', 'They made me one of their company, so that I was sixth among such minds.'),
        { dur: 4.2, from: at(-7, 1.9, 178), to: at(-4.4, 1.9, 178.6), look: at(0.5, 1.35, 171.6), fov: 36, cast: six(173.4, 171.4) },
        { dur: 3.2, ...face(at(0.8, 1.62, 171.54), 172, { h: 0.27, fov: 20, to: at(0.8, 1.62, 169.74) }), cast: six(171.4, 169.6), film: { path: 'line', focus: 'dante', beats: [warm(at(1.6, 2.8, 167), 5)] } }),
      { dur: 5.2, from: at(0, 2.4, 178), to: at(0, 11, 193), look: at(0, 3, 146), lookTo: at(0, 22, 60), fov: 54, line: say(D, 106, 107, 'We came unto a noble castle’s foot,\nSeven times encompassed with lofty walls,', 'We came to the foot of a noble castle, with seven high walls round it.'), cast: six(163.5, 159.5), film: { soft: 0 } },
    ],
  },
  {
    id: 'limbo.summit', canto: '4.111-113, 4.49-61',
    teach: { point: 'All that reason and virtue can build is here, and it is truly good, and it is not enough. Souls have left this place, but none by climbing.', source: 'Inferno 4.49-63, 4.111-134. We move the question of 4.49 to the summit; the walls as the seven liberal arts are an old gloss, not in the text' },
    shots: [
      { dur: 4, from: off(back, 21, 1.4, 1.5), to: off(back, 18, 1.1, 1.8), look: off(back, 0, 0, 4), fov: 48, line: { who: D, text: 'We came into a meadow of fresh verdure.', ref: [4, 111, 111] } },
      { dur: 3.6, ...face(eye(A1), turned(A1, A2, 30), { h: 0.33, fov: 19, push: 0.06 }), line: say(D, 46, 46, 'Tell me, my Master, tell me, thou my Lord,', 'Tell me, my master. Tell me, my lord.'), cast: [asks(), hears()], film: { focus: 'dante' } },
      ...over(say(D, 49, 50, 'Came any one by his own merit hence,\nOr by another’s, who was blessed thereafter?', 'Did anyone ever leave here, and then be blessed?'),
        { dur: 3.4, ...face(eye(A2), turned(A2, A1, -34), { h: 0.33, fov: 19 }), cast: [asks(), hears({ then: [{ at: 0.35, eyes: 'dante' }] })], film: { focus: 'virgil', beats: [warm(off(back, 14.2, 2, 2))] } },
        { dur: 2.8, from: off(back, 14.6, 2.6, 1.6), to: off(back, 14.5, 2.5, 1.6), look: off(back, 12.3, 0, 1.42), fov: 34, cast: [asks(), hears({ eyes: 'dante', then: [{ at: 0.4, eyes: SEATED }] })], film: { focus: 'virgil', beats: [warm(off(back, 14.2, 2, 2))] } }),
      // It has broken in here once. The dark over the castle splits, the light stands on the seat that is empty now, and what had waited there goes up it (4.52-61).
      ...over({ who: V, text: 'I was a novice in this state, When I saw hither come a Mighty One, With sign of victory incoronate.', ref: [4, 52, 54] },
        { dur: 6, from: off(EMPTY.a, 5.4, 0.6, 1.1), to: off(EMPTY.a, 6.5, 0.4, 1.15), look: off(EMPTY.a, 19, 0, 3), lookTo: off(EMPTY.a, 19, 0, 5.5), fov: 54, cast: [{ who: 'virgil', p: off(EMPTY.a, 11.2, -1.5), yaw: OUT, to: T2 }, { who: 'dante', p: T1, yaw: OUT }], film: { path: 'line', hand: 1.2, focus: off(EMPTY.a, 19, 0, 4), beats: [
          { at: 0.16 / BREAKS, shake: 0.5, secs: 1.6, sound: { name: 'g_earth', p: THRONE, db: 2 } },
          { at: 0.29 / BREAKS, sound: { name: 'g_inhale', p: THRONE, db: 2, rate: 0.6 } },
          { at: 0.34 / BREAKS, shaft: { p: off(EMPTY.a, 19, 0, -0.5), wide: 9, high: 110, rise: 0.3, secs: 23, sign: 9 }, sound: { name: 'thunder', p: THRONE, db: 5 } },
          { at: 0.368 / BREAKS, shake: 2.4, secs: 2, slow: [0.3, 0.8], glow: [{ p: off(EMPTY.a, 17.5, 0, 5), colour: 0xffedc8, power: 2600, radius: 60, secs: 7 }], burst: [{ p: off(EMPTY.a, 19, 0, 0.3), what: 'dust', size: 13, n: 40, wide: 6, deep: 6, tint: 0xb9a888 }, { p: off(EMPTY.a, 19, 0, 1), what: 'sparks', size: 16, n: 150, wide: 6, deep: 6, tint: 0xfff0cc }], rubble: { p: off(EMPTY.a, 19, 0, 0.3), n: 60, size: 0.8, speed: 9, wide: 6, deep: 6, floor: S }, sound: [{ name: 'g_shatter', p: THRONE, db: 5 }, { name: 'collapse', p: THRONE, db: 2 }, { name: 'horn', p: THRONE, db: -2, after: 0.5, rate: 1.5 }] },
        ] } },
        { dur: 2.6, ...face(eye(T1), OUTWARD + 24, { h: 0.33, fov: 19, up: -0.15 }), cast: [{ who: 'dante', p: T1, yaw: OUT, eyes: off(EMPTY.a, 19, 0, 8), hand: undefined }], film: { focus: 'dante', beats: [stands(20), warm(off(EMPTY.a, 13, 1.4, 3), 14, 0xffedc8)] } },
        { dur: 3.6, from: off(EMPTY.a, 9, 5.6, 0.5), to: off(EMPTY.a, 9.2, 5, 0.6), look: off(EMPTY.a, 17, -1.4, 4.4), lookTo: off(EMPTY.a, 17, -1.4, 6), fov: 56, cast: [{ who: 'virgil', p: T2, yaw: OUT, eyes: off(EMPTY.a, 19, 0, 7) }, { who: 'dante', p: T1, yaw: OUT, eyes: off(EMPTY.a, 19, 0, 7) }], film: { soft: 0.2, beats: [stands(17), ...[0.1, 0.4, 0.7].map(at => ({ at, burst: { p: off(EMPTY.a, 19, 0, 0.5), what: 'embers' as const, size: 20, n: 90, wide: 6, deep: 6, tint: 0xfff4d8 } }))] } }),
      // An old man, the oldest there is, is brought to his feet by the hand.
      ...over(say(V, 55, 56, 'Hence he drew forth the shade of the First Parent,\nAnd that of his son Abel, and of Noah,', 'He took from us the shade of our first father, and of Abel his son, and of Noah,'),
        { dur: 4.4, from: off(EMPTY.a, 12.6, 3.3, 0.75), to: off(EMPTY.a, 12.9, 3, 0.8), look: off(EMPTY.a, 17.2, -0.1, 1.3), fov: 34, cast: [{ who: 'shade#1', p: off(EMPTY.a, 17, 0.1), yaw: OUT, pose: 'kneel', eyes: off(EMPTY.a, 19.4, 0, 6), then: [{ at: 0.1, hand: off(EMPTY.a, 17.7, 0.3, 1.75) }, { at: 0.45, pose: 'stand', hand: off(EMPTY.a, 17.7, 0.2, 2.1) }] }, { who: 'shade#2', p: off(EMPTY.a, 16.3, -2), yaw: OUT, pose: 'kneel', eyes: off(EMPTY.a, 19.4, 0, 6) }, { who: 'shade#3', p: off(EMPTY.a, 16.4, 2.1), yaw: OUT, pose: 'weep' }], film: { focus: off(EMPTY.a, 17, 0.1, 1.3), soft: 0.4, beats: [stands(14)] } },
        { dur: 3.4, from: off(EMPTY.a, 12.2, -1.2, 0.8), to: off(EMPTY.a, 12.5, -1.1, 0.8), look: off(EMPTY.a, 16.6, 0.1, 1.5), fov: 44, cast: [{ who: 'shade#1', p: off(EMPTY.a, 17, 0.1), yaw: OUT, eyes: off(EMPTY.a, 19.4, 0, 6), hand: off(EMPTY.a, 17.7, 0.2, 2.1) }, { who: 'shade#2', p: off(EMPTY.a, 16.3, -2), yaw: OUT, pose: 'kneel', eyes: off(EMPTY.a, 19.4, 0, 6), then: [{ at: 0.12, pose: 'stand' }] }, { who: 'shade#3', p: off(EMPTY.a, 16.4, 2.1), yaw: OUT, pose: 'weep', then: [{ at: 0.35, pose: 'stand', eyes: off(EMPTY.a, 19.4, 0, 6) }] }], film: { cut: 'cut', focus: off(EMPTY.a, 16.3, -2, 1.3), soft: 0.4, beats: [stands(10)] } }),
      // They go past him on both sides, and out. Nobody looks at him.
      ...over(say(V, 61, 61, 'And others many, and he made them blessed;', 'and many others, and he made them blessed.'),
        { dur: 3.6, from: off(EMPTY.a, 6.8, 0.2, 1.75), to: off(EMPTY.a, 7, 0.1, 1.75), look: off(EMPTY.a, 15, -0.2, 1.4), fov: 40, cast: [{ who: 'virgil', p: off(EMPTY.a, 10.7, -0.3), yaw: OUT, eyes: off(EMPTY.a, 19, 0, 3) }, ...[[-1.6, 10, 0], [1.25, 9.2, 0.06], [-2.7, 10.4, 0.02], [2.3, 9.2, 0.12], [0.7, 12.4, 0]].map(([t, r0, at], i): Cast => ({ who: `shade#${i + 1}`, p: off(EMPTY.a, r0, t), yaw: OUT, eyes: off(EMPTY.a, 19.4, 0, 4), then: [{ at, by: 1, to: off(EMPTY.a, r0 + 4.2, t * 0.7), yaw: OUT }] }))], film: { focus: 'virgil', soft: 0.4, beats: [stands(9)] } },
        { dur: 3.4, ...face(eye(T2), OUTWARD - 22, { h: 0.33, fov: 19, push: 0.08 }), cast: [{ who: 'virgil', p: T2, yaw: OUT, eyes: off(EMPTY.a, 19, 0, 4), then: [{ at: 0.6, eyes: off(EMPTY.a, 19, 0, 1.2) }] }], film: { focus: 'virgil', beats: [stands(3), { at: 0, glow: { p: off(EMPTY.a, 13.4, -1.6, 2.6), colour: 0xffedc8, power: 12, radius: 7, secs: 4 } }] } }),
      // The light goes. He is still standing there, looking at the place. Dante does not ask the next question.
      { dur: 4.4, from: off(EMPTY.a, 15.4, -0.4, 1.35), to: off(EMPTY.a, 15.1, -0.5, 1.4), look: off(EMPTY.a, 10.7, -0.6, 1.36), fov: 28, cast: [{ who: 'virgil', p: T2, yaw: OUT, eyes: off(EMPTY.a, 19, 0, 1.2) }, { who: 'dante', p: T3, yaw: OUT, eyes: off(EMPTY.a, 19, 0, 1.2), then: [{ at: 0.2, eyes: 'virgil' }, { at: 0.7, eyes: off(EMPTY.a, 12, 0.4, 0.6) }] }], film: { focus: 'virgil', beats: [warm(off(EMPTY.a, 13.6, -0.6, 2.2), 6)] } },
    ],
  },
  {
    id: 'limbo.heroes', canto: '4.121-123', talk: true,
    teach: { point: 'Troy and Rome, the line that Virgil sang. Electra is mother of them all.', source: 'Inferno 4.121-123' },
    shots: [
      { dur: 6.5, from: up('heroes', -5.6, -3.4, 2.4), to: up('heroes', -5.2, -2, 2.2), look: up('heroes', 1.2, 0.2, 1.2), fov: 40, line: { who: D, text: 'I saw Electra with companions many, ’Mongst whom I knew both Hector and Aeneas,', ref: [4, 121, 122] } },
      { dur: 4.5, from: up('heroes', -1.4, 2.6, 0.7), to: up('heroes', -1.2, 2.2, 0.8), look: up('heroes', 1.4, -1.2, 1.6), fov: 34, line: { who: D, text: 'Caesar in armour with gerfalcon eyes;', ref: [4, 123, 123] } },
    ],
  },
  {
    id: 'limbo.others', canto: '4.124-126', talk: true,
    teach: { point: 'On the other side: those who fought against Aeneas sit in the same light as he does.', source: 'Inferno 4.124-126' },
    shots: [{ dur: 8, from: up('others', -5.4, 3.2, 1.6), to: up('others', -4.8, 1.4, 1.5), look: up('others', 1.2, -0.2, 1.1), fov: 40, line: { who: D, text: 'I saw Camilla and Penthesilea On the other side, and saw the King Latinus, Who with Lavinia his daughter sat;', ref: [4, 124, 126] } }],
  },
  {
    id: 'limbo.makers', canto: '4.139-144', talk: true,
    teach: { point: 'Measurers and healers, Greek and Arab together. Avicenna and Averroes are set among the wise.', source: 'Inferno 4.142-144' },
    shots: [{ dur: 8, from: up('makers', -5.2, -3.4, 1.8), to: up('makers', -5.2, -1.6, 1.6), look: up('makers', 1.2, 0.3, 1.1), fov: 40, line: { who: D, text: 'Euclid, geometrician, and Ptolemy, Galen, Hippocrates, and Avicenna, Averroes, who the great Comment made.', ref: [4, 142, 144] } }],
  },
  {
    id: 'limbo.family', canto: '4.130-136', talk: true,
    teach: { point: 'Dante never names Aristotle here. He is only the Master of those who know.', source: 'Inferno 4.131' },
    shots: [
      { dur: 7, from: up('family', -5.4, 3.6, 0.9), to: up('family', -4.4, 2.6, 1.1), look: up('family', 1.6, 0, 1.9), fov: 42, line: { who: D, text: 'The Master I beheld of those who know, Sit with his philosophic family.', ref: [4, 131, 132] } },
      { dur: 5, from: up('family', -2, 0.2, 1.4), to: up('family', -1.8, 0.8, 1.4), look: up('family', 1.2, 2.7, 1.15), fov: 38, line: { who: D, text: 'Democritus, who puts the world on chance,', ref: [4, 136, 136] } },
    ],
  },
  {
    id: 'limbo.lofty', canto: '4.115-120, 4.42',
    teach: { point: 'Every one of the great can be seen from here, and so can the edge of the light.', source: 'Inferno 4.116-120, 4.42' },
    shots: [
      ...over({ who: D, text: 'Thus we withdrew ourselves upon one side Into an opening luminous and lofty, So that they all of them were visible.', ref: [4, 115, 117] },
        { dur: 5, from: at(0, BALCONY.y + 2.6, 34), to: at(0, BALCONY.y + 3, 34.8), look: off(0, 6, 0, 3), fov: 52, cue: [0, 0.99], cast: [dante(-0.8, BALCONY.y, 27.4, 0), virgil(1, BALCONY.y, 28, 0.2)] },
        { dur: 3.6, ...face(at(-0.6, BALCONY.y + 1.62, 27.4), 160, { h: 0.31, fov: 19, x: -0.1 }), cue: [1, 1.5], cast: [dante(-0.6, BALCONY.y, 27.4, 0.1), virgil(1, BALCONY.y, 28.4, -0.2)], film: { focus: 'dante', beats: [warm(at(0.4, BALCONY.y + 2.6, 24.8), 4)] } }),
      { dur: 4, from: at(4.6, BALCONY.y + 0.7, 32), to: at(4.3, BALCONY.y + 0.75, 32.3), look: at(-0.2, BALCONY.y + 1, 26), fov: 34, cue: [1.5, 1.99], line: { who: D, text: 'Whom to have seen I feel myself exalted.', ref: [4, 120, 120] }, cast: [dante(-0.6, BALCONY.y, 27.4, 0.1), virgil(1, BALCONY.y, 28.4, -0.2)] },
      // And from further off, what it is: one light, and all the rest.
      ...over({ who: V, text: 'without hope we live on in desire.', ref: [4, 42, 42] },
        { dur: 5, from: off(0, 38, 0, 24), to: at(0, 150, 165), look: off(0, 0, 0, 3), lookTo: at(0, 28, 0), fov: 50, cue: [2, 2.99] },
        { dur: 6, from: at(0, 210, 300), to: at(0, 250, 332), look: at(0, 25, 0), lookTo: at(0, 42, 0), fov: 64, cue: [3, 3.99] }),
    ],
  },
  {
    id: 'limbo.apart', canto: '4.129',
    teach: { point: 'Saladin, an enemy of Dante’s own side, is honoured here with Hector and Caesar, and sits by himself.', source: 'Inferno 4.121-129' },
    shots: [
      { dur: 5, from: pol(APART.a, APART.r + 10, 7, APART.y + 3), to: pol(APART.a, APART.r + 9, 5, APART.y + 2.4), look: pol(APART.a, APART.r + 1, 0, APART.y + 1), fov: 40, line: { who: D, text: 'And saw alone, apart, the Saladin.', ref: [4, 129, 129] } },
      { dur: 5, from: pol(APART.a, APART.r - 1.4, 2.6, APART.y + 1.7), to: pol(APART.a, APART.r - 2, 3.4, APART.y + 2.2), look: pol(APART.a, APART.r + 12, -6, APART.y - 1), fov: 46 },
    ],
  },
  {
    id: 'limbo.small', canto: '4.145-146',
    teach: { point: 'Everything reason can light, seen from outside: one fire on one hill, and dark all round it.', source: 'Inferno 4.68-69, 4.145-151' },
    shots: [{ dur: 6, from: pol(DOWN, STONE.r + 3.4, 1.5, STONE.y + 1.2), to: pol(DOWN, STONE.r + 4.6, 1.9, STONE.y + 1.6), look: pol(DOWN, 90, -3, STONE.y + 8), lookTo: pol(DOWN, 90, -3, STONE.y + 13), fov: 56, line: { who: D, text: 'I cannot all of them pourtray in full, Because so drives me onward the long theme,', ref: [4, 145, 146] }, cast: [{ who: 'dante', p: pol(DOWN, STONE.r, -0.5, STONE.y), yaw: DOWN * Math.PI / 180 }] }],
  },
  {
    id: 'limbo.orpheus', canto: '4.139-141',
    teach: { point: 'Orpheus went down alive, as Dante does, and lost what he came for by looking back.', source: 'Inferno 4.140; Ovid, Metamorphoses 10' },
    shots: [
      { dur: 5, from: pol(ORPHEUS.a, ORPHEUS.r + 6, 5, ORPHEUS.y + 2.6), to: pol(ORPHEUS.a, ORPHEUS.r + 5.4, 4, ORPHEUS.y + 2), look: pol(ORPHEUS.a, ORPHEUS.r, 0, ORPHEUS.y + 0.9), fov: 38, line: { who: D, text: 'and Orpheus saw I,', ref: [4, 140, 140] } },
      { dur: 5, from: pol(ORPHEUS.a, ORPHEUS.r - 2.4, -1.6, ORPHEUS.y + 1.9), to: pol(ORPHEUS.a, ORPHEUS.r - 3, -1.8, ORPHEUS.y + 2.3), look: pol(ORPHEUS.a, ORPHEUS.r + 12, 3, ORPHEUS.y - 3), fov: 46 },
    ],
  },
  {
    id: 'limbo.leave', canto: '4.149-151',
    teach: { point: 'The way on begins where the light ends.', source: 'Inferno 4.150-151' },
    shots: [
      // Homer lifts a hand. Nobody says goodbye, because Virgil will be back.
      { dur: 5, from: at(STAIR.x + 2.3, 1.75, 212.2), to: at(STAIR.x + 2.1, 1.75, 212), look: at(STAIR.x + 0.1, 1.3, 201), fov: 32, line: say(D, 148, 148, 'The sixfold company in two divides;', 'The company of six became two.'), cast: [{ who: 'homer', p: at(STAIR.x + 0.9, 0, 209.2), yaw: 0, eyes: 'virgil', then: [{ at: 0.3, hand: at(STAIR.x + 0.62, 1.86, 208.8) }, { at: 0.8, hand: null }] }, { who: 'horace', p: at(STAIR.x + 3.1, 0, 208.4), yaw: 0.3, eyes: 'virgil' }, { who: 'virgil', p: at(STAIR.x + 0.6, 0, 203), yaw: 0, then: [go(0, 1, STAIR.x + 0.6, 0, 198.6, 0)] }, { who: 'dante', p: at(STAIR.x - 0.8, 0, 204.4), yaw: 0, then: [go(0, 1, STAIR.x - 0.7, 0, 200, 0), { at: 0.45, eyes: 'homer' }, { at: 0.72, eyes: at(STAIR.x, 0, 190) }] }], film: { focus: 'homer', soft: 0.7 } },
      { dur: 4, from: at(STAIR.x + 5.5, 1.5, 206), to: at(STAIR.x + 4.5, 1.7, 204), look: at(STAIR.x, 2.4, 192), lookTo: at(STAIR.x + 1, 3, 180), fov: 46, line: say(D, 149, 149, 'Another way my sapient Guide conducts me', 'My wise guide led me by another road,'), cast: [virgil(STAIR.x + 0.8, 0, 197, 0, 'stand', at(STAIR.x + 0.6, 0, 195.6)), dante(STAIR.x - 0.8, 0, 200, 0, 'stand', at(STAIR.x - 0.6, 0, 198.2))] },
      // The one look back: seven walls, and a light no wider than a hand held out.
      ...over(say(D, 150, 150, 'Forth from the quiet to the air that trembles;', 'out of the quiet, into the air that trembles.'),
        { dur: 2.8, ...face(at(STAIR.x - 8.6, 1.62, 226), 160, { h: 0.33, fov: 19, push: 0.06 }), cast: [son(STAIR.x - 8.6, 0, 226, 0, { eyes: at(-20, 20, 0) })], film: { focus: 'dante', beats: [warm(at(STAIR.x - 7.8, 2.6, 223.4), 4)] } },
        { dur: 5, from: at(STAIR.x - 10, 1.3, 232), to: at(STAIR.x - 10.6, 1.6, 236), look: at(-20, 9, 170), lookTo: at(-18, 16, 170), fov: 52, cast: [son(STAIR.x - 8.6, 0, 226, 0, { eyes: at(-20, 20, 0) })] }),
      { dur: 5, from: at(STAIR.x + 0.4, 3.4, 198), to: at(STAIR.x, -0.6, 191), look: at(STAIR.x, -2.6, 185), lookTo: at(STAIR.x, -2.9, 182), fov: 44, line: say(D, 151, 151, 'And to a place I come where nothing shines.', 'And I came to a place where nothing shines.'), cast: [virgil(STAIR.x, -4, 186.2, 0, 'stand', at(STAIR.x, -4, 184.4))] },
    ],
  },
  { id: 'limbo.air', canto: '4.25-27', talk: true, teach: { point: 'Nobody here is hurt. They sigh, and the air shakes with it.', source: 'Inferno 4.25-27' }, shots: words(say(D, 25, 27, 'There, as it seemed to me from listening,\nWere lamentations none, but only sighs,\nThat tremble made the everlasting air.', 'Here there was no weeping. Only sighs, that made the eternal air tremble.')) },
  { id: 'limbo.silent', canto: '4.103-104', talk: true, teach: { point: 'What six poets said to each other, he keeps to himself.', source: 'Inferno 4.103-105' }, shots: words(say(D, 103, 104, 'Thus we went on as far as to the light,\nThings saying ’tis becoming to keep silent,', 'We spoke of things that are as well left unsaid now, as it was well to say them there.')) },
  { id: 'limbo.people', canto: '4.112-113', talk: true, teach: { point: 'Slow eyes and soft voices: the look of those who have all that reason can give.', source: 'Inferno 4.112-114' }, shots: words({ who: D, text: 'People were there with solemn eyes and slow, Of great authority in their countenance;', ref: [4, 112, 113] }) },
];
export default scenes;
