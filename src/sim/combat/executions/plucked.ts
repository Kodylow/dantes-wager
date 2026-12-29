import { make } from './types.ts';
/** The Black Cherub, who won a soul by argument, answered. Its leg cut from under it; his boot between its wings; one hacked off, the one above it torn out by hand, on its own words of the twenty-seventh canto; held up for it to see; and the steel down through its back in both hands. */
export const plucked = make({
  dur: 5.6, kill: 3.75, gap: 1.6, end: [0.05, -2.5, 180], on: ['cherub'], room: 2.8,
  verdict: { says: ['logic.1'], blow: 4 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'catch', ticks: 5, slow: [0.5, 0.08], on: 'foe.tip' }, { at: 0.95, kind: 'cut', ticks: 5, slow: [0.45, 0.12], on: 'foe.LeftShin', way: [-0.6, 0.3, 0.5] }, { at: 1.14, kind: 'knee', ticks: 0, on: 'foe.LeftShin' },
    { at: 1.62, kind: 'boot', ticks: 4, on: 'foe.Chest', way: [0, 0.2, 1] }, { at: 1.98, kind: 'cut', ticks: 7, slow: [0.4, 0.1], on: 'foe.LUp', way: [0.5, 0.7, -0.3] }, { at: 2.3, kind: 'flail', ticks: 0, slow: [0.45, 0.35], on: 'foe.LUp' },
    { at: 2.72, kind: 'pluck', ticks: 12, slow: [0.25, 0.3], on: 'foe.LUp', way: [0.6, 0.8, -0.8] }, { at: 3.75, kind: 'pierce', ticks: 11, slow: [0.25, 0.3], on: 'foe.Chest', way: [0, 0.2, 1] },
    { at: 4.35, kind: 'tear', ticks: 0, on: 'foe.Chest', way: [0, 1, -0.5] }, { at: 4.8, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [
    { from: 0, to: 0.62, on: 'stage', eye: [[-2.6, 0.9, 0.6], [-2.5, 0.85, 0.4]], look: [[0, 1.45, -0.9], [0, 1.3, -0.9]], fov: 52, shake: 0.8 },
    { from: 0.62, to: 1.4, on: 'stage', eye: [[-1.9, 0.5, 0.7], [-1.8, 0.5, 0.6]], look: [[0.3, 1.0, -1.2], [0.2, 1.0, -1.6]], fov: 56, shake: 0.9 },
    { from: 1.4, to: 2.12, on: 'stage', eye: [[2.7, 1.3, -3.0], [2.5, 1.3, -2.9]], look: [[0.1, 1.2, -1.95], [0.1, 1.25, -1.95]], fov: 52, shake: 0.8 },
    { from: 2.12, to: 2.6, on: 'stage', eye: [[1.75, 1.5, -2.55], [1.4, 1.5, -2.45]], look: [[0.1, 1.4, -1.95], [0.1, 1.45, -1.95]], fov: [50, 44], shake: 0.4, blur: 0.3 },
    { from: 2.6, to: 3.4, on: 'stage', eye: [[2.5, 0.5, -4.3], [2.6, 0.45, -4.4]], look: [[0.2, 1.4, -2.0], [0.4, 1.8, -2.2]], fov: [54, 58], shake: 1 },
    { from: 3.4, to: 4.5, on: 'stage', eye: [[2.5, 0.6, -0.3], [2.4, 0.55, -0.4]], look: [[0, 1.4, -1.9], [0, 1.1, -1.8]], fov: 54, shake: 1 },
    { from: 4.5, to: 5.6, on: 'stage', eye: [[1.7, 0.4, 1.3], [1.6, 0.42, 1.2]], look: [[0, 0.95, -2.0], [0, 1.0, -2.1]], fov: 48, shake: 0.2 },
  ],
});
