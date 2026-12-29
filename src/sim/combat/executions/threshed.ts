import { make } from './types.ts';
/** Away with the other dogs. The man is kicked flat, taken up by the ankles, and swung: twice round, through whoever stands there, and then over his head and into the floor. */
export const threshed = make({
  dur: 5.1, kill: 3.7, gap: 1.3, end: [0, 0, 0], on: ['umbra'], room: 2.6, when: ['crowd'], tier: 1,
  verdict: { says: ['hound.1'], blow: 3 },
  swing: { r: 2.9, push: 7.5, up: 4.2, dmg: 42, turns: [[1.75, -55], [1.95, -20], [2.15, 60], [2.55, 330], [3.0, 705], [3.1, 720]] }, ring: { r: 4.2, push: 4.5, up: 3.6, dmg: 24 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'catch', ticks: 5, slow: [0.5, 0.08], on: 'foe.tip' }, { at: 0.72, kind: 'boot', ticks: 7, slow: [0.45, 0.1], on: 'foe.Chest', way: [0, 0.3, -1] }, { at: 1.06, kind: 'land', ticks: 0, on: 'foe.Spine2' },
    { at: 1.4, kind: 'take', ticks: 0, on: 'foe.LeftFoot' }, { at: 1.95, kind: 'swing', ticks: 0, on: 'foe.Hips' }, { at: 2.2, kind: 'swing', ticks: 4, slow: [0.35, 0.22], on: 'foe.Hips' }, { at: 2.6, kind: 'swing', ticks: 0, on: 'foe.Hips' }, { at: 2.85, kind: 'swing', ticks: 0, on: 'foe.Hips' },
    { at: 3.3, kind: 'lift', ticks: 0, slow: [0.5, 0.14], on: 'foe.Hips' }, { at: 3.7, kind: 'slam', ticks: 13, slow: [0.24, 0.32], on: 'foe.Head', way: [0, 1, -0.3] }, { at: 4.55, kind: 'step', ticks: 0, on: 'hero.LeftFoot' },
  ],
  shots: [
    { from: 0, to: 0.6, on: 'stage', eye: [[-2.5, 1.25, 0.3], [-2.4, 1.2, 0.1]], look: [0, 1.2, -0.75], fov: 46, shake: 0.7 },
    { from: 0.6, to: 1.3, on: 'stage', eye: [[-2.7, 0.55, -0.7], [-2.7, 0.5, -1.0]], look: [[0, 0.95, -0.8], [0, 0.6, -1.2]], fov: 52, shake: 0.9, roll: 0.03 },
    { from: 1.3, to: 1.92, on: 'stage', eye: [[1.5, 0.45, -2.9], [1.6, 0.6, -2.9]], look: [[0, 0.7, -0.6], [0, 0.95, -0.4]], fov: 50, shake: 0.4 },
    // One take, low, against the sky: they go by the lens, and then he comes down in front of it.
    { from: 1.92, to: 4.4, on: 'stage', eye: [[-3.9, 0.7, -1.7], [-3.2, 0.4, -2.1]], look: [[0, 1.35, -0.3], [0, 1.15, -0.7]], fov: [60, 58], shake: 1 },
    { from: 4.4, to: 5.1, on: 'stage', eye: [[1.7, 0.4, -3.0], [1.6, 0.4, -2.9]], look: [0, 0.8, -0.4], fov: 52, shake: 0.3 },
  ],
});
