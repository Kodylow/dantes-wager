import { AdditiveBlending, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, SphereGeometry, Vector3, Vector4, type BufferGeometry, type Object3D } from 'three/webgpu';
import { rng } from '../../../sim/math.ts';
import type { V3 } from '../../../sim/types.ts';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import { G, R as RISE } from '../../../sim/guardians/emperor/sphere.ts';
import { W as LAND } from '../../../sim/guardians/emperor/land.ts';
import { Arm, Hand } from './body-hand.ts';
import { Fled, lands } from './place-lands.ts';
import { h11, ice, Mason, mx_noise_float, now, parted, put, rock, sheet, T, turn, UP, V, wob, X1, type Q } from './place-stuff.ts';
const { abs, acos, asin, atan, attribute, cos, cross, dot, exp, float, floor, Fn, fract, length, max, min, mix, normalize, select, sin, smoothstep, uniform, uniformArray, varyingProperty, vec2, vec3, vec4 } = T;

/** The Glass: all that is left of Cocytus, fallen to one point from both sides and packed (34.106-117), with those who were in it. It lies in its own frame and is turned as the rules turn it: Dante's own ground stays under him, and the giant, the falling ice and the one hole of stars go round. When it is broken it flies apart, and there is a shaft up to that hole (34.133-139).
 *  Everything is made at the start and drawn by its shaders from a few numbers; nothing is added later. */
const V4 = (n: number) => Array.from({ length: n }, () => new Vector4()), list = (a: Vector4[]) => uniformArray(a as never, 'vec4') as Q;
const SL = 14, WO = 10, WA = 3, FU = 4, slabs = V4(SL), wounds = V4(WO), waves = V4(WA), furN = V4(FU), furF = V4(FU), aim = V4(3), uS = list(slabs), uW = list(wounds), uA = list(waves), uN = list(furN), uF = list(furF), uB = list(aim);
/** Metres from the middle to the ground; how far it has come together, 0 to 1; seconds since it burst, or -1; how far it is split, 0 to 1. */
const rad = uniform(17) as Q, come = uniform(0) as Q, gone = uniform(-1) as Q, split = uniform(0) as Q, top = uniform(new Vector3(0, 1, 0)) as Q, home = uniform(new Vector3(0, 1, 0)) as Q;
/** In the shaft: metres risen, metres a second, how near the walls have come, 0 to 1; how wide the new earth stands open, metres. */
const risen = uniform(0) as Q, pace = uniform(0) as Q, walls = uniform(0) as Q; export const mouth = uniform(new Vector4(41, 30, 0, 0)) as Q;

// --- where a piece of it is ----
const arcTo = (n: Q, m: Q) => acos(dot(n, m).clamp(-1, 1)).mul(rad);
interface Way { d: Q; seed: Q }
/** How a piece that belongs at `d` lies now: how much it is turned, about what, and how far it is off its place. */
const way = ({ d, seed }: Way) => {
  const h = h11(seed.add(0.13)), h2 = h11(seed.mul(3.7).add(1)), h3 = h11(seed.mul(7.1).add(2)), ax = normalize(cross(d, vec3(h.sub(0.5), h2.sub(0.5), h3.sub(0.5))).add(vec3(0.01, 0, 0))), on = gone.greaterThan(0), t = gone.max(0);
  // Together: the near ones first, each with a last leap, and then it lies.
  const u = come.mul(1.5).sub(h.mul(0.5)).clamp(0, 1).toVar(), far = u.mul(u).oneMinus().toVar(), whence = normalize(d.mul(0.55).add(vec3(h2.sub(0.5).mul(1.1), select(h3.greaterThan(0.5), float(1), float(-1)).mul(0.8), h.sub(0.5).mul(1.1))));
  // At the horizon the ice still stands on end; it lies down before Dante as he comes to it.
  const off = smoothstep(0.045, 0.24, dot(d, top).oneMinus()).toVar(), stand = off.mul(h2.pow(2.2)).mul(2.1).sub(off.mul(h).mul(0.5)).mul(far.oneMinus());
  let lift: Q = stand; for (let i = 0; i < WA; i++) { const w = uA.element(i), l = arcTo(w.xyz, d).sub(w.w.mul(G.wave.v)); lift = lift.add(select(w.w.greaterThan(0), exp(l.mul(l).mul(-0.75)).mul(1.15), float(0))); }
  const side = normalize(d.sub(home.mul(max(dot(d, home), 0).mul(0.86)))), fly = select(on, side.mul(t.mul(h.mul(16).add(9))).add(d.mul(smoothstep(0, 0.15, t).mul(1.4))), vec3(0));
  return { ax, a: far.mul(h3.sub(0.5)).mul(16).add(off.mul(h.sub(0.5)).mul(0.62)).add(select(on, t.mul(h2.sub(0.5)).mul(5), float(0))), off: whence.mul(far.mul(86)).add(d.mul(lift)).add(fly), off01: off };
};
/** How deep the ground has been struck at a place. */
const dug = (m: Q): Q => { let d: Q = float(0); for (let i = 0; i < WO; i++) { const w = uW.element(i), u = arcTo(w.xyz, m).div(G.bowl.r).min(1); d = d.add(w.w.mul(G.bowl.deep).mul(u.mul(u).oneMinus().pow(2))); } return d.min(1.2); };

