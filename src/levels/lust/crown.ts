import { at, zone } from '../kit.ts';
import type { Plan } from './plan.ts';
/** Floors of the crown, as [id, x, top, z, width, depth, thickness] from the axis: a stump to climb from, two floors that the storm has torn loose, and a perch over all of it. */
export const FLOORS: [string, number, number, number, number, number, number][] = [['stump', 9.8, 6.6, 3.6, 4, 4, 3.4], ['float1', 8.8, 9.6, 9, 7.4, 6.6, 1.3], ['float2', 9.2, 14.5, -8.6, 7, 7.4, 1.5], ['float3', -7, 17.2, 9.2, 5.4, 5, 1.3]];
/** Where the storm comes up through the floor: x, z, half its width, seconds of its beat. */
export const RISES: [string, number, number, number, number][] = [['rise1', -1.4, 6, 2.5, 0], ['rise2', 3.6, -5.6, 2.3, 3]];
/** Triggers laid by `make` wait for `id`. */
export function after(p: Plan, id: string, make: () => void) { const n = p.triggers.length; make(); for (const t of p.triggers.slice(n)) t.after = id; }
/** The fight on the crown. The storm belongs to those it carries: they ride round him and dive; two go together; and a giant too heavy for it throws the rest. */
export function crown(p: Plan, X: number, Z: number) {
  const { k, enemies, triggers, winds } = p, foe = (id: string, group: string, x: number, z: number, o: object = {}) => enemies.push({ id, kind: 'umbra', p: at(X + x, 4, Z + z), yaw: -1, group, dormant: true, ...o }), carried = { breed: 'carried', rank: 'common' };
  for (const [id, x, y, z, w, d, h] of FLOORS) k.slab(X + x, y, Z + z, w, d, h, { id, ...id === 'stump' && { skin: 'masonry' } });
  for (const [id, x, z, r, phase] of RISES) winds.push({ id, off: true, zone: zone(X + x, 8.5, Z + z, r * 2, 9, r * 2), dir: at(0, 1, 0), strength: 27, period: 6, on: 2.6, phase });
  foe('crown1', 'crown', -2, 3); for (let i = 1; i < 4; i++) foe(`carried${i}`, 'crown', i * 2 - 4, 0, carried);
  for (const i of [1, 2]) foe(`clasped${i}`, 'pair', i * 2 - 3, 2, { breed: 'clasped', pair: 'two', nests: [FLOORS[2]!, FLOORS[1]!].map(f => at(X + f[1], f[2], Z + f[3])) }); for (const i of [4, 5, 6]) foe(`carried${i}`, 'pair', i * 2 - 10, -1, carried);
  enemies.push({ id: 'brute', kind: 'brute', p: at(X - 3, 4, Z + 2), yaw: -0.8, group: 'brute', dormant: true, breed: 'hurler' }); for (const i of [7, 8, 9]) foe(`carried${i}`, 'thrown', i * 2 - 16, -1, carried);
  p.strikes.push({ id: 'sky', every: 5.4, warn: 1.2, radius: 2.4, damage: 16, all: true, zone: zone(X, 6, Z, 26, 8, 26) });
  triggers.push(
    { id: 'pair-in', cleared: 'crown', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'pair' }, { do: 'switch', id: 'rise2', on: true }] },
    { id: 'brute-in', cleared: 'pair', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'brute' }, { do: 'spawn', group: 'thrown' }, { do: 'strikes', id: 'sky', on: true }, { do: 'hint', text: 'He throws them. Throw them back. The lightning strikes him too' }] },
    { id: 'none-to-throw', cleared: 'thrown', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: 'He has none left to throw. Finish him' }] },
    { id: 'brute-out', cleared: 'brute', after: 'none-to-throw', actions: [{ do: 'strikes', id: 'sky', on: false }, { do: 'switch', id: 'rise1', on: false }, { do: 'switch', id: 'rise2', on: false }, { do: 'switch', id: 'mouth', on: true }, { do: 'switch', id: 'rungs4', on: true }, { do: 'hint', text: 'Stone has risen beside the keep. Climb' }, { do: 'checkpoint' }, { do: 'heal' }] });
}
