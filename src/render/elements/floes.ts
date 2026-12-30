import { BufferAttribute, BufferGeometry, DataTexture, DynamicDrawUsage, FloatType, Mesh, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, NearestFilter, PlaneGeometry, Quaternion, RGBAFormat, Vector2, Vector3, Vector4 } from 'three/webgpu';
import { ICE, type Ice } from '../../sim/ice.ts';
import { rng } from '../../sim/math.ts';
import type { Sim } from '../../sim/sim.ts';
import type { SimEvent, V3 } from '../../sim/types.ts';
import { noiseTexture } from '../fx/noise.ts';
import { mx_noise_float } from '../noise.ts';
import { tsl, type N } from '../post/nodes.ts';
import { readScan } from '../skins/scans.ts';
import { liquidAt } from './field.ts';
import { ramp } from './gpu.ts';
import { clock } from './ground.ts';
import { bounded, metresAt, solidAt } from './screen.ts';
const { abs, attribute, cameraPosition, cross, dot, exp, float, floor, Fn, If, length, max, min, mix, normalize, positionGeometry, positionWorld, screenUV, texture, transformNormalToView, uniform, uniformArray, varying, vec2, vec3, vec4 } = tsl;
const fuzz = (p: N): N => mx_noise_float(p);
const noise = (p: N): N => texture(noiseTexture(), p);

/** How far below the top of the ice the water stands. */ export const WATER_DOWN = 0.28;
/** How thick the ice is that breaks. */ const THICK = 0.36;

// --- what every surface knows of it -------------------------------------------
const table = (w: number, h: number) => { const t = new DataTexture(new Float32Array(w * h * 4).fill(1), w, h, RGBAFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
/** How deep the hard snow lies on the lake, 0 to 1: where the wind has swept, there is none. `rough`: a little of the snow's own relief, to fray its edge. */
export const sweptAt = (p: N, rough: N): N => ramp(0.16, 0.44, fuzz(p.mul(0.09)).add(fuzz(p.mul(vec3(1, 1, 0.45)).mul(0.5)).mul(0.42)).add(fuzz(p.mul(2.4)).mul(0.12)).add(rough));
const none = table(4, 4), size = uniform(new Vector2(4, 4)), from = uniform(new Vector2(1e6, 1e6)), PLATES: N = texture(none);
/** One plate: where its point is, how badly it is cracked, and how far it is shut, 0 open to 1 whole. */
const plate = (c: N): N => PLATES.sample(c.add(0.5).div(size)).level(0);
/**
 * The state of the ice at a place of the lake, worked out from the same points as the rules use: how white with cracks it is; whether there is ice, 0 to 1; metres to the nearest edge of a hole, or below
 * nought how new the ice is; how badly the plate is cracked. `run`: how far sideways the line of sight goes for each metre down, so that a crack is seen as the wall it is and not as a line.
 */
export const iceAt = (p: N, run: N): N => Fn(() => {
  const out = vec4(0, 1, 9, 0).toVar(), c = p.div(ICE.plate).sub(from).toVar(), w = max(length(p.dFdx()), length(p.dFdy())).max(0.004).toVar(), rag = noise(p.mul(0.83)).toVar(), fine = noise(p.mul(3.1)).toVar();
  If(c.x.greaterThan(1).and(c.y.greaterThan(1)).and(c.x.lessThan(size.x.sub(1))).and(c.y.lessThan(size.y.sub(1))), () => {
    const q = p.add(rag.rg.sub(0.5).mul(0.17)).add(fine.rg.sub(0.5).mul(0.05)).toVar(), at = floor(q.div(ICE.plate).sub(from)).toVar(), me = vec4(0).toVar(), best = float(1e9).toVar(), near: N[] = [];
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const t = plate(at.add(vec2(i, j))).toVar(), r = t.xy.sub(q), l = dot(r, r).toVar(); near.push(t); If(l.lessThan(best), () => { best.assign(l); me.assign(t); }); }
    const line = float(0).toVar(), wall = float(0).toVar(), grain = vec2(0).toVar(), rim = float(9).toVar(), edge = float(9).toVar();
    for (const t of near) { const o = t.xy.sub(me.xy).toVar(), l = length(o).toVar(); If(l.greaterThan(0.01), () => {
      const n = o.div(l).toVar(), d = dot(t.xy.add(me.xy).mul(0.5).sub(q), n).toVar(), h = max(me.z, t.z).toVar(), on = ramp(0.1, 0.4, h).toVar(), /* never one width for long */ wide = h.mul(0.03).add(0.002).mul(rag.b.sub(0.35).max(0.04).mul(2.6)).mul(fine.r.add(0.4)).add(w.mul(0.55)).toVar(); edge.assign(min(edge, d));
      line.assign(max(line, ramp(wide, wide.mul(0.3), d).mul(on)));
      // The crack goes down through the ice: its face catches the light on the side one looks at.
      const go = dot(run, n).negate().toVar(), deep = d.div(max(go, 0.02)); const seen = ramp(THICK * 1.4, 0.03, deep).mul(ramp(0.02, 0.2, go)).mul(on).mul(h.mul(0.5).add(0.3)).toVar(); If(seen.greaterThan(wall), () => { wall.assign(seen); grain.assign(vec2(q.x.mul(n.y).sub(q.y.mul(n.x)), deep)); });
      If(t.w.lessThan(0.999).notEqual(me.w.lessThan(0.999)), () => { rim.assign(min(rim, d)); });
    }); }
    // Broken as glass breaks: in long ribs that run down it.
    const rib = noise(vec2(grain.x.mul(0.42), grain.y.mul(0.1))).toVar(); line.assign(max(line, wall.mul(ramp(0.38, 0.72, rib.r.mul(0.6).add(rib.g.mul(0.45))).mul(0.85).add(0.08))));
    // Hairlines run through the plate itself, and more of them the worse it is hurt.
    const hair = (s: number, k: number): N => { const g = noise(q.mul(s).add(k)); return ramp(0.028, 0.004, abs(g.r.sub(g.g))); }; line.assign(max(line, hair(0.11, 3.7).max(hair(0.19, 8.1).mul(ramp(0.35, 0.8, me.z))).mul(ramp(0.12, 0.55, me.z)).mul(fine.g.mul(0.9).add(0.1)).mul(0.75)));
    // It knits from its edges inward, in needles.
    const needles = noise(vec2(q.x.add(q.y.mul(0.35)).mul(0.9), q.y.sub(q.x.mul(0.35)).mul(0.22))).g.mul(0.5).add(fine.g.mul(0.18)), grown = ramp(-0.05, 0.06, me.w.mul(1.5).sub(edge.mul(0.75)).sub(needles)).mul(ramp(0, 0.04, me.w));
    const young = ramp(1, 0.72, me.w).toVar(); out.assign(me.w.lessThan(0.999).select(vec4(line.mul(young.mul(0.7).oneMinus()), grown, young.add(0.001).negate(), me.z), vec4(line, ramp(0, w.mul(1.5), rim), rim, me.z)));
  });
  return out;
})();
/** Whether a place lies in a hole or within reach of one: there is black water, and not only the dark of the deep, under the ice there. */
const wetAt = (p: N): N => Fn(() => { const c = floor(p.div(ICE.plate).sub(from)).toVar(), k = float(0).toVar(); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const t = plate(c.add(vec2(i, j)).clamp(vec2(0), size.sub(1))).toVar(); k.assign(max(k, ramp(1.7, 1.35, length(t.xy.sub(p))).mul(t.w.lessThan(0.999).select(1, 0)))); } return k; })();

