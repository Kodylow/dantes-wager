/** The visible world of Dis. Everything hangs from one hub at the centre of the earth, and the hub makes the half turn. */
import { BufferAttribute, BufferGeometry, Color, FogExp2, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, PointLight, Quaternion, SphereGeometry, Vector3, type DirectionalLight, type Object3D, type Scene } from 'three/webgpu';
import { color, float, mix, mx_noise_float, normalize, positionLocal, sin, smoothstep, time, uv, vec3 } from 'three/tsl';
import type { Solid, V3 } from '../../../sim/types.ts';
import type { Sim } from '../../../sim/sim.ts';
import DIS, { armU, rents } from '../../../levels/dis.ts';
import { armAt, beyond, CENTRE, section, TOMB, tombR, trunk } from '../../../levels/dis/shape.ts';
import { chisel, facet, fbm, join, noise, ridge, sheet, type Block } from './geo.ts';
import { locks, lucifer, mesh, setRents, soul, type Tick } from './lucifer.ts';
import { BackSide, matter, type Matter } from './matter.ts';

type Rand = () => number;
/** Rotates with the pre-world, but is authored where the player will find it after the turn. */
const after = (o: Object3D) => { const flip = new Group(), up = new Group(); up.position.y = -CENTRE; flip.rotation.z = Math.PI; up.add(o); flip.add(up); return flip; };
const before = (o: Object3D) => { const g = new Group(); g.position.y = -CENTRE; g.add(o); return g; };
const parse = (s: Solid) => { const [side, what] = s.id.split(':'); return { side, what, b: { x: s.c.x, top: s.c.y + s.h.y, z: s.c.z, w: s.h.x * 2, h: s.h.y * 2, d: s.h.z * 2, yaw: s.yaw } as Block }; };

/** All collision, drawn: merged by matter and by place so that views stay cheap. */
function stones(r: Rand) {
  const m = matter(), a = new Group(), b = new Group(), bins = new Map<string, BufferGeometry[]>(), tufts: { x: number; y: number; z: number; ox: number; oz: number; s: number; side: string }[] = [];
  const bin = (side: string, what: string, p: Block, g: BufferGeometry) => { const k = `${side}|${what}|${Math.round(p.x / 90)}|${Math.round(p.z / 110)}|${side === 'b' ? Math.round(p.top / 45) : 0}`; (bins.get(k) ?? bins.set(k, []).get(k)!).push(g); };
  for (const s of DIS.solids) {
    const { side, what, b: q } = parse(s), home = side === 'b' ? 'b' : 'a'; if (what === 'void' || what === 'hide') continue;
    if (what === 'ice' && q.w > 80 && q.h > 20) { for (const e of [-1, 1]) bin(home, 'ice', q, facet(chisel({ ...q, z: q.z + e * (q.d / 2 - 0.7), d: 1.4 }, 0.8, 2.2))); continue; }
    const small = Math.min(q.w, q.d) < 2;
    if (what === 'fell') { bin(home, 'fell', q, chisel(q, 0.5, 0.8, 0.12)); const c = Math.cos(q.yaw), sn = Math.sin(q.yaw), n = Math.round((q.w + q.d) * 2.4); for (let i = 0; i < n; i++) { const f = i % 4, u = r() - 0.5, lx = f < 2 ? u * q.w : (f === 2 ? 0.5 : -0.5) * q.w, lz = f < 2 ? (f ? 0.5 : -0.5) * q.d : u * q.d, nx = f < 2 ? 0 : f === 2 ? 1 : -1, nz = f < 2 ? (f ? 1 : -1) : 0; tufts.push({ x: q.x + lx * c + lz * sn, z: q.z - lx * sn + lz * c, y: q.top - 0.12 - r() * Math.max(0.1, q.h - 2.6), ox: nx * c + nz * sn, oz: -nx * sn + nz * c, s: 0.55 + r() * 0.75, side: home }); } continue; }
    if (what === 'ice' && q.w < 6 && q.d < 1.5 && q.h > 3) { bin(home, 'ice', q, facet(chisel(q, 0.9, 0.7, 0.1))); for (let i = 0; i < 4; i++) { const w = 0.7 + r() * 1.1; bin(home, 'ice', q, facet(shard(q.x + (i - 1.5) * q.w / 3.6, q.top - 1.2, q.z, w, 1.8 + r() * 2.2, r))); } continue; }
    bin(home, what, q, facet(chisel(q, small ? 0.35 : what === 'rock' ? 1 : 0.85, what === 'sand' ? 2.4 : q.h > 9 && q.w > 60 ? 3 : 1.15, what === 'rock' ? 0.15 : 0)));
  }
  for (const [k, gs] of bins) { const [side, what] = k.split('|'); (side === 'b' ? b : a).add(mesh(join(gs), m[what as 'ice'])); }
  for (const side of ['a']) { const t = tufts.filter(q => q.side === side); a.add(locks(t.length, r, i => ({ p: new Vector3(t[i].x, t[i].y, t[i].z), out: new Vector3(t[i].ox, 0, t[i].oz), s: t[i].s }))); }
  return { a, b };
}
/** A splinter of ice, broad at the foot. */
function shard(x: number, y: number, z: number, w: number, h: number, r: Rand) { const lean = (r() - 0.5) * 0.5, tw = r() * 3; return sheet(5, 3, (u, v) => { const a = u * Math.PI * 2 + tw, k = w * 0.5 * (1 - v) * (0.8 + 0.3 * noise(u * 5, x, z)); return [x + Math.cos(a) * k + lean * v * h, y + v * h, z - Math.sin(a) * k * 0.6]; }, { closed: true, flat: true }); }

