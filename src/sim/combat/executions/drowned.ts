import { make } from './types.ts';
/** The waters turned to blood. What he had in his hand climbs the man and shuts round his head; he drowns standing on dry stone, with his hands going through it; and the thrust goes in at the throat, inside the water, and it all turns red. */
export const drowned = make({
  dur: 5.3, kill: 3.3, gap: 1.35, end: [0, 0.2, 0], on: ['umbra'], room: 2.4, when: ['water'],
  verdict: { says: ['drowned.1'], blow: 2 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'catch', ticks: 5, slow: [0.5, 0.08], on: 'foe.tip' }, { at: 0.78, kind: 'splash', ticks: 5, slow: [0.5, 0.1], on: 'foe.Chest', way: [0, 0.4, -1] }, { at: 1.35, kind: 'drown', ticks: 0, slow: [0.6, 0.7], on: 'foe.Head' },
    { at: 2.55, kind: 'knee', ticks: 0, on: 'foe.LeftShin' }, { at: 3.3, kind: 'pierce', ticks: 12, slow: [0.22, 0.42], on: 'foe.Neck1', way: [0, 0.2, -1] }, { at: 4.2, kind: 'spill', ticks: 0, on: 'foe.Head' }, { at: 4.75, kind: 'fall', ticks: 0, on: 'foe.Hips' },
  ],
  shots: [
    { from: 0, to: 0.62, on: 'stage', eye: [[-2.5, 1.25, 0.3], [-2.4, 1.2, 0.1]], look: [0, 1.2, -0.75], fov: 46, shake: 0.7 },
    { from: 0.62, to: 1.4, on: 'stage', eye: [[1.9, 1.0, -0.2], [1.75, 1.05, -0.3]], look: [[0, 1.2, -0.9], [0, 1.4, -1.0]], fov: [50, 46], shake: 0.6 },
    { from: 1.4, to: 2.3, on: 'stage', eye: [[-0.95, 1.5, -0.25], [-0.8, 1.55, -0.4]], look: [[0, 1.5, -1.35], [0, 1.52, -1.35]], fov: [44, 34], shake: 0.25, blur: 0.4 },
    { from: 2.3, to: 3.05, on: 'stage', eye: [[2.6, 0.75, -1.3], [2.45, 0.75, -1.2]], look: [[0, 1.05, -0.9], [0, 1.0, -0.9]], fov: 48, shake: 0.4 },
    { from: 3.05, to: 4.1, on: 'stage', eye: [[-1.7, 1.0, -1.5], [-1.45, 1.05, -1.45]], look: [[0, 1.2, -1.15], [0, 1.2, -1.2]], fov: [46, 40], shake: 0.9 },
    { from: 4.1, to: 5.3, on: 'stage', eye: [[2.0, 0.45, -2.5], [1.85, 0.45, -2.4]], look: [[0, 0.95, -1.0], [0, 0.85, -0.9]], fov: 50, shake: 0.3 },
  ],
});
