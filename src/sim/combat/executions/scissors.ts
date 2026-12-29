import { make } from './types.ts';
/** It strikes; he takes the arm, the sword, the leg and the head, in that order, and with its own steel. */
export const scissors = make({
  dur: 4.6, kill: 3.42, gap: 1.2, end: [-0.01, -1.94, 180], on: ['umbra'], room: 2.4,
  verdict: { says: ['scissors.1'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.3, kind: 'catch', ticks: 4, on: 'foe.RightHand' }, { at: 0.7, kind: 'crack', ticks: 7, slow: [0.45, 0.12], on: 'foe.RightForeArm' }, { at: 1.05, kind: 'take', ticks: 0, on: 'hero.LeftHand' },
    { at: 1.5, kind: 'stab', ticks: 8, slow: [0.5, 0.1], on: 'foe.LeftLeg' }, { at: 1.9, kind: 'knee', ticks: 0, on: 'foe.RightShin' }, { at: 2.86, kind: 'lay', ticks: 0, on: 'foe.Neck1' },
    { at: 3.0, kind: 'hold', ticks: 0, slow: [0.3, 0.32] }, { at: 3.42, kind: 'cut', ticks: 7, slow: [0.4, 0.2], lost: ['head'], on: 'foe.Neck2', way: [0.6, 0.7, 0.5] }, { at: 4.42, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [
    { from: 0, to: 0.3, on: 'stage', eye: [[-2.5, 1.25, 0.5], [-2.2, 1.3, 0.2]], look: [0, 1.15, -0.6], fov: 44 },
    { from: 0.3, to: 1.0, on: 'stage', eye: [[-1.95, 1.35, -0.35], [-1.8, 1.25, -0.4]], look: [0, 1.2, -0.65], fov: 44, shake: 0.9, roll: 0.03 },
    { from: 1.0, to: 1.46, on: 'stage', eye: [[1.7, 0.7, -1.7], [1.6, 0.65, -1.6]], look: [0, 1.15, -0.7], fov: 50, shake: 0.4 },
    { from: 1.46, to: 2.05, on: 'stage', eye: [[-2.1, 0.7, -0.9], [-2.0, 0.75, -0.6]], look: [[0.05, 0.8, -0.9], [0.05, 0.9, -1.1]], fov: 46, shake: 1, roll: -0.05 },
    { from: 2.05, to: 2.7, on: 'stage', eye: [[1.25, 1.25, 1.1], [0.95, 1.3, 0.9]], look: [0.05, 1.1, -1.2], fov: 42, shake: 0.4 },
    { from: 2.7, to: 3.4, on: 'stage', eye: [[0.8, 1.35, 0.6], [0.55, 1.4, 0.15]], look: [[0, 1.2, -1.3], [0.02, 1.27, -1.3]], fov: [42, 38], shake: 0.25, blur: 0.4 },
    { from: 3.4, to: 3.95, on: 'stage', eye: [[0.7, 1.15, 1.0], [0.75, 1.1, 1.15]], look: [[0, 1.4, -1.3], [0, 1.25, -1.3]], fov: 54, shake: 1, roll: 0.04 },
    { from: 3.95, to: 4.6, on: 'stage', eye: [[-1.9, 0.5, 0.7], [-2.0, 0.6, 0.9]], look: [[0, 0.95, -1.1], [0, 0.75, -0.9]], fov: 48, shake: 0.7 },
  ],
});
