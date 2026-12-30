import { make } from './types.ts';
/** The first miser he kills, with its own weight. It heaves the stone up out of the ground and comes on behind it "by main force of chest" (7.27). He is off its road at the last step, and takes the leg from under it as it goes by. It lies on its face and crawls after what is its own, one fist shut (7.57); he walks round behind the stone, in no hurry, puts his shoulder to it, and gives it back. */
export const miser = make({
  dur: 5.6, kill: 3.54, gap: 2.6, end: [0, 0.78, 0], on: ['umbra'], named: 'miser', first: ['miser'], room: 4,
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.2, kind: 'quake', ticks: 0, on: 'foe.RightHand' }, { at: 0.52, kind: 'roll', ticks: 0, on: 'foe.RightHand' },
    { at: 1.02, kind: 'cut', ticks: 3, slow: [0.3, 0.14], lost: ['legR'], on: 'foe.RightShin', way: [0.5, 0.5, -0.4] }, { at: 1.5, kind: 'fall', ticks: 0, on: 'foe.Chest' },
    { at: 1.86, kind: 'step', ticks: 0, on: 'hero.RightFoot' }, { at: 2.22, kind: 'step', ticks: 0, on: 'hero.LeftFoot' }, { at: 2.6, kind: 'step', ticks: 0, on: 'hero.RightFoot' }, { at: 3.1, kind: 'roll', ticks: 0, on: 'hero.LeftHand' },
    { at: 3.54, kind: 'crush', ticks: 3, slow: [0.4, 0.2], on: 'foe.Head', way: [0, 0.4, 1] }, { at: 3.85, kind: 'crack', ticks: 0, on: 'foe.Chest', way: [0, 1, 0] },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.3, [-1.9, 1.2, 1.3], [0, 0.95, -1.2], 56], [0.62, [-2.7, 0.9, -0.3], [-0.2, 0.9, -0.9], 56], [0.98, [-2.2, 0.62, -2.1], [-0.25, 0.7, -0.75], 54], [1.25, [-2.3, 0.6, -2.0], [-0.2, 0.65, -0.6], 54], [1.8, [-2.7, 0.7, -1.0], [-0.2, 0.75, 0.0], 54], [2.5, [-2.6, 0.75, 0.2], [-0.1, 0.8, 0.6], 54], [3.1, [-2.0, 0.6, -0.1], [0, 0.75, 0.6], 54], [3.6, [-1.8, 0.5, -0.6], [0, 0.65, 0.1], 56], [4.2, [-2.1, 0.7, -0.5], [0, 0.6, -0.3], 54], [5.4, [-2.2, 0.85, 0.0], [0, 0.75, -0.1], 54],
  ] },
});
