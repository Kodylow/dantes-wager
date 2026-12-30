import { make } from './types.ts';
/** He stands his sword in the stone and takes the leaping hound out of the air by its jaws, as Samson took the lion; opens them until they are no jaws; and breaks what is left on the floor. */
export const jaws = make({
  dur: 5.2, kill: 3.42, gap: 2.6, end: [0, -0.3, 0], on: ['hound'], room: 2.6,
  verdict: { says: ['hound.1', 'silence'], blow: 2 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'lay', ticks: 3, on: 'hero.tip' }, { at: 0.94, kind: 'catch', ticks: 8, slow: [0.35, 0.12], on: 'foe.Jaw' }, { at: 1.12, kind: 'lift', ticks: 0, on: 'hero.RightFoot' }, { at: 1.75, kind: 'hold', ticks: 0, slow: [0.4, 0.55], on: 'foe.Jaw' },
    { at: 2.62, kind: 'tear', ticks: 10, slow: [0.3, 0.22], on: 'foe.Jaw', way: [0.4, 0.8, 0.5] }, { at: 3.42, kind: 'slam', ticks: 11, slow: [0.3, 0.2], on: 'foe.Chest', way: [0, 0.3, -0.4] },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.3, [2.3, 0.75, 0.9], [0, 0.95, -1.1], 54], [0.7, [2.7, 0.7, 0.0], [0, 1.05, -1.1], 56], [1.0, [2.4, 0.8, -0.4], [0, 1.1, -0.7], 54], [1.9, [1.9, 1.0, -0.9], [0, 1.2, -0.6], 48], [2.5, [1.7, 1.1, -1.15], [0, 1.25, -0.6], 46], [2.75, [1.8, 1.1, -1.2], [0, 1.3, -0.6], 48], [3.15, [2.2, 0.85, -0.9], [-0.1, 1.2, -0.6], 54], [3.45, [2.4, 0.55, -0.7], [-0.3, 0.6, -1.0], 56], [4.2, [2.5, 0.6, -0.3], [-0.2, 0.7, -0.9], 54], [5.0, [2.5, 0.8, 0.1], [0, 0.9, -0.7], 54],
  ] },
});
