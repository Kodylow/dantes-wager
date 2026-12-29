import { BufferAttribute, CustomBlending, GreaterDepth, Group, InstancedBufferAttribute, InstancedBufferGeometry, MeshStandardNodeMaterial, OneMinusSrcAlphaFactor, Sphere, SrcAlphaFactor, Vector4, type BufferGeometry, type Mesh } from 'three/webgpu';
import { rng } from '../../../sim/math.ts';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import { E, FLOES, PLATES } from '../../../sim/guardians/emperor/plan.ts';
import { cells } from '../asterion/place-stuff.ts';
import { blows, dark, HOLE, ice, Marks, Mason, mx_noise_float, now, put, rock, T, torn, turn, V, X1, UP, Z1, type Q } from './place-stuff.ts';
const { abs, attribute, float, fract, max, mix, normalize, select, sin, smoothstep, uniformArray, vec3, vec4 } = T, NF = FLOES.length, ALL = [...FLOES, ...PLATES];

/** For every plate of the lake: how far it stands up, how far it is under, how cracked, and seconds since it fell; the last is the light in it for a floe. */
const state = ALL.map(() => new Vector4()), S = uniformArray(state as never, 'vec4') as Q;

/** Moves a point of plate `n` (about its own middle, `pc` the middle of its piece) with the plate. */
function lie(n: Q, at: Q, pos: Q, pc: Q, turned: (v: Q) => Q = v => v) {
  const s = S.element(n.toInt()).toVar(), court = n.greaterThan(NF - 0.5), h = fract(sin(n.mul(12.98)).mul(437.5)), side = select(h.greaterThan(0.5), float(1), float(-1)), t = select(court, max(0, s.w.sub(pc.w.mul(0.35))), float(0)).toVar();
  // A floe that rides up shows him its broken face; it dips behind. One that goes under rolls as it goes. A plate of the court parts, and its pieces go down one after another.
  const tip = s.x.mul(-0.05).add(s.y.mul(h.sub(0.5)).mul(0.5)), roll = s.y.mul(side).mul(0.22).add(s.x.mul(h.sub(0.5)).mul(0.03)), rot = (v: Q) => turn(turn(v, X1, tip), Z1, roll), ax = normalize(vec3(pc.w.sub(0.5), 0.1, fract(pc.w.mul(7)).sub(0.5))), fly = (v: Q) => rot(turn(turned(v), ax, t.mul(t).mul(0.9))), jolt = sin(now.mul(31).add(pc.w.mul(40))).mul(select(court, smoothstep(0.75, 1, s.z), float(0))).mul(0.05);
  const c = pc.xyz.add(vec3(0, jolt.sub(select(court, s.z.mul(pc.w).mul(0.07), float(0))), 0)), w = rot(c).add(turn(rot(turned(pos.sub(pc.xyz))), ax, t.mul(t).mul(0.9))).add(vec3(at.x, s.x.mul(E.floe.lift - 0.12).sub(s.y.mul(9)).sub(t.mul(t).mul(6.5)), at.y));
  return { pos: w, X: fly(X1), Y: fly(UP), s, t, court };
}

