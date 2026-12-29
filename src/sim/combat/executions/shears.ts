import { make } from './types.ts';
/** One man is the stair to the other. A boot on the kneeling man's shoulder, over him, and the blade down through the one who was coming to help; the turn that drags it free takes the first man's head from behind; and he goes on round, and out past them both. */
export const shears = make({
  dur: 3.35, kill: 1.5, gap: 1.5, end: [0.6, -4.8, 0], on: ['umbra'], room: 3, when: ['pair'], second: { at: [0, -3.65, 0], dies: 0.92 },
  verdict: { says: ['counterpoise'], after: true },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.5, kind: 'boot', ticks: 0, on: 'foe.LeftArm', way: [0, -0.6, -1] }, { at: 0.92, kind: 'cut', ticks: 2, slow: [0.35, 0.1], lost2: ['armL'], on: 'foe2.LeftArm', way: [0.3, 0.8, -0.6] }, { at: 1.04, kind: 'slice', ticks: 0, on: 'foe2.Chest', way: [0.1, 0.9, 0.7] },
    { at: 1.5, kind: 'cut', ticks: 4, slow: [0.3, 0.12], lost: ['head'], on: 'foe.Neck2', way: [0.9, 0.6, 0.2] }, { at: 1.95, kind: 'step', ticks: 0, on: 'hero.LeftFoot' }, { at: 2.2, kind: 'fall', ticks: 0, on: 'foe2.Hips' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.4, [-2.5, 1.0, -0.9], [0, 1.35, -1.4], 52], [0.75, [-2.8, 0.7, -2.2], [0, 1.6, -2.3], 54], [1.05, [-2.7, 0.7, -2.7], [0, 1.15, -2.8], 50], [1.5, [-2.3, 0.85, -2.5], [0.1, 1.15, -2.2], 48], [2.1, [-1.3, 0.6, -1.4], [0.2, 1.05, -3.0], 50],
  ] },
});
