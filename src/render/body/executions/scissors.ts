import { takes, type Cut } from './kit.ts';

const MAP = [[0, 0], [0.6, 0.72], [1.25, 1.5], [2.2, 2.87], [2.73, 3.4], [3.93, 4.6]] as const;
export const scissors: Cut = {
  // The middle, where he goes round it, is run half as fast again as it was recorded.
  takes: { hero: { ...takes('scissors', MAP).hero, /* A hand's breadth further behind it, or its head is in his hood. */ go: [[0, 0], [1.85, 0], [2.2, 0, 0, 0, -0.2], [9, 0, 0, 0, -0.2]] }, foe: takes('scissors', MAP, 3.25).foe },
  // Its sword goes over into his left hand and stays there. The head slides on the steel, and comes down towards us.
  binds: [{ do: 'close', hand: 'hero.L', from: 0.2, to: 0.75, in: 0.05, out: 0.1 }, /* Both blades at the neck, and through it. */ { do: 'shift', hand: 'hero.L', by: [-0.22, -0.12, -0.15], from: 2.2, to: 2.74, in: 0.3, out: 0.2 }, { do: 'shift', hand: 'hero.R', by: [0.08, 0.16, -0.11], from: 2.2, to: 2.74, in: 0.3, out: 0.2 },
    { do: 'carry', of: 'foe', by: 'hero.L', from: 0.82, to: 99, in: 0.1 },
    { do: 'trophy', who: 'foe', part: 'head', own: true, by: 'foe.Head', off: [0, 0.08, 0], from: 2.72, to: 2.87, in: 0.06, turn: [[2.72, 0, 0, 0, 0, 0, 0], [2.82, 0, 4, -9, 0.05, 0.0, 0.03], [2.87, 0, 24, -20, 0.1, -0.01, 0.12]], v: [0.3, 1.3, 4.4] }],
};
