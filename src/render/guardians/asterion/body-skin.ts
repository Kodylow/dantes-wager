import { DoubleSide, MeshStandardMaterial, MeshStandardNodeMaterial, Vector3, Vector4, type Matrix4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mx_noise_float as noise } from '../../noise.ts';
import { readScan } from '../../skins/scans.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const mx_noise_float = noise as unknown as (p: N) => N; const { abs, attribute, clamp, cross, dot, exp, float, Fn, fract, max, min, mix, normalLocal, normalMap, positionGeometry, positionLocal, sin, smoothstep, step, texture, uniform, uniformArray, uv, varying, vec2, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>;

/** What the shaders are told each frame. */
export interface Told {
  time: { value: number }; /** Breath, -1 out to 1 in, times how hard. */ breath: { value: number }; /** 0 to 1: blood of others, and his own, that has dried on him. */ gore: { value: number }; /** Wet from the cow, then from sweat. */ wet: { value: number }; /** Light in each eye. */ eyeL: { value: number }; eyeR: { value: number };
  /** What hangs on him trails behind: metres on the sculpture, in his own frame. */ lag: { value: Vector3 }; foam: { value: number }; /** Metres before the lens in which he is let through. */ veil: { value: number };
  /** For each wound (1 to 5): how far open, seconds since. */ open: Vector4[]; /** 1 on two legs: blood runs down his back and not to his breast. */ up: { value: number };
}
export const told = (): Told => ({ time: uniform(0), breath: uniform(0), gore: uniform(0), wet: uniform(1), eyeL: uniform(1), eyeR: uniform(1), lag: uniform(new Vector3()), foam: uniform(0), veil: uniform(3.4), open: Array.from({ length: 6 }, () => new Vector4()), up: uniform(0) } as unknown as Told);
/** Where each wound is on the sculpture, its half sizes, and which way it bleeds: along the arm, or to the breast on four legs. */
export const WOUND = [null, { c: [-0.602, 0.902, -0.049], r: [0.1, 0.1, 0.075], f: [-0.58, -0.7, -0.41] }, { c: [0, 1.44, 0.215], r: [0.075, 0.1, 0.075], f: [0, -0.35, -0.94] }, { c: [0.33, 1.405, 0.02], r: [0.08, 0.062, 0.055], f: [0.49, -0.87, 0] }, { c: [-0.08, 1.535, -0.25], r: [0.05, 0.05, 0.07], f: [-0.05, -0.85, -0.5] }, { c: [0.215, 1.07, 0.02], r: [0.06, 0.055, 0.09], f: [-0.2, -0.5, -0.84] }] as const;

