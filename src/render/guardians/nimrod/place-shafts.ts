import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Sphere, Vector3, BufferAttribute } from 'three/webgpu';
import type { Nimrod } from '../../../sim/guardians/nimrod.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import type { Shaft } from '../../../sim/guardians/nimrod/plan.ts';
import { rng } from '../../../sim/math.ts';
import { BRONZE, burnt, CORE, Mason, now, put, STONE, T, turn, wob, WOOD, type Q } from './place-stuff.ts';
import type { Spray } from './place-spray.ts';
import { mx_noise_float } from '../../noise.ts';
const { attribute, color, cos, float, max, mix, normalize, positionGeometry, select, sin, smoothstep, varyingProperty, vec3, Fn } = T, SLOTS = 11;

/** A mast for an arrow: bronze head below, rope and bronze bands up the stem for hands to find, three vanes at the top. Cut in lengths that part when it breaks. */
function arrow() {
  const M = new Mason(77), r = rng(3), K = 12, V = (a: number, q: number, y: number) => { const s = 1 + wob(Math.sin(a) * 2, y * 0.25, Math.cos(a) * 2) * 0.05; return new Vector3(Math.sin(a) * q * s, y, Math.cos(a) * q * s); };
  const tube = (y0: number, y1: number, q0: number, q1: number, mat: number, jag = 0, ao = 1) => { const m = Math.max(1, Math.round((y1 - y0) / 1.2)); for (let j = 0; j < m; j++) for (let i = 0; i < K; i++) { const a = i / K * 6.2832, b = (i + 1) / K * 6.2832, u = j / m, w = (j + 1) / m, e = (t: number, x: number) => y0 + (y1 - y0) * t + (t === 0 || t === 1 ? Math.sin(x * 5 + y0) * jag : 0), q = (t: number) => q0 + (q1 - q0) * t, A = V(a, q(u), e(u, a)), B = V(b, q(u), e(u, b)), C = V(b, q(w), e(w, b)), D = V(a, q(w), e(w, a)); M.tri(A, B, C, mat, [ao, ao, ao]); M.tri(A, C, D, mat, [ao, ao, ao]); } };
  const cap = (y: number, q: number, up: number, jag: number) => { for (let i = 0; i < K; i++) { const a = i / K * 6.2832, b = (i + 1) / K * 6.2832, A = V(a, q, y + Math.sin(a * 5 + y) * jag), B = V(b, q, y + Math.sin(b * 5 + y) * jag), c = new Vector3(0, y + up * 0.7, 0); if (up > 0) M.tri(A, B, c, CORE); else M.tri(B, A, c, CORE); } };
  // The head, all but its shoulders under the floor.
  tube(-5.4, -2.2, 0.03, 0.75, BRONZE); tube(-2.2, 1.1, 0.75, 0.97, BRONZE); tube(1.1, 1.35, 1.0, 1.0, BRONZE); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4, b = (q: number, y: number, o: number) => new Vector3(Math.sin(a) * q + Math.cos(a) * o, y, Math.cos(a) * q - Math.sin(a) * o); for (const s of [-1, 1]) { const A = b(0.05, -5.2, 0), B = b(1.5, -1.2, 0), C = b(1.25, 0.9, 0), D = b(0.8, 0.2, s * 0.2), E2 = b(0.4, -3.4, s * 0.16); for (const [x, y, z] of [[A, B, E2], [B, C, D], [B, D, E2]]) if (s > 0) M.tri(x, y, z, BRONZE, undefined, [0.6, 0.9, 0]); else M.tri(x, z, y, BRONZE, undefined, [0.6, 0, 0.9]); } } M.end(r());
  const cuts = [1.1, 3.3, 5.4, 7.6, 9.4, 12.6]; for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i], b = cuts[i + 1]; tube(a, b, 0.88 - i * 0.03, 0.86 - i * 0.03, WOOD, 0.3); cap(b, 0.86, 1, 0.3); cap(a, 0.86, -1, 0.3);
    for (const y of [a + 0.75, a + 1.7]) if (y < 9.2) for (const d of [0, 0.13, 0.26]) tube(y + d, y + d + 0.12, 0.99, 0.97, d === 0.13 ? BRONZE : CORE); if (i >= 3) for (let v = 0; v < 3; v++) { const t = v * 2.094 + 0.5, P = (q: number, y: number, o: number) => new Vector3(Math.sin(t) * q + Math.cos(t) * o, y, Math.cos(t) * q - Math.sin(t) * o), n = 7; for (let k = 0; k < n; k++) { const y0 = a + (b - a) * k / n + 0.02, y1 = a + (b - a) * (k + 0.86) / n, f = (y: number) => 0.8 + Math.min(1.9, Math.max(0, (y - 7.4) * 1.3)) * (y > 11.6 ? 0.8 : 1), nip = 0.9 + r() * 0.12; for (const s of [-1, 1]) { const A = P(0.7, y0, s * 0.05), B = P(f(y0) * nip, y0 + 0.5, s * 0.02), C = P(f(y1) * nip, y1 + 0.5, s * 0.02), D = P(0.7, y1, s * 0.05); if (s > 0) { M.tri(A, B, C, STONE, [0.5, 1, 1], [0, 0.5, 0.5]); M.tri(A, C, D, STONE, [0.5, 1, 0.5]); } else { M.tri(A, C, B, STONE, [0.5, 1, 1], [0, 0.5, 0.5]); M.tri(A, D, C, STONE, [0.5, 0.5, 1]); } } } } M.end(r()); }
  return M;
}
interface Slot { of: Shaft | null; broke: number; fell: number }
export class Shafts {
  root = new Group(); private stems: Mesh; private slots: Slot[] = Array.from({ length: SLOTS }, () => ({ of: null, broke: -1, fell: 0 })); private a = new Float32Array(SLOTS * 4); private b = new Float32Array(SLOTS * 4); private c = new Float32Array(SLOTS * 4); private at: InstancedBufferAttribute[] = [];
  constructor() {
    for (const d of [this.a, this.b, this.c]) { const q = new InstancedBufferAttribute(d, 4); q.setUsage(DynamicDrawUsage); this.at.push(q); }
    const give = (g: InstancedBufferGeometry) => { this.at.forEach((q, i) => g.setAttribute(['iA', 'iB', 'iC'][i], q)); g.instanceCount = SLOTS; g.boundingSphere = new Sphere(new Vector3(), 400); return g; };
    // iA: x, z, turn, lean. iB: seconds until it lands, blood, seconds since it broke, there or not. iC: seconds since it landed.
    const A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), C = attribute('iC', 'vec4'), Y = vec3(0, 1, 0), hinge = vec3(cos(A.z), 0, sin(A.z)), axis = turn(Y, hinge, A.w), above = max(0, B.x).mul(104);
    const g = arrow().geometry({ iZ: { size: 1, data: new Array(SLOTS).fill(0) } }) as InstancedBufferGeometry; give(g); const mat = burnt(() => {
      const pos = attribute('position', 'vec3'), pc = attribute('aPc', 'vec4'), s = pc.w, t = max(0, B.z).toVar(), quiver = sin(C.x.mul(52)).mul(C.x.mul(-4.5).exp()).mul(0.035).mul(select(B.x.greaterThan(0), float(0), float(1))), R = (v: Q) => turn(turn(v, Y, A.z), hinge, A.w.add(quiver)), ax = normalize(vec3(s.sub(0.5), 0.2, cos(s.mul(40)))), W = (v: Q) => turn(R(v), ax, t.mul(s.mul(4).add(1.5)));
      const c = R(pc.xyz).add(vec3(A.x, 0, A.y)).add(axis.mul(above)).add(vec3(sin(s.mul(31)), 0, cos(s.mul(57))).mul(t.mul(5))).add(Y.mul(t.mul(s.mul(6).add(2)).sub(t.mul(t).mul(8)))); return { pos: c.add(W(pos.sub(pc.xyz)).mul(B.w).mul(smoothstep(3, 2.5, t))), X: W(vec3(1, 0, 0)), Y: W(Y), P: pos, seed: A.z, fire: B.y, heat: 0 };
    }, { name: 'shafts', gore: true, thin: true }); this.root.add(this.stems = put(g, mat));
    // What follows it down: blood drawn out into threads.
    const quad = (p: number[]) => { const q = new InstancedBufferGeometry(); q.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); q.setAttribute('normal', new BufferAttribute(new Float32Array(p.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return give(q); }, tail: number[] = []; for (const [x, z] of [[1, 0], [0, 1]]) tail.push(-x, 0, -z, x, 0, z, x, 1, z, -x, 0, -z, x, 1, z, -x, 1, -z);
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: 2 }), p = varyingProperty('vec4', 'vT'); m.positionNode = Fn(() => { const q = positionGeometry; p.assign(vec3(q.x.add(q.z), q.y, B.x).xyzz); return vec3(A.x, 0, A.y).add(axis.mul(above.add(4).add(q.y.mul(46)))).add(vec3(q.x, 0, q.z).mul(1.7)).mul(select(B.x.greaterThan(0), B.w, float(0))); })();
    const thread = smoothstep(0.2, 0.75, mx_noise_float(vec3(p.x.mul(5.5), p.y.mul(3.5).add(now.mul(9)), A.z)).add(0.42).sub(p.y.mul(0.55)).sub(p.x.abs().mul(0.35))); m.colorNode = mix(color(0x2a0204), color(0x7d0d0c), thread); m.opacityNode = thread.mul(p.y.oneMinus()).mul(0.9); const threads = new Mesh(quad(tail), m); threads.frustumCulled = false; this.root.add(threads);
    // And what gathers under it.
    const disc: number[] = [], K = 26; for (let i = 0; i < K; i++) { const a = i / K * 6.2832, b = (i + 1) / K * 6.2832; disc.push(0, 0, 0, Math.sin(a), 0, Math.cos(a), Math.sin(b), 0, Math.cos(b)); }
    const l = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), q = varyingProperty('vec3', 'vD'), full = varyingProperty('float', 'vF'); l.positionNode = Fn(() => { const d = positionGeometry; q.assign(vec3(d.x, d.z, A.z)); full.assign(B.y); return vec3(A.x.add(d.x.mul(4.2)), 0.035, A.y.add(d.z.mul(4.2))).mul(select(B.x.lessThanEqual(0).and(B.z.lessThan(0)), B.w, float(0))); })();
    const d = q.xy.length().add(mx_noise_float(vec3(q.xy.mul(2.3), q.z)).mul(0.24)).add(mx_noise_float(vec3(q.xy.mul(7), q.z)).mul(0.07)), reach = full.sqrt().mul(0.72).add(0.12); l.colorNode = mix(color(0x3d0405), color(0x110102), smoothstep(reach, reach.mul(0.55), d)); l.roughnessNode = float(0.09); l.metalnessNode = float(0); l.opacityNode = smoothstep(reach, reach.sub(0.05), d).mul(0.96); const pool = new Mesh(quad(disc), l); pool.frustumCulled = false; pool.receiveShadow = true; this.root.add(pool);
  }
  event(e: GuardianEvent, g: Nimrod, sp: Spray) { if (e.what !== 'shaft' && e.what !== 'shaft-breaks') return; const p = g.mine(e.p); sp.burst(p.x, 0.4, p.z, { n: e.what === 'shaft' ? 40 : 26, up: 7, out: 6, size: 0.26, hot: 0, r: 1.2 }); sp.puff(p.x, 0.5, p.z, 5, 2, 3.6); }
  update(g: Nimrod, dt: number) {
    let any = false; for (const s of this.slots) if (s.of && !g.shafts.includes(s.of)) { s.of = null; s.broke = s.fell >= 0 ? 0 : 9; }
    for (const q of g.shafts) { let held = false; for (const s of this.slots) if (s.of === q) held = true; if (!held) for (const s of this.slots) if (!s.of && (s.broke < 0 || s.broke > 3)) { s.of = q; s.broke = -1; s.fell = -1; break; } }
    for (let i = 0; i < SLOTS; i++) {
      const s = this.slots[i], q = s.of, k = i * 4; if (q) { const left = q.down ? 0 : Math.max(0.0001, q.land - q.t); if (q.down) s.fell = Math.max(0, s.fell) + dt; this.a[k] = q.p.x; this.a[k + 1] = q.p.z; this.a[k + 2] = q.yaw; this.a[k + 3] = q.lean * (q.down ? 0.28 : 0.28); this.b[k] = left; this.b[k + 1] = q.down ? q.blood : 0.35; this.b[k + 2] = -1; this.b[k + 3] = left < 1.25 ? 1 : 0; this.c[k] = Math.max(0, s.fell); any = true; }
      else if (s.broke >= 0 && s.broke < 3.2) { s.broke += dt; this.b[k] = 0; this.b[k + 2] = s.broke; any = true; } else this.b[k + 3] = 0;
    }
    this.root.visible = any; this.stems.castShadow = g.shafts.length > 0 && g.phase !== 'babel' && g.phase !== 'horn'; if (any) for (const q of this.at) q.needsUpdate = true;
  }
}
