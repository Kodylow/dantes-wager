import { Mason, put, rock, RUBBLE, stone, T, turn } from './place-stuff.ts';
import { DynamicDrawUsage, InstancedBufferAttribute, type Mesh, Vector2, Vector3, Vector4 } from 'three/webgpu';
import { abs, atan, attribute, cameraPosition, instanceIndex, cameraProjectionMatrix, cameraViewMatrix, float, Fn, max, mix, modelWorldMatrix, positionGeometry, positionWorld, select, step, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { drawn, glaze, noise, ramp, strip, type Env } from '../../fx/env.ts';

const SLOTS = 170;
const buffer = () => { const a = new InstancedBufferAttribute(new Float32Array(SLOTS * 4), 4); a.setUsage(DynamicDrawUsage); return a; };
export const STAIN = { crack: 0, blood: 1, furrow: 2, tell: 3 } as const;
/** What the fight leaves on the ground: stone broken under a hoof, blood where it came down, the furrows of his hooves; and the ring that says where he is about to come down. One draw; the oldest makes room for the newest. */
export class Stains {
  mesh: Mesh; private at = buffer(); private form = buffer(); private life = buffer(); private i = 0; private E: Env; private news = false; private geo = strip();
  constructor(E: Env) { this.E = E; for (let i = 0; i < SLOTS; i++) this.life.setXYZW(i, -1e4, 0.01, 0, 0); this.geo.setAttribute('kAt', this.at); this.geo.setAttribute('kForm', this.form); this.geo.setAttribute('kLife', this.life); this.geo.instanceCount = SLOTS; this.mesh = drawn(this.geo, this.material(), 6); }
  /** `hx`, `hz`: half its size before the turn `yaw`. `wait`: seconds until it is there. */
  add(kind: number, x: number, y: number, z: number, yaw: number, hx: number, hz: number, secs: number, wait = 0, k = 1) { const i = this.i; this.i = (i + 1) % SLOTS; this.at.setXYZW(i, x, y, z, yaw); this.form.setXYZW(i, hx, hz, kind, (i * 0.618) % 1); this.life.setXYZW(i, this.E.clock.value + wait, secs, k, 0); this.news = true; }
  /** The floor they lay on has gone. */
  wipe() { for (let i = 0; i < SLOTS; i++) this.life.setXYZW(i, -1e4, 0.01, 0, 0); this.news = true; }
  update() { if (!this.news) return; this.news = false; this.at.needsUpdate = this.form.needsUpdate = this.life.needsUpdate = true; }
  private material() {
    const E = this.E, m = glaze(), at = attribute<'vec4'>('kAt', 'vec4'), form = attribute<'vec4'>('kForm', 'vec4'), life = attribute<'vec4'>('kLife', 'vec4'), age = E.clock.sub(life.x), f = varying(form), u = varying(age.div(life.y)), t = varying(age), k = varying(life.z), own = varying(vec3(0)); m.polygonOffset = true; m.polygonOffsetFactor = -10; m.polygonOffsetUnits = -10;
    m.positionNode = Fn(() => { const q = positionGeometry.xy.mul(2.3), x = q.x.mul(form.x), z = q.y.mul(form.y), c = at.w.cos(), s = at.w.sin(), on = step(0, age).mul(step(age, life.y)), p = vec3(at.x.add(x.mul(c).mul(on)).add(z.mul(s).mul(on)), at.y.add(0.045), at.z.sub(x.mul(s).mul(on)).add(z.mul(c).mul(on))); own.assign(p); return p; })();
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2.3).toVar(), r = p.length().toVar(), sd = f.w, n = noise().sample(own.xz.mul(0.31).add(sd)).toVar(), fine = noise().sample(own.xz.mul(1.1).add(sd.mul(3))).toVar(), clear = E.clear().toVar(), fade = ramp(1, 0.8, u).mul(k).toVar();
      // Broken stone: a few cracks that wander out from where it fell and break off, the middle crushed to flour.
      const bent = p.add(n.rg.sub(0.5).mul(1.15)).add(fine.rg.sub(0.5).mul(0.34)).toVar(), spoke = noise().sample(vec2(atan(bent.y, bent.x).mul(1.1).add(sd.mul(7)), r.mul(0.3).add(sd))).toVar(), open = ramp(0, 0.07, t).toVar(), reach = ramp(open, open.mul(0.35), r.add(n.r.sub(0.5).mul(0.7))), split = ramp(0.76, 0.9, spoke.b).mul(ramp(0.36, 0.5, fine.b)).mul(ramp(0.04, 0.22, r)).add(ramp(0.05, 0.012, n.g.sub(0.5).abs()).mul(0.8)).min(1).mul(reach), flour = ramp(0.55, 0.05, r.add(fine.r.sub(0.5).mul(0.4))).mul(0.55), pale = mix(E.ambient, E.key, 0.3).mul(0.3);
      const ca = max(split.mul(0.7), flour).mul(fade), crack = vec4(mix(pale.mul(flour), vec3(0.004, 0.003, 0.003), split).mul(ca).mul(clear), ca);
      // Blood: a pool with fingers, thrown the way it was going, that dries from the rim.
      const lobe = noise().sample(own.xz.mul(0.13).add(sd.mul(5))).r, edge = r.add(lobe.sub(0.5).mul(1.1)).add(fine.r.sub(0.5).mul(0.45)).add(fine.g.sub(0.5).mul(0.2)), spread = ramp(0, 0.16, t).mul(0.3).add(0.62), pool = ramp(spread, spread.sub(0.24), edge).toVar(), drops = ramp(0.72, 0.8, fine.b).mul(ramp(1.05, 0.6, r)), ba = max(pool, drops).mul(fade).mul(0.8).toVar(), wet = ramp(0.55, 0.75, n.r.mul(0.6).add(fine.r.mul(0.4))).mul(ramp(9, 0, t).mul(0.8).add(0.2)).mul(ramp(spread.sub(0.05), spread.sub(0.3), edge));
      const blood = vec4(mix(vec3(0.02, 0.0012, 0.0012), vec3(0.011, 0.0006, 0.0006), pool).add(E.key.mul(wet).mul(0.045)).mul(ba).mul(clear), ba);
      // Furrow: four hooves that will not stop.
      const lane = abs(p.x).add(fine.r.sub(0.5).mul(0.6)).toVar(), long = ramp(1.05, 0.8, abs(p.y)), dug = ramp(0.55, 0.15, lane).mul(long), lip = ramp(0.35, 0.6, lane).mul(ramp(0.95, 0.65, lane)).mul(long).mul(0.5), fa = max(dug.mul(0.85), lip).mul(fade), furrow = vec4(mix(pale.mul(1.2), vec3(0.006, 0.005, 0.004), dug).mul(fa).mul(clear), fa);
      // The warning: a hard rim where it ends, and a front that reaches the rim as the blow lands.
      const wide = max(float(0.07), positionWorld.distance(cameraPosition).mul(0.0045)), d = r.mul(f.x), rim = ramp(wide.mul(1.6), wide.mul(0.5), d.sub(f.x).abs()), front = ramp(wide.mul(1.3), wide.mul(0.4), d.sub(f.x.mul(u)).abs()).mul(step(d, f.x)), inside = ramp(f.x.add(0.05), f.x.sub(0.05), d), last = ramp(0.7, 1, u), warn = mix(vec3(1, 0.42, 0.16), vec3(1.3, 0.09, 0.03), last.mul(0.75)), tell = vec4(warn.mul(rim.mul(1.3).add(front).add(inside.mul(last).mul(0.07))).mul(clear), inside.mul(0.45));
      return select(f.z.lessThan(0.5), crack, select(f.z.lessThan(1.5), blood, select(f.z.lessThan(2.5), furrow, tell)));
    })();
    return m;
  }
}

