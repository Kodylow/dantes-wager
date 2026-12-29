/** A lamp's shadow is six pictures, one for each way it looks. three.js empties each in a pass of its own and then draws it in another, and every pass costs a real card the same whether or not anything is in it.
 *  Here each is emptied as it is drawn. The one that looks straight up is emptied once and left: nobody in this game stands above a lamp, and what flies over it would throw its shadow on the sky. */
import { PointShadowNode, type Camera, type Scene, type WebGPURenderer } from 'three/webgpu';
const FRESH = new WeakSet<object>();
type Frame = { renderer: WebGPURenderer };
const P = PointShadowNode.prototype as unknown as { renderShadow(this: object, f: Frame): void }, plain = P.renderShadow;
P.renderShadow = function (f) {
  const r = f.renderer, was = Object.getOwnPropertyDescriptor(r, 'clear'), drew = Object.getOwnPropertyDescriptor(r, 'render'), clear = r.clear, render = r.render;
  // By the time a face is emptied three.js has turned its own emptying off. It is turned on again, and puts it back as it was at the end.
  r.clear = () => { r.autoClear = true; };
  r.render = (s: Scene, c: Camera) => { if (c.matrixWorld.elements[9]! < -0.9) { if (!FRESH.has(this)) { FRESH.add(this); clear.call(r); } } else render.call(r, s, c); };
  try { plain.call(this, f); } finally { if (was) Object.defineProperty(r, 'clear', was); else delete (r as Partial<WebGPURenderer>).clear; if (drew) Object.defineProperty(r, 'render', drew); else delete (r as Partial<WebGPURenderer>).render; }
};
