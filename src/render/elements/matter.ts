import { CylinderGeometry, DynamicDrawUsage, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Quaternion, Vector3, type Object3D } from 'three/webgpu';
import type { V3 } from '../../sim/types.ts';
import { rng } from '../../sim/math.ts';
import { girth, spread, type Body, type Kind, type Matter, type MatterEvent } from '../../sim/elements/matter.ts';
import { glaze } from '../fx/env.ts';
import { noiseTexture } from '../fx/noise.ts';
import { tsl, type N } from '../post/nodes.ts';
import { Mud } from './mud.ts';
import { crystal, type CastArt, type Hands } from './casts.ts';
import { clock } from './ground.ts';
import { chance, ramp } from './gpu.ts';
import type { Shimmer } from './haze.ts';
import { sceneAt, sceneDistance } from './screen.ts';
const { attribute, cameraPosition, cameraViewMatrix, dot, float, Fn, length, max, mix, normalize, positionGeometry, positionWorld, screenUV, texture, uniform, uv, varying, vec2, vec3, vec4 } = tsl;

const DROPS = 260, PUFFS = 72, FLOES = 14, gold = 2.39996, UP = new Vector3(0, 1, 0);

/** Water in the air: lumps that bulge and stretch along their way, bend what is behind them and carry one hard light. */
export class Water {
  readonly mesh: Mesh; /** The drops too small for anyone to see that they are not quite round. A child of `mesh`'s place in the scene, not of it. */ readonly small: Mesh; /** 0 clear to 1 blood. */ readonly stain = uniform(0); /** 1 for water thrown about; less for water that holds its shape and can be seen into. */ readonly wild = uniform(1); /** How far a flying drop is drawn out. */ long = 1; private n = [0, 0]; private most: number; private a: InstancedBufferAttribute[][]; private g = [new InstancedBufferGeometry(), new InstancedBufferGeometry()];
  private drops: { p: Vector3; v: Vector3; r: number; t: number; life: number; floor: number }[] = []; private r = rng(77);
  constructor(most = DROPS) {
    this.most = most; this.a = this.g.map(() => [0, 1].map(() => new InstancedBufferAttribute(new Float32Array(most * 4), 4)));
    this.g.forEach((g, k) => { const ball = new IcosahedronGeometry(1, k ? 1 : 5); g.index = ball.index; g.setAttribute('position', ball.getAttribute('position')); this.a[k].forEach((b, i) => { b.setUsage(DynamicDrawUsage); g.setAttribute(`wa${i}`, b); }); g.instanceCount = 0; });
    const A = attribute('wa0', 'vec4') as N, B = attribute('wa1', 'vec4') as N, m = new MeshBasicNodeMaterial(); m.name = 'el:water-loose';
    // Slow swells run over the skin of a big lump; small drops stay round.
    const bulge = Fn(([d]: [N]): N => { const q = d.mul(2.3).add(chance(vec2(A.w, 3.1), 1).mul(40)), t = clock.mul(5); return q.x.add(t).sin().mul(q.y.mul(1.3).sub(t.mul(0.8)).sin()).add(q.z.mul(1.7).add(t.mul(1.2)).sin().mul(q.x.mul(0.7).add(q.y).sin())).mul(ramp(0.05, 0.3, A.w)).mul(0.16).mul(this.wild).add(1); });
    const place = Fn(([d]: [N]): N => { const l = length(B.xyz).toVar(), way = B.xyz.div(max(l, 0.001)), k = l.mul(0.035).min(1.1), s = d.mul(bulge(d)), along = dot(s, way); return A.xyz.add(s.add(way.mul(along.mul(k))).sub(s.sub(way.mul(along)).mul(k.mul(0.28))).mul(A.w)); });
    const dir = normalize(positionGeometry); m.positionNode = place(dir);
    const nrm = varying(Fn(() => { const t = normalize(dir.cross(vec3(0.31, 0.9, 0.2))), b = dir.cross(t), e = 0.09, o = place(dir), x = place(normalize(dir.add(t.mul(e)))), y = place(normalize(dir.add(b.mul(e)))); return normalize(x.sub(o).cross(y.sub(o))); })()), milk = varying(B.w), size = varying(A.w);
    m.colorNode = Fn(() => {
      const eye = normalize(cameraPosition.sub(positionWorld)), n0 = normalize(nrm), n = n0.mul(dot(n0, eye).sign()).toVar(), v = cameraViewMatrix.mul(vec4(n, 0)).xyz, c = dot(n, eye).max(0), f = c.oneMinus().pow(3.6).mul(0.62).add(0.025), /* How far the picture shifts depends on how big the lump stands on the screen, or a small one mirrors half the room. */ wide = size.div(positionWorld.distance(cameraPosition).max(0.3)).mul(1.5).clamp(0, 0.2), thick = ramp(0, 0.35, size.mul(c));
      const behind = sceneAt(screenUV.sub(v.xy.mul(vec2(1, -1)).mul(wide).mul(this.wild.mul(0.85).add(0.15)).mul(c.oneMinus().mul(1.1).add(0.25)))), r = n.mul(dot(n, eye).mul(2)).sub(eye), sky = mix(vec3(0.02, 0.03, 0.05), vec3(0.2, 0.28, 0.4), ramp(-0.2, 0.9, r.y)), hot = dot(r, normalize(vec3(-0.45, 0.7, -0.4))).max(0).pow(60).mul(5), foam = milk.mul(texture(noiseTexture(), positionWorld.xz.add(positionWorld.y).mul(1.7)).r.mul(0.7).add(0.2));
      const clear = mix(behind.mul(mix(vec3(0.94, 0.98, 0.99), vec3(0.62, 0.88, 0.92), thick)).add(vec3(0.004, 0.016, 0.02).mul(thick)), sky, f).add(vec3(0.55, 0.65, 0.72).mul(foam).mul(0.6)), cloud = texture(noiseTexture(), positionWorld.xy.add(positionWorld.zx.mul(0.6)).mul(0.9).add(vec2(clock.mul(0.05), clock.mul(-0.11)))).r, blood = behind.mul(vec3(0.3, 0.012, 0.01)).add(vec3(0.03, 0.0008, 0.0006)).add(sky.mul(f).mul(0.5));
      return vec4(mix(clear, blood, ramp(cloud.sub(0.22), cloud.add(0.12), this.stain.mul(1.25))).add(hot.mul(0.7)), 1);
    })(); m.transparent = true; m.depthWrite = true; [this.mesh, this.small] = this.g.map((g, k) => { const o = new Mesh(g, m); o.name = k ? 'el:water-drops' : m.name; o.frustumCulled = false; o.renderOrder = 17; o.visible = false; return o; });
  }
  begin() { this.n = [0, 0]; }
  put(p: V3, r: number, v: V3, milk = 0) { if (this.n[0] + this.n[1] >= this.most || r < 0.004) return; const k = this.long === 1 && r < 0.055 ? 1 : 0, i = this.n[k]++, a = this.a[k]; a[0].setXYZW(i, p.x, p.y, p.z, r); a[1].setXYZW(i, v.x, v.y, v.z, milk); }
  fling(p: V3, n: number, r: number, speed: number, floor: number, d: V3 = { x: 0, y: 0, z: 0 }) { for (let i = 0; i < n; i++) { if (this.drops.length > this.most - 60) this.drops.shift(); const a = this.r() * 6.283, s = speed * (0.35 + this.r()), k = this.r(); this.drops.push({ p: new Vector3(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r), v: new Vector3(Math.cos(a) * s + d.x, s * (0.5 + this.r() * 0.9) + d.y, Math.sin(a) * s + d.z), r: r * (0.1 + k * k * 0.34), t: 0, life: 1.6, floor }); } }
  end(dt: number, H: Hands) {
    this.drops = this.drops.filter(o => { o.t += dt; o.v.y -= 12 * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < o.floor) { if (o.r > 0.03) H.stamp({ x: o.p.x, z: o.p.z, r: 0.12 + o.r * 2, wet: 0.7, ripple: -0.12 }); return false; } return o.t < o.life; }); for (const o of this.drops) this.put(o.p, o.r, this.long === 1 ? o.v : { x: o.v.x * this.long, y: o.v.y * this.long, z: o.v.z * this.long }, 0.15);
    this.g.forEach((g, k) => { g.instanceCount = this.n[k]; (k ? this.small : this.mesh).visible = this.n[k] > 0; if (this.n[k]) for (const a of this.a[k]) a.needsUpdate = true; });
  }
  dispose() { for (const g of this.g) g.dispose(); (this.mesh.material as MeshBasicNodeMaterial).dispose(); }
}

