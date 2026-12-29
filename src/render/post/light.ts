import { DepthTexture, HalfFloatType, LessEqualCompare, LinearFilter, Matrix4, NodeMaterial, QuadMesh, RenderTarget, Vector3, type DirectionalLight, type PerspectiveCamera, type Scene, type Texture, type WebGPURenderer } from 'three/webgpu';
import { texture, uniform } from 'three/tsl';
import { gobo } from '../stage/gobo.ts';
import { tsl, type N } from './nodes.ts';
import { luma } from './grade.ts';
const { abs, clamp, exp, float, Fn, interleavedGradientNoise, Loop, int, length, log2, max, min, mix, normalize, rtt, screenCoordinate, smoothstep, uv, vec2, vec3, vec4 } = tsl;

/**
 * Reads the picture before it is printed. `around(p)` is log2 brightness of the wide neighbourhood of a screen point, `whole` that of the frame.
 * Both come from a 64 by 36 thumbnail, so they cost nothing. A wall swinging past the lens would pump `whole`, so it is eased by `Eye`.
 */
export function makeMeter(colour: N) {
  const small = rtt(Fn(() => { const p: N = uv(), s = float(0).toVar(); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) s.addAssign(log2(luma(colour.sample(p.add(vec2((x - 1.5) / 256, (y - 1.5) / 144))).rgb).clamp(0.0015, 1.2))); return vec4(s.div(16), 0, 0, 1); })(), 64, 36, { depthBuffer: false } as never) as N;
  const wide = rtt(Fn(() => { const p: N = uv(), s = float(0).toVar(); let sum = 0; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const k = Math.exp(-(x * x + y * y) / 7); sum += k; s.addAssign(small.sample(p.add(vec2(x * 1.7 / 64, y * 1.7 / 36)).clamp(0.008, 0.992)).r.mul(k)); } return vec4(s.div(sum), 0, 0, 1); })(), 64, 36, { depthBuffer: false } as never) as N;
  // The middle of the picture counts for more, the way a photographer meters.
  const one = rtt(Fn(() => { const s = float(0).toVar(); let sum = 0; for (let y = 0; y < 9; y++) for (let x = 0; x < 16; x++) { const u = (x + 0.5) / 16, v = (y + 0.5) / 9, k = Math.exp(-((u - 0.5) ** 2 + (v - 0.5) ** 2) * 3); sum += k; s.addAssign(wide.sample(vec2(u, v)).r.mul(k)); } return vec4(s.div(sum), 0, 0, 1); })(), 1, 1, { depthBuffer: false } as never) as N;
  return { around: (p: N): N => wide.sample(p).r, whole: one, parts: [small, wide, one] as { dispose(): void }[] };
}

/** The eye's adaptation: follows the frame's brightness over about a second, and at once when the camera cuts. */
export class Eye {
  readonly level: N; private a = Eye.target(); private b = Eye.target(); private k = uniform(1); private fresh = uniform(1); private was: N; private now: N; private quad: QuadMesh; private at = new Vector3(); private dir = new Vector3(); private p = new Vector3(); private d = new Vector3(); private frames = 0;
  private static target() { return new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType }); }
  constructor(whole: N) {
    this.was = texture(this.b.texture); this.now = texture(this.b.texture); const m = new NodeMaterial(), read = texture(whole.value as Texture) as N; m.name = 'eye';
    m.fragmentNode = vec4(mix(this.was.sample(vec2(0.5)).r, read.sample(vec2(0.5)).r, this.k), 0, 0, 1); this.quad = new QuadMesh(m); this.level = mix(this.now.sample(vec2(0.5)).r, whole.sample(vec2(0.5)).r, this.fresh);
  }
  /** Before the picture: decides whether this frame follows on from the last. */
  look(cam: PerspectiveCamera, dt: number) {
    cam.getWorldPosition(this.p); cam.getWorldDirection(this.d); const cut = this.frames++ < 3 || this.p.distanceTo(this.at) > 4 || this.d.dot(this.dir) < 0.75; this.at.copy(this.p); this.dir.copy(this.d); this.fresh.value = cut ? 1 : 0; this.k.value = cut ? 1 : 1 - Math.exp(-dt / 0.9);
  }
  /** After the picture: takes in what was seen. */
  adapt(r: WebGPURenderer) { const old = r.getRenderTarget(); r.setRenderTarget(this.a); this.quad.render(r); r.setRenderTarget(old); this.now.value = this.a.texture; this.was.value = this.a.texture; [this.a, this.b] = [this.b, this.a]; }
  dispose() { this.a.dispose(); this.b.dispose(); (this.quad.material as NodeMaterial).dispose(); }
}

