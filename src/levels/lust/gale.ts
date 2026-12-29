import type { V3 } from '../../sim/types.ts';
import { at, zone } from '../kit.ts';
import { AXIS, type Plan } from './plan.ts';
/** 4b. Inside the storm. One river of air turns about the tower; three stones stand in it, each with a soul who was carried here. Any order. */
export const RING = 33;
/** A point on the storm: angle in degrees (0 is south, 90 east), distance from the axis, height. It turns the way the dead do, angle falling. */
export const gale = (deg: number, r = RING, y = ringY(deg)): V3 => at(AXIS.x + Math.sin(deg * Math.PI / 180) * r, y, AXIS.z + Math.cos(deg * Math.PI / 180) * r);
export const ringY = (deg: number) => 17 - 3 * Math.cos((deg - 180) * Math.PI / 180);
export interface Isle { id: string; deg: number; r: number; size: number; soul: string; words: string }
export const ISLES: Isle[] = [
  { id: 'dido', deg: 105, r: 43, size: 9, soul: 'dido', words: 'Hear the queen of Carthage' },
  { id: 'cleopatra', deg: 352, r: 44.5, size: 12, soul: 'cleopatra', words: 'Look upon Cleopatra' },
  { id: 'helen', deg: 245, r: 43.5, size: 11, soul: 'helen', words: 'Look upon Helen' },
];
const loop = Array.from({ length: 24 }, (_, i) => gale(180 - i * 15));
/** From the pulpit into the ring, and from the ring, once all three are met, up to the shoulder of the keep. */
export const STREAMS = [
  { id: 'gale', path: loop, loop: true },
  { id: 'mouth', path: [at(-5, 13.4, -284), at(-6, 13.8, -291), at(-4.6, 14, -299), gale(174)] },
  { id: 'ascent', off: true, path: [gale(300), gale(272), gale(248, 31, 21), gale(222, 27, 25), gale(200, 21, 27.5), at(-8.8, 27, -287.5)], land: at(-8.6, 24, -281) },
];
/** Teeth of rock in the ring: steer. */
export const TEETH: [deg: number, off: number][] = [[142, 1.7], [66, -1.7], [28, 1.6], [322, -1.6], [284, 1.8], [214, -1.6]];
export function gale4(p: Plan) {
  const { k, triggers, enemies } = p;
  for (const [deg, off] of TEETH) { const c = gale(deg, RING + off); k.slab(c.x, c.y + 5, c.z, 1.7, 1.7, 80, { id: `tooth${deg}`, yaw: deg }); }
  ISLES.forEach((s, i) => {
    const c = gale(s.deg, s.r, ringY(s.deg) - 1.4), yaw = s.deg * Math.PI / 180;
    k.slab(c.x, c.y, c.z, s.size, s.size, 70, { id: `isle-${s.id}`, yaw }); const far = gale(s.deg, s.r + s.size / 2 - 1.2, c.y); k.slab(far.x, far.y + 3.4, far.z, 1.4, 1, 4, { id: `menhir-${s.id}`, yaw });
    triggers.push({ id: `met-${s.id}`, zone: zone(far.x, c.y + 1, far.z, 5, 3, 5), interact: s.words, actions: [{ do: 'cutscene', id: `lust-${s.id}` }] });
    p.check(`cp-${s.id}`, c.x, c.y, c.z, s.size, s.size); void i;
  });
  enemies.push();
}
