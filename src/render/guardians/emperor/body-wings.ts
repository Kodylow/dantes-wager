/** Six wings: "No feathers had they, but as of a bat / Their fashion was" (34.49-50). One skin, drawn six times; each wing hangs on eight points that the rules pull about. */
import { DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, Vector3, Vector4 } from 'three/webgpu';
import { K, type Emperor } from '../../../sim/guardians/emperor.ts';
import type { Sim } from '../../../sim/sim.ts';
import { noise } from '../../props/dis/geo.ts';
import { KEY } from '../../props/dis/carved.ts';
import { calm, cl, fog, mixn, near, pic, ramp, sm, told, tsl, V, type N } from './body-kit.ts';
import { Soup } from './body-soup.ts';
const { abs, attribute, cameraPosition, cross, dot, float, Fn, instanceIndex, mix, normalLocal, normalize, positionGeometry, positionWorld, sin, smoothstep, texture, transformNormalToView, uniform, uniformArray, varying, vec2, vec3 } = tsl;
/** Points of a wing: shoulder, elbow, wrist, then the tips of five fingers, the leading one last. */
const O = 0, B = 1, W = 2, T0 = 3, T1 = 4, T2 = 5, T3 = 6, T4 = 7, PTS = 8, ROOTS = [V(20, 52, -13), V(32, 40, -15), V(34, 22, -14)];
type Eight = Vector3[]; const eight = (): Eight => Array.from({ length: PTS }, () => V());
/** A way from a shoulder: up from the level, and back from straight out. */ const ray = (to: Vector3, from: Vector3, s: number, up: number, back: number, l: number) => to.set(from.x + s * Math.cos(up) * Math.cos(back) * l, from.y + Math.sin(up) * l, from.z - Math.cos(up) * Math.sin(back) * l);

