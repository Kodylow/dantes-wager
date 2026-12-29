import { Color, FogExp2, Group, Mesh, PointLight, SphereGeometry, type Material, type Object3D, type Scene } from 'three/webgpu';
import level from '../../../levels/gluttony.ts';
import { G } from '../../../levels/gluttony/plan.ts';
import type { Tick } from '../types.ts';
import { carcass, hook } from './clutter.ts';
import * as M from './matter.ts';
import { add, noise, Soup, type P3 } from './mesh.ts';

type R = () => number;
const H = G.hall, box = (id: string) => level.solids.find(s => s.id === id)!;
const mesh = (s: Soup, m: Material) => { const o = new Mesh(s.geometry(), m); o.castShadow = o.receiveShadow = true; return o; };
const ring = (out: Soup, c: P3, rad: number, th: number, flat: boolean, n = 28) => out.tube(Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2; return (flat ? [c[0] + Math.cos(a) * rad, c[1], c[2] + Math.sin(a) * rad] : [c[0] + Math.cos(a) * rad, c[1] + Math.sin(a) * rad, c[2]]) as P3; }), () => th, 6, 1, false);
const chain = (out: Soup, a: P3, b: P3) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(l / 0.55)); for (let i = 0; i < n; i++) { const q = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; out.tube([q((i + 0.06) / n), q((i + 0.5) / n), q((i + 0.94) / n)], t => 0.03 + 0.05 * Math.sin(t * Math.PI), 4); } };

/** The colour of the air, by where the player stands: [from z, fog]. The rain is grey; what was a kitchen is still warm; the open aqueduct is the coldest. */
const AIR: [number, number][] = [[0, 0x35423f], [-48, 0x35423f], [-60, 0x40413a], [-100, 0x43402f], [-112, 0x57432a], [-136, 0x573f27], [-150, 0x49332a], [-196, 0x422f2b], [-212, 0x4c5d66], [-262, 0x506068], [-275, 0x35423f], [-336, 0x3a3d3c], [-345, 0x4b4f4c], [-408, 0x4b4f4c], [-420, 0x31403c], [-540, 0x31403c]];

