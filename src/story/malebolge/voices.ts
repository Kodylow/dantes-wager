import type { Cast, Scene, Shot } from '../types.ts';
import type { V3 } from '../../sim/types.ts';
import { cutIn } from '../frame.ts';
import { at, FLAME } from './faces.ts';
import { SETS } from '../../levels/malebolge/layout.ts';
/** Scenes that stop the road: the thieves, Ulysses, Bertran de Born.
 *  Each is played on its own stage at SETS, which acts it shot by shot (render/props/malebolge/sets*.ts): keep shot order in step there. */
type P = [number, number, number];
const on = (o: V3) => (p: P): V3 => ({ x: o.x + p[0], y: o.y + p[1], z: o.z + p[2] });
interface S { d: number; f: P; t: P; l: P; m?: P; fov?: number; who?: string; ref?: [number, number, number]; text?: string; cast?: [string, P, number, Cast['pose']?][] }
const cut = (o: V3, list: S[]): Shot[] => { const w = on(o); return list.map(s => ({
  dur: s.d, from: w(s.f), to: w(s.t), look: w(s.l), lookTo: s.m && w(s.m), fov: s.fov,
  line: s.text ? { who: s.who!, text: s.text, ref: s.ref } : undefined, cast: (s.cast ?? []).map(([who, p, yaw, pose]) => ({ who, p: w(p), yaw, pose })),
})); };

/** On the ledge over the thieves' pit, looking down into it (-Z). */
const above: S['cast'] = [['dante', [-5.7, 3.2, 7.0], -0.7], ['virgil', [-7, 3.2, 7.5], -0.7]];
const thieves: Scene = {
  id: 'malebolge-thieves', canto: 'Canto XXV',
  teach: { point: 'A thief ignores the line between mine and yours. Here the line between me and you is what he loses.', source: 'Canto 25.61-78; the reading is ours' },
  shots: cutIn(cut(SETS.thieves, [
    { d: 6, f: [-5.2, 5.6, 13], t: [-4.7, 5.1, 12], l: [-3.6, 1.6, 0], fov: 40, who: 'thief', ref: [25, 43, 43], text: 'Where can Cianfa have remained?', cast: above },
    { d: 5, f: [-5.2, 0.45, 6.4], t: [-3.6, 0.5, 5.2], l: [0, 1, 0], fov: 48, who: 'dante', ref: [25, 50, 51], text: 'a serpent with six feet darts forth\nIn front of one, and fastens wholly on him.' },
    { d: 6, f: [-3.2, 1.0, 3.4], t: [-2.4, 1.5, 2.6], l: [0, 1.0, 0], fov: 40, who: 'dante', ref: [25, 58, 59], text: 'Ivy was never fastened by its barbs\nUnto a tree so' },
    { d: 6.5, f: [-3.4, 2.0, -3.6], t: [-2.6, 1.7, -2.8], l: [0, 1.1, 0], fov: 38, who: 'dante', ref: [25, 61, 62], text: 'Then they stuck close, as if of heated wax\nThey had been made, and intermixed their colour;' },
    { d: 6, f: [0.6, 0.35, 4.6], t: [0.3, 0.6, 3.9], l: [0, 1.05, 0], fov: 36, who: 'dante', ref: [25, 65, 66], text: 'Upward along the paper a brown colour,\nWhich is not black as yet, and the white dies.' },
    { d: 6, f: [5.6, 1.8, -3.1], t: [5.2, 1.75, -2.9], l: [0, 0.9, 0.2], fov: 40, who: 'thief', ref: [25, 68, 69], text: 'O me, Agnello, how thou changest!\nBehold, thou now art neither two nor one.' },
    { d: 8, f: [-0.7, 0.55, 3.9], t: [-0.8, 0.7, 3.4], l: [0.45, 1.05, -3], fov: 40, who: 'dante', ref: [25, 77, 78], text: 'Two and yet none did the perverted image\nAppear, and such departed with slow pace.' },
  ]), {
    0: { own: { dur: 4 }, then: [at('dante', on(SETS.thieves)([-5.7, 3.2, 7]), on(SETS.thieves)([0, 3, 0]), 28, 3, { power: 26 })] },
    3: { own: { dur: 4.4 }, then: [at('dante', on(SETS.thieves)([-5.7, 3.2, 7]), on(SETS.thieves)([0, 3, 0]), -28, 3, { h: 0.36, power: 26 })] },
  }),
};

