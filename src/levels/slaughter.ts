import { at, level, zone } from './kit.ts';
import arena, { court } from './arena.ts';
/** The court of Dis with a horde in it. They stand before him when it opens, and come over the walls as fast as he can kill them, until the walls are empty. Not part of the story order. Open it with ?level=slaughter. */
const k = court(), MANY = 360, FIRST = 32;
for (let i = 0; i < MANY; i++) {
  // The first of them stand in ranks, a horde and not a line; the rest wait beyond the walls.
  const row = Math.floor(i / 9), n = i % 9 - 4, first = i < FIRST, x = first ? n * 1.25 + (row % 2) * 0.6 : 0, z = first ? 2.2 - row * 1.5 - Math.abs(n) * 0.25 : -3;
  k.enemy(`h${i}`, 'umbra', x, 0, z, 'horde', { dormant: true });
}
k.enemy('big1', 'brute', 0, 0, -5.6, 'first-giant', { dormant: true }); k.enemy('captain', 'umbra', -9, 0, 1, 'captain', { dormant: true, rank: 'elite' });
k.enemy('big2', 'brute', -9, 0, -8, 'giants', { dormant: true }); k.enemy('big3', 'brute', 10, 0, -8, 'giants', { dormant: true });
k.go('fight', 0, 0, 1); k.go('fight', 0, 0, 0); k.go('interact', 0, 0, 0);
const z1 = { x: 0, z: 1 }, x1 = { x: 1, z: 0 };
export default level(k, {
  id: 'slaughter', place: 'arena', title: 'The Slaughter', canto: 'Cantos VIII–IX', spawn: at(0, 0, 8.5), yaw: 0, foes: 'common', mood: arena.mood,
  rivals: { first: 14, back: 24, most: 4 },
  horde: { group: 'horde', start: FIRST, most: 64, grow: 0.8, beats: [{ at: 40, group: 'first-giant' }, { at: 90, group: 'captain' }, { at: 150, group: 'giants' }], mouths: [
    { from: at(15, 5, -6.5), to: at(10.5, 0, -5.5), wide: 5, along: z1 }, { from: at(-14.8, 8.5, 1), to: at(-11.2, 0, 1), wide: 5, along: z1 },
    { from: at(9.8, 8.5, -14.8), to: at(9.6, 0, -10.2), wide: 1.8, along: x1 }, { from: at(-8.6, 8.5, -14.8), to: at(-8.6, 0, -10), wide: 1.2, along: x1 }, { from: at(14.8, 8.5, 8), to: at(11.4, 0, 8), wide: 2, along: z1 },
  ] },
  triggers: [
    { id: 'start', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Wade in' }, { do: 'hint', text: 'Hold {hand} beside a man to take him by the throat' }] },
    { id: 'again', zone: zone(0, 1, 0, 20, 4, 20), cleared: 'horde', interact: 'Fight again', actions: [{ do: 'next', level: 'slaughter' }] },
  ],
});
