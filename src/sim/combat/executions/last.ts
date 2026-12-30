import { make } from './types.ts';
/** The one that ends a fight on open ground. The last of them gives ground with his sword up, and Dante walks him down, upright, in no hurry. He lashes out, and the arm is gone; the same steel comes round behind his knee as Dante goes by; held by the head, bent back, he has the sword sent in behind his collarbone and out at the breastbone, to the hilt; it is drawn, and the head goes with the next stroke. Then nothing: Dante stands beside him with the blade low until he falls. */
export const last = make({
  dur: 6.3, kill: 5.06, gap: 2.3, end: [-1.0, -3.2, -72], on: ['umbra'], when: ['standing'], room: 4,
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.42, kind: 'step', ticks: 0, on: 'hero.LeftFoot' }, { at: 0.84, kind: 'step', ticks: 0, on: 'hero.RightFoot' }, { at: 1.3, kind: 'step', ticks: 0, on: 'hero.LeftFoot' },
    { at: 1.6, kind: 'cut', ticks: 2, slow: [0.35, 0.1], lost: ['armR'], on: 'foe.RightArm', way: [-0.7, 0.75, -0.2] }, { at: 2.36, kind: 'slice', ticks: 2, on: 'foe.RightShin', way: [0.4, 0.05, 0.9] }, { at: 2.68, kind: 'knee', ticks: 0, on: 'foe.RightShin' },
    { at: 3.1, kind: 'take', ticks: 0, on: 'hero.LeftHand' }, { at: 3.7, kind: 'pierce', ticks: 2, slow: [0.35, 0.16], on: 'foe.Neck1', way: [-0.2, 1, 0.3] }, { at: 3.72, kind: 'pierce', ticks: 0, on: 'foe.Chest', way: [0.25, 0.1, 1] }, { at: 4.05, kind: 'wrench', ticks: 0, on: 'foe.Chest', way: [0.25, 0.1, 1] }, { at: 4.56, kind: 'tear', ticks: 0, on: 'foe.Neck1', way: [-0.1, 1, 0.2] },
    { at: 5.06, kind: 'cut', ticks: 4, slow: [0.25, 0.14], lost: ['head'], on: 'foe.Neck2', way: [0.15, 0.6, -0.9] }, { at: 5.98, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.35, [0.85, 1.2, 2.3], [0, 1.15, -2.2], 52], [0.85, [1.25, 1.08, 1.0], [0, 1.15, -2.6], 52], [1.25, [1.75, 0.98, -0.4], [0, 1.2, -2.7], 54], [1.6, [1.95, 0.98, -1.2], [0, 1.28, -2.75], 56], [2.36, [1.5, 0.7, -1.3], [-0.3, 0.85, -3.15], 55], [3.0, [0.85, 0.82, -1.25], [-0.4, 1.12, -3.25], 54], [3.42, [0.55, 0.82, -1.3], [-0.38, 1.34, -3.2], 58], [3.75, [0.12, 0.9, -1.55], [-0.24, 0.92, -3.2], 45], [4.35, [-0.02, 0.84, -1.55], [-0.24, 0.95, -3.2], 45], [5.06, [0.6, 1.0, -1.25], [-0.38, 1.24, -3.25], 56], [5.6, [0.75, 0.85, -0.8], [-0.45, 1.05, -3.15], 54], [6.2, [0.85, 1.1, -0.3], [-0.55, 1.1, -3.15], 54],
  ] },
});
