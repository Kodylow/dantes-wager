import { make } from './types.ts';
/** He goes under the giant's axe and through its knee, up its back, and in at the neck; it cannot reach him. He goes over its head and takes the blade with him, and the head comes too. */
export const colossus = make({
  dur: 5.1, kill: 3.42, gap: 1.2, end: [-0.05, -0.11, 180], on: ['brute'], room: 3,
  verdict: { says: ['colossus.1'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.42, kind: 'slice', ticks: 6, slow: [0.45, 0.12], on: 'foe.RightShin', way: [-0.8, 0.5, 0.3] }, { at: 0.85, kind: 'knee', ticks: 4, on: 'foe.RightShin' }, { at: 1.18, kind: 'climb', ticks: 0, on: 'hero.RightFoot' },
    { at: 1.6, kind: 'pierce', ticks: 9, slow: [0.45, 0.14], on: 'foe.Neck1' }, { at: 2.2, kind: 'wrench', ticks: 0, on: 'foe.Neck1', slow: [0.5, 0.4] }, { at: 2.65, kind: 'wrench', ticks: 0, on: 'foe.Neck1' },
    { at: 2.92, kind: 'leap', ticks: 0, slow: [0.32, 0.3], on: 'foe.Chest' }, { at: 3.42, kind: 'cut', ticks: 9, slow: [0.45, 0.16], lost: ['head'], on: 'foe.Neck2', way: [-0.6, 0.9, 1.1] },
    { at: 3.75, kind: 'knee', ticks: 0, on: 'foe.LeftShin' }, { at: 4.92, kind: 'fall', ticks: 0, on: 'foe.Chest' },
  ],
  shots: [
    { from: 0, to: 0.46, on: 'stage', eye: [[-2.9, 0.6, 0.6], [-2.6, 0.45, 0.1]], look: [[0, 1.2, -0.75], [0, 1.05, -1.0]], fov: 48, shake: 0.5 },
    { from: 0.46, to: 1.0, on: 'stage', eye: [[-2.5, 0.35, -2.4], [-2.4, 0.4, -2.6]], look: [[0, 1.0, -1.25], [0, 0.95, -1.35]], fov: 50, shake: 1, roll: 0.04 },
    { from: 1.0, to: 1.58, on: 'stage', eye: [[-2.4, 0.6, -2.9], [-2.3, 0.8, -2.6]], look: [[0, 1.35, -1.6], [0, 1.65, -1.45]], fov: 48, shake: 0.5 },
    { from: 1.58, to: 2.02, on: 'stage', eye: [[-2.0, 1.5, -0.6], [-1.9, 1.5, -0.65]], look: [0, 1.6, -1.45], fov: 48, shake: 1 },
    // It looks at us, and claws for what is on its back.
    { from: 2.02, to: 2.88, on: 'stage', eye: [[-1.5, 2.0, 0.75], [-1.15, 1.9, 0.35]], look: [[0, 1.65, -1.35], [0, 1.7, -1.4]], fov: [46, 42], shake: 0.3, blur: 0.25 },
    // Over its head, against the sky.
    { from: 2.88, to: 3.7, on: 'stage', eye: [[-3.1, 0.3, 0.1], [-2.9, 0.3, 0.2]], look: [[0, 1.75, -0.75], [0, 1.35, -0.6]], fov: [56, 52], shake: 0.6 },
    { from: 3.7, to: 5.1, on: 'stage', eye: [[-2.5, 0.4, 1.6], [-2.6, 0.45, 1.9]], look: [[0.1, 0.95, -0.7], [0.1, 0.85, -0.7]], fov: 46, shake: 0.6 },
  ],
});
