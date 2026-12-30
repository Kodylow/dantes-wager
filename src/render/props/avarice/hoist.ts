import { CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, Quaternion, TorusGeometry, Vector3, type Object3D } from 'three/webgpu';
import { HOIST, onSlope, SLOPE } from '../../../levels/avarice.ts';
import { polar } from '../../../levels/avarice/layout.ts';
import type { MoverState } from '../../../sim/sim.ts';
import type { Tick } from '../types.ts';
import { deck } from './deck.ts';
import { join, put } from './geo.ts';
import { scanned } from './place.ts';

/** The rope past the end of the sloping strongroom: over two wheels, with a floor at one end and a weight at the other.
 *  Two shorter ropes tie the floor down until he cuts them. The weight itself is drawn elsewhere. */
export function hoist(): Object3D {
  const H = HOIST, root = new Group(), yaw = H.a * Math.PI / 180, top = H.beam - 1.25, R = 0.34, WAYS = 9, up = new Vector3(0, 1, 0), m = new Matrix4(), q = new Quaternion(), s = new Vector3(), d = new Vector3(), mid = new Vector3();
  const at = (r: number, side: number, y: number) => { const p = polar(r, H.a, y); return new Vector3(p.x + Math.cos(yaw) * side, y, p.z - Math.sin(yaw) * side); };
  const wheels = join([H.r, H.out].flatMap(r => { const p = at(r + (r === H.r ? R : -R), 0, top); return [put(new TorusGeometry(R, 0.08, 8, 26), p.x, p.y, p.z, yaw + Math.PI / 2), put(new CylinderGeometry(0.08, 0.08, 0.9, 10), p.x, p.y, p.z, yaw, 0, Math.PI / 2), put(new CylinderGeometry(0.05, 0.05, 0.75, 8), p.x, p.y + 0.36, p.z)]; }));
  const iron = new Mesh(wheels, scanned('iron')); iron.castShadow = true; root.add(iron);
  const ropes = new InstancedMesh(new CylinderGeometry(1, 1, 1, 9, 1), scanned('cloth', 1, [1.5, 1.2, 0.8]), WAYS); ropes.castShadow = true; ropes.frustumCulled = false; root.add(ropes);
  const run = (i: number, a: Vector3, b: Vector3, r = 0.07) => { d.subVectors(b, a); const l = d.length(); ropes.setMatrixAt(i, m.compose(mid.addVectors(a, b).multiplyScalar(0.5), q.setFromUnitVectors(up, d.divideScalar(l)), s.set(r, l, r))); };
  const ties = [-1, 1].map(x => { const p = onSlope(SLOPE.len - 0.5, x * 2.6, 0); return new Vector3(p.x, p.y, p.z); });
  const lift = deck(H.w, H.d); lift.rotation.y = yaw; root.add(lift);
  let floor: MoverState | undefined, stone: MoverState | undefined;
  const tick: Tick = (_t, _dt, sim) => {
    floor ??= sim.movers.find(o => o.id === 'hoist'); stone ??= sim.movers.find(o => o.id === 'ram-hoist'); if (!floor || !stone) return;
    const y = floor.c.y + 0.4; lift.position.set(floor.c.x, y, floor.c.z); const knot = at(H.r, 0, y + 3.6), loose = floor.on;
    run(0, knot, at(H.r, 0, top)); run(1, at(H.out, 0, stone.c.y + H.size / 2 - 0.1), at(H.out, 0, top)); run(2, at(H.r + R, 0, top + R), at(H.out - R, 0, top + R));
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b], i) => run(3 + i, at(H.r + a * (H.d / 2 - 0.3), b * (H.w / 2 - 0.3), y - 0.1), knot, 0.05));
    ties.forEach((p, i) => run(7 + i, loose ? knot : at(H.r + (i ? 2.6 : -2.6), -H.w / 2 + 0.2, y), loose ? new Vector3(knot.x, knot.y - 0.5 - i * 0.4, knot.z) : p, 0.055)); ropes.instanceMatrix.needsUpdate = true;
  };
  root.userData.tick = tick; return root;
}
