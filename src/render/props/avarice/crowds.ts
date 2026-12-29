import { Group, InstancedMesh, Matrix4, Mesh, PointLight, Quaternion, RingGeometry, SphereGeometry, TorusGeometry, MeshBasicNodeMaterial, Vector3, type BufferGeometry, type Object3D } from 'three/webgpu';
import { cameraPosition, instanceIndex, positionLocal, positionWorld, sin, time, uniform, vec3 } from 'three/tsl';
import type { Tick } from '../types.ts';
import { JOUST } from '../../../levels/avarice.ts';
import { BOWL } from '../../../levels/avarice/layout.ts';
import { scanned, shapes, soul } from './place.ts';
import { boulder, join, box, put, type Rand } from './geo.ts';

const D = Math.PI / 180, clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** Both colours of soul: the hoarders are tonsured and pale, the squanderers rust-dark (7.39, 7.57). */
const ph = instanceIndex.toFloat().mul(2.399), heave = positionLocal.add(vec3(sin(time.mul(3.1).add(ph)).mul(0.05).mul(positionLocal.y), sin(time.mul(6.2).add(ph)).mul(0.02), 0));

interface Weight { off: number; dr: number; size: number; spin: number }
/** Where the front weights touch the heap that every meeting has left in the north. */
const CLASH = 168.6;
/** One crowd: weights strung along an arc, each with souls packed behind it. Positions are set by one angle, the front of the crowd. */
class Crowd {
  root = new Group(); private stones: InstancedMesh; private hoops: InstancedMesh; private men: Group; readonly ready: Promise<void>; private w: Weight[] = [];
  private r: number; private side: 1 | -1;
  /** `side` 1 is the east crowd, which rolls north with rising angle; -1 mirrors it. */
  constructor(rand: Rand, r: number, y: number, side: 1 | -1, size: number, span: number, count: number, width: number) {
    this.r = r; this.side = side;
    for (let i = 0; i < count; i++) this.w.push({ off: i / count * span, dr: i ? (rand() - 0.5) * width : 0, size: size * (i ? 0.62 + rand() * 0.45 : 1), spin: rand() * 6 });
    const geo = join([boulder(1, size > 5 ? 6 : 4, side * 7.3), ...Array.from({ length: 3 }, (_, i) => put(box(0.5, 0.34, 0.4), Math.cos(i * 2.1) * 0.86, Math.sin(i * 2.1) * 0.86, (i - 1) * 0.4, 0, 0, i * 2.1))]);
    this.stones = new InstancedMesh(geo, scanned('cliff', 0.36, [0.8, 0.74, 0.7]), count); this.stones.castShadow = this.stones.receiveShadow = true; this.stones.frustumCulled = false;
    // Hoops and staples: these are weights that somebody once wanted to keep.
    this.hoops = new InstancedMesh(join([0, 1.25, 2.3].flatMap((a, i) => [put(new TorusGeometry(1.1, 0.035, 4, 26), 0, 0, 0, a, 0.3 * i), put(box(0.16, 0.2, 0.1), Math.cos(a) * 1.12, 0, -Math.sin(a) * 1.12, a)])), scanned('iron'), count); this.hoops.instanceMatrix = this.stones.instanceMatrix;  this.hoops.frustumCulled = false; this.root.add(this.hoops);
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), poses: Matrix4[] = [];
    // Souls stand behind their weight, that is, further from the front.
    this.w.forEach(w => { const n = Math.round(w.size * w.size * 1.9 + w.size * 7 + 4); for (let j = 0; j < n; j++) { const back = w.off + (w.size * 0.95 + 0.2 + Math.floor(j / Math.max(2, w.size * 2.1)) * 0.75 + rand() * 0.3) / r / D, rr = r + w.dr + (rand() - 0.5) * w.size * 2, a = -back * D * side, s = 0.94 + rand() * 0.16;
      q.setFromAxisAngle(up, a + (side > 0 ? 0 : Math.PI) + (rand() - 0.5) * 0.3); poses.push(m.compose(new Vector3(rr * Math.sin(a), 0, rr * Math.cos(a)), q, new Vector3(s, s, s)).clone()); } });
    // Two strides, dealt out by turns, or a crowd marches in step.
    this.men = new Group(); this.ready = shapes('souls').then(all => { for (const n of [0, 1]) for (const { geometry } of all.get(`far${n}`) ?? []) { const mine = poses.filter((_, i) => i % 2 === n), men = new InstancedMesh(geometry.clone(), side > 0 ? soul('spender', 0x7a4a34, heave) : soul('miser', 0x9c9489, heave), mine.length); mine.forEach((p, i) => men.setMatrixAt(i, p)); men.receiveShadow = true; men.computeBoundingSphere(); this.men.add(men); } });
    this.root.add(this.stones, this.men); this.root.position.y = y;
  }
  /** Put the front of the crowd at `front` degrees, 0 south to 180 north on its own side. */
  set(front: number, jolt = 0) {
    const m = new Matrix4(), q = new Quaternion(), ax = new Vector3(), p = new Vector3(), s = new Vector3();
    this.w.forEach((w, i) => { const a = (front - w.off) * D * this.side, r = this.r + w.dr; ax.set(-Math.sin(a), 0, -Math.cos(a)); const roll = this.side * (front - w.off) * D * r / w.size; q.setFromAxisAngle(ax, roll + w.spin); p.set(r * Math.sin(a), w.size * 0.96 + jolt * Math.abs(Math.sin(i * 7.7)) * 0.5, r * Math.cos(a)); this.stones.setMatrixAt(i, m.compose(p, q, s.setScalar(w.size))); });
    this.stones.instanceMatrix.needsUpdate = true; this.men.rotation.y = front * D * this.side;
  }
}
/** Out to the clash, a shudder, and back: "each one turned backward, rolling retrograde" (7.29). */
export function dance(t: number, period: number, near: number, far: number) { const u = (t % period) / period, e = (x: number) => x * x * (3 - 2 * x) * 0.4 + x * 0.6; return u < 0.5 ? near + (far - near) * e(u * 2) ** 1.25 : far - (far - near) * e((u - 0.5) * 2) ** 0.8; }

