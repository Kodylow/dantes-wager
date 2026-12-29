/** The free hand and its arm. The palm is the origin of the carving: the back of the hand is up and flat enough to stand on (y 2), the fingers point along +Z. Under the skin of the back lie sinew and bone. */
import { Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, Vector3, type BufferGeometry } from 'three/webgpu';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import { ball, fbm, limb, noise, ridge, skinOf, smin, type Field } from '../../props/dis/geo.ts';
import { along, calm, Chain, cl, dice, facing, fog, hide, mesh, mixn, pic, ramp, sm, told, tsl, UP, V, type Frame, type N } from './body-kit.ts';
import { Soup } from './body-soup.ts';
const { abs, attribute, cross, dFdx, dFdy, positionView, float, Fn, length, max, mix, normalGeometry, normalLocal, normalize, positionGeometry, sin, texture, transformNormalToView, uniform, varying, vec2, vec3 } = tsl;

/** Each finger: where it leaves the hand, the way it goes, its three bones and its thickness. The thumb is last. */
const FINGERS = [{ at: V(-4.6, 0.55, 5.2), way: V(-0.16, -0.05, 1), l: [4.6, 3.4, 2.5], r: 1.45 }, { at: V(-1.6, 0.75, 6.1), way: V(-0.04, -0.03, 1), l: [5.3, 3.9, 2.8], r: 1.55 }, { at: V(1.5, 0.7, 5.9), way: V(0.05, -0.03, 1), l: [4.9, 3.7, 2.7], r: 1.5 }, { at: V(4.3, 0.4, 4.7), way: V(0.18, -0.06, 1), l: [3.8, 2.9, 2.2], r: 1.25 }, { at: V(-5.3, -0.5, -1.6), way: V(-0.86, -0.18, 0.62), l: [3.8, 3.5, 2.6], r: 1.6 }];
const WRIST = V(0, 0.3, -7), UPPER = 8, PALM = 1;
/** Frames of a hand: wrist, palm, then for each finger the palm again, its knuckle, two joints and its tip. */
const handRest = (): Frame[] => { const f: Frame[] = [{ p: WRIST.clone(), q: new Quaternion(), s: 1 }, { p: V(), q: new Quaternion(), s: 1 }]; for (const F of FINGERS) { const w = F.way.clone().normalize(), q = facing(w); let p = F.at.clone(); f.push({ p: p.clone(), q: q.clone(), s: 1 }); F.l.forEach(l => { p = p.clone().addScaledVector(w, l); f.push({ p, q: q.clone(), s: 1 }); }); } return f; };
const tip = (n: number) => 2 + n * 4;
const bones = (thin: number): Field[] => FINGERS.flatMap(F => { const w = F.way.clone().normalize(); let p = F.at.clone(); return F.l.map((l, i) => { const a = p.clone(); p = p.clone().addScaledVector(w, l); return limb(a.x, a.y, a.z, p.x, p.y, p.z, F.r * (1 - i * 0.12) * thin, F.r * (0.9 - i * 0.14) * thin); }); });
let shared: { skin: BufferGeometry; under: BufferGeometry } | null = null;
function carve(chain: Chain) {
  if (shared) return shared; const F = bones(1), W = FINGERS, knob: Field[] = W.flatMap(f => { const w = f.way.clone().normalize(); let d = 0; return [0, f.l[0], f.l[1]].map((l, i) => { d += l; const p = f.at.clone().addScaledVector(w, d); return ball(p.x, p.y + 0.15, p.z, f.r * (1.12 - i * 0.08), f.r * (1.06 - i * 0.07), f.r * 1.05); }); });
  const nail = W.map(f => { const w = f.way.clone().normalize(), l = f.l[0] + f.l[1] + f.l[2], p = f.at.clone().addScaledVector(w, l + 0.6); return limb(p.x, p.y + 0.5, p.z, p.x + w.x * 2, p.y - 0.4, p.z + w.z * 2, f.r * 0.62, 0.22); });
  const skin = skinOf((x, y, z) => {
    let d: number; const slab = ball(0, 0.15, 0, 6.6, 2.05, 7.6)(x, y, z), heel = limb(-3.6, -0.8, -4, -4.4, -0.7, 1.5, 2.1, 1.7)(x, y, z), edge = limb(4.4, -0.6, -4.4, 4.6, -0.4, 3, 1.9, 1.6)(x, y, z), wrist = limb(0, 0.3, -5, 0, 0.3, -12, 4.1, 4.3)(x, y * 1.25, z); d = smin(slab, heel, 1.8); d = smin(d, edge, 1.8); d = smin(d, wrist, 2.6);
    let e = 1e9; for (const f of F) e = smin(e, f(x, y, z), 0.7); for (const k of knob) e = smin(e, k(x, y, z), 0.5); d = smin(d, e, 1.1); for (const k of nail) d = smin(d, k(x, y, z), 0.25);
    // Sinews stand up on the back, wrinkles cross the joints. Where he is stood on, it is nearly level.
    if (y > 0) for (const f of W.slice(0, 4)) d = smin(d, limb(f.at.x * 0.45, 1.35, -7, f.at.x, f.at.y + 0.95, f.at.z, 0.42, 0.42)(x, y, z), 0.6);
    const flat = Math.max(0, 1 - Math.hypot(x, z) / 5); d += 0.13 * fbm(x * 0.9, y * 0.9, z * 0.9) * (1 - flat * 0.7) + 0.1 * Math.max(0, ridge(x * 0.5, y * 0.6, z * 1.5) - 0.3) * (1 - flat); return mixn(d, Math.max(d, y - 2.12), flat > 0 ? 1 : 0);
  }, [-13.5, -4, -12], [8.5, 4, 21], 0.4);
  chain.number(skin, 0, 1); { const p = skin.getAttribute('position'), on = skin.getAttribute('aOn'), v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let best = 1e9, k = -1; W.forEach((f, n) => { const w = f.way.clone().normalize(), l = f.l.reduce((a, b) => a + b, 0), t = v.clone().sub(f.at).dot(w), d = v.clone().sub(f.at).addScaledVector(w, -cl(t, 0, l + 2)).length() / f.r; if (t > -0.4 && d < best) { best = d; k = n; let u = t, j = 0; while (j < 2 && u > f.l[j]) { u -= f.l[j]; j++; } on.setX(i, best < 1.75 ? tip(n) + Math.min(2.999, j + cl(u / f.l[j]) * 0.999) : on.getX(i)); } }); void k; } }
  // What lies in the hand: four long bones to the knuckles, the small bones of the wrist, and sinews over them; the walls of the wound.
  const s = new Soup({ aIs: 2, aOn: 1 }), Z = V(); for (const f of W.slice(0, 4)) { const a = V(f.at.x * 0.42, 0.75, -4.6), b = V(f.at.x * 0.96, 1.05, f.at.z - 0.6); s.tube((v, to) => { to.copy(a).lerp(b, v); to.y += 0.35 * Math.sin(v * Math.PI); }, (v, t) => 0.62 + 0.32 * Math.exp(-((v - 0.97) ** 2) * 60) + 0.26 * Math.exp(-(v ** 2) * 60) - 0.1 * Math.sin(v * Math.PI) + 0.13 * noise(v * 9, Math.cos(t) * 1.6 + a.x, Math.sin(t) * 1.6) + 0.06 * noise(v * 30, Math.cos(t) * 4, Math.sin(t) * 4), 16, 34, { aIs: (_u, v) => [0, v], aOn: [PALM] }); for (let j = 0; j < 4; j++) { const w = j * 1.57 + a.x, torn = j === 3 ? 0.42 + 0.1 * Math.sin(a.x * 3) : 9; s.tube((v, to) => { const c = Math.min(v, torn), over = Math.max(0, v - torn); to.copy(a).lerp(b, c + over * 0.35); to.y += 0.93 + 0.28 * Math.sin(v * Math.PI) - 0.1 * v + 0.13 * Math.sin(w + v * 5) + over * 1.5 - over * over * 2.4; to.x += 0.55 * Math.sin(v * 3 + a.x) + 0.17 * Math.cos(w + v * 5) + over * 1.1 * Math.sin(w * 7); }, (v, t) => (v > 0.97 && j === 3 ? 0.03 : 0.1) + 0.03 * Math.cos(t * 3) + 0.05 * (2 * v - 1) ** 2 + 0.03 * noise(v * 16, t, w), 6, 22, { aIs: (_u, v) => [1, v], aOn: [PALM] }); } }
  for (const [x, z, r] of [[-2.3, -5.6, 1.05], [-0.7, -5.9, 1.15], [0.9, -5.8, 1.1], [2.3, -5.4, 0.95]]) s.sheet(12, 9, (u, v, to) => { const t = u * 6.2832, b = v * Math.PI, q = r * (1 + 0.12 * noise(Math.cos(t) * 2 + x, b * 2, Math.sin(t) * 2)); to.set(x + Math.sin(b) * Math.cos(t) * q, 0.6 + Math.cos(b) * q, z + Math.sin(b) * Math.sin(t) * q); }, { aIs: [0, 0.1], aOn: [PALM] }, false);
  s.sheet(56, 14, (u, v, to) => { const t = u * 6.2832, r = 1 - v * v * 0.999, x = Math.cos(t) * 5.9 * r, z = -0.7 + Math.sin(t) * 7.6 * r, dip = Math.sqrt(Math.max(0, 1 - r * r)), rim = 1.95 * Math.sqrt(Math.max(0.02, 1 - (x / 6.7) ** 2 - Math.max(0, z) ** 2 / 90)) - 0.3 + 1.6 * sm((-z - 3.6) / 3.2); to.set(x, mixn(rim, -0.25, dip) + 0.22 * noise(x, v * 4, z) * Math.min(1, v * 6), z); }, { aIs: (_u, v) => [2, v], aOn: [PALM] }, false); void Z;
  // Fibres strung across from wall to wall as it is pulled open.
  const r = dice(7); for (let i = 0; i < 26; i++) { const z = (r() - 0.5) * 9, x = (r() - 0.5) * 9, l = 1 + r() * 1.6, y = 0.6 + r() * 1.1, k = 0.03 + r() * 0.06, dz = (r() - 0.5) * 1.4; s.tube((v, to) => to.set(x + (v - 0.5) * l * 2, y - 0.25 * Math.sin(v * Math.PI), z + dz * v), v => k * (1 + 3 * (2 * v - 1) ** 4), 5, 8, { aIs: [1, 0.5], aOn: [PALM] }); }
  return shared = { skin, under: s.done() };
}

