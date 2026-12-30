// The pieces of the Labyrinth that he fights on as they go down the mountain: each swings, leans and parts by the rules, and the fire stands up between them and through their seams.
import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicNodeMaterial, Vector4 } from 'three/webgpu';
import type { Asterion } from '../../../sim/guardians/asterion.ts';
import { rng } from '../../../sim/math.ts';
import { A, ISLE, ISLES, OFF, onIsle, PITCH, RIFT, ROW, STEPS, STONE } from '../../../sim/guardians/asterion/plan.ts';
import { mx_noise_float } from '../../noise.ts';
import { dusk, heat } from './place-bed.ts';
import { cells, column, DOOR, EARTH, FRESCO, GYPSUM, horns, LIME, Marks, Mason, now, PAVE, put, rock, RUBBLE, stone, T, turn, V, type Q } from './place-stuff.ts';
const { abs, attribute, float, max, mix, normalize, select, sin, smoothstep, uniform, uniformArray, varying, vec2, vec3 } = T, SL = A.slide, UP = vec3(0, 1, 0) as Q, W = ISLE.wide, LONG = ISLE.long, SLOPE = SL.drop / SL.stride;

/** Each row of their floor with the root under it. A piece of it lies about the middle of its row; `iA`: which island, how far forward of its middle the row is, and which row of all. */
function rows() {
  const M = new Mason(501), own = new Marks(3);
  for (const s of STEPS) {
    if (s.gap) continue; const isle = ISLES[Math.floor(s.i / PITCH)], o = s.i - isle.a, f = (o - (STONE - 1) / 2) * ROW, end = o === 0 ? 1 : o === STONE - 1 ? -1 : 0, r = rng(3000 + s.i), done = () => { M.end(r()); own.to(M, isle.k, f, s.i); }, D = ROW / 2 + 0.03, n = 5 + s.i % 2;
    // The floor is the palace's: great flags, chipped, and every one of them bedded where a foot finds it.
    const pts = Array.from({ length: n }, (_, i) => [((i + 0.5 + (r() - 0.5) * 0.7) / n * 2 - 1) * W, (r() - 0.5) * 2.2]), paved = (s.i * 7 + isle.k) % 5 > 1;
    for (const c of cells(W + 0.1, D, pts)) { const cx = c.reduce((q, p) => q + p[0], 0) / c.length, cz = c.reduce((q, p) => q + p[1], 0) / c.length, out = (p: number[]) => [cx + (p[0] - cx) * 0.985 + (Math.abs(p[0]) > W ? Math.sign(p[0]) * r() * 0.5 : 0), cz + (p[1] - cz) * 0.985 + (end && p[1] * end > D - 0.05 ? end * r() * 0.12 : 0)]; M.plate(c.map(out).map(([x, z]) => [x, z]), -0.8 - r() * 0.9, 0.012 - r() * 0.03, { mat: paved ? PAVE : LIME, side: RUBBLE, bevel: 0.1, worn: 0.1, step: 1.05 }); done(); }
    // The brink is dressed stone, pale, so that it is seen where the leap begins and where it must come down.
    if (end) for (let x = -W; x < W - 0.2;) { const b = Math.min(W, x + 1.1 + r() * 1.3); if (r() > 0.12) M.box(x + 0.03, b - 0.03, -0.55 - r() * 0.3, 0.035, end > 0 ? D - 0.62 : -D - 0.06, end > 0 ? D + 0.06 : -D + 0.62, { mat: GYPSUM, side: GYPSUM, bevel: 0.07, worn: 0.1, step: 0.8 }); done(); x = b; }
    // What it was torn out of: beds of the hill, going down to roots, deepest under the middle.
    const deep = 1 - Math.abs(f) / (LONG * 1.5); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 3.1 + (r() - 0.5), k = deep * (1 - Math.abs(x) / 9.5), d = 2.6 + 7.5 * k * (0.7 + r() * 0.6); M.lump(x - 2, x + 2, -d, -0.75, -D - 0.25, D + 0.25, i % 3 === 1 ? RUBBLE : i % 3 ? EARTH : LIME, 0.42, 2); done(); }
    for (let i = 0; i < 3; i++) { const x = ((i + 0.5) / 3 * 2 - 1) * (W - 0.4) + (r() - 0.5); rock(M, s.i * 7 + i, 1, V(x, -2.2 - r() * 1.6 - deep * 2.4, (r() - 0.5) * 0.9), V(1.6 + r() * 0.9, 1.6 + r() * 2.1 * (0.5 + deep), 1 + r() * 0.8), LIME); done(); }
    // The walls went over the edge and hang there, outside the floor: high on one side of the way, and on those where he fights nowhere above the knee.
    const low = isle.duel, side = isle.k % 2 ? 1 : -1; for (const e of [-1, 1]) { const tall = !low && e === side ? [4.6, 5.6, 3.1, 1.6, 0.5, 2.6][(o + isle.k * 2) % 6] : low ? 0.3 + r() * 0.35 : r() * 0.9, x0 = e > 0 ? W + 0.28 : -W - 1.35, x1 = x0 + 1.07; if (r() < 0.2 && tall < 2) continue; for (let z = -D; z < D - 0.2;) { const b = Math.min(D, z + 1 + r()), h = Math.max(0.15, tall + (r() - 0.5) * Math.min(1.5, tall)), bx = (y0: number, y1: number, mat: number, i = 0) => M.box(x0 + i, x1 - i, y0, y1, z + 0.02, b - 0.02, { mat, side: mat === FRESCO ? RUBBLE : mat, bevel: 0.07, worn: 0.08, step: 1.1 }); bx(-3 - r() * 1.6, -0.02, RUBBLE); bx(0, Math.min(h, 1.4), GYPSUM); if (h > 1.8) bx(1.42, Math.min(h, 3.5), RUBBLE, 0.06); if (h > 3.8) bx(3.52, h, GYPSUM); done(); z = b; } }
    if (!low && o % 3 === 1) { const x = -side * (W + 1.05); M.box(x - 0.8, x + 0.8, -3.4, -0.4, -0.8, 0.8, { mat: RUBBLE, side: RUBBLE, bevel: 0.1, worn: 0.1, step: 1.4 }); column(M, x, -0.4, 0, o === 1 ? 5.6 : 2.6, 0.5, 10); if (o === 1) horns(M, x, 5.2, 0, 1.5, 0.5); done(); }
    for (let i = 0; i < 5; i++) { const e = (r() < 0.5 ? -1 : 1) * (W - 0.15 - r() * 0.6), q = 0.07 + r() * r() * 0.28; rock(M, i + s.i, 0, V(e, q * 0.4, (r() - 0.5) * 2.6), V(q, q * 0.7, q)); } done();
    // A beam or a course of the wall lies across it.
    if (s.bar) { const from = M.p.length; if (s.i % 3) { column(M, 0, -4.6, 0, 9.2, 0.47, 12); for (let i = from; i < M.p.length; i += 3) for (const [q, y] of [[M.p, 0.46], [M.n, 0]] as const) { const a = q[i], b = q[i + 1]; q[i] = b; q[i + 1] = y - a; } done(); } else { for (let x = -W; x < W - 0.1;) { const b = Math.min(W, x + 1.4 + r() * 1.2); M.box(x + 0.02, b - 0.02, -0.1, 0.92 + r() * 0.12, -0.44 - r() * 0.08, 0.42 + r() * 0.08, { mat: GYPSUM, side: GYPSUM, bevel: 0.09, worn: 0.08, step: 0.7 }); done(); x = b; } } }
  }
  const g = M.geometry(); own.on(g, 'iA'); return g;
}

