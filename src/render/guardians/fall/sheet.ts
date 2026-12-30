/** The painted hide when it has let go of him: first the very shape he had, then a sail, then all about Dante and the lens; cut from inside, it blows off them and falls after them the whole way down. A cloth of six thousand points, worked out here. */
import { BufferAttribute, DoubleSide, MeshStandardNodeMaterial, Vector3, type Mesh, type Object3D } from 'three/webgpu';
import { back, RIDES } from '../../../sim/guardians/fall/plan.ts';
import type { GeryonFall } from '../../../sim/guardians/geryon-fall.ts';
import { calm, cl, fog, grid, hideC, hideN, lit, mesh, mixn, ramp, relief, sm, tsl, V, type N } from './kit.ts';
import type { Smooth } from './smooth.ts';
const { float, Fn, frontFacing, mix, normalize, positionGeometry, texture, transformNormalToView, uniform, uv, varying, vec2, vec3, vec4, abs, sin } = tsl as typeof tsl & { frontFacing: N };
const NX = 64, NY = 100, PI2 = Math.PI * 2;
export class Sheet {
  readonly mesh: Mesh; private p: Float32Array; private n: Float32Array; private ix: Uint32Array; private from: Float32Array; private slit = [0, 1, 2, 3].map(() => uniform(0) as N); private lamp = uniform(0) as N; private a = V(); private taken = false; /** Where the rag is, for the thrust. */ readonly rag = V(7, 26, -9); private t = 0;
  constructor() {
    const g = grid(NX, NY, () => [0, 0, 0]); this.p = (g.getAttribute('position') as BufferAttribute).array as Float32Array; this.n = (g.getAttribute('normal') as BufferAttribute).array as Float32Array; this.ix = g.index!.array as Uint32Array; this.from = new Float32Array(this.p.length); for (const k of ['position', 'normal']) (g.getAttribute(k) as BufferAttribute).setUsage(35048);
    const m = new MeshStandardNodeMaterial(); m.name = 'fall:sheet'; m.side = DoubleSide; const q = uv(), at = vec2(q.x.mul(2), q.y.mul(4.2)), paint = texture(hideC(), at).rgb, H = texture(hideN(), at), hair = fog(q.mul(vec2(31, 47))).b, veins = ramp(0.6, 0.9, fog(q.mul(vec2(2, 5))).b);
    const inside = mix(vec3(0.16, 0.06, 0.042), vec3(0.27, 0.145, 0.09), hair).mul(H.b.mul(0.7).add(0.45)); m.colorNode = Fn(() => { const cut = this.gap(q).toVar(); cut.lessThan(0).discard(); /* Torn all round, not hemmed. */ tsl.min(tsl.min(q.x, q.x.oneMinus()), tsl.min(q.y, q.y.oneMinus()).mul(1.5)).lessThan(fog(q.mul(vec2(3.1, 4.7))).r.sub(0.33).mul(0.16).add(fog(q.mul(vec2(19, 27))).g.sub(0.4).mul(0.04)).max(0.004)).discard(); return vec4(mix(inside, paint.mul(1.4), (frontFacing as N).select(float(1), float(0))), 1); })();
    m.roughnessNode = float(0.7); m.metalnessNode = float(0); void relief; const nn = varying(tsl.normalWorld) as N;
    // From inside it is a lantern: the fires below shine through it, and the paint stands on it like glass in a church.
    const thick = fog(q.mul(vec2(0.9, 1.7))).g, through = paint.mul(1.25).add(vec3(0.07, 0.018, 0.008)).mul(mix(float(1), float(0.2), veins)).mul(ramp(0.3, 0.68, thick).mul(0.95).add(0.12)).mul(vec3(1, 0.5, 0.25)), edge = ramp(0.22, 0, this.gap(q)); m.emissiveNode = paint.mul(lit(normalize(nn))).mul(1.3).add(through.mul(this.lamp)).add(vec3(1, 0.55, 0.25).mul(edge).mul(this.lamp).mul(1.5)); m.normalNode = normalize(transformNormalToView(tsl.normalLocal)).mul((frontFacing as N).select(float(1), float(-1))); m.envMapIntensity = 0.7; calm(m, 0.7);
    this.mesh = mesh(g, m, 'sheet', true); void positionGeometry; void abs; void sin;
  }
  /** Less than nothing where his sword has been. */
  private gap(q: N): N { let d: N = float(1); const lines = [[0.1, 0.42, 0.62, 0.66], [0.34, 0.64, 0.86, 0.4], [0.06, 0.55, 0.7, 0.36], [0.45, 0.3, 0.55, 0.78]]; lines.forEach(([x0, y0, x1, y1], i) => { const a = vec2(x0, y0), b = vec2(x1, y1), ab = b.sub(a), w = q.sub(a), t = w.dot(ab).div(ab.dot(ab)), on = t.clamp(0, 1), l = w.sub(ab.mul(on)).length().mul(10), k = this.slit[i], half = on.mul(on.oneMinus()).mul(4).mul(k).mul(0.55); d = d.min(l.sub(half).add(ramp(k.sub(0.02), k.add(0.02), on).mul(4)).add(k.lessThan(0.01).select(float(4), float(0)))); }); return d; }
  private high = 0;
  update(g: GeryonFall, b: Smooth, dt: number, eye: Vector3) {
    const on = g.bare >= 0 && g.phase !== 'won' && g.phase !== 'lie' && g.phase !== 'sleep' && !(g.ride?.id === 'end' && g.ride.step > 4); this.mesh.visible = on; if (!on) { this.taken = false; return; } this.t += dt; const T = this.t, R = g.ride, S = R?.id === 'skin' ? R : null, cue = S ? RIDES.skin[S.step].cue : '', k0 = cue === 'off' ? S!.t : 9;
    const wrap = cue === 'off' ? sm((S!.t - 0.55) / 0.8) : cue === 'cut' ? 1 : cue === 'out' ? 1 - sm(S!.t / 0.7) : 0, sail = cue === 'off' ? sm(S!.t / 0.6) : 1; const cuts = cue === 'cut' ? S!.n + (S!.go ? 1 : 0) : cue === 'out' ? 4 : 0; this.slit.forEach((s, i) => { const want = cue && i < cuts ? 1 : 0; s.value = cue ? Math.min(want, s.value + dt * 6 * want) : 0.55; }); this.lamp.value += ((wrap > 0.5 ? 0.7 : 0.06) - this.lamp.value) * (1 - Math.exp(-dt * 6));
    // Afterwards it is a rag high over them, never the same, always there.
    const f = g.ahead, gone = cue ? cue === 'out' ? sm(S!.t / 1.3) : 0 : 1, end = R?.id === 'end' ? sm((R.step - 1 + R.t / 1.5) / 1.4) : 0, e = { x: -f.z, z: f.x }; this.rag.set(mixn(f.x * 15 - e.x * 9 + 3 * Math.sin(T * 0.4), e.x * 31 + f.x * 5, end), mixn(20 + 3 * Math.sin(T * 0.7), 3, end), mixn(f.z * 15 - e.z * 9 + 3 * Math.cos(T * 0.33), e.z * 31 + f.z * 5, end)); /* The wind keeps it far over them while there is too much else to see. */ this.high += ((g.phase === 'walls' || g.phase === 'neck' && R?.id !== 'end' || R?.id === 'pale' ? 1 : 0) - this.high) * (1 - Math.exp(-dt * 1.6)); this.rag.y += 120 * this.high; if (R?.id === 'end' && R.step === 4) this.rag.y += 60 * sm(R.t / 2.4);
    const P = this.p, F = this.from, a = this.a, W = NX + 1, cx = (g.d.x + eye.x) / 2, cy = g.d.y + 1.2, cz = (g.d.z + eye.z) / 2, big = 4.3 + Math.hypot(eye.x - g.d.x, eye.z - g.d.z) * 0.5;
    if (!this.taken) { this.taken = true; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const s = 6 + j / NY * 28, u = (i / NX - 0.5) * PI2, r = back(s) * 1.03; b.at(s, Math.sin(u) * r * 0.8, Math.cos(u) * r, a); a.toArray(F, (j * W + i) * 3); } }
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const n = (j * W + i) * 3, u = i / NX, v = j / NY, x = u - 0.5, y = v - 0.5, w1 = Math.sin(v * 9 - T * 11 + u * 3), w2 = Math.sin(u * 8 + T * 8.3 + v * 5), w3 = Math.sin((u + v) * 17 - T * 15);
      // The sail, coming at him out of the dark.
      let sx = cx + f.x * 7 * (1 - wrap) + e.x * x * 22, sy = cy + 3 + y * -21 + w1 * 1.3 + w3 * 0.3, sz = cz + f.z * 7 * (1 - wrap) + e.z * x * 22; { const bow = (1 - 4 * x * x) * 3.4 + w2 * 0.9; sx += f.x * bow; sz += f.z * bow; }
      if (sail < 1) { sx = mixn(F[n], sx, sail); sy = mixn(F[n + 1] + k0 * 3, sy, sail); sz = mixn(F[n + 2], sz, sail); }
      // Round them, taut and beating.
      if (wrap > 0) { const th = x * PI2 * 1.12 + 1.1, ph = y * Math.PI * 1.02, breathe = 1 + 0.05 * w1 + 0.045 * w2 + 0.02 * w3 + 0.08 * Math.sin(th * 3 + T * 2), r = big * breathe * (1 - 0.06 * Math.abs(x)); const px = cx + Math.cos(ph) * Math.sin(th) * r, py = cy - Math.sin(ph) * r * 1.02, pz = cz + Math.cos(ph) * Math.cos(th) * r; sx = mixn(sx, px, wrap); sy = mixn(sy, py, wrap); sz = mixn(sz, pz, wrap); }
      if (gone > 0) { const lx = x * 11 * (0.7 + 0.3 * Math.sin(v * 7 + T)), ly = y * 24, hx = this.rag.x + e.x * lx + f.x * (w2 * 1.2 + Math.sin(v * 5 - T * 5) * 2.4) + 1.6 * Math.sin(v * 6 + T * 3), hy = this.rag.y - ly + w3 * 0.5 + Math.abs(x) * 3, hz = this.rag.z + e.z * lx + f.z * (w2 * 1.2 + Math.sin(v * 5 - T * 5) * 2.4) + 1.6 * Math.cos(v * 4.4 + T * 2.6); sx = mixn(sx, hx, gone); sy = mixn(sy, hy, gone) + Math.sin(gone * Math.PI) * 7; sz = mixn(sz, hz, gone); }
      P[n] = sx; P[n + 1] = sy; P[n + 2] = sz;
    }
    const M = this.n; M.fill(0); const I = this.ix; for (let t = 0; t < I.length; t += 3) { const A = I[t] * 3, B = I[t + 1] * 3, C = I[t + 2] * 3, ax = P[B] - P[A], ay = P[B + 1] - P[A + 1], az = P[B + 2] - P[A + 2], bx = P[C] - P[A], by = P[C + 1] - P[A + 1], bz = P[C + 2] - P[A + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; for (const q of [A, B, C]) { M[q] += x; M[q + 1] += y; M[q + 2] += z; } } for (let i = 0; i < M.length; i += 3) { const l = Math.hypot(M[i], M[i + 1], M[i + 2]) || 1; M[i] /= l; M[i + 1] /= l; M[i + 2] /= l; }
    const G = this.mesh.geometry; (G.getAttribute('position') as BufferAttribute).needsUpdate = true; (G.getAttribute('normal') as BufferAttribute).needsUpdate = true; void cl;
  }
}
export type { Object3D };
