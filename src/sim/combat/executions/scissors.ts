import { make } from './types.ts';
/** It strikes; he takes the arm, the sword, the leg and the head, in that order, and with its own steel. */
export const scissors = make({
  dur: 3.8, kill: 2.72, gap: 1.2, end: [-0.01, -2.14, 180], on: ['umbra'], room: 2.4,
  verdict: { says: ['scissors.1'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.25, kind: 'catch', ticks: 4, on: 'foe.RightHand' }, { at: 0.6, kind: 'crack', ticks: 7, slow: [0.45, 0.1], on: 'foe.RightForeArm' }, { at: 0.88, kind: 'take', ticks: 0, on: 'hero.LeftHand' },
    { at: 1.25, kind: 'stab', ticks: 8, slow: [0.5, 0.1], on: 'foe.LeftLeg' }, { at: 1.52, kind: 'knee', ticks: 0, on: 'foe.RightShin' }, { at: 2.2, kind: 'lay', ticks: 0, on: 'foe.Neck1' },
    { at: 2.33, kind: 'hold', ticks: 0, slow: [0.3, 0.32] }, { at: 2.72, kind: 'cut', ticks: 7, slow: [0.4, 0.2], lost: ['head'], on: 'foe.Neck2', way: [0.5, 0.1, -1] }, { at: 3.72, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  // Down his right side as he takes the arm, the sword and the leg; round before it as he goes behind; and its face is what we see when the blades close.
  lens: { on: 'stage', shake: 0.5, keys: [
    [0.45, [2.2, 1.15, -0.1], [0, 1.1, -0.6], 44],
    [1.2, [1.9, 0.8, 0.3], [0, 0.85, -0.7], 44],
    [1.9, [1.3, 1.2, 1.3], [0, 1.1, -1.1], 40],
    [2.5, [0.5, 1.3, 2], [0, 1.25, -1.3], 27],
    [2.8, [0.35, 1.3, 1.9], [0, 1.3, -1.3], 26],
    [3.2, [-0.4, 1.1, 1.9], [0, 1, -1.2], 36],
    [3.8, [-1.4, 0.9, 1.6], [0, 0.7, -1], 46],
  ] },
  shots: [],
});
