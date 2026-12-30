import type { Cast, Line, Scene } from './types.ts';
import { CENTRE, HAUNCH_Z, TOMB } from '../levels/dis/shape.ts';
import { at } from '../levels/kit.ts';
import { brow, cutIn } from './frame.ts';
import { at as near } from './cold.ts';

const say = (who: string, text: string, a: number, b = a): Line => ({ who, text, ref: [34, a, b] });
const dante = (x: number, y: number, z: number, yaw: number, pose: Cast['pose'] = 'stand'): Cast => ({ who: 'dante', p: at(x, y, z), yaw, pose });
const virgil = (x: number, y: number, z: number, yaw: number, pose: Cast['pose'] = 'stand'): Cast => ({ who: 'virgil', p: at(x, y, z), yaw, pose });
const NARNIA = 'Ascend, "The Hidden Meaning of Narnia\'s Endless Winter": https://www.theascent.io/p/the-hidden-meaning-of-narnias-endless-064';
/** The ledge on his haunch, the same before the half turn and after it. */
const H = CENTRE + 0.5, HZ = HAUNCH_Z;
const F = TOMB.foot, L = TOMB.lip, X = TOMB.x, Z = TOMB.z;

const scenes: Scene[] = [
  {
    id: 'dis-mill', canto: 'Canto XXXIV',
    teach: { point: 'The hymn of the Cross is turned inside out: here the banners of the king of Hell go forth, and nothing marches.', source: 'Inferno 34.1-15. The hymn is the Vexilla Regis; the reading is ours.' },
    shots: cutIn([
      { dur: 6, from: at(3, 0.7, 389), to: at(1.5, 1.5, 387), look: at(-1, 5, 340), lookTo: at(0, 14, 200), fov: 44, cast: [dante(0.6, 0, 383, 0), virgil(-1.6, 0, 380.4, 0, 'point')], line: say('Virgil', '“Vexilla Regis prodeunt Inferni” towards us; therefore look in front of thee', 1, 2) },
      { dur: 7, from: at(-14, 6, 370), to: at(-11, 9, 356), look: at(0, 40, 0), lookTo: at(0, 56, 0), fov: 34, line: say('Dante', 'Appears far off a mill the wind is turning, methought that such a building then I saw', 6, 7) },
      { dur: 6.5, from: at(4, 5.2, 378), to: at(1.2, 4.4, 374.5), look: at(0, -2, 373), lookTo: at(-0.6, -2, 370), fov: 46, line: say('Dante', 'There where the shades were wholly covered up, and glimmered through like unto straws in glass.', 11, 12) },
    ], {
      0: { own: { dur: 4 }, then: [near('virgil', at(-1.6, 0, 380.4), brow(at(0.6, 0, 383)), 30, 3)] },
      1: { own: { dur: 4.4 }, then: [near('dante', at(0.6, 0, 383), at(0, 24, 300), 28, 2.8)] },
      2: { own: { dur: 4.6 }, then: [near('dante', at(0.6, 0, 383), at(-0.6, 0.6, 379), -28, 2.8, { h: 0.35 })] },
    }),
  },
  {
    id: 'dis-behold', canto: 'Canto XXXIV',
    teach: { point: 'At the bottom there is cold, not fire: the farthest place from the love that moves everything is the place where nothing moves.', source: NARNIA },
    shots: cutIn([
      { dur: 5.5, from: at(-4.4, 13.5, 198.4), to: at(-3.6, 13.4, 197), look: at(-1.4, 17.4, 176), lookTo: at(-0.6, 19.6, 164), fov: 62, film: { focus: at(0, 80, 20) }, cast: [virgil(-3, 12, 187.4, 0.1, 'point'), dante(-0.6, 12, 190, 0)], line: say('Virgil', 'Behold Dis, and behold the place', 20) },
      { dur: 4.5, from: at(88, 5, 142), to: at(81, 6, 134), look: at(38, 26, 40), lookTo: at(22, 46, 10), fov: 54, line: say('Virgil', 'Where thou with fortitude must arm thyself.', 21) },
      { dur: 8, from: at(0, 26, 128), to: at(0, 64, 104), look: at(0, 50, 0), lookTo: at(0, 80, 0), fov: 52, line: say('Dante', 'The Emperor of the kingdom dolorous from his mid-breast forth issued from the ice', 28, 29) },
      { dur: 7, from: at(1.4, 13.4, 193.6), to: at(0.6, 13.6, 192), look: at(-0.8, 13.3, 188.5), lookTo: at(-0.7, 13.4, 188), fov: 34, cast: [dante(-0.7, 12, 188.6, 0, 'kneel')], line: say('Dante', 'I did not die, and I alive remained not', 25) },
    ], {
      0: { own: { dur: 4.6 }, then: [near('dante', at(-0.6, 12, 190), at(0, 40, 90), 28, 3)] },
      1: { own: { dur: 3 }, then: [near('virgil', at(-3, 12, 187.4), brow(at(-0.6, 12, 190)), 30, 2.6)] },
      3: { first: [near('dante', at(-0.7, 12, 188.6), at(0, 34, 90), -28, 4, { low: 'kneel', h: 0.38, push: 0.16 })], own: { dur: 3.6 } },
    }),
  },
  {
    id: 'dis-straws', canto: 'Canto XXXIV',
    teach: { point: 'The poem gives no name to anyone in Judecca but the three in the mouths. To betray those who did you good is to end as a thing under glass.', source: 'Inferno 34.10-15; that the silence is deliberate is our reading.' },
    shots: cutIn([
      { dur: 6, from: at(39, 31.2, 161.5), to: at(36.5, 30.6, 161), look: at(34, 29.2, 168), fov: 42, line: say('Dante', 'Some prone are lying, others stand erect, this with the head, and that one with the soles', 13, 14) },
      { dur: 5.5, from: at(35.6, 29.6, 162.4), to: at(34.6, 29.8, 163), look: at(34, 29.6, 168), fov: 36, line: say('Dante', 'Another, bow-like, face to feet inverts.', 15) },
      { dur: 6, from: at(37, 33, 178), to: at(38.6, 35, 181), look: at(24, 30, 120), lookTo: at(0, 48, 0), fov: 50, cast: [dante(34, 30, 173.6, 0.4)], line: { who: 'Dante', text: 'No one here told me a name. I did not ask.', ours: true } },
    ], {
      0: { own: { dur: 5 }, then: [near('dante', at(34, 30, 173.6), at(34, 30.6, 168), 28, 3.4)] },
      1: { own: { dur: 4.4 } },
      2: { first: [near('dante', at(34, 30, 173.6), at(34, 30.8, 168), -28, 3.4, { h: 0.36 })], own: { dur: 3.6 } },
    }),
  },
  {
    id: 'dis-hand', canto: 'Canto XXXIV',
    teach: { point: 'Judecca is named for Judas: here lie those who betrayed the ones who had done them good.', source: 'Inferno 34.10-15, 117. The free hand is ours.' },
    shots: cutIn([
      { dur: 5.5, from: at(-34.6, -8.4, 260), to: at(-35.4, -8.8, 259), look: at(-36.2, -10.2, 251), fov: 46, cast: [dante(-35.6, -11, 254.6, 0.1)], line: say('Dante', 'Now was I, and with fear in verse I put it, there where the shades were wholly covered up', 10, 11) },
      { dur: 6.5, from: at(-34.7, -10.2, 253.4), to: at(-35.1, -10.3, 252.6), look: at(-36.7, -10.75, 250.6), fov: 30, line: { who: 'Dante', text: 'One of them had kept a hand out of the ice. It was open. I did not ask who had let it go.', ours: true } },
    ], {
      0: { own: { dur: 4.2 }, then: [near('dante', at(-35.6, -11, 254.6), at(-36.5, -10.2, 251), 28, 3.6)] },
      1: { own: { dur: 5.4 }, then: [near('dante', at(-35.6, -11, 254.6), at(-36.5, -10.2, 251), -28, 3.6, { h: 0.38, push: 0.14 })] },
    }),
  },
  {
    id: 'dis-mouths', canto: 'Canto XXXIV',
    teach: { point: 'He weeps, and he is busy, and he does not notice you. The great rebel is a machine that freezes itself: his own wings make the ice that holds him.', source: `Inferno 34.46-57; ${NARNIA}` },
    shots: cutIn([
      { dur: 7, from: at(-64, 43, 22), to: at(-58, 44, 17), look: at(-10, 78, 6), lookTo: at(-4, 84, 6), fov: 52, cast: [dante(-50.5, 40, 6, -0.9), virgil(-47, 40, 3.4, -1, 'point')], line: say('Dante', 'With six eyes did he weep, and down three chins trickled the tear-drops and the bloody drivel.', 53, 54) },
      { dur: 7, from: at(30, 66, 82), to: at(18, 68, 74), look: at(0, 74, 14), fov: 30, line: say('Dante', '“That soul up there which has the greatest pain,” The Master said, “is Judas Iscariot;', 61, 62) },
      { dur: 5.5, from: at(9, 66, 52), to: at(6, 67, 46), look: at(0, 74.5, 21), fov: 30, line: say('Virgil', 'With head inside, he plies his legs without.', 63) },
      { dur: 6, from: at(56, 74, 34), to: at(60, 76, 26), look: at(17, 73.5, -1), fov: 24, line: say('Virgil', 'See how he writhes himself, and speaks no word.', 66) },
      { dur: 5, from: at(-54, 72, 38), to: at(-60, 74, 30), look: at(-17, 73.5, -1), fov: 24, line: say('Virgil', 'And the other, who so stalwart seems, is Cassius.', 67) },
      { dur: 6, from: at(-44.5, 41.8, 10.5), to: at(-46, 41.8, 11.4), look: at(-52, 41.4, 6), lookTo: at(-56, 40, 8), fov: 44, cast: [virgil(-52.6, 40, 6.6, 1.8), dante(-50, 40, 7.6, 1.6)], line: say('Virgil', 'But night is reascending, and ’tis time that we depart, for we have seen the whole.', 68, 69) },
    ], {
      0: { own: { dur: 4.4 }, then: [near('dante', at(-50.5, 40, 6), at(-10, 58, 6), 28, 3.6)] },
      1: { own: { dur: 4.4 }, then: [near('virgil', at(-47, 40, 3.4), at(-8, 58, 6), -28, 2.8)] },
      4: { own: { dur: 3.4 }, then: [near('dante', at(-50.5, 40, 6), at(-10, 58, 6), -28, 2.8, { h: 0.37 })] },
      5: { own: { dur: 3.8 }, then: [near('virgil', at(-52.6, 40, 6.6), brow(at(-50, 40, 7.6)), 30, 3)] },
    }),
  },
  {
    id: 'dis-turn', canto: 'Canto XXXIV',
    teach: { point: 'They have passed the centre of the earth. From here down is up: without turning back, by going all the way through the worst there is, they have begun to climb.', source: 'Inferno 34.76-93, 34.106-111; the reading is ours.' },
    // The world stands on its head while they climb, and is turned the right way up where they turn: down has become up.
    shots: cutIn([
      { dur: 7.5, from: at(9, H + 7, HZ + 17), to: at(7, H + 5, HZ + 14), look: at(-0.5, H + 1.4, HZ + 1), fov: 46, cast: [virgil(-1.6, H, HZ + 1.6, 0.5), dante(0.4, H, HZ + 2.4, 0.4)], film: { roll: [Math.PI, Math.PI] }, line: say('Dante', 'When we were come to where the thigh revolves exactly on the thickness of the haunch,', 76, 77) },
      { dur: 6.5, from: at(-5.6, H + 0.8, HZ + 6.4), to: at(-5, H + 1, HZ + 5.8), look: at(-1, H + 1.6, HZ + 1.4), fov: 42, cast: [virgil(-1.6, H, HZ + 1.2, 0, 'reach'), dante(0.6, H, HZ + 2.6, 0.7)], film: { cut: 'cut', roll: [Math.PI, 0], hand: 2 }, line: say('Dante', 'The Guide, with labour and with hard-drawn breath, turned round his head where he had had his legs,', 78, 79) },
      { dur: 6, from: at(3.2, H + 1.7, HZ + 5.6), to: at(2.9, H + 1.6, HZ + 5.2), look: at(0.4, H + 1.4, HZ + 2.4), lookTo: at(0.2, H + 1.9, HZ + 2), fov: 44, cast: [virgil(-1.6, H, HZ + 1.2, 0, 'reach'), dante(0.6, H, HZ + 2.6, 0.2)], line: say('Dante', 'So that to Hell I thought we were returning.', 81) },
      { dur: 6, from: at(3.6, H + 1.1, HZ + 6), to: at(3.1, H + 1.2, HZ + 5.5), look: at(-0.7, H + 1.4, HZ + 1.9), fov: 40, cast: [virgil(-1.6, H, HZ + 1.6, -2.2, 'point'), dante(0.6, H, HZ + 2.6, 0.9)], line: say('Virgil', 'Must we perforce depart from so much evil.', 84) },
    ], {
      0: { own: { dur: 6 } },
      2: { first: [near('dante', at(0.6, H, HZ + 2.6), at(-1.6, H + 2.2, HZ + 1.2), 28, 3, { h: 0.35 })], own: { dur: 3 } },
      3: { own: { dur: 3.2 }, then: [near('virgil', at(-1.6, H, HZ + 1.6), brow(at(0.6, H, HZ + 2.6)), -30, 3.2)] },
    }),
  },
  {
    id: 'dis-fall', canto: 'Canto XXXIV',
    teach: { point: 'Hell is the wound he made. He fell on this side, and the land fled from him: the rock that recoiled stands above as the mountain of Purgatory.', source: 'Inferno 34.121-126.' },
    shots: cutIn([
      { dur: 5.5, from: at(24, -66.9, 92), to: at(23.4, -66.7, 90.6), look: at(27, -67.2, 82), lookTo: at(28, -66.4, 78), fov: 50, cast: [virgil(27.6, -68.4, 84, 0.2, 'point'), dante(25.8, -68.4, 86, -0.1)], line: say('Virgil', 'Upon this side he fell down out of heaven', 121) },
      { dur: 7, from: at(56, -60, 96), to: at(60, -56, 92), look: at(24, -66, 52), lookTo: at(20, -60, 44), fov: 56, line: say('Virgil', 'And all the land, that whilom here emerged, for fear of him made of the sea a veil', 122, 123) },
      { dur: 5.5, from: at(29.6, -66.6, 89.6), to: at(29, -66.5, 90), look: at(26.6, -67.2, 84.6), fov: 44, cast: [virgil(27.4, -68.4, 84, 0.2), dante(25.6, -68.4, 85.4, -0.4)], line: say('Virgil', 'Left the place vacant here, and back recoiled.', 126) },
    ], {
      0: { own: { dur: 3.4 }, then: [near('virgil', at(27.6, -68.4, 84), brow(at(25.8, -68.4, 86)), 30, 2.8)] },
      1: { own: { dur: 4.4 }, then: [near('dante', at(25.8, -68.4, 86), at(23, -62, 60), 28, 3)] },
      2: { own: { dur: 3.2 }, then: [near('virgil', at(27.4, -68.4, 84), brow(at(25.6, -68.4, 85.4)), -30, 3)] },
    }),
  },
  {
    id: 'dis-legs', canto: 'Canto XXXIV',
    teach: { point: 'Nothing about him has changed. Only where you stand has changed, and from here the lord of the world is a pair of legs in a hole.', source: 'Inferno 34.88-120; the second sentence is our reading.' },
    shots: cutIn([
      { dur: 6, from: at(39, F + 2.6, 53), to: at(37, F + 2.2, 51), look: at(29, F + 1.4, 41), lookTo: at(27, F + 8, 30), fov: 46, cast: [dante(30, F, 43, 0, 'sit'), virgil(32.4, F, 44.4, 0.6)], line: say('Dante', 'I lifted up mine eyes and thought to see Lucifer in the same way I had left him', 88, 89) },
      { dur: 7, from: at(34, F + 2, 62), to: at(30, F + 3.4, 66), look: at(14, F + 14, 10), lookTo: at(0, F + 84, 0), fov: 62, line: say('Dante', 'And I beheld him upward hold his legs.', 90) },
      { dur: 7, from: at(26, F + 1.9, 47), to: at(26.6, F + 1.9, 46.4), look: at(32, F + 1.3, 43), fov: 38, cast: [dante(30, F, 43, -1.2, 'sit'), virgil(32.4, F, 44, 1.2)], line: say('Virgil', 'When round I turned me, thou didst pass the point to which things heavy draw from every side', 110, 111) },
      { dur: 6.5, from: at(29.6, F + 2.5, 47.4), to: at(28.6, F + 3.1, 47.8), look: at(48, F + 1.9, 44), lookTo: at(48, F + 3, 44), fov: 48, cast: [virgil(38.6, F, 45, -1.5, 'point'), dante(36, F, 45.4, -1.5)], line: say('Virgil', 'The way is long, and difficult the road', 95) },
    ], {
      0: { own: { dur: 4 }, then: [near('dante', at(30, F, 43), at(16, F + 9, 26), 28, 3, { low: 'sit' })] },
      1: { own: { dur: 5 } },
      2: { first: [near('virgil', at(32.4, F, 44), at(30, F + 1.2, 43), -30, 3.8)], own: { dur: 3.6 } },
      3: { own: { dur: 4 }, then: [near('dante', at(36, F, 45.4), at(48, F + 2.6, 44), 28, 3)] },
    }),
  },
  {
    id: 'dis-stars', canto: 'Canto XXXIV',
    teach: { point: 'All three books of the poem end on the same word: stars.', source: 'Inferno 34.139, Purgatorio 33.145, Paradiso 33.145.' },
    shots: cutIn([
      { dur: 7, from: at(X + 20, L + 1.2, Z + 6), to: at(X + 24, L + 1.5, Z + 4), look: at(X + 40, L + 2, Z - 4), lookTo: at(X + 60, L + 12, Z - 14), fov: 48, cast: [virgil(X + 35, L, Z - 3, -1.4), dante(X + 32, L, Z + 0.4, -1.4)], line: say('Dante', 'The Guide and I into that hidden road now entered, to return to the bright world', 133, 134) },
      { dur: 7, from: at(X + 30, L + 1.6, Z + 2), to: at(X + 32, L + 1.8, Z + 1), look: at(X + 80, L + 14, Z - 34), lookTo: at(X + 70, L + 36, Z - 44), fov: 56, line: say('Dante', 'Till I beheld through a round aperture some of the beauteous things that Heaven doth bear', 137, 138) },
      { dur: 10, from: at(X + 27, L + 1.6, Z + 7), to: at(X + 21, L + 4.5, Z + 13), look: at(X + 44, L + 4, Z - 8), lookTo: at(X + 62, L + 17, Z - 34), fov: 56, cast: [virgil(X + 36.4, L, Z - 3, -0.9), dante(X + 34.6, L, Z - 1, -0.9)], line: say('Dante', 'Thence we came forth to rebehold the stars.', 139) },
    ], {
      0: { own: { dur: 5.4 } },
      1: { own: { dur: 4.4 }, then: [near('dante', at(X + 32, L, Z + 0.4), at(X + 60, L + 12, Z - 30), 28, 3.6, { colour: 0xe6d0ff, h: 0.35 })] },
      2: { first: [near('dante', at(X + 34.6, L, Z - 1), at(X + 62, L + 14, Z - 34), -28, 4, { colour: 0xffd8d0, h: 0.4, push: 0.16 })], own: { dur: 8 } },
    }),
  },
];
export default scenes;
