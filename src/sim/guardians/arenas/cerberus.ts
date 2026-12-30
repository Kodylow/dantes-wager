import type {} from '../types.ts';
import type { Level, Mood, V3 } from '../../types.ts';
import { at, Kit, level, zone } from '../../../levels/kit.ts';
/** Night rain and one hard pale light, low and from the side. */
const RAIN: Mood = { sky: 0x141b24, fog: 0x1a222c, fogDensity: 0.014, key: 0xf2f7ff, keyDir: at(-0.62, 0.66, 0.42), ambient: 0x5a6b7e, accent: 0x1c1816, weather: 'storm' };
/** A walled floor with ruins and mounds. `y` and size are free, so the tests can prove him at other heights and shapes. */
export function ruins(w: number, d: number, y: number, stones: [number, number, number, number][], earth: V3[], extra?: (k: Kit) => void): Level {
  const k = new Kit(); k.slab(0, y, 0, w, d, 2, { skin: 'rock' });
  for (const s of [-1, 1]) { k.slab(s * (w / 2 + 0.5), y + 9, 0, 1, d + 2, 9.5, { skin: 'masonry' }); k.slab(0, y + 9, s * (d / 2 + 0.5), w, 1, 9.5, { skin: 'masonry' }); }
  stones.forEach(([x, z, sx, sz], i) => k.slab(x, y + 3.4 + (i * 7 % 4) * 0.7, z, sx, sz, 6, { skin: 'masonry', yaw: i * 0.4 })); extra?.(k);
  k.go('run', 0, y, d / 2 - 5); k.go('run', 0, y, 0);
  return level(k, {
    id: 'arena-cerberus', title: 'Cerberus', canto: 'Canto VI', mood: RAIN, spawn: at(0, y, d / 2 - 2.5), yaw: 0, killY: y - 30,
    guardians: [{ kind: 'cerberus', id: 'cerberus', wake: 'enter-ruins', p: at(0, y, 0), yaw: Math.PI, arena: zone(0, y + 2, 0, w, 6, d), earth }],
    triggers: [
      { id: 'enter-ruins', zone: zone(0, y + 1.5, d / 2 - 5, w, 4, 4), actions: [{ do: 'checkpoint' }] },
      { id: 'after', after: 'cerberus.won', actions: [{ do: 'next', level: 'avarice' }] },
    ],
  });
}
/** Proving ground for Cerberus, and the reference for placing one. */
export default ruins(42, 42, 0, [[-10, 6, 2.6, 1.8], [10, 8, 1.8, 1.8], [-12, -8, 1.8, 2.8], [11, -7, 2.8, 1.6], [0, -14, 3, 1.6], [1, 13, 1.8, 1.8]], [at(-15, 0, 12), at(16, 0, 13), at(-17, 0, -2), at(17, 0, -1), at(-7, 0, -17), at(9, 0, -17)]);
