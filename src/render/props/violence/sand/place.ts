import { BackSide, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, SphereGeometry, Vector3, type Object3D } from 'three/webgpu';
import type { Sim } from '../../../../sim/sim.ts';
import { FALL as ALL, FIELD, LEES, P, WALLS, Y } from '../../../../levels/violence/places.ts';
import { camRight, drawn, glaze } from '../../../fx/env.ts';
import { chance, ramp } from '../../../elements/gpu.ts';
import { liquidAt, surfaceAt } from '../../../elements/index.ts';
import { sceneDistance } from '../../../elements/screen.ts';
import { readScan } from '../../../skins/scans.ts';
import { tsl, type N } from '../../../post/nodes.ts';
import { card, stand } from '../scan.ts';
import { baked, CALL, CELL, ember, embers, FALL, flake, HIGH, landing, LAYERS, noise, U, walls } from './light.ts';
const { abs, cameraPosition, cameraViewMatrix, dot, exp, float, floor, instanceIndex, max, mix, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, select, texture, uv, varying, vec2, vec3, vec4 } = tsl;

/*
 * The burning sand (Inferno 14-16). Stone and cliffs are CC0 scans from Poly Haven, assembled and lit by tools/places/violence.py from the
 * sim's own boxes. Cold light comes down into the pit from above; everything warm in the picture is fire, and moves.
 */
