import { make } from './types.ts';
/** One walk, never broken off: past it on its sword side, the arm off in passing; round behind; the hood in his fist; the head off; and out over the body, holding it up to see by, as Bertran de Born must hold his own. */
export const lantern = make({
  dur: 3.55, kill: 1.12, gap: 1.6, end: [-0.77, 0.38, 180], on: ['umbra'], room: 1.8, tier: 1,
  verdict: { says: ['counterpoise'], after: true },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.36, kind: 'cut', ticks: 2, lost: ['armR'], on: 'foe.RightArm', way: [-0.7, 1, -0.5] }, { at: 0.78, kind: 'catch', ticks: 1, on: 'foe.Head' },
    { at: 1.12, kind: 'cut', ticks: 4, slow: [0.35, 0.12], lost: ['head'], on: 'foe.Neck2', way: [0.9, 0.5, 0.25] }, { at: 1.5, kind: 'raise', ticks: 0, on: 'hero.LeftHand' }, { at: 1.84, kind: 'fall', ticks: 0, on: 'foe.Chest' }, { at: 2.68, kind: 'toss', ticks: 0, on: 'hero.LeftHand', way: [0.8, 0.4, 0.3] },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.4, [1.8, 1.1, -0.4], [-0.1, 1.1, -1.15], 50], [0.95, [2.05, 1.1, -1.3], [0, 1.1, -1.6], 40], [1.25, [1.85, 1.0, -1.05], [0, 1.24, -1.55], 42],
    [2.0, [0.7, 0.5, 0.85], [-0.35, 1.4, -1.05], 48], [2.75, [0.3, 0.8, 1.95], [-0.7, 1.3, 0], 48],
  ] },
});;
