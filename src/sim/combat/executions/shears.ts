import { make } from './types.ts';
/** The counterpoise. One gives up its sword, the other is opened as it comes; and he stands between the two of them on their knees with his arms crossed, a blade at each throat, one of them theirs. Then he uncrosses them. */
export const shears = make({
  dur: 5.2, kill: 3.6, gap: 1.2, end: [0.72, -0.66, 0], on: ['umbra'], room: 2.4, when: ['pair'], second: { at: [1.44, -1.2, 0], dies: 3.6 },
  verdict: { says: ['counterpoise'], blow: 4 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'catch', ticks: 5, slow: [0.5, 0.08], on: 'foe.RightForeArm' }, { at: 0.68, kind: 'crack', ticks: 6, slow: [0.45, 0.1], on: 'foe.RightForeArm' }, { at: 0.8, kind: 'take', ticks: 0, on: 'hero.LeftHand' },
    { at: 1.05, kind: 'stab', ticks: 6, slow: [0.5, 0.08], on: 'foe.LeftLeg' }, { at: 1.3, kind: 'knee', ticks: 0, on: 'foe.RightShin' }, { at: 1.55, kind: 'slice', ticks: 8, slow: [0.35, 0.16], on: 'foe2.Spine2', way: [0.9, 0.2, 0.3] }, { at: 1.98, kind: 'knee', ticks: 0, on: 'foe2.RightShin' },
    { at: 2.4, kind: 'lay', ticks: 0, on: 'foe.Neck1' }, { at: 2.45, kind: 'hold', ticks: 0, slow: [0.5, 0.7] }, { at: 3.6, kind: 'cut', ticks: 12, slow: [0.24, 0.34], lost: ['head'], lost2: ['head'], on: 'foe.Neck2', way: [-0.3, 1, -0.4] }, { at: 4.5, kind: 'fall', ticks: 0, on: 'foe.Hips' },
  ],
  shots: [
    { from: 0, to: 0.92, on: 'stage', eye: [[-2.5, 1.2, 0.2], [-2.3, 1.2, 0.0]], look: [0, 1.2, -0.75], fov: 46, shake: 0.7 },
    { from: 0.92, to: 1.4, on: 'stage', eye: [[-2.1, 0.7, -0.35], [-2.0, 0.7, -0.3]], look: [[0, 0.9, -0.75], [0.1, 0.95, -0.75]], fov: 50, shake: 0.9, roll: 0.04 },
    { from: 1.4, to: 2.1, on: 'stage', eye: [[3.3, 1.0, -0.1], [3.2, 0.95, -0.2]], look: [[0.95, 1.15, -0.8], [0.95, 1.05, -0.8]], fov: 47, shake: 0.9 },
    { from: 2.1, to: 2.95, on: 'stage', eye: [[-0.75, 1.75, 0.75], [-0.6, 1.72, 0.65]], look: [[0.72, 1.12, -1.0], [0.75, 1.12, -1.0]], fov: [46, 40], shake: 0.2 },
    // Before him, low, between the backs of them; and it stays there for the blow.
    { from: 2.95, to: 4.3, on: 'stage', eye: [[0.72, 0.85, -3.6], [0.72, 0.85, -3.1]], look: [[0.72, 1.15, -0.8], [0.72, 1.2, -0.8]], fov: [44, 42], shake: 0.2 },
    { from: 4.3, to: 5.2, on: 'stage', eye: [[-1.6, 0.35, 1.2], [-1.5, 0.35, 1.1]], look: [0.6, 0.85, -0.7], fov: 50, shake: 0.3 },
  ],
});
