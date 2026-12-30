import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardNodeMaterial, Vector3, Vector4, type Material } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { HEADS, M, outOf, tailOf } from '../../../sim/guardians/worm/plan.ts';
import type { Worm } from '../../../sim/guardians/worm.ts';
import { rng } from '../../../sim/math.ts';
import { mx_noise_float } from '../../noise.ts';
import { loadScans, readScan } from '../../skins/scans.ts';
import type { WormPart } from '../worm.ts';
import { clear, cl, rgb, type Skull, V, WORM } from './shared.ts';
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { attribute, cross, dot, float, Fn, mix, normalize, sin, cos, smoothstep, uniformArray, varying, vec3 } = T;

/** Points of each curve. */ const Q = 20, TAIL = 3, LONG = [M.neck.l, M.neck.l, M.neck.l, M.tail.l];
/** Three necks and the tail he is named "the great worm" for (6.22), each a tube drawn along a curve in the shader, with the mane on it: "his unctuous beard and black" (6.16). */
class Necks implements WormPart {
  readonly root = new Group(); private g: Worm; private S: Skull[]; private at = Array.from({ length: Q * 4 }, () => new Vector4()); private side = Array.from({ length: Q * 4 }, () => new Vector4()); private meshes: Mesh[]; private wet = T.uniform(1) as N;
  constructor(g: Worm, S: Skull[]) { this.g = g; this.S = S; const A = uniformArray(this.at, 'vec4') as N, B = uniformArray(this.side, 'vec4') as N; this.meshes = [new Mesh(tubes(), this.skin(A, B)), new Mesh(mane(), this.hair(A, B))]; this.meshes[0].name = 'worm-necks'; this.meshes[1].name = 'worm-mane'; for (const m of this.meshes) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.root.add(m); } this.root.name = 'worm-necks'; }
  dispose() { for (const m of this.meshes) { m.geometry.dispose(); (m.material as Material).dispose(); } }

  /** The place on curve `c` at `u`: its middle, which way it runs, and the two ways across. */
  private curve(A: N, B: N, c: N, u: N) {
    const x = u.clamp(0, 0.9999).mul(Q - 1).toVar(), i = x.floor().toVar(), f = x.sub(i).toVar(), k = c.mul(Q).toVar(), at = (d: number): N => A.element(k.add(i.add(d).clamp(0, Q - 1)).add(0.5).toInt()).xyz, a = at(-1), b = at(0).toVar(), e = at(1).toVar(), g = at(2), m0 = e.sub(a).mul(0.5).toVar(), m1 = g.sub(b).mul(0.5).toVar(), f2 = f.mul(f), f3 = f2.mul(f);
    const p = b.mul(f3.mul(2).sub(f2.mul(3)).add(1)).add(m0.mul(f3.sub(f2.mul(2)).add(f))).add(e.mul(f2.mul(3).sub(f3.mul(2)))).add(m1.mul(f3.sub(f2))).toVar(), d = b.sub(e).mul(f2.mul(6).sub(f.mul(6))).add(m0.mul(f2.mul(3).sub(f.mul(4)).add(1))).add(m1.mul(f2.mul(3).sub(f.mul(2)))), t = normalize(d).toVar(), s0 = mix(B.element(k.add(i).add(0.5).toInt()).xyz, B.element(k.add(i.add(1).min(Q - 1)).add(0.5).toInt()).xyz, f), s = normalize(s0.sub(t.mul(dot(s0, t)))).toVar(); return { p, t, s, n: cross(t, s).toVar() };
  }
  /** How thick he is there: a trunk where a neck leaves him, sinews along it, and room for the skull at the end. The tail runs out to nothing. */
  private thick(c: N, u: N, a: N): N {
    const neck = mix(mix(float(4.6), float(2.55), smoothstep(-0.02, 0.36, u)), float(3.15), smoothstep(0.66, 1, u)).mul(sin(a.mul(5).add(u.mul(3))).mul(0.035).add(1)).mul(sin(a).mul(0.09).add(1)), tail = mix(float(3.9), float(0.16), smoothstep(0, 1, u.pow(0.62))).mul(sin(a.mul(2)).mul(0.05).add(1)), swallow = T.exp(u.sub(WORM.time.mul(0.23).add(c.mul(0.37)).fract().oneMinus().mul(1.6)).mul(9).pow(2).negate()).mul(0.09).add(1);
    return mix(neck.mul(swallow), tail, T.step(2.5, c));
  }
  private skin(A: N, B: N): MeshStandardNodeMaterial {
    void loadScans(); const m = clear(new MeshStandardNodeMaterial({ side: 2 }), 3, 6, 20), P = varying(vec3(0)) as N, NN = varying(vec3(0)) as N, K = varying(vec3(0)) as N, TT = varying(vec3(0)) as N, SS = varying(vec3(0)) as N;
    m.positionNode = Fn(() => { const a = attribute('tube', 'vec4'), c = a.x, u = a.y, w = a.z, C = this.curve(A, B, c, u), r = this.thick(c, u, w), e = 0.012, slope = this.thick(c, u.add(e), w).sub(r).div(T.select(c.greaterThan(2.5), float(LONG[3]), float(LONG[0])).mul(e)), out = C.s.mul(cos(w)).add(C.n.mul(sin(w))).toVar(), n = normalize(out.sub(C.t.mul(slope))), L = T.select(c.greaterThan(2.5), float(LONG[3]), float(LONG[0])); P.assign(vec3(cos(w).mul(2.6), sin(w).mul(2.6), u.mul(L).add(c.mul(50)))); K.assign(vec3(c, u, w)); NN.assign(n); TT.assign(C.t); SS.assign(C.s); T.normalLocal.assign(n); return C.p.add(out.mul(r)); })();
    const n0 = vec3(cos(K.z), sin(K.z), 0), w0 = T.pow(T.abs(n0), vec3(4)), w = w0.div(w0.x.add(w0.y)), slow = mx_noise_float(P.mul(0.3)).mul(0.5).add(0.5), s = readScan('rock', P, w, slow, 2.6), lum = dot(s.c, vec3(0.3, 0.59, 0.11)), folds = mx_noise_float(vec3(P.x.mul(0.5), P.y.mul(0.5), P.z.mul(2.3))).toVar(), crease = smoothstep(0.05, -0.35, folds), old = smoothstep(0.35, 0.6, mx_noise_float(P.mul(0.62).add(7))), belly = smoothstep(0.1, -0.75, sin(K.z)).mul(T.step(K.x, 2.5)), scale = T.step(2.5, K.x).mul(smoothstep(0.1, 0.35, K.y));
    // The tail is scaled as a snake is, more and more towards the end.
    const q = T.vec2(K.z.mul(3.183).mul(2), K.y.mul(LONG[3]).mul(1.5)), row = q.y.floor(), cell = T.vec2(q.x.add(T.mod(row, 2).mul(0.5)).fract().sub(0.5), q.y.fract().sub(0.5)), plate = smoothstep(0.62, 0.35, T.length(cell.mul(T.vec2(1, 0.8)))).mul(scale);
    const hide = mix(rgb(0x17130f), rgb(0x59504a), lum.mul(0.9).add(slow.mul(0.18)).clamp(0, 1)), raw = mix(rgb(0x2d0c08), rgb(0x6d2a20), lum), c = mix(mix(hide, raw, old.mul(0.35).max(belly.mul(0.35))), rgb(0x060504), crease.mul(0.75)); m.colorNode = c.mul(mix(float(1), plate.mul(0.9).add(0.45), scale)); m.roughnessNode = mix(s.r, float(0.3), this.wet.mul(0.6)).sub(plate.mul(0.12)).clamp(0.12, 1);
    const g = s.g.mul(1.1).add(vec3(0, 0, mx_noise_float(vec3(P.x.mul(0.5), P.y.mul(0.5), P.z.mul(2.3).add(0.12))).sub(folds).mul(5))), bump = SS.mul(g.x).add(cross(normalize(TT), normalize(SS)).mul(g.y)).add(TT.mul(g.z)); m.normalNode = T.transformNormalToView(normalize(normalize(NN).sub(bump.mul(0.55)))).mul(T.faceDirection); m.name = 'worm:neck'; return m;
  }
  private hair(A: N, B: N): MeshStandardNodeMaterial {
    const m = clear(new MeshStandardNodeMaterial({ side: 2, roughness: 0.42 }), 3, 6, 20), H = varying(vec3(0)) as N, NN = varying(vec3(0, 1, 0)) as N, t = WORM.time;
    m.positionNode = Fn(() => {
      const a = attribute('tube', 'vec4'), h = attribute('lock', 'vec4'), c = a.x, u = a.y, w = a.z, k = a.w, C = this.curve(A, B, c, u), out = C.s.mul(cos(w)).add(C.n.mul(sin(w))).toVar(), r = this.thick(c, u, w).mul(0.97), len = h.y, k2 = k.mul(k), blow = vec3(sin(t.mul(2.1).add(u.mul(17)).add(h.z.mul(6))), sin(t.mul(1.3).add(h.z.mul(9))).mul(0.3), sin(t.mul(1.7).add(u.mul(11)).add(h.z.mul(3)))).mul(0.16).add(vec3(0.12, 0, 0.05)).mul(k2), d = normalize(out.mul(0.6).sub(C.t.mul(0.75)).add(C.s.mul(h.z.sub(0.5).mul(0.7)))).toVar(), across = normalize(cross(d, out)).toVar(), curl = sin(k.mul(7).add(h.w.mul(6))).mul(0.055).mul(k);
      const p = C.p.add(out.mul(r)).add(d.mul(len.mul(k)).add(vec3(0, -1, 0).mul(len.mul(k2).mul(0.62))).add(blow.mul(len)).add(across.mul(curl.mul(len)))), wide = h.x.mul(k.oneMinus().pow(0.6)).mul(len.mul(0.055).add(0.07)); H.assign(vec3(k, h.x, h.w)); const n = normalize(out.add(across.mul(h.x.mul(0.55)))); NN.assign(n); T.normalLocal.assign(n); return p.add(across.mul(wide)); })();
    const strand = sin(H.y.mul(9).add(H.z.mul(40))).mul(0.5).add(0.5); m.colorNode = mix(rgb(0x050404), rgb(0x2a2420), strand.mul(0.55).add(H.x.mul(0.45)).mul(H.z.mul(0.6).add(0.5))); m.roughnessNode = float(0.5).sub(strand.mul(0.16)); m.normalNode = T.transformNormalToView(normalize(NN)); m.name = 'worm:mane'; return m;
  }

  private t = V(); private s = V(); private was = V(); private o = V();
  update() {
    const F = this.g.frame; for (let c = 0; c < 4; c++) {
      const P = c === TAIL ? tailOf(F, Q).map(q => V(q.x, q.y, q.z)) : this.neck(c); this.was.set(1, 0, 0);
      for (let j = 0; j < Q; j++) { const p = P[j]; this.at[c * Q + j].set(p.x, p.y, p.z, 1); this.t.subVectors(P[Math.min(Q - 1, j + 1)], P[Math.max(0, j - 1)]).normalize(); this.s.copy(this.was).addScaledVector(this.t, -this.was.dot(this.t)); if (this.s.lengthSq() < 1e-4) this.s.set(0, 0, 1); this.s.normalize(); this.was.copy(this.s); this.side[c * Q + j].set(this.s.x, this.s.y, this.s.z, 0); }
    }
  }
  /** Down from the skull as the skull has it, and out of his shoulders upward: what is too long hangs in a bow between. */
  private neck(i: number): Vector3[] {
    const F = this.g.frame, out = outOf(F, i), r = F.roots[i], a = V(r.x, r.y - 13 * (1 - out), r.z), S = this.S[i], b = S.neck, l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), slack = Math.max(0.08, 1 - l / M.neck.l), up = F.up, w = this.g.since; const c = this.t.set(a.x + (b.x - a.x) * 0.1, a.y + (7 + 13 * slack) * (0.3 + 0.7 * out), a.z + (b.z - a.z) * 0.1 + 3 * up).clone(), e = this.o.copy(b).addScaledVector(S.way, 5 + 9 * slack).clone(); e.y += 3 * slack * out; if (up < 0.5 && out > 0.9) e.y = Math.max(e.y, 1.5); void HEADS;
    return Array.from({ length: Q }, (_, j) => { const u = j / (Q - 1), v = 1 - u, A = v * v * v, B = 3 * v * v * u, C = 3 * v * u * u, D = u * u * u, q = V(a.x * A + c.x * B + e.x * C + b.x * D, a.y * A + c.y * B + e.y * C + b.y * D, a.z * A + c.z * B + e.z * C + b.z * D), k = Math.sin(u * Math.PI) * 0.45; q.x += Math.sin(w * 1.1 + u * 5 + i * 2) * k; q.z += Math.cos(w * 0.9 + u * 4 + i) * k; q.y = Math.max(q.y, up < 0.5 && u > 0.5 && out > 0.9 ? cl(q.y, -3, 99) : -99); return q; });
  }
}
/** `tube`: which curve, how far along it, the angle round it, how far out along a hair. */
function tubes(): BufferGeometry {
  const at: number[] = [], ix: number[] = []; for (let c = 0; c < 4; c++) { const n = c === TAIL ? 150 : 110, m = c === TAIL ? 28 : 40, b = at.length / 4; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) at.push(c, j / n, i / m * Math.PI * 2, 0); for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const q = b + j * (m + 1) + i; ix.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1); } } return made(at, null, ix);
}
/** `lock`: which side of the strand, its length, two chances. */
function mane(): BufferGeometry {
  const at: number[] = [], lk: number[] = [], ix: number[] = [], R = rng(616), n = 4; for (let c = 0; c < 4; c++) for (let k = 0; k < (c === TAIL ? 700 : 3000); k++) {
    // Thickest down the back of the neck, and all round it behind the skull. The angle a quarter turn on is up.
    const u = c === TAIL ? R() ** 1.6 * 0.5 : 1 - R() ** 1.35, all = c < TAIL && u > 0.72, a = all && R() < 0.75 ? R() * Math.PI * 2 : (c === TAIL ? -1 : 1) * Math.PI / 2 + (R() + R() - 1) * (c === TAIL ? 0.5 : 1.35), len = (c === TAIL ? 0.8 + R() * 1.1 : 1.3 + R() * 1.7 + (u > 0.8 ? 1.2 * R() : 0)), r1 = R(), r2 = R(), b = at.length / 4;
    for (let j = 0; j <= n; j++) for (const s of [-1, 1]) { at.push(c, u, a, j / n); lk.push(s, len, r1, r2); } for (let j = 0; j < n; j++) { const q = b + j * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  } return made(at, lk, ix);
}
function made(at: number[], lk: number[] | null, ix: number[]) { const g = new BufferGeometry(), n = at.length / 4; g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('tube', new BufferAttribute(new Float32Array(at), 4)); if (lk) g.setAttribute('lock', new BufferAttribute(new Float32Array(lk), 4)); g.setIndex(ix); return g; }
export const wormNecks = (g: Worm, S: Skull[]): WormPart => new Necks(g, S);
