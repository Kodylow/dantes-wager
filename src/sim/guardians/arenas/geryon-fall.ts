import { at, Kit, level, zone } from '../../../levels/kit.ts';
import { v } from '../../math.ts';
/** The great cliff between the seventh circle and the eighth (Inferno 16.106 to 17.136). He brings the shaft himself; the level is only the hour of the day and what is remembered. */
const k = new Kit(); k.slab(0, 0, 66, 60, 26, 6, { hidden: true });
for (const s of [-1, 1]) k.slab(s * 22, 12, 54, 6, 50, 16, { hidden: true }); k.slab(0, 12, 82, 60, 6, 16, { hidden: true });
k.go('run', 0, 0, 62); k.go('run', 6, 0, 46); k.go('run', 7.5, 0, 9, 3); // the way on is through him
export default level(k, {
  id: 'arena-geryon', title: 'Geryon', canto: 'Canto XVII', killY: -400, spawn: at(2, 0, 64), yaw: 0,
  mood: { sky: 0x07080c, fog: 0x1a1214, fogDensity: 0.0075, key: 0xbcd0f0, keyDir: v(-0.32, 0.86, 0.4), ambient: 0x3a3e52, accent: 0xff5a22, weather: 'none', mist: 0 },
  guardians: [{ kind: 'geryon-fall', id: 'geryon', wake: 'brink', p: at(0, 0, 0), yaw: 0 }],
  triggers: [
    { id: 'brink', zone: zone(0, 1, 62, 50, 6, 16), actions: [{ do: 'checkpoint' }] },
    ...['hang', 'fall', 'blind', 'walls', 'neck'].map(p => ({ id: `cp-${p}`, after: `geryon.${p}`, actions: [{ do: 'heal' as const }, { do: 'checkpoint' as const }] })),
    { id: 'end', after: 'geryon.won', delay: 3.5, actions: [{ do: 'next', level: 'end' }] },
  ],
});
