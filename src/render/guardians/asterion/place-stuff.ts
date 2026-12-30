import { BufferAttribute, Color, IcosahedronGeometry, MeshStandardNodeMaterial, Vector3, type BufferGeometry } from 'three/webgpu';
import { rng } from '../../../sim/math.ts';
import { loadScans, readScan } from '../../skins/scans.ts';
import { h11, Mason, T, turn, wob, type Q } from '../nimrod/place-stuff.ts';
import { mx_noise_float } from '../../noise.ts';
import { frescoes } from './place-fresco.ts';
import { clear, thin } from './thin.ts';
export { h11, Mason, put, T, turn, wob, type Q } from '../nimrod/place-stuff.ts';
const { abs, attribute, cross, dot, float, floor, Fn, fract, fwidth, max, min, mix, normalize, select, sin, smoothstep, texture, transformNormalToView, uniform, uniformArray, varyingProperty, vec2, vec3, vec4 } = T;

/** What a face is made of. LIME and RUBBLE have the numbers the mason gives to a side or a back that he is told nothing about. */
export const LIME = 0, /** Dressed gypsum of Knossos. */ GYPSUM = 1, RUBBLE = 2, /** Red paint on cypress. */ RED = 3, FRESCO = 4, BLACK = 5, BRONZE = 6, WOOD = 7, EARTH = 8, BONE = 9, CLOTH = 10, /** Flagstones of the palace. */ PAVE = 11;

/** Seconds; and how far the Labyrinth is up, for what it does to the ground. */
export const now = uniform(0) as Q, risen = uniform(0) as Q, /** Seconds since the mountain let go, or -1. */ slip = uniform(-1) as Q;
/** Oil lamps of the Labyrinth, each alight 0 to 1. A stone knows the lamp that lights it. */
export const LAMPS = 14, /** And the fires at the door of the passage. */ DOOR = 14, alight: number[] = new Array(LAMPS + 1).fill(0); const flame = uniformArray(alight as never, 'float') as Q;

