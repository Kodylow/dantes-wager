import { make } from './types.ts';
/** He stands his sword in the stone and takes the leaping hound out of the air by its jaws, as Samson took the lion; opens them until they are no jaws; and breaks what is left on the floor. */
export const jaws = make({
  dur: 5.2, kill: 3.42, gap: 2.6, end: [0, -0.3, 0], on: ['hound'], room: 2.6,
  verdict: { says: ['hound.1', 'silence'], blow: 2 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'lay', ticks: 3, on: 'hero.tip' }, { at: 0.94, kind: 'catch', ticks: 8, slow: [0.35, 0.12], on: 'foe.Jaw' }, { at: 1.12, kind: 'lift', ticks: 0, on: 'hero.RightFoot' }, { at: 1.75, kind: 'hold', ticks: 0, slow: [0.4, 0.55], on: 'foe.Jaw' },
    { at: 2.62, kind: 'tear', ticks: 10, slow: [0.3, 0.22], on: 'foe.Jaw', way: [0.4, 0.8, 0.5] }, { at: 3.42, kind: 'slam', ticks: 11, slow: [0.3, 0.2], on: 'foe.Chest', way: [0, 0.3, -0.4] },
  ],
  shots: [
    { from: 0, to: 0.5, on: 'stage', eye: [[1.7, 0.35, 0.9], [1.6, 0.35, 0.8]], look: [[0.1, 0.8, -0.9], [0.1, 0.8, -1.1]], fov: 52, shake: 0.4 },
    { from: 0.5, to: 1.4, on: 'stage', eye: [[-2.7, 0.6, -1.0], [-2.5, 0.65, -0.8]], look: [[0, 0.95, -1.4], [0, 1.1, -0.6]], fov: 56, shake: 0.9 },
    { from: 1.4, to: 2.3, on: 'stage', eye: [[1.4, 1.5, -0.5], [1.15, 1.5, -0.48]], look: [[0, 1.32, -0.62], [0, 1.38, -0.58]], fov: [46, 38], shake: 0.35, blur: 0.4 },
    { from: 2.3, to: 3.0, on: 'stage', eye: [[-1.9, 1.2, -1.2], [-1.75, 1.2, -1.15]], look: [0, 1.3, -0.65], fov: 48, shake: 0.8 },
    { from: 3.0, to: 4.05, on: 'stage', eye: [[2.6, 0.5, -1.5], [2.45, 0.42, -1.5]], look: [[0, 1.0, -0.7], [0, 0.55, -0.9]], fov: 54, shake: 1 },
    { from: 4.05, to: 5.2, on: 'stage', eye: [[-1.5, 0.45, -2.9], [-1.35, 0.47, -2.75]], look: [[0.1, 0.85, -0.6], [0.1, 0.95, -0.4]], fov: 50, shake: 0.2 },
  ],
});
