import { AdditiveBlending, BufferAttribute, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3, type BufferGeometry } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { rng } from '../../../sim/math.ts';
import { E } from '../../../sim/guardians/emperor/plan.ts';
import { ice, Mason, mx_noise_float, now, put, roof, section, sheet, swell, T, tone, trunk, turn, UP, V, wob, X1, Z1, type Q } from './place-stuff.ts';
const { attribute, float, normalize, select, sin, smoothstep, uniform, vec2, vec3 } = T;

/** How far the new ice has come down his side, and whether he is on his way down at all. */
export const lid = uniform(200) as Q, going = uniform(0) as Q;
/** Points of the carved world: the wall of the pit, and four of the dead. */
export async function carving(name: 'far' | 'dead'): Promise<BufferGeometry[]> {
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`assets/places/dis/${name}.glb`), all: Mesh[] = []; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if ((o as Mesh).isMesh) all.push(o as Mesh); });
  return all.sort((a, b) => a.name < b.name ? -1 : 1).map(o => { const q = o.geometry; for (const k of ['position', 'normal']) { const a = q.getAttribute(k), f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } q.setAttribute(k, new BufferAttribute(f, 3)); } q.applyMatrix4(o.matrixWorld); return q; });
}

/** The land about the lake: the ice heaved up on either hand, the ruin of it round his breast, and Cocytus going away flat to the wall of the pit. */
function land() {
  const M = new Mason(710), L = E.court.x, blk = (a: number, b: number, s: number) => wob(Math.floor(a) * 3.7 + 0.5, Math.floor(b) * 5.3 + 0.5, s);
  // What stops him is a wall 14 m high: it is drawn as slabs of the lake thrust up on end, each a little forward of the next, and never inside of it.
  const ridge = (n: number, at: (u: number) => { x: number; z: number; nx: number; nz: number }, s: number) => { const R = 15, len = n; sheet(M, n, R, (i, j) => { const { x, z, nx, nz } = at(i / n), k = blk(i / 3.3 + j * 0.11, 0, s), k2 = blk(i / 1.7, j / 2.6 + k, s + 3), top = 18.4 + k * 2.3 + wob(i * 0.13, 1, s) * 1.6 - Math.max(0, blk(i / 1.2, 5, s)) * 1.7, f = Math.min(1, j / 9), y = j <= 9 ? -4 + f * (top + 4) : top - (j - 9) ** 1.7 * 0.9, d = j <= 9 ? 0.75 - (k2 + 1) * 0.3 * Math.min(1, f * 3) - Math.max(0, blk(i / 4.1, j / 1.4, s + 5)) * 1.3 * Math.min(1, f * 2) - (j > 1 && j < 5 ? 0.55 + 0.5 * k : 0) : -(j - 9) * 3.2 - k2 * 1.5; return V(x + nx * d, y + (j > 9 ? k2 * 1.4 : 0), z + nz * d); }, { flip: false, crisp: 0.85, ao: (_, j) => 0.4 + 0.6 * Math.min(1, j / 6), edge: (i, j) => j > 7 && j < 11 ? 0.9 : 0.25 + 0.35 * Math.max(0, blk(i, j, 9)) }); void len; };
  ridge(130, u => ({ x: L, z: 82 + u * 272, nx: -1, nz: 0 }), 1); ridge(130, u => ({ x: -L, z: 354 - u * 272, nx: 1, nz: 0 }), 2); ridge(46, u => ({ x: -47 + u * 94, z: E.court.z0, nx: 0, nz: 1 }), 3); ridge(46, u => ({ x: 47 - u * 94, z: 348, nx: 0, nz: -1 }), 4);
  // The shore he comes in by.
  sheet(M, 30, 10, (i, j) => V(-42 + i * 2.8, 0.02 + (j === 0 ? -4 : 0), 317.9 + (j ? (j - 1) * 3.4 : 0)), { flip: true, edge: (_, j) => j < 2 ? 0.9 : 0 });
  const N = 104, c = (i: number) => { const a = i / N * 2 - 1; return (a * 0.4 + a ** 3 * 0.6) * 440; }, tr = trunk(0);
  sheet(M, N, N, (i, j) => { const x = c(i), z = c(j) + 60, far = Math.min(1, Math.max(0, (Math.hypot(x, z - 60) - 70) / 120)), r = Math.max(0, wob(x * 0.035, 3, z * 0.035)) ** 2, e = Math.max(0, wob(x * 0.012 + 5, 1, z * 0.012)); return V(x + wob(i, 1, j) * 1.2, -0.35 + r * (4 + far * 13) + e * far * 9 + wob(x * 0.2, 2, z * 0.2) * 0.35, z + wob(i, 7, j) * 1.2); }, { flip: true, crisp: 0.7, edge: (i, j) => Math.max(0, wob(c(i) * 0.035, 3, (c(j) + 60) * 0.035)) * 0.9, keep: (a, b) => { const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; return !(Math.abs(x) < 44 && z > 97 && z < 349) && (Math.abs(x) / tr.a) ** 3.6 + (Math.abs(z) / tr.b) ** 3.6 > 0.9; } });
  M.end(0.31); return M.geometry();
}

