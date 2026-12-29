import { ASHEN, at, Kit, level, zone } from '../../../levels/kit.ts';
/** Proving ground for Lucifer's rules. The boxes stand in for the body that the Dis level builds. */
const k = new Kit();
k.slab(0, 0, 0, 30, 60, 2, { skin: 'ice' });
for (const [x, z] of [[0, 14], [4, 4], [-3, -6], [2, -16]]) { k.slab(x, 2.4, z, 3, 1.4, 2.4, { skin: 'ice' }); k.go('run', x + 2.6, 0, z + 1); k.go('run', x, 0, z + 1.8); }
k.go('run', 0, 0, -28);
k.slab(0, 30, -36, 12, 8, 60, { climb: true, skin: 'flesh' });
// The second place: the same wall, upside down.
k.slab(200, 6, -36, 12, 8, 40, { climb: true, skin: 'flesh' }); k.go('run', 200, 6, -37);
export default level(k, {
  id: 'arena-lucifer', title: 'Lucifer', canto: 'Canto XXXIV', mood: { ...ASHEN, key: 0xb8d4ff, ambient: 0x2a3444, accent: 0x223344 }, spawn: at(0, 0, 26), yaw: 0, killY: -50, ire: false,
  guardians: [{ kind: 'lucifer', id: 'lucifer', clock: { still: 5, opening: 2, wind: 2.5 },
    gusts: [{ zone: zone(0, 4, -4, 30, 12, 50), dir: at(0, 0, 1), strength: 11 }, { zone: zone(0, -12, -31, 14, 22, 4), dir: at(1, 0, 0), strength: 11 }],
    turn: { zone: zone(0, -21, -31.6, 12, 4, 2), to: at(200, -18, -31.58), yaw: 0 }, end: zone(200, 7, -37, 12, 4, 6) }],
  triggers: [{ id: 'cp-hold', zone: zone(0, 0, -28, 30, 4, 4), actions: [{ do: 'checkpoint' }] }, { id: 'out', after: 'lucifer.won', actions: [{ do: 'next', level: 'end' }] }],
});
