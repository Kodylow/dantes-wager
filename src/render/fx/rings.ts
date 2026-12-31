import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Sphere, type Mesh } from 'three/webgpu';
import { attribute, cameraPosition, float, Fn, mix, normalize, positionGeometry, positionWorld, select, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { V3 } from '../../sim/types.ts';
import { drawn, Env, glaze, noise, ramp, strip } from './env.ts';

const WARN = 16, BLAST = 8, GRACE = WARN + BLAST, SLOTS = GRACE + 1, BLAST_LIFE = 1.1;
/** Ground marks: warnings that fill as the strike nears, the scar it leaves, and the checkpoint's seal.
 *  Warnings are read straight from sim.strikes, so the fill cannot drift from the blow. */
export class Rings {
  marks: Mesh & { boundingSphere: Sphere }; columns: Mesh & { boundingSphere: Sphere }; private place: InstancedBufferAttribute; private state: InstancedBufferAttribute; private env: Env; private next = 0;
  private born = new Float32Array(BLAST + 1).fill(-1e4); private who: (object | null)[] = Array(WARN).fill(null);
  private flat = new Sphere(); private tall = new Sphere(); private bound = new Sphere();
  constructor(env: Env) {
    this.env = env; this.place = new InstancedBufferAttribute(new Float32Array(SLOTS * 4), 4); this.state = new InstancedBufferAttribute(new Float32Array(SLOTS * 4), 4);
    this.place.setUsage(DynamicDrawUsage); this.state.setUsage(DynamicDrawUsage);
    const flat = new InstancedBufferGeometry(), a = strip(); flat.setIndex(a.index); flat.setAttribute('position', a.getAttribute('position')); flat.setAttribute('uv', a.getAttribute('uv') as BufferAttribute);
    const tall = strip(1, 8); for (const g of [flat, tall]) { g.instanceCount = SLOTS; g.setAttribute('gPlace', this.place); g.setAttribute('gState', this.state); }
    // Keep geometry centres unchanged for transparent sorting. Only the frustum test needs these bounds.
    this.marks = Object.assign(drawn(flat, this.markMaterial(), 6), { boundingSphere: this.flat });
    this.columns = Object.assign(drawn(tall, this.columnMaterial(), 18), { boundingSphere: this.tall }); this.marks.visible = this.columns.visible = false;
  }
  /** Feet can be in the air when a strike is aimed, so put its mark on the ground the blow will reach. */
  private ground(sim: Sim, p: V3) { const g = sim.world.ground(p.x, p.z, p.y + 0.6, 0.1); return g && p.y - g.y < 2.5 ? g.y : p.y; }
  private put(i: number, x: number, y: number, z: number, r: number) { this.place.setXYZW(i, x, y, z, r); this.place.needsUpdate = true; }
  blast(sim: Sim, p: V3, r: number) { const i = this.next; this.next = (i + 1) % BLAST; this.born[i] = this.env.clock.value; this.put(WARN + i, p.x, this.ground(sim, p), p.z, r); }
  grace(p: V3) { this.born[BLAST] = this.env.clock.value; this.put(GRACE, p.x, p.y, p.z, 1.5); }
  // The vertex shader places each quad in world space. Its ground corners
  // extend 1.3 radii on both axes. Columns rotate toward the eye, and the
  // checkpoint column also moves back 1.1 metres behind the player.
  private include(i: number, column: boolean) {
    const p = this.place, b = this.bound, r = p.getW(i);
    b.center.set(p.getX(i), p.getY(i) + 0.05, p.getZ(i));
    b.radius = 1.85 * r; this.flat.union(b);
    if (!column) return;
    const h = i === GRACE ? 3.5 : r * 1.1 + 2;
    b.center.y = p.getY(i) + h; b.radius = Math.hypot(h, i === GRACE ? 1.85 : r * 0.75);
    this.tall.union(b);
  }
  update(sim: Sim, warm = false) {
    this.flat.makeEmpty(); this.tall.makeEmpty();
    this.marks.frustumCulled = this.columns.frustumCulled = !warm;
    let any = false, high = false; const now = this.env.clock.value; if ((sim.perils.now || sim.chases.some(c => c.on)) && now - this.born[BLAST] < 4) this.born[BLAST] = now - 4; // its light goes out when something comes at him
    for (let i = 0; i < WARN; i++) {
      const s = sim.strikes[i]; if (!s) { this.who[i] = null; this.state.setXYZW(i, 0, 0, 0, 0); continue; }
      if (this.who[i] !== s) { this.who[i] = s; this.put(i, s.p.x, this.ground(sim, s.p), s.p.z, s.r); }
      this.state.setXYZW(i, Math.min(1, s.t / s.dur), 1, s.dur, s.what === 'weight' ? 1 : 0); any = true; this.include(i, false);
    }
    for (let i = 0; i < BLAST; i++) { const u = (now - this.born[i]) / BLAST_LIFE, on = u >= 0 && u < 1; this.state.setXYZW(WARN + i, u, on ? 2 : 0, 0, i * 0.37); if (on) { any = high = true; this.include(WARN + i, true); } }
    const seal = now - this.born[BLAST], lit = this.born[BLAST] > -1e3; this.state.setXYZW(GRACE, seal, lit ? 3 : 0, 0, 0); if (lit) { any = true; high ||= seal < 4; this.include(GRACE, seal < 4); }
    this.marks.visible = any; this.columns.visible = high; if (any) this.state.needsUpdate = true;
  }
  private markMaterial() {
    const E = this.env, m = glaze(), place = attribute('gPlace', 'vec4'), state = attribute('gState', 'vec4'), u = varying(state.x), mode = varying(state.y), size = varying(place.w), seed = varying(state.w);
    m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -4;
    // The quad is 1.3 radii wide: the danger edge sits at r = 1 and glow may spill past it.
    m.positionNode = Fn(() => { const q = positionGeometry.xy.mul(place.w).mul(2.6).mul(select(state.y.greaterThan(0.5), 1, 0)); return place.xyz.add(vec3(q.x, 0.05, q.y)); })();
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2.6).toVar(), r = p.length().toVar(), n = noise().sample(p.mul(size).mul(0.09).add(seed)).toVar(), clear = E.clear().toVar(), inside = ramp(1.01, 0.98, r).toVar(), hot = mix(E.accent, vec3(1, 0.7, 0.4), 0.12);
      const px = float(0.045).div(size).toVar(), line = (at: Node<'float'>, w: number) => ramp(px.mul(w), px.mul(w * 0.35), r.sub(at).abs());
      // Warning: a dark burn, a hard rim at the true radius, and a front that reaches the rim exactly as the blow lands.
      const last = ramp(0.82, 1, u), front = u, fill = ramp(front.add(0.01), front.sub(0.03), r).mul(inside), veins = ramp(0.55, 0.95, n.b).mul(fill);
      const glow = line(float(1), 2.2).mul(1.6).add(line(front, 3).mul(inside).mul(1.5)).add(fill.mul(0.12)).add(ramp(0.25, 0, front.sub(r)).mul(fill).mul(0.35)).add(veins.mul(0.7)).add(inside.mul(last).mul(0.3)), shade = inside.mul(0.62).mul(last.mul(-0.6).add(1));
      // Of a body or a stone there is no fire to be seen, only the shadow it throws, which draws together and blackens as it comes.
      const cast = ramp(mix(1.25, 1.02, u), mix(0, 0.35, u), r).mul(mix(0.2, 0.68, u.mul(u)));
      const warn = select(seed.greaterThan(0.5), vec4(0, 0, 0, cast.mul(clear)), vec4(hot.mul(glow).mul(clear), shade.mul(clear)));
      // Blast: white for a blink, then cracks that cool from the outside in.
      const left = u.oneMinus(), wave = ramp(0.16, 0, r.sub(u.mul(6).min(1.25)).abs()).mul(ramp(0.35, 0, u)), crack = ramp(0.6, 0.85, n.b.add(r.mul(-0.12))).mul(ramp(1.12, 0.8, r)), flash = ramp(0.1, 0, u).mul(ramp(1.1, 0.6, r)), char = ramp(1.15, 0.5, r.add(n.r.sub(0.5).mul(0.5))).mul(left.mul(2).min(1)).mul(0.7);
      const blast = vec4(mix(E.accent, vec3(1, 0.9, 0.75), left.pow(4)).mul(flash.mul(2.5).add(wave.mul(1.6)).add(crack.mul(left.pow(1.5)).mul(2))).mul(clear), char.mul(clear));
      // Grace: a pale double seal. Bright when won, then a low coal that marks the way back.
      const wake = ramp(0, 0.35, u), rest = mix(0.1, 1, ramp(3.5, 0.3, u)), ang = p.y.atan(p.x), ticks = ramp(0.75, 0.95, ang.mul(12).cos()).mul(ramp(0.78, 0.82, r)).mul(ramp(0.97, 0.93, r)), grow = wake;
      const seal = vec4(vec3(1, 0.74, 0.42).mul(line(grow, 0.8).add(line(grow.mul(0.75), 0.5)).mul(ramp(0.2, 0.6, n.r).mul(0.8).add(0.2)).add(ticks.mul(0.25).mul(ramp(0.9, 1, wake))).add(ramp(1.25, 0, r).pow(2).mul(0.16))).mul(rest).mul(clear), 0);
      return select(mode.lessThan(1.5), warn, select(mode.lessThan(2.5), blast, seal));
    })();
    return m;
  }
  private columnMaterial() {
    const E = this.env, m = glaze(), place = attribute('gPlace', 'vec4'), state = attribute('gState', 'vec4'), u = varying(state.x), mode = varying(state.y), seed = varying(state.w);
    m.positionNode = Fn(() => {
      const q = positionGeometry.xy, to = cameraPosition.sub(place.xyz), side = normalize(vec3(to.z, 0, to.x.negate())), blast = state.y.lessThan(2.5);
      const wide = select(blast, place.w.mul(1.5), float(1.5)), high = select(blast, place.w.mul(2.2).add(4), float(7)), on = select(state.y.greaterThan(1.5), float(1), float(0));
      return place.xyz.sub(/* behind whoever stands in it, so that he stays the dark shape in the light */ normalize(vec3(to.x, 0, to.z)).mul(select(blast, float(0), float(1.1)))).add(side.mul(q.x.mul(wide)).add(vec3(0, q.y.add(0.5).mul(high), 0)).mul(on));
    })();
    m.colorNode = Fn(() => {
      const x = uv().x.sub(0.5).mul(2).toVar(), y = uv().y.toVar(), clear = E.clear(), n = noise().sample(vec2(x.mul(0.22).add(seed), y.mul(0.35).sub(u.mul(1.6)))).r.toVar();
      // A spear of fire driven up out of the ground: a narrow white core in a ragged sheath.
      const reach = ramp(0, 0.09, u), w = y.oneMinus().pow(0.6).mul(reach).mul(u.mul(-0.75).add(1)), edge = w.sub(x.abs()).add(n.sub(0.5).mul(0.9)), body = ramp(0, 0.4, edge).mul(ramp(1, 0.65, y.add(u.mul(0.5)))).mul(ramp(1, 0.7, x.abs())), core = ramp(0.35, 0.9, edge).mul(ramp(0.4, 0, u)), dim = ramp(0.75, 0.1, u);
      const fire = vec4(mix(E.accent, vec3(1, 0.9, 0.7), core).mul(body.mul(1.3).add(core.mul(1.4))).mul(dim).mul(clear), body.mul(0.35).mul(dim).mul(clear));
      const shaft = ramp(1, 0, x.abs()).pow(2).mul(y.oneMinus().pow(1.5)).mul(n.mul(0.6).add(0.6)).mul(ramp(0, 0.25, u)).mul(ramp(3.8, 0.8, u)), light = vec4(vec3(1, 0.74, 0.42).mul(shaft).mul(0.55).mul(clear), 0);
      return select(mode.lessThan(2.5), fire, light).mul(ramp(0.4, 1.6, positionWorld.distance(cameraPosition)));
    })();
    return m;
  }
}
