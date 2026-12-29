import { make } from './types.ts';
/** He goes under the giant's axe and through its knee, up its back, and in at the neck; it cannot reach him. He goes over its head and takes the blade with him, and the head comes too. */
export const colossus = make({
  dur: 4.35, kill: 2.78, gap: 1.2, end: [0.37, -0.11, 180], on: ['brute'], room: 3,
  verdict: { says: ['colossus.1'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.62, kind: 'slice', ticks: 6, slow: [0.45, 0.12], on: 'foe.RightShin', way: [0.8, 0.4, 0.3] }, { at: 0.98, kind: 'knee', ticks: 4, on: 'foe.RightShin' }, { at: 1.18, kind: 'climb', ticks: 0, on: 'hero.RightFoot' },
    { at: 1.6, kind: 'pierce', ticks: 9, slow: [0.45, 0.14], on: 'foe.Neck1' }, { at: 2.3, kind: 'leap', ticks: 0, slow: [0.45, 0.12], on: 'foe.Chest' },
    { at: 2.67, kind: 'tear', ticks: 8, slow: [0.35, 0.1], on: 'foe.Neck2', way: [-0.7, 0.6, -0.3] }, { at: 2.78, kind: 'cut', ticks: 3, slow: [0.4, 0.2], lost: ['head'], on: 'foe.Neck2', way: [-0.4, 0.4, 1] },
    { at: 3.2, kind: 'knee', ticks: 0, on: 'foe.LeftShin' }, { at: 4.18, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [
    { from: 0, to: 0.44, on: 'stage', eye: [[-2.9, 0.6, 0.6], [-2.6, 0.45, 0.1]], look: [[0, 1.2, -0.75], [0, 1.05, -1.0]], fov: 48, shake: 0.5 },
    // The open side, close: his hands, the steel, its knee. Then from before it, as it comes down on us.
    { from: 0.44, to: 0.74, on: 'stage', eye: [[-1.75, 0.42, -1.75], [-1.65, 0.4, -1.8]], look: [[0, 0.42, -1.3], [0, 0.42, -1.28]], fov: [27, 25], shake: 0.6 },
    { from: 0.74, to: 1.06, on: 'stage', eye: [[-1.0, 0.36, 0.7], [-1.15, 0.36, 0.75]], look: [[-0.1, 0.72, -1.2], [-0.05, 0.75, -1.2]], fov: 48, shake: 1, roll: 0.04 },
    { from: 1.06, to: 1.34, on: 'stage', eye: [[-2.4, 0.6, -2.9], [-2.3, 0.8, -2.6]], look: [[0, 1.35, -1.6], [0, 1.65, -1.45]], fov: 48, shake: 0.5 },
    // The whole blade over its neck, and then none of it.
    { from: 1.34, to: 2.28, on: 'stage', eye: [[-1.75, 2.3, -0.1], [-1.55, 2.2, -0.05]], look: [[0, 1.75, -1.35], [0, 1.58, -1.4]], fov: [50, 42], shake: 0.8 },
    // Up over its shoulder with the blade behind its neck, and down past us with the head.
    { from: 2.28, to: 3.3, on: 'stage', eye: [[-1.5, 2.15, 0.75], [-1.3, 2.05, 0.7]], look: [[0.15, 1.95, -1.1], [0.02, 1.5, -0.95]], fov: [54, 38], shake: 0.7 },
    { from: 3.3, to: 4.35, on: 'stage', eye: [[-2.5, 0.4, 1.6], [-2.6, 0.45, 1.9]], look: [[0.1, 0.95, -0.7], [0.1, 0.85, -0.7]], fov: 46, shake: 0.6 },
  ],
});