/** The dark that lies close under each hoof and under the bulk of him, whatever light there is, so that all that weight is seen to stand on the stone. */
export class Tread {
  mesh: Mesh; private at = Array.from({ length: 5 }, () => new Vector4(0, -900, 0, 0));
  constructor() {
    const m = glaze(), own = varying(vec2(0)), k = varying(float(0)), A = uniformArray(this.at as never, 'vec4') as unknown as { element(i: unknown): ReturnType<typeof vec4> }; m.polygonOffset = true; m.polygonOffsetFactor = -12; m.polygonOffsetUnits = -12;
    m.vertexNode = Fn(() => { const q = positionGeometry.xy.mul(2).toVar(), a = A.element(instanceIndex).toVar(), r = select(instanceIndex.equal(4), float(3.1), float(1.25)); own.assign(q); k.assign(a.w); const p = modelWorldMatrix.mul(vec4(a.x.add(q.x.mul(r)), a.y.add(0.07), a.z.add(q.y.mul(r)), 1)).xyz; return cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(p.add(cameraPosition.sub(p).mul(0.02)), 1))); })();
    m.colorNode = Fn(() => { const a = ramp(1, 0.1, own.length()).pow(1.6).mul(k).toVar(); return vec4(vec3(0.004, 0.003, 0.003).mul(a), a); })();
    const g = strip(); g.instanceCount = 5; this.mesh = drawn(g, m, 6);
  }
  /** `i`: which hoof, 4 for the body. */
  set(i: number, x: number, y: number, z: number, k: number) { this.at[i].set(x, y, z, k); }
}
/** On the slide he is behind the lens. What is before it is his shadow: horns first, laid down the slabs and over Dante, longer as he gathers himself. In the fight's own frame. */
export class Shadow {
  mesh: Mesh; private at = uniform(new Vector4()); /** The floor under it: height, and how it slopes to +X and +Z; and where that is so. */ private a = uniform(new Vector3()); private b = uniform(new Vector2()); private k = uniform(0); private T = uniform(0);
  constructor(E: Env) {
    const m = glaze(), own = varying(vec2(0)); m.polygonOffset = true; m.polygonOffsetFactor = -14; m.polygonOffsetUnits = -14;
    m.vertexNode = Fn(() => { const q = positionGeometry.xy, L = this.at.w, W = float(9), c = this.at.z.cos(), s = this.at.z.sin(), l = q.y.add(0.5).mul(L), x = this.at.x.add(q.x.mul(W).mul(c)).sub(l.mul(s)), z = this.at.y.sub(q.x.mul(W).mul(s)).sub(l.mul(c)); own.assign(vec2(q.x.mul(W), l)); const p = modelWorldMatrix.mul(vec4(x, this.a.x.add(x.sub(this.b.x).mul(this.a.y)).add(z.sub(this.b.y).mul(this.a.z)).add(0.12), z, 1)).xyz; /* Slabs ride and are chipped: it is brought a little towards the eye, so that it lies on all of them. */ return cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(p.add(cameraPosition.sub(p).mul(0.045)), 1))); })();
    m.colorNode = Fn(() => {
      const L = this.at.w, x = own.x.add(this.T.mul(7).sin().mul(0.12)).toVar(), y = own.y.div(L).toVar(), ax = x.abs().toVar(), soft = float(0.35), blob = (cx: number, cy: number, rx: number, ry: number) => { const d = vec2(ax.sub(cx).div(rx), y.sub(cy).div(ry)).length(); return ramp(1.12, 0.86, d); };
      // Shoulders, head, and two horns that open and come together.
      const body = max(blob(0, 0.16, 2.4, 0.3), blob(0, 0.52, 0.95, 0.16)), up = ramp(0.5, 0.98, y), mid = float(0.75).add(up.mul(up.oneMinus()).mul(5.6)).add(up.mul(0.35)), thick = up.oneMinus().mul(0.42).add(0.05), horn = ramp(thick.add(soft.mul(0.3)), thick.mul(0.7), ax.sub(mid).abs()).mul(ramp(0.5, 0.56, y)).mul(ramp(0.99, 0.95, y));
      const a = max(body, horn).mul(this.k).mul(ramp(0, 0.12, y)); void E; return vec4(vec3(0.002, 0.001, 0.001).mul(a), a);
    })();
    this.mesh = drawn(strip(6, 90), m, 7); this.mesh.visible = false;
  }
  plane(x: number, z: number, y: number, sx: number, sz: number) { this.a.value.set(y, sx, sz); this.b.value.set(x, z); }
  set(x: number, z: number, yaw: number, long: number, k: number, t: number) { this.at.value.set(x, z, yaw, long); this.k.value = k; this.T.value = t; this.mesh.visible = k > 0.01; }
}