const smooth = (a: number, b: number, x: N): N => smoothstep(a, b, x);
export type Part = 'skin' | 'flesh' | 'horn' | 'coat' | 'hoof';
/** He goes through the lens now and then, being what he is. What is nearer to it than `veil` metres is let through in grain, so that the picture never closes on his hide. */
export function dress(part: Part, src: MeshStandardMaterial, Q: Matrix4, T: Told): MeshStandardNodeMaterial {
  const m = made(part, src, Q, T), S = (TSL as unknown as Record<string, N>), at = S.screenCoordinate.xy, grain = S.fract(S.fract(at.x.mul(0.06711056).add(at.y.mul(0.00583715))).mul(52.9829189)), far = S.positionView.z.negate(), seen = far.greaterThan((T.veil as unknown as N).mul(grain.mul(0.45).add(0.55)));
  m.maskNode = m.maskNode ? (m.maskNode as N).and(seen) : seen; return m;
}
/** One material for one share of him. `Q`: from the mesh's packed numbers to the sculpture. All patterns live on the sculpture, so they do not swim when he moves. */
function made(part: Part, src: MeshStandardMaterial, Q: Matrix4, T: Told): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ map: src.map, normalMap: src.normalMap, roughnessMap: src.roughnessMap, side: part === 'coat' ? DoubleSide : src.side, alphaTest: 0 }), u = T as unknown as Record<keyof Told, N>, open = uniformArray(T.open, 'vec4') as N;
  const P0 = part === 'coat' ? (attribute('aRoot', 'vec4') as N).xyz : part === 'skin' || part === 'flesh' ? attribute('aWas', 'vec3') as N : (uniform(Q) as N).mul(TSL.vec4(positionGeometry, 1)).xyz, P = varying(P0) as N, plain = part === 'coat' || part === 'hoof', base = plain ? vec3(0.1) : (texture(src.map!) as N).sample(uv()), orm = plain ? vec3(0.6) : (texture(src.roughnessMap!) as N).sample(uv());

  // Flanks that work like bellows, a hump and a throat that arrive late.
  m.positionNode = Fn(() => {
    const p = P0, side = smooth(0.1, 0.2, abs(p.x)), flank = smooth(0.82, 0.95, p.y).mul(smooth(1.36, 1.16, p.y)).mul(smooth(0.36, 0.26, abs(p.x))).mul(side.mul(0.75).add(0.25)), hump = smooth(1.2, 1.42, p.y).mul(smooth(0.02, 0.17, p.z)).mul(smooth(0.32, 0.12, abs(p.x))), throat = smooth(1.2, 1.3, p.y).mul(smooth(1.45, 1.36, p.y)).mul(smooth(-0.02, -0.14, p.z)).mul(smooth(0.14, 0.05, abs(p.x)));
    const thick = part === 'horn' || part === 'hoof' ? float(0) : hump.mul(0.016).add(flank.mul(u.breath.mul(0.013).add(0.004))).add(smooth(0.4, 0.46, abs(p.x)).mul(smooth(1.1, 1.0, p.y)).mul(smooth(0.74, 0.82, p.y)).mul(0.008)); let loose: N = hump.mul(0.35).add(throat.mul(0.5));
    if (part === 'coat') { const K = attribute('aLock', 'vec4') as N, L = (attribute('aRoot', 'vec4') as N).w, t = K.y.mul(K.y), w = sin(u.time.mul(4.1).add(K.z.mul(9)).add(p.y.mul(7))).mul(0.05).add(sin(u.time.mul(1.7).add(p.x.mul(11))).mul(0.06)); return positionLocal.add(normalLocal.mul(thick)).add(u.lag.mul(loose.add(t.mul(L).mul(7)))).add(vec3(w, float(u.up).mul(0.3).sub(0.42), w.mul(0.7)).mul(t).mul(L)); }
    return part === 'horn' || part === 'hoof' ? positionLocal : positionLocal.add(normalLocal.mul(thick)).add(u.lag.mul(loose));
  })();

  const n1 = (mx_noise_float(P.mul(9)) as N).mul(0.5).add(0.5).toVar(), n2 = (mx_noise_float(P.mul(38)) as N).mul(0.5).add(0.5).toVar(), fine = (mx_noise_float(P.mul(170)) as N).mul(0.5).add(0.5).toVar();
  /** How deep in a wound this place is: the same ellipsoids the meat below was cut with, with a torn edge. */
  const depth = (i: number): N => { const w = WOUND[i]!, q = P.sub(vec3(...w.c)).div(vec3(...w.r)); return clamp(float(1).sub(q.length().mul(float(0.5).add(n2.mul(0.55)).add(n1.mul(0.6)))), 0, 1); };
  const near = step(0.5, uv(1).x.mul(16)).mul(step(uv(1).x.mul(16), 1.5)), bite = max(uv(1).y.mul(near), 0).add(n2.sub(0.5).mul(0.16).mul(near));

  if (part === 'flesh') {
    // What lies under the skin. Nothing of it is drawn until he is opened there.
    const id = uv(1).x.mul(16).add(0.5).floor().toInt(), o = open.element(id).x, D = uv(1).y, gap = float(1).sub(o), fibre = (mx_noise_float(P.mul(vec3(210, 60, 210))) as N).mul(0.5).add(0.5), pulse = sin(u.time.mul(6.2)).mul(0.5).add(0.5);
    m.maskNode = o.greaterThan(0.01).and(D.greaterThan(gap.sub(0.24))); const bone = smooth(0.52, 0.75, base.r.add(base.g)).mul(step(id.toFloat(), 1.5)), dark = mix(vec3(0.3, 0.012, 0.01), vec3(0.012, 0.001, 0.0015), smooth(0.1, 0.6, D));
    m.colorNode = mix(base.rgb.mul(vec3(0.9, 0.42, 0.4)).add(dark.mul(fibre.mul(0.7).add(0.35))).mul(0.4).mul(mix(float(1), float(0.3), smooth(0.2, 0.75, D))), vec3(0.62, 0.5, 0.36).mul(fibre.mul(0.35).add(0.6)).mul(vec3(1, 0.72, 0.62)), bone.mul(0.85)); m.roughnessNode = mix(float(0.2), float(0.5), fibre); m.emissiveNode = vec3(0.05, 0.0015, 0.001).mul(pulse.mul(smooth(0.3, 0.9, D)).mul(0.5)); m.metalnessNode = float(0); return m;
  }

  /** Streams from one wound: they start at its lip, find their own ways, and get longer with the seconds. */
  const stream = (i: number, f: readonly number[], long: number, wide: number): N => {
    const w = WOUND[i]!, o = open.element(i), F = vec3(...f).normalize(), q = P.sub(vec3(...w.c)), a = dot(q, F), s = q.sub(F.mul(a)), run = o.y.mul(0.055).add(0.05).min(long), wander = (mx_noise_float(P.mul(vec3(13, 13, 13)).add(i * 7)) as N).mul(0.028), k = vec3(F.y, F.z, F.x), e1 = cross(F, k).normalize(), e2 = cross(F, e1), across = vec2(dot(s, e1).add(wander), dot(s, e2).sub(wander.mul(0.7)));
    const lane = (mx_noise_float(vec3(across.mul(58), a.mul(4).add(i * 3))) as N).mul(0.5).add(0.5), reach = run.mul(lane.mul(1.25).add(0.05)); return smooth(0.42, 0.56, lane).mul(smooth(0, 0.012, reach.sub(a))).mul(smooth(-0.02, 0.01, a)).mul(smooth(wide, wide * 0.55, s.length())).mul(smooth(0.02, 0.25, o.x));
  };
  // The hump bleeds forward over both shoulders while he is on four legs, and down his back when he stands.
  const mine = max(max(stream(1, WOUND[1]!.f, 0.3, 0.085), stream(3, WOUND[3]!.f, 0.75, 0.1)), max(max(stream(2, WOUND[2]!.f, 0.5, 0.2), stream(2, [0, -1, 0.05], 0.85, 0.15).mul(u.up)), max(stream(4, WOUND[4]!.f, 0.3, 0.075), stream(5, WOUND[5]!.f, 0.4, 0.13)))).toVar();
  const splat = n1.mul(0.62).add(n2.mul(0.3)).add(fine.mul(0.14)), front = smooth(0.02, -0.18, P.z).mul(0.12).add(smooth(0.42, 0.6, abs(P.x)).mul(0.16)).add(smooth(1.5, 1.38, P.y).mul(smooth(-0.24, -0.34, P.z)).mul(0.3)), old = smooth(0, 0.09, splat.add(front).sub(float(1.02).sub(u.gore.mul(0.37)))).toVar();
  const red = mix(vec3(0.03, 0.003, 0.0025), vec3(0.075, 0.006, 0.005), n2), dry = vec3(0.024, 0.0115, 0.01);

  /** Dust in the light behind him: an edge that parts him from a dark wall, on what faces up or out. */
  const brink = (k: number): N => { const f = float(1).sub(abs(dot(TSL.normalView as N, TSL.positionViewDirection as N))), sky = (TSL.normalWorld as N).y.mul(0.5).add(0.62).clamp(0, 1); return vec3(0.115, 0.07, 0.052).mul(f.mul(f).mul(f)).mul(sky).mul(k); };
  if (part === 'coat') {
    // Winter hide: black at the root, rust and dun where the weather has been at the ends; matted flat and shining where blood has dried in it.
    const K = varying(attribute('aLock', 'vec4')) as N, strand = (mx_noise_float(vec3(K.x.mul(5).add(K.z.mul(40)), K.y.mul(1.4), K.w.mul(30))) as N).mul(0.5).add(0.5), young = smooth(0.35, 0.75, n1), root = vec3(0.0045, 0.0035, 0.0035), end = mix(mix(vec3(0.026, 0.021, 0.02), vec3(0.09, 0.054, 0.034), K.z.mul(young.mul(0.7).add(0.3))), vec3(0.2, 0.145, 0.1), smooth(0.86, 1, K.w).mul(0.7)).mul(mix(float(1.15), float(0.36), smooth(1.05, 1.28, P.y))), mud = smooth(0.4, 0.08, P.y).mul(0.6), mat = max(mine, old.mul(smooth(0.55, 0.9, K.w)).mul(0.8)); m.maskNode = (mx_noise_float(vec3(K.x.mul(3.4).add(K.z.mul(70)), K.y.mul(2.2), K.w.mul(50))) as N).mul(0.5).add(0.5).greaterThan(K.y.sub(0.45).mul(0.85));
    m.colorNode = mix(mix(mix(root, end, K.y.mul(1.05).add(strand.mul(0.4)).sub(0.38).clamp(0, 1)), vec3(0.04, 0.031, 0.025), mud), mix(vec3(0.016, 0.0065, 0.005), red, mine), mat).mul(strand.mul(1.1).add(0.3)); m.emissiveNode = brink(1.1); m.roughnessNode = mix(float(0.74), float(0.4), mat); m.metalnessNode = float(0); return m;
  }
  if (part === 'hoof') { const H = varying(attribute('aHoof', 'vec3')) as N, lip = step(2.5, H.x), dark = smooth(3.0, 3.6, H.x).mul(step(H.x, 4.5)), brass = step(4.5, H.x), ring = (sin(H.x.mul(60).add(n1.mul(5))) as N).mul(0.5).add(0.5), chip = smooth(0.62, 0.8, n2.add(smooth(0.7, 1, H.x).mul(0.22))); m.colorNode = mix(mix(vec3(0.045, 0.036, 0.03), vec3(0.016, 0.013, 0.012), ring.mul(0.6).add(n1.mul(0.4))), vec3(0.11, 0.085, 0.06), chip.mul(0.7)).mul(fine.mul(0.5).add(0.7)); m.colorNode = mix(m.colorNode as N, mix(mix(vec3(0.03, 0.02, 0.018), vec3(0.085, 0.045, 0.038), n2), vec3(0.004, 0.0015, 0.0015), dark), lip); m.colorNode = mix(m.colorNode as N, mix(vec3(0.62, 0.34, 0.12), vec3(0.1, 0.12, 0.08), smooth(0.55, 0.75, n2)), brass); m.roughnessNode = mix(float(0.5).add(chip.mul(0.3)), mix(float(0.14), float(0.3), brass), lip); m.metalnessNode = brass.mul(0.85); return m; }
  if (part === 'horn') { const tip = smooth(0.16, 0.5, vec3(abs(P.x), P.y, P.z).sub(vec3(0.105, 1.625, -0.125)).length()), crack = smooth(0.06, 0.0, abs(mx_noise_float(P.mul(vec3(90, 14, 90))) as N)).mul(0.22), b = mix(vec3(0.17, 0.12, 0.075), vec3(0.035, 0.026, 0.02), tip.mul(0.75).add(n1.mul(0.3))); m.colorNode = mix(mix(b.mul(fine.mul(0.5).add(0.7)).mul(float(1).sub(crack)), base.rgb, step(0.34, base.r).mul(0.6)), mix(dry, red, 0.6), smooth(0.98, 1.05, n1.mul(0.7).add(n2.mul(0.3)).add(tip.mul(0.35)).add(u.gore.mul(0.35)))); m.roughnessNode = mix(orm.g, float(0.3), 0.5); m.metalnessNode = float(0); return m; }

  // The hide. A man burnt dark and filthy up to the shoulders, then bull; and all of it wet.
  const lum = dot(base.rgb, vec3(0.3, 0.59, 0.11)), man = smooth(0.06, 0.2, lum), ridge = abs((mx_noise_float(P.mul(vec3(5, 3.4, 5)).add(3)) as N).add((mx_noise_float(P.mul(24)) as N).mul(0.06))), scar = smooth(0.022, 0.006, ridge).mul(smooth(0.52, 0.62, n1)).mul(man), hair = (mx_noise_float(P.mul(vec3(150, 34, 95))) as N).mul(0.5).add(0.5);
  const filth = clamp(smooth(0.62, 0.12, P.y).mul(0.75).add(smooth(0.86, 0.74, P.y).mul(smooth(0.5, 0.6, abs(P.x))).mul(0.9)).add(smooth(0.6, 0.85, n1).mul(0.45)).add(orm.g.sub(0.62).mul(1.4)), 0, 0.95).mul(n2.mul(0.5).add(0.62));
  const slow = (mx_noise_float(P.mul(3.1).add(11)) as N).mul(0.5).add(0.5), vein = smooth(0.05, 0.012, abs((mx_noise_float(P.mul(vec3(15, 6.5, 15)).add(n1.mul(0.7))) as N))).mul(smooth(0.42, 0.6, slow)),
    // Black over the spine and the shins, slate and umber on the flanks, raw and pinkish under the belly and in the folds.
    tone = mix(mix(vec3(0.265, 0.25, 0.245), vec3(0.16, 0.18, 0.21), smooth(0.35, 0.65, slow)), mix(vec3(0.34, 0.245, 0.22), vec3(0.24, 0.195, 0.16), n1), smooth(0.02, -0.13, P.z).mul(0.7).add(smooth(0.55, 0.8, n1).mul(0.25)).clamp(0, 1)), tan = vec3(lum).mul(tone).mul(1.15).mul(mix(float(0.55), float(1.2), fine)).mul(mix(float(1), float(0.35), smooth(0.04, 0.2, P.z).mul(0.8))).mul(float(1).sub(vein.mul(0.42))), fur = base.rgb.mul(vec3(0.95, 0.85, 0.8)).mul(hair.mul(1.1).add(0.35)); let c: N = mix(fur, tan, man); c = mix(c, vec3(0.2, 0.12, 0.1), scar.mul(0.6)); c = mix(c, vec3(0.022, 0.014, 0.0095).mul(n2.add(0.5)), clamp(filth, 0, 0.74));
  // Nearly black before the ribs, as bulls are, and dun behind; and there the horns of others have been at him.
  const fore = smooth(1.08, 1.3, P.y.add(n1.sub(0.5).mul(0.16))).mul(man.mul(0.35).add(0.65)), q = P.mul(vec3(7, 2.2, 7)).add(vec3(P.y.mul(3), 0, 5)), gash = smooth(0.075, 0.03, abs(mx_noise_float(q) as N)).mul(smooth(0.42, 0.5, n1)).mul(smooth(0.6, 0.72, P.y)).mul(float(1).sub(fore.mul(0.8))).mul(smooth(0.5, 0.42, abs(P.x)));
  c = c.mul(mix(vec3(0.85, 1.12, 1.22), vec3(0.23, 0.255, 0.275), fore)); c = mix(c, mix(vec3(0.1, 0.03, 0.026), vec3(0.46, 0.35, 0.31), smooth(0.3, 0.6, fine)), gash.mul(0.85));
  const D = [bite, depth(2), depth(3), depth(4), depth(5)], lip = (i: number): N => { const o = open.element(i + 1).x, gap = float(1).sub(o); return smooth(0, 1, D[i].sub(gap.sub(0.3)).div(0.3)).mul(step(0.01, o)).mul(step(0.001, D[i])); }, edge = max(max(lip(0), lip(1)), max(lip(2), max(lip(3), lip(4)))).toVar();
  const hole = D.map((d, i) => { const o = open.element(i + 1).x; return d.greaterThan(float(1).sub(o)).and(o.greaterThan(0.01)); }); m.maskNode = hole.reduce((a, b) => a.or(b)).not();
  // His mouth: lather, and what he has been eating.
  const jaws = smooth(-0.275, -0.32, P.z).mul(smooth(1.33, 1.37, P.y)).mul(smooth(1.45, 1.41, P.y)), lather = smooth(0.58, 0.68, (mx_noise_float(P.mul(vec3(260, 260, 260)).add(vec3(0, u.time.mul(0.5), 0))) as N).mul(0.5).add(0.5).add(jaws.mul(u.foam).mul(0.27)).sub(0.22)).mul(jaws).mul(u.foam);
  // The pale ring a bull has about his muzzle, and nostrils that run.
  const snout = smooth(-0.255, -0.3, P.z).mul(smooth(1.5, 1.46, P.y)), nose = smooth(0.024, 0.012, vec3(abs(P.x), P.y, P.z).sub(vec3(0.028, 1.45, -0.389)).length()); c = mix(c, vec3(0.05, 0.039, 0.032).mul(n2.mul(0.5).add(0.6)), snout.mul(float(1).sub(smooth(-0.325, -0.34, P.z))).mul(0.75)); c = mix(c, vec3(0.012, 0.005, 0.005), nose);
  const wetRed = clamp(max(mine, edge.mul(0.9)), 0, 1); c = mix(c, mix(dry, red, smooth(0.5, 0.8, n1).mul(0.5)), old.mul(0.88)); c = mix(c, red, wetRed.mul(0.94)); c = mix(c, vec3(0.42, 0.37, 0.31), lather.mul(0.6));
  const e = vec3(abs(P.x), P.y, P.z).sub(vec3(0.076, 1.569, -0.27)).length(), left = step(P.x, 0), glow = mix(u.eyeR, u.eyeL, left), ball = smooth(0.02, 0.0155, e), slit = smooth(0.0035, 0.009, abs(P.y.sub(1.571))), rim = smooth(0.042, 0.016, e).mul(float(1).sub(ball));
  m.colorNode = mix(c, vec3(0.02, 0.003, 0.002), ball); m.metalnessNode = float(0);
  const wetted = smooth(0.52, 0.66, (mx_noise_float(P.mul(vec3(17, 3.2, 17))) as N).mul(0.5).add(0.5)).mul(fore.mul(0.6).add(0.4)).mul(max(u.wet, 0.65)), snot = smooth(-0.345, -0.375, P.z); const sheen = mix(float(0.86), mix(float(0.7), float(0.56), n1), u.wet).add(fine.sub(0.5).mul(0.16)).add(clamp(filth, 0, 1).mul(0.24)); m.roughnessNode = clamp(mix(mix(mix(mix(sheen, float(0.3), max(wetted.mul(0.8), gash.mul(0.5))), float(0.42), old), float(0.13), wetRed), float(0.12), max(ball, snot.mul(0.85))), 0.1, 1);
  m.emissiveNode = brink(1.5).add(mix(vec3(2.6, 0.34, 0.02), vec3(4.6, 1.7, 0.3), slit.oneMinus().max(0)).mul(ball).mul(glow).mul(1.1)).add(vec3(0.5, 0.035, 0.003).mul(rim).mul(glow).mul(0.06));
  // Wounds stand up at the lip; scars stand out of the skin.
  void normalMap; void exp; void min; void fract; void attribute; void readScan; return m;
}
