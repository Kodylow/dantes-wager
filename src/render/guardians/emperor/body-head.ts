/** The heads: one turning piece, three jaws, six eyes that weep, and the three men in his teeth (34.37-67). Carved round (0, 84, 5), as the Dis level has them. */
import { BufferAttribute, Group, Matrix4, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Quaternion, Vector3, Vector4, type BufferGeometry } from 'three/webgpu';
import { K, type Emperor } from '../../../sim/guardians/emperor.ts';
import { E, type Face } from '../../../sim/guardians/emperor/plan.ts';
import type { Sim } from '../../../sim/sim.ts';
import { FACES } from '../../props/dis/lucifer.ts';
import { noise } from '../../props/dis/geo.ts';
import { calm, cl, dice, fog, grit, hide, mesh, mixn, near, pic, piece, ramp, sm, spin, told, tsl, UP, V, type N, type Warp } from './body-kit.ts';
import { Soup } from './body-soup.ts';
const { abs, atan, attribute, cameraPosition, cos, dot, float, Fn, length, max, mix, normalGeometry, normalize, normalLocal, positionGeometry, positionWorld, sin, smoothstep, texture, transformNormalToView, uniform, uniformArray, varying, vec2, vec3, vec4 } = tsl;

const NAMES: Face[] = ['red', 'pale', 'black'], HEAD = V(0, 84, 5), HINGE = V(0, -3, -8), turnY = (p: Vector3, a: number) => p.applyAxisAngle(UP, a);
/** From a face's own measures, where it looks along +Z, to the carving. */
const out = (i: number, p: Vector3, bare = false) => { const F = FACES[i]; turnY(p, F.yaw); return bare ? p : p.multiplyScalar(F.s).add(V(...F.at)); };
const inn = (i: number, p: Vector3) => { const F = FACES[i]; return turnY(p.sub(V(...F.at)).divideScalar(F.s), -F.yaw); };
/** The mouth is shut at -0.27 rad from the carving and torn wide at 0.3. */ const GAPE = [-0.27, 0.3];