/** The ground itself. */
function sand(m: MeshStandardNodeMaterial, cold: N, fire: N) {
  const w = positionWorld, p = w.xz.toVar(), eye = w.distance(cameraPosition).toVar(), near = ramp(26, 3, eye), slow = noise(p.mul(0.017)), mid = noise(p.mul(0.071));
  // Ripples such as wind leaves, though there is no wind now: bent, broken, and gone where the sand was trodden or lies in a hollow.
  const bend = mid.r.sub(0.5).mul(5).add(slow.g.mul(16)), wave = p.y.mul(5.2).add(p.x.mul(1.3)).add(bend), calm = ramp(0.2, 0.55, slow.r.mul(0.6).add(mid.g.mul(0.4))), fine = noise(p.mul(0.41)).r.sub(0.5).mul(4), rip = wave.add(fine), rise = rip.cos().mul(calm).mul(ramp(60, 10, eye)).mul(0.5), swell = noise(p.mul(0.031)).rg.sub(0.5).mul(0.55).add(noise(p.mul(0.11)).gr.sub(0.5).mul(0.42));
  const q = readScan('sand', w, vec3(0, 1, 0), slow.b), prints = liquidAt(p).w.toVar(), live = surfaceAt(p).w.max(0);
  const e = 0.12, tread = vec2(liquidAt(p.add(vec2(e, 0))).w.sub(liquidAt(p.sub(vec2(e, 0))).w), liquidAt(p.add(vec2(0, e))).w.sub(liquidAt(p.sub(vec2(0, e))).w)).mul(1.5);
  // The stream where nothing holds it: a red skin of water over the sand, with a torn edge and a wet shore.
  const rag = mid.b.sub(0.5).mul(1.6).add(noise(p.mul(0.23)).r.sub(0.5).mul(1.1)), brook = abs(p.x.sub(P.brook)).add(rag).sub(1.5), run = (z: number, x0: number, x1: number, on: N): N => mix(float(9), max(abs(p.y.sub(z)).sub(1.1), max(float(x0).sub(p.x), p.x.sub(x1))).add(rag.mul(0.6)), on);
  const bank = brook.min(run(WALLS[0], -48, -16, U.run0)).min(run(WALLS[1], -16, 50, U.run1)).toVar(), water = ramp(0.12, -0.12, bank), shore = ramp(1.7, 0, bank);
  const flow = noise(vec2(p.x.mul(0.31), p.y.mul(0.12).add(U.time.mul(0.11)))).rg.sub(0.5).add(noise(vec2(p.x.mul(0.9), p.y.mul(0.4).add(U.time.mul(0.23)))).gr.sub(0.5).mul(0.6));
  const hot = embers(p).toVar(), falls = ramp(float(FIELD.z0 - 1), float(FIELD.z0 + 5), p.y).mul(ramp(float(FIELD.z1 + 1), float(FIELD.z1 - 5), p.y)).mul(landing(p).lessThan(Y.dike - 0.1).or(abs(p.x.sub(P.brook)).lessThan(7.5)).select(1, 0)).mul(U.storm);
  let under: N = float(0); for (const [x, z, a, b] of LEES) under = under.max(ramp(1.15, 0.7, max(abs(p.x.sub(x)).div(a / 2), abs(p.y.sub(z)).div(b / 2)).add(rag.mul(0.12))));
  // Beds of slow coals: where the fire has fallen longest the sand never quite goes out (14.29).
  const bed = ramp(0.66, 0.94, noise(p.mul(0.043)).b.mul(0.6).add(noise(p.mul(0.19).add(U.time.mul(0.003))).r.mul(0.5))), turn = vec2(p.x.mul(0.8).sub(p.y.mul(0.6)), p.x.mul(0.6).add(p.y.mul(0.8))), warp = noise(p.mul(0.27)).rg.sub(0.5), grain = noise(turn.mul(0.37).add(warp.mul(0.6))).g.mul(0.42).add(noise(p.mul(0.83).add(warp.mul(1.1))).r.mul(0.42)).add(noise(turn.mul(2.3)).b.mul(0.36)), breath = noise(p.mul(0.06).add(U.time.mul(0.021))).r;
  const by = ramp(5, 0, abs(p.y.sub(WALLS[0]))).mul(U.wall0).max(ramp(5, 0, abs(p.y.sub(WALLS[1]))).mul(U.wall1));
  const coal = max(falls.mul(ramp(0.32, 0.62, mid.g.mul(0.5).add(slow.r.mul(0.3)).add(breath.mul(0.25))).mul(0.7).add(0.16)), max(under.mul(U.kindle), by)), heat = hot.x.add(bed.mul(breath.mul(0.7).add(0.35)).mul(ramp(0.38, 1.0, grain)).mul(noise(p.mul(6.1)).a.mul(0.9).add(0.45)).mul(0.6)).add(coal.mul(ramp(0.25, 1.05, grain.add(breath.mul(0.4)))).mul(0.92)).add(live.mul(ramp(0.35, 0.9, grain)).mul(0.6)).mul(shore.oneMinus()).toVar();
  // Pale where it lies clean, black where it has melted and set again.
  const char = ramp(0.52, 0.75, bed.mul(0.4).add(mid.r.mul(0.5)).add(grain.mul(0.16))).add(prints.mul(0.35)).add(ramp(0.05, 0.5, heat).mul(0.6)).clamp(0, 1), lum = dot(q.c, vec3(0.3, 0.59, 0.11));
  let base: N = mix(mix(vec3(0.185, 0.112, 0.062), vec3(0.3, 0.195, 0.115), slow.r.mul(1.3).sub(0.2).clamp(0, 1)), vec3(0.045, 0.038, 0.036), char.mul(0.88)).mul(mix(vec3(1), mix(q.c, vec3(lum), 0.6), 0.9)).mul(rise.mul(0.35).add(1)); base = mix(base, vec3(0.05, 0.012, 0.009), shore.mul(0.8)); base = mix(base, vec3(0.035, 0.0025, 0.0015), water);
  let n: N = normalWorldGeometry.sub(vec3(q.g.x, 0, q.g.z).mul(near.mul(0.55).add(0.35))).add(vec3(rip.sin().mul(0.2), 0, rip.sin().mul(0.8)).mul(calm).mul(ramp(60, 10, eye)).mul(shore.oneMinus())).add(vec3(swell.x, 0, swell.y).mul(shore.oneMinus())).add(vec3(tread.x, 0, tread.y)); n = mix(n, vec3(flow.x.mul(0.16), 1, flow.y.mul(0.16)), water).normalize();
  m.colorNode = base; m.normalNode = cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize(); m.roughnessNode = mix(mix(q.r.mul(0.3).add(0.68), float(0.42), char.mul(grain).mul(0.8)), float(0.1), water.max(shore.mul(0.45)));
  // Water gives back the fire that stands beyond it.
  const V = w.sub(cameraPosition).normalize(), R = tsl.reflect(V, n), fres = float(0.03).add(float(0.97).mul(tsl.pow(float(1).sub(dot(n, V.negate()).max(0)), 5))), t0 = float(WALLS[0]).sub(w.z).div(R.z), up = w.y.add(R.y.mul(t0)), mirror = t0.greaterThan(0).select(ramp(Y.sand + 7, Y.sand + 0.5, up.add(flow.x.mul(3))), 0).mul(U.wall0).mul(vec3(0.9, 0.27, 0.05)).add(vec3(0.05, 0.045, 0.05));
  m.emissiveNode = baked(base, cold, fire, w).add(base.mul(vec3(1, 0.36, 0.09)).mul(hot.y.mul(6.5))).add(ember(heat)).add(mirror.mul(fres).mul(water));
}
/** The flakes: "of fire were raining down dilated flakes, as of the snow on Alp without a wind" (14.29-30). Broad, slow, each with the small flame it carries. */
function flakes(): Mesh {
  const G = 32, n = G * G * LAYERS, g = card(n), m = glaze(), i = float(instanceIndex), layer = floor(i.div(G * G)), k = i.mod(G * G), c0 = floor(cameraPosition.xz.div(CELL)), cell = vec2(k.mod(G), floor(k.div(G))).sub(G / 2).add(c0);
  const all = [0, 1, 2].map(l => flake(cell, l)), pick = (f: (a: ReturnType<typeof flake>) => N): N => select(layer.lessThan(0.5), f(all[0]), select(layer.lessThan(1.5), f(all[1]), f(all[2])));
  const at = pick(a => a.next).toVar(), until = pick(a => a.until).toVar(), r = pick(a => a.r).toVar(), floor_ = landing(at).toVar(), h = until.mul(FALL).toVar(), t = U.time, drift = vec2(t.mul(0.7).add(r.mul(60)).sin(), t.mul(0.53).add(r.mul(90)).cos()).mul(ramp(0, 6, h)).mul(0.7);
  const base = vec3(at.x.add(drift.x), floor_.add(h).add(0.05), at.y.add(drift.y)).toVar(), over = at.y.lessThan(-398).and(at.y.greaterThan(-554)).and(at.x.abs().lessThan(74)).and(h.lessThan(HIGH)), d = base.distance(cameraPosition).toVar();
  // Never thinner than a few pixels, so that the far fire is still a fall of fire and does not sparkle.
  const size = r.pow(5).mul(0.6).add(r.mul(0.1)).add(0.13).max(d.mul(0.0044)).mul(select(over, 1, 0)).mul(ramp(HIGH, HIGH - 5, h)), p = positionGeometry, side = vec3(camRight().x, 0, camRight().z).normalize(), tilt = t.mul(r.mul(1.4).add(0.7)).add(r.mul(80)).sin().mul(0.35);
  m.positionNode = base.add(side.mul(p.x.add(p.y.mul(tilt).mul(0.5)).mul(size).mul(1.5))).add(vec3(0, p.y.add(0.22).mul(size).mul(2.3), 0));
  const u = uv(), s = varying(r.mul(71)), e = varying(d), dim = varying(ramp(0, 1.2, landingSoft(at)).oneMinus()), x = u.x.sub(0.5), y = u.y, curl = noise(vec2(s.add(u.x.mul(0.35)), y.mul(0.3).sub(t.mul(0.55)).add(s))), fold = noise(vec2(s.add(x.mul(0.5)).add(t.mul(0.05)), s.add(y.mul(0.5))));
  // The flake: a torn wafer, bright at its edges and darker in the middle, turning; above it the flame it feeds.
  const wx = x.mul(ramp(-1, 1, t.mul(1.1).add(s).sin()).mul(0.55).add(0.75)), leaf = tsl.length(vec2(wx.mul(3.4), y.sub(0.22).add(x.mul(t.mul(0.9).add(s.mul(3)).sin()).mul(0.5)).mul(8.5))).add(fold.r.sub(0.5).mul(1.5)), wafer = ramp(1, 0.5, leaf), rim = ramp(0.2, 0.9, leaf).mul(0.8).add(0.25), wide = float(0.27).mul(float(1.04).sub(y)).mul(ramp(0.05, 0.3, y).mul(0.6).add(0.4)), tongue = ramp(wide, wide.mul(0.15), abs(x.add(curl.r.sub(0.5).mul(y).mul(0.75)))).mul(ramp(1, 0.35, y.add(curl.g.sub(0.5).mul(0.7)))).mul(ramp(0.1, 0.24, y)).mul(ramp(0.99, 0.9, y));
  const haze = ramp(0.5, 0, tsl.length(vec2(x, y.sub(0.3).mul(1.35)))).pow(2.2), clear = exp(e.mul(-0.011)).mul(ramp(0.7, 2.4, e));
  m.colorNode = vec4(mix(vec3(3.4, 0.8, 0.1), vec3(4.4, 1.9, 0.5), fold.g).mul(wafer.mul(rim)).add(vec3(2.9, 0.72, 0.08).mul(tongue).mul(0.75)).add(vec3(0.5, 0.1, 0.012).mul(haze).mul(0.42)).mul(clear).mul(dim.mul(0.6).add(0.4)).mul(noise(vec2(t.mul(0.31).add(s), s)).r.mul(0.7).add(0.65)), 0);
  const o = drawn(g, m, 14); o.name = m.name = 'violence:flakes'; return o;
}
const landingSoft = (p: N): N => ramp(6, 4, abs(p.x.sub(P.brook)));
/** When it all falls (14.37-39): fast bright strokes, thick enough to hide the far side of the field. */
function deluge(): Mesh {
  const n = 2600, g = card(n), m = glaze(), i = float(instanceIndex), r = (k: number): N => chance(vec2(i.mod(97), floor(i.div(97))), k), t = U.time, c = cameraPosition, L = vec3(64, 20, 64);
  const seed = vec3(r(1), r(2), r(3)).mul(L).sub(vec3(0, t.mul(r(4).mul(4).add(8)), 0)), rel = seed.sub(vec3(c.x, Y.sand, c.z)).div(L), q = rel.sub(floor(rel)), at = vec3(q.x.sub(0.5).mul(L.x).add(c.x), q.y.mul(L.y).add(Y.sand), q.z.sub(0.5).mul(L.z).add(c.z)).toVar();
  const on = at.z.greaterThan(FIELD.z0).and(at.z.lessThan(FIELD.z1)).and(at.y.greaterThan(landing(at.xz))), d = at.distance(c), s = r(5).mul(0.05).add(0.05).max(d.mul(0.0016)).mul(select(on, 1, 0)).mul(ramp(r(6).mul(0.8), r(6).mul(0.8).add(0.2), U.storm)), side = vec3(camRight().x, 0, camRight().z).normalize();
  m.positionNode = at.add(side.mul(positionGeometry.x.mul(s))).add(vec3(0, positionGeometry.y.add(0.5).mul(s.mul(4).add(s.greaterThan(0).select(1.1, 0))), 0));
  const u = uv(), x = abs(u.x.sub(0.5)).mul(2), e = varying(d); m.colorNode = vec4(mix(vec3(1.9, 0.34, 0.03), vec3(5, 2.2, 0.6), ramp(0.35, 0, u.y)).mul(ramp(1, 0, x.add(u.y.mul(0.6)))).mul(ramp(1, 0.2, u.y)).mul(ramp(0.8, 3, e)), 0); const o = drawn(g, m, 14); o.name = m.name = 'violence:deluge'; return o;
}
/** A standing wall of fire: sheets one behind another, each a river of flame running upwards. */
function wall(i: 0 | 1): Group {
  const o = new Group(), on = i ? U.wall1 : U.wall0; for (let k = 0; k < 4; k++) {
    const w = 148, h = 15, g = new PlaneGeometry(w, h, 60, 1); g.translate(0, h / 2, 0); const m = glaze(), u = uv(), x = positionWorld.x.add(k * 31.7), y = u.y.mul(h), t = U.time.mul(1 + k * 0.07);
    // Heavy billows below, torn into tongues above. Each octave rises faster than the one that carries it.
    const a = noise(vec2(x.mul(0.021), y.mul(0.02).sub(t.mul(0.115)).add(k * 0.31))), bend = a.g.sub(0.5).mul(0.07).mul(u.y.add(0.25)), b = noise(vec2(x.mul(0.057).add(bend), y.mul(0.031).sub(t.mul(0.21)).add(k * 0.7))), c = noise(vec2(x.mul(0.16).add(bend.mul(3)), y.mul(0.075).sub(t.mul(0.47)))), tall = noise(vec2(x.mul(0.0117).add(k * 0.3), t.mul(0.021))).r.mul(1.15).add(0.06).max(0.1);
    const body = b.r.mul(0.62).add(a.r.mul(0.34)).add(c.r.sub(0.5).mul(0.46)), cut = u.y.div(tall).pow(1.15).mul(0.7).add(0.1), d = ramp(cut, cut.add(0.3), body).mul(ramp(0, 0.03, u.y)).mul(ramp(1, 0.8, u.y)).mul(on.mul(1.25).sub(u.y.mul(0.25)).clamp(0, 1)), heat = d.mul(ramp(0.85, 0, u.y.div(tall)).mul(0.62).add(0.36)).mul(c.g.mul(0.5).add(0.75));
    const e = positionWorld.distance(cameraPosition), veil = exp(e.mul(-0.0042)).mul(ramp(1.5, 5, e)); m.colorNode = vec4(ember(heat.mul(1.02)).mul(0.55).mul(veil), d.mul(d).mul(0.5).mul(veil)); m.positionNode = positionLocal.add(vec3(0, noise(vec2(positionLocal.x.mul(0.031).add(k * 0.37), k * 0.2)).r.mul(-1.1), noise(vec2(positionLocal.x.mul(0.013).add(k * 0.21), k * 0.61)).g.sub(0.5).mul(5.2))); m.name = `violence:wall${i}${k}`; const q = drawn(g as never, m, 12 + (3 - k) * 0.1); q.position.set(0, Y.sand - 0.15, WALLS[i] + (k - 1.5) * 1.05); q.updateMatrix(); q.frustumCulled = true; o.add(q);
  }
  // Its smoke, lit from under, that the flames stand against.
  const g = new PlaneGeometry(156, 30, 30, 1); g.translate(0, 15, 0); const m = glaze(), u = uv(), t = U.time, x = positionWorld.x, y = u.y.mul(30), a = noise(vec2(x.mul(0.011).add(t.mul(0.002)), y.mul(0.016).sub(t.mul(0.034)))), b = noise(vec2(x.mul(0.034).add(a.g.mul(0.16)), y.mul(0.037).sub(t.mul(0.071)))), d = ramp(0.36, 0.78, a.r.mul(0.65).add(b.r.mul(0.45))).mul(ramp(0.02, 0.22, u.y)).mul(ramp(1, 0.45, u.y)).mul(ramp(0.5, 0.4, abs(u.x.sub(0.5)))).mul(on).mul(0.62).toVar();
  m.colorNode = vec4(mix(vec3(0.36, 0.085, 0.016), vec3(0.016, 0.012, 0.012), ramp(0.08, 0.62, u.y.add(b.g.sub(0.5).mul(0.3)))).mul(b.b.mul(0.7).add(0.6)).mul(d), d); m.name = `violence:smoke${i}`; const q = drawn(g as never, m, 11.8); q.position.set(0, Y.sand, WALLS[i] - 3.4); q.updateMatrix(); q.frustumCulled = true; o.add(q); return o;
}
/** Steam where the stream runs through the fire: it stands over the margins like a roof, and the flakes go out in it. */
function steam(): Mesh {
  const n = 90, g = card(n), m = glaze(), i = float(instanceIndex), r = (k: number): N => chance(vec2(i, i.mul(0.37).floor()), k), t = U.time, life = t.mul(r(1).mul(0.03).add(0.045)).add(r(2)), a = life.fract().toVar(), z = float(-400).sub(i.add(r(3)).mul(152 / n)), s = a.mul(3.4).add(1.7);
  const at = vec3(float(P.brook).add(r(4).sub(0.5).mul(2.2)).add(r(5).sub(0.5).mul(a).mul(3)), float(Y.sand + 0.5).add(a.mul(7)), z), side = vec3(camRight().x, 0, camRight().z).normalize(); m.positionNode = at.add(side.mul(positionGeometry.x.mul(s).mul(1.5))).add(vec3(0, positionGeometry.y.mul(s), 0));
  const u = uv(), v = varying(i.mul(0.137)), age = varying(a), e = positionWorld.distance(cameraPosition), puff = noise(u.mul(0.42).add(vec2(v, v.mul(1.7).sub(t.mul(0.016))))), curl = noise(u.mul(1.1).add(vec2(v.mul(3), t.mul(-0.05)))), d = ramp(0.5, 0.08, tsl.length(u.sub(0.5)).add(puff.r.sub(0.5).mul(0.42))).mul(curl.g.mul(0.8).add(0.35)).mul(ramp(0.5, 0.36, abs(u.x.sub(0.5)))).mul(ramp(0.5, 0.36, abs(u.y.sub(0.5)))).mul(ramp(0, 0.16, age)).mul(ramp(1, 0.35, age)).mul(ramp(0.8, 4.5, e)).mul(ramp(0, 1.4, sceneDistance(cameraPosition).sub(e))).mul(0.3).toVar();
  m.colorNode = vec4(vec3(0.105, 0.115, 0.135).add(vec3(1, 0.36, 0.09).mul(walls(positionWorld, vec3(0, 0, 0)).mul(0.62).add(U.storm.mul(0.12)))).mul(puff.g.mul(0.8).add(0.5)).mul(d), d); const o = drawn(g, m, 13); o.name = m.name = 'violence:steam'; return o;
}
/** The dark the fire comes out of: slow cloud, lit from under. */
function vault(): Mesh {
  const g = new SphereGeometry(200, 32, 20), m = new MeshBasicNodeMaterial(); m.fog = false; m.side = BackSide; m.transparent = true; m.depthWrite = false; const v = positionWorld.sub(cameraPosition).normalize(), t = U.time, up = v.y.max(0.02), p = cameraPosition.xz.add(v.xz.mul(float(58).div(up))), far = ramp(0.05, 0.3, v.y);
  const a = noise(p.mul(0.0021).add(t.mul(0.0007))), b = noise(p.mul(0.0068).sub(t.mul(0.0016)).add(a.g.mul(0.12))), h = a.r.mul(0.6).add(b.r.mul(0.5)), roof = mix(vec3(0.006, 0.007, 0.011), vec3(0.06, 0.017, 0.006), ramp(0.42, 0.85, h)).add(vec3(0.2, 0.045, 0.008).mul(ramp(0.66, 0.98, h.add(b.b.mul(0.12)))));
  // Low down there is only smoke, bank behind bank, red where the fire is behind it.
  const q = vec2(tsl.atan(v.x, v.z).mul(0.9), v.y), s = noise(vec2(q.x.mul(0.35).add(t.mul(0.0011)), q.y.mul(1.7).sub(t.mul(0.0023)))), z = noise(vec2(q.x.mul(1.1), q.y.mul(3.1).sub(t.mul(0.004)))), bank = s.r.mul(0.7).add(z.r.mul(0.4)), smoke = mix(vec3(0.011, 0.007, 0.008), vec3(0.085, 0.026, 0.009), ramp(0.3, 0.85, bank).mul(ramp(0.34, -0.02, v.y)));
  m.colorNode = mix(smoke, roof, far).mul(U.storm.mul(1.6).add(1)); m.opacityNode = U.shut; const o = new Mesh(g, m); o.name = m.name = 'violence:vault'; o.renderOrder = -5; o.position.set(0, Y.sand, -476); return o;
}

