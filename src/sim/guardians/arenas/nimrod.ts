import { at, Kit, level, zone } from '../../../levels/kit.ts';
import { v } from '../../math.ts';
import type { EnemyKind, EnemySpawn } from '../../types.ts';
import type {} from '../types.ts';
/** Proving ground for Nimrod, on the lines of his court in Cocytus: a broken bank, then the margin of the well, and behind him the dark. He brings the floor of the court himself. */
const k = new Kit(), foes: EnemySpawn[] = [], foe = (id: string, x: number, z: number, group: string, kind: EnemyKind = 'umbra') => foes.push({ id, kind, p: at(x, 0, z), yaw: 0, group, dormant: true });
k.slab(0, 0, 60, 60, 26, 30); // the bank he comes in by
for (const s of [-1, 1]) { k.slab(s * 34, 14, 61, 8, 26, 50, { skin: 'none' }); k.slab(s * 31, 1.5, 36, 2, 24, 6, { skin: 'masonry' }); k.slab(s * 7.5, 5, 48.5, 4, 2.4, 5, { skin: 'masonry' }); }
k.slab(0, 16, 77, 76, 8, 50, { skin: 'none' });
for (const [x, z] of [[-13, 33.5], [12, 31.5]]) k.slab(x, 4.2, z, 3, 2, 4.2, { skin: 'masonry' }); // stumps of wall: the only shelter from the horn
for (let i = 0; i < 8; i++) foe(`h${i}`, -17.5 + i * 5, 50.4 + (i % 2) * 2, 'gang');
for (let i = 0; i < 6; i++) foe(`r${i}`, -12.5 + i * 5, 50.4 + (i % 2) * 2, 'gang2');
for (let i = 0; i < 10; i++) foe(`t${i}`, -22 + i * 5, 58, 'nimrod-people'); // they wait for the tower
k.go('run', 0, 0, 52); k.go('run', 0, 0, 48); k.go('run', 0, 0, 49, 3); k.go('run', 0, 0, 66, 3);
export default level(k, {
  id: 'arena-nimrod', title: 'Nimrod', canto: 'Canto XXXI', killY: -40, spawn: at(0, 0, 66), yaw: 0,
  mood: { sky: 0x0a0c10, fog: 0x1c1b1c, fogDensity: 0.0085, key: 0xb9cbe6, keyDir: v(-0.45, 0.62, 0.64), ambient: 0x39404e, accent: 0xff7a2a, weather: 'ash' }, enemies: foes,
  guardians: [{ kind: 'nimrod', id: 'nimrod', wake: 'margin', p: at(0, 0, 0), yaw: 0 }],
  triggers: [
    { id: 'margin', zone: zone(0, 1, 45, 50, 6, 8), actions: [{ do: 'checkpoint' }] },
    { id: 'gang', after: 'nimrod.hunt', delay: 6, actions: [{ do: 'spawn', group: 'gang' }] },
    { id: 'first', after: 'nimrod.flayedL', actions: [{ do: 'heal' }, { do: 'checkpoint' }] }, { id: 'second', after: 'nimrod.flayedR', actions: [{ do: 'heal' }, { do: 'checkpoint' }] },
    { id: 'gang2', after: ['nimrod.flayedL', 'gang'], cleared: 'gang', delay: 3, actions: [{ do: 'spawn', group: 'gang2' }] },
    { id: 'tower', after: 'nimrod.babel', actions: [{ do: 'heal' }, { do: 'checkpoint' }] },
    { id: 'end', after: 'nimrod.won', delay: 4, actions: [{ do: 'next', level: 'end' }] },
  ],
});
