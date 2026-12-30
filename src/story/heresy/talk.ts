import { v } from '../../sim/math.ts';
import type { V3 } from '../../sim/types.ts';
import { brow, cutIn, face, looks } from '../frame.ts';
import type { Act, Cast, Line, Scene } from '../types.ts';

const D = 'Dante', V = 'Virgil', F = 'Farinata', C = 'Cavalcante', N = 0;
const say = (who: string, a: number, b: number, text: string, plain: string): Line => ({ who, text, ref: [10, a, b], plain });
/** Farinata's face, over the rim of his tomb, and where the other one comes up beside him: his knees at `y`, and the place where he looked out once he is gone. */
const HIM = v(-10, 15.6, -297.8), HERE = v(-4.4, 7.7, -296.4), GONE = v(-4.4, 6.2, -296.2), FLOOR = v(-9.4, 2.4, -296.4);
const son = (o: Partial<Cast> = {}): Cast => ({ who: 'dante', p: v(-10, 2, -290.6), yaw: N, eyes: HIM, ...o }), sage: Cast = { who: 'virgil', p: v(-13.6, 2, -285.4), yaw: -0.5, eyes: 'dante' };
const father = (y: number, to = y): Cast => ({ who: 'cavalcante', p: v(-4.2, y, -296.7), to: v(-4.2, to, -296.7), yaw: Math.atan2(5.8, -6.1), pose: 'stand' });
const step = (at: number, by: number, x: number, z: number, yaw = N): Act => ({ at, by, to: v(x, 2, z), yaw });
const lit = (p: V3, power = 4) => ({ at: 0, glow: { p, colour: 0xffb27a, power, radius: 6, secs: 40 } });

/** Dante where he stands for most of it, from the side on which the father comes up. `LOFTY`: Farinata's head, a little lower, or looking up at it would hide his face. */
const ME = v(-10, 2, -291.2), LOFTY = v(-10, 11.5, -298), FIRE = { colour: 0xffb27a, power: 6 };
const me = (p: V3, to: V3, dur: number, o: { h: number }) => looks('dante', p, N, to, -22, dur, { ...FIRE, ...o });

