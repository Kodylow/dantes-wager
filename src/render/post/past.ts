/**
 * Edges built from past frames. Each frame is drawn a hair to one side of the last, and what earlier frames saw is carried along and laid over it, so a pixel ends up holding thirty looks and not one.
 * That smooths what several samples a pixel cannot (glints on wet stone and mail, leaves, hair, the grain of occlusion), and lets the scene be drawn with fewer pixels than the screen shows.
 * For that every point must say where it stood a frame ago. Whatever holds still is worked out from its depth. Whatever moves writes it down as it is drawn, in a second picture: `moved`.
 */
import { AddEquation, AdditiveBlending, BlendMode, CustomBlending, DynamicDrawUsage, Matrix4, Node, NodeBuilder, NodeMaterial, OneFactor, OneMinusSrcAlphaFactor, TextureNode, VelocityNode, type Camera, type Object3D, type Texture } from 'three/webgpu';
import { Fn, mrt, nodeObject, output, positionLocal, positionPrevious, uniform, velocity } from 'three/tsl';
import TAAUNode from 'three/addons/tsl/display/TAAUNode.js';
import { tsl, type N } from './nodes.ts';
import { luma } from './grade.ts';
import { DRAWN, STIRRED } from './stir.ts';
const { abs, dot, float, ivec2, length, max, min, mix, smoothstep, uv, vec2, vec4 } = tsl;

/** Counts pictures, 0 to 31. Whatever is grainy turns its grain by this (`interleavedGradientNoise(screenCoordinate.xy.add(TURN.mul(5.588238)))`), and past frames smooth it. Stays 0 when they are off. */
export const TURN = uniform(0) as N;
type Drawn = Object3D & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; isMesh?: boolean; geometry?: { isInstancedBufferGeometry?: boolean }; instanceMatrix?: { usage: number } };
/** Many bodies or drops in one draw, each put in its place by the vertex code from numbers of its own. Where one stood a frame ago is not known. */
const strewn = (o?: Drawn) => !!o && !o.isSkinnedMesh && (!!o.geometry?.isInstancedBufferGeometry || o.instanceMatrix?.usage === DynamicDrawUsage);
/** Solid things that are small and fly, blood and torn earth: they are seen at once, and leave nothing behind. */
export const fleeting = <M extends NodeMaterial>(m: M): M => { m.userData.fleeting = true; return m; };
/** Whether this mesh writes down its own movement. What is glass or smoke leaves that of the thing behind it; scenery sown by the hundred holds still. */
export const tells = (o: Drawn, m: { transparent: boolean }) => !!o.isMesh && !o.isInstancedMesh && !strewn(o) && !m.transparent;
type Built = { object: Drawn; material: NodeMaterial; renderer: { getMRT(): { has(name: string): boolean } | null } };
const wanted = (b: Built) => !!b.renderer.getMRT()?.has('moved') && !!b.object && !!b.material && tells(b.object, b.material);

