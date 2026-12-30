import { DoubleSide, MeshStandardMaterial, MeshStandardNodeMaterial, Vector3, Vector4, type Matrix4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mx_noise_float as noise } from '../../../noise.ts';
import { FIG } from './body-bull.ts';
import { A } from '../../../../sim/guardians/asterion/plan.ts';
import { thin, through } from '../thin.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const mx_noise_float = noise as unknown as (p: N) => N; const { abs, clamp, cross, dot, float, Fn, max, mix, normalLocal, positionGeometry, positionLocal, sin, smoothstep, step, texture, uniform, uniformArray, uv, varying, vec2, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>;

/** His lips were grown shut, and his arms to his ribs. Where the jaw drops or the arm goes up, the skin between would be drawn out like dough: it is let go wherever it is pulled to far more than its length. `P`: the place on the sculpture. */
const pulled = (P: N, size: N): N => { const V = TSL.positionView as N; return max(V.dFdx().length().div(P.dFdx().length().max(1e-7)), V.dFdy().length().div(P.dFdy().length().max(1e-7))).div(size); };
const mired = (P: N, k: N): N => smoothstep(0.84, 0.5, P.y).mul(smoothstep(0.46, 0.38, abs(P.x))).mul(k);
const drawn = (P: N, size: N): N => { const pull = pulled(P, size), maw = smoothstep(-0.18, -0.24, P.z).mul(smoothstep(1.14, 1.18, P.y)).mul(smoothstep(1.46, 1.42, P.y)).mul(smoothstep(0.19, 0.15, abs(P.x))); return pull.greaterThan(mix(float(3.1), float(1.8), step(0.5, maw))); };
/** What the shaders are told each frame. */
export interface Told {
  time: { value: number }; /** Breath, -1 out to 1 in, times how hard. */ breath: { value: number }; /** 0 to 1: blood of others, and his own, that has dried on him. */ gore: { value: number }; /** Wet from the cow, then from sweat. */ wet: { value: number }; /** Light in each eye. */ eyeL: { value: number }; eyeR: { value: number };
  /** What hangs on him trails behind: metres on the sculpture, in his own frame. */ lag: { value: Vector3 }; foam: { value: number }; /** How many times the sculpture he stands. */ size: { value: number }; /** Metres before the lens in which he is let through. */ veil: { value: number };
  /** For each wound (1 to 5): how far open, seconds since. */ open: Vector4[]; /** 1 on two legs: blood runs down his back and not to his breast. */ up: { value: number }; /** 0 to 1: how black his legs are with the floor he has fought on. */ mire: { value: number };
}
export const told = (): Told => ({ time: uniform(0), breath: uniform(0), gore: uniform(0), wet: uniform(1), eyeL: uniform(1), eyeR: uniform(1), lag: uniform(new Vector3()), foam: uniform(0), size: uniform(A.size.scale), veil: uniform(3.4), open: Array.from({ length: 6 }, () => new Vector4()), up: uniform(0), mire: uniform(0) } as unknown as Told);
/** Where each wound is on the sculpture, its half sizes, and which way it bleeds: along the arm, or to the breast on four legs. */
export const WOUND = [null, { c: [-0.559, 0.794, 0.026], r: [0.1, 0.1, 0.085], f: [-0.15, -0.95, -0.29] }, { c: [0, 1.395, 0.4], r: [0.085, 0.1, 0.08], f: [0, -0.35, -0.94] }, { c: [0.431, 1.333, -0.062], r: [0.085, 0.062, 0.062], f: [0.35, -0.93, -0.1] }, { c: [-0.093, 1.463, -0.328], r: [0.055, 0.05, 0.075], f: [-0.05, -0.85, -0.5] }, { c: [0.259, 1.027, -0.061], r: [0.065, 0.06, 0.09], f: [-0.2, -0.5, -0.84] }] as const;

