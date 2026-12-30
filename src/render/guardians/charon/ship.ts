import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardNodeMaterial, Vector2, Vector3, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Charon } from '../../../sim/guardians/charon.ts';
import { cellAt, CELL, M, RUNGS } from '../../../sim/guardians/charon/plan.ts';
import { rng } from '../../../sim/math.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { CharonPart } from '../charon.ts';
import { mx_noise_float } from '../../noise.ts';
import { chain } from '../../props/gate/river.ts';
import { has, shapeOf, stood } from '../../props/pieces.ts';
import { lashing, rope, shrouds } from '../../props/gate/ship.ts';
import { finish, noise, sheet, tube } from '../../props/gate/shape.ts';
import { loadScans, readScan } from '../../skins/scans.ts';
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { abs, attribute, cross, dot, float, floor, Fn, fract, max, min, mix, normalize, sin, cos, smoothstep, step, uniform, uniformArray, varying, vec2, vec3, vec4 } = T;

/** How she lies, for whatever stands on her or floats round her. */
export const SHIP = { time: uniform(0) as N, since: uniform(0) as N, /** Heeled over, radians, and the line under Dante's feet she turns about, so that his boots stay on the planks. */ list: uniform(0) as N, about: uniform(0) as N, broken: uniform(0) as N, over: uniform(0) as N, flood: uniform(M.water) as N, quake: uniform(0) as N, flash: uniform(0) as N, /** 1 while the stern is down. */ gate: uniform(1) as N };
/** Metres from the deck to the keel; and how far down the shaped part of her side begins. */ const DEEP = 5.2;
/** The deck as it lies now. */
export const heeled = (p: N): N => { const a = SHIP.list.negate(), c = cos(a), s = sin(a), x = p.x.sub(SHIP.about); return vec3(x.mul(c).sub(p.y.mul(s)).add(SHIP.about), p.y.mul(c).add(x.mul(s)), p.z); };
const heel = (n: N): N => { const a = SHIP.list.negate(), c = cos(a), s = sin(a); return vec3(n.x.mul(c).sub(n.y.mul(s)), n.y.mul(c).add(n.x.mul(s)), n.z); };

/** What a piece is: how it moves, and what it is of. */
const HULL = 0, PLANK = 1, RUNG = 2, MAST = 3, IRON = 4, SAIL = 5, /** Her stern lets down on to the shore, for those who are driven aboard. */ GATE = 6, /** From the rail to the masthead: one end stays, the other goes where the mast goes. */ ROPE = 7;
/** Where the rigging is made fast, on the mast and along the rail. */ const HEAD = [0, 12.6, M.mast.z] as const, RAIL = 1.35;
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), ease = (u: number) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };

/** A sawn board from -½ to ½, its arrises worn round. */
type Q4 = [number, number, number, number];
/** Timber is bent, not jointed: `n` pieces between every two points, on a curve through all of them. */
const bent = (p: Q4[], n: number): Q4[] => { const at = (i: number) => p[Math.min(p.length - 1, Math.max(0, i))], out: Q4[] = []; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) { const u = k / n, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); out.push([0, 1, 2, 3].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3)).map((x, j) => j === 3 ? Math.max(0.02, x) : x) as Q4); } out.push(p[p.length - 1]); return out; };
function board(w: number, h: number, l: number, worn = 0.035): BufferGeometry {
  const P: number[] = [], X = w / 2, Y = h / 2, Z = l / 2, b = Math.min(worn, w * 0.3, h * 0.4), q = (a: number[], c: number[], d: number[], e: number[]) => P.push(...a, ...c, ...d, ...a, ...d, ...e), ring = (z: number, k: number) => [[-X + b + k, Y - k], [X - b - k, Y - k], [X - k, Y - b - k], [X - k, -Y + b + k], [X - b - k, -Y + k], [-X + b + k, -Y + k], [-X + k, -Y + b + k], [-X + k, Y - b - k]].map(([x, y]) => [x, y, z]);
  const A = ring(-Z, b), B = ring(-Z + b, 0), C = ring(Z - b, 0), D = ring(Z, b); for (const [R, S] of [[A, B], [B, C], [C, D]]) for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; q(R[i], S[i], S[j], R[j]); } for (let i = 1; i < 7; i++) { P.push(...A[0], ...A[i], ...A[i + 1]); P.push(...D[0], ...D[i + 1], ...D[i]); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); return g;
}

