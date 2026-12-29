import { make } from './types.ts';
/** One thrust, two men. In to the hilt through the first, and he never stops running; the second comes to help and is taken on the same point; then he turns with all of it, and the edge goes out through both of them at the waist. */
export const twain = make({
  dur: 3.3, kill: 1.48, gap: 1.3, end: [0.8, -5.8, 0], on: ['umbra'], first: ['throng'], room: 3, when: ['pair'], tier: 1, second: { at: [0, -3.7, 0], dies: 1.48 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.42, kind: 'pierce', ticks: 2, on: 'foe.Spine1', way: [0, 0.3, -1] }, { at: 0.72, kind: 'step', ticks: 0, on: 'hero.LeftFoot' }, { at: 1.04, kind: 'stab', ticks: 2, on: 'foe2.Spine1', way: [0, 0.3, -1] }, { at: 1.38, kind: 'wrench', ticks: 0, slow: [0.25, 0.1], on: 'foe.Spine1' },
    { at: 1.48, kind: 'cut', ticks: 4, slow: [0.22, 0.12], lost: ['half'], on: 'foe.Spine1', way: [1, 0.55, -0.3] }, { at: 1.48, kind: 'slice', ticks: 0, lost2: ['half'], on: 'foe2.Spine1', way: [0.9, 0.5, -0.7] }, { at: 2.4, kind: 'fall', ticks: 0, on: 'foe.Hips' },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.35, [2.2, 1.1, -0.4], [0, 1.0, -1.1], 52], [0.85, [2.9, 0.95, -1.9], [0, 1.0, -2.5], 52], [1.15, [2.6, 1.7, -1.6], [0, 1.0, -2.9], 50], [1.48, [1.9, 2.35, -1.25], [0.15, 0.95, -3.0], 54], [1.8, [2.1, 2.0, -1.3], [0.2, 0.9, -3.2], 56], [2.9, [1.9, 0.95, -2.0], [0.7, 1.0, -4.8], 50],
  ] },
});
