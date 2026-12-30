import { make } from './types.ts';
/** For one who does not know he is there, and whose sin was money. A florin over his shoulder. It rings on the stones, he stoops for it, and holds out his neck to the sword. */
export const coin = make({
  dur: 3.3, kill: 1.86, gap: 2.2, end: [-0.72, -4.2, 0], on: ['umbra'], room: 2.6, when: ['behind', 'unaware'], named: 'miser',
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.28, kind: 'toss', ticks: 0, on: 'hero.LeftHand', way: [0, 1, -0.6] }, { at: 0.72, kind: 'ring', ticks: 0 }, { at: 1.86, kind: 'cut', ticks: 4, slow: [0.35, 0.14], lost: ['head'], on: 'foe.Neck2', way: [0.05, -0.85, -0.5] }, { at: 2.2, kind: 'knee', ticks: 0, on: 'foe.LeftShin' }, { at: 2.46, kind: 'fall', ticks: 0, on: 'foe.Chest' }, { at: 2.75, kind: 'step', ticks: 0, on: 'hero.RightFoot' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.35, [-1.9, 1.15, -3.2], [-0.05, 1.15, -1.7], 50], [0.9, [-1.7, 0.75, -4.4], [-0.1, 0.75, -2.4], 48], [1.5, [-1.45, 0.55, -4.8], [-0.3, 0.95, -2.5], 48], [1.9, [-1.3, 0.5, -4.8], [-0.3, 0.8, -2.5], 48], [2.5, [-2.5, 0.6, -4.2], [-0.45, 0.8, -2.9], 48], [3.0, [-2.7, 0.8, -3.2], [-0.6, 0.95, -3.9], 48],
  ] },
});
