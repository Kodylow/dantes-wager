import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, MeshBasicNodeMaterial, Object3D, PlaneGeometry, SphereGeometry, TubeGeometry, Vector2, Vector3, type Node } from 'three/webgpu';
import { abs, atan, cameraPosition, cos, dot, exp, float, length, max, mix, normalize, positionGeometry, positionLocal, positionWorld, sin, smoothstep, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { voices } from '../../../story/malebolge/voices.ts';
import { cloaked, dome, ease, engraved, flameGeo, flameMat, flatNormal, hash, ink, mesh, noise, num, rgb, stage, uv3, warp } from './sets-kit.ts';

type N = Node<'float'>;
const scene = voices.find(s => s.id === 'malebolge-ulysses')!;
/** Shots in order. The first three are at the flame, the rest are inside the tale. */
const Sh = { Ask: 0, Horn: 1, Into: 2, Home: 3, Open: 4, Pillars: 5, Brothers: 6, Consider: 7, Seed: 8, Wings: 9, Stars: 10, Mountain: 11, Storm: 12, Whirl: 13, Plunge: 14, Closed: 15 };
const WAVES: [number, number, number, number, number][] = [[0.3, 0.95, 0.11, 0.62, 0.8], [-0.7, 0.71, 0.19, 0.3, 1.1], [0.92, 0.38, 0.33, 0.15, 1.5], [-0.2, -0.98, 0.52, 0.08, 1.9]];

const strip = (g: BufferGeometry) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k); return o; };
export const join = (...g: BufferGeometry[]) => mergeGeometries(g.map(strip))!;
const tube = (pts: [number, number, number][], r: number, seg = 24, rad = 7, taper?: (t: number) => number) => { const c = new CatmullRomCurve3(pts.map(p => new Vector3(...p))), g = new TubeGeometry(c, seg, r, rad); if (taper) { const p = g.attributes.position; for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), k = taper(i / seg); for (let j = 0; j <= rad; j++) { const n = i * (rad + 1) + j; p.setXYZ(n, o.x + (p.getX(n) - o.x) * k, o.y + (p.getY(n) - o.y) * k, o.z + (p.getZ(n) - o.z) * k); } } } g.computeVertexNormals(); return g; };

