/** The visible world of Dis. Everything hangs from one hub at the centre of the earth, and the hub makes the half turn. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, FogExp2, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, PointLight, Quaternion, SphereGeometry, Vector3, type DirectionalLight, type Material, type Object3D, type Scene } from 'three/webgpu';
import { cameraPosition, color, float, mix, normalize, normalWorld, positionLocal, positionWorld, sin, smoothstep, time, uniform, uv, vec3 } from 'three/tsl';
import type { Solid, V3 } from '../../../sim/types.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { Tick as StageTick } from '../types.ts';
import { makeFigure } from '../../characters.ts';
import DIS, { armU, MILL, POSTS, rents, RIFT, SHORE } from '../../../levels/dis.ts';
import { armAt, beyond, CENTRE, CHASM, section, TOMB, tombR, trunk } from '../../../levels/dis/shape.ts';
import { chisel, facet, fbm, join, noise, plate, ridge, sheet, type Block } from './geo.ts';
import { locks, lucifer, mesh, setRents, soul, type Tick } from './lucifer.ts';
import { air, carved, deadStuff, clearStuff, CUTS, lakeStuff, type Carved } from './carved.ts';
import { BackSide, matter, type Matter } from './matter.ts';
import { mx_noise_float } from '../../noise.ts';

type Rand = () => number;
const smooth = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Rotates with the pre-world, but is authored where the player will find it after the turn. */
const after = (o: Object3D) => { const flip = new Group(), up = new Group(); up.position.y = -CENTRE; flip.rotation.z = Math.PI; up.add(o); flip.add(up); return flip; };
const before = (o: Object3D) => { const g = new Group(); g.position.y = -CENTRE; g.add(o); return g; };
const parse = (s: Solid) => { const [side, what] = s.id.split(':'); return { side, what, b: { x: s.c.x, top: s.c.y + s.h.y, z: s.c.z, w: s.h.x * 2, h: s.h.y * 2, d: s.h.z * 2, yaw: s.yaw } as Block }; };

/** Ice that tools/places/judecca.py has carved into one mass. Must agree with boxes() there. */
const inIce = (s: Solid) => { const top = s.c.y + s.h.y; return s.id.startsWith('a:ice') && !DIS.movers.some(m => m.solid === s.id) && top > 0.9 && !(s.c.z > 246 && s.c.z < 263.4 && s.c.y - s.h.y < -3 && Math.abs(s.c.x) < 39); };
/** Ice in the cuts across the lake, carved too. Must agree with low() there. */
const inRift = (s: Solid) => s.id.startsWith('a:ice') && !DIS.movers.some(m => m.solid === s.id) && !inIce(s) && s.c.y + s.h.y > -14 && s.c.z + s.h.z > 200 && s.c.z - s.h.z < 303;
/** All collision, drawn: merged by matter and by place so that views stay cheap. */
function stones(r: Rand) {
  const m = matter(), a = new Group(), b = new Group(), axle = new Group(), bins = new Map<string, BufferGeometry[]>(), tufts: { x: number; y: number; z: number; ox: number; oz: number; s: number; side: string }[] = [];
  const bin = (side: string, what: string, p: Block, g: BufferGeometry) => { const k = `${side}|${what}|${Math.round(p.x / 90)}|${Math.round(p.z / 110)}|${side === 'b' ? Math.round(p.top / 45) : 0}`; (bins.get(k) ?? bins.set(k, []).get(k)!).push(g); };
  for (const s of DIS.solids) {
    if (s.id.startsWith('a:fell') && s.c.y > 0) continue;   // carved into the arm
    const { side, what, b: q } = parse(s), home = DIS.movers.some(m => m.solid === s.id) ? s.id : side === 'b' ? 'b' : what === 'fell' && q.x === 0 ? 'axle' : 'a'; if (!what || what === 'void' || what === 'hide') continue;
    if (what === 'ice' && q.w > 80 && q.h > 20) { for (const e of [-1, 1]) if (q.z + e * q.d / 2 < 200 || q.z + e * q.d / 2 > 303) bin(home, 'ice', q, facet(chisel({ ...q, z: q.z + e * (q.d / 2 - 0.7), d: 1.4 }, 0.8, 2.2))); continue; }
    if (inIce(s) || inRift(s)) continue;
    const small = Math.min(q.w, q.d) < 2;
    if (what === 'fell') { bin(home, 'fell', q, small ? chisel(q, 0.9, 0.45, 0.25) : chisel(q, 0.6, 0.6, 0.12)); const c = Math.cos(q.yaw), sn = Math.sin(q.yaw), shy = side === 'c' || q.top < 0 ? 0.55 : 1, n = Math.round((q.w + q.d) * 2.4 * shy); for (let i = 0; i < n; i++) { const f = i % 4, u = r() - 0.5, lx = f < 2 ? u * q.w : (f === 2 ? 0.5 : -0.5) * q.w, lz = f < 2 ? (f ? 0.5 : -0.5) * q.d : u * q.d, nx = f < 2 ? 0 : f === 2 ? 1 : -1, nz = f < 2 ? (f ? 1 : -1) : 0; tufts.push({ x: q.x + lx * c + lz * sn, z: q.z - lx * sn + lz * c, y: q.top - 0.12 - r() * Math.max(0.1, q.h - 2.6), ox: nx * c + nz * sn, oz: -nx * sn + nz * c, s: (0.55 + r() * 0.75) * shy, side: home }); } continue; }
    if (what === 'ice' && q.w < 6 && q.d < 1.5 && q.h > 3) { bin(home, 'ice', q, facet(chisel(q, 0.9, 0.7, 0.1))); for (let i = 0; i < 4; i++) { const w = 0.7 + r() * 1.1; bin(home, 'ice', q, plate(q.x + (i - 1.5) * q.w / 3.4, q.top - 0.9 - r() * 1.6, q.z - 0.5, 1.6 + w, 2.6 + r() * 1.8, 0.5, r)); } continue; }
    if (what === 'ice' && q.top > 0.9 && q.h < 40 && q.w * q.d < 400) { const per = 2 * (q.w + q.d), c = Math.cos(q.yaw), sn = Math.sin(q.yaw), nn = Math.round(per / 2.6); for (let i = 0; i < nn; i++) { const f = i % 4, u = r() - 0.5, lx = f < 2 ? u * q.w : (f === 2 ? 0.52 : -0.52) * q.w, lz = f < 2 ? (f ? 0.52 : -0.52) * q.d : u * q.d, base = Math.max(q.top - q.h, q.top > 0 ? -0.3 : q.top - 5), room = Math.max(0.35, q.top - 0.7 - base), s = room < 0.5 ? 0.7 + r() * 0.5 : 0.9 + r() * Math.min(2, room * 0.5); bin(home, 'ice', q, plate(q.x + lx * c + lz * sn, base + r() ** 1.6 * (room - s * 0.5), q.z - lx * sn + lz * c, s * 1.3, s, 0.35 + r() * 0.3, r)); } }
    bin(home, what, q, facet(chisel(q, small ? 0.35 : what === 'rock' ? 1 : 0.85, what === 'sand' ? 2.4 : 0.8, what === 'rock' ? 0.15 : 0)));
  }
  const alive = new Map(DIS.movers.map(q => { const g = new Group(); (q.solid.startsWith('b:') ? b : a).add(g); return [q.solid, g] as const; }));
  for (const [k, gs] of bins) { const [side, what] = k.split('|'); (alive.get(side) ?? (side === 'b' ? b : side === 'axle' ? axle : a)).add(mesh(join(gs), m[what as 'ice'])); }
  for (const side of ['a', 'axle', ...alive.keys()]) { const t = tufts.filter(q => q.side === side); (alive.get(side) ?? (side === 'a' ? a : axle)).add(locks(t.length, r, i => ({ p: new Vector3(t[i].x, t[i].y, t[i].z), out: new Vector3(t[i].ox, 0, t[i].oz), s: t[i].s }))); }
  return { a, b, axle, alive };
}
/** A splinter of ice, broad at the foot. */
function shard(x: number, y: number, z: number, w: number, h: number, r: Rand) { const l0 = h * 0.9, lean = (r() - 0.5) * 0.18, tw = r() * 3; return sheet(8, 6, (u, v) => { const a = u * Math.PI * 2 + tw, k = w * 0.5 * (1 - v) ** 0.8 * (0.85 + 0.3 * noise(v * l0, x, z + a) + 0.12 * Math.sin(v * l0 * 3 + tw)); return [x + Math.cos(a) * k + lean * v * h, y + v * h, z - Math.sin(a) * k * 0.8]; }, { closed: true }); }