const bank: S['cast'] = [['virgil', [-5.2, 3, 5.4], -0.7], ['dante', [-3.9, 3, 5.9], -0.55]];
const ulysses: Scene = {
  id: 'malebolge-ulysses', canto: 'Canto XXVI',
  teach: { point: 'The noblest speech in Hell is the sin itself. He asks his men to follow virtue and knowledge, and spends their lives on it. He burns for the counsel, not for the curiosity alone.', source: 'Canto 26.55-63 and 26.112-142; the reading is ours' },
  shots: cutIn(cut(SETS.sea, [
    { d: 6, f: [-3.2, 5.0, 13.6], t: [-3.0, 4.8, 12.2], l: [-1.4, 3.0, -4], fov: 46, who: 'virgil', ref: [26, 83, 84], text: 'one of you declare\nWhither, being lost, he went away to die.', cast: bank },
    { d: 5, f: [4.6, 1.2, 4.6], t: [3.7, 1.7, 3.5], l: [0, 3.6, -4], fov: 44, who: 'dante', ref: [26, 85, 86], text: 'Then of the antique flame the greater horn,\nMurmuring, began to wave itself about' },
    { d: 5.5, f: [-0.4, 3.8, 4], t: [-0.55, 4.3, -1.7], l: [-0.6, 4.4, -4], fov: 42, who: 'ulysses', ref: [26, 90, 91], text: 'When I\nFrom Circe had departed' },
    { d: 6, f: [6, 4.2, 25], t: [7.5, 5.4, 31], l: [0, 2.6, 0], fov: 38, who: 'ulysses', ref: [26, 97, 98], text: 'Could overcome within me the desire\nI had to be experienced of the world,' },
    { d: 6, f: [-78, 26, 74], t: [-70, 23, 66], l: [0, 6, -20], fov: 40, who: 'ulysses', ref: [26, 100, 101], text: 'But I put forth on the high open sea\nWith one sole ship' },
    { d: 6, f: [-3, 1.6, 48], t: [-1.5, 2.4, 41], l: [0, 12.5, -30], fov: 54, who: 'ulysses', ref: [26, 107, 108], text: 'When at that narrow passage we arrived\nWhere Hercules his landmarks set as signals,' },
    { d: 6, f: [1.5, 2.9, 3.4], t: [1.1, 2.7, 0.6], l: [-0.1, 2.0, -8], fov: 44, who: 'ulysses', ref: [26, 112, 113], text: '‘O brothers, who amid a hundred thousand\nPerils,’ I said, ‘have come unto the West,' },
    { d: 3.5, f: [-0.9, 2.3, -0.9], t: [-0.6, 2.4, -2.4], l: [0.1, 2.5, -7.5], fov: 40, who: 'ulysses', ref: [26, 118, 118], text: 'Consider ye the seed from which ye sprang;' },
    { d: 6.5, f: [-6.4, 1.9, -15.5], t: [-5, 1.5, -14.2], l: [0, 2.3, -6], fov: 44, who: 'ulysses', ref: [26, 119, 120], text: 'Ye were not made to live like unto brutes,\nBut for pursuit of virtue and of knowledge.' },
    { d: 6, f: [2.4, 27, 7], t: [1, 32, 5.5], l: [0, 0, 1.6], fov: 44, who: 'ulysses', ref: [26, 124, 125], text: 'And having turned our stern unto the morning,\nWe of the oars made wings for our mad flight,' },
    { d: 5.5, f: [-30, 1.8, 26], t: [-27, 2.2, 24], l: [2, 5, -8], m: [2, 14, -14], fov: 56, who: 'ulysses', ref: [26, 127, 128], text: 'Already all the stars of the other pole\nThe night beheld' },
    { d: 6, f: [10, 6, 34], t: [6, 6.6, 28], l: [-2, 11, -60], fov: 40, who: 'ulysses', ref: [26, 133, 134], text: 'When there appeared to us a mountain, dim\nFrom distance, and it seemed to me so high' },
    { d: 5.5, f: [-15, 2.6, 21], t: [-13, 2.8, 18], l: [6, 14, -40], fov: 50, who: 'ulysses', ref: [26, 136, 137], text: 'Joyful were we, and soon it turned to weeping;\nFor out of the new land a whirlwind rose,' },
    { d: 6.5, f: [30, 23, 34], t: [25, 18, 28], l: [0, -4, 0], fov: 46, who: 'ulysses', ref: [26, 139, 139], text: 'Three times it made her whirl with all the waters,' },
    { d: 5.5, f: [-22, 5, 15], t: [-19.5, 4.2, 13], l: [0, 1.5, 0], m: [0, -0.5, 0], fov: 44, who: 'ulysses', ref: [26, 140, 141], text: 'At the fourth time it made the stern uplift,\nAnd the prow downward go, as pleased Another,' },
    { d: 7, f: [-16, 7, 27], t: [-17, 9, 31], l: [0, 1, 0], m: [0, 9, -30], fov: 48, who: 'ulysses', ref: [26, 142, 142], text: 'Until the sea above us closed again.' },
  ]), {
    0: { first: [at('virgil', on(SETS.sea)([-5.2, 3, 5.4]), on(SETS.sea)([-0.6, 5, -4]), 28, 3, { ...FLAME, power: 30 })], own: { dur: 3.6 } },
    1: { own: { dur: 3.6 }, then: [at('dante', on(SETS.sea)([-3.9, 3, 5.9]), on(SETS.sea)([-0.6, 5, -4]), -28, 3, { ...FLAME, power: 30 })] },
  }),
};