/** One conversation, and somebody breaks into it. It must stay one scene: when the father has fallen, Farinata goes on with his sentence. */
export const cavalcante: Scene = {
  id: 'heresy.cavalcante', canto: 'Canto X',
  teach: { point: 'A father hears one word in the past tense, and Dante, puzzled, is slow to answer; that is enough to break him. Farinata lies in the same fire and does not turn his head. These souls see what is far and are blind to what is near, and when time ends they will know nothing at all.', source: 'Inferno 10.46–111' },
  shots: cutIn([
    { dur: 7.5, from: v(-13.6, 2.6, -278), to: v(-13, 2.6, -279.4), look: v(-10, 7.6, -299), fov: 60, cast: [son()], line: say(F, 46, 48, 'Fiercely adverse have they been\nTo me, and to my fathers, and my party;\nSo that two several times I scattered them.', 'They were fierce enemies to me, and to my fathers, and my party. Twice I scattered them.'), film: { focus: HIM } },
    // Quick, and very pleased with himself. For a moment he sounds just like Farinata.
    { dur: 4.5, ...face(brow(v(-10, 2, -290.6)), 162, { h: 0.27, fov: 21, to: brow(v(-10, 2, -291.2)) }), cast: [son({ then: [step(0.12, 0.42, -10, -291.2)] })], line: say(D, 49, 49, 'they returned on all sides,', 'And they came back. From every side.'), film: { focus: 'dante', beats: [lit(v(-9.4, 4.8, -293.2))] } },
    { dur: 6, from: v(-7.4, 2.6, -281), to: v(-7.6, 2.6, -281.8), look: v(-10.4, 7.2, -298), fov: 62, cast: [son({ p: v(-10, 2, -291.2), then: [{ at: 0.2, pose: 'point' }, { at: 0.8, pose: 'stand' }] })], line: say(D, 51, 51, 'But yours have not acquired that art aright.', 'Both times. Yours have not learned that art so well.'), film: { focus: 'dante', soft: 0.4 } },
    // Nothing moves in that helmet.
    { dur: 4, from: v(-13.4, 14.4, -288.6), to: v(-13.1, 14.5, -289.2), look: v(-10, 15.7, -299), fov: 30, film: { focus: HIM, hand: 0.4 } },
    // Beside the great man a second head comes up, only to the chin. He looks behind Dante first, in case.
    { dur: 6.5, from: v(-8.7, 7.4, -292.2), to: v(-8.3, 7.3, -292.6), look: v(-4.4, 6.7, -296.6), fov: 36, cast: [son({ p: v(-10, 2, -291.2) }), father(5, 6.1)], film: { focus: HERE, hand: 0.6, beats: [{ at: 0.02, sound: { name: 'crumble', p: HERE, db: -8 } }, { at: 0.5, sound: { name: 'sigh', p: HERE, db: 2 } }] } },
    { dur: 9, from: v(-12.6, 3.9, -286.4), to: v(-12.3, 3.9, -286.9), look: v(-6.2, 5.9, -295.6), fov: 34, cast: [son({ p: v(-10, 2, -291.2), then: [{ at: 0.1, eyes: HERE }] }), father(6.3, 6.9)], line: say(C, 58, 60, 'If through this blind\nPrison thou goest by loftiness of genius,\nWhere is my son? and why is he not with thee?', 'If you go through this blind prison by the height of your genius, where is my son? Why is he not with you?'), film: { focus: HERE, soft: 0.5 } },
    // Careless. He is still thinking about the argument, and looks at the wrong man.
    { dur: 7, from: v(-6.2, 6.5, -295), to: v(-6.5, 6.3, -294.8), look: v(-10.2, 3.2, -290.6), fov: 26, cast: [son({ p: v(-10, 2, -291.2), eyes: HERE, then: [{ at: 0.18, eyes: 'virgil' }, { at: 0.5, eyes: HIM }] }), sage], line: say(D, 62, 63, 'He who is waiting yonder leads me here,\nWhom in disdain perhaps your Guido had.', 'The one who waits there is leading me. To someone your Guido, perhaps, held in scorn.'), film: { focus: 'dante', beats: [lit(v(-8.6, 4.9, -293.2))] } },
    { dur: 6.5, from: v(-7, 7.6, -293.2), to: v(-6.7, 7.7, -293.5), look: v(-4.4, 7.9, -296.7), fov: 26, cast: [father(6.7, 7.2)], line: say(C, 67, 69, 'How\nSaidst thou,—he had?  Is he not still alive?\nDoes not the sweet light strike upon his eyes?', 'What did you say? “Held”? Is he not alive? Does the sweet light not strike his eyes?'), film: { focus: HERE, hand: 1.6 } },
    // Dante says nothing, because he is puzzled, and not because it is so.
    { dur: 4, ...face(brow(v(-10, 2, -291.2)), 160, { h: 0.36, fov: 21, push: 0.1 }), cast: [son({ p: v(-10, 2, -291.2), eyes: HERE, then: [{ at: 0.3, eyes: FLOOR }] })], film: { focus: 'dante', hand: 0.3, beats: [lit(v(-9.4, 4.7, -293.6), 3)] } },
    { dur: 5, from: v(-6.4, 7.7, -293.7), to: v(-6, 7.7, -294.2), look: v(-4.4, 8.1, -296.7), fov: 24, cast: [father(7.2)], film: { focus: HERE, hand: 0.3 } },
    { dur: 6.5, from: v(-10.2, 8.8, -290.2), to: v(-10, 9.2, -290), look: v(-5, 6.4, -297), fov: 44, cast: [son({ p: v(-10, 2, -291.2), eyes: HERE }), father(7.2, 2.4)], line: say(D, 71, 72, 'supine\nHe fell again, and forth appeared no more.', 'He fell back. And he was not seen again.'), film: { focus: HERE, beats: [
      { at: 0.4, burst: [{ p: v(-4.4, 6.2, -297), what: 'embers', size: 5, n: 70, wide: 3, deep: 2, up: true }], fire: [{ p: v(-4.4, 5.6, -297), wide: 3, deep: 1.6, size: 3, n: 7, rise: 0.5, secs: 2.4, lift: 2 }], sound: [{ name: 'land_crush', p: GONE, db: -4, rate: 0.7 }, { name: 'burn', p: GONE, db: 2 }] },
    ] } },
    // The other does not even turn his head.
    { dur: 7.5, from: v(-10, 2.7, -276.6), to: v(-10, 2.8, -278.4), look: v(-10, 7.3, -299), fov: 56, cast: [son({ p: v(-10, 2, -291.2), eyes: GONE })], line: say(D, 74, 75, 'did not his aspect change,\nNeither his neck he moved, nor bent his side.', 'The other did not change his look. He did not move his neck, or bend his side.'), film: { focus: HIM, hand: 0.3 } },
    { dur: 6, from: v(-13, 9.8, -291.4), to: v(-12.8, 10, -291.8), look: v(-10, 15.2, -299), fov: 52, line: say(F, 78, 78, 'That more tormenteth me, than doth this bed.', 'And if they have learned that art badly, that hurts me more than this bed does.'), film: { focus: HIM, hand: 0.3 } },
    // Not to wound. One exile says it to another.
    { dur: 8.5, from: v(-12.9, 2.6, -281), to: v(-12.6, 2.6, -282.2), look: v(-9.7, 7.2, -298), fov: 62, cast: [son({ p: v(-10, 2, -291.2), eyes: GONE, then: [{ at: 0.12, eyes: HIM }] })], line: say(F, 79, 81, 'But fifty times shall not rekindled be\nThe countenance of the Lady who reigns here,\nEre thou shalt know how heavy is that art;', 'But the moon will not be lit again fifty times before you know how heavy that art is.'), film: { focus: HIM, soft: 0.4 } },
    { dur: 4, ...face(brow(v(-10, 2, -291.2)), 158, { h: 0.36, fov: 21 }), cast: [son({ p: v(-10, 2, -291.2), then: [{ at: 0.5, eyes: GONE }] })], film: { focus: 'dante', hand: 0.3, beats: [lit(v(-9.4, 4.7, -293.6), 3)] } },
    // The best thing he ever did. He has nothing else.
    { dur: 8.5, from: v(-5.4, 13.8, -290.2), to: v(-6, 14, -290.4), look: v(-10, 15.8, -299), fov: 42, line: say(F, 91, 93, 'But there I was alone, where every one\nConsented to the laying waste of Florence,\nHe who defended her with open face.', 'But when all agreed to wipe out Florence, I was alone. I defended her, with my face uncovered.'), film: { focus: HIM, hand: 0.3 } },
    { dur: 7, from: v(-18, 14.6, -289.6), to: v(-17, 15, -289.8), look: v(-10, 14.4, -299), fov: 42, line: say(F, 100, 101, 'We see, like those who have imperfect sight,\nThe things,', 'We see like people with bad eyes: only what is far away.'), film: { focus: HIM } },
    { dur: 9, from: v(-26, 9, -276), to: v(-30, 11, -272), look: v(-10, 8, -298), fov: 50, cast: [son({ p: v(-10, 2, -291.2) }), sage], line: say(F, 106, 108, 'wholly dead\nWill be our knowledge from the moment when\nThe portal of the future shall be closed.', 'When the door of the future is shut, everything we know will be dead.'), film: { focus: HIM } },
    // He is ashamed. He should have said it at once.
    { dur: 8, ...face(brow(v(-10, 2, -291.2)), 150, { h: 0.3, fov: 21, to: brow(v(-9.2, 2, -292)) }), cast: [son({ p: v(-10, 2, -291.2), eyes: HIM, then: [{ at: 0.1, eyes: GONE }, step(0.3, 0.62, -9.2, -292, -0.75), { at: 0.7, eyes: v(-7, 3, -296.4) }] })], line: say(D, 110, 111, 'Now, then, you will tell that fallen one,\nThat still his son is with the living joined.', 'Then tell the one who fell that his son is still among the living.'), film: { focus: 'dante', hand: 0.5, beats: [lit(v(-8, 4.9, -293.8))] } },
  ], {
    0: { own: { dur: 4.6 }, then: [{ dur: 3.4, from: v(-7, 13.2, -289.6), to: v(-7.3, 13.4, -290), look: v(-10, 15.2, -299), fov: 28, film: { focus: HIM, hand: 0.3 } }] },
    1: { own: { dur: 3.4 } }, 2: { own: { dur: 4 } }, 3: { own: { dur: 3 } }, 4: { own: { dur: 4.8, fov: 22, look: v(-4.4, 6.9, -296.6) } },
    5: { own: { dur: 4.8, from: v(-7.6, 7.9, -292), to: v(-7.3, 7.9, -292.4), look: v(-4.4, 7.75, -296.7), lookTo: v(-4.4, 7.95, -296.7), fov: 14 }, then: [me(ME, HERE, 3.2, { h: 0.34 })] },
    6: { own: { dur: 3.8, look: v(-10.1, 3.35, -291.1), fov: 15 }, then: [looks('virgil', sage.p, -0.5, brow(ME), 30, 2.4, FIRE)] },
    7: { own: { dur: 3.8, look: v(-4.4, 8, -296.7), lookTo: v(-4.4, 8.15, -296.7), fov: 16 }, then: [{ dur: 3.4, from: v(-5.2, 8, -292.2), to: v(-5.1, 8, -292.7), look: v(-4.3, 8.2, -296.7), fov: 12, cast: [father(7.2)], film: { focus: HERE, hand: 1, exact: true } }] },
    9: { own: { dur: 3.4 } }, 10: { own: { dur: 5.2 } },
    11: { own: { dur: 3.4 }, then: [me(ME, GONE, 3, { h: 0.38 })] },
    12: { own: { dur: 4.2 } },
    13: { first: [{ dur: 4.2, from: v(-12.4, 14.2, -289.4), to: v(-12.1, 14.4, -290), look: v(-10, 15.4, -299), fov: 26, film: { focus: HIM, hand: 0.3 } }], own: { dur: 4.8 } },
    14: { own: { dur: 3.2 } },
    15: { own: { dur: 5 }, then: [me(ME, LOFTY, 3.8, { h: 0.34 })] },
    16: { own: { dur: 6.4 } },
    17: { first: [{ dur: 4.4, from: v(-6, 12.4, -288.4), to: v(-6.4, 12.6, -289), look: v(-10, 14.6, -299), fov: 36, film: { focus: HIM, hand: 0.3 } }], own: { dur: 4.8 } },
    18: { own: { dur: 6.6 } },
  }),
};

