import { AdditiveBlending, BufferAttribute, BufferGeometry, DataTexture, DynamicDrawUsage, Euler, Frustum, Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, PlaneGeometry, Quaternion, RGFormat, Sphere, TextureLoader, Vector3, type Camera, type Material, type Texture } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as TSL from 'three/tsl';
import { FIRE_Y, PLAN } from '../../../levels/heresy/plan.ts';
import { rng } from '../../../sim/math.ts';
import { mx_noise_float as soft } from '../../noise.ts';
import { readScan } from '../../skins/scans.ts';
import { UNSEEN } from '../../arena/place.ts';
import { noise } from './geo.ts';
import { LAND, U, alive, loadStone } from './matter.ts';
import { nearest } from './room.ts';
import type { FireMark } from '../../elements/index.ts';
import type { Tick } from '../types.ts';

/*
 * "The sepulchres make all the place uneven" (9.115): the plain of open tombs. Six tombs are carved, broken and lit from inside by
 * tools/places/heresy.py; this file sows them, lays the ash between them and gathers the light each one spills into one picture of the ground.
 */
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { attribute, cameraPosition, cameraViewMatrix, cross, dot, float, luminance, mix, normalize, normalWorldGeometry, positionGeometry, positionWorld, sin, smoothstep, texture, uv, varying, vec2, vec3, vec4 } = T;
const mx_noise_float = soft as N;
const DIR = 'assets/places/heresy/', KINDS = 6;
/** The plain, in metres, and how finely the light on its ash is drawn. */
const X0 = LAND.x, Z0 = LAND.z, WIDE = LAND.w, DEEP = LAND.d, PX = 0.32, PIT = { x: -318, z: -281, r: 74 };
/** What one tomb was baked with: metres of ground, pixels of it, and the brightest value kept. */
const SPILL = { size: 14, px: 192, top: LAND.top }, FIRE = 8;
const WARM = vec3(1, 0.3, 0.055);

const gap = (x: number, z: number) => { let n = 1e9; for (const s of PLAN.solids) n = Math.min(n, Math.hypot(Math.max(0, Math.abs(x - s.c.x) - s.h.x), Math.max(0, Math.abs(z - s.c.z) - s.h.z))); return n; };
/** Height of the ash. Low beside anything that can be stood on, since to fall there is death; then it climbs away like the seats of a theatre. */
export const ashAt = (x: number, z: number, near = gap(x, z)) => FIRE_Y + 1.5 + Math.min(9, Math.max(0, near - 7) * 0.13) + Math.min(14, Math.max(0, near - 90) * 0.11) + (noise(x * 0.045, 3, z * 0.045) * 2.6 + noise(x * 0.13, 8, z * 0.13) * 0.9) * Math.min(1, 0.25 + near / 30) + noise(x * 0.4, 1, z * 0.4) * 0.18;
interface Tomb { p: Vector3; q: Quaternion; k: number; kind: number; seed: number; near: number; yaw: number }
let sown: Tomb[] | null = null;
function sow(): Tomb[] {
  if (sown) return sown; const r = rng(77), out: Tomb[] = [], cells = new Map<string, Tomb[]>(), C = 9;
  for (let i = 0; i < 30000 && out.length < 2300; i++) {
    const x = X0 + 12 + r() * (WIDE - 30), z = Z0 + 12 + r() * (DEEP - 24); if (x > 2 && z > -140 || Math.hypot(x - PIT.x, z - PIT.z) < PIT.r + 5) continue;
    const near = gap(x, z), great = r() < 0.09, k = great ? 1.7 + r() * 0.8 : 0.9 + r() * 0.55, room = k * 2.5; if (near < 1 + k * 2.1) continue;
    const cx = Math.floor(x / C), cz = Math.floor(z / C); let ok = true;
    for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1 && ok; b++) for (const o of cells.get(`${cx + a},${cz + b}`) ?? []) if (Math.hypot(o.p.x - x, o.p.z - z) < room + o.k * 2.5) { ok = false; break; } if (!ok) continue;
    // They were laid in rows once, turned to the wall; the ground has moved since.
    const yaw = Math.round(noise(x * 0.012, 0, z * 0.012) * 3) * Math.PI / 2 + (r() - 0.5) * 0.5 + (r() < 0.12 ? r() * 3 : 0) + (r() < 0.5 ? Math.PI : 0), lean = r() < 0.18 ? 0.42 : 0.16;
    const t: Tomb = { p: new Vector3(x, ashAt(x, z, near) - r() ** 2 * 0.95 * k, z), q: new Quaternion().setFromEuler(new Euler((r() - 0.5) * lean, yaw, (r() - 0.5) * lean, 'YXZ')), k, kind: Math.floor(r() * KINDS), seed: r(), near, yaw };
    out.push(t); const key = `${cx},${cz}`; cells.set(key, [...cells.get(key) ?? [], t]);
  }
  return sown = out;
}
/** Fires that burn on the open ash (9.118: "flames between the tombs were scattered"), round everything the way of the game crosses. */
function loose(): { p: Vector3; size: number; seed: number }[] {
  const r = rng(5), out: { p: Vector3; size: number; seed: number }[] = [], tombs = sow();
  for (let i = 0; i < 6000 && out.length < 420; i++) { const s = PLAN.solids[Math.floor(r() * PLAN.solids.length)], x = s.c.x + (r() - 0.5) * (s.h.x * 2 + 34), z = s.c.z + (r() - 0.5) * (s.h.z * 2 + 34), n = gap(x, z); if (n < 2 || x > 3 && z > -140 || Math.hypot(x - PIT.x, z - PIT.z) < PIT.r + 5 || z > -62 && r() > 0.12) continue; if (tombs.some(t => Math.hypot(t.p.x - x, t.p.z - z) < t.k * 2.2) || out.some(o => Math.hypot(o.p.x - x, o.p.z - z) < 4)) continue; out.push({ p: new Vector3(x, ashAt(x, z, n) - 0.1, z), size: 0.8 + r() * r() * 2, seed: r() }); }
  return out;
}