/** The ball in floes: a scatter of points on it, each with the ice that is nearer to it than to any other. Made for a ball of one metre. */
function floes() {
  const r = rng(761), M = new Mason(762), N = 520, pts: Vector3[] = []; let tries = 0; while (pts.length < N && tries++ < 60000) { const z = r() * 2 - 1, t = r() * 6.2832, s = Math.sqrt(1 - z * z), p = V(s * Math.cos(t), z, s * Math.sin(t)), gap = 0.062 + 0.05 * wob(p.x * 2.6, p.y * 2.6, p.z * 2.6) + 0.12 * r() ** 2.5; if (pts.every(q => q.distanceTo(p) > gap)) pts.push(p); }
  for (const c of pts) {
    const X = V(0.31, 0.9, 0.2).cross(c).normalize(), Z = X.clone().cross(c), w = 0.3; let o: number[][] = [[-w, -w], [w, -w], [w, w], [-w, w]];
    for (const q of pts) { if (q === c || q.distanceTo(c) > 0.6) continue; const k = q.clone().sub(c), nx = k.dot(X), nz = k.dot(Z), nn = k.dot(c), out: number[][] = [], s = (a: number[]) => a[0] * nx + a[1] * nz + nn; /* on the plane that touches the ball at c: nearer to q than to c */ o.forEach((a, i) => { const b = o[(i + 1) % o.length], A = s(a), B = s(b); if (A <= 0) out.push(a); if (A * B < 0) { const t = A / (A - B); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); o = out; }
    if (o.length < 3) continue; const pt: number[][] = []; o.forEach((a, i) => { const b = o[(i + 1) % o.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.05)); for (let j = 0; j < n; j++) { const u = j / n, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, e = j ? wob(x * 40 + c.x * 90, c.y * 90, z * 40) * 0.009 : 0; pt.push([x * (1 + e) + e, z - e]); } });
    const n = pt.length, tx = (r() - 0.5) * 0.09, tz = (r() - 0.5) * 0.09, at = (q: number[], shrink: number, h: number) => { const p = c.clone().addScaledVector(X, q[0] * shrink).addScaledVector(Z, q[1] * shrink).normalize(); return p.multiplyScalar(h + (h > 0.95 ? (q[0] * tx + q[1] * tz) : 0)); }, low = 0.8 - r() * 0.13, bev = 0.003 + r() * 0.007, rise = (r() - 0.7) * 0.011;
    // A flat crown with a broken arris, then sides that go in toward the middle.
    const B = pt.map((q, i) => at(q, 0.93 - 0.2 * Math.max(0, wob(i * 0.83, c.x * 70, 1)), 1 + rise)), A = pt.map(q => at(q, 0.965, 1 + rise - bev * 1.6)), C = pt.map((q, i) => at(q, 0.93 - 0.1 * Math.abs(wob(i * 0.9, c.z * 60, 5)), 0.93)), D = pt.map(q => at(q, 0.78, low)), m = c.clone().multiplyScalar(1 + rise), nr = (p: Vector3) => p.clone().normalize();
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, tri = (a: Vector3, b: Vector3, d: Vector3, ao: number[], ed: number[], N0?: Vector3) => { const f = b.clone().sub(a).cross(d.clone().sub(a)).normalize(), mid = a.clone().add(b).add(d).divideScalar(3).sub(c.clone().multiplyScalar(0.9)); if (f.dot(mid) < 0) M.tri(a, d, b, 0, [ao[0], ao[2], ao[1]], [ed[0], ed[2], ed[1]], N0 ? N0 : undefined); else M.tri(a, b, d, 0, ao, ed, N0); }; tri(m, B[i], B[j], [1, 1, 1], [0.05, 0.75, 0.75], nr(c)); tri(A[i], A[j], B[j], [1, 1, 1], [1, 1, 1]); tri(A[i], B[j], B[i], [1, 1, 1], [1, 1, 1]); tri(C[i], C[j], A[j], [0.55, 0.55, 1], [0.25, 0.25, 0.9]); tri(C[i], A[j], A[i], [0.55, 1, 1], [0.25, 0.9, 0.9]); tri(D[i], D[j], C[j], [0.12, 0.12, 0.55], [0, 0, 0.2]); tri(D[i], C[j], C[i], [0.12, 0.55, 0.55], [0, 0.2, 0.2]); }
    M.end(r() * 0.98 + 0.01, c);
  } return M.geometry();
}

