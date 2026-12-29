import { make } from './types.ts';
/** It breaks and runs. He lets it have a few steps, and sends the sword after it; then walks up, in no hurry, to where it is crawling. */
export const flight = make({
  dur: 5.2, kill: 4.15, gap: 1.2, end: [0.1, -3.9, 0], on: ['umbra'], room: 4,
  verdict: { says: ['hope', 'pass'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'catch', ticks: 5, slow: [0.5, 0.08], on: 'foe.tip' }, { at: 0.78, kind: 'slice', ticks: 6, slow: [0.5, 0.1], on: 'foe.Chest', way: [-0.8, 0.4, 0.3] },
    { at: 1.62, kind: 'toss', ticks: 0, on: 'hero.RightHand', way: [0, 0.2, -1] }, { at: 1.9, kind: 'pierce', ticks: 10, slow: [0.3, 0.2], on: 'foe.Chest', way: [0.1, 0.3, -1] }, { at: 2.26, kind: 'fall', ticks: 0, on: 'foe.Hips' }, { at: 2.7, kind: 'step', ticks: 0, on: 'hero.LeftFoot' }, { at: 3.0, kind: 'step', ticks: 0, on: 'hero.RightFoot' }, { at: 3.3, kind: 'step', ticks: 0, on: 'hero.LeftFoot' },
    { at: 3.62, kind: 'press', ticks: 0, on: 'hero.RightHand' }, { at: 4.15, kind: 'stab', ticks: 11, slow: [0.3, 0.26], on: 'foe.Chest', way: [0.1, 1, 0.3] }, { at: 4.75, kind: 'tear', ticks: 0, on: 'foe.Chest', way: [0.2, 1, 0.4] },
  ],
  shots: [
    { from: 0, to: 0.6, on: 'stage', eye: [[-2.4, 1.25, 0.3], [-2.3, 1.25, 0.1]], look: [0, 1.2, -0.75], fov: 46, shake: 0.7 },
    { from: 0.6, to: 1.12, on: 'stage', eye: [[2.2, 0.8, -0.4], [2.3, 0.8, -0.6]], look: [[0, 1.15, -0.9], [0, 1.15, -1.3]], fov: 48, shake: 0.9, roll: -0.03 },
    { from: 1.12, to: 1.7, on: 'stage', eye: [[-0.95, 1.15, 1.55], [-0.85, 1.2, 1.35]], look: [0.05, 1.25, -2.6], fov: [46, 42], shake: 0.5 },
    { from: 1.7, to: 2.3, on: 'stage', eye: [[1.3, 0.6, -6.0], [1.35, 0.5, -6.1]], look: [[0, 1.1, -3.2], [0, 0.8, -3.7]], fov: 46, shake: 1 },
    { from: 2.3, to: 3.55, on: 'stage', eye: [[-0.75, 0.22, -6.5], [-0.65, 0.24, -6.1]], look: [[0, 0.6, -3.6], [0, 0.7, -3.7]], fov: [44, 38], shake: 0.25, blur: 0.4 },
    { from: 3.55, to: 4.5, on: 'stage', eye: [[-2.4, 0.5, -4.3], [-2.3, 0.45, -4.4]], look: [[0.05, 0.85, -3.8], [0.05, 0.75, -3.9]], fov: 48, shake: 0.9 },
    { from: 4.5, to: 5.2, on: 'stage', eye: [[1.7, 0.3, -5.9], [1.6, 0.3, -6.0]], look: [0.1, 0.85, -3.7], fov: 46, shake: 0.3 },
  ],
});
