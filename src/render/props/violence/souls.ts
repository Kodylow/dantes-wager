import { AnimationMixer, BufferAttribute, Group, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry, type SkinnedMesh } from 'three/webgpu';
import { Crowd, paceOf, type Soul } from '../../assets/crowd.ts';
import { makeRig, ready, type BodyId, type CreatureId, type Rig } from '../../assets/index.ts';

/** The bodies of this level: the damned and the centaurs. Sculpted and moved from recordings (src/render/assets); what no recording holds, two who sit or lie, is posed here. */
export { paceOf, type Soul };
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Many of one kind. Without its file there is nobody, and the console has said why. */
export class Many {
  root = new Group(); private crowd: Crowd | null = null;
  constructor(souls: Soul[], o: { body?: BodyId | CreatureId; clips?: string[]; shadow?: boolean } = {}) { const body = o.body ?? 'shade-far'; if (!ready(body)) return; this.crowd = new Crowd(souls, { body, clips: o.clips }); this.crowd.mesh.castShadow = !!o.shadow; this.root.add(this.crowd.mesh); }
  move(i: number, to: Partial<Soul>) { this.crowd?.move(i, to); }
  live(t: number) { this.crowd?.update(t); }
}
/** Turns bone `a`, in the world, so that what lay along `from` lies along `to`. */
function swing(a: ReturnType<Rig['bone']>, from: Vector3, to: Vector3) { const p = a.parent!.getWorldQuaternion(new Quaternion()), r = new Quaternion().setFromUnitVectors(from.normalize(), to.normalize()); a.quaternion.premultiply(p.clone().invert().multiply(r).multiply(p)); a.updateWorldMatrix(false, true); }
/** A limb of two bones, sent to `to` with its joint towards `pole`. */
function reach(rig: Rig, [a, b, c]: [string, string, string], to: Vector3, pole: Vector3) {
  const A = rig.bone(a), B = rig.bone(b), C = rig.bone(c), at = (o: typeof A) => o.getWorldPosition(V(0, 0, 0)), pa = at(A), l1 = at(B).distanceTo(pa), l2 = at(C).distanceTo(at(B)), way = to.clone().sub(pa), d = Math.min(way.length(), (l1 + l2) * 0.995); way.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), side = pole.clone().sub(pa); side.addScaledVector(way, -side.dot(way)).normalize(); const joint = pa.clone().addScaledVector(way, x).addScaledVector(side, h), end = pa.clone().addScaledVector(way, d);
  swing(A, at(B).sub(pa), joint.clone().sub(pa)); swing(B, at(C).sub(at(B)), end.sub(at(B)));
}
const bow = (rig: Rig, bone: string, axis: Vector3, angle: number) => { const b = rig.bone(bone), p = b.parent!.getWorldQuaternion(new Quaternion()), r = new Quaternion().setFromAxisAngle(axis, angle); b.quaternion.premultiply(p.clone().invert().multiply(r).multiply(p)); b.updateWorldMatrix(false, true); };
/** A body held for ever as `pose` leaves it: one still mesh with its own skin on. */
function held(clip: string, pose: (rig: Rig) => void): Mesh | null {
  if (!ready('shade')) return null; const rig = makeRig('shade'), mix = new AnimationMixer(rig.root), act = mix.clipAction(rig.clip(clip)); act.play(); mix.update(0.01); rig.root.updateMatrixWorld(true); pose(rig); rig.root.updateMatrixWorld(true);
  let skin!: SkinnedMesh; rig.root.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) skin = o as SkinnedMesh; }); skin.skeleton.update();
  const g: BufferGeometry = skin.geometry.clone(), p = g.attributes.position, n = p.count, at = new Float32Array(n * 3), v = V(0, 0, 0); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); skin.applyBoneTransform(i, v); v.applyMatrix4(skin.matrixWorld); v.toArray(at, i * 3); }
  g.setAttribute('position', new BufferAttribute(at, 3)); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight');
  // Its normals: each vertex shows where a point a little out along its old normal has gone.
  const N0 = skin.geometry.attributes.normal, out = new Float32Array(n * 3), q = V(0, 0, 0); for (let i = 0; i < n; i++) { q.fromBufferAttribute(N0, i).multiplyScalar(0.01); v.fromBufferAttribute(p, i).add(q); skin.applyBoneTransform(i, v); v.applyMatrix4(skin.matrixWorld); v.x -= at[i * 3]; v.y -= at[i * 3 + 1]; v.z -= at[i * 3 + 2]; v.normalize().toArray(out, i * 3); } g.setAttribute('normal', new BufferAttribute(out, 3));
  g.computeBoundingBox(); g.computeBoundingSphere(); const m = new Mesh(g, skin.material); m.castShadow = m.receiveShadow = true; return m;
}
const X = V(1, 0, 0), leg = (s: 'Left' | 'Right'): [string, string, string] => [`${s}Leg`, `${s}Shin`, `${s}Foot`], arm = (s: 'Left' | 'Right'): [string, string, string] => [`${s}Arm`, `${s}ForeArm`, `${s}Hand`], side = { Left: -1, Right: 1 };
const drop = (rig: Rig, y: number) => { const h = rig.bone('Hips'); h.position.y = y; h.updateWorldMatrix(false, true); };
/** One who sits at the edge with his eyes on the purse at his neck (17.55-57). On the ground, knees up, both hands under it. */
export const usurer = () => held('shade/idle', rig => {
  drop(rig, 0.13); bow(rig, 'Spine1', X, -0.22); bow(rig, 'Chest', X, -0.16); bow(rig, 'Neck1', X, -0.3); bow(rig, 'Head', X, -0.3);
  for (const s of ['Left', 'Right'] as const) { const k = side[s]; reach(rig, leg(s), V(k * 0.17, 0.08, -0.52), V(k * 0.55, 1.2, -0.7)); reach(rig, arm(s), V(k * 0.07, 0.4, -0.4), V(k * 0.6, 0.2, -0.1)); }
});
/** Capaneus, on his back under the fire, propped on one arm, taking no notice of it (14.46-48). Lies along X, head to -X. */
export const capaneus = (size: number) => {
  const m = held('shade/idle', rig => {
    bow(rig, 'Spine2', X, -0.22); bow(rig, 'Chest', X, -0.2); bow(rig, 'Neck1', X, -0.3); reach(rig, leg('Left'), V(-0.16, 0.42, 0.06), V(-0.2, 0.7, -2)); reach(rig, leg('Right'), V(0.2, 0.06, 0.03), V(0.5, 0.5, -1)); reach(rig, arm('Right'), V(0.52, 1.02, 0.12), V(0.9, 1.1, 0.4)); reach(rig, arm('Left'), V(-0.24, 0.72, -0.42), V(-0.9, 0.9, 0.1));
  }); if (!m) return null;
  m.geometry.applyMatrix4(new Matrix4().makeBasis(V(0, 0, 1), V(-1, 0, 0), V(0, -1, 0)).premultiply(new Matrix4().makeScale(size, size, size))); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!; m.geometry.translate(-(b.min.x + b.max.x) / 2, 0.11 * size, 0); m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); return m;
};
