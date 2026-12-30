import { DataTexture, DynamicDrawUsage, FloatType, InstancedBufferAttribute, NearestFilter, RedFormat, type Mesh } from 'three/webgpu';
import { abs, atan, attribute, cameraPosition, float, Fn, max, mix, normalize, positionGeometry, positionLocal, positionWorld, select, step, texture, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { FLAGS, N } from '../../../sim/guardians/nimrod/plan.ts';
import { drawn, glaze, noise, ramp, strip, type Env } from '../../fx/env.ts';

const buffer = (n: number) => { const a = new InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(DynamicDrawUsage); return a; };
export const MARK = { disc: 0, lane: 1, fan: 2, stone: 3, scar: 4 } as const;
const SLOTS = 28;
/** Where the next blow will fall, burnt into the ground beforehand, in the manner of `fx/rings.ts`: a dark place, a hard rim where the danger ends, and a front that reaches the rim as the blow lands. Told apart by shape: a closing disc for a fist or a shaft, a band with running arrows for the arm, a wedge for the fire, a cracking stone on the ramp. Laid in his own frame; nothing is drawn where the court has gone. */
export class Marks {
  mesh: Mesh; private at = buffer(SLOTS); private form = buffer(SLOTS); private more = buffer(SLOTS); private n = 0; private flags: DataTexture; private E: Env; private geo = strip();
  constructor(E: Env) {
    this.E = E; this.flags = new DataTexture(new Float32Array(N.court.cols * N.court.rows).fill(1), N.court.cols, N.court.rows, RedFormat, FloatType); this.flags.magFilter = this.flags.minFilter = NearestFilter; this.flags.needsUpdate = true;
    const g = this.geo; g.setAttribute('kAt', this.at); g.setAttribute('kForm', this.form); g.setAttribute('kMore', this.more); this.mesh = drawn(g, this.material(), 6); this.mesh.visible = false;
  }
  /** Which flags are still there. */
  court(gone: (id: string) => boolean) { const d = this.flags.image.data as Float32Array; let any = false; for (let i = 0; i < FLAGS.length; i++) { const k = gone(FLAGS[i].id) ? 0 : 1; if (d[i] !== k) { d[i] = k; any = true; } } if (any) this.flags.needsUpdate = true; }
  begin() { this.n = 0; }
  /** `u`: 0 to 1 as the blow comes. `hx`, `hz`: half its size, before the turn `yaw`. `way`: which way a band runs, -1 or 1; for a scar, its seed. */
  put(kind: number, x: number, y: number, z: number, yaw: number, hx: number, hz: number, u: number, k = 1, way = 1) { if (this.n >= SLOTS || k <= 0.01) return; const i = this.n++; this.at.setXYZW(i, x, y, z, yaw); this.form.setXYZW(i, hx, hz, u < 0 ? 0 : u > 1 ? 1 : u, kind); this.more.setXYZW(i, k, way, i * 0.31, 0); }
  end() { const n = this.n; this.mesh.visible = n > 0; this.geo.instanceCount = Math.max(1, n); if (n) this.at.needsUpdate = this.form.needsUpdate = this.more.needsUpdate = true; }
  dispose() { this.flags.dispose(); }
  private material() {
    const E = this.E, m = glaze(), at = attribute<'vec4'>('kAt', 'vec4'), form = attribute<'vec4'>('kForm', 'vec4'), more = attribute<'vec4'>('kMore', 'vec4'), f = varying(form), o = varying(more), high = varying(at.y), own = varying(vec3(0)); m.polygonOffset = true; m.polygonOffsetFactor = -12; m.polygonOffsetUnits = -12;
    m.positionNode = Fn(() => { const q = positionGeometry.xy.mul(2.3), x = q.x.mul(form.x), z = q.y.mul(form.y), c = at.w.cos(), s = at.w.sin(), p = vec3(at.x.add(x.mul(c)).add(z.mul(s)), at.y.add(0.09), at.z.sub(x.mul(s)).add(z.mul(c))); own.assign(p); return p; })();
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2.3).toVar(), metres = p.mul(f.xy).toVar(), kind = f.w.toVar(), u = f.z.toVar(), n = noise().sample(own.xz.mul(0.085).add(o.z)).toVar(), clear = E.clear().toVar(), hot = mix(E.accent, vec3(1, 0.62, 0.3), 0.16), last = ramp(0.72, 1, u).toVar();
      // The light has to outlast the dust and the dark, and to be no thinner than the eye can hold.
      const wide = max(float(0.07), positionWorld.distance(cameraPosition).mul(0.0045)).toVar(), line = (d: Node<'float'>, w = 1) => ramp(wide.mul(w), wide.mul(w * 0.3), d.abs()), veins = ramp(0.74, 0.98, n.b).toVar(), warn = mix(hot, vec3(1.3, 0.09, 0.03), last.mul(0.75)).toVar();
      const R = f.x, r = metres.length().toVar(), inD = ramp(R.add(0.05), R.sub(0.05), r).toVar(), front = u.mul(R), fill = ramp(front.add(0.05), front.sub(0.25), r).mul(inD), ring = line(r.sub(R), 1.7).mul(1.5).add(line(r.sub(front), 1.3).mul(inD).mul(1.1)).add(fill.mul(veins.mul(0.5).add(0.03))).add(ramp(1.1, 0, front.sub(r)).mul(fill).mul(0.1)).add(ramp(0.8, 0, r.sub(R).abs()).mul(0.1));
      const disc = vec4(warn.mul(ring.add(inD.mul(last).mul(0.08))), inD.mul(0.6));
      // Band: the arrows run the way the arm will, and run faster as it comes.
      const ax = p.abs(), inB = step(ax.x, 1).mul(ramp(1.02, 0.98, ax.y)).toVar(), go = metres.x.mul(o.y), chevron = fract(go.sub(metres.y.abs().mul(0.55)).mul(0.16).sub(u.mul(u).mul(5))).toVar(), arrows = ramp(0.1, 0.16, chevron).mul(ramp(0.44, 0.38, chevron)).mul(ramp(0.96, 0.7, ax.y)), rim = line(ax.y.sub(1).mul(f.y), 2.6);
      const band = vec4(warn.mul(rim.mul(1.8).add(arrows.mul(u.mul(0.2).add(0.1)).mul(n.r.mul(0.7).add(0.55))).add(veins.mul(0.2).mul(u))).mul(inB.max(rim.mul(step(ax.x, 1)))), inB.mul(0.62));
      // Wedge: its point is at the middle of one side; `o.y` is the half angle.
      const w = vec2(metres.x, metres.y.add(f.y)).toVar(), ang = atan(w.x, w.y).toVar(), far = w.length().toVar(), inW = ramp(o.y.mul(1.04), o.y.mul(0.96), ang.abs()).mul(step(far, f.y.mul(2))).mul(step(0.5, far)).toVar(), sides = line(ang.abs().sub(o.y).mul(far), 2.6).mul(step(far, f.y.mul(2))).mul(step(0, w.y)), tongue = noise().sample(vec2(ang.mul(1.4), far.mul(0.035).sub(E.clock.mul(0.9)))).r, reach = ramp(u.mul(f.y.mul(2)).add(0.5), u.mul(f.y.mul(2)).sub(2), far);
      const wedge = vec4(warn.mul(sides.mul(2.4).add(inW.mul(reach).mul(tongue.mul(tongue).mul(1.2).add(veins.mul(0.4))))), inW.mul(0.62));
      // Stone: a slab about to be struck from beneath. It cracks from the wall side out.
      const inS = ramp(1.01, 0.97, max(ax.x, ax.y)).toVar(), border = line(max(ax.x.sub(1).mul(f.x), ax.y.sub(1).mul(f.y)), 2.4), crack = ramp(0.05, 0.012, n.r.sub(0.5).abs()).add(ramp(0.04, 0.01, n.g.sub(0.52).abs()).mul(0.7)), come = ramp(u.mul(2.4).sub(1).add(0.1), u.mul(2.4).sub(1.25), p.y);
      const stone = vec4(warn.mul(border.mul(2.8).add(inS.mul(come).mul(crack.mul(2.6).add(0.3))).add(inS.mul(last).mul(0.4))), inS.mul(0.66));
      // Scar: what the blow leaves. Heat in the cracks, dying from the rim in.
      const spokes = noise().sample(vec2(atan(p.y, p.x).mul(1.7).add(o.y), r.div(R).mul(0.16).add(o.y))).toVar(), split = ramp(0.72, 0.95, spokes.b).add(crack.mul(0.7)).mul(ramp(1, 0.2, r.div(R).add(n.r.sub(0.5).mul(0.7)))), hoop = line(r.sub(R.mul(u.mul(3).min(1).sqrt())), 5).mul(ramp(0.4, 0, u)), burn = ramp(0.98, 0.1, r.div(R).add(n.g.sub(0.5).mul(0.6))).mul(ramp(1, 0.5, u));
      const cool = u.oneMinus().pow(2.4), scar = vec4(hot.mul(split.mul(cool).mul(1.5)).add(vec3(1, 0.8, 0.6).mul(hoop).mul(0.9)), burn.mul(0.75));
      const out = select(kind.lessThan(0.5), disc, select(kind.lessThan(1.5), band, select(kind.lessThan(2.5), wedge, select(kind.lessThan(3.5), stone, scar))));
      const cell = vec2(own.x.sub(N.court.x0).div(N.court.w * N.court.cols), own.z.sub(N.court.z0).div(N.court.d * N.court.rows)), court = step(abs(cell.x.sub(0.5)), 0.5).mul(step(abs(cell.y.sub(0.5)), 0.5)), there = select(high.greaterThan(1), float(1), mix(step(0.99, cell.y), texture(this.flags, cell).r, court));
      return out.mul(o.x).mul(there).mul(clear.mul(0.4).add(0.6));
    })();
    void normalize; void positionLocal; return m;
  }
}
const fract = (x: Node<'float'>) => x.sub(x.floor());

