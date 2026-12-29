import { BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, PointLight, type Material, type Object3D } from 'three/webgpu';
import { abs, attribute, cameraPosition, cross, float, fract, mix, positionWorld, sin, smoothstep, step, uniform, vec2, vec3 } from 'three/tsl';
import type { Wind } from '../../../sim/types.ts';
import { clamp, rng } from '../../../sim/math.ts';
import { BREATHS, FIRE_Y, PLAN } from '../../../levels/heresy/plan.ts';
import type { Tick } from '../types.ts';
import { Bag, block } from './geo.ts';
import { alive, EMBER, glow, MATTER, U } from './matter.ts';
import { mx_noise_float } from '../../noise.ts';

/** `n` quads that all sit at the origin; the shader places them from a random vec4 per quad. */
function quads(n: number, seed: number, place?: (i: number, r: () => number) => [number, number, number]) {
  const r = rng(seed), c = new Float32Array(n * 8), k = new Float32Array(n * 16), at = new Float32Array(n * 12), idx: number[] = [];
  for (let i = 0; i < n; i++) { const q = [r(), r(), r(), r()], p = place?.(i, r) ?? [0, 0, 0]; for (let j = 0; j < 4; j++) { c.set([j & 1, j >> 1], (i * 4 + j) * 2); k.set(q, (i * 4 + j) * 4); at.set(p, (i * 4 + j) * 3); } const a = i * 4; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(at, 3)); g.setAttribute('corner', new BufferAttribute(c, 2)); g.setAttribute('seed', new BufferAttribute(k, 4)); g.setIndex(idx); return g;
}
const corner = () => attribute<'vec2'>('corner', 'vec2'), seed = () => attribute<'vec4'>('seed', 'vec4'), home = () => attribute<'vec3'>('position', 'vec3');