// --- the shape of a plate -----------------------------------------------------
interface Corner { x: number; z: number; /** The plate on the far side of the edge that begins here. */ to: number }
/** The corners of a plate, and who lies beyond each edge. */
function shape(I: Ice, k: number): Corner[] {
  const x = I.px[k]!, z = I.pz[k]!, i0 = k % I.w, j0 = Math.floor(k / I.w), R = 3; let P: Corner[] = [{ x: x - R, z: z - R, to: -1 }, { x: x + R, z: z - R, to: -1 }, { x: x + R, z: z + R, to: -1 }, { x: x - R, z: z + R, to: -1 }];
  for (let j = Math.max(0, j0 - 2); j <= Math.min(I.d - 1, j0 + 2); j++) for (let i = Math.max(0, i0 - 2); i <= Math.min(I.w - 1, i0 + 2); i++) {
    const q = j * I.w + i; if (q === k) continue; const nx = I.px[q]! - x, nz = I.pz[q]! - z, m = (I.px[q]! + x) / 2 * nx + (I.pz[q]! + z) / 2 * nz, side = (c: Corner) => c.x * nx + c.z * nz - m, out: Corner[] = [];
    P.forEach((a, n) => { const b = P[(n + 1) % P.length]!, u = side(a), v = side(b); if (u <= 0) out.push(a); if (u <= 0 !== v <= 0) { const t = u / (u - v), cut = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; out.push({ ...cut, to: u <= 0 ? q : a.to }); } }); P = out;
  }
  return P.filter((a, n) => { const b = P[(n + 1) % P.length]!; return Math.hypot(a.x - b.x, a.z - b.z) > 0.02; });
}

