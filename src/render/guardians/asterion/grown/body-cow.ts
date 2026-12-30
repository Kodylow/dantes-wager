import { BufferAttribute, BufferGeometry, Group, DoubleSide, type MeshStandardMaterial, Euler, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, Vector3, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { part } from '../../../assets/index.ts';
import type { Asterion } from '../../../../sim/guardians/asterion.ts';
import { mx_noise_float as noise } from '../../../noise.ts';
import { readScan } from '../../../skins/scans.ts';
import type { Ribbons } from '../body-gore.ts';
import { cl, hash, mix, sm, UP, V } from './body-rig.ts';
type N = any; const mx_noise_float = noise as unknown as (p: N) => N; const { abs, attribute, float, faceDirection, mix: tmix, normalGeometry, positionGeometry, pow, sin, smoothstep, transformNormalToView, uniform, uniformArray, varying, vec3, vec4 } = TSL as unknown as Record<keyof typeof TSL, N>;

/** The hollow cow that Daedalus made: a cow of planks (tools/assets/cow.py), every board of it a piece by itself, on a carriage with wheels. Its own frame: metres, on the ground, facing -Z. */
type Kind = 0 | 1 | 2 | 3 | 4; /** Wood, hide, bronze, rope, bone. */
interface Piece { c: Vector3; /** Outward from the hollow. */ n: Vector3; r: number; kind: Kind; /** Which share of her: what bursts first and what is kept on him. */ of: 'barrel' | 'neck' | 'head' | 'leg' | 'wheel' | 'hoop' | 'hide' | 'horn'; seed: number;
  p: Vector3; q: Quaternion; v: Vector3; w: Vector3; state: 'cow' | 'free' | 'worn' | 'gone'; t: number; /** Kept on him: by which bone, how it sits there, and at what `worn` it falls. */ bone: number; seat: Matrix4 | null; falls: number; /** Seconds after the first tear until it goes. */ wait: number; hang: Vector3; hv: Vector3; size: Vector3 }
const BIG = 1.3, MAX = 300, TAU = Math.PI * 2;

/** A run of rings that staves are laid along. */
interface Tube { c: (t: number) => Vector3; rx: (t: number) => number; ry: (t: number) => number }
/** Her hollow, roughly: from rump to breast. */
const BARREL: Tube = { c: t => V(0, 4.15, mix(3.1, -2.5, t)), rx: t => 1.02 + 0.34 * Math.sin(t * 3.14), ry: t => 1.12 + 0.3 * Math.sin(t * 3.14) };
/** The figure is 1 long: how big she is made, and where she stands on her carriage. */ const LONG = 11.6, STAND = V(0, 1.12, -0.35);

class Build {
  P: number[] = []; Nn: number[] = []; K: number[] = []; G: number[] = []; I: number[] = []; pieces: Piece[] = [];
  /** Closes a piece: its points so far are taken off its middle. `kind` of its first. */
  piece(of: Piece['of'], kind: Kind, from: number, n: Vector3, falls = -1) {
    const c = V(), k = this.P.length / 3 - from; for (let i = from; i < this.P.length / 3; i++) c.add(V(this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2])); c.divideScalar(k); let r = 0; const id = this.pieces.length; for (let i = from; i < this.P.length / 3; i++) { this.P[i * 3] -= c.x; this.P[i * 3 + 1] -= c.y; this.P[i * 3 + 2] -= c.z; r = Math.max(r, Math.hypot(this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2])); this.K[i * 4] = id; }
    this.pieces.push({ c, n: n.clone().normalize(), r, kind, of, seed: hash(id * 3.7 + 1), p: c.clone(), q: new Quaternion(), v: V(), w: V(), state: 'cow', t: 0, bone: -1, seat: null, falls, wait: 0, hang: V(), hv: V(), size: V(1, 1, 1) });
  }
  /** How near this place is to the ragged edge of a skin, 0 to 1. */ edge = 0;
  vert(p: Vector3, n: Vector3, kind: number, inner: number, g: Vector3) { this.P.push(p.x, p.y, p.z); this.Nn.push(n.x, n.y, n.z); this.K.push(0, kind, inner, hash(this.pieces.length * 9.1)); this.G.push(g.x, g.y, g.z, this.edge); return this.P.length / 3 - 1; }
  /** A bent board from a grid of outer points and a grid of inner ones. The third place of `grain` runs along it. */
  board(rows: { o: [Vector3, Vector3]; i: [Vector3, Vector3]; s: number }[], kind: Kind, wide: number) {
    const put = (a: Vector3[], inner: number, u: number[]) => { const base = this.P.length / 3, w = a.length / rows.length; for (let r = 0; r < rows.length; r++) for (let k = 0; k < w; k++) { const p = a[r * w + k], e1 = a[Math.min(rows.length - 1, r + 1) * w + k].clone().sub(a[Math.max(0, r - 1) * w + k]), e2 = a[r * w + (k ? k : 1)].clone().sub(a[r * w + (k ? 0 : 0)]), n = e2.cross(e1).normalize(); this.vert(p, n, kind, inner, V(u[k], inner * 0.13, rows[r].s)); } for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < w - 1; k++) { const x = base + r * w + k; this.I.push(x, x + 1, x + w, x + 1, x + w + 1, x + w); } };
    put(rows.flatMap(r => [r.o[0], r.o[1]]), 0, [0, wide]); put(rows.flatMap(r => [r.i[1], r.i[0]]), 1, [wide, 0]); put(rows.flatMap(r => [r.o[1], r.i[1]]), 0.5, [wide, wide + 0.1]); put(rows.flatMap(r => [r.i[0], r.o[0]]), 0.5, [-0.1, 0]);
    for (const e of [rows[0], rows[rows.length - 1]]) { const f = e === rows[0], q = f ? [e.i[0], e.i[1], e.o[0], e.o[1]] : [e.o[0], e.o[1], e.i[0], e.i[1]], n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize(), b = this.P.length / 3; for (const p of q) this.vert(p, n, kind, 0.5, V(p.x * 3, p.y * 3, 0.1)); this.I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  /** A squared beam from a to b. */
  beam(a: Vector3, b: Vector3, w: number, h: number, of: Piece['of'], kind: Kind = 0, close = true, taper = 1) { const from = this.P.length / 3, d = b.clone().sub(a), L = d.length(); d.normalize(); const x = Math.abs(d.y) > 0.9 ? V(1, 0, 0).addScaledVector(d, -d.x).normalize() : d.clone().cross(UP).normalize(), y = x.clone().cross(d).normalize(), rows = [0, 0.5, 1].map(u => { const p = a.clone().lerp(b, u), k = mix(1, taper, u) * 0.5, q = (i: number, j: number) => p.clone().addScaledVector(x, i * w * k).addScaledVector(y, j * h * k); return { o: [q(-1, 1), q(1, 1)] as [Vector3, Vector3], i: [q(-1, -1), q(1, -1)] as [Vector3, Vector3], s: u * L }; }); this.board(rows, kind, w); if (close) this.piece(of, kind, from, V((a.x + b.x) / 2, 0, 0.01)); }
  wheel(x: number, z: number, r: number) {
    // Two thicknesses of plank, cut round, with a bronze tyre.
    const from = this.P.length / 3, S = 22, ring = (rr: number, dx: number) => Array.from({ length: S + 1 }, (_, i) => V(x + dx, r + Math.sin(i / S * TAU) * rr, z + Math.cos(i / S * TAU) * rr)), s = Math.sign(x);
    for (const dx of [0.14, -0.14]) { const b = this.P.length / 3, n = V(dx > 0 ? 1 : -1, 0, 0); this.vert(V(x + dx * 1.5, r, z), n, 0, dx * s > 0 ? 0 : 1, V(0, 0, 0)); for (const p of ring(r * 0.93, dx)) this.vert(p, n, 0, dx * s > 0 ? 0 : 1, V(p.y * 1.7, 0, p.z)); for (let i = 1; i <= S; i++) dx > 0 ? this.I.push(b, b + i + 1, b + i) : this.I.push(b, b + i, b + i + 1); }
    const A = ring(r, 0.17), B = ring(r, -0.17), b = this.P.length / 3; for (let i = 0; i <= S; i++) { const n = V(0, A[i].y - r, A[i].z - z).normalize(); this.vert(A[i], n, 2, 0, V(0, 0, i * 0.2)); this.vert(B[i], n, 2, 0, V(0.3, 0, i * 0.2)); } for (let i = 0; i < S; i++) { const q = b + i * 2; this.I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    for (const dx of [0.17, -0.17]) { const O = ring(r, dx), I2 = ring(r * 0.9, dx), k = this.P.length / 3, n = V(dx > 0 ? 1 : -1, 0, 0); for (let i = 0; i <= S; i++) { this.vert(O[i], n, 2, 0, V(0, 0, i * 0.2)); this.vert(I2[i], n, 2, 0, V(0.1, 0, i * 0.2)); } for (let i = 0; i < S; i++) { const q = k + i * 2; dx > 0 ? this.I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) : this.I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    for (const a of [0.5, 2.1]) { const c = Math.cos(a), q = Math.sin(a); this.beam(V(x + s * 0.16, r - q * r * 0.8, z - c * r * 0.8), V(x + s * 0.16, r + q * r * 0.8, z + c * r * 0.8), 0.16, 0.09, 'wheel', 0, false); } this.piece('wheel', 0, from, V(s, 0, 0));
  }
}
/** The carriage. */
function carriage(): Build {
  const B = new Build(); for (const s of [-1, 1]) { B.beam(V(s * 0.98, 0.78, 3.3), V(s * 0.98, 0.78, -2.8), 0.42, 0.24, 'wheel'); for (const z of [2.45, -2.05]) B.wheel(s * 1.52, z, 0.74); } for (const z of [2.45, -2.05]) B.beam(V(-1.75, 0.74, z), V(1.75, 0.74, z), 0.2, 0.2, 'wheel', 2); for (const z of [3.05, -1.35]) B.beam(V(-1.25, 0.8, z), V(1.25, 0.8, z), 0.5, 0.16, 'wheel'); B.beam(V(0, 0.8, -2.7), V(0, 1.2, -4.8), 0.18, 0.18, 'wheel');
  for (let i = 0; i < B.P.length; i++) B.P[i] *= BIG; for (const p of B.pieces) { p.c.multiplyScalar(BIG); p.p.copy(p.c); p.r *= BIG; } return B;
}
/** Her boards, each about its own middle. The second UV says which board, and whether this is her outside, her inside or a sawn end. */
function planks(from: number): { geo: BufferGeometry; src: MeshStandardMaterial; pieces: Piece[] } {
  let mesh!: Mesh; const top = part('minotaur-cow'); top.updateMatrixWorld(true); top.traverse(o => { if ((o as Mesh).isMesh) mesh = o as Mesh; }); const g = mesh.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal'), u = g.getAttribute('uv'), w = g.getAttribute('uv1'), N = p.count, X = new Float32Array(N * 3), O = new Float32Array(N * 3), U = new Float32Array(N * 2), K = new Float32Array(N * 4), id = new Uint16Array(N), sum: Vector3[] = [], many: number[] = [], pieces: Piece[] = [];
  for (let i = 0; i < N; i++) { const k = id[i] = Math.round(w.getX(i) * 256 - 0.5), q = a3.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).multiplyScalar(LONG).add(STAND); q.toArray(X, i * 3); b3.fromBufferAttribute(n, i).normalize().toArray(O, i * 3); U[i * 2] = u.getX(i); U[i * 2 + 1] = u.getY(i); (sum[k] ??= V()).add(q); many[k] = (many[k] ?? 0) + 1; }
  sum.forEach((c, k) => { c.divideScalar(many[k]); const h = hash(k * 3.7 + 11), y = (c.y - STAND.y) / LONG, z = (c.z - STAND.z) / LONG, of: Piece['of'] = z < -0.32 ? 'head' : y < 0.21 || z > 0.43 ? 'leg' : z < -0.18 ? 'neck' : 'barrel', out = V(c.x, of === 'head' || of === 'leg' ? 0 : c.y - BARREL.c(0.5).y * BIG, of === 'head' ? -3 : 0.01); if (out.lengthSq() < 0.01) out.set(0, 1, 0); out.normalize(); const up = out.y;
    pieces.push({ c, n: out, r: 0, kind: 0, of, seed: h, p: c.clone(), q: new Quaternion(), v: V(), w: V(), state: 'cow', t: 0, bone: -1, seat: null, falls: of === 'barrel' && (up > 0.5 && hash(k * 11) < 0.85 || up > -0.1 && hash(k * 5) < 0.45) ? 0.1 + 0.85 * hash(k * 17) : -1, wait: 0, hang: V(), hv: V(), size: V(1, 1, 1) }); });
  for (let i = 0; i < N; i++) { const k = id[i], q = pieces[k]; X[i * 3] -= q.c.x; X[i * 3 + 1] -= q.c.y; X[i * 3 + 2] -= q.c.z; q.r = Math.max(q.r, Math.hypot(X[i * 3], X[i * 3 + 1], X[i * 3 + 2])); K[i * 4] = from + k; K[i * 4 + 1] = w.getY(i); K[i * 4 + 2] = q.seed; }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(X, 3)); geo.setAttribute('normal', new BufferAttribute(O, 3)); geo.setAttribute('uv', new BufferAttribute(U, 2)); geo.setAttribute('kKind', new BufferAttribute(K, 4)); geo.setIndex(g.index); return { geo, src: mesh.material as MeshStandardMaterial, pieces };
}