/** Light that stands in the cracks of the ice within a mark: first the cold light of its own middle, and from when the blow is set, red. */
const COOL = vec3(0.25, 0.75, 1.15) as Q, HOT = vec3(3.4, 0.62, 0.13) as Q;
function ground(): MeshStandardNodeMaterial {
  const p = attribute('position', 'vec3'), pc = attribute('aPc', 'vec4');
  const m = ice(() => {
    const d = pc.xyz, w = way({ d, seed: pc.w }), o = p.sub(d).mul(rad).toVar(), tan = o.sub(d.mul(dot(o, d))), loose = split.mul(0.055).mul(h11(pc.w.mul(5.3)).mul(0.8).add(0.5)), q = o.sub(tan.mul(loose)), f = (v: Q) => turn(v, w.ax, w.a), m0 = normalize(p);
    return { pos: d.mul(rad).add(f(q)).add(w.off).sub(m0.mul(dug(m0))), P: p.mul(17), X: f(X1), Y: f(UP), seed: float(0.37), thin: float(0.55), crack: split.mul(0.8).add(0.12) };
  }, { name: 'glass', snow: -2, frost: 0.62, bright: 1.25, dead: 1.7 });
  const L = varyingProperty('vec3', 'vWl'), P0 = varyingProperty('vec4', 'vP'), n0 = varyingProperty('vec3', 'vNl'), col = m.colorNode as Q, glow = m.emissiveNode as Q, rough = m.roughnessNode as Q;
  const paint = () => {
    const u = normalize(L).toVar(), local = normalize(P0.xyz).toVar(), r = length(P0.xyz).div(17).toVar(), flat = smoothstep(0.72, 0.93, dot(normalize(n0), local)).toVar(), Pm = P0.xyz.toVar();
    // Cracks of three sizes, for light to stand in.
    const g1 = mx_noise_float(Pm.mul(0.55)), g2 = mx_noise_float(Pm.mul(1.35).add(9)), g3 = mx_noise_float(Pm.mul(3.6).add(4)), w3 = abs(local).toVar(), flat2 = select(w3.y.greaterThan(max(w3.x, w3.z)), Pm.xz, select(w3.x.greaterThan(w3.z), Pm.zy, Pm.xy)).add(vec2(g3, g2).mul(0.1)).toVar(), c1 = parted(flat2.mul(0.42)).toVar(), c2 = parted(flat2.mul(1.25)).toVar(), r1 = c1.y.sub(c1.x), r2 = c2.y.sub(c2.x), vein = smoothstep(0.05, 0.012, r1).add(smoothstep(0.085, 0.02, r2).mul(smoothstep(-0.1, 0.25, g2)).mul(0.75)).clamp(0, 1).toVar(), rag = g2.mul(0.5).add(g3.mul(0.4)).toVar();
    const shade = float(1).toVar(), light = vec3(0).toVar(), dust = float(0).toVar(), quiet = select(gone.greaterThan(0), float(0), smoothstep(0.96, 1, come));
    // What falls: a shadow that gathers, and a ring that draws in to it.
    for (let i = 0; i < SL; i++) { const s = uS.element(i), big = length(s.xyz).max(0.01), a = arcTo(s.xyz.div(big), u), k = s.w, reach = big.mul(G.slab.r), on = select(k.greaterThan(0).and(k.lessThan(1)), float(1), float(0)).mul(smoothstep(0, 0.12, k)); shade.mulAssign(smoothstep(reach.mul(1.05), reach.mul(0.35), a).mul(k).mul(0.72).mul(on).oneMinus()); const ring = smoothstep(0.26, 0.04, abs(a.sub(reach.mul(k.oneMinus().mul(1.1).add(1))).add(rag.mul(0.2)))); light.addAssign(mix(COOL, HOT, smoothstep(0.42, 0.62, k)).mul(ring.mul(0.75).add(vein.mul(smoothstep(reach, reach.mul(0.5), a)).mul(1.1))).mul(on).mul(k.mul(0.8).add(0.35)).mul(0.7)); }
    // His hand. `uB`: the place and the kind (1 slam, 2 rake, 3 sweep); the way it goes and how far the warning has come; whether it is set, whether it has struck, how far along it is.
    const A = uB.element(0), F = uB.element(1), C = uB.element(2), kind = A.w, k = F.w, set = C.x, a = arcTo(A.xyz, u), S0 = cross(A.xyz, F.xyz), z = atan(dot(u, F.xyz), dot(u, A.xyz)).mul(rad), x = asin(dot(u, S0).clamp(-1, 1)).mul(rad), hue = mix(COOL, HOT, set), wait = C.y.oneMinus();
    { const on = select(abs(kind.sub(1)).lessThan(0.5), float(1), float(0)).mul(wait), rr = float(G.slam.r), ring = smoothstep(0.24, 0.05, abs(a.sub(rr.mul(k.oneMinus().mul(0.7).add(1))).add(rag.mul(0.3)))); shade.mulAssign(smoothstep(rr.mul(1.05), rr.mul(0.3), a).mul(k).mul(0.8).mul(on).oneMinus()); light.addAssign(hue.mul(ring.mul(0.9).add(vein.mul(smoothstep(rr, rr.mul(0.6), a)).mul(set.mul(1.1).add(0.5)))).mul(on).mul(k.mul(0.7).add(0.3))); }
    { const on = select(abs(kind.sub(2)).lessThan(0.5), float(1), float(0)), half = float(G.rake.half); let lane: Q = float(0), rim: Q = float(0); for (const l of G.rake.lanes) { const d = abs(x.sub(l)); lane = max(lane, smoothstep(half, half.mul(0.55), d)); rim = max(rim, smoothstep(0.17, 0.03, abs(d.sub(half).add(rag.mul(0.16))))); } const ahead = smoothstep(-0.5, 0.8, z.sub(C.z)).mul(smoothstep(G.rake.to + 1.5, G.rake.to - 1, z)).mul(smoothstep(-24, -12, z)); light.addAssign(hue.mul(rim.mul(0.85).add(vein.mul(lane).mul(1.15))).mul(on).mul(ahead).mul(k.mul(0.7).add(0.3))); shade.mulAssign(lane.mul(ahead).mul(on).mul(k).mul(0.35).oneMinus()); }
    { const on = select(abs(kind.sub(3)).lessThan(0.5), float(1), float(0)), front = z.sub(C.z).toVar(), line = smoothstep(0.5, 0.05, abs(front.sub(3.6).add(rag.mul(0.8)))), before = smoothstep(9, 3.4, front).mul(smoothstep(2.6, 3.4, front)), streak = smoothstep(0.62, 0.9, sin(x.mul(1.7).add(g1.mul(2)))).mul(smoothstep(-26, 6, z)).mul(smoothstep(12, 2, z)); const moving = line.mul(1.3).add(before.mul(vein)).mul(C.y), waits = vein.mul(streak.add(0.3)).mul(wait).mul(k).mul(smoothstep(13, 5, abs(z))); light.addAssign(hue.mul(moving.add(waits)).mul(on)); }
    // Where his nails have been.
    for (let i = 0; i < FU; i++) { const n = uN.element(i), f = uF.element(i), fz = atan(dot(u, f.xyz), dot(u, n.xyz)).mul(rad), fx = asin(dot(u, cross(n.xyz, f.xyz)).clamp(-1, 1)).mul(rad); let cut: Q = float(0), lip: Q = float(0); for (const l of G.rake.lanes) { const d = abs(fx.sub(l).add(g1.mul(0.3))); cut = max(cut, smoothstep(0.36, 0.2, d.add(g3.mul(0.1)))); lip = max(lip, smoothstep(0.85, 0.4, d.add(g3.mul(0.25)))); } const on = select(f.w.greaterThan(0), float(1), float(0)).mul(smoothstep(f.w.add(-30), f.w.add(-29), n.w.add(fz).add(0))).mul(smoothstep(G.rake.from, G.rake.from + 6, fz)).mul(smoothstep(0.2, -0.6, fz.sub(n.w))), heat = exp(f.w.mul(-0.9)); shade.mulAssign(cut.mul(on).mul(0.93).oneMinus()); dust.assign(max(dust, lip.mul(on).mul(cut.oneMinus()).mul(0.8))); light.addAssign(mix(COOL.mul(0.25), HOT.mul(0.55), heat).mul(cut).mul(on).mul(heat.mul(1.2).add(0.12))); }
    // Where he struck: crushed white, black fractures through it, and the light of the middle in them.
    for (let i = 0; i < WO; i++) { const w = uW.element(i), l = arcTo(w.xyz, u).toVar(), on = smoothstep(0, 0.4, w.w); dust.assign(max(dust, smoothstep(G.bowl.r * 1.05, 1, l.add(rag.mul(2.4))).mul(on).mul(0.85))); const wide = smoothstep(9, 1.5, l.add(g1.mul(2))).mul(on); light.addAssign(vec3(0.3, 0.85, 1.25).mul(vein).mul(wide).mul(split.mul(1.5).add(0.35))); shade.mulAssign(vein.mul(wide).mul(0.4).oneMinus()); }
    const snow = smoothstep(-0.02, 0.5, g1.mul(0.7).add(g2.mul(0.6)).add(g3.mul(0.55)).add(c1.z.sub(0.5).mul(0.5))).mul(flat).mul(0.5), white = max(snow, dust.mul(flat.mul(0.8).add(0.2)));
    // The deeper into the joints between the floes, the more of its inner light: that is how one sees it coming apart.
    const joint = smoothstep(0.985, 0.86, r), inner = vec3(0.05, 0.27, 0.42).mul(joint).mul(split.mul(split).mul(3).add(0.28)).add(vec3(0.5, 0.95, 1.2).mul(smoothstep(0.93, 0.8, r)).mul(split.pow(3)).mul(1.1)).mul(exp(gone.max(0).mul(-2.6)).mul(0.92).add(0.08)).toVar();
    return { shade, light: light.mul(flat.mul(0.85).add(0.15)).mul(quiet), white, inner };
  };
  // Said once and used by three: what it works out is kept in varyings of the pixel.
  const keep = T.property('vec4', 'glassA'), keep2 = T.property('vec3', 'glassB'); m.colorNode = Fn(() => { const q = paint(); keep.assign(vec4(q.light, q.white)); keep2.assign(q.inner); return mix(col, mix(vec3(0.42, 0.5, 0.57), vec3(0.66, 0.73, 0.79), q.white), q.white.mul(0.9)).mul(q.shade); })(); m.emissiveNode = glow.mul(keep.w.mul(0.85).oneMinus()).add(keep.xyz).add(keep2); m.roughnessNode = mix(rough, float(0.93), keep.w); return m;
}