const smooth = (a: number, b: number, x: N): N => smoothstep(a, b, x);
export type Part = 'skin' | 'flesh' | 'horn';
/** He goes through the lens now and then, being what he is. What is nearer to it than `veil` metres is let through in grain, so that the picture never closes on his hide. */
export function dress(part: Part, src: MeshStandardMaterial, Q: Matrix4, T: Told): MeshStandardNodeMaterial {
  const m = made(part, src, Q, T), S = (TSL as unknown as Record<string, N>), at = S.screenCoordinate.xy, grain = S.fract(S.fract(at.x.mul(0.06711056).add(at.y.mul(0.00583715))).mul(52.9829189)), far = S.positionView.z.negate(), seen = far.greaterThan((T.veil as unknown as N).mul(grain.mul(0.45).add(0.55)));
  thin(m, seen.and(through())); return m;
}
/** One material for one share of him. `Q`: from the mesh's packed numbers to the sculpture. All patterns live on the sculpture, so they do not swim when he moves. */
function made(part: Part, src: MeshStandardMaterial, Q: Matrix4, T: Told): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ map: src.map, normalMap: src.normalMap, normalScale: src.normalScale, roughnessMap: src.roughnessMap, side: part === 'horn' ? src.side : DoubleSide }), u = T as unknown as Record<keyof Told, N>, open = uniformArray(T.open, 'vec4') as N;
  const P0 = (uniform(Q) as N).mul(TSL.vec4(positionGeometry, 1)).xyz, P = varying(P0) as N, base = (texture(src.map!) as N).sample(uv()), orm = (texture(src.roughnessMap!) as N).sample(uv());

  // Flanks that work like bellows, a hump, a beard and a mane that arrive late.
  m.positionNode = Fn(() => {
    if (part === 'horn') return positionLocal;
    const p = P0, ax = abs(p.x), flank = smooth(0.84, 0.95, p.y).mul(smooth(1.3, 1.12, p.y)).mul(smooth(0.42, 0.34, ax)), hump = smooth(1.15, 1.4, p.y).mul(smooth(0.1, 0.32, p.z)).mul(smooth(0.42, 0.2, ax)), beard = smooth(1.29, 1.08, p.y).mul(smooth(1.0, 1.05, p.y)).mul(smooth(-0.17, -0.24, p.z)).mul(smooth(0.16, 0.1, ax)), mane = smooth(0.17, 0.24, ax).mul(smooth(0.4, 0.33, ax)).mul(smooth(1.3, 1.38, p.y)).mul(smooth(1.56, 1.48, p.y));
    return positionLocal.add(normalLocal.mul(flank.mul(u.breath.mul(0.014).add(0.003)))).add(u.lag.mul(hump.mul(0.35).add(beard.mul(1.1)).add(mane.mul(0.4))));
  })();

  const n1 = (mx_noise_float(P.mul(9)) as N).mul(0.5).add(0.5).toVar(), n2 = (mx_noise_float(P.mul(38)) as N).mul(0.5).add(0.5).toVar(), fine = (mx_noise_float(P.mul(170)) as N).mul(0.5).add(0.5).toVar();
  /** How deep in a wound this place is: the same ellipsoids the meat below was cut with, with a torn edge. */
  const depth = (i: number): N => { const w = WOUND[i]!, q = P.sub(vec3(...w.c)).div(vec3(...w.r)); return clamp(float(1).sub(q.length().mul(float(0.5).add(n2.mul(0.55)).add(n1.mul(0.6)))), 0, 1); };
  const near = step(0.5, uv(1).x.mul(16)).mul(step(uv(1).x.mul(16), 1.5)), bite = max(uv(1).y.mul(near), 0).add(n2.sub(0.5).mul(0.16).mul(near));

  if (part === 'flesh') {
    // What lies under the skin. Nothing of it is drawn until he is opened there.
    const id = uv(1).x.mul(16).add(0.5).floor().toInt(), o = open.element(id).x, D = uv(1).y, gap = float(1).sub(o), fibre = (mx_noise_float(P.mul(vec3(210, 60, 210))) as N).mul(0.5).add(0.5), pulse = sin(u.time.mul(6.2)).mul(0.5).add(0.5);
    m.maskNode = o.greaterThan(0.01).and(D.greaterThan(gap.sub(0.24))); const bone = smooth(0.52, 0.75, base.r.add(base.g)).mul(step(id.toFloat(), 1.5)), dark = mix(vec3(0.3, 0.012, 0.01), vec3(0.012, 0.001, 0.0015), smooth(0.1, 0.6, D));
    m.colorNode = mix(base.rgb.mul(vec3(0.9, 0.42, 0.4)).add(dark.mul(fibre.mul(0.7).add(0.35))).mul(0.5).mul(mix(float(1), float(0.3), smooth(0.2, 0.75, D))), vec3(0.62, 0.5, 0.36).mul(fibre.mul(0.35).add(0.6)).mul(vec3(1, 0.72, 0.62)), bone.mul(0.85)); m.roughnessNode = mix(float(0.2), float(0.5), fibre); m.emissiveNode = vec3(0.05, 0.0015, 0.001).mul(pulse.mul(smooth(0.3, 0.9, D)).mul(0.5)); m.metalnessNode = float(0); return m;
  }

  /** Streams from one wound: they start at its lip, find their own ways, and get longer with the seconds. */
  const stream = (i: number, f: readonly number[], long: number, wide: number): N => {
    const w = WOUND[i]!, o = open.element(i), F = vec3(...f).normalize(), q = P.sub(vec3(...w.c)), a = dot(q, F), s = q.sub(F.mul(a)), run = o.y.mul(0.055).add(0.05).min(long), wander = (mx_noise_float(P.mul(vec3(13, 13, 13)).add(i * 7)) as N).mul(0.028), k = vec3(F.y, F.z, F.x), e1 = cross(F, k).normalize(), e2 = cross(F, e1), across = vec2(dot(s, e1).add(wander), dot(s, e2).sub(wander.mul(0.7)));
    const lane = (mx_noise_float(vec3(across.mul(58), a.mul(4).add(i * 3))) as N).mul(0.5).add(0.5), reach = run.mul(lane.mul(1.25).add(0.05)); return smooth(0.42, 0.56, lane).mul(smooth(0, 0.012, reach.sub(a))).mul(smooth(-0.02, 0.01, a)).mul(smooth(wide, wide * 0.55, s.length())).mul(smooth(0.02, 0.25, o.x));
  };
  // The hump bleeds forward over both shoulders while he is on four legs, and down his back when he stands.
  const mine = part === 'horn' ? float(0) : max(max(stream(1, WOUND[1]!.f, 0.3, 0.095), stream(3, WOUND[3]!.f, 0.75, 0.11)), max(max(stream(2, WOUND[2]!.f, 0.5, 0.2), stream(2, [0, -1, 0.05], 0.85, 0.15).mul(u.up)), max(stream(4, WOUND[4]!.f, 0.3, 0.085), stream(5, WOUND[5]!.f, 0.4, 0.14)))).toVar();
  const splat = n1.mul(0.62).add(n2.mul(0.3)).add(fine.mul(0.14)), front = smooth(0.02, -0.2, P.z).mul(0.12).add(smooth(0.42, 0.6, abs(P.x)).mul(smooth(0.95, 0.7, P.y)).mul(0.22)).add(smooth(1.5, 1.34, P.y).mul(smooth(-0.3, -0.4, P.z)).mul(0.3)), old = smooth(0, 0.09, splat.add(front).sub(float(1.04).sub(u.gore.mul(0.33)))).toVar();
  const red = mix(vec3(0.03, 0.003, 0.0025), vec3(0.075, 0.006, 0.005), n2), dry = vec3(0.03, 0.0125, 0.01);
  /** Dust in the light behind him: an edge that parts him from a dark wall, on what faces up or out. */
  const brink = (k: number): N => { const f = float(1).sub(abs(dot(TSL.normalView as N, TSL.positionViewDirection as N))), sky = (TSL.normalWorld as N).y.mul(0.5).add(0.62).clamp(0, 1); return vec3(0.115, 0.07, 0.052).mul(f.mul(f).mul(f)).mul(sky).mul(k); };

  if (part === 'horn') {
    // The horns, his teeth and tongue do not bleed; the points of the horns are red with those he has met.
    m.maskNode = drawn(P, u.size).not(); const out = vec3(abs(P.x), P.y, P.z).sub(vec3(FIG.horn.x, FIG.horn.y, FIG.horn.z)).length(), tip = smooth(0.2, 0.36, out).mul(step(0.17, abs(P.x))), blood = smooth(0.98, 1.05, n1.mul(0.7).add(n2.mul(0.3)).add(tip.mul(0.4)).add(u.gore.mul(0.3)));
    m.colorNode = mix(base.rgb.mul(fine.mul(0.35).add(0.8)), mix(dry, red, 0.6), blood); m.roughnessNode = mix(orm.g, float(0.3), blood.mul(0.6)); m.metalnessNode = float(0); return m;
  }

  // The hide as it was grown; filthier below, and blackest over the spine, as bulls are.
  const lum = dot(base.rgb, vec3(0.3, 0.59, 0.11)), bare = smooth(0.045, 0.13, lum), low = smooth(0.42, 0.05, P.y); const tuft = smooth(0.11, 0.07, abs(P.x)).mul(smooth(1.02, 1.05, P.y)).mul(smooth(1.24, 1.17, P.y)).mul(smooth(-0.2, -0.23, P.z)).mul(smooth(0.1, 0.05, lum)), hide = mix(base.rgb, vec3(0.17, 0.095, 0.058).mul(n2.mul(0.5).add(0.7)), tuft.mul(0.75)); let c: N = hide.mul(n1.mul(0.3).add(fine.mul(0.24)).add(0.75)); c = mix(c, vec3(0.03, 0.022, 0.016).mul(n2.add(0.5)), low.mul(n2.mul(0.5).add(0.35)));
  const D = [bite, depth(2), depth(3), depth(4), depth(5)], lip = (i: number): N => { const o = open.element(i + 1).x, gap = float(1).sub(o); return smooth(0, 1, D[i].sub(gap.sub(0.3)).div(0.3)).mul(step(0.01, o)).mul(step(0.001, D[i])); }, edge = max(max(lip(0), lip(1)), max(lip(2), max(lip(3), lip(4)))).toVar();
  const hole = D.map((d, i) => { const o = open.element(i + 1).x; return d.greaterThan(float(1).sub(o)).and(o.greaterThan(0.01)); }); 
  const split = drawn(P, u.size), inner = (TSL.frontFacing as N).select(float(0), float(1));
  m.maskNode = hole.reduce((a, b) => a.or(b)).or(split).not();
  // His mouth: lather, and what he has been eating.
  const jaws = smooth(-0.32, -0.38, P.z).mul(smooth(1.255, 1.29, P.y)).mul(smooth(1.4, 1.35, P.y)), lather = smooth(0.58, 0.68, (mx_noise_float(P.mul(vec3(230, 230, 230)).add(vec3(0, u.time.mul(0.5), 0))) as N).mul(0.5).add(0.5).add(jaws.mul(u.foam).mul(0.27)).sub(0.22)).mul(jaws).mul(u.foam);
  const wetRed = clamp(max(mine, edge.mul(0.9)), 0, 1); c = mix(c, mix(dry, red, smooth(0.5, 0.8, n1).mul(0.5)), old.mul(0.82)); c = mix(c, red, wetRed.mul(0.94)); c = mix(c, vec3(0.42, 0.37, 0.31), lather.mul(0.6));
  const e = vec3(abs(P.x), P.y, P.z).sub(vec3(FIG.eye.x, FIG.eye.y, FIG.eye.z)), left = step(P.x, 0), glow = mix(u.eyeR, u.eyeL, left), el = e.mul(vec3(1, 1.5, 1)).length(), ball = smooth(0.021, 0.013, el), rim = smooth(0.06, 0.018, el).mul(float(1).sub(ball));
  // Where it is drawn taut, from rib to arm, it is dry, dark and dull, and takes no light, or it would shine like a sheet.
  const taut = smooth(1.45, 2.1, pulled(P, u.size)).mul(smooth(1.2, 1.1, P.y)).toVar(); c = mix(c, vec3(0.034, 0.017, 0.012).mul(n1.mul(0.8).add(0.6)), taut.mul(0.92));
  c = c.mul(mix(float(1), float(0.3), mired(P, u.mire)));
  m.colorNode = mix(mix(c, vec3(0.05, 0.006, 0.006).mul(n2.add(0.4)), inner), vec3(0.02, 0.003, 0.002), ball); m.metalnessNode = float(0);
  // Sweat on what is bare, wet from the cow on all of him: streaks of it, that take the light.
  const streak = smooth(0.5, 0.68, (mx_noise_float(P.mul(vec3(17, 3.2, 17))) as N).mul(0.5).add(0.5)).mul(u.wet), damp = u.wet.mul(mix(float(0.12), float(0.34), bare)).add(streak.mul(0.22)), snot = smooth(0.05, 0.025, vec3(abs(P.x), P.y, P.z).sub(vec3(FIG.nose.x, FIG.nose.y, FIG.nose.z)).length()).mul(0.6); m.roughnessNode = clamp(mix(mix(mix(orm.g.sub(damp).add(fine.sub(0.5).mul(0.14)).max(mix(float(0.56), float(0.34), bare)), float(0.45), old), float(0.13), wetRed), float(0.14), max(ball, snot)).max(taut.mul(0.95)).max(inner.mul(0.8)), 0.1, 1);
  m.emissiveNode = brink(1.2).add(mix(vec3(2.6, 0.34, 0.02), vec3(4.6, 1.7, 0.3), smooth(0.012, 0.003, el)).mul(ball).mul(glow)).add(vec3(0.5, 0.035, 0.003).mul(rim).mul(glow).mul(0.08)); return m;
}

