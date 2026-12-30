import { at, Kit, level, zone } from '../../../levels/kit.ts';
import { v } from '../../math.ts';
import type {} from '../types.ts';
import { M } from '../minos/plan.ts';
/** Proving ground for Minos: the porch of his hall. He brings the hall himself, floor and pillars, and takes it away again. */
const k = new Kit();
k.slab(0, 0, 88, 30, 20, 6, { skin: 'masonry' });
for (const s of [-1, 1]) { k.slab(s * (M.wall + 3), 44, 48, 6, 66, 50, { skin: 'none', hidden: true }); k.slab(s * 17, 12, 90, 4, 18, 14, { skin: 'none', hidden: true }); }
k.slab(0, 12, 100, 40, 4, 14, { skin: 'none', hidden: true });
k.go('run', 0, 0, 90); k.go('run', 0, 0, 83); k.go('run', 0, 0, 88, 5);
export default level(k, {
  id: 'arena-minos', title: 'Minos', canto: 'Canto V', killY: -90, spawn: at(0, 0, 93), yaw: 0, soar: true,
  mood: { sky: 0x0a0d14, fog: 0x141a24, fogDensity: 0.0075, key: 0xcfdcff, keyDir: v(-0.5, 0.72, 0.42), ambient: 0x3d4657, accent: 0xff8a3a, weather: 'ash', sun: 4.4 },
  guardians: [{ kind: 'minos', id: 'minos', wake: 'hall', p: at(0, 0, 0), yaw: 0 }],
  triggers: [
    { id: 'hall', zone: zone(0, 1, 82, 40, 6, 8), actions: [{ do: 'checkpoint' }] },
    ...['judge', 'grade3', 'grade6', 'coils', 'duel'].map(p => ({ id: `cp-${p}`, after: `minos.${p}`, actions: [{ do: 'heal' as const }, { do: 'checkpoint' as const }] })),
    { id: 'end', after: 'minos.won', delay: 4, actions: [{ do: 'next', level: 'end' }] },
  ],
});
