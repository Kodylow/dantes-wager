import { takes, type Cut } from './kit.ts';

export const colossus: Cut = {
  takes: takes('colossus', [[0, 0], [4.2, 4.2], [5.1, 5.2]], 4.35),
  // The axe goes out of its hands as the knee gives, and lies where it fell.
  binds: [{ do: 'sword', of: 'foe', frame: 'stage', from: 0.82, to: 99, in: 0.18, roll: 90, keys: [[0.82, -0.7, 0.6, -1.0, -0.4, 0.3, 0.8], [1.05, -1.0, 0.07, -0.8, -0.45, 0, 0.85], [1.25, -1.05, 0.05, -0.75, -0.5, 0, 0.85]] }, { do: 'leave', of: 'foe', from: 1.25, to: 99 }],
};