export class Raft {
  root = new Group(); private lean = ISLES.map(() => new Vector4()); private clock = uniform(0) as Q; private alive = ISLES.map(() => 1);
  /** `gone`: for each row, seconds since it let go; below 0 it has not. */
  constructor(gone: number[]) {
    const B = uniformArray(ISLES.map(s => new Vector4(s.c.x, s.c.y, s.c.z, s.yaw)) as never, 'vec4') as Q, L = uniformArray(this.lean as never, 'vec4') as Q, F = uniformArray(gone as never, 'float') as Q, up = uniformArray(this.alive as never, 'float') as Q;
    // The same sum as `onIsle`, and what stands on the floor leans with it.
    const lay = (k: Q, r: Q, h: Q, f: Q): Q => { const b = B.element(k.toInt()), l = L.element(k.toInt()), c = b.w.cos(), s = b.w.sin(), x = r.add(l.x).sub(h.mul(l.w)), g = f.sub(h.mul(l.z)); return vec3(b.x.add(x.mul(c)).sub(g.mul(s)), b.y.add(h).add(l.y).add(f.mul(l.z.sub(SLOPE))).add(r.mul(l.w)), b.z.sub(x.mul(s)).sub(g.mul(c))); };
    const way = (k: Q, v: Q): Q => { const o = lay(k, float(0), float(0), float(0)); return normalize(lay(k, v.x, v.y, v.z.negate()).sub(o)); };
    this.root.add(put(rows(), stone(() => {
      const I = attribute('iA', 'vec3'), k = I.x, i = I.z, pc = attribute('aPc', 'vec4'), pos = attribute('position', 'vec3'), s = pc.w, t0 = F.element(i.toInt()).toVar(), t = max(0, t0.sub(s.mul(0.22))).toVar();
      // It trembles before it goes; it drops, catches, breaks across, and falls away on both sides.
      const pre = select(t0.lessThan(0), smoothstep(-1.15, -0.95, t0).mul(0.3), float(1)).toVar(), side = select(pc.x.greaterThan(sin(i.mul(5)).mul(1.4)), float(1), float(-1)), sink = select(t0.greaterThanEqual(0), smoothstep(0, 0.12, t0).mul(0.5), float(0)), shake = sin(now.mul(31).add(i.mul(2))).mul(pre).mul(0.02);
      const a = t.mul(t).mul(0.55).add(t.mul(0.5)).mul(side).negate(), b = t.mul(t).mul(s.sub(0.35)).mul(0.9), g = (v: Q) => turn(turn(v, vec3(0, 0, 1), a), vec3(1, 0, 0), b), lie = vec3(side.mul(-1.6), 0, 0), c = turn(pc.xyz.sub(lie), vec3(0, 0, 1), a).add(lie), m = c.add(vec3(side.mul(t.mul(3).add(t.mul(t).mul(1.4))), t.mul(t).mul(-7.5).sub(sink).add(shake), t.mul(s.sub(0.4)).mul(2.4))).toVar(), /* What has let go does not stand up before the lens. */ gone = mix(float(1), smoothstep(5, 11, T.distance((T.modelWorldMatrix as Q).mul(T.vec4(lay(k, m.x, m.y, I.y.sub(m.z)), 1)).xyz, T.cameraPosition)), smoothstep(0, 0.12, t)), q = m.add(g(pos.sub(pc.xyz).mul(gone))).toVar(), p = lay(k, q.x, q.y, I.y.sub(q.z)).toVar();
      const depth = q.y.negate(), n = attribute('normal', 'vec3'), under = n.y.negate().mul(0.35).add(0.65), flick = sin(now.mul(3.1).add(i.mul(1.7))).mul(0.12).add(0.95); return { pos: p, X: way(k, g(vec3(1, 0, 0))), Y: way(k, g(UP)), P: pos.add(vec3(i.mul(3.7), 0, i.mul(5.1))), seed: s, crack: pre.mul(0.5).add(smoothstep(0, 0.3, t).mul(0.5)), dirt: select(depth.greaterThan(0.6), float(0.2), float(0.05)), shade: dusk(p).mul(0.55), lit: float(DOOR).add(smoothstep(0.1, 5.5, depth).mul(under).mul(flick).mul(heat).mul(0.62).add(smoothstep(W + 0.1, W + 0.5, abs(q.x)).mul(0.1)).add(smoothstep(LONG - 2.4, LONG, abs(I.y.sub(q.z))).mul(0.07)).clamp(0.002, 0.9)) };
    }, { name: 'raft', grain: 3 })));
    this.root.add(this.seams(lay, up), this.jets(lay, up));
  }
  /** Where the seam's clock is: 0 to 1 it warns, 1 to 2 it burns, else less than nothing. */
  private stage(at: Q): Q { const q = T.mod(this.clock.add(at), float(RIFT.every)); return select(q.lessThan(RIFT.warn), q.div(RIFT.warn), select(q.lessThan(RIFT.warn + RIFT.burn), q.sub(RIFT.warn).div(RIFT.burn).add(1), float(-1))); }
  /** The seams themselves, broken through the floor, and how wide the fire will stand. */
  private seams(lay: (k: Q, r: Q, h: Q, f: Q) => Q, up: Q) {
    const p: number[] = [], a: number[] = [], b: number[] = []; for (const s of ISLES) for (const r of s.rifts) { const n = 8; for (let i = 0; i < n; i++) for (const [x, y] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) { p.push(r.r0 + (r.r1 - r.r0) * (i + x) / n, 0, r.f + y * 1.25); a.push(s.k, r.at, r.r0, r.r1); b.push(y * 1.25); } }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('iA', new Float32BufferAttribute(a, 4)); g.setAttribute('iB', new Float32BufferAttribute(b, 1));
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }), I = attribute('iA', 'vec4'), q = attribute('position', 'vec3'), k = varying(this.stage(I.y)), y = varying(attribute('iB', 'float')), x = varying(q.x), sd = varying(I.x.mul(17)), ends = smoothstep(varying(I.z).sub(0.1), varying(I.z).add(0.7), x).mul(smoothstep(varying(I.w).add(0.1), varying(I.w).sub(0.7), x));
    m.positionNode = lay(I.x, q.x, float(0.05), q.z); m.polygonOffset = true; m.polygonOffsetFactor = -6; m.polygonOffsetUnits = -6;
    const jag = mx_noise_float(vec2(x.mul(1.1).add(sd), 3)).mul(0.5).add(mx_noise_float(vec2(x.mul(4.1).add(sd), 7)).mul(0.16)), d = abs(y.sub(jag)), hot = select(k.lessThan(0), float(0.12), select(k.lessThan(1), k.mul(0.9).add(0.12), float(1.15))).toVar(), wide = select(k.lessThan(0), float(0.075), select(k.lessThan(1), k.mul(0.13).add(0.075), float(0.34))), core = smoothstep(wide, wide.mul(0.35), d), rim = smoothstep(wide.add(0.09), wide, d), warn = smoothstep(1.2, 0.2, d).mul(select(k.lessThan(0), float(0), select(k.lessThan(1), k, float(1)))).mul(mx_noise_float(vec3(x.mul(2.3), y.mul(2.3), now.mul(1.8))).mul(0.35).add(0.6)), beat = sin(now.mul(21).add(x.mul(3))).mul(0.12).add(0.9);
    m.colorNode = mix(vec3(0.012, 0.006, 0.004), vec3(3.4, 0.95, 0.16).mul(hot).mul(beat), core).add(vec3(1.5, 0.24, 0.03).mul(warn).mul(beat)).mul(heat.max(0.2)); m.opacityNode = max(rim, warn.mul(0.75)).mul(ends).mul(varying(up.element(I.x.toInt()))); m.name = 'asterion:seams'; const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; return o;
  }
  /** Fire: out of the seams by the clock, and in the gulf between one island and the next, always. */
  private jets(lay: (k: Q, r: Q, h: Q, f: Q) => Q, up: Q) {
    const r = rng(83), p: number[] = [], a: number[] = [], b: number[] = [], add = (k: number, x: number, f: number, h: number, at: number, w: number, tall: number) => { const s = r(); for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { p.push(u, v, s); a.push(k, x, f, h); b.push(at, w, tall); } };
    for (const s of ISLES) { for (const q of s.rifts) for (let i = 0; i < 9; i++) add(s.k, q.r0 + (q.r1 - q.r0) * (i + 0.5) / 9 + (r() - 0.5) * 0.3, q.f + (r() - 0.5) * 0.5, 0, q.at, 0.75 + r() * 0.5, 2.6 + r() * 1.5);
      // In the gap it stands no higher than the brinks, but for tongues of it at the sides: whoever leaps well goes over it.
      for (let i = 0; i < 16; i++) { const x = (r() * 2 - 1) * (W + 3), out = Math.abs(x) > W + 0.4; add(s.k, x, LONG + 0.7 + r() * 3.9, -8.5, -1, 1.5 + r() * 1.5, out ? 10 + r() * 3 : 6.4 + r() * 1.7); } for (const e of [-1, 1]) for (let i = 0; i < 5; i++) add(s.k, e * (W + 2.6 + r() * 4), (r() * 2 - 1) * LONG, -10, -1, 1.6 + r() * 2, 6 + r() * 5); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('iA', new Float32BufferAttribute(a, 4)); g.setAttribute('iB', new Float32BufferAttribute(b, 3));
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }), I = attribute('iA', 'vec4'), Bb = attribute('iB', 'vec3'), q = attribute('position', 'vec3'), seam = Bb.x.greaterThanEqual(0), k = this.stage(Bb.x), t = k.sub(1), high = select(seam, select(k.lessThan(0), float(0), select(k.lessThan(1), k.mul(k).mul(0.16), smoothstep(0, 0.14, t).mul(smoothstep(1, 0.72, t)).mul(sin(now.mul(19).add(q.z.mul(40))).mul(0.1).add(0.95)))), sin(now.mul(q.z.mul(0.9).add(1.1)).add(q.z.mul(60))).mul(0.16).add(0.86)).mul(up.element(I.x.toInt())).toVar();
    const foot = lay(I.x, I.y, I.w, I.z).toVar(), eye = T.modelWorldMatrixInverse.mul(T.vec4(T.cameraPosition, 1)).xyz.sub(foot), flat = normalize(vec3(eye.z, 0, eye.x.negate()).add(vec3(1e-4, 0, 0))), sway = sin(now.mul(2.6).add(q.z.mul(30))).mul(q.y.mul(q.y)).mul(0.28); m.positionNode = foot.add(flat.mul(q.x.mul(Bb.y).add(sway))).add(vec3(0, q.y.mul(Bb.z).mul(high).add(0.02), 0));
    const u = q.x, h = q.y, s = varying(q.z), n = mx_noise_float(vec3(u.mul(1.7).add(s.mul(40)), h.mul(2).sub(now.mul(2.3)), s.mul(9).add(now.mul(0.4)))).add(mx_noise_float(vec3(u.mul(4.6).add(s.mul(70)), h.mul(4.4).sub(now.mul(4.6)), s)).mul(0.5)), body = smoothstep(0, 0.4, float(1).sub(abs(u).mul(h.mul(0.75).add(0.7))).sub(h.mul(0.7)).add(n.mul(0.5))).mul(smoothstep(0, 0.06, h)).mul(smoothstep(1, 0.7, abs(u))).mul(smoothstep(1, 0.75, h)).toVar();
    m.colorNode = mix(vec3(1.05, 0.12, 0.012), vec3(2.1, 0.8, 0.17), smoothstep(0.35, 1, body.mul(h.oneMinus()).add(n.mul(0.2)))).mul(body).mul(varying(smoothstep(0, 0.05, high))).mul(heat).mul(smoothstep(1.2, 4.5, T.positionView.z.negate())); m.name = 'asterion:jets'; const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
  }
  update(g: Asterion) {
    this.clock.value = g.phase === 'slide' ? g.pt : RIFT.warn + RIFT.burn + 0.5; g.leans.forEach((l, k) => { this.lean[k].set(l.x + l.off * OFF.x * (k % 2 ? 1 : -1), l.y + l.off * OFF.y, l.pitch, l.roll); this.alive[k] = g.fallen >= ISLES[k].a + 2 ? 0 : 1; }); void onIsle;
  }
}
