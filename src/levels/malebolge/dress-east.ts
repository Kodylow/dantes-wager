import type { Build } from './parts.ts';
/** Set dressing placement: the people of ditches 1-5 and the Malebranche. Each prop reads layout.ts and stands in world space. */
export function dressEast(k: Build) { for (const p of ['malebranche', 'panders', 'flatterers', 'simonists', 'diviners', 'barrators', 'hulls']) k.prop('malebolge:' + p, 0, 0, 0); }