/** A piece of the lake in the air, or one that Dante falls past. */
const BIG = 24, bigA = V4(BIG), bigB = V4(BIG), uP = list(bigA), uR = list(bigB);
function pieces() {
  const M = new Mason(764); M.plate([[-1, -0.62], [-0.3, -1], [0.62, -0.86], [1.02, -0.1], [0.7, 0.72], [0.02, 0.98], [-0.8, 0.6]], -0.26, 0.22, { mat: 0, side: 0, bevel: 0.06, worn: 0.1, step: 0.3 }); rock(M, 5, 1, V(0.2, -0.32, 0.1), V(0.7, 0.42, 0.62)); M.end(0.5); const p = attribute('position', 'vec3'), i = attribute('iA', 'float'), a = uP.element(i.toInt()), b = uR.element(i.toInt()), f = (v: Q) => turn(v, b.xyz, b.w);
  const m = ice(() => ({ pos: f(p.mul(a.w)).add(a.xyz), P: p.mul(2.3), X: f(X1), Y: f(UP), seed: h11(i.add(0.5)), thin: float(1.5), crack: float(0.35) }), { name: 'fallers', snow: -0.6, frost: 0.95, bright: 2 }); const o = put(M.geometry({ iA: { size: 1, data: Array.from({ length: BIG }, (_, k) => k) } }), m); (o.geometry as InstancedBufferGeometry).instanceCount = BIG; return o;
}
/** The powder each of them draws after it: a broad ribbon that turns its face to the lens. */
function trails() {
  const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1, 1, 6); g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('uv', q.getAttribute('uv')); g.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(Array.from({ length: BIG }, (_, k) => k)), 1)); g.instanceCount = BIG; const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }), i = attribute('iA', 'float'), a = uP.element(i.toInt()), t = uT.element(i.toInt()), v = T.varying(T.uv()), pw = T.varying(t.w), eye = T.modelWorldMatrixInverse.mul(vec4(T.cameraPosition, 1)).xyz;
  m.positionNode = Fn(() => { const l = T.uv().y, c = a.xyz.add(t.xyz.mul(l)), s = normalize(cross(t.xyz.add(vec3(0, 0.001, 0)), c.sub(eye))); return c.add(s.mul(T.uv().x.sub(0.5)).mul(a.w).mul(l.mul(1.3).add(1.5))); })();
  const n = mx_noise_float(vec3(v.x.mul(4), v.y.mul(5).add(now.mul(3)), T.varying(i).mul(7))); m.colorNode = vec3(0.4, 0.52, 0.6); m.opacityNode = smoothstep(0.5, 0.1, abs(v.x.sub(0.5))).mul(smoothstep(1, 0.05, v.y)).mul(n.mul(0.6).add(0.55).clamp(0, 1)).mul(pw).mul(0.55); m.name = 'emperor:trails'; const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
}
const bigT = V4(BIG), uT = list(bigT);

