import { at, Kit, level, zone } from '../../../levels/kit.ts';
import { rng, v } from '../../math.ts';
import type {} from '../types.ts';
/** Proving ground for Geryon, and the reference for placing one: a brink that juts into a round shaft 118 m deep, and a floor of rock.
 *  The spiral's empty air is `radius` + 14 m. The brink may reach into it only at the very top, no thicker than 5 m. */
const k = new Kit(), r = rng(17), R = 28, WALL = R + 14, FLOOR = -118;
k.slab(39, 0, 0, 20, 15, 5); // the brink, reaching to within a metre of him
k.slab(56, 0, 0, 16, 26, 14);
// The wall: courses of great blocks, each set in or out a little so that the eye has something to measure the fall by.
for (let y = 0; y < 5; y++) for (let i = 0; i < 14; i++) {
  const a = (i + (y % 2) / 2) / 14 * Math.PI * 2, d = WALL + 4.6 + r() * 3.2, top = 14 - y * 27 + r() * 5; if (y === 0 && Math.cos(a) > 0.85) continue;
  k.slab(Math.cos(a) * d, top, Math.sin(a) * d, 9, 22.5, 31, { yaw: -a + (r() - 0.5) * 0.16 });
}
k.slab(0, FLOOR, 0, 100, 100, 6);
k.go('run', 31, 0, 3.4); k.go('run', 31.4, FLOOR, -9, 2.5); k.go('run', 6, FLOOR, -26, 2);
export default level(k, {
  id: 'arena-geryon', title: 'Geryon', canto: '17', killY: FLOOR - 24, spawn: at(46, 0, 0), yaw: Math.PI / 2,
  mood: { sky: 0x07060b, fog: 0x120d14, fogDensity: 0.0135, key: 0xffd9b0, keyDir: v(-0.35, 0.86, 0.36), ambient: 0x4a5470, accent: 0x6e2b16, weather: 'none' },
  guardians: [{ kind: 'geryon', id: 'geryon', wake: 'brink', p: at(27.6, 0, 0), yaw: -Math.PI / 2, mount: zone(31, 1, 3.4, 5, 3, 5), centre: at(0, FLOOR, 0), radius: R, turns: 4.5, land: at(31.4, FLOOR, -9) }],
  triggers: [
    { id: 'brink', zone: zone(42, 1, 0, 6, 4, 14), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Go to the beast on the brink' }] },
    { id: 'end', after: 'geryon.won', zone: zone(6, FLOOR + 1, -26, 6, 5, 6), actions: [{ do: 'next', level: 'end' }] },
  ],
});
