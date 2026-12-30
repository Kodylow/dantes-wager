import { AdditiveBlending, Color, Group, type Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, Vector3, type Material } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { K, type Charon } from '../../../sim/guardians/charon.ts';
import { M } from '../../../sim/guardians/charon/plan.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { CharonPart } from '../charon.ts';
import { mx_noise_float } from '../../noise.ts';
import { finish, merge, noise, tube } from '../../props/gate/shape.ts';
import { loadScans, readScan } from '../../skins/scans.ts';
import { ASKEW, EYE } from './body-bind.ts';
import type { Ferryman } from './body.ts';
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { abs, dot, float, max, min, mix, normalize, smoothstep, uniform, vec3 } = T;
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), UP = V(0, 1, 0), Z1 = V(0, 0, 1), L = M.oar.l, STAVE = M.oar.stave;

/** "Beats with his oar whoever lags behind" (3.111): a tree with its branches knocked off, bound with iron, forty-four metres to the end of the blade. And the wheels of flame about his eyes (3.99). */
class Oar implements CharonPart {
  readonly root = new Group(); private g: Charon; private him: Ferryman; private shaft: Mesh; private blade: Mesh; private wheels: Mesh[]; private time = uniform(0) as N; private cuts = uniform(0) as N; private fury = [uniform(1) as N, uniform(1) as N]; private fall = -1; private v = V(); private w = V(); private q = new Quaternion(); private q2 = new Quaternion(); private at = V(); private gone = V();
  constructor(g: Charon, him: Ferryman) {
    this.g = g; this.him = him; const m = this.timber(); this.shaft = new Mesh(merge(this.pole()), m); this.blade = new Mesh(merge(this.paddle()), m); this.shaft.name = 'charon-stave'; this.blade.name = 'charon-blade'; for (const o of [this.shaft, this.blade]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }
    this.wheels = [0, 1].map(i => { const o = new Mesh(new PlaneGeometry(4, 4), this.flame(i)); o.name = `charon-wheel-${i}`; o.frustumCulled = false; o.renderOrder = 18; return o; }); this.root.add(this.shaft, this.blade, ...this.wheels); this.root.name = 'charon-oar';
  }
  dispose() { for (const o of [this.shaft, this.blade, ...this.wheels]) o.geometry.dispose(); for (const o of [this.shaft, ...this.wheels]) (o.material as Material).dispose(); }

