import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, BoxGeometry, type Mesh } from 'three/webgpu';
import { attribute, Fn, mix, normalGeometry, positionGeometry, positionWorld, select, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { Sim } from '../../sim/sim.ts';
import type { MoverState } from '../../sim/movers.ts';
import type { Solid } from '../../sim/types.ts';
import { T } from '../../sim/tuning.ts';
import { camRight, drawn, Env, glaze, noise, ramp, strip } from './env.ts';

const FOES = 32, GROW = 0.09;
/** Dante's sight: while Sense is held, handholds take a pale grain, foes show through stone as coals, and false ledges lose their colour. */
export class Sense {
  walls: Mesh; foes: Mesh; private on = uniform(0); private pulse = uniform(0); private spots: InstancedBufferAttribute; private env: Env; private marks: Solid[]; private rides: (MoverState | undefined)[]; private place: InstancedBufferAttribute; private half: InstancedBufferAttribute; private coals = strip();
  constructor(env: Env, sim: Sim) {
    this.env = env; const marks = this.marks = sim.level.solids.filter(s => s.climb || s.lie), n = marks.length, room = Math.max(1, n) * 4; this.rides = marks.map(s => sim.movers.find(m => m.solid === s.id));
    const box = new BoxGeometry(1, 1, 1), g = new InstancedBufferGeometry(); g.setIndex(box.index); g.setAttribute('position', box.getAttribute('position')); g.setAttribute('normal', box.getAttribute('normal'));
    this.place = new InstancedBufferAttribute(new Float32Array(room), 4); this.half = new InstancedBufferAttribute(new Float32Array(room), 4); this.place.setUsage(DynamicDrawUsage); this.half.setUsage(DynamicDrawUsage);
    g.setAttribute('wPlace', this.place); g.setAttribute('wHalf', this.half); g.instanceCount = n;
    this.walls = drawn(g, this.wallMaterial(), 8);
    this.spots = new InstancedBufferAttribute(new Float32Array(FOES * 4), 4); this.spots.setUsage(DynamicDrawUsage); const f = this.coals; f.setAttribute('fSpot', this.spots);
    this.foes = drawn(f, this.foeMaterial(), 24); this.walls.visible = this.foes.visible = false;
  }
  update(sim: Sim, held: boolean, dt: number) {
    const on = this.on.value += ((held ? 1 : 0) - this.on.value) * (1 - Math.exp(-dt * (held ? 9 : 5))), show = on > 0.01;
    // Sight travels outward from the player when the button goes down.
    this.pulse.value = held ? Math.min(T.senseR, this.pulse.value + dt * 70) : show ? this.pulse.value : 0;
    this.walls.visible = show && this.marks.length > 0; this.foes.visible = show; if (!show) return;
    for (let k = 0; k < this.marks.length; k++) {
      const s = this.marks[k], c = this.rides[k]?.c ?? s.c, here = sim.world.present(s.id) ? 1 : 0;
      this.place.setXYZW(k, c.x, c.y, c.z, s.yaw); this.half.setXYZW(k, (s.h.x + GROW) * here, (s.h.y + GROW * 0.3) * here, (s.h.z + GROW) * here, s.lie ? 1 : 0);
    }
    this.place.needsUpdate = this.half.needsUpdate = true;
    let i = 0; for (const e of sim.enemies) { if (i >= FOES) break; if (e.state === 'dead' || e.state === 'dormant' || sim.breeds.mad.false(e)) continue; /* A copy of her has no coal in it. */ this.spots.setXYZW(i++, e.p.x, e.p.y, e.p.z, e.spawn.kind === 'umbra' ? 1 : 1.45); }
    this.coals.instanceCount = i; this.foes.visible = i > 0; this.spots.needsUpdate = true;
  }
  /** Lit out to the travelling front, brightest on it. */
  private front() { const d = positionWorld.distance(this.env.eye); return ramp(this.pulse, this.pulse.sub(6), d).mul(ramp(T.senseR, T.senseR * 0.55, d)).mul(this.on); }
  private wallMaterial() {
    const E = this.env, m = glaze(), place = attribute('wPlace', 'vec4'), form = attribute('wHalf', 'vec4'), half = form.xyz, lie = varying(form.w); m.side = 0;
    const local = positionGeometry.mul(2).mul(half), nrm = varying(normalGeometry), l = varying(local), top = varying(half.y.sub(local.y));
    m.positionNode = Fn(() => { const c = place.w.cos(), s = place.w.sin(); return place.xyz.add(vec3(local.x.mul(c).add(local.z.mul(s)), local.y, local.z.mul(c).sub(local.x.mul(s)))); })();
    m.colorNode = Fn(() => {
      const across = select(nrm.x.abs().greaterThan(0.5), l.z, l.x), n = noise().sample(vec2(across.mul(0.23), l.y.mul(0.06).sub(E.clock.mul(0.03)))).toVar(), wall = ramp(0.5, 0.4, nrm.y.abs());
      // Upward-running strokes, and a firmer lip where the climb ends.
      const strokes = ramp(0.5, 0.95, n.b).mul(0.5).mul(n.g.mul(0.7).add(0.3)), lip = ramp(0.28, 0.02, top).mul(0.7);
      const seen = this.front(), hold = vec4(vec3(1, 0.8, 0.52).mul(strokes.add(lip).add(0.03)).mul(wall).mul(seen).mul(0.6), 0);
      // A lie goes cold and thin on every face, its top included, and never keeps still.
      const flat = select(nrm.y.abs().greaterThan(0.5), noise().sample(vec2(l.x.mul(0.12), l.z.mul(0.12).add(E.clock.mul(0.05)))), n), thin = ramp(0.35, 0.75, flat.r), ghost = vec4(vec3(0.35, 0.55, 0.75).mul(thin.mul(0.35).add(ramp(0.7, 0.95, flat.b).mul(0.35))).mul(seen), thin.mul(0.6).mul(seen));
      return mix(hold, ghost, lie);
    })();
    return m;
  }
  private foeMaterial() {
    const E = this.env, m = glaze(), spot = attribute('fSpot', 'vec4'), /* At arm's length he sees them well enough, and the coal would hide them. */ near = varying(ramp(3, 9, spot.xyz.distance(E.eye)).mul(0.8).add(0.2)); m.depthTest = false;
    m.positionNode = Fn(() => spot.xyz.add(camRight().mul(positionGeometry.x.mul(1.5)).add(vec3(0, positionGeometry.y.mul(2.4).add(0.98), 0)).mul(spot.w)))();
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2), n = noise().sample(vec2(uv().x.mul(0.3), uv().y.mul(0.3).sub(E.clock.mul(0.12)))).r, body = p.mul(vec2(1.5, 1)).length().add(n.sub(0.5).mul(0.75)), rim = ramp(0.95, 0.6, body), heart = ramp(0.75, 0.1, body);
      return vec4(vec3(1, 0.22, 0.08).mul(rim.mul(0.12).add(heart.mul(0.34))).mul(this.front()).mul(near), 0);
    })();
    return m;
  }
}