const M = new Matrix4(), S1 = V(1, 1, 1), a3 = V(), b3 = V(), q1 = new Quaternion(), q2 = new Quaternion(), E = new Euler();
export class Cow {
  readonly mesh = new Group(); private cart: Mesh; private hull: Mesh; private all: Piece[]; private mats: Matrix4[]; private U = { blood: uniform(0), time: uniform(0), glow: uniform(0) } as Record<'blood' | 'time' | 'glow', { value: number }>; /** Where he leans on her from within, in her own frame, and how hard. */ private press = [new Vector4(), new Vector4()]; /** The caul's threads, lent by the body. */ caul: Ribbons | null = null; private burst = 0; private since = 99; private frame = new Matrix4(); private fresh = true; private rattle = 0; private g: Asterion;
  /** The sculpture's skin in the pose he stands in: metres, in his own frame. Tells how deep a board of her lies on him. */
  constructor(g: Asterion, skin: { p: Float32Array; bone: Uint8Array }, seats: Matrix4[]) {
    this.g = g; const B = carriage(), H = planks(B.pieces.length); this.all = [...B.pieces, ...H.pieces]; if (this.all.length > MAX) throw new Error(`the cow has ${this.all.length} pieces`); this.mats = Array.from({ length: MAX }, () => new Matrix4());
    for (const p of this.all) if (p.falls >= 0) {
      // Pressed down on his back along its own way out.
      let s = -1e9, near = -1; const n = p.n, wide = 0.5; for (let i = 0; i < skin.p.length; i += 3) { a3.set(skin.p[i], skin.p[i + 1], skin.p[i + 2]).sub(p.c); const d = a3.dot(n); if (d < s) continue; b3.copy(a3).addScaledVector(n, -d); if (b3.lengthSq() < wide * wide) { s = d; near = i / 3; } }
      if (near < 0 || s < -3.6) { p.falls = -1; continue; } p.bone = skin.bone[near]; const m = new Matrix4().makeTranslation(a3.copy(p.c).addScaledVector(n, s - 0.1 - 0.12 * p.seed)); E.set((hash(p.seed * 77) - 0.5) * 0.22, (hash(p.seed * 31) - 0.5) * 0.3, (hash(p.seed * 53) - 0.5) * 0.22); m.multiply(M.makeRotationFromEuler(E)); m.scale(b3.setScalar(0.62)); p.size.setFromMatrixScale(m); p.seat = seats[p.bone].clone().invert().multiply(m);
    }
    const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(B.P), 3)); geo.setAttribute('normal', new BufferAttribute(new Float32Array(B.Nn), 3)); geo.setAttribute('kKind', new BufferAttribute(new Float32Array(B.K), 4)); geo.setAttribute('kGrain', new BufferAttribute(new Float32Array(B.G), 4)); geo.setIndex(B.I);