// ---- shaping ----
export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Cuts a rectangle, half sizes `w` and `d` about the origin, into the cells of scattered points. */
export function cells(w: number, d: number, pts: number[][]) {
  return pts.map((p, i) => { let o = [[-w, -d], [w, -d], [w, d], [-w, d]]; pts.forEach((q, j) => { if (i === j) return; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, nx = q[0] - p[0], nz = q[1] - p[1], s = (a: number[]) => (a[0] - mx) * nx + (a[1] - mz) * nz, r: number[][] = []; o.forEach((a, k) => { const b = o[(k + 1) % o.length], sa = s(a), sb = s(b); if (sa <= 0) r.push(a); if (sa * sb < 0) { const t = sa / (sa - sb); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); o = r; }); return o; }).filter(o => o.length > 2);
}
/** A block fallen from a limestone face: flat breaks where it parted, rough between them. */
export function rock(M: Mason, seed: number, detail: number, at: Vector3, size: Vector3, mat = LIME) {
  const r = rng(seed), P = new IcosahedronGeometry(1, detail).getAttribute('position'), cuts = Array.from({ length: 11 }, (_, i) => ({ d: (i < 6 ? V(i === 0 ? 1 : i === 1 ? -1 : 0, i === 2 ? 1 : i === 3 ? -1 : 0, i === 4 ? 1 : i === 5 ? -1 : 0).add(V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.7)) : V(r() - 0.5, r() - 0.5, r() - 0.5)).normalize(), k: 0.5 + r() * 0.28 })), o: Vector3[] = [];
  for (let i = 0; i < P.count; i++) { const v = new Vector3().fromBufferAttribute(P, i), k = v.dot(v); let l = 1; for (const c of cuts) { const q = v.dot(c.d); if (q > 0) l = Math.min(l, c.k / q); } v.multiplyScalar(l / Math.sqrt(k)); const n = 1 + wob(v.x * 3 + seed, v.y * 3, v.z * 3) * 0.07; o.push(v.multiplyScalar(n).multiply(size).add(at)); }
  for (let i = 0; i < o.length; i += 3) { const low = (v: Vector3) => 0.55 + 0.45 * Math.min(1, Math.max(0, (v.y - at.y) / size.y + 0.9)); M.tri(o[i], o[i + 1], o[i + 2], mat, [low(o[i]), low(o[i + 1]), low(o[i + 2])], [0.2, 0.2, 0.2]); }
}
/** Turned round the upright: rings of [height, radius]. */
export function lathe(M: Mason, x: number, y: number, z: number, rings: number[][], n: number, mat: number | ((j: number) => number)) {
  const P = (j: number, i: number) => { const a = i / n * Math.PI * 2; return V(x + Math.sin(a) * rings[j][1], y + rings[j][0], z + Math.cos(a) * rings[j][1]); }, N = (i: number) => { const a = (i + 0.5) / n * Math.PI * 2; return V(Math.sin(a), 0, Math.cos(a)); };
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const m = typeof mat === 'number' ? mat : mat(j), a = P(j, i), b = P(j, i + 1), c = P(j + 1, i + 1), d = P(j + 1, i), flat = Math.abs(rings[j + 1][0] - rings[j][0]) > 0.4 * Math.abs(rings[j + 1][1] - rings[j][1]) ? N(i) : undefined; M.tri(a, b, c, m, undefined, undefined, flat); M.tri(a, c, d, m, undefined, undefined, flat); }
}
/** The Minoan column: it grows wider as it goes up. Red, with a black cushion under a square slab. `h` in all. */
export function column(M: Mason, x: number, y: number, z: number, h: number, r: number, n = 9) {
  const t = h - r * 1.5; lathe(M, x, y, z, [[0, r * 1.15], [r * 0.3, r * 1.15], [r * 0.32, r * 0.8], [t * 0.55, r * 0.92], [t, r], [t + r * 0.12, r * 1.1], [t + r * 0.45, r * 1.5], [t + r * 0.85, r * 1.46], [t + r * 1.02, r * 1.1]], n, j => j < 2 || j > 3 ? BLACK : RED); M.box(x - r * 1.45, x + r * 1.45, y + t + r, y + h, z - r * 1.45, z + r * 1.45, { mat: BLACK, bevel: 0.02, worn: 0.02, step: 9, back: true });
}
/** Horns of consecration: `w` wide, standing on y, seen along z. */
export function horns(M: Mason, x: number, y: number, z: number, w: number, d: number, mat = GYPSUM) {
  const h = w * 0.95, k: Parameters<Mason['cut']>[3] = { mat, side: mat, bevel: 0.05, worn: 0.03, step: 9 }; M.cut([[-0.5, 0], [0.5, 0], [0.42, 0.24], [0, 0.17], [-0.42, 0.24]].map(([a, b]) => [x + a * w, y + b * h]), z - d / 2, z + d / 2, k);
  for (const s of [-1, 1]) for (const o of [[[0.08, 0.19], [0.5, 0.17], [0.5, 0.52], [0.27, 0.46]], [[0.27, 0.44], [0.5, 0.5], [0.53, 1], [0.43, 0.86]]]) M.cut(o.map(([a, b]) => [x + s * a * w, y + b * h]), z - d / 2, z + d / 2, k);
}
/** The double axe, flat along z, `w` from edge to edge. */
export function labrys(M: Mason, x: number, y: number, z: number, w: number, d: number) {
  for (const s of [-1, 1]) for (const [a, b] of [[[0.05, 0.1], [0.3, 0.2]], [[0.3, 0.2], [0.47, 0.42]]]) M.cut([[a[0], -a[1]], [b[0], -b[1]], [b[0] + (b[0] > 0.4 ? 0.05 : 0), 0], [b[0], b[1]], [a[0], a[1]]].map(([p, q]) => [x + s * p * w, y + q * w]), z, z + d, { mat: BRONZE, side: BRONZE, bevel: 0.05, worn: 0.008, step: 9 });
  M.box(x - w * 0.055, x + w * 0.055, y - w * 0.62, y + w * 0.34, z, z + d + 0.05, { mat: WOOD, bevel: 0.03, step: 9 });
}
/** Gives every point made since `from` the same few numbers. */
export class Marks { data: number[] = []; size: number; constructor(size: number) { this.size = size; } to(M: Mason, ...v: number[]) { const n = M.p.length / 3; while (this.data.length < n * this.size) this.data.push(...v); } on(g: BufferGeometry, name: string) { g.setAttribute(name, new BufferAttribute(new Float32Array(this.data), this.size)); return this; } }

