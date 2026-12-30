import { make } from './types.ts';
/** The sword arm off; then by the throat, one-handed, out over the drop, to be told why. */
export const cast = make({
  dur: 4.6, kill: 3.1, gap: 1.2, edge: 0.9, end: [0, -1.35, 0], on: ['umbra'], room: 1, when: ['ledge'],
  verdict: { says: ['cast.1'], blow: 2 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.38, kind: 'cut', ticks: 7, slow: [0.45, 0.12], lost: ['armR'], on: 'foe.RightForeArm', way: [-0.9, 0.6, 0.1] }, { at: 0.8, kind: 'catch', ticks: 5, on: 'foe.Neck1' },
    { at: 1.75, kind: 'hold', ticks: 0, slow: [0.6, 0.7] }, { at: 2.6, kind: 'pierce', ticks: 9, slow: [0.35, 0.16], on: 'foe.Chest', way: [0, 0.3, -1] }, { at: 3.1, kind: 'boot', ticks: 7, slow: [0.35, 0.2], on: 'foe.Chest', way: [0, 0.3, -1] },
  ],
  shots: [
    { from: 0, to: 0.7, on: 'stage', eye: [[-2.4, 1.2, 0.5], [-2.3, 1.2, 0.3]], look: [0, 1.15, -0.8], fov: 46, shake: 0.7 },
    { from: 0.7, to: 1.6, on: 'stage', eye: [[2.2, 1.0, -0.4], [2.2, 1.1, -1.4]], look: [[0, 1.3, -0.9], [0, 1.4, -1.8]], fov: 48, shake: 0.6 },
    { from: 1.6, to: 2.52, on: 'stage', eye: [[1.35, 2.2, -0.75], [1.2, 2.1, -0.95]], look: [0.05, 1.15, -2.0], fov: [50, 44], shake: 0.2 },
    { from: 2.52, to: 3.0, on: 'stage', eye: [[2.4, 1.3, -1.5], [2.3, 1.3, -1.5]], look: [0, 1.35, -1.8], fov: 46, shake: 0.8 },
    { from: 3.0, to: 3.5, on: 'stage', eye: [[-2.7, 0.9, -1.3], [-2.7, 0.9, -1.4]], look: [[0, 1.1, -1.7], [0, 0.8, -2.2]], fov: 50, shake: 1, roll: 0.04 },
    { from: 3.5, to: 4.6, on: 'stage', eye: [[1.1, 3.2, -4.4], [1.0, 3.3, -4.5]], look: [[0, -0.4, -2.6], [0, -0.7, -2.7]], fov: 62, shake: 0.3 },
  ],
});
