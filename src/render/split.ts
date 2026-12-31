import { Box3, BufferAttribute, BufferGeometry, Mesh, Sphere, Vector3, type InstancedMesh, type Material, type Matrix4, type Object3D } from 'three/webgpu';

/** A lump is cut until it is smaller than either: triangles, and metres across. One still twice too heavy is cut down to a third of that width. */
const FEW = 14000, SMALL = 24;
type Cut = { ix: Uint32Array; ball: Sphere; box: Box3 };

// A long wall can lie entirely behind the eye while its sphere fills the picture.
// Test the box only for survivors, against the current pass (including shadow cameras).
const world = new Box3();
function intersects(this: Mesh, frustum: Parameters<Mesh['intersectsFrustum']>[0]) {
  return frustum.intersectsObject(this) && (!this.geometry.boundingBox ||
    frustum.intersectsBox(world.copy(this.geometry.boundingBox).applyMatrix4(this.matrixWorld)));
}
export function boundStatic(mesh: Mesh) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  mesh.intersectsFrustum = intersects;
}

/** Cuts the triangles of a form into lumps that lie together: always in half, across its longest side. Every lump reads the same corners, so nothing is copied but the order. */
export function lumps(g: BufferGeometry, few = FEW, small = SMALL): Cut[] {
  const p = g.getAttribute('position'), of = g.index, n = (of ? of.count : p.count) / 3 | 0, mid = new Float32Array(n * 3), at = (i: number) => of ? of.getX(i) : i, out: Cut[] = [];
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const v = at(t * 3 + k); mid[t * 3] += p.getX(v) / 3; mid[t * 3 + 1] += p.getY(v) / 3; mid[t * 3 + 2] += p.getZ(v) / 3; }
  const cut = (list: Uint32Array) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const t of list) for (let k = 0; k < 3; k++) { const v = mid[t * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    const wide = hi.map((h, k) => h - lo[k]), axis = wide.indexOf(Math.max(...wide));
    if (list.length > few && wide[axis] > small || list.length > few * 2 && wide[axis] > small / 3) { list.sort((a, b) => mid[a * 3 + axis] - mid[b * 3 + axis]); const h = list.length >> 1; cut(list.slice(0, h)); cut(list.slice(h)); return; }
    list.sort(); // the order it was drawn in
    const ix = new Uint32Array(list.length * 3), c = new Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2); let r = 0;
    const box = new Box3(), corner = new Vector3();
    list.forEach((t, i) => { for (let k = 0; k < 3; k++) { const v = ix[i * 3 + k] = at(t * 3 + k); corner.fromBufferAttribute(p, v); box.expandByPoint(corner); r = Math.max(r, corner.distanceToSquared(c)); } }); out.push({ ix, box, ball: new Sphere(c, Math.sqrt(r)) });
  };
  cut(Uint32Array.from({ length: n }, (_, i) => i)); return out;
}

/**
 * Lets the parts of a great still form be left out when the camera, or the light, cannot see them. The form stays where it is and keeps its stuff,
 * its place and whether it shows; it only stops drawing itself, and its lumps, which follow it in all of that, are drawn instead.
 */
export function split(o: Mesh, few = FEW, small = SMALL): Mesh[] {
  const g = o.geometry, all = lumps(g, few, small); if (all.length < 2) return [];
  const made = all.map(({ ix, ball, box }, i) => {
    const q = new BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a); q.setIndex(new BufferAttribute(ix, 1)); q.boundingSphere = ball; q.boundingBox = box;
    const m = new Mesh(q, o.material); m.name = `${o.name || 'form'}~${i}`; for (const k of ['material', 'castShadow', 'receiveShadow', 'renderOrder', 'customDepthMaterial'] as const) Object.defineProperty(m, k, { get: () => o[k], set: () => {}, configurable: true });
    boundStatic(m); m.matrixAutoUpdate = false; m.layers.mask = o.layers.mask; return m;
  });
  o.layers.mask = 0; o.add(...made); return made;
}

/** Whether a mesh can be cut: still, solid, large, and standing where its corners say. What its own shader moves about is left whole. */
const still = (o: Object3D): o is Mesh => { const m = o as Mesh, s = m.material as Material & { positionNode?: unknown; isNodeMaterial?: boolean }; return !!m.isMesh && !(m as unknown as InstancedMesh).isInstancedMesh && !(m as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh && m.frustumCulled && !Array.isArray(m.material) && !s.positionNode && !s.transparent && !m.userData.tick && !!m.geometry.getAttribute('position') && !('isInstancedBufferGeometry' in m.geometry) && !m.geometry.morphAttributes.position; };

/** Cuts every great still form under `root`, and gives what has no name one that says where it came from. */
export function lighten(root: Object3D, name: string) {
  let i = 0; const big: Mesh[] = []; root.traverse(o => { if (!(o as Mesh).isMesh) return; i++; if (!o.name) o.name = `${name}:${i}`; if (still(o)) big.push(o); });
  for (const o of big) { const n = (o.geometry.index ?? o.geometry.getAttribute('position')).count / 3; if (n > FEW) split(o); }
}

/** Sorts places into `2 ** halvings` lots that lie together, so that a crowd of one form can be drawn lot by lot. */
export function lots(at: Matrix4[], halvings: number): Matrix4[][] {
  if (!halvings || at.length < 2) return [at]; const v = at.map(m => ({ m, x: m.elements[12], z: m.elements[14] })), span = (k: 'x' | 'z') => v.reduce((s, q) => Math.max(s, q[k]), -Infinity) - v.reduce((s, q) => Math.min(s, q[k]), Infinity), k = span('x') > span('z') ? 'x' : 'z';
  v.sort((a, b) => a[k] - b[k]); const l = v.map(q => q.m), h = l.length >> 1; return [...lots(l.slice(0, h), halvings - 1), ...lots(l.slice(h), halvings - 1)];
}