this.cart = new Mesh(geo, this.stuff()); this.hull = new Mesh(H.geo, this.wood(H.src)); this.mesh.name = 'asterion-cow'; for (const m of [this.cart, this.hull]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.mesh.add(m); }
  }
  private stuff() {
    const m = new MeshStandardNodeMaterial({ side: DoubleSide }), K = attribute('kKind', 'vec4') as N, mats = uniformArray(this.mats, 'mat4') as N, u = { ...this.U } as unknown as Record<string, N>, M4 = mats.element(K.x.add(0.5).toInt()), kind = varying(K.y) as N, G4 = varying(attribute('kGrain', 'vec4')) as N, inner = varying(K.z) as N, r = varying(K.w) as N, G = G4.xyz as N, P = varying(positionGeometry) as N, NN = varying(normalGeometry) as N, axes = [vec4(1, 0, 0, 0), vec4(0, 1, 0, 0), vec4(0, 0, 1, 0)].map(e => varying(M4.mul(e).xyz) as N);
    m.positionNode = M4.mul(vec4(positionGeometry, 1)).xyz;
    const g = G.add(vec3(r.mul(17), r.mul(5), r.mul(29))), w3 = vec3(0.04, 0.92, 0.04), slow = (mx_noise_float(g.mul(0.8)) as N).mul(0.5).add(0.5).toVar(), grain = readScan('wood', g, w3, slow, 1.5), lum = pow(grain.c.x.mul(0.3).add(grain.c.y.mul(0.59)).add(grain.c.z.mul(0.11)), float(1.5)), n1 = (mx_noise_float(g.mul(3.3)) as N).mul(0.5).add(0.5).toVar(), fine = (mx_noise_float(g.mul(vec3(46, 46, 5))) as N).mul(0.5).add(0.5).toVar(), hairs = (mx_noise_float(g.mul(vec3(85, 40, 14))) as N).mul(0.5).add(0.5);
    const is = (k: number): N => smoothstep(k - 0.5, k - 0.49, kind).mul(smoothstep(k + 0.5, k + 0.49, kind)), hide = is(1), bronze = is(2), rope = is(3), bone = is(4), wood = float(1).sub(hide).sub(bronze).sub(rope).sub(bone), crack = smoothstep(0.32, 0.18, fine).mul(0.8);
    // Pale wood gone silver in the weather, black in its checks; and what he has done to the inside of her.
    const board = tmix(vec3(0.019, 0.0155, 0.0135), vec3(0.085, 0.066, 0.05), n1.mul(0.5).add(r.mul(0.45))).add(vec3(0.075, 0.078, 0.074).mul(smoothstep(0.52, 0.85, n1.mul(0.4).add(fine.mul(0.4)).add(r.mul(0.3))))).mul(lum.mul(1.5).add(0.22)).mul(float(1).sub(crack)), patch = smoothstep(0.5, 0.54, (mx_noise_float(g.mul(0.9).add(5)) as N).mul(0.5).add(0.5).add(hairs.mul(0.05)));
    const coat = tmix(vec3(0.33, 0.3, 0.25), vec3(0.04, 0.022, 0.016), patch).mul(hairs.mul(0.75).add(0.4)).mul(n1.mul(0.7).add(0.4)).mul(tmix(vec3(1), vec3(0.3, 0.34, 0.2), smoothstep(0.55, 0.75, n1.add(G4.w.mul(0.2))))), metal = tmix(vec3(0.2, 0.12, 0.055), vec3(0.03, 0.075, 0.062), smoothstep(0.4, 0.7, n1)), line = vec3(0.17, 0.125, 0.075).mul(smoothstep(0.2, 0.6, abs(sin(G.z.mul(26).add(G.x.mul(20)))))).add(0.01);
    let c: N = board.mul(wood).add(coat.mul(hide)).add(metal.mul(bronze)).add(line.mul(rope)).add(vec3(0.36, 0.3, 0.2).mul(n1.mul(0.7).add(0.35)).mul(bone)); const slime = smoothstep(0.55, 0.95, inner).mul(smoothstep(0.62, 0.35, n1.sub(u.blood.mul(0.3)))).mul(wood.add(hide)), run = smoothstep(0.6, 0.8, (mx_noise_float(vec3(G.x.mul(24), G.y.mul(8), G.z.mul(1.6)).add(r.mul(90))) as N).mul(0.5).add(0.5).add(u.blood.mul(0.28)).sub(0.08)).mul(float(1).sub(bronze)), red = max2(slime, run.mul(smoothstep(0.2, 1, u.blood)));
    c = tmix(c, vec3(0.11, 0.006, 0.005), red.mul(0.92)); c = c.mul(tmix(float(1), float(0.42), smoothstep(0.5, 1, inner).mul(float(1).sub(red)))); const glass = smoothstep(2.4, 2.6, inner); m.colorNode = tmix(c.mul(float(1).sub(smoothstep(1.3, 1.5, inner).mul(0.97))), vec3(0.05, 0.035, 0.012), glass); m.maskNode = hide.mul(G4.w.add(smoothstep(0.62, 0.72, slow).mul(0.7)).add((mx_noise_float(G.mul(4.2).add(3)) as N).mul(0.4)).add(hairs.sub(0.5).mul(0.12))).lessThan(0.86); m.metalnessNode = bronze.mul(0.55); m.roughnessNode = tmix(tmix(tmix(float(0.86), float(0.42), bronze), float(0.17), red), float(0.06), glass);
    // Someone is awake in there: light on the inner side, near the face.
    const eye = smoothstep(1.55, 1.62, inner), coal = smoothstep(1.86, 1.97, inner).mul(float(1).sub(glass)).add(smoothstep(2.86, 2.95, inner).mul(0.55)); m.emissiveNode = vec3(0.9, 0.16, 0.02).mul(u.glow).mul(smoothstep(0.55, 1, inner).mul(float(1).sub(eye)).mul(0.1).mul(n1).add(coal.mul(1.3)));
    const slope = grain.g.mul(wood.mul(0.8)).add(vec3(hairs.sub(0.5), 0, fine.sub(0.5)).mul(hide.mul(0.7))), q = NN.sub(slope.sub(NN.mul(TSL.dot(slope, NN) as N))); m.normalNode = transformNormalToView(axes[0].mul(q.x).add(axes[1].mul(q.y)).add(axes[2].mul(q.z)).normalize()).normalize().mul(faceDirection); void P; return m;
  }
  /** Her boards: as she was grown outside; within, dark and wet with him; at the sawn ends raw wood, pale and torn. */
  private wood(src: MeshStandardMaterial) {
    const m = new MeshStandardNodeMaterial({ map: src.map, normalMap: src.normalMap, normalScale: src.normalScale, roughnessMap: src.roughnessMap, side: DoubleSide }), K = attribute('kKind', 'vec4') as N, mats = uniformArray(this.mats, 'mat4') as N, u = this.U as unknown as Record<string, N>, M4 = mats.element(K.x.add(0.5).toInt()), kind = varying(K.y) as N, r = varying(K.z) as N, P = varying(positionGeometry) as N;
    m.positionNode = TSL.Fn(() => { (TSL.normalLocal as N).assign(M4.mul(vec4(normalGeometry, 0)).xyz.normalize()); return M4.mul(vec4(positionGeometry, 1)).xyz; })();
    const base = (TSL.texture(src.map!) as N).sample(TSL.uv()).rgb, orm = (TSL.texture(src.roughnessMap!) as N).sample(TSL.uv()), end = smoothstep(0.7, 0.75, kind), within = smoothstep(0.3, 0.35, kind).mul(float(1).sub(end)), g = P.add(vec3(r.mul(17), r.mul(5), r.mul(29))), n1 = (mx_noise_float(g.mul(1.6)) as N).mul(0.5).add(0.5).toVar(), fine = (mx_noise_float(g.mul(vec3(26, 26, 5))) as N).mul(0.5).add(0.5).toVar(), rings = (mx_noise_float(g.mul(vec3(19, 30, 3))) as N).mul(0.5).add(0.5);
    const old = base.mul(tmix(vec3(0.5, 0.5, 0.52), vec3(0.95, 0.9, 0.82), n1.mul(0.6).add(r.mul(0.4)))).mul(fine.mul(0.5).add(0.72)), raw = tmix(vec3(0.3, 0.19, 0.1), vec3(0.09, 0.05, 0.028), smoothstep(0.35, 0.65, rings)), run = smoothstep(0.6, 0.78, (mx_noise_float(g.mul(vec3(5, 1.1, 5))) as N).mul(0.5).add(0.5).add(u.blood.mul(0.2)).sub(0.06)), red = max2(within.mul(smoothstep(0.62, 0.35, n1.sub(u.blood.mul(0.3)))), run.mul(smoothstep(0.2, 1, u.blood)).mul(0.9));
    m.colorNode = tmix(tmix(tmix(old, old.mul(0.4), within), raw, end), vec3(0.11, 0.006, 0.005), red.mul(0.9)); m.roughnessNode = tmix(tmix(orm.g.max(0.5), float(0.85), end), float(0.17), red); m.metalnessNode = float(0);
    // Someone is awake in there.
    m.emissiveNode = vec3(0.9, 0.16, 0.02).mul(u.glow).mul(within).mul(n1).mul(0.12); return m;
  }
  dispose() { for (const m of [this.cart, this.hull]) { m.geometry.dispose(); (m.material as MeshStandardNodeMaterial).dispose(); } }
  knock(k: number) { this.rattle = Math.max(this.rattle, k); }
  /** Is he still shut up in her? */
  get shut() { return this.burst <= 0; }
  /** `bones`: where each bone of him is, in the fight's frame. */
  update(time: number, dt: number, gap: boolean, bones: (i: number, out: Matrix4) => Matrix4, moving: Vector3) {
    const g = this.g, C = g.cow, a = g.act, U = this.U; U.time.value = time; this.rattle *= Math.exp(-dt * 4); this.frame.compose(a3.set(C.p.x, C.p.y, C.p.z), q1.setFromAxisAngle(UP, C.yaw), S1);
    const b = g.phase === 'sleep' ? 0 : C.burst; if (this.fresh || gap || b < this.burst) { this.fresh = false; this.burst = b; const whole = b <= 0; for (const p of this.all) { p.state = whole ? 'cow' : p.seat && g.phase === 'cow' && C.worn >= p.falls && C.worn > 0 ? 'worn' : 'gone'; p.t = 0; p.hang.set(0, 0, 0); p.hv.set(0, 0, 0); } if (!whole && a?.kind === 'birth') { for (const p of this.all) p.state = 'cow'; this.burst = 0; const back = Math.max(0, a.t - 0.32); this.open(bones); let t = back; while (t > 0) { this.since += Math.min(t, 0.02); this.fly(Math.min(t, 0.02), moving, bones); t -= 0.02; } } }
    if (this.burst <= 0 && b > 0 && !this.all.some(p => p.state === 'free')) this.open(bones); this.burst = b; this.since += dt;
    const roll = g.phase === 'cow' && a?.kind === 'roll', live = roll ? cl(a.t / 1.1) * (a.t < 1.1 ? 1 : 0.55) : 0; U.glow.value = b > 0 ? 0 : 0.5 + live; U.blood.value += ((b > 0 ? 1 : 0.15) - U.blood.value) * (1 - Math.exp(-dt * 5));
    // Before she breaks: she creaks, he turns over inside, and at the last her side swells.
    const birth = a?.kind === 'birth' && b <= 0 ? sm(a.t / 0.32) : 0, thump = live * Math.pow(Math.max(0, Math.sin(time * 5.1) * Math.sin(time * 1.9)), 3); this.fly(dt, moving, bones);
    { const push = (o: Vector4, f: number, s: number, side: number, k: number) => { const a = side * (1.35 + 0.45 * Math.sin(time * f + s)), t = 0.46 + 0.2 * Math.sin(time * f * 0.7 + s * 2), c = BARREL.c(t).add(b3.set(Math.sin(a) * BARREL.rx(t), Math.cos(a) * BARREL.ry(t), 0)).multiplyScalar(BIG); o.set(c.x, c.y, c.z, k); }, on = b > 0 ? 0 : 0.35 + live * 0.65; push(this.press[0], 2.3, 1, 1, on * 0.5 * Math.pow(Math.abs(Math.sin(time * 2.9)), 2) + birth * 0.9); push(this.press[1], 0.9, 4, -1, on * 0.42 * (0.6 + 0.4 * Math.sin(time * 1.3))); }
    for (let i = 0; i < this.all.length; i++) {
      const p = this.all[i], m = this.mats[i]; if (p.state === 'cow') {
        const k = birth * (0.5 + p.seed) * (p.of === 'barrel' || p.of === 'hide' ? 0.45 : 0.08) * (p.n.x > 0 ? 1.3 : 0.6) + thump * 0.16 * p.seed * (p.of === 'barrel' ? 1 : 0.3) + this.rattle * 0.05 * p.seed + (p.of === 'barrel' ? this.press.reduce((n, o) => n + o.w * 0.5 * Math.exp(-((p.c.x - o.x) ** 2 + (p.c.y - o.y) ** 2 + (p.c.z - o.z) ** 2) / 1.6), 0) : 0), w = (birth * 0.09 + live * 0.012 + thump * 0.05) * Math.sin(time * (31 + p.seed * 23) + p.seed * 40);
        if (p.of === 'wheel' && p.r < 1 && p.kind === 0 && Math.abs(p.c.x) > 1.4) q1.setFromAxisAngle(a3.set(1, 0, 0), -this.way(C) / (0.74 * BIG)); else q1.setFromAxisAngle(p.n, w); M.compose(a3.copy(p.c).addScaledVector(p.n, k).add(b3.set(0, p.of === 'wheel' ? 0 : Math.abs(thump) * 0.05 + live * 0.012 * Math.sin(time * 21), 0)), q1, S1); m.multiplyMatrices(this.frame, M);
      } else if (p.state === 'worn') { bones(p.bone, M).multiply(p.seat!); M.decompose(a3, q1, b3); const h = p.hang; q2.setFromEuler(E.set(h.x, h.y, h.z)); m.compose(a3, q1.premultiply(q2), p.size); p.p.copy(a3); p.q.copy(q1); } else if (p.state === 'free') m.compose(p.p, p.q, p.size); else m.makeScale(0, 0, 0);
    }
    this.mesh.visible = this.all.some(p => p.state !== 'gone'); this.cart.castShadow = this.hull.castShadow = b < 1 || this.since < 1.5 || C.worn > 0;
  }
  /** A place on her side where the boards gape, and the way out of it: she breathes there. */
  seam(k: number, at: Vector3, out: Vector3) { const a = (hash(k) * 2 - 1) * 2.4, t = 0.12 + 0.76 * hash(k + 0.5), c = BARREL.c(t); out.set(Math.sin(a), Math.cos(a), 0); at.copy(c).add(b3.set(out.x * BARREL.rx(t), out.y * BARREL.ry(t), 0)).multiplyScalar(BIG).applyMatrix4(this.frame); out.applyQuaternion(q1.setFromAxisAngle(UP, this.g.cow.yaw)); }
  private gone = 0; private lastC = V(0, 0, 1e9); private way(C: { p: { x: number; z: number } }) { if (this.lastC.z < 1e8) this.gone += Math.hypot(C.p.x - this.lastC.x, C.p.z - this.lastC.z); this.lastC.set(C.p.x, 0, C.p.z); return this.gone; }
  /** He tears her open along one flank with both hands; from there it runs over her back, board by board, and the far side only falls. What is on his back he keeps. */
  private open(bones: (i: number, out: Matrix4) => Matrix4) {
    this.since = 0; const f = q2.setFromAxisAngle(UP, this.g.cow.yaw), seam = V(1.7, 4.5, -1).multiplyScalar(BIG); let ties = 0; for (const p of this.all) {
      p.p.copy(p.c).applyMatrix4(this.frame); p.q.copy(f); p.t = 0; const far = p.c.distanceTo(seam) / BIG, near = Math.exp(-far * far / 7); p.wait = p.of === 'hide' ? 0.12 + far * 0.1 : Math.max(0, far - 0.8) * 0.085 + p.seed * 0.06; if (p.of === 'leg' || p.of === 'wheel') p.wait += 0.3;
      if (this.caul && ties < 50 && (p.of === 'barrel' || p.of === 'hide') && far < 5 && hash(p.seed * 41) < 0.75) { ties++; const bone = [4, 10, 24, 4, 7, 3, 37, 41][ties % 8], off = V((hash(p.seed * 5) - 0.5) * 0.3, (hash(p.seed * 6) - 0.5) * 0.3, (hash(p.seed * 8) - 0.5) * 0.3); this.caul.tie(o => o.copy(p.p), o => o.copy(off).applyMatrix4(bones(bone, M)), 0.13 + 0.55 * hash(p.seed * 12) ** 2, 1.8 + 3.6 * hash(p.seed * 14)); }
      if (p.seat) { p.state = 'worn'; p.hv.set(hash(p.seed * 3) - 0.5, hash(p.seed * 5) - 0.5, hash(p.seed * 7) - 0.5).multiplyScalar(14); continue; } p.state = 'free'; const s = p.seed, s2 = hash(s * 91), out = a3.copy(p.n).applyQuaternion(f), kick = p.of === 'barrel' ? 1.6 + s * 2.6 + near * (9 + s * 9) : p.of === 'hoop' ? 1.5 + s * 3 + near * 8 : p.of === 'hide' ? 1.2 + s * 2 : p.of === 'neck' ? 2 + s * 3 : p.of === 'head' || p.of === 'horn' ? 3 : 1 + s * 2;
      p.v.copy(out).multiplyScalar(kick); p.v.y += 0.6 + s2 * 2 + near * 5 * s2; b3.set(0, 0, -1).applyQuaternion(f); p.v.addScaledVector(b3, p.of === 'head' || p.of === 'horn' ? 5 : (s2 - 0.3) * (1.5 + near * 4)); if (p.of === 'head' || p.of === 'horn') { p.v.y = 2.5; p.w.set(1, 0, 0).applyQuaternion(f).multiplyScalar(-1.7); } else p.w.set(hash(s * 11) - 0.5, hash(s * 13) - 0.5, hash(s * 17) - 0.5).multiplyScalar(p.r > 2 ? 3 : 4 + near * 11);
    }
  }
  private fly(dt: number, moving: Vector3, bones: (i: number, out: Matrix4) => Matrix4) {
    if (dt <= 0) return; const g = this.g, worn = g.cow.worn, over = g.phase !== 'cow'; void bones; for (const p of this.all) {
      if (p.state === 'worn') { if (this.since > 0.4 && (worn < p.falls || worn <= 0 || over)) { p.state = 'free'; p.t = 0; a3.set(p.p.x - g.p.x, 0, p.p.z - g.p.z).normalize(); p.v.copy(moving).multiplyScalar(0.6).addScaledVector(a3, 2.5 + p.seed * 4); p.v.y = 2 + p.seed * 3.5; p.w.set(hash(p.seed * 11) - 0.5, hash(p.seed * 13) - 0.5, hash(p.seed * 17) - 0.5).multiplyScalar(9); continue; }
        // Loose on its thongs: it swings late, and knocks.
        const h = Math.min(dt, 0.033), k = 95 + p.seed * 80; p.hv.addScaledVector(p.hang, -k * h).multiplyScalar(Math.exp(-h * 3.2)); p.hv.x += (this.jolt.x * 0.5 + this.jolt.y) * h * (0.5 + p.seed); p.hv.z += (this.jolt.z * 0.5 - this.jolt.y * 0.6) * h * (p.seed - 0.3); p.hang.addScaledVector(p.hv, h); p.hang.x = cl(p.hang.x, -0.55, 0.55); p.hang.y = cl(p.hang.y, -0.4, 0.4); p.hang.z = cl(p.hang.z, -0.55, 0.55); }
      else if (p.state === 'free' && this.since < p.wait) { // Still held by its neighbours: it bulges and lifts.
        const k = sm(this.since / p.wait) * 0.55; p.p.copy(p.c).addScaledVector(p.n, k).applyMatrix4(this.frame); }
      else if (p.state === 'free') {
        p.t += dt; const low = p.kind === 1 ? 0.05 : 0.09; if (p.t > 9 + p.seed * 5 || over && p.t > 1.5 + p.seed) { p.p.y -= dt * 0.9; if (p.p.y < -2.5) p.state = 'gone'; continue; } if (p.v.lengthSq() < 0.02 && p.p.y < p.r) continue; const drag = p.kind === 1 ? 1.6 : 0.12; p.v.multiplyScalar(Math.exp(-dt * drag)); p.v.y -= 17 * dt; p.p.addScaledVector(p.v, dt); const w = p.w.length(); if (w > 0.01) p.q.premultiply(q1.setFromAxisAngle(a3.copy(p.w).divideScalar(w), w * dt));
        // Down on its flat: boards settle with their faces up.
        a3.copy(p.n).applyQuaternion(p.q); const flat = Math.abs(a3.y), half = low + p.r * Math.sqrt(1 - flat * flat) * 0.75; if (p.p.y < half) { p.p.y = Math.max(p.p.y, half - dt * 6, low); if (p.v.y < 0) { p.v.y *= p.kind === 1 ? 0 : -0.28; if (p.v.y < 0.8) p.v.y = 0; p.v.x *= 0.72; p.v.z *= 0.72; p.w.multiplyScalar(0.62); } q2.setFromUnitVectors(a3, b3.set(0, a3.y < 0 ? -1 : 1, 0)); p.q.premultiply(q1.identity().slerp(q2, 1 - Math.exp(-dt * 7))); if (half < low * 2.2 && Math.hypot(p.v.x, p.v.z) < 0.6) p.v.set(0, 0, 0); }
      }
    }
  }
  /** How he is being thrown about, metres a second a second: what hangs on him feels it. */ jolt = V();
}
const max2 = (a: N, b: N): N => (TSL.max as unknown as N)(a, b);
