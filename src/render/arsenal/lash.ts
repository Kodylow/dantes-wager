import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, TorusGeometry, Vector3 } from 'three/webgpu';
import { attribute, float, mix, smoothstep, vec3 } from 'three/tsl';
import type { V3 } from '../../sim/types.ts';
import { Strand, type Crack, type Led } from './strand.ts';
import { mx_noise_float } from '../noise.ts';
import { forged } from './forged.ts';

const AROUND = 12, ALONG = 4;
import { collar, IRON, LINK as ONE, link } from '../warrior/links.ts';
/** The chain that held a dog with three heads is heavier than one that hangs in a well: how much bigger its links are, and the piece of collar at its end. */
const BIG = 1.36, LINK = ONE * BIG, TEETH = 1.75;
/** What a lash is made of. A devil's scourge is black hide with iron in it; the chain of the gate is wrought links, with what is left of Cerberus' collar at its end. */
export interface Make { len: number; /** Radius at the hand and at the tip. */ r: [number, number]; colour: number; dark: number; rough: number; metal: number; barbs: number; /** Share that hangs when idle. */ rest: number; /** Held in loops, or by a stock. */ loops: boolean; /** Not a rope at all but wrought links. */ links?: boolean }
export const CHAIN: Make = { len: 11.4, r: [0.012, 0.012], colour: 0x5a5450, dark: 0x080605, rough: 0.5, metal: 0.9, barbs: 0, rest: 0.22, loops: false, links: true };
export const SCOURGE: Make = { len: 5.2, r: [0.034, 0.012], colour: 0x3a2a22, dark: 0x080605, rough: 0.55, metal: 0.1, barbs: 13, rest: 0.62, loops: false };

