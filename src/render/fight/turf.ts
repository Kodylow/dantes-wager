import { InstanceRing } from './instances.ts';
import { DoubleSide, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, MeshStandardNodeMaterial, OctahedronGeometry, type Mesh, type Object3D } from 'three/webgpu';
import { spare } from '../spare.ts';
import { attribute, cameraViewMatrix, float, exp, Fn, mix, normalize, normalLocal, positionGeometry, positionLocal, select, step, texture, varying, vec2, vec3, vec4 } from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../sim/math.ts';
import type { V3 } from '../../sim/types.ts';
import { field } from '../elements/field.ts';
import { drawn, type Env, noise, ramp } from '../fx/env.ts';
import { MARK, type Scuffs } from './scuffs.ts';
import { fleeting } from '../post/past.ts';

const CAP = 640, STRIDE = 16, G = 9.8;
/** Seconds that what was thrown up lies about before it sinks into the rest. */
const STAY = 40;
/** What a leaf keeps of its speed is little: it is stopped by the air within a metre, and then sails down. A clod flies on and falls. */
const AIR = { leaf: 3.6, clod: 0.35 };
/** Where the drawn ground is, and how much water stands there, 0 to 1. */
export type Floor = (p: V3) => { y: number; wet: number; /** The level floor of the rules, on which feet are set. */ flat: number } | null;