const turn = (q: N, v: N) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
const ground = { at: (p: N) => LAND.map.sample(p.xz.sub(vec2(X0, Z0)).div(vec2(WIDE, DEEP))) as N };
const flick = (seed: N) => sin(U.fire.mul(7.3).add(seed.mul(60))).mul(0.09).add(sin(U.fire.mul(16.1).add(seed.mul(91))).mul(0.06)).add(1).mul(float(1).sub(U.still.mul(0.72))).mul(U.flare.mul(0.7).add(1));

/** The carved stone. Its slopes are baked in its own space, so near and thinned copies are lit alike; the scan adds the grain. */
function carved(n: N, l: N, grain: boolean): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), a = attribute('tAt', 'vec4'), q = attribute('tTurn', 'vec4'), s = varying(attribute('tSeed', 'float')), Q = normalize(varying(q)), local = varying(positionGeometry.mul(a.w)).add(s.mul(37));
  m.positionNode = turn(q, positionGeometry.mul(a.w)).add(a.xyz); const base = varying(a.y), k = varying(a.w), b = n.sample(uv()).xyz.mul(2).sub(1), own = normalize(vec3(b.x, b.z, b.y.negate())), li = l.sample(uv()), ao = li.x, fire = mix(li.z.mul(li.z).mul(0.5), li.y.mul(li.y).mul(FIRE), smoothstep(0.9, 1, li.z)), w = own.abs().pow(4), up = turn(Q, own);
  let slope = own, c: N = vec3(1), r: N = float(0.86); if (grain) { const g = readScan('rock', local, w.div(w.x.add(w.y).add(w.z)), mx_noise_float(local.mul(0.4)).mul(0.5).add(0.5), 2.1); slope = own.sub(g.g.sub(own.mul(dot(g.g, own))).mul(0.8)); c = mix(vec3(luminance(g.c)), g.c, 0.35); r = mix(float(0.7), g.r, 0.6); }
  const world = normalize(turn(Q, normalize(slope))), high = positionWorld.y.sub(base).div(k), broad = mx_noise_float(local.mul(0.33)).mul(0.5).add(0.5);
  // Ash settles on what faces the sky, soot climbs from the fire, damp dark rises from the ground.
  const dust = smoothstep(0.55, 0.95, up.y).mul(broad.mul(0.8).add(0.1)), soot = smoothstep(0.05, 0.55, fire).mul(0.5), foot = smoothstep(0.7, -0.1, high.add(broad.mul(0.5)));
  const tint = mix(vec3(0.21, 0.185, 0.165), vec3(0.36, 0.325, 0.29), s.mul(0.6).add(broad.mul(0.5))), stone = mix(tint.mul(c), vec3(0.3, 0.29, 0.285).mul(c.mul(0.4).add(0.6)), dust).mul(float(1).sub(soot)).mul(float(1).sub(foot.mul(0.55)));
  m.colorNode = stone.mul(ao.mul(0.6).add(0.4)); m.aoNode = ao.max(0.02); m.roughnessNode = r; m.normalNode = cameraViewMatrix.mul(vec4(world, 0)).xyz.normalize();
  const near = ground.at(positionWorld), warmth = near.x.mul(near.x).mul(SPILL.top), catches = float(0.55).sub(world.y.mul(0.45)).mul(smoothstep(3.4, 0, high)), on = alive(positionWorld.x);
  m.emissiveNode = stone.mul(WARM).mul(fire.mul(1.05).add(warmth.mul(catches).mul(ao).mul(1.1))).mul(flick(s)).mul(on); return m;
}
/** The burnt ground: scanned ash, coals where it still burns, and the firelight the tombs were baked with. */
function ash(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), p = positionWorld, n = normalWorldGeometry, slow = mx_noise_float(p.mul(0.07)).mul(0.5).add(0.5), patch = mx_noise_float(p.mul(0.31).add(5)).mul(0.5).add(0.5), g = readScan('earth', p, vec3(0, 1, 0), slow, 2.6), lum = luminance(g.c), q = ground.at(p), light = q.x.mul(q.x).mul(SPILL.top), shut = q.y;
  const base = mix(vec3(0.06, 0.054, 0.053), vec3(0.17, 0.155, 0.148), patch.mul(0.7).add(slow.mul(0.4))).mul(mix(vec3(lum), g.c, 0.4)).mul(shut);
  const world = normalize(n.sub(g.g.sub(n.mul(dot(g.g, n))).mul(1.15))); m.colorNode = base; m.aoNode = shut.max(0.02); m.roughnessNode = g.r.mul(0.35).add(0.55); m.normalNode = cameraViewMatrix.mul(vec4(world, 0)).xyz.normalize();
  const burnt = smoothstep(0.52, 0.8, mx_noise_float(p.mul(0.11).add(17)).mul(0.5).add(0.5).add(light.mul(0.25))), coal = smoothstep(0.75, 0.25, lum).mul(burnt).mul(sin(U.fire.mul(1.7).add(patch.mul(23))).mul(0.3).add(0.7));
  m.emissiveNode = base.mul(WARM).mul(light.mul(world.y.mul(0.5).add(0.75))).mul(7).mul(flick(slow)).add(vec3(1.3, 0.2, 0.02).mul(coal).mul(0.9).mul(float(1).sub(U.still.mul(0.6)))).mul(alive(p.x)); return m;
}
/** The coals at the bottom of each tomb. */
function coals(): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial(), a = attribute('tAt', 'vec4'), q = attribute('tTurn', 'vec4'), s = varying(attribute('tSeed', 'float')), p = varying(positionGeometry).mul(2.3).add(s.mul(50)); m.positionNode = turn(q, positionGeometry.mul(a.w)).add(a.xyz);
  const n = mx_noise_float(p).mul(0.5).add(0.5), v = mx_noise_float(p.mul(3.1).add(vec3(0, U.fire.mul(0.35), 0))).mul(0.5).add(0.5), h = smoothstep(0.35, 0.75, n.mul(0.6).add(v.mul(0.5))); m.colorNode = mix(vec3(0.16, 0.012, 0.003), vec3(3.2, 0.95, 0.14), h).mul(flick(s)).mul(alive(positionWorld.x)); return m;
}
/** Fires too far away for the simulated ones: a card each, its edge torn by noise that climbs. */
function distant(): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), a = attribute('tAt', 'vec4'), s = varying(attribute('tSeed', 'float')), c = uv(), to = cameraPosition.sub(a.xyz), side = normalize(cross(vec3(0, 1, 0), to)), d = varying(to.length());
  m.positionNode = a.xyz.add(side.mul(positionGeometry.x.mul(a.w).mul(1.9))).add(vec3(0, positionGeometry.y.mul(a.w).mul(s.mul(1.4).add(1.7)), 0));
  const rise = U.fire.mul(1.5), n = mx_noise_float(vec3(c.x.mul(3.1).add(s.mul(40)), c.y.mul(2.2).sub(rise), s.mul(9))).add(mx_noise_float(vec3(c.x.mul(7).add(s.mul(70)), c.y.mul(5).sub(rise.mul(1.9)), s.mul(5))).mul(0.5)), body = float(1).sub(c.x.sub(0.5).abs().mul(2.5)).sub(c.y.mul(0.95)).add(n.mul(0.75)), f = smoothstep(0, 0.6, body).mul(smoothstep(0, 0.1, c.y)).mul(smoothstep(1, 0.7, c.y));
  m.colorNode = mix(vec3(0.7, 0.07, 0.006), vec3(2.6, 0.95, 0.2), f.mul(f)).mul(f).mul(smoothstep(52, 74, d)).mul(smoothstep(240, 120, d)).mul(flick(s)).mul(alive(varying(a.x))); m.fog = false; return m;
}

