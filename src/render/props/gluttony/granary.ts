import { Group, Mesh, type Material, type Object3D } from 'three/webgpu';
import { wick } from './clutter.ts';
import level from '../../../levels/gluttony.ts';
import { G } from '../../../levels/gluttony/plan.ts';
import type { Tick } from '../types.ts';
import * as M from './matter.ts';
import { noise, Soup, type P3 } from './mesh.ts';

type R = () => number;
const box = (id: string) => level.solids.find(s => s.id === id)!, S = G.silo, W = G.mill;
const mesh = (s: Soup, m: Material, shade = true) => { const o = new Mesh(s.geometry(), m); o.castShadow = shade; o.receiveShadow = true; return o; };
/** Where the grain comes in: over each gate, from a chute in the wall down to the drift. */
const CHUTES: P3[] = [[3, 28.4, -270.2], [15.6, 28.4, -266.4], [0.9, 28.4, -264.2]];

/** The granary: the mill and its stone, the silo and what fills it, and the roof that fell in. */
export function granary(r: R): { o: Object3D; tick: Tick } {
  const g = new Group();
  // The millstone: a drum of grit, dished on both faces, bound in iron, on an arm that reaches it from the king-post.
  const drum = new Soup(), hoop = new Soup(), arm = new Soup(), roll = new Group(), sweep = new Group();
  { const prof: [number, number][] = [[0, -0.7], [0.5, -0.7], [0.62, -0.92], [1.32, -1.04], [1.46, -0.92], [1.48, 0], [1.46, 0.92], [1.32, 1.04], [0.62, 0.92], [0.5, 0.7], [0, 0.7]]; for (let k = 0; k < 18; k++) drum.lathe([0, 0, 0], [1, 0, 0], prof, 2, 0.8 + r() * 0.55, k / 18, (k + 0.92) / 18);
    for (const x of [-0.7, 0.7]) hoop.lathe([x, 0, 0], [1, 0, 0], [[1.4, -0.09], [1.53, -0.09], [1.53, 0.09], [1.4, 0.09]], 30); hoop.lathe([0, 0, 0], [1, 0, 0], [[0, -1.2], [0.24, -1.2], [0.24, 1.2], [0, 1.2]], 12);
    // Across its back, a boarded saddle where the miller stood. It is what you ride.
    arm.tube([[-W.r, 0, 0], [-W.r * 0.4, 0.04, 0], [1.4, 0, 0]], t => 0.17 - t * 0.04, 8, 1.1); for (const z of [-1.12, 1.12]) arm.box([0, 1.46, z], 1.16, 0.06, 0.08, 0, 1.1); for (let i = 0; i < 5; i++) arm.box([(i - 2) * 0.47, 1.545, 0], 0.21, 0.045, 1.16 - r() * 0.06, 0, 1.2 + r() * 0.9);
    for (const x of [-1.24, 1.24]) { arm.tube([[x, 0, 0], [x * 0.96, 0.8, 0.75], [x * 0.9, 1.44, 1.1]], () => 0.07, 6, 1.1); arm.tube([[x, 0, 0], [x * 0.96, 0.8, -0.75], [x * 0.9, 1.44, -1.1]], () => 0.07, 6, 1.1); }
    roll.add(mesh(drum, M.pale()), mesh(hoop, M.iron())); sweep.add(roll, mesh(arm, M.wood())); g.add(sweep); }
  // The trough it has worn, and the meal it threw out.
  { const rut = new Soup(), meal = new Soup(), n = 72, at = (i: number, q: number, y: number): P3 => { const a = i / n * Math.PI * 2; return [W.x + Math.sin(a) * q, 8 + y, W.z + Math.cos(a) * q]; };
    for (let i = 0; i < n; i++) { rut.quad(at(i, W.r - 1.15, 0.035), at(i, W.r + 1.15, 0.035), at(i + 1, W.r + 1.15, 0.035), at(i + 1, W.r - 1.15, 0.035), 0.75); }
    // Thrown out by the stone and trodden since: heaped in places, scattered in others, gone in a few.
    const m1 = 168, OFF = [0, 0.16, 0.38, 0.68, 1.05]; for (const s of [-1, 1]) { const deep = (i: number, j: number) => { const k = i % m1, many = Math.max(0, noise(Math.cos(k / m1 * 6.2832) * 2.6 + 5, s, Math.sin(k / m1 * 6.2832) * 2.6 + 5) * 1.9 - 0.62), a = k / m1 * 6.2832, R = W.r + s * (1.2 + OFF[j]); return -0.03 + many * [0.05, 0.3, 0.26, 0.11, 0][j] * (0.72 + 0.56 * noise(Math.cos(a) * R * 3.1, j, Math.sin(a) * R * 3.1)) + (j && j < 4 ? 0.03 : 0); };
      const p = (i: number, j: number): P3 => { const a = i / m1 * 6.2832, w = OFF[j] * (0.75 + 0.6 * noise(Math.cos(a) * 6 + 9, s, Math.sin(a) * 6 + 9)), q = W.r + s * (1.2 + w); return [W.x + Math.sin(a) * q, 8 + deep(i, j), W.z + Math.cos(a) * q]; };
      const up = (i: number, j: number): P3 => { const u = p(i + 1, j), v = p((i + m1 - 1) % m1, j), x = p(i, Math.min(4, j + 1)), y = p(i, Math.max(0, j - 1)), A = u.map((q, k) => q - v[k]), B = x.map((q, k) => q - y[k]), N: P3 = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], l = (Math.hypot(...N) || 1) * (N[1] < 0 ? -1 : 1); return [N[0] / l, N[1] / l, N[2] / l]; };
      for (let i = 0; i < m1; i++) for (let j = 0; j < 4; j++) meal.smooth([p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)], [up(i, j), up(i, j + 1), up(i + 1, j + 1), up(i + 1, j)], 1); }
    const m = mesh(meal, M.grain(), false); g.add(mesh(rut, M.masonry(), false), m); (m.material as Material).side = 2; }
  // Sacks, slumped where they were dropped.
  { const s = new Soup(); for (const [x, z, y] of [[-15, -274.6, 8], [-13.7, -275, 8], [-14.4, -274.4, 8.75], [-3.4, -274.8, 8], [-2.3, -273.6, 8], [-15.1, -271.6, 8], [-2.4, -258.6, 8], [-3.6, -258.2, 8]]) { const a = r() * 6.28, l: P3 = [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4]; s.lathe([x, y - 0.05, z], l, [[0, 0], [0.5, 0.02], [0.62, 0.3], [0.52, 0.72], [0.2, 0.98], [0.12, 1.06], [0.26, 1.2], [0, 1.22]], 11, 0.8 + r() * 0.5); } g.add(mesh(s, M.cloth())); }
  // The grain: one drift with a skirt that hides its sides, at whichever level the sim has it.
  const drift = new Group(); { const s = new Soup(), c = box('grain-0'), nx = 26, nz = 22, top = (i: number, j: number): P3 => { const x = -c.h.x + i / nx * c.h.x * 2, z = -c.h.z + j / nz * c.h.z * 2, e = Math.min(c.h.x - Math.abs(x), c.h.z - Math.abs(z)); return [x, (noise(x * 0.4 + 9, 1, z * 0.4) - 0.5) * 0.24 + 0.05 + 0.3 * Math.exp(-e * 1.6), z]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) s.quad(top(i, j + 1), top(i + 1, j + 1), top(i + 1, j), top(i, j));
    const o = mesh(s, M.grain(), false); drift.add(o); g.add(drift); }
  // Chutes, and what comes down them.
  const falls = CHUTES.map(([x, y, z]) => { const w = new Soup(), p = new Soup(), n = 9; for (const s of [-1, 1]) w.box([x + s * 0.62, y + 0.3, z], 0.07, 0.6, 0.62, 0, 1.2); w.box([x, y + 0.85, z], 0.7, 0.07, 0.62, 0, 1.2); w.box([x, y - 0.25, z], 0.7, 0.07, 0.62, 0, 1.2); g.add(mesh(w, M.wood()));
    for (let q = 0; q < 3; q++) { const a = q / 3 * Math.PI, at = (u: number, k: number): P3 => { const t = k / n, b = 0.34 + t * 0.55; return [u * Math.cos(a) * b, -t, u * Math.sin(a) * b]; }; for (let k = 0; k < n; k++) p.quad(at(-1, k + 1), at(1, k + 1), at(1, k), at(-1, k)); }
    const o = new Mesh(p.geometry(), M.pour()); o.position.set(x, y - 0.2, z); o.renderOrder = 4; o.visible = false; g.add(o); const pile = new Soup(); pile.lathe([0, -0.1, 0], [0, 1, 0], [[2.3, 0], [1.3, 0.35], [0.4, 0.95], [0, 1.05]], 18); const h = mesh(pile, M.grain(), false); h.visible = false; g.add(h); return { o, h }; });
  // The gates: an iron wheel on the wall in each recess, limewashed behind, with a light.
  { const iron = new Soup(), lime = new Soup(); S.gates.forEach((p, i) => { const n: P3 = i === 0 ? [0, 0, 1] : i === 1 ? [-1, 0, 0] : [1, 0, 0], u: P3 = [n[2], 0, -n[0]], c: P3 = i === 0 ? [p.x, p.y + 1.35, -276.3] : i === 1 ? [19.2, p.y + 1.35, p.z] : [-3.15, p.y + 1.35, p.z];
      const at = (a: number, q: number, k: number): P3 => [c[0] + u[0] * Math.cos(a) * q + n[0] * k, c[1] + Math.sin(a) * q, c[2] + u[2] * Math.cos(a) * q + n[2] * k];
      iron.tube(Array.from({ length: 25 }, (_, j) => at(j / 24 * 6.283, 0.62, 0.3)), () => 0.055, 6, 1, false); for (let j = 0; j < 6; j++) iron.tube([at(0, 0, 0.3), at(j / 6 * 6.283, 0.62, 0.3)], () => 0.035, 5); iron.tube([at(0, 0, -0.1), at(0, 0, 0.4)], () => 0.09, 7);
      // The hatch it works: old boards in iron straps, of different heights and let into the wall.
      for (let j = 0; j < 6; j++) { const a = (j - 2.5) * 0.37, h = 1.12 + r() * 0.16; lime.box([c[0] + u[0] * a + n[0] * 0.02, c[1] - 0.05 + r() * 0.06, c[2] + u[2] * a + n[2] * 0.02], n[0] ? 0.07 + r() * 0.02 : 0.176, h, n[2] ? 0.07 + r() * 0.02 : 0.176, 0, 0.75 + r() * 0.6); }
      for (const y of [-0.8, 0.72]) iron.box([c[0] + n[0] * 0.1, c[1] + y, c[2] + n[2] * 0.1], n[0] ? 0.03 : 1.14, 0.09, n[2] ? 0.03 : 1.14, 0, 0.9); { const q = at(0.6, 1.3, 0.2); g.add(wick(q[0], q[1] - 0.14, q[2])); } }); g.add(mesh(iron, M.iron()), mesh(lime, M.wood())); }
  // The bars across the crown, on the side the leap is.
  const bars = new Group(); { const s = new Soup(), b = box('crown-bars'); for (let i = 0; i < 17; i++) { const x = -b.h.x + 0.25 + i * 0.556; s.tube([[x, -b.h.y - 0.05, 0], [x, -b.h.y + 0.4, 0], [x + (r() - 0.5) * 0.05, 0, 0], [x, b.h.y, 0]], t => t < 0.05 ? 0.01 : 0.055, 6); } for (let j = 0; j < 5; j++) s.box([0, -b.h.y + 0.6 + j * 0.85, 0.05], b.h.x, 0.05, 0.035); bars.add(mesh(s, M.iron())); bars.position.set(b.c.x, b.c.y, b.c.z); g.add(bars); }
  // The roof: trusses that held, boards that did not. It is more hole than roof.
  { const w = new Soup(); for (let z = -257; z > -270; z -= 4) { w.box([1.2, 30, z], 18.4, 0.3, 0.24, 0, 1); w.tube([[-17, 30, z], [1.2, 37, z], [19.6, 30, z]], () => 0.2, 5); for (const x of [-10, -4, 6.4, 12.4]) w.tube([[x, 30.2, z], [x, 37 - Math.abs(x - 1.2) * 0.385, z]], () => 0.13, 5); }
    const open = (x: number, z: number) => Math.hypot((x - 8.5) / 6.4, (z + 263.5) / 4.6) < 0.95 + noise(x * 0.9, 4, z * 0.9) * 0.5 || Math.hypot((x + 7) / 1.5, z + 263) < 3 + noise(x, 2, z) * 2.4 || noise(x * 0.42 + 3, 9, z * 0.42) > 0.56;
    for (let i = 0; i < 62; i++) for (let j = 0; j < 8; j++) { const x = -17.4 + i * 0.6, z = -256.4 - j * 1.9; if (open(x, z) || r() < 0.12) continue; const y = 37.3 - Math.abs(x - 1.2) * 0.385; w.box([x, y + r() * 0.06, z], 0.3, 0.2, 0.96, 0, 0.7 + r() * 0.6); }
    g.add(mesh(w, M.wood())); }
  // Light through both holes, leaning the way the rain-light leans.
  { const s = new Soup(), n = 20, lean: P3 = [0.42 / 0.62, 0, 0.66 / 0.62]; for (const [x, z, rx, rz, y0, len] of [[8.5, -266.4, 4.4, 3, 34, 14], [-6.2, -266, 1.6, 1.6, 33.5, 25]]) { const at = (i: number, t: number): P3 => { const a = i / n * 6.283; return [x + Math.cos(a) * rx + lean[0] * len * t * 0.25, y0 - len * t, z + Math.sin(a) * rz + lean[2] * len * t * 0.25]; };
      for (let k = 0; k < 6; k++) for (let i = 0; i < n; i++) s.quad(at(i, (k + 1) / 6), at(i + 1, (k + 1) / 6), at(i + 1, k / 6), at(i, k / 6), 1 - (k + 0.5) / 6); } const o = new Mesh(s.geometry(), M.shaft()); o.renderOrder = 5; g.add(o); }
  // The rain comes in by every hole and runs off the broken boards in strings.
  { const s = new Soup(); for (let i = 0; i < 44; i++) { const a = r() * 6.283, silo = i < 26, x = (silo ? 8.4 : -7) + Math.cos(a) * (silo ? 5.4 : 4.2) * (0.35 + r() * 0.75), z = -263.6 + Math.sin(a) * (silo ? 4.2 : 3.4) * (0.35 + r() * 0.75), top = 36.8 - Math.abs(x - 1.2) * 0.385, foot = silo ? 7 : 8, w = 0.005 + r() * r() * 0.022; for (const b of [0, 1.571]) for (let k = 0; k < 8; k++) { const at = (u: number, t: number): P3 => [x + Math.cos(b + a) * u * w * (1 + t), top - (top - foot) * t, z + Math.sin(b + a) * u * w * (1 + t)]; s.quad(at(-1, (k + 1) / 8), at(1, (k + 1) / 8), at(1, k / 8), at(-1, k / 8)); } }
    const o = new Mesh(s.geometry(), M.fall()); o.renderOrder = 5; g.add(o); }

  const tick: Tick = (t, _dt, sim) => {
    g.visible = !sim || sim.player.p.z < -196 && sim.player.p.z > -345 || !!sim.cutscene; if (!g.visible) return;
    const st = sim?.movers.find(m => m.solid === 'millstone'), c = st?.c ?? box('millstone').c, a = Math.atan2(c.x - W.x, c.z - W.z);
    sweep.position.set(c.x, c.y - 0.02, c.z); sweep.rotation.y = a - Math.PI / 2; roll.rotation.x = (st?.travel ?? 0) / 1.48;
    const lift = sim?.movers.find(m => m.solid === 'crown-bars'); if (lift) bars.position.y = lift.c.y;
    let y: number = S.levels[0]; for (const i of [1, 2, 3]) { const m = sim?.movers.find(q => q.solid === `grain-${i}`); const up = !!sim && sim.isOn(`grain-${i}`), now = m ? m.c.y + box(`grain-${i}`).h.y : 0; if (up) y = Math.max(y, now); const flows = up && now < S.levels[i] - 0.02, f = falls[i - 1]; f.o.visible = f.h.visible = flows; if (flows) { const q = CHUTES[i - 1]; f.o.scale.set(1, q[1] - 0.2 - now, 1); f.h.position.set(q[0], now, q[2]); f.h.scale.y = 1 + Math.sin(t * 9) * 0.04; } }
    drift.position.set(S.x, y, S.z);
  };
  return { o: g, tick };
}
