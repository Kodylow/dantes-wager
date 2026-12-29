import type { Kit } from '../kit.ts';
import { at, zone } from '../kit.ts';
import type { Action, EnemySpawn, Leap, RoutePoint, Solid, Strikes, Trigger, V3, Wind } from '../../sim/types.ts';

/** Where the ring empties: two wheels of the dead turning against each other round a still place.
 *  Angles are degrees, 0 at the east where the ring comes in, growing the way the outer wheel turns (east, south, west, north). */
export const GYRE = {
  x: -262, z: -147, y: -50, gap: 8.6,
  outer: { r0: 47, r1: 61, step: 9, gaps: [45, 144, 225] }, inner: { r0: 19, r1: 34, step: 18, gaps: [189] },
  /** Where one wheel spills into the other. `dir` -1 pours inwards. */
  spokes: [{ a: 256, dir: -1 }, { a: 332, dir: 1 }],
  /** The rock beyond the outer wheel, over a current that cannot decide. */
  rock: { a: 198, r0: 74.6, r1: 87, period: 8, on: 2.8 },
  /** The broken aqueduct over the outer wheel: angle, top. */
  piers: [[22, -37], [32.5, -36.4], [43, -35.6], [53.5, -36], [64, -34.6], [75, -28], [86, -28.6], [97, -28]] as [number, number][], pierR: 67,
  /** The hard secret: out over the drop on a gust, and up. Angle, radius, top, width. */
  finger: [[86, 82, -28, 6], [93, 87, -18, 5.4]] as [number, number, number, number][],
  stone: { a: 118, r: 26.5, top: -39 },
  eye: 13, /** Where each chain is held: angle, radius, top. */
  held: [[97, 68.4, -28], [198, 84.5, -49.6], [118, 28.8, -39]] as [number, number, number][],
  tiers: [[8.6, -41], [5.6, -32], [3, -22]] as [number, number][],
} as const;
const G = GYRE, rad = (a: number) => a * Math.PI / 180;
export const polar = (a: number, r: number, y: number = G.y): V3 => at(G.x + Math.cos(rad(a)) * r, y, G.z + Math.sin(rad(a)) * r);
/** Yaw that lays a slab's width along the wheel at `a`. */
const lay = (a: number) => Math.atan2(Math.cos(rad(a)), Math.sin(rad(a)));
type Box = (look: 'ward' | 'rock' | 'masonry' | 'iron' | 'road' | 'bone', x0: number, x1: number, z0: number, z1: number, top: number, h: number, climb?: boolean, yaw?: number) => Solid;
const gone = (gaps: readonly number[], step: number, a: number) => gaps.some(g => Math.abs(((a - g + 540) % 360) - 180) < step / 2);

/** The hard secret, from the pier it leaves. The route does not go here. */
export const CHOIR: RoutePoint[] = [{ p: polar(86, 82, -28), mode: 'gust' }, { p: polar(88, 82.6, -28), mode: 'run' }, { p: polar(93, 86, -18), mode: 'climb' }];

