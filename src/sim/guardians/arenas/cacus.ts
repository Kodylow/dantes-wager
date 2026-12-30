import { at, Kit, level, zone } from '../../../levels/kit.ts';
import { v } from '../../math.ts';
import type {} from '../types.ts';
import { A } from '../cacus/plan.ts';
/** Proving ground for Cacus: the bank Dante comes by, and the far one. The dike between the two ditches, and the cave under it, he brings himself. */
const k = new Kit(), L = A.road.long;
for (const s of [1, -1]) { k.slab(0, 0, s * (L + 11), 30, 22, 6); for (const x of [-1, 1]) k.slab(x * 11.5, 13, s * (L + 11), 7, 22, 16, { skin: 'none' }); k.slab(0, 14, s * (L + 23), 30, 3, 20, { skin: 'none' }); }
k.go('run', 0, 0, L + 12); k.go('run', 0, 0, L + 1); k.go('run', 0, 0, -L - 8);
export default level(k, {
  id: 'arena-cacus', title: 'Cacus', canto: 'Canto XXV', killY: -80, spawn: at(0, 0, L + 14), yaw: 0,
  mood: { sky: 0x04070e, fog: 0x0b1422, fogDensity: 0.0125, key: 0x8ea8d0, keyDir: v(-0.62, 0.55, 0.42), ambient: 0x26324a, accent: 0xff6a22, weather: 'ash', sun: 2.5 },
  guardians: [{ kind: 'cacus', id: 'cacus', wake: 'dike', p: at(0, 0, 0), yaw: 0 }],
  triggers: [
    { id: 'dike', zone: zone(0, 1, L - 20, 16, 6, 8), actions: [{ do: 'checkpoint' }] },
    ...['blade', 'cave', 'roof'].map(p => ({ id: `cp-${p}`, after: `cacus.${p}`, actions: [{ do: 'heal' as const }, { do: 'checkpoint' as const }] })),
    { id: 'end', after: 'cacus.won', delay: 3, actions: [{ do: 'next', level: 'end' }] },
  ],
});