/** Wet leaves and clods of earth. Thrown up once by the processor, which also works out where and when each comes down; the card flies them, turns them over and leaves them lying there. One draw. */
export class Turf {
  /** One brown until the place shows what its leaves look like. */ private readonly fallback = spare(120, 82, 48);
  private pic = texture(this.fallback);
  // The level owns any litter map that replaces the fallback.
  dispose() { this.fallback.dispose(); }
  mesh: Mesh; readonly rand = rng(6113); private data = new Float32Array(CAP * STRIDE); private buf = new InstancedInterleavedBuffer(this.data, STRIDE, 1); private ring: InstanceRing; private env: Env; private floor: Floor; private until = 0; private spent = 0;
  constructor(env: Env, floor: Floor) {
    this.env = env; this.floor = floor; for (let i = 0; i < CAP; i++) this.data[i * STRIDE + 3] = -1e4; this.buf.setUsage(DynamicDrawUsage); const s = new OctahedronGeometry(1, 1); s.deleteAttribute('uv'); s.deleteAttribute('normal'); const o = mergeVertices(s), g = new InstancedBufferGeometry(); o.computeVertexNormals(); g.setAttribute('position', o.getAttribute('position')); g.setAttribute('normal', o.getAttribute('normal')); g.setIndex(o.index); this.ring = new InstanceRing(g, CAP);
    ['lAt', 'lVel', 'lForm', 'lRest'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.buf, 4, i * 4))); this.mesh = drawn(g, this.matter(), 0); this.mesh.receiveShadow = true; this.mesh.visible = false;
  }
  /** Standing water, struck. */ splash: (p: V3, d: V3, k: number) => void = () => {};
  /** Dust and damp thrown up with it, where they were solved. */ air: (kind: 'fall' | 'kick', p: V3, d: V3, k: number, size: number) => void = () => {};
  update() { this.spent = 0; if (field.litter && this.pic.value !== field.litter.value) this.pic.value = field.litter.value; this.mesh.visible = this.env.clock.value < this.until; if (!this.mesh.visible) this.ring.clear(); }
  /** One leaf or clod. `size`: half its length in metres. */
  private put(leaf: boolean, p: V3, vx: number, vy: number, vz: number, size: number, /** Dry, and gold. */ gold = false, slot = this.ring.take()) {
    const R = this.rand, k = leaf ? AIR.leaf : AIR.clod, end = (t: number) => (1 - Math.exp(-k * t)) / k, y = (t: number) => p.y + (vy + G / k) * end(t) - G / k * t; let f = this.floor(p)?.y ?? p.y - 0.05, T = 0; if (vy < 0.3) vy = 0.3;
    // Where it comes down, and on what: looked up again once it is known where that is.
    for (let n = 0; n < 2; n++) { let a = 0, b = 0.05; while (b < 4 && y(b) > f) { a = b; b += 0.09; } for (let j = 0; j < 6; j++) { const m = (a + b) / 2; if (y(m) > f) a = m; else b = m; } T = b; const to = this.floor({ x: p.x + vx * end(T), y: Math.max(f, p.y), z: p.z + vz * end(T) }); if (!to) break; f = to.y; if (to.wet > 0.7) size *= n ? 1 : 0.8; }
    const d = this.data, i = slot * STRIDE, now = this.env.clock.value; d[i] = p.x; d[i + 1] = p.y; d[i + 2] = p.z; d[i + 3] = now; d[i + 4] = vx; d[i + 5] = vy; d[i + 6] = vz; d[i + 7] = T; d[i + 8] = size; d[i + 9] = (leaf ? gold ? 2 : 1 : 0) + R() * 0.98; d[i + 10] = R() * 6.283; d[i + 11] = leaf ? Math.PI * Math.max(1, Math.round(T * (2 + R() * 5))) : 3 + R() * 9; d[i + 12] = f + (leaf ? 0.006 + R() * 0.01 : size * 0.35); d[i + 13] = STAY * (0.6 + R() * 0.4); d[i + 14] = R(); d[i + 15] = leaf ? (R() - 0.5) * 0.35 : 0; this.buf.needsUpdate = true; this.until = Math.max(this.until, now + STAY);
  }
  /** Ground torn up at `p`. `d`: the way it is thrown, `speed` how hard, `k` how much of it: 0.1 a hurried step, 1 a body flung down. */
  burst(p: V3, d: V3, speed: number, k: number, spread = 0.6) {
    const at = this.floor(p); if (!at || this.spent > 130) return; speed = Math.min(speed, 5.2); const R = this.rand; if (at.wet > 0.73) { this.spent += 10; this.splash({ x: p.x, y: at.y, z: p.z }, d, Math.min(1, 0.25 + k)); /* And the mud from under it. */ this.spent += 26 * k; for (let i = 0; i < 26 * k; i++) { const A = R() * 6.283, v = speed * (0.35 + R() * 0.7); this.put(false, { x: p.x + Math.cos(A) * 0.12, y: at.y + 0.02, z: p.z + Math.sin(A) * 0.12 }, (d.x * 0.5 + Math.cos(A) * 0.8) * v, (0.5 + R() * 0.7) * v, (d.z * 0.5 + Math.sin(A) * 0.8) * v, 0.004 + R() * R() * 0.014); } return; } const leaves = 6 + 30 * k, clods = 3 + 12 * k, crumbs = 5 + 20 * k, go = (v: number, up: number) => { const a = R() * 6.283, s = Math.sqrt(R()) * spread; return [(d.x + Math.cos(a) * s) * v, (d.y + up) * v, (d.z + Math.sin(a) * s) * v] as const; }, from = (r: number) => { const a = R() * 6.283, l = Math.sqrt(R()) * r; return { x: p.x + Math.cos(a) * l, y: at.y + 0.02, z: p.z + Math.sin(a) * l }; };
    for (let i = 0; i < leaves; i++) this.put(true, from(0.12 + 0.2 * k), ...go(speed * (0.5 + R() * 1.1), 0.35 + R() * 0.6), 0.052 + R() * R() * 0.056); for (let i = 0; i < clods; i++) this.put(false, from(0.08 + 0.1 * k), ...go(speed * (0.3 + R() * 0.7), 0.35 + R() * 0.45), 0.008 + R() * R() * R() * 0.026 * (0.6 + 0.5 * k)); for (let i = 0; i < crumbs; i++) this.put(false, from(0.1), ...go(speed * (0.35 + R() * 0.9), 0.3 + R() * 0.7), 0.0035 + R() * R() * 0.005); this.spent += leaves + clods + crumbs;
  }
  /** The air pressed out from under a body that comes down flat: the leaves that lie about it are driven off on all sides, along the ground, and lifted a little; those thrown there before go again. `r`: half as wide as he lies, `k`: 0 to 1, how hard. */
  gust(p: V3, r: number, k: number) {
    const at = this.floor(p); if (!at || at.wet > 0.7) return; const R = this.rand, d = this.data, now = this.env.clock.value, go = (x: number, z: number, y: number, size: number, slot?: number) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz) || 1, near = Math.max(0, 1 - Math.max(0, l - r) / (r * 1.8)), v = (1.4 + 4.4 * k) * near * (0.55 + R() * 0.7), t = (R() - 0.5) * 0.7; this.put(true, { x, y, z }, (dx - dz * t) / l * v, (0.5 + 1.9 * k * near) * (0.4 + R() * 0.9), (dz + dx * t) / l * v, size, false, slot); };
    for (let i = 0; i < this.ring.count; i++) { const o = i * STRIDE, age = now - d[o + 3], T = d[o + 7]; if (d[o + 9] < 1 || age < T || age > d[o + 13] - 4) continue; const e = (1 - Math.exp(-AIR.leaf * T)) / AIR.leaf, x = d[o] + d[o + 4] * e, z = d[o + 2] + d[o + 6] * e, l = Math.hypot(x - p.x, z - p.z); if (l > r * 2.6 || Math.abs(d[o + 12] - at.y) > 0.4) continue; /* The same leaf, so it keeps its place, its look and the way it lies. */ const keep = [d[o + 9], d[o + 10], d[o + 14], d[o + 15]]; go(x, z, d[o + 12], d[o + 8], i); [d[o + 9], d[o + 10], d[o + 14], d[o + 15]] = keep; }
    for (let i = 0, n = Math.round(24 + 60 * k); i < n; i++) { const a = R() * 6.283, l = r * (0.7 + R() * 0.9); go(p.x + Math.cos(a) * l, p.z + Math.sin(a) * l, at.y + 0.02, 0.045 + R() * R() * 0.05); }
  }
  /** A heap of dry leaves that a man has fallen into: it closes over him, and they go up all round and sail down again. */
  drift(p: V3) { const R = this.rand; for (let i = 0; i < 260; i++) { const a = R() * 6.283, l = 0.2 + Math.sqrt(R()) * 1.2, high = i % 5 < 2, out = high ? 1 + R() * 3 : 4 + R() * 6; this.put(true, { x: p.x + Math.cos(a) * l, y: p.y + 0.7 + R() * 0.5, z: p.z + Math.sin(a) * l }, Math.cos(a) * out, high ? 8 + R() * 9 : 4 + R() * 6, Math.sin(a) * out, 0.06 + R() * R() * 0.07, true); } }
  private matter() {
    const m = fleeting(new MeshStandardNodeMaterial({ side: DoubleSide })), at = attribute<'vec4'>('lAt', 'vec4'), vel = attribute<'vec4'>('lVel', 'vec4'), form = attribute<'vec4'>('lForm', 'vec4'), rest = attribute<'vec4'>('lRest', 'vec4'), leaf = step(1, form.y), age = this.env.clock.sub(at.w), nrm = varying(vec3(0, 1, 0)), own = varying(vec3(rest.z, leaf, form.y.fract())), dry = varying(step(2, form.y)), along = varying(positionGeometry.xz);
    m.positionNode = Fn(() => {
      const t = age.clamp(0, vel.w).toVar(), k = mix(AIR.clod, AIR.leaf, leaf), e = exp(k.mul(t).negate()).oneMinus().div(k), u = t.div(vel.w.max(0.01)).toVar(), c = form.z.cos(), s = form.z.sin();
      const sway = leaf.mul(t.mul(u.oneMinus())).mul(0.22), here = vec3(at.x.add(vel.x.mul(e)).add(t.mul(7).add(form.z.mul(3)).sin().mul(sway)), mix(at.y.add(vel.y.add(k.reciprocal().mul(G)).mul(e)).sub(k.reciprocal().mul(G).mul(t)), rest.x, step(1, u)), at.z.add(vel.z.mul(e)).add(t.mul(6).add(form.z.mul(5)).cos().mul(sway))).toVar();
      // A leaf is flat, drawn to a point at both ends, and curls along its length; a clod is a lump, each its own.
      const p = positionLocal.toVar(), lump = p.mul(p.x.mul(3.1).add(form.z.mul(5)).sin().mul(p.z.mul(2.7).add(rest.z.mul(40)).cos()).mul(0.3).add(0.9)), curl = p.x.mul(p.x).mul(rest.z.mul(0.55).add(0.05)).add(p.z.abs().mul(0.18)), blade = vec3(p.x, p.y.mul(0.025).add(curl), p.z), q = mix(lump, blade, leaf).mul(form.x).toVar(), n = mix(p, normalize(vec3(p.x.mul(rest.z).mul(-1.1), 1, p.z.mul(-0.3))), leaf).toVar();
      // It turns about a line that lies level, a whole number of half turns for a leaf, so that it begins and ends lying down.
      const turn = form.w.mul(mix(u, u.mul(u.mul(-0.4).add(1.4)), leaf)).add(rest.w), C = turn.cos(), S = turn.sin(), roll = (v: typeof q) => { const a = vec3(v.x.mul(c).sub(v.z.mul(s)), v.y, v.x.mul(s).add(v.z.mul(c))), ax = vec3(form.z.mul(1.7).cos(), 0, form.z.mul(1.7).sin()); return a.mul(C).add(ax.cross(a).mul(S)).add(ax.mul(ax.dot(a)).mul(C.oneMinus())); };
      nrm.assign(roll(n as typeof q)); return here.add(roll(q).mul(ramp(rest.y, rest.y.sub(3), age))).mul(step(0, age)).add(vec3(0, -90, 0).mul(step(age, 0)));
    })();
    // Last year's leaves, wet through: brown to black, a few still the colour of rust. Under them the earth is nearly black.
    const n = noise().sample(along.mul(0.35).add(own.x.mul(9))), which = own.x.mul(16).floor().min(15), cut = this.pic.sample(vec2(which.mod(4).add(along.x.mul(0.5)).add(0.5).div(8), which.div(4).floor().add(along.y.mul(0.5)).add(0.5).div(4))), brown = mix(cut.rgb.mul(vec3(0.6, 0.48, 0.38)), mix(vec3(0.5, 0.27, 0.06), vec3(0.68, 0.45, 0.13), own.x).mul(cut.g.mul(0.8).add(0.6)), dry).mul(own.z.mul(0.6).add(0.45)), soil = mix(vec3(0.02, 0.014, 0.009), vec3(0.036, 0.026, 0.017), n.g);
    m.colorNode = mix(soil, brown, own.y); m.opacityNode = mix(float(1), cut.a, own.y); m.alphaTest = 0.45; m.roughnessNode = mix(n.r.mul(0.3).add(0.62), n.g.mul(0.15).add(0.8), own.y); m.normalNode = normalize(cameraViewMatrix.mul(vec4(nrm.add(vec3(n.r.sub(0.5), 0, n.g.sub(0.5)).mul(0.5)), 0)).xyz); void normalLocal; void select; return m;
  }
}

