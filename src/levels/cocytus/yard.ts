import type { HordeSpec } from '../../sim/horde/horde.ts';
import type { EnemyKind, EnemySpawn, V3, Zone } from '../../sim/types.ts';
import { at, zone } from '../kit.ts';
import { LAKE as L, polar } from './plan.ts';

type Foe = (id: string, kind: EnemyKind, p: V3, yaw: number, group: string, o?: Partial<EnemySpawn>) => void;
const MANY = 150;
/** How many must fall before the lake is quiet. */ export const SHOAL_ENDS = 240;
/** The open yard of Caina, between the spire and the last wall. Its middle, and half its width and depth. */
export const YARD = { x: -18.5, z: -95.5, w: 17, d: 13 };
/** Where the lake is thin enough to break. */
export const THIN = [{ x: -30, z: -93, r: 12.5 }, { x: -18, z: -96, r: 13.5 }, { x: -6, z: -95, r: 12 }];
/** It holds along the way in, and along the way out through the gap in the wall. */
export const FIRM: Zone[] = [zone(-41, L + 0.5, -81, 10, 3, 9), zone(-8.5, L + 0.5, -81.5, 12, 3, 9)];
const x1 = { x: 1, z: 0 }, z1 = { x: 0, z: 1 };
/** Out of the water: they break the ice where they come up. */
const hole = (x: number, z: number, dx: number, dz: number, along = x1) => ({ from: at(x, L - 1.7, z), to: at(x + dx, L, z + dz), wide: 1.6, along });
export const SHOAL: HordeSpec = {
  group: 'mirror', start: 16, most: 50, grow: 1.6, climb: true, endless: true, closed: true, after: 'mirror', until: 'numb', ebb: 'mirrored', within: { x: YARD.w, z: YARD.d, c: { x: YARD.x, z: YARD.z } },
  beats: [{ at: 45, group: 'mirror-great' }, { at: 110, group: 'mirror-greats', after: 'mirror-great' }, { at: 165, group: 'mirror-last', after: 'mirror-greats' }],
  mouths: [hole(-31, -98, 2.2, 1.2), hole(-12, -101, -1.6, 2.2), hole(-5, -92, -2.4, 0.6, z1), hole(-22, -104, 0.6, 2.4),
    { from: at(-24, L + 9, -112), to: at(-22, L, -105.5), wide: 3.5, along: x1 }, { from: at(3.5, L + 9, -97), to: at(-3, L, -97), wide: 3, along: z1 }],
};
/** "Two so close together the hair upon their heads was intertwined" (32.41-42), and a hundred more. */
export function risen(foe: Foe) {
  for (let i = 0; i < MANY; i++) { const p = polar(160 + (i % 9) * 2.2, 90 + (i % 5) * 3, L); foe(`m${i}`, 'umbra', p, 0, 'mirror', { dormant: true, rank: 'common' }); }
  foe('great1', 'brute', at(-15, L, -101), 0, 'mirror-great', { dormant: true, ebbs: true }); foe('great2', 'brute', at(-28, L, -98), 0, 'mirror-greats', { dormant: true, ebbs: true }); foe('great3', 'brute', at(-7, L, -97), 0, 'mirror-last', { dormant: true, ebbs: true });
}
