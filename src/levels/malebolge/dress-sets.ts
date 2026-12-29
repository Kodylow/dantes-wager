import type { Build } from './parts.ts';
import { SETS } from './layout.ts';
import { GUIDO, PYRE } from '../../story/malebolge/ditches.ts';
/** Stages used only by cutscenes, built far outside the level (see SETS in layout.ts). They draw nothing until their scene is on. */
export function dressSets(k: Build) {
  k.prop('malebolge:set-thieves', SETS.thieves.x, SETS.thieves.y, SETS.thieves.z);
  k.prop('malebolge:set-ulysses', SETS.sea.x, SETS.sea.y, SETS.sea.z);
  k.prop('malebolge:set-bertran', SETS.bertran.x, SETS.bertran.y, SETS.bertran.z);
  k.prop('malebolge:grafter', 0, 0, 0); k.prop('malebolge:guido-road', GUIDO.x, GUIDO.y, GUIDO.z); k.prop('malebolge:fucci', PYRE.x, PYRE.y, PYRE.z);
}