/** The sea of fire, its flames, and the embers. All on one clock, so the field can go still in a breath. */
export function fire(): Object3D {
  const g = new Group(), sea = new MeshBasicNodeMaterial(), p = positionWorld, t = U.fire;
  const slow = mx_noise_float(vec3(p.x.mul(0.05), t.mul(0.05), p.z.mul(0.05))), vein = abs(mx_noise_float(vec3(p.x.mul(0.16).add(slow.mul(2)), t.mul(0.09), p.z.mul(0.16)))), hot = smoothstep(0.2, 0, vein);
  sea.colorNode = mix(vec3(0.05, 0.004, 0.001), vec3(1.5, 0.32, 0.035), hot.mul(hot)).mul(slow.mul(0.6).add(0.75)).mul(float(1).sub(U.still.mul(0.6))).mul(U.flare.mul(0.5).add(1)).mul(alive(p.x));
  sea.opacityNode = step(74, p.xz.sub(vec2(-318, -281)).length()); sea.alphaTest = 0.5; // the pit of the lower circles
  const m = new Mesh(new PlaneGeometry(1100, 1100).rotateX(-Math.PI / 2), sea); m.position.set(-130, FIRE_Y, -170); g.add(m);

  // Flames stand between the tombs (9.118), never on the road itself.
  const spots: [number, number, number][] = [], r = rng(5);
  const gap = (x: number, z: number) => { let n = 1e9; for (const s of PLAN.solids) n = Math.min(n, Math.hypot(Math.max(0, Math.abs(x - s.c.x) - s.h.x), Math.max(0, Math.abs(z - s.c.z) - s.h.z))); return n; };
  while (spots.length < 620) { const s = PLAN.solids[Math.floor(r() * PLAN.solids.length)], x = s.c.x + (r() - 0.5) * 90, z = s.c.z + (r() - 0.5) * 90, n = gap(x, z); if (n < 2.5 || x > 3 && z > -140 || x < -236) continue; spots.push([x, FIRE_Y - 0.5 + r() * Math.min(7, n * 0.3), z]); }
  const flame = glow(), c = corner(), s = seed(), h0 = home(), tall = s.x.mul(s.x).mul(8).add(4).mul(float(1).sub(U.still.mul(0.62))).mul(U.flare.mul(0.7).add(1)), to = cameraPosition.sub(h0), side = cross(vec3(0, 1, 0), to).normalize();
  flame.positionNode = h0.add(side.mul(c.x.sub(0.5).mul(tall.mul(0.62)))).add(vec3(0, c.y.mul(tall), 0));
  const lick = mx_noise_float(vec3(c.x.mul(2.6).add(s.y.mul(40)), c.y.mul(1.7).sub(t.mul(s.z.mul(0.6).add(1.1))), t.mul(0.3).add(s.w.mul(20)))), body = abs(c.x.sub(0.5).add(lick.mul(0.34).mul(c.y.add(0.15)))).mul(2), edge = float(0.92).sub(c.y.mul(0.95)), f = smoothstep(edge, edge.sub(0.55), body).mul(smoothstep(0, 0.12, c.y)).mul(smoothstep(1, 0.6, c.y));
  const haze = smoothstep(170, 40, cameraPosition.distance(h0)).mul(smoothstep(2, 9, cameraPosition.distance(h0)));
  flame.colorNode = mix(vec3(0.9, 0.1, 0.01), vec3(1.7, 0.75, 0.18), f.mul(float(1).sub(c.y))).mul(f).mul(haze).mul(0.85).mul(alive(h0.x)); flame.fog = false;
  const fl = new Mesh(quads(spots.length, 9, i => spots[i]), flame); fl.frustumCulled = false; g.add(fl);

  // The tombs that burn by turns: a wall of flame as tall as two men, gathering low through the warning. One draw for all of them, told apart by their place in the bar.
  const jets = PLAN.hazards.filter(q => q.kind === 'jet'), each = 34, pf = glow(), clock = uniform(0), T = attribute<'vec4'>('tune', 'vec4'), pc = corner(), ps = seed(), ph = home();
  const beat = fract(clock.add(T.x).div(T.y)).mul(T.y), lit = smoothstep(T.z.sub(0.8), T.z.sub(0.3), beat).mul(0.2).add(smoothstep(T.z.sub(0.06), T.z.add(0.14), beat).mul(0.8)).mul(smoothstep(T.y, T.y.sub(0.16), beat)).add(smoothstep(0.55, 0, beat).mul(0.26));
  const high = ps.x.mul(2.6).add(2.6).mul(lit.mul(0.8).add(0.2)).mul(T.w), back = cameraPosition.sub(ph), aside = cross(vec3(0, 1, 0), back).normalize();
  pf.positionNode = ph.add(aside.mul(pc.x.sub(0.5).mul(ps.y.mul(0.8).add(1.5)))).add(vec3(0, pc.y.mul(high).sub(0.1), 0));
  const curl = mx_noise_float(vec3(pc.x.mul(2.4).add(ps.y.mul(40)), pc.y.mul(2).sub(t.mul(ps.z.mul(1.2).add(2.4))), t.mul(0.5).add(ps.w.mul(20)))), torso = abs(pc.x.sub(0.5).add(curl.mul(0.4).mul(pc.y.add(0.12)))).mul(2), brim = float(0.95).sub(pc.y.mul(0.85)), pb = smoothstep(brim, brim.sub(0.6), torso).mul(smoothstep(0, 0.08, pc.y)).mul(smoothstep(1, 0.55, pc.y));
  pf.colorNode = mix(vec3(0.85, 0.08, 0.008), vec3(1.5, 0.62, 0.13), pb.mul(float(1.15).sub(pc.y))).mul(pb).mul(lit).mul(0.8).mul(smoothstep(1.5, 5, cameraPosition.distance(ph))).mul(smoothstep(150, 70, cameraPosition.distance(ph))).mul(alive(ph.x)); pf.fog = false;
  const wall = quads(jets.length * each, 33, (i, q) => { const z = jets[Math.floor(i / each)].zone; return [z.c.x + (q() - 0.5) * z.h.x * 1.9, z.c.y - z.h.y, z.c.z + (q() - 0.5) * z.h.z * 1.9]; }), tune = new Float32Array(jets.length * each * 16);
  jets.forEach((h, i) => { const all = h.rest + h.warn + h.on; for (let q = 0; q < each * 4; q++) tune.set([h.phase, all, h.rest + h.warn, Math.min(1, h.zone.h.y / 1.8)], (i * each * 4 + q) * 4); });
  wall.setAttribute('tune', new BufferAttribute(tune, 4)); const wm = new Mesh(wall, pf); wm.frustumCulled = false; g.add(wm); g.userData.tick = ((_time, _dt, sim) => { clock.value = sim.clock; }) satisfies Tick;

  // The fuse: fire runs round the rim of each of these lids through the bar, and when the ring closes the lid burns. The time left can be read from across the gap.
  const fuse = new MeshBasicNodeMaterial(), F = attribute<'vec4'>('tune', 'vec4'), fb = fract(clock.add(F.x).div(F.y)).mul(F.y), upto = fb.div(F.z), hotEnd = smoothstep(0.07, 0, abs(F.w.sub(upto)));
  fuse.colorNode = mix(vec3(0.012, 0.007, 0.006), vec3(1.5, 0.4, 0.05).mul(upto.mul(0.6).add(0.4)), smoothstep(upto.add(0.01), upto, F.w)).add(vec3(3, 2, 0.9).mul(hotEnd)).mul(alive(positionWorld.x)); fuse.polygonOffset = true; fuse.polygonOffsetFactor = -3;
  const rimP: number[] = [], rimT: number[] = [], rimI: number[] = [];
  for (const h of jets) {
    const c0 = h.zone.c, s0 = PLAN.solids.find(q => Math.abs(q.c.x - c0.x) < q.h.x && Math.abs(q.c.z - c0.z) < q.h.z && Math.abs(q.c.y + q.h.y - (c0.y - h.zone.h.y)) < 0.3); if (!s0) continue;
    const X = s0.h.x - 0.28, Z = s0.h.z - 0.28, y = s0.c.y + s0.h.y + 0.06, round = 4 * (X + Z), all = h.rest + h.warn + h.on, bite = h.rest + h.warn, w = 0.075; let run = 0;
    for (const [ax, az, bx, bz] of [[-X, -Z, X, -Z], [X, -Z, X, Z], [X, Z, -X, Z], [-X, Z, -X, -Z]]) {
      const len = Math.hypot(bx - ax, bz - az), nx = (bz - az) / len * w, nz = -(bx - ax) / len * w, i = rimP.length / 3;
      for (const [k, e] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { rimP.push(s0.c.x + ax + (bx - ax) * k + nx * e, y, s0.c.z + az + (bz - az) * k + nz * e); rimT.push(h.phase, all, bite, (run + len * k) / round); } rimI.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); run += len;
    }
  }
  const ring = new BufferGeometry(); ring.setAttribute('position', new BufferAttribute(new Float32Array(rimP), 3)); ring.setAttribute('tune', new BufferAttribute(new Float32Array(rimT), 4)); ring.setIndex(rimI); fuse.side = 2; const rm = new Mesh(ring, fuse); rm.frustumCulled = false; g.add(rm);

  // Embers wrap round the camera, so a few hundred fill the whole circle. When the clock stops they hang in the air.
  const spark = glow(), q = seed(), k = corner(), box = vec3(46, 26, 46), drift = vec3(sin(t.mul(0.5).add(q.w.mul(9))).mul(0.06), t.mul(q.w.mul(0.05).add(0.03)), t.mul(0.012)), e = fract(q.xyz.add(drift).sub(cameraPosition.div(box))).sub(0.5).mul(box).add(cameraPosition), look = cameraPosition.sub(e).normalize(), rx = cross(vec3(0, 1, 0), look).normalize(), ry = cross(look, rx), size = q.w.mul(0.035).add(0.018);
  spark.positionNode = e.add(rx.mul(k.x.sub(0.5).mul(size))).add(ry.mul(k.y.sub(0.5).mul(size)));
  const dist = cameraPosition.distance(e); spark.colorNode = vec3(2.2, 0.7, 0.16).mul(smoothstep(0.5, 0.1, k.sub(0.5).length())).mul(smoothstep(22, 12, dist)).mul(smoothstep(0.6, 2, dist)).mul(sin(t.mul(3).add(q.x.mul(50))).mul(0.35).add(0.65)); spark.fog = false;
  const sp = new Mesh(quads(560, 21), spark); sp.frustumCulled = false; g.add(sp);

  for (const [x, y, z, power, reach] of [[2.5, 7, -140.5, 130, 34], [-14, 8, -157, 130, 30], [-17.5, 13, -301, 300, 30], [-2.5, 13, -301, 300, 30], [-10, 8.5, -286, 34, 26], [-231, 4.5, -278, 20, 26], [-138, 1.5, -262, 90, 24], [-262, -4, -300, 260, 60]]) { const l = new PointLight(0xff5a1c, power, reach, 1.7); l.position.set(x, y, z); g.add(l); }
  return g;
}