// ---- The lake ------------------------------------------------------------------------------------------------------------
/** Pale light standing in the fog behind him, so that he is first a shape: "far off a mill the wind is turning" (34.6). */
function backlight() { const g = matter().glow.clone(), q = uv().sub(0.5).length().mul(2); g.colorNode = color(0x86a8b8).mul(smoothstep(1, 0, q).pow(1.6)).mul(0.34); const o = new Mesh(new PlaneGeometry(520, 400), g); o.position.set(0, 80, -120); o.renderOrder = -1; return o; }
function lake(r: Rand, m: Matter, art: Carved) {
  const top = lakeStuff(), g = new Group(), holes = (z: number) => CUTS.some(([a, b]) => z > a - 1.6 && z < b + 1.6);
  for (const [z0, z1] of [[SHORE, 300], [295.6, 262], [247, 240], [207.4, 37]]) { const a = z0 === SHORE ? 0 : 1.6, b = z1 === 37 ? 0 : 1.6; const pane = new Mesh(new PlaneGeometry(89, z0 - z1 - a - b, 1, 1).rotateX(-Math.PI / 2).translate(0, 0.015, (z0 - a + z1 + b) / 2), top); pane.receiveShadow = true; pane.renderOrder = 2; g.add(pane, mesh(new PlaneGeometry(80, z0 - z1 - 7 < 0 ? 0.01 : z0 - z1 - 7).rotateX(-Math.PI / 2).translate(0, -5.2, (z0 + z1) / 2), m.deep, false)); }
  g.add(backlight()); g.add(mesh(new PlaneGeometry(84, 100).rotateX(-Math.PI / 2).translate(0, -21.6, 252), m.deep, false));
  // The rest of Cocytus, heaved and drifted, with the pit round him cut out of it.
  const far = sheet(150, 34, (u, v) => { const t = u * Math.PI * 2, { a, b } = trunk(0), s = section(a + 9, b + 9, t), q = s + (430 - s) * v ** 1.9, x = Math.cos(t) * q, z = Math.sin(t) * q; return [x, -0.12 + (v < 0.02 ? 0 : Math.max(0, 1.6 * fbm(x * 0.03, 0, z * 0.03) + 3.2 * Math.max(0, ridge(x * 0.021, 5, z * 0.021) - 0.55) * Math.min(1, v * 3)) * Math.min(1, Math.max(0.04, (Math.abs(x) - 128) / 30))), z]; }, { closed: true, keep: (x, _, z) => !(Math.abs(x) < 47 && z > 37 && z < SHORE + 2) });
  const plain = new Mesh(far, top); plain.receiveShadow = true; plain.renderOrder = 2; g.add(plain, mesh(new PlaneGeometry(900, 900).rotateX(-Math.PI / 2).translate(0, -46, 0), m.deep, false));
  // "Some prone are lying, others stand erect, / This with the head, and that one with the soles; / Another, bow-like, face to feet inverts" (34.13-15)
  const near2: { o: Object3D; z: number }[] = [], pale = deadStuff(), FOLD: [number, number, number][] = [[0.1, 0, 0.12], [0.75, 0.15, 0.12], [0.3, 1.25, 0.12], [0.05, 0.05, 0.02]], Q = new Quaternion(), M = new Matrix4(), S = new Vector3(), P = new Vector3();
  void art.ready.then(() => art.dead.slice(0, 4).forEach(geo => { for (let z0 = 42; z0 < SHORE - 4; z0 += 58) { const n = 12, im = new InstancedMesh(geo, pale, n); let c = 0; for (let i = 0; i < n; i++) {
    const z = z0 + r() * Math.min(58, SHORE - 4 - z0), x = (r() - 0.5) * (r() < 0.6 ? 36 : 80); if (holes(z)) continue; Q.setFromAxisAngle(P.set(0, 1, 0), r() * 6.28); const way = r(); if (way < 0.5) Q.multiply(new Quaternion().setFromAxisAngle(P.set(1, 0, 0), (r() < 0.5 ? 1 : -1) * (1.3 + r() * 0.4))); else if (way < 0.75) Q.multiply(new Quaternion().setFromAxisAngle(P.set(1, 0, 0.2).normalize(), Math.PI - 0.3 + r() * 0.6));
    const s = 1.05 + r() * 0.3, y = way < 0.5 ? -0.42 - r() ** 1.8 * 1.8 : -1.1 * s - r() ** 2 * 1.4; im.setMatrixAt(c++, M.compose(P.set(x, y, z), Q, S.setScalar(s))); } im.count = c; im.computeBoundingSphere(); near2.push({ o: im, z: z0 + 29 }); g.add(im); } }));
  g.userData.dead = near2;
  // Those on the spire, where the secret climb ends: near enough to see how they were folded.
  const near: BufferGeometry[] = []; [[34, 28.7, 167.7, 2, 1.3], [31.2, 27.7, 168.2, 1, 3.4], [36.9, 27.8, 168.6, 3, 2.6]].forEach(([x, y, z, k, w]) => near.push(soul(...FOLD[k], 0.06).clone().scale(1.5, 1.5, 1.5).rotateY(w).translate(x, y, z)));
  g.add(mesh(join(near), m.shade)); for (const [x, y, z, h] of [[34, 30, 168, 1.7], [31.2, 29, 168.2, 2.1], [36.9, 29.2, 168.6, 2.1]]) { const pane = new Mesh(sheet(14, 10, (u, v) => { const a = u * 6.283, b = (v - 0.5) * Math.PI, q = 1 + 0.22 * noise(Math.cos(a) * 2 + x, v * 4, Math.sin(a) * 2); return [x + Math.cos(a) * Math.cos(b) * 1.5 * q, y + Math.sin(b) * h * q, z - Math.sin(a) * Math.cos(b) * 1.5 * q]; }, { closed: true, flat: true }), m.glass); pane.renderOrder = 3; g.add(pane); }
  g.add(rift(r, m, art)); return g;
}
/** The rift: the lake cut open, and those who stand in its walls. "Glimmered through like unto straws in glass" (34.12). */
function rift(r: Rand, m: Matter, art: Carved) {
  const g = new Group(), souls: BufferGeometry[] = [], ice: BufferGeometry[] = [];
  const row: [number, number, number][] = [[-9.4, 249.2, 2], [1.2, 249.4, 1], [2.6, 257.4, 0], [-5.4, 260.2, 0], [12.2, 249.3, 3], [16.4, 258.6, 1], [23.4, 249.2, 0], [-22.6, 248.6, 0],[-16.4, 260.4, 2], [-8.6, 260.6, 1], [5.4, 248.4, 0], [4.6, 260.4, 3], [13.4, 260.6, 2], [15.4, 248.3, 1], [-26.6, 248.4, 3], [-16.8, 248.3, 1]];
  for (const [x, z, k] of row) {
    const h = 1.3 + r() * 0.35, y = RIFT + 1 + r() * 1.7, flip = k === 3 || r() < 0.3, yaw = z < 254 ? r() * 0.8 - 0.4 : Math.PI + r() * 0.8 - 0.4;
    void art.ready.then(() => { const o = mesh(art.dead[k], m.shade, false); o.rotation.set(flip ? Math.PI : 0, yaw, 0, 'YXZ'); o.scale.setScalar(h); o.position.set(x, y + 0.4, z); g.add(o); });
    ice.push(sheet(40, 26, (u, v) => { const a = u * 6.283, c = Math.cos(a), q = 1 + 0.45 * fbm(c * 1.6 + x, v * 3.4, Math.sin(a) * 1.6 + z) + 0.22 * ridge(c * 3 + x, v * 2.2, Math.sin(a) * 3), w = (1.85 - 0.7 * v + 0.9 * (1 - v) ** 7) * q * Math.sqrt(Math.max(0, 1 - v ** 7)); return [x + c * w, RIFT - 0.3 + v * 8.6, z - Math.sin(a) * w * 0.8]; }, { closed: true }));
  }
  // The one in the secret place, and the hand it kept free.
  const kept = soul(1.15, 0.1, 0.1, 0.05).clone().scale(1.35, 1.35, 1.35).rotateZ(-0.35).rotateY(0.4).translate(-37.1, RIFT - 2.2, 250.6); souls.push(kept);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + r(), q = 0.55 + r() * 0.5; ice.push(plate(-36.4 + Math.cos(a) * q, RIFT - 0.15, 250.7 + Math.sin(a) * q, 0.5 + r() * 0.5, 0.18 + r() * 0.3, 0.12, r)); }
  g.add(mesh(join(souls), m.shade)); const pane = new Mesh(join(ice), clearStuff()); pane.renderOrder = 3; g.add(pane);
  return g;
}

