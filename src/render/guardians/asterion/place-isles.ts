import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import { rng } from '../../../sim/math.ts';
import { PASSAGE } from '../../../sim/guardians/asterion/plan.ts';
import { mx_noise_float } from '../../noise.ts';
import { dusk, fire, front, heat, here, lead, run, way } from './place-bed.ts';
import { cells, column, DOOR, FRESCO, GYPSUM, horns, LIME, Marks, Mason, now, PAVE, put, RUBBLE, stone, T, turn, type Q } from './place-stuff.ts';
const { abs, attribute, float, fract, max, mix, mx_worley_noise_float, normalize, select, sin, smoothstep, varying, vec2, vec3 } = T, UP = vec3(0, 1, 0) as Q, Z1 = vec3(0, 0, 1) as Q, X1 = vec3(1, 0, 0) as Q, END = PASSAGE.p.z + 7;

/** An island of the Labyrinth: two cells by two of its floor on the rock they were laid on, with what is left of the walls between them. Seventeen metres by fourteen, floor at 0. */
function island(seed: number) {
  const M = new Mason(seed), r = rng(seed), own = new Marks(2), W = 8.4, D = 6.9, q = (x = 0, y = 0) => { M.end(r()); own.to(M, x, y); };
  const pts = Array.from({ length: 11 }, () => [(r() * 2 - 1) * W, (r() * 2 - 1) * D]); for (const o of cells(W, D, pts)) { const cx = o.reduce((s, p) => s + p[0], 0) / o.length, cz = o.reduce((s, p) => s + p[1], 0) / o.length; M.plate(o.map(([x, z]) => { const e = Math.abs(x) > W - 0.1 || Math.abs(z) > D - 0.1 ? 1 - r() * 0.16 : 1; return [cx + (x - cx) * 0.985 * e, cz + (z - cz) * 0.985 * e]; }), -1 - r() * 1.3, (r() - 0.5) * 0.12, { mat: PAVE, side: RUBBLE, bevel: 0.09, worn: 0.12, step: 1.8 }); q(); }
  // The rock under it, hanging down in roots.
  for (let i = 0; i < 9; i++) { const x = ((i % 3) - 1) * 5 + (r() - 0.5) * 2, z = (Math.floor(i / 3) - 1) * 4 + (r() - 0.5) * 2, mid = i === 4 ? 1 : 0.5 + r() * 0.4; M.lump(x - 3.3, x + 3.3, -9.5 * mid, -0.9, z - 2.7, z + 2.7, i % 3 === 1 ? RUBBLE : LIME, 0.5, 2); q(); }
  // Walls: courses of gypsum below, plaster with a picture over them, broken down towards one end.
  const wall = (x0: number, x1: number, z: number, a: number, h0: number, h1: number) => { const f = () => { for (let x = x0; x < x1 - 0.1;) { const b = Math.min(x1, x + 1.5 + r() * 1.1), k = (x + b) / 2, h = Math.max(0.6, h0 + (h1 - h0) * (k - x0) / (x1 - x0) + (r() - 0.5) * 1.7), box = (y0: number, y1: number, mat: number, d: number) => M.box(x + 0.02, b - 0.02, y0, y1, z - d, z + d, { mat, side: mat === FRESCO ? RUBBLE : mat, bevel: 0.07, worn: 0.07, step: 2.2 });
    box(0, Math.min(h, 1.4), GYPSUM, 0.6); q((x0 + x1) / 2, 0); if (h > 1.9) { box(1.42, Math.min(h, 3.6), FRESCO, 0.54); q((x0 + x1) / 2, 0); } if (h > 4) { box(3.62, h, r() < 0.5 ? GYPSUM : RUBBLE, 0.58); q((x0 + x1) / 2, 0); } x = b; } }; if (a) M.yawed(a, 0, 0, f); else f(); };
  wall(-W + 0.5, W - 1, 0.2, 0, 7, 1.5); wall(-D + 0.4, -0.8, -W + 1.2, Math.PI / 2, 6.6, 3); wall(0.9, D - 0.5, 1.3, Math.PI / 2, 2, 6.5); if (seed % 2) wall(-W + 2, 1, -D + 0.9, 0, 5, 2.2);
  for (const [x, z, h] of [[W - 2, D - 1.6, 5.2], [W - 2, -D + 1.8, 2.3], [-W + 2.4, D - 1.5, 4.6]]) { column(M, x, 0, z, h, 0.55, 8); q(); } M.box(-W + 0.6, -W + 4.4, 7, 7.7, -0.65, 1, { mat: GYPSUM, side: GYPSUM, bevel: 0.08, worn: 0.08, step: 2 }); q(); horns(M, -W + 2.4, 7.7, 0.2, 2.3, 0.8); q();
  for (let i = 0; i < 9; i++) { const s = 0.3 + r() * 0.6, x = (r() * 2 - 1) * (W - 1.4), z = (r() * 2 - 1) * (D - 1.2); M.lump(x - s, x + s, -0.1, s * 1.1, z - s, z + s, i % 2 ? GYPSUM : RUBBLE, 0.4, 1); q(); }
  return { M, own };
}