/** three.js's `velocity`, with one value handed from corners to pixels and not two: a card takes sixteen in all, and some skins have nearly that many. Where the point stands now is handed over already, for its light. */
class Stride extends VelocityNode {
  static get type() { return 'Stride'; }
  update(f: never): undefined { const me = this as N; me.projectionMatrix = (velocity as N).projectionMatrix; (VelocityNode.prototype as N).update.call(this, f); }
  setup() {
    const v = this as N, now = v.currentProjectionMatrix.mul(vec4(tsl.positionView, 1)), was = v.previousProjectionMatrix.mul(v.previousCameraViewMatrix).mul(v.previousModelWorldMatrix).mul(vec4(positionPrevious as N, 1));
    return now.xy.div(now.w).sub(was.xy.div(was.w));
  }
}
const stride = new Stride() as N;
/** Red and green: how far this point has come across the picture since the last frame, in clip space; 9 to have it worked out from depth. Alpha: 1 where something solid stands. What is see-through leaves both alone and adds to blue, by how strongly it shows: a spark has no past there, and must not wait for thirty frames to agree with it. */
class Moved extends Node {
  static get type() { return 'Moved'; }
  constructor() { super('vec4'); }
  override setup(b: unknown) {
    const m = (b as Built).material, out = output as N;
    if (m?.transparent) { const a = out.a.clamp(0, 1), light = luma(out.rgb.max(0)).mul(2).clamp(0, 1); return vec4(0, 0, (m.blending === AdditiveBlending ? light.mul(a) : m.blending === CustomBlending ? max(a, light) : a), 0) as never; }
    return (wanted(b as Built) ? vec4(nodeObject(stride).clamp(-4, 4), 0, 1) : vec4(9, 9, m?.userData.fleeting ? 1 : strewn((b as Built).object) ? 0.4 : 0, 1)) as never;
  }
}
/** How a point of `moved` is read. */
export const said = (m: N): N => m.a.greaterThan(0.5).and(m.r.lessThan(5)), shimmer = (m: N): N => m.b.clamp(0, 1);
/** Set on the pass that draws the scene. Solid things replace what is written, see-through ones add to it. */
export const marks = () => { const m = mrt({ moved: nodeObject(new Moved()) } as never) as N, add = new BlendMode(CustomBlending); add.blendSrc = OneFactor; add.blendDst = OneMinusSrcAlphaFactor; add.blendEquation = AddEquation; m.setBlendMode('moved', add); return m; };

// three.js keeps last frame's bones only if a picture called `velocity` is asked for, and then for everything drawn. Here only what moves pays.
const B = NodeBuilder.prototype as unknown as { needsPreviousData(this: Built): boolean; isPast?: true };
if (!B.isPast) {
  B.isPast = true; const needs = B.needsPreviousData; B.needsPreviousData = function () { return needs.call(this) || wanted(this); };
  // A cloak that stirs, a leaf in the wind: the vertex code moves the point after the bones have, and three.js does not know. The same push is given to where it stood, which is right but for the little it changed in one frame.
  const P = NodeMaterial.prototype as unknown as { setupPosition(this: NodeMaterial, b: Built): unknown }, plain = P.setupPosition;
  P.setupPosition = function (b) {
    const own = this.positionNode; if (!own || !wanted(b)) return plain.call(this, b);
    this.positionNode = Fn(() => { const was = (positionLocal as N).toVar(), now = (own as N).toVar(); const back = STIRRED.get(this)?.() as N; (positionPrevious as N).addAssign(back ? now.sub(was).add(back) : now.sub(was)); return now; })() as never;
    try { return plain.call(this, b); } finally { this.positionNode = own; }
  };
}

// A scan is stored in many sizes, and the card picks one to suit the pixel. Looks gathered over time see finer than one pixel, so it is told to pick a finer one: less by most of a step, and by as much as the scene is drawn smaller.
const FINER = uniform(0) as N;
/** `share`: how large the scene is drawn beside the finished picture, 0 to 1. */
export const finer = (share: number) => { FINER.value = Math.log2(Math.max(0.25, share)) - 0.8; };
const X = TextureNode.prototype as unknown as { generateSnippet(this: { value: Texture; sampler: boolean }, b: Built & { shaderStage: string }, ...a: unknown[]): string; isPast?: true };
if (!X.isPast) {
  X.isPast = true; const plain = X.generateSnippet; X.generateSnippet = function (b, prop, at, level, bias, depth, compare, grad, gather, ...rest) {
    const t = this.value; if (b.shaderStage === 'fragment' && this.sampler && !(level || bias || compare || grad || gather) && t.generateMipmaps && !t.isRenderTargetTexture && b.renderer.getMRT()?.has('moved')) bias = FINER.build(b, 'float');
    return plain.call(this, b, prop, at, level, bias, depth, compare, grad, gather, ...rest);
  };
}

