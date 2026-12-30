import { make } from './types.ts';
/** Broken at the knee, its head drawn back by the hood, and the whole length of the sword put down the throat that lied. */
export const gullet = make({
  dur: 4.8, kill: 3.0, gap: 1.2, end: [0.05, -0.3, 0], on: ['umbra'], room: 2,
  verdict: { says: ['logic.1', 'tongue.1'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.32, kind: 'catch', ticks: 5, slow: [0.5, 0.08], on: 'foe.RightForeArm' }, { at: 0.8, kind: 'crack', ticks: 5, slow: [0.5, 0.12], on: 'foe.LeftLeg', way: [0.2, 0.3, -1] }, { at: 1.08, kind: 'knee', ticks: 0, on: 'foe.RightLeg' }, { at: 1.42, kind: 'wrench', ticks: 3, on: 'foe.Head' },
    { at: 2.05, kind: 'hold', ticks: 0, slow: [0.45, 0.5], on: 'foe.Head' }, { at: 3.0, kind: 'pierce', ticks: 12, slow: [0.25, 0.4], on: 'foe.Head', way: [0, 1, 0.5] }, { at: 3.95, kind: 'tear', ticks: 0, on: 'foe.Head', way: [0.2, 1, 0.4] }, { at: 4.35, kind: 'fall', ticks: 0, on: 'foe.Hips' },
  ],
  shots: [
    { from: 0, to: 0.62, on: 'stage', eye: [[-2.5, 1.25, 0.3], [-2.4, 1.25, 0.1]], look: [0, 1.2, -0.75], fov: 46, shake: 0.7 },
    { from: 0.62, to: 1.3, on: 'stage', eye: [[2.2, 0.45, -0.5], [2.1, 0.45, -0.6]], look: [[0, 0.85, -0.8], [0, 0.75, -0.9]], fov: 48, shake: 0.9 },
    { from: 1.3, to: 2.05, on: 'stage', eye: [[-1.9, 0.7, -1.5], [-1.75, 0.7, -1.5]], look: [[0, 1.1, -0.9], [0, 1.3, -0.9]], fov: [50, 46], shake: 0.4 },
    { from: 2.05, to: 2.88, on: 'stage', eye: [[-1.35, 0.95, -1.25], [-1.2, 0.98, -1.2]], look: [[0, 1.4, -0.95], [0, 1.45, -0.95]], fov: [54, 46], shake: 0.15, blur: 0.4 },
    { from: 2.88, to: 3.85, on: 'stage', eye: [[-2.4, 0.8, -0.8], [-2.25, 0.75, -0.85]], look: [[0, 1.15, -0.85], [0, 1.0, -0.9]], fov: 48, shake: 1 },
    { from: 3.85, to: 4.8, on: 'stage', eye: [[1.6, 0.3, -2.6], [1.5, 0.3, -2.5]], look: [0, 0.95, -0.7], fov: 48, shake: 0.35 },
  ],
});
