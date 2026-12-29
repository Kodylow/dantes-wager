import { make } from './types.ts';
/** He holds it up by the throat, throws it down, nails its hand to the floor, and pours the fire of his own hand into the hood. He has turned his back before it bursts. */
export const furnace = make({
  dur: 4.6, kill: 4.1, gap: 1, end: [0.16, 0.27, 180], on: ['umbra'], room: 2.6,
  verdict: { says: ['furnace.1'], blow: 4 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.3, kind: 'catch', ticks: 5, on: 'foe.Neck1' }, { at: 0.5, kind: 'lift', ticks: 0, slow: [0.6, 0.2], on: 'foe.Hips' }, { at: 1.38, kind: 'slam', ticks: 7, slow: [0.5, 0.1], on: 'foe.Chest' },
    { at: 1.9, kind: 'pierce', ticks: 8, slow: [0.45, 0.12], on: 'foe.LeftHand' }, { at: 2.45, kind: 'press', ticks: 3, on: 'foe.Head' }, { at: 2.75, kind: 'pour', ticks: 0, slow: [0.55, 0.5], on: 'foe.Chest' },
    { at: 3.62, kind: 'tear', ticks: 0, on: 'foe.LeftHand', way: [0.3, 1, 0.4] }, { at: 4.1, kind: 'burst', ticks: 6, slow: [0.35, 0.3], lost: ['half'], on: 'foe.Chest', way: [0.5, 2.4, -0.9] },
  ],
  shots: [
    { from: 0, to: 0.5, on: 'stage', eye: [[-2.3, 1.3, 0.3], [-2.0, 1.35, 0.1]], look: [0, 1.3, -0.6], fov: 44, shake: 0.5 },
    // From the floor, so that there is nothing but air under its feet.
    { from: 0.5, to: 1.32, on: 'stage', eye: [[-2.1, 0.2, -0.5], [-2.3, 0.24, -0.75]], look: [[0, 1.15, -0.75], [0, 1.1, -0.8]], fov: 52, shake: 0.4 },
    { from: 1.32, to: 1.82, on: 'stage', eye: [[-2.4, 0.3, -0.7], [-2.2, 0.35, -0.8]], look: [0, 0.6, -1.1], fov: 46, shake: 1, roll: -0.05 },
    { from: 1.82, to: 2.35, on: 'foe.LeftHand', eye: [[1.1, 0.4, -0.75], [1.0, 0.42, -0.7]], look: [-0.15, 0.3, 0.1], fov: 46, shake: 0.9 },
    { from: 2.35, to: 2.72, on: 'stage', eye: [[-1.9, 0.75, -0.3], [-1.75, 0.7, -0.4]], look: [0, 0.6, -1.2], fov: 42, shake: 0.4 },
    // The one push: the fire goes down behind its ribs.
    { from: 2.72, to: 3.6, on: 'stage', eye: [[-1.9, 0.85, -1.9], [-1.55, 0.75, -1.8]], look: [[0, 0.5, -1.2], [0, 0.48, -1.2]], fov: [42, 40], shake: 0.25, blur: 0.3 },
    // Close along the floor: what is in it wants out. His face goes up out of the picture.
    { from: 3.6, to: 3.93, on: 'stage', eye: [[-1.7, 0.42, -1.75], [-1.6, 0.4, -1.65]], look: [[0, 0.28, -1.2], [0, 0.26, -1.2]], fov: [34, 30], shake: 0.7, blur: 0.3 },
    // From its own side: nothing of his is before the fire, and he walks out of the picture as it goes.
    { from: 3.93, to: 4.6, on: 'stage', eye: [[-2.5, 0.42, -1.0], [-2.75, 0.45, -0.9]], look: [[0, 0.68, -0.9], [0, 0.8, -0.7]], fov: 50, shake: 0.4 },
  ],
});
