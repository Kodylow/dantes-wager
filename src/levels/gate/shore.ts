import type { Kit } from '../kit.ts';
import { at, zone } from '../kit.ts';
import type { Action, EnemySpawn, Leap, Mover, RoutePoint, Solid, Trigger, V3 } from '../../sim/types.ts';

/** The bay under the dismal shore: hulks going round for ever on a slow eddy, and three dead lamps standing in it.
 *  Angles are degrees, 90 at the bank, growing the way the hulks go (bank, west, north, east). */
export const BAY = { x: -112, z: -327, y: -47.2, r: 20, hulk: 3, n: 4, /** Where the first hulk lies until someone comes: a few seconds short of the bank. */ first: 60, top: -46.8, lamps: { west: [-145.5, -38], north: [-93.2, -36.6], heart: [-112, -38.2] } } as const;
const B = BAY, rad = (a: number) => a * Math.PI / 180, on = (a: number, r: number = B.r, y: number = B.y): V3 => at(B.x + Math.cos(rad(a)) * r, y, B.z + Math.sin(rad(a)) * r), STEP = 22.5;
type Box = (look: 'hull' | 'masonry' | 'rock' | 'iron', x0: number, x1: number, z0: number, z1: number, top: number, h: number, climb?: boolean, yaw?: number) => Solid;