/** One kind of stone drawn many times. The list is written again whenever the eye has moved. */
class Flock {
  readonly mesh: Mesh; private n = 0; private at: InstancedBufferAttribute; private q: InstancedBufferAttribute; private s: InstancedBufferAttribute; private g = new InstancedBufferGeometry(); private most: number;
  constructor(from: BufferGeometry, m: Material, most: number) {
    this.most = most;     this.at = new InstancedBufferAttribute(new Float32Array(most * 4), 4); this.q = new InstancedBufferAttribute(new Float32Array(most * 4), 4); this.s = new InstancedBufferAttribute(new Float32Array(most), 1); for (const a of [this.at, this.q, this.s]) a.setUsage(DynamicDrawUsage);
    this.g.setIndex(from.index); for (const k of ['position', 'normal', 'uv']) if (from.getAttribute(k)) this.g.setAttribute(k, from.getAttribute(k)); this.g.setAttribute('tAt', this.at); this.g.setAttribute('tTurn', this.q); this.g.setAttribute('tSeed', this.s); this.g.instanceCount = 0; this.mesh = new Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true;
  }
  begin() { this.n = 0; }
  put(p: Vector3, k: number, q: Quaternion, seed: number) { if (this.n >= this.most) return; const i = this.n++; this.at.setXYZW(i, p.x, p.y, p.z, k); this.q.setXYZW(i, q.x, q.y, q.z, q.w); this.s.setX(i, seed); }
  end() { this.g.instanceCount = this.n; for (const a of [this.at, this.q, this.s]) a.needsUpdate = true; }
}
const flat = (g: BufferGeometry, m: Matrix4) => { const p = g.getAttribute('position'), u = g.getAttribute('uv'), o = new BufferGeometry(), v = new Vector3(), P = new Float32Array(p.count * 3), V = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, i * 3); V[i * 2] = u.getX(i); V[i * 2 + 1] = u.getY(i); } o.setAttribute('position', new BufferAttribute(P, 3)); o.setAttribute('uv', new BufferAttribute(V, 2)); o.setIndex(g.index); o.computeVertexNormals(); return o; };

