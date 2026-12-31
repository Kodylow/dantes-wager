import { InstanceRing } from '../fight/instances.ts';
/** What comes out of the many: drops that fly and fall, and what they leave on stone. Two draw calls, and nothing is worked out twice: where a drop will land is known when it leaves. */
import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshPhysicalNodeMaterial, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, type Scene } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rng } from '../../sim/math.ts';
import type { V3 } from '../../sim/types.ts';
import type { World } from '../../sim/world.ts';
import { ramp } from '../fx/env.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
import { grain } from './grain.ts';
import { fleeting } from '../post/past.ts';
type N = any; const lump = (p: N): N => (grain(p) as N).mul(2).sub(1); const { attribute, cameraPosition, cross, float, mix, normalize, positionGeometry, select, step, transformNormalToView, uniform, uv, varying, vec2, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>;

/** Blood is dark, and mirrors little: at the usual strength every drop is a spark of the nearest fire. */ const DULL = float(0.12);
const DROPS = 1400, MARKS = 260, G = 14;
/** pool: grows under what lies there. splat: thrown against a surface, long in the way it came. smear: something was dragged. */
const POOL = 0, SPLAT = 1, SMEAR = 2;
/** A quad of size 1 about the middle, once for each instance. `d`: twelve numbers each. */
function many(n: number, d: Float32Array, names: string[]) {
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const ring = new InstanceRing(g, n);
  const sets = names.map((k, i) => { const a = new InstancedBufferAttribute(d.subarray(i * n * 4, (i + 1) * n * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(k, a); return a; }); return { g, sets, ring };
}
export class Gore {
  private scene: Scene; private world: World; private now = uniform(0) as { value: number }; private r = rng(77); private d = new Float32Array(DROPS * 12); private m = new Float32Array(MARKS * 12); private until = 0; private warm = 3; private drops; private marks; readonly meshes: Mesh[];
  constructor(scene: Scene, world: World) {
    this.scene = scene; this.world = world; for (let i = 0; i < DROPS; i++) this.d[i * 4 + 3] = -1e4; for (let i = 0; i < MARKS; i++) this.m[i * 4 + 3] = 1e9; this.drops = many(DROPS, this.d, ['gAt', 'gGo', 'gForm']); this.marks = many(MARKS, this.m, ['gAt', 'gGo', 'gForm']);
    this.meshes = [new Mesh(this.drops.g, this.wet()), new Mesh(this.marks.g, this.stain())]; this.meshes.forEach((q, i) => { q.name = i ? 'horde-stains' : 'horde-drops'; q.frustumCulled = false; q.renderOrder = i ? 5 : 6; q.receiveShadow = true; scene.add(q); });
  }
  /** gAt: where and when it left. gGo: how fast, and how long until it lands. gForm: thickness, a seed. */
  private wet() {
    const m = fleeting(new MeshPhysicalNodeMaterial({ side: DoubleSide })), at = attribute('gAt', 'vec4'), go = attribute('gGo', 'vec4'), form = attribute('gForm', 'vec4'), t = (this.now as N).sub(at.w), out = varying(step(0, t).mul(step(t, go.w))), q = positionGeometry;
    const v = go.xyz.sub(vec3(0, t.mul(G), 0)), p = at.xyz.add(go.xyz.mul(t)).sub(vec3(0, t.mul(t).mul(G / 2), 0)), look = normalize(cameraPosition.sub(p)), side = normalize(cross(v, look).add(vec3(0.0001))), long = v.length().mul(0.014).add(form.x).min(form.x.mul(9)), far = cameraPosition.distance(p), /* One that comes at the lens would be a red plate over the picture. */ near = ramp(1.25, 2.4, far), wide = form.x.max(far.mul(0.0011)).mul(near);
    m.positionNode = p.add(normalize(v.add(vec3(0.0001))).mul(q.x.mul(long).mul(near))).add(side.mul(q.y.mul(wide))).mul(out).add(vec3(0, -999, 0).mul(float(1).sub(out)));
    // Heavy in front and drawn out to a thread behind, with a ragged edge: beads are what water does on glass.
    const w = uv().sub(0.5).mul(2), seed = varying(form.y).mul(40), body = w.x.mul(0.5).add(0.5).pow(0.7), rag = lump(vec3(w.x.mul(2.2).add(seed), w.y.mul(1.4), seed)).mul(0.3), round = vec2(w.x.max(0.2).sub(0.2).mul(1.25), w.y.div(body.max(0.05))).length().add(rag); m.opacityNode = step(round, 0.9); m.alphaTest = 0.5; m.normalNode = normalize(vec3(w.x.mul(0.5), w.y, 0.75)); m.colorNode = vec3(0.095, 0.003, 0.0028); m.roughness = 0.38; m.metalness = 0; m.specularIntensityNode = DULL; return m;
  }
  /** gAt: where and when it is made, which may be later. gGo: out of the surface, and which way it is turned. gForm: how long, how wide, a seed, what kind. */
  private stain() {
    const m = new MeshPhysicalNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), at = attribute('gAt', 'vec4'), go = attribute('gGo', 'vec4'), f = attribute('gForm', 'vec4'), age = (this.now as N).sub(at.w), old = varying(age), form = varying(f), n = go.xyz, q = positionGeometry;
    const flat = step(0.7, n.y), a = select(flat.greaterThan(0.5), vec3(go.w.cos(), 0, go.w.sin()), normalize(cross(vec3(0, 1, 0), n).add(vec3(0.0001)))), b = cross(n, a), here = step(0, age), grow = select(f.w.lessThan(0.5), float(1).sub(age.max(0).mul(-0.55).exp()).mul(0.8).add(0.2), float(1));
    m.positionNode = at.xyz.add(n.mul(f.z.mul(0.006).add(0.006))).add(a.mul(q.x.mul(f.x).mul(grow)).add(b.mul(q.y.mul(f.y).mul(grow))).mul(here));
    const w = uv().sub(0.5).mul(2), size = vec2(form.x, form.y), s = w.mul(size), seed = form.z.mul(37), slow = lump(vec3(s.mul(1.9), seed)), fine = lump(vec3(s.mul(vec2(6, 9)), seed.add(5))), r = w.length();
    // A pool is one body with a soft shore. A splat has a heart near where it struck and flecks flung on ahead. A smear is streaks along the way.
    const pool = float(0.66).add(slow.mul(0.5)).add(fine.mul(0.16)).sub(r), k = w.x.add(0.45), heart = float(0.5).add(slow.mul(0.4)).add(fine.mul(0.16)).sub(vec2(k.mul(1.15), w.y.mul(1.7)).length()), fleck = lump(vec3(s.x.mul(5), s.y.mul(13), seed.add(9))).sub(r.mul(0.42)).sub(0.12).mul(step(-0.6, w.x)).mul(0.7), drag = lump(vec3(s.x.mul(0.8), s.y.mul(16), seed.add(2))).mul(0.55).add(0.3).sub(w.y.abs().mul(0.75)).sub(w.x.abs().pow(3).mul(0.6));
    const deep = select(form.w.lessThan(0.5), pool, select(form.w.lessThan(1.5), heart.max(fleck), drag)).toVar(), dry = old.div(26).clamp(0, 1), thick = ramp(0, 0.35, deep);
    m.opacityNode = ramp(0, 0.05, deep).mul(mix(0.72, 0.96, thick)).mul(select(form.w.greaterThan(1.5), 0.75, 1)); m.colorNode = mix(mix(vec3(0.04, 0.0024, 0.0022), vec3(0.115, 0.0036, 0.0032), thick), vec3(0.03, 0.004, 0.004), dry.mul(0.8)); m.specularIntensityNode = DULL; m.roughnessNode = mix(float(0.2), float(0.55), dry).add(float(1).sub(thick).mul(0.2)); m.metalness = 0;
    m.normalNode = transformNormalToView(normalize(varying(n).add(vec3(slow, 0, fine).mul(0.05)))); return m;
  }
  private put(p: V3, n: V3, turn: number, long: number, wide: number, kind: number, wait = 0) { const i = this.marks.ring.take(); this.meshes[1].visible = true; const M = MARKS * 4, d = this.m; d.set([p.x, p.y, p.z, this.now.value + wait], i * 4); d.set([n.x, n.y, n.z, turn], M + i * 4); d.set([long, wide, this.r(), kind], M * 2 + i * 4); for (const a of this.marks.sets) a.needsUpdate = true; }
  private floor(x: number, z: number, y: number) { return this.world.ground(x, z, y + 0.4, 0.05)?.y ?? null; }
  /** `n` drops from `p`, about the way `v`, spread by `wild` metres a second. One in five leaves a mark where it comes down. */
  gush(p: V3, v: V3, n: number, wild: number, size = 1, wait = 0) {
    const r = this.r, y = this.floor(p.x, p.z, p.y); if (y === null) return; const h = Math.max(0.02, p.y - y), D = DROPS * 4, d = this.d;
    for (let k = 0; k < n; k++) {
      const s = 0.35 + r() * 0.8, a = r() * 6.283, b = r() * wild, vx = v.x * s + Math.cos(a) * b, vz = v.z * s + Math.sin(a) * b, vy = v.y * s + (r() - 0.25) * wild, t = (vy + Math.sqrt(vy * vy + 2 * G * h)) / G, i = this.drops.ring.take(); const thick = (0.006 + r() ** 5 * 0.026) * size;
      d.set([p.x, p.y, p.z, this.now.value + wait + r() * 0.03], i * 4); d.set([vx, vy, vz, t], D + i * 4); d.set([thick, r(), 0, 0], D * 2 + i * 4); this.landing(i);
      if (r() < 0.12) { const x = p.x + vx * t, z = p.z + vz * t, q = this.world.ray(p, { x, y: y + 0.3, z }), sp = Math.hypot(vx, vz), way = Math.atan2(vz, vx); if (q >= 1) { const g = this.floor(x, z, y); if (g !== null) this.put({ x, y: g, z }, UP, way, (0.25 + sp * 0.12 + r() * 0.3) * size, (0.2 + r() * 0.25) * size, SPLAT, wait + t); } }
    }
    for (const a of this.drops.sets) a.needsUpdate = true;
  }
  /** Something went into the blood at `p`, on its surface: a crown thrown up about it, and a moment later the jet that closes the hole. `k`: 1 for a man who fell from the bank. Every drop comes down on the surface again. */
  crown(p: V3, k: number) {
    const r = this.r, D = DROPS * 4, d = this.d, one = (x: number, z: number, vx: number, vy: number, vz: number, thick: number, wait: number) => { const i = this.drops.ring.take(); d.set([x, p.y, z, this.now.value + wait], i * 4); d.set([vx, vy, vz, 2 * vy / G], D + i * 4); d.set([thick, r(), 0, 0], D * 2 + i * 4); this.landing(i); };
    for (let i = 0, n = Math.round(46 + 44 * k); i < n; i++) { const a = r() * 6.283, tongue = 0.6 + 0.4 * Math.sin(a * 7 + p.x * 9), R = 0.3 * k + 0.1 * r(), out = (0.7 + 1.3 * r()) * (0.6 + 0.5 * k); one(p.x + Math.cos(a) * R, p.z + Math.sin(a) * R, Math.cos(a) * out, (1.4 + 3.4 * r() * tongue) * (0.6 + 0.45 * k), Math.sin(a) * out, (0.012 + r() ** 3 * 0.05) * (0.7 + 0.4 * k), r() * 0.05); }
    for (let i = 0; i < 16 * k; i++) { const a = r() * 6.283, o = 0.35 * r(); one(p.x, p.z, Math.cos(a) * o, (2 + 3 * r()) * (0.6 + 0.4 * k), Math.sin(a) * o, 0.02 + r() ** 2 * 0.05, 0.16 + r() * 0.08); }
    for (const a of this.drops.sets) a.needsUpdate = true;
  }
  /** What is flung on ahead by a great blow, if stone is there to take it. */
  wall(p: V3, x: number, z: number, size: number) {
    const L = 2.6, m = Math.hypot(x, z) || 1, dx = x / m, dz = z / m, hit = (c: number, s: number) => this.world.ray(p, { x: p.x + (dx * c - dz * s) * L, y: p.y, z: p.z + (dz * c + dx * s) * L }), d = hit(1, 0); if (d >= 1) return; const e = hit(0.98, 0.199); let nx = -dx, nz = -dz;
    if (e < 1) { const ax = dx * d, az = dz * d, bx = (dx * 0.98 - dz * 0.199) * e, bz = (dz * 0.98 + dx * 0.199) * e, l = Math.hypot(bx - ax, bz - az); if (l > 0.01) { nx = (bz - az) / l; nz = -(bx - ax) / l; if (nx * dx + nz * dz > 0) { nx = -nx; nz = -nz; } } } if (nx * dx + nz * dz > -0.35) return;
    this.put({ x: p.x + dx * d * L, y: p.y + 0.1, z: p.z + dz * d * L }, { x: nx, y: 0, z: nz }, 0, size * (1.1 + this.r()), size * (1 + this.r() * 0.8), SPLAT, d * 0.16);
  }
  /** The widest pool that lies on this floor: past the brink there is none to hold it. */
  private fits(x: number, y: number, z: number, size: number) { for (; size > 0.3; size *= 0.75) if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => { const g = this.floor(x + a! * size * 0.5, z + b! * size * 0.5, y); return g !== null && Math.abs(g - y) < 0.12; })) return size; return 0; }
  pool(p: V3, size: number) { const y = this.floor(p.x, p.z, p.y); if (y !== null && p.y - y < 0.8 && (size = this.fits(p.x, y, p.z, size)) > 0.3) this.put({ x: p.x, y, z: p.z }, UP, this.r() * 6.283, size * (0.9 + this.r() * 0.5), size * (0.8 + this.r() * 0.4), POOL); }
  smear(p: V3, vx: number, vz: number, long: number) { const y = this.floor(p.x, p.z, p.y); if (y !== null && p.y - y < 0.45) this.put({ x: p.x, y, z: p.z }, UP, Math.atan2(vz, vx), long, 0.34 + this.r() * 0.2, SMEAR); }
  private landing(i: number) {
    // Use the same rounded timestamps as the shader. Its end test includes equality.
    this.until = Math.max(this.until, this.d[i * 4 + 3] + this.d[DROPS * 4 + i * 4 + 3]);
    this.meshes[0].visible = true;
  }
  update(dt: number) {
    this.now.value += dt;
    if (Math.fround(this.now.value) > Math.fround(this.until)) this.drops.ring.clear();
    // Compile both pipelines before the first hit, with a single dormant quad.
    if (this.warm > 0) { this.warm--; return; }
    this.meshes[0].visible = this.drops.ring.count > 0;
    this.meshes[1].visible = this.marks.ring.count > 0;
  }
  dispose() { for (const m of this.meshes) { this.scene.remove(m); m.geometry.dispose(); (m.material as MeshPhysicalNodeMaterial).dispose(); } }
}
const UP: V3 = { x: 0, y: 1, z: 0 };