const mats = new Map<string, MeshStandardNodeMaterial>();
/** Three strands twisted, in colour and in shape; `lay` = (along the rope in metres, around it 0 to 1, height of the strand 0 to 1). */
function material(m: Make) {
  const key = `${m.colour}`, had = mats.get(key); if (had) return had;
  const a = new MeshStandardNodeMaterial(), lay = attribute<'vec3'>('lay', 'vec3'), fibre = mx_noise_float(vec3(lay.x.mul(260).add(lay.y.mul(40)), lay.y.mul(18), 0)).mul(0.5).add(0.5), worn = mx_noise_float(lay.x.mul(3.1)).mul(0.5).add(0.5);
  const c = new Color(m.colour), d = new Color(m.dark), groove = smoothstep(0.05, 0.75, lay.z);
  a.colorNode = mix(vec3(d.r, d.g, d.b), vec3(c.r, c.g, c.b), groove).mul(mix(float(0.72), float(1.18), fibre)).mul(mix(float(0.7), float(1.05), worn));
  a.roughnessNode = float(m.rough).mul(mix(float(0.88), float(1.06), fibre)).clamp(0, 1); a.metalnessNode = float(m.metal); mats.set(key, a); return a;
}
/** The scourges of the demons that are here, by whose they are, for whoever takes one from its owner. */
export const LASHES = new Map<string, Lash>();
/** A rope that is a rope: twisted, simulated, held in loops, and thrown by the sim's own times. */
export class Lash {
  root = new Group(); strand: Strand; private geo = new BufferGeometry(); private make: Make; private pos: Float32Array; private nor: Float32Array; private rings: number; private loops: Mesh[] = []; private barbs: Mesh[] = []; private stock: Mesh | null = null; private iron: InstancedMesh | null = null; private end: Group | null = null;
  constructor(make: Make = CHAIN) {
    this.make = make; this.strand = new Strand(make.len, make.rest, 64); if (make.links) { this.rings = 0; this.pos = this.nor = new Float32Array(0); this.iron = new InstancedMesh(link(), IRON(), Math.ceil(make.len / LINK) + 1); this.iron.instanceMatrix.setUsage(DynamicDrawUsage); this.iron.frustumCulled = false; this.iron.castShadow = this.iron.receiveShadow = true; const teeth = new Mesh(collar(), IRON()); teeth.scale.setScalar(TEETH); teeth.castShadow = teeth.receiveShadow = true; this.end = forged('hook', teeth); this.root.add(this.iron, this.end); return; } this.rings = (this.strand.n - 1) * ALONG + 1; const R = this.rings, N = AROUND;
    this.pos = new Float32Array(R * N * 3); this.nor = new Float32Array(R * N * 3); const lay = new Float32Array(R * N * 3), idx: number[] = [];
    for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) { const s = i / (R - 1) * make.len, k = i * N + j; lay.set([s, j / N, this.ply(s, j)], k * 3); if (i < R - 1) { const b = i * N + (j + 1) % N; idx.push(k, b, k + N, b, b + N, k + N); } }
    const P = new BufferAttribute(this.pos, 3), Q = new BufferAttribute(this.nor, 3); P.setUsage(DynamicDrawUsage); Q.setUsage(DynamicDrawUsage); this.geo.setAttribute('position', P); this.geo.setAttribute('normal', Q); this.geo.setAttribute('lay', new BufferAttribute(lay, 3)); this.geo.setIndex(idx);
    const m = new Mesh(this.geo, material(make)); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.root.add(m);
    // The part not let out hangs from the fist in loops.
    if (make.loops) for (let i = 0; i < 4; i++) { const g = new TorusGeometry(0.105 + i * 0.012, make.r[0] * 1.05, 8, 40), n = g.attributes.position.count, l = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const u = g.attributes.uv.getX(k), v = g.attributes.uv.getY(k); l.set([u * 0.7, v, Math.abs(Math.sin((u * 40 + v) * Math.PI * 1.5))], k * 3); } g.setAttribute('lay', new BufferAttribute(l, 3)); const o = new Mesh(g, m.material); o.castShadow = true; this.loops.push(o); this.root.add(o); }
    if (!make.loops) { const g = new CylinderGeometry(0.024, 0.03, 0.42, 14, 1); g.translate(0, -0.12, 0); g.rotateX(Math.PI / 2); const n = g.attributes.position.count, l = new Float32Array(n * 3); for (let k = 0; k < n; k++) l.set([g.attributes.position.getZ(k), g.attributes.uv.getX(k), 0.6], k * 3); g.setAttribute('lay', new BufferAttribute(l, 3)); this.stock = new Mesh(g, m.material); this.stock.castShadow = true; this.root.add(this.stock); }
    if (make.barbs) { const g = barb(), iron = new MeshStandardNodeMaterial({ color: 0x5a5450, roughness: 0.42, metalness: 0.9 }); for (let i = 0; i < make.barbs; i++) { const o = new Mesh(g, iron); o.castShadow = true; this.barbs.push(o); this.root.add(o); } }
  }
  /** Height of the three twisted strands at a place on the surface. */
  private ply(s: number, j: number) { return Math.abs(Math.sin((j / AROUND * 3 + s * 22) * Math.PI)); }
  update(dt: number, hand: V3, yaw: number, floor: (x: number, z: number) => number, blow?: Crack | null, t = 0, caught?: V3 | null) { this.strand.step(dt, hand, yaw, floor, blow, t, caught); if (this.iron) this.forge(); else this.skin(hand, yaw); }
  /** As it was worked out for the blow he is in. */
  led(dt: number, hand: V3, at: V3, yaw: number, L: Led, floor: (x: number, z: number) => number) { this.strand.led(dt, hand, at, yaw, L, floor); this.forge(); }
  /** While others have hold of it, as a long finisher says; the stock is at its first link, whoever has that. From then on it is nobody's: it lies where it was let fall. */
  loose = false; /** Drawn hard, hide is thinner. */ private thin = 1; tied(dt: number, to: Float32Array, out: number, floor: (x: number, z: number) => number) { this.loose = true; this.thin += (0.6 - this.thin) * Math.min(1, dt * 9); const p = this.strand.p; this.strand.tied(dt, to, out, floor); H0.x = p[0]!; H0.y = p[1]!; H0.z = p[2]!; this.skin(H0, 0); }
  /** Straight from the hand to where its end now is. */
  taut(dt: number, hand: V3, to: V3, floor: (x: number, z: number) => number) { this.strand.taut(dt, hand, to, floor); this.forge(); }
  /** Every link lies along the line, and each is turned a quarter from the last. */
  private forge() {
    const { p, n } = this.strand, I = this.iron!, far = (i: number) => Math.hypot(p[i * 3 + 3]! - p[i * 3]!, p[i * 3 + 4]! - p[i * 3 + 1]!, p[i * 3 + 5]! - p[i * 3 + 2]!); let long = 0, a = 0, done = 0, here = far(0), ux = 1, uy = 0, uz = 0; for (let i = 0; i < n - 1; i++) long += far(i);
    /* Measured along the line as it lies, not as long as it ought to be: a wave in it is longer than the straight way, and there must be no gap between two links. */ const many = Math.min(this.iron!.instanceMatrix.array.length / 16, Math.max(2, Math.round(long / LINK))), step = long / many;
    for (let i = 0; i < many; i++) {
      const s = (i + 0.5) * step; while (a < n - 2 && done + here < s) { done += here; here = far(++a); } const u = Math.min(1, (s - done) / (here || 1)), j = a * 3; T.set(p[j + 3] - p[j], p[j + 4] - p[j + 1], p[j + 5] - p[j + 2]); if (T.lengthSq() < 1e-10) T.set(0, -1, 0); T.normalize();
      const d = ux * T.x + uy * T.y + uz * T.z; U.set(ux - T.x * d, uy - T.y * d, uz - T.z * d); if (U.lengthSq() < 1e-4) U.set(T.y, -T.x, 0.01); U.normalize(); ux = U.x; uy = U.y; uz = U.z; W.crossVectors(T, U);
      if (i % 2) A.makeBasis(U, W, T); else { V.copy(U).negate(); A.makeBasis(W, V, T); } A.scale(S.setScalar(BIG)); A.setPosition(p[j] + (p[j + 3] - p[j]) * u, p[j + 1] + (p[j + 4] - p[j + 1]) * u, p[j + 2] + (p[j + 5] - p[j + 2]) * u); I.setMatrixAt(i, A);
    }
    I.count = many; I.instanceMatrix.needsUpdate = true; const e = (n - 1) * 3; A.makeBasis(U.set(ux, uy, uz), W, T); this.end!.position.set(p[e], p[e + 1], p[e + 2]); this.end!.quaternion.setFromRotationMatrix(A);
  }
  private skin(hand: V3, yaw: number) {
    const { p, n } = this.strand, R = this.rings, N = AROUND, at = (i: number, k: number) => p[Math.max(0, Math.min(n - 1, i)) * 3 + k];
    let ux = 0, uy = 1, uz = 0, b = 0;
    for (let i = 0; i < R; i++) {
      const f = i / ALONG, a = Math.min(n - 2, Math.floor(f)), u = f - a, u2 = u * u, u3 = u2 * u, c: number[] = [0, 0, 0], d: number[] = [0, 0, 0];
      for (let k = 0; k < 3; k++) { const p0 = at(a - 1, k), p1 = at(a, k), p2 = at(a + 1, k), p3 = at(a + 2, k); c[k] = 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (3 * p1 - p0 - 3 * p2 + p3) * u3); d[k] = 0.5 * (p2 - p0 + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * u + 3 * (3 * p1 - p0 - 3 * p2 + p3) * u2); }
      const l = Math.hypot(d[0], d[1], d[2]) || 1, tx = d[0] / l, ty = d[1] / l, tz = d[2] / l;
      // Carry one side along without twist.
      let dot = ux * tx + uy * ty + uz * tz; ux -= tx * dot; uy -= ty * dot; uz -= tz * dot; let ul = Math.hypot(ux, uy, uz); if (ul < 1e-4) { ux = tz; uy = 0; uz = -tx; dot = 0; ul = Math.hypot(ux, uz) || 1; } ux /= ul; uy /= ul; uz /= ul;
      const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, s = i / (R - 1), r = (this.make.r[0] + (this.make.r[1] - this.make.r[0]) * s) * this.thin;
      for (let j = 0; j < N; j++) { const an = j / N * 6.2832, co = Math.cos(an), si = Math.sin(an), h = r * (0.78 + 0.34 * this.ply(s * this.make.len, j)) * (i === R - 1 ? 0.05 : 1), nx = ux * co + vx * si, ny = uy * co + vy * si, nz = uz * co + vz * si, k = (i * N + j) * 3; this.pos[k] = c[0] + nx * h; this.pos[k + 1] = c[1] + ny * h; this.pos[k + 2] = c[2] + nz * h; this.nor[k] = nx; this.nor[k + 1] = ny; this.nor[k + 2] = nz; }
      if (this.barbs.length && b < this.barbs.length && s >= 0.35 + b / this.barbs.length * 0.64) { const o = this.barbs[b]; o.position.set(c[0], c[1], c[2]); o.up.set(ux, uy, uz); o.lookAt(c[0] + tx, c[1] + ty, c[2] + tz); o.rotateZ(b * 2.4); b++; }
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
    if (this.stock) { this.stock.position.set(hand.x, hand.y, hand.z); T.set(at(1, 0) - hand.x, at(1, 1) - hand.y, at(1, 2) - hand.z).normalize(); this.stock.quaternion.slerp(Q.setFromUnitVectors(Z, T), 0.5); }
    const held = 1 - this.strand.out; this.loops.forEach((o, i) => { o.visible = held > 0.18 * (i + 1); o.position.set(hand.x + Math.sin(i * 2.1) * 0.012, hand.y - 0.1 - i * 0.012, hand.z + Math.cos(i * 2.7) * 0.012); o.rotation.set(0.08 * Math.sin(i * 5), yaw + 1.2 + i * 0.16, 0.1 * Math.cos(i * 3)); o.scale.set(0.82, 1.25, 1); });
  }
  dispose() { this.geo.dispose(); this.iron?.dispose(); for (const o of this.loops) o.geometry.dispose(); }
}
const H0: V3 = { x: 0, y: 0, z: 0 }, S = new Vector3(), A = new Matrix4(), U = new Vector3(), V = new Vector3(), W = new Vector3(), T = new Vector3(), Z = new Vector3(0, 0, 1), Q = new Quaternion();
/** Four hooked iron points, set through the hide. */
function barb() {
  const v: number[] = [], add = (...q: number[]) => v.push(...q);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), pt = (r: number, w: number, z: number): [number, number, number] => [c * r - s * w, s * r + c * w, z]; const tip = pt(0.075, 0, 0.034), A = pt(0.008, 0.011, 0), B = pt(0.008, -0.011, 0), F = pt(0.012, 0, 0.018), K = pt(0.012, 0, -0.014); add(...A, ...F, ...tip, ...F, ...B, ...tip, ...B, ...K, ...tip, ...K, ...A, ...tip); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); return g;
}
