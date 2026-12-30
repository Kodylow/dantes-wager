import { takes, type Cut } from './kit.ts';
/** Drawn in Blender, both bodies in one room, and locked in `tools/assets/finishers.py`. */
export const felled: Cut = { takes: takes('felled', [[0, 0], [3.9, 3.9]], 3.5), binds: [
  // The hammer stays where it struck. It has other things to do with its hands.
  { do: 'sword', of: 'foe', frame: 'stage', from: 0.98, to: 99, in: 0.14, roll: 0, keys: [[0.98, -0.3, 0.32, -0.95, -0.85, 0.05, 0.45], [1.14, -0.34, 0.07, -0.92, -0.88, 0, 0.45], [1.3, -0.34, 0.06, -0.92, -0.88, 0, 0.45]] }, { do: 'leave', of: 'foe', from: 1.3, to: 99 },
] };
