import { make } from './types.ts';
/** The first hound he kills. It gives ground, gathers itself and leaps, and he goes to his knees and slides beneath it with the sword stood up in both hands, so that its own leap opens it from the breast to the loins. It comes down on its chest with its hind legs dead, and still pulls itself round by the forelegs and at him; and as it goes for his throat he puts the sword up through its jaw and out at the crown, stands it up on the blade till it hangs, and boots it off. */
export const unseam = make({
  dur: 5.1, kill: 3.14, gap: 2.2, end: [0, -1.86, 180], on: ['hound'], first: ['hound'], room: 4,
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.72, kind: 'leap', ticks: 0, on: 'foe.HindL4' }, { at: 0.8, kind: 'slide', ticks: 0, on: 'hero.LeftShin' },
    { at: 0.95, kind: 'pierce', ticks: 2, slow: [0.22, 0.15], on: 'foe.Chest', way: [0, -1, 0.3] }, { at: 1.08, kind: 'spill', ticks: 0, on: 'foe.Spine1' },
    { at: 1.36, kind: 'slam', ticks: 0, on: 'foe.Chest' }, { at: 2.92, kind: 'jaw', ticks: 0, on: 'foe.Head' },
    { at: 3.14, kind: 'pierce', ticks: 4, slow: [0.28, 0.2], on: 'foe.Head', way: [0, 1, -0.2] }, { at: 3.5, kind: 'wrench', ticks: 0, on: 'foe.Neck2', way: [0, -1, 0.2] },
    { at: 3.9, kind: 'boot', ticks: 0, on: 'hero.RightFoot', way: [0, 0.2, 1] }, { at: 4.3, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.3, [2.6, 1.0, 0.9], [0, 0.95, -1.6], 54], [0.75, [2.5, 0.45, -1.3], [0, 1.0, -1.75], 54], [1.08, [1.95, 0.34, -1.75], [0, 1.12, -1.45], 56], [1.5, [2.6, 0.6, -1.1], [0, 0.75, -0.75], 56], [2.3, [2.8, 0.85, -0.5], [0, 0.85, -0.8], 54], [2.95, [2.0, 0.8, -0.8], [0, 0.95, -1.1], 52], [3.5, [1.7, 0.8, -1.0], [0, 1.15, -1.2], 50], [4.1, [2.3, 0.75, -0.9], [0, 0.8, -1.0], 52], [5.0, [2.5, 0.95, -0.6], [0, 0.9, -1.0], 52],
  ] },
});