// ---- The lake ------------------------------------------------------------------------------------------------------------
function lake(r: Rand, m: Matter) {
  const g = new Group(), holes = (z: number) => (z < 300 && z > 295.6) || (z < 262 && z > 257.2) || (z < 240 && z > 207.4);
  for (const [z0, z1] of [[352, 300], [295.6, 262], [257.2, 240], [207.4, 37]]) { const pane = new Mesh(new PlaneGeometry(83.6, z0 - z1, 1, 1).rotateX(-Math.PI / 2).translate(0, 0.015, (z0 + z1) / 2), m.glass); pane.receiveShadow = true; pane.renderOrder = 2; g.add(pane, mesh(new PlaneGeometry(84, z0 - z1).rotateX(-Math.PI / 2).translate(0, -5.2, (z0 + z1) / 2), m.deep, false)); }
  g.add(mesh(new PlaneGeometry(84, 100).rotateX(-Math.PI / 2).translate(0, -21.6, 252), m.deep, false));
  // The rest of Cocytus, heaved and drifted, with the pit round him cut out of it.
  const far = sheet(150, 34, (u, v) => { const t = u * Math.PI * 2, { a, b } = trunk(0), s = section(a + 9, b + 9, t), q = s + (430 - s) * v ** 1.9, x = Math.cos(t) * q, z = Math.sin(t) * q; return [x, -0.12 + (v < 0.02 ? 0 : Math.max(0, 1.6 * fbm(x * 0.03, 0, z * 0.03) + 3.2 * Math.max(0, ridge(x * 0.021, 5, z * 0.021) - 0.55) * Math.min(1, v * 3))), z]; }, { closed: true, flip: true, flat: true, keep: (x, _, z) => !(Math.abs(x) < 47 && z > 37 && z < 354) });
  g.add(mesh(far, m.ice));
  const fins: BufferGeometry[] = []; for (let i = 0; i < 150; i++) { const s = i % 2 ? 1 : -1, z = 40 + r() * 315, x = s * (45 + r() ** 2 * 60); if (x < -36 && z < 178 && r() < 0.6) continue; fins.push(shard(x, -1, z, 3 + r() * 7, 5 + r() * (Math.abs(x) > 60 ? 22 : 11), r)); } for (let i = 0; i < 26; i++) fins.push(shard(-44 + i * 3.6, 6, 355 + r() * 3, 4 + r() * 4, 6 + r() * 12, r));
  g.add(mesh(join(fins), m.ice));
  // "Some prone are lying, others stand erect, / This with the head, and that one with the soles; / Another, bow-like, face to feet inverts" (34.13-15)
  const poses = [soul(0.1), soul(0.75, 0.15), soul(0.3, 1.25), soul(0.05, 0.05, 0.02)], Q = new Quaternion(), M = new Matrix4(), S = new Vector3(), P = new Vector3();
  poses.forEach((geo, k) => { const n = 150, im = new InstancedMesh(geo, m.shade, n); let c = 0; for (let i = 0; i < n; i++) { const z = 42 + r() * 306, x = (r() - 0.5) * 78; if (holes(z)) continue; const yaw = r() * 6.28; Q.setFromAxisAngle(P.set(0, 1, 0), yaw); if (k === 0) Q.multiply(new Quaternion().setFromAxisAngle(P.set(1, 0, 0), (r() < 0.5 ? 1 : -1) * 1.5)); if (k === 3 && r() < 0.6) Q.multiply(new Quaternion().setFromAxisAngle(P.set(1, 0, 0), Math.PI)); const s = 1.05 + r() * 0.25, up = Q.clone(), y = k === 0 ? -0.5 - r() * 1.3 : new Vector3(0, 1, 0).applyQuaternion(up).y < 0 ? -0.35 - r() * 1.6 : -2.2 - r() * 1.6; im.setMatrixAt(c++, M.compose(P.set(x, y, z), Q, S.setScalar(s))); } im.count = c; im.frustumCulled = false; g.add(im); });
  // Those on the spire, where the secret climb ends: near enough to see how they were folded.
  const near: BufferGeometry[] = []; [[34, 28.9, 167.6, 2, 1.3], [31.2, 27.6, 168.2, 1, 0.4], [36.9, 27.8, 168.6, 3, -0.6]].forEach(([x, y, z, k, w]) => near.push(poses[k].clone().scale(1.5, 1.5, 1.5).rotateY(w).translate(x, y, z)));
  g.add(mesh(join(near), m.shade)); const pane = new Mesh(sheet(8, 6, (u, v) => { const a = (u - 0.5) * 2.2; return [34 + Math.sin(a) * 6, 26 + v * 8 + noise(u * 5, v * 4, 1) * 0.5, 170.2 - Math.cos(a) * 3.2 + noise(u * 6, v * 5, 4) * 0.3]; }, { flat: true }), m.glass); pane.renderOrder = 3; g.add(pane);
  return g;
}