/** The floes and the plates, each in a few pieces that lie close until something parts them. */
function plates() {
  const M = new Mason(700), own = new Marks(3), r = rng(70);
  ALL.forEach((f, n) => {
    const court = n >= NF, w = (court ? E.court.w : E.floe.w) / 2, d = (court ? E.court.d : E.floe.d) / 2, k = court ? 6 : 3, done = () => { M.end(r()); own.to(M, f.p.x, f.p.z, n); }, pts = Array.from({ length: k }, (_, i) => [((i % 3 + 0.5 + (r() - 0.5) * 0.7) / 3 * 2 - 1) * w, (((Math.floor(i / 3) + 0.5) / Math.ceil(k / 3)) * 2 - 1) * d + (r() - 0.5) * (court ? 3 : 8)]);
    for (const o of cells(court ? w : w - 0.06, court ? d : d - 0.06, pts)) { const cx = o.reduce((q, p) => q + p[0], 0) / o.length, cz = o.reduce((q, p) => q + p[1], 0) / o.length; const from = M.p.length;
      // The court lies whole, with no seam to show where it will part. A floe is two beds, the lower eaten back under the upper, and its rim is chipped.
      if (court) { M.plate(o.map(([x, z]) => [cx + (x - cx) * 1.014, cz + (z - cz) * 1.014]), -E.floe.thick + r() * 1.4, 0, { mat: 0, side: 0, bevel: 0, worn: 0, step: 3, back: false }); done(); continue; }
      const at = (k: number) => o.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]), y1 = -0.9 - r() * 0.9; M.plate(at(0.993), y1, 0.015 - r() * 0.03, { mat: 0, side: 0, bevel: 0.2, worn: 0.3, step: 1.35, back: false }); M.plate(at(0.955), -E.floe.thick + r() * 1.4, y1 + 0.02, { mat: 0, side: 0, bevel: 0.3, worn: 0.4, step: 2, back: false });
      for (let i = from; i < M.p.length; i += 3) { const y = M.p[i + 1], q = 1 - Math.min(0.13, Math.max(0, -y - 0.3) * 0.045); M.p[i] = cx + (M.p[i] - cx) * q; M.p[i + 2] = cz + (M.p[i + 2] - cz) * q; } done(); }
    if (court) return;
    // Slabs that its neighbours broke off it lean at its corners, under the water until it rises.
    for (const s of [-1, 1]) { const x = s * (w - 0.6 - r()), q = 1.1 + r() * 0.8, from = M.p.length; M.cut([[-q, -2.2], [q, -2.2], [q * (0.4 + r() * 0.5), 0.6 + r()], [-q * 0.8, 0.1 + r() * 0.8]], -0.35, 0.35, { mat: 0, side: 0, bevel: 0.09, worn: 0.12, step: 1 }); const a = s * (0.5 + r() * 0.5), c = Math.cos(a), z = Math.sin(a); for (let i = from; i < M.p.length; i += 3) for (const [A, ox, oy, oz] of [[M.p, x, -1.6, d + 0.1], [M.n, 0, 0, 0]] as const) { const u = A[i], v = A[i + 1], e = A[i + 2] + v * -0.42; A[i] = u * c + e * z + ox; A[i + 1] = v + oy; A[i + 2] = -u * z + e * c + oz; } done(); }
    for (let i = 0; i < 5; i++) { const q = 0.16 + r() * r() * 0.5; rock(M, n * 9 + i, 0, V((r() * 2 - 1) * (w - 0.6), -3.05 + q * 0.25, d + 0.2 + r() * 0.6), V(q * 1.3, q, q)); } done();
  });
  const g = M.geometry(); own.on(g, 'aO'); return g;
}