/** Steam, breath and dust: soft balls that curl, thin out, and are lit from whichever side is hot. */
export class Vapour {
  readonly mesh: Mesh; private n = 0; private most: number; private a: InstancedBufferAttribute[]; private g = new InstancedBufferGeometry();
  private puffs: { p: Vector3; v: Vector3; r: number; grow: number; t: number; life: number; k: number; shade: number; seed: number }[] = []; private r = rng(91);
  constructor(most = PUFFS) {
    this.most = most; this.a = [0, 1].map(() => new InstancedBufferAttribute(new Float32Array(most * 4), 4));
    const q = new PlaneGeometry(2, 2); this.g.index = q.index; this.g.setAttribute('position', q.getAttribute('position')); this.g.setAttribute('uv', q.getAttribute('uv')); this.a.forEach((b, i) => { b.setUsage(DynamicDrawUsage); this.g.setAttribute(`va${i}`, b); }); this.g.instanceCount = 0;
    const A = attribute('va0', 'vec4') as N, B = attribute('va1', 'vec4') as N, m = glaze(), k = varying(B.x), seed = varying(B.y), shade = varying(B.z), warm = varying(B.w), R = varying(A.w); m.name = 'el:vapour';
    m.positionNode = Fn(() => { const f = normalize(cameraPosition.sub(A.xyz)), r = normalize(vec3(0, 1, 0).cross(f)), u = f.cross(r); return A.xyz.add(r.mul(positionGeometry.x).add(u.mul(positionGeometry.y)).mul(A.w)); })();
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2), t = clock.mul(0.05), curl = texture(noiseTexture(), p.mul(0.16).add(seed).add(vec2(t.mul(0.6), t.negate()))).rg.sub(0.5), q = p.mul(0.27).add(seed.mul(1.7)).add(curl.mul(0.34)).sub(vec2(0, t.mul(1.6))), n = texture(noiseTexture(), q), d = length(p), thick = ramp(1, 0.15, d.add(n.r.sub(0.5).mul(0.9))).toVar();
      thick.mulAssign(ramp(1, 0.75, d)); const body = ramp(0.02, 0.85, thick.mul(n.g.mul(1.2).add(0.35))).mul(k).mul(ramp(0, 0.55, sceneDistance(cameraPosition).sub(length(positionWorld.sub(cameraPosition))).div(max(R, 0.3)))).mul(ramp(0.3, 1.6, positionWorld.distance(cameraPosition))).toVar();
      const lit = ramp(-0.9, 1, p.y.add(n.b.sub(0.5).mul(1.6))), c = mix(vec3(0.07, 0.085, 0.115), vec3(0.42, 0.47, 0.55), lit).mul(shade).add(vec3(0.9, 0.34, 0.1).mul(warm).mul(ramp(0.6, -1, p.y)).mul(0.6)); return vec4(c.mul(body), body.mul(0.9));
    })(); this.mesh = new Mesh(this.g, m); this.mesh.name = m.name; this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  put(p: V3, r: number, k: number, seed: number, shade = 1, warm = 0) { if (this.n >= this.most || k <= 0.01) return; const i = this.n++; this.a[0].setXYZW(i, p.x, p.y, p.z, r); this.a[1].setXYZW(i, k, seed, shade, warm); }
  puff(p: V3, n: number, r: number, speed: number, k: number, shade: number, life = 1.4, d: V3 = { x: 0, y: 0, z: 0 }) { for (let i = 0; i < n; i++) { if (this.puffs.length > this.most - 20) this.puffs.shift(); const a = this.r() * 6.283, s = speed * (0.4 + this.r()); this.puffs.push({ p: new Vector3(p.x, p.y + this.r() * r * 0.5, p.z), v: new Vector3(Math.cos(a) * s + d.x, speed * 0.5 * this.r() + d.y, Math.sin(a) * s + d.z), r: r * (0.6 + this.r() * 0.6), grow: r * 1.2, t: 0, life: life * (0.7 + this.r() * 0.6), k, shade, seed: this.r() * 7 }); } }
  end(dt: number, wind: V3) {
    this.puffs = this.puffs.filter(o => (o.t += dt) < o.life); for (const o of this.puffs) { const f = Math.exp(-dt * 3); o.v.x = wind.x * 0.5 + (o.v.x - wind.x * 0.5) * f; o.v.z = wind.z * 0.5 + (o.v.z - wind.z * 0.5) * f; o.v.y *= f; o.p.addScaledVector(o.v, dt); const u = o.t / o.life; this.put(o.p, o.r + o.grow * Math.sqrt(u), o.k * Math.min(1, u * 8) * (1 - u) ** 1.3, o.seed, o.shade); }
    this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of this.a) a.needsUpdate = true;
  }
  dispose() { this.g.dispose(); (this.mesh.material as MeshBasicNodeMaterial).dispose(); }
}