/** Adds up what every tomb throws on the ash and where it shuts out the sky. */
function lightAsh(image: CanvasImageSource): Texture {
  const c = document.createElement('canvas'); c.width = SPILL.px * KINDS; c.height = SPILL.px; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(image, 0, 0); const src = g.getImageData(0, 0, c.width, c.height).data;
  const w = Math.round(WIDE / PX), h = Math.round(DEEP / PX), sum = new Float32Array(w * h), shut = new Float32Array(w * h).fill(1);
  for (const t of sow()) {
    const R = SPILL.size / 2 * t.k * 1.42, cs = Math.cos(t.yaw), sn = Math.sin(t.yaw), i0 = Math.max(0, Math.floor((t.p.x - R - X0) / PX)), i1 = Math.min(w - 1, Math.ceil((t.p.x + R - X0) / PX)), j0 = Math.max(0, Math.floor((t.p.z - R - Z0) / PX)), j1 = Math.min(h - 1, Math.ceil((t.p.z + R - Z0) / PX));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = X0 + (i + 0.5) * PX - t.p.x, dz = Z0 + (j + 0.5) * PX - t.p.z, u = (dx * cs - dz * sn) / t.k / SPILL.size + 0.5, v = (dx * sn + dz * cs) / t.k / SPILL.size + 0.5; if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
      const s = (Math.floor(v * SPILL.px) * c.width + Math.floor(u * SPILL.px) + t.kind * SPILL.px) * 4, a = src[s] / 255, e = Math.min(1, Math.min(u, v, 1 - u, 1 - v) * 7); sum[j * w + i] += a * a * SPILL.top * e; shut[j * w + i] *= 1 - (1 - src[s + 1] / 255) * e;
    }
  }
  // Loose fires light the ash round them too.
  for (const f of loose()) { const R = 5 + f.size * 4; for (let j = Math.max(0, Math.floor((f.p.z - R - Z0) / PX)); j < Math.min(h, (f.p.z + R - Z0) / PX); j++) for (let i = Math.max(0, Math.floor((f.p.x - R - X0) / PX)); i < Math.min(w, (f.p.x + R - X0) / PX); i++) { const d = Math.hypot(X0 + i * PX - f.p.x, Z0 + j * PX - f.p.z), e = Math.max(0, 1 - d / R); sum[j * w + i] += f.size * 2.2 / (0.6 + (d / f.size) ** 2) * e * e; } }
  const px = new Uint8Array(w * h * 2); for (let i = 0; i < w * h; i++) { px[i * 2] = Math.sqrt(Math.min(1, sum[i] / SPILL.top)) * 255; px[i * 2 + 1] = shut[i] * 255; }
  const t = new DataTexture(px, w, h, RGFormat); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
