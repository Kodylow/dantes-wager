import { make } from './types.ts';
/** As the simoniacs stand in the third pit: head down in the stone, the legs left out to kick. Then a boot puts in the rest. */
export const planted = make({
  dur: 4.7, kill: 3.42, gap: 1.2, end: [0, -0.2, 0], on: ['umbra'], room: 2.2,
  verdict: { says: ['pity', 'courtesy'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'catch', ticks: 5, slow: [0.5, 0.08], on: 'foe.tip' }, { at: 0.66, kind: 'boot', ticks: 4, on: 'foe.Hips' }, { at: 0.95, kind: 'lift', ticks: 0, on: 'foe.Hips' }, { at: 1.3, kind: 'hold', ticks: 0, slow: [0.45, 0.22], on: 'foe.Hips' },
    { at: 1.78, kind: 'slam', ticks: 10, slow: [0.35, 0.18], on: 'foe.Head' }, { at: 2.72, kind: 'step', ticks: 0, on: 'hero.LeftFoot' }, { at: 3.42, kind: 'crack', ticks: 11, slow: [0.25, 0.3], on: 'foe.Hips', way: [0.1, 1, 0.3] },
  ],
  shots: [
    { from: 0, to: 0.62, on: 'stage', eye: [[-2.5, 1.25, 0.3], [-2.4, 1.25, 0.1]], look: [0, 1.2, -0.75], fov: 46, shake: 0.7 },
    { from: 0.62, to: 1.5, on: 'stage', eye: [[-2.2, 0.55, -1.9], [-2.05, 0.5, -1.95]], look: [[0, 1.0, -0.8], [0, 1.55, -0.8]], fov: [54, 58], shake: 0.7 },
    { from: 1.5, to: 2.2, on: 'stage', eye: [[2.4, 0.4, -1.5], [2.3, 0.38, -1.5]], look: [[0, 1.2, -0.9], [0, 0.65, -0.9]], fov: 54, shake: 1 },
    { from: 2.2, to: 3.12, on: 'stage', eye: [[-0.9, 0.22, -2.7], [-0.75, 0.24, -2.45]], look: [[0, 0.75, -0.9], [0, 0.95, -0.7]], fov: [50, 44], shake: 0.25, blur: 0.4 },
    { from: 3.12, to: 4.0, on: 'stage', eye: [[-2.6, 0.55, -0.9], [-2.45, 0.5, -0.95]], look: [[0, 0.95, -0.65], [0, 0.6, -0.75]], fov: 50, shake: 1 },
    { from: 4.0, to: 4.7, on: 'stage', eye: [[1.5, 0.3, -2.5], [1.4, 0.3, -2.4]], look: [0, 0.8, -0.5], fov: 50, shake: 0.3 },
  ],
});