// ---- The pit, the hollow at the centre ------------------------------------------------------------------------------------
/** "Between the thick hair and the frozen crust": crust down to the hollow, then the hollow itself, the same shape above and below the centre. */
function pit(m: Matter, r: Rand) {
  const ice = new Group(), stone = new Group(), wall = (sgn: 1 | -1) => { const top = sgn > 0 ? 0.1 : CENTRE - 42; return sheet(110, 44, (u, v) => { const t = u * Math.PI * 2, k = v < 0.45 ? 0 : (v - 0.45) / 0.55, y = v < 0.45 ? -42 * v / 0.45 : -42 - 42 * (1 - Math.cos(k * Math.PI / 2)) * 1; const yy = v < 0.45 ? y : CENTRE + 42 * Math.cos(k * Math.PI / 2), { a, b } = trunk(Math.max(yy, -46)); const s = section(a + 9, b + 9, t), wide = s + (118 - s) * Math.sin(k * Math.PI / 2) ** 0.8, q = wide + (v < 0.03 ? 0 : 1.7 * ridge(Math.cos(t) * 5, yy * 0.11, Math.sin(t) * 5) + 0.9 * fbm(Math.cos(t) * 12, yy * 0.3, Math.sin(t) * 12) + k * 6 * fbm(Math.cos(t) * 4, yy * 0.05, Math.sin(t) * 4)); const Y = sgn > 0 ? yy : 2 * CENTRE - yy; return [Math.cos(t) * q, sgn < 0 && v < 0.45 ? Math.min(Y, top) : Y, Math.sin(t) * q]; }, { closed: true, flip: sgn < 0, flat: true, keep: sgn < 0 ? (_x, y) => y > CENTRE - 43 : undefined }); };
  ice.add(mesh(wall(1), m.ice)); stone.add(mesh(wall(-1), m.rock));
  // Icicles under the crust. After the turn they stand like spears.
  const drops: BufferGeometry[] = []; for (let i = 0; i < 210; i++) { const t = r() * 6.283, k = r() ** 0.7 * 0.8, { a, b } = trunk(-42), s = section(a + 12, b + 12, t), q = s + (112 - s) * k, y = -43 - (1 - Math.sqrt(1 - (k * 0.94) ** 2)) * 26, l = 3 + r() ** 2 * 15; const g = shard(0, 0, 0, 1 + l * 0.13, l, r); g.rotateX(Math.PI); g.translate(Math.cos(t) * q, y + 2, Math.sin(t) * q); drops.push(g); } ice.add(mesh(join(drops), m.ice, false));
  // "The point to which things heavy draw from every side" (34.110-111): what has fallen here has nowhere further to fall.
  const chips = new InstancedMesh(facet(chisel({ x: 0, top: 0.5, z: 0, w: 1, h: 1, d: 0.8, yaw: 0 }, 0.9, 0.5)), m.rock, 420), M = new Matrix4(), Q = new Quaternion(); for (let i = 0; i < 420; i++) { const t = r() * 6.283, q = 46 + r() ** 0.7 * 50, y = CENTRE + (r() - 0.5) * (r() - 0.5) * 60; Q.setFromAxisAngle(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), r() * 6); chips.setMatrixAt(i, M.compose(new Vector3(Math.cos(t) * q, y, Math.sin(t) * q * 0.95), Q, new Vector3().setScalar(0.25 + r() ** 4 * 5))); } chips.computeBoundingSphere();
  return { ice, stone, chips };
}

