import { make } from './types.ts';
/** He does not stop for it. One cut in passing, and he has walked on; and it stands there until it understands. */
export const onward = make({
  dur: 4.8, kill: 3.0, gap: 2.2, end: [0.5, -4.9, 0], on: ['umbra'], room: 3,
  verdict: { says: ['pass'], blow: 2 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.7, kind: 'lay', ticks: 3, on: 'foe.tip' }, { at: 0.88, kind: 'slice', ticks: 9, slow: [0.35, 0.16], on: 'foe.Spine1', way: [-0.9, 0.1, -0.5] },
    { at: 1.5, kind: 'step', ticks: 0, on: 'hero.LeftFoot' }, { at: 1.6, kind: 'hold', ticks: 0, slow: [0.6, 0.9] }, { at: 1.95, kind: 'step', ticks: 0, on: 'hero.RightFoot' }, { at: 2.4, kind: 'step', ticks: 0, on: 'hero.LeftFoot' },
    { at: 3.0, kind: 'cut', ticks: 5, slow: [0.35, 0.4], lost: ['half'], on: 'foe.Spine1', way: [-0.5, 0.5, 0] }, { at: 3.62, kind: 'knee', ticks: 0, on: 'foe.RightShin' }, { at: 4.05, kind: 'fall', ticks: 0, on: 'foe.Hips' },
  ],
  shots: [
    { from: 0, to: 0.66, on: 'stage', eye: [[-2.7, 1.1, -0.7], [-2.6, 1.1, -0.9]], look: [[0.1, 1.2, -1.0], [0.1, 1.15, -1.3]], fov: 50, shake: 0.6 },
    { from: 0.66, to: 1.25, on: 'stage', eye: [[2.9, 0.7, -2.6], [2.8, 0.7, -2.9]], look: [[0.2, 1.1, -1.7], [0.2, 1.1, -2.4]], fov: 50, shake: 1, roll: 0.04 },
    { from: 1.25, to: 2.62, on: 'stage', eye: [[-0.75, 0.75, -7.0], [-0.65, 0.8, -6.75]], look: [[0.25, 1.2, -3.4], [0.2, 1.25, -3.6]], fov: [40, 36], shake: 0.25 },
    { from: 2.62, to: 3.75, on: 'stage', eye: [[-0.55, 1.0, -5.3], [-0.6, 0.95, -5.15]], look: [[-0.05, 1.1, -2.4], [-0.1, 0.95, -2.4]], fov: 40, shake: 0.5 },
    { from: 3.75, to: 4.8, on: 'stage', eye: [[-1.3, 0.28, -0.6], [-1.2, 0.28, -0.5]], look: [[0.2, 0.85, -3.6], [0.2, 0.9, -3.8]], fov: 46, shake: 0.3 },
  ],
});
