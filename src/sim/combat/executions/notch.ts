import { make } from './types.ts';
/** The first archer he kills, with an arrow of its own. "Chiron an arrow took, and with the notch backward upon his jaws he put his beard" (12.77). The first shaft he turns aside, and is on it before the second is drawn: the bow shoved down, the arm that draws it off; and then one out of its own quiver, in under the jaw, and the pommel to the notch. */
export const notch = make({
  dur: 4.8, kill: 2.76, gap: 3.0, end: [0.02, -2.5, 0], on: ['archer'], first: ['archer'], room: 4,
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.44, kind: 'lay', ticks: 2, on: 'hero.tip' }, { at: 0.7, kind: 'step', ticks: 0, on: 'hero.RightFoot' }, { at: 0.94, kind: 'step', ticks: 0, on: 'hero.LeftFoot' }, { at: 1.16, kind: 'catch', ticks: 0, on: 'foe.RightHand' },
    { at: 1.42, kind: 'cut', ticks: 3, slow: [0.3, 0.12], lost: ['armL'], on: 'foe.LeftArm', way: [0.4, 0.8, -0.2] }, { at: 1.9, kind: 'take', ticks: 0, on: 'hero.LeftHand' },
    { at: 2.26, kind: 'stab', ticks: 2, slow: [0.35, 0.12], on: 'foe.Neck1', way: [0, 0.4, 0.9] }, { at: 2.76, kind: 'pierce', ticks: 4, slow: [0.22, 0.2], on: 'foe.Head', way: [0, 0.4, -1] }, { at: 3.24, kind: 'knee', ticks: 0, on: 'foe.RightShin' }, { at: 3.84, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.3, [2.0, 1.25, 1.3], [0, 1.2, -1.8], 54], [0.8, [2.5, 1.05, 0.0], [0, 1.2, -1.9], 54], [1.4, [2.2, 1.05, -1.2], [0, 1.3, -2.7], 54], [1.9, [1.9, 1.15, -1.7], [0, 1.4, -2.75], 50], [2.26, [1.6, 1.2, -2.3], [0, 1.4, -2.8], 48], [2.6, [1.65, 1.25, -3.2], [0, 1.4, -2.7], 50], [2.78, [1.5, 1.3, -3.7], [0, 1.4, -2.7], 50], [3.3, [1.8, 1.05, -3.8], [0, 1.0, -2.8], 54], [4.6, [2.4, 0.9, -2.9], [0, 0.85, -2.9], 54],
  ] },
});
