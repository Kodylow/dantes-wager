import { DynamicDrawUsage, HalfFloatType, InstancedBufferAttribute, LinearFilter, Mesh, RenderTarget, Vector3, type WebGPURenderer } from 'three/webgpu';
import { camRight, drawn, glaze, strip } from '../fx/env.ts';
import { tsl, type N } from '../post/nodes.ts';
import { cellAt, field, liquidAt } from './field.ts';
import { march } from './flame.ts';
import { COARSE, Fluid } from './fluid.ts';
import { chance, ramp, Step } from './gpu.ts';
import { sceneDistance } from './screen.ts';
const { attribute, cameraPosition, float, floor, Fn, fract, instanceIndex, mix, mod, normalize, positionGeometry, positionWorld, select, texture, uniform, uv, varying, vec2, vec3 } = tsl;

const COLS = 12, ROWS = 12, CW = 96, CH = 160, FRAMES = COLS * ROWS, /** Pictures over which the end of the film melts into its beginning. */ FADE = 20, LOOP = FRAMES - FADE, /** Steps before the first picture, while the fire takes hold. */ LEAD = 40, RATE = 30, MAX = 320, LATTICE = 60, STEP = 1;
export interface Hearth { x: number; y: number; z: number; /** Width of its bed, metres. */ size: number; /** 0 to 1. */ power: number; seed: number; /** Clings to something above the ground, so its foot is torn, not flat. */ high?: boolean }

/** The film, made once for each renderer, and those already shot. */
const reels = new WeakMap<WebGPURenderer, RenderTarget>(), filmed = new WeakSet<RenderTarget>();

/**
 * Many fires for the price of a picture. One small fire is simulated and filmed behind the loading cover, some four seconds of it, its end melted
 * into its beginning. Every fire is that film, each from a moment of its own, at a pace of its own, turned and scaled. In a fight none is worked out.
 */
