import { at, Kit, level, zone } from '../../../levels/kit.ts';
import { v } from '../../math.ts';
import type {} from '../types.ts';
/** Proving ground for Charon: the end of the jetty on this shore of Acheron. He brings his ship himself. */
const k = new Kit();
k.slab(0, 0, 33, 7, 18, 3, { skin: 'planks' });
for (const s of [-1, 1]) k.slab(s * 5, 6, 33, 3, 18, 8, { skin: 'none', hidden: true }); k.slab(0, 6, 43, 14, 2, 8, { skin: 'none', hidden: true });
k.go('run', 0, 0, 36); k.go('run', 0, 0, 27);
export default level(k, {
  id: 'arena-charon', title: 'Charon', canto: 'Canto III', killY: -60, spawn: at(0, 0, 38), yaw: 0, soar: true,
  mood: { sky: 0x0b0d12, fog: 0x191c24, fogDensity: 0.009, key: 0xc3cee0, keyDir: v(0.55, 0.6, 0.45), ambient: 0x3a4150, accent: 0xff5a24, weather: 'ash', sun: 3.6 },
  guardians: [{ kind: 'charon', id: 'charon', wake: 'aboard', p: at(0, 0, 0), yaw: 0 }],
  triggers: [
    { id: 'aboard', zone: zone(0, 1, 27, 8, 6, 6), actions: [{ do: 'checkpoint' }] },
    ...['hull', 'halves', 'keel'].map(p => ({ id: `cp-${p}`, after: `charon.${p}`, actions: [{ do: 'heal' as const }, { do: 'checkpoint' as const }] })),
    { id: 'said-cry', after: 'aboard', delay: 2.6, actions: [{ do: 'talk', id: 'gate.fight-cry' }] }, { id: 'said-vessel', after: 'charon.hull', delay: 1.5, actions: [{ do: 'talk', id: 'gate.fight-vessel' }] },
    ...['word', 'quake', 'sleep'].map(p => ({ id: `said-${p}`, after: `charon.${p}`, actions: [{ do: 'talk' as const, id: `gate.fight-${p}` }] })),
    { id: 'end', after: 'charon.won', delay: 4, actions: [{ do: 'next', level: 'end' }] },
  ],
});
