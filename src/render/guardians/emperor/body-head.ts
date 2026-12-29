/** The heads: one turning piece, three jaws, six eyes that weep, and the three men in his teeth (34.37-67). Carved round (0, 84, 5), as the Dis level has them. */
import { Group, MeshStandardNodeMaterial, Quaternion, Vector3, Vector4, type BufferGeometry, type Mesh } from 'three/webgpu';
import { K, RIDES, type Emperor } from '../../../sim/guardians/emperor.ts';
import { E } from '../../../sim/guardians/emperor/plan.ts';
import type { Sim } from '../../../sim/sim.ts';
import { FACES } from '../../props/dis/carved.ts';
import { noise } from '../../props/dis/geo.ts';
import { breathing, flesh, mouths, sinners, wet } from './body-mouth.ts';
import { front, GAPE, HEAD, jawed, Jaws, NAMES, out, turnY } from './body-face.ts';
import { crown, maned, shaped } from './body-skull.ts';
import { calm, cl, fog, grit, hide, mesh, mixn, near, pic, piece, ramp, sm, told, tsl, UP, V, type N } from './body-kit.ts';
import { Soup } from './body-soup.ts';
const { abs, atan, attribute, dot, float, Fn, length, max, min, mix, normalGeometry, normalize, normalLocal, positionGeometry, sin, texture, transformNormalToView, uniform, uniformArray, varying, vec2, vec3 } = tsl;