export class Hearths {
  readonly meshes: Mesh[]; private film: RenderTarget; private head = uniform(0);
  private spot = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private form = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private n = 0; private wind = uniform(new Vector3());
  constructor(r: WebGPURenderer) {
    let film = reels.get(r); if (!film) reels.set(r, film = new RenderTarget(CW * COLS, CH * ROWS, { depthBuffer: false, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false })); this.film = film;
    this.meshes = [this.placed(), this.running()];
  }
  /** The fire's picture at a place in the loop. Two pictures are read: one and the next, or, where the ends meet, one from each end. */
  private frameAt(p: N, at: N): N {
    const u = mod(at, LOOP).toVar(), a = floor(u), n = floor(u.add(0.5)), meet = u.lessThan(FADE), q = p.clamp(vec2(1 / CW, 1.5 / CH), vec2(1 - 1 / CW, 1 - 1.5 / CH)), cell = (i: N) => texture(this.film.texture, vec2(mod(i, COLS), floor(i.add(0.01).div(COLS))).add(q).div(vec2(COLS, ROWS)));
    return mix(cell(select(meet, n.add(LOOP).min(FRAMES - 1), a)), cell(select(meet, n, a.add(1))), select(meet, u.div(FADE), fract(u)));
  }
  /** A flame that always faces the eye about its own upright, leaning on the wind. */
  private board(at: N, size: N, seed: N) {
    const p = positionGeometry.xy, flip = select(fract(seed.mul(7.31)).greaterThan(0.5), float(1), float(-1)), tall = p.y.add(0.5), side = normalize(vec3(camRight().x, 0, camRight().z)), sway = this.wind.mul(tall.mul(tall)).mul(size).mul(0.09);
    return at.add(side.mul(p.x.mul(size).mul(flip).mul(1.9))).add(vec3(0, tall.mul(size).mul(3).sub(size.mul(0.12)), 0)).add(sway);
  }
  /** How much is left of a flame for an eye beside it or in it, by its own width, along its whole height. By each point's own distance the tongues above and beside the lens stayed, and were the whole picture. */
  private clear(at: N, size: N): N {
    const up = cameraPosition.y.sub(at.y), over = up.sub(size.mul(2.6)).max(up.negate()).max(0), away = tsl.length(vec3(cameraPosition.x.sub(at.x), over, cameraPosition.z.sub(at.z))), wide = size.mul(1.9); return varying(ramp(wide.mul(0.45), wide.mul(1.3), away));
  }
  private burn(seed: N, power: N, high: N = float(0)): N {
    const e = tsl.length(positionWorld.sub(cameraPosition)), c = this.frameAt(uv(), this.head.mul(fract(seed.mul(5.13)).mul(0.24).add(0.88)).add(fract(seed.mul(3.77)).mul(LOOP))).toVar(), soft = ramp(0, 0.35, sceneDistance(cameraPosition).sub(e)).mul(0.75).add(0.25), foot = ramp(0, mix(float(0.05), float(0.34), high), uv().y), /* A flame right before the lens would be the whole picture. */ near = ramp(0.9, 2.6, e); return c.mul(power).mul(soft).mul(foot).mul(near);
  }
  private placed() {
    const g = strip(), m = glaze(), s = attribute('hSpot', 'vec4'), f = attribute('hForm', 'vec4'); this.spot.setUsage(DynamicDrawUsage); this.form.setUsage(DynamicDrawUsage); g.setAttribute('hSpot', this.spot); g.setAttribute('hForm', this.form); g.instanceCount = MAX;
    m.positionNode = this.board(tsl.vec3(s.xyz), s.w, f.x); m.colorNode = this.burn(varying(f.x), varying(f.y), varying(f.z)).mul(this.clear(tsl.vec3(s.xyz), s.w)); m.name = 'el:hearths'; const q = drawn(g, m, 17); q.name = m.name; return q;
  }
  /** Flames on burning ground. No list: each stands on its own spot of a lattice round the player and asks the ground there whether it burns. */
  private running() {
    const g = strip(), m = glaze(), i = float(instanceIndex), c = floor(field.nodes.u.at.xz.div(STEP)), k = vec2(mod(i, LATTICE), floor(i.div(LATTICE))).sub(LATTICE / 2).add(c), seed = chance(k).toVar(), at = k.add(vec2(seed, chance(k, 1))).mul(STEP).toVar();
    const fire = liquidAt(at).z.toVar(), vSeed = varying(float(0), 'vRunSeed'), vFire = varying(float(0), 'vRunFire');
    m.positionNode = Fn(() => { vSeed.assign(seed); vFire.assign(ramp(0.02, 0.3, fire)); return this.board(vec3(at.x, cellAt(at).x, at.y), fire.mul(seed.mul(0.55).add(0.5)).toVar(), seed); })(); g.instanceCount = LATTICE * LATTICE;
    m.colorNode = this.burn(vSeed, vFire); m.name = 'el:running'; const q = drawn(g, m, 16); q.name = m.name; return q;
  }
  begin() { this.n = 0; }
  /** As for stones (casts.ts). */ veto: ((x: number, y: number, z: number, r: number) => boolean) | null = null;
  put(h: Hearth) { if (this.n >= MAX || h.power <= 0.01 || this.veto?.(h.x, h.y + h.size * 0.5, h.z, h.size * 0.4)) return; const i = this.n++; this.spot.setXYZW(i, h.x, h.y, h.z, h.size); this.form.setXYZW(i, h.seed, Math.min(1, h.power * 1.3), h.high ? 1 : 0, 0); }
  end(running: boolean) { for (let i = this.n; i < MAX; i++) this.spot.setW(i, 0); (this.meshes[0].geometry as unknown as { instanceCount: number }).instanceCount = Math.max(1, this.n); this.spot.needsUpdate = this.form.needsUpdate = true; this.meshes[0].visible = this.n > 0; this.meshes[1].visible = running; }
  step(dt: number, wind: Vector3) { this.wind.value.lerp(wind, 1 - Math.exp(-dt * 4)); this.head.value = (this.head.value + dt * RATE) % 36000; }
  /** Makes the film, if this renderer has none yet. Belongs behind the loading cover. */
  shoot(r: WebGPURenderer) {
    if (filmed.has(this.film)) return; filmed.add(this.film); const f = new Fluid(COARSE, 8), clock = uniform(0);
    f.size.value.set(2.2, 3.6, 2.2); f.unrest.value = 1.15; f.lift.value = 11; f.soot.value = 0.35; [[0, 0, 0.42], [0.3, 0.12, 0.28], [-0.32, -0.08, 0.28], [0.04, -0.3, 0.24]].forEach(([x, z, w], i) => { f.sources[i].set(x, 0.07, z, w); f.power[i].set(1.05, 0.9, 0, 0); });
    const go = march(f, 26), shot = new Step('film', Fn(() => { const p = uv(); return go(vec3(p.x.sub(0.5).mul(f.size.x), p.y.mul(f.size.y), 1.1), vec3(0.0001, 0.0001, -1), float(0), float(2.2), float(0.5), clock); })());
    for (let i = -LEAD; i < FRAMES; i++) { clock.value += 1 / RATE; f.step(r, 1 / RATE); if (i >= 0) shot.patch(r, this.film, i % COLS * CW, Math.floor(i / COLS) * CH, CW, CH); } f.dispose(); shot.dispose();
  }
}