/** What moves with a jaw: `aJaw` is which face, and how much of the jaw's turn it takes. */
class Jaws implements Warp {
  readonly angle = [new Vector4(), new Vector4(), new Vector4()]; private A = uniformArray(this.angle, 'vec4') as N; private C = uniformArray(FACES.map((_, i) => { const p = out(i, HINGE.clone()); return new Vector4(p.x, p.y, p.z, 0); }), 'vec4') as N; private X = uniformArray(FACES.map((_, i) => { const p = out(i, V(1, 0, 0), true); return new Vector4(p.x, p.y, p.z, 0); }), 'vec4') as N; turn: N; private i: N;
  constructor() { const j = attribute('aJaw', 'vec2') as N; this.i = j.x.add(0.5).toInt(); const a = this.A.element(this.i).x.mul(j.y).mul(0.5); this.turn = vec4(this.X.element(this.i).xyz.mul(sin(a)), cos(a)); }
  put(p: N): N { const C = this.C.element(this.i).xyz; return C.add(spin(this.turn, p.sub(C))); }
}
export class Heads {
  readonly root = new Group(); readonly ready: Promise<void>; readonly jaws = new Jaws(); readonly turned = new Quaternion();
  private gaze = uniform(V(0, 0, 200)) as N & { value: Vector3 }; private breath = uniformArray([new Vector4(), new Vector4(), new Vector4()], 'vec4') as N; private lit = [0, 0, 0]; private cut = uniform(0) as N & { value: number }; private scar = uniform(0) as N & { value: number }; private yaw = 0; private pitch = 0; private at = V().copy(HEAD); private bite = [0, 0, 0];
  private brow = new Group();
  constructor() {
    this.root.position.copy(HEAD); const j = this.jaws, skin = this.skin(), wet = this.wet(), eye = this.eyes(), men = this.men(), ledge = this.ledge(); this.brow.name = 'emperor-brow'; this.brow.add(mesh(ledge[0], ledge[1], 'ledge')); this.brow.visible = false; void j;
    this.ready = piece('head').then(async ([g]) => { this.root.add(mesh(jawed(g), skin, 'heads')); const z = front(g); this.root.add(mesh(mouths(z), wet, 'mouths'), mesh(eyeballs(z), eye, 'eyes')); const d = await piece('dead'); this.root.add(mesh(sinners(d[4]), men, 'sinners')); });
  }
  /** What rises with the brow and is walked on. */ get shelf() { return this.brow; }
  update(g: Emperor, sim: Sim, dt: number, lift: number) {
    const R = g.ride, P = g.mine(sim.player.p), step = R?.id === 'jaws' ? R.step : -1, wound = g.phase === 'wound' || step >= 11, t = told.time.value, want = V().copy(HEAD); let yaw = 0, pitch = 0, rate = 1.5;
    want.y += lift; want.y += Math.sin(t * 0.55) * 0.25 * (wound ? 0 : 1);
    if (step >= 0 && step < 11) { // He is brought to the mouth that Dante stands in: foot on the lower teeth, the lens before it.
      const i = step < 5 ? 1 : step < 10 ? 2 : 0, foot = i === 1 ? V(-11, 78, 9) : i === 2 ? V(12, 78, 8) : V(2, 73, 17), look = i === 1 ? -0.75 : i === 2 ? 0.95 : 0.25; yaw = look - FACES[i].yaw; pitch = 0; want.copy(foot).sub(turnY(out(i, V(0, -11.9, 8.6)), yaw)); want.y += Math.sin(t * 1.1) * 0.05; rate = 4;
      if (step === 4 || step === 5 || step === 6) { want.set(0, 84, 9); yaw = -0.4; }
    } else if (wound) { want.z -= 8; rate = 3; }
    else if (g.phase === 'mill' || g.phase === 'gales') { const f = g.faces[0], q = FACES[NAMES.indexOf(f)].yaw; yaw = g.beat === 'still' && g.phase === 'gales' ? -q * 0.72 : -q * 0.86; pitch = 0.1 - 0.16 * g.spread; rate = 1.1; }
    else { const d = V(g.gaze.x, g.gaze.y, g.gaze.z).sub(want); yaw = cl(Math.atan2(d.x, d.z), -0.75, 0.75); pitch = cl(Math.atan2(-d.y, Math.hypot(d.x, d.z)), -0.3, 0.55) * 0.75; if (g.phase === 'beast' || R?.id === 'lift') yaw = cl(yaw, -0.5, 0.2); rate = 1.6; }
    const k = dt > 0 ? near(dt, rate) : 1; this.yaw += (yaw - this.yaw) * k; this.pitch += (pitch - this.pitch) * k; this.at.lerp(want, dt > 0 ? near(dt, step >= 0 ? 5 : 3) : 1); this.root.position.copy(this.at); if (wound) this.root.position.y = want.y; this.turned.setFromAxisAngle(UP, this.yaw).multiply(new Quaternion().setFromAxisAngle(V(1, 0, 0), this.pitch)); this.root.quaternion.copy(this.turned);
    // Jaws. A bite shuts on the beat the rules call, and is dragged open again.
    const cue = g.carry?.id ?? '', snap = R && step >= 0 && R.go && /snap|again/.test(cue) ? 1 - sm((R.t - 0.16) / 0.5) : R && step >= 0 && !R.go && /snap|again/.test(cue) ? sm((R.wait - 0.75) / 0.25) * 0.5 : 0;
    NAMES.forEach((f, i) => { const mine = cue.includes({ red: 'judas', pale: 'cassius', black: 'brutus' }[f]); this.bite[i] += ((mine ? snap : 0) - this.bite[i]) * near(dt, 22); const o = g.jaw[f] * (1 - this.bite[i] * 0.92) + Math.sin(t * 17 + i) * 0.012 * g.wind; this.jaws.angle[i].x = mixn(GAPE[0], GAPE[1], cl(o, 0, 1.1)); const on = g.faces.includes(f) ? Math.max(g.wind, g.beat === 'opening' ? g.spread * 0.55 : 0) * (g.phase === 'gales' || g.phase === 'descent' || g.phase === 'wound' ? 1 : 0) : 0; this.lit[i] += (on - this.lit[i]) * near(dt, 5); (this.breath.array as Vector4[])[i].x = this.lit[i]; });
    this.gaze.value.set(P.x, P.y + 1.4, P.z).sub(this.root.position).applyQuaternion(this.turned.clone().invert()); if (g.phase === 'mill' || g.phase === 'gales') this.gaze.value.set(0, -40, 200);
    this.cut.value = wound ? 1 : 0; this.scar.value = g.light * (wound ? 1 : 0.35); this.brow.visible = wound; this.brow.position.set(E.brow.c.x, E.brow.c.y + g.heave, E.brow.c.z); if (step >= 11) this.brow.position.y = E.brow.c.y; void K;
  }

