import { make } from './types.ts';
/** His hand laid on its breast. The frost goes out from it until there is only the face to hear him; then he breaks it. */
export const breath = make({
  dur: 4.6, kill: 3.35, gap: 1.2, end: [0, -0.35, 0], on: ['umbra'], room: 2, when: ['ice'],
  verdict: { says: ['breath.1'], blow: 2 },
  beats: [
    { at: 0, kind: 'start', ticks: 0 }, { at: 0.32, kind: 'catch', ticks: 5, slow: [0.5, 0.1], on: 'foe.RightForeArm' }, { at: 0.82, kind: 'freeze', ticks: 5, slow: [0.5, 0.2], on: 'foe.Chest' }, { at: 1.5, kind: 'freeze', ticks: 0, slow: [0.7, 0.6], on: 'foe.Head' },
    { at: 3.35, kind: 'shatter', ticks: 11, slow: [0.22, 0.4], lost: ['half', 'armL', 'armR', 'head'], on: 'foe.Chest', way: [0.1, 0.45, -1] },
  ],
  shots: [
    { from: 0, to: 0.62, on: 'stage', eye: [[-2.5, 1.25, 0.3], [-2.4, 1.25, 0.1]], look: [0, 1.2, -0.75], fov: 46, shake: 0.7 },
    { from: 0.62, to: 1.45, on: 'stage', eye: [[-1.2, 1.25, -0.3], [-1.1, 1.25, -0.35]], look: [0.05, 1.25, -0.95], fov: [50, 42], shake: 0.35, blur: 0.4 },
    { from: 1.45, to: 2.55, on: 'stage', eye: [[1.0, 1.5, -0.1], [0.85, 1.52, -0.25]], look: [[0, 1.35, -1.2], [0, 1.5, -1.2]], fov: [46, 34], shake: 0.12, blur: 0.5 },
    { from: 2.55, to: 4.05, on: 'stage', eye: [[-2.9, 0.7, -1.3], [-2.8, 0.65, -1.5]], look: [[0, 1.1, -0.9], [0, 1.05, -1.3]], fov: 52, shake: 1 },
    { from: 4.05, to: 4.6, on: 'stage', eye: [[1.4, 0.3, -2.9], [1.3, 0.3, -2.95]], look: [0, 0.95, -0.7], fov: 48, shake: 0.3 },
  ],
});