/** Light standing in the air: marches each ray through the sun's own shadow map and the cloud pattern, at quarter resolution. */
export class Shafts {
  readonly node: N; private map: N; private sun: DirectionalLight | null = null; private blank = new DepthTexture(1, 1);
  constructor(scene: Scene, steps: number, worldAt: (p: N) => N, eye: N) {
    scene.traverse(o => { const l = o as DirectionalLight; if (l.isDirectionalLight && l.castShadow) this.sun = l; });
    this.blank.compareFunction = LessEqualCompare; this.blank.minFilter = this.blank.magFilter = LinearFilter; const map = this.map = texture(this.blank) as N, mat = uniform(new Matrix4()).onRenderUpdate((_: unknown, self: N) => { if (this.sun) self.value.copy(this.sun.shadow.matrix); }) as N;
    this.node = rtt(Fn(() => {
      const w = worldAt(uv()).toVar(), d = w.sub(eye).toVar(), dist = length(d).toVar(), ray = normalize(d).toVar(), reach = min(dist, 58).toVar(), jit = interleavedGradientNoise(screenCoordinate.xy).toVar(), sum = float(0).toVar();
      Loop({ start: int(0), end: int(steps), type: 'int', condition: '<' }, ({ i }: N) => {
        // Steps grow with distance: detail is wanted near, reach far off.
        const k = float(i).add(jit).div(steps).toVar(), t = k.mul(k).mul(0.6).add(k.mul(0.4)).mul(reach), p = eye.add(ray.mul(t)).toVar(), s = mat.mul(vec4(p, 1)).xyz.toVar(), q = vec3(s.x, s.y.oneMinus(), s.z.sub(0.0006)).toVar();
        const off = max(abs(s.x.sub(0.5)), abs(s.y.sub(0.5))), lit = mix(map.sample(q.xy.clamp(0.001, 0.999)).compare(q.z.clamp(0, 1)).r, float(0.6), smoothstep(0.42, 0.5, off));
        sum.addAssign(lit.mul(gobo(p).sub(0.4).max(0).mul(1.5)).mul(k.mul(1.2).add(0.4)));
      });
      // Steepened, so a shaft stands apart from the dark beside it instead of greying the whole air.
      const s = sum.div(steps).toVar(); return vec4(s.mul(smoothstep(0.3, 0.95, s)).mul(clamp(reach.div(58), 0, 1)), 0, 0, 1);
    })(), null, null, { depthBuffer: false, resolutionScale: 0.25 } as never) as N;
  }
  /** The shadow map exists only after the first frame, so it is swapped in when it does. */
  update() {
    const s = this.sun?.shadow; if (!s) return; const t = (s.map as unknown as { depthTexture?: DepthTexture } | null)?.depthTexture; if (t && this.map.value !== t) this.map.value = t;
  }
  dispose() { this.node.dispose(); this.blank.dispose(); }
}
/** Depth-aware blur of the quarter-size shafts. */
export function shaftAt(tex: N, zAt: (p: N) => N, p: N, z: N, px: N) {
  const s = float(0).toVar(), ws = float(0).toVar();
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [-2.2, 0], [2.2, 0], [0, 2.2], [0, -2.2]]) { const q = p.add(vec2(x * 4, y * 4).mul(px)), w = exp(abs(zAt(q).sub(z)).div(z.add(2)).mul(-14)).add(0.002).toVar(); s.addAssign(tex.sample(q).r.mul(w)); ws.addAssign(w); }
  return s.div(ws);
}