const L = 10, sheer = (t: number) => 1.15 + 1.5 * Math.abs(t) ** 3.2, keel = (t: number) => -0.9 + 1.7 * Math.abs(t) ** 4, wide = (t: number) => 2.15 * Math.max(0, 1 - Math.abs(t) ** 2.8) ** 0.75;
/** A black ship, bow to -Z, 20 m. Lofted hull, curled ends, benches, mast and yard. */
function hull(): BufferGeometry {
  const nz = 48, ns = 18, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= nz; i++) for (let j = 0; j <= ns; j++) { const t = i / nz * 2 - 1, s = j / ns * 2 - 1, a = Math.abs(s); pos.push(wide(t) * Math.sign(s) * Math.sin(a * Math.PI / 2) ** 0.75 + 0.03 * Math.sign(s), keel(t) + (sheer(t) - keel(t)) * a ** 2.4, t * L); }
  for (let i = 0; i < nz; i++) for (let j = 0; j < ns; j++) { const a = i * (ns + 1) + j, b = a + ns + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  const rails = [-1, 1].map(s => tube(Array.from({ length: 13 }, (_, i) => { const t = i / 6 - 1; return [s * (wide(t) + 0.03), sheer(t), t * L]; }), 0.09, 60, 6));
  const deck = new BufferGeometry(), dp: number[] = []; for (let i = 0; i < 24; i++) { const a = (i / 24 * 2 - 1) * 0.9, b = ((i + 1) / 24 * 2 - 1) * 0.9, wa = wide(a) * 0.93, wb = wide(b) * 0.93, ya = 0.35 + (Math.abs(a) > 0.68 ? 0.7 : 0), yb = 0.35 + (Math.abs(b) > 0.68 ? 0.7 : 0); dp.push(-wa, ya, a * L, -wb, yb, b * L, wa, ya, a * L, wa, ya, a * L, -wb, yb, b * L, wb, yb, b * L); } deck.setAttribute('position', new BufferAttribute(new Float32Array(dp), 3)); deck.computeVertexNormals();
  const stern = tube([[0, 0.7, 9.2], [0, 2.4, 10.3], [0, 4.3, 10.5], [0, 5.5, 9.6], [0, 5.6, 8.5], [0, 5, 8.1]], 0.24, 40, 8, t => 1.1 - t * 0.75), bow = tube([[0, -0.3, -9.2], [0, 1.4, -10.3], [0, 3.1, -10.8], [0, 4.1, -10.4], [0, 4.2, -9.7]], 0.26, 36, 8, t => 1.1 - t * 0.7);
  const benches = Array.from({ length: 10 }, (_, i) => new CylinderGeometry(0.09, 0.09, wide((i - 4.5) * 0.12) * 1.8, 5).rotateZ(Math.PI / 2).translate(0, 0.85, (i - 4.5) * 1.2));
  const mast = new CylinderGeometry(0.1, 0.17, 9.4, 8).translate(0, 4.9, -0.6), yard = tube([[-4.6, 8.5, -0.8], [0, 8.8, -0.85], [4.6, 8.5, -0.8]], 0.1, 16, 6);
  const stays = [[0, 9.3, -0.6, 0, 2.6, -9.8], [0, 9.3, -0.6, 0, 2.6, 9.5], [-4.5, 8.5, -0.8, -1.8, 1.3, 4], [4.5, 8.5, -0.8, 1.8, 1.3, 4]].map(([a, b, c, d, e, f]) => tube([[a, b, c], [(a + d) / 2, (b + e) / 2 - 0.15, (c + f) / 2], [d, e, f]], 0.025, 8, 4));
  return join(g, ...rails, deck, stern, bow, ...benches, mast, yard, ...stays);
}
const sail = () => warp(new PlaneGeometry(9, 5.6, 40, 26), v => { const u = v.x / 4.5, w = (v.y + 2.8) / 5.6, x = v.x; v.x = x * (0.86 + 0.14 * w); v.z = -1.5 * (1 - u * u) * Math.sin(Math.PI * (0.12 + w * 0.88)) + Math.sin(x * 2.2) * 0.07 - 0.75; v.y += 5.85 + (w < 0.05 ? Math.abs(Math.sin(x * 1.4)) * 0.35 : 0); });
/** Sea disc, dense near the middle, that rides under the camera. */
function disc(): BufferGeometry { const nr = 170, na = 220, p: number[] = [0, 0, 0], ix: number[] = []; for (let i = 1; i <= nr; i++) { const r = 380 * (i / nr) ** 2.3 + i * 0.12; for (let a = 0; a < na; a++) { const t = a / na * Math.PI * 2; p.push(Math.cos(t) * r, 0, Math.sin(t) * r); } } for (let a = 0; a < na; a++) ix.push(0, 1 + (a + 1) % na, 1 + a); for (let i = 0; i < nr - 1; i++) for (let a = 0; a < na; a++) { const b = (a + 1) % na, s = 1 + i * na, q = s + na; ix.push(s + a, s + b, q + a, q + a, s + b, q + b); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
const crag = (r: number, h: number, seed: number, terrace = 0) => { const pts: Vector2[] = []; for (let i = 0; i <= 90; i++) { const t = i / 90, q = terrace ? Math.floor(t * terrace) / terrace * 0.75 + t * 0.25 : t; pts.push(new Vector2(Math.max(0.01, r * (terrace ? (1 - q) ** 0.8 : 1 - q * 0.35)), t * h)); } return warp(new LatheGeometry(pts, 72), v => { const k = 1 + noise(v.x / r * 2.2 + seed, v.y / h * 5, v.z / r * 2.2) * 0.32 + noise(v.x / r * 6, v.y / h * 14 + seed, v.z / r * 6) * 0.12; v.x *= k; v.z *= k; v.y += noise(v.x, seed, v.z) * h * 0.02; }); };

export function ulyssesSet() {
  const t = num(0), haze = num(0.13), rough = num(1), whirl = num(0), foam = num(0), sun = uv3(0, 0.2, -1), glow = num(0.5), org = uv3(0, 0, 0), lamp = uv3(0, 0, 0), lampK = num(1), ship = new Group(), tale = new Group(), gorge = new Group();
  const { root, g } = stage(scene, run); g.add(tale, gorge); tale.add(ship);

  // --- the sea ---
  const height = (x: N, z: N) => { let h: N = float(0) as unknown as N; for (const [dx, dz, k, a, s] of WAVES) h = h.add(sin(x.mul(dx).add(z.mul(dz)).mul(k).add(t.mul(s))).mul(a)) as unknown as N; return h.mul(rough) as unknown as N; };
  const hJs = (x: number, z: number) => { let h = 0; for (const [dx, dz, k, a, s] of WAVES) h += Math.sin((x * dx + z * dz) * k + t.value * s) * a; const r = Math.hypot(x, z); return h * rough.value - whirl.value / (1 + (r / 10) ** 2); };
  const sea = new MeshBasicNodeMaterial({ fog: false, side: DoubleSide }), lp = positionWorld.xz.sub(org.xz);
  { // displaced in local space; the disc only moves in x and z, so local + offset is the stage position
    const off = uv3(0, 0, 0), sx = positionLocal.x.add(off.x), sz = positionLocal.z.add(off.z), r2 = sx.mul(sx).add(sz.mul(sz)).div(100);
    sea.positionNode = vec3(positionLocal.x, height(sx as unknown as N, sz as unknown as N).sub(whirl.div(r2.add(1))), positionLocal.z); sea.userData.off = off;
    let gx: N = float(0) as unknown as N, gz: N = float(0) as unknown as N;
    for (const [dx, dz, k, a, s] of [...WAVES, [0.5, 0.86, 1.3, 0.045, 2.6], [-0.86, 0.5, 2.1, 0.03, 3.3]]) { const c = cos(lp.x.mul(dx).add(lp.y.mul(dz)).mul(k).add(t.mul(s))).mul(a * k); gx = gx.add(c.mul(dx)) as unknown as N; gz = gz.add(c.mul(dz)) as unknown as N; }
    const n = normalize(vec3(gx.mul(rough).negate(), 1, gz.mul(rough).negate())), view = normalize(cameraPosition.sub(positionWorld)), half = normalize(view.add(normalize(sun)));
    const far = length(cameraPosition.sub(positionWorld)), spec = max(dot(n, half), 0).pow(90).mul(glow).mul(1.5), slope = gx.mul(0.4).add(gz.mul(0.7)).mul(rough), rim = smoothstep(60, 330, far).mul(0.16);
    const rr = length(lp), ring = smoothstep(46, 6, rr).mul(smoothstep(0, 6, whirl)), swirl = rr.mul(1.1).add(atan(lp.y, lp.x).mul(16 / Math.PI)).add(t.mul(2.2));
    const lum = spec.add(slope.mul(0.55)).add(0.1).add(rim).add(ring.mul(sin(swirl.mul(0.39)).mul(0.2).add(0.2))).add(foam.mul(exp(abs(rr.sub(foam.oneMinus().mul(26))).negate().mul(0.7))).mul(0.8)) as unknown as N;
    const flat = lp.y.mul(0.55).add(lp.x.mul(0.16)).add(height(lp.x as unknown as N, lp.y as unknown as N).mul(2.4)) as unknown as N;
    const cool = ink(lum, flat, max(abs(length(vec2(lp.x, lp.y)).sub(0)).mul(0), far.mul(0.0021).add(far.mul(far).mul(0.000035))) as unknown as N, 0xc9cdd2, 0x05070b), spun = ink(lum, swirl as unknown as N, far.mul(0.0024) as unknown as N, 0xc9cdd2, 0x05070b);
    const d = lamp.sub(positionWorld), under = float(1).div(dot(d.xz, d.xz).mul(0.09).add(1)).mul(lampK).mul(0.6);
    sea.colorNode = mix(cool, spun, ring).add(vec3(...rgb(0xff8a34)).mul(under).mul(max(slope.add(0.45), 0)));
  }
  const water = mesh(disc(), sea, 0, 0, 0, tale); water.frustumCulled = false;
  const sky = dome(370, sun, glow, haze, 0.03); tale.add(sky);

  // --- the stars of the other pole, thick, with four that stand apart ---
  const sm = new MeshBasicNodeMaterial({ fog: false, transparent: true, blending: AdditiveBlending, depthWrite: false }); sm.colorNode = vec3(1, 0.96, 0.88).mul(smoothstep(1, 0.1, length(positionGeometry.xy))).mul(1.8);
  const NS = 900, stars = new InstancedMesh(new PlaneGeometry(2, 2), sm, NS), o = new Object3D();
  const cross4 = [[0.0, 0.62], [0.02, 0.36], [-0.1, 0.5], [0.09, 0.47]];
  for (let i = 0; i < NS; i++) { const az = i < 4 ? cross4[i][0] : hash(i) * Math.PI * 2, el = i < 4 ? cross4[i][1] : Math.asin(0.04 + 0.95 * hash(i + 0.5)); o.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(355); o.lookAt(0, 0, 0); o.scale.setScalar(i < 4 ? 2.6 : 0.5 + hash(i + 9) ** 5 * 1.3); o.updateMatrix(); stars.setMatrixAt(i, o.matrix); }
  stars.frustumCulled = false; tale.add(stars);
  const moonMat = new MeshBasicNodeMaterial({ fog: false, transparent: true, blending: AdditiveBlending, depthWrite: false }); { const r = length(positionGeometry.xy); moonMat.colorNode = vec3(1, 0.95, 0.84).mul(smoothstep(0.3, 0.27, r).mul(0.95).add(exp(r.mul(-4)).mul(0.22)).mul(smoothstep(1, 0.6, r))); }
  const moon = mesh(new PlaneGeometry(2, 2), moonMat, 0, 0, 0, tale); moon.scale.setScalar(52);

  // --- the ship ---
  const wood = engraved({ sun, sunK: 0.7, base: 0.14, lamp, lampK, lampR: 2.6, paper: 0xc4b79c }), cloth = engraved({ sun, sunK: 0.62, base: 0.2, lamp, lampK, lampR: 3.4, paper: 0xe4dcc6, along: positionWorld.y.mul(1.2).add(positionWorld.x.mul(0.3)) as unknown as N });
  mesh(hull(), wood, 0, 0, 0, ship); const sheet = mesh(sail(), cloth, 0, 0, 0, ship);
  const oars = new InstancedMesh(join(new CylinderGeometry(0.065, 0.065, 5.4, 6).rotateZ(Math.PI / 2).translate(2.0, 0, 0), new CylinderGeometry(0.26, 0.2, 1.5, 8).scale(1, 1, 0.25).rotateZ(Math.PI / 2).translate(5.1, 0, 0)), wood, 20); oars.frustumCulled = false; ship.add(oars);
  const men = new InstancedMesh(join(cloaked(1.35, { hunch: 0.28, seed: 2 }), tube([[-0.25, 1, 0], [-0.3, 0.8, -0.35], [-0.1, 0.8, -0.7]], 0.07, 8, 6), tube([[0.25, 1, 0], [0.3, 0.8, -0.35], [0.1, 0.8, -0.7]], 0.07, 8, 6)), cloth, 20); men.frustumCulled = false; ship.add(men);
  const hero = new Group(); mesh(join(cloaked(1.95, { hunch: 0.02, seed: 5, flare: 1.35 }), tube([[-0.28, 1.5, 0], [-0.5, 1.2, 0.05], [-0.42, 0.9, -0.22]], 0.08, 10, 7), tube([[0.27, 1.52, 0], [0.55, 1.62, -0.3], [0.62, 1.86, -0.85]], 0.08, 12, 7, a => 1.15 - a * 0.5)), cloth, 0, 0, 0, hero);
  const cape = mesh(warp(new PlaneGeometry(1.1, 1.6, 12, 18), v => { const d = (0.8 - v.y) / 1.6; v.z = 0.25 + d * 1.1 + Math.sin(v.x * 7 + d * 3) * 0.1 * d; v.x *= 0.6 + d * 0.8; v.y += 0.85; }), cloth, 0, 0, 0, hero); hero.position.set(0, 1.45, -7.5); ship.add(hero);
  // The stern lamp: the one warm thing on that sea, and the last to go.
  const lit = new MeshBasicNodeMaterial({ fog: false }); lit.colorNode = vec3(1, 0.55, 0.18).mul(lampK.mul(1.5)); const lantern = mesh(new SphereGeometry(0.17, 12, 10), lit, 0, 4.6, 8.05, ship);

  // --- landfalls ---
  const stone = engraved({ sun, sunK: 0.75, base: 0.09, paper: 0xb9b6ac, fadeFrom: 40, fadeTo: 330 }), pillars = new Group(); tale.add(pillars);
  mesh(crag(17, 74, 3), stone, -34, -4, -52, pillars); mesh(crag(20, 88, 8), stone, 37, -4, -60, pillars); mesh(crag(40, 34, 5), stone, -86, -4, -80, pillars); mesh(crag(46, 30, 12), stone, 96, -4, -92, pillars);
  const mount = engraved({ sun: uv3(-0.8, 0.5, 0.35), sunK: 0.34, base: 0.05, paper: 0x9aa3ae }), purgatory = mesh(crag(74, 150, 21, 8), mount, -14, -6, -300, tale);
  const spoutMat = new MeshBasicNodeMaterial({ fog: false, transparent: true, side: DoubleSide, depthWrite: false }); { const a = atan(positionLocal.z, positionLocal.x).mul(16 / Math.PI), c = positionLocal.y.mul(0.5).add(a).sub(t.mul(9)); const v = normalize(cameraPosition.sub(positionWorld)), f = abs(dot(flatNormal(), v)); spoutMat.colorNode = ink(sin(c.mul(0.39)).mul(0.25).add(0.33) as unknown as N, c as unknown as N, length(cameraPosition.sub(positionWorld)).mul(0.0016) as unknown as N, 0xb8bec6, 0x090b0f); spoutMat.opacityNode = f.mul(0.9).min(0.8).mul(smoothstep(120, 80, positionLocal.y)); spoutMat.positionNode = positionLocal.add(vec3(sin(positionLocal.y.mul(0.05).add(t.mul(0.7))).mul(5), 0, cos(positionLocal.y.mul(0.06).add(t.mul(0.6))).mul(4))); }
  const sp: Vector2[] = []; for (let i = 0; i <= 60; i++) { const q = i / 60; sp.push(new Vector2(2.2 + 9 * q * q + 26 * q ** 6 + 5 * (1 - q) ** 8, q * 122)); } const spout = mesh(new LatheGeometry(sp, 48), spoutMat, 0, 0, 0, tale); spout.renderOrder = 5; spout.frustumCulled = false;
  const rainMat = new MeshBasicNodeMaterial({ fog: false, transparent: true, blending: AdditiveBlending, depthWrite: false }); rainMat.colorNode = vec3(0.3, 0.33, 0.38).mul(smoothstep(0.5, 0, abs(positionGeometry.y))); const NR = 700, rain = new InstancedMesh(new PlaneGeometry(0.03, 1), rainMat, NR); rain.frustumCulled = false; tale.add(rain);

  // --- the gorge of flames ---
  const near = uv3(0, 0, 0), rock = engraved({ sun: uv3(-0.4, 0.7, 0.5), sunK: 0.16, base: 0.02, lamp: near, lampK: num(1.25), lampR: 5.5, warm: 0xff8d3c, paper: 0x8d97a6 });
  const wall = (x: number, z: number, w: number, h: number, yaw: number, seed: number) => { const q = warp(new PlaneGeometry(w, h, 90, 40), v => { v.z = noise(v.x * 0.22 + seed, v.y * 0.3, seed) * 2.6 + noise(v.x * 0.8, v.y * 0.7 + seed, 0) * 0.9 + Math.floor((v.y + h / 2) / 2.4) * -0.8; }); q.rotateY(yaw); q.translate(x, h / 2 - 1.5, z); return q; };
  const ground = warp(new PlaneGeometry(90, 90, 120, 120).rotateX(-Math.PI / 2), v => { v.y = noise(v.x * 0.35, 0, v.z * 0.35) * 0.5 + noise(v.x * 1.3, 4, v.z * 1.3) * 0.14 + Math.max(0, Math.abs(v.x) - 12) * 0.35; });
  const ledge = warp(new CylinderGeometry(4, 5.6, 5, 40, 14), v => { const k = 1 + noise(v.x * 0.5, v.y * 0.7, v.z * 0.5) * 0.18; if (v.y < 2.45) { v.x *= k; v.z *= k; } }); ledge.translate(-5.4, 0.5, 7.6);
  mesh(join(ground, wall(-15, -10, 60, 26, 1.35, 2), wall(17, -12, 60, 30, -1.3, 7), wall(0, -42, 70, 24, 0, 11), ledge), rock, 0, 0, 0, gorge);
  const ft = num(0), wave = num(1), fmat = flameMat(ft, wave, 1.15), small = flameMat(ft, num(0.6), 0.9), big = mesh(flameGeo(6.4, 0.95), fmat, -0.55, 0.1, -4, gorge), lesser = mesh(flameGeo(4.7, 0.75), fmat, 0.6, 0.1, -4.1, gorge); big.rotation.z = 0.1; lesser.rotation.z = -0.2;
  mesh(flameGeo(2.4, 1.35), fmat, 0, 0, -4, gorge);
  const shadeMat = new MeshBasicNodeMaterial({ fog: false }); shadeMat.colorNode = vec3(0.09, 0.012, 0.004); mesh(cloaked(2.3, { seed: 9 }), shadeMat, -0.45, 1.1, -4, gorge); mesh(cloaked(2, { seed: 4 }), shadeMat, 0.5, 0.8, -4.1, gorge);
  const NF = 90, flies = new InstancedMesh(flameGeo(1.7, 0.3, 14), small, NF); flies.frustumCulled = false; gorge.add(flies);
  const gsky = dome(300, uv3(0, 1, 0), num(0.02), 0.05, 0.01); gorge.add(gsky);

  const c0 = new Color(), v = new Vector3();
  function run(n: { i: number; u: number; t: number; cam: Vector3 }, time: number) {
    const inTale = n.i >= Sh.Home; tale.visible = inTale; gorge.visible = !inTale; root.getWorldPosition(v); org.value.copy(v); void c0;
    if (!inTale) {
      ft.value = time; wave.value = n.i === Sh.Ask ? 0.7 : 1 + Math.sin(time * 2.3) * 0.5 + (n.i === Sh.Horn ? n.u * 1.6 : 1.2); near.value.set(v.x, v.y + 3 + Math.sin(time * 9) * 0.15, v.z - 3.4 + Math.sin(time * 7) * 0.1); gsky.position.copy(n.cam);
      for (let i = 0; i < NF; i++) { const lane = hash(i) * 20 - 10, z = -9 - hash(i + 0.3) * 30 + Math.sin(time * 0.1 + i) * 1.5; o.position.set(lane + Math.sin(time * 0.16 + i * 2.4) * 2, 0.2, z); o.rotation.set(0, 0, 0); o.scale.setScalar(0.7 + hash(i + 5) * 0.9); o.updateMatrix(); flies.setMatrixAt(i, o.matrix); } flies.instanceMatrix.needsUpdate = true; return;
    }
    t.value = time; const storm = n.i >= Sh.Storm && n.i <= Sh.Plunge, i = n.i;
    rough.value = i === Sh.Closed ? 0.32 : i === Sh.Storm ? 1 + n.u * 1.3 : storm ? 1.7 : i === Sh.Wings ? 0.8 : 1; whirl.value = i === Sh.Whirl ? 5 + 9 * n.u : i === Sh.Plunge ? 14 - 5 * ease(0.6, 1, n.u) : i === Sh.Closed ? 5 * (1 - ease(0, 0.28, n.u)) : 0; foam.value = i === Sh.Closed ? Math.max(0, 1 - n.u * 1.6) : 0;
    const LIGHT: Partial<Record<number, [number, number, number]>> = { [Sh.Home]: [-0.35, 0.16, -1], [Sh.Open]: [0.75, 0.24, -0.9], [Sh.Pillars]: [0.12, 0.13, -1], [Sh.Brothers]: [0.1, 0.2, -1], [Sh.Consider]: [-0.22, 0.24, -1], [Sh.Seed]: [0.9, 0.3, 0.6], [Sh.Wings]: [-0.6, 0.5, -0.5], [Sh.Stars]: [0.95, 0.12, -0.7], [Sh.Mountain]: [0.6, 0.2, -0.9], [Sh.Closed]: [0.6, 0.18, -1] };
    sun.value.set(...(LIGHT[i] ?? [0.3, 0.6, -0.5])); glow.value = storm ? 0.16 : i === Sh.Stars ? 0.22 : i === Sh.Closed ? 0.35 : 0.6; haze.value = i === Sh.Stars || i === Sh.Closed ? 0.05 : 0.13;
    sky.position.copy(n.cam); stars.position.copy(n.cam); stars.visible = !storm; stars.rotation.y = i === Sh.Stars || i === Sh.Closed ? -0.3 : -0.9; moon.visible = !storm && i !== Sh.Wings; moon.position.copy(sun.value).normalize().multiplyScalar(340).add(n.cam); moon.lookAt(n.cam.x + v.x, n.cam.y + v.y, n.cam.z + v.z);
    water.position.set(n.cam.x, 0, n.cam.z); (sea.userData.off as typeof org).value.set(n.cam.x, 0, n.cam.z);
    pillars.visible = i === Sh.Pillars; purgatory.visible = i === Sh.Mountain || i === Sh.Storm || i === Sh.Closed; purgatory.position.set(i === Sh.Storm ? 40 : i === Sh.Closed ? 40 : -14, -6, -300);
    spout.visible = i === Sh.Storm || i === Sh.Whirl; spout.position.set(i === Sh.Storm ? 34 - 16 * n.u : 0, i === Sh.Storm ? -2 : -14, i === Sh.Storm ? -150 + 70 * n.u : 0); spout.scale.set(i === Sh.Whirl ? 1.6 : 1, 1, i === Sh.Whirl ? 1.6 : 1); spout.visible &&= i === Sh.Storm;
    // the ship: rides the swell, then is turned three times, then stands on her prow
    ship.visible = i !== Sh.Closed; const y = hJs(0, 0), slope = (hJs(0, 6) - hJs(0, -6)) / 12, roll = (hJs(2, 0) - hJs(-2, 0)) / 4; ship.rotation.set(-Math.atan(slope) * 0.8, 0, Math.atan(roll) * 0.5); ship.position.set(0, y * 0.8 + 0.1, 0);
    if (i === Sh.Whirl) { const a = Math.PI * 6 * (0.35 * n.u + 0.65 * n.u * n.u), r = 11 - 5 * n.u; ship.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); ship.position.y = hJs(ship.position.x, ship.position.z) + 0.4; ship.rotation.set(0.12, -a, 0.42); ship.rotation.order = 'YXZ'; }
    if (i === Sh.Plunge) { const k = ease(0, 0.6, n.u), d = ease(0.5, 1.05, n.u); ship.rotation.order = 'YXZ'; ship.rotation.set(-0.25 - k * 1.05, 0.5 + n.u * 0.5, 0.12); ship.position.set(0, -6 + k * 3 - d * 12.5, 0); }
    if (i === Sh.Open) ship.position.z = -14 * n.u; if (i === Sh.Pillars) ship.position.z = 6 - 16 * n.u;
    const pull = i === Sh.Whirl || i === Sh.Plunge ? 0 : i === Sh.Wings ? 1.5 : i >= Sh.Brothers && i <= Sh.Seed ? 0.25 : 1, ph = time * (i === Sh.Wings ? 2.6 : 1.9);
    for (let k = 0; k < 20; k++) { const s = k % 2 ? 1 : -1, row = Math.floor(k / 2), z = (row - 4.5) * 1.2, w = wide(z / L), lag = ph + row * 0.05; o.position.set(s * (w - 0.1), sheer(z / L) + 0.05, z); o.scale.set(1, 1, 1); o.rotation.set(0, (s > 0 ? 0 : Math.PI) + s * Math.sin(lag) * 0.36 * pull, 0); o.rotation.z = -0.25 + Math.cos(lag) * 0.15 * pull * 1; if (!pull) { o.rotation.z = 0.35 + hash(k) * 0.8; o.rotation.y += hash(k + 3) - 0.5; } o.rotation.order = 'YXZ'; o.updateMatrix(); oars.setMatrixAt(k, o.matrix);
      const rise = i === Sh.Seed ? ease(0.35 + row * 0.03, 0.75 + row * 0.03, n.u) : 0; o.position.set(s * w * 0.48, 0.38 + rise * 0.05, z + 0.35); o.rotation.set(-0.18 + Math.sin(lag) * 0.26 * pull * (1 - rise), i >= Sh.Brothers && i <= Sh.Seed ? 0 : Math.PI, 0); o.scale.set(1, 0.92 + rise * 0.38, 1); o.updateMatrix(); men.setMatrixAt(k, o.matrix); }
    oars.instanceMatrix.needsUpdate = men.instanceMatrix.needsUpdate = true;
    hero.visible = i !== Sh.Plunge; hero.rotation.y = i === Sh.Seed ? Math.PI - 0.35 : i === Sh.Consider ? Math.PI + 0.12 : 0; cape.rotation.x = Math.sin(time * 3) * 0.08; sheet.scale.z = 1 + Math.sin(time * 1.1) * 0.06;
    lampK.value = i === Sh.Closed ? Math.max(0, 0.9 - n.u * 1.7) : 0.9 + Math.sin(time * 11) * 0.06; if (i === Sh.Closed) lamp.value.set(v.x, v.y - 1.5 - n.u * 6, v.z); else { tale.updateWorldMatrix(true, true); lantern.getWorldPosition(lamp.value); }
    rain.visible = storm; if (storm) { for (let k = 0; k < NR; k++) { const f = (hash(k + 0.7) + time * 1.6) % 1; o.position.set(n.cam.x + (hash(k) - 0.5) * 50 + f * 8, n.cam.y + 14 - f * 28, n.cam.z + (hash(k + 0.4) - 0.5) * 50); o.rotation.set(0, Math.atan2(n.cam.x - o.position.x, n.cam.z - o.position.z), 0.28); o.scale.set(1, 1.6, 1); o.updateMatrix(); rain.setMatrixAt(k, o.matrix); } rain.instanceMatrix.needsUpdate = true; }
  }
  return root;
}
