import { at, Kit, level, zone } from './kit.ts';
/**
 * The court inside the walls of Dis (cantos 8 and 9): one fight in one place, built to the final standard before anything spreads to the levels.
 * Not part of the story order. Open it with ?level=arena. The place is drawn by src/render/arena; these boxes are what the feet and shoulders meet.
 * Fighting floor: 29 by 29 m, flat, at y 0. North (-Z) a dais, 1.2 m, where the chained queen sits. East the wall has fallen and cold light comes in.
 */
const H = 14.5;
/** The boxes of the place, for any level that is fought in it. */
export function court() {
  const k = new Kit();
  k.slab(0, 0, 0, 44, 44, 4, { skin: 'masonry', id: 'floor' });
  // Walls stand 8.5 m and cannot be climbed.
  k.slab(-H - 2, 8.5, 0, 4, 2 * H + 8, 8.5, { skin: 'masonry', id: 'west' }); k.slab(0, 8.5, -H - 2, 2 * H + 8, 4, 8.5, { skin: 'masonry', id: 'north' });
  k.slab(-9, 8.5, H + 1.3, 11, 2.6, 8.5, { skin: 'masonry', id: 'south-w' }); k.slab(9, 8.5, H + 1.3, 11, 2.6, 8.5, { skin: 'masonry', id: 'south-e' }); k.slab(0, 8.5, H + 1.3, 7, 1.4, 8.5, { skin: 'iron', id: 'gate' });
  k.slab(H + 2, 8.5, 8, 4, 13, 8.5, { skin: 'masonry', id: 'east' }); k.slab(H + 3.6, 5, -6.5, 5, 16, 5, { skin: 'rock', id: 'breach' });
  // The dais, its steps, and the seat.
  k.slab(0, 1.2, -11.75, 12, 5.5, 1.2, { skin: 'masonry', id: 'dais' }); k.slab(0, 0.4, -7.5, 7, 0.6, 0.9, { skin: 'masonry' }); k.slab(0, 0.8, -8.4, 7, 1.2, 1.3, { skin: 'masonry' });
  k.slab(0, 1.9, -12, 7.2, 5, 0.7, { skin: 'marble', id: 'drapery' }); k.slab(0, 9, -12.4, 3.8, 3.2, 7.1, { skin: 'marble', id: 'queen' });
  // Four bowls of fire, and the foot of the tower that breaks into the north-west corner.
  for (const [x, y, z] of [[-4.9, 1.2, -9.9], [4.9, 1.2, -9.9], [-12.6, 0, 9.5], [11.6, 0, 12.2]]) k.slab(x, y + 1.3, z, 1.15, 1.15, 1.3, { skin: 'iron' });
  k.slab(-13.6, 8.5, -13.6, 5, 2.2, 8.5, { skin: 'masonry', yaw: Math.PI / 4, id: 'tower' });
  // Things to put between yourself and a blade: two standing stumps, a fallen drum to vault.
  k.slab(-8.5, 3.6, -3, 1.7, 1.7, 3.6, { skin: 'masonry', id: 'stump-w' }); k.slab(8.8, 2.3, 5.5, 1.7, 1.7, 2.3, { skin: 'masonry', id: 'stump-e' }); k.slab(-7.4, 1, 6.6, 4.2, 1.3, 1, { skin: 'masonry', yaw: 0.5, id: 'drum' });
  return k;
}
const k = court();
k.go('fight', 0, 0, 1); k.go('fight', 0, 0, 0); k.go('fight', 0, 0, 1); k.go('interact', 0, 0.8, -8.4);
k.enemy('u1', 'umbra', -4, 0, -3.5, 'first'); k.enemy('u2', 'umbra', 0, 0, -5, 'first'); k.enemy('u3', 'umbra', 4.5, 0, -3, 'first');
k.enemy('v1', 'umbra', -10, 0, 0, 'second', { dormant: true }); k.enemy('v2', 'umbra', 10, 0, -2, 'second', { dormant: true }); k.enemy('v3', 'archer', 2.6, 0.8, -8.4, 'second', { dormant: true });
k.enemy('w1', 'brute', 0, 0, -6, 'third', { dormant: true }); k.enemy('w2', 'umbra', -6, 0, -5, 'third', { dormant: true });

export default level(k, {
  id: 'arena', place: 'arena', title: 'The Court of Dis', canto: 'Cantos VIII–IX', spawn: at(0, 0, 11), yaw: 0,
  mood: { sky: 0x0b0e16, fog: 0x1a1c26, fogDensity: 0.016, key: 0xb9cdf0, keyDir: at(0.78, 0.62, -0.12), ambient: 0x39415a, accent: 0xff5a1f, weather: 'ash', sun: 3 },
  triggers: [
    { id: 'start', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Hold the court' }] },
    { id: 'more', cleared: 'first', delay: 1.5, actions: [{ do: 'heal' }, { do: 'spawn', group: 'second' }] },
    { id: 'last', cleared: 'second', after: 'more', delay: 1.5, actions: [{ do: 'heal' }, { do: 'spawn', group: 'third' }] },
    { id: 'again', zone: zone(0, 1.8, -8.2, 8, 3, 3), cleared: 'third', after: 'last', interact: 'Fight again', actions: [{ do: 'next', level: 'arena' }] },
  ],
});