const foot: S['cast'] = [['virgil', [-1.1, 1.2, 7.6], 0.12], ['dante', [0.5, 1.2, 7.3], -0.05]];
const bertran: Scene = {
  id: 'malebolge-bertran', canto: 'Canto XXVIII',
  teach: { point: 'The counterpoise, contrapasso: he parted father from son, so he carries his own head apart. The punishment is the sin made visible.', source: 'Canto 28.136-142' },
  shots: cutIn(cut(SETS.bertran, [
    { d: 7, f: [-11, 4.4, 10], t: [-9.8, 3.9, 8.8], l: [0, 1.1, -6], fov: 42, who: 'dante', ref: [28, 118, 119], text: 'I truly saw, and still I seem to see it,\nA trunk without a head walk in like manner' },
    { d: 6, f: [-3.4, 0.9, -12.6], t: [-3.0, 1.1, -10.6], l: [0, 1.3, -6], fov: 40, who: 'dante', ref: [28, 121, 122], text: 'And by the hair it held the head dissevered,\nHung from the hand in fashion of a lantern,' },
    { d: 5.5, f: [-5.2, 1.5, -3.6], t: [-4.7, 1.4, -2.6], l: [0, 1.1, -2.6], m: [0, 1.1, -1.6], fov: 38, who: 'dante', ref: [28, 124, 125], text: 'It of itself made to itself a lamp,\nAnd they were two in one, and one in two;' },
    { d: 6, f: [1.7, 1.5, -4.4], t: [1.5, 1.9, -3.8], l: [-0.3, 2.1, 6], fov: 46, who: 'bertran', ref: [28, 130, 131], text: 'Behold now the sore penalty,\nThou, who dost breathing go the dead beholding;', cast: foot },
    { d: 6, f: [-6.2, 0.7, 1.8], t: [-5.4, 0.8, 1.4], l: [0, 1.8, 0.3], fov: 42, who: 'bertran', ref: [28, 134, 135], text: 'Know that Bertram de Born am I, the same\nWho gave to the Young King the evil comfort.' },
    { d: 5.5, f: [2.7, 3.1, 11.4], t: [2.4, 2.9, 10.8], l: [-0.2, 1.7, 0], fov: 38, who: 'bertran', ref: [28, 139, 140], text: 'Because I parted persons so united,\nParted do I now bear my brain, alas!', cast: [['dante', [0.5, 1.2, 7.3], -0.05], ['virgil', [2.3, 1.2, 7.6], 0.1]] },
    { d: 7, f: [0.8, 2.1, 5.4], t: [0.9, 2.7, 7], l: [0, 1.2, -6], m: [0, 1.4, -12], fov: 42, who: 'bertran', ref: [28, 142, 142], text: 'Thus is observed in me the counterpoise.' },
  ]), {
    0: { own: { dur: 5 }, then: [at('dante', on(SETS.bertran)([0.5, 1.2, 7.3]), on(SETS.bertran)([0, 2.4, -6]), 28, 3, { power: 24 })] },
    5: { own: { dur: 3.4 }, then: [at('dante', on(SETS.bertran)([0.5, 1.2, 7.3]), on(SETS.bertran)([-0.2, 2.5, 0]), -28, 3.2, { ...FLAME, h: 0.36 })] },
  }),
};
export const voices: Scene[] = [thieves, ulysses, bertran];
