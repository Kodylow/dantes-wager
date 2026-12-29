import { make } from './types.ts';
/** Shouldered into the stone and nailed there with its own sword. He turns his back on it, and then does not go. */
export const nailed = make({
  dur: 4.8, kill: 3.55, gap: 1.2, wall: 1.1, end: [0, -0.8, 0], on: ['umbra'], room: 1, when: ['wall'],
  verdict: { says: ['nailed.1'], blow: 4 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.3, kind: 'catch', ticks: 4, on: 'foe.RightHand' }, { at: 0.75, kind: 'slam', ticks: 7, slow: [0.5, 0.1], on: 'foe.Chest', way: [0, 0.3, 1] }, { at: 1.05, kind: 'take', ticks: 0, on: 'foe.RightHand' },
    { at: 1.45, kind: 'pierce', ticks: 9, slow: [0.4, 0.14], on: 'foe.Chest', way: [0.2, 0.3, 1] }, { at: 2.12, kind: 'boot', ticks: 7, slow: [0.5, 0.1], on: 'foe.Chest' },
    { at: 2.7, kind: 'hold', ticks: 0, slow: [0.7, 0.5] }, { at: 3.55, kind: 'cut', ticks: 8, slow: [0.35, 0.22], lost: ['head'], on: 'foe.Neck2', way: [-0.8, 0.6, 0.4] },
  ],
  shots: [
    { from: 0, to: 0.66, on: 'stage', eye: [[-2.6, 1.2, 0.5], [-2.5, 1.2, 0.0]], look: [[0, 1.15, -0.8], [0, 1.15, -1.3]], fov: 46, shake: 0.5 },
    { from: 0.66, to: 1.2, on: 'stage', eye: [[1.9, 1.0, -1.3], [1.8, 1.0, -1.25]], look: [0, 1.2, -1.75], fov: 50, shake: 1, roll: 0.04 },
    { from: 1.2, to: 1.95, on: 'stage', eye: [[-1.7, 1.45, -0.7], [-1.5, 1.4, -0.75]], look: [0, 1.25, -1.8], fov: 48, shake: 0.7 },
    { from: 1.95, to: 2.5, on: 'stage', eye: [[2.4, 0.7, -0.9], [2.3, 0.7, -0.95]], look: [0, 1.1, -1.45], fov: 48, shake: 0.8, roll: -0.03 },
    { from: 2.5, to: 3.34, on: 'stage', eye: [[1.35, 1.35, 1.1], [1.25, 1.35, 0.9]], look: [0.12, 1.25, -1.2], fov: [40, 37], shake: 0.25 },
    { from: 3.34, to: 4.0, on: 'stage', eye: [[-2.7, 0.9, -0.5], [-2.6, 0.9, -0.4]], look: [0, 1.25, -1.4], fov: 50, shake: 1 },
    { from: 4.0, to: 4.8, on: 'stage', eye: [[2.2, 0.4, -0.5], [2.4, 0.4, -0.4]], look: [0, 1.05, -1.45], fov: 48, shake: 0.3 },
  ],
});