/** "As doth the ruin": the Labyrinth goes down the mountain with him, in islands. Each keeps its walls and its pictures, tilts, catches, and parts across the middle; between them the fire that was under the mountain stands up; and all of it goes to the river of blood (12.45, 12.47). */
export class Isles {
  root = new Group();
  constructor() {
    const r = rng(1246), L = 215, drift = stone(() => {
      const I = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), pc = attribute('aPc', 'vec4'), pos = attribute('position', 'vec3'), s = I.w, size = B.x, v = I.x, lo = here.sub(150), z = lo.add(T.mod(I.y.mul(L).sub(run.mul(I.z)).sub(lo), float(L))).toVar(), w = z.sub(lo), t = now.add(s.mul(90));
      // Now and then one catches on something below, rears, and comes down again.
      const rear = max(0, sin(t.mul(0.55))).pow(8).toVar(), over = smoothstep(-6, 16, z.sub(front).add(lead(v))), drown = smoothstep(END + 40, END + 14, z).toVar(), sink = smoothstep(16, 0, w).mul(34).add(over.mul(16)).add(drown.mul(19)).add(/* and past it there is only the river */ smoothstep(END + 8, END - 8, z).mul(34)).add(/* None comes between the lens and him. */ smoothstep(size.mul(18), size.mul(12), T.distance((T.modelWorldMatrix as Q).mul(T.vec4(way(z).x.add(v), 0, z, 1)).xz, T.cameraPosition.xz)).mul(24));
      const half = select(pc.x.greaterThan(sin(pc.z.mul(0.7).add(s.mul(20))).mul(1.5)), float(1), float(-1)), part = smoothstep(0.25, 1, fract(s.mul(7.3)).mul(0.6).add(rear.mul(0.5)).add(drown.mul(0.7))).toVar(), jolt = sin(now.mul(13).add(pc.w.mul(40))).mul(rear.mul(0.07).add(0.012));
      const roll = B.z.add(sin(t.mul(0.7)).mul(0.11)).add(rear.mul(B.z.sign()).mul(0.2)).toVar(), pitch = sin(t.mul(0.53).add(1)).mul(0.08).sub(rear.mul(0.26)).sub(over.mul(0.5)).sub(drown.mul(0.55)).add(0.06).toVar(), split = half.mul(part).mul(-0.2), f = (q: Q) => turn(turn(turn(turn(q, Z1, split), UP, B.w), Z1, roll), X1, pitch);
      const c = pc.xyz.add(vec3(half.mul(part).mul(1.5), part.mul(half).mul(-0.7).add(jolt), 0)), at = fire(v, z), q = f(c.add(pos.sub(pc.xyz)).mul(size)).toVar(), p = vec3(way(z).x.add(v), at.add(B.y).add(rear.mul(3.4)).add(sin(t.mul(1.1)).mul(0.8)).sub(sink), z).add(q).toVar();
      const low = smoothstep(15, 0, p.y.sub(at)), under = f(attribute('normal', 'vec3')).y.negate().mul(0.35).add(0.6).max(0.1); return { pos: p, X: f(X1), Y: f(UP), P: pos.sub(vec3(attribute('iQ', 'vec2'), 0)), seed: s, pic: fract(s.mul(13.1)).mul(7.99).floor(), dirt: float(0.14), crack: part.mul(0.5), lit: float(DOOR).add(low.mul(low).mul(under).mul(heat).mul(0.7).clamp(0.002, 0.96)), shade: dusk(p).mul(0.7) };
    }, { name: 'isles', grain: 3.4 });
    // iA: lane, phase, pace, number. iB: size, floor over the fire, lean, quarter. The nearest lie low, so that he is seen over them and they never hide the way.
    for (const [seed, n] of [[1301, 13], [1302, 13]]) { const { M, own } = island(seed), a: number[] = [], b: number[] = []; for (let i = 0; i < n; i++) { const side = (i + seed) % 2 ? 1 : -1, row = i % 3, size = [0.85, 1.15, 1.6][row] * (0.9 + r() * 0.2), v = side * ([18.5, 32, 52][row] + r() * [3, 6, 12][row]); a.push(v, (i + r() * 0.5) / n + seed * 0.037, [0.86, 0.62, 0.4][row] + r() * 0.12, r() * 0.99); b.push(size, [6.5, 9, 15][row] + r() * 3, side * (-0.06 - r() * 0.2) * (r() < 0.25 ? -1 : 1), Math.floor(r() * 4) * Math.PI / 2 + (r() - 0.5) * 0.7); }
      const g = M.geometry({ iA: { size: 4, data: a }, iB: { size: 4, data: b } }); own.on(g, 'iQ'); this.root.add(put(g, drift, false, false)); }
    this.root.add(this.sea(), this.flames()); this.root.visible = false;
  }
  /** The fire under the mountain, crusted, running with the rest; and where the slope ends, the river of blood, boiling. */
  private sea() {
    const p: number[] = [], NX = 56, NZ = 110, X = (i: number) => { const a = i / NX * 2 - 1; return (a * 0.6 + a ** 3 * 0.4) * 96; }; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) p.push(X(i + a), 0, -150 + (j + b) * 1.9);
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); const m = new MeshStandardNodeMaterial({ metalness: 0 }), q = attribute('position', 'vec3'), z = max(q.z.add(here.div(1.9).floor().mul(1.9)), END - 16), W = varying(vec3(q.x, z, z.add(run.mul(0.8)))), blood = varying(smoothstep(END + 74, END + 30, z));
    m.positionNode = vec3(way(z).x.add(q.x), fire(q.x, z), z); m.normalNode = T.transformNormalToView(normalize(vec3(mx_noise_float(vec3(W.x.mul(0.5), W.z.mul(0.5), now.mul(0.6))).mul(0.35), 1, mx_noise_float(vec3(W.x.mul(0.5), W.z.mul(0.5), now.mul(0.6).add(9))).mul(0.35))));
    const warp = mx_noise_float(vec3(W.x.mul(0.09), W.z.mul(0.09), now.mul(0.12))), cell = mx_worley_noise_float(vec2(W.x.mul(0.13).add(warp), W.z.mul(0.1).sub(warp))), small = mx_worley_noise_float(vec2(W.x.mul(0.5), W.z.mul(0.42)).add(warp.mul(2))), beat = sin(now.mul(1.7).add(W.x.mul(0.1))).mul(0.12).add(0.95), rift = smoothstep(0.42, 0.85, cell.add(warp.mul(0.35))).add(smoothstep(0.62, 0.95, small).mul(0.35)).mul(beat).toVar(), boil = smoothstep(0.3, 0.02, mx_worley_noise_float(vec2(W.x.mul(0.33), W.z.mul(0.33).add(now.mul(0.22))))).mul(smoothstep(-0.2, 0.4, mx_noise_float(vec3(W.x.mul(0.06), W.z.mul(0.06), now.mul(0.3)))));
    m.colorNode = mix(vec3(0.028, 0.014, 0.012), vec3(0.2, 0.006, 0.004), blood); m.roughnessNode = mix(float(0.9), float(0.16), blood); m.emissiveNode = mix(vec3(2.6, 0.42, 0.045).mul(rift).add(vec3(2.4, 1.5, 0.4).mul(rift.pow(4))), vec3(0.2, 0.008, 0.004).add(vec3(0.75, 0.05, 0.012).mul(boil)), blood).mul(heat); m.name = 'asterion:fire'; const o = put(g, m, false, false); return o;
  }
  /** Sheets of fire that stand between the islands. */
  private flames() {
    const r = rng(77), N = 120, g = new InstancedBufferGeometry(), a = new Float32Array(N * 4), b = new Float32Array(N * 2); g.setAttribute('position', new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); for (let i = 0; i < N; i++) { a.set([(i % 2 ? 1 : -1) * (12.5 + r() ** 1.5 * 46), r(), 0.45 + r() * 0.5, r()], i * 4); b.set([3.5 + r() * 6, 9 + r() * 15], i * 2); } g.setAttribute('iA', new InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new InstancedBufferAttribute(b, 2)); g.instanceCount = N;
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }), I = attribute('iA', 'vec4'), B = attribute('iB', 'vec2'), p = attribute('position', 'vec3'), lo = here.sub(140), z = lo.add(T.mod(I.y.mul(200).sub(run.mul(I.z)).sub(lo), float(200))).toVar(), gust = max(0.15, sin(now.mul(I.w.mul(0.5).add(0.5)).add(I.w.mul(60))).mul(0.6).add(0.45)), sway = sin(now.mul(2).add(I.w.mul(30))).mul(p.y.mul(p.y)).mul(1.8);
    m.positionNode = vec3(way(z).x.add(I.x).add(p.x.mul(B.x)).add(sway), fire(I.x, z).sub(1).add(p.y.mul(B.y).mul(gust)), z); const u = p.x, h = p.y, k = varying(I.w), n = mx_noise_float(vec3(u.mul(1.9).add(k.mul(40)), h.mul(2.2).sub(now.mul(1.5)), k.mul(9).add(now.mul(0.3)))).add(mx_noise_float(vec3(u.mul(5).add(k.mul(70)), h.mul(5).sub(now.mul(3.1)), k)).mul(0.45)), body = smoothstep(0, 0.45, float(1).sub(abs(u).mul(h.mul(0.7).add(0.75))).sub(h.mul(0.75)).add(n.mul(0.55))).mul(smoothstep(0, 0.1, h)).mul(smoothstep(1, 0.7, abs(u))).mul(smoothstep(1, 0.75, h)).toVar();
    m.colorNode = mix(vec3(1.1, 0.12, 0.012), vec3(2.1, 0.85, 0.2), smoothstep(0.35, 1, body.mul(h.oneMinus()).add(n.mul(0.2)))).mul(body).mul(varying(smoothstep(0, 20, z.sub(lo)).mul(smoothstep(6, -8, z.sub(front).add(lead(I.x)))).mul(smoothstep(END + 24, END + 60, z)))).mul(heat).mul(smoothstep(7, 24, T.positionView.z.negate())).mul(0.95); /* None of them stands before the lens. */ m.name = 'asterion:flames'; const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
  }
}

