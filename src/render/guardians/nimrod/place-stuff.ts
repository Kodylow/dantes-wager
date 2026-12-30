import { BufferAttribute, BufferGeometry, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, Sphere, Vector3, type Material } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rng } from '../../../sim/math.ts';
import { loadScans, readScan } from '../../skins/scans.ts';
import { relief } from './place-relief.ts';
import { mx_noise_float } from '../../noise.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Q = any; export const T = TSL as unknown as Record<keyof typeof TSL, Q>;
const { abs, attribute, cross, dot, float, floor, Fn, fract, fwidth, length, max, min, mix, normalize, pow, select, sin, smoothstep, texture, transformNormalToView, uniform, varyingProperty, vec2, vec3, vec4 } = T;

/** What a face is made of. */
export const BRICK = 0, STONE = 1, CORE = 2, FIRE = 3, RELIEF = 4, WOOD = 5, BRONZE = 6, NICHE = 7, FLAG = 8, /** Brick under blue glaze, with the beasts of the Ishtar gate walking on it in rows. */ GLAZE = 9, ICE = 10, /** Brick dried in the sun and never fired. */ MUD = 11;

// ---- shaping ----
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const hash3 = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth noise, -1 to 1. */
export function wob(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = x - X, b = y - Y, c = z - Z; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  const q = (j: number, k: number) => hash3(X, Y + j, Z + k) * (1 - a) + hash3(X + 1, Y + j, Z + k) * a; return ((q(0, 0) * (1 - b) + q(1, 0) * b) * (1 - c) + (q(0, 1) * (1 - b) + q(1, 1) * b) * c) * 2 - 1;
}
export interface Cut { mat?: number; /** Of the sides; broken brick unless told. */ side?: number; bevel?: number; /** How far worn edges wander, metres. */ worn?: number; ao?: number; back?: boolean; front?: boolean; /** Longest straight edge before it is broken up. */ step?: number }
/** Gathers faces into pieces. A piece is what flies, tumbles and lands as one; everything in it carries the piece's middle and a number of its own. */
export class Mason {
  p: number[] = []; n: number[] = []; m: number[] = []; c: number[] = []; private from = 0; private r: () => number; count = 0;
  constructor(seed: number) { this.r = rng(seed); }
  tri(a: Vector3, b: Vector3, c: Vector3, mat: number, ao = [1, 1, 1], edge = [0, 0, 0], n?: Vector3) {
    const N = n ?? b.clone().sub(a).cross(c.clone().sub(a)).normalize(); if (!(N.lengthSq() > 0.5)) return;
    [a, b, c].forEach((q, i) => { this.p.push(q.x, q.y, q.z); this.n.push(N.x, N.y, N.z); this.m.push(mat, ao[i], edge[i]); });
  }
  /** Closes the piece begun after the last call. */
  end(seed = this.r(), at?: Vector3) {
    const k = this.p.length / 3; if (k === this.from) return; const c = V(0, 0, 0); for (let i = this.from; i < k; i++) c.add(V(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2])); c.divideScalar(k - this.from); if (at) c.copy(at);
    for (let i = this.from; i < k; i++) this.c.push(c.x, c.y, c.z, seed); this.from = k; this.count++;
  }
  /** A convex outline in x and y, cut through from z1 (the face) back to z0. */
  cut(o: number[][], z0: number, z1: number, k: Cut = {}) {
    let area = 0; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; area += a[0] * b[1] - b[0] * a[1]; } if (area < 0) o = [...o].reverse();
    const { mat = BRICK, side = CORE, bevel = 0.05, worn = 0.03, ao = 1, back = true, front = true, step = 1.3 } = k, out: number[][] = [];
    for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let j = 0; j < n; j++) out.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); }
    let cx = 0, cy = 0; for (const q of out) { cx += q[0]; cy += q[1]; } cx /= out.length; cy /= out.length;
    const w = out.map(([x, y]) => [x + wob(x * 1.7 + 5, y * 1.7, z1) * worn, y + wob(x * 1.7, y * 1.7 + 9, z1) * worn]), d = w.map(([x, y]) => Math.max(bevel && 0.01, bevel * (0.5 + 1.1 * hash3(x, y, z1)))), n = w.length;
    const ring = (z: number, b: number) => w.map(([x, y], i) => { const l = Math.hypot(cx - x, cy - y) || 1, q = Math.min(0.45, b * d[i] * 1.3 / l); return V(x + (cx - x) * q, y + (cy - y) * q, z); }), A = ring(z1 - bevel, 0), B = ring(z1, 1), C = ring(z0, 0), m = V(cx, cy, z1), e = [ao, ao, ao], near = Math.min(...w.map(([x, y], i) => { const [p, q] = w[(i + 1) % n], l = Math.hypot(p - x, q - y) || 1; return Math.abs((p - x) * (y - cy) - (x - cx) * (q - y)) / l; })), mid = 1 - near / Math.min(0.13, near * 0.4);
    const plain = !bevel && n === 4; if (plain) for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) { if (front) this.tri(B[a], B[b], B[c], mat, e, [0, 0, 0], V(0, 0, 1)); if (back) this.tri(C[a], C[c], C[b], mat === RELIEF ? BRICK : mat, e); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (front && !plain) this.tri(m, B[i], B[j], mat, e, bevel ? [mid, 1, 1] : [0, 0, 0], V(0, 0, 1)); if (bevel) { this.tri(A[i], A[j], B[j], mat, e, [1, 1, 1]); this.tri(A[i], B[j], B[i], mat, e, [1, 1, 1]); } const s = [ao * 0.45, ao * 0.45, ao * 0.9]; this.tri(C[i], C[j], A[j], side, s); this.tri(C[i], A[j], A[i], side, [ao * 0.45, ao * 0.9, ao * 0.9]); if (back && !plain) this.tri(V(cx, cy, z0), C[j], C[i], mat === RELIEF ? BRICK : mat, e); }
  }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k: Cut = {}) { this.cut([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, { side: k.mat ?? BRICK, ...k }); }
  /** A box standing the other way: cut on its top, for things walked on. Face at y1. */
  plate(o: number[][], y0: number, y1: number, k: Cut = {}) { const at = this.p.length; this.cut(o.map(([x, z]) => [x, -z]), y0, y1, k); for (let i = at; i < this.p.length; i += 3) { for (const q of [this.p, this.n]) { const y = q[i + 1]; q[i + 1] = q[i + 2]; q[i + 2] = -y; } } }
  /** A flag or a tread, by its sides. */
  tread(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, k: Cut = {}) { this.plate([[x0, z1], [x1, z1], [x1, z0], [x0, z0]], y0, y1, { side: k.mat ?? BRICK, ...k }); }
  /** Turns what `f` makes about the upright through (x, z), then moves nothing. */
  yawed(a: number, x: number, z: number, f: () => void) { const at = this.p.length, c = Math.cos(a), s = Math.sin(a); f(); for (let i = at; i < this.p.length; i += 3) { const X = this.p[i] - x, Z = this.p[i + 2] - z, U = this.n[i], W = this.n[i + 2]; this.p[i] = x + X * c + Z * s; this.p[i + 2] = z - X * s + Z * c; this.n[i] = U * c + W * s; this.n[i + 2] = -U * s + W * c; } }
  /** Broken rubble: an uneven lump filling a box. */
  lump(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat = CORE, rough = 0.35, seg = 2) {
    const c = V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), h = V((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), s = this.r() * 90, at = (x: number, y: number, z: number) => { const q = V(x, y, z), l = q.length() / 1.35, k = 1 - Math.max(0, l - 0.75) * 0.55; return V(c.x + h.x * x * k + wob(x * 1.6 + s, y * 1.6, z * 1.6) * rough * h.x * 0.6, c.y + h.y * y * k + wob(x * 1.6, y * 1.6 + s, z * 1.6) * rough * h.y * 0.6, c.z + h.z * z * k + wob(x * 1.6, y * 1.6, z * 1.6 + s) * rough * h.z * 0.6); };
    for (const [u, v, w] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const g of [-1, 1]) for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) { const P = (a: number, b: number) => { const q = [0, 0, 0]; q[u] = a / seg * 2 - 1; q[v] = b / seg * 2 - 1; q[w] = g; return at(q[0], q[1], q[2]); }, a = P(i, j), b = P(i + 1, j), d = P(i + 1, j + 1), e = P(i, j + 1); if (g > 0) { this.tri(a, b, d, mat); this.tri(a, d, e, mat); } else { this.tri(a, d, b, mat); this.tri(a, e, d, mat); } }
  }
  geometry(inst?: Record<string, { size: number; data: number[] }>): BufferGeometry {
    const g = inst ? new InstancedBufferGeometry() : new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('aMt', new BufferAttribute(new Float32Array(this.m), 3)); g.setAttribute('aPc', new BufferAttribute(new Float32Array(this.c), 4));
    if (inst) for (const k in inst) { const d = inst[k]; g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(d.data), d.size)); (g as InstancedBufferGeometry).instanceCount = d.data.length / d.size; }
    g.boundingSphere = new Sphere(V(0, 0, 0), 400); return g;
  }
}
export function put(g: BufferGeometry, m: Material, cast = true, receive = true): Mesh { const o = new Mesh(g, m); o.castShadow = cast; o.receiveShadow = receive; o.frustumCulled = false; return o; }