/** The bend of the ring, then the wheels. Returns what the level lists by hand. */
export function gyre(k: Kit, box: Box) {
  const mid = (a: number, r: number, w: number, d: number, top: number, h: number, look: Parameters<Box>[0], climb = false) => { const p = polar(a, r); return box(look, p.x - w / 2, p.x + w / 2, p.z - d / 2, p.z + d / 2, top, h, climb, lay(a)); };
  const go = (mode: RoutePoint['mode'], a: number, r: number, y: number = G.y, tol?: number) => { const p = polar(a, r, y); k.go(mode, p.x, y, p.z, tol); };
  const winds: Wind[] = [], wind = (x: number, z: number, w: number, d: number, dx: number, dz: number, o: Partial<Wind> = {}) => winds.push({ zone: zone(x, G.y + 2.4, z, w, 6, d), dir: at(dx, 0, dz), strength: 18, period: 1, on: 1, phase: 0, ...o });

  // The bend: the ring swings north, and the wheel brushes it.
  const B = { x: -150, z: -147, r: 35 };
  for (let a = 265; a >= 175; a -= 10) { const c = Math.cos(rad(a)), s = Math.sin(rad(a)), x = B.x + c * B.r, z = B.z + s * B.r; box('road', x - 4.2, x + 4.2, z - 10, z + 10, G.y, 5, false, lay(a)); }
  const bend = (a: number, r = B.r) => k.go('run', B.x + Math.cos(rad(a)) * r, G.y, B.z + Math.sin(rad(a)) * r);
  const C = 5;
  for (let x = -197; x < -150; x += C) for (let z = -194; z < -138; z += C) { const cx = x + C / 2, cz = z + C / 2, dx = cx - B.x, dz = cz - B.z, r = Math.hypot(dx, dz); if (r > 24 && r < 46 && cx < B.x) wind(cx, cz, C, C, dz / r, -dx / r); }

  // The wheels.
  for (const [w, turn] of [[G.outer, 1], [G.inner, -1]] as const) {
    const r = (w.r0 + w.r1) / 2, d = w.r1 - w.r0; for (let a = 0; a < 360; a += w.step) if (!gone(w.gaps, w.step * 3, a)) mid(a, r, 2 * w.r1 * Math.tan(rad(w.step / 2)) + 0.3, d, G.y, 5, 'road');
    // Both lips of a break are square to it, so that it is as wide at the inner edge as at the outer, and nobody finds a short way round the rule.
    for (const g of w.gaps) for (const s of [-1, 1]) { const len = w.r1 * Math.sin(rad(w.step * 1.5)) - G.gap / 2 + 0.6, t = s * (G.gap + len) / 2, p = polar(g, r), x = p.x - Math.sin(rad(g)) * t, z = p.z + Math.cos(rad(g)) * t; box('road', x - len / 2, x + len / 2, z - d / 2, z + d / 2, G.y, 5, false, lay(g)); }
    for (let x = -65; x < 65; x += C) for (let z = -65; z < 65; z += C) { const cx = x + C / 2, cz = z + C / 2, q = Math.hypot(cx, cz); if (q > w.r0 && q < w.r1) wind(G.x + cx, G.z + cz, C, C, -cz / q * turn, cx / q * turn); }
  }
  for (const { a, dir } of G.spokes) { // a tongue of road from each side, and more nothing than a leap can cross, which only the spill carries you over
    mid(a, 46.5, 9, 3, G.y, 5, 'road'); mid(a, 35, 9, 3, G.y, 5, 'road'); const p = polar(a, 40.5); wind(p.x, p.z, 16, 16, Math.cos(rad(a)) * dir, Math.sin(rad(a)) * dir);
  }
  const R = G.rock; mid(R.a, (R.r0 + R.r1) / 2, 11, R.r1 - R.r0, G.y + 0.4, 22, 'rock'); mid(R.a, 63, 9, 6, G.y, 5, 'road'); // and a doorstep, out of the stream, to wait on
  // Each breath is felt only on the side it leaves from, so nobody waiting is blown backwards.
  { const c = Math.cos(rad(R.a)), s = Math.sin(rad(R.a)); for (const [d, r, ph] of [[1, 67, 0], [-1, 73, R.period / 2]] as const) { const p = polar(R.a, r); wind(p.x, p.z, 13, 13, c * d, s * d, { period: R.period, on: R.on, phase: ph }); } }

  // The high road: what is left of an aqueduct, out of the reach of wasps and in plain sight of archers.
  G.piers.forEach(([a, y], i) => mid(a, G.pierR, 6.6, 6.6, y, y + 66, 'masonry', i === 0 || i === 5 || i === 7));
  mid(91.5, G.pierR, 7, 7, -33, 1.2, 'iron'); // under the one leap an archer can spoil: a net to fall in, and a face to climb back by
  G.finger.forEach(([a, r, y, w], i) => mid(a, r, w, w, y, y + 66, 'rock', i === 1)); { const a = rad(86), p = polar(86, 74); winds.push({ zone: zone(p.x, -25, p.z, 9, 14, 13), dir: at(Math.cos(a), 0, Math.sin(a)), strength: 18, period: 7, on: 2.4, phase: 0 }); }
  { const p = polar(93, 88.4); for (const s of [-1, 0, 1]) box('ward', p.x + s * 1.5 - 0.4, p.x + s * 1.5 + 0.4, p.z - 0.4, p.z + 0.4, -16.1 + (s ? 0 : 0.3), 2.2); } // three who stood aside, drawn by the prop
  // The stone in the eddy, and the still place with its stair of three hanging nets.
  mid(G.stone.a, G.stone.r, 9, 9, G.stone.top, 26, 'rock', true); mid(G.stone.a, 20.4, 9.8, 3.2, -44.6, 7, 'rock', true); // and a step down from it, on the side the way goes on
  box('rock', G.x - G.eye, G.x + G.eye, G.z - G.eye, G.z + G.eye, G.y, 20);
  const nets = G.tiers.map(([h, top], i) => {
    const s = i % 2 ? -1 : 1, foot = i ? G.tiers[i - 1][1] : G.y; box('masonry', G.x - h, G.x + h, G.z - h, G.z + h, top, top - foot + 1);
    const x = G.x + s * (h + 0.35), n = box('iron', x - 0.35, x + 0.35, G.z - 1.8, G.z + 1.8, top, top - foot - 0.3, true);
    k.mover(n, [at(0, 34, 0), at(0, 0, 0)], { id: `net${i + 1}`, mode: 'once', speed: 14, off: true }); return n;
  });

  // Route: high road, turning rock, the spill, the eddy, the stair.
  bend(250); bend(225); bend(200); bend(184, 37); go('run', 1, 57); go('run', 12, 57); go('climb', 22, 66, -37); for (const [a, y] of G.piers.slice(1, 5)) go('run', a, G.pierR, y); go('climb', 75, G.pierR, -28); go('run', 86, G.pierR, -28.6); go('interact', 97, G.pierR, -28);
  go('leap', 108, 54, G.y, 3); go('run', 124, 54); go('run', 133, 54); go('gust', 155, 54, G.y, 3); go('run', 180, 55); go('run', 197, 64); go('gust', R.a, 78, G.y + 0.4, 2.5); go('interact', R.a, 82, G.y + 0.4); go('run', R.a, 76.2, G.y + 0.4, 0.8); go('gust', R.a, 62, G.y, 3); go('run', 213, 54); go('gust', 236, 54, G.y, 3); go('run', 250, 52); go('run', 256, 46);
  go('gust', 256, 31, G.y, 3); go('run', 225, 27); go('run', 205, 27); go('gust', 172, 27, G.y, 3); go('run', 148, 27); go('climb', G.stone.a, G.stone.r + 2.5, G.stone.top); go('fight', G.stone.a, G.stone.r, G.stone.top); go('interact', G.stone.a, G.stone.r, G.stone.top);
  const eye = (mode: RoutePoint['mode'], x: number, y: number, z: number, tol?: number) => k.go(mode, G.x + x, y, G.z + z, tol);
  go('run', G.stone.a, 20.4, -44.6, 1.2); go('run', 135, 17); eye('run', 10.8, G.y, 10.8); eye('run', 11, G.y, 0); eye('climb', 7.6, -41, 0); eye('run', 7.1, -41, 7.1, 0.8); eye('run', -7.1, -41, 7.1, 0.8); eye('run', -7.3, -41, 0.6, 0.8); eye('climb', -4.8, -32, 0); eye('run', -4.3, -32, 4.3, 0.7); eye('run', 4.3, -32, 4.3, 0.7); eye('run', 4.6, -32, 0.6, 0.7); eye('climb', 2, -22, 0);

  const loose = (n: number, where: V3, then: string): Trigger => ({ id: `chain${n}`, zone: zone(where.x, where.y + 1, where.z, 6, 4, 6), interact: 'Loose the chain', actions: [{ do: 'switch', id: `net${n}`, on: true }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: then }] as Action[] });
  const A = polar(97, G.pierR, -28), RK = polar(R.a, 82, G.y + 0.4), ST = polar(G.stone.a, G.stone.r, G.stone.top);
  const enemies: EnemySpawn[] = [
    { id: 'g1', kind: 'archer', p: polar(75, G.pierR + 1.5, -28), yaw: lay(75) - Math.PI / 2, group: 'arches' }, { id: 'g2', kind: 'archer', p: polar(97, G.pierR + 2, -28), yaw: lay(97) - Math.PI / 2, group: 'arches' },
    { id: 'g3', kind: 'umbra', p: polar(G.stone.a, G.stone.r - 2, G.stone.top), yaw: 0, group: 'eddy', dormant: true },
  ];
  const arr = polar(4, 54), far = polar(155, 54), into = polar(262, 27);
  const triggers: Trigger[] = [
    { id: 'gyre', zone: zone(arr.x, G.y + 1, arr.z, 16, 4, 20), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'hornets2', on: false }, { do: 'strikes', id: 'hornets3', on: true }, { do: 'strikes', id: 'hornets4', on: true }, { do: 'objective', text: 'Loose the three chains that hold the nets' }, { do: 'hint', text: 'Three taut chains hold the nets: on the arches, on the rock outside, on the stone inside' }] },
    { id: 'arches', zone: zone(polar(22, G.pierR).x, -36, polar(22, G.pierR).z, 7, 4, 7), actions: [{ do: 'checkpoint' }] },
    { id: 'arrows', zone: zone(polar(53.5, G.pierR).x, -35, polar(53.5, G.pierR).z, 7, 4, 7), actions: [{ do: 'hint', text: 'Parry an arrow as it lands, and it goes home' }] },
    { id: 'arches2', zone: zone(polar(86, G.pierR).x, -27.6, polar(86, G.pierR).z, 6, 4, 6), actions: [{ do: 'checkpoint' }] },
    // Whoever comes round again, for a chain they missed, is not sent back to the middle by a fall.
    ...([['again1', 22, G.pierR, -36], ['again2', 155, 54, G.y + 1], ['again3', 332, 52, G.y + 1]] as const).map(([id, a, r, y]): Trigger => ({ id, after: 'still', zone: zone(polar(a, r).x, y, polar(a, r).z, r === 52 ? 16 : 7, 4, r === 52 ? 16 : 7), actions: [{ do: 'checkpoint' }] })),
    { id: 'wheel2', zone: zone(far.x, G.y + 1, far.z, 16, 4, 16), actions: [{ do: 'checkpoint' }] },
    { id: 'turning', zone: zone(polar(R.a, 58).x, G.y + 1, polar(R.a, 58).z, 14, 4, 14), actions: [{ do: 'hint', text: 'This one cannot decide. Go out when it goes out' }] },
    { id: 'spill', zone: zone(into.x, G.y + 1, into.z, 18, 4, 18), actions: [{ do: 'checkpoint' }] },
    { id: 'duel', zone: zone(ST.x, ST.y + 1, ST.z, 11, 3, 11), actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'eddy' }] },
    loose(1, A, 'The lowest net falls. Jump from the inner lip, down into the running'), loose(2, RK, 'The middle net falls in the still place'), { ...loose(3, ST, 'The highest net falls in the still place'), cleared: 'eddy' },
    // Whatever the order, the objective says what is left.
    ...(['on the arches', 'on the rock outside the wheel', 'on the stone inside'] as const).map((left, i): Trigger => ({ id: `left${i + 1}`, after: [1, 2, 3].filter(n => n !== i + 1).map(n => `chain${n}`), actions: [{ do: 'objective', text: `One chain is left, ${left}` }] })),
    { id: 'loosed', after: ['chain1', 'chain2', 'chain3'], actions: [{ do: 'objective', text: 'Climb by the three nets in the still place' }] },
    { id: 'still', zone: zone(G.x, G.y + 1, G.z, 26, 4, 26), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'A net still hanging has a taut chain. Follow it back to where it is held' }] },
    { id: 'choir', zone: zone(polar(93, 87).x, -17, polar(93, 87).z, 6, 4, 6), interact: 'Look', actions: [{ do: 'cutscene', id: 'gate.choir' }, { do: 'checkpoint' }, { do: 'hint', text: 'Jump back to the arches' }] },
    { id: 'summit', zone: zone(G.x, -21, G.z, 6, 3, 6), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'hornets3', on: false }, { do: 'strikes', id: 'hornets4', on: false }, { do: 'objective', text: 'Leap out of the wheel' }, { do: 'hint', text: 'Jump, and trust it' }] },
  ];
  const strikes: Strikes[] = [-1, 1].map((s, i) => ({ id: `hornets${3 + i}`, every: 2.4, warn: 0.95, radius: 2.6, damage: 10, zone: zone(G.x + (s > 0 ? 15 : 20), G.y + 1, G.z + s * 50, s > 0 ? 92 : 84, 5, 26) }));
  const leaps: Leap[] = [{ zone: zone(G.x, -20.4, G.z, 6.4, 5, 6.4), to: at(-116, -41, -219.5) }, { zone: zone(polar(97, 64.4).x, -26, polar(97, 64.4).z, 7, 5, 2.4), to: polar(108, 54) }, { zone: zone(polar(93, 86).x, -15.5, polar(93, 86).z, 6, 5, 6), to: polar(97, G.pierR - 0.5, -28) }];
  return { winds, strikes, leaps, enemies, triggers, nets };
}
