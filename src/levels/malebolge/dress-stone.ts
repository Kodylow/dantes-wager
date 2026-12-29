import type { Solid } from '../../sim/types.ts';
import type { Build } from './parts.ts';
/** Every playable solid as authored. The level draws its own merged stone from this list, so the originals are left invisible. */
export const STONES: Solid[] = [];
export function dressStone(k: Build) {
  STONES.length = 0;
  for (const s of k.solids) { if (s.skin === 'none') continue; STONES.push({ ...s }); s.skin = 'none'; }  // NEEDS: Solid.hidden, so footsteps keep their skin
  k.prop('malebolge:stone', 0, 0, 0); k.prop('malebolge:vista', 0, 0, 0); k.prop('malebolge:sinks', 0, 0, 0);
}
