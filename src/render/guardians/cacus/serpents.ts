import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, MeshStandardNodeMaterial, Vector3, Vector4 } from 'three/webgpu';
import { rng } from '../../../sim/math.ts';
import { mx_noise_float } from '../../noise.ts';
import { gap, T, type Q } from '../nimrod/place-stuff.ts';
import { eaten, told } from './skin.ts';

const { abs, attribute, cos, cross, dot, float, Fn, fract, mix, normalize, positionGeometry, select, sin, smoothstep, uniform, uniformArray, varyingProperty, vec3, vec4 } = T, n3 = mx_noise_float as unknown as (p: Q) => Q;
/** Where a serpent lies: its place, the way out, the way it runs, how long and how thick it is. */
export interface Spot { p: Vector3; n: Vector3; t: Vector3; long: number; r: number }
/** A tube of `rings` rounds of `sides`, x: round it, y: from tail to head. */
function hose(spots: Spot[], rings: number, sides: number, seed: number): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry(), p: number[] = [], ix: number[] = [], r = rng(seed), n = spots.length; for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) p.push(j / sides, (i / rings) ** 0.85, 0); for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); const A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4); spots.forEach((s, i) => { A.set([s.p.x, s.p.y, s.p.z, s.long], i * 4); B.set([s.n.x, s.n.y, s.n.z, r()], i * 4); C.set([s.t.x, s.t.y, s.t.z, s.r], i * 4); });
  g.setAttribute('sA', new InstancedBufferAttribute(A, 4)); g.setAttribute('sB', new InstancedBufferAttribute(B, 4)); g.setAttribute('sC', new InstancedBufferAttribute(C, 4)); g.instanceCount = n; return g;
}
interface Way { /** The line it lies along, 0 tail to 1 head. */ at: (v: Q) => Q; /** How thick it is there, times what it is. */ girth?: (v: Q) => Q; /** Drawn at all. */ on?: Q; burns?: boolean; thin?: boolean; dim?: number; /** It keeps to the ground and never stands before Dante. */ flat?: boolean }
/** Skin of a snake along any line. */
function hide(w: Way): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), A = attribute('sA', 'vec4'), B = attribute('sB', 'vec4'), C = attribute('sC', 'vec4'), vN = varyingProperty('vec3', 'snN'), vP = varyingProperty('vec4', 'snP'), vW = varyingProperty('vec3', 'snW'), vT = varyingProperty('vec3', 'snT');
  m.positionNode = Fn(() => {
    const v = positionGeometry.y, a = positionGeometry.x.mul(Math.PI * 2), c = w.at(v).toVar(), t = normalize(w.at(v.add(0.02)).sub(w.at(v.sub(0.02))).add(vec3(1e-5, 0, 0))).toVar(), up = B.xyz.add(vec3(0.013, 0.02, 0.011)), s = normalize(cross(t, up)).toVar(), o = cross(s, t).toVar();
    // A neck, a jaw broader than it, a snout; and a tail that comes to nothing.
    const head = smoothstep(0.87, 0.925, v).mul(smoothstep(1.015, 0.955, v)), /* Thickest past the middle, and no two of one build. */ stout = fract(B.w.mul(13.7)), r = C.w.mul(smoothstep(-0.04, 0.62, v).pow(1.25).mul(0.96).add(0.035)).mul(smoothstep(0.62, 0.885, v).mul(stout.mul(0.16).add(0.42)).oneMinus()).mul(stout.mul(0.5).add(0.85)).mul(head.mul(0.62).add(1)).mul(smoothstep(1.004, 0.965, v)).mul(w.girth ? w.girth(v) : 1), n = s.mul(cos(a)).add(o.mul(sin(a))).toVar(); /* A snout looks where it goes. */ vN.assign(normalize(n.add(t.mul(smoothstep(0.925, 0.995, v).mul(2.6))))); vT.assign(t); vP.assign(vec4(v, positionGeometry.x, B.w, A.w.div(C.w))); const p = c.add(s.mul(cos(a).mul(r).mul(head.mul(0.35).add(1)))).add(o.mul(sin(a).mul(r).mul(head.mul(-0.48).add(1)))); vW.assign(p); return w.on ? mix(vec3(0, -900, 0), p, select(w.on, float(1), float(0))) : p;
  })();
  const v = vP.x, u = vP.y, seed = vP.z, /* The plates of a head lie flat. */ smoothed = smoothstep(0.875, 0.91, v).mul(0.75).oneMinus(), L = v.mul(vP.w), back = sin(u.mul(Math.PI * 2)).mul(0.5).add(0.5), zig = abs(fract(L.mul(0.19)).sub(0.5)).mul(2), band = smoothstep(0.12, 0.02, abs(fract(u.add(0.25)).sub(0.5)).sub(zig.mul(0.13).add(0.03))), sc = abs(fract(L.mul(1.9).add(u.mul(13))).sub(0.5)).add(abs(fract(L.mul(1.9).sub(u.mul(13))).sub(0.5))), scale = smoothstep(0.15, 0.6, sc), /* One lies over the next. */ lap = fract(L.mul(1.9).add(u.mul(13))).add(fract(L.mul(1.9).sub(u.mul(13)))).sub(1);
  const tone = mix(vec3(0.075, 0.068, 0.03), mix(vec3(0.11, 0.05, 0.022), vec3(0.035, 0.05, 0.038), smoothstep(0.45, 0.55, fract(seed.mul(7.3)))), smoothstep(0.35, 0.4, seed)); let c: Q = mix(tone, vec3(0.012, 0.01, 0.009), band.mul(0.88)); c = mix(vec3(0.1, 0.09, 0.068), c, smoothstep(0.12, 0.4, back)).mul(scale.mul(0.6).add(0.5)).mul(w.dim ?? 1);
  const eye = smoothstep(0.014, 0.006, abs(v.sub(0.945))).mul(smoothstep(0.045, 0.025, abs(abs(fract(u.add(0.25)).sub(0.5)).sub(0.17)))), E = eaten(vW, told.ash); if (w.burns !== false) c = mix(c, vec3(0.015), smoothstep(0.1, 0.6, told.burn)); m.colorNode = c; m.roughnessNode = mix(float(0.55), float(0.2), scale); m.metalnessNode = float(0); m.normalNode = T.transformNormalToView(normalize(normalize(vN).add(normalize(vT).mul(lap).mul(smoothstep(13, 4, T.length(T.positionView)).mul(smoothed).mul(0.42)))));
  const f = float(1).sub(abs(dot(T.normalView, T.positionViewDirection))), wetly = w.burns === false ? vec3(0.05, 0.075, 0.11) : vec3(0.07, 0.05, 0.035); m.emissiveNode = vec3(1.3, 0.42, 0.04).mul(eye).mul(w.dim ?? 1).add(wetly.mul(f.mul(f).mul(f)).mul(w.dim ?? 1)).add(w.burns === false ? vec3(0) : vec3(3.4, 0.8, 0.1).mul(smoothstep(0.35, 0.75, n3(vW.mul(3).add(vec3(0, told.time.mul(-1.5), 0))).mul(0.5).add(0.5)).mul(told.burn).mul(told.ash.oneMinus()).add(E.near)));
  if (w.burns !== false) { m.maskNode = w.thin ? gap(0.5, 1.4).and(E.gone.not()) : E.gone.not(); m.maskShadowNode = E.gone.not(); } else { /* The lens may come down among them, and a serpent on the very glass is a pipe. */ const off = T.length(T.positionView).greaterThan(T.interleavedGradientNoise(T.screenCoordinate.xy).mul(1.6).add(2.2)); m.maskNode = w.flat ? T.length(T.positionView).greaterThan(T.interleavedGradientNoise(T.screenCoordinate.xy).mul(0.5).add(0.7)) : w.thin ? gap(0.7, 1.6).and(off) : off.and(gap(0.9, 2)); } m.name = 'cacus:serpents'; return m;
}
const mesh = (g: InstancedBufferGeometry, m: MeshStandardNodeMaterial, cast: boolean) => { const o = new Mesh(g, m); o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = true; return o; };

