import { ASHEN, at, level } from './kit.ts';
import { Build } from './malebolge/parts.ts';
import { east } from './malebolge/east.ts';
import { chase } from './malebolge/chase.ts';
import { west } from './malebolge/west.ts';
import { dressEast } from './malebolge/dress-east.ts';
import { dressWest } from './malebolge/dress-west.ts';
import { dressSets } from './malebolge/dress-sets.ts';
import { dressStone } from './malebolge/dress-stone.ts';
const k = new Build();
east(k); chase(k); west(k); dressStone(k); dressEast(k); dressWest(k); dressSets(k);
export default level(k, {
  id: 'malebolge', title: 'Malebolge', canto: 'Cantos XVIII–XXX', spawn: at(0, 0, 32), yaw: 0, killY: -75,
  mood: { ...ASHEN, sky: 0x0c0d11, fog: 0x1b1d23, fogDensity: 0.0085, key: 0xc9d2dc, keyDir: at(-0.55, 0.7, 0.35), ambient: 0x4b525e, accent: 0xff5a1f },
  enemies: k.enemies, triggers: k.triggers, leaps: k.leaps, strikes: k.strikes,
});