// ---- The other side ---------------------------------------------------------------------------------------------------------
const DOOR = new Vector3(79, TOMB.foot + 5, 48);
/** "Not any palace corridor ... but dungeon natural" (34.97-98): the cave his legs stand up into. */
function cavern(m: Matter, r: Rand) {
  const g = new Group(), rad = (t: number) => { const c = Math.cos(t), s = Math.sin(t); return 15 * c + Math.sqrt(15 * 15 * c * c - 225 + 80 * 80) + 0 * s; };
  const shell = sheet(110, 46, (u, v) => { const t = u * Math.PI * 2, { a, b } = trunk(-42), hole = section(a + 5.5, b + 7, t), far = rad(t); let q: number, y: number; if (v < 0.35) { const k = v / 0.35; q = hole + (far - hole) * k; y = TOMB.foot - 2.2 + (k < 0.03 ? 0 : 1.6 * fbm(Math.cos(t) * q * 0.07, 0, Math.sin(t) * q * 0.07) + 5 * k ** 5); } else { const k = (v - 0.35) / 0.65; q = far * Math.cos(k * Math.PI / 2) ** 0.55; y = TOMB.foot + 3 + 116 * Math.sin(k * Math.PI / 2); q += 5 * fbm(Math.cos(t) * 4, y * 0.06, Math.sin(t) * 4) + 2.6 * ridge(Math.cos(t) * 9, y * 0.1, Math.sin(t) * 9); } return [Math.cos(t) * q, y, Math.sin(t) * q]; }, { closed: true, flip: true, flat: true, keep: (x, y, z) => Math.hypot(x - DOOR.x, y - DOOR.y, z - DOOR.z) > 9.5 });
  g.add(mesh(shell, m.rock));
  const teeth: BufferGeometry[] = []; for (let i = 0; i < 120; i++) { const t = r() * 6.283, { a, b } = trunk(-42), h = section(a + 14, b + 14, t), q = h + r() * Math.max(2, rad(t) - h - 6), x = Math.cos(t) * q, z = Math.sin(t) * q; if (z > 32 && x > 8) { if (r() < 0.75 || z < 58 && x > 16) continue; } teeth.push(shard(x, TOMB.foot - 3, z, 3 + r() * 6, 3 + r() ** 2 * 17, r)); } g.add(mesh(join(teeth), m.rock));
  const tunnel = sheet(26, 16, (u, v) => { const t = u * Math.PI * 2, x = 74 + v * 31, q = 9.4 + 1.6 * ridge(Math.cos(t) * 2, x * 0.2, Math.sin(t) * 2); return [x, TOMB.foot + 4.4 + Math.sin(t) * q * (Math.sin(t) < 0 ? 0.9 : 0.85), 48 + Math.cos(t) * q]; }, { closed: true, flat: true }); const t2 = new Mesh(tunnel, sided(m.rock)); t2.receiveShadow = true; g.add(t2);
  return g;
}
const twoSided = new Map<object, object>(); const sided = <T extends Matter['rock']>(m: T): T => { let q = twoSided.get(m) as T | undefined; if (!q) { q = m.clone() as T; q.side = 2; twoSided.set(m, q); } return q; };
/** "A place there is below ... Which not by sight is known, but by the sound / Of a small rivulet" (34.127-130). */
function tomb(m: Matter) {
  const g = new Group(), { x: X, z: Z, foot, lip } = TOMB, top = lip - 3;
  const shaft = sheet(72, 84, (u, v) => { const t = u * Math.PI * 2, y = foot - 4 + (top + 2.4 - foot + 4) * v, r0 = tombR(y) + 0.6, flute = 1.1 * Math.max(0, ridge(t * 4 / 6.283 * 6 + y * 0.07, y * 0.05, 3)), end = v > 0.985 ? 0 : 1, q = Math.max(v > 0.97 ? 8.4 : r0, r0 + end * (flute + 1.1 * fbm(Math.cos(t) * 5, y * 0.12, Math.sin(t) * 5))); return [X + Math.cos(t) * (v === 1 ? 8.6 : q), y, Z + Math.sin(t) * (v === 1 ? 8.6 : q)]; }, { closed: true, flat: true, keep: (x, y) => !(x < X - 20 && y < foot + 13 && Math.abs(0) < 1 && inDoor(x, y)) });
  function inDoor(x: number, y: number) { return x < X - 24.5 && y > foot - 2 && y < foot + 11; }
  const s = new Mesh(shaft, sided(m.rock)); s.receiveShadow = true; g.add(s);
  const pool = mesh(new SphereGeometry(27, 40, 8, 0, 6.3, 0, 0.5).scale(1, 0.0001, 1).translate(X, foot - 2.9, Z), m.water, false); g.add(pool);
  // The stream: it "winds about and slightly falls", down the wall, from the rim to the pool.
  const fall = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: 2 }); { const f = mx_noise_float(vec3(uv().x.mul(9), uv().y.mul(70).add(time.mul(2.6)), 0)).mul(0.5).add(0.5); fall.colorNode = mix(color(0x24343d), color(0xaec6cf), f); fall.opacityNode = f.mul(0.55).mul(sin(uv().x.mul(3.1416))); }
  const a = -0.55, stream = sheet(3, 90, (u, v) => { const y = lip - 3 - v * (lip - foot - 0.5), t = a + 0.16 * Math.sin(y * 0.13) + (u - 0.5) * 0.09, q = tombR(y) - 0.9 + 0.4 * Math.sin(y * 0.4); return [X + Math.cos(t) * q, y, Z + Math.sin(t) * q]; }); { const uvs: number[] = []; for (let j = 0; j <= 90; j++) for (let i = 0; i <= 3; i++) uvs.push(i / 3, 1 - j / 90); stream.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); } g.add(new Mesh(stream, fall));
  // Starlight standing in the shaft.
  const beam = matter().glow.clone(); beam.colorNode = color(0x7f9fd0).mul(uv().y.pow(2)).mul(0.1).mul(smoothstep(0, 0.5, sin(uv().x.mul(Math.PI)))); const shaftLight = new Mesh(sheet(24, 1, (u, v) => { const t = u * Math.PI * 2, q = 13 - 5.2 * v; return [X + Math.cos(t) * q, foot + 20 + (lip - foot - 22) * v, Z + Math.sin(t) * q]; }), beam); { const uvs: number[] = []; for (let j = 0; j <= 1; j++) for (let i = 0; i <= 24; i++) uvs.push((i / 24 * 6) % 1, j); shaftLight.geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); } g.add(shaftLight);
  return g;
}
/** The shore of the southern hemisphere before dawn: the sea, the mountain, and "the beauteous things that Heaven doth bear". */
function shore(m: Matter, r: Rand) {
  const g = new Group(), X = TOMB.x, Z = TOMB.z, L = TOMB.lip;
  g.add(mesh(sheet(40, 5, (u, v) => { const t = u * Math.PI * 2, q = v === 0 ? 8.5 : 8.7 + v * 5; return [X + Math.cos(t) * q, v === 0 ? L - 1.6 : L + 0.03 + (v < 0.3 ? -0.05 * noise(t * 3, 1, 1) : 0), Z + Math.sin(t) * q]; }, { closed: true, flip: true, flat: true }), m.sand));
  const isle = sheet(90, 14, (u, v) => { const t = u * Math.PI * 2, q0 = section(44, 27, t), q = q0 * (0.93 + v * 0.75) + v * 5 * fbm(Math.cos(t) * 3, 0, Math.sin(t) * 3), y = L - 0.35 - 9.5 * v ** 1.3 + (v > 0.05 ? 1.1 * ridge(Math.cos(t) * q * 0.12, 2, Math.sin(t) * q * 0.12) : 0); return [X + 16 + Math.cos(t) * q, y, Z + Math.sin(t) * q]; }, { closed: true, flip: true, flat: true }); g.add(mesh(isle, m.rock));
  const sea = new MeshBasicNodeMaterial({ fog: false }); { const p = positionLocal, w = mx_noise_float(vec3(p.x.mul(0.09), p.z.mul(0.035), time.mul(0.22))).add(mx_noise_float(vec3(p.x.mul(0.4), p.z.mul(0.15), time.mul(0.5))).mul(0.5)), far = smoothstep(40, 420, p.xz.length()), east = smoothstep(-0.2, 1, normalize(p).x); sea.colorNode = mix(color(0x04080f), mix(color(0x101c33), color(0x7a4a3a), east.pow(3)), far).add(color(0x8fa9d8).mul(smoothstep(0.55, 0.95, w)).mul(mix(float(0.1), float(0.35), east))); }
  g.add(new Mesh(sheet(64, 16, (u, v) => { const t = u * Math.PI * 2, q = 20 + 470 * v ** 1.6; return [Math.cos(t) * q, 0, Math.sin(t) * q]; }, { closed: true, flip: true }).translate(0, 0, 0), sea)); g.children[g.children.length - 1].position.set(X + 16, L - 8, Z);
  const sky = new MeshBasicNodeMaterial({ side: BackSide, fog: false, depthWrite: false }); { const d = normalize(positionLocal), h = d.y, east = smoothstep(-0.3, 1, d.x.mul(0.94).add(d.z.mul(-0.34))), glow = smoothstep(0.42, -0.06, h).mul(east.pow(2.4)); const milk = smoothstep(0.0, 0.9, mx_noise_float(d.mul(3.1)).add(1).mul(0.5).mul(smoothstep(0.5, 0.0, d.z.mul(0.8).add(d.y.mul(0.25)).add(d.x.mul(0.2)).abs()))); sky.colorNode = mix(color(0x02040c), color(0x14264a), smoothstep(0.75, -0.05, h)).add(color(0x243656).mul(milk.mul(0.55))).add(color(0x5f86a8).mul(glow.mul(0.5))).add(color(0xe8956a).mul(glow.pow(3).mul(0.75))); }
  const dome = new Mesh(new SphereGeometry(495, 40, 24), sky); dome.position.set(X + 16, L - 8, Z); dome.renderOrder = -3; dome.frustumCulled = false; g.add(dome);
  const star = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: 2 }); { const q = uv().sub(0.5).length().mul(2); star.colorNode = color(0xdfe8ff).mul(smoothstep(1, 0, q).pow(3)); }
  const quad = new PlaneGeometry(1, 1), S = new Vector3(), M = new Matrix4(), Q = new Quaternion(), n = 2300, stars = new InstancedMesh(quad, star, n), F = new Vector3(0, 0, 1), V = new Vector3(); for (let i = 0; i < n; i++) { const four = i < 4, t = r() * 6.283, y = r() ** 0.8; if (four) V.set(0.25 + [0, 0.05, 0.1, 0.055][i], 0.46 + [0, 0.09, 0.01, -0.09][i], -0.82).normalize(); else V.set(Math.cos(t) * Math.sqrt(1 - y * y), y * 0.99 + 0.01, Math.sin(t) * Math.sqrt(1 - y * y)).normalize(); Q.setFromUnitVectors(F, S.copy(V).negate()); stars.setMatrixAt(i, M.compose(V.clone().multiplyScalar(480), Q, S.setScalar(four ? 12 : 1.6 + r() ** 9 * 9))); } stars.position.copy(dome.position); stars.renderOrder = -2; stars.frustumCulled = false; g.add(stars);
  // Purgatory: "the land ... that whilom here emerged", heaved up by his fall (34.121-126).
  const mount = new MeshBasicNodeMaterial({ fog: false }); { const d = positionLocal; mount.colorNode = mix(color(0x070b16), color(0x1c2a44), smoothstep(0, 175, d.y)).add(color(0x9a5a44).mul(smoothstep(0.1, 1, normalize(d).x).mul(0.18))); }
  const hill = new Mesh(facet(sheet(64, 26, (u, v) => { const t = u * Math.PI * 2, k = 1 - v, step = Math.floor(v * 8) / 8, q = 118 * (k * 0.72 + (1 - step) * 0.28) * (1 + 0.12 * fbm(Math.cos(t) * 3, v * 5, Math.sin(t) * 3)) * (0.06 + 0.94 * k ** 0.8); return [Math.cos(t) * q, 178 * v ** 0.93, -Math.sin(t) * q]; }, { closed: true })), mount); hill.position.set(X + 300, L - 9, Z - 268); g.add(hill);
  return g;
}

