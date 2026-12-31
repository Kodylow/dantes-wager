import { expect, it } from 'vitest';
import { Frustum, InstancedBufferGeometry, InstancedMesh, Matrix4, PerspectiveCamera, Sphere, Vector3 } from 'three/webgpu';
import { LEVELS } from '../../levels/index.ts';
import { Sim } from '../../sim/sim.ts';
import { Hands, prints } from './hands.ts';
import { Env } from './env.ts';
import { Particles } from './particles.ts';
import { Irons } from './irons.ts';
import { Rings } from './rings.ts';

it('submits only the used particle prefix and reclaims idle pools', () => {
  const env = new Env(LEVELS.gate.mood), p = new Particles(env), g = p.mesh.geometry as InstancedBufferGeometry;
  expect(g.instanceCount).toBe(1); // warm-up before the first flush
  let total = 0;
  for (let i = 0; i < 120; i++) {
    env.clock.value = i / 60;
    if (i % 15 === 0) { p.emit(); p.emit(); }
    p.flush(); total += g.instanceCount;
  }
  expect(total).toBe(1080);
  env.clock.value = 4; p.flush(); expect(p.mesh.visible).toBe(false);
  p.emit(); p.flush(); expect(g.instanceCount).toBe(1);
});

it('does not rewrite idle grapple rings and links', () => {
  const level = Object.values(LEVELS).find(l => l.rings?.length)!;
  const sim = new Sim(level), irons = new Irons(sim), [rings, links] = irons.meshes as InstancedMesh[];
  const v = links.instanceMatrix.version;
  for (let i = 0; i < 60; i++) irons.update(sim, 1 / 60);
  const target = level.rings![0];
  sim.swing.at = target; irons.update(sim, 1 / 60);
  expect(irons.meshes[2].position).toEqual(new Vector3(target.p.x, target.p.y, target.p.z));
  expect(links.instanceMatrix.version).toBe(v);
  sim.player.air.swing = { ...target, len: 3, pull: false, t: 0, met: [] };
  irons.update(sim, 1 / 60); sim.player.air.swing = null; irons.update(sim, 0.4);
  expect(links.instanceMatrix.version).toBeGreaterThan(v);
  const mat = new Matrix4(), sphere = new Sphere();
  for (const mesh of [rings, links]) {
    expect(mesh.frustumCulled).toBe(true);
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, mat); sphere.copy(mesh.geometry.boundingSphere!).applyMatrix4(mat);
      expect(sphere.center.distanceTo(mesh.boundingSphere!.center) + sphere.radius).toBeLessThanOrEqual(mesh.boundingSphere!.radius);
    }
  }
});

it('keeps delayed births across wrap, trims expired tails and preserves the next write index', () => {
  const env = new Env(LEVELS.gate.mood), p = new Particles(env, 4), g = p.mesh.geometry as InstancedBufferGeometry;
  p.p.life = 0.1; p.emit(); p.emit(); p.emit(); p.flush();
  p.p.delay = 1; p.emit(); p.p.delay = 0; p.p.life = 3; p.emit(); p.flush();
  env.clock.value = 0.5; p.flush(); expect(g.instanceCount).toBe(4);
  env.clock.value = 1.5; p.flush(); expect(g.instanceCount).toBe(1);
  p.p.x = 7; p.emit(); p.flush(); expect(g.instanceCount).toBe(2);
  expect(g.getAttribute('pBorn').getX(1)).toBe(7);
});

it('keeps the entire moving checkpoint column and blast in view after a camera reversal', () => {
  const sim = new Sim(LEVELS.gate), env = new Env(sim.level.mood), rings = new Rings(env);
  rings.update(sim, true); expect(rings.columns.frustumCulled).toBe(false);
  rings.grace({ x: 0, y: 0, z: 20 }); rings.update(sim);
  const camera = new PerspectiveCamera(65, 1, 0.1, 200);
  const view = () => {
    camera.updateMatrixWorld();
    return new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  };
  for (const m of [rings.marks, rings.columns]) {
    expect(m.frustumCulled).toBe(true); expect(view().intersectsObject(m)).toBe(false);
  }
  expect(rings.columns.boundingSphere.containsPoint(new Vector3(0.75, 7, 21.1))).toBe(true);
  camera.rotateY(Math.PI); expect(view().intersectsObject(rings.columns)).toBe(true);
  env.clock.value = 5; rings.blast(sim, { x: 0, y: 100, z: -12 }, 4); rings.update(sim);
  expect(rings.columns.boundingSphere.containsPoint(new Vector3(2.99, 112.8, -12))).toBe(true);
  expect(rings.marks.boundingSphere.containsPoint(new Vector3(5.2, 100.05, -17.2))).toBe(true);
});

it('bounds every active hand print including its maximum shift and hides empty walls', () => {
  const sim = new Sim(LEVELS.gate), first = prints(sim).of.find(s => sim.world.present(s.id))!;
  Object.assign(sim.player.p, first.c);
  const hands = new Hands(new Env(sim.level.mood), sim);
  const mesh = hands.mesh!, g = mesh.geometry as InstancedBufferGeometry, at = g.getAttribute('hAt');
  expect(g.instanceCount).toBeGreaterThan(0);
  for (let i = 0; i < g.instanceCount; i++) {
    const d = g.boundingSphere!.center.distanceTo(new Vector3().fromBufferAttribute(at, i));
    expect(d + 1.52).toBeLessThan(g.boundingSphere!.radius);
  }
  const x = sim.player.p.x; sim.player.p.x += 1e5;
  hands.update(sim); expect(mesh.visible).toBe(false);
  sim.player.p.x = x;
  for (let i = 0; i < 20; i++) hands.update(sim);
  expect(mesh.visible).toBe(true);
});