export class Wings {
  readonly mesh: Mesh; private at = Array.from({ length: 6 * PTS }, () => new Vector4()); private now = Array.from({ length: 6 }, eight); private want = eight(); private open = [0, 0, 0, 0, 0, 0]; private wind = uniform(0) as N & { value: number }; private down = 0; private flat = Array.from({ length: 6 }, () => 0);
  constructor() {
    const s = new Soup({ aOf: 4, aHow: 4 }), joint = (a: number, b: number, r0: number, r1: number, nv: number, sag: number, knob: number) => s.sheet(9, nv, (u, v, to) => { const t = u * Math.PI * 2, r = (r0 + (r1 - r0) * v) * (1 + knob * Math.exp(-v * v * 160) + knob * 0.8 * Math.exp(-((1 - v) ** 2) * 160) + 0.13 * noise(v * 9, a * 3 + b, Math.cos(t) * 1.5)); to.set(Math.cos(t) * r, v, Math.sin(t) * r); }, { aOf: [a, b, a, b], aHow: (_u, v) => [v, 0, sag, 1] }, true);
    joint(O, B, 5, 3.4, 20, 2, 0.25); joint(B, W, 3.5, 2.5, 20, 1.5, 0.3); joint(B, T1, 1.7, 0.35, 16, 3, 0.4); joint(W, T2, 1.8, 0.3, 18, 4, 0.5); joint(W, T3, 1.9, 0.3, 18, 4, 0.5); joint(W, T4, 2.2, 0.35, 20, 5, 0.5);
    // The thumb: a hook that stands back from the wrist.
    s.sheet(8, 12, (u, v, to) => { const t = u * Math.PI * 2, r = 2 * (1 - v) ** 0.7 * (1 + 0.5 * Math.exp(-v * v * 50)) + 0.03; to.set(Math.cos(t) * r + 5.5 * v * v, v, Math.sin(t) * r * 0.75); }, { aOf: [W, T4, W, T4], aHow: (_u, v) => [-0.19 * v * (1 - 0.3 * v), 0, 0, 1] }, false);
    // Skin between two fingers: (u) from one to the other, (v) from the joint to the edge, which is slack between the tips.
    const web = (a: number, ta: number, b: number, tb: number, nu: number, nv: number) => s.sheet(nu, nv, (u, v, to) => { const cup = 4 * u * (1 - u), e = v * (1 - 0.17 * cup - 0.035 * cup * Math.max(0, noise(u * 9, a, 4))); to.set(u, e, 0); }, { aOf: [a, ta, b, tb], aHow: (u, v) => { const cup = 4 * u * (1 - u); return [v * (1 - 0.17 * cup - 0.035 * cup * Math.max(0, noise(u * 9, a, 4))), u, cup, 0]; } });
    web(O, T0, B, T1, 20, 22); web(B, T1, W, T2, 20, 24); web(W, T2, W, T3, 22, 26); web(W, T3, W, T4, 22, 26);
    const f = s.done(), g = new InstancedBufferGeometry(); for (const k of Object.keys(f.attributes)) g.setAttribute(k, f.getAttribute(k)); g.setIndex(f.index); g.instanceCount = 6; g.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array([1, 2, 3, 4, 5, 6]), 1));
    this.mesh = new Mesh(g, this.skin()); this.mesh.name = 'emperor-wings'; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true;
  }
  private skin() {
    const m = new MeshStandardNodeMaterial({ side: DoubleSide }), A = uniformArray(this.at, 'vec4') as N, of = attribute('aOf', 'vec4') as N, how = attribute('aHow', 'vec4') as N, row = (instanceIndex.toInt() as N).mul(PTS), get = (k: N): N => A.element(row.add(k.add(0.5).toInt())).xyz, seed = varying(float(instanceIndex)) as N, nor = varying(vec3(0), 'eWingN') as N;
    const place = Fn(() => {
      const a = get(of.x).toVar(), ta = get(of.y).toVar(), b = get(of.z).toVar(), tb = get(of.w).toVar(), v = how.x.toVar(), g = positionGeometry, still = A.element(row).w;
      // A bone: a round thing about the line between two points, bent like a finger.
      const d = ta.sub(a), t = normalize(d), x = normalize(cross(t, vec3(0.12, 0.05, 1))), y = cross(x, t), bent = v.mul(v.oneMinus()).mul(4).mul(how.z).mul(still.oneMinus()), n0 = normalize(x.mul(normalLocal.x).add(y.mul(normalLocal.z)).add(t.mul(0.05))), p0 = a.add(d.mul(v)).add(x.mul(g.x)).add(y.mul(g.z)).add(vec3(0, 1, 0).mul(bent));
      // Skin: from line to line, filled by the wind.
      const u = how.y, cup = how.z, p1 = mix(a, b, u).add(mix(d, tb.sub(b), u).mul(v)), out = normalize(cross(d, tb.sub(b)).add(vec3(0, 0, 1e-3))), side = out.mul(out.z.lessThan(0).select(-1, 1)), belly = cup.mul(v).mul(1.15).mul(v.mul(0.6).oneMinus()).mul(1.8), flap = fog(vec2(u.mul(0.9).add(seed.mul(0.17)), v.mul(0.35).sub(told.time.mul(0.55)))).r.sub(0.5).mul(cup).mul(v).mul((this.wind as N).mul(4.5).add(0.9)), near_ = tsl.length(tb.sub(ta)).div(tsl.length(d).add(tsl.length(tb.sub(b))).mul(0.5)), shut = ramp(0.75, 0.2, near_), pleat = abs(u.mul(4).add(fog(vec2(u, v.mul(0.2))).r.mul(0.5)).fract().sub(0.5)).mul(4).sub(1).mul(shut.mul(3.2).add(0.35)).mul(v).mul(ramp(0, 0.12, u)).mul(ramp(1, 0.88, u)), edge = ramp(0.72, 1, v).mul(cup).mul(sin(told.time.mul(7).add(u.mul(23)).add(seed.mul(3))).add(sin(told.time.mul(11.3).sub(u.mul(41))).mul(0.6))).mul((this.wind as N).mul(1.6).add(0.3)), fill = belly.mul((this.wind as N).mul(7).sub(3)).add(flap).mul(still.oneMinus()).add(fog(vec2(u, v).mul(0.7)).g.sub(0.5).mul(still)).add(pleat).add(edge), sag = v.mul(v.oneMinus()).mul(4).mul(4).mul(u.mul(of.z.greaterThan(1.5).select(0, 1)).oneMinus()).mul(still.oneMinus());
      const bone = how.w.greaterThan(0.5); normalLocal.assign(bone.select(n0, normalize(side.add(d.normalize().mul(flap.mul(0.12)).add(tb.sub(ta).normalize().mul(pleat.mul(0.22))))))); nor.assign(normalLocal); return bone.select(p0, p1.add(side.mul(fill)).add(vec3(0, 1, 0).mul(sag.mul(cup.oneMinus()))));
    });
    m.positionNode = place();
    // Skin of it: thin enough that the light behind comes through; vessels run out beside the fingers and branch to the edge.
    const H = varying(how) as N, F = varying(of) as N, G = varying(positionGeometry) as N, bone = H.w, u = H.y, v = H.x, cup = H.z.mul(bone.oneMinus()), own = F.x.mul(0.37).add(F.y.mul(0.61)).add(seed.mul(0.23)), uv = mix(vec2(u.mul(1.3).add(own), v.mul(2.1)), vec2(G.x.add(G.z).mul(0.05), v.mul(3).add(F.y)), bone), wob = fog(vec2(u.mul(0.45).add(own), v.mul(0.8))).rg.sub(0.5);
    const line = (n: number, w: number, k: number): N => { const f = abs(u.add(wob.x.mul(k)).mul(n).fract().sub(0.5)); return ramp(w * n, w * n * 0.25, f); }, twig = ramp(0.03, 0.004, abs(fog(vec2(u.mul(0.9).add(own).add(wob.y.mul(0.4)), v.mul(1.5).sub(abs(u.sub(0.5))))).r.sub(0.5))), hair = ramp(0.035, 0.004, abs(fog(vec2(u.mul(3.1).add(own), v.mul(4.3).add(wob.x))).g.sub(0.5))), vein = line(2, 0.011, 0.25).add(line(5, 0.005, 0.5).mul(ramp(0.3, 0.45, v)).mul(0.8)).add(twig.mul(0.75)).add(hair.mul(0.35)).min(1);
    const S = texture(pic('scar'), uv.mul(2.3)), fine = texture(pic('scar'), uv.mul(9.7)), eye = normalize(cameraPosition.sub(positionWorld)), back = dot(eye, normalize(vec3(...KEY))).negate().mul(0.5).add(0.5).pow(2), age = fog(uv.mul(0.31)).r, thick = ramp(0.22, 0, u.min(u.oneMinus())).mul(0.5).add(ramp(0.25, 0, v).mul(0.7)).min(1);
    // Torn from the edge inward, along the way the skin hangs, and worn through here and there.
    const rim = v.div(cup.mul(0.17).oneMinus()), rent = fog(vec2(u.mul(1.9).add(own.mul(3)), v.mul(0.22))).g, tear = rim.sub(rent.sub(0.52).max(0).mul(-1.9).add(1)).add(fine.b.sub(0.5).mul(0.05)), worn = fog(uv.mul(0.63).add(0.3)).b.add(fine.b.mul(0.07)); m.maskNode = bone.greaterThan(0.5).or(tear.lessThan(0).and(worn.lessThan(0.84)));
    const rime = ramp(0.5, 0.95, fog(uv.mul(2.3)).b.mul(0.5).add(fine.b.mul(0.45)).add((nor as N).y.mul(0.35)).add(thick.mul(0.15))), hem = ramp(-0.09, -0.01, tear).mul(bone.oneMinus());
    m.colorNode = mix(mix(mix(vec3(0.026, 0.02, 0.022), vec3(0.062, 0.044, 0.042), age), vec3(0.115, 0.088, 0.076), bone).mul(S.b.mul(0.8).add(0.45)).mul(fine.b.mul(0.7).add(0.55)).mul(vein.mul(bone.oneMinus()).mul(0.4).oneMinus()), vec3(0.5, 0.58, 0.66), rime.mul(mix(float(0.16), /* snow lies on the bones, it is not their colour */ ramp(0.15, 0.8, (nor as N).y).mul(0.85).add(0.03), bone)).add(hem.mul(0.25)).min(1)); m.roughnessNode = mix(mix(float(0.42), float(0.6), bone), float(0.9), rime); m.metalnessNode = float(0);
    m.emissiveNode = mix(vec3(0.075, 0.028, 0.026), vec3(0.2, 0.098, 0.07), age.mul(0.6).add(S.b.mul(0.4))).mul(vein.mul(0.88).oneMinus()).mul(thick.mul(0.75).oneMinus()).mul(fine.b.mul(0.5).add(0.6)).mul(back).mul(bone.oneMinus()).mul(1.25); m.normalNode = normalize(transformNormalToView(normalize((nor as N).add(vec3(S.x.sub(0.5), S.y.sub(0.5), fine.x.sub(0.5)).mul(0.7))))); void smoothstep; return calm(m);
  }
  /** Where the wing Dante crosses on is under his feet: `y` of its top. */
  update(g: Emperor, _sim: Sim, dt: number, lift: number) {
    const t = told.time.value, a = g.act, walls = a?.kind === 'wings', R = g.ride, cross = R?.id === 'jaws' && R.step >= 3 && R.step <= 7, W0 = K.wings, fall = walls ? sm((a.t - (W0.tell - 0.24)) / 0.24) : 0, hoist = walls ? sm(a.t / (W0.tell * 0.72)) : 0; this.wind.value += (g.wind - this.wind.value) * near(dt, 6); this.down += ((g.beat === 'blow' ? 1 : 0) - this.down) * near(dt, 5);
    const xs = walls ? [...a.x].sort((p, q) => p - q) : [], left = xs.filter(x => x <= 0), right = xs.filter(x => x > 0);
    for (let n = 0; n < 6; n++) {
      const i = n % 3, s = n < 3 ? 1 : -1, w = this.want, root = ROOTS[i]; this.open[n] += (g.spread - this.open[n]) * near(dt, 7 - i * 1.7); const k = this.open[n], breath = Math.sin(t * 0.33 + i * 1.3 + n) * 0.02, mill = g.phase === 'mill' ? Math.sin(t * 0.9 + i * 2.1 + (s > 0 ? 0 : 1)) * 0.1 : 0;
      // Folded, they stand about him like a cage; opened, "sails of the sea I never saw so large" (34.48).
      const tilt = [0.34, -0.02, -0.4][i], fold = 1 - k, back = mixn(-0.2 - 0.22 * this.down, 0.78, fold) + i * 0.08; w[O].set(s * root.x, root.y + lift, root.z); ray(w[B], w[O], s, mixn(0.52 + tilt, 1.02 + tilt * 0.4, fold) + breath + mill, back, 36); ray(w[W], w[B], s, mixn(0.68 + tilt * 0.8, 0.82 + tilt * 0.3, fold) + breath * 2 + mill, back + 0.1 + fold * 0.45, 35);
      const fan = [-1.52, -1.35, -0.95, -0.42, 0.24], shut = [-1.45, -1.5, -1.42, -1.33, -1.2], len = [34, 60, 68, 72, 78]; for (let j = 0; j < 5; j++) { const from = j === 0 ? w[O] : j === 1 ? w[B] : w[W]; ray(w[T0 + j], from, s, mixn(fan[j] + (j ? tilt * 0.9 : 0), shut[j], fold ** 1.3) + mill * 1.6, (j ? back - 0.12 : 0.1) + fold * 0.3, len[j] * mixn(1, 0.82, fold)); }
      let still = 0;
      const own = (s > 0 ? right : left), mine = own[s > 0 ? i : own.length - 1 - i]; if (walls && mine !== undefined) {
        const up = 1 - fall, x = mine, p = [[s * root.x, root.y + lift, root.z], [mixn(s * root.x * 1.3, x, 0.45), 74 - i * 9 + up * 22, 30], [x, 16 + up * 62, 97 - up * 34], [mixn(s * root.x, x, 0.35), 20 + up * 26, 14], [x, -1.5 + up * 50, 101 - up * 20], [x, -1.5 + up * 56, 141 - up * 12], [x, -1.5 + up * 66, 175 - up * 6], [x, 15.6 + up * 78, 175 - up * 4]]; p.forEach((q, j) => { w[j].lerp(V(...(q as [number, number, number])), hoist); }); still = fall;
      }
      if (cross && n === 3) { const y = 74 + 9 * Math.sin(g.pt * 2.1) - 2.9; w[O].set(-24, 55, -16); w[B].set(-33, y + 1, -31); w[W].set(24, y - 0.6, -29); w[T0].set(-30, 28, -30); w[T1].set(-22, y - 50, -46); w[T2].set(22, y - 58, -52); w[T3].set(66, y - 38, -46); w[T4].set(92, y + 8, -34); }
      const rate = cross && n === 3 ? 1 : walls ? near(dt, 26) : 0; for (let j = 0; j < PTS; j++) { const q = this.now[n][j]; /* Weight: the elbow leads, the wrist follows, the tips come last. */ q.lerp(w[j], dt > 0 ? rate || near(dt, [9, 6.5, 4.6, 3.6, 3.2, 2.9, 2.7, 3][j]) : 1); this.flat[n] += (still - this.flat[n]) * near(dt, 6); this.at[n * PTS + j].set(q.x, q.y, q.z, j === 0 ? this.flat[n] : 0); }
    }
  }
}
void cl;
