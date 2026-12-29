import { make } from './types.ts';
/** It strikes; he takes the arm, the sword, the leg and the head, in that order, and with its own steel. */
export const scissors = make({
  dur: 3.8, kill: 2.75, gap: 1.2, end: [-0.01, -1.94, 180], on: ['umbra'], room: 2.4,
  verdict: { says: ['scissors.1'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.25, kind: 'catch', ticks: 4, on: 'foe.RightHand' }, { at: 0.6, kind: 'crack', ticks: 7, slow: [0.45, 0.1], on: 'foe.RightForeArm' }, { at: 0.88, kind: 'take', ticks: 0, on: 'hero.LeftHand' },
    { at: 1.25, kind: 'stab', ticks: 8, slow: [0.5, 0.1], on: 'foe.LeftLeg' }, { at: 1.52, kind: 'knee', ticks: 0, on: 'foe.RightShin' }, { at: 2.2, kind: 'lay', ticks: 0, on: 'foe.Neck1' },
    { at: 2.33, kind: 'hold', ticks: 0, slow: [0.3, 0.32] }, { at: 2.75, kind: 'cut', ticks: 7, slow: [0.4, 0.2], lost: ['head'], on: 'foe.Neck2', way: [0.95, 0.2, 0.1] }, { at: 3.72, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [
    { from: 0, to: 0.25, on: 'stage', eye: [[-2.5, 1.25, 0.5], [-2.2, 1.3, 0.2]], look: [0, 1.15, -0.6], fov: 44 },
    { from: 0.25, to: 0.86, on: 'stage', eye: [[-1.95, 1.35, -0.35], [-1.8, 1.25, -0.4]], look: [0, 1.2, -0.65], fov: 44, shake: 0.9, roll: 0.03 },
    { from: 0.86, to: 1.22, on: 'stage', eye: [[1.7, 0.7, -1.7], [1.6, 0.65, -1.6]], look: [0, 1.15, -0.7], fov: 50, shake: 0.4 },
    { from: 1.22, to: 1.64, on: 'stage', eye: [[-2.1, 0.7, -0.9], [-2.0, 0.75, -0.6]], look: [[0.05, 0.8, -0.9], [0.05, 0.9, -1.1]], fov: 46, shake: 1, roll: -0.05 },
    { from: 1.64, to: 2.12, on: 'stage', eye: [[1.25, 1.25, 1.1], [0.95, 1.3, 0.9]], look: [0.05, 1.1, -1.2], fov: 42, shake: 0.4 },
    // From far off through a long glass, so that he stands over it as tall as he is.
    { from: 2.12, to: 2.73, on: 'stage', eye: [[0.5, 1.3, 3.1], [0.42, 1.32, 2.7]], look: [[0, 1.2, -1.3], [0, 1.36, -1.3]], fov: [19, 13], shake: 0.1, blur: 0.4 },
    { from: 2.73, to: 3.3, on: 'stage', eye: [[1.75, 0.8, 0.55], [1.9, 0.75, 0.75]], look: [[0.1, 1.5, -1.3], [0.1, 1.32, -1.25]], fov: 47, shake: 1, roll: 0.03 },
    { from: 3.3, to: 3.8, on: 'stage', eye: [[-1.9, 0.5, 0.7], [-2.0, 0.6, 0.9]], look: [[0, 0.95, -1.1], [0, 0.75, -0.9]], fov: 48, shake: 0.7 },
  ],
});
