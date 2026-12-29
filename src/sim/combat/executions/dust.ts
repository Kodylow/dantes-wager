import { make } from './types.ts';
/** Its wrist under his boot, his knee on its breast, the point over its heart; and it holds the blade off with both hands for as long as it can. */
export const dust = make({
  dur: 4.4, kill: 2.72, gap: 1.0, end: [0, -0.3, 0], on: ['umbra'], room: 1.6, when: ['lying'],
  verdict: { says: ['dust.1'], blow: 2 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.32, kind: 'crack', ticks: 7, slow: [0.45, 0.12], on: 'foe.RightForeArm' }, { at: 0.85, kind: 'knee', ticks: 5, on: 'foe.Chest' }, { at: 1.35, kind: 'press', ticks: 0, slow: [0.8, 1.0], on: 'foe.Chest' },
    { at: 2.72, kind: 'pierce', ticks: 12, slow: [0.35, 0.24], on: 'foe.Chest', way: [0, 1, 0.3] }, { at: 3.2, kind: 'crack', ticks: 0, on: 'foe.Chest' }, { at: 3.6, kind: 'wrench', ticks: 0, on: 'foe.Chest', way: [0, 1, 0.3] },
  ],
  shots: [
    { from: 0, to: 0.75, on: 'stage', eye: [[-1.9, 0.5, -1.9], [-1.8, 0.45, -1.9]], look: [0, 0.6, -0.9], fov: 48, shake: 0.7 },
    { from: 0.75, to: 1.3, on: 'stage', eye: [[1.7, 1.3, -1.9], [1.6, 1.2, -1.9]], look: [0, 0.6, -1.1], fov: 46, shake: 0.6 },
    { from: 1.3, to: 2.0, on: 'stage', eye: [[-1.6, 0.4, -1.5], [-1.45, 0.42, -1.5]], look: [0, 0.65, -1.25], fov: [44, 40], shake: 0.3, blur: 0.3 },
    { from: 2.0, to: 2.68, on: 'stage', eye: [[0.62, 0.34, -2.0], [0.55, 0.34, -1.9]], look: [0, 0.92, -1.0], fov: [50, 44], shake: 0.4 },
    { from: 2.68, to: 3.45, on: 'stage', eye: [[2.2, 0.55, -1.5], [2.1, 0.55, -1.5]], look: [0, 0.6, -1.1], fov: 46, shake: 1 },
    { from: 3.45, to: 4.4, on: 'stage', eye: [[-1.7, 0.3, -2.6], [-1.75, 0.3, -2.7]], look: [[0, 0.8, -0.9], [0, 1.0, -0.7]], fov: 48, shake: 0.3 },
  ],
});
