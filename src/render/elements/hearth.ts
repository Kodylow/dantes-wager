import { DynamicDrawUsage, HalfFloatType, InstancedBufferAttribute, LinearFilter, Mesh, RenderTarget, Vector3, type WebGPURenderer } from 'three/webgpu';
import { camRight, drawn, glaze, strip } from '../fx/env.ts';
import { tsl, type N } from '../post/nodes.ts';
import { cellAt, field, liquidAt } from './field.ts';
import { march } from './flame.ts';
import { BEAT, COARSE, Fluid, LONG } from './fluid.ts';
import { chance, ramp, Step } from './gpu.ts';
import { sceneDistance } from './screen.ts';
const { attribute, cameraPosition, float, floor, Fn, fract, instanceIndex, mix, mod, normalize, positionGeometry, positionWorld, select, texture, uniform, uv, varying, vec2, vec3 } = tsl;

const COLS = 8, ROWS = 8, CW = 96, CH = 160, FRAMES = COLS * ROWS, MAX = 320, LATTICE = 60, STEP = 1;
export interface Hearth { x: number; y: number; z: number; /** Width of its bed, metres. */ size: number; /** 0 to 1. */ power: number; seed: number; /** Clings to something above the ground, so its foot is torn, not flat. */ high?: boolean }

/**
 * Many fires for the price of one. A single small fire is simulated without end and filmed into the last two seconds of its own life; every
 * other fire is that film, each a different moment behind, turned and scaled. Nothing loops, because the film never repeats.
 */