/** Draws every loose piece the rules hold, and what happens as they are taken, thrown and meet. */
export class MatterArt {
  private art: CastArt; private water = new Water(); private vapour = new Vapour(); private mud = new Mud(); private floes: InstancedMesh; readonly objects: Object3D[]; private time = 0; private beat = 0; private fast = false; private born = new Map<number, number>();
  private gusts: { p: V3; yaw: number; t: number; k: number }[] = []; private m = new Matrix4(); private q = new Quaternion(); private rand = rng(13);
  constructor(art: CastArt) {
    this.art = art; const g = new CylinderGeometry(1, 0.94, 1, 11, 1).toNonIndexed(), p = g.getAttribute('position'), wob = (a: number) => 1 + 0.09 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5 + 2.6); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), w = wob(Math.atan2(z, x)); p.setXYZ(i, x * w, p.getY(i), z * w); } g.computeVertexNormals();
    this.floes = new InstancedMesh(g, crystal(), FLOES); this.floes.name = 'el:floes'; this.floes.instanceMatrix.setUsage(DynamicDrawUsage); this.floes.frustumCulled = false; this.floes.receiveShadow = this.floes.castShadow = true; this.objects = [this.water.mesh, this.water.small, this.vapour.mesh, this.mud.mesh, this.floes];
  }
  /** For what breaks elsewhere: water and mist thrown up. */
  gush(p: V3, n: number, r: number, speed: number, floor: number, d?: V3) { this.water.fling(p, n, r, speed, floor, d); }
  mist(p: V3, n: number, r: number, speed: number, k: number, d?: V3) { this.vapour.puff(p, n, r, speed, k, 1.15, 1.6, d); }
  /** Springs that a level's own props already show. */ readonly shown = new Set<string>();
  /** Bowls of fire, and heaps that shrink as they are taken from. */
  private wells(M: Matter, H: Hands) {
    for (const [n, w] of M.wells.entries()) { const p = w.s.p; if (!p || w.s.unseen || this.shown.has(w.s.id)) continue; const full = w.s.full ?? 3, k = w.m / full;
      if (w.s.kind === 'fire') { if (!w.lit) continue; const s = 0.55 + 0.45 * Math.min(1, w.m / 2); for (let i = 0; i < 3; i++) H.flame({ x: p.x + Math.cos(i * 2.1 + n) * 0.2, y: p.y - 0.12, z: p.z + Math.sin(i * 2.1 + n) * 0.2, size: s * (0.95 - i * 0.16), power: 1, seed: 1 + n * 0.37 + i * 0.29 }); const near = w.s.hurls && w.next < 0.7 ? 1 + (0.7 - w.next) * 2.2 : 1; if (near > 1) H.flame({ ...p, size: s * near, power: 1, seed: 2 + n * 0.3 }); H.lamp({ ...p, y: p.y + 0.6 }, 0xff7a2c, 34 * s * near, 16); continue; }
      if (w.s.kind === 'earth') { // two or three great ones that others lean on, and what has crumbled off them
        const all = 14 + Math.round(full * 2), c = Math.max(1, Math.round(all * (0.2 + 0.8 * k))); for (let i = 0; i < c; i++) { const u = i / all, a = i * gold + n * 1.7, j = i * 0.618 % 1, h = i < 3 ? 0.74 - i * 0.1 : 0.16 + 0.34 * (1 - u) * (0.5 + j), d = i < 3 ? 0.3 * Math.sqrt(i) : 0.34 + 0.72 * Math.sqrt(u) * (0.75 + j * 0.4); this.art.rocks.put(p.x + Math.cos(a) * d, p.y + (i > 2 && i < 6 ? 0.2 : -0.07 * h - 0.02), p.z + Math.sin(a) * d, h * 1.1, h, h, a * 3, 0.35 * Math.sin(i * 5), 0.35 * Math.cos(i * 3), i + n); } continue; }
      const R = w.s.kind === 'ice' ? this.art.ice : this.art.rocks, all = Math.round(4 + full), c = Math.max(1, Math.round(all * (0.25 + 0.75 * k))); for (let i = 0; i < c; i++) { const a = i * gold + n, d = 0.24 * Math.sqrt(i) + 0.05, h = (0.62 - d * 0.35) * (0.8 + (i * 0.618 % 1) * 0.5); R.put(p.x + Math.cos(a) * d, p.y + (i < 5 ? 0.18 : -0.06), p.z + Math.sin(a) * d, h * 1.05, h * (w.s.kind === 'ice' ? 1.7 : 1), h, a * 3, 0.3 * Math.sin(i * 5), 0.3 * Math.cos(i * 3)); } }
  }
  draw(M: Matter, H: Hands, dt: number, wind: V3) {
    this.time += dt; this.fast = (this.beat -= dt) <= 0; if (this.fast) this.beat = 0.06; this.water.begin(); this.vapour.begin(); this.mud.begin(); let floes = 0; this.wells(M, H);
    for (const b of M.bodies) { let t = this.born.get(b.id); if (t === undefined) this.born.set(b.id, t = this.time); const age = this.time - t; if (b.kind === 'earth' && b.flat) { const k = Math.min(1, b.t * 2.5); this.mud.put(b.p, spread(b) * (0.35 + 0.65 * Math.sqrt(k)) * 1.5, Math.min(1, b.t * 6) * Math.min(1, b.m * 3), b.id * 0.317 % 5); if (this.fast) H.stamp({ x: b.p.x, z: b.p.z, r: spread(b), wet: 0.3 }); } else if (b.flat && b.at === 'lying') { if (floes < FLOES) { const r = spread(b) * Math.min(1, 0.25 + age * 0 + b.t * 3.5), h = b.solid ? 0.2 : 0.05; this.m.compose(new Vector3(b.p.x, b.p.y - h * 0.5 + (b.solid ? Math.sin(this.time * 1.3 + b.id) * 0.012 : 0.03), b.p.z), this.q.setFromAxisAngle(UP, b.yaw), new Vector3(r, h, r)); this.floes.setMatrixAt(floes++, this.m); } if (this.fast) H.stamp({ x: b.p.x, z: b.p.z, r: spread(b) * 1.15, frost: 0.12 }); } else this.body(b, H); }
    if (this.born.size > 200) { const live = new Set(M.bodies.map(b => b.id)); for (const id of this.born.keys()) if (!live.has(id)) this.born.delete(id); }
    for (const [by, f] of M.flow) { const h = M.held(by); if (h && M.clock - f.at < 0.05) this.stream(f.kind, f.p, h, H); }
    this.gusts = this.gusts.filter(g => (g.t += dt) < 0.5); for (const g of this.gusts) this.blow(g, H);
    this.floes.count = floes; this.floes.visible = floes > 0; this.floes.instanceMatrix.needsUpdate = true; this.water.end(dt, H); this.vapour.end(dt, wind); this.mud.end();
  }
  private body(b: Body, H: Hands) {
    const r = girth(b.m), s = b.id * 0.317 % 5, T = this.time, held = b.at === 'held', sp = Math.hypot(b.v.x, b.v.y, b.v.z), still = held ? { x: b.v.x * 0.5, y: b.v.y * 0.5, z: b.v.z * 0.5 } : b.v;
    switch (b.kind) {
      case 'fire': {
        if (b.at === 'lying') { const R = spread(b), n = Math.max(1, Math.min(14, Math.round(R * R * 5))); for (let i = 0; i < n; i++) { const a = i * gold + s, d = R * 0.8 * Math.sqrt(i / n); H.flame({ x: b.p.x + Math.cos(a) * d, y: b.p.y, z: b.p.z + Math.sin(a) * d, size: (0.5 + 0.45 * Math.min(1, R) * (1 - d / (R + 0.01) * 0.6)) * Math.min(1, b.t * 6 + 0.3), power: Math.min(1, 0.6 + b.m * 0.3), seed: 1 + s + i * 0.173 }); } H.lamp({ ...b.p, y: b.p.y + 0.5 + R * 0.4 }, 0xff7a2c, 12 + b.m * 26, 8 + R * 4); if (this.fast) H.stamp({ x: b.p.x, z: b.p.z, r: R, heat: 0.09, mark: 0.03, press: 0.05 }); break; }
        // In the hand it is a knot of flames wound about a white heart; in the air it leaves itself behind.
        const back = sp > 3 && !held ? 7 : 0; for (let i = 0; i < 5; i++) { const a = T * 7 + i * 1.257 + s, k = r * 0.55; H.flame({ x: b.p.x + Math.cos(a) * k, y: b.p.y - r * 1.15 + Math.sin(a * 1.3) * k * 0.6, z: b.p.z + Math.sin(a) * k, high: true, size: r * (1.9 - i * 0.12), power: 1, seed: 1 + s + i * 0.211 }); }
        for (let i = 1; i <= back; i++) { const u = i * 0.016 * (1 + r); H.flame({ x: b.p.x - b.v.x * u, y: b.p.y - r * 0.9 - b.v.y * u, z: b.p.z - b.v.z * u, high: true, size: r * (2 - i * 0.2), power: 1 - i * 0.1, seed: 1 + s + i * 0.137 }); }
        H.lamp(b.p, 0xff8a34, held ? 10 + b.m * 9 : 14 + b.m * 22, 8 + b.m * 2); if (this.fast && !held) H.stamp({ x: b.p.x, z: b.p.z, r: r * 2, heat: 0.12, ripple: -0.03 }); break;
      }
      case 'water': {
        if (b.at === 'lying') { if (this.fast) H.stamp({ x: b.p.x, z: b.p.z, r: spread(b), wet: 0.25, press: 0.1, heat: -0.2 }); break; }
        this.water.put(b.p, r, still); const n = 3 + Math.round(b.m * 3); for (let i = 0; i < n; i++) { const a = T * (2.2 + i % 3 * 0.7) + i * gold + s, d = r * (1.25 + 0.3 * Math.sin(T * 3 + i)), y = Math.sin(a * 0.8 + i) * r * 0.9, u = held ? 0 : i * 0.012; this.water.put({ x: b.p.x + Math.cos(a) * d - b.v.x * u, y: b.p.y + y - b.v.y * u, z: b.p.z + Math.sin(a) * d - b.v.z * u }, r * (0.13 + (i * 0.618 % 1) * 0.2), still); } if (!held && this.fast) this.water.fling(b.p, 1, r, 0.6, H.floor(b.p.x, b.p.z, b.p.y), { x: b.v.x * 0.5, y: b.v.y * 0.4, z: b.v.z * 0.5 }); break;
      }
      case 'ice': case 'earth': {
        const R = b.kind === 'ice' ? this.art.ice : this.art.rocks, ice = b.kind === 'ice'; if (b.at === 'lying') { const w = spread(b), h = w * 2 * (ice ? 1.15 : 1); R.put(b.p.x, b.p.y - 0.06, b.p.z, w * 2.1, h, w * 2.1, b.yaw, 0, 0, b.id); if (b.m > 0.4) for (let i = 0; i < 3; i++) { const a = b.yaw + i * 2.1; R.put(b.p.x + Math.cos(a) * w * 0.75, b.p.y - 0.08, b.p.z + Math.sin(a) * w * 0.75, w * 0.9, h * (0.45 + i * 0.12), w * 0.9, a, 0.25, 0, b.id + i + 1); } if (ice && this.fast) H.stamp({ x: b.p.x, z: b.p.z, r: w * 1.6, frost: 0.05 }); break; }
        if (ice && b.m < 0.3) { R.put(b.p.x, b.p.y, b.p.z, r * 0.9, r * 4.2, r * 0.9, Math.atan2(-b.v.x, -b.v.z), -1.5708 + Math.atan2(b.v.y, Math.hypot(b.v.x, b.v.z))); if (this.fast) this.vapour.puff(b.p, 1, 0.1, 0.1, 0.25, 1.1, 0.5); break; }
        if (!ice) { // One stone, which tumbles as it flies and only shivers in the grip; crumbs come off it and fall as crumbs do. Several that wheeled about each other hung from nothing.
          const w = held ? Math.sin(T * 31 + s) * 0.03 : T * 5, k = r * 2.1; R.put(b.p.x, b.p.y - k * 0.5, b.p.z, k * 1.05, k, k * 0.95, held ? b.yaw : b.yaw + w * 0.3, w, held ? w * 0.7 : w * 0.4, b.id);
          if (this.fast && this.rand() < (held ? 0.3 : 0.5)) R.fling({ x: b.p.x, y: b.p.y - r * 0.8, z: b.p.z }, 1, 0.05, 0.4, H.floor(b.p.x, b.p.z, b.p.y), r * 0.6, { x: b.v.x * 0.4, y: held ? 0 : b.v.y * 0.4, z: b.v.z * 0.4 }); if (this.fast && !held) this.vapour.puff(b.p, 1, r * 0.8, 0.2, 0.18, 0.16, 0.7, { x: 0, y: -0.2, z: 0 }); break;
        }
        // A clutch of pieces that turn about one another and close as it grows.
        const n = 3 + Math.round(b.m * 2), w = held ? T * 1.4 : T * 6; for (let i = 0; i < n; i++) { const a = i * gold + s + w, d = r * (i ? 0.78 : 0), y = i ? (i / n - 0.5) * r * 1.3 : 0, k = r * (i ? 0.8 + (i * 0.618 % 1) * 0.5 : 1.7); R.put(b.p.x + Math.cos(a) * d, b.p.y + y - k * 0.5, b.p.z + Math.sin(a) * d, k, k * (ice ? 1.5 : 1.05), k, a, w * 0.6 + i, i * 1.3, i + b.id); } if (this.fast) this.vapour.puff(b.p, 1, r * 0.8, 0.2, ice ? 0.3 : 0.18, ice ? 0.7 : 0.16, 0.7, { x: 0, y: ice ? -0.5 : -0.2, z: 0 }); break;
      }
      case 'steam': { const R = spread(b), n = 7, k = Math.min(1, b.t * 3) * Math.min(1, b.m * 1.4); for (let i = 0; i < n; i++) { const a = i * gold + s + T * 0.12, d = R * 0.62 * Math.sqrt(i / n); this.vapour.put({ x: b.p.x + Math.cos(a) * d, y: b.p.y + 0.5 + (i * 0.618 % 1) * R * 0.9 + Math.min(1.2, b.t * 0.25), z: b.p.z + Math.sin(a) * d }, R * (0.62 + 0.25 * (i * 0.37 % 1)) * (0.5 + 0.5 * Math.min(1, b.t * 2.5)), k * 0.62, s + i * 0.7, 0.9); } }
    }
  }
  /** What is being taken runs to the hand along a rising, turning thread. */
  private stream(kind: Kind, from: V3, h: Body, H: Hands) {
    const to = h.p, d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z), n = Math.min(16, 6 + Math.round(d * 3)), T = this.time * 1.9, sx = (to.z - from.z) / (d + 0.01), sz = -(to.x - from.x) / (d + 0.01), at = (u: number, w: number): V3 => { const e = u * u * (3 - 2 * u) * 0.5 + u * 0.5, lift = Math.sin(u * 3.1416), a = u * 9 - this.time * 8 + w, k = 0.16 * lift; return { x: from.x + (to.x - from.x) * e + sx * Math.cos(a) * k, y: from.y + (to.y - from.y) * e + lift * 0.35 + Math.sin(a) * k, z: from.z + (to.z - from.z) * e + sz * Math.cos(a) * k }; };
    for (let i = 0; i < n; i++) { const u = (i / n + T) % 1, p = at(u, i % 2 * 3.14), q = at(Math.min(1, u + 0.04), i % 2 * 3.14), v = { x: (q.x - p.x) * 90, y: (q.y - p.y) * 90, z: (q.z - p.z) * 90 }, k = 1 - u * 0.55, j = i * 0.618 % 1;
      if (kind === 'fire') H.flame({ ...p, y: p.y - 0.16, high: true, size: (0.26 + j * 0.16) * k + 0.05, power: 0.95, seed: 1 + i * 0.19 }); else if (kind === 'water') this.water.put(p, (0.05 + j * 0.07) * k, v); else { const s = (0.07 + j * 0.13) * k; (kind === 'ice' ? this.art.ice : this.art.rocks).put(p.x, p.y, p.z, s, s * 1.5, s, i + this.time * 5, i * 2 + this.time * 7); } }
    if (kind === 'fire') H.lamp({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + 0.2, z: (from.z + to.z) / 2 }, 0xff7a2c, 14, 7); if (this.fast) { H.stamp({ x: from.x, z: from.z, r: 0.5, ripple: kind === 'water' ? -0.12 : 0, press: 0.2, heat: kind === 'fire' ? -0.2 : 0 }); if (kind === 'earth' || kind === 'ice') this.vapour.puff(from, 1, 0.25, 0.5, 0.3, kind === 'ice' ? 0.8 : 0.16, 0.8); }
  }
  /** The front of each gust bends what is behind it. */
  shimmer(): Shimmer[] { return this.gusts.map(g => { const u = g.t / 0.5, d = 0.8 + (1 - (1 - u) ** 2) * 7; return { p: new Vector3(g.p.x - Math.sin(g.yaw) * d, g.p.y + 0.5, g.p.z - Math.cos(g.yaw) * d), size: 0.8 + d * 0.3, power: 2.2 * (1 - u) * g.k, lift: 0.9 }; }); }
  /** The air goes over like a door: a low hard front of dust and streaks. */
  private blow(g: { p: V3; yaw: number; t: number; k: number }, H: Hands) {
    const fx = -Math.sin(g.yaw), fz = -Math.cos(g.yaw), u = g.t / 0.5, d = 0.6 + (1 - (1 - u) ** 2) * 7.4, fade = Math.min(1, u * 8) * (1 - u) * g.k, y = H.floor(g.p.x, g.p.z, g.p.y); for (let i = 0; i < 9; i++) { const w = (i / 8 * 2 - 1), a = g.yaw + w * 0.42, b = 2 + (i * 0.618 % 1) * 2.4, gx = -Math.sin(a), gz = -Math.cos(a); this.art.sheets.put('beam', 'wind', { x: g.p.x + gx * (d - b * 0.8), y: y + 0.4 + (i * 0.381 % 1) * 1.5, z: g.p.z + gz * (d - b * 0.8) }, a, b, 0.3 + (i * 0.73 % 1) * 0.35, fade * 0.7); }
    if (this.fast) for (let i = -2; i <= 2; i++) { const x = g.p.x + fx * d + fz * i * d * 0.16, z = g.p.z + fz * d - fx * i * d * 0.16; H.stamp({ x, z, r: 0.6, press: 0.35, ripple: -0.14 }); if (i % 2 === 0) this.vapour.puff({ x, y: y + 0.15, z }, 1, 0.35, 0.5, 0.22 * (1 - u), 0.45, 0.9, { x: fx * 5, y: 0.3, z: fz * 5 }); }
  }
  event(e: MatterEvent, H: Hands) {
    const p = e.p, y = H.floor(p.x, p.z, p.y);
    if (e.t === 'gust') this.gusts.push({ p: { ...p }, yaw: e.yaw, t: 0, k: e.strength });
    if (e.t === 'burst' || e.t === 'land') {
      const k = Math.sqrt(e.mass), d = { x: e.v.x * 0.2, y: 0, z: e.v.z * 0.2 };
      if (e.kind === 'water' && e.t === 'burst') { this.water.fling(p, Math.round(16 + 20 * k), 0.3 * k, 4 + k, y, d); this.vapour.puff(p, 2, 0.35 * k, 1, 0.3, 1.1, 0.7); H.stamp({ x: p.x, z: p.z, r: 1.1 * k, wet: 1, heat: -1.5, ripple: -0.35, press: 0.5 }); }
      if (e.kind === 'earth' && Math.hypot(e.v.x, e.v.y, e.v.z) > 1) { this.art.rocks.fling(p, Math.round(6 + 6 * k), 0.17 * k, 3.6, y, 0.4, d); this.vapour.puff({ ...p, y: y + 0.1 }, 5, 0.6 * k, 2, 0.5, 0.22, 1.8); H.stamp({ x: p.x, z: p.z, r: 0.8 * k, press: 0.95, mark: 0.9, ripple: -0.5 }); }
      if (e.kind === 'ice') { this.art.ice.fling(p, Math.round(5 + 9 * k), 0.16 * k, 4.4, y, 0.3, d); this.vapour.puff(p, 3, 0.4 * k, 1.2, 0.4, 1.3, 1.1); H.stamp({ x: p.x, z: p.z, r: 0.9 * k, frost: 0.7, ripple: -0.3 }); }
      if (e.kind === 'fire') { H.stamp({ x: p.x, z: p.z, r: 0.9 * k, heat: 1, mark: 0.6, ripple: -0.2 }); }
    }
    if (e.t === 'caught') this.art.after.push({ stuff: e.kind === 'steam' ? 'wind' : e.kind, kind: 'ring', p: { ...p, y: p.y - 0.4 }, yaw: 0, r: 0.2, h: 0.7, t: 0, life: 0.25, power: 0.8 });
    if (e.t === 'react' && (e.b === 'fire' && (e.a === 'water' || e.a === 'earth') || e.a === 'fire')) { const k = Math.sqrt(e.size); this.vapour.puff(p, e.a === 'earth' ? 3 : 7, 0.55 * k + 0.15, 2.4, 0.7, e.a === 'earth' ? 0.35 : 1.15, 1.6, { x: 0, y: 1.6, z: 0 }); H.stamp({ x: p.x, z: p.z, r: 0.8 * k + 0.2, wet: 0.6, heat: -1.5 }); }
    if (e.t === 'quenched') this.vapour.puff({ ...p, y: p.y + 0.4 }, 6, 0.5, 1.4, 0.7, 0.9, 1.8, { x: 0, y: 2, z: 0 });
    if (e.t === 'react' && e.a === 'earth' && e.b === 'water') { const k = Math.sqrt(e.size); this.water.fling(p, 14, 0.2 * k, 3, y, { x: 0, y: 1, z: 0 }); this.art.rocks.fling(p, 6, 0.1 * k, 2.2, y, 0.4, { x: 0, y: 1, z: 0 }); H.stamp({ x: p.x, z: p.z, r: 1.4 * k, wet: 1, press: 0.6, ripple: -0.3 }); }
    if (e.t === 'set') { this.vapour.puff(p, 9, e.r * 0.5, 1.6, 0.6, e.by === 'fire' ? 0.5 : 1.2, 1.8, { x: 0, y: 1.2, z: 0 }); this.art[e.by === 'fire' ? 'rocks' : 'ice'].fling(p, 10, 0.09, 2.6, y, 0.3, { x: 0, y: 1, z: 0 }); H.stamp(e.by === 'fire' ? { x: p.x, z: p.z, r: e.r, heat: 1, mark: 0.8, wet: -1 } : { x: p.x, z: p.z, r: e.r, frost: 1 }); }
    if (e.t === 'kindled') { H.stamp({ x: p.x, z: p.z, r: 0.8, heat: 0.8 }); }
    void this.rand; void float;
  }
  dispose() { this.water.dispose(); this.vapour.dispose(); this.mud.dispose(); this.floes.geometry.dispose(); }
}
