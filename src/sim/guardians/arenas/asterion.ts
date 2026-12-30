import { at, Kit, level, zone } from '../../../levels/kit.ts';
import { v } from '../../math.ts';
import type {} from '../types.ts';
import { A, PASSAGE } from '../asterion/plan.ts';
/** Proving ground for the remade Minotaur: a square shelf of the ruined slope, shut in by broken cliff. He brings the walls, the Labyrinth and the way down himself. */
const k = new Kit(), H = A.court.half;
k.slab(0, 0, 0, 2 * H + 6, 2 * H + 8, 4); k.slab(0, 0, 33, 9, 20, 4); // the shelf, and the way in
for (const s of [-1, 1]) { k.slab(s * (H + 3.6), 14, 0, 6, 2 * H + 14, 18, { skin: 'none' }); for (const [z, w] of [[1, 4.5], [-1, 5.5]]) k.slab(s * (w + (H + 1 - w) / 2 + 0.4), 13, z * (H + 2.4), H + 1.8 - w, 4, 17, { skin: 'none' }); k.slab(s * 6.5, 9, 33, 4, 20, 13, { skin: 'none' }); }
k.slab(PASSAGE.p.x, PASSAGE.p.y, PASSAGE.p.z, PASSAGE.w, PASSAGE.d, 5, { id: 'passage' }); k.slab(PASSAGE.p.x, PASSAGE.p.y, PASSAGE.p.z - 14, 5, 19, 5);
for (const s of [-1, 1]) k.slab(PASSAGE.p.x + s * 5, PASSAGE.p.y + 12, PASSAGE.p.z - 14, 5, 18, 17, { skin: 'none' });
/* and he does not run off the end of it */ k.slab(PASSAGE.p.x, PASSAGE.p.y + 12, PASSAGE.p.z - 24, 8, 1, 17, { skin: 'none' });
k.go('run', 0, 0, 38); k.go('run', 0, 0, 16); k.go('run', 0, 0, 15, 3); k.go('run', PASSAGE.p.x, PASSAGE.p.y, PASSAGE.p.z - 1.5, 3); k.go('run', PASSAGE.p.x, PASSAGE.p.y, PASSAGE.p.z - 21);
export default level(k, {
  id: 'arena-asterion', title: 'The Minotaur', canto: 'Canto XII', killY: -70, spawn: at(0, 0, 40), yaw: 0,
  mood: { sky: 0x2a0f0c, fog: 0x33150f, fogDensity: 0.0105, key: 0xffc49a, keyDir: v(-0.72, 0.58, 0.4), ambient: 0x51464f, accent: 0xb8231a, weather: 'ash', sun: 4 },
  guardians: [{ kind: 'asterion', id: 'asterion', wake: 'slope', p: at(0, 0, 0), yaw: 0 }],
  triggers: [
    { id: 'slope', zone: zone(0, 1, 15.5, 12, 6, 5), actions: [{ do: 'checkpoint' }] },
    ...['maze', 'horns', 'fists', 'slide'].map(p => ({ id: `cp-${p}`, after: `asterion.${p}`, actions: [{ do: 'heal' as const }, { do: 'checkpoint' as const }] })),
    { id: 'end', after: 'asterion.won', delay: 10, actions: [{ do: 'next', level: 'end' }] },
  ],
});