/** The portal of the future closing: a front of dark with the last light dying along its torn edge. */
export function portal(): Object3D {
  const g = new Group(), front = new Group(), ticks: { k: { value: number } }[] = [];
  // Three curtains, each thinner and further forward, so the front has depth and no clean edge.
  for (let i = 0; i < 3; i++) {
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: 2 }), p = positionWorld, k = uniform(0), t = k.mul(0.5);
    const n = mx_noise_float(vec3(p.z.mul(0.09), p.y.mul(0.05).sub(t), t.mul(0.4).add(i * 7))).mul(0.6).add(mx_noise_float(vec3(p.z.mul(0.31), p.y.mul(0.16).sub(t.mul(2)), i * 3)).mul(0.3)), torn = mx_noise_float(vec3(p.z.mul(1.1), p.y.mul(0.55).sub(t.mul(5)), i * 5)).mul(0.13), body = n.add(torn).add(float(0.95 - i * 0.42)), line = smoothstep(0.41, 0.47, body).mul(smoothstep(0.55, 0.47, body)), rim = line.mul(line).mul(mx_noise_float(vec3(p.z.mul(0.5), p.y.mul(0.4).sub(t.mul(3)), t)).mul(0.5).add(0.45)).max(0);
    m.colorNode = vec3(0.004, 0.003, 0.005).add(vec3(1.5, 0.3, 0.05).mul(rim).mul(smoothstep(26, -6, p.y))); m.opacityNode = smoothstep(0.42, 0.56, body).max(rim).mul(smoothstep(44, 26, p.y)); m.fog = false;
    const q = new Mesh(new PlaneGeometry(130, 62).rotateY(-Math.PI / 2), m); q.position.set(-i * 2.4, 14, 0); q.renderOrder = 5 + i; q.frustumCulled = false; front.add(q); ticks.push({ k });
  }
  front.visible = false; g.add(front); let rest = 0;
  g.userData.tick = ((time, dt, sim) => {
    const c = sim.chases.find(q => q.id === 'portal'), done = sim.fired.has('portal'); if (!c) return;
    // It stops at the margin of the bank, hangs there, and is let go.
    rest = c.on ? 0 : done ? rest + dt : 9; front.visible = rest < 5; for (const { k } of ticks) k.value = time;
    if (c.on || done) front.position.set(c.p.x, 0, c.p.z); U.shut.value = c.on || done ? c.p.x : 1e4;
  }) satisfies Tick;
  return g;
}

