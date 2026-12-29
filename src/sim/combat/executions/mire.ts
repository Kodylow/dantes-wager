import { make } from './types.ts';
/** As the wrathful lie in the Styx: his face in the mud and a knee on his back, let up for one breath, and trodden under. A hand comes up out of it and closes on nothing. */
export const mire = make({
  dur: 5.2, kill: 3.5, gap: 1.2, end: [0, -0.35, 0], on: ['umbra'], room: 2.6, sin: ['mired', 'drenched'],
  verdict: { says: ['mire.1'], blow: 4 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'catch', ticks: 5, slow: [0.5, 0.08], on: 'foe.tip' }, { at: 0.92, kind: 'boot', ticks: 4, on: 'foe.Hips' }, { at: 1.2, kind: 'mire', ticks: 9, slow: [0.4, 0.15], on: 'foe.Head' },
    { at: 2.12, kind: 'claw', ticks: 0, slow: [0.6, 0.45], on: 'foe.Head' }, { at: 2.72, kind: 'mire', ticks: 6, on: 'foe.Head' }, { at: 3.5, kind: 'mire', ticks: 12, slow: [0.25, 0.28], on: 'foe.Head', way: [0, 0.1, -0.05] },
    { at: 3.98, kind: 'claw', ticks: 0, slow: [0.7, 0.4], on: 'foe.RightHand' },
  ],
  shots: [
    { from: 0, to: 0.56, on: 'stage', eye: [[-2.5, 1.25, 0.3], [-2.4, 1.25, 0.1]], look: [0, 1.2, -0.75], fov: 46, shake: 0.7 },
    { from: 0.56, to: 1.5, on: 'stage', eye: [[2.5, 0.5, -1.6], [2.3, 0.4, -1.7]], look: [[0, 1.0, -1.1], [0, 0.55, -1.5]], fov: [54, 50], shake: 0.9 },
    { from: 1.5, to: 2.1, on: 'stage', eye: [[-1.0, 0.3, -3.2], [-0.9, 0.3, -3.1]], look: [0, 0.5, -1.7], fov: 50, shake: 0.4, blur: 0.3 },
    { from: 2.1, to: 3.08, on: 'stage', eye: [[1.35, 0.35, -2.9], [1.2, 0.35, -2.8]], look: [[0, 0.5, -1.9], [0, 0.6, -1.8]], fov: [46, 38], shake: 0.3, blur: 0.4 },
    { from: 3.08, to: 3.9, on: 'stage', eye: [[-2.6, 0.5, -1.9], [-2.45, 0.42, -1.9]], look: [[0, 0.95, -1.4], [0, 0.55, -1.6]], fov: 52, shake: 1 },
    { from: 3.9, to: 5.2, on: 'stage', eye: [[0.84, 0.2, -2.52], [0.78, 0.18, -2.38]], look: [[0.3, 0.42, -1.55], [0.29, 0.4, -1.53]], fov: 54, shake: 0.2 },
  ],
});
