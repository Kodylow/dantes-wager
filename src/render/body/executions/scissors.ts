import { takes, type Cut } from './kit.ts';

const MAP = [[0, 0], [0.6, 0.72], [1.25, 1.5], [2.2, 2.87], [2.73, 3.4], [3.93, 4.6]] as const;
export const scissors: Cut = {
  // The middle, where he goes round it, is run half as fast again as it was recorded.
  takes: { hero: { ...takes('scissors', MAP).hero, /* A hand's breadth further behind it, or its head is in his hood. */ go: [[0, 0], [1.85, 0], [2.2, 0, 0, 0, -0.2], [9, 0, 0, 0, -0.2]] }, foe: takes('scissors', MAP, 3.25).foe },
  // Its sword goes over into his left hand and stays there. The head slides on the steel, and comes down towards us.
  binds: [{ do: 'close', hand: 'hero.L', from: 0.2, to: 0.75, in: 0.05, out: 0.1 }, { do: 'carry', of: 'foe', by: 'hero.L', from: 0.82, to: 99, in: 0.1 },
    { do: 'trophy', who: 'foe', part: 'head', own: true, by: 'foe.Head', off: [0, 0.08, 0], from: 2.75, to: 2.9, in: 0.06, turn: [[2.75, 0, 0, 0, 0, 0, 0], [2.85, 0, 4, -9, 0.05, 0.0, 0.03], [2.9, 0, 24, -20, 0.1, -0.01, 0.12]], v: [0.3, 1.3, 4.4] }],
};