/** The ruin that hangs all round it and comes down on it from every side; and, in the shaft, what falls the same way as he. `iA`: a way out from the middle, and its number; `iB`: size, how far along, how quick, a throw of the dice. */
function ruin() {
  const r = rng(765), M = new Mason(766), a: number[] = [], b: number[] = []; rock(M, 8, 1, V(0, 0, 0), V(1, 0.55, 0.8)); M.end(0.5); for (let i = 0; i < 300; i++) { const z = r() * 2 - 1, t = r() * 6.2832, s = Math.sqrt(1 - z * z); a.push(s * Math.cos(t), z, s * Math.sin(t), r()); b.push(0.35 + r() ** 4 * 5.2, r(), 0.6 + r() * 0.8, r()); }
  const p = attribute('position', 'vec3'), A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), up = gone.greaterThan(0), u = fract(B.y.add(now.mul(B.z).mul(0.045))), dist = mix(float(150), float(27), u.mul(u).mul(0.75).add(u.mul(0.25))), th = A.w.mul(6.2832), y = fract(B.y.sub(risen.mul(B.z.mul(0.35).add(0.12)).div(150))).mul(150).sub(56), rr = B.w.mul(3).add(10.2), at = select(up, vec3(cos(th).mul(rr), y, sin(th).mul(rr)), A.xyz.mul(dist)), size = select(up, B.x.min(1.5).mul(0.8).mul(smoothstep(-56, -40, y)).mul(smoothstep(94, 70, y)).mul(smoothstep(0.4, 1, walls)), B.x.mul(smoothstep(0, 0.12, u)).mul(smoothstep(1, 0.86, u)).mul(smoothstep(0.75, 1, come))), ax = normalize(vec3(A.y, A.z.add(0.2), A.x)), f = (v: Q) => turn(v, ax, now.mul(B.z).mul(select(up, float(1.7), float(0.4))).add(B.w.mul(9)));
  const o = put(M.geometry({ iA: { size: 4, data: a }, iB: { size: 4, data: b } }), ice(() => ({ pos: f(p.mul(size)).add(at), P: p.mul(B.x.add(0.6)), X: f(X1), Y: f(UP), seed: B.w, thin: float(0.9) }), { name: 'ruin', snow: -0.8, frost: 0.95, bright: 2.6 }), false); return o;
}
/** The dead, who went down with the lake: they stand out of its joints to the breast, the knee, the open hand. */
function dead(bodies: BufferGeometry[]): Mesh[] {
  const r = rng(767), a: number[][] = [[], [], []], b: number[][] = [[], [], []]; for (let i = 0; i < 54; i++) { const y = 1 - 2 * (i + 0.5) / 54, t = i * 2.39996, s = Math.sqrt(1 - y * y), k = i % 3; a[k].push(s * Math.cos(t), y, s * Math.sin(t), r() * 0.98); b[k].push(r() * 6.283, r() < 0.7 ? r() * 0.9 - 0.45 : Math.PI + r() - 0.5, r(), r()); }
  const nor = T.varying(vec3(0)); void nor; return bodies.slice(0, 3).map((g, k) => { const G0 = new InstancedBufferGeometry(); G0.index = g.index; for (const n of ['position', 'normal']) G0.setAttribute(n, g.getAttribute(n)); G0.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(a[k]), 4)); G0.setAttribute('iB', new InstancedBufferAttribute(new Float32Array(b[k]), 4)); G0.instanceCount = a[k].length / 4;
    const p = attribute('position', 'vec3'), n0 = attribute('normal', 'vec3'), A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), d = A.xyz, X = normalize(cross(vec3(0.31, 0.9, 0.2), d)), Z = cross(X, d), lay = (v: Q) => { const q = turn(turn(v, X1, B.y), UP, B.x); return X.mul(q.x).add(d.mul(q.y)).add(Z.mul(q.z)); }, w = way({ d, seed: A.w }), f = (v: Q) => turn(v, w.ax, w.a), m = new MeshStandardNodeMaterial();
    // Under Dante's feet they are under the ice; only beyond him do they stand out of it.
    const N = varyingProperty('vec3', 'vDeadN'), h = T.varying(p.y); m.positionNode = Fn(() => { N.assign(f(lay(n0))); return d.mul(rad.sub(mix(float(1.7), B.z.mul(0.7).add(0.35), w.off01))).add(f(lay(p.mul(1.12)))).add(w.off); })(); const n = normalize(N), rime = mx_noise_float(vec3(h.mul(5), T.varying(p.x).mul(5), T.varying(p.z).mul(5))).mul(0.5).add(0.5); m.normalNode = T.transformNormalToView(n); m.colorNode = mix(vec3(0.1, 0.13, 0.15), vec3(0.5, 0.58, 0.63), smoothstep(0.35, 0.75, rime)); m.emissiveNode = vec3(0.006, 0.02, 0.028).mul(rime); m.roughnessNode = float(0.6); m.name = 'emperor:drowned'; const o = put(G0, m); o.receiveShadow = false; return o; });
}
/** What was ground small between the floes, and what was driven up on end. Near Dante the great ones are down and he runs over them; on the horizon they stand. */
function litter(): Mesh[] {
  const r = rng(771), out = (n: number, sizes: () => number[]) => { const a: number[] = [], b: number[] = []; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, t = i * 2.39996 + r() * 0.4, s = Math.sqrt(1 - y * y); a.push(s * Math.cos(t), y, s * Math.sin(t), r() * 0.98); b.push(...sizes(), r()); } return { iA: { size: 4, data: a }, iB: { size: 4, data: b } }; };
  const p = attribute('position', 'vec3'), A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), d = A.xyz, X = normalize(cross(vec3(0.31, 0.9, 0.2), d)), Z = cross(X, d), up = (v: Q) => X.mul(v.x).add(d.mul(v.y)).add(Z.mul(v.z));
  const lying = (blade: boolean) => () => { const w = way({ d, seed: A.w }), grow = blade ? w.off01 : w.off01.mul(1.5).add(1), lean = (v: Q) => up(turn(turn(v, X1, blade ? B.z : B.z.mul(9)), UP, B.w.mul(6.2832))), f = (v: Q) => turn(lean(v), w.ax, w.a); return { pos: d.mul(rad.sub(dug(d)).add(blade ? grow.oneMinus().mul(-0.6).sub(0.35) : float(0.01))).add(f(p.mul(vec3(B.x, B.y, B.x)).mul(blade ? grow.max(0.02) : grow))).add(w.off), P: p.mul(B.y.add(0.4)), X: f(X1), Y: f(UP), seed: B.w, thin: float(blade ? 1.7 : 1.1) }; };
  const S = new Mason(772); rock(S, 3, 0, V(0, 0, 0), V(1, 0.62, 0.84)); S.end(0.5); const K = new Mason(773); K.cut([[-0.5, -0.12], [0.46, -0.1], [0.52, 0.42], [0.2, 1], [-0.06, 0.82], [-0.42, 0.62]], -0.16, 0.16, { mat: 0, side: 0, bevel: 0.05, worn: 0.045, step: 0.42 }); K.end(0.5);
  const small = put(S.geometry(out(900, () => { const k = 0.05 + r() ** 5 * 0.34; return [k, k, r()]; })), ice(lying(false), { name: 'rubble', snow: -0.4, frost: 1, bright: 1.1 })), great = put(K.geometry(out(120, () => { const h = 1 + r() ** 2 * 2.6; return [h * (0.5 + r() * 0.5), h, 0.25 + r() * 0.7]; })), ice(lying(true), { name: 'stood', snow: -0.8, frost: 0.95, bright: 1.7 })); return [small, great];
}
/** The way up: ice at its foot, then the living rock, closing to a round hole. Its mouth is its origin. */
const DEEP = 320;
function shaft() {
  const M = new Mason(768), n = 96, R = 110; sheet(M, n, R, (i, j) => { const v = j / R, y = -DEEP * (1 - v) ** 1.15, t = (i % n) / n * 6.2832, near = Math.max(0, 1 + y / 26), bed = Math.floor(y / 5 + wob(Math.cos(t) * 2, v * 9, Math.sin(t) * 2) * 1.2), rib = wob(Math.cos(t) * 3.1, bed * 3.7, Math.sin(t) * 3.1), r = (16.4 + rib * 2.1 + wob(Math.cos(t) * 7, y * 0.21, Math.sin(t) * 7) * 1.1) * (1 - near) + (8.4 + wob(Math.cos(t) * 2, 1, Math.sin(t) * 2) * 0.35) * near; return V(Math.cos(t) * r, y, Math.sin(t) * r); }, { crisp: 0.5, flip: true, edge: (i, j) => Math.max(0, wob(i * 0.9, j * 0.8, 4)) * 0.8 }); M.end(0.6);
  const p = attribute('position', 'vec3'), wide = walls.oneMinus().mul(3.4).add(1), o = put(M.geometry(), ice(() => ({ pos: vec3(p.x.mul(wide), p.y, p.z.mul(wide)), P: p, seed: float(0.21), thin: smoothstep(-20, -120, p.y).mul(0.8).add(0.1), gloom: smoothstep(-150, -12, p.y).mul(0.72) }), { name: 'shaft', snow: -0.4, frost: 0.8, bright: 1.25, dead: 2.2 }), false); (o.material as MeshStandardNodeMaterial).side = DoubleSide; return o;
}
/** Air that has a grain when one falls through it. */
function rushes() {
  const r = rng(769), n = 130, g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('uv', q.getAttribute('uv')); g.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 4 }, () => r())), 4)); g.instanceCount = n; const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }), A = attribute('iA', 'vec4'), v = T.varying(T.uv()), eye = T.modelWorldMatrixInverse.mul(vec4(T.cameraPosition, 1)).xyz, y = fract(A.y.sub(risen.mul(A.w.mul(0.5).add(1)).div(90))).mul(90).sub(42), th = A.x.mul(6.2832), rr = A.z.mul(8).add(3.4), c = vec3(cos(th).mul(rr), y, sin(th).mul(rr)), s = normalize(cross(vec3(0, 1, 0), c.sub(eye)));
  m.positionNode = c.add(vec3(0, T.uv().y.sub(0.5).mul(pace.mul(0.16).mul(A.w.add(0.5))), 0)).add(s.mul(T.uv().x.sub(0.5).mul(0.05))); const near = T.varying(smoothstep(1.5, 5, length(c.sub(eye)))); m.colorNode = vec3(0.32, 0.52, 0.66).mul(smoothstep(0.5, 0, abs(v.x.sub(0.5)))).mul(smoothstep(0.5, 0.1, abs(v.y.sub(0.5)))).mul(near).mul(smoothstep(10, 30, pace)).mul(0.6); m.name = 'emperor:rushes'; const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
}
/** "Some of the beauteous things that Heaven doth bear" through a round hole, seen from the middle of the earth: a coin of deep blue with stars in it. As it comes near it is let through, and the true sky is behind it. */
const hole = uniform(1) as Q;
function heaven() {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }), p = T.uv().sub(0.5).mul(2), l = length(p), rim = l.add(mx_noise_float(vec3(p.mul(5), 2)).mul(0.035)), cell = p.mul(7), i = floor(cell), h = h11(i.x.add(i.y.mul(17.3)).add(41)), h2 = h11(h.mul(91).add(3)), star = smoothstep(0.17, 0.02, length(fract(cell).sub(vec2(h.mul(0.6).add(0.2), h2.mul(0.6).add(0.2))))).mul(smoothstep(0.35, 0.8, h2)), in1 = smoothstep(0.37, 0.345, rim.mul(1)), halo = exp(l.mul(-5.2)).mul(0.5).mul(smoothstep(1, 0.7, l));
  m.colorNode = mix(vec3(0.2, 0.42, 0.66).mul(halo.mul(1.6)), vec3(0.035, 0.1, 0.24).add(vec3(0.05, 0.12, 0.2).mul(smoothstep(0, 0.37, l))).add(vec3(2.6, 3.1, 3.8).mul(star)), in1); m.opacityNode = max(in1, halo.clamp(0, 1)).mul(hole); m.fog = false; m.name = 'emperor:heaven'; const o = new Mesh(new PlaneGeometry(2 * 8.4 / 0.36, 2 * 8.4 / 0.36), m); o.frustumCulled = false; o.renderOrder = 1; return o;
}
/** The heart of it, seen in its joints. */
function core() { const m = new MeshBasicNodeMaterial(), p = T.positionLocal, n = mx_noise_float(p.mul(5).add(now.mul(0.3))).mul(0.5).add(0.6), e = split.mul(split); m.colorNode = mix(vec3(0.004, 0.02, 0.034), vec3(0.32, 0.85, 1.15), e.mul(0.9)).mul(n).mul(sin(now.mul(9)).mul(0.12).mul(split).add(1)); m.name = 'emperor:core'; const o = new Mesh(new SphereGeometry(0.815, 40, 24), m); o.frustumCulled = false; return o; }

