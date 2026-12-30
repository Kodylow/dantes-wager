import { make } from './types.ts';
/** Kept for a man of the house of Pazzi. A hand over the mouth, the sword in beside the spine; and this one he does not let fall. He lets him down across his knee, shuts the eyes, and wishes him, who can never have it, peace. */
export const pazzi = make({
  dur: 6.15, kill: 0.74, gap: 1.6, end: [0.55, -2.3, 0], on: ['umbra'], room: 2, when: ['behind', 'unaware'], named: 'pazzi',
  verdict: { says: ['requiescat.1'], after: 2.05 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.62, kind: 'catch', ticks: 0, on: 'foe.Head' }, { at: 0.74, kind: 'pierce', ticks: 3, slow: [0.4, 0.14], lost: [], on: 'foe.Chest', way: [0, 0.2, -1] }, { at: 1.16, kind: 'wrench', ticks: 0, on: 'foe.Chest', way: [0.2, 0.2, 1] },
    { at: 2.2, kind: 'lay', ticks: 0, on: 'foe.Hips' }, { at: 4.9, kind: 'lay', ticks: 0, on: 'foe.Head' }, { at: 5.35, kind: 'step', ticks: 0, on: 'hero.RightFoot' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.42, [-1.9, 1.3, -2.5], [0, 1.3, -1.5], 46], [0.95, [-1.45, 1.2, -3.0], [0, 1.2, -1.6], 40], [1.3, [-1.6, 1.2, -2.8], [0, 1.1, -1.5], 41], [2.2, [-1.8, 1.25, -2.4], [0, 0.75, -1.25], 40], [3.4, [-1.3, 1.3, -2.35], [0.02, 0.62, -1.15], 38], [4.6, [-1.3, 1.15, -2.3], [0.02, 0.65, -1.15], 40], [5.5, [-1.8, 0.95, -0.9], [0.2, 0.9, -1.9], 46],
  ] },
});