export interface Past { raw: N; /** The finished picture, at the size of the screen. */ readonly node: N; /** Forget what was seen: the camera has cut. */ cut: boolean; follow(cam: Camera): void; dispose(): void }
// Looks are weighed as the eye takes them, so that one glint among thirty does not outshine the rest.
const dim = (c: N): N => vec4(c.rgb.div(max(c.r, max(c.g, c.b)).add(1)), c.a), bright = (c: N): N => vec4(c.rgb.div(float(1).sub(max(c.r, max(c.g, c.b))).max(1 / 512)), c.a);
/** Reads a picture between its pixels with a curve and not a straight line. Read with a line, a picture carried along for thirty frames goes soft wherever the camera turns. */
const curved = (t: N, at: N, size: N): N => {
  const p = at.mul(size).toVar(), mid = p.sub(0.5).floor().add(0.5).toVar(), f = p.sub(mid).toVar();
  const w0 = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5)).toVar(), w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1).toVar(), w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(0.5)).toVar(), w3 = f.mul(f).mul(f.mul(0.5).sub(0.5)).toVar(), w12 = w1.add(w2).toVar();
  const a = mid.sub(1).div(size).toVar(), b = mid.add(w2.div(w12)).div(size).toVar(), c = mid.add(2).div(size).toVar(), sum = vec4(0).toVar(), all = float(0).toVar();
  for (const [x, y, w] of [[b.x, b.y, w12.x.mul(w12.y)], [a.x, b.y, w0.x.mul(w12.y)], [c.x, b.y, w3.x.mul(w12.y)], [b.x, a.y, w12.x.mul(w0.y)], [b.x, c.y, w12.x.mul(w3.y)]] as [N, N, N][]) { sum.addAssign(dim(t.sample(vec2(x, y)).max(0)).mul(w)); all.addAssign(w); }
  return sum.div(all).max(0);
};

/** three.js's node keeps the pictures and shakes the camera; how a look is laid over the ones before is our own. Its own drops a body's past whenever it moves a hand's breadth away, holds back what is bright and new, and goes soft in a turn. */
class Laid extends TAAUNode {
  static get type() { return 'Laid'; }
  private picture: N; private deep: N; private moved: N; private back: (at: N, texel: N) => N;
  constructor(picture: N, deep: N, moved: N, cam: Camera, back: (at: N, texel: N) => N) { super(picture as never, deep as never, moved as never, cam as never); this.picture = picture; this.deep = deep; this.moved = moved; this.back = back; }
  setup(b: never) { const out = (TAAUNode.prototype as N).setup.call(this, b); (this as N)._resolveMaterial.fragmentNode = this.resolve(); return out; }
  private resolve(): N {
    const { picture, deep, moved } = this, own = this as N, near = own._cameraNearFar.x, far = own._cameraNearFar.y, old = own._historyTextureNode as N, shake = own._jitterOffset as N, prior = own._reprojection.previousDepthNode as N;
    const metres = (d: N): N => tsl.perspectiveDepthToViewZ(d, near, far).negate();
    return Fn(() => {
      const at = uv().toVar(), size = ivec2(tsl.textureSize(deep)).toVar(), sizeF = vec2(size).toVar(), full = vec2(tsl.textureSize(old)).toVar(), p = at.mul(sizeF).toVar(), tap = ivec2(p.sub(vec2(0.5).add(shake)).round()).toVar(), top = size.sub(1), grown = full.div(sizeF).toVar();
      const least = vec4(9).toVar(), most = vec4(-1).toVar(), one = vec4(0).toVar(), two = vec4(0).toVar(), sum = vec4(0).toVar(), all = float(0).toVar(), z0 = float(1e9).toVar(), z1 = float(0).toVar(), front = ivec2(0).toVar(), spark = float(0).toVar();
      const sharp = grown.min(1.99).toVar();
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        const q = tap.add(ivec2(x, y)).clamp(ivec2(0), top).toVar(), c = dim(picture.load(q).max(0)).toVar(), d = p.sub(vec2(tap).add(vec2(x + 0.5, y + 0.5)).add(shake)).mul(sharp).toVar(), d2 = dot(d, d).toVar(), t = d2.mul(0.25).oneMinus().max(0).toVar(), w = d2.oneMinus().mul(t).mul(t).mul(t).toVar();
        sum.addAssign(c.mul(w)); all.addAssign(w); one.addAssign(c); two.addAssign(c.mul(c)); least.assign(min(least, c)); most.assign(max(most, c)); spark.assign(max(spark, shimmer(moved.load(q))));
        const z = metres(deep.load(q).r).toVar(); front.assign(z.lessThan(z0).select(q, front)); z0.assign(min(z0, z)); z1.assign(max(z1, z));
      }
      const mean = one.div(9).toVar(), wide = two.div(9).sub(mean.mul(mean)).max(0).sqrt().toVar(), fresh = all.greaterThan(1e-4).select(sum.div(all.max(1e-4)).clamp(least, most), mean).toVar();
      const from = this.back(at, front).toVar(), inside = from.x.greaterThan(0).and(from.x.lessThan(1)).and(from.y.greaterThan(0)).and(from.y.lessThan(1)), pace = length(at.sub(from).mul(full)).toVar();
      // What a look may differ from its neighbours: anything among them where the picture rests, less where it runs.
      const run = smoothstep(0.1, 6, pace).toVar(), reach = wide.mul(mix(1.25, 0.9, run)).toVar(), rest = smoothstep(0.02, 0.4, pace).toVar(), lo = mix(min(least, mean.sub(reach)), mean.sub(reach).max(least), rest).toVar(), hi = mix(max(most, mean.add(reach)), mean.add(reach).min(most), rest).toVar();
      const kept = curved(old, from, full).toVar(), mid = lo.add(hi).mul(0.5).toVar(), half = hi.sub(lo).mul(0.5).add(1e-5).toVar(), off = kept.sub(mid).toVar(), by = abs(off.div(half)).toVar(), out = max(by.x, max(by.y, by.z)).max(1).toVar(), held = vec4(mid.rgb.add(off.rgb.div(out)), kept.a).toVar();
      // Uncovered: something nearer stood here a moment ago. Along an edge both are in reach, and the limits above are enough.
      const then = metres(prior.sample(from).r).toVar(), bare = z0.sub(then).greaterThan(z0.mul(0.04).add(0.35)).and(z1.sub(z0).lessThan(z0.mul(0.04).add(0.35))).select(1, 0).toVar();
      const gone = smoothstep(0.05, 0.4, luma(kept.rgb).sub(luma(held.rgb))).mul(0.25);
      const w = all.max(0).mul(sharp.x.mul(sharp.y)).mul(mix(0.03, 0.09, run).add(smoothstep(6, 40, pace).mul(0.16))).max(gone).max(bare.mul(0.4)).max(spark.mul(0.6)).clamp(0, 1), now = mix(fresh, mean, bare.mul(0.5));
      return bright(inside.select(mix(held, now, w), fresh));
    })();
  }
}

