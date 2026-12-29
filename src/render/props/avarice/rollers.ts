import { type BufferGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, Quaternion, TorusGeometry, Vector3, type Object3D } from 'three/webgpu';
import { DAM, WHEEL } from '../../../levels/avarice.ts';
import type { MoverState } from '../../../sim/sim.ts';
import { GILT, scanned, shapes, soul } from './place.ts';
import type { Tick } from '../types.ts';
import { boulder, box, join, put, type Rand } from './geo.ts';

const UP = new Vector3(0, 1, 0), ZERO = new Vector3(0, 0, 0);
/** The weights that are really there: each rolls where the sim has it, with souls at its back who change ends when it turns. */
export function rollers(rand: Rand): Object3D {
  const root = new Group(), MEN = 7, FRONT = 16, m = new Matrix4(), q = new Quaternion(), q2 = new Quaternion(), p = new Vector3(), s = new Vector3(), ax = new Vector3();
  const stoneGeo = boulder(1, 4, 3.1, 0.16), hoopGeo = join([0, 1.25, 2.3].map((a, i) => put(new TorusGeometry(1.06, 0.045, 4, 24), 0, 0, 0, a, 0.3 * i)));
  let stones: InstancedMesh, hoops: InstancedMesh, bodies: BufferGeometry[] = []; const men: InstancedMesh[] = []; root.userData.ready = shapes('souls').then(all => { bodies = [0, 1].map(n => all.get(`push${n}`)![0].geometry.clone()); }); let round: MoverState[] = [], pushed: MoverState[] = []; const turned: Quaternion[] = [], heading: number[] = [];
  const front = new InstancedMesh(stoneGeo, scanned('cliff', 0.36, [0.8, 0.74, 0.7]), FRONT); front.castShadow = true; front.frustumCulled = false; front.visible = false; root.add(front);
  const wave = Array.from({ length: FRONT }, (_, i) => ({ back: 1.5 + (i % 8) * 1.5 + rand() * 2, r: (i % 5 - 2) * 2.6 + rand(), size: 1.3 + rand() * 1.8, hop: 1.5 + rand() * 2.6, k: rand() * 6 }));
  const tick: Tick = (time, dt, sim) => {
    if (!stones) {
      round = sim.movers.filter(o => sim.world.solid(o.solid)!.skin === 'weight'); pushed = sim.movers.filter(o => { const w = sim.world.solid(o.solid)!; return w.skin === 'weight' || w.skin === 'iron'; });
      stones = new InstancedMesh(stoneGeo, scanned('cliff', 0.36, [0.8, 0.74, 0.7]), round.length); hoops = new InstancedMesh(hoopGeo, scanned('iron'), round.length); hoops.instanceMatrix = stones.instanceMatrix; stones.castShadow = stones.receiveShadow = true;
      for (const g of bodies) { const o = new InstancedMesh(g, soul('pusher', 0x9a8a7c), Math.ceil(pushed.length * MEN / 2)); o.castShadow = o.receiveShadow = true; men.push(o); } for (const o of [stones, hoops, ...men]) { o.frustumCulled = false; root.add(o); } round.forEach(() => turned.push(new Quaternion())); pushed.forEach(() => heading.push(0));
    }
    round.forEach((o, i) => {
      const r = sim.world.solid(o.solid)!.h.y, v = Math.hypot(o.vel.x, o.vel.z); if (v > 0.01) { ax.set(o.vel.z / v, 0, -o.vel.x / v); turned[i].premultiply(q.setFromAxisAngle(ax, v * dt / r)); }
      stones.setMatrixAt(i, m.compose(p.set(o.c.x, o.c.y, o.c.z), turned[i], s.setScalar(sim.hidden.has(o.solid) ? 0 : r * 1.02)));
    });
    pushed.forEach((o, i) => {
      const w = sim.world.solid(o.solid)!, v = Math.hypot(o.vel.x, o.vel.z), narrow = w.skin === 'iron' && w.h.x < 2.25; if (v > 0.2) heading[i] = Math.atan2(-o.vel.z, o.vel.x);
      const a = heading[i], cx = Math.cos(a), cz = -Math.sin(a), n = sim.hidden.has(o.solid) || o.id.startsWith('ram') || o.id === 'jam' && !o.on ? 0 : narrow ? 2 : MEN; q2.setFromAxisAngle(UP, a);
      for (let j = 0; j < MEN; j++) {
        const back = w.h.x + 0.62 + Math.floor(j / (narrow ? 1 : 4)) * 0.8 + Math.sin(time * 6 + j) * 0.03, side = narrow ? 0 : ((j % 4) - 1.5 + (j > 3 ? 0.5 : 0)) * w.h.x * 0.5;
        const who = i * MEN + j; men[who % 2].setMatrixAt(who >> 1, m.compose(p.set(o.c.x - cx * back - cz * side, o.c.y - w.h.y + Math.abs(Math.sin(time * 5 + j * 2)) * 0.05 * Math.min(1, v), o.c.z - cz * back + cx * side), q2, j < n ? s.setScalar(1) : ZERO));
      }
    });
    stones.instanceMatrix.needsUpdate = true; for (const o of men) o.instanceMatrix.needsUpdate = true;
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
export function wheel(W: typeof WHEEL, name: string): Object3D {
  const root = new Group(), turn = new Group(), N = W.cars, R = W.r, H = W.w / 2 + 0.5, chord = 2 * R * Math.sin(Math.PI / N), iron = scanned('iron'), gilt: BufferGeometry[] = [], bars: BufferGeometry[] = [];
  for (const x of [-H, H]) for (let i = 0; i < N; i++) {
    const a = i * 2 * Math.PI / N, mid = a + Math.PI / N, rm = R * Math.cos(Math.PI / N);
    bars.push(put(box(0.34, 0.6, chord + 0.3), x, Math.sin(mid) * rm, Math.cos(mid) * rm, 0, -(mid - Math.PI / 2)));
    bars.push(put(box(0.26, R - 0.4, 0.42), x, Math.sin(a) * R / 2, Math.cos(a) * R / 2, 0, Math.PI / 2 - a));
    gilt.push(put(new CylinderGeometry(0.62, 0.62, 0.5, 8), x, Math.sin(a) * R, Math.cos(a) * R, 0, 0, Math.PI / 2), put(new TorusGeometry(R * 0.55, 0.09, 5, 6, 2 * Math.PI / N), x, 0, 0, Math.PI / 2, 0, a));
  }
  bars.push(put(new CylinderGeometry(1.5, 1.5, H * 2 + 1.4, 12), 0, 0, 0, 0, 0, Math.PI / 2)); for (const x of [-H - 0.5, H + 0.5]) gilt.push(put(new CylinderGeometry(2.2, 2.2, 0.4, 16), x, 0, 0, 0, 0, Math.PI / 2));
  for (const [g, w] of [[bars, iron], [gilt, GILT()]] as const) { const o = new Mesh(join([...g]), w); o.castShadow = true; turn.add(o); }
  // The axle runs into the rock: from wall to wall for the great wheel, from the nearer wall for the high one.
  const x0 = W.x ? 0 : -21, x1 = 21 - W.x, piers = W.x ? [x1 - 3] : [-17, 17], hold: BufferGeometry[] = [put(new CylinderGeometry(0.9, 0.9, x1 - x0, 10), (x0 + x1) / 2, 0, 0, 0, 0, Math.PI / 2)];
  for (const x of piers) hold.push(put(box(5, 3, 5), x, -2.2, 0), put(box(2.4, 14, 2.4), x, -8, 0, 0, 0, Math.sign(x) * 0.45)); const axle = new Mesh(join(hold), iron); axle.castShadow = true;
  root.add(turn, axle);
  const pile = new InstancedMesh(join([put(boulder(0.8, 3, 9, 0.3), 0, 0, 0, 0, 0, 0, 1, 0.55, 1), ...Array.from({ length: 14 }, (_, i) => put(new CylinderGeometry(0.15, 0.15, 0.05, 8), Math.sin(i * 2.4) * (0.5 + i * 0.035), 0.42 - i * 0.03, Math.cos(i * 2.4) * (0.5 + i * 0.035), i, 0.5))]), scanned('gold', 0.6), N); pile.frustumCulled = false; root.add(pile);
  let seats: MoverState[] | undefined; const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3();
  const tick: Tick = (_t, _dt, sim) => {
    seats ??= sim.movers.filter(o => o.id.startsWith(name)); if (!seats.length) return; const c = seats[0].c, y = c.y - W.y, z = c.z - W.z;
    turn.rotation.x = -Math.atan2(y, z); const k = Math.hypot(y, z) / R; turn.scale.set(1, k, k);
    seats.forEach((o, i) => { const f = Math.max(0.001, Math.min(1, (o.c.y - W.y + R) / (2 * R))); pile.setMatrixAt(i, m.compose(p.set(W.w / 2 - 0.9, o.c.y - W.y + 0.35, o.c.z - W.z - 0.9), q, s.setScalar(f * 1.25))); }); pile.instanceMatrix.needsUpdate = true;
  };
  root.userData.tick = tick; return root;
}
/** What the two loosed weights leave behind: the walls of the lit tower in pieces, and a wedge knocked flat. */
export function wreck(rand: Rand): Object3D {
  const root = new Group(), T = 1.5, m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), ax = new Vector3(), D = Math.PI / 180;
  // Where each weight breaks through: the middle of the wall, and the way it was travelling.
  const e = [Math.sin(32 * D), Math.cos(32 * D)], hits: [string, string, number, number, number, number, number][] = [
    ['ram-rim', 'iron', 31.4 * e[0], 0, 31.4 * e[1], -e[0], -e[1]], ['ram-hub', 'marble', 31.4 * e[0], 0, 31.4 * e[1], e[0] * -0.7, e[1] * -0.7],
    ['ram-east', 'masonry', 0, 20, DAM, 0, 1], ['ram-struck', 'iron', 0, 20, DAM - 1.4, 0, 1], ['ram-high', 'marble', 0, 20, DAM - 2.8, 0, 1], ['ram-vault', 'marble', 0, 20, -208.5, 0, -1], ['struck', 'weight', 0, 20, -214.7, 0, 1]];
  const burst = hits.map(([id, look, x, y, z, ox, oz], n) => {
    const count = 46, stone = new InstancedMesh(boulder(1, 1, 4 + n, 0.35), scanned(look === 'iron' ? 'iron' : look === 'marble' ? 'pale' : look === 'masonry' ? 'block' : 'cliff', 0.3), count); stone.castShadow = true; stone.frustumCulled = false; stone.visible = false; root.add(stone);
    const bits = Array.from({ length: count }, () => { const side = (rand() - 0.5) * 8.6, far = 3 + rand() * 7; return { x: x + side * oz, z: z - side * ox, floor: y, y: rand() * 7.5, dx: far * ox + side * 0.35 * oz, dz: far * oz - side * 0.35 * ox, size: 0.18 + rand() * 0.36, spin: 4 + rand() * 9, kick: 1 + rand() * 4 }; });
    return { id, stone, bits, t: -1 };
  });
  const at = (r: number, a: number) => [r * Math.sin(a * D), 0, r * Math.cos(a * D), a * D] as const, wedges = ([['ram-rim', ...at(29.6, 100.2)], ['ram-hub', 7.4 * Math.sin(48 * D), 0, 7.4 * Math.cos(48 * D), 138 * D], ['ram-east', 13.8, 20, -212, 0], ['ram-high', -13, 31, -209.4, 0], ['ram-vault', 0, 20, -203, 0]] as const).map(([id, x, y, z, yaw]) => {
    const w = new Mesh(facetWedge(), scanned('timber')); w.position.set(x, y, z); w.rotation.y = yaw; w.castShadow = true; root.add(w); return { id, w };
  });
  const tick: Tick = (_t, dt, sim) => {
    for (const w of wedges) { const out = sim.fired.has(`wedge-${w.id}`); w.w.rotation.z += ((out ? 1.35 : 0) - w.w.rotation.z) * Math.min(1, dt * 9); }
    for (const b of burst) {
      if (!sim.fired.has(b.id === 'struck' ? b.id : `burst-${b.id}`)) { b.t = -1; b.stone.visible = false; continue; } if (b.t >= T) continue; b.t = b.t < 0 ? 0 : b.t + dt; b.stone.visible = true; const u = Math.min(1, b.t / T), e = 1 - (1 - u) ** 2;
      b.bits.forEach((o, i) => b.stone.setMatrixAt(i, m.compose(p.set(o.x + o.dx * e, o.floor + Math.max(o.size * 0.4, o.y + o.kick * b.t - 9 * b.t * b.t), o.z + o.dz * e), q.setFromAxisAngle(ax.set(1, 0.4, 0.3).normalize(), o.spin * e), s.setScalar(o.size)))); b.stone.instanceMatrix.needsUpdate = true;
    }
  };
  root.userData.tick = tick; return root;
}
const facetWedge = () => join([put(box(2.6, 1.1, 0.9), 0, 0.5, 0, 0, 0, 0.3), put(box(0.22, 2.6, 0.22), -1, 1.4, 0, 0, 0, 0.35), put(box(0.3, 0.3, 1.3), -1.45, 2.6, 0)]);
