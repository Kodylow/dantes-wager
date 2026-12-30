import { takes, type Cut } from './kit.ts';
/** Dante drawn in Blender (`tools/blender/unseam_hero.py`) and acted by a motion model; the hound drawn whole in `unseam_foe.py`. His steel is led along its belly and up through its jaw in `tools/assets/finishers.py`. */
export const unseam: Cut = { takes: takes('unseam', [[0, 0], [5.1, 5.1]]), prey: 'unseam', rip: [[0, 0], [0.95, 0], [1.08, 1], [9, 1]], binds: [] };
