import { make } from './types.ts';
/** Through the back before it knew he was there; and then he says it in its ear. */
export const found = make({
  dur: 4.5, kill: 3.33, gap: 0.95, end: [0, -0.3, 0], on: ['umbra'], room: 2, when: ['behind'],
  verdict: { says: ['found.1'], blow: 2 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.32, kind: 'pierce', ticks: 9, slow: [0.35, 0.16], on: 'foe.Chest', way: [0, 0.25, -1] }, { at: 0.95, kind: 'catch', ticks: 3, on: 'foe.Neck1' }, { at: 1.3, kind: 'hold', ticks: 0, slow: [0.6, 0.7] },
    { at: 2.3, kind: 'crack', ticks: 5, slow: [0.5, 0.12], on: 'foe.Chest', way: [0, 0.4, -1] }, { at: 2.62, kind: 'boot', ticks: 4, on: 'foe.Spine2', way: [0, 0.4, -1] }, { at: 2.95, kind: 'knee', ticks: 0, on: 'foe.LeftShin' },
    { at: 3.33, kind: 'cut', ticks: 9, slow: [0.35, 0.24], lost: ['half'], on: 'foe.Spine2', way: [-0.9, 0.5, -0.3] },
  ],
  shots: [
    { from: 0, to: 0.3, on: 'stage', eye: [[-2.2, 1.1, 0.4], [-2.1, 1.1, 0.2]], look: [0, 1.2, -0.7], fov: 46, shake: 0.4 },
    { from: 0.3, to: 0.95, on: 'stage', eye: [[0.7, 1.0, -2.5], [0.65, 1.05, -2.35]], look: [0, 1.25, -0.9], fov: 46, shake: 0.9 },
    { from: 0.95, to: 2.25, on: 'stage', eye: [[-1.05, 1.62, -2.6], [-0.85, 1.62, -2.3]], look: [[0, 1.36, -0.8], [0, 1.42, -0.7]], fov: [42, 36], shake: 0.2, blur: 0.4 },
    { from: 2.25, to: 3.1, on: 'stage', eye: [[2.4, 0.9, -1.0], [2.5, 0.8, -1.2]], look: [[0, 1.1, -0.9], [0, 0.95, -1.2]], fov: 48, shake: 0.7 },
    { from: 3.1, to: 3.75, on: 'stage', eye: [[-2.3, 0.6, -2.2], [-2.2, 0.6, -2.3]], look: [0, 0.95, -1.0], fov: 50, shake: 1, roll: -0.04 },
    { from: 3.75, to: 4.5, on: 'stage', eye: [[1.1, 0.25, -3.1], [1.0, 0.25, -3.2]], look: [0, 0.95, -0.6], fov: 48, shake: 0.3 },
  ],
});
