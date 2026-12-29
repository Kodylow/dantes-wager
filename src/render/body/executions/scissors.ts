import { takes, type Cut } from './kit.ts';

export const scissors: Cut = {
  takes: takes('scissors', 4.6),
  // Its sword goes over into his left hand and stays there.
  binds: [{ do: 'carry', of: 'foe', by: 'hero.L', from: 0.98, to: 99, in: 0.12 }],
};