export class Hand {
  readonly root = new Group(); readonly chain: Chain = new Chain(handRest()); /** 0 to 1: laid open. */ readonly bare = uniform(0) as N & { value: number }; /** Ice that closes it. */ readonly heal = uniform(0) as N & { value: number }; private under: Mesh | null = null; private ice: Mesh | null = null; readonly skin: Mesh;
  /** `wound`: whether this hand can be opened. */
  private other: boolean;
  constructor(wound: boolean, name: string, other = false) {
    this.other = other; let g = carve(this.chain); if (other) { g = { skin: mirror(g.skin), under: g.under }; this.chain = new Chain(handRest().map(f => ({ p: f.p.clone().setX(-f.p.x), q: new Quaternion(f.q.x, -f.q.y, -f.q.z, f.q.w), s: 1 }))); } this.root.name = `emperor-${name}`; this.skin = mesh(g.skin, hide({ warp: this.chain, size: 0.45, white: 0.75, mask: wound ? p => this.gap(p).lessThan(0.5) : undefined, over: ({ c, rough, glow, p, w }) => {
      const nail = ramp(0.5, 1.2, p.y.mul(0.2).add(p.z.sub(15.2))).mul(ramp(-1, 1, p.y.add(1.6))); c.assign(mix(c, vec3(0.045, 0.04, 0.045), nail.mul(0.75))); if (!wound) return; const e = this.edge(p), wet = ramp(0.0, 0.42, e).mul(ramp(1.02, 0.96, e).max(0)), bare = this.bare as N; void w;
      c.assign(mix(c, vec3(0.09, 0.05, 0.06), wet.mul(ramp(0, 0.15, bare)))); rough.assign(mix(rough, float(0.2), wet.mul(ramp(0, 0.15, bare)))); const shut = (this.heal as N), ring = ramp(0.25, 0.75, e).mul(shut); c.assign(mix(c, vec3(0.4, 0.55, 0.62), ring)); rough.assign(mix(rough, float(0.12), ring)); glow.addAssign(vec3(0.16, 0.36, 0.45).mul(ring).mul(0.6)); } }), name, true); this.root.add(this.skin);
    if (wound) { this.under = mesh(g.under, this.flesh(), `${name}-bone`); this.under.visible = false; this.ice = this.crystals(name); this.ice.visible = false; this.root.add(this.under, this.ice); }
  }
  /** 1 in the middle of the wound, 0 at its farthest edge, with a torn line. */
  private edge(p: N): N { const q = vec2(p.x.div(4.9), p.z.add(0.4).div(5.8)), n = fog(p.xz.mul(0.055)).r.sub(0.5).mul(0.5).add(fog(p.xz.mul(0.21)).g.sub(0.5).mul(0.2)); return ramp(1.25, 0.1, length(q).add(n)).mul(ramp(0.6, 1.1, p.y)); }
  private gap(p: N): N { const e = this.edge(p); return e.greaterThan(mix(float(1.02), float(0.32), this.bare as N)).select(1, 0); }
  private flesh() {
    const m = new MeshStandardNodeMaterial(), P = varying(positionGeometry) as N, S0 = varying(attribute('aIs', 'vec2')) as N, k = S0.x, C = this.chain, n = fog(P.xz.mul(0.16).add(P.y.mul(0.1))), fine = fog(P.xy.mul(1.3).add(P.zz)), S = texture(pic('scar'), vec2(P.x.mul(1.3), P.z.mul(0.35)).div(1.7)), bone = ramp(0.5, 0.4, k), cord = ramp(0.45, 0, abs(k.sub(1))), wall = ramp(1.5, 1.6, k), beat = sin(told.time.mul(2.1)).mul(0.5).add(0.5);
    m.positionNode = Fn(() => { normalLocal.assign(normalize(normalGeometry)); return C.put(positionGeometry); })();
    // No blood: he is cold all through. Grey meat, yellow bone, and in the deepest of it the light he was made with.
    m.colorNode = mix(vec3(0.42, 0.37, 0.27), vec3(0.2, 0.15, 0.11), ramp(0.4, 0.7, n.r)).mul(S.b.mul(1.3).add(0.15)).mul(bone).add(mix(vec3(0.3, 0.29, 0.29), vec3(0.42, 0.44, 0.46), fine.r).mul(S.b.mul(1.5).add(0.1)).mul(cord)).add(mix(vec3(0.17, 0.085, 0.09), vec3(0.055, 0.03, 0.042), n.g).mul(S.b.mul(1.1).add(0.35)).mul(wall)); m.roughnessNode = mix(mix(float(0.55), float(0.3), cord), float(0.14), wall).add(fine.g.mul(0.12)); m.metalnessNode = float(0);
    const vein = ramp(0.013, 0.001, abs(fog(P.xz.add(n.xy.sub(0.5).mul(2.4)).mul(0.061).add(0.4)).g.sub(0.5))); m.emissiveNode = vec3(1.6, 1.25, 0.65).mul(vein).mul(wall).mul(beat.mul(0.45).add(0.35)).mul(this.bare as N).add(vec3(0.05, 0.12, 0.15).mul(wall).mul(0.35)); const q = normalize(varying(C.turn) as N); m.normalNode = normalize(transformNormalToView(normalize(spin2(q, normalize(varying(normalGeometry) as N).add(vec3(S.x.sub(0.5), 0, S.y.sub(0.5)).mul(0.9)))))); return calm(m);
  }
  /** Ice grows over it from the lips inward, blade by blade. */
  private crystals(name: string) {
    const s = new Soup({ aTip: 1 }); s.sheet(6, 5, (u, v, to) => { const t = u * 6.2832, r = (v < 0.7 ? 0.14 : 0.14 * (1 - (v - 0.7) / 0.3)) * (1 + 0.2 * Math.cos(t * 2)); to.set(Math.cos(t) * r, v * 1.0, Math.sin(t) * r); }, { aTip: (_u, v) => [v] }, false); const f = s.done(), g = new InstancedBufferGeometry(); for (const k of Object.keys(f.attributes)) g.setAttribute(k, f.getAttribute(k)); g.setIndex(f.index);
    const n = 760, A = new Float32Array(n * 4), D = new Float32Array(n * 4), r = dice(33); for (let i = 0; i < n; i++) { const t = r() * 6.2832, k = Math.sqrt(r()), x = Math.cos(t) * 4.6 * k, z = -0.4 + Math.sin(t) * 5.4 * k, lean = 0.5 + r() * 0.75; A.set([x, 0.55 + 1.0 * k + r() * 0.3, z, 1 - k + r() * 0.22], i * 4); D.set([-Math.cos(t + (r() - 0.5) * 1.6) * lean, 1, -Math.sin(t + (r() - 0.5) * 1.6) * lean, 0.6 + r() ** 2 * 2.3], i * 4); }
    g.setAttribute('aFoot', new InstancedBufferAttribute(A, 4)); g.setAttribute('aWay', new InstancedBufferAttribute(D, 4)); g.instanceCount = n; const m = new MeshStandardNodeMaterial(), F = attribute('aFoot', 'vec4') as N, W = attribute('aWay', 'vec4') as N, C = this.chain, T = varying(attribute('aTip', 'float')) as N, q = normalize(C.turn);
    m.positionNode = Fn(() => { const h = this.heal as N, grown = ramp(0, 0.34, h.mul(1.35).sub(F.w)), d = normalize(W.xyz), x = normalize(vec3(d.y, d.x.negate(), 0.001)), z = x.cross(d), o = positionGeometry, size = W.w.mul(grown), p = F.xyz.add(x.mul(o.x).add(z.mul(o.z)).mul(size.mul(0.9))).add(d.mul(o.y).mul(size)), nn = normalGeometry; normalLocal.assign(normalize(spin2(q, x.mul(nn.x).add(d.mul(nn.y)).add(z.mul(nn.z))))); return C.put(p); })(); g.setAttribute('aOn', new InstancedBufferAttribute(new Float32Array(n).fill(PALM), 1));
    m.colorNode = mix(vec3(0.012, 0.028, 0.04), vec3(0.32, 0.4, 0.48), T.pow(3)); m.emissiveNode = mix(vec3(0.02, 0.07, 0.09), vec3(0.16, 0.3, 0.35), T.pow(2)).mul(0.35); m.normalNode = normalize(cross(dFdx(positionView), dFdy(positionView))); m.roughnessNode = float(0.12); m.metalnessNode = float(0); const o = new Mesh(g, calm(m)); o.name = `emperor-${name}-ice`; o.frustumCulled = false; return o;
  }
  private M = new Quaternion(); private a = V(); private b = V();
  /** `turn`: how the whole hand lies; `curl` 0 open to 1 shut; `claw`: how far the last joints bend more than the first. */
  pose(at: Vector3, turn: Quaternion, curl: number, dt: number, spreadOut = 0, claw = 0.35) {
    const now = this.chain.now, rest = this.chain.rest, t = told.time.value; void dt; for (const i of [0, 1]) { now[i].q.copy(turn).multiply(rest[i].q); now[i].p.copy(rest[i].p).applyQuaternion(turn).add(at); }
    FINGERS.forEach((F, n) => { const o = tip(n), thumb = n === 4, live = Math.sin(t * 0.9 + n * 1.3) * 0.03; let q = this.M.copy(turn).multiply(rest[o].q); const p = this.a.copy(rest[o].p).applyQuaternion(turn).add(at); const axis = thumb ? this.b.set(0.55, this.other ? -0.25 : 0.25, this.other ? -0.2 : 0.2).normalize() : this.b.set(1, 0, 0); if (spreadOut) q.multiply(new Quaternion().setFromAxisAngle(UP, (thumb ? -0.4 : (n - 1.5) * 0.12) * spreadOut * (this.other ? -1 : 1))); now[o].p.copy(p);
      for (let j = 0; j < 3; j++) { const bend = (thumb ? [0.35, 0.5, 0.6] : [0.95, 1.25, 0.95])[j] * (j ? curl * (1 - claw) + claw * Math.sqrt(curl) : curl * (1 - claw * 0.5)) + live - (j === 0 ? 0.1 * (1 - curl) : 0); q = q.multiply(new Quaternion().setFromAxisAngle(axis, bend)); now[o + j].q.copy(q); p.add(V(0, 0, F.l[j]).applyQuaternion(q)); now[o + j + 1].p.copy(p); now[o + j + 1].q.copy(q); } }); this.chain.push();
    if (this.under) { this.under.visible = this.bare.value > 0.01 || this.heal.value > 0.01; this.ice!.visible = this.heal.value > 0.01; }
  }
  /** Where the arm joins it. */ get wrist() { return this.chain.now[0]; }
}
/** The other hand is this one in a glass. */
function mirror(g: BufferGeometry) { const h = g.clone(); for (const k of ['position', 'normal']) { const a = h.getAttribute(k); for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); } const ix = h.index!; for (let i = 0; i < ix.count; i += 3) { const b = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, b); } return h; }
const spin2 = (q: N, v: N): N => { const t = q.xyz.cross(v).mul(2); return v.add(t.mul(q.w)).add(q.xyz.cross(t)); };

