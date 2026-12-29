import { BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, Vector3, type MeshStandardMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Asterion } from '../../../sim/guardians/asterion.ts';
import { film, skinOf, type Film } from '../../horde/film.ts';
import { cl, hash, sm, UP, V } from './body-rig.ts';
type N = any; const { abs, attribute, dot, faceDirection, float, Fn, ivec2, mix, mx_noise_float, normalGeometry, normalLocal, positionGeometry, smoothstep, step, texture, textureLoad, uv, varying, vec3, vec4 } = TSL as unknown as Record<keyof typeof TSL, N>;

const COUNT = 14, WANT = /^shade\/(flee|run|writhe|lie|fall)$/;
/** "Seven youths and seven girls", grey and hooded, with nothing where a face would be. One draw: every one is two halves, so that a horn can take him apart. */
export class Souls {
  readonly mesh: Mesh; private F: Film; private all: InstancedInterleavedBuffer; private g: Asterion; /** How many are in two pieces. */ private lower = 0; private phase = new Float32Array(COUNT); private fell = new Float32Array(COUNT).fill(-1); private was = Array.from({ length: COUNT }, () => V());
  constructor(g: Asterion) {
    this.g = g; const src = skinOf('shade-far'), F = this.F = film('shade-far', c => WANT.test(c)), geo = new InstancedBufferGeometry(), n = COUNT * 2, hood = shroud(src.geometry, F); geo.setIndex(hood.index); for (const [k, v] of Object.entries(hood.attributes)) geo.setAttribute(k, v as never); geo.instanceCount = n;
    // One buffer for all five: a GPU takes eight at most.
    this.all = new InstancedInterleavedBuffer(new Float32Array(n * 20), 20, 1); ['sFrame', 'sLook', 'sX', 'sY', 'sZ'].forEach((k, i) => geo.setAttribute(k, new InterleavedBufferAttribute(this.all, 4, i * 4)));
    const old = src.material as MeshStandardMaterial, m = new MeshStandardNodeMaterial({ side: DoubleSide }), f = attribute('sFrame', 'vec4') as N, L = attribute('sLook', 'vec4') as N, R = ['sX', 'sY', 'sZ'].map(k => attribute(k, 'vec4') as N), rest = varying(attribute('sRest', 'vec4')) as N, look = varying(L) as N;
    m.positionNode = Fn(() => {
      const ji = attribute('skinIndex', 'uvec4') as N, jw = attribute('skinWeight', 'vec4') as N, line = (k: number): N => { const s = vec4(0).toVar(); for (const c of ['x', 'y', 'z', 'w']) { const x = ji[c].toInt().mul(3).add(k), at = (r: N): N => textureLoad(F.tex, ivec2(x, r.toInt())), a = f.x.floor(), b = f.y.floor(); s.addAssign(mix(mix(at(a), at(a.add(1)), f.x.sub(a)), mix(at(b), at(b.add(1)), f.y.sub(b)), f.z).mul(jw[c])); } return s; }, r = [line(0), line(1), line(2)];
      const p = vec4(positionGeometry, 1), q = vec4(normalGeometry, 0), a = vec4(dot(r[0], p), dot(r[1], p), dot(r[2], p), 1), b = vec4(dot(r[0], q), dot(r[1], q), dot(r[2], q), 0); normalLocal.assign(vec3(dot(R[0], b), dot(R[1], b), dot(R[2], b)).normalize()); return vec3(dot(R[0], a), dot(R[1], a), dot(R[2], a));
    })();
    const n1 = (mx_noise_float(rest.xyz.mul(7).add(look.w.mul(31))) as N).mul(0.5).add(0.5), n2 = (mx_noise_float(rest.xyz.mul(vec3(60, 22, 60))) as N).mul(0.5).add(0.5), c = old.map ? (texture(old.map) as N).sample(uv()) : vec4(0.4), lum = dot(c.rgb, vec3(0.3, 0.59, 0.11)), cloth = rest.w, cut = rest.y.sub(1.02).add(n1.sub(0.5).mul(0.22));
    // `y`: 1 the upper half, -1 the lower, 0 whole. `z`: how much blood.
    const torn = smoothstep(0.17, 0.0, abs(cut)).mul(abs(look.y)), hem = step(0.5, cloth).mul(step(rest.y, n2.mul(0.22).add(0.86).add(n1.mul(0.12)))); m.maskNode = look.y.mul(cut).greaterThanEqual(0).and(hem.lessThan(0.5)).and(cloth.greaterThan(0.5).or(c.a.greaterThan(0.4)));
    const inside = step(faceDirection, 0).mul(abs(look.y)), blood = smoothstep(0.55, 0.62, n1.mul(0.7).add(n2.mul(0.2)).add(look.z.mul(0.36)).sub(0.12)).mul(step(0.01, look.z)), body = mix(vec3(0.16, 0.155, 0.15).mul(lum.mul(1.5).add(0.35)), vec3(0.05, 0.047, 0.046).mul(n2.mul(1).add(0.45)), cloth).mul(n1.mul(0.6).add(0.65)), hollow = step(0.5, cloth).mul(step(faceDirection, 0));
    m.colorNode = mix(mix(body, vec3(0.006), hollow.mul(0.9)), vec3(0.034, 0.005, 0.004).mul(n2.mul(1.1).add(0.4)), max3(torn, inside, blood)); m.roughnessNode = mix(float(0.85), float(0.5), max3(torn, inside, blood)); m.metalnessNode = float(0); if (old.normalMap) m.normalMap = null;
    this.mesh = new Mesh(geo, m); this.mesh.name = 'asterion-souls'; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); }
  private row(clip: string, sec: number, hold = false) { const r = this.F.row.get(`shade/${clip}`)!, u = hold ? cl(sec / r.dur, 0, 0.999) : ((sec / r.dur) % 1 + 1) % 1; return r.at + u * r.n; }
  update(time: number, dt: number) {
    const S = this.g.souls; this.mesh.visible = S.length > 0; if (!S.length) return; void time; this.lower = 0;
    for (let i = 0; i < COUNT; i++) {
      const s = S[i]; if (!s) { this.set(i, 0, 0, 0, 0, 0, null); continue; } const seed = hash(i + 3), W = this.was[i];
      if (s.dead < 0) { const v = Math.hypot(s.p.x - W.x, s.p.z - W.z), run = v > 0.001 && dt > 0; W.set(s.p.x, 0, s.p.z); this.phase[i] += run ? Math.min(v, 0.4) : 0; this.fell[i] = -1; const fast = i % 3 !== 0, stride = fast ? 2.191 / 1.467 : 1.548 / 0.8; a.set(s.p.x, s.p.y, s.p.z); q.setFromAxisAngle(UP, s.yaw); M.compose(a, q, k.set(0.86, 0.94 + seed * 0.14, 0.86)); const f = this.row(fast ? 'flee' : 'run', this.phase[i] / stride + seed); this.set(i, f, f, 0, 0, 0.12 * seed, M); continue; }
      // Caught. On the horns he comes in two; under the fists he is spread on the floor; else he goes over the walls whole.
      const t = s.dead, how = i % 5 < 2 ? 'torn' : i % 5 === 2 ? 'flat' : 'whole', air = s.p.y > 0.02, sp = Math.hypot(s.vel.x, s.vel.z); if (!air && t > 0.2 && this.fell[i] < 0) this.fell[i] = t; const land = this.fell[i] < 0 ? 0 : sm((t - this.fell[i]) / 0.3), end = this.fell[i] < 0 ? t : Math.min(t, this.fell[i] + 0.25); if (air && sp > 0.1) W.set(s.vel.x / sp, 1, s.vel.z / sp); else if (W.y < 0.5) W.set(Math.sin(seed * 6), 1, Math.cos(seed * 6));
      const f0 = this.row('fall', 0.4 + t * 1.6 + seed), f1 = this.row('lie', seed * 5, true), half = (j: number, side: number) => {
        const spin = (how === 'flat' ? 1.5 : 7 + seed * 5) * end * (side < 0 ? -0.7 : 1), way = side === 0 ? 0 : side * 1.3 * Math.min(t, 0.9), lift = side > 0 ? Math.max(0, Math.sin(Math.min(1, t / 0.9) * Math.PI)) * 1.1 : 0; axis.set(W.z, 0, -W.x).normalize(); q.setFromAxisAngle(UP, s.yaw + side * land * 0.7); qa.setFromAxisAngle(axis, spin); qa.slerp(I, land); const mid = side > 0 ? 1.3 : side < 0 ? 0.55 : 1;
        a.set(0, mid, 0).applyQuaternion(q).applyQuaternion(qa).multiplyScalar(-1); a.x += s.p.x + W.x * way - W.z * way * 0.6; a.z += s.p.z + W.z * way + W.x * way * 0.6; a.y += s.p.y + lift + mid * (1 - land) + land * mid; const sq = how === 'flat' ? 1 - 0.55 * sm(t / 0.12) : 1; M.compose(a, qa.multiply(q), k.set(0.88 * (2 - sq), sq, 0.88 * (2 - sq))); this.set(j, f0, f1, sm(land * 1.1 + (how === 'flat' ? t * 4 : 0)), side, how === 'whole' ? 0.3 + land * 0.15 : 1, M);
      }; if (how === 'torn') { half(i, 1); half(COUNT + this.lower++, -1); } else half(i, 0);
    }
    (this.mesh.geometry as InstancedBufferGeometry).instanceCount = COUNT + this.lower; this.all.needsUpdate = true;
  }
  private set(j: number, f0: number, f1: number, m: number, side: number, blood: number, at: Matrix4 | null) { const A = this.all.array as Float32Array, o = j * 20; A[o] = f0; A[o + 1] = f1; A[o + 2] = m; A[o + 4] = 0; A[o + 5] = side; A[o + 6] = blood; A[o + 7] = hash(j % COUNT); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) A[o + 8 + r * 4 + c] = at ? at.elements[r + c * 4] : r === 1 && c === 3 ? -50 : 0; }
}
const a = V(), k = V(), axis = V(), q = new Quaternion(), qa = new Quaternion(), I = new Quaternion(), M = new Matrix4(), max3 = (x: N, y: N, z: N): N => (TSL.max as unknown as N)((TSL.max as unknown as N)(x, y), z);
/** The thin body with a hood and a torn mantle sewn on, all in the packed numbers its bones expect. `sRest`: where each place is on a standing man, and 1 for cloth. */
function shroud(g: BufferGeometry, F: Film): BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), t = g.getAttribute('uv'), j = g.getAttribute('skinIndex'), w = g.getAttribute('skinWeight'), head = F.names.indexOf('Head'), chest = F.names.indexOf('Chest'), arm = ['LeftArm', 'RightArm'].map(x => F.names.indexOf(x)), at = new Matrix4().fromArray(F.inverses, F.names.indexOf('Hips') * 16).premultiply(new Matrix4().makeTranslation(0, 0.95, -0.01)), back = at.clone().invert(), H = V().setFromMatrixPosition(F.binds[head]).applyMatrix4(at), C = V().setFromMatrixPosition(F.binds[chest]).applyMatrix4(at);
  const P: number[] = [], O: number[] = [], T: number[] = [], J: number[] = [], W: number[] = [], R: number[] = [], X = Array.from(g.index!.array), v = V(), num = p.count; for (let i = 0; i < num; i++) { v.fromBufferAttribute(p, i); P.push(v.x, v.y, v.z); v.applyMatrix4(at); R.push(v.x, v.y, v.z, 0); O.push(n.getX(i), n.getY(i), n.getZ(i)); T.push(t.getX(i), t.getY(i)); for (let c = 0; c < 4; c++) { J.push(j.getComponent(i, c)); W.push(w.getComponent(i, c)); } }
  const COLS = 16, rings: [number, number, number, number, number][] = [[0.27, 0.02, 0.02, 0.05, 1], [0.245, 0.095, 0.11, 0.03, 1], [0.17, 0.135, 0.15, 0.015, 1], [0.05, 0.14, 0.155, 0.01, 1], [-0.06, 0.135, 0.14, 0.02, 0.6], [-0.13, 0.2, 0.15, 0.01, 0.1], [-0.22, 0.27, 0.18, 0.01, 0], [-0.42, 0.29, 0.21, 0.01, 0], [-0.68, 0.27, 0.22, 0.02, 0]], base = P.length / 3;
  rings.forEach(([y, rx, rz, z, h], r) => { for (let i = 0; i <= COLS; i++) { const open = r > 5 ? 0.12 : r > 4 ? 0.3 : 0.62, e = (i / COLS) * (Math.PI * 2 - open * 2) + open, s = Math.sin(e), c = -Math.cos(e), fold = 1 + (r > 4 ? 0.09 * Math.sin(i * 2.4 + r) : 0); v.set(H.x + s * rx * fold, H.y + y, H.z + z + c * rz * fold); R.push(v.x, r > 4 ? v.y : 1.5, v.z, 1); const o = v.clone().applyMatrix4(back); P.push(o.x, o.y, o.z); O.push(s * 0.9, y > 0.2 ? 0.7 : 0.2, c * 0.9); T.push(i / COLS, r / 9); const side = r > 4 ? cl(Math.abs(s) * 0.55) * cl((r - 4) / 2) * (r > 6 ? 0.5 : 1) : 0; J.push(head, chest, arm[s < 0 ? 0 : 1], 0); W.push(h, (1 - h) * (1 - side), (1 - h) * side, 0); } });
  void C; for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < COLS; i++) { const x = base + r * (COLS + 1) + i; X.push(x, x + 1, x + COLS + 1, x + 1, x + COLS + 2, x + COLS + 1); }
  const G = new BufferGeometry(); G.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); G.setAttribute('normal', new BufferAttribute(new Float32Array(O), 3)); G.setAttribute('uv', new BufferAttribute(new Float32Array(T), 2)); G.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(J), 4)); G.setAttribute('skinWeight', new BufferAttribute(new Float32Array(W), 4)); G.setAttribute('sRest', new BufferAttribute(new Float32Array(R), 4)); G.setIndex(X); return G;
}
export type { Vector3 };
