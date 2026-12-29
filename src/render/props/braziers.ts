import { CylinderGeometry, InstancedMesh, LatheGeometry, Matrix4, TorusGeometry, Vector2, type BufferGeometry } from 'three/webgpu';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { braziers, HERE, RIM, type Furnished } from '../../levels/springs.ts';
import { skin } from '../materials.ts';
import { Copies, has, stood } from './pieces.ts';
import type { PropSet } from './types.ts';

/** A wide iron bowl on three splayed legs, tied by a ring. Its fire is drawn by the elements, which also let it burn low or die. */
function brazier(): BufferGeometry {
  const parts: BufferGeometry[] = [new LatheGeometry([[0, -0.36], [0.2, -0.35], [0.34, -0.28], [0.52, -0.08], [0.58, 0.02], [0.61, 0.03], [0.6, -0.02], [0.63, -0.04], [0.55, -0.02], [0.44, -0.12], [0, -0.2]].map(([x, y]) => new Vector2(x, y)), 28)];
  for (let i = 0; i < 3; i++) { const leg = new CylinderGeometry(0.036, 0.05, RIM - 0.1, 8, 1); leg.rotateZ(0.2); leg.translate(0.36, -RIM / 2 - 0.04, 0); const foot = new CylinderGeometry(0.05, 0.1, 0.07, 8, 1); foot.translate(0.49, 0.035 - RIM, 0); for (const g of [leg, foot]) { g.rotateY(i * 2.094); parts.push(g); } }
  const ring = new TorusGeometry(0.4, 0.022, 6, 28); ring.rotateX(Math.PI / 2); ring.translate(0, 0.42 - RIM, 0); parts.push(ring);
  return mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g))!;
}
export default Object.fromEntries((Object.keys(HERE) as Furnished[]).filter(id => braziers(id).length).map(id => [`braziers:${id}`, () => {
  const all = braziers(id); // Where a level brings a basket grown for it, that stands under the fire.
  if (id === 'lust' && has('brazier')) return new Copies('brazier', all.map((s, i) => stood('brazier', [s.p!.x, s.p!.y - RIM, s.p!.z], [1.05, RIM + 0.32, 1.05], i * 1.3)), { tint: [0.7, 0.7, 0.75] }, 14);
  const m = new InstancedMesh(brazier(), skin('iron'), all.length); all.forEach((s, i) => m.setMatrixAt(i, new Matrix4().makeRotationY(i * 1.3).setPosition(s.p!.x, s.p!.y, s.p!.z))); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); return m;
}])) as PropSet;
