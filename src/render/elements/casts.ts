import { DynamicDrawUsage, Frustum, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshPhysicalNodeMaterial, Quaternion, Sphere, Vector3, type BufferGeometry, type Camera, type Material, type Mesh, type Object3D } from 'three/webgpu';
import type { Live, Status } from '../../sim/combat/elements.ts';
import type { V3 } from '../../sim/types.ts';
import { fwd, rng } from '../../sim/math.ts';
import { drawn, glaze, strip } from '../fx/env.ts';
import { noiseTexture } from '../fx/noise.ts';
import { broken, STONES, stoneSkin } from './stone.ts';
import { tsl, type N } from '../post/nodes.ts';
import type { Stamp } from './field.ts';
import { clock } from './ground.ts';
import { ramp } from './gpu.ts';
import type { Hearth } from './hearth.ts';
import { sceneDistance } from './screen.ts';
const { attribute, cameraPosition, float, Fn, If, length, max, mix, normalize, positionGeometry, positionWorld, select, texture, uv, varying, vec2, vec3, vec4 } = tsl;

/** A cast as the rules report it. `r` is its true edge now; without it, it is worked out from the shape and its age. */
export type Shown = Live & { r?: number; spots?: V3[]; hold?: number };
/** What casts may ask of the rest: flames, marks on the ground, light. */
export interface Hands { flame(h: Hearth): void; stamp(s: Stamp): void; lamp(p: V3, colour: number, power: number, radius: number): void; floor(x: number, z: number, y: number): number; /** The same, but null where there is none. */ under(x: number, z: number, y: number): number | null }

// ---- stones that rise, and break ----
const ROCKS = 220;
/** How large a stone must look, its size over its distance, to be drawn in full, to be drawn plainly and still cast a shadow, and to be drawn at all. 0.01 is about nine pixels of 1080. */
const FULL = 0.09, PLAIN = 0.025, SEEN = 0.004;
/** Where the picture is taken from, so that stones behind it or too far away are left out. Set each frame; without it every stone is drawn in full. */
export const view = { on: false, eye: new Vector3(), sides: new Frustum(), all: new Matrix4(), ball: new Sphere(),
  from(cam: Camera | null) { this.on = !!cam; if (!cam) return; cam.updateMatrixWorld(); this.eye.setFromMatrixPosition(cam.matrixWorld); this.sides.setFromProjectionMatrix(this.all.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth); },
  /** 0 in full, 1 plain, 2 plain and without a shadow, -1 not at all. A little beyond the edges still counts, for the shadow that falls into the picture. */
  rank(p: Vector3, size: number) { if (!this.on) return 0; const k = size / Math.max(0.1, p.distanceTo(this.eye)); if (k < SEEN) return -1; this.ball.center.copy(p); this.ball.radius = size + Math.min(2.5, size * 3); return !this.sides.intersectsSphere(this.ball) ? -1 : k > FULL ? 0 : k > PLAIN ? 1 : 2; } };