// ---- The pit, the hollow at the centre ------------------------------------------------------------------------------------
/** "Between the thick hair and the frozen crust": crust down to the hollow, then the hollow itself, the same shape above and below the centre. */
function pit(m: Matter, r: Rand) {
  const ice = new Group(), stone = new Group(), wall = (sgn: 1 | -1) => { const top = sgn > 0 ? 0.1 : CENTRE - 42; return sheet(110, 44, (u, v) => { const t = u * Math.PI * 2, k = v < 0.45 ? 0 : (v - 0.45) / 0.55, y = v < 0.45 ? -42 * v / 0.45 : -42 - 42 * (1 - Math.cos(k * Math.PI / 2)); const yy = v < 0.45 ? y : CENTRE + 42 * Math.cos(k * Math.PI / 2), { a, b } = trunk(Math.max(yy, -46)); const pad = 9 + 4.8 * Math.min(1, v * 6), s = section(a + pad, b + pad, t), wide = s + (118 - s) * Math.sin(k * Math.PI / 2) ** 0.8, q = wide + (v < 0.03 ? 0 : 1.7 * ridge(Math.cos(t) * 5, yy * 0.11, Math.sin(t) * 5) + 0.9 * fbm(Math.cos(t) * 12, yy * 0.3, Math.sin(t) * 12) + k * 6 * fbm(Math.cos(t) * 4, yy * 0.05, Math.sin(t) * 4)); const Y = sgn > 0 ? yy : 2 * CENTRE - yy; return [Math.cos(t) * q, sgn < 0 && v < 0.45 ? Math.min(Y, top) : Y, Math.sin(t) * q]; }, { closed: true, flip: sgn > 0, flat: true, keep: sgn < 0 ? (_x, y) => y > CENTRE - 37.8 : undefined }); };
  stone.add(mesh(wall(-1), m.rock));
  // Icicles under the crust. After the turn they stand like spears.
  const drops: BufferGeometry[] = []; for (let i = 0; i < 210; i++) { const t = r() * 6.283, k = r() ** 0.7 * 0.8, { a, b } = trunk(-42), s = section(a + 16, b + 16, t), q = s + (112 - s) * k, y = -43 - (1 - Math.sqrt(1 - (k * 0.94) ** 2)) * 26, l = 3 + r() ** 2 * 15; const g = shard(0, 0, 0, 1 + l * 0.13, l, r); g.rotateX(Math.PI); g.translate(Math.cos(t) * q, y + 2, Math.sin(t) * q); drops.push(g); } ice.add(mesh(join(drops), m.ice, false));
  // "The point to which things heavy draw from every side" (34.110-111): what has fallen here has nowhere further to fall.
  const chips = new InstancedMesh(plate(0, 0, 0, 1.2, 1, 0.7, r), m.rock, 520), M = new Matrix4(), Q = new Quaternion(); let n = 0; for (let i = 0; i < 520; i++) { const t = r() * 6.283, q = 46 + r() ** 0.7 * 52, x = Math.cos(t) * q, z = Math.sin(t) * q * 0.95, y = CENTRE + (r() - 0.5) * (r() - 0.5) * 60; if (z > 20 && Math.abs(x) < 34 + (z - 30) * 0.3) continue; Q.setFromAxisAngle(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), r() * 6); chips.setMatrixAt(n++, M.compose(new Vector3(x, y, z), Q, new Vector3(0.7 + r(), 0.6 + r() * 0.8, 0.6 + r()).multiplyScalar(0.25 + r() ** 4 * 4))); } chips.count = n; chips.computeBoundingSphere();
  return { ice, stone, chips };
}

