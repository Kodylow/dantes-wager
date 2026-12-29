import { type BufferGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, Quaternion, TorusGeometry, Vector3, type Object3D } from 'three/webgpu';
import { WHEEL } from '../../../levels/avarice.ts';
import type { MoverState } from '../../../sim/sim.ts';
import { skin } from '../../materials.ts';
import type { Tick } from '../types.ts';
import { boulder, box, DULL, GOLD, join, PALE, pusher, put, type Rand } from './geo.ts';

const UP = new Vector3(0, 1, 0), ZERO = new Vector3(0, 0, 0);
/** The weights that are really there: each rolls where the sim has it, with souls at its back who change ends when it turns. */
export function rollers(rand: Rand): Object3D {
  const root = new Group(), MEN = 7, FRONT = 16, m = new Matrix4(), q = new Quaternion(), q2 = new Quaternion(), p = new Vector3(), s = new Vector3(), ax = new Vector3();
  const stoneGeo = boulder(1, 5, 3.1, 0.16), hoopGeo = join([0, 1.25, 2.3].map((a, i) => put(new TorusGeometry(1.06, 0.045, 4, 24), 0, 0, 0, a, 0.3 * i)));
  let stones: InstancedMesh, hoops: InstancedMesh, men: InstancedMesh, round: MoverState[] = [], pushed: MoverState[] = []; const turned: Quaternion[] = [], heading: number[] = [];
  const front = new InstancedMesh(stoneGeo, DULL(), FRONT); front.castShadow = true; front.frustumCulled = false; front.visible = false; root.add(front);
  const wave = Array.from({ length: FRONT }, (_, i) => ({ back: 1.5 + (i % 8) * 1.5 + rand() * 2, r: (i % 5 - 2) * 2.6 + rand(), size: 1.3 + rand() * 1.8, hop: 1.5 + rand() * 2.6, k: rand() * 6 }));
  const tick: Tick = (time, dt, sim) => {
    if (!stones) {
      round = sim.movers.filter(o => sim.world.solid(o.solid)!.skin === 'weight'); pushed = sim.movers.filter(o => { const w = sim.world.solid(o.solid)!; return w.skin === 'weight' || w.skin === 'iron'; });
      stones = new InstancedMesh(stoneGeo, DULL(), round.length); hoops = new InstancedMesh(hoopGeo, skin('iron'), round.length); hoops.instanceMatrix = stones.instanceMatrix; stones.castShadow = stones.receiveShadow = true;
      men = new InstancedMesh(pusher(0.75), PALE(), pushed.length * MEN); for (const o of [stones, hoops, men]) { o.frustumCulled = false; root.add(o); } round.forEach(() => turned.push(new Quaternion())); pushed.forEach(() => heading.push(0));
    }
    round.forEach((o, i) => {
      const r = sim.world.solid(o.solid)!.h.y, v = Math.hypot(o.vel.x, o.vel.z); if (v > 0.01) { ax.set(o.vel.z / v, 0, -o.vel.x / v); turned[i].premultiply(q.setFromAxisAngle(ax, v * dt / r)); }
      stones.setMatrixAt(i, m.compose(p.set(o.c.x, o.c.y, o.c.z), turned[i], s.setScalar(r * 1.02)));
    });
    pushed.forEach((o, i) => {
      const w = sim.world.solid(o.solid)!, v = Math.hypot(o.vel.x, o.vel.z), narrow = w.skin === 'iron' && w.h.x < 2.25; if (v > 0.2) heading[i] = Math.atan2(-o.vel.z, o.vel.x);
      const a = heading[i], cx = Math.cos(a), cz = -Math.sin(a), n = narrow ? 2 : MEN; q2.setFromAxisAngle(UP, a);
      for (let j = 0; j < MEN; j++) {
        const back = w.h.x + 0.62 + Math.floor(j / (narrow ? 1 : 4)) * 0.8 + Math.sin(time * 6 + j) * 0.03, side = narrow ? 0 : ((j % 4) - 1.5 + (j > 3 ? 0.5 : 0)) * w.h.x * 0.5;
        men.setMatrixAt(i * MEN + j, m.compose(p.set(o.c.x - cx * back - cz * side, o.c.y - w.h.y + Math.abs(Math.sin(time * 5 + j * 2)) * 0.05 * Math.min(1, v), o.c.z - cz * back + cx * side), q2, j < n ? s.setScalar(1) : ZERO));
      }
    });
    stones.instanceMatrix.needsUpdate = men.instanceMatrix.needsUpdate = true;
    // What runs behind you on the high road: the crowd's own weights, let go and bounding from pier to pier.
    const c = sim.chases[0]; front.visible = !!c?.on; if (c?.on) {
      const a0 = Math.atan2(c.p.x, c.p.z), R = Math.hypot(c.p.x, c.p.z);
      wave.forEach((w, i) => { const a = a0 - w.back / R, r = R + w.r, t = sim.time * 1.7 + w.k; p.set(r * Math.sin(a), c.p.y - 0.6 + w.size * 0.8 + Math.abs(Math.sin(t)) * w.hop, r * Math.cos(a)); q.setFromAxisAngle(ax.set(-Math.sin(a), 0, -Math.cos(a)), sim.time * 5 / w.size + w.k); front.setMatrixAt(i, m.compose(p, q, s.setScalar(w.size))); });
      front.instanceMatrix.needsUpdate = true;
    }
  };
  root.userData.tick = tick; return root;
}

