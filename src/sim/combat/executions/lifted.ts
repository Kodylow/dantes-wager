import { make } from './types.ts';
/** In under its guard to the hilt, and he never stops running: it is carried backwards, folded over the blade; then up, the whole weight of it over his head, and down on its back so that the ground heaves. */
export const lifted = make({
  dur: 3.5, kill: 1.94, gap: 1.3, end: [0.78, -5.9, 0], on: ['umbra'], room: 2.6,
  verdict: { says: ['lifted.1'], after: true }, ring: { r: 2.4, push: 3.4, up: 3.2, dmg: 30 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.42, kind: 'pierce', ticks: 2, slow: [0.45, 0.08], on: 'foe.Spine1', way: [0, 0.3, -1] }, { at: 0.72, kind: 'step', ticks: 0, on: 'hero.RightFoot' }, { at: 1.0, kind: 'step', ticks: 0, on: 'hero.LeftFoot' },
    { at: 1.34, kind: 'lift', ticks: 0, on: 'foe.Spine1' }, { at: 1.94, kind: 'slam', ticks: 4, slow: [0.35, 0.14], lost: [], on: 'foe.Chest', way: [0, 1, -0.4] }, { at: 2.36, kind: 'wrench', ticks: 0, on: 'foe.Spine1', way: [0.2, 1, 0.5] },
  ],
  shots: [],
  lens: { on: 'stage', keys: [
    [0.4, [2.3, 1.0, -0.8], [0, 1.1, -1.1], 50], [1.0, [2.5, 0.7, -2.9], [0, 1.1, -3.0], 48], [1.45, [2.4, 0.4, -3.6], [0, 1.6, -3.6], 54], [1.95, [2.2, 0.4, -3.9], [0, 0.85, -4.0], 50], [2.5, [2.4, 0.55, -3.1], [0.3, 0.9, -4.1], 50], [3.0, [1.7, 0.7, -2.6], [0.6, 1.0, -5.0], 50],
  ] },
});
