import { make } from './types.ts';
/** He goes under the giant's axe and through its knee, up its back, and in at the neck; it cannot reach him. He goes over its head and takes the blade with him, and the head comes too. */
export const colossus = make({
  dur: 4.35, kill: 2.78, gap: 1.2, end: [0.37, -0.11, 180], on: ['brute'], room: 3,
  verdict: { says: ['colossus.1'], blow: 4 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.62, kind: 'slice', ticks: 6, slow: [0.45, 0.12], on: 'foe.RightShin', way: [0.8, 0.4, 0.3] }, { at: 0.98, kind: 'knee', ticks: 4, on: 'foe.RightShin' }, { at: 1.18, kind: 'climb', ticks: 0, on: 'hero.RightFoot' },
    { at: 1.6, kind: 'pierce', ticks: 9, slow: [0.45, 0.14], on: 'foe.Neck1' }, { at: 2.3, kind: 'leap', ticks: 0, slow: [0.45, 0.12], on: 'foe.Chest' },
    { at: 2.67, kind: 'tear', ticks: 8, slow: [0.35, 0.1], on: 'foe.Neck2', way: [-0.7, 0.6, -0.3] }, { at: 2.78, kind: 'cut', ticks: 3, slow: [0.4, 0.2], lost: ['head'], on: 'foe.Neck2', way: [-0.4, 0.4, 1] },
    { at: 3.2, kind: 'knee', ticks: 0, on: 'foe.LeftShin' }, { at: 4.18, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  // On its left side from the knee to the neck: down with him to the cut, up with him as he climbs, and round to the front as he comes over its head with the blade.
  lens: { on: 'stage', shake: 0.6, keys: [
    [0.45, [-2.3, 0.5, -0.6], [0, 0.9, -1.1], 46],
    [0.75, [-1.9, 0.45, -1], [0, 0.65, -1.25], 42],
    [1.1, [-2.5, 0.7, -0.9], [0, 1, -1.3], 48],
    [1.5, [-2.7, 1.6, -1.4], [0, 1.7, -1.35], 48],
    [2, [-2.3, 2, -0.7], [0, 1.6, -1.4], 46],
    [2.5, [-2, 1.9, 0.4], [0.1, 1.9, -1.1], 52],
    [2.85, [-1.8, 1.7, 0.9], [0.1, 1.6, -0.9], 48],
    [3.3, [-2.2, 1.1, 1.5], [0.1, 1.2, -0.8], 48],
    [4.3, [-2.8, 0.8, 1.9], [0.1, 0.9, -0.7], 46],
  ] },
  shots: [],
});