/** The roof of Hell, so high that it is only a darkness with an edge until it begins to come down. */
function vault() { const M = new Mason(711); sheet(M, 84, 26, (i, j) => { const t = i / 84 * Math.PI * 2, r = (j / 26) ** 0.8 * 470, x = Math.cos(t) * r, z = Math.sin(t) * r + 40, h = Math.max(0, wob(x * 0.021, 1, z * 0.021)), q = Math.max(0, wob(x * 0.055, 4, z * 0.055)); return V(x, 342 - (r / 470) ** 2.4 * 150 - h * 58 - q * q * 46 + wob(x * 0.11, 6, z * 0.11) * 7, z); }, { crisp: 0.8, flip: true }); M.end(0.7); return M.geometry(); }

/** One slab of broken ice, its foot at the origin, a metre wide and a metre high, thinning to its tip. Three uses: standing on the ridges, thrown up round him, and the teeth that close over Dante. */
function slab() { const M = new Mason(712); M.cut([[-0.5, -0.12], [0.46, -0.1], [0.52, 0.42], [0.2, 1], [-0.06, 0.82], [-0.42, 0.62]], -0.16, 0.16, { mat: 0, side: 0, bevel: 0.05, worn: 0.045, step: 0.42 }); M.end(0.5); return M; }
function blades() {
  const r = rng(713), a: number[] = [], b: number[] = [], c: number[] = [], add = (x: number, y: number, z: number, yaw: number, w: number, h: number, lean: number, mode: number, lag = 0) => { a.push(x, y, z, yaw); b.push(w, h, lean, r() * 0.99); c.push(mode, lag); }, L = E.court.x;
  for (let i = 0; i < 110; i++) { const s = i % 2 ? 1 : -1, z = 84 + r() * 268, h = 4 + r() ** 2 * 13; add(s * (L + 3.4 + r() * 9), 9 + r() * 4, z, -s * Math.PI / 2 + (r() - 0.5) * 1.3, h * (0.4 + r() * 0.5), h, 0.25 + r() * 0.5, 0); }
  for (let i = 0; i < 30; i++) { const h = 4 + r() ** 2 * 10; add((r() * 2 - 1) * 46, 9 + r() * 3, i % 3 ? 95 - r() * 5 : 353 + r() * 5, (i % 3 ? 0 : Math.PI) + (r() - 0.5), h * (0.4 + r() * 0.5), h, 0.2 + r() * 0.5, 0); }
  for (let i = 0; i < 60; i++) { const t = r() * Math.PI * 2, q = 110 + r() * 190, h = 5 + r() ** 2 * 22; add(Math.cos(t) * q * 1.1, -1, Math.sin(t) * q + 40, r() * 6.28, h * (0.4 + r() * 0.6), h, 0.3 + r() * 0.7, 0); if (Math.abs(a[a.length - 4]) < 60 && a[a.length - 2] > 60) a[a.length - 4] += a[a.length - 4] < 0 ? -70 : 70; }
  // What broke off the breakers, along their crests and round their feet.
  for (let i = 0; i < 90; i++) { const k = BREAKERS[i % 4], top = i % 3 === 0, u = (r() * 2 - 1) * (top ? 0.7 : 1.1), h = (top ? 5 : 4) + r() ** 2 * (top ? 12 : 17), t = k.t + k.w * u * 1.1, tr = trunk(20), p = top ? crest(k, u, 14, (i % 4) * 5.7 + 1, k.off) : V(0, 0, 0), q = section(tr.a + 18 + r() * 40, tr.b + 18 + r() * 40, t); add(top ? p.x : Math.cos(t) * q, top ? p.y - 1.5 : 0, top ? p.z : Math.sin(t) * q, Math.PI / 2 - t, h * (0.3 + r() * 0.4), h, 0.35 + r() * 0.6, 1, r()); }
  // Rubble in the drift at the foot of the walls, no higher than a knee.
  for (let i = 0; i < 56; i++) { const s = i % 2 ? 1 : -1, end = i % 5 === 0, h = 0.7 + r() * 1.5; add(end ? (r() * 2 - 1) * 41 : s * (L - 0.15 - r() * r() * 1.3), -0.12, end ? E.court.z0 + 0.3 + r() : 102 + r() * 214, r() * 6.28, h * (0.8 + r() * 0.9), h, 1.25 + r() * 0.2, 0); }
  for (let i = 0; i < 130; i++) { const y = 60 - i * 1.13, f = (r() * 2 - 1) * 1.75, h = 8 + r() * 6; add(E.flank.x + Math.cos(f) * 14, y, E.flank.z + Math.sin(f) * 10, 0, 2.4 + r() * 3, h, f, 2, r()); }
  const I = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), C = attribute('iC', 'vec2'), pos = attribute('position', 'vec3');
  const g = put(slab().geometry({ iA: { size: 4, data: a }, iB: { size: 4, data: b }, iC: { size: 2, data: c } }), ice(() => {
    const wave = C.x.equal(1), teeth = C.x.greaterThan(1.5), up = smoothstep(C.y.mul(0.35), C.y.mul(0.35).add(0.6), swell), grow = smoothstep(-13, 0.5, I.y.sub(C.y.mul(4)).sub(lid)).mul(going), k = select(teeth, grow, select(wave, up, float(1))).toVar(), q = pos.mul(vec3(B.x, B.y, B.x.mul(0.9))).mul(k);
    // The teeth lie across the way, from the crust in to his side; the others stand and lean out.
    const stand = (v: Q) => turn(turn(v, X1, B.z), UP, I.w), across = (v: Q) => turn(turn(v, Z1, float(1.75).add(B.w.sub(0.5).mul(0.5))), UP, B.z.negate()), f = (v: Q) => select(teeth, across(v), stand(v)); return { pos: f(q).add(vec3(I.x, I.y.mul(select(wave, swell, float(1))).sub(select(k.lessThan(0.01), float(500), float(0))), I.z)), X: f(X1), Y: f(UP), P: pos.mul(vec3(B.x, B.y, B.x)), seed: B.w, thin: float(0.7), glint: float(0) };
  }, { name: 'blades', lake: true, snow: 0.5, frost: 0.55, near: 5, window: true }), false); return g;
}
/** The lake that his fall threw up, and that froze as it stood: four breakers going out from him, each by itself, hollow before and torn along the crest, with lesser ones broken off before them. None stands before his breast. `t` the way it goes, `w` its half width in angle, `h` its height, `far` how far it leans, `off` how far out it stands. */
const BREAKERS = [{ t: 0.2, w: 0.5, h: 118, far: 1.35, off: 15 }, { t: Math.PI - 0.08, w: 0.44, h: 96, far: 1.1, off: 14 }, { t: -0.62, w: 0.36, h: 165, far: 1.55, off: 12 }, { t: -2.45, w: 0.42, h: 150, far: 1.5, off: 12 }];
/** [metres out from him, height of 60] from the outer foot, up the hollow, over the lip, and down the back. */
const WAVE = [[52, -1], [41, 1.5], [32, 5], [25, 11], [20, 19], [18, 28], [19, 37], [22, 45], [28, 52], [36, 57], [44, 59], [51, 57.5], [56, 53.5], [52, 58.5], [44, 62], [35, 61], [26, 55], [17, 46], [11, 35], [7, 21], [5, -1]];
/** A point of a breaker, `u` across it from -1 to 1. Everything that varies across it runs out along it, so that its lines all come from him. */
function crest(b: { t: number; w: number; h: number; far: number }, u: number, j: number, s: number, off = 0) {
  const [o, y] = WAVE[j], tr = trunk(20), lip = Math.max(0, 1 - Math.abs(j - 12) / 4.5), high = Math.min(1, j / 8), a = Math.abs(u), torn = 0.5 + 0.5 * wob(u * 9, s, 2), notch = Math.max(0, wob(u * 5.3, s, 7)), fang = (k: number, z: number) => { const x = u * k + wob(u * k * 0.7, s, z) * 0.7 + s; return 1 - Math.abs(x - Math.floor(x) - 0.5) * 2; }, whole = Math.pow(Math.max(0, 1 - a ** 1.7), 0.7), spire = fang(1.7, 3) * 0.75 + fang(4.6, 5) * 0.25, h = b.h / 60 * whole * (0.5 + 0.66 * spire * Math.min(1, j / 7) + 0.3 * (1 - Math.min(1, j / 7))), rib = fang(6.3, 11) * 6 + fang(15, 12) * 2.6, out = off + o * b.far * (0.55 + 0.45 * whole) + lip * (torn ** 2 * 10 - 5 - notch * 9 + wob(u * 31, s, 4) * 2.2) + rib * high * (j < 12 ? 1 : -1), t = b.t + b.w * u * (0.72 + o / 105), q = section(tr.a + out, tr.b + out, t);
  return V(Math.cos(t) * q, y * h + lip * (torn * 4 - notch * 10 + (spire ** 3 * 34 - 5 + fang(9, 8) ** 2 * 9) * b.h / 100) * whole + wob(u * 21, j * 0.5, s) * 0.8 * high * whole, Math.sin(t) * q);
}
function wave() {
  const M = new Mason(714), r = rng(78), one = (b: typeof BREAKERS[number], n: number, s: number, off: number) => {
    // Where it was thinnest the wind has gone through.
    sheet(M, n, WAVE.length - 1, (i, j) => crest(b, i / n * 2 - 1, j, s, off), { flip: true, crisp: 0.75, edge: (_, j) => Math.max(0, 1 - Math.abs(j - 12) / 3), ao: (_, j) => j < 9 ? 0.45 + 0.055 * j : 1, keep: (p, q) => { const x = (p.x + q.x) / 2, y = (p.y + q.y) / 2, z = (p.z + q.z) / 2; return !(y > b.h * 0.5 && wob(x * 0.13 + s, y * 0.15, z * 0.13) > 0.46); } });
    // The spray flew on, and froze as it fell.
    for (let k = 0; k < n * 0.7; k++) { const u = (r() * 2 - 1) * 0.86, p = crest(b, u, 12, s, off), t = b.t + b.w * u * 1.25 + (r() - 0.5) * 0.25, l = (2.5 + r() ** 2 * 12) * Math.min(1, b.h / 45), w = 0.1 + l * 0.022, up = r() * 0.7, at = (v: number) => V(p.x + Math.cos(t) * l * v * 0.8 - Math.cos(t) * 1.2, p.y + (up * v - (0.5 + up) * v * v * 1.5) * l, p.z + Math.sin(t) * l * v * 0.8 - Math.sin(t) * 1.2), S = 4; for (let g = 0; g < S; g++) { const A = at(g / S), B = at((g + 1) / S), c = (o: Vector3, v: number, i: number) => V(o.x + Math.cos(i * 2.094) * w * (1 - v) * Math.sin(t), o.y + Math.sin(i * 2.094) * w * (1 - v), o.z - Math.cos(i * 2.094) * w * (1 - v) * Math.cos(t)); for (let i = 0; i < 3; i++) { const a = c(A, g / S, i), d = c(A, g / S, i + 1), e = c(B, (g + 1) / S, i + 1), f = c(B, (g + 1) / S, i), ed = [0.8, 0.8, 0.9]; M.tri(a, d, e, 0, undefined, ed); if (g < S - 1) M.tri(a, e, f, 0, undefined, ed); } } }
  };
  BREAKERS.forEach((b, i) => { one(b, 84, i * 5.7 + 1, b.off); for (const k of [-1, 1]) one({ t: b.t + k * b.w * (0.45 + r() * 0.3), w: b.w * 0.42, h: b.h * (0.3 + r() * 0.2), far: 0.7, off: 0 }, 24, i * 5.7 + k + 3, b.off + 28 + r() * 14); });
  M.end(0.22); const p = attribute('position', 'vec3'), nr = attribute('normal', 'vec3'), e = attribute('aMt', 'vec3').z; return put(M.geometry(), ice(() => ({ pos: vec3(p.x, p.y.mul(swell).sub(swell.oneMinus().mul(1.6)), p.z), N: normalize(vec3(nr.x.mul(swell), nr.y.add(0.02), nr.z.mul(swell))), P: p.mul(vec3(1, 0.3, 1)), seed: float(0.22), thin: e.mul(e).mul(9).add(smoothstep(18, 95, p.y).mul(1.9)).add(0.15) }), { name: 'wave', lake: true, snow: 0.42, frost: 0.45, bright: 1.15, grain: 3.4 }), false);
}
/** Pale light standing in the fog behind him, so that he is first a shape: "far off a mill the wind is turning" (34.6). */
function backlight() { const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), q = T.uv().sub(0.5).mul(2), u = T.length(q.mul(vec2(1, 1.1)).add(vec2(0, 0.1))), smoke = mx_noise_float(vec3(q.x.mul(2.1), q.y.mul(1.7).sub(now.mul(0.02)), now.mul(0.03))).mul(0.3).add(0.8); m.colorNode = halo.mul(smoothstep(1, 0, u).pow(1.7)).mul(smoke); m.fog = false; m.name = 'emperor:halo'; const o = new Mesh(new PlaneGeometry(620, 420), m); o.position.set(0, 86, -150); o.renderOrder = -4; o.frustumCulled = false; return o; }
/** Its colour, which turns with the hour. */
export const halo = uniform(new Vector3(0.3, 0.36, 0.4)) as Q;