// ---- The other side ---------------------------------------------------------------------------------------------------------
const DOOR = new Vector3(79, TOMB.foot + 5, 48);
/** "Not any palace corridor ... but dungeon natural" (34.97-98): the cave his legs stand up into. */
const inChasm = (x: number, z: number) => z < -34 && x > CHASM[0] - 2 && x < CHASM[1] + 2;
const near = (x: number, z: number, a: V3, b: V3) => { const dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a.x - dx * u, z - a.z - dz * u); };
function cavern(m: Matter, r: Rand) {
  const on = DIS.route.map(q => q.p).filter(q => q.y > TOMB.foot - 4 && q.y < TOMB.foot + 8 && q.x < 100 && q.z > -62 && (q.z > 38 || q.x > 40 || q.x < -44 || q.z < -40) && beyond(q)), road = on.slice(1).map((q, i) => [on[i], q] as const);
  const g = new Group(), rad = (t: number) => { const c = Math.cos(t); return 15 * c + Math.sqrt(225 * c * c - 225 + 80 * 80); };
  const shell = sheet(110, 46, (u, v) => { const t = u * Math.PI * 2, { a, b } = trunk(-42), hole = section(a + 5.5, b + 7, t), far = rad(t); let q: number, y: number; if (v < 0.35) { const k = v / 0.35; q = hole + (far - hole) * k; y = TOMB.foot - 2.2 + (k < 0.03 ? 0 : 0.3 * fbm(Math.cos(t) * q * 0.07, 0, Math.sin(t) * q * 0.07) + 4.5 * smooth(0.88, 1, k)) - 34 * smooth(-37, -41, Math.sin(t) * q) * smooth(CHASM[0] - 1, CHASM[0] + 2, Math.cos(t) * q) * smooth(CHASM[1] + 1, CHASM[1] - 2, Math.cos(t) * q); } else { const k = (v - 0.35) / 0.65; q = far * Math.cos(k * Math.PI / 2) ** 0.55; y = TOMB.foot + 3 + 116 * Math.sin(k * Math.PI / 2); q += 5 * fbm(Math.cos(t) * 4, y * 0.06, Math.sin(t) * 4) + 2.6 * ridge(Math.cos(t) * 9, y * 0.1, Math.sin(t) * 9); } return [Math.cos(t) * q, y, Math.sin(t) * q]; }, { closed: true, flat: true, keep: (x, y, z) => Math.hypot(x - DOOR.x, y - DOOR.y, z - DOOR.z) > 9.5 });
  g.add(mesh(shell, m.rock));
  const teeth: BufferGeometry[] = []; for (let i = 0; i < 120; i++) { const t = r() * 6.283, { a, b } = trunk(-42), h = section(a + 14, b + 14, t), q = h + r() * Math.max(2, rad(t) - h - 6), x = Math.cos(t) * q, z = Math.sin(t) * q; if (road.some(([a, b]) => near(x, z, a, b) < 8.5) || inChasm(x, z) || z > 34 && z < 62 && x > 18 && x < 60) continue; const tall = 5 + r() ** 2 * 17; teeth.push(shard(x, TOMB.foot - 3, z, Math.min(3 + r() * 6, tall * 0.42), tall, r)); } g.add(mesh(join(teeth), m.rock));
  const tunnel = sheet(26, 16, (u, v) => { const t = u * Math.PI * 2, x = 74 + v * 31, q = 9 + 1.4 * ridge(Math.cos(t) * 2, x * 0.2, Math.sin(t) * 2) + 7 * Math.abs(2 * v - 1) ** 5; return [x, TOMB.foot + 4.4 + Math.sin(t) * q * (Math.sin(t) < 0 ? 0.9 : 0.85), 48 + Math.cos(t) * q]; }, { closed: true, flat: true }); const t2 = new Mesh(tunnel, sided(m.rock)); t2.receiveShadow = true; g.add(t2);
  return g;
}
const twoSided = new Map<object, object>(); const sided = <T extends Material>(m: T): T => { let q = twoSided.get(m) as T | undefined; if (!q) { q = m.clone() as T; q.side = 2; twoSided.set(m, q); } return q; };
/** "A place there is below ... Which not by sight is known, but by the sound / Of a small rivulet" (34.127-130). */
function tomb(m: Matter) {
  const g = new Group(), { x: X, z: Z, foot, lip } = TOMB, top = lip - 3;
  const shaft = sheet(72, 84, (u, v) => { const t = u * Math.PI * 2, y = foot - 4 + (top + 2.4 - foot + 4) * v, r0 = tombR(y) + 0.6, flute = 1.1 * Math.max(0, ridge(t * 4 / 6.283 * 6 + y * 0.07, y * 0.05, 3)), end = v > 0.985 ? 0 : 1, q = Math.max(v > 0.97 ? 8.4 : r0, r0 + end * (flute + 1.1 * fbm(Math.cos(t) * 5, y * 0.12, Math.sin(t) * 5))); return [X + Math.cos(t) * (v === 1 ? 8.6 : q), y, Z + Math.sin(t) * (v === 1 ? 8.6 : q)]; }, { closed: true, flat: true, keep: (x, y) => !(x < X - 20 && y < foot + 13 && inDoor(x, y)) });
  function inDoor(x: number, y: number) { return x < X - 24.5 && y > foot - 2 && y < foot + 11; }
  const s = new Mesh(shaft, sided(m.rock)); s.receiveShadow = true; g.add(s);
  const pool = mesh(new SphereGeometry(27, 40, 8, 0, 6.3, 0, 0.5).scale(1, 0.0001, 1).translate(X, foot - 2.9, Z), m.pool, false); g.add(pool);
  // The stream: it "winds about and slightly falls", down the wall, from the rim to the pool.
  const fall = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: 2 }); { const f = mx_noise_float(vec3(uv().x.mul(9), uv().y.mul(70).add(time.mul(2.6)), 0)).mul(0.5).add(0.5); fall.colorNode = mix(color(0x24343d), color(0xaec6cf), f); fall.opacityNode = f.mul(0.55).mul(sin(uv().x.mul(3.1416))); }
  const a = -0.55, stream = sheet(3, 90, (u, v) => { const y = lip - 3 - v * (lip - foot - 0.5), t = a + 0.16 * Math.sin(y * 0.13) + (u - 0.5) * 0.09, q = tombR(y) - 0.9 + 0.4 * Math.sin(y * 0.4); return [X + Math.cos(t) * q, y, Z + Math.sin(t) * q]; }); { const uvs: number[] = []; for (let j = 0; j <= 90; j++) for (let i = 0; i <= 3; i++) uvs.push(i / 3, 1 - j / 90); stream.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); } const water = new Mesh(stream, fall); water.name = 'stream'; g.add(water);
  // Where it leaps clear of the wall and drives the mill, and the pale light that stands in the shaft with it.
  const leap = new Group(); for (const turn of [0, 1.05, 2.1]) { const h = lip - 6 - foot + 3, p = new PlaneGeometry(1.5, h, 1, 1).rotateY(turn).translate(MILL.x, foot - 3 + h / 2, MILL.z), q = new Mesh(p, fall); q.renderOrder = 5; leap.add(q); } water.add(leap);
  const mist = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }); { const n = mx_noise_float(vec3(uv().x.mul(12), uv().y.mul(3).sub(time.mul(0.05)), time.mul(0.04))).mul(0.5).add(0.6); mist.colorNode = color(0x9fb8d8); mist.opacityNode = smoothstep(0, 0.9, uv().y).mul(n).mul(normalize(cameraPosition.sub(positionWorld)).dot(normalWorld).abs().pow(1.8)).mul(0.13); }
  const beam = new Mesh(new CylinderGeometry(8, 13, 88, 24, 1, true).translate(X, lip - 47, Z), mist); beam.renderOrder = 6; water.add(beam);
  return g;
}
/** The shore of the southern hemisphere before dawn: the sea, the mountain, and "the beauteous things that Heaven doth bear". */
function shore(m: Matter, r: Rand) {
  const g = new Group(), heaven = new Group(), X = TOMB.x, Z = TOMB.z, L = TOMB.lip;
  g.add(mesh(sheet(40, 5, (u, v) => { const t = u * Math.PI * 2, q = v === 0 ? 8.5 : 8.7 + v * 5; return [X + Math.cos(t) * q, v === 0 ? L - 1.6 : L + 0.03 + (v < 0.3 ? -0.05 * noise(t * 3, 1, 1) : 0), Z + Math.sin(t) * q]; }, { closed: true, flat: true }), m.sand));
  const isle = sheet(90, 14, (u, v) => { const t = u * Math.PI * 2, q0 = section(44, 27, t), q = q0 * (0.93 + v * 0.75) + v * 5 * fbm(Math.cos(t) * 3, 0, Math.sin(t) * 3), y = L - 0.35 - 9.5 * v ** 1.3 + (v > 0.05 ? 1.1 * ridge(Math.cos(t) * q * 0.12, 2, Math.sin(t) * q * 0.12) : 0); return [X + 16 + Math.cos(t) * q, y, Z + Math.sin(t) * q]; }, { closed: true, flat: true }); g.add(mesh(isle, m.rock));
  const sea = new MeshBasicNodeMaterial({ fog: false }); { const p = positionLocal, w = mx_noise_float(vec3(p.x.mul(0.09), p.z.mul(0.035), time.mul(0.22))).add(mx_noise_float(vec3(p.x.mul(0.4), p.z.mul(0.15), time.mul(0.5))).mul(0.5)), far = smoothstep(40, 420, p.xz.length()), east = smoothstep(-0.2, 1, normalize(p).x); sea.colorNode = mix(color(0x04080f), mix(color(0x101c33), color(0x5a4038), east.pow(6)), far).add(color(0x8fa9d8).mul(smoothstep(0.55, 0.95, w)).mul(mix(float(0.1), float(0.35), east))); }
  g.add(new Mesh(sheet(64, 16, (u, v) => { const t = u * Math.PI * 2, q = 20 + 470 * v ** 1.6; return [Math.cos(t) * q, 0, Math.sin(t) * q]; }, { closed: true }), sea)); g.children[g.children.length - 1].position.set(X + 16, L - 8, Z);
  const sky = new MeshBasicNodeMaterial({ side: BackSide, fog: false, depthWrite: false }); { const d = normalize(positionLocal), h = d.y, east = smoothstep(-0.3, 1, d.x.mul(0.94).add(d.z.mul(-0.34))), glow = smoothstep(0.42, -0.02, h).mul(smoothstep(-0.1, 0.0, h)).mul(east.pow(2.4)); const milk = smoothstep(0.0, 0.9, mx_noise_float(d.mul(3.1)).add(1).mul(0.5).mul(smoothstep(0.5, 0.0, d.z.mul(0.8).add(d.y.mul(0.25)).add(d.x.mul(0.2)).abs()))); sky.colorNode = mix(color(0x02040c), color(0x10203f), smoothstep(0.8, 0.0, h)).mul(smoothstep(-0.12, 0.0, h)).add(color(0x243656).mul(milk.mul(0.55))).add(color(0x3f6a94).mul(glow.mul(0.42))).add(color(0xd98a5c).mul(smoothstep(0.17, -0.03, h).mul(smoothstep(-0.06, 0.0, h)).mul(east.pow(5)).mul(0.24))); }
  const dome = new Mesh(new SphereGeometry(495, 40, 24), sky); dome.position.set(X + 16, L - 8, Z); dome.renderOrder = -3; dome.frustumCulled = false; heaven.add(dome);
  const star = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: 2 }); { const q = uv().sub(0.5).length().mul(2); star.colorNode = color(0xdfe8ff).mul(smoothstep(1, 0, q).pow(3)); }
  const quad = new PlaneGeometry(1, 1), S = new Vector3(), M = new Matrix4(), Q = new Quaternion(), n = 2300, stars = new InstancedMesh(quad, star, n), F = new Vector3(0, 0, 1), V = new Vector3(); for (let i = 0; i < n; i++) { const four = i < 4, t = r() * 6.283, y = r() ** 0.8; if (four) V.set(0.25 + [0, 0.05, 0.1, 0.055][i], 0.46 + [0, 0.09, 0.01, -0.09][i], -0.82).normalize(); else V.set(Math.cos(t) * Math.sqrt(1 - y * y), y * 0.99 + 0.01, Math.sin(t) * Math.sqrt(1 - y * y)).normalize(); Q.setFromUnitVectors(F, S.copy(V).negate()); stars.setMatrixAt(i, M.compose(V.clone().multiplyScalar(480), Q, S.setScalar(four ? 12 : 1.6 + r() ** 9 * 9))); } stars.position.copy(dome.position); stars.renderOrder = -2; stars.frustumCulled = false; heaven.add(stars);
  // Purgatory: "the land ... that whilom here emerged", heaved up by his fall (34.121-126).
  const mount = new MeshBasicNodeMaterial({ fog: false }); { const d = positionLocal; mount.colorNode = mix(color(0x070b16), color(0x1c2a44), smoothstep(0, 175, d.y)).add(color(0x9a5a44).mul(smoothstep(0.1, 1, normalize(d).x).mul(0.18))); }
  const hill = new Mesh(facet(sheet(64, 26, (u, v) => { const t = u * Math.PI * 2, k = 1 - v, step = Math.floor(v * 8) / 8, q = 118 * (k * 0.72 + (1 - step) * 0.28) * (1 + 0.12 * fbm(Math.cos(t) * 3, v * 5, Math.sin(t) * 3)) * (0.06 + 0.94 * k ** 0.8); return [Math.cos(t) * q, 178 * v ** 0.93, -Math.sin(t) * q]; }, { closed: true })), mount); hill.position.set(X + 400, L - 9, Z - 200); g.add(hill);
  return { land: g, heaven };
}

