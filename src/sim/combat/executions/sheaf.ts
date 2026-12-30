import { make } from './types.ts';
/** Reaped: one arm, the other, a leg; and when nothing is left to it but to hear, the head. */
export const sheaf = make({
  dur: 5.2, kill: 3.95, gap: 1.3, end: [0, -0.75, 0], on: ['umbra'], room: 2.2, tier: 2,
  verdict: { says: ['sheaf.1'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.42, kind: 'cut', ticks: 7, slow: [0.45, 0.1], lost: ['armR'], on: 'foe.RightArm', way: [0.9, 0.7, -0.2] }, { at: 0.98, kind: 'cut', ticks: 7, slow: [0.45, 0.1], lost: ['armL'], on: 'foe.LeftArm', way: [-0.9, 0.6, -0.2] },
    { at: 1.75, kind: 'cut', ticks: 8, slow: [0.4, 0.16], lost: ['legL'], on: 'foe.LeftLeg', way: [-0.9, 0.3, 0.1] }, { at: 2.05, kind: 'knee', ticks: 0, on: 'foe.RightShin' }, { at: 2.4, kind: 'hold', ticks: 0, slow: [0.6, 0.7] },
    { at: 3.95, kind: 'cut', ticks: 11, slow: [0.3, 0.26], lost: ['head'], on: 'foe.Neck2', way: [0.3, 1, -0.5] }, { at: 4.6, kind: 'fall', ticks: 0, on: 'foe.Hips' },
  ],
  // From behind it, he coming at us and an arm leaving it to either side; round to where the leg goes; in close while it hears; and low for the head.
  lens: { on: 'stage', shake: 0.6, keys: [
    [0.3, [0.75, 1.55, -3.2], [0, 1.15, -0.8], 50], [0.98, [-1.35, 1.4, -3.0], [0, 1.15, -0.8], 50], [1.75, [-2.45, 0.6, -2.0], [0, 0.95, -0.95], 50], [2.3, [-2.3, 0.75, -1.1], [0, 1.0, -0.75], 46],
    [3.4, [-2.0, 0.85, -0.7], [0, 1.1, -0.7], 42], [3.95, [-2.6, 0.55, -1.0], [0, 1.15, -1.05], 52], [5.2, [-1.8, 0.4, -2.3], [0, 0.85, -0.9], 50],
  ] },
  shots: [],
});