const JETS = 14;
/** Fire under pressure, along a line: what comes out of him where he is opened. In world coordinates. */
export class Jets {
  mesh: Mesh; private at = buffer(JETS); private to = buffer(JETS); private form = buffer(JETS); private n = 0; private E: Env; private geo = strip(20, 1);
  constructor(E: Env) { this.E = E; const g = this.geo; g.setAttribute('jAt', this.at); g.setAttribute('jTo', this.to); g.setAttribute('jForm', this.form); this.mesh = drawn(g, this.material(), 19); this.mesh.visible = false; }
  begin() { this.n = 0; }
  /** From a place, along a vector as long as the flame, `wide` metres at the end. `k` 0 to 1. `flat`: it strikes the ground at that height and runs on along it. */
  put(x: number, y: number, z: number, dx: number, dy: number, dz: number, wide: number, k: number, flat = -1e3) { if (this.n >= JETS || k <= 0.01) return; const i = this.n++; this.at.setXYZW(i, x, y, z, wide); this.to.setXYZW(i, dx, dy, dz, flat); this.form.setXYZW(i, k, i * 0.37, Math.hypot(dx, dy, dz), 0); }
  end() { const n = this.n; this.mesh.visible = n > 0; this.geo.instanceCount = Math.max(1, n); if (n) this.at.needsUpdate = this.to.needsUpdate = this.form.needsUpdate = true; }
  private material() {
    const E = this.E, m = glaze(), at = attribute<'vec4'>('jAt', 'vec4'), to = attribute<'vec4'>('jTo', 'vec4'), form = attribute<'vec4'>('jForm', 'vec4'), f = varying(form), wide = varying(at.w);
    m.positionNode = Fn(() => {
      const q = positionGeometry.xy, u = q.x.add(0.5).toVar(), p = at.xyz.add(to.xyz.mul(u)).toVar(), run = to.w.greaterThan(-900), t = E.clock; 
      // One that strikes the ground bends to it early, and lifts again where it is spent.
      const down = ramp(0, 0.34, u); p.y.assign(select(run, mix(at.y, to.w.add(u.mul(1.3)).add(0.9), down), p.y)); const wag = noise().sample(vec2(u.mul(0.22).sub(t.mul(0.8)).add(form.y), form.y)).r.sub(0.5);
      const side = normalize(to.xyz.cross(cameraPosition.sub(p)).add(vec3(0.0001, 0, 0))), girth = at.w.mul(u.pow(0.7).mul(0.85).add(0.15)); return p.add(side.mul(q.y.mul(girth).mul(1.5).add(wag.mul(girth).mul(u)))).add(vec3(0, wag.mul(u).mul(girth).mul(0.4), 0));
    })();
    m.colorNode = Fn(() => {
      const x = uv().x.toVar(), y = uv().y.sub(0.5).mul(2).toVar(), t = E.clock, L = f.z.mul(0.03).clamp(0.05, 1), n = noise().sample(vec2(x.mul(L).sub(t.mul(1.35)).add(f.y), y.mul(0.13).add(f.y.mul(3)))).toVar(), s = noise().sample(vec2(x.mul(L).mul(2.3).sub(t.mul(2.4)), y.mul(0.31).add(f.y.mul(5)))).toVar();
      const reach = f.x.mul(1.12), body = y.abs().mul(x.mul(0.45).add(0.85)).oneMinus().add(n.r.sub(0.55).mul(x.mul(1.7).add(0.35))).sub(s.g.sub(0.3).max(0).mul(x.mul(2.1).add(0.3))).add(s.b.sub(0.5).mul(x).mul(0.7)).sub(ramp(reach.sub(0.4), reach, x).mul(1.1)).toVar(), h = ramp(0.06, 0.95, body).mul(x.mul(0.62).oneMinus()).toVar(), lens = ramp(1.5, 6, positionWorld.distance(cameraPosition)), clear = E.clear();
      const fire = vec3(ramp(0.02, 0.5, h).mul(2.9), ramp(0.16, 0.95, h).pow(1.6).mul(1.7), ramp(0.5, 1.1, h).pow(2.4).mul(0.9)), soot = ramp(0.0, 0.35, body).mul(ramp(0.3, 0.95, x)).mul(0.55), k = lens.mul(clear).mul(f.x.min(1)); void wide;
      return vec4(fire.mul(k), ramp(0, 0.3, h).mul(0.55).max(soot).mul(lens).mul(f.x.min(1)));
    })();
    return m;
  }
}