/** Virgil, always a little ahead, seen from behind. He is there until you reach him. */
function guide() {
  const at: [number, number, number, number][] = [[4, 2.1, 283, 0], [-14, 0, 263.4, 0.6], [-9, RIFT, 255, -1], [23, RIFT, 250, -1.4], [34, RIFT, 257, -1], [29, RIFT + 7.6, 249.6, 0.8], [17, 0, 243.6, 0.8], [-9, 0, 241.4, 0.3], [5.4, 12, 186.4, 0.25], [-31, 9, 155, 0.2], [-52, 14, 95, 0.3], [-58, 25.6, 42, -0.2], [-46, 40, 0, -0.9], [-10.6, -18.8, 24.6, -1.2], [-16, -25.4, 24, 1.4], [-37.5, -40.4, 10, 0], [6, CENTRE + 0.5, 30.6, 0.5], [31.4, -81.9, 30.6, -0.4], [39, -79.6, 43.4, 0.6], [19.4, -74.4, 60.6, 0.8], [38, -70.6, 74, -0.8], [47, -66.2, 50.8, 0], [43, -57.4, 39.6, 0.5], [31, TOMB.foot, 43.6, 0], [12, TOMB.foot - 2, 44, 1.2], [-52, TOMB.foot - 2, 20, 0.2], [-38, TOMB.foot - 2, -50, -1.6], [28, TOMB.foot - 2, -49, -1.6], [67, TOMB.foot - 2, 8, 3.1], [94, TOMB.foot, 52, -1.6], [123.9, MILL.y + 14, 62, 0], [165, TOMB.lip, 40, -1.4]];
  return at.map(([x, y, z, yaw]) => { const f = makeFigure('virgil'), o = f.root; f.pose('stand', 0); o.position.set(x, y, z); o.rotation.y = yaw; return o; });
}

