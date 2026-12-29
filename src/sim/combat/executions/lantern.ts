import { make } from './types.ts';
/** Its stroke turned, its knees broken, and its head off; and he holds it up by the hood like a lantern, as Bertran de Born must hold his own. */
export const lantern = make({
  dur: 5.0, kill: 2.3, gap: 1.3, end: [0, -0.2, 30], on: ['umbra'], room: 1.6, tier: 1,
  verdict: { says: ['counterpoise'], after: true },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'lay', ticks: 6, slow: [0.5, 0.08], on: 'foe.tip' }, { at: 0.78, kind: 'boot', ticks: 6, slow: [0.5, 0.08], on: 'foe.RightShin', way: [-0.3, 0.3, 1] },
    { at: 1.02, kind: 'knee', ticks: 0, on: 'foe.RightShin' }, { at: 1.4, kind: 'catch', ticks: 3, on: 'foe.Head' }, { at: 1.55, kind: 'hold', ticks: 0, slow: [0.6, 0.4] },
    { at: 2.3, kind: 'cut', ticks: 10, slow: [0.3, 0.24], lost: ['head'], on: 'foe.Neck2', way: [-0.9, 0.35, 0.2] }, { at: 2.95, kind: 'raise', ticks: 0, slow: [0.7, 0.8], on: 'hero.LeftHand' }, { at: 4.42, kind: 'toss', ticks: 0, on: 'hero.LeftHand', way: [0, 0.4, -1] },
  ],
  shots: [
    { from: 0, to: 0.6, on: 'stage', eye: [[-2.5, 1.2, 0.5], [-2.4, 1.2, 0.2]], look: [0, 1.2, -0.75], fov: 46, shake: 0.6 },
    { from: 0.6, to: 1.25, on: 'stage', eye: [[2.3, 0.55, -0.4], [2.2, 0.55, -0.5]], look: [[0, 0.9, -0.8], [0, 0.75, -0.9]], fov: 50, shake: 0.9, roll: 0.04 },
    { from: 1.25, to: 2.1, on: 'stage', eye: [[-2.0, 0.95, -1.75], [-1.9, 0.95, -1.65]], look: [[0.05, 1.15, -1.05], [0.05, 1.2, -1.0]], fov: [42, 34], shake: 0.2, blur: 0.3 },
    { from: 2.1, to: 2.75, on: 'stage', eye: [[-2.5, 0.55, -0.9], [-2.4, 0.5, -0.95]], look: [0, 1.0, -0.95], fov: 54, shake: 1 },
    { from: 2.75, to: 4.3, on: 'stage', eye: [[-1.75, 0.4, -2.05], [-1.35, 0.32, -1.95]], look: [[0, 1.25, -0.75], [-0.1, 1.62, -0.7]], fov: [54, 44], shake: 0.2 },
    { from: 4.3, to: 5.0, on: 'stage', eye: [[-2.6, 0.9, -1.5], [-2.7, 0.9, -1.6]], look: [0, 1.1, -0.9], fov: 50, shake: 0.4 },
  ],
});
