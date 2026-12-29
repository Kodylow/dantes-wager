import { ASHEN, at, level } from './kit.ts';
import { Build } from './malebolge/parts.ts';
import { east } from './malebolge/east.ts';
import { chase, MALEBRANCHE } from './malebolge/chase.ts';
import { west } from './malebolge/west.ts';
import { dressEast } from './malebolge/dress-east.ts';
import { dressWest } from './malebolge/dress-west.ts';
import { dressSets } from './malebolge/dress-sets.ts';
import { dressStone } from './malebolge/dress-stone.ts';
const k = new Build();
east(k); chase(k); west(k); dressStone(k); dressEast(k); dressWest(k); dressSets(k);
export default level(k, {
  id: 'malebolge', title: 'Malebolge', canto: 'Cantos XVIII–XXX', spawn: at(0, 0, 32), yaw: 0, killY: -75,
  mood: { ...ASHEN, sky: 0x101214, fog: 0x222222, fogDensity: 0.0048, key: 0xf2ebdc, keyDir: at(-0.7, 0.5, 0.5), ambient: 0x4d5b68, accent: 0x302820, sun: 5 },
  triggers: k.triggers, leaps: k.leaps, strikes: k.strikes, guardians: [MALEBRANCHE],
});