/** Virgil, always a little ahead, seen from behind. He is there until you reach him. */
function guide(m: Matter) {
  const body = join([sheet(14, 12, (u, v) => { const t = u * Math.PI * 2, y = 1.5 * (1 - v), q = 0.17 + 0.27 * v ** 1.2 + 0.03 * v * Math.sin(t * 7); return [Math.cos(t) * q * 1.1, y, -Math.sin(t) * q]; }, { closed: true, flip: true }), sheet(12, 8, (u, v) => { const t = u * Math.PI * 2, k = Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.62); return [Math.cos(t) * 0.17 * k, 1.86 - v * 0.42, -Math.sin(t) * 0.2 * k + 0.03]; }, { closed: true, flip: true }), sheet(10, 6, (u, v) => { const t = u * Math.PI * 2, q = 0.08 + 0.05 * v; return [0.26 + Math.cos(t) * q + v * 0.06, 1.42 - v * 0.62, -Math.sin(t) * q]; }, { closed: true, flip: true })]);
  const at: [number, number, number, number][] = [[-3, 0, 327, 0], [2.4, 0, 298.5, 0.1], [4, 2.1, 283, 0], [-8.5, 0, 247, 0.3], [9, 12, 187, 0.25], [-31, 9, 155, 0.2], [-52, 14, 95, 0.3], [-58, 25.6, 42, -0.2], [-46, 40, 0, -0.9], [-37.5, -40.4, 10, 0], [6, CENTRE + 0.5, 30.6, 0.5], [40, TOMB.foot, 44, -1.6], [94, TOMB.foot, 52, -1.6], [165, TOMB.lip, 40, -1.4]];
  return at.map(([x, y, z, yaw]) => { const o = mesh(body, m.robe); o.position.set(x, y, z); o.rotation.y = yaw; return o; });
}

