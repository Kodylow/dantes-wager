import { at, level } from './kit.ts';
import arena, { court } from './arena.ts';
/** The court of Dis with a crowd in it, and no pause: each band is followed by another before the last of them is down. Not part of the story order. Open it with ?level=slaughter. */
const k = court(), BANDS = 10;
for (let g = 0; g < BANDS; g++) {
  const n = 5 + Math.floor(g / 3), kinds = g % 3 === 2 ? ['umbra', 'hound', 'umbra', 'archer'] as const : ['umbra'] as const;
  for (let i = 0; i < n; i++) { const a = g * 1.9 + i / n * 6.283, r = g < 2 ? 5.5 + g * 3 : 12; k.enemy(`g${g}n${i}`, kinds[i % kinds.length], Math.sin(a) * r, 0, Math.max(-6, -Math.cos(a) * r), `g${g}`, g < 2 ? {} : { dormant: true }); }
}
k.enemy('big1', 'brute', 4, 0, -5.5, 'g4', { dormant: true }); k.enemy('captain', 'umbra', -5, 0, 10, 'g7', { dormant: true, rank: 'elite' }); k.enemy('big2', 'brute', -4, 0, -5.5, 'g9', { dormant: true });
k.go('fight', 0, 0, 1); k.go('fight', 0, 0, 0);
export default level(k, {
  id: 'slaughter', place: 'arena', title: 'The Court of Dis', canto: 'Cantos VIII–IX', spawn: at(0, 0, 10), yaw: 0, foes: 'common', mood: arena.mood,
  triggers: [
    { id: 'start', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Wade in' }, { do: 'hint', text: 'Hold {hand} beside a man to take him by the throat' }] },
    ...Array.from({ length: BANDS - 2 }, (_, i) => ({ id: `band${i + 2}`, cleared: `g${i}`, actions: [{ do: 'spawn' as const, group: `g${i + 2}` }] })),
    { id: 'eighth', cleared: `g${BANDS - 2}`, after: `band${BANDS - 2}`, actions: [] },
    { id: 'over', cleared: `g${BANDS - 1}`, after: 'eighth', delay: 4, actions: [{ do: 'next', level: 'slaughter' }] },
  ],
});
