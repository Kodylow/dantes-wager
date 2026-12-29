import { DataTexture, FloatType, NearestFilter, RepeatWrapping, RGBAFormat, Vector3, Vector4, type WebGPURenderer } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import { CELL } from '../../sim/elements/ground.ts';
import { noiseTexture } from '../fx/noise.ts';
import { tsl, type N } from '../post/nodes.ts';
import { readQuality } from '../post/quality.ts';
import { ramp, Step, Twin } from './gpu.ts';
const { abs, exp, floor, Fn, fract, int, length, Loop, max, min, mix, select, texture, uniform, uniformArray, uv, vec2, vec4 } = tsl;

/** Metres across the patch of world that remembers. It travels with the player, wrapping, so nothing is ever copied. */
export const SPAN = 64;
const STAMPS = 24, GRID = SPAN / CELL, SIZE = () => ({ low: 512, medium: 768, high: 1024 })[readQuality()];
/** Something that marks the ground this frame. Everything beyond x, z and r may be left out. */
export interface Stamp { x: number; z: number; r: number; /** Length over width, along yaw. */ long?: number; yaw?: number; /** 0 to 1: how far snow is pressed down. */ press?: number; heat?: number; wet?: number; frost?: number; /** Push on a water surface, in metres; negative is down. */ ripple?: number; /** Scorch, or cracks in ice. */ mark?: number }

/**
 * What the ground remembers around the player: wet, snow, frost and heat in one picture; ripples, flame and scorch in another. They act on
 * each other: heat melts snow to water, cold turns water to frost, water puts out heat, snow slumps, wind and snowfall fill old tracks.
 */