export function crowds(rand: Rand): Object3D {
  const root = new Group(), low = [1, -1].map(s => new Crowd(rand, 38.5, BOWL.moat, s as 1 | -1, 3, 77, 7, 5)), high = [1, -1].map(s => new Crowd(rand, 80.5, BOWL.terrace, s as 1 | -1, 8, 80, 4, 1.6));
  for (const c of [...low, ...high]) root.add(c.root); root.userData.ready = Promise.all([...low, ...high].map(c => c.ready));
  // The lurid circle (7.31): light with no fire under it.
  const heat = uniform(1), g = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); g.colorNode = vec3(0.95, 0.47, 0.1).mul(heat); g.opacityNode = positionWorld.sub(cameraPosition).length().mul(0.0022).clamp(0.03, 0.16);
  const ring = new Mesh(new RingGeometry(31.5, 62, 96), g); ring.rotation.x = -Math.PI / 2; ring.position.y = BOWL.moat + 0.6; root.add(ring);
  const lamp = new PointLight(0xff9a3a, 500, 120, 1.45); lamp.position.set(0, 26, 0); root.add(lamp);
  // The heap in the north: weights jammed there by every meeting before this one.
  const jammed: BufferGeometry[] = []; for (const [a, r, y, k] of [[175.4, 81.5, 41, 5.4], [186, 81.8, 42, 5.6], [178, 84, 49, 4.6], [191.6, 82, 40, 4.4], [170.8, 83.5, 47, 3.8], [184, 84, 52, 4], [172, 79.5, 38.6, 3]] as const) { const [x, z] = [r * Math.sin(a * D), r * Math.cos(a * D)]; jammed.push(put(boulder(k, 5, a), x, y, z)); }
  const heap = new Mesh(join(jammed), scanned('cliff', 0.36, [0.8, 0.74, 0.7])); heap.castShadow = heap.receiveShadow = true; root.add(heap);
  // Where the two mountains meet: dust, thrown up and hanging.
  const dust = Array.from({ length: 18 }, (_, i) => { const m = new MeshBasicNodeMaterial({ color: 0x7a5230, transparent: true, opacity: 0, depthWrite: false }), o = new Mesh(new SphereGeometry(1, 12, 9), m), s = i % 2 ? 1 : -1; o.visible = false; root.add(o); return { o, m, a: s * (0.06 + rand() * 0.1), r: 73 + rand() * 13, v: 4 + rand() * 9, k: rand() * 0.3 }; });
  let front = 96, jam = 0, since = -1;
  const tick: Tick = (time, dt, sim, scene) => {
    // From the crag and the gorge the crowds are out of sight.
    const seen = sim.player.p.z < 96 && sim.player.p.z > -150 || !!scene; for (const c of [...low, ...high]) c.root.visible = seen;
    const P = sim.player.p, id = scene?.id, shot = scene?.shot ?? 0, u = scene?.u ?? 0; let L = dance(sim.time, 46, 34, 172) + 5;
    if (id === 'avarice-dance') L = shot === 2 ? 100 + 8 * u : 84 + 12 * u;
    for (const c of low) c.set(L); heat.value = 0.85 + 0.15 * Math.sin(time * 0.7);
    let want = dance(sim.time + 9, 64, 90, 150), quick = 0.6;
    if (!scene && P.y > 50) {
      // While you run the high road they keep a little behind on your side, and come to meet you on the other.
      const a = (Math.atan2(P.x, P.z) / D + 360) % 360, r = Math.hypot(P.x, P.z);
      if (r < 72 && a > JOUST.from - 12 && a <= 187) { want = clamp(a + 3, 86, CLASH); quick = 3; }
      if (r < 88 && a > 168 && a < 195) { want = CLASH; quick = 3; }
    }
    if (sim.seenScenes.has('avarice-clash') && !sim.seenScenes.has('avarice-fortune')) want = CLASH - 1.5;
    if (id === 'avarice-clash') {
      front = shot === 0 ? 150 + 13 * u : shot === 1 ? 156 + 11 * u : u < 0.12 ? 162 + (CLASH - 162) * (u / 0.12) ** 2 : CLASH - 2.6 * Math.sin(Math.min(1, (u - 0.12) * 5) * Math.PI * 0.5);
      want = front; since = shot === 2 ? (u - 0.12) * 7 : -1; jam = shot === 2 && u > 0.12 ? Math.exp(-(u - 0.12) * 9) : 0;
    } else { jam *= Math.exp(-dt * 3); if (since >= 0) since += dt; }
    if (id === 'avarice-fortune') { front = want = shot === 1 ? 150 - 3 * u : CLASH - 12; }
    if (sim.seenScenes.has('avarice-fortune')) { want = dance(sim.time, 64, 90, CLASH); quick = 0.5; }
    for (const d of dust) { const q = (since - d.k) / 8; d.o.visible = q > 0 && q < 1; if (!d.o.visible) continue; const e = 1 - (1 - q) ** 3; d.o.position.set(d.r * Math.sin(Math.PI + d.a * (1 + e)), 42 + d.v * 1.6 * e, d.r * Math.cos(Math.PI + d.a * (1 + e))); d.o.scale.setScalar(2 + e * 7); d.m.opacity = 0.2 * (1 - q) ** 1.5; }
    front += (want - front) * (1 - Math.exp(-dt * quick)); front = clamp(front, 86, CLASH); for (const c of high) c.set(front, jam);
  };
  root.userData.tick = tick;
  return root;
}