export class Rim {
  root = new Group(); /** Those round him that the hole and the wave belong to. */ wave = wave(); private high = put(vault(), ice(() => ({ pos: attribute('position', 'vec3'), seed: float(0.7), heat: roof.mul(smoothstep(0.2, 0.75, mx_noise_float(attribute('position', 'vec3').mul(0.013)).add(0.25))) }), { name: 'vault', stone: 1000, grain: 16 }), false, false); blades = blades(); land: Mesh; halo: Mesh;
  constructor() { const p = attribute('position', 'vec3'); this.land = put(land(), ice(() => ({ pos: p, seed: float(0.31), thin: smoothstep(6, 18, p.y).mul(0.8) }), { name: 'land', lake: true, dead: 2.2, snow: 0.85, carved: true, frost: 0.5, beds: 0.36 }), false); this.halo = backlight(); this.root.add(this.land, this.wave, this.high, this.halo); }
  /** "The wall so high": seen through a sea of cold air, shape and almost nothing else. */
  shut(g: BufferGeometry) { const m = new MeshBasicNodeMaterial(), P = T.positionLocal, B = attribute('color', 'vec4'), t = mx_noise_float(vec3(P.x.mul(0.02), P.y.mul(0.006), P.z.mul(0.02))).mul(0.5).add(0.5); m.colorNode = tone.air.mul(B.x.mul(B.x).mul(t.mul(1.5).add(0.6)).mul(1.5).add(0.3)).add(tone.air.mul(1.2).mul(smoothstep(0.35, 0.8, T.normalLocal.y)).mul(B.x)).add(vec3(0.5, 0.09, 0.02).mul(roof).mul(smoothstep(140, 330, P.y)).mul(B.x)); m.name = 'emperor:far'; const o = new Mesh(g, m); o.frustumCulled = false; this.root.add(o); }
}
void sin;