class Field {
  private surf!: Twin; private liq!: Twin; private steps!: Step[]; private n = 0; readonly grid: DataTexture; private cells = new Float32Array(GRID * GRID * 4); private keys = new Float64Array(GRID * GRID).fill(NaN); private scan = 0;
  private u = { at: uniform(new Vector3()), was: uniform(new Vector3()), dt: uniform(1 / 60), fresh: uniform(1), rest: uniform(new Vector4()), cold: uniform(0), snowing: uniform(0), rain: uniform(0), time: uniform(0), count: uniform(0, 'int') };
  private a = Array.from({ length: STAMPS }, () => new Vector4()); private b = Array.from({ length: STAMPS }, () => new Vector4()); private c = Array.from({ length: STAMPS }, () => new Vector4()); private queue: Stamp[] = []; private slow: Stamp[] = []; /** Where the square stood, and the time gone by, since each step last ran. */ private from = [new Vector3(), new Vector3()]; private owed = 0; private turn = false; private beds = Array.from({ length: 4 }, () => new Vector4(0, 0, -1, -1)); private bedNode = uniformArray(this.beds, 'vec4') as N;
  /** The state of ground nothing has touched. Snow lies only in its beds. */
  rest(w: N): N { const r = this.u.rest, k = this.beds.map((_, i) => { const b = this.bedNode.element(i), d = abs(w.sub(b.xy)); return select(d.x.lessThan(b.z).and(d.y.lessThan(b.w)), 1, 0); }).reduce((x: N, y: N) => max(x, y)); return vec4(r.x, r.y.mul(k), r.z, 0); }
  gridNode: N;
  constructor() {
    this.grid = new DataTexture(this.cells, GRID, GRID, RGBAFormat, FloatType); this.grid.magFilter = this.grid.minFilter = NearestFilter; this.grid.wrapS = this.grid.wrapT = RepeatWrapping; this.gridNode = texture(this.grid); this.make();
  }
  private make() {
    const n = this.n = SIZE(), { u } = this, A = uniformArray(this.a, 'vec4'), B = uniformArray(this.b, 'vec4'), C = uniformArray(this.c, 'vec4'); this.surf = new Twin(n, n, true); this.liq = new Twin(n, n, true);
    const world = () => { const p = uv().mul(SPAN), c = u.at.xz; return p.sub(c).add(SPAN / 2).mod(SPAN).sub(SPAN / 2).add(c); };
    const born = (w: N) => { const d = abs(w.sub(u.was.xz)); return max(d.x, d.y).greaterThan(SPAN / 2 - 0.05).or(u.fresh.greaterThan(0.5)); };
    const px = 1 / n, around = (t: N) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => t.sample(uv().add(vec2(x * px, y * px))));
    /** Runs `fn` with how strongly each mark covers this spot: 1 inside, falling to 0 at its edge. */
    const stamped = (w: N, fn: (d: N, b: N, c: N) => void) => Loop({ start: int(0), end: u.count, type: 'int', condition: '<' }, ({ i }: N) => { const a = A.element(i), b = B.element(i), o = w.sub(a.xy).toVar(), q = vec2(o.x.mul(b.y).sub(o.y.mul(b.x)), o.x.mul(b.x).add(o.y.mul(b.y)).div(a.w)); fn(length(q).div(max(a.z, 0.001)).toVar(), b, C.element(i)); });
    const surf = Fn(() => {
      const w = world().toVar(), s = this.surf.node.sample(uv()).toVar(), near = around(this.surf.node), mean = near.reduce((x: N, y: N) => x.add(y)).div(4).toVar(), fire = this.burning(w).x.toVar();
      const rest = this.rest(w).toVar(), wet = s.x.toVar(), snow = s.y.toVar(), frost = s.z.toVar(), heat = s.w.toVar(), dt = u.dt;
      heat.assign(mix(heat, mean.w, 0.22)); heat.mulAssign(exp(dt.mul(-0.35))); heat.assign(max(heat, fire.mul(1.2)));
      // Snow slumps where it stands too steep, and new snow fills the hollows.
      const slope = mean.y.sub(snow); snow.addAssign(slope.sub(slope.clamp(-0.045, 0.045)).mul(0.6)); snow.addAssign(u.snowing.mul(dt).mul(rest.y.sub(snow).clamp(-1, 1)).mul(texture(noiseTexture(), w.mul(0.21)).r.add(0.4)));
      const melt = min(snow.max(0), heat.sub(0.12).max(0).mul(dt).mul(0.9)).toVar(); snow.subAssign(melt); wet.addAssign(melt.mul(1.4)); wet.addAssign(u.rain.mul(dt).mul(0.25));
      wet.assign(mix(wet, mean.x, 0.04)); wet.subAssign(heat.mul(dt).mul(0.45).add(dt.mul(0.012).mul(wet.sub(u.rest.x).max(0))).min(wet)); heat.subAssign(wet.mul(dt).mul(0.25).min(heat.max(0)));
      const freeze = u.cold.sub(heat.mul(3)).mul(wet.mul(0.5).add(0.1)).mul(dt).mul(0.4); frost.addAssign(freeze); frost.subAssign(heat.max(0).mul(dt).mul(1.2)); wet.subAssign(freeze.max(0).min(wet));
      stamped(w, (d, b, c) => {
        const soft = texture(noiseTexture(), w.mul(0.9)).g.sub(0.5).mul(0.28), k = ramp(1, 0.72, d.add(soft.mul(ramp(0.3, 0.8, d)))).toVar(), wide = ramp(1, 0.2, d).toVar(), rim = ramp(0.8, 1.05, d).mul(ramp(1.65, 1.15, d));
        snow.assign(mix(snow, min(snow, b.z.oneMinus()), k.mul(b.z.greaterThan(0).select(1, 0)))); snow.addAssign(rim.mul(b.z).mul(snow.min(1)).mul(0.05));
        heat.addAssign(b.w.mul(wide)); wet.addAssign(c.x.mul(wide)); frost.addAssign(c.y.mul(ramp(1, 0.55, d.add(soft.mul(2)))));
      });
      const out = vec4(wet.clamp(0, 1), snow.clamp(0, 1.6), frost.clamp(0, 1), heat.clamp(-1, 2)); return select(born(w), rest, out);
    })();
    const liq = Fn(() => {
      const w = world().toVar(), s = this.liq.node.sample(uv()).toVar(), mean = around(this.liq.node).reduce((x: N, y: N) => x.add(y)).div(4), h = s.x.toVar(), v = s.y.toVar(), mark = s.w.toVar(), fire = this.burning(w).toVar();
      v.addAssign(mean.x.sub(h).mul(0.62)); v.mulAssign(0.986); h.addAssign(v); h.mulAssign(0.9985); mark.assign(max(mark, fire.y));
      stamped(w, (d, _b, c) => { h.addAssign(c.z.mul(ramp(1, 0, d))); mark.addAssign(c.w.mul(ramp(1, 0.5, d))); });
      return select(born(w), vec4(0, 0, fire.xy), vec4(h.clamp(-0.6, 0.6), v.clamp(-0.4, 0.4), fire.x, mark.clamp(0, 1)));
    })();
    this.steps = [new Step('ground', surf), new Step('liquid', liq)];
  }
  /** Flame now, and scorch, from the rules' own fire times, smoothed between cells and frayed so that a front creeps rather than ticks. */
  private burning(w: N): N {
    const n = texture(noiseTexture(), w.mul(0.17)), f = texture(noiseTexture(), w.mul(0.63).add(vec2(0, this.u.time.mul(0.05)))).g, p = w.div(CELL).sub(0.5).add(vec2(n.r.sub(0.5), n.g.sub(0.5)).mul(1.1)).toVar(), i = floor(p), k = fract(p), at = (x: number, y: number) => this.gridNode.sample(i.add(vec2(x + 0.5, y + 0.5)).div(GRID));
    const a = at(0, 0), b = at(1, 0), c = at(0, 1), d = at(1, 1), age = mix(mix(a.y, b.y, k.x), mix(c.y, d.y, k.x), k.y).add(f.sub(0.5).mul(0.9)).toVar(), fuel = mix(mix(a.z, b.z, k.x), mix(c.z, d.z, k.x), k.y), lasts = max(a.w, 0.5);
    return vec2(ramp(0, 0.7, age).mul(ramp(lasts, lasts.mul(0.45), age)), ramp(0.2, 2, age)).mul(ramp(0.4, 0.7, fuel));
  }
  /** Marks the ground next time it is stepped. */
  stamp(s: Stamp) { this.queue.push(s); }
  /** `rest`: wet, snow, frost and heat of ground nothing has touched. `cold` 0 to 1, `snowing` and `rain` per second. */
  reset(o: { wet?: number; snow?: number; frost?: number; cold?: number; snowing?: number; rain?: number; /** Where snow lies: x, z and half sizes. Everywhere if left out. */ beds?: [number, number, number, number][] }) {
    this.beds.forEach((b, i) => { const q = o.beds ? o.beds[i] : i ? undefined : [0, 0, 1e6, 1e6]; if (q) b.set(q[0], q[1], q[2], q[3]); else b.set(0, 0, -1, -1); });
    if (this.n !== SIZE()) { this.surf.dispose(); this.liq.dispose(); for (const s of this.steps) s.dispose(); this.make(); SURF.value = this.surf.texture; LIQ.value = this.liq.texture; }
    this.u.rest.value.set(o.wet ?? 0, o.snow ?? 0, o.frost ?? 0, 0); this.u.cold.value = o.cold ?? 0; this.u.snowing.value = o.snowing ?? 0; this.u.rain.value = o.rain ?? 0; this.u.fresh.value = 1; this.keys.fill(NaN); this.queue.length = this.slow.length = 0; this.scan = 0; this.owed = 0; this.turn = false;
  }
  private survey(sim: Sim, all: boolean) {
    const P = sim.player.p, cx = Math.floor(P.x / CELL), cz = Math.floor(P.z / CELL), G = GRID, C = this.cells, now = sim.ground.now, busy = sim.ground.patches.length > 0; const count = all ? G * G : 900;
    const cell = (i: number, k: number, look: boolean) => {
      const wx = cx + ((i - cx + G / 2) % G + G) % G - G / 2, wz = cz + ((k - cz + G / 2) % G + G) % G - G / 2, o = (k * G + i) * 4, key = wx * 65536 + wz, x = (wx + 0.5) * CELL, z = (wz + 0.5) * CELL;
      if (look || this.keys[k * G + i] !== key) { this.keys[k * G + i] = key; C[o] = sim.world.ground(x, z, P.y + 2.2, 0.05)?.y ?? P.y - 60; }
      C[o + 1] = -9; C[o + 2] = 0; if (busy) for (const q of sim.ground.patches) { const j = q.index(x, z); if (j < 0) continue; C[o + 2] = 1; C[o + 3] = q.burns; C[o + 1] = Math.max(-3, Math.min(200, q.age(j, now) ?? -3)); C[o] = q.y; }
    };
    // Heights are read a strip at a time; fire is read whole, since it moves.
    if (busy || all) for (let k = 0; k < G; k++) for (let i = 0; i < G; i++) cell(i, k, false);
    for (let q = 0; q < count; q++) { const j = (this.scan + q) % (G * G); cell(j % G, Math.floor(j / G), true); } this.scan = (this.scan + count) % (G * G); this.grid.needsUpdate = true;
  }
  step(r: WebGPURenderer, sim: Sim, dt: number) {
    const u = this.u, P = sim.player.p, first = u.fresh.value > 0.5; u.at.value.set(P.x, P.y, P.z); this.survey(sim, first); u.time.value = (u.time.value + dt) % 1000;
    // Ripples run every frame. Snow, wet and heat change slowly: every other frame does for them, and that is the dearer half of the work.
    this.slow.push(...this.queue); this.owed += dt; this.go(r, 1, this.liq, this.queue, dt); if (first || (this.turn = !this.turn)) { this.go(r, 0, this.surf, this.slow, this.owed); this.owed = 0; }
    u.fresh.value = 0; SURF.value = this.surf.texture; LIQ.value = this.liq.texture;
  }
  private go(r: WebGPURenderer, k: 0 | 1, t: Twin, marks: Stamp[], dt: number) {
    const u = this.u, n = Math.min(STAMPS, marks.length); for (let i = 0; i < n; i++) { const s = marks[i], y = s.yaw ?? 0; this.a[i].set(s.x, s.z, s.r, s.long ?? 1); this.b[i].set(Math.sin(y), Math.cos(y), s.press ?? 0, s.heat ?? 0); this.c[i].set(s.wet ?? 0, s.frost ?? 0, s.ripple ?? 0, s.mark ?? 0); }
    marks.splice(0, n); u.count.value = n; u.dt.value = Math.min(dt, 1 / 30); u.was.value.copy(this.from[k]); this.steps[k].into(r, t); this.from[k].copy(u.at.value);
  }
  get nodes() { return { surf: this.surf, liq: this.liq, u: this.u }; }
}
export const field = new Field();
const SURF: N = texture(field.nodes.surf.texture), LIQ: N = texture(field.nodes.liq.texture);
const inside = (p: N) => { const d = abs(p.sub(field.nodes.u.at.xz)); return ramp(SPAN / 2 - 0.5, SPAN / 2 - 4, max(d.x, d.y)); };
/** Wet, snow, frost, heat at a world place (vec2 x, z). Beyond the remembered square, the level's resting state. Safe in vertex and fragment. */
export const surfaceAt = (p: N): N => mix(field.rest(p), SURF.sample(p.div(SPAN)).level(0), inside(p));
/** Water height in metres, its speed, flame 0 to 1, scorch 0 to 1. */
export const liquidAt = (p: N): N => LIQ.sample(p.div(SPAN)).level(0).mul(inside(p));
/** Height of the ground, seconds since it caught fire, whether it can burn, and how long it burns: by half-metre cell. */
export const cellAt = (p: N): N => field.gridNode.sample(p.div(SPAN)).level(0);
export const texel = () => SPAN / SIZE();
