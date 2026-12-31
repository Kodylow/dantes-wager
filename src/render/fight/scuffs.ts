import { InstanceRing } from './instances.ts';
import { DynamicDrawUsage, InstancedInterleavedBuffer, InterleavedBufferAttribute, type Mesh } from 'three/webgpu';
import { attribute, exp, float, Fn, mix, positionGeometry, positionWorld, select, step, texture, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { V3 } from '../../sim/types.ts';
import { shatterTexture } from '../fx/shatter.ts';
import { drawn, Env, glaze, noise, ramp, strip } from '../fx/env.ts';

/** scrape: parallel scores, long along `t`. crack: a struck star. stain: where a shade came apart, coals in it at first. wave: dust running outward. score: what an edge cut, glowing at first. turf: earth torn open, wet and dark, the leaves pushed off it. */
export const MARK = { scrape: 0, crack: 1, stain: 2, wave: 3, score: 4, turf: 5 } as const;
const CAP = 220, STRIDE = 16;
/** What the fight leaves on stone, floor or wall. One pooled draw; the oldest mark goes first. */
export class Scuffs {
  mesh: Mesh; private data = new Float32Array(CAP * STRIDE); private buf = new InstancedInterleavedBuffer(this.data, STRIDE, 1); private ring: InstanceRing; private seed = 0; private until = 0; private env: Env;
  constructor(env: Env) {
    this.env = env; for (let i = 0; i < CAP; i++) this.data[i * STRIDE + 3] = -1e4; this.buf.setUsage(DynamicDrawUsage); const g = strip(); this.ring = new InstanceRing(g, CAP);
    ['mAt', 'mAlong', 'mUp', 'mForm'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.buf, 4, i * 4))); this.mesh = drawn(g, this.material(), 7); this.mesh.visible = false;
  }
  /** `t`: along the mark. `n`: out of the surface. `long`, `wide`: whole size in metres. */
  put(kind: number, p: V3, tx: number, ty: number, tz: number, nx: number, ny: number, nz: number, long: number, wide: number, life: number, a = 1) {
    const d = this.data, i = this.ring.take() * STRIDE, now = this.env.clock.value; this.seed = (this.seed + 1) % CAP; d.set([p.x, p.y, p.z, now, tx, ty, tz, long, nx, ny, nz, wide, kind, life, a, (this.seed * 0.377) % 1], i); this.until = Math.max(this.until, now + life); this.buf.needsUpdate = true;
  }
  update() { this.mesh.visible = this.env.clock.value < this.until; if (!this.mesh.visible) this.ring.clear(); }
  private material() {
    const E = this.env, m = glaze(), at = attribute<'vec4'>('mAt', 'vec4'), t = attribute<'vec4'>('mAlong', 'vec4'), n = attribute<'vec4'>('mUp', 'vec4'), form = attribute<'vec4'>('mForm', 'vec4'), f = varying(form), age = E.clock.sub(at.w), u = varying(age.div(form.y)), secs = varying(age), size = varying(vec2(t.w, n.w));
    m.polygonOffset = true; m.polygonOffsetFactor = -5; m.polygonOffsetUnits = -5;
    m.positionNode = Fn(() => { const q = positionGeometry.xy, b = n.xyz.cross(t.xyz); return at.xyz.add(n.xyz.mul(0.03)).add(t.xyz.mul(q.x.mul(t.w)).add(b.mul(q.y.mul(n.w))).mul(step(0, age)).mul(step(age, form.y))); })();
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2).toVar(), r = p.length().toVar(), w = p.mul(size), s = f.w.toVar(), clear = E.clear(), stay = ramp(1, 0.55, u).mul(f.z), pale = mix(E.ambient, E.key, 0.45).mul(0.3).add(0.012), ink = vec3(0.012, 0.01, 0.011);
      const big = noise().sample(w.mul(0.14).add(s.mul(7))).toVar(), score = noise().sample(vec2(w.x.mul(0.05).add(s.mul(5)), w.y.mul(0.95).add(s))).toVar();
      const line = ramp(0.6, 0.78, score.r).mul(ramp(1, 0.35, p.x.abs())).mul(ramp(1, 0.5, p.y.abs())), dust = ramp(0.55, 0.75, score.g).mul(ramp(1, 0.2, r)).mul(0.35), scrape = vec4(mix(ink, pale, 0.12).mul(line.mul(0.7)).add(pale.mul(dust).mul(0.45)), line.mul(0.7).add(dust.mul(0.3)));
      // The slabs come apart: widest where it was struck, fewer and finer outward, until only a hair of the longest is left.
      const hurt = ramp(1, 0.1, r.add(big.r.sub(0.5).mul(0.45))).toVar(), G = texture(shatterTexture(), w.div(2.6).add(s.mul(3))).toVar(), wide = ramp(hurt.mul(0.17).add(0.001), hurt.mul(0.04), G.x.add(ramp(0.3, 0.05, hurt))), split = ramp(hurt.sub(0.5).max(0).mul(0.5).add(0.001), 0, G.y.add(ramp(0.65, 0.5, hurt))), cut = wide.max(split.mul(0.8)), powder = ramp(0.3, 0.95, hurt).mul(ramp(0.35, 0.7, big.g)).mul(0.16), crack = vec4(pale.mul(powder).mul(cut.oneMinus()), max2(cut.mul(0.86), powder.mul(0.5)));
      const blot = ramp(0.1, 0.55, r.oneMinus().add(big.r.sub(0.5).mul(1.1))), coal = ramp(0.8, 1, big.b).mul(blot).mul(ramp(1.8, 0.1, secs)), stain = vec4(ink.mul(blot).add(vec3(1.3, 0.34, 0.07).mul(coal)), blot.mul(0.62));
      const run = u.oneMinus().pow(3).oneMinus(), front = r.sub(run.mul(0.92)).toVar(), roll = ramp(-0.42, 0, front).mul(ramp(0.06, 0, front)).mul(big.r.mul(0.9).add(0.25)).mul(u.oneMinus().pow(1.5)), wave = vec4(pale.mul(1.15).mul(roll), roll.mul(0.75)).mul(f.z);
      /* Its raggedness is read from where it lies, so that one piece runs on into the next: the edge skips, digs in and wanders. */ const lay = positionWorld.x.add(positionWorld.z).mul(0.71).add(positionWorld.y), dig = noise().sample(vec2(lay.mul(0.9), lay.mul(0.13))).toVar(), fine = noise().sample(vec2(lay.mul(3.7), p.y.mul(0.05))).g, deep = ramp(0.28, 0.62, dig.r).toVar();
      const lip = p.y.add(dig.g.sub(0.5).mul(0.55)).abs().add(fine.sub(0.5).mul(0.35)), groove = ramp(deep.mul(0.34).add(0.1), deep.mul(0.12), lip).mul(deep.mul(0.75).add(0.25)), /* Stone dust gives back light and has none of its own: under a strong key in a dark place it would glow. */ grit = pale.mul(2.2).mul(float(0.045).div(pale.mul(2.2).dot(vec3(0.3, 0.59, 0.11))).min(1)), chalk = ramp(0.95, 0.4, lip).mul(ramp(0.3, 0.6, score.g)), hot = exp(secs.mul(deep.mul(-4).add(-5))).mul(deep.mul(0.8).add(0.2)), gash = vec4(ink.mul(groove).add(grit.mul(chalk).mul(groove.oneMinus())).add(vec3(3.2, 1.05, 0.22).mul(groove).mul(hot)), groove.max(chalk.mul(0.75)));
      // Torn earth: read in the world, so that one stroke runs on into the next. Black where it is deep; on the lip, turned soil that catches a little light.
      const near = noise().sample(positionWorld.xz.mul(1.9)).toVar(), nail = noise().sample(positionWorld.xz.mul(6.3)).toVar(), cap = p.x.abs().sub(size.y.div(size.x).oneMinus().max(0)).max(0).mul(size.x.div(size.y)), out = vec2(cap, p.y).length().add(near.r.sub(0.5).mul(0.75)).add(nail.g.sub(0.5).mul(0.45)).toVar(), pit = ramp(0.78, 0.42, out), rim = ramp(0.5, 0.72, out).mul(ramp(1.02, 0.8, out)).mul(ramp(0.35, 0.65, nail.r)), torn = vec4(vec3(0.0035, 0.0026, 0.002).mul(pit).add(pale.mul(vec3(0.34, 0.26, 0.19)).mul(rim).mul(0.5)), pit.mul(nail.b.mul(0.25).add(0.66)).max(rim.mul(0.55)));
      const k = f.x; return select(k.lessThan(0.5), scrape.mul(stay), select(k.lessThan(1.5), crack.mul(stay), select(k.lessThan(2.5), stain.mul(stay).mul(ramp(0, 0.3, secs)), select(k.lessThan(3.5), wave, select(k.lessThan(4.5), gash.mul(stay), torn.mul(stay)))))).mul(clear);
    })();
    return m;
  }
}
const max2 = <A extends { max(b: B): C }, B, C>(a: A, b: B) => a.max(b);