/** Everything in the drowned hall that moves, burns or runs. Follows the movers of the sim, never leads them. */
export function hall(r: R): { o: Object3D; tick: Tick } {
  const g = new Group(), follow: { id: string; o: Object3D; y0: number }[] = [], ride = (id: string, ...parts: Object3D[]) => { const s = box(id), o = new Group(); o.add(...parts); o.position.set(s.c.x, s.c.y, s.c.z); g.add(o); follow.push({ id, o, y0: s.c.y }); return o; };
  // Candle-rings: an iron hoop, a boarded floor, candles that never went out, a chain into the dark.
  for (let i = 0; i < 3; i++) { const iron = new Soup(), wood = new Soup(), wax = new Soup(); for (let k = 0; k < 5; k++) wood.box([0, 0.24, -1.36 + k * 0.68], 1.62, 0.055, 0.32, 0, 0.8 + r() * 0.5);
    ring(iron, [0, 0.1, 0], 2.05, 0.09, true); ring(iron, [0, -0.25, 0], 1.7, 0.05, true); for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * 6.283, x = Math.cos(a) * 2.05, z = Math.sin(a) * 2.05; if (k % 2) chain(iron, [x, 0.15, z], [0, 5.6, 0]); iron.lathe([x, 0.12, z], [0, 1, 0], [[0, 0], [0.16, 0.02], [0.18, 0.07], [0, 0.05]], 8); wax.tube([[x, 0.16, z], [x, 0.42 + r() * 0.2, z]], () => 0.055, 6, 1.5); }
    chain(iron, [0, 5.6, 0], [0, 26, 0]); const fl = new Soup(); for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * 6.283; fl.lathe([Math.cos(a) * 2.05, 0.6, Math.sin(a) * 2.05], [0, 1, 0], [[0, 0], [0.05, 0.05], [0, 0.22]], 6); }
    ride(`ring-${i}`, mesh(iron, M.iron()), mesh(wood, M.wood()), mesh(wax, M.bone()), new Mesh(fl.geometry(), M.tallow())); }
  // The spit-wheel: two great hoops with a platter slung between them on each of four arms.
  const W = H.wheel, spin = new Group(), hoop = new Soup(), beam = new Soup(); for (const z of [-1.75, 1.75]) { ring(hoop, [0, 0, z], H.radius + 0.1, 0.13, false, 40); ring(hoop, [0, 0, z], 0.9, 0.12, false, 16); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; beam.tube([[Math.cos(a) * 0.4, Math.sin(a) * 0.4, z], [Math.cos(a) * H.radius, Math.sin(a) * H.radius, z]], () => 0.12, 5, 0.9); } }
  for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283; hoop.tube([[Math.cos(a) * H.radius, Math.sin(a) * H.radius, -1.9], [Math.cos(a) * H.radius, Math.sin(a) * H.radius, 1.9]], () => 0.07, 6); } hoop.tube([[0, 0, -4.2], [0, 0, 2.6]], () => 0.22, 8); spin.add(mesh(hoop, M.iron()), mesh(beam, M.wood())); spin.position.set(W.x, W.y, W.z); g.add(spin);
  for (let i = 0; i < 4; i++) { const s = new Soup(); s.box([0, 0.2, 0], 1.48, 0.09, 1.48, 0, 1); s.box([0, 0.02, 0], 1.3, 0.14, 1.3, 0, 0.6); for (const x of [-1.42, 1.42]) s.box([x, 0.02, 0], 0.07, 0.22, 1.5); for (const z of [-1.45, 1.45]) s.box([0, 0.02, z], 1.48, 0.22, 0.06); ride(`spit-${i}`, mesh(s, M.iron())); }
  // The hearth behind it, in the west wall: an arch, a bed of embers the rain never reached, and chains.
  { const stone = new Soup(), bed = new Soup(), iron = new Soup(), n = 15, X = -35.4, z0 = W.z - 1.5, w = 6.6, spring = 4.2;
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI, y = spring + Math.sin(a) * w, z = z0 + Math.cos(a) * w; stone.stone([X, y, z], [0, Math.cos(a), Math.sin(a) * -1], [0, Math.sin(a), Math.cos(a)], [1, 0, 0], 0.68, 0.62, 1.2, 0.08, 0.9 + r() * 0.5); }
    for (const s of [-1, 1]) for (let j = 0; j < 5; j++) stone.stone([X, 0.4 + j * 0.92, z0 + s * w], [0, 0, -1], [0, 1, 0], [1, 0, 0], 0.72, 0.45, 1.25, 0.08, 0.8 + r() * 0.5);
    const N = 22, at = (i: number, j: number): P3 => { const a = i / N * Math.PI, t = j / 7; return [X + 0.1 + (1 - t) * 0.4, t * (spring + Math.sin(a) * (w - 0.7)) * (j === 7 ? 1 : 1), z0 + Math.cos(a) * (w - 0.7) * (0.15 + 0.85 * Math.sqrt(t))]; }; for (let i = 0; i < N; i++) for (let j = 0; j < 7; j++) stone.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), 0.16);
    for (let i = 0; i < 90; i++) { const z = z0 + (r() * 2 - 1) * (w - 1), q = 1 - Math.abs(z - z0) / w, s = 0.18 + r() * 0.34; bed.box([X + 0.5 + r() * 1.7, 0.2 + r() * 1.7 * q, z], s, s * 0.7, s, r() * 6, 0.6 + r() * 0.8); }
    for (let i = 0; i < 6; i++) hook(iron, -33 + i * 2.7, 18.2, W.z + 5 - (i % 3) * 5.8, 2.5 + r() * 2.5, r); g.add(mesh(stone, M.masonry()), new Mesh(bed.geometry(), M.ember()), mesh(iron, M.iron())); }
  // The meat-rail: a track in the dark, and six sides of something on trays under it.
  for (let i = 0; i < 6; i++) { const iron = new Soup(), bone = new Soup(), wood = new Soup(); wood.box([0, 0.2, 0], 1.28, 0.09, 1.28, 0, 0.9); for (const x of [-1.24, 1.24]) iron.box([x, 0.08, 0], 0.06, 0.2, 1.3); for (const z of [-1.24, 1.24]) iron.box([0, 0.08, z], 1.28, 0.2, 0.06); for (const x of [-1, 1]) for (const z of [-1, 1]) chain(iron, [x * 1.2, 0.2, z * 1.2], [0, 4.6, 0]); chain(iron, [0, 4.6, 0], [0, 9.4, 0]); carcass(bone, 0.75, 0.3, 0, 0, 0.62, r); ride(`hook-${i}`, mesh(iron, M.iron()), mesh(wood, M.wood()), mesh(bone, M.bone())); }
  { const s = new Soup(); for (const y of [19.9, 20.3]) s.tube([[-9.6, y, -153.6], [-9.6, y, -174.6], [0.4, y, -174.6], [0.4, y, -153.6], [-9.6, y, -153.6]], () => 0.12, 5); g.add(mesh(s, M.iron())); }
  // The ovens: two black mouths with fire at the back. The jets of the sim come out of them.
  { const bed = new Soup(), dark = new Soup(); for (const [x, z, s] of [[-13.5, -131, 1], [1.5, -136.2, -1]] as const) { dark.box([x - s * 0.9, 1.9, z], 0.9, 1.45, 1.35, 0, 0.12); for (let i = 0; i < 16; i++) bed.box([x + s * 0.02, 0.7 + r() * 0.7, z + (r() * 2 - 1) * 1.1], 0.1 + r() * 0.1, 0.1 + r() * 0.14, 0.12 + r() * 0.16, r() * 6, 0.7 + r() * 0.6); } g.add(mesh(dark, M.masonry()), new Mesh(bed.geometry(), M.ember())); }
  // The flood: a wall of filth as high as a house, hidden until the dam goes.
  const wave = new Group(); { const s = new Soup(), n = 26, m = 9, at = (i: number, j: number): P3 => { const u = i / n * 2 - 1, t = j / m, k = 1 - Math.abs(u) ** 3 * 0.5, y = -10 + 15.5 * t * k + noise(i * 0.7, j * 0.8, 2) * 1.6 * t; return [u * 17, y, 2.5 - Math.sin(t * 2.5) * 3.4 + noise(i * 0.5, 4, j * 0.4) * 1.8 + (t > 0.85 ? -1.6 : 0)]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) s.quad(at(i + 1, j), at(i, j), at(i, j + 1), at(i + 1, j + 1)); for (let i = 0; i < n; i++) { const a = at(i, m), b = at(i + 1, m); s.quad(b, a, [a[0], a[1] - 1.5, a[2] + 16], [b[0], b[1] - 1.5, b[2] + 16]); } const o = new Mesh(s.geometry(), M.flood()); o.castShadow = true; wave.add(o); wave.visible = false; g.add(wave); }
  // Casks: staves, hoops, and they roll the way the race runs.
  const casks = [0, 1, 2].map(i => { const wood = new Soup(), iron = new Soup(), prof: [number, number][] = [[0, -1.5], [0.82, -1.5], [0.98, -0.8], [1.04, 0], [0.98, 0.8], [0.82, 1.5], [0, 1.5]]; for (let k = 0; k < 12; k++) wood.lathe([0, 0, 0], [1, 0, 0], prof, 2, 0.65 + r() * 0.7, k / 12, (k + 0.94) / 12); for (const x of [-1.15, -0.5, 0.5, 1.15]) iron.lathe([x, 0, 0], [1, 0, 0], [[Math.abs(x) > 1 ? 0.94 : 1.05, -0.07], [Math.abs(x) > 1 ? 0.94 : 1.05, 0.07]], 20); const o = new Group(); o.add(mesh(wood, M.wood()), mesh(iron, M.iron())); ride(`cask-${i}`, o); return o; });
  // The cellar: a barrel vault over the race, tuns along its outer wall, and wine where there was filth.
  { const [x0, x1] = H.race, stone = new Soup(), wood = new Soup(), iron = new Soup(), mid = (x0 + x1) / 2, half = (x1 - x0) / 2; for (let z = -59; z > -94; z -= 6.8) for (let i = 0; i < 15; i++) { const a = (i + 0.5) / 15 * Math.PI, rx = half - 0.7, u: P3 = [-Math.sin(a) * rx, Math.cos(a) * 3.4, 0], l = Math.hypot(u[0], u[1]), t: P3 = [u[0] / l, u[1] / l, 0], c: P3 = [mid + Math.cos(a) * rx, 5.1 + Math.sin(a) * 3.4, z], w = l * Math.PI / 30 - 0.02, tint = 0.8 + r() * 0.5;
      stone.stone(c, t, [0, 0, 1], [t[1], -t[0], 0], w, 0.5, 0.3, 0.05, tint); stone.stone(c, t, [0, 0, 1], [-t[1], t[0], 0], w, 0.5, 0.3, 0.05, tint); stone.stone(add(c, [0, 0, 0.5]), t, [t[1], -t[0], 0], [0, 0, 1], w, 0.3, 0.02, 0.05, tint); stone.stone(add(c, [0, 0, -0.5]), t, [-t[1], t[0], 0], [0, 0, -1], w, 0.3, 0.02, 0.05, tint); }
    for (let z = -62; z > -90; z -= 5.4) { wood.lathe([x1 - 0.4, 2, z - 1.9], [0, 0, 1], [[0, 0], [1.55, 0], [1.85, 1], [1.92, 1.9], [1.85, 2.8], [1.55, 3.8], [0, 3.8]], 20, 0.8 + r() * 0.4); for (const k of [0.4, 1.5, 2.3, 3.4]) iron.lathe([x1 - 0.4, 2, z - 1.9 + k], [0, 0, 1], [[1.94 - Math.abs(k - 1.9) * 0.14, -0.06], [1.94 - Math.abs(k - 1.9) * 0.14, 0.06]], 20); }
    g.add(mesh(stone, M.pale()), mesh(wood, M.wood()), mesh(iron, M.iron()));
    const dark = new Soup(), rim = new Soup(); for (let i = 0; i < 3; i++) { const x = x0 + (x1 - x0) / 3 * (i + 0.5); dark.box([x, 1.36, -91.96], 1.72, 1.1, 0.03, 0, 0.05); for (const s of [-1, 1]) rim.box([x + s * 1.86, 1.4, -91.9], 0.14, 1.2, 0.12); rim.box([x, 2.5, -91.9], 2, 0.1, 0.14); } g.add(mesh(dark, M.iron()), mesh(rim, M.wood()));   // the doors the casks come out of
    const wine = new Soup(), n = 24; for (let i = 0; i < 12; i++) for (let j = 0; j < n; j++) { const p = (a: number, b: number): P3 => { const x = x0 + (x1 - x0) * a / 12, z = -57 - 35 * b / n; return [x, 0.5 + noise(x * 0.6, 1, z * 0.6) * 0.1, z]; }; wine.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)); } const s = new Mesh(wine.geometry(), M.mire(-2.2, true)); s.receiveShadow = true; g.add(s); }
  // The butcher's blocks, scored on every side and bound in iron. Each hangs until its chain is loosed.
  const slack: Mesh[] = []; H.blocks.forEach((_, i) => { const s = box(`block-${i}`), w = new Soup(), k = new Soup(), c = new Soup(), a = s.h; for (let x = 0; x < 4; x++) for (let z = 0; z < 3; z++) w.box([(x + 0.5) * a.x / 2 - a.x, 0, (z + 0.5) * a.z * 2 / 3 - a.z], a.x / 4 - 0.02, a.y - (r() * 0.03), a.z / 3 - 0.02, 0, 1.1 + r() * 0.9);
    for (const y of [-0.9, 0.9]) for (const [x, z, hx, hz] of [[0, a.z, a.x + 0.04, 0.05], [0, -a.z, a.x + 0.04, 0.05], [a.x, 0, 0.05, a.z + 0.04], [-a.x, 0, 0.05, a.z + 0.04]]) k.box([x, y, z], hx, 0.13, hz); for (let q = 0; q < 9; q++) k.box([(r() - 0.5) * 3, (r() - 0.5) * 1.4, a.z + 0.02], 0.02, 0.2 + r() * 0.25, 0.02, 0, 0.3);
    for (const x of [-1, 1]) for (const z of [-1, 1]) chain(c, [x * (a.x - 0.2), a.y, z * (a.z - 0.2)], [0, a.y + 3.4, 0]); chain(c, [0, a.y + 3.4, 0], [0, a.y + 22, 0]); const ch = mesh(c, M.iron()); slack.push(ch); ride(`block-${i}`, mesh(w, M.wood()), mesh(k, M.iron()), ch); });
  // The scale by the high table, and the spout.
  { const s = new Soup(), post = new Soup(), p = H.pan; s.lathe([0, -0.35, 0], [0, 1, 0], [[0, 0], [1.1, 0], [1.75, 0.45], [1.85, 0.7], [1.72, 0.7], [1.2, 0.62], [0, 0.62]], 24); for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + 0.78; chain(s, [Math.cos(a) * 1.7, 0.3, Math.sin(a) * 1.7], [0, 6.2, 0]); } chain(s, [0, 6.2, 0], [0, 8, 0]); ride('pan', mesh(s, M.iron()));
    post.tube([[p.x + 3.2, -0.5, p.z - 1], [p.x + 3, 9.4, p.z - 0.6], [p.x, 9.7, p.z], [p.x - 4.6, 10.2, p.z + 0.4]], t => 0.34 - t * 0.12, 8, 1.2); g.add(mesh(post, M.wood()));
    const q = H.spout, mouth = new Soup(), pour = new Soup(); mouth.tube([[q.x + 1.6, -0.4, q.z], [q.x + 1.6, 5.4, q.z], [q.x + 1.1, 6.1, q.z], [q.x + 0.35, 6, q.z]], t => 0.42 - t * 0.16, 9, 1); pour.tube([[q.x + 0.3, 5.9, q.z], [q.x + 0.05, 5.4, q.z], [q.x, 3.5, q.z], [q.x, q.y + 0.03, q.z]], t => 0.16 + t * 0.14, 9, 1, false); g.add(mesh(mouth, M.marble())); const o = new Mesh(pour.geometry(), M.fall()); o.renderOrder = 3; g.add(o); }
  // Each chain that holds a block comes down to a ring you can take in the hand. Lime on the stone behind, and a light over it.
  { const iron = new Soup(); for (const l of [H.levers.race, H.levers.rings, H.levers.wheel]) { chain(iron, [l.x, l.y + 1.45, l.z - 1.1], [l.x, l.y + 11, l.z - 1.1]); ring(iron, [l.x, l.y + 1.2, l.z - 1.1], 0.24, 0.045, false, 14); const f = new Mesh(new SphereGeometry(0.11, 8, 6).scale(0.8, 1.7, 0.8), M.tallow()); f.position.set(l.x + 0.7, l.y + 1.9, l.z - 1.1); g.add(f); iron.tube([[l.x + 0.7, l.y - 0.1, l.z - 1.1], [l.x + 0.7, l.y + 1.72, l.z - 1.1]], () => 0.035, 5); iron.lathe([l.x + 0.7, l.y + 1.7, l.z - 1.1], [0, 1, 0], [[0, 0], [0.16, 0.03], [0.18, 0.1], [0, 0.06]], 8); } g.add(mesh(iron, M.iron())); }
  // What is laid on the high table: whole, and steaming after all this time.
  { const bone = new Soup(); carcass(bone, H.high.x, H.high.y, H.high.z - 2.2, 0.1, 1.2, r); g.add(mesh(bone, M.bone())); const f = new Soup(); for (let i = 0; i < 6; i++) f.lathe([H.high.x + (i % 2 ? 0.9 : -0.9), H.high.y + 0.32, H.high.z - 3.6 + i * 1.3], [0, 1, 0], [[0, 0], [0.05, 0.05], [0, 0.22]], 6); g.add(new Mesh(f.geometry(), M.tallow())); }
  // Three lights for three roads: the hearth, the cellar, the table between.
  const lamp = (hex: number, power: number, reach: number, x: number, y: number, z: number) => { const l = new PointLight(hex, power, reach, 1.5); l.position.set(x, y, z); g.add(l); return l; };
  const fire = lamp(0xff7a2c, 210, 34, -31.5, 4.5, W.z - 1), cellar = lamp(0xff8a55, 46, 30, 27.5, 6.6, -76), board = lamp(0xffb765, 26, 16, H.high.x, H.high.y + 2.2, H.high.z);

  let last = 0; const goal = new Color(), a = new Color(), warm = new Color(0x6b3a1c), wine = new Color(0x3d161b); let scene: Scene | null = null;
  const tick: Tick = (t, dt, sim) => {
    for (const { id, o } of follow) { const m = sim?.movers.find(q => q.solid === id); if (m) o.position.set(m.c.x, m.c.y, m.c.z); }
    const seat = sim?.movers.find(q => q.solid === 'spit-0'); if (seat) spin.rotation.z = Math.atan2(seat.c.y - W.y, seat.c.x - W.x);
    for (const c of casks) c.rotation.x = c.parent!.position.z / 1.04;
    H.blocks.forEach((_, i) => { const m = sim?.movers.find(q => q.solid === `block-${i}`); slack[i].visible = !m || m.c.y > box(`block-${i}`).c.y - 0.05; });
    const flood = sim?.chases.find(c => c.id === 'flood'); wave.visible = !!flood?.on; if (flood?.on) { wave.position.set(flood.p.x, flood.p.y - 1.5 + Math.sin(t * 5) * 0.3, flood.p.z); wave.rotation.y = flood.yaw; wave.rotation.z = Math.sin(t * 2.3) * 0.02; }
    const f = 1 + Math.sin(t * 7.1) * 0.05 + Math.sin(t * 12.7 + 1) * 0.04 + Math.sin(t * 1.9) * 0.07; const k = !!sim && sim.player.p.z < -109, lit = !!sim?.isOn('oven-a');
    // Three lamps, moved on ahead of the player: hearth, cellar and table first; then the two ovens and the carver's block.
    fire.position.set(k ? -11.5 : -31.5, k ? 2.4 : 4.5, k ? -131 : W.z - 1); cellar.position.set(k ? -0.5 : 27.5, k ? 2.4 : 6.6, k ? -136.2 : -76); board.position.set(k ? -10.5 : H.high.x, k ? 10.2 : H.high.y + 2.2, k ? -170.5 : H.high.z);
    fire.intensity = (k ? lit ? 90 : 26 : 210) * f; cellar.intensity = (k ? lit ? 90 : 26 : 46) * (2 - f); board.intensity = (k ? 60 : 26) * (2 - f);
    if (!scene) { let p: Object3D | null = g; while (p?.parent) p = p.parent; scene = p as Scene; } const fog = scene?.fog as FogExp2 | null; if (!fog || !sim) return;
    const { x, z } = sim.player.p; let i = 0; while (i < AIR.length - 2 && z < AIR[i + 1][0]) i++; const [z0, c0] = AIR[i], [z1, c1] = AIR[i + 1]; goal.set(c0).lerp(a.set(c1), Math.max(0, Math.min(1, (z0 - z) / (z0 - z1))));
    if (z < -52 && z > -101) { const s = (v: number) => Math.max(0, Math.min(1, v)); goal.lerp(warm, 0.75 * s((-14 - x) / 8)).lerp(wine, 0.85 * s((x - 17) / 4)); }
    fog.color.lerp(goal, last ? 1 - Math.exp(-dt * 1.6) : 1); last = t || 1;
  };
  return { o: g, tick };
}
