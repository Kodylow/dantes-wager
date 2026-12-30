import { make } from './types.ts';
/** The first black cherub he kills. "He bore me", says Guido (27.124): it has him by the throat and goes up with him. He hangs from its own arm, and takes a wing off over its shoulder; and as it tips he is on it, with the point at its breast in both hands, all the way down. */
export const fallen = make({
  dur: 5.4, kill: 2.8, gap: 1.9, end: [0.02, -0.82, 0], on: ['cherub'], first: ['cherub'], room: 4,
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.46, kind: 'catch', ticks: 2, on: 'foe.LeftHand' }, { at: 0.62, kind: 'flail', ticks: 0, on: 'foe.LUp' }, { at: 0.95, kind: 'gale', ticks: 0, on: 'stage' }, { at: 1.2, kind: 'flail', ticks: 0, on: 'foe.LUp' },
    { at: 1.56, kind: 'pluck', ticks: 3, slow: [0.25, 0.16], on: 'foe.LUp', way: [0.5, 0.7, 0.5] }, { at: 1.95, kind: 'flail', ticks: 0, on: 'foe.LUp' }, { at: 2.06, kind: 'climb', ticks: 0, on: 'foe.Chest' },
    { at: 2.74, kind: 'slam', ticks: 0, on: 'foe.Chest', way: [0, 1, 0.15] }, { at: 2.8, kind: 'pierce', ticks: 4, slow: [0.25, 0.24], on: 'foe.Chest', way: [0, 1, 0.2] }, { at: 3.1, kind: 'wrench', ticks: 0, on: 'foe.Chest', way: [0, 1, 0.2] }, { at: 4.02, kind: 'tear', ticks: 0, on: 'foe.Chest', way: [0, 1, 0.3] },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.3, [-2.7, 1.1, 0.7], [0, 1.3, -0.8], 56], [0.72, [-2.8, 0.9, 0.5], [0, 1.5, -0.6], 58], [1.1, [-2.7, 1.6, 0.3], [0, 2.6, -0.5], 58], [1.54, [-2.3, 3.9, 0.1], [0, 4.5, -0.6], 56], [1.9, [-2.5, 4.6, -0.2], [0, 4.7, -0.8], 56], [2.3, [-2.7, 3.2, -0.3], [0, 3.7, -0.9], 58], [2.6, [-2.7, 1.3, -0.3], [0, 1.9, -0.95], 58], [2.8, [-2.3, 0.7, -0.3], [0, 0.7, -1.05], 56], [3.4, [-1.8, 0.7, -0.5], [0, 0.65, -1.1], 50], [4.2, [-2.0, 0.8, -0.3], [0, 1.0, -1.1], 52], [5.2, [-2.2, 0.95, 0], [0, 1.05, -1.0], 54],
  ] },
});