/** Scattered cells in the plane: how far the nearest middle is, how far the next, and a number for the cell. */
const scatter = Fn(([p]: Q[]) => { const i = floor(p), f = fract(p), b = vec3(8, 8, 0).toVar(); for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const o = vec2(x, y), c = i.add(o), h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))).mul(43758.5453)), d = T.length(o.add(h.mul(0.86).add(0.07)).sub(f)).toVar(); b.assign(select(d.lessThan(b.x), vec3(d, b.x, h.x), vec3(b.x, min(b.y, d), b.z))); } return b; }) as Q;
// ---- the look ----
const rgb = (h: number) => uniform(new Color(h)) as Q;
/** What a mover returns: where the point is, the piece's own x and y axes, the place in the pattern, a number for the thing. `N`: the normal, where the mover bends the surface itself. */
export interface Moved { pos: Q; X?: Q; Y?: Q; P?: Q; seed: Q; N?: Q; /** Cracks, 0 to 1. */ crack?: Q; /** Lamplight, and which lamp's. */ lit?: Q; /** Which picture is on it. */ pic?: Q; /** How far torn earth clings to it. */ dirt?: Q; /** How much of the evening is kept from it. */ shade?: Q }
export interface Look { name: string; /** Metres to one repeat of the scanned rock. */ grain?: number; /** The palace floor breaks through. */ court?: boolean; /** It is a field of broken blocks, this many metres across. */ scree?: number; dim?: number }
const paint = (() => { let t: Q; return () => t ??= texture(frescoes()); })();

