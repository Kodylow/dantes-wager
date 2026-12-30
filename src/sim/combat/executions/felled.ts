import { make } from './types.ts';
/** The giant of the Gate. It brings its hammer down where he was; he goes up it by the knee, turns over its back in the air, and comes down with the sword at the root of its neck; is carried up on the hilt as it rears; and when its knees go, tears the blade out sideways, and the head goes with it. */
export const felled = make({
  dur: 3.9, kill: 2.56, gap: 1.9, end: [0.03, -4.22, 0], on: ['brute'], first: ['brute'], room: 3, tier: 1,
  verdict: { says: ['hope'], after: true },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.46, kind: 'slam', ticks: 2, on: 'foe.tip' }, { at: 0.58, kind: 'step', ticks: 0, on: 'hero.RightFoot' }, { at: 0.72, kind: 'leap', ticks: 0, on: 'hero.Hips' },
    { at: 1.1, kind: 'pierce', ticks: 2, slow: [0.35, 0.14], on: 'foe.Neck1', way: [0, 1, -0.4] }, { at: 1.4, kind: 'wrench', ticks: 2, on: 'foe.Chest', way: [0, 0.2, 1] }, { at: 1.98, kind: 'knee', ticks: 2, on: 'foe.RightShin' },
    { at: 2.56, kind: 'cut', ticks: 4, slow: [0.25, 0.14], lost: ['head'], on: 'foe.Neck2', way: [-1, -0.35, 0.4] }, { at: 3.52, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.3, [-2.7, 1.0, 0.3], [0, 1.3, -1.1], 54], [0.9, [-2.9, 1.0, -0.8], [0, 1.85, -1.6], 56], [1.15, [-2.6, 1.3, -1.1], [0, 1.5, -1.8], 50], [1.7, [-2.4, 0.8, -1.1], [0, 1.4, -2.15], 54], [2.2, [-2.1, 1.35, -1.0], [0, 1.2, -2.3], 50], [2.56, [-1.95, 1.6, -0.75], [-0.1, 1.3, -2.3], 52], [2.85, [-1.95, 1.2, -0.35], [-0.15, 1.35, -2.5], 52], [3.4, [-1.7, 0.6, 0.7], [0, 0.9, -3.0], 52],
  ] },
});
