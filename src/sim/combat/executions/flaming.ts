import { make } from './types.ts';
/** The flaming sword which turned every way. He is given room, and draws the blade over his burning palm; and as the man comes at him he turns through him twice, for the arm and for the waist. The legs stand a moment longer than the rest. */
export const flaming = make({
  dur: 4.8, kill: 3.0, gap: 1.3, end: [0, -0.35, 0], on: ['umbra'], room: 2.6, when: ['fire'],
  verdict: { says: ['flaming.1'], blow: 3 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.34, kind: 'catch', ticks: 5, slow: [0.5, 0.08], on: 'foe.tip' }, { at: 0.7, kind: 'boot', ticks: 5, slow: [0.5, 0.08], on: 'foe.Chest', way: [0, 0.3, -1] },
    { at: 1.12, kind: 'kindle', ticks: 0, slow: [0.55, 0.6], on: 'hero.LeftHand' }, { at: 2.37, kind: 'cut', ticks: 7, slow: [0.35, 0.16], lost: ['armR'], on: 'foe.RightArm', way: [0.3, 1, -0.8] },
    { at: 3.0, kind: 'cut', ticks: 13, slow: [0.24, 0.36], lost: ['half'], on: 'foe.Spine1', way: [0.8, 0.6, -0.4] }, { at: 3.95, kind: 'fall', ticks: 0, on: 'foe.Hips' },
  ],
  shots: [
    { from: 0, to: 0.95, on: 'stage', eye: [[-2.6, 1.2, 0.2], [-2.5, 1.15, 0.0]], look: [0, 1.2, -0.85], fov: 48, shake: 0.7 },
    // The one thing to see is the edge taking fire.
    { from: 0.95, to: 1.75, on: 'stage', eye: [[-1.25, 0.95, -0.95], [-1.0, 1.0, -0.95]], look: [[-0.1, 1.2, -0.25], [0.05, 1.25, -0.25]], fov: [44, 38], shake: 0.2, blur: 0.4 },
    { from: 1.75, to: 2.66, on: 'stage', eye: [[2.7, 0.9, -0.3], [2.6, 0.85, -0.45]], look: [[0, 1.15, -0.9], [0, 1.15, -0.8]], fov: 50, shake: 0.9 },
    { from: 2.66, to: 4.1, on: 'stage', eye: [[-2.6, 0.5, -0.8], [-2.4, 0.45, -0.95]], look: [[0, 1.05, -0.8], [0, 0.95, -0.85]], fov: [54, 50], shake: 0.9 },
    { from: 4.1, to: 4.8, on: 'stage', eye: [[1.7, 0.35, -2.7], [1.6, 0.35, -2.6]], look: [0, 0.95, -0.6], fov: 50, shake: 0.3 },
  ],
});