  // --- matter ----
  /** Is this place, in the carving, inside a mouth? 1 deep in. */
  private maw(p: N): N { let m: N = float(0); FACES.forEach((F, i) => { void i; const c = Math.cos(-F.yaw), s = Math.sin(-F.yaw), q = p.sub(vec3(...F.at)).div(F.s), l = vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s))), e = l.sub(vec3(0, -8.9, 9.5)).div(vec3(5.5, 4.9, 4.2)).length(); m = max(m, ramp(1.16, 0.96, e)); }); return m; }
  /** Where the tears have run for ever the skin is worn, and glazed. */
  private wept(p: N): N { let m: N = float(0); const n = fog(p.xy.mul(0.05)).r.sub(0.5).mul(2.6).add(fog(vec2(p.x.add(p.z).mul(0.9), p.y.mul(0.05))).g.sub(0.5).mul(2.4)); FACES.forEach(F => { const c = Math.cos(-F.yaw), s = Math.sin(-F.yaw), q = p.sub(vec3(...F.at)).div(F.s), x = q.x.mul(c).add(q.z.mul(s)), z = q.z.mul(c).sub(q.x.mul(s)); m = max(m, ramp(1.5, 0.5, abs(abs(x).sub(4.9).add(n))).mul(ramp(6.2, 4.6, q.y)).mul(ramp(-22, -8, q.y)).mul(ramp(5, 8, z))); }); return m; }
  private hueOf(p: N): N { const t = normalize(vec2(p.x, p.z.add(3))), front = ramp(0.35, 0.8, t.y), pale = ramp(0.1, -0.35, t.x).mul(front.oneMinus()); return vec3(front, pale, front.add(pale).oneMinus().max(0)); }
  private skin() {
    const blow = this.breath; return hide({ warp: this.jaws, baked: true, size: 0.7, mask: p => { const q = p.sub(vec3(0, 14, 16)), r = length(vec2(q.x, q.z.min(0))), n = fog(p.xz.mul(0.09)).r.sub(0.5).mul(2.4); return (this.cut as N).lessThan(0.5).or(q.y.add(n.mul(0.4)).lessThan(-0.35)).or(r.greaterThan(n.add(8.4))).or(abs(q.x).greaterThan(n.mul(1.6).add(8.4).sub(q.y.max(0).pow(1.35).mul(0.24)))); },
      hue: (p, w) => { const h = this.hueOf(p), big = fog(p.xz.add(p.y.mul(0.7)).mul(0.021)).r, stain = ramp(0.3, 0.62, grit(p, w, 0.045).r.mul(0.6).add(grit(p, w, 0.21).g.mul(0.4)).add(0.1).sub(p.y.mul(0.005))); return mix(vec3(0.075, 0.066, 0.066), vec3(0.05, 0.048, 0.055).mul(h.z).add(vec3(0.42, 0.37, 0.24).mul(h.y)).add(mix(vec3(0.2, 0.11, 0.095), vec3(0.3, 0.034, 0.024), stain).mul(h.x)), ramp(-36, -29, p.y)).mul(big.mul(0.5).add(0.7)); },
      over: ({ c, rough, glow, p }) => {
        const m = this.maw(p), h = this.hueOf(p), on = (blow.element(0) as N).x.mul(h.x).add((blow.element(1) as N).x.mul(h.y)), n = fog(p.xy.mul(0.13).add(told.time.mul(vec2(0, 0.35)))).r, flesh = mix(vec3(0.05, 0.012, 0.012), vec3(0.016, 0.012, 0.016), h.z).mul(fog(p.xz.mul(0.4)).g.mul(0.9).add(0.4));
        const wept = this.wept(p); c.assign(mix(c, c.mul(0.35).add(vec3(0.01, 0.02, 0.024)), wept)); rough.assign(mix(rough, float(0.13), wept)); c.assign(mix(c, flesh, m)); rough.assign(mix(rough, float(0.2), m)); glow.addAssign(mix(vec3(2.6, 0.32, 0.05), vec3(1.5, 1.15, 0.42), h.y).mul(m).mul(on).mul(n.mul(1.3).add(0.3))); c.mulAssign((blow.element(2) as N).x.mul(h.z).mul(0.85).oneMinus());
        // The older scar shows on his brow from afar, as a hair of light.
        const q = p.sub(vec3(0, 13, 18)), jag = fog(vec2(p.y.mul(0.031), 0.3)).r.sub(0.5).mul(6).add(fog(vec2(p.y.mul(0.17), p.x.mul(0.05))).g.sub(0.5).mul(1.6)).add(fog(p.xy.mul(0.7)).r.sub(0.5).mul(0.5)), line = abs(q.x.add(jag)), arm = abs(q.x.sub(q.y.mul(0.8)).add(jag.mul(0.8))).add(ramp(2, 6, abs(q.x))), crackle = ramp(0.16, 0.02, line).add(ramp(0.09, 0.01, arm).mul(0.7)).min(1).mul(ramp(9, 2, abs(q.y))).mul(ramp(-6, 0, q.z)); glow.addAssign(vec3(1.9, 1.5, 0.85).mul(crackle).mul(this.scar).mul(1.6)); c.mulAssign(crackle.mul(0.7).oneMinus());
      } });
  }
  /** Teeth, gums, tongue, spittle: all wet. `aKind`: 0 tooth, 1 gum, 2 tongue, 3 spittle, 4 blood, 5 a tear. */
  private wet() {
    const m = new MeshStandardNodeMaterial(), P = varying(positionGeometry) as N, K1 = varying(attribute('aKind', 'vec3')) as N, k = K1.x, f = K1.y, t = K1.z, n = fog(P.xz.mul(0.31).add(P.yy.mul(0.23))), fine = fog(P.xy.mul(1.7).add(P.zz.mul(0.9))), is = (a: number): N => smoothstep(0.5, 0.4, abs(k.sub(a))), S = pic('scar'), j = this.jaws; m.positionNode = Fn(() => { normalLocal.assign(normalize(spin(j.turn, normalGeometry))); return j.put(positionGeometry); })();
    const tooth = mix(mix(vec3(0.16, 0.105, 0.055), vec3(0.42, 0.36, 0.27), t), vec3(0.05, 0.02, 0.015), ramp(0.55, 0.8, n.r.add(fine.g.mul(0.25))).mul(0.8)).mul(texture(S, vec2(P.x.add(P.z), P.y.mul(0.25)).mul(0.9)).b.mul(0.45).add(0.75)), black = ramp(1.5, 1.9, f), red = ramp(0.5, 0.1, f), blood = ramp(0.45, 0.65, fine.r.mul(0.5).add(n.g.mul(0.5))).mul(red), gum = mix(vec3(0.042, 0.014, 0.015), vec3(0.018, 0.014, 0.018), black).mul(fine.r.mul(0.8).add(0.5)), tongue = mix(vec3(0.07, 0.024, 0.023), vec3(0.025, 0.02, 0.024), black).mul(fine.g.mul(0.9).add(0.4)), ice = mix(vec3(0.05, 0.075, 0.085), vec3(0.4, 0.5, 0.55), ramp(0.45, 0.8, n.r.mul(0.6).add(fine.g.mul(0.5))));
    let c: N = tooth.mul(is(0)).add(gum.mul(is(1))).add(tongue.mul(is(2))).add(ice.mul(is(3).add(is(5)))).add(vec3(0.035, 0.0025, 0.002).mul(is(4))); c = mix(c, vec3(0.1, 0.006, 0.004), blood.mul(max(is(0), is(2))).mul(0.85)); const on = (this.breath.element(f.add(0.5).toInt()) as N).x, hue = mix(vec3(1.6, 1.2, 0.45), vec3(2.4, 0.26, 0.04), red).mul(black.oneMinus());
    // What runs is running: a brightness that goes down it.
    const run = fog(vec2(P.x.add(P.z).mul(0.7), P.y.mul(0.22).add(told.time.mul(0.16)))).r, wetness = is(3).add(is(5)); m.colorNode = c; m.roughnessNode = mix(mix(float(0.34), float(0.38), is(1)), float(0.06), wetness.max(is(4))).add(fine.b.mul(0.12)); m.metalnessNode = float(0);
    m.emissiveNode = hue.mul(on).mul(ramp(1.2, 0, abs(k.sub(0.5))).mul(0.4).add(0.06)).add(vec3(0.05, 0.085, 0.1).mul(wetness).mul(run.pow(4).mul(3).add(0.05))); m.normalNode = normalize(transformNormalToView(normalize(normalLocal.add(vec3(fine.r.sub(0.5), fine.g.sub(0.5), fine.b.sub(0.5)).mul(0.5))))); return calm(m);
  }
  private eyes() {
    const m = new MeshStandardNodeMaterial(), P = varying(positionGeometry) as N, C = varying(attribute('aEye', 'vec4')) as N, D = varying(attribute('aFace', 'vec4')) as N, d = normalize(P.sub(C.xyz)), ball = C.w, look0 = normalize((this.gaze as N).sub(C.xyz)), ahead = D.xyz, a = dot(look0, ahead), look = normalize(mix(ahead, look0, ramp(-0.4, 0.75, a).mul(0.9)).add(ahead.mul(ramp(0.8, 0.2, a)))), k = dot(d, look), n = fog(vec2(d.x.mul(1.3).add(d.z), d.y.mul(1.3))), ang = fog(vec2(atan(d.x.sub(look.x), d.y.sub(look.y)).mul(2.7), 0.4)).r, iris = ramp(0.875, 0.9, k), hole = ramp(0.955, 0.972, k), depth = ramp(0.88, 0.95, k), i = D.w, red = ramp(0.5, 0.1, i), black = ramp(1.5, 1.9, i), hue = mix(mix(vec3(1.5, 1.15, 0.4), vec3(2.5, 0.3, 0.05), red), vec3(0.34, 0.42, 0.62), black);
    const vein = ramp(0.03, 0.0, abs(n.r.sub(0.5))).add(ramp(0.02, 0, abs(fog(P.xy.mul(0.31)).g.sub(0.5)))).mul(ramp(0.9, 0.5, k)), skin = mix(mix(vec3(0.17, 0.145, 0.1), vec3(0.11, 0.025, 0.02), red), vec3(0.028, 0.026, 0.03), black).mul(texture(pic('scar'), P.xy.div(1.9)).b.mul(1.1).add(0.15)); m.colorNode = mix(skin, mix(mix(vec3(0.15, 0.145, 0.13), vec3(0.09, 0.012, 0.01), vein.mul(0.8).add(ramp(0.75, 0.2, k).mul(0.7)).min(1)), vec3(0.004), hole.max(iris.mul(0.75))), ball); m.emissiveNode = hue.mul(iris).mul(hole.oneMinus()).mul(ang.sub(0.22).max(0).mul(1.7).add(0.08)).mul(depth.mul(0.9).add(0.1)).mul(ball).mul(0.8); m.roughnessNode = mix(float(0.55), float(0.05), ball); m.metalnessNode = float(0); return calm(m);
  }
  /** Three who are chewed. Judas's back is "stripped of all the skin" (34.60). */
  private men() {
    const m = new MeshStandardNodeMaterial(), P = varying(positionGeometry) as N, S0 = attribute('aBody', 'vec4') as N, S = varying(S0) as N, j = this.jaws; const swing = Fn(() => { const f = S0.x, h = S0.y, a = told.time.mul(mix(float(1.4), float(3.1), ramp(1.4, 1.8, f))).add(f.mul(2)); return vec3(sin(a.add(h.mul(2.6))).mul(h).mul(0.5), sin(a.mul(0.63).add(h.mul(3))).mul(h).mul(0.18), cos(a.mul(0.8).add(h.mul(2))).mul(h).mul(0.4)); })();
    m.positionNode = Fn(() => { normalLocal.assign(normalize(spin(j.turn, normalGeometry))); return j.put(positionGeometry).add(swing); })(); const n = fog(P.xy.mul(0.27).add(P.zz.mul(0.2))), fine = fog(P.xy.mul(1.9).add(P.zz)), judas = ramp(0.5, 0.2, S.x), rake = ramp(0.35, 0.1, abs(sin(S.z.mul(19).add(n.r.mul(5)))).mul(fine.r.add(0.4))).mul(ramp(0.85, 1.1, S.y)).mul(ramp(0, -0.05, S.w)).mul(judas), flesh = mix(vec3(0.2, 0.19, 0.175), vec3(0.32, 0.29, 0.255), n.r).mul(fine.g.mul(0.5).add(0.6));
    m.colorNode = mix(mix(flesh, vec3(0.13, 0.03, 0.025), ramp(0.4, 0.75, n.g.add(judas.mul(0.25)))), vec3(0.17, 0.006, 0.005), rake); m.roughnessNode = mix(float(0.42), float(0.16), rake); m.metalnessNode = float(0); return calm(m);
  }
  /** The scar: a place broken out of his brow, floored with old ice, and light in the cracks. Its middle is the origin, its floor y 0. */
  private ledge(): [BufferGeometry, MeshStandardNodeMaterial] {
    const s = new Soup({ aGlow: 2 }), n3 = noise, R = (a: number) => 7.6 + 0.9 * n3(Math.cos(a) * 1.7, 3, Math.sin(a) * 1.7) + 0.4 * n3(Math.cos(a) * 5, 1, Math.sin(a) * 5); s.sheet(96, 20, (u, v, to) => { const a = u * Math.PI * 2, r = R(a) * v, x = Math.cos(a) * r, z = Math.sin(a) * r; to.set(x, 0.05 * n3(x * 0.8, 1, z * 0.8) - 0.06 - 0.25 * Math.max(0, v - 0.93) * 14 * 0.4, z); }, { aGlow: (_u, v) => [v, 0] }, true);
    s.sheet(96, 12, (u, v, to) => { const a = u * Math.PI * 2, r = R(a) * (1 + 0.05 * Math.sin(v * 7)) - 5.4 * v ** 1.6 + 0.5 * n3(Math.cos(a) * 4, v * 4, Math.sin(a) * 4) * v; to.set(Math.cos(a) * r, -0.15 - v * 7, Math.sin(a) * r - v * 3); }, { aGlow: (_u, v) => [1, v] }, false);
    // The back of the wound goes up to the crown.
    s.sheet(72, 26, (u, v, to) => { const a = Math.PI + 0.1 + u * (Math.PI - 0.2) + (u - 0.5) * 0.9, k = 7.4 + 1.6 * v + 0.9 * n3(u * 9, v * 5, 2) + 0.7 * Math.abs(n3(u * 17, v * 9, 5)); to.set(Math.cos(a) * k, -0.4 + v * (12.6 + 1.6 * n3(u * 6, 0, 8)) * (1 - 0.72 * Math.abs(u * 2 - 1) ** 2.4), Math.sin(a) * k * 0.9 - v * 1.2); }, { aGlow: (u, v) => [1.2 + Math.abs(u - 0.5), v] }, true);
    const m = new MeshStandardNodeMaterial(), P = varying(positionGeometry) as N, G = varying(attribute('aGlow', 'vec2')) as N, I = pic('ice'), S = pic('scar'), n0 = normalize(varying(normalGeometry)) as N, up = n0.y, light = this.scar as N;
    const vein = Fn(() => { const q = P.xz.add(P.yy.mul(vec2(0.9, 0.35))).toVar(), w = vec2(fog(q.mul(0.08)).r, fog(q.mul(0.07).add(0.3)).g).sub(0.5).mul(3.5), a = abs(fog(q.add(w).mul(0.055)).r.sub(0.5)), b = abs(fog(q.add(w).mul(0.13).add(0.2)).g.sub(0.5)), jag = fog(q.mul(0.61)).rg.sub(0.5).mul(0.55), trunk = abs(P.x.add(w.x.mul(0.7)).add(jag.x)).mul(0.055); return ramp(0.012, 0.001, trunk).add(ramp(0.009, 0.001, a.add(jag.y.mul(0.02)).abs()).mul(ramp(0.2, 0.03, trunk))).add(ramp(0.005, 0.001, b).mul(ramp(0.12, 0.02, trunk)).mul(0.5)).mul(ramp(1.15, 0.3, G.x.min(1)).mul(0.6).add(0.5)); })().toVar();
    const t = texture(I, P.xz.div(4.1).add(P.yy.div(6))), rock = texture(S, vec2(P.x.add(P.z), P.y).div(3.1)), snow = ramp(0.55, 0.85, up.add(fog(P.xz.mul(0.31)).g.sub(0.5).mul(0.7))).mul(ramp(0.25, 0.75, G.x)); m.colorNode = mix(mix(mix(vec3(0.015, 0.04, 0.05), vec3(0.11, 0.1, 0.1), ramp(0.6, 0.1, up)), vec3(0.24, 0.36, 0.42), t.g.pow(2).mul(0.7)).mul(rock.b.mul(0.9).add(0.4)), vec3(0.6, 0.68, 0.75), snow.mul(vein.mul(2).oneMinus().clamp(0, 1)));
    const beat = sin(told.time.mul(1.7)).mul(0.12).add(1), deep = ramp(0.9, 0, G.x.min(1)); m.emissiveNode = vec3(2.9, 2.2, 1.15).mul(vein).mul(light).mul(1.5).mul(beat).add(vec3(0.42, 0.33, 0.18).mul(light.mul(light)).mul(deep.mul(0.8).add(ramp(1, 0, G.y).mul(ramp(1.1, 1.3, G.x)).mul(0.7))).mul(t.r.mul(0.8).add(0.5)).mul(beat)); m.roughnessNode = mix(float(0.18), float(0.85), snow); m.metalnessNode = float(0); m.normalNode = normalize(transformNormalToView(normalize(normalLocal.add(vec3(rock.x.sub(0.5), rock.y.sub(0.5), rock.x.sub(0.5)).mul(0.8))))); return [s.done(), calm(m)];
  }
}