/** Jagged stones of one stuff, one draw for each shape and each fineness.  Some are placed by hand each frame; loose ones fall, bounce and lie until they sink away. */
class Rubble {
  readonly meshes: InstancedMesh[]; private n: number[]; private m = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private s = new Vector3(); private axis = new Vector3();
  private loose: { p: Vector3; v: Vector3; q: Quaternion; spin: Vector3; s: Vector3; t: number; life: number; floor: number; shape: number }[] = []; private rand = rng(4001);
  private ranks: number[][];
  /** `ranks`: the shapes in full, plain, and plainest. */
  constructor(material: Material, ranks: BufferGeometry[][], name: string) {
    const all = [...new Set(ranks.flat())]; this.n = all.map(() => 0); this.ranks = ranks.map(l => l.map(g => all.indexOf(g)));
    this.meshes = all.map((g, i) => { const m = new InstancedMesh(g, material, ROCKS); m.name = `${name}${i || ''}`; m.instanceMatrix.setUsage(DynamicDrawUsage); m.castShadow = ranks.length === 1 || !ranks[2].includes(g); m.receiveShadow = true; m.frustumCulled = false; m.count = 0; return m; });
  }
  private set(shape: number, s: Vector3) { const r = view.rank(this.p, Math.max(s.x, s.y, s.z)); if (r < 0) return; const l = this.ranks[Math.min(r, this.ranks.length - 1)], k = l[Math.abs(shape) % l.length]; if (this.n[k] < ROCKS) this.meshes[k].setMatrixAt(this.n[k]++, this.m); }
  begin() { this.n.fill(0); }
  /** Who would crowd the shot of a finisher, if there is one. */ veto: ((x: number, y: number, z: number, r: number) => boolean) | null = null;
  put(x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, lean = 0, roll = 0, shape = 0) { if (this.veto?.(x, y + sy / 2, z, Math.max(sx, sz) / 2)) return; this.q.setFromAxisAngle(this.axis.set(0, 1, 0), yaw); if (lean) this.q.multiply(Q.setFromAxisAngle(this.axis.set(1, 0, 0), lean)); if (roll) this.q.multiply(Q.setFromAxisAngle(this.axis.set(0, 0, 1), roll)); this.m.compose(this.p.set(x, y, z), this.q, this.s.set(sx, sy, sz)); this.set(shape, this.s); }
  fling(at: V3, n: number, size: number, speed: number, floor: number, spread = 0.6, dir: V3 = { x: 0, y: 0, z: 0 }) {
    const r = this.rand; for (let i = 0; i < n; i++) { if (this.loose.length > ROCKS - 60) this.loose.shift(); const a = r() * 6.283, v = speed * (0.3 + r() * 0.8), k = size * (0.3 + r() * r() * 1.3); this.loose.push({ p: new Vector3(at.x + Math.cos(a) * spread * r(), at.y + r() * spread, at.z + Math.sin(a) * spread * r()), v: new Vector3(Math.cos(a) * v * 0.7 + dir.x, v * (0.6 + r() * 0.7) + dir.y, Math.sin(a) * v * 0.7 + dir.z), q: new Quaternion().setFromAxisAngle(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), r() * 6), spin: new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(16), s: new Vector3(k * (0.7 + r() * 0.7), k * (0.5 + r() * 0.6), k * (0.7 + r() * 0.7)), t: 0, life: 4 + r() * 3, floor, shape: this.loose.length }); }
  }
  end(dt: number) {
    this.loose = this.loose.filter(o => (o.t += dt) < o.life); for (const o of this.loose) {
      const low = o.floor + o.s.y * 0.35; o.v.y -= 19 * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < low && o.v.y < 0) { o.p.y = low; o.v.y = o.v.y < -1.5 ? -o.v.y * 0.32 : 0; o.v.x *= 0.62; o.v.z *= 0.62; o.spin.multiplyScalar(0.5); }
      const w = o.spin.length() * dt; if (w > 1e-4) o.q.premultiply(Q.setFromAxisAngle(this.axis.copy(o.spin).normalize(), w)); { const sink = Math.max(0, o.t - o.life + 1); this.m.compose(this.p.copy(o.p).setY(o.p.y - sink * o.s.y), o.q, o.s); this.set(o.shape, o.s); }
    }
    this.meshes.forEach((m, i) => { m.count = this.n[i]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; });
  }
}
const Q = new Quaternion();
/** Clear ice, a hand thick: dark within, bright along its edges, whitened by flaws. */
let clear: MeshPhysicalNodeMaterial | null = null;
export function crystal(): Material {
  if (clear) return clear; const m = clear = new MeshPhysicalNodeMaterial(), eye = normalize(cameraPosition.sub(positionWorld)), n = tsl.normalWorld, rim = n.dot(eye).abs().oneMinus().pow(2.2), flaw = texture(noiseTexture(), positionWorld.xy.add(positionWorld.zy.mul(0.7)).mul(0.55)), white = ramp(0.55, 0.95, flaw.b).mul(0.6).add(ramp(0.6, 0.9, flaw.r).mul(0.35)).toVar();
  m.name = 'el:crystal'; m.colorNode = vec4(mix(vec3(0.05, 0.17, 0.24), vec3(0.75, 0.88, 0.94), white), 1); m.roughnessNode = mix(float(0.05), float(0.5), white); m.emissiveNode = vec3(0.1, 0.3, 0.42).mul(rim.mul(1.2).add(0.05)); m.metalnessNode = float(0); m.ior = 1.31; m.envMapIntensity = 1.8; m.transparent = true; m.opacityNode = rim.add(white).add(0.52).clamp(0, 0.96); return m;
}
/** A splinter of ice, one metre high and standing on its foot. */
function shard(): BufferGeometry {
  const g = new IcosahedronGeometry(0.5, 0).toNonIndexed(), p = g.getAttribute('position'), seen = new Map<string, number>(), r = rng(5);
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); let j = seen.get(k); if (j === undefined) seen.set(k, j = 0.78 + r() * 0.44); const y = p.getY(i) + 0.5, taper = 1.05 - y * 0.95; p.setXYZ(i, p.getX(i) * j * taper, y, p.getZ(i) * j * taper); }
  g.computeVertexNormals(); return g;
}

