import { DynamicDrawUsage, InstancedBufferAttribute, type Mesh } from 'three/webgpu';
import { attribute, cameraPosition, float, Fn, max, mix, normalize, positionGeometry, select, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { V3 } from '../../sim/types.ts';
import { camRight, camUp, drawn, Env, glaze, noise, ramp, strip } from '../fx/env.ts';
import type { Edge } from './path.ts';

const SLOTS = 20, OPEN = 6;
const buffer = (n: number) => { const a = new InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(DynamicDrawUsage); return a; };
/** The glint before a blow. A catch of light on the steel and no painted sign: white and upright, or red and slanted with the whole blade glowing. Told apart by shape as well as colour,
 *  on a breath of dark so that it reads against snow as well as against night, and never smaller than a set share of the view. */
export class Tells {
  mesh: Mesh; private at = buffer(SLOTS); private form = buffer(SLOTS); private to = buffer(SLOTS); private mid = buffer(SLOTS); private n = 0; private env: Env; private geo = strip(12);
  /** `solid`: hidden by what stands before it, for light that is on the blade and is not a warning. */
  constructor(env: Env, solid = false) { this.env = env; const g = this.geo; g.setAttribute('tMid', this.mid); g.setAttribute('tAt', this.at); g.setAttribute('tForm', this.form); g.setAttribute('tTo', this.to); const m = this.material(); m.depthTest = solid; this.mesh = drawn(g, m, solid ? 23 : 30); this.mesh.visible = false; }
  begin() { this.n = 0; }
  /** `k`: 0 to 1, how bright. `closing`: 1 far from the moment, 0 at it. */
  star(x: number, y: number, z: number, k: number, closing: number, red: boolean, size: number) { if (this.n >= SLOTS || k <= 0.01) return; const i = this.n++; this.at.setXYZW(i, x, y, z, red ? 1 : 0); this.form.setXYZW(i, k, closing, size, i * 0.37); this.to.setXYZW(i, 0, 0, 0, 0); }
  /** Light along the edge itself, bent as the blade is bent. `mid`: the middle of the blade. `hue`: what the blade carries, lit from the hand as far as `along`. */
  gleam(e: Edge, mid: V3, k: number, along: number, red: boolean, hue?: readonly number[]) { if (this.n >= SLOTS || k <= 0.01) return; const i = this.n++; this.at.setXYZW(i, e[0], e[1], e[2], hue ? 4 : red ? 3 : 2); this.form.setXYZW(i, k, along, hue ? 0.13 : 0.2, hue ? hue[2] : i * 0.37); this.to.setXYZW(i, e[3], e[4], e[5], hue ? hue[0] : 0); this.mid.setXYZW(i, mid.x, mid.y, mid.z, hue ? hue[1] : 0); }
  end() { const n = this.n; this.mesh.visible = n > 0; this.geo.instanceCount = Math.max(1, n); if (n) this.at.needsUpdate = this.form.needsUpdate = this.to.needsUpdate = this.mid.needsUpdate = true; }
  private material() {
    const E = this.env, m = glaze(), at = attribute<'vec4'>('tAt', 'vec4'), form = attribute<'vec4'>('tForm', 'vec4'), to = attribute<'vec4'>('tTo', 'vec4'), mid = attribute<'vec4'>('tMid', 'vec4'), own = varying(vec3(to.w, mid.w, form.w)), kind = varying(at.w), f = varying(form);
    m.positionNode = Fn(() => {
      const q = positionGeometry.xy, d = cameraPosition.distance(at.xyz), size = max(form.z, d.mul(form.z).mul(0.085)), board = at.xyz.add(camRight().mul(q.x).add(camUp().mul(q.y)).mul(size));
      const t = q.x.mul(1.12).add(0.5).toVar(), t2 = t.mul(t).mul(2), axis = at.xyz.mul(t.mul(4).sub(3)).add(mid.xyz.mul(t.mul(-8).add(4))).add(to.xyz.mul(t.mul(4).sub(1))), place = at.xyz.mul(t2.sub(t.mul(3)).add(1)).add(mid.xyz.mul(t.mul(4).sub(t2.mul(2)))).add(to.xyz.mul(t2.sub(t))), side = normalize(axis.cross(cameraPosition.sub(at.xyz)).add(vec3(0.0001, 0, 0))), blade = place.add(side.mul(q.y.mul(max(form.z, d.mul(0.018)))));
      return select(at.w.lessThan(1.5), board, blade);
    })();
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2).toVar(), r = p.length().toVar(), k = f.x.toVar(), red = kind.greaterThan(0.5), hue = select(red, vec3(3.2, 0.16, 0.05), vec3(1.7, 1.85, 2.1)), end = ramp(1, 0.55, r);
      // Two axes: upright for white, slanted for red. Arms are needles whose length follows k.
      const a = select(red, vec2(p.x.add(p.y), p.x.sub(p.y)).mul(0.7071), p).abs().toVar(), arm = (x: typeof a.x, y: typeof a.x, len: number, w: number) => ramp(float(w).mul(k.mul(0.92).add(0.08)), 0, y.add(x.mul(x).mul(w * 0.9))).mul(ramp(k.mul(len).add(0.02), 0, x));
      const long = select(red, arm(a.x, a.y, 0.95, 0.13), arm(a.x, a.y, 0.6, 0.03).mul(0.3)), short = select(red, arm(a.y, a.x, 0.95, 0.13), arm(a.y, a.x, 0.42, 0.03).mul(0.2)) /* a white one is steel in the sun, a point of light and hardly a ray: a star there looks painted */, core = select(red, ramp(0.26, 0, r).pow(2), ramp(0.1, 0, r).pow(2).add(ramp(0.4, 0, r).pow(3).mul(0.12))); /* the warning of a white one is the light that runs up his edge; a ball at the end of it was a lamp */
      const light = long.add(short).add(core.mul(1.5)).mul(k).mul(end).toVar(), dark = ramp(0.95, 0.1, r).mul(k).mul(select(red, 0.3, 0.22)), star = vec4(mix(hue, vec3(select(red, 3, 2.2)), core.mul(0.6).add(long.mul(short))).mul(light), max(dark, light.min(1).mul(0.85)));
      const y = p.y.abs(), taper = ramp(0, 0.08, uv().x).mul(ramp(1, 0.94, uv().x)), burn = noise().sample(vec2(uv().x.mul(0.5).add(f.w), E.clock.mul(-0.5))).r, near = ramp(0.22, 0, uv().x.sub(f.y).abs());
      const hotline = ramp(0.2, 0, y).mul(taper), heat = ramp(1, 0, y).pow(2).mul(taper).mul(burn.mul(0.8).add(0.35)), pass = hotline.mul(near).mul(2.4), line = select(kind.greaterThan(2.5), hotline.mul(0.9).add(heat.mul(0.55)), pass).mul(k), blade = vec4(select(kind.greaterThan(2.5), vec3(3, 0.2, 0.05), vec3(1.7, 1.85, 2.1)).mul(line), line.min(1).mul(0.6));
      const lit = ramp(f.y.add(0.02), f.y.sub(0.1), uv().x).mul(taper), glow = hotline.mul(0.35).add(ramp(1, 0, y).pow(2).mul(burn.mul(0.9).add(0.2)).mul(0.5)).add(near.mul(hotline).mul(ramp(1, 0.9, f.y)).mul(1.4)).mul(lit).mul(k), charged = vec4(own.mul(glow), glow.min(1).mul(0.3));
      return select(kind.lessThan(1.5), star, select(kind.greaterThan(3.5), charged, blade)).mul(E.clear().mul(0.6).add(0.4));
    })();
    return m;
  }
}
/** A body with no poise left burns off what held it together: threads of light climb behind it, for as long as it can be finished, failing as the chance does. */
export class Openings {
  mesh: Mesh; private at = buffer(OPEN); private form = buffer(OPEN); private n = 0; private env: Env; private geo = strip();
  constructor(env: Env) { this.env = env; const g = this.geo; g.setAttribute('oAt', this.at); g.setAttribute('oForm', this.form); this.mesh = drawn(g, this.material(), 17); this.mesh.visible = false; }
  begin() { this.n = 0; }
  /** `k`: brightness. `left`: share of the time that remains. */
  open(p: V3, tall: number, k: number, left: number) { if (this.n >= OPEN) return; const i = this.n++; this.at.setXYZW(i, p.x, p.y, p.z, tall); this.form.setXYZW(i, k, left, i * 0.29, 0); }
  end() { this.mesh.visible = this.n > 0; this.geo.instanceCount = Math.max(1, this.n); if (this.n) this.at.needsUpdate = this.form.needsUpdate = true; }
  private material() {
    const E = this.env, m = glaze(), at = attribute<'vec4'>('oAt', 'vec4'), form = attribute<'vec4'>('oForm', 'vec4'), f = varying(form);
    m.positionNode = Fn(() => { const q = positionGeometry.xy, foot = at.xyz, away = normalize(foot.sub(cameraPosition).mul(vec3(1, 0, 1)).add(vec3(0.0001, 0, 0))); return foot.add(away.mul(at.w.mul(0.22))).add(camRight().mul(q.x.mul(at.w).mul(0.95))).add(vec3(0, q.y.add(0.46).mul(at.w).mul(1.3), 0)); })();
    m.colorNode = Fn(() => {
      // Heat leaving the body: threads that climb and tear, brightest low and close, gone above the head. It never closes into a shape.
      const x = uv().x.sub(0.5).mul(2).toVar(), y = uv().y.toVar(), t = E.clock, warp = noise().sample(vec2(x.mul(0.12).add(f.z), y.mul(0.2).sub(t.mul(0.21)))).r.sub(0.5).mul(0.7), wx = x.add(warp.mul(y.add(0.2))), thread = noise().sample(vec2(wx.mul(0.42).add(f.z.mul(3)), y.mul(0.13).sub(t.mul(0.34)))).toVar();
      const girth = ramp(0.8, 0.05, x.abs().add(y.mul(0.35))).pow(1.4), rise = ramp(0, 0.16, y).mul(ramp(1, 0.25, y)), fine = ramp(0.5, 0.95, thread.b).mul(0.9).add(ramp(0.5, 0.9, thread.r).mul(0.4)), light = girth.mul(rise).mul(fine).mul(f.x).mul(E.clear()).toVar();
      return vec4(mix(vec3(1.7, 0.42, 0.1), vec3(2, 1.25, 0.6), light).mul(light).mul(0.95), light.mul(0.25));
    })();
    return m;
  }
}