/** `picture` and `depth` are the size the scene is drawn at. `past` and `now` turn a place in the world into the picture of the last frame and of this one, both without the shake. */
export function past(picture: N, depth: N, moved: N, cam: Camera): Past {
  const was = uniform(new Matrix4()) as N, now = uniform(new Matrix4()) as N, inv = uniform(cam.projectionMatrixInverse) as N, world = uniform(cam.matrixWorld) as N, fresh = uniform(1) as N;
  const seen = new Matrix4(), flat = (h: N): N => h.xy.div(h.w.max(1e-4)).mul(vec2(0.5, -0.5));
  const back = (at: N, texel: N): N => {
    const size = vec2(tsl.textureSize(depth) as N), t = ivec2(texel), told = moved.load(t).toVar(), v = tsl.getViewPosition(vec2(texel).add(0.5).div(size), depth.load(t).r, inv), w = world.mul(vec4(v, 1)).toVar();
    const step = said(told).select(told.xy.mul(vec2(0.5, -0.5)), flat(now.mul(w)).sub(flat(was.mul(w))));
    return at.sub(step).sub(fresh.mul(9)); // nine screens away there is nothing to remember
  }, node = new Laid(picture, depth, moved, cam, back) as N;
  return {
    raw: node, node: node.getTextureNode(), get cut() { return fresh.value === 1; }, set cut(v: boolean) { fresh.value = v ? 1 : 0; },
    follow(c) { DRAWN.n++; was.value.copy(seen); seen.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); now.value.copy(seen); },
    dispose() { node.dispose(); },
  };
}
