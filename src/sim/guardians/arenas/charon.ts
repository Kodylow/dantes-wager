import { at, Kit, level } from '../../../levels/kit.ts';
import { v } from '../../math.ts';
import type {} from '../types.ts';
/** Charon, in mid-river: the last part of the Gate. Dante has answered him from the after castle, and is on the planks of the same ship when he turns on him. */
const k = new Kit();
k.go('run', 0, 0, 14);
export default level(k, {
  id: 'arena-charon', title: 'Charon', canto: 'Canto III', killY: -60, spawn: at(0, 0.05, 19), yaw: 0, soar: true,
  mood: { sky: 0x0b0d12, fog: 0x191c24, fogDensity: 0.009, mist: 0.3, key: 0xc3cee0, keyDir: v(0.55, 0.6, 0.45), ambient: 0x3a4150, accent: 0xff5a24, weather: 'ash', sun: 3.6 },
  guardians: [{ kind: 'charon', id: 'charon', wake: 'aboard', p: at(0, 0, 0), yaw: 0, aboard: true }],
  triggers: [
    { id: 'aboard', actions: [{ do: 'checkpoint' }] },
    ...['hull', 'halves', 'keel'].map(p => ({ id: `cp-${p}`, after: `charon.${p}`, actions: [{ do: 'heal' as const }, { do: 'checkpoint' as const }] })),
    { id: 'said-cry', after: 'aboard', delay: 2.6, actions: [{ do: 'talk', id: 'gate.fight-cry' }] }, { id: 'said-vessel', after: 'charon.hull', delay: 1.5, actions: [{ do: 'talk', id: 'gate.fight-vessel' }] },
    ...['word', 'quake', 'sleep'].map(p => ({ id: `said-${p}`, after: `charon.${p}`, actions: [{ do: 'talk' as const, id: `gate.fight-${p}` }] })),
    { id: 'end', after: 'charon.won', delay: 4, actions: [{ do: 'next', level: 'limbo' }] },
  ],
});
