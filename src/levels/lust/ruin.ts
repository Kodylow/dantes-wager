import type { Action, V3 } from '../../sim/types.ts';
import { at, zone } from '../kit.ts';
import { AXIS, type Plan } from './plan.ts';
/** 4c. The ruin. A floor torn out of the tower goes round with the dead. Step on and it goes; those who ride the wind come down on it. It never stops, so whoever misses the lip is brought to it again. */
export const RAFT = 9.4, SPEED = 3.6;
/** Where the middle of its top goes: beside the high limb, round the storm, in to the lip of the keep, and behind the limb to its place. */
const ring = (deg: number, r: number, y: number): V3 => at(AXIS.x + Math.sin(deg * Math.PI / 180) * r, y, AXIS.z + Math.cos(deg * Math.PI / 180) * r);
export const ROUND: V3[] = [at(15.5, 35.4, -287), ring(100, 26, 34), ring(75, 27, 32), ring(50, 28, 31), ring(25, 29, 31.4), ring(0, 29, 33), ring(335, 28, 34), ring(310, 26, 35), ring(285, 25, 35.6), ring(260, 25, 35.6), ring(235, 25, 35.6), ring(212, 25.6, 35.2),
  // It catches on the lip and grinds there, long enough to step off.
  at(-8.4, 35, -293.3), at(-4.6, 34.8, -293.3), at(-9, 35, -293.3), at(-4.2, 34.8, -293.3), at(-8.4, 35, -293.3), at(-1, 34.6, -298), at(8, 35, -300.5), at(17, 35.4, -297)];
const DOCK = 12;
/** The middle of its top, `t` seconds after it lets go. */
export const ruinAt = (t: number): V3 => { let d = t * SPEED; for (let i = 0; ; i = (i + 1) % ROUND.length) { const a = ROUND[i], b = ROUND[(i + 1) % ROUND.length], l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (d <= l) return at(a.x + (b.x - a.x) * d / l, a.y + (b.y - a.y) * d / l, a.z + (b.z - a.z) * d / l); d -= l; } };
export function ruin(p: Plan, KX: number, KZ: number) {
  const { k, triggers, enemies } = p, o = ROUND[0], path = ROUND.map(q => at(q.x - o.x, q.y - o.y, q.z - o.z));
  const part = (id: string, x: number, up: number, z: number, w: number, d: number, h: number) => k.mover(k.slab(o.x + x, o.y + up, o.z + z, w, d, h, { id, skin: 'masonry' }), path, { id: `${id}-go`, mode: 'loop', speed: SPEED, off: true });
  const e = RAFT / 2, floor = part('ruin', 0, 0, 0, RAFT, RAFT, 2.6), parts = [floor, part('ruin-post0', e - 0.8, 2.6, e - 0.8, 1.4, 1.4, 2.6), part('ruin-post1', -e + 0.8, 1.2, e - 0.8, 1.4, 1.4, 1.2), part('ruin-wall', e - 0.5, 1.1, -0.6, 0.8, 4, 1.1)];
  p.check('cp-high', KX + 20.4, 35.6, KZ - 8, 3, 4, [{ do: 'switch', id: 'gale', on: false }, { do: 'switch', id: 'ascent', on: false }, { do: 'switch', id: 'heart', on: false }, { do: 'hint', text: 'A floor of the tower, torn loose. It will go when you step on it' }]);
  const start: Action[] = parts.map(m => ({ do: 'switch', id: m.id, on: true }));
  triggers.push({ id: 'ruin-board', zone: zone(o.x + 0.4, o.y + 1, o.z, RAFT - 3, 3, RAFT - 2), actions: [...start, { do: 'objective', text: 'Ride the ruin round to the keep' }] });
  // Those who ride the wind, two and then three: each comes down where the floor will be.
  const land = (n: number, t: number, at_: [number, number][]) => {
    const q = ruinAt(t); at_.forEach(([x, z], i) => enemies.push({ id: `rider${n}${i}`, kind: 'umbra', p: at(q.x + x, q.y + 0.1, q.z + z), yaw: 0, group: `riders${n}`, dormant: true }));
    triggers.push({ id: `riders${n}-in`, after: 'ruin-board', delay: t, actions: [{ do: 'spawn', group: `riders${n}` }] });
  };
  land(1, 4, [[-2.6, 2], [2.4, -2.4]]); land(2, 18, [[-2.8, -2.4], [2.4, 2.6]]);
  k.ride(floor, 0, 3); k.ride(floor, DOCK, 1.4);
}
