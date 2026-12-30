import { takes, type Cut } from './kit.ts';
/** Drawn and locked in `tools/assets/finishers.py`. The clip plays at its own speed from the first step to the last; only what is held and what comes off is said here. */
export const lantern: Cut = {
  takes: takes('lantern', [[0, 0], [3.55, 3.55]]),
  binds: [
    { do: 'trophy', who: 'foe', part: 'head', by: 'hero.LeftGrip', off: [0, -0.24, 0], from: 1.12, to: 2.68, in: 0.12, v: [2.6, 2.2, 1.2] },
  ],
};