/** The arm that carries the free hand: from the shoulder down through the ice and out again. The carved upper arm of the Dis level is not used, for it cannot bend. */
export class Arm {
  readonly chain: Chain; readonly mesh: Mesh; private n = 26; private ease = V(80, -6, 60);
  constructor() {
    const n = this.n, P = Array.from({ length: n }, (_, i) => V(0, 0, i / (n - 1) * 100)); this.chain = new Chain(along(P)); const s = new Soup({}); void UPPER;
    // Shoulder, biceps and triceps, elbow, the two bellies of the forearm, the bones and cords of the wrist.
    const R = [[0, 15, 15], [0.14, 14.5, 15.5], [0.3, 12, 13.5], [0.44, 9.4, 9.6], [0.5, 10, 9.4], [0.56, 9.8, 9.6], [0.68, 9.2, 8.6], [0.84, 6, 5.4], [0.95, 4.5, 3.7], [1, 4.3, 3.6]], at = (v: number, k: number) => { let i = 0; while (i < R.length - 2 && v > R[i + 1][0]) i++; return mixn(R[i][k], R[i + 1][k], sm((v - R[i][0]) / (R[i + 1][0] - R[i][0]))); };
    s.sheet(48, 120, (u, v, to) => { const t = u * 6.2832, c = Math.cos(t), e = Math.sin(t), cord = 0.3 * Math.max(0, ridge(c * 2.2 + 4, v * 3.2, e * 2.2)) + 0.22 * Math.max(0, ridge(c * 5, v * 9, e * 5)) + 0.14 * fbm(c * 6, v * 40, e * 6), belly = 1 + 0.1 * Math.sin(t * 3 + 1) * Math.sin(v * 9.4); to.set(c * (at(v, 1) * belly + cord), e * (at(v, 2) * belly + cord), v * 100); }, {}, true);
    const g = s.done(); this.chain.number(g); this.mesh = mesh(g, hide({ warp: this.chain, size: 0.8, white: 0.8 }), 'arm', true);
  }
  update(shoulder: Vector3, hand: Frame, dt: number, under: boolean) {
    const n = this.n, S = shoulder, W = hand.p, back = V(0, 0, -1).applyQuaternion(hand.q), L = S.distanceTo(W), l = Math.max(58, L * 0.54), mid = S.clone().lerp(W, 0.5), h = Math.sqrt(Math.max(0, l * l - L * L / 4)), pole = under ? V(0.8, -0.9, 0.25) : V(1, -0.35, 0.1), d = W.clone().sub(S).normalize(); pole.addScaledVector(d, -pole.dot(d)).normalize(); const E1 = mid.addScaledVector(pole, h); this.ease.lerp(E1, dt > 0 ? 1 - Math.exp(-dt * 9) : 1); const E = this.ease;
    // Two bones with a rounded elbow, and the last of the forearm goes in line with the hand.
    const P: Vector3[] = []; for (let i = 0; i < n; i++) { const v = i / (n - 1); let p: Vector3; if (v < 0.5) p = S.clone().lerp(E, v / 0.5); else p = E.clone().lerp(W, (v - 0.5) / 0.5); const k = Math.max(0, 1 - Math.abs(v - 0.5) / 0.12); if (k > 0) { const c = S.clone().lerp(W, 0.5).sub(E).normalize(); p.addScaledVector(c, k * k * 5); } const e = sm((v - 0.82) / 0.18); p.lerp(W.clone().addScaledVector(back, (1 - v) * W.distanceTo(E) * 2), e * 0.8); P.push(p); }
    const up = V(0, 1, 0).applyQuaternion(hand.q), F = along(P, 1, UP); F.forEach((f, i) => { const v = i / (n - 1), o = this.chain.now[i]; o.p.copy(f.p); o.q.copy(f.q); if (v > 0.6) o.q.slerp(facing(V(0, 0, 1).applyQuaternion(f.q), up), sm((v - 0.6) / 0.4)); }); this.chain.push();
  }
}
void Matrix4; void max; void abs; void sin; export type Free = { g: Emperor };