interface Air { fog: number; dens: number; hemi: number; sun: number; lamp: number; tint: number }
const AIR: Record<string, Air> = {
  lake: { fog: 0x1b2833, dens: 0.0062, hemi: 1.5, sun: 2.4, lamp: 0, tint: 0x9fc4dc },
  pit: { fog: 0x0c151d, dens: 0.014, hemi: 1.1, sun: 0.7, lamp: 26, tint: 0x9fc4dc },
  hollow: { fog: 0x0a1118, dens: 0.0085, hemi: 1.6, sun: 0.75, lamp: 34, tint: 0xa9c6d8 },
  cave: { fog: 0x100d0b, dens: 0.0095, hemi: 1.5, sun: 0.7, lamp: 40, tint: 0xd8b48c },
  tomb: { fog: 0x0c1018, dens: 0.0075, hemi: 1.7, sun: 0.5, lamp: 36, tint: 0xb9c4e0 },
  shore: { fog: 0x14203a, dens: 0.0016, hemi: 1.9, sun: 1.1, lamp: 0, tint: 0xa8b8e0 },
};
const airAt = (p: V3, turned: number) => p.x > 60 ? p.y > TOMB.lip - 8 ? 'shore' : p.x > 98 ? 'tomb' : 'cave' : p.y > -3 ? 'lake' : turned > 0.5 && p.y > TOMB.foot - 7 ? 'cave' : p.y > -43 && turned < 0.5 ? 'pit' : 'hollow';