/** Gives the carved head its jaws: everything below the line of the lips goes with them, less and less toward the neck and the next face. */
function jawed(g: BufferGeometry) {
  const p = g.getAttribute('position'), J = new Float32Array(p.count * 2), v = V(); for (let n = 0; n < p.count; n++) { v.fromBufferAttribute(p, n); const a = Math.atan2(v.x, v.z + 1); let i = 0, best = 9; FACES.forEach((F, k) => { const d = Math.abs(Math.atan2(Math.sin(a - F.yaw), Math.cos(a - F.yaw))); if (d < best) { best = d; i = k; } }); inn(i, v); J[n * 2] = i; J[n * 2 + 1] = sm((-8.2 - v.y - Math.abs(v.x) * 0.1) / 2.8) * sm((v.z + 1) / 7) * sm((1.0 - best) / 0.3) * sm((v.y + 30) / 6); }
  g.setAttribute('aJaw', new BufferAttribute(J, 2)); return g;
}
/** How far forward his face is, by x and y on it. */
function front(g: BufferGeometry) {
  const W = 26, H = 52, Z = new Float32Array((W + 1) * (H + 1)).fill(-9), p = g.getAttribute('position'), v = V(); for (let n = 0; n < p.count; n++) { v.fromBufferAttribute(p, n); if (v.z < 2) continue; inn(0, v); const i = Math.round(v.x + 13), j = Math.round(26 - v.y); if (i >= 0 && i <= W && j >= 0 && j <= H) Z[j * (W + 1) + i] = Math.max(Z[j * (W + 1) + i], v.z); }
  // Where the carving has no point in a square, its neighbours speak for it.
  for (let k = 0; k < 6; k++) { const O = Z.slice(); for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) if (O[j * (W + 1) + i] < -8) { let s = 0, c = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if (x < 0 || x > W || y < 0 || y > H) continue; const q = O[y * (W + 1) + x]; if (q > -8) { s += q; c++; } } if (c) Z[j * (W + 1) + i] = s / c; } }
  return (x: number, y: number) => { x = cl(x + 13, 0, W - 0.01); y = cl(26 - y, 0, H - 0.01); const i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, q = (a: number, b: number) => Z[b * (W + 1) + a]; return mixn(mixn(q(i, j), q(i + 1, j), f), mixn(q(i, j + 1), q(i + 1, j + 1), f), k); };
}
function mouths(z: (x: number, y: number) => number) {
  const s = new Soup({ aJaw: 2, aKind: 3 }); FACES.forEach((_, i) => {
    const r = dice(91 + i * 7), put = (f: (u: number, v: number, to: Vector3) => void) => (u: number, v: number, to: Vector3) => { f(u, v, to); out(i, to); }, arc = (f: number) => V(4.75 * Math.sin(f), 0, 6.4 + 5.1 * Math.cos(f)), rim = (x: number, low: boolean) => low ? -13 + 0.085 * x * x : -4.75 - 0.085 * x * x;
    for (const low of [false, true]) { const w = low ? 1 : 0, d = low ? 1 : -1, N = low ? 13 : 14;
      s.tube((v, to) => { const f = (v - 0.5) * 2.9, a = arc(f); to.set(a.x, rim(a.x, low) - d * 0.05, a.z); out(i, to); }, (v, a) => 0.6 * (1 + 0.07 * Math.sin(v * N * 6.28 * 0.98) + 0.32 * noise(v * 21, a * 1.3, i + w * 4) + 0.12 * noise(v * 60, a * 2, i)), 9, 60, { aJaw: [i, w], aKind: [1, i, 0] });
      for (let n = 0; n < N; n++) { const f = ((n + 0.5) / N - 0.5) * 2.75 + (r() - 0.5) * 0.05, a = arc(f), side = Math.abs(f), eye = side > 0.45 && side < 0.72, h = (eye ? 2.5 : side > 0.8 ? 1.35 : 1.75) * (0.8 + r() * 0.35), wide = (side > 0.8 ? 0.62 : 0.5) * (0.85 + r() * 0.2), broken = r() < 0.17, tall = broken ? h * (0.35 + r() * 0.3) : h, lean = (r() - 0.5) * 0.35, in_ = (r() - 0.5) * 0.3, y0 = rim(a.x, low) + d * 0.45, tx = Math.cos(f), tz = -Math.sin(f) * 0.95; if (r() < 0.05) continue;
        s.sheet(10, 7, put((u, v, to) => { const q = u * Math.PI * 2, c = Math.cos(q), e = Math.sin(q), sq = 1 / (Math.abs(c) ** 3.2 + Math.abs(e) ** 3.2) ** (1 / 3.2), k = Math.min(1, v / 0.86), top = v > 0.86 ? 1 - (v - 0.86) / 0.14 : 1, taper = (eye ? 1 - 0.72 * k ** 1.3 : side > 0.8 ? 1 - 0.12 * k : 1 - 0.3 * k * k) * Math.sqrt(top) * (1 + 0.1 * Math.sin(k * 9 + n)), y = k * tall + (broken && v > 0.8 ? 0.25 * noise(c * 2 + n, e * 2, 1) : side > 0.8 && v > 0.8 ? -0.16 * Math.abs(Math.sin(q * 2)) : 0), lx = c * sq * wide * taper + lean * y, lz = e * sq * (side > 0.8 ? 0.6 : 0.42) * taper + in_ * y; to.set(a.x + tx * lx - tz * lz, y0 + d * y, a.z + tz * lx + tx * lz); }), { aJaw: [i, w], aKind: (_u, v) => [0, i, cl(v * 1.2)] }, !low); } }
    // The tongue lies in the jaw, thick as a road.
    s.sheet(16, 22, put((u, v, to) => { const q = u * Math.PI * 2, half = 2.9 * (1 - 0.35 * v ** 3) * Math.sqrt(Math.max(0, 1 - Math.max(0, v - 0.86) ** 2 * 51)), x = Math.cos(q) * half, up = Math.sin(q); to.set(x + 0.4 * Math.sin(v * 4 + i), -12.2 + 0.9 * Math.sin(v * 2.6 + 0.5) + up * (up > 0 ? 0.75 - 0.5 * Math.exp(-x * x * 3) : 0.6) + 0.12 * noise(x * 2.4, v * 16, i), 2.6 + v * 8.2); }), { aJaw: [i, 1], aKind: (_u, v) => [2, i, v] }, false);
    // Spittle from tooth to tooth, and what runs down his chin (34.54).
    for (let n = 0; n < 9; n++) { const f = (r() - 0.5) * 2.2, a = arc(f), b = arc(f + (r() - 0.5) * 0.3), k = 0.016 + r() ** 2 * 0.05, sway = (r() - 0.5) * 0.7; s.tube((v, to) => { to.set(mixn(a.x, b.x, v) + Math.sin(v * Math.PI) * sway + 0.05 * Math.sin(v * 17 + n), mixn(rim(a.x, false) - 0.6, rim(b.x, true) + 0.6, v), mixn(a.z, b.z, v) + Math.sin(v * Math.PI) * (0.35 + sway * 0.6)); out(i, to); }, v => k * (0.4 + 2.6 * (v - 0.5) ** 2 * 4 * 0.6) + 0.05 * Math.exp(-((v - 0.72) ** 2) * 300), 5, 14, { aJaw: (_u, v) => [i, v], aKind: [3, i, 0] }); }
    for (let n = 0; n < 13; n++) { const x0 = (r() - 0.5) * 8, l = 2.5 + r() ** 2 * 12, k = 0.045 + r() ** 2 * 0.13, blood = i === 0 || r() < 0.35, w = r() * 9; s.tube((v, to) => { const y = rim(x0, true) - 0.3 - v * l, x = x0 + Math.sin(v * 5 + w) * 0.35 * v; to.set(x, y, z(x, y) + 0.12 + (v < 0.1 ? (0.1 - v) * 3 : 0)); out(i, to); }, (v, a) => k * (1 - v * 0.55) * (1 + 0.5 * Math.exp(-((v - 0.93) ** 2) * 200)) * (0.6 + 0.4 * Math.abs(Math.cos(a))), 6, 18, { aJaw: [i, 1], aKind: [blood ? 4 : 3, i, 0] }); }
    // "With six eyes did he weep, and down three chins trickled the tear-drops" (34.53-54).
    for (const e of [-1, 1]) for (let n = 0; n < 7; n++) { const x0 = e * (3.5 + n * 0.42 + r() * 0.2), l = 3 + r() ** 1.5 * 13, k = 0.035 + r() ** 2 * 0.1, w = r() * 9; s.tube((v, to) => { const y = 5.5 - v * l, x = x0 + e * v * 0.5 + Math.sin(v * 6 + w) * 0.3; to.set(x, y, z(x, y) + 0.1); out(i, to); }, (v, a) => k * (0.7 + 0.6 * Math.sin(v * 13 + w) ** 2) * (1 - 0.4 * v) * (0.55 + 0.45 * Math.abs(Math.sin(a))), 6, 24, { aJaw: (_u, v) => [i, sm((v * l - 13.5) / 3)], aKind: [5, i, 0] }); }
  }); return s.done();
}
function eyeballs(z: (x: number, y: number) => number) {
  const s = new Soup({ aEye: 4, aFace: 4 }); FACES.forEach((_, i) => { const f = out(i, V(0, 0, 1), true).normalize(); for (const e of [-1, 1]) {
    const C = V(e * 4.75, 6.6, z(e * 4.75, 6.6) - 1.1), c = out(i, C.clone()), say = (ball: number) => ({ aEye: [c.x, c.y, c.z, ball], aFace: [f.x, f.y, f.z, i] });
    s.sheet(28, 18, (u, v, to) => { const a = u * Math.PI * 2, b = v * Math.PI * 0.62; to.set(Math.sin(b) * Math.cos(a) * 1.7, Math.sin(b) * Math.sin(a) * 1.7, Math.cos(b) * 1.7).add(C); out(i, to); }, say(1), false);
    // Lids: the upper hangs, the lower has dropped with weeping.
    for (const low of [false, true]) s.sheet(24, 7, (u, v, to) => { const a = (u - 0.5) * 2.7, open = low ? -0.5 : 0.24, b = (open + (low ? -1 : 1) * (v * 1.05)) * Math.cos(a * 0.55) - 0.06 * a * e, k = 1.76 + 0.1 * Math.sin(Math.min(1, v * 3) * Math.PI) * (v < 0.34 ? 1 : 0) + v * 0.1 + 0.1 * noise(a * 3, v * 5, i * 3 + e) * Math.min(1, v * 4); to.set(Math.sin(a) * Math.cos(b) * k * 1.12, Math.sin(b) * k, Math.cos(a) * Math.cos(b) * k).add(C); out(i, to); }, say(0), !low);
  } }); return s.done();
}
function sinners(g: BufferGeometry) {
  const s = new Soup({ aJaw: 2, aBody: 4 }), size = 3.5; g.computeBoundingBox(); const y0 = g.boundingBox!.min.y; FACES.forEach((_, i) => {
    // Judas has his head inside "and plies his legs without"; Cassius and Brutus hang by the legs.
    const way = i === 0 ? V(0.12, 0.42, -0.9) : V(i === 1 ? 0.12 : -0.1, -0.96, 0.26), at = i === 0 ? V(0.4, -11.2, 14.2) : V(i === 1 ? -0.7 : 0.8, -8.6, 11.4), q = new Quaternion().setFromUnitVectors(UP, way.normalize()), roll = new Quaternion().setFromAxisAngle(UP, i === 0 ? Math.PI : i * 0.9), M = new Matrix4();
    void M; s.add(g, (p, normal) => { if (!normal) { p.y -= y0; p.multiplyScalar(size); } p.applyQuaternion(roll).applyQuaternion(q); if (!normal) p.add(at); out(i, p, normal); }, { aJaw: [i, 0.55], aBody: (_u, _v, p) => [i, i === 0 ? Math.max(0, 1.1 - (p.y - y0)) * 1.6 : Math.max(0, p.y - y0 - 0.35) * 1.3, p.x, p.z] });
  }); return s.done();
}
void MeshBasicNodeMaterial; void cameraPosition; void positionWorld;
