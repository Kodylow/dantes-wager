import { takes, type Cut } from './kit.ts';
/** Drawn in Blender (`tools/blender/fallen_hero.py`, `fallen_foe.py`, and the way up and down in `LIFT` there), acted by a motion model, and locked in `tools/assets/finishers.py`. The wings do the lifting, three of them the falling. */
export const fallen: Cut = {
  takes: takes('fallen', [[0, 0], [5.4, 5.4]]),
  wings: {
    lost: [{ pair: 0, off: 'L', at: 1.58, drop: 1.58, fling: [1.6, 1.2, 1.4], turn: [[1.58, 0, 180, 30], [9, 0, 180, 30]] }],
    keys: [[0, { open: 0.7, low: 0.5, lift: 8 }], [0.24, { open: 1, low: 0.9, lift: 38, sweep: 18 }], [0.46, { open: 1, low: 1, lift: 44, sweep: 20 }], [0.62, { open: 1, low: 1, lift: -26, sweep: -20, beat: 0.6 }], [0.9, { open: 1, low: 1, lift: 20, beat: 1 }], [1.5, { open: 1, low: 1, lift: 20, beat: 1 }], [1.72, { open: 1, low: 0.7, lift: 20, sweep: 25, beat: 0.5 }], [2.0, { open: 0.7, low: 0.5, lift: -10, sweep: 50, beat: 0.5 }], [2.5, { open: 0.6, low: 0.4, lift: -14, sweep: 56, beat: 0.2 }], [2.74, { open: 0.8, low: 0.7, lift: -6, sweep: 30 }], [2.86, { open: 1, low: 1, lift: 0, sweep: -22 }], [3.2, { open: 0.9, low: 0.9, lift: 0, sweep: -22, beat: 0.08 }], [3.7, { open: 0.9, low: 0.8, lift: -4, sweep: -22 }], [9, { open: 0.85, low: 0.8, lift: -4, sweep: -22 }]],
  },
  binds: [],
};
