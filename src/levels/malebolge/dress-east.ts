import { BEACONS, ditch } from './layout.ts';
import type { Build } from './parts.ts';
/** Set dressing placement: the people of ditches 1-5 and the Malebranche. Each prop reads layout.ts and stands in world space. */
export function dressEast(k: Build) { for (const p of ['malebranche', 'panders', 'flatterers', 'simonists', 'diviners', 'barrators', 'hulls']) k.prop('malebolge:' + p, 0, 0, 0); k.prop('malebolge:oil', 46, ditch(3).floor, -110); k.prop('malebolge:reek', 5, 0, -65); k.prop('malebolge:beacons', 0, 0, 0); }
/** What the fires beside the road stand on. */
export function pedestals(k: Build) { for (const [x, y, z] of BEACONS.slice(3)) k.slab(x, y - 0.9, z, 1.1, 1.1, 1.5, { skin: 'masonry' }); }