/** On the bare ice he goes from post to post, and stands with his cloak in the wind. The collision at each post is the level's. */
function leader() {
  const f = makeFigure('virgil'), root = f.root, cloth = (f as unknown as { def: { wind?: [number, number, number] } }).def, posts = POSTS.map(q => ({ ...q, z: q.z + 0.1 })); let i = 0;
  return { root, step(sim: Sim, time: number, dt: number, wind: number, snap: boolean, hide: boolean) {
    const on = posts.findIndex(q => sim.isOn(q.id)); if (on < 0) hide = true; if (on >= 0 && on < i) snap = true; i = Math.max(0, on); const to = posts[i], dx = to.x - root.position.x, dz = to.z - root.position.z, d = Math.hypot(dx, dz), go = Math.min(d, 9.5 * dt);
    root.visible = !hide; if (hide) { i = 0; return; } if (snap || d < 0.02) root.position.set(to.x, 0, to.z); else root.position.set(root.position.x + dx / d * go, 0, root.position.z + dz / d * go);
    root.rotation.y = d > 0.3 && !snap ? Math.atan2(-dx, -dz) : root.rotation.y * Math.exp(-dt * 4); if (cloth) cloth.wind = [Math.sin(time * 9) * 2 * wind, 1.5 * wind, 15 * wind]; f.pose('stand', time);
  } };
}
/** His lantern, the one warm thing on the lake: he goes "like him who walks by night, and bears his light behind him" (Purgatorio 22.67-69, of Virgil). */
function lantern() {
  const g = new Group(), iron = new MeshBasicNodeMaterial({ color: 0x0b0908 }), flame = new MeshBasicNodeMaterial({ fog: false }), halo = matter().glow.clone(), q = uv().sub(0.5).length().mul(2); flame.colorNode = vec3(9, 3.6, 0.9); halo.colorNode = vec3(1, 0.45, 0.14).mul(smoothstep(1, 0, q).pow(3)).mul(0.5);
  const bars = [0, 1, 2, 3].map(i => new CylinderGeometry(0.012, 0.012, 0.26, 5).translate(Math.cos(i * 1.571) * 0.085, 0.16, Math.sin(i * 1.571) * 0.085)); g.add(new Mesh(join([...bars, new CylinderGeometry(0.11, 0.12, 0.03, 8).translate(0, 0.02, 0), new CylinderGeometry(0.03, 0.12, 0.08, 8).translate(0, 0.32, 0)]), iron), new Mesh(new SphereGeometry(0.045, 8, 8).scale(1, 1.7, 1).translate(0, 0.14, 0), flame));
  const h = new Mesh(new PlaneGeometry(2.6, 2.6), halo), l = new PointLight(0xffa04a, 0, 24, 1.8); h.position.y = l.position.y = 0.2; h.renderOrder = 13; g.add(h); g.visible = false;
  return { root: g, light: l, step(at: Object3D | null, spot: V3 | null, time: number, eye: Vector3) {
    if (spot) g.position.set(spot.x, spot.y, spot.z); else if (at) g.position.set(0.42, 0.02, 0.3).applyAxisAngle(UP, at.rotation.y).add(at.position); g.visible = !!(at || spot); l.intensity = g.visible ? 15 * (1 + 0.1 * Math.sin(time * 9.1) + 0.07 * Math.sin(time * 14.7)) : 0; l.position.copy(g.position); l.position.y += 0.35; h.lookAt(eye); h.scale.setScalar(1 + g.position.distanceTo(eye) / 30);
  } };
}
/** The wind made visible: spindrift torn off the ice in long threads. Where something stands close upwind there is none, so shelter can be seen. */
function spindrift(r: Rand) {
  const N = 420, A = 34, geo = new PlaneGeometry(1, 1), mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }), u2 = uniform(0), im = new InstancedMesh(geo, mat, N), M = new Matrix4(), Q = new Quaternion(), T = new Vector3(), S = new Vector3(), gone = new Vector3(0, -1e4, 0);
  mat.colorNode = color(0xb9d4e2); mat.opacityNode = smoothstep(0, 0.5, uv().x).mul(smoothstep(1, 0.7, uv().x)).mul(smoothstep(0.5, 0.05, uv().y.sub(0.5).abs())).mul(u2);
  const bits = Array.from({ length: N }, () => ({ x: (r() - 0.5) * 2 * A, z: (r() - 0.5) * 2 * A, y: r() ** 2.6, s: 0.7 + r() * 0.6, l: 1.6 + r() * 4 })); im.frustumCulled = false; im.renderOrder = 14; im.visible = false; let run = 0;
  const gusts = DIS.guardians!.flatMap(g => g.kind === 'lucifer' ? g.gusts : []), walls = DIS.solids.filter(q => q.id.startsWith('a:') && q.c.z > 170 && q.h.x < 20 && q.c.y + q.h.y > 0.9);
  return { root: im, step(P: Vector3, dt: number, wind: number, on: boolean, sim: Sim) {
    im.visible = on && wind > 0.02; if (!im.visible) return; run += dt * 26; u2.value = 0.3 * wind; const wrap = (v: number, c: number) => c - A + ((v - c + A) % (2 * A) + 2 * A) % (2 * A);
    for (let i = 0; i < N; i++) {
      const b = bits[i], g = gusts.find(q => Math.abs(P.x + b.x * 0.98 - q.zone.c.x) < q.zone.h.x && Math.abs(P.z - q.zone.c.z) < q.zone.h.z), d = g?.dir ?? { x: 0, z: 1 };
      let x = wrap(b.x + d.x * run * b.s, P.x), z = wrap(b.z + d.z * run * b.s, P.z); const y0 = P.y > 3 ? P.y - 3 + b.y * 8 : 0.12 + b.y * 4.5;
      const lee = walls.some(q => { if (!sim.isOn(q.id)) return false; const ax = (x - q.c.x) * d.x + (z - q.c.z) * d.z, side = Math.abs((x - q.c.x) * d.z - (z - q.c.z) * d.x); return ax > -1 && ax < 5.5 && side < (Math.abs(d.z) > 0.5 ? q.h.x : q.h.z) + 0.1 && y0 < q.c.y + q.h.y; });
      if (lee) { im.setMatrixAt(i, M.compose(gone, Q.identity(), S.setScalar(0.001))); continue; }
      im.setMatrixAt(i, M.compose(T.set(x, y0 + 0.25 * Math.sin(z * 0.4 + b.s * 20), z), Q.setFromAxisAngle(UP, Math.atan2(-d.z, d.x)), S.set(b.l * (0.6 + 0.6 * wind), 0.05 + b.y * 0.12, 1)));
    }
    im.instanceMatrix.needsUpdate = true;
  } };
}
const UP = new Vector3(0, 1, 0);