export class Lake {
  root = new Group(); private fell = PLATES.map(() => 0);
  constructor() {
    this.root.add(put(plates(), ice(() => { const o = attribute('aO', 'vec3'), pc = attribute('aPc', 'vec4'), pos = attribute('position', 'vec3'), q = lie(o.z, o.xy, pos, pc); return { pos: q.pos, X: q.X, Y: q.Y, P: pos.add(vec3(o.x, 0, o.y)), seed: float(0.13), glint: select(q.court, float(1), q.s.w), crack: select(q.court, q.s.z.mul(0.9), float(0)), thin: q.s.x.mul(0.8) }; }, { name: 'floes', lake: true, dead: true, snow: 0.2, mirror: true, frost: 0.42, beds: 0.8, struck: true }))); this.root.children[0].renderOrder = -3;
    // Black water: it lies low between the floes, and where one goes down it wells up over the place.
    const W = new Mason(701), a: number[] = [], N = 7; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const p = (u: number, v: number) => V((u / N * 2 - 1) * 7.6, 0, (v / N * 2 - 1) * 6.7), A = p(i, j), B = p(i, j + 1), C = p(i + 1, j + 1), D = p(i + 1, j); W.tri(A, B, C, 0); W.tri(A, C, D, 0); } W.end(0.5); ALL.forEach((f, n) => a.push(f.p.x, f.p.z, n));
    const m = new MeshStandardNodeMaterial(), I = attribute('iA', 'vec3'), p = attribute('position', 'vec3'), s = S.element(I.z.toInt()), at = p.add(vec3(I.x, 0, I.y)), wave = (q: Q) => mx_noise_float(vec3(q.x.mul(0.5), now.mul(0.7), q.z.mul(0.5))).mul(0.07).add(sin(T.length(q.sub(vec3(I.x, 0, I.y))).mul(2.2).sub(now.mul(6))).mul(s.y).mul(0.06)); const vw = T.varying(at), n0 = vec3(mx_noise_float(vec3(vw.x.mul(1.3), now.mul(0.8), vw.z.mul(1.3))), 5, mx_noise_float(vec3(vw.z.mul(1.3).add(9), now.mul(0.8), vw.x.mul(1.3)))); m.positionNode = at.add(vec3(0, wave(at).add(select(I.z.lessThan(NF - 0.5), mix(float(-0.72), float(0.03), smoothstep(0.1, 0.7, s.y).mul(smoothstep(7.6, 6, abs(p.x)))), select(s.w.greaterThan(0), float(-1.1), float(-2.5)))), 0)); m.colorNode = vec3(0.002, 0.005, 0.008); m.roughnessNode = float(0.08); m.metalnessNode = float(0); m.normalNode = T.transformNormalToView(normalize(n0)); m.envMapIntensity = 0.5; m.name = 'emperor:water';
    { const vq = vw.xz.sub(T.vec2(HOLE.x, HOLE.z)).div(T.vec2(HOLE.a, HOLE.b)); m.opacityNode = select(T.length(vq).lessThan(torn.mul(1.05)), float(0), float(1)); m.alphaTest = 0.5; }
    const o = put(W.geometry({ iA: { size: 3, data: a } }), m, false); o.renderOrder = -2; this.root.add(o);
  }
  /** The dead themselves, "wholly covered" (34.11), standing, bent and head down (34.13-15). They are drawn only where ice is before them, right after the ice and before all else, so nothing but ice can hide or show them. */
  shut(bodies: BufferGeometry[]) {
    const r = rng(71); this.risen(bodies[1]); bodies.forEach((b, k) => { const a: number[] = [], c: number[] = []; ALL.forEach((f, n) => { if (n % bodies.length !== k || n % 4 === 3) return; a.push(f.p.x, f.p.z, n, r()); c.push((r() * 2 - 1) * 5, -1.1 - r() ** 1.4 * 2.6, (r() * 2 - 1) * 4.4, r() * 6.28); });
      const G = into(b, a, c), I = attribute('iA', 'vec4'), C = attribute('iB', 'vec4'), pos = attribute('position', 'vec3').mul(1.18), flip = select(I.w.greaterThan(0.7), float(3.14), float(0)).add(select(I.w.lessThan(0.3), float(1.5), float(0))), face = (v: Q) => turn(turn(v, X1, flip), UP, C.w), q = lie(I.z, I.xy, C.xyz.add(face(pos)), vec4(C.xyz, 0.4)), m = new MeshStandardNodeMaterial(), nor = T.varying(q.Y.mul(face(attribute('normal', 'vec3')).y).add(q.X.mul(face(attribute('normal', 'vec3')).x))), at = T.varying(q.pos), up = T.varying(q.s.x), glint = T.varying(select(q.court, float(1), q.s.w));
      m.positionNode = q.pos;
      // The ice drinks him: by how much of it lies between, which on the flat is far more when it is seen aslant. So they are only met with underfoot.
      const eye = at.sub(T.modelWorldMatrixInverse.mul(vec4(T.cameraPosition, 1)).xyz), dir = normalize(eye), path = mix(at.y.negate().max(0.02).div(dir.y.negate().max(0.03)), float(1.9), smoothstep(0.2, 0.9, up)), left = T.exp(path.mul(-0.42)), blur = mx_noise_float(at.mul(1.7)).mul(0.25).add(0.8);
      m.colorNode = vec3(0); m.emissiveNode = mix(vec3(0.02, 0.055, 0.07), vec3(0.1, 0.118, 0.12), left).mul(nor.y.mul(0.5).add(0.62)).mul(mix(float(1), glint.mul(0.35), dark)).add(vec3(0.015, 0.16, 0.15).mul(glint).mul(dark).mul(left)).mul(blur); m.blending = CustomBlending; m.blendSrc = SrcAlphaFactor; m.blendDst = OneMinusSrcAlphaFactor; m.roughnessNode = float(1); m.depthFunc = GreaterDepth; m.depthWrite = false; m.name = 'emperor:dead'; { const vq = T.varying(q.pos).xz.sub(T.vec2(HOLE.x, HOLE.z)).div(T.vec2(HOLE.a, HOLE.b)); m.opacityNode = select(T.length(vq).lessThan(torn.mul(1.12)).or(T.varying(q.s.y.add(q.t)).greaterThan(0.02)), float(0), left.mul(1.5).clamp(0, 0.85)); }
      const o: Mesh = put(G, m, false, false); o.renderOrder = -1; this.root.add(o); });
  }
  /** Here and there one was not covered: a back, a shoulder, rimed over, in the face of the ice (34.13). */
  private risen(b: BufferGeometry) {
    const r = rng(77), a: number[] = [], c: number[] = []; ALL.forEach((f, n) => { if (n % 7 !== 3) return; a.push(f.p.x, f.p.z, n, r()); c.push((r() * 2 - 1) * 5.4, -0.36 - r() * 0.12, (r() * 2 - 1) * 4.6, r() * 6.28); }); const g = into(b, a, c); g.setAttribute('aMt', new BufferAttribute(new Float32Array(b.getAttribute('position').count * 3).map((_, i) => i % 3 === 1 ? 0.9 : i % 3 === 2 ? 0.35 : 0), 3));
    const I = attribute('iA', 'vec4'), C = attribute('iB', 'vec4'), pos = attribute('position', 'vec3').mul(1.1), face = (v: Q) => turn(turn(v, X1, float(1.45)), UP, C.w), o = put(g, ice(() => { const q = lie(I.z, I.xy, C.xyz.add(face(pos)), vec4(C.xyz, 0.4)), f = (v: Q) => { const w = face(v); return q.X.mul(w.x).add(q.Y.mul(w.y)).add(T.cross(q.X, q.Y).mul(w.z)); }; return { pos: q.pos, X: f(X1), Y: f(UP), P: pos.mul(2.2), seed: I.w }; }, { name: 'risen', lake: true, stone: 60, snow: 0.8, grain: 0.7 })); this.root.add(o);
  }
  /** The ice parts from where the hand last fell. It fell once before he came. */
  private blow: object | null = null; private turn = 0; private reach: number[] = blows.map((b, i) => { b.set(-9, 131, i ? 0 : 46, i * 1.37 + 0.6); return i ? 0 : 46; });
  update(g: Emperor, dt: number) {
    if (g.act?.kind === 'slam' && g.act.hit && this.blow !== g.act) { this.blow = g.act; this.turn = this.turn % 3 + 1; blows[this.turn].set(g.act.at.x, g.act.at.z, 0, g.act.at.x * 0.37 + g.act.at.z); this.reach[this.turn] = 34; } blows.forEach((b, i) => { b.z += (this.reach[i] - b.z) * Math.min(1, dt * 6); });
    // From his brow, ninety metres up, a man in the ice is smaller than a grain of the picture.
    const near = g.phase !== 'beast' && g.phase !== 'wound'; for (const o of this.root.children) if (((o as Mesh).material as { name?: string } | undefined)?.name === 'emperor:dead') o.visible = near;
    const sm = (u: number) => u * u * (3 - 2 * u); FLOES.forEach((f, n) => { const s = g.floes.get(f.id)!; state[n].set(sm(s.up), sm(s.sunk), 0, s.will < 0 ? 0 : 1); });
    PLATES.forEach((p, i) => { const s = g.plates.get(p.id)!, down = s.k === 3; this.fell[i] = down ? this.fell[i] + dt : 0; state[NF + i].set(0, 0, s.k === 0 ? 0 : s.k === 1 ? 0.55 : Math.min(1, 0.7 + s.t), this.fell[i]); });
  }
}
/** The same body many times. */
export function into(b: BufferGeometry, a: number[], c: number[]) { const g = new InstancedBufferGeometry(); g.index = b.index; for (const k of ['position', 'normal']) g.setAttribute(k, b.getAttribute(k)); g.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('iB', new InstancedBufferAttribute(new Float32Array(c), 4)); g.instanceCount = a.length / 4; g.boundingSphere = new Sphere(V(0, 0, 0), 500); return g; }