/** How the serpents are: `raise` 0 lying to 1 all up and hissing, `lag` what the ride does to them. */
export const mood = { raise: uniform(0.4) as Q, lag: uniform(new Vector3()) as Q, busy: uniform(1) as Q };
/** "Serpents as he had all along his back, / As far as where our countenance begins." They lie on him, and go where his back goes. `bones`: hind, middle, fore. */
export function onBack(spots: Spot[]): { mesh: Mesh; bones: Matrix4[] } {
  const bones = [new Matrix4(), new Matrix4(), new Matrix4()], [M0, M1, M2] = bones.map(b => uniform(b) as Q), A = attribute('sA', 'vec4'), B = attribute('sB', 'vec4'), C = attribute('sC', 'vec4'), t = told.time.mul(mood.busy);
  const at = (v: Q): Q => {
    const s = B.w.mul(6.283), long = A.w, n = B.xyz, f = C.xyz, side = cross(n, f), l = v.sub(0.45), up = smoothstep(0.38, 0.95, v), own = sin(t.mul(0.7).add(s.mul(3))).mul(0.3).add(0.75).mul(mood.raise).add(0.1), sway = sin(v.mul(9).add(s).sub(t.mul(2.3))).mul(0.16), look = sin(t.mul(1.3).add(s.mul(5))).mul(up).mul(up);
    const x = sway.mul(up.mul(0.35).oneMinus()).add(look.mul(0.24)).mul(long), z = l.mul(long).mul(up.mul(own).mul(0.62).oneMinus()), y = up.mul(up).mul(own).mul(long).mul(0.5).add(smoothstep(0.93, 1, v).mul(own).mul(-0.07)).add(C.w.mul(0.7)).sub(x.mul(x).mul(0.4).mul(up.oneMinus()));
    const p = A.xyz.add(f.mul(z)).add(side.mul(x)).add(n.mul(y)).add(mood.lag.mul(up).mul(long)); const g = vec4(p, 1), k = smoothstep(-1.1, -0.2, A.z), q = smoothstep(0.1, 1.1, A.z); return mix(mix(M0.mul(g).xyz, M1.mul(g).xyz, k), M2.mul(g).xyz, q);
  };
  return { mesh: mesh(hose(spots, 24, 8, 25), hide({ at, thin: true }), true), bones };
}
/** What boils in the ditches: "Such vipers, water-snakes, two-headed worms": heaps of them on the ground. */
export function inDitch(spots: Spot[], rings = 26, sides = 8, dim = 1): Mesh {
  const A = attribute('sA', 'vec4'), B = attribute('sB', 'vec4'), C = attribute('sC', 'vec4'), at = (v: Q): Q => { const s = B.w.mul(6.283), n = B.xyz, f = C.xyz, side = cross(n, f), up = smoothstep(0.45, 1, v), /* Some hardly stir, some never lie still. */ t = told.time.mul(fract(B.w.mul(5.3)).pow(2).mul(1.9).add(0.25)), /* And some strike: back, and out, quicker than the eye. */ beat = fract(told.time.mul(fract(B.w.mul(3.1)).mul(0.14).add(0.12)).add(B.w.mul(9))), hits = smoothstep(0.55, 0.6, fract(B.w.mul(17.1))), dart = smoothstep(0.86, 0.875, beat).mul(smoothstep(0.96, 0.885, beat)).sub(smoothstep(0.7, 0.85, beat).mul(smoothstep(0.875, 0.86, beat)).mul(0.4)).mul(hits), own = sin(t.mul(0.5).add(s.mul(3))).mul(0.5).add(0.5), x = sin(v.mul(11).add(s).sub(t.mul(2))).mul(0.13).add(sin(t.mul(0.9).add(s.mul(7))).mul(up).mul(0.2)), l = v.sub(0.5).add(sin(t.mul(0.33).add(s)).mul(0.22)); return A.xyz.add(f.mul(l.mul(up.mul(own).mul(0.5).oneMinus()).add(up.mul(up).mul(dart).mul(0.42))).add(side.mul(x.mul(dart.abs().mul(up).mul(0.7).oneMinus()))).mul(A.w)).add(n.mul(up.mul(up).mul(own).mul(0.42).mul(A.w).add(C.w.mul(0.8)).add(sin(v.mul(7).add(s.mul(2)).add(t)).mul(0.05).mul(A.w)))); };
  return mesh(hose(spots, rings, sides, 7), hide({ at, burns: false, dim }), false);
}
/** Those that run before him down the road, and round whoever stands in it. A serpent goes where its head went. `run`: seconds since they were let go; `man`: Dante, in the fight's frame. */
export class Van {
  readonly mesh: Mesh; readonly run = uniform(99) as Q; readonly man = uniform(new Vector3()) as Q;
  constructor(n = 260) {
    const R = rng(57), spots: Spot[] = Array.from({ length: n }, () => { const r = 0.05 + R() ** 1.6 * 0.11; return { p: new Vector3((R() + R() - 1) * 6.4, 0, 17 + R() * 34), n: new Vector3(0, 1, 0), t: new Vector3(0, 0, 1), long: 1.5 + r * 17, r }; }), A = attribute('sA', 'vec4'), B = attribute('sB', 'vec4'), C = attribute('sC', 'vec4'), pace = fract(B.w.mul(7.7)).mul(5.5).add(8.5), head = this.man.z.sub(A.z).add(pace.mul(this.run));
    const at = (v: Q): Q => { const s = B.w.mul(6.283), z = head.add(v.sub(1).mul(A.w).mul(0.86)), wide = C.w.mul(3.2).add(0.1), up = smoothstep(0.8, 1, v), x0 = A.x.add(sin(z.mul(fract(B.w.mul(3.3)).mul(0.9).add(1.5)).add(s)).mul(wide)), n = z.sub(this.man.z), side = select(A.x.greaterThan(this.man.x), float(1), float(-1)), clear = T.max(x0.sub(this.man.x).mul(side), C.w.mul(2).add(0.55).add(fract(B.w.mul(23)).mul(0.5))), x = mix(x0, this.man.x.add(clear.mul(side)), T.exp(n.mul(n).mul(-0.16))); return vec3(x, C.w.mul(0.75).add(up.mul(up).mul(fract(B.w.mul(11.9))).mul(0.34)), z); };
    this.mesh = mesh(hose(spots, 30, 8, 11), hide({ at, burns: false, flat: true, on: this.run.lessThan(20).and(head.lessThan(66)) }), true);
  }
}
/** Those that take hold of Dante's arm, or of anything: from his flank out to `goal`, and round and round it. */
export class Grasp {
  readonly mesh: Mesh; readonly from = uniform(new Vector3()) as Q; readonly goal = uniform(new Vector3()) as Q; /** The way what they hold runs, as long as they may wind along it. */ readonly along = uniform(new Vector3(0, 0.5, 0)) as Q; /** 0 to 1: how far they have it. */ readonly k = uniform(0) as Q; readonly girth = uniform(0.1) as Q;
  constructor(n = 5, long = 2.4, r = 0.05) {
    const R = rng(91), spots: Spot[] = Array.from({ length: n }, () => ({ p: new Vector3((R() - 0.5) * 0.7, (R() - 0.5) * 0.6, (R() - 0.5) * 0.9), n: new Vector3(0, 1, 0), t: new Vector3(1, 0, 0), long: long * (0.8 + R() * 0.5), r: r * (0.75 + R() * 0.6) })), A = attribute('sA', 'vec4'), B = attribute('sB', 'vec4');
    const at = (v: Q): Q => { const s = B.w.mul(6.283), reach = this.k.mul(1.25).sub(B.w.mul(0.25)).clamp(0, 1), u = v.mul(reach), a = this.from.add(A.xyz), g = this.goal, d = g.sub(a), w = smoothstep(0, 0.6, u), wind = smoothstep(0.5, 0.62, u), th = u.sub(0.5).mul(26).add(s).add(told.time.mul(0.6)), ax = normalize(this.along), e1 = normalize(cross(ax, vec3(0.31, 0.2, 0.93))), e2 = cross(ax, e1), arch = sin(w.mul(Math.PI)).mul(B.w.sub(0.4)).mul(0.9); return a.add(d.mul(w)).add(vec3(0, arch, 0)).add(e1.mul(cos(th)).add(e2.mul(sin(th))).mul(this.girth).mul(wind)).add(this.along.mul(u.sub(0.55).max(0).mul(2.2).sub(0.35).mul(wind))).add(vec3(sin(v.mul(8).add(s).sub(told.time.mul(5))), cos(v.mul(7).add(s).sub(told.time.mul(4))), 0).mul(0.07).mul(wind.oneMinus()).mul(smoothstep(0, 0.2, v))); };
    this.mesh = mesh(hose(spots, 44, 8, 3), hide({ at, burns: false }), true); this.mesh.visible = false;
  }
  update() { this.mesh.visible = this.k.value > 0.01; }
}
/** "One coiled itself then about his neck": those that bind him, limb by limb. */
export class Bonds {
  readonly mesh: Mesh; /** For each limb where it begins and ends, and in `w` how thick it is at each. */ readonly ends: Vector4[]; readonly k = uniform(0) as Q;
  constructor(limbs: number) {
    this.ends = Array.from({ length: limbs * 2 }, () => new Vector4()); const E = uniformArray(this.ends, 'vec4') as Q, R = rng(33), spots: Spot[] = Array.from({ length: limbs * 2 }, (_, i) => ({ p: new Vector3(Math.floor(i / 2), i % 2 ? 1 : 0, 2.6 + R()), n: new Vector3(0, 1, 0), t: new Vector3(1, 0, 0), long: 8, r: 0.1 + R() * 0.045 })), A = attribute('sA', 'vec4'), B = attribute('sB', 'vec4');
    const i = A.x.add(0.5).toInt().mul(2), a = E.element(i), b = E.element(i.add(1)), grown = this.k.mul(1.35).sub(B.w.mul(0.35)).clamp(0.001, 1);
    const at = (v: Q): Q => { const u = v.mul(grown), k = select(A.y.greaterThan(0.5), u.oneMinus(), u), ax = b.xyz.sub(a.xyz), n = normalize(ax), e1 = normalize(cross(n, vec3(0.23, 0.31, 0.92))), e2 = cross(n, e1), s = select(A.y.greaterThan(0.5), float(1), float(-1)), th = u.mul(6.283).mul(A.z).mul(s).add(B.w.mul(6.283)), r = mix(a.w, b.w, k).mul(sin(th.mul(2)).mul(0.06).add(1.03)).add(smoothstep(0.8, 1, v).mul(sin(told.time.mul(2.1).add(B.w.mul(20))).mul(0.12).add(0.16))); return a.xyz.add(ax.mul(k)).add(e1.mul(cos(th)).add(e2.mul(sin(th))).mul(r)); };
    this.mesh = mesh(hose(spots, 72, 8, 5), hide({ at }), true); this.mesh.visible = false;
  }
  update() { this.mesh.visible = this.k.value > 0.01; }
}
