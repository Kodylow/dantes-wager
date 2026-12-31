import { InstanceRing } from './instances.ts';
import { DynamicDrawUsage, InstancedInterleavedBuffer, InterleavedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, TextureLoader, Texture, type Mesh } from 'three/webgpu';
import { attribute, cameraPosition, cross, dot, float, floor as whole, Fn, mix, normalize, positionGeometry, positionWorld, step, texture, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { V3 } from '../../sim/types.ts';
import { drawn, glaze, ramp, strip, type Env } from '../fx/env.ts';

const CAP = 48, S = 16;
/** Where on the sheets each lies; how wide its picture is in metres; how long it lasts; where in the picture it begins, from the left; whether it stands on the ground. As they were solved: tools/solve/puff.py. */
const KINDS = { fall: { at: 0, wide: 3.2, secs: 2.6, from: 0.5, stands: true }, kick: { at: 1, wide: 1.7, secs: 1.6, from: 0.28, stands: true }, breath: { at: 2, wide: 0.9, secs: 1.9, from: 0.28, stands: false }, spray: { at: 3, wide: 1.3, secs: 0.6, from: 0.28, stands: false } } as const;
export type Air = keyof typeof KINDS;
/** Dust, mist and breath, solved once as moving air and photographed under six lamps, from every side; here lit by whatever light stands in the place. One draw for all. */
export class Airs {
  readonly mesh: Mesh; private data = new Float32Array(CAP * S); private buf = new InstancedInterleavedBuffer(this.data, S, 1); private ring: InstanceRing; private until = 0; private env: Env; private clock = uniform(0); private A = texture(new Texture()); private B = texture(new Texture()); private on = false;
  private retired = false;
  dispose() {
    if (this.retired) return;
    this.retired = true;
    this.A.value.dispose();
    this.B.value.dispose();
  }
  constructor(env: Env) {
    this.env = env; this.buf.setUsage(DynamicDrawUsage); for (let i = 0; i < CAP; i++) this.data[i * S + 3] = -1e4; const g = strip(); this.ring = new InstanceRing(g, CAP); ['aAt', 'aWay', 'aForm', 'aTint'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.buf, 4, i * 4))); this.mesh = drawn(g, this.matter(), 21); this.mesh.name = 'solved air'; this.mesh.visible = false;
  }
  async fetch(dir: string) { const L = new TextureLoader(), get = async (n: string) => { const t = await L.loadAsync(`${dir}air-${n}.webp`); t.colorSpace = NoColorSpace; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.flipY = false; t.needsUpdate = true; return t; }; const [a, b] = await Promise.all([get('a'), get('b')]);
    if (this.retired) { a.dispose(); b.dispose(); return; }
    this.A.value.dispose(); this.B.value.dispose();
    this.A.value = a; this.B.value = b; this.on = true;
  }
  /** `d`: the way it is blown; of no matter to a falling body. `k`: how thick, 1 as solved. `tint`: what is in it. `floor`: the ground it may not be cut off by. */
  puff(kind: Air, p: V3, d: V3, k: number, size: number, tint: readonly [number, number, number], floor: number, rate = 1, wait = 0) {
    if (!this.on || k < 0.02) return; const K = KINDS[kind], l = Math.hypot(d.x, d.y, d.z) || 1, i = this.ring.take() * S, o = this.data; o[i] = p.x; o[i + 1] = p.y; o[i + 2] = p.z; o[i + 3] = this.clock.value + wait; o[i + 4] = d.x / l; o[i + 5] = K.stands ? 0 : d.y / l; o[i + 6] = d.z / l; o[i + 7] = K.at; o[i + 8] = K.wide * size; o[i + 9] = K.secs / rate; o[i + 10] = K.from + (K.stands ? 10 : 0); o[i + 11] = floor; o[i + 12] = tint[0]; o[i + 13] = tint[1]; o[i + 14] = tint[2]; o[i + 15] = k; this.buf.needsUpdate = true; this.until = Math.max(this.until, this.clock.value + wait + K.secs / rate);
  }
  update(dt: number) { this.clock.value += dt; this.mesh.visible = this.clock.value < this.until; if (!this.mesh.visible) this.ring.clear(); }
  private matter() {
    const m = glaze(), at = attribute<'vec4'>('aAt', 'vec4'), way = attribute<'vec4'>('aWay', 'vec4'), form = attribute<'vec4'>('aForm', 'vec4'), tint = varying(attribute<'vec4'>('aTint', 'vec4')), age = this.clock.sub(at.w), u = age.div(form.y), stands = step(5, form.z), from = form.z.sub(stands.mul(10)), ax = varying(vec3(0)), ay = varying(vec3(0)), az = varying(vec3(0)), t = varying(u), kind = varying(way.w), low = varying(form.w), st = varying(stands); m.name = 'solved air';
    m.positionNode = Fn(() => {
      const eye = cameraPosition.sub(at.xyz).toVar(), right = normalize(cross(vec3(0, 1, 0), eye)).toVar(), d = way.xyz.toVar();
      // One that falls spreads to all sides, and shows its broad side to everybody. What is blown one way is laid along that way, and turned about it to the eye.
      const all = step(way.w, 0.5), side = mix(d, right, all).toVar(), up = normalize(mix(normalize(cross(eye, side)), vec3(0, 1, 0), stands)).toVar(); up.assign(up.mul(step(0, up.y).mul(2).sub(1))); ax.assign(side); ay.assign(up); const z = normalize(cross(side, up)).toVar(); az.assign(z.mul(step(0, dot(z, eye)).mul(2).sub(1)));
      const p = at.xyz.add(side.mul(positionGeometry.x.add(0.5).sub(mix(from, float(0.5), all)).mul(form.x))).add(up.mul(positionGeometry.y.add(stands.mul(0.5)).mul(form.x).mul(0.5))).add(/* A flat picture would be cut by the body in it: it hangs a little nearer. */ normalize(eye.mul(vec3(1, 0, 1))).mul(stands.mul(form.x).mul(0.14))); return mix(vec3(0, -500, 0), p, step(0, age).mul(step(u, 1)));
    })();
    m.colorNode = Fn(() => {
      // Quick frames at the start, slow ones later, as they were taken; between two, both.
      const f = t.clamp(0, 1).pow(1 / 1.35).mul(64).sub(1).clamp(0, 62.999).toVar(), a = whole(f), w = f.sub(a), q = vec2(uv().x, uv().y.oneMinus()).clamp(0.004, 0.996).toVar(), base = vec2(kind.mod(2), whole(kind.div(2))).mul(0.5), cell = (n: typeof a) => base.add(vec2(n.mod(8), whole(n.div(8))).add(q).div(16)).toVar(), c0 = cell(a), c1 = cell(a.add(1) as typeof a), dx = q.x.dFdx().div(16), dy = q.y.dFdy().div(16), gx = vec2(dx, 0), gy = vec2(0, dy);
      const A = mix(this.A.sample(c0).grad(gx, gy), this.A.sample(c1).grad(gx, gy), w).toVar(), B = mix(this.B.sample(c0).grad(gx, gy), this.B.sample(c1).grad(gx, gy), w).toVar(), L = normalize(this.env.keyDir), l = vec3(dot(L, ax), dot(L, ay), dot(L, az)).toVar(), p = l.max(0), n = l.negate().max(0);
      const sun = dot(A.rgb, p.mul(p)).add(dot(B.rgb, n.mul(n))), sky = A.g.mul(0.5).add(A.r.add(B.r).add(A.b).add(B.b).mul(0.11)).add(B.g.mul(0.06)), far = positionWorld.distance(cameraPosition), clear = this.env.clear();
      /* Thin at its rim, never quite solid, and soonest gone at the end. */ const k = A.a.mul(A.a.mul(0.65).add(0.35)).mul(0.62).mul(tint.w).mul(ramp(0.35, 1.5, far)).mul(mix(ramp(0, 0.14, positionWorld.y.sub(low)), /* One that stands on the ground thins out into it, or from above its lower edge is a straight line. */ ramp(-0.02, 0.3, positionWorld.y.sub(low)).mul(0.92).add(0.08).mul(ramp(-0.02, 0.06, positionWorld.y.sub(low))), st)).mul(ramp(1, 0.25, t)).clamp(0, 1).toVar(), V = (c: unknown) => vec3(c as ReturnType<typeof vec3>), lit = tint.rgb.mul(V(this.env.key).mul(sun).mul(this.sun).add(V(this.env.ambient).mul(sky).mul(this.sky))), c = mix(V(this.env.fog), lit, clear);
      return vec4(c.mul(k), k);
    })(); return m;
  }
  /** How strongly the place's lamp and its sky fall on what is in the air. */ readonly sun = uniform(0.3); readonly sky = uniform(0.5);
}
