/** A lamp's shadow is six pictures, one for each way it looks. three.js empties each in a pass of its own and then draws it in another, and every pass costs a real card the same whether or not anything is in it.
 *  Here each is emptied as it is drawn. The one that looks straight up is emptied once and left: nobody in this game stands above a lamp, and what flies over it would throw its shadow on the sky. */
import { Frustum, Matrix4, PointShadowNode, Sphere, Vector3, type Camera, type Mesh, type Object3D, type PointLight, type Scene, type WebGPURenderer } from 'three/webgpu';
import { bare } from './walk.ts';
const FRESH = new WeakSet<object>();
/** Whether every side is drawn whoever stands there: while a level loads, so that the card has met everything. */
export const LAMPS = { all: false };
/** How far from where a body stands any of it, or what it holds, may reach. */
const REACH = 2.4;
/** What moves in the light of a lamp. A mesh may say where its many stand (`userData.places`) or that it never moves (`userData.still`); a body reaches no further than REACH from its root; of anything else its own bounds are asked, and what has none could be anywhere. */
export function stirring(scene: Object3D, eye: Camera): { at: Sphere[]; bodies: [Object3D, Sphere][]; anywhere: boolean; still: number } {
  const out = { at: [] as Sphere[], bodies: [] as [Object3D, Sphere][], anywhere: false, still: 0 };
  const look = (o: Object3D, body: Object3D | null) => {
    if (!o.visible || bare(o)) return; const m = o as Mesh, b = body ?? (o.userData.dozes || o.userData.beast ? o : null);
    if (m.isMesh && m.castShadow && m.layers.test(eye.layers)) {
      const places = m.userData.places as ((put: (x: number, y: number, z: number) => void) => void) | undefined;
      if (m.userData.still) out.still++; else if (places) places((x, y, z) => { out.at.push(new Sphere(new Vector3(x, y, z), REACH)); });
      else if (b) { if (!out.bodies.some(q => q[0] === b)) { const s = new Sphere(b.position.clone(), REACH * Math.max(1, b.scale.x)); out.at.push(s); out.bodies.push([b, s]); } }
      else if (m.frustumCulled) {
        // Match Three's frustum test. Instances and shader-driven meshes can supply
        // object bounds far from the centre of their shared prototype.
        const bounds = 'boundingSphere' in m ? m as Mesh & { boundingSphere: Sphere | null; computeBoundingSphere(): void } : m.geometry;
        if (!bounds.boundingSphere) bounds.computeBoundingSphere();
        out.at.push(bounds.boundingSphere!.clone().applyMatrix4(m.matrixWorld));
      } else out.anywhere = true;
    }
    for (const c of o.children) look(c, b);
  };
  look(scene, null); return out;
}
const VIEW = new Matrix4(), SEES = new Frustum();
/** What each side of a lamp showed when it was last drawn: how much still scenery there was, and whether anyone was in it. */
const LAST = new WeakMap<object, { still: number; busy: boolean }[]>();
type Frame = { renderer: WebGPURenderer; scene: Scene };
const P = PointShadowNode.prototype as unknown as { renderShadow(this: object, f: Frame): void }, plain = P.renderShadow;
P.renderShadow = function (f) {
  const r = f.renderer, was = Object.getOwnPropertyDescriptor(r, 'clear'), drew = Object.getOwnPropertyDescriptor(r, 'render'), clear = r.clear, render = r.render;
  // By the time a face is emptied three.js has turned its own emptying off. It is turned on again, and puts it back as it was at the end.
  r.clear = () => { r.autoClear = true; };
  // A side that nobody stands in, and nobody stood in when it was last drawn, shows what it showed.
  const lamp = (this as unknown as { light: PointLight }).light, now = lamp.userData.calm && !LAMPS.all ? stirring(f.scene, lamp.shadow.camera) : null; let sides = LAST.get(this); if (!sides) LAST.set(this, sides = []); let side = -1; if (!now) sides.length = 0;
  r.render = (s: Scene, c: Camera) => { side++; if (now) SEES.setFromProjectionMatrix(VIEW.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem, c.reversedDepth); if (now && !now.anywhere) {
      const busy = now.at.some(q => SEES.intersectsSphere(q)), was = sides[side]; sides[side] = { still: now.still, busy }; if (was && !was.busy && !busy && was.still === now.still) return;
    } else delete sides[side]; if (c.matrixWorld.elements[9]! < -0.9) { if (!FRESH.has(this)) { FRESH.add(this); clear.call(r); } } else {
      // Bodies are never left out for being out of sight, for their bounds are not known; but where each stands is. So a side leaves out whoever stands well away from it.
      const away = now ? now.bodies.filter(q => !SEES.intersectsSphere(q[1])) : []; for (const [o] of away) o.visible = false; try { render.call(r, s, c); } finally { for (const [o] of away) o.visible = true; }
    } };
  try { plain.call(this, f); } finally { if (was) Object.defineProperty(r, 'clear', was); else delete (r as Partial<WebGPURenderer>).clear; if (drew) Object.defineProperty(r, 'render', drew); else delete (r as Partial<WebGPURenderer>).render; }
};
