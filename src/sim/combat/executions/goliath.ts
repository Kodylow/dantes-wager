import { make } from './types.ts';
/** The giant's own weapon, as David had the Philistine's: its leg cut from under it, nailed to the floor by the thigh, its hammer torn out of its hands, and brought down on it. It stays on its knee until he takes back the sword that holds it there. */
export const goliath = make({
  dur: 5.7, kill: 4.2, gap: 2.0, end: [0.1, -0.5, 0], on: ['brute'], room: 2.6,
  verdict: { says: ['goliath.1'], blow: 5 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.42, kind: 'slam', ticks: 7, slow: [0.5, 0.12], on: 'foe.tip' }, { at: 1.05, kind: 'cut', ticks: 7, slow: [0.45, 0.12], on: 'foe.LeftShin', way: [-0.8, 0.3, 0.5] }, { at: 1.32, kind: 'knee', ticks: 0, on: 'foe.LeftShin' },
    { at: 1.95, kind: 'pierce', ticks: 9, slow: [0.4, 0.2], on: 'foe.RightShin', way: [-0.2, 0.9, 0.4] }, { at: 2.56, kind: 'boot', ticks: 6, slow: [0.5, 0.1], on: 'foe.Chest', way: [0, 0.3, -1] }, { at: 2.66, kind: 'wrench', ticks: 0, on: 'foe.RightHand', way: [0, 0.4, 1] },
    { at: 3.3, kind: 'crack', ticks: 9, slow: [0.35, 0.2], on: 'foe.Chest', way: [-1, 0.3, 0] }, { at: 4.2, kind: 'cut', ticks: 13, slow: [0.22, 0.34], lost: ['head'], on: 'foe.Neck1', way: [0.1, 0.8, -0.6] }, { at: 4.27, kind: 'slam', ticks: 0, on: 'foe.tip' },
    { at: 4.95, kind: 'tear', ticks: 0, on: 'foe.RightShin', way: [0, 1, 0.5] }, { at: 5.4, kind: 'fall', ticks: 0, on: 'foe.Hips' },
  ],
  shots: [
    { from: 0, to: 0.62, on: 'stage', eye: [[-3.0, 0.7, 0.9], [-2.9, 0.7, 0.7]], look: [[0, 1.3, -1.0], [0, 1.0, -0.9]], fov: 52, shake: 0.9 },
    { from: 0.62, to: 1.45, on: 'stage', eye: [[-2.5, 0.6, -0.2], [-2.5, 0.55, -0.4]], look: [[0.2, 1.0, -1.4], [0.1, 0.9, -1.5]], fov: 54, shake: 1 },
    { from: 1.45, to: 2.3, on: 'stage', eye: [[2.2, 1.1, -0.6], [2.0, 1.05, -0.7]], look: [[0, 1.2, -1.2], [-0.1, 0.95, -1.3]], fov: 50, shake: 0.6 },
    { from: 2.3, to: 2.95, on: 'stage', eye: [[-2.7, 0.8, -0.9], [-2.7, 0.8, -0.7]], look: [0, 1.15, -1.1], fov: 52, shake: 0.9 },
    { from: 2.95, to: 3.65, on: 'stage', eye: [[2.7, 0.75, -0.7], [2.6, 0.7, -0.8]], look: [0, 1.15, -1.3], fov: 54, shake: 1, roll: 0.04 },
    { from: 3.65, to: 4.62, on: 'stage', eye: [[-2.6, 0.35, -1.0], [-2.4, 0.35, -1.1]], look: [[0, 1.4, -1.1], [0, 1.15, -1.3]], fov: 56, shake: 1 },
    { from: 4.62, to: 5.7, on: 'stage', eye: [[2.5, 0.4, 0.5], [2.7, 0.4, 0.6]], look: [[0, 0.95, -1.2], [0, 0.95, -1.0]], fov: 50, shake: 0.5 },
  ],
});
