import { make } from './types.ts';
/** Two at once. He takes the stroke of the one by the wrist, and leads it, sword and all, into the other; then his own through both. */
export const blind = make({
  dur: 4.9, kill: 3.2, gap: 1.2, end: [0.35, -1.0, -90], on: ['umbra'], room: 2.2, when: ['pair'], second: { at: [1.35, -1.0, -90], dies: 3.2 },
  verdict: { says: ['blind.1'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'catch', ticks: 5, slow: [0.5, 0.08], on: 'foe.RightForeArm' }, { at: 0.86, kind: 'pierce', ticks: 9, slow: [0.35, 0.2], on: 'foe2.Chest', way: [1, 0.25, 0] }, { at: 1.35, kind: 'hold', ticks: 0, slow: [0.6, 0.5] },
    { at: 2.1, kind: 'pierce', ticks: 11, slow: [0.3, 0.26], on: 'foe.Chest', way: [1, 0.3, 0] }, { at: 2.72, kind: 'wrench', ticks: 0, on: 'foe.Spine2', way: [-1, 0.4, 0.2] }, { at: 3.2, kind: 'boot', ticks: 7, slow: [0.35, 0.2], on: 'foe.Spine2', lost: [], way: [1, 0.3, 0] }, { at: 3.85, kind: 'fall', ticks: 0, on: 'foe2.Hips' },
  ],
  shots: [
    { from: 0, to: 0.62, on: 'stage', eye: [[-2.3, 1.25, 0.9], [-2.2, 1.25, 0.8]], look: [0.35, 1.2, -0.9], fov: 48, shake: 0.7 },
    { from: 0.62, to: 1.4, on: 'stage', eye: [[0.55, 1.1, 1.7], [0.6, 1.1, 1.6]], look: [0.45, 1.15, -1.0], fov: 43, shake: 0.9 },
    { from: 1.4, to: 2.02, on: 'stage', eye: [[2.2, 1.6, -0.35], [2.1, 1.6, -0.4]], look: [[0.1, 1.35, -1.0], [0.1, 1.4, -1.0]], fov: [40, 35], shake: 0.15, blur: 0.4 },
    { from: 2.02, to: 2.85, on: 'stage', eye: [[0.75, 0.8, 1.8], [0.8, 0.8, 1.7]], look: [0.65, 1.15, -1.0], fov: 40, shake: 1, roll: 0.03 },
    { from: 2.85, to: 3.95, on: 'stage', eye: [[1.0, 0.45, 2.1], [1.2, 0.42, 2.0]], look: [[0.8, 1.0, -1.0], [1.1, 0.75, -1.0]], fov: 47, shake: 1 },
    { from: 3.95, to: 4.9, on: 'stage', eye: [[3.3, 0.35, 0.1], [3.2, 0.35, 0.2]], look: [0.7, 0.85, -1.0], fov: 48, shake: 0.3 },
  ],
});