export class Hearths {
  readonly meshes: Mesh[]; private fluid = new Fluid(COARSE, 8); private film = new RenderTarget(CW * COLS, CH * ROWS, { depthBuffer: false, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false }); private shot: Step; private head = uniform(0); private clock = uniform(0); private owed = 0; private frame = 0;
  private spot = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private form = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private n = 0; private wind = uniform(new Vector3());
  constructor() {
    const f = this.fluid; f.size.value.set(2.2, 3.6, 2.2); f.unrest.value = 1.15; f.lift.value = 11; f.soot.value = 0.35; [[0, 0, 0.42], [0.3, 0.12, 0.28], [-0.32, -0.08, 0.28], [0.04, -0.3, 0.24]].forEach(([x, z, r], i) => { f.sources[i].set(x, 0.07, z, r); f.power[i].set(1.05, 0.9, 0, 0); });
    const go = march(f, 26); this.shot = new Step('film', Fn(() => { const p = uv(); return go(vec3(p.x.sub(0.5).mul(f.size.x), p.y.mul(f.size.y), 1.1), vec3(0.0001, 0.0001, -1), float(0), float(2.2), float(0.5), this.clock); })());
    this.meshes = [this.placed(), this.running()];
  }
  private frameAt(p: N, back: N): N {
    const at = mod(this.head.sub(1).sub(back).add(FRAMES * 4), FRAMES).toVar(), a = floor(at).toVar(), q = p.clamp(vec2(1 / CW, 1.5 / CH), vec2(1 - 1 / CW, 1 - 1.5 / CH)), cell = (i: N) => texture(this.film.texture, vec2(mod(i, COLS), floor(i.add(0.01).div(COLS))).add(q).div(vec2(COLS, ROWS)));
    return mix(cell(a), cell(mod(a.add(1), FRAMES)), fract(at));
  }
  /** A flame that always faces the eye about its own upright, leaning on the wind. */
  private board(at: N, size: N, seed: N) {
    const p = positionGeometry.xy, flip = select(fract(seed.mul(7.31)).greaterThan(0.5), float(1), float(-1)), tall = p.y.add(0.5), side = normalize(vec3(camRight().x, 0, camRight().z)), sway = this.wind.mul(tall.mul(tall)).mul(size).mul(0.09);
    return at.add(side.mul(p.x.mul(size).mul(flip).mul(1.9))).add(vec3(0, tall.mul(size).mul(3).sub(size.mul(0.12)), 0)).add(sway);
  }
  private burn(seed: N, power: N, high: N = float(0)): N {
    const e = tsl.length(positionWorld.sub(cameraPosition)), c = this.frameAt(uv(), fract(seed.mul(3.77)).mul(FRAMES - 6)).toVar(), soft = ramp(0, 0.35, sceneDistance(cameraPosition).sub(e)).mul(0.75).add(0.25), foot = ramp(0, mix(float(0.05), float(0.34), high), uv().y), near = ramp(0.35, 1.4, e); return c.mul(power).mul(soft).mul(foot).mul(near);
  }
  private placed() {
    const g = strip(), m = glaze(), s = attribute('hSpot', 'vec4'), f = attribute('hForm', 'vec4'); this.spot.setUsage(DynamicDrawUsage); this.form.setUsage(DynamicDrawUsage); g.setAttribute('hSpot', this.spot); g.setAttribute('hForm', this.form); g.instanceCount = MAX;
    m.positionNode = this.board(tsl.vec3(s.xyz), s.w, f.x); m.colorNode = this.burn(varying(f.x), varying(f.y), varying(f.z)); m.name = 'el:hearths'; const q = drawn(g, m, 17); q.name = m.name; return q;
  }
  /** Flames on burning ground. No list: each stands on its own spot of a lattice round the player and asks the ground there whether it burns. */
  private running() {
    const g = strip(), m = glaze(), i = float(instanceIndex), c = floor(field.nodes.u.at.xz.div(STEP)), k = vec2(mod(i, LATTICE), floor(i.div(LATTICE))).sub(LATTICE / 2).add(c), seed = chance(k).toVar(), at = k.add(vec2(seed, chance(k, 1))).mul(STEP).toVar();
    const fire = liquidAt(at).z.toVar(), vSeed = varying(float(0), 'vRunSeed'), vFire = varying(float(0), 'vRunFire');
    m.positionNode = Fn(() => { vSeed.assign(seed); vFire.assign(ramp(0.02, 0.3, fire)); return this.board(vec3(at.x, cellAt(at).x, at.y), fire.mul(seed.mul(0.55).add(0.5)).toVar(), seed); })(); g.instanceCount = LATTICE * LATTICE;
    m.colorNode = this.burn(vSeed, vFire); m.name = 'el:running'; const q = drawn(g, m, 16); q.name = m.name; return q;
  }
  begin() { this.n = 0; }
  /** Whether anything burns, so the film must run. */ get busy() { return this.n > 0; }
  put(h: Hearth) { if (this.n >= MAX || h.power <= 0.01) return; const i = this.n++; this.spot.setXYZW(i, h.x, h.y, h.z, h.size); this.form.setXYZW(i, h.seed, Math.min(1, h.power * 1.3), h.high ? 1 : 0, 0); }
  end(running: boolean) { for (let i = this.n; i < MAX; i++) this.spot.setW(i, 0); (this.meshes[0].geometry as unknown as { instanceCount: number }).instanceCount = Math.max(1, this.n); this.spot.needsUpdate = this.form.needsUpdate = true; this.meshes[0].visible = this.n > 0; this.meshes[1].visible = running; }
  /** One step of the fire and one picture of it each thirtieth of a second, never two in one frame: a slow frame must not make the next one slower. Runs every frame at first, to have a film to show. True when it did. */
  step(r: WebGPURenderer, dt: number, wind: Vector3) {
    this.wind.value.lerp(wind, 1 - Math.exp(-dt * 4)); this.owed += dt; if (this.owed < BEAT && this.frame >= FRAMES) return false; const d = this.frame < FRAMES ? 1 / 30 : Math.min(this.owed, LONG); this.owed = 0;
    this.clock.value = (this.clock.value + d) % 1000; this.fluid.step(r, d); const k = this.frame++ % FRAMES; this.shot.patch(r, this.film, k % COLS * CW, Math.floor(k / COLS) * CH, CW, CH); this.head.value = this.frame % FRAMES; return true;
  }
  dispose() { this.fluid.dispose(); this.film.dispose(); this.shot.dispose(); }
}
