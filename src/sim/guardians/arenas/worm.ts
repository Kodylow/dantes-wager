import { at, Kit, level, zone } from '../../../levels/kit.ts';
import { v } from '../../math.ts';
import type {} from '../types.ts';
/** Proving ground for Cerberus: a field in the rain, with a hill in the middle of it. It is all of it his. */
const k = new Kit();
k.slab(0, 0, 53, 7, 14, 3, { skin: 'earth' });
for (const s of [-1, 1]) k.slab(s * 5, 6, 53, 3, 14, 8, { skin: 'none', hidden: true }); k.slab(0, 6, 61, 14, 2, 8, { skin: 'none', hidden: true });
k.prop('gluttony:threshold', 0, 0, 0); k.go('run', 0, 0, 56); k.go('run', 0, 0, 48);
export default level(k, {
  id: 'arena-worm', title: 'Cerberus', canto: 'Canto VI', killY: -90, soar: true, spawn: at(0, 0, 58), yaw: 0,
  mood: { sky: 0x0a0c0d, fog: 0x1a1d1c, fogDensity: 0.0065, key: 0xb9c6cc, keyDir: v(-0.5, 0.62, 0.42), ambient: 0x39403f, accent: 0xc2452a, weather: 'storm', sun: 3.2 },
  guardians: [{ kind: 'worm', id: 'worm', wake: 'field', p: at(0, 0, 0), yaw: 0 }],
  triggers: [
    { id: 'field', zone: zone(0, 1, 42, 14, 6, 16), actions: [{ do: 'checkpoint' }] },
    ...['throat', 'chain', 'back'].map(p => ({ id: `cp-${p}`, after: `worm.${p}`, actions: [{ do: 'heal' as const }, { do: 'checkpoint' as const }] })),
    ...([['wakes', 'field', 1.2], ['eaten', 'throat', 2], ['earth', 'first', 0.4], ['quiet', 'sinks', 1.2]] as const).map(([id, after, delay]) => ({ id: `said-${id}`, after: `worm.${after}`, delay, actions: [{ do: 'talk' as const, id: `gluttony.worm-${id}` }] })),
    { id: 'end', after: 'worm.won', delay: 5, actions: [{ do: 'next', level: 'gluttony', at: 'beyond' }] },
  ],
});
