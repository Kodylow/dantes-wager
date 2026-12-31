/** node tools/gpu/culling.ts [level ...] — compare static solids and split props at route points, without a GPU.
 * Counts candidate submissions, not frame time. The view faces the next waypoint, then turns around. */
import { TextureLoader, Texture, DirectionalLight, Frustum, Matrix4, Mesh, PerspectiveCamera, Vector3, type Camera } from 'three/webgpu';
import { PROPS } from '../../src/render/props/index.ts';
import { rng } from '../../src/sim/math.ts';
import { LEVELS } from '../../src/levels/index.ts';
import { buildSolids } from '../../src/render/stage.ts';
import { movingIds } from '../../src/render/moving.ts';
import { lighten } from '../../src/render/split.ts';
import { shineFrom } from '../../src/render/stage/key.ts';

// The Node probe needs positions only. Supply empty textures for the ice and snow scans.
TextureLoader.prototype.loadAsync = async () => new Texture();
// Independently prove every extra rejection against the actual indexed vertices.
// A single separating plane must exclude the entire piece, including long triangles.
function verifyOutside(mesh: Mesh, f: Frustum) {
  const { index, attributes: { position } } = mesh.geometry, point = new Vector3();
  const separated = f.planes.some(plane => {
    for (let i = 0; i < (index ?? position).count; i++) {
      point.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
      if (plane.distanceToPoint(point) >= 0) return false;
    }
    return true;
  });
  if (!separated) throw new Error('No separating plane for ' + mesh.name);
}
const ids = process.argv.slice(2);
for (const id of ids.length ? ids : ['gym', 'elements', 'malebolge', 'cocytus']) {
  const level = LEVELS[id], live = movingIds(level);
  const root = buildSolids({ ...level, solids: level.solids.filter(s => !live.has(s.id)) });
  lighten(root, 'solids');
  const pieces: Mesh[] = [];
  root.traverseVisible(o => { if (o instanceof Mesh && o.layers.mask) pieces.push(o); });
  level.props.forEach((p, i) => {
    if (!['malebolge:vista', 'cocytus:fangs', 'cocytus:terrain'].includes(p.kind)) return;
    const o = PROPS[p.kind](rng(i * 7919 + 13));
    o.position.copy(p.p); o.rotation.y = p.yaw ?? 0; o.scale.setScalar(p.s ?? 1);
    lighten(o, p.kind); root.add(o);
    o.traverseVisible(m => { if (m instanceof Mesh && m.name.includes('~') && m.parent instanceof Mesh && !m.parent.layers.mask) pieces.push(m); });
  });
  root.updateMatrixWorld(true);
  const eye = new PerspectiveCamera(62, 16 / 9, 0.06, 600), sun = new DirectionalLight(), shadow = sun.shadow.camera;
  shadow.left = shadow.bottom = -36; shadow.top = shadow.right = 36; shadow.near = 1; shadow.far = 230; shadow.updateProjectionMatrix();
  const counts = () => ({ views: 0, sphereDraws: 0, draws: 0, sphereTriangles: 0, triangles: 0 });
  const view = counts(), light = counts();
  function count(camera: Camera, result: ReturnType<typeof counts>) {
    const f = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    result.views++;
    for (const m of pieces) {
      if (!m.layers.test(camera.layers) || (camera === shadow && !m.castShadow)) continue;
      const n = (m.geometry.index ?? m.geometry.attributes.position).count / 3;
      if (!f.intersectsObject(m)) continue;
      result.sphereDraws++; result.sphereTriangles += n;
      if (m.intersectsFrustum(f)) { result.draws++; result.triangles += n; }
      else verifyOutside(m, f);
    }
  }
  for (const [i, { p }] of level.route.entries()) {
    const dir = new Vector3().copy(level.route[i + 1]?.p ?? p).sub(p); dir.y = 0;
    if (!dir.lengthSq()) dir.z = -1;
    dir.normalize();
    for (const side of [-1, 1]) {
      eye.position.copy(p).addScaledVector(dir, side * 4.3); eye.position.y += 2.3;
      eye.lookAt(p.x, p.y + 1.45, p.z); eye.updateMatrixWorld(); count(eye, view);
    }
    shineFrom(sun, level.mood.keyDir, p); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sun.shadow.updateMatrices(sun); count(shadow, light);
  }
  console.log(id, pieces.length, { view, light });
}
