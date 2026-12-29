import { make } from './types.ts';
/** He does not touch it. The wind takes it off its feet and shuts on it, breaks it on the floor, and as it bounds up again the sword is already on its way. */
export const gale = make({
  dur: 4.5, kill: 3.02, gap: 1.75, end: [0.1, -0.75, 0], on: ['umbra'], room: 2.6, tier: 1,
  verdict: { says: ['vengeance', 'justice'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.44, kind: 'gale', ticks: 4, slow: [0.4, 0.2], on: 'foe.Hips' }, { at: 1.0, kind: 'gale', ticks: 0, on: 'foe.Hips' }, { at: 1.55, kind: 'crack', ticks: 5, slow: [0.45, 0.3], on: 'foe.Spine1', way: [0, 0.6, 0.6] }, { at: 1.95, kind: 'gale', ticks: 0, on: 'foe.Hips' },
    { at: 2.52, kind: 'slam', ticks: 8, on: 'foe.Hips' }, { at: 3.02, kind: 'cut', ticks: 12, slow: [0.22, 0.4], lost: ['half'], on: 'foe.Spine1', way: [-1.6, 0.9, -0.4] }, { at: 3.62, kind: 'fall', ticks: 0, on: 'foe.Hips' },
  ],
  shots: [
    { from: 0, to: 0.5, on: 'stage', eye: [[-2.7, 1.2, 0.2], [-2.6, 1.2, 0]], look: [0, 1.2, -0.9], fov: 48, shake: 0.7 },
    { from: 0.5, to: 1.5, on: 'stage', eye: [[1.2, 0.45, 1.1], [1.05, 0.4, 0.95]], look: [[-0.05, 1.4, -1.4], [-0.05, 1.95, -1.6]], fov: [54, 48], shake: 0.35 },
    { from: 1.5, to: 2.32, on: 'stage', eye: [[0.5, 1.5, -0.1], [0.42, 1.52, -0.22]], look: [[-0.12, 1.95, -1.75], [-0.12, 2.12, -1.75]], fov: [56, 48], shake: 0.5, blur: 0.35 },
    { from: 2.32, to: 2.74, on: 'stage', eye: [[2.7, 0.35, -1.0], [2.6, 0.35, -1.0]], look: [[0, 1.1, -1.3], [0, 0.5, -1.4]], fov: 52, shake: 1 },
    { from: 2.74, to: 3.95, on: 'stage', eye: [[-3.1, 0.6, -0.9], [-2.95, 0.55, -1.0]], look: [[0, 1.1, -1.2], [-0.1, 1.05, -1.3]], fov: [54, 50], shake: 1 },
    { from: 3.95, to: 4.5, on: 'stage', eye: [[1.5, 0.3, -3.2], [1.4, 0.3, -3.2]], look: [0, 0.95, -0.7], fov: 48, shake: 0.3 },
  ],
});
