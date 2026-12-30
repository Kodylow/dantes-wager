import { Group, type Mesh } from 'three/webgpu';
import type { Nimrod } from '../../../sim/guardians/nimrod.ts';
import { rng } from '../../../sim/math.ts';
import { BRICK, burnt, CORE, Mason, put, STONE, T, turn, wob, type Q } from './place-stuff.ts';
import { Vector3 } from 'three/webgpu';
const { attribute, clamp, cos, float, mix, normalize, select, sin, smoothstep, uniform, vec3 } = T;

/** How high the heap lies: to his breast before him, higher behind, and thin where Dante is set down. */
export function heap(x: number, z: number) {
  const d = Math.hypot(x, z), back = Math.min(1, Math.max(0, (4 - z) / 22)), side = Math.min(1, Math.abs(x) / 24), front = 6.2 * Math.exp(-(((d - 8) / 8.6) ** 2)) + side * side * 4 * Math.exp(-(((z - 12) / 9) ** 2)), rear = back * (10 + wob(Math.atan2(x, z) * 2.2, 4, 1) * 5) * Math.exp(-(((d - 25) / 10) ** 2)), low = z < 11 ? -Math.max(0, d - 27) * 0.75 * back - (1 - back) * Math.max(0, d - 30) * 1.2 : 0;
  return Math.max(front, front * 0.4 + rear) + low + (wob(x * 0.23, 1, z * 0.23) * 1.3 + wob(x * 0.7, 6, z * 0.7) * 0.5) * Math.min(1, Math.max(0, (24 - z) / 9)) - (z > 17 ? (z - 17) * 0.16 : 0);
}
/** The tower thrown down: each stone leaves the place it had in the wall, crosses the air, and lies where it will lie for ever. */
export class Ruin {
  root = new Group(); private t = uniform(0) as Q; private meshes: Mesh[] = [];
  constructor() {
    const mat = burnt(() => { // iA: where it ends, number of its own. iB: where it starts, hour it lands. iC: how it lies (three small turns), size.
      const A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), C = attribute('iC', 'vec4'), pos = attribute('position', 'vec3').mul(C.w), s = A.w, len = s.mul(0.8).add(1.3), u = clamp(this.t.sub(B.w.sub(len)).div(len), 0, 1).toVar(), left = u.oneMinus(), w = left.mul(len), fly = w.mul(u).mul(len).mul(8), ax = normalize(vec3(sin(s.mul(91)), 0.3, cos(s.mul(57))));
      const R = (v: Q) => turn(turn(turn(turn(v, vec3(0, 1, 0), C.y), vec3(1, 0, 0), C.x), vec3(0, 0, 1), C.z), ax, w.mul(s.mul(5).add(1.5))), seen = select(u.lessThanEqual(0), float(0), float(1)); return { pos: mix(B.xyz, A.xyz, u).add(vec3(0, fly, 0)).add(R(pos).mul(seen)), X: R(vec3(1, 0, 0)), Y: R(vec3(0, 1, 0)), P: pos, seed: s, heat: smoothstep(0.7, 0, u).mul(0.9).max(smoothstep(4, 0, this.t.sub(B.w)).mul(0.35)).max(smoothstep(0.8, 1, s).mul(0.22)) };
    }, { name: 'ruin', deep: -30, thin: true });
    const r = rng(616), a: number[][] = [[], [], []], b: number[][] = [[], [], []], c: number[][] = [[], [], []];
    const lay = (k: number, n: number, lo: number, hi: number, sink: number, tilt: number, zmax: number) => { for (let i = 0, guard = 0; i < n && guard < n * 20; guard++) {
      const q = r() * Math.PI * 2, d = 8.4 + Math.sqrt(r()) * 32, x = Math.sin(q) * d, z = Math.cos(q) * d; if (z > zmax || z > 11 && Math.abs(x) > 29 || Math.abs(x) > 34 || Math.hypot(x - 3, z - 36) < 4.5) continue; i++;
      const size = (lo + (hi - lo) * r() ** 2) * (z > 19 ? 0.6 : 1), y = heap(x, z), th = q + (r() - 0.5) * 1.2, R = 26 + r() * 9; a[k].push(x, Math.max(z > 16 ? size * 0.18 : -99, y + sink * size), z, r()); b[k].push(Math.sin(th) * R, 4 + r() * 46, Math.cos(th) * R, 2.1 + r() * 2.7); c[k].push((r() - 0.5) * tilt, r() * 6.28, (r() - 0.5) * tilt, size); } };
    lay(0, 90, 0.7, 1.5, 0.2, 1.5, 21); lay(1, 420, 0.7, 2.1, 0.1, 6, 25); lay(2, 1200, 0.35, 1, 0.25, 6, 33);
    const wall = new Mason(5); wall.cut([[-3, -1.6], [2.2, -1.9], [3, -0.7], [2.4, 0.5], [2.7, 1.5], [0.8, 1.9], [-0.6, 1.4], [-2.4, 2]], -0.7, 0.62, { bevel: 0.12, worn: 0.2, step: 0.8 }); wall.cut([[-2.7, -0.4], [2.6, -0.5], [2.6, -0.05], [-2.7, 0.05]], 0.5, 0.82, { mat: STONE, bevel: 0.07 }); for (let i = 0; i < 4; i++) { const at = (t: number, q: number) => [1.3 - Math.cos(t) * q, 1.4 + Math.sin(t) * q], u = i * 0.36, v = u + 0.36; wall.cut([at(u, 1.5), at(u, 2.2), at(v, 2.2), at(v, 1.5)], -0.6, 0.7, { mat: i % 2 ? BRICK : STONE, bevel: 0.05 }); } wall.end(0.3);
    const lump = new Mason(6); lump.box(-0.8, 0.75, -0.55, 0.5, -0.6, 0.55, { bevel: 0.13, worn: 0.22, step: 0.8, side: BRICK }); lump.end(0.3); const brick = new Mason(7); brick.box(-0.62, 0.62, -0.24, 0.24, -0.34, 0.34, { bevel: 0, worn: 0.07, step: 9 }); brick.end(0.3);
    [wall, lump, brick].forEach((M, k) => { const m = put(M.geometry({ iA: { size: 4, data: a[k] }, iB: { size: 4, data: b[k] }, iC: { size: 4, data: c[k] } }), mat, k < 1); this.meshes.push(m); this.root.add(m); });
    // What lies beneath them, so that nothing shows through.
    const G = new Mason(8), NA = 72, NR = 15, P = (i: number, j: number) => { const q = i / NA * 6.2832, d = 6.5 + j * 2.35, x = Math.sin(q) * d, z = Math.cos(q) * d, y = heap(x, z) - 0.35; return new Vector3(x, z > 11 ? Math.max(y, -0.6) - (Math.abs(x) > 29 || z > 24 ? 1.5 : 0) : y, z); }; for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const p = P(i, j), q = P(i + 1, j), s = P(i + 1, j + 1), t = P(i, j + 1); G.tri(p, t, s, CORE); G.tri(p, s, q, CORE); } G.end(0.5);
    const up = burnt(() => { const p = attribute('position', 'vec3'); return { pos: p.sub(vec3(0, smoothstep(4.6, 2.2, this.t).mul(26), 0)), X: vec3(1, 0, 0), Y: vec3(0, 1, 0), P: p, seed: float(0.4), heat: smoothstep(5, 3, this.t).mul(0.5) }; }, { name: 'heap', deep: -30, dim: 0.6 }); this.root.add(put(G.geometry(), up, false)); this.root.visible = false;
  }
  update(g: Nimrod) { const on = g.ruin > 0 || g.phase === 'won'; this.root.visible = on; this.meshes[0].castShadow = g.phase === 'won'; if (on) this.t.value = g.phase === 'won' ? 5 + g.pt : g.ruin * 5; }
}