// ---- the look ----
/** Shared clocks: seconds, and how hard the furnace in the middle burns. */
export const now = uniform(0) as Q, kiln = uniform(0) as Q;
const rgb = (h: number) => uniform(new Color(h)) as Q;
export const h11 = (a: Q) => fract(sin(a.mul(127.13)).mul(43758.5453)) as Q, h21 = (a: Q, b: Q) => fract(sin(a.mul(12.9898).add(b.mul(78.233))).mul(43758.5453)) as Q;
export const turn = (v: Q, k: Q, a: Q) => { const c = T.cos(a), s = sin(a); return v.mul(c).add(cross(k, v).mul(s)).add(k.mul(dot(k, v)).mul(c.oneMinus())); };
/** The colour of fire by its heat, 0 black to 1 white-hot. */
export const ember = (h: Q) => vec3(smoothstep(0, 0.45, h).mul(3.2), pow(h.clamp(0, 1), 2.1).mul(1.9), pow(h.clamp(0, 1), 4.5).mul(1.1));
/** What a mover returns: where the point is, the piece's own x and y axes, the place in the pattern, a number for the thing, its heat, and how hot its niches burn. */
export interface Moved { pos: Q; X: Q; Y: Q; P?: Q; seed: Q; heat?: Q; fire?: Q; /** How worn its lips are, in place of what the shape says. */ edge?: Q }
/** Burnt brick and pale stone, jointed with pitch. `move` runs on the graphics card for every point, so thousands of pieces fly with nothing done here. */
/** Dante's breast, in the world. */ export const man = T.uniform(new Vector3()) as Q;
/** What stands or flies between the lens and Dante thins out round him, grain by grain; his shadow and theirs stay whole. */
export function gap(near = 1.5, wide = 3): Q {
  const D = T.cameraViewMatrix.mul(vec4(man, 1)).xyz, P = T.positionView, t = T.dot(P, D).div(T.dot(D, D).max(1)), off = T.length(P.sub(D.mul(t))).div(t.clamp(0.05, 1)), clear = max(smoothstep(near, wide, off), max(smoothstep(0.8, 0.45, T.length(D).mul(t.oneMinus())), smoothstep(0.02, 0, t)));
  return clear.greaterThan(T.interleavedGradientNoise(T.screenCoordinate.xy).mul(0.92).add(0.04));
}
export function burnt(move: () => Moved, o: { name: string; deep?: number; /** How much light it gives back. */ dim?: number; /** Blood runs on it, as much as the mover's `fire` says. */ gore?: boolean; /** Stands so far off that the fog of the level would swallow it: it keeps a thin haze of its own and its blacks. */ far?: boolean; /** Snow lies on it. */ snow?: boolean; /** It gives way to the eye where it stands before Dante. */ thin?: boolean; /** Its darkest places are held up, so that a dark figure reads against it. */ lift?: boolean } = { name: 'burnt' }): MeshStandardNodeMaterial {
  void loadScans(); const m = new MeshStandardNodeMaterial({ roughness: 0.9 }), vP = varyingProperty('vec4', 'vP'), vN = varyingProperty('vec3', 'vNl'), vX = varyingProperty('vec3', 'vXa'), vY = varyingProperty('vec3', 'vYa'), vM = varyingProperty('vec4', 'vMt'), vW = varyingProperty('vec4', 'vWo');
  const aMt = attribute('aMt', 'vec3'), pos = attribute('position', 'vec3'), nor = attribute('normal', 'vec3');
  m.positionNode = Fn(() => { const q = move(), p = q.pos.toVar(); vP.assign(vec4(q.P ?? pos, floor(q.seed.mul(256)).div(256))); vN.assign(nor); vX.assign(q.X); vY.assign(q.Y); vM.assign(vec4(aMt.xy, q.edge ?? aMt.z, q.heat ?? 0)); vW.assign(vec4(p, q.fire ?? 0)); return p; })();
  const P = vP.xyz, S = floor(vP.w.mul(256).add(0.5)).div(256).toVar(), n = normalize(vN).toVar(), id = vM.x.add(0.5).floor().toVar(), ao = vM.y.clamp(0, 1), edge = vM.z.clamp(0, 1), hot = vM.w, is = (k: number) => id.equal(k), bits = (...k: number[]) => k.map(is).reduce((a, b) => a.or(b));
  const an = abs(n), top = an.y.greaterThan(0.62), ax = an.x.greaterThan(an.z), flag = is(FLAG), glz = is(GLAZE), U = select(top, P.x, select(ax, P.z, P.x)).toVar(), Vv = select(top, P.z, P.y).toVar(), dU = select(top.or(ax.not()), vec3(1, 0, 0), vec3(0, 0, 1)), dV = select(top, vec3(0, 0, 1), vec3(0, 1, 0));
  const w3 = select(top, vec3(0, 1, 0), select(ax, vec3(1, 0, 0), vec3(0, 0, 1))), slow = mx_noise_float(P.mul(0.23).add(S.mul(17))).mul(0.5).add(0.5).toVar(), scan = readScan('rock', P.add(S.mul(3.1)), w3, slow, 2.3), lum = dot(scan.c, vec3(0.3, 0.59, 0.11)).toVar(), grit = mx_noise_float(P.mul(2.7).add(S.mul(5))).toVar();
  // Courses. Stone is laid larger than brick.
  const stone = bits(STONE).or(flag.and(max(abs(P.x).sub(4.1), abs(P.z).sub(3.6)).greaterThan(0))), wood = is(WOOD), bronze = is(BRONZE), ch = select(stone, float(0.9), select(flag, float(0.5), float(0.33))), bl = select(stone, float(1.7), select(flag, float(0.98), float(0.86)));
  const v1 = Vv.div(ch).add(grit.mul(0.035)), row = floor(v1), u1 = U.div(bl).add(fract(row.mul(0.5))).add(h11(row.add(3)).mul(0.13)).add(grit.mul(0.02)), col = floor(u1), one = h21(col.add(S.mul(9)), row).toVar();
  const fu = fract(u1).sub(0.5), fv = fract(v1).sub(0.5), du = float(0.5).sub(abs(fu)).mul(bl), dv = float(0.5).sub(abs(fv)).mul(ch), laid = select(wood.or(bronze).or(is(FIRE)).or(is(ICE)), float(0), float(1)), close = smoothstep(0.55, 0.12, fwidth(v1)).mul(laid).toVar(), jd = min(du, dv).add(grit.mul(0.012)).toVar();
  const lost = smoothstep(0.93, 0.95, one).mul(close).mul(select(flag.or(stone), float(0.25), float(1))).toVar(), joint = max(smoothstep(0.034, 0.012, jd).mul(close), lost.mul(0.6)).toVar(), round = smoothstep(0.085, 0.02, jd).mul(close).mul(joint.oneMinus()), way = select(du.lessThan(dv), dU.mul(fu.sign()), dV.mul(fv.sign()));
  // Figures in relief: along the ramp once to a bay, on the court one to a flag.
  const kind = h11(S.mul(3.3)), fuv = vec2(select(kind.lessThan(0.55), P.x.add(4.1).div(8.2).mul(0.5), P.x.add(4.1).div(8.2).mul(0.5).add(0.5)), P.z.negate().add(2.9).div(5.8)), tier = P.y.sub(0.25).div(2.1), ruv = vec2(P.x.div(6.71).add(0.5).add(select(glz, floor(tier).mul(0.5), float(0))).add(floor(h11(S.mul(5.1)).mul(2)).mul(0.5)), tier), carved = is(RELIEF).and(n.z.greaterThan(0.7)).or(glz.and(an.z.greaterThan(0.7))).or(flag.and(abs(P.x).lessThan(4.05)).and(abs(P.z).lessThan(2.85)).and(n.y.greaterThan(0.7)));
  const cv = texture(relief(), select(flag, fuv, ruv)), on = select(carved, float(1), float(0)), rub = select(flag, smoothstep(0.75, 0.35, slow.add(grit.mul(0.12))), smoothstep(0.95, 0.55, slow)).mul(on).toVar(), carve = cv.xy.sub(0.5).mul(rub), lift = cv.z.mul(rub);
  // Colour. Clay from ochre to nearly black where the kiln took it; pitch runs from the joints.
  const clay = mix(mix(rgb(o.lift ? 0x33261f : 0x16110f), rgb(0x5a3b2f), smoothstep(0.1, 0.8, one)), rgb(0x92765f), smoothstep(0.7, 0.98, one)), pale = mix(rgb(0x5f564c), rgb(0xa79a86), one), core = mix(rgb(o.lift ? 0x2a1f1b : 0x120d0c), rgb(0x50342a), smoothstep(-0.25, 0.5, grit.add(lum.sub(0.7).mul(0.6))));
  const grain = mx_noise_float(vec3(P.x.mul(0.7), P.y.mul(9), P.z.mul(9)).add(S.mul(7))), timber = mix(rgb(0x120c09), rgb(0x5d4532), grain.mul(0.5).add(0.5)), metal = mix(rgb(0x1f2a25), rgb(0x8a6232), smoothstep(-0.2, 0.4, grit.add(edge.mul(0.5))));
  const sound = smoothstep(0.86, 0.7, slow.add(grit.mul(0.16))).mul(select(glz, float(1), float(0))).toVar(), blue = mix(rgb(0x0b2347), rgb(0x2f6da0), one.mul(0.8).add(grit.mul(0.15)).clamp(0, 1));
  let c = select(stone, pale, select(bits(CORE), core, select(glz, mix(clay, blue, sound), select(wood, timber, select(bronze, metal, select(is(ICE), mix(rgb(0x1c2f3c), rgb(0x8ca5b4), slow.add(grit.mul(0.3)).clamp(0, 1)), select(is(MUD), mix(rgb(0x5b4a38), rgb(0xa08a68), one), clay))))))) as Q; c = c.mul(mix(vec3(1), mix(scan.c, vec3(lum), 0.5), 0.85)).mul(slow.mul(0.75).add(0.55));
  c = mix(c, mix(select(glz, blue, rgb(o.lift ? 0x2b2a2c : 0x0f1013)), select(glz, mix(rgb(0xcfc3a6), rgb(0xc58a3a), floor(tier).mul(0.5).fract().mul(2)), rgb(0xa58d70)), select(glz, smoothstep(0.03, 0.22, lift), smoothstep(0.04, 0.85, lift))).mul(lum.mul(0.9).add(0.3)).mul(one.mul(0.4).add(0.7)), rub.mul(select(flag, float(0.74), float(0.85)))); const run = smoothstep(0.32, 0.62, mx_noise_float(vec3(U.mul(1.9), Vv.mul(0.16), S.mul(13)))).mul(select(top.or(wood).or(bronze).or(is(FIRE)), float(0), float(1))).mul(on.oneMinus()).toVar(), pitch = max(joint.mul(rub.mul(0.55).oneMinus()), run.mul(o.lift || o.snow ? 0.45 : 0.85)).toVar();
  c = mix(c, vec3(0.006, 0.005, 0.006), pitch.mul(0.94)); const X = normalize(vX), Y = normalize(vY), Z = cross(X, Y), out = (v: Q) => X.mul(v.x).add(Y.mul(v.y)).add(Z.mul(v.z));
  // Lips are knocked pale, and ash lies on what faces up: this is what shows where a stone ends.
  c = mix(c, rgb(0xc0b19b).mul(lum.mul(0.5).add(0.5)), smoothstep(0.35, 0.95, edge.add(grit.mul(0.35))).mul(select(wood.or(bronze), float(0.15), float(o.lift ? 0.36 : 0.62)))); const g0 = out(n), ash = smoothstep(0.55, 0.95, g0.y).mul(smoothstep(0.25, 0.7, slow.add(grit.mul(0.2)))).mul(select(flag, float(0.3), select(wood, float(0.12), float(0.5)))); c = mix(c, rgb(0x8f8a86), ash.mul(pitch.oneMinus()));
  let red: Q = float(0); if (o.gore) { const v = P.y, a = T.atan(P.x, P.z); red = smoothstep(0.42, 0.5, mx_noise_float(vec3(a.mul(2.6), v.mul(0.2).add(now.mul(0.11)), S)).mul(0.42).add(mx_noise_float(vec3(a.mul(7), v.mul(0.5).add(now.mul(0.3)), S)).mul(0.16)).add(vW.w.mul(0.42)).add(0.18)).toVar(); c = mix(c, mix(rgb(0x2a0203), rgb(0x5e0807), grit.mul(0.5).add(0.5)), red); }
  // Soot: great dark shapes over everything the furnace has licked.
  const w0 = vW.xyz, grime = smoothstep(-0.28, 0.34, mx_noise_float(w0.mul(vec3(0.085, 0.045, 0.085))).add(mx_noise_float(w0.mul(vec3(0.31, 0.12, 0.31))).mul(0.45))).toVar(); c = mix(c, c.mul(mix(o.lift ? vec3(0.42, 0.41, 0.44) : vec3(0.1, 0.095, 0.1), vec3(1.12), grime)), select(flag.or(wood).or(bronze), float(0), kiln.mul(select(top, float(0.4), float(1)))));
  const white = o.snow ? smoothstep(0.35, 0.8, g0.y.add(grit.mul(0.25))).mul(smoothstep(0.12, 0.4, slow.add(grit.mul(0.2)))).mul(0.92).add(smoothstep(0.55, 0.9, mx_noise_float(P.mul(1.7)).add(smoothstep(0.7, 0, vW.y)).add(g0.y.mul(0.3))).mul(0.6)).clamp(0, 1).toVar() : float(0); c = mix(c, rgb(0xa9b4c2).mul(lum.mul(0.2).add(0.85)), white);
  const flat = scan.g.mul(1.15).sub(way.mul(round).mul(0.9)).add(dU.mul(one.sub(0.5)).add(dV.mul(h21(row, col).sub(0.5))).mul(close).mul(0.24)).sub(vec3(carve.x, select(flag, float(0), carve.y), select(flag, carve.y.negate(), float(0))).mul(-7.5)).add(vec3(grit, mx_noise_float(P.mul(3.9)), grit.negate()).mul(select(bits(CORE), float(0.55), float(0.12)))), bent = normalize(n.sub(flat.sub(n.mul(dot(flat, n))).mul(0.9))), N = normalize(out(bent)).toVar();
  const y = vW.y, dark = smoothstep(o.deep ?? -34, -2, y), hole = is(NICHE); m.colorNode = c.mul(o.dim ?? 1).mul(mix(float(0.12), float(1), dark)).mul(select(hole, float(0.25), float(1))).mul(ao.mul(0.75).add(0.25)); m.aoNode = ao; m.normalNode = transformNormalToView(N); m.metalnessNode = select(bronze, float(0.7), float(0));
  m.roughnessNode = mix(select(bronze, float(0.45), mix(float(0.92), scan.r, 0.4)), float(0.3), pitch.mul(on.oneMinus())).clamp(0.2, 1); m.roughnessNode = mix(m.roughnessNode as Q, float(0.34), max(sound.mul(white.oneMinus()).mul(0.8), select(is(ICE), float(0.8), float(0)))); if (o.gore) m.roughnessNode = mix(m.roughnessNode as Q, float(0.12), red);
  // Fire: in the joints when the brick is fresh from the kiln, behind the niches that burn, and thrown from the furnace on whatever faces it.
  const lick = mx_noise_float(vec3(P.x.mul(0.9), P.y.mul(0.55).sub(now.mul(1.7)), P.z.mul(0.9).add(S.mul(31)))).mul(0.5).add(0.5).toVar(), crack = smoothstep(0.5, 0.72, mx_noise_float(P.mul(0.8).add(S.mul(3))).mul(0.5).add(0.5).add(grit.mul(0.18))), seam = max(joint.mul(lost.mul(0.8).oneMinus()).mul(select(bits(CORE), crack.mul(0.75), float(1))), run.mul(0.22));
  const patch = smoothstep(0.62, 0.3, slow.add(grit.mul(0.22)).add(hot.oneMinus().mul(0.35)).sub(0.12)), sky = select(bits(STONE), g0.y.max(0), float(0)).mul(kiln).mul(0.2), heat = hot.mul(select(stone, float(0.5), float(1))).mul(seam.mul(0.85).add(0.03)).mul(lick.mul(0.6).add(0.55)).mul(smoothstep(-0.55, 0.45, grit).mul(0.75).add(0.25)).mul(patch), tongue = smoothstep(-0.5, 0.75, mx_noise_float(vec3(U.mul(2.1), Vv.mul(1.1).sub(now.mul(3.1)), S.mul(23).add(now.mul(0.4)))).add(lick.sub(0.5))), blaze = select(is(FIRE), hot.max(vW.w), select(hole, vW.w, float(0))).mul(tongue.mul(0.8).add(0.16)); const inn = vec3(vW.x, 0, vW.z).negate(), far = length(inn), face = dot(N, normalize(vec3(inn.x, float(-3), inn.z))).max(0), pulse = sin(now.mul(3.1)).mul(0.09).add(sin(now.mul(7.7)).mul(0.05)).add(1);
  m.emissiveNode = ember(max(heat, blaze)).mul(select(hole.or(is(FIRE)), float(1), dark)).add(c.mul(vec3(0.62, 0.78, 1)).mul(sky).mul(ao)).add(c.mul(vec3(1, 0.36, 0.09)).mul(face).mul(ao).mul(kiln).mul(pulse).mul(float(7).div(far.div(15).pow(2.4).add(1))).mul(grime.mul(0.8).add(0.2)).mul(smoothstep(52, 8, y).mul(0.85).add(0.15)).mul(smoothstep(-45, -5, y)));
  if (o.lift) m.emissiveNode = (m.emissiveNode as Q).add(c.mul(vec3(0.2, 0.25, 0.33)).mul(ao).mul(kiln).mul(dark));
  if (o.far) { m.fog = false; m.emissiveNode = (m.emissiveNode as Q).add(rgb(0x20242c).mul(smoothstep(20, 85, y).mul(0.3).add(0.08))); }
  if (o.thin) { m.maskNode = gap(); m.maskShadowNode = T.bool(true); } m.name = `nimrod:${o.name}`; return m;
}
