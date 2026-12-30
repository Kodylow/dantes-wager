import { at, Kit, level, zone } from '../../../levels/kit.ts';
import { v } from '../../math.ts';
import type { Level } from '../../types.ts';
import type { CacusSpec } from '../types.ts';
import { A } from '../cacus/plan.ts';
/** Not in the lists: Cacus as a level has him, for the tests and for looking at him there. Another place and heading, a deep ditch on either side that is the level's, a tower at the edge of the road, and Dante set down on the dike itself. */
export function dike(yaw: 1 | -1): Level {
  const k = new Kit(), p = at(-292, -28, -306), t = yaw * Math.PI / 2, L = A.road.long, W = (x: number, y: number, z: number) => at(p.x + z * yaw, p.y + y, p.z - x * yaw), slab = (x: number, top: number, z: number, sx: number, deep: number, sz: number) => { const c = W(x, top, z); k.slab(c.x, c.y, c.z, sz, sx, deep); }, go = (x: number, z: number) => { const c = W(x, 0, z); k.go('run', c.x, c.y, c.z); };
  for (const s of [1, -1]) { slab(0, 0, s * (L + 11), 30, 22, 20); slab(s * 24.8, -20, 0, 30.4, 5, 170); slab(s * 41, 3, 0, 2, 25, 170); }
  slab(8.5, 5, -27, 3, 27, 4); go(0, 14); go(0, -L - 8);
  const s = W(0, 0, 16), w = W(0, 1, 16);
  const spec: CacusSpec = { kind: 'cacus', id: 'cacus', wake: 'dike', p, yaw: t, ditch: { deep: 20, wide: 40 }, beside: [{ side: 1, z0: -29, z1: -25, top: 5 }] };
  return level(k, {
    id: 'arena-cacus-dike', title: 'Cacus', canto: 'Canto XXV', killY: -110, spawn: s, yaw: t,
    mood: { sky: 0x0a0c12, fog: 0x141a24, fogDensity: 0.009, key: 0x9fb0cc, keyDir: v(0.4, 0.7, 0.3), ambient: 0x303848, accent: 0xff6a22, weather: 'ash', sun: 2.2 },
    guardians: [spec],
    triggers: [
      { id: 'dike', zone: zone(w.x, w.y, w.z, 12, 6, 12), actions: [{ do: 'checkpoint' }] },
      ...['blade', 'cave', 'roof'].map(q => ({ id: `cp-${q}`, after: `cacus.${q}`, actions: [{ do: 'heal' as const }, { do: 'checkpoint' as const }] })),
      { id: 'end', after: 'cacus.won', delay: 16, actions: [{ do: 'next', level: 'end' }] },
    ],
  });
}
