import { CylinderGeometry, LatheGeometry, Vector2, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three/webgpu';
import { BOWLS, CAMP, FIELD, FIRE, LAKE, POOL, SNOW, TORCHES, TROUGH } from '../../levels/elements/plan.ts';
import { grass, icesheet, pool, scorch, snowfield, type FireMark } from '../elements/index.ts';
import { skin } from '../materials.ts';
import type { PropSet } from './types.ts';
const mark = (x: number, y: number, z: number, fire: FireMark) => { const o = new Object3D(); o.position.set(x, y, z); o.userData.fire = fire; return o; };
/** Charred logs heaped to a point. */
function logs(x: number, y: number, z: number, s: number, r: () => number) {
  const n = 13, g = new CylinderGeometry(0.09, 0.12, 1, 7, 3), m = new InstancedMesh(g, skin('bark'), n), q = new Quaternion(), up = new Vector3(0, 1, 0), d = new Vector3();
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * 0.5, lean = i < 8 ? 0.55 + r() * 0.3 : 1.45, l = s * (0.75 + r() * 0.5); d.set(-Math.cos(a) * Math.sin(lean), Math.cos(lean), -Math.sin(a) * Math.sin(lean)); q.setFromUnitVectors(up, d); m.setMatrixAt(i, new Matrix4().compose(new Vector3(x + Math.cos(a) * s * 0.42 + d.x * l * 0.3, y + 0.06 + d.y * l * 0.42, z + Math.sin(a) * s * 0.42 + d.z * l * 0.3), q, new Vector3(s, l, s))); }
  m.castShadow = m.receiveShadow = true; return m;
}
function stones(x: number, y: number, z: number, s: number, r: () => number) {
  const n = 15, m = new InstancedMesh(new IcosahedronGeometry(0.2, 1), skin('rock'), n), q = new Quaternion();
  for (let i = 0; i < n; i++) { const a = i / n * 6.283; q.setFromAxisAngle(new Vector3(r(), r(), r()).normalize(), r() * 6); m.setMatrixAt(i, new Matrix4().compose(new Vector3(x + Math.cos(a) * s * 0.85, y + 0.04, z + Math.sin(a) * s * 0.85), q, new Vector3(1 + r() * 0.6, 0.7 + r() * 0.5, 1 + r() * 0.5).multiplyScalar(s * 0.8))); }
  m.castShadow = m.receiveShadow = true; return m;
}
export default {
  'el-fire': r => { const g = new Group(); for (const f of [FIRE, CAMP]) g.add(logs(f.x, f.y, f.z, f.size, r), stones(f.x, f.y, f.z, f.size, r), mark(f.x, f.y, f.z, { size: f.size, power: 1, great: true, spring: f === FIRE ? 'bonfire' : 'camp' })); return g; },
  'el-torches': () => { const g = new Group(); for (const [x, y, z] of TORCHES) g.add(mark(x, y, z, { size: 0.55, power: 0.9 })); return g; },
  'el-grass': () => { const g = new Group(); g.add(scorch(FIELD), grass(FIELD)); return g; },
  'el-pool': () => { const g = new Group(); g.add(pool(POOL), pool(TROUGH)); return g; },
  'el-bowls': () => { const g = new LatheGeometry([[0, 0], [0.22, 0], [0.3, 0.06], [0.52, 0.3], [0.6, 0.38], [0.55, 0.39], [0.44, 0.28], [0, 0.16]].map(([x, y]) => new Vector2(x, y)), 20), m = new InstancedMesh(g, skin('iron'), BOWLS.length); BOWLS.forEach(([, x, y, z], i) => m.setMatrixAt(i, new Matrix4().makeTranslation(x, y - 0.36, z))); m.castShadow = m.receiveShadow = true; return m; },
  'el-snow': () => snowfield(SNOW, 0.42),
  'el-lake': () => icesheet(LAKE),
} satisfies PropSet;