  /** Laid along +Z with the hands at 0. Knots and bends, for it was never planed. */
  private rough(z0: number, z1: number, n: number, r: (z: number) => number, sides = 14) { const at = (z: number): [number, number] => [0.16 * Math.sin(z * 0.23) + 0.06 * Math.sin(z * 0.9), 0.13 * Math.sin(z * 0.31 + 1)], g = tube(Array.from({ length: n + 1 }, (_, i) => { const z = z0 + (z1 - z0) * i / n, [x, y] = at(z); return [x, y, z, r(z)] as [number, number, number, number]; }), sides), p = g.getAttribute('position'), v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const [x, y] = at(v.z), k = 1 + 0.13 * noise(Math.atan2(v.y - y, v.x - x) * 1.6, v.z * 0.7, 3) + 0.05 * noise(v.x * 5, v.y * 5, v.z * 2); p.setXYZ(i, x + (v.x - x) * k, y + (v.y - y) * k, v.z); } g.computeVertexNormals(); return g; }
  private pole() { const out = [this.rough(-8, STAVE, 60, z => 0.46 - 0.004 * (z + 8) + (z < -7 ? -0.1 : 0) + Math.max(0, noise(z * 0.55, 2, 2) - 0.45) * 0.3)]; for (const z of [-5.4, -1.8, 6, 12.8, 17]) for (const d of [0, 0.34]) out.push(tube([[0.16 * Math.sin(z * 0.23), 0.13 * Math.sin(z * 0.31 + 1), z + d, 0.53], [0.16 * Math.sin(z * 0.23), 0.13 * Math.sin(z * 0.31 + 1), z + d + 0.22, 0.53]], 14)); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.13 + (i % 3) * 0.05; out.push(tube([[Math.cos(a) * r * 1.4, Math.sin(a) * r * 1.4, STAVE - 0.6, r], [Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6, STAVE + 0.4 + (i % 4) * 0.45, 0.02]], 5)); } return out.map(g => finish(g, 0.95)); }
  private paddle() { const out = [this.rough(STAVE - 0.2, L - 7, 24, z => 0.37 - 0.003 * (z - STAVE))]; const g = tube(Array.from({ length: 15 }, (_, i) => { const u = i / 14; return [0, 0, L - 8.5 + u * 8.5, 0.34 + 1.15 * Math.sin(Math.min(1, u * 1.35) * 1.75) ** 1.5 * (u > 0.94 ? 0.82 : 1)] as [number, number, number, number]; }), 18), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const z = p.getZ(i), u = (z - L + 8.5) / 8.5, x = p.getX(i), k = 1 - 0.84 * Math.min(1, Math.max(0, u * 2.2)); p.setXYZ(i, x, p.getY(i) * k + 0.05 * noise(x * 2, z, 4), z + (u > 0.9 ? 0.5 * noise(x * 2.3, 1, 8) : 0)); } g.computeVertexNormals(); out.push(g); for (const z of [L - 8.2, L - 7.6, L - 1.3]) out.push(tube([[0, 0, z, 0.42 + (z > L - 3 ? 0.95 : 0)], [0, 0, z + 0.24, 0.42 + (z > L - 3 ? 0.95 : 0)]], 16)); const last = out.at(-1)!, q = last.getAttribute('position'); for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) * 0.2); last.computeVertexNormals(); return out.map(h => finish(h, 0.95)); }

  private timber(): MeshStandardNodeMaterial {
    void loadScans(); const m = new MeshStandardNodeMaterial(), P = T.positionGeometry, n = T.normalGeometry, rgb = (h: number) => uniform(new Color(h)) as N, r = T.length(P.xy), iron = smoothstep(0.02, 0.0, min(...[-5.4, -1.8, 6, 12.8, 17].map(z => abs(P.z.sub(z + 0.28)).sub(0.29))) as N).mul(smoothstep(0.46, 0.5, r)).toVar(), q = P.mul(vec3(1, 1, 0.3)), w0 = T.pow(abs(n), vec3(4)), w = w0.div(w0.x.add(w0.y).add(w0.z).max(1e-4)), slow = mx_noise_float(P.mul(0.5)).mul(0.5).add(0.5).toVar(), wood = readScan('wood', q, w, slow, 1.1), lum = dot(wood.c, vec3(0.3, 0.59, 0.11)).toVar();
    // Where he has been hacked: pale wood in a black pole, more and deeper the nearer it is to breaking.
    const cell = P.z.div(0.9).floor(), h = T.hash(cell.add(31)), hit = T.step(h, this.cuts.mul(0.85)).mul(smoothstep(4, 7, P.z)), wide = abs(T.fract(P.z.div(0.9)).sub(0.5).add(P.x.mul(h.sub(0.5)).mul(0.9))).add(mx_noise_float(P.mul(4)).mul(0.05)), side = T.sin(T.atan(P.y, P.x).add(h.mul(6.3))), notch = smoothstep(0.17, 0.09, wide).mul(smoothstep(0.1, 0.5, side)).mul(hit).toVar();
    let c = mix(rgb(0x0f0c0a), rgb(0x5b4938), lum.mul(0.85).add(slow.mul(0.2)).clamp(0, 1)) as N; c = mix(c, c.mul(1.7), smoothstep(-6, -3.4, P.z).mul(smoothstep(4.5, 2.5, P.z)).mul(0.6)); c = mix(c, mix(rgb(0x6a4c30), rgb(0xc79a68), lum), notch); c = mix(c, mix(rgb(0x18110d), rgb(0x5e3a22), smoothstep(-0.1, 0.5, mx_noise_float(P.mul(6)))), iron); const wet = smoothstep(14, 30, P.z).mul(iron.oneMinus()); c = mix(c, c.mul(0.5), wet.mul(0.8));
    m.colorNode = c; m.roughnessNode = mix(mix(wood.r.mul(0.6).add(0.38), float(0.25), wet.mul(slow.mul(0.5).add(0.4))), float(0.5), iron); m.metalnessNode = iron.mul(0.6); m.normalNode = T.transformNormalToView(normalize(n.sub(wood.g.mul(0.9)))); m.name = 'charon:oar'; return m;
  }

  /** One wheel: tongues that run round the socket and are pulled out behind as he turns his head. */
  private flame(i: number): MeshBasicNodeMaterial {
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2, fog: false }), p = T.uv().sub(0.5).mul(2), t = this.time.mul(i ? 1.07 : 1).add(i * 7), r = T.length(p), a = T.atan(p.y, p.x), run = a.add(t.mul(i ? -2.6 : 2.6)), lick = mx_noise_float(vec3(T.cos(run).mul(1.7), T.sin(run).mul(1.7), r.mul(4).sub(t.mul(3.1)))).mul(0.5).add(mx_noise_float(vec3(T.cos(run).mul(4.6), T.sin(run).mul(4.6), r.mul(8).sub(t.mul(5)))).mul(0.3)), up = p.y.max(0).mul(0.16), d = r.sub(0.3).sub(lick.mul(0.17)).sub(up.mul(lick.add(0.7))), ring = smoothstep(0.0, 0.05, d.add(0.09)).mul(smoothstep(0.24, 0.0, d)), core = smoothstep(0.075, 0.0, abs(d.sub(0.005))), k = this.fury[i], edge = smoothstep(1, 0.75, r);
    m.colorNode = vec3(1.9, 0.34, 0.04).mul(ring.mul(0.6)).add(vec3(2.3, 1.0, 0.24).mul(core)).add(vec3(0.5, 0.09, 0.015).mul(smoothstep(0.85, 0.2, r)).mul(0.35)).mul(k).mul(edge).mul(lick.mul(0.6).add(1)); m.opacityNode = max(ring, core).mul(edge).mul(min(k, 1)); m.name = `charon:wheel-${i}`; return m;
  }

  update(_sim: Sim, dt: number) {
    const g = this.g, t = g.tip, d = this.w.set(t.d.x, t.d.y, t.d.z); this.time.value += dt; if (d.lengthSq() < 0.01) d.copy(Z1); d.normalize(); const long = g.blade > 0.5 ? L : STAVE; this.v.set(t.p.x, t.p.y, t.p.z).addScaledVector(d, -long); this.q.setFromUnitVectors(Z1, d);
    const roll = g.act?.kind === 'sweep' ? 1.35 : 0; this.q.multiply(this.q2.setFromAxisAngle(Z1, roll)); this.shaft.position.copy(this.v); this.shaft.quaternion.copy(this.q); this.cuts.value = g.phase === 'deck' ? g.cuts / K.open : g.phase === 'hull' || g.ride?.id === 'stave' ? 0.25 + 0.75 * g.cuts / K.spent : 0.6;
    // The blade: it breaks off where he has been cutting, and turns over once in the air on its way to the river.
    if (g.blade > 0.5) { this.fall = -1; this.blade.visible = true; this.blade.position.copy(this.v); this.blade.quaternion.copy(this.q); this.at.copy(this.v); this.gone.copy(d); } else { if (this.fall < 0) this.fall = 0; this.fall += dt; const f = this.fall; this.blade.visible = f < 2.6; const mid = this.v.copy(this.at).addScaledVector(this.gone, 34); mid.x += f * 5; mid.y += f * 7 - f * f * 8; this.q2.setFromAxisAngle(UP, f * 1.1).multiply(this.q.setFromAxisAngle(V(1), f * 1.9)).multiply(this.q.clone().setFromUnitVectors(Z1, this.gone)); this.blade.quaternion.copy(this.q2); this.blade.position.copy(mid).sub(this.v.set(0, 0, 34).applyQuaternion(this.q2)); }
    const H: Matrix4 = this.him.head; this.wheels.forEach((o, i) => { const s = i ? -1 : 1, on = (i ? 1 : g.wheels > 1 ? 1 : 0) * (1 - 0.92 * g.stilled) * (g.phase === 'sleep' ? 0.6 : 1), u = this.fury[i]; u.value += (on * (0.8 + 0.5 * g.frame.jaw) - u.value) * (1 - Math.exp(-dt * (on ? 2 : 5))); o.visible = u.value > 0.01 && this.him.ready; if (!o.visible) return; this.v.set(EYE.x * s * 1.12 + ASKEW, EYE.y - 12.4, EYE.z - 0.6 + 0.95).applyMatrix4(H); o.position.copy(this.v); o.quaternion.setFromRotationMatrix(H).multiply(this.q2.setFromAxisAngle(UP, s * 0.38)); });
  }
}
export const charonOar = (g: Charon, him: Ferryman): CharonPart => new Oar(g, him);
