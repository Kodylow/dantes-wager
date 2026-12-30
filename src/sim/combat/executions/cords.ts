import { make } from './types.ts';
/** The first scourger he kills, with its own scourge. It lashes out, and he takes the lash round his forearm and keeps it; hauls the demon in by it, and cuts off the arm that swung it. He stands his sword in the ground, throws a bight of the cord about its neck, and with a boot against its breast pulls, one hand and then the other, until the iron in the hide has gone through. The boot sends the rest of it over. He opens his hands. */
export const cords = make({
  dur: 5.6, kill: 3.42, gap: 3.0, end: [0.04, -0.16, 0], on: ['scourger'], first: ['scourger'], room: 4,
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.48, kind: 'take', ticks: 2, on: 'hero.LeftForeArm', way: [0, 0, 1] }, { at: 0.9, kind: 'wrench', ticks: 0, on: 'foe.RightHand', way: [0, 0, 1] },
    { at: 1.18, kind: 'cut', ticks: 3, slow: [0.3, 0.14], lost: ['armR'], on: 'foe.RightArm', way: [-0.6, 0.7, -0.3] }, { at: 1.56, kind: 'stab', ticks: 0, on: 'hero.tip', way: [0, 1, 0] }, { at: 1.94, kind: 'take', ticks: 0, on: 'foe.Neck1' },
    { at: 2.34, kind: 'knee', ticks: 0, on: 'foe.RightShin' }, { at: 2.4, kind: 'boot', ticks: 0, on: 'hero.RightFoot' }, { at: 2.6, kind: 'slice', ticks: 0, on: 'foe.Neck1', way: [0.5, 0.1, 0.6] }, { at: 2.84, kind: 'slice', ticks: 0, on: 'foe.Neck1', way: [-0.5, 0.2, 0.6] }, { at: 3.08, kind: 'slice', ticks: 0, on: 'foe.Neck1', way: [0.5, 0.3, 0.6] },
    { at: 3.42, kind: 'cut', ticks: 4, slow: [0.25, 0.16], lost: ['head'], on: 'foe.Neck2', way: [0.2, 0.75, 0.75] }, { at: 4.0, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.3, [-2.3, 1.25, 0.6], [0, 1.1, -1.5], 56], [0.66, [-2.2, 1.15, 0.2], [0, 1.15, -1.5], 54], [1.18, [-1.7, 1.0, -0.35], [0, 1.15, -1.0], 54], [1.8, [-1.9, 0.95, -0.2], [0, 1.15, -0.85], 54], [2.36, [-1.6, 0.85, -0.1], [0, 1.0, -0.6], 50], [3.0, [-1.25, 0.85, -0.35], [0, 1.02, -0.6], 46], [3.42, [-1.3, 0.8, -0.5], [0, 1.05, -0.6], 48], [4.0, [-1.8, 0.7, -0.2], [0, 0.8, -0.7], 54], [5.4, [-2.0, 0.9, 0.1], [0, 0.9, -0.6], 54],
  ] },
});