function dunes(): BufferGeometry {
  const step = 3.1, nx = Math.ceil(WIDE / step), nz = Math.ceil(DEEP / step), P = new Float32Array((nx + 1) * (nz + 1) * 3), I: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = X0 + i * step, z = Z0 + j * step; P.set([x, ashAt(x, z), z], (j * (nx + 1) + i) * 3); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1, x = X0 + (i + 0.5) * step, z = Z0 + (j + 0.5) * step; if (Math.hypot(x - PIT.x, z - PIT.z) < PIT.r || x > 14 && z > -134) continue; I.push(a, c, b, b, c, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

export function plain(): Object3D {
  const g = new Group(), tombs = sow(), fires = loose(), up = new Quaternion();
  let after = () => {};
  // The nearest fires are simulated; whatever lies next to the road is worked out in full.
  const lit: { at: Vector3; f: FireMark; full: number; great: boolean; d: number }[] = [], light = (o: Object3D, size: number, full: number, great = false) => { const f: FireMark = { size, power: 0, great }; o.userData.fire = f; lit.push({ at: o.position, f, full, great, d: 0 }); g.add(o); };
  for (const t of tombs) if (t.near < 70) { const o = new Object3D(); o.position.set(0, 0.75 * t.k, 0).applyQuaternion(t.q).add(t.p); light(o, 1.05 * t.k, 0.75, t.near < 9); }
  for (const f of fires) { const o = new Object3D(); o.position.copy(f.p); light(o, f.size, 0.9); }
  let beat = 0; g.userData.tick = ((_time, _dt, sim) => { after(); if (beat++ % 10) return; nearest(lit, sim.player.p); }) satisfies Tick;
  const land = new Mesh(dunes(), ash()); land.receiveShadow = true; land.frustumCulled = false; g.add(land);
  g.userData.ready = (async () => {
    const tl = new TextureLoader(), get = async (n: string) => { const t = await tl.loadAsync(`${DIR}${n}.webp`); t.flipY = false; t.anisotropy = 4; return t; };
    const [file, n, l, spill] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}tombs.glb`), get('tombs-n'), get('tombs-l'), get('tombs-ash'), loadStone()]); LAND.map.value = lightAsh(spill.image as CanvasImageSource); spill.dispose();
    const fine = carved(texture(n), texture(l), true), rough = carved(texture(n), texture(l), false), ghost = new MeshBasicNodeMaterial(); ghost.colorWrite = ghost.depthWrite = ghost.depthTest = false; { const a = attribute('tAt', 'vec4'), q = attribute('tTurn', 'vec4'); ghost.positionNode = turn(q, positionGeometry.mul(a.w)).add(a.xyz); }
    const near: Flock[] = [], far: Flock[] = [], cast: Flock[] = []; file.scene.updateMatrixWorld(true);
    file.scene.traverse(o => { const m = o as Mesh; if (!m.isMesh) return; const name = /^(tomb|far)\d/.test(m.name) ? m.name : m.parent!.name, i = Number(name.slice(-1)), q = flat(m.geometry, m.matrixWorld); if (name.startsWith('tomb')) near[i] = new Flock(q, fine, 60); else { far[i] = new Flock(q, rough, 700); if (i % 3) return; const c = new Flock(q, ghost, 120); c.mesh.castShadow = true; c.mesh.receiveShadow = false; c.mesh.layers.set(UNSEEN); cast[i / 3] = c; /* two shapes will do for six shadows */ } });
    const bedG = new PlaneGeometry(1.8, 4, 3, 7).rotateX(-Math.PI / 2), P = bedG.getAttribute('position'); for (let i = 0; i < P.count; i++) P.setY(i, 0.72 + noise(P.getX(i) * 1.3, 2, P.getZ(i) * 1.3) * 0.3); const beds = new Flock(bedG, coals(), 1800), cards = new Flock(new PlaneGeometry(1, 1).translate(0, 0.5, 0), distant(), 2400); cards.mesh.renderOrder = 4;
    const all = [...near, ...far, ...cast, beds, cards], was = new Matrix4().makeScale(0, 0, 0), now = new Vector3(), view = new Matrix4(), seen = new Frustum(), ball = new Sphere(), lift = new Vector3(); let fresh = 0;
    // A list written half way through a picture may miss that picture; sending it once more costs nothing.
    after = () => { if (fresh-- > 0) for (const f of all) f.end(); };
    /** What the eye can see: the nearest carved in full, the rest thinned. */
    const fill = (camera: Camera) => {
      if (!('isPerspectiveCamera' in camera)) return; // the sun looks too, for its shadows, and must not choose what the eye gets
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (!was.elements.some((e, i) => Math.abs(e - view.elements[i]) > 0.004)) return; was.copy(view); fresh = 2; now.setFromMatrixPosition(camera.matrixWorld); seen.setFromProjectionMatrix(view, camera.coordinateSystem); for (const f of all) f.begin();
      const close: { t: Tomb; d: number }[] = [];
      for (const t of tombs) { const d = t.p.distanceTo(now); if (d > 240) continue; if (d < 46) cast[t.kind % 2].put(t.p, t.k, t.q, t.seed); ball.set(t.p, t.k * 4 + 2); if (!seen.intersectsSphere(ball)) continue; if (d < 50) close.push({ t, d: d / t.k }); else far[t.kind].put(t.p, t.k, t.q, t.seed); beds.put(t.p, t.k, t.q, t.seed); if (d > 52) cards.put(lift.set(0, 0.8 * t.k, 0).applyQuaternion(t.q).add(t.p), t.k, up, t.seed); }
      close.sort((a, b) => a.d - b.d).forEach(({ t }, i) => (i < 44 ? near : far)[t.kind].put(t.p, t.k, t.q, t.seed)); for (const f of fires) { const d = f.p.distanceTo(now); if (d > 52 && d < 260) cards.put(f.p, f.size * 1.3, up, f.seed); } for (const f of all) f.end();
    };
    land.onBeforeRender = (_r, _s, camera) => fill(camera); for (const f of all) { f.mesh.onBeforeRender = land.onBeforeRender; g.add(f.mesh); }
  })(); return g;
}
