/**
 * Edges built from past frames. Each frame is drawn a hair to one side of the last, and what earlier frames saw is carried along and laid over it, so a pixel ends up holding thirty looks and not one.
 * That smooths what several samples a pixel cannot (glints on wet stone and mail, leaves, hair, the grain of occlusion), and lets the scene be drawn with fewer pixels than the screen shows.
 * For that every point must say where it stood a frame ago. Whatever holds still is worked out from its depth. Whatever moves writes it down as it is drawn, in a second picture: `moved`.
 */
import { Matrix4, Node, NodeBuilder, NodeMaterial, TextureNode, type Camera, type Object3D, type Texture } from 'three/webgpu';
import { Fn, mrt, nodeObject, positionLocal, positionPrevious, uniform, velocity } from 'three/tsl';
import { taau } from 'three/addons/tsl/display/TAAUNode.js';
import { tsl, type N } from './nodes.ts';
const { ivec2, vec2, vec4 } = tsl;

/** Counts pictures, 0 to 31. Whatever is grainy turns its grain by this (`interleavedGradientNoise(screenCoordinate.xy.add(TURN.mul(5.588238)))`), and past frames smooth it. Stays 0 when they are off. */
export const TURN = uniform(0) as N;
type Drawn = Object3D & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; isMesh?: boolean };
/** Whether this mesh writes down its own movement. What is glass or smoke leaves that of the thing behind it; scenery sown by the hundred holds still. */
export const tells = (o: Drawn, m: { transparent: boolean }) => !!o.isMesh && !o.isInstancedMesh && !m.transparent;
type Built = { object: Drawn; material: NodeMaterial; renderer: { getMRT(): { has(name: string): boolean } | null } };
const wanted = (b: Built) => !!b.renderer.getMRT()?.has('moved') && !!b.object && !!b.material && tells(b.object, b.material);

/** Red and green: how far this point has come across the picture since the last frame, in clip space. Alpha: 1 if it said so, 0 to have it worked out from depth. Alpha 0 also leaves the picture alone where a see-through thing is drawn. */
class Moved extends Node {
  static get type() { return 'Moved'; }
  constructor() { super('vec4'); }
  override setup(b: unknown) { return (wanted(b as Built) ? vec4(velocity as N, 0, 1) : vec4(0)) as never; }
}
/** Set on the pass that draws the scene. */
export const marks = () => { const m = mrt({ moved: nodeObject(new Moved()) } as never) as N; m.setBlendMode('moved', m.getBlendMode('output')); return m; };

// three.js keeps last frame's bones only if a picture called `velocity` is asked for, and then for everything drawn. Here only what moves pays.
const B = NodeBuilder.prototype as unknown as { needsPreviousData(this: Built): boolean; isPast?: true };
if (!B.isPast) {
  B.isPast = true; const needs = B.needsPreviousData; B.needsPreviousData = function () { return needs.call(this) || wanted(this); };
  // A cloak that stirs, a leaf in the wind: the vertex code moves the point after the bones have, and three.js does not know. The same push is given to where it stood, which is right but for the little it changed in one frame.
  const P = NodeMaterial.prototype as unknown as { setupPosition(this: NodeMaterial, b: Built): unknown }, plain = P.setupPosition;
  P.setupPosition = function (b) {
    const own = this.positionNode; if (!own || !wanted(b)) return plain.call(this, b);
    this.positionNode = Fn(() => { const was = (positionLocal as N).toVar(), now = (own as N).toVar(); (positionPrevious as N).addAssign(now.sub(was)); return now; })() as never;
    try { return plain.call(this, b); } finally { this.positionNode = own; }
  };
}

// A scan is stored in many sizes, and the card picks one to suit the pixel. Looks gathered over time see finer than one pixel, so it is told to pick a finer one: less by half a step, and by as much as the scene is drawn smaller.
const FINER = uniform(0) as N;
/** `share`: how large the scene is drawn beside the finished picture, 0 to 1. */
export const finer = (share: number) => { FINER.value = Math.log2(Math.max(0.25, share)) - 0.5; };
const X = TextureNode.prototype as unknown as { generateSnippet(this: { value: Texture; sampler: boolean }, b: Built & { shaderStage: string }, ...a: unknown[]): string; isPast?: true };
if (!X.isPast) {
  X.isPast = true; const plain = X.generateSnippet; X.generateSnippet = function (b, prop, at, level, bias, depth, compare, grad, gather, ...rest) {
    const t = this.value; if (b.shaderStage === 'fragment' && this.sampler && !(level || bias || compare || grad || gather) && t.generateMipmaps && !t.isRenderTargetTexture && b.renderer.getMRT()?.has('moved')) bias = FINER.build(b, 'float');
    return plain.call(this, b, prop, at, level, bias, depth, compare, grad, gather, ...rest);
  };
}

export interface Past { raw: N; /** The finished picture, at the size of the screen. */ readonly node: N; /** Forget what was seen: the camera has cut. */ cut: boolean; follow(cam: Camera): void; dispose(): void }
/** `picture` and `depth` are the size the scene is drawn at. `past` and `now` turn a place in the world into the picture of the last frame and of this one, both without the shake. */
export function past(picture: N, depth: N, moved: N, cam: Camera): Past {
  const node = taau(picture as never, depth as never, moved as never, cam as never) as N, was = uniform(new Matrix4()) as N, now = uniform(new Matrix4()) as N, inv = uniform(cam.projectionMatrixInverse) as N, world = uniform(cam.matrixWorld) as N, fresh = uniform(1) as N;
  const seen = new Matrix4(), flat = (h: N): N => h.xy.div(h.w.max(1e-4)).mul(vec2(0.5, -0.5));
  node._reprojection.getHistoryUV = (at: N, texel: N): N => {
    const size = vec2(tsl.textureSize(depth) as N), t = ivec2(texel), told = moved.load(t).toVar(), v = tsl.getViewPosition(vec2(texel).add(0.5).div(size), depth.load(t).r, inv), w = world.mul(vec4(v, 1)).toVar();
    const step = told.a.greaterThan(0.5).select(told.xy.mul(vec2(0.5, -0.5)), flat(now.mul(w)).sub(flat(was.mul(w))));
    return at.sub(step).sub(fresh.mul(9)); // nine screens away there is nothing to remember
  };
  return {
    raw: node, node: node.getTextureNode(), get cut() { return fresh.value === 1; }, set cut(v: boolean) { fresh.value = v ? 1 : 0; },
    follow(c) { was.value.copy(seen); seen.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); now.value.copy(seen); },
    dispose() { node.dispose(); },
  };
}
