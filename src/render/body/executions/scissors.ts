import { takes, type Cut } from './kit.ts';

export const scissors: Cut = {
  // The middle, where he goes round it, is run half as fast again as it was recorded.
  takes: takes('scissors', [[0, 0], [0.6, 0.72], [1.25, 1.5], [2.2, 2.87], [2.73, 3.4], [3.93, 4.6]], 3.25),
  // Its sword goes over into his left hand and stays there.
  binds: [{ do: 'close', hand: 'hero.L', from: 0.2, to: 0.75, in: 0.05, out: 0.1 }, { do: 'carry', of: 'foe', by: 'hero.L', from: 0.82, to: 99, in: 0.1 }],
};
