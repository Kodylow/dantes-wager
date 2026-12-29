import { Group, Mesh, TorusGeometry } from 'three/webgpu';
import level from '../../../levels/cocytus.ts';
import { FALL, FALLS, LAKE, LOCKS, polar, ROLL, yawAt } from '../../../levels/cocytus/plan.ts';
import * as F from '../../forms.ts';
import type { Tick } from '../types.ts';
import { hide, solid } from './giants.ts';
import { berg, iron } from './matter.ts';
import { add, block, cut, egg, join, limb, skinField } from './sculpt.ts';

/** What moves on the lake: the block the wind rolls, the shards that are pushed over, and the frozen locks. */
export function lakeworks(rand: () => number): Group {
  const G = new Group(), R = ROLL.size / 2;
  const rolled = skinField(hide(join([add(egg([0, 0, 0], [R, R, R]), 0.4), add(block([0, 0, 0], [R * 0.86, R * 0.86, R * 0.86], 0.9), 0.5), cut(limb([-R, 0.5, R * 0.9], [R, -0.4, R * 0.9], 0.3), 0.4), cut(limb([R * 0.9, R, 0.3], [R * 0.9, -R, -0.6], 0.25), 0.4)]), 0.14, 0.05), [-2.6, -2.6, -2.6], [2.6, 2.6, 2.6], 0.2);
  const ball = solid(rolled, berg), frame = new Group(); frame.rotation.y = yawAt(ROLL.a); frame.add(ball); G.add(frame);
  // Broad and split at the head, so that it reads as something that wants to fall.
  const l = FALL.length, slab = skinField(hide(join([add(block([0, l * 0.46, 0], [1.15, l * 0.47, 0.42], 0.3), 0.3), add(block([0.3, l * 0.82, 0], [0.7, l * 0.2, 0.36], 0.25), 0.4), cut(limb([-1.4, l * 0.98, 0], [-0.4, l * 0.76, 0], 0.4), 0.3), cut(limb([-1.3, 0.8, 0], [-0.7, 1.4, 0], 0.4), 0.3)]), 0.1, 0.05), [-1.6, -0.3, -0.9], [1.6, l + 0.5, 0.9], 0.17);
  const shards = FALLS.map(f => {
    const from = polar(f.a, f.r, LAKE + FALL.top), road = level.solids.find(s => s.id === `${f.id}-road`)!, dx = road.c.x - from.x, dz = road.c.z - from.z, d = Math.hypot(dx, dz), len = f.to ? f.road ?? FALL.length : 11, back = d - len / 2, root = new Group(), hinge = new Group();
    root.position.set(from.x + dx / d * back, from.y, from.z + dz / d * back); root.rotation.y = Math.atan2(dx, dz); const m = solid(slab, berg); m.scale.y = len / l; m.position.z = -0.42; hinge.add(m); root.add(hinge); G.add(root); return { id: f.id, hinge, t: 0 };
  });
  const ring = new TorusGeometry(0.55, 0.11, 8, 20), locks = LOCKS.map((q, i) => {
    const p = polar(q.a, q.r, LAKE), wheel = new Mesh(ring, iron), plug = F.iceShard(rand, { h: 1.9, count: 8, splay: 0.4 }) as Mesh; wheel.castShadow = true; wheel.position.set(p.x, p.y + 0.75, p.z); wheel.rotation.y = yawAt(q.a); plug.position.set(p.x, p.y, p.z); G.add(wheel, plug); return { id: `lock${i}`, wheel, plug };
  });
  const c = Math.cos(-yawAt(ROLL.a)), s = Math.sin(-yawAt(ROLL.a));
  G.userData.tick = ((_time, dt, sim) => {
    G.visible = sim.player.p.y < LAKE + 24;
    const m = sim.movers.find(q => q.id === 'roll'); if (m) { frame.position.set(m.c.x, m.c.y, m.c.z); ball.rotation.z = -(m.c.x * c + m.c.z * s) / R; }
    // It leans, hangs, and then goes all at once; and it settles with a small bounce.
    for (const f of shards) { f.t = !sim.fired.has(f.id) ? 0 : sim.isOn(`${f.id}-road`) && f.t === 0 ? 2 : f.t + dt; const k = Math.min(1, f.t / 1.1), after = Math.max(0, f.t - 1.1); f.hinge.rotation.x = Math.PI / 2 * k ** 3 - Math.abs(Math.sin(after * 11)) * 0.05 * Math.exp(-after * 6); }
    for (const q of locks) { const open = sim.fired.has(q.id); q.plug.visible = !open; q.wheel.rotation.z += ((open ? 2.4 : 0) - q.wheel.rotation.z) * (1 - Math.exp(-dt * 3)); }
  }) as Tick;
  return G;
}