interface Air { fog: number; dens: number; hemi: number; sun: number; lamp: number; tint: number }
const AIR: Record<string, Air> = {
  lake: { fog: 0x22313c, dens: 0.0052, hemi: 1.5, sun: 5.4, lamp: 13, tint: 0x9fc4dc },
  rift: { fog: 0x1b3140, dens: 0.017, hemi: 5.2, sun: 3.8, lamp: 22, tint: 0x9fd0e6 },
  pit: { fog: 0x0c151d, dens: 0.011, hemi: 3.4, sun: 2.4, lamp: 72, tint: 0x9fc4dc },
  hollow: { fog: 0x2c3f4b, dens: 0.0058, hemi: 6.12, sun: 4.16, lamp: 82.8, tint: 0xa9c6d8 },
  cave: { fog: 0x2b241f, dens: 0.0075, hemi: 5.1, sun: 3.2, lamp: 90, tint: 0xd8b48c },
  tomb: { fog: 0x161b26, dens: 0.006, hemi: 4.08, sun: 1.76, lamp: 82.8, tint: 0xb9c4e0 },
  shore: { fog: 0x14203a, dens: 0.0016, hemi: 3.23, sun: 1.76, lamp: 0, tint: 0xa8b8e0 },
};
const airAt = (p: V3, turned: number) => p.z > 200 && p.y < -3 ? 'rift' : p.x > 60 ? p.y > TOMB.lip - 8 ? 'shore' : p.x > 98 ? 'tomb' : 'cave' : p.y > -3 ? 'lake' : turned > 0.5 && p.y > TOMB.foot - 7 ? 'cave' : p.y > -43 && turned < 0.5 ? 'pit' : 'hollow';