// ---- sheets of light, wind, mist and dark ----
const SHEETS = 40, KIND = { ring: 0, wave: 1, beam: 2, disc: 3 } as const, STUFF = { light: 0, wind: 1, dark: 2, ice: 3, fire: 4, earth: 5, water: 6 } as const;
/** Every sheet is one instance of one net, folded in the vertex shader into a ring, a rushing front, a beam or a disc. The edge that matters is at the true radius. */
class Sheets {
  readonly mesh: Mesh; private n = 0; private a = [0, 1, 2].map(() => new InstancedBufferAttribute(new Float32Array(SHEETS * 4), 4));
  constructor() {
    const g = strip(48, 5), m = glaze(); this.a.forEach((b, i) => { b.setUsage(DynamicDrawUsage); g.setAttribute(`sh${i}`, b); }); m.name = 'el:sheets'; g.instanceCount = SHEETS;
    const A = attribute('sh0', 'vec4'), B = attribute('sh1', 'vec4'), C = attribute('sh2', 'vec4'), kind = varying(B.x), stuff = varying(B.y), r = varying(B.z), age = varying(C.x), power = varying(C.y), high = varying(C.z);
    m.positionNode = Fn(() => {
      const u = positionGeometry.x, v = positionGeometry.y.add(0.5), s = A.w.sin(), c = A.w.cos(), ahead = vec3(s.negate(), 0, c.negate()), right = vec3(c, 0, s.negate()), out = vec3(0).toVar(), R = B.z, H = C.z;
      const turn = u.mul(6.28319), round = vec3(turn.cos(), 0, turn.sin());
      out.assign(A.xyz.add(round.mul(R.add(v.mul(v).mul(0.25)))).add(vec3(0, v.mul(H).add(0.03), 0)));
      If(B.x.greaterThan(0.5), () => { const w = u.mul(2), bow = w.mul(w).mul(R).mul(0.16); out.assign(A.xyz.add(right.mul(w.mul(R))).sub(ahead.mul(bow.add(v.mul(v).mul(0.5)))).add(vec3(0, v.mul(H).mul(w.mul(w).mul(0.45).oneMinus()).add(0.03), 0))); });
      If(B.x.greaterThan(1.5), () => { const at = A.xyz.add(ahead.mul(u.add(0.5).mul(R))), side = normalize(ahead.cross(cameraPosition.sub(at))); out.assign(at.add(side.mul(v.sub(0.5).mul(H)))); });
      If(B.x.greaterThan(2.5), () => { out.assign(A.xyz.add(round.mul(R).mul(v)).add(vec3(0, 0.05, 0))); });
      return out;
    })();
    m.colorNode = Fn(() => {
      const u = uv().x, v = uv().y, noise = (p: N): N => texture(noiseTexture(), p), p = positionWorld, is = (k: N, i: number) => k.sub(i).abs().lessThan(0.5), out = vec4(0).toVar(), near = ramp(0.2, 1.4, p.distance(cameraPosition)), soft = ramp(0, 0.3, sceneDistance(cameraPosition).sub(length(p.sub(cameraPosition)))).max(is(kind, 3).select(1, 0));
      // Along: how far behind the leading edge. Across: over its length.
      const flat = is(kind, 3), beam = is(kind, 2), wave = is(kind, 1), fore = select(flat, v, v.oneMinus()).toVar(), ends = select(wave, ramp(0, 0.16, u).mul(ramp(1, 0.84, u)), select(beam, ramp(0, 0.03, u).mul(ramp(1, 0.96, u)), float(1))), across = v.sub(0.5).abs().mul(2);
      const lane = select(wave, vec2(v.mul(0.9), u.mul(r).mul(0.5)), vec2(u.mul(r).mul(0.7), v.mul(0.35))).toVar();
      // Lucia's light: whole, still, thin as a drawn line. Nothing in it moves but its edge.
      If(is(stuff, 0), () => { const line = select(flat, ramp(0.93, 0.995, v).mul(ramp(1, 0.997, v)).mul(3).add(v.pow(5).mul(0.35)), select(beam, ramp(1, 0, across).pow(2).add(ramp(0.25, 0, across).mul(2)), fore.pow(6).mul(2.6).add(fore.pow(1.5).mul(0.3)))); out.assign(vec4(vec3(1, 0.86, 0.56).mul(line).mul(1.3), line.min(1).mul(0.08))); });
      // Wind is seen by what it carries.
      If(is(stuff, 1), () => { const a = noise(vec2(lane.x.sub(clock.mul(5)).mul(0.13), lane.y.mul(0.42))), b = noise(vec2(lane.x.sub(clock.mul(8)).mul(0.2), lane.y.mul(1.9))), streak = ramp(0.42, 0.95, a.r.mul(0.6).add(b.b.mul(0.55))).mul(ramp(0, 0.2, v)).mul(ramp(1, 0.45, v)).toVar(); streak.mulAssign(select(beam, u.mul(u.oneMinus()).mul(4).pow(1.5).mul(ramp(1, 0.1, across)).mul(0.8), float(1))); out.assign(vec4(vec3(0.42, 0.46, 0.52).mul(streak).mul(0.6), streak.mul(0.35))); });
      // The Cherub's light has gone out of love: it eats what is behind it and keeps one cold thread.
      If(is(stuff, 2), () => { const w = noise(vec2(u.mul(r).mul(0.09).sub(clock.mul(0.35)), v.mul(0.16))).r.sub(0.5).mul(0.9), d = select(beam, across.add(w), fore.oneMinus().add(w)).toVar(), body = ramp(1.05, 0.1, d), thread = ramp(0.2, 0, d.sub(0.62).abs()).mul(0.1).add(ramp(0.05, 0, d.abs()).mul(0.3)); out.assign(vec4(vec3(0.16, 0.24, 0.42).mul(thread).mul(1.6), body.mul(0.96))); });
      If(is(stuff, 3), () => { const n = noise(lane.mul(0.8).add(vec2(0, clock.mul(-0.2)))).r, mist = ramp(0.25, 0.8, n).mul(fore.pow(1.4)).toVar(); out.assign(vec4(vec3(0.55, 0.78, 0.95).mul(mist).mul(0.8), mist.mul(0.5))); });
      If(is(stuff, 4), () => { const n = noise(vec2(lane.x.mul(0.9), v.mul(0.4).sub(clock.mul(0.9)))).r, h = select(flat, ramp(0.72, 0.97, v).mul(ramp(1, 0.985, v)).mul(1.1), fore.mul(1.35)).sub(n.mul(0.95)).max(0).toVar(); out.assign(vec4(vec3(h.mul(7), h.mul(h).mul(3.6), h.pow(4).mul(1.4)), h.mul(0.3).min(1))); });
      If(is(stuff, 5), () => { const n = noise(lane.mul(0.6).add(vec2(clock.mul(0.1), clock.mul(-0.12)))), d = ramp(0.3, 0.8, n.r.add(fore.mul(0.35)).sub(0.2)).mul(fore.pow(0.8)).toVar(); out.assign(vec4(vec3(0.17, 0.14, 0.115).mul(n.g.mul(0.8).add(0.4)).mul(d), d.mul(0.85))); });
      If(is(stuff, 6), () => { const n = noise(vec2(lane.x.mul(0.6), v.mul(0.5).add(clock.mul(0.7)))), d = ramp(0.35, 0.75, n.b.mul(0.7).add(fore.mul(0.5))).mul(ramp(0, 0.2, fore)).toVar(); out.assign(vec4(vec3(0.5, 0.62, 0.68).mul(d).mul(0.6), d.mul(0.55))); });
      return out.mul(ends).mul(power).mul(near).mul(soft);
    })();
    void age; void high; void max; void mix; this.mesh = drawn(g, m, 19); this.mesh.name = m.name;
  }
  begin() { this.n = 0; }
  put(kind: keyof typeof KIND, stuff: keyof typeof STUFF, p: V3, yaw: number, r: number, height: number, power: number, age = 0) { if (this.n >= SHEETS || power <= 0) return; const [a, b, c] = this.a, i = this.n++; a.setXYZW(i, p.x, p.y, p.z, yaw); b.setXYZW(i, KIND[kind], STUFF[stuff], r, 0); c.setXYZW(i, age, power, height, 0); }
  end() { (this.mesh.geometry as unknown as { instanceCount: number }).instanceCount = Math.max(1, this.n); this.mesh.visible = this.n > 0; for (const a of this.a) a.needsUpdate = true; }
}

