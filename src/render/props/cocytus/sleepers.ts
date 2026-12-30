import { type BufferGeometry, Group, Matrix4, Mesh, MeshBasicNodeMaterial, Quaternion, Shape, ShapeGeometry, Vector3 } from 'three/webgpu';
import { local, polar, SLEEPER, yawAt } from '../../../levels/cocytus/plan.ts';
import { CLEFTS } from '../../../levels/cocytus/sleepers.ts';
import * as F from '../../forms.ts';
import type { Tick } from '../types.ts';
import { berg, hung } from './matter.ts';
import { Arm, hide, solid } from './giants.ts';
import { add, block, cut, egg, join, limb, type Part, skinField } from './sculpt.ts';
type P3 = [number, number, number];

/** The giant asleep on his back, carved to the boxes that are walked. In his frame: x toward his feet, z out from the well. */
export function sleepers(rand: () => number): Group {
  const G = new Group(), body = new Group(), o = polar(SLEEPER.a, SLEEPER.r); body.position.set(o.x, 0, o.z); body.rotation.y = yawAt(SLEEPER.a); G.add(body);
  const legs: Part[] = [-1, 1].flatMap(s => { const z = s * 3.5; return [
    add(block([18.2, 2.6, z], [1.9, 3.35, 1.95], 1), 0.8), add(egg([19, 5, z * 1.06], [1, 1.3, 1.5]), 0.6), add(limb([17.4, 1.7, z], [8.6, 1.8, z], 1.5, 1.85), 1), add(block([12, 1.4, z], [4.8, 2.12, 1.7], 0.9), 0.8),
    add(egg([8, 2.2, z], [2, 2.3, 2]), 0.8), add(block([3.4, 1.8, z], [4.6, 2.75, 2.35], 1.1), 0.9), add(limb([7, 2, z], [-2, 2, z * 0.9], 2.1, 2.7), 1)]; });
  const still = solid(skinField(hide(join([...legs, add(egg([-4, 1, 0], [6, 3.4, 6]), 1.4), add(egg([-14, 1.6, 0], [6, 3.6, 7.8]), 1.4), add(egg([-15.4, 3.4, -8.2], [2.7, 2.7, 2.5]), 0.9), add(egg([-15.4, 3.4, 8.2], [2.7, 2.7, 2.5]), 0.9), add(limb([-15, 3, 8.6], [-7, 1.4, 11], 2, 1.5), 0.8), add(limb([-7, 1.4, 11], [1, 1, 10], 1.4, 1), 0.6),
    add(limb([-18, 3, 0], [-23, 3.2, 0], 2.5, 2.3), 1)]), 0.13, 0.06), [-24, -1, -12], [21, 7.5, 13.5], 0.36));
  // The head is thrown back and the beard has run down over the stone. No face is turned to anyone.
  const hair = (n: number, a: (t: number) => P3, b: (t: number) => P3, r: number) => Array.from({ length: n }, (_, i) => add(limb(a(i / (n - 1)), b(i / (n - 1)), r, r * 0.4), 0.25));
  const head = solid(skinField(hide(join([add(egg([-25.2, 3.4, 0], [3.1, 3.7, 3.3]), 0.8), add(block([-25, 5.2, 0], [2.7, 2.05, 3], 1.4), 0.9), add(limb([-24.4, 6.9, 0], [-25.6, 7, 0], 0.5, 0.35), 0.4), cut(egg([-26, 7.2, 1.1], [0.6, 0.35, 0.7]), 0.4), cut(egg([-26, 7.2, -1.1], [0.6, 0.35, 0.7]), 0.4),
    ...hair(9, t => [-22.8, 5.6, (t - 0.5) * 4], t => [-19.6, 3.6 + Math.sin(t * Math.PI) * 1.4, (t - 0.5) * 7], 0.7), ...hair(11, t => [-26.6, 5, (t - 0.5) * 5.4], t => [-30.6 - Math.sin(t * Math.PI) * 1.4, 0.2, (t - 0.5) * 10], 0.85)]), 0.07, 0.05), [-33.5, -0.6, -7], [-17.6, 8.6, 7], 0.28));
  const belly = solid(skinField(hide(join([add(block([-5, 2.4, 0], [5, 2.55, 6], 1.9)), add(egg([-5, 1.6, 0], [5.8, 3.4, 6.9]), 1), cut(egg([-3.2, 5.2, 0], [0.5, 0.5, 0.45]), 0.4)]), 0.1, 0.05), [-11.5, -2.2, -7.6], [1.6, 6, 7.6], 0.36));
  const breast = solid(skinField(hide(join([add(block([-13.8, 3.3, 0], [4.9, 3.45, 7.3], 2)), add(egg([-13.4, 4.6, -3.6], [4, 2.2, 3.3]), 0.7), add(egg([-13.4, 4.6, 3.6], [4, 2.2, 3.3]), 0.7), cut(limb([-17.6, 7, 0], [-9.6, 7, 0], 0.3), 0.8), ...[-1, 1].flatMap(s => [0, 1, 2].map(i => cut(limb([-10.4 + i * 0.2, 5.6 - i * 1.5, s * 3.6], [-9.2, 4.4 - i * 1.5, s * 6.4], 0.16), 0.5)))]), 0.12, 0.05), [-20.4, -2.8, -8.6], [-7.6, 7.9, 8.6], 0.36));
  const arm = new Arm([-15.4, 4.4, -8.4], [0, 1, -0.5]), hand = solid(skinField(hide(join([add(block([0, 0, 0], [1.9, 0.75, 1.9], 0.7)), ...[-1.35, -0.45, 0.45, 1.35].map((x, i) => add(limb([x, 0, 1.4], [x * 1.12, -0.75, 3.1 - Math.abs(i - 1.5) * 0.25], 0.5, 0.36), 0.25)), add(limb([1.7, 0, -0.4], [2.6, -0.6, 1.1], 0.5, 0.4), 0.4)]), 0.05, 0.03), [-3.2, -1.8, -2.8], [3.6, 1.4, 4], 0.17));
  hand.rotation.y = 0; arm.hand.add(hand); body.add(still, head, belly, breast, arm.root);

  // The clefts: a black split in the rock with rime grown round it the way the wind has gone, and ice in the throat of it until he breaks it out.
  const clefts = CLEFTS.map(c => {
    const g = new Group(), q = local(SLEEPER.a, c.x, c.r, c.y); g.position.set(q.x, q.y, q.z); g.rotation.y = yawAt(SLEEPER.a) + (c.out > 0 ? 0 : Math.PI);
    const slit = new Shape(), side = (d: number) => Array.from({ length: 9 }, (_, i): [number, number] => { const t = i / 8; return [d * (0.12 + Math.sin(Math.PI * Math.min(1, t * 1.06)) ** 0.8 * 0.62 + rand() * 0.16) + Math.sin(t * 5) * 0.16, -1.9 + t * 4.5]; });
    [...side(-1), ...side(1).reverse()].forEach(([x, y], i) => i ? slit.lineTo(x, y) : slit.moveTo(x, y)); const dark = new Mesh(new ShapeGeometry(slit), new MeshBasicNodeMaterial({ color: 0x010203 })); dark.position.z = -0.12; g.add(dark);
    // Feathers of ice, all leaning out along the wind.
    const rime: BufferGeometry[] = [], up = new Vector3(0, 1, 0), way = new Vector3(), M = new Matrix4(), turn = new Quaternion(), spike = (x: number, y: number, z: number, l: number, w: number) => { const g0 = F.crystalGeo(rand, l, w); M.compose(new Vector3(x, y, z), turn.setFromUnitVectors(up, way.normalize()), new Vector3(1, 1, 1)); rime.push(g0.applyMatrix4(M)); };
    for (let i = 0; i < 130; i++) { const t = rand(), d = rand() < 0.5 ? -1 : 1, off = rand() ** 1.8, x = d * (0.42 + Math.sin(Math.PI * t) * 0.42 + off * 1.1), l = (0.25 + rand() ** 3 * 1.5) * (1 - off * 0.6); way.set(d * (0.25 + rand() * 0.5), (t - 0.3) * 0.5 + (rand() - 0.5) * 0.4, 0.8 + rand() * 0.5); spike(x, -1.8 + t * 4.7, -0.25, l, 0.035 + l * 0.05); }
    const frost = new Mesh(F.merge(rime), hung); frost.castShadow = frost.receiveShadow = true; g.add(frost);
    // What stops it: old ice to the very top, bulging out of the split.
    const plug = solid(skinField(hide(join([0, 1, 2, 3, 4, 5].map(i => add(egg([(rand() - 0.5) * 0.3, -1.5 + i * 0.78, 0.02], [0.42 + Math.sin(Math.PI * (i + 0.7) / 6.5) * 0.5, 0.62, 0.34 + rand() * 0.16]), 0.3))), 0.16, 0.09), [-1.4, -2.3, -0.7], [1.4, 3.3, 0.9], 0.1), berg); g.add(plug); G.add(g); return { id: c.id, plug };
  });

  const mid = local(SLEEPER.a, -4, 150), toBody = new Vector3();
  G.userData.tick = ((_time, dt, sim) => {
    const P = sim.player.p; G.visible = Math.hypot(P.x - mid.x, P.z - mid.z) < 75 && P.y > -12; if (!G.visible) return;
    const lift = (id: string, top: number) => { const m = sim.movers.find(q => q.id === id); return m ? m.c.y + sim.world.solid(m.solid)!.h.y - top : 0; };
    const a = lift('belly', 5), b = lift('breast', 6.8); belly.position.y = a; breast.position.y = b; head.position.y = b * 0.06;
    const w = sim.movers.find(q => q.id === 'brush'); if (w) { toBody.set(w.c.x, w.c.y, w.c.z); body.worldToLocal(toBody); arm.hand.position.copy(toBody); arm.reach(toBody.clone().add(new Vector3(-0.6, 0.6, -1.6)), new Vector3(-15.4, 5 + b * 0.7, -8.4)); }
    for (const c of clefts) c.plug.visible = !sim.isOn(c.id);
  }) as Tick;
  return G;
}
