import { InstancedBufferAttribute, Vector3, type Mesh } from 'three/webgpu';
import { attribute, cameraPosition, float, Fn, max, mix, mod, normalize, positionGeometry, positionWorld, select, step, uniform, uv, varying, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import type { Sim } from '../../sim/sim.ts';
import type { Wind } from '../../sim/types.ts';
import { rng } from '../../sim/math.ts';
import { camRight, camUp, drawn, Env, glaze, noise, ramp, strip } from './env.ts';

const LX = 46, LY = 26, FX = 30, FY = 18, FLAKES = 2200, GRIT = 460, SOULS = 90, FAR_SOULS = 150;
/** Falling matter, and the winds of the level made visible.
 *  Wind is drawn from the sim's own schedule. Dust starts to run a second early, souls fly only while the gust can carry you, and all of it thins in the last half second. */
export class Weather {
  meshes: Mesh[] = []; private drift = uniform(new Vector3()); private blow = uniform(new Vector3()); private env: Env;
  constructor(env: Env, sim: Sim) {
    this.env = env; const kind = env.mood.weather, winds = sim.level.winds.filter(w => !w.id) /* what has a name is drawn by its level */, rand = rng(4177);
    if (kind === 'ash' || kind === 'snow') this.meshes.push(this.flakes(kind === 'snow', rand));
    if (winds.length) this.meshes.push(this.stream(winds, GRIT, false, rand));
    if (winds.length || kind === 'storm') this.meshes.push(this.stream(winds, winds.length ? SOULS : 0, true, rand, kind === 'storm' ? FAR_SOULS : 0));
  }
  update(sim: Sim, dt: number) {
    let x = 0, y = 0, z = 0; const p = sim.player.p;
    for (const w of sim.level.winds) if (sim.blowing(w) && Math.abs(p.x - w.zone.c.x) <= w.zone.h.x && Math.abs(p.y - w.zone.c.y) <= w.zone.h.y && Math.abs(p.z - w.zone.c.z) <= w.zone.h.z) { x += w.dir.x * w.strength; y += w.dir.y * w.strength; z += w.dir.z * w.strength; }
    const b = this.blow.value, k = 1 - Math.exp(-dt * 3), snow = this.env.mood.weather === 'snow';
    b.x += (x * 0.9 + 0.5 - b.x) * k; b.y += (y * 0.9 - (snow ? 1.1 : 0.55) - b.y) * k; b.z += (z * 0.9 + 0.25 - b.z) * k;
    // Wrapped so the shader never loses precision on a long visit.
    const d = this.drift.value; d.x = (d.x + b.x * dt) % FX; d.y = (d.y + b.y * dt) % FY; d.z = (d.z + b.z * dt) % FX;
  }
  /** Ash or snow in a box that travels with the eye. */
  private flakes(snow: boolean, rand: () => number) {
    const E = this.env, g = strip(), m = glaze(); g.instanceCount = FLAKES; g.setAttribute('wSeed', new InstancedBufferAttribute(Float32Array.from({ length: FLAKES * 4 }, rand), 4));
    const seed = attribute('wSeed', 'vec4'), s = varying(seed), box = vec3(FX, FY, FX), ember = step(snow ? 2 : 0.9, seed.w), hot = varying(ember);
    m.positionNode = Fn(() => {
      const sway = vec3(E.clock.mul(seed.w.add(0.4)).add(seed.x.mul(40)).sin(), E.clock.mul(0.7).add(seed.y.mul(30)).sin().mul(0.4), E.clock.mul(seed.z.add(0.3)).add(seed.y.mul(40)).cos()).mul(snow ? 0.35 : 0.6);
      const rise = vec3(0, E.clock.mul(1.1).mul(ember), 0), eye = cameraPosition, at = mod(seed.xyz.mul(box).add(this.drift).add(sway).add(rise).sub(eye).add(box.mul(0.5)), box).sub(box.mul(0.5)).add(eye).toVar();
      // Flakes smear along the wind they are in.
      const size = seed.w.pow(3).mul(0.03).add(snow ? 0.02 : 0.013).mul(select(ember.greaterThan(0.5), 0.75, 1)).max(cameraPosition.distance(at).mul(0.0026)), smear = this.blow.mul(0.014), turn = E.clock.mul(seed.x.sub(0.5).mul(5)).add(seed.z.mul(6)), q = positionGeometry.xy;
      return at.add(camRight().mul(q.x.mul(turn.cos()).sub(q.y.mul(turn.sin()))).add(camUp().mul(q.x.mul(turn.sin()).add(q.y.mul(turn.cos())).mul(snow ? 1 : 0.6))).mul(size)).add(smear.mul(q.x));
    })();
    m.colorNode = Fn(() => {
      const r = uv().sub(0.5).length().mul(2), d = positionWorld.distance(cameraPosition), edge = ramp(FX * 0.5, FX * 0.3, d).mul(ramp(0.4, 1.6, d)), shape = ramp(1, 0.45, r.add(s.x.mul(0.3))), a = shape.mul(edge).mul(snow ? 0.9 : 0.65);
      const pale = snow ? mix(E.key, vec3(1), 0.5).mul(0.8) : mix(E.ambient, E.key, s.z.mul(0.5)).mul(0.9).add(0.02), glow = E.accent.mul(E.clock.mul(s.y.mul(5).add(2)).add(s.x.mul(20)).sin().mul(0.4).add(1)).mul(2.2);
      return mix(vec4(pale.mul(a), a), vec4(glow.mul(shape).mul(edge), 0), hot);
    })();
    return drawn(g, m, 12);
  }
  /** Ribbons laid along the wind. `soul` gives them bodies. `far` adds a distant wheel of souls that belongs to the sky, not to any gust. */
  private stream(winds: Wind[], near: number, soul: boolean, rand: () => number, far = 0) {
    const n = near + far, E = this.env, g = strip(soul ? 12 : 1, soul ? 2 : 1), m = glaze(), seeds = new Float32Array(n * 4), mid = new Float32Array(n * 4), half = new Float32Array(n * 4), dir = new Float32Array(n * 4); g.instanceCount = n;
    const vol = winds.map(w => Math.sqrt(Math.min(w.zone.h.x * 2, LX) * Math.min(w.zone.h.y * 2, LY) * Math.min(w.zone.h.z * 2, LX))), total = vol.reduce((a, b) => a + b, 0); let wi = 0, spent = vol[0] ?? 0;
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 4; c++) seeds[i * 4 + c] = rand(); if (i >= near) { half[i * 4] = -1; continue; }
      while (wi < winds.length - 1 && (i + 0.5) / near * total > spent) spent += vol[++wi];
      const w = winds[wi], z = w.zone; mid.set([z.c.x, z.c.y, z.c.z, w.phase], i * 4); half.set([z.h.x, z.h.y, z.h.z, w.period], i * 4); dir.set([w.dir.x * w.strength, w.dir.y * w.strength, w.dir.z * w.strength, w.on], i * 4);
    }
    for (const [k, a] of [['sSeed', seeds], ['sMid', mid], ['sHalf', half], ['sDir', dir]] as const) g.setAttribute(k, new InstancedBufferAttribute(a, 4));
    const seed = attribute('sSeed', 'vec4'), zoneMid = attribute('sMid', 'vec4'), zoneHalf = attribute('sHalf', 'vec4'), wind = attribute('sDir', 'vec4'), local = zoneHalf.x.greaterThan(0);
    const force = max(wind.xyz.length(), 0.01), speed = force.mul(1.5).clamp(11, 38), along = wind.xyz.div(force);
    const beat = mod(E.beat.add(zoneMid.w), max(zoneHalf.w, 0.01)), steady = step(zoneHalf.w, wind.w), blowing = step(beat, wind.w).mul(ramp(0, 0.18, beat)).mul(ramp(wind.w.add(0.15), wind.w.sub(0.6), beat).mul(0.75).add(0.25)), omen = ramp(zoneHalf.w.sub(1), zoneHalf.w, beat).mul(soul ? 0 : 0.3).mul(step(wind.w, beat));
    const gate = varying(select(local, max(steady, blowing.add(omen)), float(1))), vSeed = varying(seed), vLocal = varying(select(local, float(1), float(0))), vEdge = varyingProperty('float', soul ? 'vSoulEdge' : 'vGritEdge');
    m.positionNode = Fn(() => {
      const q = positionGeometry.xy, box = vec3(zoneHalf.x.mul(2).min(LX), zoneHalf.y.mul(2).min(LY), zoneHalf.z.mul(2).min(LX)), slack = max(zoneHalf.xyz.sub(box.mul(0.5)), vec3(0)), heart = cameraPosition.clamp(zoneMid.xyz.sub(slack), zoneMid.xyz.add(slack));
      const pace = seed.w.mul(0.4).add(0.8), rel = mod(seed.xyz.mul(box).add(along.mul(speed).mul(pace).mul(E.sim)).sub(heart).add(box.mul(0.5)), box).sub(box.mul(0.5)).toVar(), here = heart.add(rel);
      vEdge.assign(select(local, ramp(0.5, 0.4, rel.div(max(box, vec3(0.01))).dot(along).abs()), float(1)));
      // The far wheel: a slow helix, all turning one way, "hither, thither, downward, upward".
      const orbit = seed.x.mul(130).add(60), spin = seed.y.mul(6.2832).add(E.clock.mul(float(9).div(orbit))), wheel = cameraPosition.mul(vec3(0.94, 0.9, 0.94)).add(vec3(spin.cos().mul(orbit), seed.z.pow(1.5).mul(100).add(E.clock.mul(0.25).add(seed.w.mul(30)).sin().mul(7)).sub(12), spin.sin().mul(orbit)));
      const at = select(local, here, wheel), way = select(local, along, vec3(spin.sin().negate(), E.clock.mul(0.25).add(seed.w.mul(30)).cos().mul(0.25), spin.cos())).toVar();
      const long = soul ? select(local, seed.w.mul(1.2).add(2.4), seed.w.mul(5).add(6)) : force.mul(0.05).add(seed.w.mul(0.7)).add(0.35), wide = soul ? long.mul(0.34) : max(seed.w.mul(0.022).add(0.016), cameraPosition.distance(at).mul(0.0024)); // never thinner than a pixel, or it breaks into dots
      const side = normalize(way.cross(cameraPosition.sub(at)).add(vec3(0.0001, 0.0001, 0))), wave = soul ? q.x.mul(4).sub(E.clock.mul(5)).add(seed.x.mul(30)).sin().mul(long).mul(0.055).mul(float(0.7).sub(q.x)) : float(0);
      return at.add(way.mul(q.x.mul(long))).add(side.mul(q.y.mul(wide).add(wave))).add(vec3(0, wave.mul(0.6), 0));
    })();
    m.colorNode = Fn(() => {
      const x = uv().x.toVar(), y = uv().y.sub(0.5).mul(2).toVar(), d = positionWorld.distance(cameraPosition), lens = ramp(0.8, 3, d), clear = mix(ramp(230, 50, d).mul(0.5), E.clear(), vLocal), pale = mix(E.ambient, E.key, 0.45).add(0.06);
      if (!soul) { const a = ramp(1, 0, y.abs()).mul(ramp(0, 0.8, x)).mul(ramp(1, 0.8, x)).mul(gate).mul(vEdge).mul(lens).mul(clear).mul(vSeed.z.mul(0.3).add(0.05)); return vec4(pale.mul(a), a.mul(0.5)); }
      // One of the "spirits, whirled along": head bowed into the wind, one arm thrown ahead, the body a shroud that frays to nothing.
      const n = noise().sample(vec2(x.mul(0.5).add(E.clock.mul(0.2)).add(vSeed.x.mul(9)), y.mul(0.14).add(vSeed.y.mul(5)))).toVar(), away = float(0.8).sub(x).clamp(0, 1).toVar();
      const lean = select(vSeed.z.greaterThan(0.5), float(1), float(-1)), v = y.mul(lean).sub(away.mul(7).sub(0.6).sin().mul(0.13)).sub(n.g.sub(0.5).mul(away).mul(1.1)).toVar();
      const wide = ramp(0.875, 0.79, x).mul(0.4).sub(ramp(0.77, 0.6, x).mul(0.2)).add(ramp(0.62, 0.42, x).mul(0.17)).add(away.mul(0.15)), rag = n.r.sub(0.3).mul(ramp(0.05, 0.8, away)).mul(0.85);
      const body = ramp(-0.08, 0.2, wide.sub(v.abs()).sub(rag)).mul(ramp(0, 0.45, x)), skull = ramp(1.2, 0.5, vec2(x.sub(0.872).div(0.036), v.add(0.1).div(0.17)).length());
      // Hair, or a hood, dragged back along the neck.
      const hair = ramp(0.16, 0, v.add(0.16).add(float(0.87).sub(x).mul(1.1)).add(n.g.sub(0.5).mul(0.25)).abs()).mul(ramp(0.66, 0.84, x)).mul(ramp(0.885, 0.86, x));
      const limb = (from: number, to: number, y0: number, k: number, bend: number) => { const s = x.sub(from).div(to - from).clamp(0, 1); return ramp(mix(float(0.15), float(0.05), s), 0, v.sub(float(y0).add(s.mul(k)).add(s.mul(s).mul(bend))).abs()).mul(ramp(from - 0.02, from + 0.03, x)).mul(ramp(to, to - 0.04, x)); };
      const arms = max(limb(0.78, 0.985, 0.2, 0.55, -0.75), limb(0.56, 0.8, 0.66, -0.7, 0.3).mul(0.7));
      // Lit from one side, with the folds cut in dark.
      const folds = ramp(0.35, 0.85, noise().sample(vec2(x.mul(0.1).add(vSeed.x), v.mul(0.42).add(vSeed.y))).b).mul(0.7).add(0.22).mul(v.mul(-0.7).add(0.75).clamp(0.2, 1.2));
      const a = max(max(max(skull.mul(0.8), hair.mul(0.8)), arms.mul(0.75)), body.mul(mix(float(0.9), float(0.4), away))).mul(gate).mul(vEdge).mul(ramp(2, 7, d)).mul(clear).mul(vSeed.w.mul(0.45).add(0.4)).toVar();
      return vec4(pale.mul(folds.mul(skull.mul(-0.55).add(1))).mul(1.6).mul(a), a.mul(0.8));
    })();
    return drawn(g, m, soul ? 14 : 13);
  }
}