const bell = (x: number) => Math.exp(-x * x);
export class Heads {
  readonly root = new Group(); readonly ready: Promise<void>; readonly jaws = new Jaws(); readonly turned = new Quaternion();
  private gaze = uniform(V(0, 0, 200)) as N & { value: Vector3 }; private breath = uniformArray([new Vector4(), new Vector4(), new Vector4()], 'vec4') as N; private lit = [0, 0, 0]; private cut = uniform(0) as N & { value: number }; private scar = uniform(0) as N & { value: number }; private yaw = 0; private pitch = 0; private at = V().copy(HEAD); private bite = [0, 0, 0]; /** Seconds since he first looked at Dante; the light that was his shows once. */ private seen = -1; private shut: Mesh = this.seal();
  private brow = new Group(); private gust: Mesh;
  constructor() {
    this.root.position.copy(HEAD); const j = this.jaws, skin = this.skin(), teeth = wet(j, this.breath), eye = this.eyes(), men = flesh(j), ledge = this.ledge(), gust = breathing(j, this.breath); this.brow.name = 'emperor-brow'; this.brow.add(mesh(ledge[0], ledge[1], 'ledge')); this.brow.visible = false; this.gust = mesh(gust[0], gust[1], 'breath'); this.gust.renderOrder = 3; this.gust.visible = false; this.root.add(this.gust);
    this.ready = piece('head').then(([g]) => { shaped(g); const z = front(g); this.root.add(mesh(maned(jawed(g), z), skin, 'heads'), crown(g, this.scar), mesh(mouths(z), teeth, 'mouths'), mesh(eyeballs(z), eye, 'eyes'), mesh(sinners(), men, 'sinners'), this.shut); });
  }
  /** What rises with the brow and is walked on. */ get shelf() { return this.brow; }
  update(g: Emperor, sim: Sim, dt: number, lift: number) {
    const R = g.ride, P = g.mine(sim.player.p), step = R?.id === 'jaws' ? R.step : -1, wound = g.phase === 'wound' || step >= 11, open = g.phase === 'wound' || step >= 14, t = told.time.value, want = V().copy(HEAD); let yaw = 0, pitch = 0, rate = 1.5;
    want.y += lift; want.y += Math.sin(t * 0.55) * 0.25 * (wound ? 0 : 1);
    if (step >= 0 && step < 11) { // He is brought to the mouth that Dante stands in: foot on the lower teeth, the lens before it.
      const i = step < 5 ? 1 : step < 10 ? 2 : 0, foot = i === 1 ? V(-11, 78, 9) : i === 2 ? V(12, 78, 8) : V(2, 73, 17), look = i === 1 ? -0.75 : i === 2 ? 0.95 : 0.25; yaw = look - FACES[i].yaw; pitch = 0; want.copy(foot).sub(turnY(out(i, V(0, -11.9, 8.6)), yaw)); want.y += Math.sin(t * 1.1) * 0.05; rate = 4;
      if (step === 4 || step === 5 || step === 6) { want.set(0, 84, 9); yaw = -0.4; }
    } else if (wound) { want.z -= 8; rate = 3; }
    else if (g.phase === 'mill' || g.phase === 'gales') { const f = g.faces[0], q = FACES[NAMES.indexOf(f)].yaw; yaw = g.beat === 'still' && g.phase === 'gales' ? -q * 0.72 : -q * 0.86; pitch = 0.1 - 0.16 * g.spread; rate = 1.1; }
    else { const d = V(g.gaze.x, g.gaze.y, g.gaze.z).sub(want); yaw = cl(Math.atan2(d.x, d.z), -0.75, 0.75); pitch = cl(Math.atan2(-d.y, Math.hypot(d.x, d.z)), -0.3, 0.55) * 0.75; if (g.phase === 'beast' || R?.id === 'lift') yaw = cl(yaw, -0.5, 0.2); rate = 1.6; }
    const k = dt > 0 ? near(dt, rate) : 1; this.yaw += (yaw - this.yaw) * k; this.pitch += (pitch - this.pitch) * k; this.at.lerp(want, dt > 0 ? near(dt, step >= 0 ? 5 : 3) : 1); this.root.position.copy(this.at); if (wound) this.root.position.y = want.y; this.turned.setFromAxisAngle(UP, this.yaw).multiply(new Quaternion().setFromAxisAngle(V(1, 0, 0), this.pitch)); this.root.quaternion.copy(this.turned);
    // Jaws. A bite shuts on the beat the rules call, and is dragged open again.
    const cue = g.carry?.id ?? '', snap = R && step >= 0 && R.go && /snap|again/.test(cue) ? 1 - sm((R.t - 0.16) / 0.5) : R && step >= 0 && !R.go && /snap|again/.test(cue) ? /* the teeth meet on the tick that the sim bites */ cl((R.wait - (RIDES[R.id][R.step].fuse ?? 9) + 0.19) / 0.15, 0, 1) ** 2 : 0;
    NAMES.forEach((f, i) => { const mine = cue.includes({ red: 'judas', pale: 'cassius', black: 'brutus' }[f]); this.bite[i] += ((mine ? snap : 0) - this.bite[i]) * near(dt, snap > this.bite[i] ? 60 : 22); const o = g.jaw[f] * (1 - this.bite[i] * 0.92) + Math.sin(t * 17 + i) * 0.012 * g.wind; this.jaws.angle[i].x = mixn(GAPE[0], GAPE[1], cl(o, 0, 1.1)); const on = g.faces.includes(f) ? Math.max(g.wind, g.beat === 'opening' ? g.spread * 0.55 : 0) * (g.phase === 'gales' || g.phase === 'descent' || g.phase === 'wound' ? 1 : 0) : 0; this.lit[i] += (on - this.lit[i]) * near(dt, 5); (this.breath.array as Vector4[])[i].x = this.lit[i]; });
    this.gust.visible = this.lit.some(x => x > 0.03); this.gaze.value.set(P.x, P.y + 1.4, P.z).sub(this.root.position).applyQuaternion(this.turned.clone().invert()); if (g.phase === 'mill' || g.phase === 'gales') this.gaze.value.set(0, -40, 200);
    if (g.phase === 'eyes' && this.seen < 9) this.seen = Math.max(0, this.seen) + dt; const f = this.seen, flare = f > 0.9 ? sm((f - 0.9) / 0.18) * Math.exp(-Math.max(0, f - 1.15) * 1.5) * 1.15 : 0; /* Sealed until he is beaten to it; then it breaks open under Dante's feet. */ this.cut.value = g.phase === 'wound' ? 1 : open ? Math.min(1, this.cut.value + dt * 1.7) : 0; this.scar.value += ((open ? g.light * this.cut.value : flare > 0.01 ? flare : 0) - this.scar.value) * near(dt, 14); this.brow.visible = open; this.shut.visible = !open; this.brow.position.set(E.brow.c.x, E.brow.c.y + g.heave, E.brow.c.z); if (step >= 11) this.brow.position.y = E.brow.c.y; void K;
  }

