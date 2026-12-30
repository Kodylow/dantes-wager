import type {} from '../types.ts';
import { at, Kit, level, zone } from '../../../levels/kit.ts';

/** Proving ground for the Minotaur, and the reference for placing one. "On the border of the broken chasm" (12.11): the player comes from +Z, the passage is at -Z. */
const k = new Kit();
k.slab(0, 0, 0, 31, 31, 3); k.slab(0, 0, 20, 7, 10, 3); // the edge of the mountain, and the way in
// The bowl: broken cliff at least 5 m high, never quite square. Inner faces stand on the arena's edge.
for (const [x, z, w, d, t, y] of [
  [-16.6, -10.5, 3.4, 10, 7.5, 0.05], [-17, -1, 3.4, 11, 9, 0], [-16.6, 10, 3.4, 12, 6.5, -0.04], [16.7, -10, 3.4, 11, 9.5, -0.04], [17, 1, 3.4, 12, 7, 0], [16.6, 11, 3.4, 10, 8.5, 0.05],
  [-9.6, 16.6, 12.6, 3.2, 7, 0.03], [9.6, 16.6, 12.6, 3.2, 8, -0.03], [-9.1, -16.6, 13, 3.4, 8.5, -0.03], [9.1, -16.6, 13, 3.4, 6.5, 0.03],
]) k.slab(x, t, z, w, d, t + 3, { yaw: y, skin: 'none' });
k.slab(0, 0, -18.4, 5.4, 6, 3); // the sill of the passage
// "That discharge of stones" (12.28-29).
[[0.4, -1.1, -23.4], [-0.6, -2.3, -26.4], [0.5, -3.6, -29.6], [-0.2, -5, -33]].forEach(([x, y, z], i) => k.slab(x, y, z, 6 - i * 0.3, 3.6, 2, { yaw: (i % 2 ? -1 : 1) * 0.12 }));
k.slab(0, -6, -39, 14, 9, 2);
k.go('run', 0, 0, 21); k.go('run', 0, 0, -18.5); k.go('run', 0, -6, -38.5);

export default level(k, {
  id: 'arena-minotaur', title: 'The Minotaur', canto: 'Canto 12', spawn: at(0, 0, 23), yaw: 0,
  mood: { sky: 0x35110d, fog: 0x3a1610, fogDensity: 0.011, key: 0xffc49a, keyDir: { x: -0.78, y: 0.55, z: 0.42 }, ambient: 0x5e5164, accent: 0x3a1a12, weather: 'ash', sun: 4.2 },
  guardians: [{
    kind: 'minotaur', id: 'minotaur', wake: 'enter', p: at(0, 0, -9.5), yaw: Math.PI, arena: zone(0, 2, 0, 30, 6, 30),
    bars: [{ p: at(-14.4, 0, 1.5), yaw: Math.PI / 2, w: 5, h: 4, d: 0.8 }, { p: at(14.4, 0, -1.5), yaw: -Math.PI / 2, w: 5, h: 4, d: 0.8 }, { p: at(0, 0, -15), yaw: 0, w: 5.2, h: 4.4, d: 1.5 }],
    passage: zone(0, 1.5, -18, 5, 4, 3.4),
  }],
  triggers: [
    { id: 'enter', zone: zone(0, 1.5, 14, 7, 4, 4), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Get past the bull that guards the passage' }] },
    { id: 'down', after: 'minotaur.won', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Go down over the fallen stones' }] },
    { id: 'exit', after: 'minotaur.won', zone: zone(0, -5, -38.5, 12, 4, 5), actions: [{ do: 'next', level: 'violence' }] },
  ],
});