/** Limestone, gypsum, plaster, painted wood and bronze under old blood and lamp soot. `move` runs on the graphics card, so thousands of stones fly with nothing done here. */
export function stone(move: () => Moved, o: Look): MeshStandardNodeMaterial {
  void loadScans(); const m = new MeshStandardNodeMaterial({ roughness: 0.92 }), vP = varyingProperty('vec4', 'vP'), vN = varyingProperty('vec3', 'vNl'), vX = varyingProperty('vec3', 'vXa'), vY = varyingProperty('vec3', 'vYa'), vM = varyingProperty('vec4', 'vMt'), vL = varyingProperty('vec4', 'vLm');
  const aMt = attribute('aMt', 'vec3'), pos = attribute('position', 'vec3'), nor = attribute('normal', 'vec3');
  m.positionNode = Fn(() => { const q = move(), p = q.pos.toVar(); vP.assign(vec4(q.P ?? pos, floor(q.seed.mul(256)).div(256))); vN.assign(q.N ?? nor); vX.assign(q.X ?? vec3(1, 0, 0)); vY.assign(q.Y ?? vec3(0, 1, 0)); vM.assign(vec4(aMt, q.crack ?? 0)); vL.assign(vec4(q.lit ?? 0, q.pic ?? 0, q.dirt ?? 0, q.shade ?? 0)); return p; })();
  const P = vP.xyz, S = floor(vP.w.mul(256).add(0.5)).div(256).toVar(), n = normalize(vN).toVar(), id = vM.x.add(0.5).floor().toVar(), ao = vM.y.clamp(0, 1), edge = vM.z.clamp(0, 1), crk = vM.w, is = (...k: number[]) => k.map(i => id.equal(i)).reduce((a, b) => a.or(b)), pick = (list: [Q, Q][], last: Q) => list.reduceRight((e, [c, v]) => select(c, v, e), last);
  const an = abs(n), w3 = an.pow(5).toVar(), wt = w3.div(w3.x.add(w3.y).add(w3.z).max(1e-4)), top = an.y.greaterThan(0.62), ax = an.x.greaterThan(an.z), U = select(top, P.x, select(ax, P.z, P.x)).toVar(), W = select(top, P.z, P.y).toVar(), dU = select(top.or(ax.not()), vec3(1, 0, 0), vec3(0, 0, 1)), dV = select(top, vec3(0, 0, 1), vec3(0, 1, 0));
  const Ps = P.add(S.mul(37)), slow = mx_noise_float(Ps.mul(0.21)).mul(0.5).add(0.5).toVar(), grit = mx_noise_float(Ps.mul(2.3)).toVar(), scan = readScan('rock', Ps, wt, slow, o.grain ?? 2.6), lum = dot(scan.c, vec3(0.3, 0.59, 0.11)).toVar();
  const crag = is(LIME), gyp = is(GYPSUM), rub = is(RUBBLE), pave = is(PAVE), fres = is(FRESCO), metal = is(BRONZE), wood = is(WOOD), X = normalize(vX), Y = normalize(vY), Z = cross(X, Y), out = (v: Q) => X.mul(v.x).add(Y.mul(v.y)).add(Z.mul(v.z)), g0 = out(n);
  // Beds of limestone, tilted as the mountain left them, with iron run out of the seams.
  const bed = Ps.y.mul(0.9).add(Ps.x.mul(0.17)).add(Ps.z.mul(0.09)).add(slow.mul(1.7)), seam = smoothstep(0.9, 1, sin(bed.mul(2.1))).add(smoothstep(0.93, 1, sin(bed.mul(5.3).add(slow.mul(9)))).mul(0.6)).mul(smoothstep(-0.25, 0.25, grit)).toVar(), blot = mx_noise_float(Ps.mul(0.55)).add(grit.mul(0.45)).toVar(), rust = smoothstep(0.12, 0.62, mx_noise_float(vec3(Ps.x.mul(0.33), Ps.y.mul(0.09), Ps.z.mul(0.33))).add(grit.mul(0.12))).toVar();
  const lime = mix(mix(mix(rgb(0x67645f), rgb(0x9b968c), smoothstep(-1.3, 1.3, blot)), rgb(0x8a5a3c), rust.mul(0.3)), rgb(0x24211f), seam.mul(0.55)), crisp = mix(rgb(0xa9a497), rgb(0xebe5d6), smoothstep(-0.4, 0.5, mx_noise_float(vec3(Ps.x.mul(1.1), Ps.y.mul(3.7).add(Ps.x.mul(0.8)), Ps.z.mul(1.1))).add(grit.mul(0.25))));
  // Flags lie in courses. Rubble walling is rough stones bedded in red mud, and a shattered face parts along the same kind of cells: both are drawn, not built.
  const flag = o.court ? T.bool(true) : pave, rowH = 0.92, rowW = 1.18, v1 = W.div(rowH).add(mx_noise_float(vec3(U.mul(1.3), W.mul(0.6), S.mul(9))).mul(0.1)), row = floor(v1), u1 = U.div(rowW).add(h11(row.add(S.mul(5)).add(1)).mul(3)).add(grit.mul(0.05)), fu = fract(u1).sub(0.5), fv = fract(v1).sub(0.5), dw = float(0.5).sub(abs(fu)).mul(rowW), dh = float(0.5).sub(abs(fv)).mul(rowH);
  const at = vec2(U, W).add(S.mul(19)).add(vec2(grit, mx_noise_float(Ps.mul(2.3).add(9))).mul(select(rub, float(0.03), float((o.scree ?? 1.2) * 0.06)))), cell = scatter(select(rub, at.div(vec2(0.46, 0.3)), at.div(o.scree ?? 1.5))).toVar(), rift = cell.y.sub(cell.x).toVar();
  const near = smoothstep(0.7, 0.2, fwidth(v1)).toVar(), nigh = smoothstep(0.75, 0.25, fwidth(W).add(fwidth(U)).div(0.3)).toVar(), torn = o.court ? smoothstep(0.1, 0.02, mx_noise_float(Ps.mul(0.17)).mul(0.5).add(0.5).add(grit.mul(0.05)).sub(risen.mul(1.25)).add(0.3)).toVar() : float(0), laid = max(select(pave, near, select(rub, nigh, float(0))), torn.mul(near)).toVar(), jd = select(flag, min(dw, dh).add(grit.mul(0.02)), rift.mul(0.3).add(grit.mul(0.01))).toVar(), one = select(flag, h11(floor(u1).mul(1.7).add(row.mul(7.3)).add(S)), cell.z).toVar(), joint = smoothstep(0.05, 0.012, jd).mul(laid).toVar(), round = smoothstep(0.13, 0.03, jd).mul(laid).mul(joint.oneMinus()), way = select(flag, select(dw.lessThan(dh), dU.mul(fu.sign()), dV.mul(fv.sign())), vec3(0));
  const field = mix(mix(rgb(0x4d4843), rgb(0xa39c8e), one), rgb(0x3a2219), joint.mul(0.82)).mul(select(rub, cell.x.mul(0.5).oneMinus(), float(1))), flags = mix(mix(rgb(0x67645e), rgb(0xb0aa9c), one), rgb(0x40211a), joint.mul(0.85));
  // The picture: a band of lime plaster, half of it scraped away. The seven red lines are the plasterer's own ground.
  const pu = P.x.div(6.6).add(0.5), pv = P.y.sub(1.42).div(2.08), k = floor(vL.y.add(0.5)), side = select(P.z.greaterThan(0), pu, pu.oneMinus()), auv = vec2(k.mod(2).add(side.clamp(0.004, 0.996)).mul(0.5), float(3).sub(floor(k.div(2))).add(pv.clamp(0.01, 0.99)).mul(0.25)), pic = paint().sample(auv), wear = mx_noise_float(Ps.mul(vec3(0.62, 0.8, 0.62))).add(mx_noise_float(Ps.mul(2.1)).mul(0.42)).add(grit.mul(0.12)).toVar(), fore = an.z.greaterThan(0.6), on = select(fres.and(fore), float(1), float(0)), left = smoothstep(0.2, 0.13, wear).mul(on).toVar(), lip = smoothstep(0.13, 0.19, wear).mul(smoothstep(0.3, 0.2, wear)).mul(on), faded = mix(rgb(0xb7a58b), pic.rgb, smoothstep(0.24, -0.2, wear.add(grit.mul(0.2))).mul(0.45).add(0.55)), plaster = mix(rgb(0x8d6a52).mul(lum.mul(0.5).add(0.5)), faded, left);
  const barn = mx_noise_float(vec3(P.x.mul(7), P.y.mul(0.8), P.z.mul(7)).add(S.mul(7))).toVar(), beam = mx_noise_float(vec3(P.x.mul(0.8), P.y.mul(9), P.z.mul(9)).add(S.mul(7))), bare = smoothstep(0.12, 0.42, wear.add(barn.mul(0.25))), redp = mix(mix(rgb(0x8a130a), rgb(0xc4321a), slow), rgb(0x3b2a20), bare), blk = mix(rgb(0x14161b), rgb(0x4a4038), bare.mul(0.8)), brz = mix(mix(rgb(0x3d2814), rgb(0xb27a35), smoothstep(-0.25, 0.5, grit.mul(0.7).add(edge.mul(0.8)).add(slow.sub(0.5)))), rgb(0x3f6a5a), smoothstep(0.2, 0.55, wear).mul(0.7));
  let c = pick([[crag, lime], [gyp, crisp], [rub, field], [is(RED), redp], [fres, plaster], [is(BLACK), blk], [metal, brz], [wood, mix(rgb(0x120d0a), rgb(0x54402f), beam.mul(0.5).add(0.5))], [is(EARTH), mix(rgb(0x2c1a13), rgb(0x5b3b2b), slow.add(grit.mul(0.3)))], [is(BONE), mix(rgb(0x6d5a43), rgb(0xcdbd9c), slow.add(grit.mul(0.2)))], [is(CLOTH), mix(rgb(0x240c0b), rgb(0x6b2a20), slow)]], flags) as Q;
  // The palace floor shows through the torn slope once the Labyrinth is up.
  if (o.court) c = mix(c, mix(mix(rgb(0x6f6b64), rgb(0xbdb6a6), one), rgb(0x54251b), joint.mul(0.85)), torn);
  const sharp = lum.max(0.02).pow(select(left.greaterThan(0.5).or(metal), float(0.45), float(1.55))), speck = mx_noise_float(Ps.mul(13)).toVar(); c = c.mul(mix(vec3(1), scan.c.div(lum.max(0.1)), 0.45)).mul(sharp).mul(slow.mul(0.3).add(0.84)).mul(speck.mul(0.22).add(1));
  // The arris is broken, not rounded: bites out of it, clean and pale where they are fresh.
  const bite = smoothstep(0.5, 0.56, edge.mul(0.62).add(mx_noise_float(Ps.mul(4.7)).mul(0.5)).add(speck.mul(0.16))).mul(select(crag.or(gyp).or(rub).or(pave), float(1), float(0))).toVar();
  c = mix(c, rgb(0xcfc9bc).mul(lum.mul(0.7).add(0.35)), bite.mul(0.5).max(lip.mul(0.7)));
  const damp = smoothstep(-0.1, 0.5, mx_noise_float(vec3(U.mul(1.6), W.mul(0.35), S.mul(3).add(1)))).mul(select(crag.or(metal), float(0), float(0.5))); c = c.mul(damp.oneMinus());
  // Old blood at the height of a shoulder, dragged along by those who felt their way in the dark, and run down.
  const drag = mx_noise_float(vec3(U.mul(0.55), W.mul(5.5), S.mul(3))).add(mx_noise_float(vec3(U.mul(6), W.mul(1.1), S.mul(5))).mul(0.45)), blood = select(top.or(crag).or(is(EARTH, BONE, CLOTH)), float(0), smoothstep(0.16, 0.42, drag.add(mx_noise_float(vec3(U.mul(0.21), S.mul(9), 2)).mul(0.6)))).mul(smoothstep(0.55, 1.25, P.y)).mul(smoothstep(1.95, 1.45, P.y)).mul(smoothstep(0, 0.01, vL.y)).toVar(); c = mix(c, rgb(0x360806), blood.mul(0.86));
  // Broken blocks lying as they stopped: each turned its own way, black between.
  let heap: Q = vec3(0); if (o.scree) { const s2 = scatter(at.div(o.scree * 0.31).add(cell.z.mul(9))).toVar(), far = smoothstep(0.9, 0.3, fwidth(U).add(fwidth(W)).div(o.scree * 0.31)), g = (q: Q) => dU.mul(q.z.sub(0.5)).add(dV.mul(fract(q.z.mul(17.3)).sub(0.5))); const sunk = smoothstep(-0.35, 0.3, blot); heap = g(cell).mul(0.95).add(g(s2).mul(far).mul(0.8)); c = c.mul(mix(float(1), smoothstep(0, 0.24, rift).mul(0.7).add(0.3), sunk)).mul(mix(float(1), smoothstep(0, 0.3, s2.y.sub(s2.x)).mul(0.4).add(0.6), far.mul(sunk.oneMinus().mul(0.7).add(0.3)))).mul(cell.z.mul(0.4).add(0.8)); }
  // Earth it was buried in; ash on what faces up; soot over the lamps.
  const clod = smoothstep(0.38, 0.62, vL.z.add(mx_noise_float(Ps.mul(0.9)).mul(0.35)).add(grit.mul(0.15))).toVar(); c = mix(c, rgb(0x4b2f23).mul(lum.mul(0.7).add(0.4)), clod.mul(0.9)); const ash = smoothstep(0.5, 0.95, g0.y).mul(smoothstep(0.3, 0.8, slow.add(grit.mul(0.08)))).mul(joint.oneMinus()).mul(0.38); c = mix(c, rgb(0x8f8d8c), ash);
  // Cracks spread from where the horn went in.
  const split = smoothstep(crk.mul(0.055), crk.mul(0.015), rift.add(speck.mul(0.03))).mul(smoothstep(0.02, 0.2, crk)).mul(smoothstep(-0.05, 0.3, mx_noise_float(Ps.mul(0.8)).add(crk.mul(0.25)))).toVar(), dust = smoothstep(crk.mul(0.3), crk.mul(0.09), rift).mul(crk).mul(split.oneMinus()); c = mix(mix(c, rgb(0xd9ccb6), dust.mul(0.6)), vec3(0.008, 0.006, 0.006), split);
  const flat = scan.g.mul(select(left.greaterThan(0.5).or(metal), float(0.25), select(crag, float(1.75), float(1.35)))).sub(way.mul(round).mul(1.05)).add(dU.mul(one.sub(0.5)).add(dV.mul(fract(one.mul(7.7)).sub(0.5))).mul(laid).mul(0.22)).add(vec3(grit, mx_noise_float(Ps.mul(3.9)), grit.negate()).mul(select(crag.or(rub), float(0.32), float(0.1)))).add(heap).add(vec3(speck, mx_noise_float(Ps.mul(11).add(5)), speck.negate()).mul(bite.mul(0.9).add(0.1))).add(dU.mul(barn).mul(select(is(RED).or(wood), float(0.35), float(0)))), bent = normalize(n.sub(flat.sub(n.mul(dot(flat, n))).mul(0.95))), N = normalize(out(bent)).toVar(), shut = ao.mul(0.8).add(0.2).mul(joint.mul(0.55).oneMinus());
  m.colorNode = c.mul(shut).mul(vL.w.mul(0.74).oneMinus()).mul(o.dim ?? 1); m.aoNode = ao; m.normalNode = transformNormalToView(N); m.metalnessNode = select(metal, float(0.75), float(0)); m.roughnessNode = pick([[metal, float(0.42).add(grit.mul(0.1))], [is(RED, BLACK), float(0.55)], [gyp, mix(float(0.62), scan.r, 0.4)]], mix(float(0.93), scan.r, 0.4)).sub(blood.mul(0.28)).clamp(0.2, 1);
  const li = floor(vL.x), beat = sin(now.mul(9.3).add(li.mul(2.1))).mul(0.06).add(sin(now.mul(23.7).add(li)).mul(0.04)).add(0.95); m.emissiveNode = c.mul(vec3(0.075, 0.145, 0.22)).mul(N.y.mul(0.4).add(0.6)).mul(shut).mul(ao).mul(o.dim ?? 1).add(c.mul(vec3(1, 0.5, 0.17)).mul(fract(vL.x)).mul(7.5).mul(flame.element(li.toInt())).mul(beat).mul(shut)); // first the cold of the evening sky in the shade, then the lamp
  if (!o.court) thin(m, clear()); m.name = `asterion:${o.name}`; return m;
}
export { turn as rot };
