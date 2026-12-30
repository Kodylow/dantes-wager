import { make } from './types.ts';
/** His own hand ends him. The wrist is caught, the sword nails his thigh to his calf, a boot goes to his breast and the arm comes off. His sword is still in its fist, and with that Dante takes his head. His own he fetches out of the leg; only then does the body fall. */
export const torn = make({
  dur: 3.8, kill: 1.9, gap: 1.3, end: [0.76, -3.0, 0], on: ['umbra'], first: ['umbra'], room: 2, tier: 1,
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'catch', ticks: 0, on: 'hero.LeftHand' }, { at: 0.46, kind: 'stab', ticks: 2, on: 'foe.LeftLeg', way: [0, 0.6, 0.6] }, { at: 0.76, kind: 'boot', ticks: 0, on: 'foe.Chest' }, { at: 0.98, kind: 'wrench', ticks: 0, on: 'foe.RightArm' },
    { at: 1.22, kind: 'tear', ticks: 2, lost: ['armR'], on: 'foe.RightArm', way: [-0.2, 0.5, 1] }, { at: 1.9, kind: 'cut', ticks: 4, slow: [0.35, 0.14], lost: ['head'], on: 'foe.Neck2', way: [-1, 0.45, -0.1] }, { at: 2.12, kind: 'toss', ticks: 0, on: 'hero.RightHand', way: [-0.9, 0.3, 0] }, { at: 2.5, kind: 'slide', ticks: 0, on: 'foe.LeftLeg' }, { at: 3.1, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.45, [-2.1, 1.25, -0.2], [0, 0.95, -0.85], 48], [1.0, [-2.0, 1.0, -0.55], [0, 0.98, -0.75], 44], [1.3, [-2.15, 0.95, -0.7], [0, 1.0, -0.6], 48], [1.9, [-1.75, 0.85, -0.2], [0.05, 1.05, -0.95], 48], [2.5, [-1.5, 0.75, 0.6], [0.1, 0.9, -0.9], 48], [3.3, [-1.1, 0.8, 0.5], [0.5, 0.95, -1.7], 50],
  ] },
});