const SLOTS = 224, CORNERS = 6, LONG = CORNERS * 18, EDGES = 420, EDGE = 36;
interface Piece { plate: number; p: Vector3; v: Vector3; q: Quaternion; w: Vector3; r: number; seed: number; home: Vector3; wet: boolean; /** Frozen in: it lies in the ice as it was caught, until that breaks again. */ held: boolean }
/** What the pieces need of the elements. */
export interface Throws { water: (p: V3, n: number, r: number, speed: number, d?: V3) => void; mist: (p: V3, n: number, r: number, speed: number, k: number, d?: V3) => void; chips: (p: V3, n: number, size: number, speed: number) => void; ripple: (p: V3, r: number, k: number) => void }

/**
 * The lake as it breaks: black water in the holes, the thickness of the ice about them, and the pieces that tilt, bob and freeze in again.
 * Three draws, and none while it is whole. The sheet itself belongs to the level, and reads `iceAt`.
 */
export class Floes {
  readonly objects: Mesh[]; private I: Ice; private data: DataTexture; private T: Throws; private turns = -1; private marks = -1; private shapes = new Map<number, Corner[]>(); private rand = rng(515); private y: number; private first = 2;
  private walls: BufferGeometry; private pieces: BufferGeometry; private poses: DataTexture; private slots: (Piece | null)[] = Array.from({ length: SLOTS }, () => null); private open = new Set<number>(); private water: Mesh; private sides: Mesh; private blocks: Mesh;
  private stains = Array.from({ length: 8 }, () => new Vector4(0, 0, 0, 0)); private bled = 0;
  constructor(sim: Sim, T: Throws) {
    const I = this.I = sim.ice!; this.T = T; this.y = I.spec.y; this.data = table(I.w, I.d); size.value.set(I.w, I.d); from.value.set(I.i0, I.j0); PLATES.value = this.data; this.tell();
    const x0 = I.i0 * ICE.plate, z0 = I.j0 * ICE.plate, W = I.w * ICE.plate, D = I.d * ICE.plate, cx = x0 + W / 2, cz = z0 + D / 2;
    const flat = new PlaneGeometry(W, D); flat.rotateX(-Math.PI / 2); flat.translate(cx, this.y - WATER_DOWN, cz); this.water = new Mesh(flat, this.deep()); this.water.renderOrder = 1; this.water.receiveShadow = true;
    this.walls = new BufferGeometry(); for (const [n, s] of [['position', 3], ['normal', 3], ['aDown', 1]] as const) this.walls.setAttribute(n, new BufferAttribute(new Float32Array(EDGES * EDGE * s), s).setUsage(DynamicDrawUsage)); this.sides = new Mesh(this.walls, this.cut()); this.sides.receiveShadow = true;
    this.pieces = new BufferGeometry(); for (const [n, s] of [['position', 3], ['normal', 3], ['aPiece', 2]] as const) this.pieces.setAttribute(n, new BufferAttribute(new Float32Array(SLOTS * LONG * s), s).setUsage(DynamicDrawUsage)); this.poses = table(SLOTS, 3); (this.poses.image.data as Float32Array).fill(0); this.blocks = new Mesh(this.pieces, this.block()); this.blocks.castShadow = this.blocks.receiveShadow = true;
    this.objects = [this.water, this.sides, this.blocks]; this.objects.forEach((o, i) => { o.name = `el:lake-${['water', 'edge', 'pieces'][i]}`; bounded(o, cx, this.y, cz, W / 2, 3, D / 2); });
  }
  // --- what they are made of ---
  private deep() {
    const m = new MeshPhysicalNodeMaterial(), q = positionWorld.xz, S = uniformArray(this.stains, 'vec4') as N; m.transparent = true; m.depthWrite = false;
    const e = 0.12, tilt = Fn(() => { const h = (x: number, z: number): N => liquidAt(q.add(vec2(x, z))).x, t = clock.mul(0.021), a = noise(q.mul(0.19).add(vec2(t, t.mul(0.6)))), b = noise(q.mul(0.47).sub(vec2(t.mul(1.3), t))); return vec2(h(e, 0).sub(h(-e, 0)), h(0, e).sub(h(0, -e))).div(e * 2).clamp(-1.2, 1.2).add(vec2(a.r.add(b.g.mul(0.6)).sub(0.8), a.g.add(b.r.mul(0.6)).sub(0.8)).mul(0.34)); })().toVar();
    const seen = Fn(() => {
      const here = positionWorld.distance(cameraPosition).toVar(), bent = screenUV.add(tilt.mul(vec2(0.05, -0.05)).div(here.mul(0.22).add(0.6))).clamp(0.002, 0.998).toVar(), to = metresAt(bent).greaterThan(here).select(bent, screenUV).toVar(), down = metresAt(to).sub(here).max(0).toVar(), red = float(0).toVar(), cloud = noise(q.mul(0.36).add(clock.mul(0.012))).r.add(noise(q.mul(1.1).sub(clock.mul(0.02))).g.mul(0.5)).toVar();
      for (let i = 0; i < this.stains.length; i++) { const s = S.element(i); red.assign(max(red, s.w.mul(ramp(1, 0.1, length(q.sub(s.xy)).div(max(s.z, 0.01)).add(cloud.sub(0.75).mul(1.1)))))); }
      const clear = solidAt(to).mul(exp(vec3(1.15, 0.5, 0.4).mul(down).negate())).mul(0.6).add(vec3(0.0006, 0.004, 0.006)); return mix(clear, solidAt(to).mul(vec3(0.16, 0.006, 0.004)).add(vec3(0.02, 0.0008, 0.0006)), red.mul(0.94));
    })();
    m.colorNode = vec4(0.002, 0.006, 0.008, 1); m.emissiveNode = seen; m.normalNode = normalize(transformNormalToView(normalize(vec3(tilt.x.negate(), 1, tilt.y.negate())))); m.roughnessNode = float(0.06); m.metalnessNode = float(0); m.ior = 1.33; m.envMapIntensity = 1.3; m.opacityNode = wetAt(q); m.alphaTest = 0.02; return m;
  }
  private cut() {
    const m = new MeshStandardNodeMaterial(), d = varying(attribute('aDown', 'float')) as N, n = tsl.normalWorldGeometry, k = abs(n).pow(4), w = k.div(k.x.add(k.y).add(k.z).max(1e-4)), s = readScan('ice', positionWorld, w, noise(positionWorld.xz.mul(0.2)).r, 1.1), lum = tsl.luminance(s.c).toVar(), crush = ramp(0.22, 0.02, d.add(lum.sub(1).mul(-0.1))).toVar();
    m.colorNode = mix(mix(vec3(0.1, 0.24, 0.29), vec3(0.015, 0.06, 0.085), d), vec3(0.62, 0.7, 0.76), crush.max(ramp(1.4, 2.6, lum).mul(0.6))).mul(lum.mul(0.35).add(0.65)); m.emissiveNode = vec3(0.012, 0.05, 0.062).mul(ramp(1.1, 0.1, d)).mul(lum.mul(0.5).add(0.5)); m.roughnessNode = mix(float(0.18), float(0.7), crush); m.side = 2; return m;
  }
  private block() {
    const m = new MeshStandardNodeMaterial(), a = attribute('aPiece', 'vec2') as N, P: N = texture(this.poses), row = (y: number): N => P.sample(vec2(a.x.add(0.5).div(SLOTS), y)).level(0), at = row(1 / 6).toVar(), q = row(0.5).toVar(), home = varying(row(5 / 6).xyz.add(positionGeometry)) as N, turn = (v: N): N => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
    const local = varying(positionGeometry) as N, up = varying(tsl.normalGeometry) as N, side = varying(a.y) as N, seed = varying(a.x) as N; m.positionNode = turn(positionGeometry).mul(at.w).add(at.xyz); m.normalNode = normalize(varying(transformNormalToView(turn(tsl.normalGeometry))));
    const p = local.add(vec3(seed.mul(1.7), 0, seed.mul(3.1))), k = abs(up).pow(4), w = k.div(k.x.add(k.y).add(k.z).max(1e-4)), s = readScan('ice', p, w, noise(p.xz.mul(0.2)).r, 1.6), lum = tsl.luminance(s.c).toVar(), top = ramp(0.5, 0.9, up.y).toVar(), snow = top.mul(sweptAt(home, noise(p.xz.mul(1.9)).r.sub(0.5).mul(0.3))).toVar();
    // Clear and nearly black in its depth, clouded with bubbles in layers as the lake froze, and crushed white along every edge.
    const eye = normalize(cameraPosition.sub(positionWorld)), face = dot(tsl.normalWorld, eye).abs(), layer = noise(vec2(p.x.add(p.z).mul(0.09), local.y.mul(1.9).add(seed.mul(0.31)))).r, cloud = ramp(0.5, 0.8, layer.add(noise(p.xz.mul(0.8).add(p.y)).g.mul(0.35)).sub(0.1)).mul(top.oneMinus()), body = mix(vec3(0.008, 0.035, 0.05), vec3(0.06, 0.17, 0.21), face.oneMinus().mul(0.8).add(lum.sub(1).mul(0.4)).clamp(0, 1)), crumb = noise(p.xz.add(p.y.mul(0.7)).mul(2.7)).b, white = ramp(1.3, 2.6, lum).mul(0.7).max(cloud.mul(0.4)).max(ramp(float(0.99).sub(crumb.mul(0.22)), 1, side)).toVar();
    m.colorNode = mix(mix(body, vec3(0.6, 0.69, 0.75), white), vec3(0.56, 0.62, 0.69), snow.mul(0.85)).mul(lum.mul(0.3).add(0.7)); m.roughnessNode = mix(mix(float(0.12), float(0.6), white), float(0.88), snow); m.emissiveNode = mix(vec3(0.008, 0.03, 0.038), vec3(0.001, 0.006, 0.009), top).mul(snow.oneMinus()); return m;
  }
  // --- what the rules say ---
  private tell() { const I = this.I, a = this.data.image.data as Float32Array; for (let k = 0; k < I.age.length; k++) { a[k * 4] = I.px[k]!; a[k * 4 + 1] = I.pz[k]!; a[k * 4 + 2] = I.age[k]! >= 0 ? 1 - (1 - ICE.scar) * I.shut(k) : I.hurt[k]!; a[k * 4 + 3] = I.shut(k) >= 1 && I.age[k]! >= 0 ? 0.998 : I.shut(k); } this.data.needsUpdate = true; }
  private shapeOf(k: number) { let s = this.shapes.get(k); if (!s) this.shapes.set(k, s = shape(this.I, k)); return s; }
  /** The face of the ice about every hole. It is broken, so no two hands of it lie in one plane. */
  private edge() {
    const G = this.walls, p = G.getAttribute('position') as BufferAttribute, nn = G.getAttribute('normal') as BufferAttribute, dn = G.getAttribute('aDown') as BufferAttribute, I = this.I, y = this.y; let v = 0; const a = new Vector3(), b = new Vector3(), c = new Vector3(), e = new Vector3(), f = new Vector3();
    const jag = (x: number, z: number, s: number) => { const h = Math.sin(x * 91.7 + z * 57.3 + s * 13.1) * 43758.5453; return h - Math.floor(h); };
    for (const k of this.open) { const S = this.shapeOf(k); for (let i = 0; i < S.length; i++) { const A = S[i]!, B = S[(i + 1) % S.length]!; if (A.to < 0 || I.age[A.to]! >= 0 || v + EDGE > EDGES * EDGE) continue; const l = Math.hypot(I.px[A.to]! - I.px[k]!, I.pz[A.to]! - I.pz[k]!), ox = (I.px[A.to]! - I.px[k]!) / l, oz = (I.pz[A.to]! - I.pz[k]!) / l;
      const at = (n: number, r: number) => { const t = n / 3, x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t, off = r === 0 ? 0.09 : r === 1 ? 0.03 + jag(x, z, 1) * 0.1 : 0.12 + jag(x, z, 2) * 0.16; return [x + ox * off, y - (r === 0 ? 0.004 : r === 1 ? 0.1 + jag(x, z, 3) * 0.1 : THICK + jag(x, z, 4) * 0.08), z + oz * off] as const; };
      for (let n = 0; n < 3; n++) for (let r = 0; r < 2; r++) for (const t of [[[n, r], [n + 1, r], [n, r + 1]], [[n + 1, r], [n + 1, r + 1], [n, r + 1]]]) { const q = t.map(([g, h]) => at(g!, h!)); a.set(...q[0]!); b.set(...q[1]!); c.set(...q[2]!); e.subVectors(b, a); f.subVectors(c, a); e.cross(f).normalize(); if (e.x * ox + e.z * oz > 0) e.negate(); q.forEach((o, j) => { p.setXYZ(v, ...o); nn.setXYZ(v, e.x, e.y, e.z); dn.setX(v++, t[j]![1]! / 2); }); }
    } } G.setDrawRange(0, v); p.needsUpdate = nn.needsUpdate = dn.needsUpdate = true;
  }
  /** A plate has gone: it comes apart in three or four, which are thrown as the blow threw them. */
  private burst(k: number, him: V3) {
    const S = this.shapeOf(k), I = this.I, r = this.rand, fx = I.from[k * 3]!, fz = I.from[k * 3 + 1]!, f = Math.min(1.8, I.from[k * 3 + 2]!), n = S.length; if (n < 3) return; const mid = { x: I.px[k]! + (r() - 0.5) * 0.3, z: I.pz[k]! + (r() - 0.5) * 0.3 }, parts = n > 4 ? 3 : 2, s0 = Math.floor(r() * n);
    for (let g = 0; g < parts; g++) {
      const lo = Math.round(g * n / parts), hi = Math.round((g + 1) * n / parts), ring = [mid]; for (let i = lo; i <= hi; i++) { const c = S[(s0 + i) % n]!; ring.push({ x: c.x, z: c.z }); } if (ring.length > CORNERS) ring.length = CORNERS; if (r() < 0.16) continue; let slot = this.slots.indexOf(null); if (slot < 0) { let far = 0; this.slots.forEach((o, i) => { const d = o!.held ? Math.hypot(o!.p.x - him.x, o!.p.z - him.z) : 0; if (d > far) { far = d; slot = i; } }); if (slot < 0) return; }
      const c = ring.reduce((o, q) => ({ x: o.x + q.x / ring.length, z: o.z + q.z / ring.length }), { x: 0, z: 0 }), fit = 0.8 + r() * 0.1, pts = ring.map(q => ({ x: (q.x - c.x) * fit, z: (q.z - c.z) * fit })), size = Math.max(...pts.map(q => Math.hypot(q.x, q.z))); this.build(slot, pts, THICK * (0.6 + r() * 0.3));
      const dx = c.x - fx, dz = c.z - fz, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, near = Math.exp(-l * 0.35), go = f * (0.45 + near * 0.8), spin = f * (1.4 + r() * 2.2) * (0.5 + near);
      this.slots[slot] = { plate: k, p: new Vector3(c.x, this.y - 0.15, c.z), v: new Vector3(ux * go * 0.7, go * (1.1 + r() * 1.3), uz * go * 0.7), q: new Quaternion(), w: new Vector3(-uz * spin + (r() - 0.5) * 1.5, (r() - 0.5) * 1.4, ux * spin + (r() - 0.5) * 1.5), r: size, seed: r() * 9, home: new Vector3(c.x, this.y, c.z), wet: false, held: false };
    }
  }
  /** The body of one piece, in the slot's own stretch of the buffers. */
  private build(slot: number, pts: { x: number; z: number }[], tall: number) {
    const G = this.pieces, p = G.getAttribute('position') as BufferAttribute, nn = G.getAttribute('normal') as BufferAttribute, id = G.getAttribute('aPiece') as BufferAttribute, from = slot * LONG, h = tall / 2, m = pts.length, r = this.rand; let v = from; const e = new Vector3(), f = new Vector3();
    const chip = (lo: number, hi: number, y: number, up: number) => pts.map(q => { const k = lo + r() * (hi - lo); return { x: q.x * k + (r() - 0.5) * 0.05, y: y + (r() - 0.5) * up, z: q.z * k + (r() - 0.5) * 0.05 }; }), low = chip(0.72, 0.98, -h, h * 0.5), belt = chip(0.9, 1.08, h * 0.2, h * 0.8), hub = { x: 0, y: h, z: 0 }, foot = { x: 0, y: -h * 1.1, z: 0 }, top = pts.map(q => ({ x: q.x, y: h * (0.92 + r() * 0.12), z: q.z })), mean = (a: V3, b: V3, c: V3) => ({ x: a.x + b.x + c.x, y: a.y + b.y + c.y, z: a.z + b.z + c.z });
    const tri = (a: V3, b: V3, c: V3, side: [number, number, number]) => { e.set(b.x - a.x, b.y - a.y, b.z - a.z); f.set(c.x - a.x, c.y - a.y, c.z - a.z); e.cross(f).normalize(); const o = mean(a, b, c), out = e.x * o.x + e.y * o.y + e.z * o.z > 0, q = out ? [a, b, c] : [a, c, b], s = out ? side : [side[0], side[2], side[1]]; if (!out) e.negate(); q.forEach((g, i) => { p.setXYZ(v, g.x, g.y, g.z); nn.setXYZ(v, e.x, e.y, e.z); id.setXY(v++, slot, s[i]!); }); };
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; tri(hub, top[i]!, top[j]!, [0, 1, 1]); tri(foot, low[i]!, low[j]!, [0, 1, 1]); tri(top[i]!, top[j]!, belt[i]!, [1, 1, 0]); tri(top[j]!, belt[j]!, belt[i]!, [1, 0, 0]); tri(belt[i]!, belt[j]!, low[i]!, [0, 0, 1]); tri(belt[j]!, low[j]!, low[i]!, [0, 1, 1]); }
    for (; v < from + LONG; v++) { p.setXYZ(v, 0, 0, 0); nn.setXYZ(v, 0, 1, 0); id.setXY(v, slot, 0); } for (const b of [p, nn, id]) { b.addUpdateRange(from * b.itemSize, LONG * b.itemSize); b.needsUpdate = true; }
  }
  // --- what happens on it ---
  event(e: SimEvent) {
    if (e.t === 'respawn') { this.slots.fill(null); for (const s of this.stains) s.w = 0; return; } if (e.t !== 'ice') return; const T = this.T, p = e.p, up = { x: p.x, y: this.y + 0.05, z: p.z }, low = { x: p.x, y: this.y - WATER_DOWN, z: p.z };
    switch (e.phase) {
      case 'crack': { const n = Math.min(4, 1 + Math.round(e.n / 4)); T.chips(up, 3 * n, 0.09, 2.2); T.mist(up, n, 0.35, 1.2, 0.22); break; }
      case 'open': { const k = Math.min(1.6, 0.5 + e.n * 0.13); T.chips(up, Math.round(12 + 14 * k), 0.24, 4 + 2 * k); for (let i = 0; i < 7 * k; i++) { const a = i * 2.4 + p.x, r = e.r * 0.7 * Math.sqrt((i + 0.5) / (7 * k)); T.water({ x: p.x + Math.cos(a) * r, y: low.y, z: p.z + Math.sin(a) * r }, 14, 0.06 + 0.035 * (i % 3), 2.4 + 1.2 * k, { x: Math.cos(a) * 1.2 * k, y: (2.6 - r * 0.5) * k, z: Math.sin(a) * 1.2 * k }); } for (let i = 0; i < 5 * k; i++) { const a = i * 2.4, r = e.r * 0.55 * (i % 3 + 1) / 3; T.mist({ x: p.x + Math.cos(a) * r, y: this.y, z: p.z + Math.sin(a) * r }, 2, 0.6, 1.4, 0.34, { x: 0, y: 1.6 * k, z: 0 }); } T.ripple(low, Math.max(0.8, e.r * 0.8), -0.4); break; }
      case 'in': { const k = Math.min(2, e.r); this.fell(low, 6 * k + 3, k); T.mist(up, Math.round(2 + 2 * k), 0.5, 1.2, 0.3, { x: 0, y: 1.8, z: 0 }); break; }
      case 'out': this.fell(low, 7, 1.2); break;
      case 'shut': T.mist(up, 1, 0.6, 0.25, 0.14); break;
    }
  }
  /** Something heavy has gone through the surface: a crown of water, waves, and every piece near it pushed down and away. `bleeds`: it leaves a cloud. */
  fell(p: V3, speed: number, k: number, bleeds = false) {
    const s = Math.min(1.6, speed / 8), T = this.T; for (let i = 0; i < 3 + 3 * k; i++) { const a = i * 2.4 + p.z; T.water({ x: p.x + Math.cos(a) * 0.3 * k, y: this.y - WATER_DOWN, z: p.z + Math.sin(a) * 0.3 * k }, Math.round(5 + 6 * s * k), 0.07 + 0.025 * k, 1.4 + 1.6 * s, { x: Math.cos(a) * s * 1.3, y: 1.8 * s * (i % 3 ? 1 : 1.7), z: Math.sin(a) * s * 1.3 }); } T.ripple(p, 0.4 + 0.3 * k, -0.3 * Math.min(1, s * k)); if (bleeds) this.stains[this.bled++ % this.stains.length]!.set(p.x, p.z, 0.25, 1);
    for (const o of this.slots) if (o && !o.held) { const dx = o.p.x - p.x, dz = o.p.z - p.z, l = Math.hypot(dx, dz); if (l > 2) continue; const g = (1 - l / 2) * s * k; o.v.y -= g * 2.2; o.v.x += dx / (l + 0.1) * g * 1.6; o.v.z += dz / (l + 0.1) * g * 1.6; o.w.x -= dz / (l + 0.1) * g * 4; o.w.z += dx / (l + 0.1) * g * 4; }
  }
  update(sim: Sim, dt: number) {
    const I = this.I; if (I.marks !== this.marks) { this.marks = I.marks; this.tell(); }
    if (I.turns !== this.turns) { this.turns = I.turns; for (const k of [...this.open]) if (I.age[k]! < 0) { this.open.delete(k); for (const o of this.slots) if (o?.plate === k) o.held = true; } if (I.openNow) for (let k = 0; k < I.age.length; k++) if (I.age[k]! >= 0 && !this.open.has(k)) { this.open.add(k); this.slots.forEach((o, i) => { if (o?.held && o.plate === k) this.slots[i] = null; }); this.burst(k, sim.player.p); } this.edge(); }
    for (const s of this.stains) { s.z += dt * 0.3 * Math.max(0, 1.6 - s.z); s.w = Math.max(0, s.w - dt * 0.07); }
    const on = this.open.size > 0; this.water.visible = this.sides.visible = on || this.first > 0; this.float(sim, Math.min(dt, 0.05)); if (this.first) this.first--;
  }
  private Q = new Quaternion(); private up = new Vector3();
  /** Each piece floats by itself: borne up, righted, held back by the water, and kept out of its neighbours, of the edge and of whoever stands in the hole. */
  private float(sim: Sim, dt: number) {
    const I = this.I, S = this.slots, wl = this.y - WATER_DOWN, t = sim.clock, data = this.poses.image.data as Float32Array, in_: { x: number; z: number; r: number }[] = []; let top = 0;
    if (this.open.size) { for (const e of sim.enemies) if (e.state !== 'dormant' && e.p.y < this.y - 0.1 && e.p.y > this.y - 2 && (e.state !== 'dead' || e.t < 1)) in_.push({ x: e.p.x, z: e.p.z, r: e.spawn.kind === 'brute' ? 0.75 : 0.45 }); if (sim.player.p.y < this.y - 0.1) in_.push({ x: sim.player.p.x, z: sim.player.p.z, r: 0.45 }); }
    for (let i = 0; i < SLOTS; i++) {
      const o = S[i]; if (!o) { data[i * 4 + 3] = 0; continue; } top = i + 1; const shut = I.shut(o.plate);
      if (dt > 0 && !o.held) {
        const bob = Math.sin(t * 1.7 + o.seed) * 0.025 + Math.sin(t * 2.6 + o.seed * 2) * 0.012, rest = wl + 0.07 + bob, deep = Math.max(0, Math.min(1, (rest + 0.16 - o.p.y) / 0.2)); o.v.y -= 15 * (1 - deep) * dt;
        if (deep > 0) { if (!o.wet) { o.wet = true; if (o.v.y < -1.4) { this.T.water({ x: o.p.x, y: wl, z: o.p.z }, 7, 0.08, 1.8); this.T.ripple(o.p, 0.5, -0.2); } } o.v.y += (rest - o.p.y) * 42 * dt; const slow = Math.exp(-3.4 * deep * dt); o.v.y *= slow; o.v.x *= Math.exp(-1.3 * deep * dt); o.v.z *= Math.exp(-1.3 * deep * dt); }
        this.up.set(0, 1, 0).applyQuaternion(o.q); const s = deep * 26 * dt, lean = 0.05, tx = Math.sin(t * 1.3 + o.seed * 3) * lean, tz = Math.cos(t * 1.1 + o.seed) * lean; if (this.up.y > -0.2) { /* up × (tx,1,tz) */ o.w.x += (this.up.y * tz - this.up.z) * s; o.w.z += (this.up.x - this.up.y * tx) * s; } else o.w.x += (o.seed > 4.5 ? s : -s); o.w.multiplyScalar(Math.exp(-(0.4 + 3 * deep) * dt));
        if (!I.isOpen(o.p.x + o.v.x * 0.1, o.p.z + o.v.z * 0.1)) { o.v.x += (o.home.x - o.p.x) * 14 * dt; o.v.z += (o.home.z - o.p.z) * 14 * dt; } else { o.v.x += (o.home.x - o.p.x) * 0.5 * dt; o.v.z += (o.home.z - o.p.z) * 0.5 * dt; }
        for (const b of in_) { const dx = o.p.x - b.x, dz = o.p.z - b.z, l = Math.hypot(dx, dz) || 0.01, gap = b.r + o.r * 0.6 - l; if (gap > 0) { o.v.x += dx / l * gap * 30 * dt; o.v.z += dz / l * gap * 30 * dt; o.w.x -= dz / l * gap * 9 * dt; o.w.z += dx / l * gap * 9 * dt; } }
        for (let j = i + 1; j < SLOTS; j++) { const u = S[j]; if (!u || u.held) continue; const dx = o.p.x - u.p.x, dz = o.p.z - u.p.z, r = (o.r + u.r) * 0.62, l2 = dx * dx + dz * dz; if (l2 > r * r || l2 < 1e-6) continue; const l = Math.sqrt(l2), g = (r - l) * 9 * dt; o.v.x += dx / l * g; o.v.z += dz / l * g; u.v.x -= dx / l * g; u.v.z -= dz / l * g; }
        if (shut > 0) { const k = 1 - Math.exp(-dt * (1 + 6 * shut)); o.v.multiplyScalar(1 - k); o.w.multiplyScalar(1 - k); o.p.y += (this.y - THICK * 0.42 - 0.03 - o.p.y) * k * shut; o.q.slerp(this.Q.identity(), k * shut * 0.5); }
        o.p.addScaledVector(o.v, dt); const w = o.w.length() * dt; if (w > 1e-5) o.q.premultiply(this.Q.setFromAxisAngle(this.up.copy(o.w).normalize(), w)).normalize();
      }
      data.set([o.p.x, o.p.y, o.p.z, 1], i * 4); data.set([o.q.x, o.q.y, o.q.z, o.q.w], (SLOTS + i) * 4); data.set([o.home.x, o.home.y, o.home.z, 0], (SLOTS * 2 + i) * 4);
    }
    this.pieces.setDrawRange(0, top * LONG); this.blocks.visible = top > 0 || this.first > 0; if (top) this.poses.needsUpdate = true;
  }
  dispose() { if (PLATES.value === this.data) { PLATES.value = none; from.value.set(1e6, 1e6); size.value.set(4, 4); } for (const o of this.objects) { o.geometry.dispose(); (o.material as MeshStandardNodeMaterial).dispose(); } this.data.dispose(); this.poses.dispose(); }
}