/** Fortune's wheel (7.96). The rim is drawn through the seats, so it breathes a little as they pass from stop to stop.
 *  Treasure swells on the seats that rise and is gone from the ones that sink. */
export function wheel(): Object3D {
  const root = new Group(), turn = new Group(), N = WHEEL.cars, R = WHEEL.r, chord = 2 * R * Math.sin(Math.PI / N), iron = skin('iron'), gilt: BufferGeometry[] = [], bars: BufferGeometry[] = [];
  for (const x of [-3.5, 3.5]) for (let i = 0; i < N; i++) {
    const a = i * 2 * Math.PI / N, mid = a + Math.PI / N, rm = R * Math.cos(Math.PI / N);
    bars.push(put(box(0.34, 0.6, chord + 0.3), x, Math.sin(mid) * rm, Math.cos(mid) * rm, 0, -(mid - Math.PI / 2)));
    bars.push(put(box(0.26, R - 0.4, 0.42), x, Math.sin(a) * R / 2, Math.cos(a) * R / 2, 0, Math.PI / 2 - a));
    gilt.push(put(new CylinderGeometry(0.62, 0.62, 0.5, 8), x, Math.sin(a) * R, Math.cos(a) * R, 0, 0, Math.PI / 2), put(new TorusGeometry(R * 0.55 , 0.09, 5, 6, 2 * Math.PI / N), x, 0, 0, Math.PI / 2, 0, a));
  }
  bars.push(put(new CylinderGeometry(1.5, 1.5, 8.4, 12), 0, 0, 0, 0, 0, Math.PI / 2)); for (const x of [-4, 4]) gilt.push(put(new CylinderGeometry(2.2, 2.2, 0.4, 16), x, 0, 0, 0, 0, Math.PI / 2));
  for (const [g, w] of [[bars, iron], [gilt, GOLD()]] as const) { const o = new Mesh(join([...g]), w); o.castShadow = true; turn.add(o); }
  const axle = new Mesh(join([put(new CylinderGeometry(0.9, 0.9, 42, 10), 0, 0, 0, 0, 0, Math.PI / 2), ...[-1, 1].flatMap(s => [put(box(5, 3, 5), s * 17, -2.2, 0), put(box(2.4, 14, 2.4), s * 16.5, -8, 0, 0, 0, s * 0.45)])]), iron); axle.castShadow = true;
  root.add(turn, axle);
  const pile = new InstancedMesh(join([put(boulder(0.8, 3, 9, 0.3), 0, 0, 0, 0, 0, 0, 1, 0.55, 1), ...Array.from({ length: 14 }, (_, i) => put(new CylinderGeometry(0.15, 0.15, 0.05, 8), Math.sin(i * 2.4) * (0.5 + i * 0.035), 0.42 - i * 0.03, Math.cos(i * 2.4) * (0.5 + i * 0.035), i, 0.5))]), GOLD(), N); pile.frustumCulled = false; root.add(pile);
  let seats: MoverState[] | undefined; const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3();
  const tick: Tick = (_t, _dt, sim) => {
    seats ??= sim.movers.filter(o => o.mover.mode === 'loop'); if (!seats.length) return; const c = seats[0].c, y = c.y - WHEEL.y, z = c.z - WHEEL.z;
    turn.rotation.x = -Math.atan2(y, z); const k = Math.hypot(y, z) / R; turn.scale.set(1, k, k);
    seats.forEach((o, i) => { const f = Math.max(0.001, Math.min(1, (o.c.y - WHEEL.y + R) / (2 * R))), up = o.vel.z < 0 ? 1 : 0.9; pile.setMatrixAt(i, m.compose(p.set(2.1, o.c.y - WHEEL.y + 0.35, o.c.z - WHEEL.z - 0.9), q, s.setScalar(f * 1.25 * up))); }); pile.instanceMatrix.needsUpdate = true;
  };
  root.userData.tick = tick; return root;
}