/** The giant, whom others make and move: where this place has him stand while the world is a ball. Read by the storm, which comes after his body. */
export const GIANT = { on: false, show: true, p: new Vector3(), q: new Quaternion() };
const clamp = (x: number) => Math.min(1, Math.max(0, x)), sm = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, set4 = (o: Vector4, p: V3, w: number) => o.set(p.x, p.y, p.z, w);
export class Glass {
  readonly root = new Group(); private ball = new Group(); private pit = new Group(); private glass; private core; private big; private trail; private ruin; private tube; private rush; private heaven; private hand = new Hand(false, 'reach'); private arm = new Arm(); private q = new Quaternion(); private a = new Vector3(); private b = new Vector3(); private m = new Quaternion(); private az = Math.PI; private look = new Quaternion(); private t = 0; private f = new Vector3(); private turn = new Quaternion(); private at = new Vector3(); private since = 0;
  /** Where the hole of stars stands, in the ball's own frame. */ private readonly star = new Vector3(0.42, 0.5, -0.76).normalize();
  constructor(g: Emperor) {
    this.ready = lands().then(all => { if (all) { this.fled = new Fled(all, g.ball.lands); this.ball.add(this.fled.root); } });
    this.glass = put(floes(), ground()); this.core = core(); this.big = pieces(); this.trail = trails(); this.ruin = ruin(); this.tube = shaft(); this.rush = rushes(); this.heaven = heaven(); this.ball.add(this.glass, this.core, ...litter()); this.pit.add(this.tube); this.root.add(this.ball, this.pit, this.ruin, this.big, this.trail, this.rush, this.heaven, this.hand.root, this.arm.mesh); this.root.name = 'emperor-glass';
  }
  private fled: Fled | null = null; /** The land that fled him is loaded with the level. */ readonly ready: Promise<void>;
  drown(bodies: BufferGeometry[]) { this.ball.add(...dead(bodies)); }
  /** `under`: the sky and the new earth, which this lends from the way out. Returns how far over him that earth still is, or null. */
  update(g: Emperor, dt: number): number | null {
    const gather = g.ride?.id === 'turn' && g.ride.step === 2, on = g.phase === 'sphere', up = g.phase === 'rise', any = gather || on || up || g.phase === 'won' && g.pt < 3; this.root.visible = any; GIANT.on = on || up || gather; if (!any) { this.t = 0; mouth.value.z = 0; return null; }
    const B = g.ball, S = g.shaft, e = (r: number) => 1 - Math.exp(-dt * r); this.t += dt; this.q.set(B.q.x, B.q.y, B.q.z, B.q.w); rad.value = B.r; come.value = gather ? g.gather : 1; gone.value = up && S ? Math.max(0.001, S.t) : -1; split.value += ((up ? 1 : B.cracks) - split.value) * e(5); top.value.set(B.up.x, B.up.y, B.up.z); if (!up) home.value.copy(top.value);
    const drop = up && S ? S.s : 0; this.ball.quaternion.copy(this.q); this.ball.position.set(B.c.x, B.c.y - drop, B.c.z); if (gather) this.ball.position.set(G.at.x, G.floor - G.r0, G.at.z); this.ball.visible = g.phase !== 'won' && drop < 130; this.core.scale.setScalar(B.r * (up ? Math.max(0.001, 1 - S!.t * 2.2) : sm((g.gather - 0.82) / 0.18) || 0.001)); this.core.visible = this.core.scale.x > 0.01;
    // --- the marks on it ----
    for (let i = 0; i < SL; i++) { const s = on ? B.slabs[i] : undefined; if (s) set4(slabs[i], { x: s.n.x * s.size, y: s.n.y * s.size, z: s.n.z * s.size }, clamp(s.t / s.due)); else slabs[i].set(0, 1, 0, -1); }
    { const w = on ? B.lands.find(q => q.state === 'falls') : undefined, size = w ? LAND.size[w.kind] / G.slab.r : 1; if (w) set4(slabs[SL - 1], { x: w.n.x * size, y: w.n.y * size, z: w.n.z * size }, clamp(w.t / w.due)); } this.fled?.update(g, come.value as number, gone.value as number);
    for (let i = 0; i < WO; i++) { const w = B.wounds[i]; if (w && (on || up)) set4(wounds[i], w.n, w.deep); else wounds[i].set(0, 1, 0, 0); } for (let i = 0; i < WA; i++) { const w = on ? B.waves.at(-1 - i) : undefined; if (w) set4(waves[i], w.n, w.t + 0.001); else waves[i].set(0, 1, 0, 0); }
    for (let i = 0; i < FU; i++) { const f = on ? B.furrows[i] : undefined; if (f) { set4(furN[i], f.n, f.run); set4(furF[i], f.f, f.t + 0.01); } else { furN[i].set(0, 1, 0, 0); furF[i].set(1, 0, 0, 0); } }
    const A = on ? B.act : null; if (A) { set4(aim[0], A.n, A.kind === 'slam' ? 1 : A.kind === 'rake' ? 2 : 3); set4(aim[1], A.f, A.u); aim[2].set(A.locked ? 1 : 0, A.hit ? 1 : 0, A.run, 0); } else { aim[0].set(0, 1, 0, 0); aim[1].set(1, 0, 0, 0); aim[2].set(0, 0, 0, 0); }
    // --- what falls ----
    for (let i = 0; i < BIG; i++) { bigA[i].set(0, -500, 0, 0.001); bigT[i].set(0, 1, 0, 0); }
    if (on) B.slabs.slice(0, BIG).forEach((s, i) => { const left = Math.max(0, s.due - s.t), w = this.a.set(s.n.x, s.n.y, s.n.z).multiplyScalar(B.r - (s.hit ? 0.35 + (s.t - s.due) * 1.3 : 0)).addScaledVector(this.b.set(s.from.x, s.from.y, s.from.z), left * G.slab.v).applyQuaternion(this.q), k = s.hit ? 1 - sm((s.t - s.due - 0.7) / 0.7) : 1; bigA[i].set(w.x + B.c.x, w.y + B.c.y, w.z + B.c.z, G.slab.r * s.size * Math.max(0.01, k)); this.b.applyQuaternion(this.q); const ax = this.f.set(Math.sin(s.id * 2.1), 0.4, Math.cos(s.id * 2.1)).normalize(); bigB[i].set(ax.x, ax.y, ax.z, (s.id % 5) * 0.5 + 0.5 - left * 3.2); bigT[i].set(this.b.x * 13, this.b.y * 13, this.b.z * 13, s.hit ? Math.max(0, 1 - (s.t - s.due) * 4) : 1); });
    const lev = this.climb(g, dt, up, S, drop); if (g.phase === 'won') { this.hand.root.visible = this.arm.mesh.visible = this.big.visible = this.trail.visible = this.ruin.visible = this.rush.visible = this.heaven.visible = false; this.tube.visible = g.pt < 1.6; return 0; }
    this.big.visible = this.trail.visible = on || up; this.ruin.visible = on || up || gather && g.gather > 0.7; if (!up) { this.ruin.position.copy(this.ball.position); this.ruin.quaternion.copy(this.q); }
    // --- the one hole of stars ----
    { const H = this.heaven, d = this.a.copy(this.star).applyQuaternion(this.q), k = up && S ? sm(S.t / 1.5) : 0, far = up && S && lev !== null ? lev : 238; if (k > 0) { this.m.setFromUnitVectors(d, this.b.set(0, 1, 0)); d.applyQuaternion(this.turn.identity().slerp(this.m, k)); } const c = up && S ? this.b.set(S.at.x - S.x, S.at.y, S.at.z - S.z) : this.b.set(B.c.x, B.c.y + B.r, B.c.z); H.position.copy(c).addScaledVector(d, far); H.quaternion.setFromUnitVectors(this.f.set(0, 0, 1), d.negate()); hole.value = (gather ? sm((g.gather - 0.5) / 0.5) : 1) * (up ? sm((far - 9) / 45) : 1); H.visible = hole.value > 0.01; }
    this.reach(g, dt, on, up); this.giant(g, dt, on, up, drop); return lev;
  }
  /** The way up goes by; nothing in it moves but by how far he has risen. */
  private climb(g: Emperor, dt: number, up: boolean, S: Emperor['shaft'], drop: number): number | null {
    this.tube.visible = this.rush.visible = up; void dt; const M = mouth.value as Vector4; if (!up || !S) { walls.value = 0; if (g.phase === 'won') { M.z = 8.6 * (1 - sm((g.pt - 0.15) / 1.3)); } return null; }
    const at = S.at, x = at.x - S.x * (1 - sm((S.t - RISE.over) / (RISE.end - RISE.over))), z = at.z - S.z * (1 - sm((S.t - RISE.over) / (RISE.end - RISE.over))), left = S.left, end = 1 - sm((S.t - 9.9) / (RISE.end - 9.9)), lev = left * end; risen.value = drop; pace.value = S.v; walls.value = sm((S.t - 0.1) / 2); this.pit.position.set(x, at.y + lev, z); this.ruin.position.set(x, at.y, z); this.ruin.quaternion.identity(); this.rush.position.set(x, at.y, z); M.set(x, z, 8.6, 0);
    S.rocks.slice(0, BIG).forEach((r, i) => { const y = r.s - S.s; const wx = r.x - S.x, wz = r.z - S.z, wl = Math.hypot(wx, wz) || 1, by = Math.max(0, 1 - y) * 0.95; /* What he has passed, the wind of his fall throws to the wall, out of the way of the lens. */ bigA[i].set(x + r.x + wx / wl * by, at.y + 0.9 + y, z + r.z + wz / wl * by, r.size * (1 - sm((-y - 12) / 14)) + 0.001); const ax = this.f.set(Math.sin(r.id * 1.7), 0.5, Math.cos(r.id * 1.7)).normalize(); bigB[i].set(ax.x, ax.y, ax.z, r.id + S.t * (0.7 + (r.id % 3) * 0.4)); bigT[i].set(0, 9, 0, y > 1.5 ? 0.6 : 0); }); return lev;
  }
  /** His hand and all the arm behind it, from under the horizon. */
  private reach(g: Emperor, dt: number, on: boolean, up: boolean) {
    const B = g.ball, show = on || up; this.hand.root.visible = this.arm.mesh.visible = show; if (!show) return; const at = this.at, bk = this.a, fo = this.f, s = B.side;
    if (up) { at.set(g.hand.p.x, g.hand.p.y, g.hand.p.z); const F = g.shaft!.face, sway = Math.sin(this.t * 2.3) * 0.12; fo.set(sway * F.z, 1, -sway * F.x).normalize(); bk.set(F.x, 0.12, F.z); bk.addScaledVector(fo, -bk.dot(fo)).normalize(); } else { at.set(B.hand.p.x, B.hand.p.y, B.hand.p.z).applyQuaternion(this.q); at.x += B.c.x; at.y += B.c.y; at.z += B.c.z; bk.set(B.hand.back.x, B.hand.back.y, B.hand.back.z).applyQuaternion(this.q); fo.set(B.hand.fore.x, B.hand.fore.y, B.hand.fore.z).applyQuaternion(this.q); }
    // The way the fingers go, then rolled until the back of the hand looks where it should.
    const q = this.turn.setFromUnitVectors(this.b.set(0, 0, 1), fo), y = new Vector3(0, 1, 0).applyQuaternion(q), roll = Math.atan2(new Vector3().crossVectors(y, bk).dot(fo), y.dot(bk)); q.premultiply(this.m.setFromAxisAngle(fo, roll)); const slam = B.act?.kind === 'slam', lying = slam && B.act!.hit; this.hand.pose(at, q, Math.min(1.05, up ? g.hand.curl : B.hand.curl), dt, up ? 0.9 : lying ? 0.35 : 0.75, B.act?.kind === 'rake' && !up ? 0.6 : 0.35);
    const root = up ? new Vector3(at.x + g.shaft!.face.x * 8, at.y - 105, at.z + g.shaft!.face.z * 8) : new Vector3(B.c.x + s.x * 72 + s.z * 34, B.c.y + 4, B.c.z + s.z * 72 - s.x * 34); this.arm.update(root, this.hand.wrist, dt, true);
  }
  /** He is as large as ever, and the world he comes round has become small: breast and heads stand up behind the horizon on the side his hand comes from. */
  private giant(g: Emperor, dt: number, on: boolean, up: boolean, drop: number) {
    const B = g.ball, coming = !on && !up && g.gather > 0.42, k = 1 - Math.exp(-dt * (this.t < 0.05 && !coming ? 0 : coming ? 2.6 : on && this.since < 1 ? 3.5 : 1.5)); this.since = on ? this.since + dt : up ? 9 : 0; if (!on && !up && !coming) { GIANT.p.set(0, 0, 0); GIANT.q.identity(); GIANT.show = true; this.az = B.az; return; } let d = B.az - this.az; d = Math.atan2(Math.sin(d), Math.cos(d)); this.az += d * k; const s = Math.sin(this.az), c = Math.cos(this.az); this.look.setFromAxisAngle(this.b.set(0, 1, 0), Math.atan2(-s, -c)); GIANT.q.slerp(this.look, k);
    // His heads are 84 m over his own origin: they are to stand so high over the horizon, and so far behind it.
    const breath = Math.sin(this.t * 0.8) * 1.3, want = this.a.set(B.c.x + s * 88, G.floor + 5 + breath - 84, B.c.z + c * 88); GIANT.p.lerp(want, up ? 0 : k); if (up) GIANT.p.y = want.y - drop * 0.8; GIANT.show = !up || walls.value < 0.97;
  }
}
/** Puts the giant where the little world needs him, after his own makers have posed him; the hand and arm that hang there are drawn by the ball itself. */
export function lendGiant(root: Object3D | null) {
  if (!root) return; const b = root.children.find(o => o.name === 'emperor-body'); if (!b) return; if (!GIANT.on) { if (b.userData.lent) { b.userData.lent = false; b.position.set(0, 0, 0); b.quaternion.identity(); b.visible = true; } return; }
  b.userData.lent = true; b.position.copy(GIANT.p); b.quaternion.copy(GIANT.q); b.visible = GIANT.show; for (const o of b.children) if (/arm|hand|laid/.test(o.name) || o.children[0] && /laid/.test(o.children[0].name)) o.visible = false;
}
void min; void Object;