export function world(rand: Rand): Object3D {
  setRents(rents.map(([a, b]) => [armAt(armU(a - 0.004)), armAt(armU(b + 0.004))].map(q => new Vector3(q.p.x, q.p.y, q.p.z)) as [Vector3, Vector3]));
  const m = matter(), root = new Group(), hub = new Group(); hub.position.y = CENTRE; root.add(hub);
  const him = lucifer(rand), st = stones(rand), pt = pit(m, rand), upper = new Group(), cave = new Group(), end = new Group();
  const surface = new Group(), art = carved(c => { him.heads.add(c.head); for (const j of him.jaws) { const q = mesh(c.dead[4], torn, false); q.scale.setScalar(6.4); q.position.y = 1.2; j.add(q); } }), torn = deadStuff(true); const cocytus = lake(rand, m, art); surface.add(cocytus, art.ice, art.rift); pt.ice.add(art.pit); root.userData.ready = art.ready; upper.add(surface, him.above, art.him, art.far); cave.add(cavern(m, rand)); const { land: shr, heaven } = shore(m, rand); end.add(tomb(m), shr, heaven); const brook = end.getObjectByName('stream')!;
  const farStone = new Group(); farStone.add(st.b, cave, end);
  root.add(st.axle); hub.add(before(st.a), before(upper), before(pt.ice), before(him.below), before(pt.stone), before(pt.chips), after(farStone));
  // The curtain of matted hair that hangs across the way on, in two halves that draw apart while the world rolls.
  const veil = [23, 37].map((z, e) => { const g = new Group(), half = z === 23 ? 9 : -9; g.position.set(6.7, 0, z); g.add(locks(150, rand, i => ({ p: new Vector3((rand() - 0.5) * 1.1, CENTRE + 10.5 - (i % 10) * 1.35 + rand(), (Math.floor(i / 10) + rand()) / 15 * half), out: new Vector3(-1, 0, (rand() - 0.5) * 0.8), s: 1.1 + rand() * 0.7 }))); root.add(g); return { g, e }; });
  const guides = guide(); for (const g of guides) root.add(g);
  const him2 = leader(), blown = spindrift(rand); root.add(him2.root, blown.root);
  const lit = lantern(); root.add(lit.root, lit.light);
  const lamp = new PointLight(0xffffff, 0, 34, 1.6); root.add(lamp);
  const fill = new PointLight(0xb4cddd, 0, 260, 1); root.add(fill);
  const eyeAt = new Vector3(), P = new Vector3(), last = new Vector3(1e9, 0, 0), tint = new Color(), fog = new Color(), ticks: Tick[] = him.ticks; let turn = 0, sun: DirectionalLight | null = null, hemi: HemisphereLight | null = null, scene: Scene | null = null;
  const cur = { ...AIR.lake }; const built = new Map(DIS.solids.map(q => [q.id, q.c])); let banks: Object3D | null = null, hell: Object3D[] = [], snow: Object3D[] = []; let wasShown = false;
  // One tick for the whole set.
  const probe = new Group(); const tick: StageTick = (time, dt, sim, shown) => {
    if (!scene) { let o: Object3D = root; while (o.parent) o = o.parent; scene = o as Scene; scene.traverse(q => { const l = q as DirectionalLight & HemisphereLight; if (l.isDirectionalLight && !sun) sun = l; if (l.isHemisphereLight && !hemi) hemi = l; }); }
    const q = shown && STAND[shown.id] || sim.player.p; P.set(q.x, q.y, q.z);
    eyeAt.set(P.x, P.y + 2, P.z + 5); const jump = P.distanceTo(last) > 8; last.copy(P);
    const rule = (sim as Sim & { guardians?: { all: { rolled?: number; spread?: number; wind?: number; state: string }[] } }).guardians?.all[0];
    // Which way up the world is: his rule says so; without it, the first steps to the right of the shelf do.
    const want = P.z < 200 && beyond(P) ? 1 : P.y > -4 ? 0 : rule?.rolled !== undefined ? heave(rule.rolled) : Math.max(0, Math.min(1, P.x / 8)), rolling = rule?.state === 'turning';
    turn = jump || rolling ? want : turn + (want - turn) * (1 - Math.exp(-dt * 5)); if (Math.abs(want - turn) < 0.0005) turn = want;
    hub.rotation.z = Math.PI * turn; for (const { g } of veil) { g.visible = turn < 0.95 && P.y < -60 && P.x < 60; g.scale.z = Math.max(0.03, 1 - turn * 1.05); }
    const c = time % 9.4, spread = (shown?.id === 'dis-behold' ? [0.12 + 0.8 * smooth(0.1, 1, shown.u), 0.95, 0.9, 0.5][shown.shot] : shown ? undefined : rule?.spread) ?? (c < 5.2 ? 0 : c < 7.2 ? (c - 5.2) / 2 : (9.4 - c) / 2.2 * (0.55 + 0.45 * Math.cos((c - 7.2) * 8.5)));
    for (const t of ticks) t(time, dt, spread);
    // Hell's own cliffs, smoke and snow belong to the lake. Under the ice there is nothing to see them by, and past the centre there is no Hell.
    if (!hell.length || !hell[0].parent) { const own = (...at: number[]) => scene!.children.filter(q => !q.frustumCulled && at.includes(q.renderOrder)); hell = own(-10, -8, -6, 50); snow = own(12, 13, 14); if (!hell.some(q => (q as Mesh).material && !((q as Mesh).material as Material).transparent)) console.error('dis: the common cliffs of Hell were not found, so they will stand behind Lucifer; see renderOrder in src/render/sky.ts'); }
    for (const q of hell) q.visible = false; if (banks ??= scene!.getObjectByName('ground') ?? null) banks.visible = P.y < -45 || P.x > 60;   // laid for square blocks; the carved ice has snow of its own
    for (const q of snow) q.visible = turn < 0.5 && P.x < 60;
    for (const q of sim.movers) st.alive.get(q.solid)?.position.set(q.c.x - built.get(q.solid)!.x, q.c.y - built.get(q.solid)!.y, q.c.z - built.get(q.solid)!.z);
    pt.chips.rotation.y = time * 0.006; for (const d of cocytus.userData.dead as { o: Object3D; z: number }[]) d.o.visible = Math.abs(d.z - P.z) < 56;
    // Draw only the half of the world that can be seen.
    const low = P.y < -3 && P.z < 200 || P.x > 60; const inCave = P.x > 60 || turn > 0.5 && P.y > TOMB.foot - 4; upper.visible = turn < 0.5 && P.x < 60 && P.y > -48; surface.visible = P.y > -8 || P.z > 200; art.rift.visible = P.z < 325 && P.z > 185; pt.ice.visible = !inCave && (P.z < 60 || low); farStone.visible = turn > 0.001 || P.y < -50; end.visible = P.x > 40; brook.visible = P.x > 90; st.b.visible = turn > 0.001; cave.visible = P.x < 100 || P.y < TOMB.foot + 20; him.below.visible = low && P.x < 100; him.flank.visible = P.y > -62 && turn < 0.5; him.hip.visible = P.y < -34 && P.y > TOMB.foot - 60 && (turn < 0.5 || P.y < TOMB.foot + 9); shr.visible = P.x > 60 && P.y > 8; st.axle.visible = low && P.x < 60; pt.stone.visible = low && P.x < 60 && P.y < -40; pt.chips.visible = P.y < -40 && P.x < 60; st.a.visible = P.x < 60;
    const wind = shown ? 0 : rule?.wind ?? 0; air.gale.value = wind; air.run.value = (air.run.value + dt * 24 * wind) % 4000; air.scour.value += ((wind > 0.3 ? 1 : 0) - air.scour.value) * (1 - Math.exp(-dt * (wind > 0.3 ? 1.6 : 0.16))); him2.step(sim, time, dt, wind, jump, !!shown || P.z < 292 || P.y < -4); blown.step(P, dt, wind, turn < 0.5 && P.x < 60 && P.y > -4 && !shown, sim);
    let met = false, hung = false; for (const g of guides) {
      if (shown) { g.visible = false; continue; } const near = g.position.distanceTo(P); if (near < 3.4) g.visible = false;
      if (jump || near > 30 || wasShown || g.position.z > 200) g.visible = near < 75 && near >= 3.4 && !(turn < 0.5 && (g.position.x > 60 || g.position.x > 30 && g.position.y < 0 && g.position.z < 200)) && !passed(P, g.position);
      if (g.position.z > 200) { if (met || P.z > 303) g.visible = false; met ||= g.visible; } else if (g.position.z > 40 && g.position.y > -1) { if (met) g.visible = false; met ||= g.visible; } else if (among(P)) { g.visible = !hung && near >= 3.4 && turn > 0.5 && !passed(P, g.position); hung ||= g.visible; }   // on the lake he is one man, and in one place
    }
    const guide1 = him2.root.visible ? him2.root : guides.filter(g => g.visible && (g.position.z > 40 || g.position.y > 20)).sort((a, b) => a.position.distanceTo(P) - b.position.distanceTo(P))[0] ?? null; lit.step(turn < 0.5 && !shown ? guide1 : null, shown?.id === 'dis-behold' && shown.shot === 0 ? { x: -2.2, y: 12.02, z: 187.7 } : null, time, eyeAt);
    wasShown = !!shown;
    const A = AIR[airAt(P, turn)], k = jump ? 1 : 1 - Math.exp(-dt * 1.4); cur.dens += (A.dens - cur.dens) * k; cur.hemi += (A.hemi - cur.hemi) * k; cur.sun += (A.sun - cur.sun) * k; cur.lamp += (A.lamp - cur.lamp) * k; fog.lerp(tint.setHex(A.fog), jump ? 1 : k); lamp.color.lerp(tint.setHex(A.tint), k);
    const f = scene!.fog as FogExp2 | null; if (f && 'density' in f) { f.density = cur.dens; f.color.copy(fog); } if (scene!.background instanceof Color) scene!.background.copy(fog);
    if (sun) sun.intensity = cur.sun; if (hemi) hemi.intensity = cur.hemi; lamp.intensity = cur.lamp; // A second, far light to model him by: high before his faces on the lake, out in the void at the centre.
    const caved = inCave && P.x < 76, low2 = P.y < -45 && P.x < 60; fill.intensity = caved ? 260 : P.x > 98 && P.y < TOMB.lip - 6 ? 60 : P.x > 60 ? 0 : low2 ? 340 : P.y > -4 ? 420 : 0; if (P.x > 98) fill.position.set(TOMB.x + 5, P.y + 9, TOMB.z + 3); else if (caved) fill.position.set(48, TOMB.foot + 46, 62); else if (low2) fill.position.set(26, P.y + 34, 88); else fill.position.set(-52, 96, 92); if (rolling) { const k = Math.sin(Math.PI * turn); fill.intensity *= 1 + 3.2 * k; if (hemi) hemi.intensity *= 1 + 0.5 * k; lamp.intensity *= 1 + 5 * k; }   // lit from far out, brightest when he lies level, so that the whole body reads as it wheels
    lamp.position.set(P.x - 0.8, P.y + 4.2, P.z + 2.6);
  };
  probe.userData.tick = tick; root.add(probe); return root;
}
/** Slow to start, as a great wheel is, with one catch halfway where he labours. */
const heave = (u: number) => { const e = u * u * u * (u * (u * 6 - 15) + 10); return Math.max(0, Math.min(1, e + 0.022 * Math.sin(u * Math.PI * 4) * u * (1 - u) * 4)); };
/** Where the player stands when each scene plays, so a scene is lit and staged right however it is reached. */
const STAND: Record<string, V3> = { 'dis-mill': { x: 0, y: 0, z: SHORE - 8 }, 'dis-hand': { x: -36, y: RIFT, z: 254 }, 'dis-behold': { x: 0, y: 12, z: 190 }, 'dis-straws': { x: 34, y: 30, z: 172 }, 'dis-mouths': { x: -50, y: 40, z: 5 }, 'dis-fall': { x: 26, y: -68.4, z: 86 }, 'dis-legs': { x: 31, y: TOMB.foot, z: 43 }, 'dis-stars': { x: TOMB.x + 38, y: TOMB.lip, z: TOMB.z - 2 } };
/** Among the hanging stones he is on the next one up. */
const among = (p: V3) => p.x > 5 && p.x < 60 && p.y < -47;
const passed = (p: V3, g: Vector3) => among(p) ? g.y < p.y + 0.6 || g.y > p.y + 14 || g.x > 52 : p.x > 100 && p.y < TOMB.lip - 2 ? g.y < p.y - 2 : p.x > 60 ? g.x < p.x - 6 : p.y < -4 ? g.y > p.y + 6 : g.z > p.z + 2 && p.y > -4;
