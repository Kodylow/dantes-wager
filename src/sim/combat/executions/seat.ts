import { make } from './types.ts';
/** For one who does not know he is there. He sets the sword down like a chair, point up, and sits the man on it: a hand in the collar, and backward. Then he rocks him up off the blade, lets go of him, and is past before he has done falling. */
export const seat = make({
  dur: 3.1, kill: 0.84, gap: 1.6, end: [0.66, -2.4, 0], on: ['umbra'], room: 1.6, when: ['behind', 'unaware'],
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.5, kind: 'catch', ticks: 0, on: 'foe.Neck1' }, { at: 0.84, kind: 'pierce', ticks: 4, slow: [0.35, 0.12], lost: [], on: 'foe.Chest', way: [0, 1, 0.1] }, { at: 0.93, kind: 'fall', ticks: 0, on: 'foe.Hips' },
    { at: 1.14, kind: 'wrench', ticks: 0, on: 'foe.Chest', way: [0.1, 1, -0.3] }, { at: 1.78, kind: 'tear', ticks: 0, on: 'foe.Chest', way: [0, 0.4, 1] }, { at: 2.16, kind: 'lay', ticks: 0, on: 'foe.Chest' }, { at: 2.45, kind: 'step', ticks: 0, on: 'hero.RightFoot' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.4, [-1.7, 1.15, -2.6], [0.05, 1.25, -1.3], 46], [0.84, [-1.75, 0.75, -2.7], [0.1, 0.75, -1.15], 46], [1.5, [-1.6, 0.6, -2.6], [0.12, 0.62, -1.1], 42], [2.1, [-1.7, 0.7, -2.4], [0.2, 0.85, -1.2], 46], [2.7, [-1.5, 0.8, -1.2], [0.5, 1.0, -2.2], 50],
  ] },
});
