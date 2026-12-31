import { Texture, TextureLoader, Matrix4, Vector3, Quaternion, PerspectiveCamera, Frustum, Scene, type Mesh, type InstancedBufferGeometry } from 'three/webgpu';
import { expect, it, vi } from 'vitest';
import { LEVELS } from '../../levels/index.ts';
import { World } from '../../sim/world.ts';
import { Env } from '../fx/env.ts';
import { Sim } from '../../sim/sim.ts';
import { Hornets } from './hornets.ts';
import { Coin } from './coin.ts';
import { Vise } from './vise.ts';
import { Weight } from './weight.ts';
import { Shaft } from './shaft.ts';
import { Gore } from '../horde/gore.ts';
import { Blood, STAIN } from './blood.ts';
import { Airs } from './air.ts';
import { Turf } from './turf.ts';
import { Quake } from './quake.ts';
import { Scuffs, MARK } from './scuffs.ts';

const p = { x: 0, y: 1, z: 0 }, d = { x: 1, y: 0, z: 0 };
const count = (m: Mesh) => m.visible ? (m.geometry as InstancedBufferGeometry).instanceCount : 0;
it('submits only written ribbons, sheets and marks, keeping delayed slots and wrapped tails', () => {
  const b = new Blood(new Env(LEVELS.gym.mood), { floor: () => null, stone: () => null, backed: () => false });
  b.spray(p, d, 10, 3, 1, 0, 1, 0);
  b.sheet(p, d, p, 3, 1, 0, 2);
  b.stain(STAIN.pool, p, 1, 0, 0, 0, 1, 0, 1, 1);
  b.update(0.1);
  const counts = () => [b.jets, b.veils, b.stains].map(count);
  expect(counts()).toEqual([74, 1, 1]);
  b.update(1.95);
  expect(counts()).toEqual([74, 1, 1]);
  b.spray(p, d, 751, 3, 1, 0, 1, 0);
  b.update(0);
  expect(count(b.jets)).toBe(1500);
  b.update(5);
  b.spray(p, d, 1, 3, 1, 0, 1, 0);
  b.update(0);
  expect(counts()).toEqual([2, 0, 1]);
});
it('restarts the air draw at one puff after a quiet interval', async () => {
  const a = new Airs(new Env(LEVELS.gym.mood));
  const load = vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new Texture());
  try {
    await a.fetch('./');
    const puff = () => a.puff('fall', p, d, 1, 1, [1, 1, 1], 0);
    puff(); puff(); a.update(0.1);
    expect(count(a.mesh)).toBe(2);
    a.update(3);
    expect(count(a.mesh)).toBe(0);
    puff(); a.update(0.1);
    expect(count(a.mesh)).toBe(1);
  } finally {
    load.mockRestore();
    a.dispose();
  }
});
it('submits only the launched clods, slabs and surface marks', () => {
  const e = new Env(LEVELS.gym.mood);
  const turf = new Turf(e, () => ({ y: 0, wet: 0, flat: 0 })), quake = new Quake(e, [1, 1, 1]), scuffs = new Scuffs(e);
  quake.hit(p, 4, () => null);
  quake.update();
  expect(count(quake.mesh)).toBe(0);
  turf.burst(p, d, 1, 1);
  quake.hit(p, 4, () => 0);
  scuffs.put(MARK.scrape, p, 1, 0, 0, 0, 1, 0, 1, 1, 1);
  turf.update(); quake.update(); scuffs.update();
  expect([turf, quake, scuffs].map(q => count(q.mesh))).toEqual([76, 37, 1]);
  turf.dispose();
});
it('keeps late horde splashes through landing and persistent marks after the drops are gone', () => {
  const g = new Gore(new Scene(), new World(LEVELS.gym.solids));
  const counts = () => g.meshes.map(count);
  expect(counts()).toEqual([1, 1]);
  for (let i = 0; i < 4; i++) g.update(0.25);
  expect(counts()).toEqual([0, 0]);
  g.crown(p, 1);
  g.smear({ ...p, y: 0 }, 1, 0, 1);
  g.update(0.01);
  expect(counts()).toEqual([106, 1]);
  g.update(3);
  expect(counts()).toEqual([0, 1]);
  g.gush(p, d, 2, 1, 1, 2);
  g.update(2.05);
  expect(count(g.meshes[0])).toBe(2);
  g.dispose();
});

const looking = (z: number) => {
  const c = new PerspectiveCamera(60, 1, 0.1, 100);
  c.lookAt(0, 0, z);
  c.updateMatrixWorld();
  return new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
};
it('bounds a moving swarm including its wings and handles an immediate camera reversal', () => {
  const s = new Sim(LEVELS.gym), h = new Hornets(s), m = h.mesh, all = s.breeds.stings.all;
  all.push({ id: 'a', p: { x: 0, y: 0, z: 12 }, left: 5, at: null, shy: null, quiet: 0, next: 0, sting: 0 });
  const seen = (z: number) => m.visible && (!m.frustumCulled || m.intersectsFrustum(looking(z))) ? m.count : 0;
  h.update(1 / 60);
  expect([seen(-1), seen(1)]).toEqual([0, 110]);
  all[0].p.z = -12;
  h.update(1 / 60);
  const pos = m.geometry.attributes.position, transform = new Matrix4(), v = new Vector3();
  let farthest = 0;
  for (let i = 0; i < m.count; i++) {
    m.getMatrixAt(i, transform);
    for (let j = 0; j < pos.count; j++) farthest = Math.max(farthest, m.boundingSphere!.distanceToPoint(v.fromBufferAttribute(pos, j).applyMatrix4(transform)));
  }
  expect(farthest).toBe(0);
  all.length = 0;
  const version = m.instanceMatrix.version;
  h.update(1 / 60);
  expect(m.visible).toBe(false);
  expect(m.instanceMatrix.version).toBe(version);
});
it('warms rigid finishers, then lets each camera test the transformed bounds independently', () => {
  const scene = new Scene(), tools = [new Coin(scene), new Shaft(scene), new Weight(scene)];
  const meshes = scene.children.slice() as Mesh[];
  expect(meshes.every(m => !m.frustumCulled)).toBe(true);
  for (let frame = 0; frame < 40; frame++) for (const tool of tools) tool.update(1 / 60);
  // Pose all four reusable props together at full size, after their warm-up.
  for (const m of meshes) { m.visible = true; m.scale.setScalar(1); m.rotation.y = 0.75; }
  const vise = new Vise(scene);
  vise.hold({ at: [0, 0], keys: [[0, 0, 1], [1, 1, 0]] }, 1, new Vector3(), new Quaternion(), 0);
  scene.position.z = 12;
  scene.updateMatrixWorld();
  const submitted = (f: Frustum) => {
    let n = 0;
    scene.traverseVisible(o => { const m = o as Mesh; if (m.isMesh && (!m.frustumCulled || m.intersectsFrustum(f))) n++; });
    return n;
  };
  expect([submitted(looking(-1)), submitted(looking(1))]).toEqual([0, 6]);
  for (const tool of tools) tool.drop();
  vise.drop();
});