/** What the mountain lets fall on the way: blocks of the court's own stone, split and not rounded, that drop turning, break where they land, and are gone. One draw. */
export class Rocks {
  readonly mesh: Mesh; private p = Array.from({ length: 4 }, () => ({ t: -1, secs: 1, at: new Vector3(), s: 0 })); private at = Array.from({ length: 4 }, () => new Vector4(0, -900, 0, 0)); private spin = Array.from({ length: 4 }, (_, i) => new Vector4(i, 0, 0, 0)); private n = 0;
  constructor() {
    const M = new Mason(77); rock(M, 9, 2, new Vector3(), new Vector3(1.05, 0.72, 0.86), RUBBLE); M.end(0.4);
    const A = uniformArray(this.at as never, 'vec4') as any, B = uniformArray(this.spin as never, 'vec4') as any, ax = (T.vec3 as any)(0.6, 0.3, 0.74).normalize();
    this.mesh = put(M.geometry({ iA: { size: 1, data: [0, 1, 2, 3] } }), stone(() => { const n = (T.attribute as any)('iA', 'float'), i = n.toInt(), q = A.element(i), a = B.element(i).x, pos = (T.attribute as any)('position', 'vec3'), f = (v: any) => turn(v, ax, a); return { pos: q.xyz.add(f(pos.mul(q.w))), X: f((T.vec3 as any)(1, 0, 0)), Y: f((T.vec3 as any)(0, 1, 0)), P: pos.mul(1.3), seed: n.mul(0.23).add(0.1), crack: (T.float as any)(0.25), dirt: (T.float as any)(0.35) }; }, { name: 'rocks', grain: 1.6 }));
    this.mesh.frustumCulled = false; this.mesh.name = 'asterion-rocks'; this.update(0);
  }
  /** It is on `at` in `secs`. */
  drop(at: { x: number; y: number; z: number }, secs: number) { const r = this.p[this.n = (this.n + 1) % 4]; r.t = 0; r.secs = secs; r.at.set(at.x, at.y, at.z); r.s = 1.15 + (this.n % 3) * 0.2; }
  update(dt: number) { let any = false; this.p.forEach((r, i) => { if (r.t >= 0) { r.t += dt; if (r.t > r.secs) r.t = -1; } const on = r.t >= 0, l = r.secs - r.t; any ||= on; this.at[i].set(r.at.x, on ? r.at.y + 0.6 + 9 * l + 11 * l * l : -900, r.at.z, on ? r.s : 0.001); this.spin[i].x = r.t * 5 + i; }); this.mesh.visible = any; }
}
