import { make } from './types.ts';
/** As lightning, from heaven. He doubles the man up, runs over his back into the air, and hangs there above all of them; and comes down on him sword first, through the breast and into the floor. Whoever stood round about is thrown. */
export const lightning = make({
  dur: 4.7, kill: 2.72, gap: 1.3, end: [0, -1.5, 0], on: ['umbra'], room: 2.6, when: ['crowd'], tier: 1,
  verdict: { says: ['lightning.2', 'lightning.1'], blow: 3 },
  ring: { r: 5, push: 8, up: 4.6, dmg: 40 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'catch', ticks: 5, slow: [0.5, 0.08], on: 'foe.tip' }, { at: 0.72, kind: 'boot', ticks: 6, slow: [0.45, 0.1], on: 'foe.Spine1', way: [0, 0.4, -1] },
    { at: 1.32, kind: 'climb', ticks: 0, on: 'foe.Spine2' }, { at: 1.46, kind: 'leap', ticks: 0, slow: [0.4, 0.62], on: 'foe.Spine2' }, { at: 1.88, kind: 'thunder', ticks: 0, on: 'hero.hilt' }, { at: 2.56, kind: 'pierce', ticks: 5, slow: [0.35, 0.06], on: 'foe.Chest', way: [0, 1, 0.3] },
    { at: 2.72, kind: 'slam', ticks: 13, slow: [0.24, 0.34], on: 'foe.Chest', way: [0, 1, 0] }, { at: 3.72, kind: 'tear', ticks: 0, on: 'foe.Chest', way: [0, 1, 0.3] },
  ],
  shots: [
    { from: 0, to: 0.95, on: 'stage', eye: [[-2.6, 1.2, 0.2], [-2.6, 1.1, -0.1]], look: [0, 1.15, -0.8], fov: 48, shake: 0.7 },
    // Up over the man, and the lens goes up after him from the floor.
    { from: 0.95, to: 1.5, on: 'stage', eye: [[-2.7, 0.45, -1.6], [-2.6, 0.4, -1.9]], look: [[0, 1.05, -0.7], [0, 1.9, -0.9]], fov: [54, 58], shake: 0.5 },
    // Up there with him: the point of the sword, and the sky.
    { from: 1.5, to: 2.18, on: 'stage', eye: [[-2.3, 1.8, -1.6], [-1.9, 1.9, -1.75]], look: [[0, 3.1, -1.15], [0, 3.35, -1.25]], fov: [64, 56], shake: 0.15 },
    { from: 2.18, to: 3.5, on: 'stage', eye: [[-3.2, 0.6, -1.0], [-2.7, 0.45, -1.2]], look: [[0, 1.95, -1.5], [0, 0.75, -1.7]], fov: [62, 46], shake: 1 },
    { from: 3.5, to: 4.7, on: 'stage', eye: [[1.9, 0.35, -3.9], [1.7, 0.35, -3.7]], look: [[0, 0.8, -1.7], [0, 1.05, -1.6]], fov: 50, shake: 0.3 },
  ],
});