/** How each breath stands at this moment: `open` is how far the mouths have lifted, `blow` how hard the air is moving. */
export function breathAt(w: Wind, time: number) {
  const t = (time + w.phase) % w.period, warn = 1; const blowing = t < w.on, soon = clamp((t - (w.period - warn)) / warn, 0, 1);
  return { blow: blowing ? Math.min(1, t / 0.18, (w.on - t) / 0.3) : 0, soon: blowing ? 1 : soon, t, blowing };
}
/** Where the pair of breathing tombs stands beside each gap, sideways from its middle, clear of the road. */
const MOUTH_OUT = 8.6;
/** The rhythm made visible a full second ahead: great tombs beside each gap lift their lids, brighten, then breathe.
 *  Outward breath is fire-coloured and carries you. Inward breath is grey ash dragged into the dark, and forbids you. */
export function breath(): Object3D {
  const g = new Group(), ticks: Tick[] = [], stand = new Bag();
  BREATHS.forEach((w, i) => {
    const inward = w.strength > 12, on = uniform(0), run = uniform(0), n = quads(inward ? 130 : 170, 100 + i), m = glow(), c = corner(), s = seed(), dir = vec3(w.dir.x, 0, w.dir.z), across = vec3(w.dir.z, 0, w.dir.x).abs();
    const L = w.dir.x ? w.zone.h.x * 2 : w.zone.h.z * 2, W = w.dir.x ? w.zone.h.z * 2 : w.zone.h.x * 2, u = fract(s.x.add(run.mul(s.w.mul(0.5).add(0.75)))), len = s.w.mul(1.6).add(0.9);
    const base = vec3(w.zone.c.x, w.zone.c.y - 2.6, w.zone.c.z).add(dir.mul(u.sub(0.5).mul(L))).add(across.mul(s.y.sub(0.5).mul(W))).add(vec3(0, s.z.sub(0.5).mul(7).add(sin(u.mul(7).add(s.y.mul(30))).mul(0.35)), 0));
    const view = cameraPosition.sub(base).normalize(), wide = cross(dir, view).normalize();
    m.positionNode = base.add(dir.mul(c.x.sub(0.5).mul(len))).add(wide.mul(c.y.sub(0.5).mul(s.w.mul(0.05).add(0.03))));
    const soft = smoothstep(0, 0.5, c.x).mul(smoothstep(1, 0.8, c.x)).mul(smoothstep(0.5, 0.15, abs(c.y.sub(0.5)))).mul(smoothstep(0, 0.12, u)).mul(smoothstep(1, 0.85, u)).mul(smoothstep(2.5, 7, cameraPosition.distance(positionWorld)));
    m.colorNode = (inward ? vec3(0.34, 0.36, 0.42) : vec3(2, 0.62, 0.14)).mul(soft).mul(on); m.fog = false;
    const air = new Mesh(n, m); air.frustumCulled = false; g.add(air);
    const lids: Group[] = [];
    for (const side of [-1, 1]) {
      const x = w.zone.c.x + (w.dir.x ? 0 : side * MOUTH_OUT), z = w.zone.c.z + (w.dir.x ? side * MOUTH_OUT : 0), top = w.zone.c.y - 5.5, ry = w.dir.x ? 0 : Math.PI / 2, T = MATTER.tomb, deep = top - FIRE_Y;
      const put = (m: Material, geo: BufferGeometry, px: number, py: number, pz: number) => stand.add(m, geo.translate(px, py, pz), x, top, z, ry, false, `${Math.round(x / 130)},${Math.round(z / 125)}`);
      for (const e of [-1, 1]) { put(T, block(5, 2, 0.6, 0.1), 0, -1, e * 1.7); put(T, block(0.6, 2, 4, 0.1), e * 2.2, -1, 0); }
      put(EMBER, block(4, 0.3, 3, 0.02), 0, -0.9, 0); put(T, block(4.6, Math.max(1, deep - 2), 3.6, 0.12), 0, -2 - Math.max(1, deep - 2) / 2, 0); put(T, block(5.4, 0.4, 4.4, 0.1), 0, -2.1, 0);
      const tombG = new Group(); tombG.position.set(x, top, z); tombG.rotation.y = ry;
      const hinge = new Group(), lid = new Bag(); // Steep-gabled, so nobody takes a breathing tomb for a road.
      for (const e of [-1, 1]) lid.add(T, block(5.5, 0.4, 3, 0.1).applyMatrix4(new Matrix4().makeRotationX(e * 0.72)), 0, 1.02, (2 + e * 1.06) * side); lid.add(T, block(5.7, 0.5, 0.5, 0.12), 0, 2.02, 2 * side); for (const e of [-1, 1]) lid.add(T, block(0.3, 1.5, 1.7, 0.08), e * 2.4, 0.75, 2 * side); lid.into(hinge); hinge.position.z = -2 * side; tombG.add(hinge); hinge.userData.side = side; tombG.traverse(o => { o.castShadow = false; }); lids.push(hinge); g.add(tombG);
    }
    let open = 0; ticks.push((_time, dt, sim) => {
      const b = breathAt(w, sim.clock), still = U.still.value; on.value = b.blow * (1 - still); air.visible = on.value > 0.01; run.value += dt * (0.25 + b.blow * 1.6);
      // Outward: lids strain up during the warning and stand open while it blows. Inward: they hang open, then slam as the air is drawn in.
      const want = inward ? (b.blowing ? 0.02 : 0.7 - b.soon * 0.25) : b.blowing ? 0.95 : b.soon * 0.3 + Math.sin(b.soon * 40) * 0.02 * b.soon; open += (want - open) * (1 - Math.exp(-dt * (b.blowing ? 16 : 5)));
      for (const h of lids) h.rotation.x = -open * h.userData.side;
    });
  });
  stand.into(g);
  g.userData.tick = ((...a) => { for (const f of ticks) f(...a); }) satisfies Tick;
  return g;
}
