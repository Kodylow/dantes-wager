import { make } from './types.ts';
/** Under its cut and through it to the hilt; then up, the whole weight of it over his head on the one blade, and down. */
export const lifted = make({
  dur: 4.6, kill: 3.05, gap: 1.3, end: [0, -0.35, 0], on: ['umbra'], room: 2.6,
  verdict: { says: ['lifted.1'], blow: 2 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.42, kind: 'pierce', ticks: 9, slow: [0.4, 0.14], on: 'foe.Spine2', way: [0, 0.3, -1] }, { at: 1.0, kind: 'press', ticks: 0, on: 'foe.Spine2' },
    { at: 1.4, kind: 'lift', ticks: 4, slow: [0.6, 0.3], on: 'foe.Spine2' }, { at: 1.95, kind: 'slide', ticks: 0, slow: [0.45, 0.5], on: 'foe.Spine2', way: [0, -1, 0.2] },
    { at: 3.05, kind: 'slam', ticks: 12, slow: [0.35, 0.2], lost: [], on: 'foe.Chest', way: [0, 1, -0.4] }, { at: 3.62, kind: 'wrench', ticks: 0, on: 'foe.Spine2', way: [0.2, 1, 0.5] },
  ],
  shots: [
    { from: 0, to: 0.42, on: 'stage', eye: [[-2.7, 1.0, 0.1], [-2.5, 1.0, -0.2]], look: [0, 1.1, -0.7], fov: 46, shake: 0.4 },
    { from: 0.42, to: 1.0, on: 'stage', eye: [[1.0, 1.35, -2.6], [0.9, 1.3, -2.5]], look: [0, 1.15, -0.9], fov: 44, shake: 0.8 },
    { from: 1.0, to: 2.05, on: 'stage', eye: [[-2.4, 0.4, 0.9], [-2.3, 0.3, 0.7]], look: [[0, 1.1, -0.7], [0, 1.75, -0.4]], fov: 52, shake: 0.5 },
    { from: 2.05, to: 2.74, on: 'stage', eye: [[1.25, 1.5, 1.15], [1.05, 1.55, 0.95]], look: [[0, 2.0, -0.2], [0, 2.05, -0.15]], fov: [48, 42], shake: 0.25, blur: 0.4 },
    { from: 2.74, to: 3.5, on: 'stage', eye: [[-3.1, 0.8, -0.9], [-3.0, 0.75, -1.0]], look: [[0, 1.3, -0.8], [0, 0.6, -1.0]], fov: 50, shake: 1 },
    { from: 3.5, to: 4.6, on: 'stage', eye: [[1.7, 0.45, -2.7], [1.6, 0.5, -2.8]], look: [[0, 0.7, -0.8], [0, 0.95, -0.6]], fov: 48, shake: 0.4 },
  ],
});
