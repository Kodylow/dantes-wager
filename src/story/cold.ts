import type { V3 } from '../sim/types.ts';
import { looks } from './frame.ts';

/** A face at the bottom of Hell, for Cocytus and Dis: whoever stands at `p` looks at `to`, and what light there is comes back off the ice. */
export const ICE = { colour: 0xcdd8ff, power: 14 };
export const at = (who: 'dante' | 'virgil', p: V3, to: V3, side: number, dur: number, o: Parameters<typeof looks>[6] = {}) => looks(who, p, Math.atan2(p.x - to.x, p.z - to.z), to, side, dur, { ...ICE, ...o });
