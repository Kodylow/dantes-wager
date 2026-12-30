import { make } from './types.ts';
/** He does not stop for it. He runs at the man, lands on his chest, rides him down on to his back and on along the stones with the sword through him; and he has walked on, the blade coming out by way of the head. */
export const onward = make({
  dur: 2.95, kill: 1.36, gap: 2.2, end: [0.15, -6.18, 0], on: ['umbra'], room: 3,
  verdict: { says: ['pass'], after: true },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.66, kind: 'boot', ticks: 1, on: 'foe.Chest', way: [0, 0.3, -1] }, { at: 0.9, kind: 'slam', ticks: 0, on: 'foe.Chest' }, { at: 0.97, kind: 'pierce', ticks: 2, slow: [0.45, 0.1], on: 'foe.Chest', way: [0, 1, 0.4] },
    { at: 1.36, kind: 'cut', ticks: 4, slow: [0.35, 0.12], lost: ['head'], on: 'foe.Neck2', way: [0.1, 0.9, -1] }, { at: 1.8, kind: 'step', ticks: 0, on: 'hero.LeftFoot' }, { at: 2.2, kind: 'step', ticks: 0, on: 'hero.RightFoot' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.35, [2.4, 1.0, -0.9], [0, 1.2, -1.5], 50], [0.7, [2.5, 0.75, -2.2], [0, 1.45, -2.2], 50], [1.05, [2.2, 0.45, -3.1], [0, 0.8, -3.0], 46], [1.4, [2.1, 0.45, -3.0], [0.05, 0.95, -3.7], 50], [1.75, [1.9, 0.5, -2.7], [0.1, 1.1, -4.4], 50], [2.3, [1.2, 0.6, -2.4], [0.12, 1.1, -5.3], 48],
  ] },
});