/** Returns what the level lists by hand. `edge` is the brink of the bank, `bank` its height. */
export function shore(k: Kit, box: Box, edge: number, bank: number) {
  // The hulks: the current of the ring road again, in wood. Nobody can hurry it. Choose which to board, and where to leave it.
  const hulks = Array.from({ length: B.n }, (_, i): Mover => {
    const a0 = B.first + i * 360 / B.n, p = on(a0), s = box('hull', p.x - B.hulk, p.x + B.hulk, p.z - B.hulk, p.z + B.hulk, B.y, 2.4);
    return k.mover(s, Array.from({ length: 16 }, (_, j) => { const q = on(a0 + j * STEP); return at(q.x - p.x, 0, q.z - p.z); }), { id: `hulk${i}`, mode: 'loop', speed: 3.6, off: true });
  });
  box('rock', B.x - 11, B.x + 11, edge - 0.4, edge + 1, bank, 9, true); // hands can climb back here

  // West: a tower to climb. North: a pillar and a broken beam, over the water. The heart: a floor, and what sleeps on it.
  const W = B.lamps.west, N = B.lamps.north, C = B.lamps.heart, wx = B.x - B.r - B.hulk - 3.2, nz = B.z - B.r - B.hulk - 3.2;
  box('masonry', wx - 11, wx, B.z - 5, B.z + 5, B.top, 16); box('masonry', W[0] - 2.8, W[0] + 2.8, B.z - 2.8, B.z + 2.8, W[1], 12, true);
  box('masonry', B.x - 4, B.x + 4, nz - 8, nz, B.top, 16); box('masonry', B.x + 5.4, B.x + 9, nz - 6.4, nz - 2.6, -42, 22, true); box('masonry', B.x + 10.6, B.x + 13.4, nz - 5.1, nz - 3.9, -41.4, 16); box('masonry', N[0] - 2.6, N[0] + 2.6, nz - 7.1, nz - 1.9, N[1], 28, true);
  for (const turn of [0, Math.PI / 4]) box(turn ? 'rock' : 'masonry', B.x - 10.4, B.x + 10.4, B.z - 10.4, B.z + 10.4, B.top - (turn ? 0.05 : 0), 16, false, turn); // a star of eight points, so that no hulk passes out of reach
  // What is left of its parapet: enough to keep a fight on the floor.
  for (const e of [-1, 1]) for (const c of [-1, 1]) { const q = c * 6.4, w = 7.4; box('masonry', B.x + q - w / 2, B.x + q + w / 2, B.z + e * 10 - 0.35, B.z + e * 10 + 0.35, B.top + 1.5, 1.6); box('masonry', B.x + e * 10 - 0.35, B.x + e * 10 + 0.35, B.z + q - w / 2, B.z + q + w / 2, B.top + 1.5, 1.6); }
  box('masonry', C[0] - 1.9, C[0] + 1.9, B.z - 1.9, B.z + 1.9, C[1], 10.6, true);
  // The gate at the end of the margin: it stands until three lamps burn, with wings below the lower margin so that no one climbs round it.
  const bars = box('iron', -71, -49, -299.2, -298.6, -15, 20);

  const go = (mode: RoutePoint['mode'], x: number, y: number, z: number, r?: number) => k.go(mode, x, y, z, r), ride = (i: number, a: number) => k.ride(hulks[i], Math.round((a - B.first - i * 360 / B.n) / STEP + 32) % 16, 4);
  go('run', B.x, bank, edge + 3); ride(0, 180); go('run', wx - 3, B.top, B.z); go('climb', W[0] + 1.4, W[1], B.z); go('interact', W[0], W[1], B.z); go('run', wx - 3.4, B.top, B.z + 3.6); go('run', wx - 1.4, B.top, B.z);
  ride(3, 270); go('run', B.x, B.top, nz - 3); go('climb', B.x + 7, -42, nz - 4.5); go('run', B.x + 12, -41.4, nz - 4.5); go('climb', N[0] - 1.2, N[1], nz - 4.5); go('interact', N[0], N[1], nz - 4.5); go('run', B.x + 12, -41.4, nz - 4.5); go('run', B.x + 7, -42, nz - 4.5); go('run', B.x + 1, B.top, nz - 4.5); go('run', B.x, B.top, nz - 1.4);
  ride(1, 360); go('run', B.x + 9, B.top, B.z); go('fight', B.x + 5, B.top, B.z + 1); go('climb', C[0] + 0.8, C[1], B.z); go('interact', C[0], C[1], B.z); go('leap', B.x, bank, edge + 5, 3);

  const enemies: EnemySpawn[] = [[-6, -6], [6, 6], [-6, 6]].map(([x, z], i) => ({ id: `b${i + 1}`, kind: 'hound', p: at(B.x + x, B.top, B.z + z), yaw: i * 2, group: 'bay', dormant: true }));
  // The watcher by the middle lamp. It shoots at whoever rides or climbs, until somebody goes and puts it down.
  enemies.push({ id: 'b4', kind: 'archer', p: at(C[0], C[1], B.z), yaw: Math.PI, group: 'watcher', dormant: true });
  const light = (id: string, p: V3, ...more: Action[]): Trigger => ({ id, zone: zone(p.x, p.y + 1, p.z, 5.4, 4, 5.4), interact: 'Light the lamp', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Two lamps are dark' }, ...more] });
  const ids = ['lampW', 'lampN', 'lampC'], left = ['west of the eddy, up the tower', 'north, along the broken beam', 'in the heart of the eddy'];
  const triggers: Trigger[] = [
    { id: 'bay', zone: zone(B.x, bank + 1, edge + 5, 24, 4, 12), actions: [...hulks.map(h => ({ do: 'switch' as const, id: h.id, on: true })), { do: 'spawn', group: 'watcher' }, { do: 'checkpoint' }, { do: 'hint', text: 'The hulks stir, and will not stop. Something keeps watch by the middle lamp' }] },
    { id: 'heart', zone: zone(B.x, B.top + 1, B.z, 18, 4, 18), actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'bay' }] },
    light('lampW', at(W[0], W[1], B.z)), light('lampN', at(N[0], N[1], nz - 4.5)), /* Not `cleared`: a hound that has lost him from the tower sleeps on the rim, and the lamp would never say why it stays dark. */ light('lampC', at(C[0], C[1], B.z), { do: 'hint', text: 'From the south edge you can leap back to the shore' }),
    ...ids.map((id, i): Trigger => ({ id: `dim${i}`, after: ids.filter(q => q !== id), actions: [{ do: 'objective', text: `One lamp is dark: ${left[i]}` }] })),
    { id: 'signal', after: ids, actions: [{ do: 'switch', id: bars.id, on: false }, { do: 'objective', text: 'He has seen the lights. Go up to the margin' }] },
  ];
  // Off the south lip of the lamp tower, over the hulks, into the crowd on the bank.
  const leaps: Leap[] = [{ zone: zone(B.x, C[1] + 1.5, B.z + 1.3, 4.2, 5, 1.6), to: at(B.x, bank, edge + 5) }];
  return { enemies, triggers, leaps, bars: bars.id, lamps: { west: at(W[0], W[1], B.z), north: at(N[0], N[1], nz - 4.5), heart: at(C[0], C[1], B.z) } };
}