interface Step { x: number; y: number; z: number; down: boolean; fell: number; ran: number; slid: number; from: V3 | null; seen: boolean }
/** Metres a second at which a foot on the ground no longer stands but slides. */
const SLIDES = 1.5, LOW = 0.17;
/** What the drawn feet do to soft ground: nobody tells it that a step was taken or a blow struck. It looks at where the feet are, and a foot that comes down hard, or is driven back under a man who throws his weight forward, tears the ground as hard as it goes. */
export class Tread {
  private feet = new Map<string, Step[]>(); private bones = new WeakMap<Object3D, Object3D[]>(); private turf: Turf; private scuffs: Scuffs; private floor: Floor; private down = new Map<string, { y: number; done: boolean }>();
  constructor(turf: Turf, scuffs: Scuffs, floor: Floor) { this.turf = turf; this.scuffs = scuffs; this.floor = floor; }
  private of(root: Object3D): Object3D[] { let b = this.bones.get(root); if (!b) { b = []; for (const n of [/^(L|Left)_?Foot$/, /^(R|Right)_?Foot$/, /^(Chest|Spine2?)$/]) { let f: Object3D | null = null; root.traverse(o => { if (!f && n.test(o.name)) f = o; }); if (f) b.push(f); } if (b.length === 3) this.bones.set(root, b); } return b; }
  /** Where the ground is torn open: `a` to `b`, so wide. */
  tear(a: V3, b: V3, wide: number, k: number) { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z), g = this.floor(b); if (!g || g.wet > 0.7) return; const tx = l > 0.01 ? x / l : 1, tz = l > 0.01 ? z / l : 0; this.scuffs.put(MARK.turf, { x: (a.x + b.x) / 2, y: g.y, z: (a.z + b.z) / 2 }, tx, 0, tz, 0, 1, 0, l + wide * 1.7, wide * 1.8, 60, Math.min(1, k)); }
  walk(id: string, root: Object3D, dt: number, size = 1) {
    if (dt < 1e-4) return; const b = this.of(root); if (b.length < 3) return; let f = this.feet.get(id); if (!f) this.feet.set(id, f = [0, 1].map(() => ({ x: 0, y: 0, z: 0, down: true, fell: 0, ran: 0, slid: 0, from: null, seen: false })));
    for (let i = 0; i < 2; i++) {
      b[i].updateWorldMatrix(true, false); const e = b[i].matrixWorld.elements, x = e[12], y = e[13], z = e[14], s = f[i], dx = x - s.x, dy = y - s.y, dz = z - s.z, l = Math.hypot(dx, dz), v = l / dt; s.x = x; s.y = y; s.z = z; if (!s.seen || l > 1.2) { s.seen = true; s.from = null; s.down = true; continue; }
      const g = this.floor({ x, y, z }); if (!g) { s.down = false; continue; } const h = y - Math.max(g.y, g.flat), low = h < LOW * size;
      if (!low) { s.down = false; s.from = null; s.fell = Math.max(s.fell * 0.8, -dy / dt); s.ran = s.ran * 0.6 + v * 0.4; continue; }
      const p = { x, y: g.y, z }, d = l > 1e-4 ? { x: dx / l, y: 0, z: dz / l } : { x: 0, y: 0, z: 0 };
      if (!s.down) { s.down = true; const k = Math.min(1, Math.max(0, s.fell - 0.5) * 0.13 + Math.max(0, s.ran - 2) * 0.045) * size; if (k > 0.07) { if (k > 0.16) this.turf.air('kick', p, d, Math.min(0.5, k), 0.75 + 0.6 * k); this.turf.burst(p, { x: d.x * 0.7, y: 0.1, z: d.z * 0.7 }, 1.1 + 2.2 * k, k * 0.55); this.tear(p, { x: p.x + d.x * 0.1, y: p.y, z: p.z + d.z * 0.1 }, 0.13 * size, 0.35 + k); } s.fell = 0; s.from = p; s.slid = 0; }
      else if (v > SLIDES) { s.from ??= { x: x - dx, y: g.y, z: z - dz }; s.slid += l; if (s.slid > 0.16) { const k = Math.min(1, (v - SLIDES) / 7 + 0.12); if (k > 0.3) this.turf.air('kick', p, d, k * 0.5, 0.8 + 0.5 * k); this.turf.burst(p, { x: d.x * 0.9, y: 0.12, z: d.z * 0.9 }, 0.8 + v * 0.45, k * 0.55, 0.4); this.tear(s.from, p, 0.12 * size, 0.55 + k * 0.5); s.from = p; s.slid = 0; } }
      else { s.from = null; s.slid = 0; } s.ran = v;
    }
  }
  /** One who is going down: the ground answers when his chest strikes it. */
  fall(id: string, root: Object3D, dt: number, size = 1) {
    if (dt < 1e-4) return; const b = this.of(root); if (b.length < 3) return; b[2].updateWorldMatrix(true, false); const e = b[2].matrixWorld.elements, p = { x: e[12], y: e[13], z: e[14] }; let s = this.down.get(id); if (!s) { this.down.set(id, s = { y: p.y, done: false }); return; } const v = (s.y - p.y) / dt; s.y = p.y; if (s.done) return; const g = this.floor(p); if (!g || p.y - g.y > 0.42 * size) return; s.done = true; const k = Math.min(1, 0.25 + Math.max(0, v) * 0.13);
    this.turf.air('fall', { x: p.x, y: g.y, z: p.z }, { x: 1, y: 0, z: 0 }, 0.35 + 0.65 * k, (0.62 + 0.38 * k) * size); this.turf.gust({ x: p.x, y: g.y, z: p.z }, 0.5 * size, k); for (let i = 0; i < 5; i++) { const a = i * 1.257 + p.x * 7; this.turf.burst({ x: p.x + Math.cos(a) * 0.28, y: g.y, z: p.z + Math.sin(a) * 0.28 }, { x: Math.cos(a), y: 0.15, z: Math.sin(a) }, 1.2 + 1.6 * k, 0.3 * k, 0.4); }
  }
  risen() { this.down.clear(); this.feet.clear(); }
}
