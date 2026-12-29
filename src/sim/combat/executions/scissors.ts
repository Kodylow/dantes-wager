import { make } from './types.ts';
/** It strikes; he takes the arm, the sword, the leg and the head, in that order, and with its own steel. */
export const scissors = make({
  dur: 3.8, kill: 2.75, gap: 1.2, end: [-0.01, -2.14, 180], on: ['umbra'], room: 2.4,
  verdict: { says: ['scissors.1'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.25, kind: 'catch', ticks: 4, on: 'foe.RightHand' }, { at: 0.6, kind: 'crack', ticks: 7, slow: [0.45, 0.1], on: 'foe.RightForeArm' }, { at: 0.88, kind: 'take', ticks: 0, on: 'hero.LeftHand' },
    { at: 1.25, kind: 'stab', ticks: 8, slow: [0.5, 0.1], on: 'foe.LeftLeg' }, { at: 1.52, kind: 'knee', ticks: 0, on: 'foe.RightShin' }, { at: 2.2, kind: 'lay', ticks: 0, on: 'foe.Neck1' },
    { at: 2.33, kind: 'hold', ticks: 0, slow: [0.3, 0.32] }, { at: 2.75, kind: 'cut', ticks: 7, slow: [0.4, 0.2], lost: ['head'], on: 'foe.Neck2', way: [0.5, 0.1, -1] }, { at: 3.72, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [
    // The arm, the sword and the leg from one side, so that it is plain whose hand is where.
    { from: 0, to: 1.2, on: 'stage', eye: [[2.5, 1.2, -0.15], [2.1, 1.1, -0.35]], look: [[0, 1.15, -0.55], [0, 1.05, -0.65]], fov: [44, 40], shake: 0.5 },
    { from: 1.2, to: 1.58, on: 'stage', eye: [[1.9, 0.55, 0.15], [1.8, 0.6, 0.35]], look: [[0, 0.8, -0.7], [0, 0.9, -0.8]], fov: 48, shake: 1, roll: 0.05 },
    { from: 1.58, to: 2.12, on: 'stage', eye: [[1.25, 1.25, 1.1], [0.95, 1.3, 0.9]], look: [0.05, 1.1, -1.2], fov: 42, shake: 0.4 },
    // From far off through a long glass, so that he stands over it as tall as he is.
    { from: 2.12, to: 2.73, on: 'stage', eye: [[0.5, 1.3, 3.1], [0.42, 1.32, 2.7]], look: [[0, 1.2, -1.3], [0, 1.32, -1.3]], fov: [19, 14], shake: 0.1, blur: 0.4 },
    // The same glass, let out: the blades close, and it slides, and falls at us.
    { from: 2.73, to: 3.36, on: 'stage', eye: [[0.42, 1.32, 2.7], [0.42, 1.3, 2.75]], look: [[0, 1.32, -1.3], [0.05, 1.12, -1.3]], fov: [14, 25], shake: 0.8 },
    { from: 3.36, to: 3.8, on: 'stage', eye: [[-1.9, 0.5, 0.7], [-2.0, 0.6, 0.9]], look: [[0, 0.95, -1.1], [0, 0.75, -0.9]], fov: 48, shake: 0.7 },
  ],
});
