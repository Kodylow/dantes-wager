import type { PropSet } from '../types.ts';
import * as low from './west-low.ts';
import * as deep from './west-deep.ts';
/** Set dressing models: ditches 6-10 and the brink of the well. */
export const west: PropSet = {
  'malebolge:procession': low.procession, 'malebolge:friar': low.friar, 'malebolge:staked': low.staked,
  'malebolge:serpents': low.serpents, 'malebolge:coil': low.coil, 'malebolge:phoenix': low.phoenix, 'malebolge:runners': low.runners, 'malebolge:darkness': low.darkness,
  'malebolge:fireflies': low.fireflies, 'malebolge:flame': low.flame, 'malebolge:horned-flame': low.horned,
  'malebolge:killing-floor': deep.killingFloor, 'malebolge:falchion': deep.falchion, 'malebolge:banner': deep.banner, 'malebolge:divided': deep.divided, 'malebolge:cask': deep.cask,
  'malebolge:sick': deep.sick, 'malebolge:adam': deep.adam, 'malebolge:coins': deep.coins, 'malebolge:false-gate': deep.gate, 'malebolge:plague': deep.plague,
  'malebolge:false-well': deep.falseWell, 'malebolge:true-well': deep.trueWell, 'malebolge:giant': deep.giant, 'malebolge:dusk': deep.dusk,
};
