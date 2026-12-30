import { make } from './types.ts';
/** He stands his sword in the ground and gives the leaping hound his forearm. It does not let go: so he goes round with it hanging there and brings it down behind him on its chest, sets a boot on the lower jaw, takes the upper in both hands as Samson took the lion's, and stands up. */
export const jaws = make({
  dur: 5, kill: 2.94, gap: 2.2, end: [0, -0.3, -92], on: ['hound'], room: 3.6,
  verdict: { says: ['hound.1', 'silence'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.36, kind: 'lay', ticks: 2, on: 'hero.tip' }, { at: 0.56, kind: 'step', ticks: 0, on: 'foe.HindL4' },
    { at: 0.92, kind: 'jaw', ticks: 2, slow: [0.3, 0.2], on: 'foe.Head' }, { at: 1.18, kind: 'lift', ticks: 0, on: 'hero.RightFoot' }, { at: 1.74, kind: 'slam', ticks: 2, slow: [0.3, 0.18], on: 'foe.Chest', way: [0, 0.6, 0.4] },
    { at: 2.26, kind: 'boot', ticks: 0, on: 'hero.RightFoot', way: [0, -1, 0.2] }, { at: 2.94, kind: 'tear', ticks: 4, slow: [0.25, 0.24], on: 'foe.Jaw', way: [0.1, 0.9, 0.5] }, { at: 3.16, kind: 'wrench', ticks: 0, on: 'foe.Neck2', way: [0, 1, 0.3] },
    { at: 3.7, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.3, [2.4, 0.95, 0.9], [0, 0.95, -1.2], 54], [0.8, [2.6, 0.75, -0.6], [0, 1.1, -0.9], 54], [1.2, [2.7, 0.8, -0.7], [0, 1.1, -0.5], 56], [1.5, [3.0, 0.8, 0.5], [0, 1.1, 0.5], 58], [1.76, [2.8, 0.6, 1.1], [0, 0.6, 0.8], 56], [2.3, [2.0, 0.6, 0.5], [0, 0.6, 0.65], 50], [2.84, [1.75, 0.55, 0.3], [0, 0.65, 0.6], 50], [3.2, [1.95, 0.7, 0.3], [0, 0.95, 0.6], 54], [3.7, [2.5, 0.75, 0.4], [0, 0.75, 0.6], 54], [4.4, [3.0, 0.85, 0.3], [0.1, 0.85, 0.4], 52], [5.0, [3.1, 0.95, 0.1], [0.1, 0.9, 0.3], 52],
  ] },
});
