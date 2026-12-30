import type { Spring } from '../../sim/elements/matter.ts';
/** Where each element lies in the showcase. The rules and the picture both read this. */
export const COURT = { x: 0, z: 0, w: 26, d: 26, y: 0 }, FIRE = { x: 0, z: -3, y: 0.35, size: 1.7 };
export const FIELD = { x: 0, z: -35, w: 28, d: 40, y: 0 };
export const POOL = { x: 0, z: -70, w: 30, d: 26, y: -0.35 }, BED = -1.05;
export const SNOW = { x: 0, z: -104, w: 40, d: 38, y: 0 }, CAMP = { x: 2, z: -104, y: 0.1, size: 1.15 };
export const LAKE = { x: 0, z: -146, w: 46, d: 44, y: 0 };
/** The race: water that crosses the way from west to east through a gap between two piers, with a notch in the north bank that it never reaches until the gap is stopped. Below the notch, a pit of fires. */
export const RACE = { x0: -20, x1: 20, z0: -200, z1: -195.5, gap: 6 }, NOTCH = { x: -1, w: 3.6, y: -0.38 }, PIT = { x: -1, z: -210.5, w: 9, d: 7, y: -1.5 };
/** Torches: x, height, z. */
export const TORCHES: [number, number, number][] = [[-8, 3.2, -14], [8, 3.2, -14], [-9, 1.6, -57.4], [9, 1.6, -57.4], [-9, 1.6, -82.6], [9, 1.6, -82.6], [-4, 3.2, -169.5], [4, 3.2, -169.5]];
/** The trough in the court. */
export const TROUGH = { x: -8.5, z: 7, w: 4.4, d: 2.6, y: 0.78 };
/** Bowls that hold fire, or once did: x, height of the rim, z. */
export const BOWLS: [string, number, number, number][] = [['left', -6, 1.25, -10.5], ['right', 6, 1.25, -10.5], ['spitter', 10, 1.25, -4], ['edge-l', -5, 1.25, -14.6], ['edge-r', 5, 1.25, -14.6], ['far', 5.5, 1.5, -83.4]];
const pool = (id: string, r: { x: number; z: number; w: number; d: number; y: number }, deep: number): Spring => ({ id, kind: 'water', full: 9, zone: { c: { x: r.x, y: r.y - deep / 2, z: r.z }, h: { x: r.w / 2, y: deep / 2, z: r.d / 2 } } });
const bowl = (id: string, o: Partial<Spring> = {}): Spring => { const [, x, y, z] = BOWLS.find(b => b[0] === id)!; return { id, kind: 'fire', p: { x, y, z }, ...o }; }, heap = (id: string, kind: 'earth' | 'ice', x: number, z: number): Spring => ({ id, kind, full: 9, p: { x, y: 0, z } });
export const SPRINGS: Spring[] = [
  { id: 'bonfire', kind: 'fire', full: 9, p: { x: FIRE.x, y: FIRE.y + 0.5, z: FIRE.z } }, pool('trough', TROUGH, 0.6), heap('stones', 'earth', 8.5, 8), heap('court-ice', 'ice', -9.5, -1),
  bowl('left', { out: true }), bowl('right', { out: true }), bowl('spitter', { out: true, hurls: { every: 2.4, mass: 0.9, speed: 13, reach: 18 } }), bowl('edge-l', { full: 6 }), bowl('edge-r', { full: 6 }),
  pool('pool', POOL, 0.7), heap('pool-ice', 'ice', -7, -56.2), heap('pool-stones', 'earth', 7, -56.2), bowl('far', { hurls: { every: 3.4, mass: 0.7, speed: 13, reach: 24 } }),
  { id: 'camp', kind: 'fire', full: 6, p: { x: CAMP.x, y: CAMP.y + 0.4, z: CAMP.z } }, heap('snow-stones', 'earth', -11, -94),
  ...[[-3.6, -212.6], [1.6, -212.2], [-1, -210], [-3.4, -208.4], [1.4, -208.6]].map(([x, z], i) => ({ id: `pit-${i}`, kind: 'fire' as const, full: 6, p: { x, y: PIT.y + 0.42, z } })), heap('race-stones', 'earth', 9.5, -192.5), heap('race-stones-n', 'earth', 8, -203), heap('race-ice', 'ice', -7, -192),
  { id: 'lake-ice', kind: 'ice', full: 9, zone: { c: { x: LAKE.x, y: -0.5, z: LAKE.z }, h: { x: LAKE.w / 2, y: 0.5, z: LAKE.d / 2 - 1 } } },
];
