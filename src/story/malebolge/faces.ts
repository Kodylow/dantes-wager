import type { V3 } from '../../sim/types.ts';
import { looks } from '../frame.ts';

/** A face among the ditches: whoever stands at `p` looks at `to`. The light is the grey day of the place, warmed, or a flame's. */
export const IRON = { colour: 0xffd9b0, power: 14 }, FLAME = { colour: 0xffa050, power: 22 };
export const at = (who: 'dante' | 'virgil', p: V3, to: V3, side: number, dur: number, o: Parameters<typeof looks>[6] = IRON) => looks(who, p, Math.atan2(p.x - to.x, p.z - to.z), to, side, dur, { ...IRON, ...o });
