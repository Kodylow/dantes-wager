/** Every picture three.js makes, each side of each fire's shadow too, begins with a walk through all there is, and most of what there is are bones.
 *  A bone with nothing but bones beneath it has nothing to draw, so the walk stops there. */
import { Bone, type Object3D, type Scene, type WebGPURenderer } from 'three/webgpu';
const BARE = new WeakMap<Object3D, boolean>();
/** Whether there is nothing here but bones. Remembered until something is hung on them or taken off. */
export const bare = (o: Object3D): boolean => { let q = BARE.get(o); if (q === undefined) { q = (o as Bone).isBone === true && o.children.every(bare); BARE.set(o, q); } return q; };
const forget = (o: Object3D | null) => { for (; o; o = o.parent) BARE.delete(o); };
const { add, attach, remove } = Bone.prototype;
Bone.prototype.add = function (...o) { forget(this); return add.apply(this, o); };
Bone.prototype.attach = function (o) { forget(this); return attach.call(this, o); };
Bone.prototype.remove = function (...o) { forget(this); return remove.apply(this, o); };

type Walker = { project(o: Object3D, ...rest: unknown[]): void };
export function shorten(r: WebGPURenderer) {
  const P = Object.getPrototypeOf((r as unknown as { drawingPipeline: Walker }).drawingPipeline) as Walker & { short?: true }, whole = P.project; if (P.short) return; P.short = true;
  P.project = function (o, ...rest) { if ((o as Bone).isBone && bare(o)) return; whole.call(this, o, ...rest); };
}
/** Bodies kept ready and out of sight, a thousand bones of them, are not put in their places for a picture that will not show them. */
export function dozing(scene: Scene) {
  scene.updateMatrixWorld = function () { if (this.matrixAutoUpdate) this.updateMatrix(); this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; for (const o of this.children) if (o.visible || !o.userData.dozes) o.updateMatrixWorld(true); };
}
