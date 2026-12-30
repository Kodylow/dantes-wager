import type { Build } from './parts.ts';
import { SETS, ditch } from './layout.ts';
import { GUIDO, PYRE } from '../../story/malebolge/ditches.ts';
import { KING, RIDGE, SICKBED, STUMPS } from '../../story/malebolge/moments.ts';
/** Stages used only by cutscenes, built far outside the level (see SETS in layout.ts). They draw nothing until their scene is on. */
export function dressSets(k: Build) {
  k.prop('malebolge:set-thieves', SETS.thieves.x, SETS.thieves.y, SETS.thieves.z);
  k.prop('malebolge:set-ulysses', SETS.sea.x, SETS.sea.y, SETS.sea.z);
  k.prop('malebolge:set-bertran', SETS.bertran.x, SETS.bertran.y, SETS.bertran.z);
  k.prop('malebolge:grafter', 0, 0, 0); k.prop('malebolge:guido-road', GUIDO.x, GUIDO.y, GUIDO.z); k.prop('malebolge:fucci', PYRE.x, PYRE.y, PYRE.z);
  k.prop('malebolge:jason', KING.x, ditch(1).floor, KING.z); k.prop('malebolge:cacus', RIDGE.x, RIDGE.y, RIDGE.z); k.prop('malebolge:mosca', STUMPS.x, STUMPS.y, STUMPS.z); k.prop('malebolge:biters', SICKBED.x, SICKBED.y, SICKBED.z);
}
