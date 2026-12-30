import { ASHEN, at, Kit, level, zone } from '../../../levels/kit.ts';
/** Proving ground for Lucifer at full size, on the measures of the Dis level. He brings the lake himself: floes, court, arm and brow. */
const k = new Kit();
k.slab(0, 0, 333, 84, 30, 20, { skin: 'ice' }); // the shore Dante comes in by
for (const s of [-1, 1]) k.slab(s * 46, 14, 222, 8, 252, 40, { skin: 'ice', hidden: true });
k.slab(0, 14, 352, 100, 8, 40, { skin: 'ice', hidden: true }); k.slab(0, 14, 95, 100, 10, 40, { skin: 'ice', hidden: true });
// He begins far out on the ice, three gales from the court.
k.slab(0, 0, 255, 12, 17, 3, { skin: 'ice', hidden: true }); // the ice that bears him before the lake breaks
k.slab(34, -90, 60, 6, 1, 6, { skin: 'ice', hidden: true }); // where he stands when he has turned round and come out
k.go('run', 0, 0, 260.5); k.go('run', 0, 0, 258); k.go('run', 34, -90, 60, 3); // the way out is through him
export default level(k, {
  id: 'arena-emperor', title: 'Lucifer', canto: 'Canto XXXIV', mood: { ...ASHEN, key: 0xb8d4ff, ambient: 0x2a3444, accent: 0x223344 }, spawn: at(0, 0, 262), yaw: 0, killY: -160,
  guardians: [{ kind: 'emperor', id: 'emperor', wake: 'mill', p: at(0, 0, 0), yaw: 0 }],
  triggers: [
    { id: 'mill', zone: zone(0, 1, 254, 84, 8, 10), actions: [{ do: 'checkpoint' }] },
    ...['eyes', 'healed', 'beast', 'wound', 'descent', 'sphere', 'rise'].map(p => ({ id: `cp-${p}`, after: `emperor.${p}`, actions: [{ do: 'heal' as const }, { do: 'checkpoint' as const }] })),
    { id: 'unarmed', after: 'emperor.disarmed', actions: [{ do: 'verb', verb: 'attack', on: false }] },
    { id: 'end', after: 'emperor.won', delay: 5, actions: [{ do: 'next', level: 'end' }] },
  ],
});
