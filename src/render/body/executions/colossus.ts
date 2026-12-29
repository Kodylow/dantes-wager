import { takes, type Cut } from './kit.ts';

/** Its knee gives when the steel is in it and not before; the clawing is run fast; over its head he hangs on the blade. [second, second of the clip] */
const REST = [[1.85, 1.85], [2.25, 2.85], [2.48, 3.08], [2.6, 3.22], [2.66, 3.27], [2.78, 3.34], [2.88, 3.44], [3.2, 3.75], [4.2, 4.95], [4.4, 5.2]] as const;
export const colossus: Cut = {
  takes: { /* Over its left shoulder, so that the neck is not behind him. */ hero: { ...takes('colossus', [[0, 0], ...REST]).hero, go: [[0, 0], [2.26, 0], [2.56, 0, 0.42], [9, 0, 0.42]] }, foe: takes('colossus', [[0, 0], [0.62, 0.42], [1.1, 1.1], ...REST], 3.7).foe },
  binds: [
    // The axe goes out of its hands as the knee gives, and lies where it fell.
    { do: 'sword', of: 'foe', frame: 'stage', from: 0.9, to: 99, in: 0.18, roll: 0, keys: [[0.9, -0.7, 0.6, -1.0, -0.4, 0.3, 0.8], [1.12, -1.0, 0.07, -0.8, -0.45, 0, 0.85], [1.3, -1.05, 0.05, -0.75, -0.5, 0, 0.85]] }, { do: 'leave', of: 'foe', from: 1.3, to: 99 },
    // Round and through the knee, from outside it to in.
    { do: 'sword', of: 'hero', frame: 'stage', from: 0.5, to: 0.72, in: 0.06, out: 0.1, roll: 0, keys: [[0.5, -0.3, 0.68, -1.8, -0.8, 0, 0.2], [0.56, -0.36, 0.6, -1.74, -0.45, 0, 0.85], [0.62, -0.32, 0.64, -1.68, -0.02, -0.06, 1], [0.68, -0.28, 0.62, -1.62, 0.4, -0.06, 0.9], [0.74, -0.3, 0.6, -1.6, 0.8, 0, 0.6]] },
    { do: 'grip', hand: 'hero.R', of: 'hero', from: 0.5, to: 0.72, in: 0.06, out: 0.1 },
    // The blade held up over it, and driven down.
    { do: 'sword', of: 'hero', frame: 'stage', from: 1.24, to: 1.6, in: 0.12, out: 0.05, keys: [[1.24, -0.05, 2.1, -1.35, 0, -1, 0.12], [1.42, -0.04, 2.36, -1.32, 0, -1, 0.1], [1.52, -0.04, 2.38, -1.32, 0, -1, 0.1], [1.6, -0.05, 1.4, -1.24, 0, -1, 0.1]] },
    { do: 'grip', hand: 'hero.R', of: 'hero', flip: true, from: 1.24, to: 1.6, in: 0.12, out: 0.05 }, { do: 'grip', hand: 'hero.L', of: 'hero', flip: true, slide: -0.1, from: 1.3, to: 1.62, in: 0.1, out: 0.12 },
    // Behind its neck as he goes over, and through it by his own weight.
    { do: 'sword', of: 'hero', frame: 'stage', from: 2.42, to: 2.83, in: 0.1, out: 0.12, roll: 0, keys: [[2.42, 0.3, 2.4, -1.1, -0.6, -0.2, -0.7], [2.5, 0.32, 2.45, -1.1, -0.85, 0, -0.5], [2.6, 0.26, 1.9, -1.0, -0.93, 0.3, -0.3], [2.66, 0.25, 1.52, -0.98, -0.93, 0.34, -0.24], [2.78, 0.24, 1.47, -0.64, -0.93, 0.32, -0.16], [2.86, 0.3, 1.2, -0.25, -0.9, -0.05, 0.4]] },
    { do: 'grip', hand: 'hero.R', of: 'hero', from: 2.44, to: 2.83, in: 0.1, out: 0.12 },
    { do: 'trophy', who: 'foe', part: 'head', own: true, by: 'foe.Head', off: [0, 0.1, 0], from: 2.78, to: 2.9, in: 0.05, turn: [[2.78, 0, 0, 0, 0, 0, 0], [2.9, 10, 35, 12, -0.08, 0.05, 0.25]], v: [-1.3, 3.1, 4.2] },
  ],
};
