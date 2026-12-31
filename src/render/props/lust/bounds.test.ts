import { expect, it } from 'vitest';
import { Frustum, Matrix4, Mesh, PerspectiveCamera, Sphere, Vector3 } from 'three/webgpu';
import level from '../../../levels/lust.ts';
import { Air } from '../../../sim/flight.ts';
import { rng } from '../../../sim/math.ts';
import { columns } from './columns.ts';
import { rain } from './shades.ts';
import { winds } from './wind.ts';

it('keeps the full wind path, orbit and lift while culling on the current camera', () => {
  const streams = winds(rng(4)), lifts = columns(rng(4));
  level.streams!.forEach((stream, i) => {
    const air = new Air(stream), mesh = streams.children[2 * i] as Mesh & { boundingSphere: Sphere };
    let margin = Infinity;
    for (let j = 0; j < 256; j++) {
      const p = air.point(air.length * j / (stream.loop ? 256 : 255));
      margin = Math.min(margin, mesh.boundingSphere.radius - mesh.boundingSphere.center.distanceTo(new Vector3(p.x, p.y, p.z)));
    }
    expect(margin).toBeGreaterThan(air.radius * 1.04);
  });
  level.winds.filter(w => w.id && w.dir.y >= 0.5).forEach(({ zone: { h } }, i) => {
    for (const mesh of lifts.children[i].children as (Mesh & { boundingSphere: Sphere })[]) {
      for (const y of [0, h.y * 2 + 3.12]) expect(mesh.boundingSphere.containsPoint(new Vector3(1.3 * h.x, y, 0))).toBe(true);
    }
  });
  const camera = new PerspectiveCamera(60, 16 / 9, 0.1, 500);
  camera.position.set(0, 0, -200);
  const frustum = new Frustum();
  for (const o of [streams, lifts, rain(rng(4))]) {
    o.updateMatrixWorld(true);
    const count = (yaw: number) => {
      camera.rotation.y = yaw; camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      let n = 0;
      o.traverse(q => { if (q instanceof Mesh && (!q.frustumCulled || q.intersectsFrustum(frustum))) n++; });
      return n;
    };
    const front = count(0);
    expect(front).toBeGreaterThan(count(Math.PI));
    expect(count(0)).toBe(front);
  }
});
