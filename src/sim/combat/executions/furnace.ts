import { make } from './types.ts';
/** He holds it up by the throat, throws it down, nails its hand to the floor, and pours the fire of his own hand into the hood. He has turned his back before it bursts. */
export const furnace = make({
  dur: 4.6, kill: 4.1, gap: 1, end: [0.16, 0.27, 180], on: ['umbra'], room: 2.6,
  verdict: { says: ['furnace.1'], blow: 4 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.3, kind: 'catch', ticks: 5, on: 'foe.Neck1' }, { at: 0.5, kind: 'lift', ticks: 0, slow: [0.6, 0.2], on: 'foe.Hips' }, { at: 1.38, kind: 'slam', ticks: 7, slow: [0.5, 0.1], on: 'foe.Chest' },
    { at: 1.9, kind: 'pierce', ticks: 8, slow: [0.45, 0.12], on: 'foe.LeftHand' }, { at: 2.45, kind: 'press', ticks: 3, on: 'foe.Head' }, { at: 2.75, kind: 'pour', ticks: 0, slow: [0.7, 0.4], on: 'foe.Chest' },
    { at: 3.62, kind: 'tear', ticks: 0, on: 'foe.LeftHand', way: [0.3, 1, 0.4] }, { at: 4.1, kind: 'burst', ticks: 6, slow: [0.35, 0.3], lost: ['half'], on: 'foe.Chest', way: [0.5, 2.4, -0.9] },
  ],
  // Low by its side the whole time: air under its feet, then the floor; close along it as the fire goes down behind its ribs, and away from it as it bursts.
  lens: { on: 'stage', shake: 0.5, keys: [
    [0.5, [-2.2, 0.6, 0.1], [0, 1.25, -0.65], 48],
    [1, [-2.3, 0.3, -0.6], [0, 1.15, -0.8], 50],
    [1.5, [-2.2, 0.5, -0.7], [0, 0.6, -1.1], 46],
    [2.1, [-1.9, 0.65, -1], [0, 0.45, -1.2], 44],
    [2.75, [-1.8, 0.8, -1.5], [0, 0.5, -1.2], 42],
    [3.55, [-1.55, 0.6, -1.75], [0, 0.45, -1.2], 40],
    [3.9, [-1.9, 0.42, -1.4], [0, 0.4, -1.1], 44],
    [4.2, [-2.6, 0.45, -1], [0, 0.75, -0.9], 50],
    [4.6, [-2.8, 0.6, -0.6], [0, 0.85, -0.7], 50],
  ] },
  shots: [],
});