const LIGHT = { fire: 0xff7a2c, light: 0xffdf9a, dark: 0x4a5fa8, ice: 0x8fd0ff } as Record<string, number>, golden = 2.39996, ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return 1 - (1 - t) ** 3; };
/** The true edge of a cast now, for when the rules do not say. */
export function edge(o: Shown): number { if (o.r !== undefined) return o.r; const s = o.cast.shape; switch (s.kind) { case 'wave': return (s.from + (s.to - s.from) * Math.min(1, o.t * s.speed / s.len)) / 2; case 'ring': return s.r * Math.min(1, o.t / s.secs); case 'wall': return s.w / 2; case 'beam': return s.len; default: return s.r; } }

/** Draws everything let go in a fight, and what it does to bodies. At most four draws, whatever is in the air. */
export class CastArt {
  readonly rocks = new Rubble(stoneSkin(), [5, 2].map(d => Array.from({ length: STONES }, (_, i) => broken(i, d))).concat([[broken(0, 1)]]), 'el:rubble'); readonly ice = new Rubble(crystal(), [[shard()]], 'el:shards'); readonly sheets = new Sheets(); private seen = new Map<number, { o: Shown; mark: number }>(); after: { stuff: keyof typeof STUFF; kind: keyof typeof KIND; p: V3; yaw: number; r: number; h: number; t: number; life: number; power: number }[] = [];
  readonly objects: Object3D[] = [...this.rocks.meshes, ...this.ice.meshes, this.sheets.mesh]; private bodies = new Map<string, { frozen: number }>();
  begin() { this.rocks.begin(); this.ice.begin(); this.sheets.begin(); }
  /** One live cast, this frame. */
  cast(o: Shown, H: Hands, dt: number) {
    const s = o.cast.shape, e = o.cast.element, r = edge(o), f = fwd(o.yaw), born = !this.seen.has(o.id), mem = this.seen.get(o.id) ?? { o, mark: 0 }, floor = H.floor(o.p.x, o.p.z, o.p.y); mem.o = o; mem.mark -= dt; const beat = mem.mark <= 0; if (beat) mem.mark = 0.07; this.seen.set(o.id, mem); (o as { seen?: number }).seen = 1;
    switch (s.kind) {
      case 'field': this.field(o, r, s.secs, H, born, beat, floor); break;
      case 'bolt': {
        if (e === 'fire') for (let i = 0; i < 6; i++) H.flame({ x: o.p.x - f.x * i * 0.34, y: o.p.y - 0.35 + i * 0.02, z: o.p.z - f.z * i * 0.34, size: Math.max(0.12, s.r * (1.5 - i * 0.2)), power: 1 - i * 0.12, seed: 1 + i * 0.137 + o.id * 0.31 });
        else if (e === 'ice') { this.ice.put(o.p.x, o.p.y, o.p.z, s.r * 0.8, s.r * 4.5, s.r * 0.8, o.yaw, -1.5708, o.t * 9); this.sheets.put('beam', 'ice', { x: o.p.x - f.x * 1.7, y: o.p.y, z: o.p.z - f.z * 1.7 }, o.yaw, 1.9, s.r * 2.6, 0.7); }
        else if (e === 'earth') this.rocks.put(o.p.x, o.p.y - s.r, o.p.z, s.r * 2, s.r * 2, s.r * 2, o.t * 5, o.t * 7);
        else this.sheets.put('beam', e, { x: o.p.x - f.x * 1.4, y: o.p.y, z: o.p.z - f.z * 1.4 }, o.yaw, 1.8, s.r * 2.4, 1);
        if (LIGHT[e]) H.lamp(o.p, LIGHT[e], e === 'dark' ? 4 : 26, 9); if (beat) H.stamp({ x: o.p.x, z: o.p.z, r: s.r * 1.6, heat: e === 'fire' ? 0.2 : 0, frost: e === 'ice' ? 0.25 : 0, ripple: -0.03 }); break;
      }
      case 'wave': {
        const h = e === 'earth' ? 1 : e === 'water' ? 1.7 : 2.2, fade = Math.min(1, (s.len / s.speed - o.t) * 9 + 0.25); for (let i = 0; i < 3; i++) this.sheets.put('wave', e, { x: o.p.x - f.x * i * 0.75, y: floor, z: o.p.z - f.z * i * 0.75 }, o.yaw, r * (1 - i * 0.06), h * (1 - i * 0.18), fade * (1 - i * 0.28) * (e === 'wind' ? 0.2 : 1));
        if (e === 'wind') for (let i = 0; i < 9; i++) { const w = (i / 8 * 2 - 1) * 0.92, b = 3.4 + (i * 0.618 % 1) * 2.6, x = o.p.x + Math.cos(o.yaw) * w * r - f.x * b * 0.9, z = o.p.z - Math.sin(o.yaw) * w * r - f.z * b * 0.9; this.sheets.put('beam', 'wind', { x, y: floor + 0.35 + (i * 0.381 % 1) * 1.5, z }, o.yaw, b, 0.5 + (i * 0.73 % 1) * 0.5, fade * 0.45); }
        const n = Math.ceil(r * 2.2), side = { x: Math.cos(o.yaw), z: -Math.sin(o.yaw) }; for (let i = 0; i < n; i++) { const w = (i + 0.5) / n * 2 - 1, back = w * w * r * 0.16, x = o.p.x + side.x * w * r - f.x * back, z = o.p.z + side.z * w * r - f.z * back; if (e === 'fire') H.flame({ x, y: floor, z, size: 0.5 + (i * 0.37 % 1) * 0.25, power: fade, seed: 1 + i * 0.217 }); if (e === 'ice' && beat) this.spikes.push({ x, y: floor, z, t: 0, s: 0.5 + (i * 0.61 % 1) * 0.7, yaw: i * 2.1 }); if (e === 'earth' && beat) this.rocks.fling({ x, y: floor, z }, 1, 0.22, 3.4, floor, 0.3, { x: f.x * 3, y: 1, z: f.z * 3 }); if (beat && i % 2 === 0) H.stamp({ x, z, r: 0.75, press: e === 'wind' ? 0.55 : 0.8, heat: e === 'fire' ? 0.7 : 0, mark: e === 'fire' || e === 'earth' ? 0.6 : 0, frost: e === 'ice' ? 0.8 : 0, wet: e === 'water' ? 0.7 : 0, ripple: -0.16 }); }
        break;
      }
      case 'ring': { this.sheets.put('ring', e, { ...o.p, y: floor }, 0, r, e === 'light' ? 1.5 : 1, 1); this.sheets.put('disc', e, { ...o.p, y: floor }, 0, r, 1, 0.9); if (LIGHT[e]) H.lamp({ x: o.p.x, y: floor + 1.6, z: o.p.z }, LIGHT[e], e === 'dark' ? 6 : 170, 12 + s.r); if (beat && e !== 'light') for (let i = 0; i < 6; i++) { const a = i * 1.047 + o.t * 3; H.stamp({ x: o.p.x + Math.cos(a) * r, z: o.p.z + Math.sin(a) * r, r: 0.9, press: 0.6, heat: e === 'fire' ? 0.8 : 0, frost: e === 'ice' ? 0.7 : 0, ripple: -0.15 }); } break; }
      case 'beam': { const long = r; this.sheets.put('beam', e, o.p, o.yaw, long, s.r * 2 * 1.9, Math.min(1, o.t * 9, (s.secs - o.t) * 7)); this.sheets.put('disc', e, { x: o.p.x + f.x * long, y: H.floor(o.p.x + f.x * long, o.p.z + f.z * long, o.p.y), z: o.p.z + f.z * long }, 0, s.r * 2.2, 1, 0.8); H.lamp({ x: o.p.x + f.x * long * 0.6, y: o.p.y, z: o.p.z + f.z * long * 0.6 }, LIGHT[e] ?? 0x8899aa, e === 'dark' ? 5 : 40, 10); if (beat) for (let i = 0; i < 4; i++) { const d = long * (i + (o.t * 7.3 % 1)) / 4; H.stamp({ x: o.p.x + f.x * d, z: o.p.z + f.z * d, r: s.r * 1.5, frost: e === 'dark' || e === 'ice' ? 0.35 : 0, heat: e === 'fire' ? 0.6 : 0, mark: 0.12, ripple: -0.04 }); } break; }
      case 'wall': this.wall(o, s.w, s.h, s.secs, H, born, floor); break;
      case 'rain': for (const [i, q] of (o.spots ?? []).entries()) {
        const at = (i + 0.5) / s.n * s.secs + ((o.cast as { warn?: number }).warn ?? 0.9), left = at - o.t, y = H.floor(q.x, q.z, q.y); if (left > 0 && left < 0.9) { this.sheets.put('disc', e, { ...q, y }, 0, s.spot, 1, 0.45 * (1 - left / 0.9)); const k = left * 16; if (left < 0.6) { if (e === 'fire') for (let j = 0; j < 3; j++) H.flame({ x: q.x, y: y + k + j * 0.5, z: q.z, size: 0.4 - j * 0.09, power: 1 - j * 0.2, seed: 1 + i * 0.13 + j * 0.4 }); else if (e === 'ice') this.ice.put(q.x, y + k + 1, q.z, 0.3, -1.4, 0.3, i); else this.rocks.put(q.x, y + k, q.z, 0.6, 0.6, 0.6, i, o.t * 6); } }
        if (left <= 0 && left > -0.09) { H.stamp({ x: q.x, z: q.z, r: s.spot, press: 0.9, heat: e === 'fire' ? 0.8 : 0, mark: 0.6, frost: e === 'ice' ? 0.8 : 0, ripple: -0.3 }); H.lamp({ ...q, y: y + 0.6 }, LIGHT[e] ?? 0x998877, 60, 9); if (e !== 'fire') (e === 'ice' ? this.ice : this.rocks).fling({ ...q, y }, 3, 0.3, 4, y); } if (e === 'fire' && left <= 0 && left > -0.8) H.flame({ x: q.x, y, z: q.z, size: s.spot * 0.8, power: 1 + left / 0.8, seed: 1 + i * 0.27 });
      } break;
    }
  }
  private spikes: { x: number; y: number; z: number; t: number; s: number; yaw: number }[] = [];
  /** Fire on the ground. A small one is a low single flame inside a thin bright rim: it can be trodden out. A great one is a wall of flame with a white heart. */
  private field(o: Shown, r: number, secs: number, H: Hands, born: boolean, beat: boolean, y: number) {
    const e = o.cast.element, k = Math.min(1, o.t * 5, (secs - o.t) * 1.4), p = { ...o.p, y }; if (born) H.stamp({ x: p.x, z: p.z, r: r * 1.05, heat: e === 'fire' ? 0.9 : 0, mark: e === 'fire' ? 0.9 : 0, frost: e === 'ice' ? 1 : 0, wet: e === 'water' ? 1 : 0, press: e === 'fire' ? 0.9 : 0 });
    if (e === 'fire') {
      const great = r > 1.4, inner = great ? Math.min(26, Math.round(r * r * 1.5)) : 3, rim = great ? Math.round(r * 5.5) : 7;
      for (let i = 0; i < inner; i++) { const d = r * 0.72 * Math.sqrt((i + 0.5) / inner), a = i * golden + o.id; H.flame({ x: p.x + Math.cos(a) * d, y, z: p.z + Math.sin(a) * d, size: (great ? 0.8 + 0.5 * (1 - d / r) : 0.42) * k, power: k, seed: 1 + i * 0.173 + o.id * 0.37 }); }
      for (let i = 0; i < rim; i++) { const a = i / rim * 6.283 + o.id; H.flame({ x: p.x + Math.cos(a) * r * 0.94, y, z: p.z + Math.sin(a) * r * 0.94, size: (great ? 0.34 : 0.17) * k, power: 0.85 * k, seed: 1 + i * 0.291 }); }
      this.sheets.put('disc', 'fire', p, 0, r, 1, 0.16 * k); H.lamp({ x: p.x, y: y + 0.5 + r * 0.4, z: p.z }, LIGHT.fire, (10 + r * r * 14) * k, 7 + r * 5); if (beat) H.stamp({ x: p.x, z: p.z, r, heat: 0.09 });
    } else { this.sheets.put('disc', e, p, 0, r, 1, 0.8 * k); this.sheets.put('ring', e, p, 0, r, 0.45, 0.6 * k); if (beat) H.stamp({ x: p.x, z: p.z, r, frost: e === 'ice' ? 0.12 : 0, wet: e === 'water' ? 0.1 : 0 }); if (e === 'ice') for (let i = 0; i < Math.round(r * 9); i++) { const a = i * golden, d = r * Math.sqrt((i + 0.5) / (r * 9)) * 0.95, h = (0.25 + (i * 0.618 % 1) * 0.5) * k; this.ice.put(p.x + Math.cos(a) * d, y - 0.05, p.z + Math.sin(a) * d, h * 0.45, h, h * 0.45, i * 1.7, 0.35 * Math.sin(i * 5), 0.35 * Math.cos(i * 3)); } }
  }
  /** The ground splits and stands up: slabs of unlike height that jostle as they come, each on its own beat. */
  private wall(o: Shown, w: number, h: number, secs: number, H: Hands, born: boolean, y: number) {
    const n = 11, sx = Math.cos(o.yaw), sz = -Math.sin(o.yaw), f = fwd(o.yaw), hold = o.hold ?? 90, shake = hold < 45 ? 0.02 : 0;
    if (born) for (let i = 0; i < 5; i++) { const d = (i / 4 - 0.5) * w; H.stamp({ x: o.p.x + sx * d, z: o.p.z + sz * d, r: 0.95, press: 0.95, mark: 0.7, ripple: -0.3 }); this.rocks.fling({ x: o.p.x + sx * d, y, z: o.p.z + sz * d }, 5, 0.17, 4.6, y, 0.5); }
    for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) {
      const a = (i * 0.618 + row * 0.41 + o.id * 0.13) % 1, d = ((i + 0.5 + (row ? 0.5 : 0)) / n - 0.5) * w, late = a * 0.09, up = ease((o.t - late) / 0.16) * (1 + 0.05 * Math.sin(Math.min(1, (o.t - late) * 5) * 3.14)), down = Math.max(0, o.t - (secs - 0.6 - late * 3)) / 0.6, tall = h * (0.9 + a * 0.28) * (row ? 0.82 : 1.02), rise = up * (1 - down * down); if (rise <= 0 || Math.abs(d) > w / 2 - 0.05) continue;
      const off = (row ? 0.24 : -0.12) + (a - 0.5) * 0.12; this.rocks.put(o.p.x + sx * d + f.x * off + Math.sin(o.t * 60 + i) * shake, y - tall * (1 - rise) - 0.06, o.p.z + sz * d + f.z * off, w / n * (2.5 + a * 0.7), tall * 1.02, 0.8 + a * 0.25, o.yaw + (a - 0.5) * 0.35, (a - 0.5) * 0.12, (a - 0.5) * 0.2);
    }
    if (o.t < 0.9) this.sheets.put('ring', 'earth', { ...o.p, y }, 0, w * 0.35 + ease(o.t / 0.9) * 1.5, 1.2, (1 - o.t / 0.9) * 0.9);
  }
  /** Something that happened to a cast. */
  event(t: string, id: number, H: Hands) {
    const m = this.seen.get(id); if (!m) return; const o = m.o, e = o.cast.element, y = H.floor(o.p.x, o.p.z, o.p.y), p = { ...o.p, y };
    if (t === 'break') { const w = edge(o); for (let i = 0; i < 6; i++) { const d = (i / 5 * 2 - 1) * w; this.rocks.fling({ x: p.x + Math.cos(o.yaw) * d, y: y + 0.8, z: p.z - Math.sin(o.yaw) * d }, 7, 0.55, 4.2, y, 0.7); } this.after.push({ stuff: 'earth', kind: 'ring', p, yaw: 0, r: w, h: 1.8, t: 0, life: 0.9, power: 1 }); H.stamp({ x: p.x, z: p.z, r: w, press: 0.7, mark: 0.4, ripple: -0.3 }); }
    if (t === 'quell' && e === 'fire') { this.after.push({ stuff: 'earth', kind: 'ring', p, yaw: 0, r: edge(o) * 0.5, h: 1.2, t: 0, life: 0.7, power: 0.6 }); H.stamp({ x: p.x, z: p.z, r: edge(o), heat: -1.4, wet: 0.15 }); }
    if (t === 'join') this.after.push({ stuff: 'fire', kind: 'ring', p, yaw: 0, r: edge(o) * 0.6, h: 1.6, t: 0, life: 0.45, power: 1 });
    if (t === 'end' && o.cast.shape.kind === 'bolt') { (e === 'ice' ? this.ice : this.rocks).fling(o.p, e === 'ice' || e === 'earth' ? 7 : 0, 0.2, 4, y, 0.3); if (e !== 'wind') this.after.push({ stuff: e, kind: 'ring', p, yaw: 0, r: 0.3, h: 0.9, t: 0, life: 0.3, power: 0.9 }); }
  }
  /** A body under an element, 0 to 1. `h` its height. */
  status(id: string, p: V3, h: number, kind: Status, k: number, H: Hands) {
    const seed = id.length * 0.31 + id.charCodeAt(id.length - 1) * 0.077; if (kind === 'burning' && k > 0) { for (let i = 0; i < 4; i++) { const a = i * golden + seed * 9; H.flame({ x: p.x + Math.cos(a) * 0.2, y: p.y + h * (0.02 + i * 0.21), z: p.z + Math.sin(a) * 0.2, high: true, size: (0.52 - i * 0.07) * (0.4 + 0.6 * k), power: 0.5 + 0.5 * k, seed: 1 + i * 0.21 + seed }); } H.lamp({ ...p, y: p.y + h * 0.7 }, LIGHT.fire, 14 * k, 7); }
    if (kind === 'chilled' || kind === 'frozen') { const full = kind === 'frozen' ? 1 : k * 0.75, n = 26; for (let i = 0; i < n; i++) { const up = i / n; if (up > full) break; const a = i * golden + seed, s = (0.3 + (i * 0.618 % 1) * 0.35) * Math.min(1, (full - up) * 6) * (kind === 'frozen' ? 1.25 : 0.75), r = 0.3 - up * 0.1; this.ice.put(p.x + Math.cos(a) * r, p.y + up * h * 0.92 - 0.08, p.z + Math.sin(a) * r, s * 0.5, s * 1.25, s * 0.5, -a + 1.5708, 0.5); } if (Math.random() < 0.06) H.stamp({ x: p.x, z: p.z, r: 0.7, frost: 0.3 }); }
    if (kind === 'bound') for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + seed, s = 0.42 * k; this.rocks.put(p.x + Math.cos(a) * 0.42, p.y - 0.08, p.z + Math.sin(a) * 0.42, s * 0.7, s * (1 + (i * 0.618 % 1)), s * 0.6, -a + 1.5708, -0.55); }
    if (kind === 'soaked' && k > 0.2) H.stamp({ x: p.x, z: p.z, r: 0.5, wet: 0.02 });
    this.bodies.set(id, { frozen: kind === 'frozen' ? 1 : 0 });
  }
  /** Ice that held a body breaks. */
  shatter(p: V3, h: number, floor: number) { for (let i = 0; i < 4; i++) this.ice.fling({ x: p.x, y: p.y + h * i / 4, z: p.z }, 9, 0.42, 5.5, floor, 0.35); this.after.push({ stuff: 'ice', kind: 'ring', p, yaw: 0, r: 0.4, h: h * 0.9, t: 0, life: 0.55, power: 1 }); }
  end(live: ReadonlySet<number>, dt: number) {
    for (const id of this.seen.keys()) if (!live.has(id)) this.seen.delete(id);
    this.after = this.after.filter(a => (a.t += dt) < a.life); for (const a of this.after) { const u = a.t / a.life; this.sheets.put(a.kind, a.stuff, a.p, a.yaw, a.r + ease(u) * 1.6, a.h, (1 - u) * a.power); }
    this.spikes = this.spikes.filter(s => (s.t += dt) < 2.6); for (const s of this.spikes) { const k = Math.min(1, s.t * 14) * Math.min(1, (2.6 - s.t) * 3); this.ice.put(s.x, s.y - 0.1, s.z, s.s * 0.34, s.s * k, s.s * 0.34, s.yaw, 0.3 * Math.sin(s.yaw * 3), 0.3 * Math.cos(s.yaw * 5)); }
    this.rocks.end(dt); this.ice.end(dt); this.sheets.end();
  }
  dispose() { for (const m of [...this.rocks.meshes, ...this.ice.meshes]) m.dispose(); this.sheets.mesh.geometry.dispose(); (this.sheets.mesh.material as Material).dispose(); }
}