/** How many layers of hair stand on his hide. */
export const COAT = 4;
/** One layer of his hair, `k` from 0 at the hide to 1 at the points: locks that grow out of the baked coat, fall, stick together where he is wet, and are gone round what is torn open. It grows only where he was painted with hair. */
export function coat(k: number, src: MeshStandardMaterial, Q: Matrix4, T: Told): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), u = T as unknown as Record<keyof Told, N>, open = uniformArray(T.open, 'vec4') as N, S = TSL as unknown as Record<string, N>, P0 = (uniform(Q) as N).mul(TSL.vec4(positionGeometry, 1)).xyz, P = varying(P0) as N, base = (texture(src.map!) as N).sample(uv());
  const ax = abs(P0.x), top = smooth(1.12, 1.4, P0.y).mul(0.6).add(smooth(-0.02, 0.2, P0.z).mul(smooth(0.75, 1.1, P0.y)).mul(0.4)), long = mix(float(0.017), float(0.05), top).mul(smooth(-0.40, -0.27, P0.z).mul(0.8).add(0.2)), hang = max(mix(float(0.55), float(0.95), smooth(0.2, 0.8, top)), smooth(0.3, 0.5, ax).mul(0.6));
  m.positionNode = Fn(() => { const wave = sin(P0.x.mul(31).add(P0.z.mul(23)).add(u.time.mul(1.7))).mul(0.0016), fall = vec3(wave, float(-1).mul(hang), 0.12).mul(long).mul(k * k); return positionLocal.add(normalLocal.mul(long.mul(k * (1 - 0.35 * k) + 0.05))).add(fall).add(u.lag.mul(k * k).mul(top.mul(0.5).add(0.1))); })();
  // Locks are cells that go through all the layers, each narrower and rarer than the one below. Two sizes: the lock, and the hairs in it.
  const cell = (f: number, seed: number): N => { const q = P.mul(vec3(f, f * 0.13, f)).add((mx_noise_float(P.mul(26).add(seed)) as N).mul(0.9)), i = q.floor(), r = S.fract(sin(dot(i, vec3(127.1, 311.7, 74.7)).add(seed)).mul(43758.5453)), o = q.sub(i).sub(vec3(0.5)).length(); return r.mul(0.75).add(0.35).sub(o.mul(0.75 + 0.5 * k)); };
  const lock = cell(64, 1).toVar(), hairs = cell(210, 5).toVar(), ratio = base.r.div(base.g.max(0.004)), hairy = smooth(1.75, 1.42, ratio).mul(smooth(0.11, 0.2, P.y)).mul(smooth(0.30, 0.17, dot(base.rgb, vec3(0.3, 0.59, 0.11)))).toVar();
  const torn = [1, 2, 3, 4, 5].map(i => { const w = WOUND[i]!, o = open.element(i).x; return P.sub(vec3(...w.c)).div(vec3(...w.r)).length().lessThan(o.mul(1.05)).and(o.greaterThan(0.01)); }).reduce((a, b) => a.or(b)), S2 = S.screenCoordinate.xy, grain = S.fract(S.fract(S2.x.mul(0.06711056).add(S2.y.mul(0.00583715))).mul(52.9829189)), seen = S.positionView.z.negate().greaterThan(u.veil.mul(grain.mul(0.45).add(0.55)));
  m.maskNode = lock.mul(0.72).add(hairs.mul(0.34)).mul(hairy).greaterThan(0.16 + 0.5 * k).and(torn.not()).and(seen).and(through()).and(drawn(P, u.size).not());
  const n1 = (mx_noise_float(P.mul(9)) as N).mul(0.5).add(0.5), clot = smooth(0.62, 0.8, n1.add(u.gore.mul(0.18))).mul(u.gore.min(1)); m.colorNode = mix(base.rgb.mul(hairs.mul(0.6).add(0.35 + 0.85 * k)).mul(vec3(1.08, 1, 0.92)), vec3(0.045, 0.007, 0.006), clot.mul(0.7)).mul(mix(float(1), float(0.34), mired(P, u.mire))); m.roughnessNode = float(0.72).sub(u.wet.mul(0.2)).sub(clot.mul(0.2)); m.metalnessNode = float(0);
  const f = float(1).sub(abs(dot(TSL.normalView as N, TSL.positionViewDirection as N))); m.emissiveNode = vec3(0.115, 0.07, 0.052).mul(f.mul(f).mul(f)).mul((TSL.normalWorld as N).y.mul(0.5).add(0.62).clamp(0, 1)).mul(0.9 * k); return m;
}