/** Everything seen on the sand. Its `ready` holds the level back until it stands. */
export function place(boxes: () => Object3D): Group {
  const o = new Group(), land = new Group(), air = new Group(); o.add(land, air); air.add(flakes(), deluge(), steam(), vault(), wall(0), wall(1));
  // Real fire, burning by the player: along the walls, over the field while it falls, and under the rocks while they kindle.
  const mark = (x: number, z: number, size: number) => { const q = new Group(); q.position.set(x, Y.sand, z); const f = q.userData.fire = { size, power: 0 }; o.add(q); return f; }, r = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  const bank = WALLS.map((z, j) => Array.from({ length: 34 }, (_, i) => mark(-57 + i * 3.45 + r(i, j) * 2, z + (r(i, j + 2) - 0.5) * 2.6, 1.5 + r(i, j + 4) * 1.3))), under = LEES.flatMap(([x, z, w, d], j) => Array.from({ length: 9 }, (_, i) => mark(x + (r(i, j + 20) - 0.5) * w * 0.86, z + (r(i, j + 30) - 0.5) * d * 0.86, 0.5 + r(i, j + 40) * 0.6)));
  const open = Array.from({ length: 200 }, (_, i) => [FIELD.x0 + r(i, 50) * 120, FIELD.z0 + 2 + r(i, 51) * 42] as const).filter(([x, z]) => Math.abs(x - P.brook) > 3.5 && !(x > -1 && x < 27 && z < -449) && ![...LEES, [P.sluiceW.x, P.sluiceW.z, 8, 7], [P.sluiceE.x, P.sluiceE.z, 8, 7], [44, -456, 12, 9], [36, -446, 6, 6]].some(l => Math.abs(l[0] - x) < l[2] / 2 + 1.6 && Math.abs(l[1] - z) < l[3] / 2 + 1.6)).slice(0, 120).map(([x, z], i) => mark(x, z, 0.6 + r(i, 52) * 1.1));
  const built = stand('sand', { sand: (m, T) => sand(m, texture(T('sand-lm'), uv()).rgb, texture(T('sand-fire'), uv()).r) }, baked, Y.sand); land.add(built.root); o.userData.ready = built.ready.catch(e => { console.error('the sand could not be fetched; its boxes stand in', e); land.add(boxes()); });
  const at = new Vector3(); let seen = false, w0 = 1, w1 = 1;
  o.userData.tick = ((t: number, dt: number, sim: Sim, eye: Vector3) => {
    at.copy(eye); seen = at.z < -340 && at.z > -640; o.visible = seen; for (const f of [...bank[0], ...bank[1], ...under, ...open]) f.power = 0; if (!seen) return;
    built.light(o); built.within(eye, eye.z > -384 ? 58 : 400); air.visible = eye.z < -366; const { far } = built;
    const h = sim.hazards.find(q => q.id === 'fall'), k = sim.hazards.find(q => q.id.startsWith('kindle')), ease = (v: number, to: number, s: number) => v + (to - v) * (1 - Math.exp(-dt * s)), here = h?.phase === 'on' ? Math.min(1, (ALL.on - h.left) * 3, h.left * 3) : h?.phase === 'warn' ? 0.14 : 0;
    U.time.value = t % 4096; U.shut.value = Math.min(1, Math.max(0, (-382 - at.z) / 12)) * Math.min(1, Math.max(0, (at.z + 546) / 14)); U.storm.value = Math.max(here, CALL.fire); U.kindle.value = ease(U.kindle.value, k?.phase === 'on' ? 1 : k?.phase === 'warn' ? 0.35 : 0, 6); w0 = ease(w0, sim.isOn('wall0') ? 1 : 0, 1.6); w1 = ease(w1, sim.isOn('wall1') ? 1 : 0, 1.6); U.wall0.value = w0; U.wall1.value = w1; U.run0.value = ease(U.run0.value, sim.fired.has('sluiceW') ? 1 : 0, 1.2); U.run1.value = ease(U.run1.value, sim.fired.has('sluiceE') ? 1 : 0, 1.2);
    for (const q of far) q.visible = U.shut.value < 1 && at.z > -534; // the far cliffs of Hell, which the smoke here hides, and at the brink the walls of the well
    U.flicker.value = 1 + 0.08 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 11.9 + 1) + 0.05 * Math.sin(t * 17.1 + 2);
    for (const f of bank[0]) f.power = w0; for (const f of bank[1]) f.power = w1; for (const f of under) f.power = U.kindle.value > 0.4 ? U.kindle.value : 0; if (U.storm.value > 0.15) for (const f of open) f.power = U.storm.value;
  }) as never; return o;
}
