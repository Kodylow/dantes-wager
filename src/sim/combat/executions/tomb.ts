import { make } from './types.ts';
/** The earth opens her mouth. He kicks it back and stamps, and the floor comes up in two halves on either side of it; it holds them off with both arms for as long as he takes to shut his hand. Its face and one hand are left out of the seam, and go down with the rest. */
export const tomb = make({
  dur: 5.4, kill: 3.2, gap: 1.2, end: [0, -0.3, 0], on: ['umbra'], room: 3.2, when: ['earth'],
  verdict: { says: ['swallowed.1', 'swallowed.2'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'catch', ticks: 5, slow: [0.5, 0.08], on: 'foe.tip' }, { at: 0.76, kind: 'boot', ticks: 5, slow: [0.5, 0.08], on: 'foe.Hips', way: [0, 0.3, -1] },
    { at: 1.28, kind: 'quake', ticks: 6, slow: [0.45, 0.15], on: 'hero.RightFoot' }, { at: 1.75, kind: 'grind', ticks: 0, slow: [0.5, 0.6], on: 'foe.Chest' },
    { at: 3.2, kind: 'clap', ticks: 14, slow: [0.22, 0.36], on: 'foe.Chest', way: [0, 0.6, 1] }, { at: 4.2, kind: 'sink', ticks: 0, on: 'foe.Hips' },
  ],
  shots: [
    { from: 0, to: 0.6, on: 'stage', eye: [[-2.5, 1.25, 0.3], [-2.4, 1.2, 0.1]], look: [0, 1.2, -0.75], fov: 46, shake: 0.7 },
    { from: 0.6, to: 1.12, on: 'stage', eye: [[-2.9, 0.7, -0.6], [-2.9, 0.65, -1.0]], look: [[0, 1.0, -0.9], [0, 0.95, -1.6]], fov: 54, shake: 0.8 },
    { from: 1.12, to: 1.75, on: 'stage', eye: [[2.3, 0.35, 0.7], [2.2, 0.35, 0.6]], look: [[0, 0.9, -1.4], [0, 1.25, -1.9]], fov: [54, 58], shake: 1 },
    { from: 1.75, to: 2.75, on: 'stage', eye: [[0.3, 2.2, -4.7], [0.22, 2.12, -4.35]], look: [[0, 1.32, -1.2], [0, 1.36, -1.0]], fov: [46, 38], shake: 0.35, blur: 0.2 },
    { from: 2.75, to: 4.05, on: 'stage', eye: [[1.7, 0.9, 0.7], [1.55, 0.85, 0.55]], look: [[0, 1.3, -2.1], [0, 1.25, -2.1]], fov: 50, shake: 1 },
    { from: 4.05, to: 5.4, on: 'stage', eye: [[2.7, 0.5, -1.0], [2.5, 0.42, -1.05]], look: [[0, 1.0, -1.5], [0, 0.8, -1.3]], fov: 54, shake: 0.4 },
  ],
});