/** On the road, a long way after. Virgil lifts one finger, like a teacher, and it points up. */
const DX = -23.4, DZ = -283.2, VX = -25.6, VZ = -282, WAY = Math.atan2(-(VX - DX), -(VZ - DZ)), BACK = WAY + Math.PI, UP = v(-27, 60, -280);
export const finger: Scene = {
  id: 'heresy.finger', canto: 'Canto X', teach: { point: 'His future frightens him, and Virgil does not tell him that it is untrue. He tells him who will be able to read it to him.', source: 'Inferno 10.121–132' },
  shots: cutIn([
    { dur: 7, from: v(-20.8, 3.5, -281), to: v(-21.4, 3.45, -281.4), look: v(-25, 3.1, -283), fov: 46, cast: [{ who: 'dante', p: v(-20.6, 2, -284.7), yaw: WAY, eyes: v(-26, 2, -283), then: [{ at: 0, by: 0.7, to: v(DX, 2, DZ), yaw: WAY }, { at: 0.86, eyes: 'virgil' }] }, { who: 'virgil', p: v(-23.4, 2, -283.4), yaw: WAY, then: [{ at: 0, by: 0.6, to: v(VX, 2, VZ), yaw: WAY }, { at: 0.64, yaw: BACK, eyes: 'dante' }] }], line: say(V, 125, 125, 'Why art thou so bewildered?', 'Why are you so lost?'), film: { focus: 'virgil' } },
    { dur: 6.5, from: v(-25.3, 3.7, -281), to: v(-25.1, 3.65, -281.2), look: v(-23.4, 3.45, -283.2), fov: 26, cast: [{ who: 'dante', p: v(DX, 2, DZ), yaw: WAY, eyes: 'virgil', then: [{ at: 0.6, eyes: v(-26, 2.8, -281.4) }] }, { who: 'virgil', p: v(VX, 2, VZ), yaw: BACK, eyes: 'dante' }], line: say(V, 127, 128, 'Let memory preserve what thou hast heard\nAgainst thyself,', 'Keep in your memory what you have heard against yourself.'), film: { focus: 'dante', beats: [lit(v(-24.6, 4.7, -281.6))] } },
    { dur: 8.5, from: v(-22.6, 3.75, -284.2), to: v(-22.8, 3.7, -284), look: v(-25.3, 3.4, -282.1), fov: 38, cast: [{ who: 'dante', p: v(DX, 2, DZ), yaw: WAY, eyes: 'virgil' }, { who: 'virgil', p: v(VX, 2, VZ), yaw: BACK, eyes: 'dante', then: [{ at: 0.12, hand: v(-25.1, 3.95, -282.6) }, { at: 0.5, eyes: UP }] }], line: say(V, 130, 131, 'When thou shalt be before the radiance sweet\nOf her whose beauteous eyes all things behold,', 'And listen. When you stand in the sweet light of her whose lovely eyes see everything,'), film: { focus: 'virgil', hand: 0.4, beats: [{ at: 0.18, glow: { p: v(-25, 4.8, -282.9), colour: 0xfff3d2, power: 9, radius: 5, secs: 7 } }] } },
    { dur: 7, from: v(-25.2, 3.55, -281.2), to: v(-24.9, 3.5, -281.6), look: v(-23.4, 3.48, -283.2), fov: 23, cast: [{ who: 'dante', p: v(DX, 2, DZ), yaw: WAY, eyes: 'virgil', then: [{ at: 0.3, eyes: v(-26, 14, -278) }] }], line: say(V, 132, 132, 'From her thou’lt know the journey of thy life.', 'she will tell you the road your life will take.'), film: { focus: 'dante', hand: 0.3, beats: [{ at: 0, glow: { p: v(-24.6, 4.9, -282.2), colour: 0xfff3d2, power: 7, radius: 5, secs: 20 } }] } },
  ], {
    0: { own: { dur: 4.8 } }, 1: { own: { dur: 4.4 } },
    2: { own: { dur: 4.4 }, then: [looks('dante', v(DX, 2, DZ), WAY, v(-25.1, 4.1, -282.6), 30, 2.6, { ...FIRE, h: 0.36 })] },
    3: { own: { dur: 5.4 } },
  }),
};