class Ship implements CharonPart {
  readonly root: Mesh; private g: Charon; private holes = Array.from({ length: 6 }, () => new Vector4()); private fell = uniform(new Vector2(0, 0)) as N; private down = 0; private mat: MeshStandardNodeMaterial;
  constructor(g: Charon) { this.g = g; SHIP.gate.value = g.spec.aboard ? 0 : 1; this.mat = this.timber(); this.root = new Mesh(this.build(), this.mat); this.root.name = 'charon-ship'; this.root.frustumCulled = false; this.root.castShadow = this.root.receiveShadow = true; }
  dispose() { this.root.geometry.dispose(); this.mat.dispose(); }

  private build(): BufferGeometry {
    const R = rng(384), out: BufferGeometry[] = [];
    /** `cell`: the part of the deck it goes with, or -1. `run`: which way the grain goes, 0 along x, 1 y, 2 z. */
    const lay = (g0: BufferGeometry, kind: number, half: number, cell = -1, run = 2, ao: number | ((p: Vector3, n: Vector3) => number) = 1) => { const g = finish(g0, ao), n = g.getAttribute('position').count, a = new Float32Array(n * 4), b = new Float32Array(n * 4), seed = R(), p = g.getAttribute('position'), c = V(); for (let i = 0; i < n; i++) { c.x += p.getX(i) / n; c.y += p.getY(i) / n; c.z += p.getZ(i) / n; } for (let i = 0; i < n; i++) { a.set([kind, half, cell, seed], i * 4); b.set([c.x, c.y, c.z, run], i * 4); } g.setAttribute('sKind', new BufferAttribute(a, 4)); g.setAttribute('sMid', new BufferAttribute(b, 4)); out.push(g); };
    const put = (g: BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
    // Her side, board over board, from the rail to the keel. Each half has its own, and where she will part the boards are of all lengths already.
    const beam = (z: number) => 1 - Math.max(0, (Math.abs(z) - 21) / 9) ** 2 * 0.7, lift = (z: number) => Math.max(0, (Math.abs(z) - 21) / 8) ** 1.8 * 4;
    const rib = [[7.42, 1.25], [7.5, 0.1], [7.36, -1.1], [6.9, -2.3], [6.0, -3.35], [4.7, -4.2], [3.4, -4.8], [2.3, -DEEP]];
    for (const h of [-1, 1]) for (const s of [-1, 1]) for (let k = 0; k < rib.length - 1; k++) {
      const [ax, ay] = rib[k], [bx, by] = rib[k + 1], end = (h > 0 ? 25.7 : 29) - k * 0.55, jag = -0.5 - R() * 1.5, len = 12, over = 0.09;
      lay(sheet(len, 1, (u, v) => { const z = h * (jag + (end - jag) * u), q = beam(z), up = lift(z), t = v * 1.12 - 0.06, w = noise(z * 0.4, k * 3.1, s * 2) * 0.05 + (v > 0.5 ? over : 0); return [s * ((ax + (bx - ax) * t) * q + w), ay + (by - ay) * t + up * (1 - (k + v) / 12), z]; }, s * h > 0), HULL, h, -1, 2, (p) => 0.55 + 0.45 * Math.min(1, (p.y + 5.5) / 6));
    }
    for (const h of [-1, 1]) {
      // The bottom, and the keel under it, which is the last ground Dante has.
      for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.52, j = -0.3 - R() * 2.2, l = 24 - j; lay(put(board(0.5, 0.24, l, 0.05), x, -DEEP + 0.12 + (i % 2) * 0.03, h * (j + l / 2)), HULL, h, -1, 2, 0.85); }
      { const pts: [number, number, number, number][] = []; for (let i = 0; i <= 14; i++) { const z = -0.6 + i / 14 * (h > 0 ? 26 : 30); pts.push([0, -DEEP - 0.02 + lift(z) * 1.15, h * z, 0.3]); } if (h < 0) pts.push([0.1, 1.5, -31.4, 0.42], [-0.2, 4.6, -32.2, 0.36], [0.3, 7, -31, 0.26], [0.9, 7.6, -29.4, 0.14], [0.8, 6.8, -28.6, 0.05]); lay(tube(bent(pts, 3), 9), HULL, h, -1, 2, 0.9); }
      // Ribs, like those of something that was once alive: up the inside, through the deck and over the rail.
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = h * (1.2 + i * 2.85), q = beam(z), up = lift(z), t = 2.5 + R() * 1.7, lean = R() * 0.5; lay(tube(bent([[0, -DEEP + 0.4 + up, z, 0.24], [s * 3.2, -4.55 + up, z, 0.25], [s * 5.7 * q, -3.2 + up, z, 0.26], [s * 6.9 * q, -1 + up, z, 0.25], [s * 7.15 * q, 1.2 + up, z, 0.23], [s * 7.05 * q, 1.2 + t * 0.6 + up, z + lean * 0.4, 0.17], [s * 6.3 * q, 1.2 + t + up, z + lean, 0.05]], 2), 7), HULL, h, -1, 1, p => 0.4 + 0.6 * Math.min(1, Math.max(0, (p.y + 2.5) / 3))); }
      // What closes her before and behind.
      for (let i = 0; i < 12; i++) { const y = -4.4 + i * 0.62, w = y < -1 ? 5 + i * 0.75 : 12.4; lay(put(board(w, 0.6, 0.2, 0.05), (R() - 0.5) * 0.3, y + 1.2, h * 25.4, 0, h * -0.12), h > 0 && y > -1.2 ? GATE : HULL, h, -1, 0, 0.8); }
      // Beams under the planks: what one sees when the planks go.
      for (let i = 0; i < 9; i++) lay(put(board(13.6, 0.42, 0.34, 0.06), 0, -0.52, h * (0.35 + i * 2.95)), HULL, h, -1, 0, 0.5); for (const x of [-3.4, 0, 3.4]) lay(put(board(0.4, 0.5, 23.4, 0.06), x, -0.95, h * 12.1), HULL, h, -1, 2, 0.45);
      for (const s of [-1, 1]) { const pts: [number, number, number, number][] = []; for (let i = 0; i <= 16; i++) { const z = h * (-0.3 + i / 16 * (h > 0 ? 25.8 : 28.6)); pts.push([s * 7.5 * beam(z), 1.32 + lift(z) + noise(z * 0.5, 7, s) * 0.06, z, 0.22]); } lay(tube(pts, 7), HULL, h, -1, 2); for (const y of [2.05, 2.8]) for (let i = 0; i < 8; i++) { const z = h * (1.2 + i * 2.85), e = h * (1.2 + (i + 1) * 2.85), q = beam(z), w = beam(e); for (const c of chain(V(s * 7.1 * q, y + lift(z), z), V(s * 7.1 * w, y + lift(e) - 0.1, e), 0.105)) lay(c, IRON, h, -1, 1, 0.9); } }
    }
    // The deck: eight cells along and three across, which he can knock out one by one.
    for (let c = 0; c < M.plank.cols * M.plank.rows; c++) { const q = cellAt(c), n = 9, w = CELL.x * 2 / n; for (let i = 0; i < n; i++) { const x = q.x - CELL.x + (i + 0.5) * w, cut = (((i * 7 + c * 3) % 5) / 5 - 0.4) * 2.6; for (const [a, b] of [[-CELL.z, cut], [cut, CELL.z]]) lay(put(board(w * 0.955, 0.2 + R() * 0.03, b - a - 0.03, 0.03), x, -0.1 - R() * 0.022, q.z + (a + b) / 2, (R() - 0.5) * 0.006), PLANK, q.z < 0 ? -1 : 1, c, 2, 0.95); } }
    // The thwarts of the rowers, folded into the deck; when she stands on end they are stairs. Laid here as they lie to her deck: how far from the broken end, and how far out of it.
    for (const r of RUNGS) { const along = r.s * (r.p.y + 8), out2 = M.rise.gap + M.rise.deep + 1.2 - Math.abs(r.p.z), W = M.rise.wide, D = M.rise.deep; for (let i = 0; i < 5; i++) lay(put(board(W + (R() - 0.5) * 0.5, D / 5 * 0.95, 0.22, 0.04), r.p.x, out2 + (i - 2) * D / 5, along - r.s * 0.11), RUNG, r.s, -1, 0); for (const s of [-1, 1]) { lay(put(board(0.24, D + 1.6, 0.26, 0.05), r.p.x + s * W * 0.38, out2 - 0.75, along - r.s * 0.36), RUNG, r.s, -1, 1, 0.8); lay(tube([[r.p.x + s * W * 0.38, -0.1, along - r.s * 1.9, 0.12], [r.p.x + s * W * 0.38, out2 + D * 0.32, along - r.s * 0.42, 0.1]], 6), RUNG, r.s, -1, 1, 0.8); } }
    // Mast, yard, what is left of a sail, and the shrouds.
    const m = M.mast, Z = m.z; lay(tube([[0, -4.6, Z, 0.5], [0, 0, Z, 0.46], [0.05, 5, Z, 0.42], [-0.06, 10, Z + 0.05, 0.34], [0.03, m.h, Z, 0.2], [0.1, m.h + 1.4, Z - 0.1, 0.06]], 11), MAST, -1, -1, 1); for (const y of [0.35, 1.1, 1.5, 11.6]) lay(tube([[0, y, Z, 0.52], [0, y + 0.22, Z, 0.52]], 11), MAST, -1, -1, 1, 0.6);
    lay(tube([[-6.4, 11.1, Z + 0.6, 0.08], [-3, 11.7, Z + 0.5, 0.2], [0, 12, Z + 0.45, 0.24], [3, 11.8, Z + 0.5, 0.2], [6.2, 11.4, Z + 0.7, 0.08]], 8), MAST, -1, -1, 0);
    for (let k = 0; k < 7; k++) { const x0 = -5.8 + k * 1.66, long = 2.2 + R() * 5.5, w = 0.9 + R() * 0.6; lay(sheet(3, 9, (u, v) => { const a = x0 + (u - 0.5) * w * (1 - v * 0.6 * (0.4 + noise(k, v * 3, 1))) + noise(k * 3, v * 2, 5) * 0.35 * v; return [a, 11.7 - v * long, Z + 0.62 + noise(a, v * 4, k) * 0.35 * v + 0.12 * Math.sin(u * 3)]; }), SAIL, -1, -1, 1, 0.9); }
    // Rigged as she was at the shore: shrouds with their rungs, backstays with ends of rope on them, and a lashing wherever the mast was mended.
    const lines: BufferGeometry[] = [], turns: BufferGeometry[] = [], head = V(...HEAD);
    for (const s of [-1, 1]) { shrouds(head, s * 7.3, RAIL, Z - 4.5, Z + 4.5, 6, lines); for (const z of [-15.5, 11]) { const foot = V(s * 7.3 * beam(z), RAIL, z); lines.push(rope(head, foot, 0.05, 0.02, 12)); for (let i = 0; i < 6; i++) { const p = head.clone().lerp(foot, 0.18 + i * 0.1 + R() * 0.06); lines.push(rope(p, p.clone().add(V((R() - 0.5) * 0.4, -0.7 - R() * 1.5, (R() - 0.5) * 0.4)), 0.03, 0.02, 4)); } } }
    for (const g of lines) lay(g, ROPE, -1, -1, 1, 0.8); for (const y of [2.5, 3.6, 5.4, 8.2, 10.6]) lashing(-0.32, 0.32, Z - 0.32, Z + 0.32, y, 6, R, turns); for (const g of turns) lay(g, MAST, -1, -1, 0, 0.6);
    // What was carved on her: the dead in procession along the inside of the bulwark, and the bowed oarsmen that carry each end.
    if (has('atlas-a', 'atlas-b', 'frieze-a', 'frieze-b')) {
      const cut = (name: string, n: number) => { const g = shapeOf(name, n).toNonIndexed(), c = g.getAttribute('color'); if (c) g.setAttribute('ao', new BufferAttribute(new Float32Array(c.count).map((_, i) => c.getX(i)), 1)); return g; }, F = [cut('frieze-a', 2600), cut('frieze-b', 2600)], A = [cut('atlas-a', 5000), cut('atlas-b', 5000)];
      for (const h of [-1, 1]) for (const s of [-1, 1]) {
        for (let i = 0; i < 7; i++) { const z = h * (1.2 + (i + 0.5) * 2.85), k = (i + (s > 0 ? 1 : 0)) % 2; lay(F[k].clone().applyMatrix4(stood(k ? 'frieze-b' : 'frieze-a', [s * 7.22 * beam(z), 0.1 + lift(z), z], [2.5, 1.06, 0.4], -s * Math.PI / 2)), HULL, h, -1, 0); }
        for (const [k, x] of [[0, 5.1], [1, 2.35]]) lay(A[k].clone().applyMatrix4(stood(k ? 'atlas-b' : 'atlas-a', [s * x, 0, h * 24.75], [2.1, 3.1, 1.1], h < 0 ? 0 : Math.PI)), h > 0 ? GATE : HULL, h, -1, 0);
      }
    }
    const g = mergeGeometries(out)!; for (const q of out) q.dispose(); return g;
  }

  private timber(): MeshStandardNodeMaterial {
    void loadScans(); const m = new MeshStandardNodeMaterial({ side: 2 }), rgb = (h: number) => uniform(new Color(h)) as N, holes = uniformArray(this.holes, 'vec4') as N, U = SHIP, P = varying(T.positionGeometry) as N, NN = varying(T.normalGeometry) as N, K = varying(vec4(0)) as N, W = varying(vec3(0)) as N, ND = varying(vec3(0)) as N, run = varying(float(2)) as N;
    const turn = (v: N, k: N, a: N): N => { const c = cos(a), s = sin(a); return v.mul(c).add(cross(k, v).mul(s)).add(k.mul(dot(k, v)).mul(c.oneMinus())); };
    m.positionNode = Fn(() => {
      const A = attribute('sKind', 'vec4'), C = attribute('sMid', 'vec4'), h = A.y, seed = A.w, p = T.positionGeometry.toVar(), n = T.normalGeometry.toVar(), is = (k: number) => step(k - 0.5, A.x).mul(step(A.x, k + 0.5));
      // A plank whose cell is gone falls into the dark under her.
      const cell = max(A.z, 0), made = holes.element(cell.div(4).floor().toInt()).element(T.mod(cell, 4).toInt()), t = max(0, U.since.sub(made).sub(seed.mul(0.18))).mul(step(0.001, made)).mul(is(PLANK)), ax = normalize(vec3(seed.sub(0.5), 0.15, sin(seed.mul(90)))), q = turn(p.sub(C.xyz), ax, t.mul(seed.mul(5).add(2))); p.assign(mix(p, q.add(C.xyz).add(vec3(sin(seed.mul(50)).mul(t).mul(1.6), t.mul(3.4).mul(seed).sub(t.mul(t).mul(8)), sin(seed.mul(31)).mul(t).mul(1.4))), step(1e-4, t))); n.assign(mix(n, turn(n, ax, t.mul(seed.mul(5).add(2))), step(1e-4, t)));
      // The thwarts come up out of the deck as she stands on end.
      const up = smoothstep(0.35, 0.95, U.broken); p.y.assign(mix(p.y, mix(p.y.mul(0.05).sub(0.42), p.y, up), is(RUNG)));
      // The mast goes over its own foot; and once she has parted it is the river's.
      const mast = is(MAST).add(is(SAIL)).toVar(), k = normalize(vec3(cos(this.fell.x), 0, sin(this.fell.x).negate())), foot = vec3(0, 0.6, M.mast.z), sway = is(SAIL).mul(smoothstep(12, 5, p.y)).mul(sin(U.time.mul(1.7).add(p.x.mul(0.8)).add(p.y.mul(0.5))).mul(0.3)); p.z.addAssign(sway); p.assign(mix(p, turn(p.sub(foot), k, this.fell.y).add(foot), mast)); n.assign(mix(n, turn(n, k, this.fell.y), mast)); const top = vec3(...HEAD), rig = is(ROPE).toVar(); p.addAssign(turn(top.sub(foot), k, this.fell.y).add(foot).sub(top).mul(p.y.sub(RAIL).div(HEAD[1] - RAIL).clamp(0, 1)).mul(rig)); mast.addAssign(rig); 
      // The stern lies out over the end of the jetty till she is under way.
      const sill = vec3(0, -0.02, 25.5), gate = is(GATE).mul(U.gate).mul(1.62); p.assign(turn(p.sub(sill), vec3(1, 0, 0), gate).add(sill)); n.assign(turn(n, vec3(1, 0, 0), gate));
      const flat = heeled(p), nf = heel(n);
      // Each half stands up on its broken end, deck to deck, he between them; then the bow comes right over on to its back and the stern goes down.
      const b = U.broken, o = U.over, f = h.negate().mul(Math.PI / 2).mul(b.add(o.mul(step(h, 0)))), c = cos(f), s = sin(f), shake = sin(U.time.mul(31).add(h)).mul(b.mul(b.oneMinus())).mul(0.5), y0 = b.mul(-8).add(o.mul(T.select(h.lessThan(0), float(M.keel.y - DEEP + 8), float(-34)))).add(shake), z0 = h.mul(7).mul(b).add(o.mul(T.select(h.lessThan(0), float(-5), float(9)))), rise = o.mul(o.oneMinus()).mul(step(h, 0)).mul(14);
      const stood = vec3(p.x, p.y.mul(c).sub(p.z.mul(s)).add(y0).add(rise), p.y.mul(s).add(p.z.mul(c)).add(z0)), ns = vec3(n.x, n.y.mul(c).sub(n.z.mul(s)), n.y.mul(s).add(n.z.mul(c))), r = mix(flat, stood, step(0.0005, b)).toVar(), nn = normalize(mix(nf, ns, step(0.0005, b)));
      r.y.subAssign(mast.mul(smoothstep(0.02, 0.6, U.broken)).mul(70)); r.y.addAssign(U.quake.mul(sin(U.time.mul(23)).mul(0.05))); K.assign(vec4(A.x, seed, t, 0)); run.assign(C.w); W.assign(r); ND.assign(nn); T.normalLocal.assign(nn); return r;
    })();
    const kind = K.x.add(0.5).floor(), is = (k: number) => step(k - 0.5, kind).mul(step(kind, k + 0.5)), seed = K.y, iron = is(IRON).toVar(), sail = is(SAIL).toVar(), hemp = is(ROPE), deck = is(PLANK).toVar(), n = normalize(NN);
    // The grain lies along the board, whichever way it runs, and no two boards are cut from one place.
    const along = T.select(run.lessThan(0.5), P.yzx, T.select(run.lessThan(1.5), P.xzy, P)), q = along.mul(vec3(1, 1, 0.42)).add(seed.mul(vec3(13, 7, 29))).toVar(), nq = T.select(run.lessThan(0.5), n.yzx, T.select(run.lessThan(1.5), n.xzy, n)), w0 = T.pow(abs(nq), vec3(4)), w3 = w0.div(w0.x.add(w0.y).add(w0.z).max(1e-4)), slow = mx_noise_float(P.mul(0.31)).mul(0.5).add(0.5).toVar(), wood = readScan('wood', q, w3, slow, 1.5), lum = dot(wood.c, vec3(0.3, 0.59, 0.11)).toVar(), fine = mx_noise_float(q.mul(vec3(9, 9, 1.4))).toVar();
    let c = mix(rgb(0x17130f), rgb(0x57493a), lum.mul(0.75).add(seed.mul(0.32)).add(fine.mul(0.16)).clamp(0, 1)) as N; c = c.mul(wood.mark.mul(0.5).add(0.6));
    // The deck is worn pale where they have been driven to the rail and back for as long as men have died, and black with what they left.
    const worn = smoothstep(5.8, 1.2, abs(P.x)).mul(deck).mul(slow.mul(0.8).add(0.35)), stain = smoothstep(0.1, 0.55, mx_noise_float(P.xz.mul(0.55)).add(mx_noise_float(P.xz.mul(2.3)).mul(0.35))).mul(deck); c = mix(c, c.mul(1.9).add(vec3(0.02, 0.017, 0.013)), worn.mul(0.6)); c = mix(c, vec3(0.022, 0.007, 0.006), stain.mul(0.62));
    // Weed, slime and the white line of the river on her side; the bottom of her has never been dry.
    const low = smoothstep(-0.8, -3.6, P.y.add(mx_noise_float(P.mul(vec3(0.6, 0.6, 0.35))).mul(1.2))).mul(deck.oneMinus()).mul(is(HULL)).toVar(), shell = smoothstep(0.3, 0.6, mx_noise_float(P.mul(17))).mul(smoothstep(0.05, 0.5, mx_noise_float(P.mul(vec3(1.3, 1.3, 0.7))))).mul(low); c = mix(c, mix(rgb(0x10160f), rgb(0x3a3f28), fine.mul(0.5).add(0.5)), low.mul(0.72)); c = mix(c, rgb(0x6a6656), shell.mul(0.6));
    c = mix(c, mix(rgb(0x140f0c), rgb(0x54331f), smoothstep(-0.1, 0.5, mx_noise_float(P.mul(7)))), iron); c = mix(c, mix(rgb(0x1f1c1a), rgb(0x655c50), slow.mul(0.6).add(fine.mul(0.3)).clamp(0, 1)), sail); c = mix(c, vec3(0.03, 0.024, 0.017).mul(fine.mul(0.6).add(1)), hemp);
    const wet = max(low, max(stain.mul(0.55), smoothstep(4, 0, W.y.sub(U.flood)).mul(0.9))).mul(sail.oneMinus()).toVar(); c = mix(c, c.mul(0.55), wet.mul(0.7));
    const ao = attribute('ao', 'float'), g0 = wood.g.mul(iron.add(sail).oneMinus().max(0)).add(vec3(fine, fine.mul(0.4), 0).mul(0.12)), gl = g0.sub(nq.mul(dot(g0, nq))), bent = normalize(nq.sub(gl.mul(1.15))), back = T.select(run.lessThan(0.5), bent.zxy, T.select(run.lessThan(1.5), bent.xzy, bent)), slope = back.sub(n), N0 = normalize(ND), up = T.select(abs(N0.y).lessThan(0.9), vec3(0, 1, 0), vec3(1, 0, 0)), t1 = normalize(cross(up, N0)), t2 = cross(N0, t1); void up;
    // The relief is known on the board; what is drawn has been turned with it. Two sideways steps do for both.
    const un = T.select(abs(n.y).lessThan(0.9), vec3(0, 1, 0), vec3(1, 0, 0)), u1 = normalize(cross(un, n)), u2 = cross(n, u1), bump = N0.add(t1.mul(dot(slope, u1))).add(t2.mul(dot(slope, u2))); m.normalNode = T.transformNormalToView(normalize(bump)).mul(T.faceDirection);
    m.colorNode = c.mul(ao.mul(0.75).add(0.25)); m.roughnessNode = mix(mix(wood.r.mul(0.6).add(0.36), float(0.55), iron), float(0.2), wet.mul(0.85)); m.metalnessNode = iron.mul(0.55); m.aoNode = ao; m.name = 'charon:ship'; void min; void fract; void floor; void vec2; return m;
  }

  update(sim: Sim, dt: number) {
    const g = this.g, U = SHIP, P = g.mine(sim.player.p); U.time.value += dt; U.gate.value += ((!g.spec.aboard && (g.phase === 'sleep' || g.phase === 'wake') ? 1 : 0) - U.gate.value) * (1 - Math.exp(-dt * 2.2)); U.since.value = g.since; U.list.value = g.list; U.about.value = P.x; U.broken.value = ease(g.broken); U.over.value = ease(g.over); U.flood.value = g.flood; U.quake.value = g.quake * (1 - 0.5 * g.sleep); g.holes.forEach((t, i) => this.holes[i >> 2].setComponent(i & 3, t));
    const f = this.fell.value as Vector2; if (g.felled && this.down === 0) { const a = g.act; f.x = a?.kind === 'fell' ? Math.atan2(a.at.x, a.at.z - M.mast.z) : 2.5; } this.down = g.felled; const u = Math.min(1, g.felled / 0.5), hop = g.felled > 0.5 ? Math.max(0, Math.sin((g.felled - 0.5) * 9)) * Math.exp(-(g.felled - 0.5) * 4) * 0.12 : 0; f.y = g.felled ? 1.53 * u * u - hop : 0.012 * Math.sin(U.time.value * 0.9);
  }
}
export const charonShip = (g: Charon): CharonPart => new Ship(g);