  // --- matter ----
  /** Is this place, in the carving, inside a mouth? 1 deep in. */
  private maw(p: N): N { let m: N = float(0); FACES.forEach((F, i) => { void i; const c = Math.cos(-F.yaw), s = Math.sin(-F.yaw), q = p.sub(vec3(...F.at)).div(F.s), l = vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s))), e = l.sub(vec3(0, -8.9, 9.5)).div(vec3(5.5, 4.9, 4.2)).length(); m = max(m, ramp(1.16, 0.96, e)); }); return m; }
  /** Where the tears have run for ever the skin is worn, and glazed. */
  private wept(p: N): N { let m: N = float(0); const n = fog(p.xy.mul(0.05)).r.sub(0.5).mul(2.6).add(fog(vec2(p.x.add(p.z).mul(0.9), p.y.mul(0.05))).g.sub(0.5).mul(2.4)); FACES.forEach(F => { const c = Math.cos(-F.yaw), s = Math.sin(-F.yaw), q = p.sub(vec3(...F.at)).div(F.s), x = q.x.mul(c).add(q.z.mul(s)), z = q.z.mul(c).sub(q.x.mul(s)); m = max(m, ramp(1.5, 0.5, abs(abs(x).sub(4.9).add(n))).mul(ramp(6.2, 4.6, q.y)).mul(ramp(-22, -8, q.y)).mul(ramp(5, 8, z))); }); return m; }
  /** Where the skin is gone, for there the mouth is. */
  private hole(p: N): N { let m: N = float(9); FACES.forEach(F => { const c = Math.cos(-F.yaw), s = Math.sin(-F.yaw), q = p.sub(vec3(...F.at)).div(F.s), x = q.x.mul(c).add(q.z.mul(s)), z = q.z.mul(c).sub(q.x.mul(s)); m = min(m, length(vec2(x.div(5.45), q.y.add(8.9).div(4.65))).add(ramp(1, -1, z).mul(9))); }); return m; }
  private hueOf(p: N): N { const t = normalize(vec2(p.x, p.z.add(3))), front = ramp(0.35, 0.8, t.y), pale = ramp(0.1, -0.35, t.x).mul(front.oneMinus()); return vec3(front, pale, front.add(pale).oneMinus().max(0)); }
  private skin() {
    const blow = this.breath; return hide({ warp: this.jaws, baked: true, size: 0.7, bounce: 0.55, mask: p => { const q = p.sub(vec3(0, 14, 16)), r = length(vec2(q.x, q.z.min(0))), n = fog(p.xz.mul(0.09)).r.sub(0.5).mul(2.4); return this.hole(p).greaterThan(0.98).and((this.cut as N).lessThan(0.02).or(q.y.add(n.mul(0.4)).lessThan(-0.35)).or(r.greaterThan(n.add(8.4).mul(this.cut))).or(abs(q.x).greaterThan(n.mul(1.6).add(8.4).sub(q.y.max(0).pow(1.35).mul(0.24))))); },
      hue: (p, w) => { const h = this.hueOf(p), big = fog(p.xz.add(p.y.mul(0.7)).mul(0.021)).r, stain = ramp(0.3, 0.62, grit(p, w, 0.045).r.mul(0.6).add(grit(p, w, 0.21).g.mul(0.4)).add(0.1).sub(p.y.mul(0.005))); return mix(vec3(0.075, 0.066, 0.066), vec3(0.05, 0.048, 0.055).mul(h.z).add(vec3(0.42, 0.37, 0.24).mul(h.y)).add(mix(vec3(0.2, 0.11, 0.095), vec3(0.3, 0.034, 0.024), stain).mul(h.x)), ramp(-36, -29, p.y)).mul(big.mul(0.5).add(0.7)); },
      over: ({ c, rough, glow, p }) => {
        const m = this.maw(p), h = this.hueOf(p), on = (blow.element(0) as N).x.mul(h.x).add((blow.element(1) as N).x.mul(h.y)), n = fog(p.xy.mul(0.13).add(told.time.mul(vec2(0, 0.35)))).r, flesh = mix(vec3(0.05, 0.012, 0.012), vec3(0.016, 0.012, 0.016), h.z).mul(fog(p.xz.mul(0.4)).g.mul(0.9).add(0.4));
        const wept = this.wept(p); c.assign(mix(c, c.mul(0.35).add(vec3(0.01, 0.02, 0.024)), wept)); rough.assign(mix(rough, float(0.13), wept)); c.assign(mix(c, flesh, m)); rough.assign(mix(rough, float(0.2), m)); glow.addAssign(mix(vec3(2.6, 0.32, 0.05), vec3(1.5, 1.15, 0.42), h.y).mul(m.pow(3)).mul(on).mul(n.mul(0.5))); c.mulAssign((blow.element(2) as N).x.mul(h.z).mul(0.85).oneMinus());
        // Sealed, the place on his brow is a burnt hollow that gives no light back.
        const burnt = ramp(12, 6, length(p.sub(vec3(0, 20, 13)))).mul((this.cut as N).oneMinus()).mul(h.x); c.mulAssign(burnt.mul(0.86).oneMinus()); rough.assign(mix(rough, float(0.95), burnt));
        // The older scar shows on his brow from afar, as a hair of light.
        const crackle = this.hair(p); glow.addAssign(vec3(1.9, 1.5, 0.85).mul(crackle).mul(this.scar).mul(1.6)); c.mulAssign(crackle.mul(0.7).oneMinus());
      } });
  }
  private eyes() {
    const m = new MeshStandardNodeMaterial(), P = varying(positionGeometry) as N, C = varying(attribute('aEye', 'vec4')) as N, D = varying(attribute('aFace', 'vec4')) as N, d = normalize(P.sub(C.xyz)), ball = C.w.min(1).mul(ramp(1.6, 1.4, C.w)), lash = ramp(1.5, 1.7, C.w), film = ramp(0.35, 0.75, fog(P.xy.mul(0.33).add(P.zz.mul(0.2))).b.mul(0.7).add(fog(P.xy.mul(1.3)).r.mul(0.3))), look0 = normalize((this.gaze as N).sub(C.xyz)), ahead = D.xyz, a = dot(look0, ahead), look = normalize(mix(ahead, look0, ramp(-0.4, 0.75, a).mul(0.9)).add(ahead.mul(ramp(0.8, 0.2, a)))), k = dot(d, look), n = fog(vec2(d.x.mul(1.3).add(d.z), d.y.mul(1.3))), ang = fog(vec2(atan(d.x.sub(look.x), d.y.sub(look.y)).mul(2.7), 0.4)).r, iris = ramp(0.875, 0.9, k), hole = ramp(0.955, 0.972, k), depth = ramp(0.88, 0.95, k), i = D.w, red = ramp(0.5, 0.1, i), black = ramp(1.5, 1.9, i), hue = mix(mix(vec3(1.5, 1.15, 0.4), vec3(2.5, 0.3, 0.05), red), vec3(0.34, 0.42, 0.62), black);
    const web = fog(vec2(atan(d.x.sub(look.x), d.y.sub(look.y)).mul(1.1).add(fog(P.xy.mul(0.4)).r.mul(0.5)), k.mul(0.35))).r, vein = ramp(0.035, 0.0, abs(web.sub(0.5))).add(ramp(0.02, 0, abs(fog(P.xy.mul(0.31).add(P.zz.mul(0.3))).g.sub(0.5)))).mul(ramp(0.93, 0.6, k)).min(1), skin = mix(mix(vec3(0.17, 0.145, 0.1), vec3(0.11, 0.025, 0.02), red), vec3(0.028, 0.026, 0.03), black).mul(texture(pic('scar'), P.xy.div(1.9)).b.mul(1.3).add(0.05)), old = mix(vec3(0.17, 0.155, 0.12), vec3(0.075, 0.012, 0.01), vein.mul(0.85).add(ramp(0.8, 0.1, k).mul(0.75)).min(1));
    // A cataract lies over it; the fire behind shows where the film is thin.
    const milk = vec3(0.12, 0.135, 0.14), seen = mix(mix(old, vec3(0.012, 0.01, 0.01), iris.mul(0.8)), vec3(0.003), hole); m.colorNode = mix(mix(skin, mix(seen, milk, film.mul(iris.mul(0.75).add(0.2))), ball), mix(vec3(0.2, 0.28, 0.32), vec3(0.62, 0.7, 0.76), n.g), lash); m.emissiveNode = hue.mul(iris).mul(hole.mul(0.96).oneMinus()).mul(ang.sub(0.3).max(0).mul(1.5).add(0.05)).mul(depth.mul(0.9).add(0.1)).mul(film.mul(0.85).oneMinus()).mul(ball).mul(0.75).add(vec3(0.02, 0.045, 0.055).mul(lash)); m.roughnessNode = mix(mix(float(0.55), film.mul(0.22).add(0.05), ball), float(0.25), lash); m.metalnessNode = float(0); return calm(m);
  }
  /** A hair of light down his brow. */
  private hair(p: N): N { const q = p.sub(vec3(0, 13, 18)), jag = fog(vec2(p.y.mul(0.031), 0.3)).r.sub(0.5).mul(6).add(fog(vec2(p.y.mul(0.17), p.x.mul(0.05))).g.sub(0.5).mul(1.6)).add(fog(p.xy.mul(0.7)).r.sub(0.5).mul(0.5)), line = abs(q.x.add(jag)), arm = abs(q.x.sub(q.y.mul(0.8)).add(jag.mul(0.8))).add(ramp(2, 6, abs(q.x))), crackle = ramp(0.16, 0.02, line).add(ramp(0.09, 0.01, arm).mul(0.7)).min(1).mul(ramp(9, 2, abs(q.y))).mul(ramp(-6, 0, q.z)); return crackle; }
  /** Until then the wound is healed over: scar grown into old ice, sunk a little, dark. */
  private seal() {
    const deep = [[12, 19.5], [15, 20.2], [19, 19.9], [22, 18.4], [24.5, 15.6], [26.5, 11.6], [28.5, 7.5], [30, 3]], g = new Soup({}).sheet(40, 34, (u, v, to) => { const y = mixn(12.6, 29.6, v), half = 10.8 * (1 - 0.72 * v ** 1.7) * (1 + 0.1 * noise(v * 5, u < 0.5 ? 1 : 8, 2)), x = (u - 0.5) * 2 * half; let i = 0; while (i < deep.length - 2 && deep[i + 1][0] < y) i++; const z = mixn(deep[i][1], deep[i + 1][1], cl((y - deep[i][0]) / (deep[i + 1][0] - deep[i][0]))), rim = Math.max(Math.abs(u - 0.5) * 2, Math.abs(v - 0.5) * 2), lump = -1.3 + 1.1 * noise(x * 0.33, y * 0.33, 3) + 1.1 * Math.abs(noise(x * 0.55, y * 0.4, 7)) + 0.16 * noise(x * 2.1, y * 1.7, 1); to.set(x, y, z - x * x * 0.012 + lump - 0.9 * bell(x / 2.4) - 3.5 * sm((rim - 0.72) / 0.28)); }, {}, true).done();
    return mesh(g, hide({ size: 0.45, white: 0.22, bounce: 0.3, hue: p => mix(vec3(0.115, 0.022, 0.018), vec3(0.022, 0.026, 0.032), ramp(0.42, 0.62, fog(p.xy.mul(0.09)).r)), over: ({ c, rough, glow, p }) => { const k = this.hair(p); glow.addAssign(vec3(1.9, 1.5, 0.85).mul(k).mul(this.scar).mul(1.6)); c.mulAssign(k.mul(0.7).oneMinus()); rough.assign(rough.mul(0.8)); } }), 'seal');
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

function eyeballs(z: (x: number, y: number) => number) {
  const s = new Soup({ aEye: 4, aFace: 4 }); FACES.forEach((_, i) => { const f = out(i, V(0, 0, 1), true).normalize(); for (const e of [-1, 1]) {
    const C = V(e * 4.75, 6.6, z(e * 4.75, 6.6) - 1.1), c = out(i, C.clone()), say = (ball: number) => ({ aEye: [c.x, c.y, c.z, ball], aFace: [f.x, f.y, f.z, i] });
    s.sheet(28, 18, (u, v, to) => { const a = u * Math.PI * 2, b = v * Math.PI * 0.62; to.set(Math.sin(b) * Math.cos(a) * 1.7, Math.sin(b) * Math.sin(a) * 1.7, Math.cos(b) * 1.7).add(C); out(i, to); }, say(1), false);
    // Lids: the upper hangs, the lower has dropped with weeping.
    for (const low of [false, true]) s.sheet(24, 7, (u, v, to) => { const a = (u - 0.5) * 2.7, open = low ? -0.5 : 0.24, b = (open + (low ? -1 : 1) * (v * 1.05)) * Math.cos(a * 0.55) - 0.06 * a * e, k = 1.76 + 0.1 * Math.sin(Math.min(1, v * 3) * Math.PI) * (v < 0.34 ? 1 : 0) + v * 0.1 + 0.1 * noise(a * 3, v * 5, i * 3 + e) * Math.min(1, v * 4); to.set(Math.sin(a) * Math.cos(b) * k * 1.12, Math.sin(b) * k, Math.cos(a) * Math.cos(b) * k).add(C); out(i, to); }, say(0), !low);
    // Lashes, and what has frozen on them.
    for (const low of [false, true]) for (let n = 0; n < 13; n++) { if (noise(n * 5.1, i * 3 + e, low ? 1 : 7) < -0.18) continue; const a = ((n + 0.5) / 13 - 0.5) * 2.3 + 0.12 * noise(n * 7.7, i, 2), b = (low ? -0.52 : 0.22) * Math.cos(a * 0.55) - 0.06 * a * e, l = (low ? 0.35 : 0.7) * (0.35 + 1.5 * Math.abs(noise(n * 3.7, i, e))), p = V(Math.sin(a) * Math.cos(b) * 2.05, Math.sin(b) * 1.86, Math.cos(a) * Math.cos(b) * 1.86).add(C), w = V(Math.sin(a) * 0.7 + 0.5 * noise(n * 2.9, e, i), low ? -1.1 : -0.75, 0.75 * Math.cos(a)).normalize(); s.tube((v, to) => { to.copy(p).addScaledVector(w, v * l); to.y -= v * v * 0.25; out(i, to); }, v => 0.05 * (1 - v) + 0.045 * Math.exp(-((v - 0.6) ** 2) * 60) * (n % 3 ? 0 : 1) + 0.006, 4, 6, say(2)); }
  } }); return s.done();
}