export function world(rand: Rand): Object3D {
  setRents(rents.map(([a, b]) => [armAt(armU(a - 0.004)), armAt(armU(b + 0.004))].map(q => new Vector3(q.p.x, q.p.y, q.p.z)) as [Vector3, Vector3]));
  const m = matter(), root = new Group(), hub = new Group(); hub.position.y = CENTRE; root.add(hub);
  const him = lucifer(rand), st = stones(rand), pt = pit(m, rand), upper = new Group(), cave = new Group(), end = new Group();
  upper.add(lake(rand, m), him.above, pt.ice); cave.add(cavern(m, rand)); end.add(tomb(m), shore(m, rand));
  const farStone = new Group(); farStone.add(st.b, cave, end);
  hub.add(before(st.a), before(upper), before(him.below), before(pt.stone), before(pt.chips), after(farStone));
  const guides = guide(m); for (const g of guides) root.add(g);
  const lamp = new PointLight(0xffffff, 0, 34, 1.6); root.add(lamp);
  const P = new Vector3(), last = new Vector3(1e9, 0, 0), tint = new Color(), fog = new Color(), ticks: Tick[] = him.ticks; let turn = 0, sun: DirectionalLight | null = null, hemi: HemisphereLight | null = null, scene: Scene | null = null;
  const cur = { ...AIR.lake };
  // One tick for the whole set. Until ticks are given the sim, the player is read from the sun's target, which the stage keeps on them.
  const probe = new Group(); probe.userData.tick = (time: number, dt: number, sim?: Sim) => {
    if (!scene) { let o: Object3D = root; while (o.parent) o = o.parent; scene = o as Scene; scene.traverse(q => { const l = q as DirectionalLight & HemisphereLight; if (l.isDirectionalLight && !sun) sun = l; if (l.isHemisphereLight && !hemi) hemi = l; }); }
    const q = sim?.player.p ?? sun?.target.position; if (q) P.set(q.x, q.y, q.z);
    const jump = P.distanceTo(last) > 8; last.copy(P);
    const rule = (sim as (Sim & { guardians?: { all: { rolled?: number; spread?: number; state: string }[] } }) | undefined)?.guardians?.all[0];
    // Which way up the world is: his rule says so; without it, the first steps to the right of the shelf do.
    const want = beyond(P) ? 1 : P.y > -4 ? 0 : rule?.rolled ?? Math.max(0, Math.min(1, P.x / 8)), rolling = rule?.state === 'turning';
    turn = jump || rolling ? want : turn + (want - turn) * (1 - Math.exp(-dt * 5)); if (Math.abs(want - turn) < 0.0005) turn = want;
    hub.rotation.z = Math.PI * turn;
    const c = time % 9.4, spread = rule?.spread ?? (c < 5.2 ? 0 : c < 7.2 ? (c - 5.2) / 2 : (9.4 - c) / 2.2 * (0.55 + 0.45 * Math.cos((c - 7.2) * 8.5)));
    for (const t of ticks) t(time, dt, spread);
    pt.chips.rotation.y = time * 0.006;
    // Draw only the half of the world that can be seen.
    const low = P.y < -3 || P.x > 60; upper.visible = turn < 0.999 && !(P.x > 60); him.above.visible = P.y > -60 || turn > 0; farStone.visible = turn > 0.001; end.visible = P.x > 40; cave.visible = P.x < 100 || P.y < TOMB.foot + 20; him.below.visible = low && P.x < 100; pt.stone.visible = low && P.x < 60 && P.y < -40; pt.chips.visible = P.y < -40 && P.x < 60; st.a.visible = P.x < 60;
    for (const g of guides) { const near = g.position.distanceTo(P); if (near < 3.4) g.visible = false; if (jump || near > 60) g.visible = near < 130 && !(turn < 0.5 && (g.position.x > 60 || g.position.x > 30 && g.position.y < 0)) && !passed(P, g.position); }
    const A = AIR[airAt(P, turn)], k = jump ? 1 : 1 - Math.exp(-dt * 1.4); cur.dens += (A.dens - cur.dens) * k; cur.hemi += (A.hemi - cur.hemi) * k; cur.sun += (A.sun - cur.sun) * k; cur.lamp += (A.lamp - cur.lamp) * k; fog.lerp(tint.setHex(A.fog), jump ? 1 : k); lamp.color.lerp(tint.setHex(A.tint), k);
    const f = scene!.fog as FogExp2 | null; if (f && 'density' in f) { f.density = cur.dens; f.color.copy(fog); } if (scene!.background instanceof Color) scene!.background.copy(fog);
    if (sun) sun.intensity = cur.sun; if (hemi) hemi.intensity = cur.hemi; lamp.intensity = cur.lamp; lamp.position.set(P.x - 0.8, P.y + 4.2, P.z + 2.6);
  };
  root.add(probe); return root;
}
const passed = (p: V3, g: Vector3) => p.x > 60 ? g.x < p.x - 6 : p.y < -4 ? g.y > p.y + 6 : g.z > p.z + 2 && p.y > -4;
