import { make } from './types.ts';
/** Reaped: one arm, the other, a leg; and when nothing is left to it but to hear, the head. */
export const sheaf = make({
  dur: 5.2, kill: 3.95, gap: 1.3, end: [0, -0.75, 0], on: ['umbra'], room: 2.2, tier: 2,
  verdict: { says: ['sheaf.1'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.4, kind: 'cut', ticks: 7, slow: [0.45, 0.1], lost: ['armR'], on: 'foe.RightArm', way: [0.9, 0.7, -0.2] }, { at: 0.98, kind: 'cut', ticks: 7, slow: [0.45, 0.1], lost: ['armL'], on: 'foe.LeftArm', way: [-0.9, 0.6, -0.2] },
    { at: 1.75, kind: 'cut', ticks: 8, slow: [0.4, 0.16], lost: ['legL'], on: 'foe.LeftLeg', way: [-0.9, 0.3, 0.1] }, { at: 2.05, kind: 'knee', ticks: 0, on: 'foe.RightShin' }, { at: 2.4, kind: 'hold', ticks: 0, slow: [0.6, 0.7] },
    { at: 3.95, kind: 'cut', ticks: 11, slow: [0.3, 0.26], lost: ['head'], on: 'foe.Neck2', way: [0.3, 1, -0.5] }, { at: 4.6, kind: 'fall', ticks: 0, on: 'foe.Hips' },
  ],
  shots: [
    { from: 0, to: 0.72, on: 'stage', eye: [[-2.6, 1.25, 0.2], [-2.5, 1.25, -0.1]], look: [0, 1.2, -0.85], fov: 47, shake: 0.8 },
    { from: 0.72, to: 1.38, on: 'stage', eye: [[2.4, 1.0, -0.3], [2.3, 1.0, -0.5]], look: [0, 1.15, -1.0], fov: 47, shake: 0.9, roll: -0.03 },
    { from: 1.38, to: 2.2, on: 'stage', eye: [[-2.6, 0.45, -1.5], [-2.5, 0.42, -1.55]], look: [[0, 0.95, -1.0], [0, 0.8, -1.05]], fov: 52, shake: 1, roll: 0.04 },
    { from: 2.2, to: 3.45, on: 'stage', eye: [[1.9, 0.8, -0.95], [1.65, 0.85, -0.9]], look: [[0, 1.05, -0.7], [0, 1.12, -0.7]], fov: [48, 40], shake: 0.2, blur: 0.3 },
    { from: 3.45, to: 4.35, on: 'stage', eye: [[-2.7, 0.55, -0.9], [-2.6, 0.5, -1.0]], look: [0, 1.15, -1.1], fov: 54, shake: 1 },
    { from: 4.35, to: 5.2, on: 'stage', eye: [[1.7, 0.35, -2.6], [1.6, 0.35, -2.7]], look: [0, 0.85, -0.9], fov: 50, shake: 0.3 },
  ],
});
