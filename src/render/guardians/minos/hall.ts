import { BufferAttribute, BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry, Mesh, PlaneGeometry, MeshStandardNodeMaterial, Sphere, Vector2, Vector3, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Sim } from '../../../sim/sim.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import { rng } from '../../../sim/math.ts';
import type { Minos } from '../../../sim/guardians/minos.ts';
import { M, PILLARS, rowOf, rowZ, seamWay } from '../../../sim/guardians/minos/plan.ts';
import { loadScans, readScan } from '../../skins/scans.ts';
import { mx_noise_float } from '../../noise.ts';
import type { MinosPart } from '../minos.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { abs, attribute, cross, dot, float, floor, Fn, fract, max, min, mix, mod, normalize, sin, smoothstep, step, transformNormalToView, uniform, uniformArray, varying, vec2, vec3, vec4 } = T;

/** His court: a nave and two aisles in black and bone-grey stone, laid block by block, so that it can come down block by block. One draw. The graphics card flies whatever falls. */
export const HALL = { z0: 14, z1: 80, wall: M.wall, spring: 33, r: 12.5, aisle: 30, bay: 12 };
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), sm = (u: number) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
/** What a block is. */ const WALL = 0, RIB = 1, FLAG = 2, TRIM = 3;

/** A block, its face to +Z from 0 back to -1, lips knocked off. No back: nobody sees it until it flies, and then it turns. */
function block(): BufferGeometry {
  const P: number[] = [], n: number[] = [], b = 0.07, q = (a: Vector3, c: Vector3, d: Vector3, e: Vector3) => { const N0 = c.clone().sub(a).cross(d.clone().sub(a)).normalize(); for (const p of [a, c, d, a, d, e]) { P.push(p.x, p.y, p.z); n.push(N0.x, N0.y, N0.z); } }, h = 0.5, i = h - b;
  const f = [V(-i, -i, 0), V(i, -i, 0), V(i, i, 0), V(-i, i, 0)], o = [V(-h, -h, -b), V(h, -h, -b), V(h, h, -b), V(-h, h, -b)], k = [V(-h, -h, -1), V(h, -h, -1), V(h, h, -1), V(-h, h, -1)]; q(f[0], f[1], f[2], f[3]); q(k[1], k[0], k[3], k[2]); for (let j = 0; j < 4; j++) { const l = (j + 1) % 4; q(o[j], o[l], f[l], f[j]); q(k[j], k[l], o[l], o[j]); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); return g;
}

class Hall implements MinosPart {
  readonly root = new Group(); private g: Minos; private u = { hall: uniform(1) as N, time: uniform(0) as N, floor: uniform(1) as N, tomb: uniform(new Vector4(0, 0, 0, 0)) as N, ice: uniform(0) as N, mud: uniform(0) as N, hole: uniform(new Vector4(0, 0, 0, -1)) as N, /** And where it came down again. */ hole2: uniform(new Vector4(0, 0, 0, -1)) as N, fire: uniform(0) as N };
  private rows = Array.from({ length: 6 }, () => new Vector4()); private shown = 1; /** When each share of the hall let go, by how much of it was left: a block that has begun to fall falls, whatever the rest does. */ private let = Array.from({ length: 17 }, () => new Vector4(1e6, 1e6, 1e6, 1e6)); private meshes: Mesh[] = []; private dead: Mesh; private marsh: Mesh; private blown = uniform(0) as N; private bank = uniform(0) as N;
  constructor(g: Minos) {
    this.g = g; const m = new Mesh(this.build(), this.stone()); m.name = 'minos-hall'; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.meshes.push(m); this.dead = this.crowd(); this.meshes.push(this.pit(), this.dead, this.marsh = this.water()); this.root.add(...this.meshes); this.root.name = 'minos-hall';
  }
  dispose() { for (const m of this.meshes) { m.geometry.dispose(); (m.material as MeshStandardNodeMaterial).dispose(); } }
  event(e: GuardianEvent) { void e; }

  // ---- laying it ----
  private build(): BufferGeometry {
    const R = rng(511), at: number[] = [], nor: number[] = [], size: number[] = [], H = HALL;
    /** `p` the middle of the face, `n` out of it, `w` along, `h` up, `d` deep; `t` how much of the hall is left when it goes, below 0 never. */
    const lay = (p: Vector3, n: Vector3, w: number, h: number, d: number, t: number, kind: number) => { at.push(p.x, p.y, p.z, t); nor.push(n.x, n.y, n.z, kind); size.push(w * 0.985, h * 0.985, d, R()); };
    /** The wall behind him, and the walls beside him, leave no stumps: his coils lie there afterwards. */ const ragged = (y: number, s: number, bare = false) => { if (bare) return 0.46 + R() * 0.09; const top = 7 + 5 * Math.sin(s * 0.31) + 4 * Math.sin(s * 0.83 + 2) + 2.5 * Math.sin(s * 2.1); return y < top ? -1 : 0.03 + 0.62 * Math.min(1, (y - top) / 34) + R() * 0.1; };
    // The long walls. One bay between two pillars: a tall blind arch, and above it a window on the storm.
    const bw = 1.55, bh = 1.06;
    for (const s of [-1, 1]) for (let j = 0; j < 38; j++) for (let i = -1; i < (H.z1 - H.z0) / bw; i++) {
      const y = (j + 0.5) * bh, z = H.z0 + (i + 0.5 + (j % 2) * 0.5) * bw, b = ((z - 34 + 600) % H.bay) - H.bay / 2, a = Math.abs(b); if (z > H.z1) continue; let d = 0, kind = WALL; const spring = 15, w = 3.9, arch = y < spring ? a < w : Math.hypot(b, y - spring) < w, edge = y < spring ? a < w + 0.95 : Math.hypot(b, y - spring) < w + 0.95;
      if (arch) d = -1.5; else if (edge) { d = 0.35; kind = RIB; } if (a > 5.1) { d = 1.1; kind = RIB; } if (y > 24 && y < 32 && (y < 29.6 ? a < 1.7 : Math.hypot(b, y - 29.6) < 1.7)) continue; if (Math.abs(y - 21.7) < 0.6 || Math.abs(y - 33.4) < 0.6) { d = Math.max(d, 0.7); kind = TRIM; } if (y < 1.1) { d = Math.max(d, 0.5); kind = TRIM; }
      lay(V(s * (H.wall - d + (R() - 0.5) * 0.07), y, z), V(-s, 0, 0), bw, bh, 2.2 + d, ragged(y, z + s * 40, z < 36), kind);
    }
    // Behind him, and over the door.
    for (const [z, n] of [[H.z0 - 0.5, 1], [H.z1 + 0.6, -1]]) for (let j = 0; j < 44; j++) for (let i = -17; i < 17; i++) {
      const y = (j + 0.5) * bh, x = (i + 0.5 + (j % 2) * 0.5) * bw; if (Math.abs(x) > 25.5) continue; const roof = Math.abs(x) < 12.5 ? H.spring + Math.sqrt(Math.max(0, 156 - x * x)) : 37; if (y > roof + 1) continue; const w = n > 0 ? 9.5 : 5.4, sp = n > 0 ? 24 : 9, open = y < sp ? Math.abs(x) < w : Math.hypot(x, y - sp) < w, rim = y < sp ? Math.abs(x) < w + 1.3 : Math.hypot(x, y - sp) < w + 1.3; if (open) continue;
      lay(V(x, y, z + n * (rim ? 0.8 : 0)), V(0, 0, n), bw, bh, 2.4, ragged(y, x + 90 * n, n > 0), rim ? RIB : WALL);
    }
    // The beams the pillars carry, the great barrel over the nave, and one over each aisle.
    for (const s of [-1, 1]) for (let i = 0; i < (H.z1 - H.z0) / 2.4; i++) for (const f of [-1, 1]) for (let j = 0; j < 2; j++) lay(V(s * 12 + f * 1.5, H.spring - 1.6 + j * 1.5, H.z0 + (i + 0.5) * 2.4), V(f, 0, 0), 2.4, 1.5, 1.5, 0.42 + R() * 0.12, TRIM);
    for (let i = 0; i < (H.z1 - H.z0) / 1.8; i++) {
      const z = H.z0 + (i + 0.5) * 1.8, b = Math.abs(((z - 34 + 600) % H.bay) - H.bay / 2), rib = b > 5; for (let j = 0; j < 24; j++) { const a = (j + 0.5 + (i % 2) * 0.0) / 24 * Math.PI, n = V(-Math.cos(a), -Math.sin(a), 0), r = H.r - (rib ? 0.8 : 0) - (Math.abs(j - 11.5) < 1 ? 0.5 : 0); lay(V(Math.cos(a) * r, H.spring + Math.sin(a) * r, z), n, 1.8, H.r * Math.PI / 24 * 1.02, 1.5, 0.5 + 0.36 * R() + 0.08 * Math.sin(z), rib ? RIB : WALL); }
      for (const s of [-1, 1]) for (let j = 0; j < 12; j++) { const a = (j + 0.5) / 12 * Math.PI, n = V(-Math.cos(a), -Math.sin(a), 0), r = 5.4 - (rib ? 0.6 : 0); lay(V(s * 18 + Math.cos(a) * r, H.aisle + Math.sin(a) * r, z), n, 1.8, 5.4 * Math.PI / 12 * 1.03, 1.4, 0.46 + 0.4 * R(), rib ? RIB : WALL); }
    }
    // The floor, six bands of it. `t` says which band.
    for (let r = 0; r < 6; r++) for (let j = 0; j < 5; j++) for (let i = -12; i < 12; i++) lay(V((i + 0.5) * 2.02 + (j % 2 ? 0.5 : -0.4), (R() - 0.5) * 0.05, rowZ(r) - 4 + j * 2), V(0, 1, 0), 2.02, 2, 2.6 + R() * 2, 10 + r, FLAG);
    for (let j = 0; j < 12; j++) for (let i = -12; i < 12; i++) lay(V((i + 0.5) * 2.02, -0.02, M.court.z0 - 1 - j * 2), V(0, 1, 0), 2.02, 2, 3, 10, FLAG);
    const g = new InstancedBufferGeometry(), q = block(); g.setAttribute('position', q.getAttribute('position')); g.setAttribute('normal', q.getAttribute('normal')); g.setAttribute('hAt', new InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('hNor', new InstancedBufferAttribute(new Float32Array(nor), 4)); g.setAttribute('hSize', new InstancedBufferAttribute(new Float32Array(size), 4)); g.instanceCount = at.length / 4; g.boundingSphere = new Sphere(V(), 400); return g as BufferGeometry;
  }

  // ---- what it is made of ----
  private stone(): MeshStandardNodeMaterial {
    void loadScans(); const m = new MeshStandardNodeMaterial(), U = this.u, rows = uniformArray(this.rows, 'vec4') as N, lets = uniformArray(this.let, 'vec4') as N, rgb = (h: number) => uniform(new Color(h)) as N, vP = varying(vec3(0)) as N, vN = varying(vec3(0)) as N, vL = varying(vec3(0)) as N, vK = varying(vec4(0)) as N, vX = varying(vec3(0)) as N, vY = varying(vec3(0)) as N, vZ = varying(vec3(0)) as N;
    const turn = (v: N, k: N, a: N): N => { const c = T.cos(a), s = sin(a); return v.mul(c).add(cross(k, v).mul(s)).add(k.mul(dot(k, v)).mul(c.oneMinus())); };
    m.positionNode = Fn(() => {
      const A = attribute('hAt', 'vec4'), B = attribute('hNor', 'vec4'), C = attribute('hSize', 'vec4'), p = attribute('position', 'vec3'), n0 = attribute('normal', 'vec3'), seed = C.w, n = B.xyz, flag = step(1.5, B.w).mul(step(B.w, 2.5)), u = mix(vec3(0, 0, 1).mul(step(abs(n.z), 0.5)).add(vec3(1, 0, 0).mul(step(0.5, abs(n.z)))), vec3(1, 0, 0), flag).toVar(), w = cross(n, u).toVar();
      // How long ago it let go. The roof goes as the hall goes; the floor goes band by band, and at the last for good.
      const holeAt = (H: N): N => { const hx = A.xyz.sub(vec3(H.x, 40, H.y)).mul(vec3(1, 0.35, 1)).length(); return max(0, H.w.sub(hx.mul(0.05)).sub(seed.mul(0.25))).mul(step(hx, seed.mul(1.5).add(3.6))).mul(step(28, A.y)); }, holed = max(holeAt(U.hole), holeAt(U.hole2)), bin = A.w.clamp(0, 1).mul(63).add(0.5).floor(), t = max(max(0, U.time.sub(lets.element(bin.div(4).floor().toInt()).element(mod(bin, 4).toInt())).sub(seed.mul(0.8))).mul(step(0, A.w)).mul(step(A.w, 5)), holed).toVar();
      const row = A.w.sub(10).clamp(0, 5).toInt(), rw = rows.element(row).toVar(), ft = max(0, rw.x.sub(seed.mul(0.35))).mul(flag), wide = abs(A.x.div(24)); const gone = max(0, U.floor.negate().sub(wide.oneMinus().mul(0)).sub(seed.mul(0.7)).sub(abs(A.z.sub(20)).mul(0.012))).mul(flag); const tt = max(t, gone).toVar();
      const back = rw.y.mul(flag), axis = normalize(vec3(sin(seed.mul(77)), sin(seed.mul(41)).mul(0.4), sin(seed.mul(131).add(2)))), a = tt.mul(seed.mul(2.6).add(0.4)).add(ft.mul(0.5).mul(seed.sub(0.5))), mid = n.mul(C.z.mul(-0.5)), q = u.mul(p.x.mul(C.x)).add(w.mul(p.y.mul(C.y))).add(n.mul(p.z.mul(C.z))).toVar();
      const off = turn(q.sub(mid), axis, a).add(mid), drop = tt.mul(tt).mul(8).add(ft.mul(ft).mul(11)).sub(tt.mul(seed).mul(1.5)), shake = rw.z.mul(sin(U.time.mul(47).add(seed.mul(60)))).mul(0.05).mul(flag), high = A.y.sub(drop), lies = step(0.5, U.floor).mul(flag.oneMinus()), small = mix(step(-90, high), smoothstep(-1.4, 0.4, high), lies);
      const o = A.xyz.add(off.mul(small)).add(n.mul(tt.mul(seed.mul(1.6)))).add(vec3(0, drop.negate().add(shake).add(back.mul(0)), 0)).toVar(); const nn = turn(u.mul(n0.x).add(w.mul(n0.y)).add(n.mul(n0.z)), axis, a);
      vN.assign(nn); vP.assign(A.xyz.add(q)); vL.assign(p); vK.assign(vec4(B.w, seed, tt, C.x)); vX.assign(turn(u, axis, a)); vY.assign(turn(w, axis, a)); vZ.assign(turn(n, axis, a)); return mix(vec3(0, -300, 0), o, step(0.02, small));
    })();
    const P = vP, kind = vK.x.add(0.5).floor().toVar(), seed = vK.y, n = normalize(vN).toVar(), is = (k: number) => step(k - 0.5, kind).mul(step(kind, k + 0.5)), flag = is(FLAG).toVar(), rib = is(RIB).add(is(TRIM)).toVar();
    const X = normalize(vX), Y = normalize(vY), Z = normalize(vZ), nl = vec3(dot(n, X), dot(n, Y), dot(n, Z)), w0 = T.pow(abs(nl), vec3(5)), w = w0.div(w0.x.add(w0.y).add(w0.z).max(1e-4)), L = vec3(dot(P, vec3(1)), 0, 0); void L; const q = vec3(vL.x.mul(vK.w).add(seed.mul(31)), vL.y.mul(1.3).add(seed.mul(57)), vL.z.mul(2)).toVar();
    const slow = mx_noise_float(P.mul(0.11)).mul(0.5).add(0.5).toVar(), grit = mx_noise_float(q.mul(2.3)).toVar(), scan = readScan('masonry', q, w, slow, 2.2), rock = readScan('rock', q.add(5), w, slow, 3.1), lum = dot(mix(scan.c, rock.c, 0.55), vec3(0.3, 0.59, 0.11)).toVar();
    const lip = smoothstep(0.075, 0.02, min(float(0.5).sub(abs(vL.x)), float(0.5).sub(abs(vL.y)))).mul(smoothstep(-0.12, -0.03, vL.z)).toVar();
    // Bone-grey in the walls, near black in ribs and rims; water and blood have run down both for as long as there have been dead.
    let c = mix(mix(rgb(0x4f4b47), rgb(0x8d8377), seed.mul(0.7).add(slow.mul(0.4)).clamp(0, 1)), mix(rgb(0x1b1a1c), rgb(0x34302f), seed), rib.mul(0.86)) as N; c = mix(c, mix(rgb(0x35312f), rgb(0x6d655c), seed.mul(0.8).add(slow.mul(0.3)).clamp(0, 1)), flag); c = c.mul(lum.mul(0.85).add(0.2));
    const run = smoothstep(0.18, 0.62, mx_noise_float(vec3(P.x.mul(0.9).add(P.z.mul(0.9)), P.y.mul(0.07), 3)).add(mx_noise_float(vec3(P.x.add(P.z).mul(2.7), P.y.mul(0.2), 9)).mul(0.4))).mul(flag.oneMinus()).toVar(); c = mix(c, c.mul(vec3(0.3, 0.27, 0.27)), run.mul(0.8)); c = mix(c, c.mul(vec3(0.55, 0.12, 0.09)), smoothstep(0.7, 0.95, run).mul(smoothstep(26, 4, P.y)).mul(0.75));
    c = mix(c, rgb(0xb4a994).mul(lum.mul(0.6).add(0.4)), lip.mul(smoothstep(-0.2, 0.4, grit)).mul(0.5)); const broken = smoothstep(-0.2, -0.45, vL.z).mul(flag.oneMinus()); c = mix(c, rgb(0x6f6458).mul(lum), broken.mul(0.6));
    // Where so many have knelt the floor is worn into a hollow way, straight from the door to him.
    const way = smoothstep(4.5, 1.2, abs(P.x.add(mx_noise_float(vec3(P.z.mul(0.2), 0, 0)).mul(1.6)))).mul(flag).toVar(); c = mix(c, c.mul(1.45), way.mul(0.7));
    // Sixth: the lids of the tombs. Ninth: the ice. Fifth: the marsh stands on it.
    const cx = floor(P.x.add(21).div(14)), cz = floor(P.z.sub(18).div(10)), odd = mod(cx.add(cz), 2), ex = abs(fract(P.x.add(21).div(14)).sub(0.5)).mul(14), ez = abs(fract(P.z.sub(18).div(10)).sub(0.5)).mul(10), inL = step(ex, 6.5).mul(step(ez, 4.5)).mul(step(18, P.z)), on = inL.mul(flag).mul(step(abs(odd.sub(U.tomb.x)), 0.5)).mul(U.tomb.y).toVar(), rimL = smoothstep(0.5, 0.05, min(float(6.5).sub(ex), float(4.5).sub(ez)).abs()).mul(flag).mul(step(18, P.z));
    const joint = smoothstep(0.4, 0.49, max(abs(vL.x), abs(vL.y))).mul(flag), lick = mx_noise_float(vec3(P.x.mul(0.8), P.z.mul(0.8), U.time.mul(1.3))).mul(0.5).add(0.5).toVar(); const heat = on.mul(joint.mul(1.2).add(smoothstep(0.35, 0.95, lick).mul(U.tomb.z)).add(0.05)).add(rimL.mul(U.tomb.w).mul(0.6).mul(step(abs(odd.sub(U.tomb.x)), 0.5)));
    const frost = U.ice.mul(flag).mul(smoothstep(0.1, 0.5, U.ice.mul(1.25).sub(mx_noise_float(P.mul(0.33)).mul(0.35).add(0.3)))).toVar(); c = mix(c, mix(rgb(0x1d3440), rgb(0xa9c2cc), smoothstep(-0.1, 0.5, grit.add(joint))), frost.mul(0.9)); const wet = U.mud.mul(flag).toVar(); c = mix(c, vec3(0.018, 0.02, 0.014), wet.mul(0.9));
    const g0 = rock.g.mul(0.75).add(scan.g.mul(0.35)), gl = g0.sub(nl.mul(dot(g0, nl))), bent = normalize(nl.sub(gl.mul(mix(float(1), float(0.25), max(wet, frost.mul(0.8)))))), W = normalize(X.mul(bent.x).add(Y.mul(bent.y)).add(Z.mul(bent.z)));
    m.normalNode = transformNormalToView(W); const deep = smoothstep(float(-30), float(-1), P.y); m.colorNode = c.mul(deep.mul(0.9).add(0.1)); m.roughnessNode = mix(mix(mix(float(0.93), rock.r, 0.5), float(0.42), max(run.mul(0.6), way.mul(0.75))), float(0.14), max(wet, frost.mul(0.85))); m.metalnessNode = float(0); m.aoNode = smoothstep(-0.9, -0.05, vL.z).mul(0.5).add(0.5).mul(joint.mul(-0.5).add(1));
    m.emissiveNode = vec3(2.6, 0.62, 0.09).mul(heat.mul(heat.mul(0.8).add(0.35))).mul(1.6); m.name = 'minos:stone'; return m;
  }

  /** The fifth sentence: the marsh comes up between the flags. Black, slow, and somebody under it is breathing (7.118-120). */
  private water(): Mesh {
    const g = new PlaneGeometry(48, 66, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, 47), m = new MeshStandardNodeMaterial(), U = this.u, p = varying(attribute('position', 'vec3')), q = p.xz, t = U.time; m.positionNode = attribute('position', 'vec3').add(vec3(0, mix(float(-1.2), float(0.14), smoothstep(0, 0.8, U.mud)), 0)); m.transparent = true;
    const swell = (a: N) => mx_noise_float(vec3(a.x.mul(0.55), a.y.mul(0.55), t.mul(0.35))).add(mx_noise_float(vec3(a.x.mul(1.7), a.y.mul(1.7), t.mul(0.6))).mul(0.4)), e = 0.12, h = swell(q), nx = swell(q.add(vec2(e, 0))).sub(h), nz = swell(q.add(vec2(0, e))).sub(h);
    // Bubbles: a ring opens where a breath has come up, and is gone.
    const cell = floor(q.div(2.6)), f = fract(q.div(2.6)).sub(0.5), seed = fract(sin(dot(cell, vec2(12.9, 78.2))).mul(43758.5)), life = fract(t.mul(0.55).add(seed)), at = f.sub(vec2(seed.sub(0.5), fract(seed.mul(7)).sub(0.5)).mul(0.5)).length(), ring = smoothstep(0.05, 0, abs(at.sub(life.mul(0.26)))).mul(life.oneMinus()), scum = smoothstep(0.1, 0.55, mx_noise_float(vec3(q.x.mul(0.35), q.y.mul(0.35), t.mul(0.05))).add(mx_noise_float(vec3(q.x.mul(2.3), q.y.mul(2.3), 4)).mul(0.35)));
    m.colorNode = mix(vec3(0.006, 0.007, 0.004), vec3(0.075, 0.072, 0.035), scum.mul(0.8)).add(vec3(0.05, 0.05, 0.035).mul(ring)); m.roughnessNode = mix(float(0.07), float(0.6), scum); m.normalNode = transformNormalToView(normalize(vec3(nx.mul(-0.9).add(ring.mul(at.sub(life.mul(0.26))).mul(3)), 1, nz.mul(-0.9)))); m.opacityNode = float(0.94).mul(smoothstep(0.05, 0.4, U.mud)); m.name = 'minos:marsh';
    const o = new Mesh(g, m); o.name = 'minos-marsh'; o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = 1; return o;
  }

  /** Under the hall: the throat of the second circle, going down out of sight. And round it, the shelf the hall stands on. */
  private pit(): Mesh {
    const P: number[] = [], I: number[] = [], A = 120, B = 34, H = 80, w = (a: number, y: number) => Math.sin(a * 5 + y * 0.11) * 1.6 + Math.sin(a * 13 - y * 0.23) * 0.9 + Math.sin(a * 29 + y * 0.6) * 0.45 + Math.sin(y * 0.9 + a * 3) * 0.7;
    for (let j = 0; j < B; j++) for (let i = 0; i <= A; i++) { const a = i / A * Math.PI * 2, k = j / (B - 1), y = j < 5 ? [22, 12, 5, 0.5, -0.4][j] + (j < 3 ? Math.sin(a * 7) * 4 + Math.sin(a * 17) * 3 : 0) : -0.6 - (k - 5 / B) * H, c = Math.cos(a), s = Math.sin(a), sq = 1 / Math.max(Math.abs(c) / 27, Math.abs(s) / 37), r = (j < 5 ? sq + [36, 24, 15, 9, 0.4][j] : sq * (1 - 0.12 * k)) + w(a, y) * (j < 4 ? 1.3 : j === 4 ? 0.1 : 1); /* Low where his coils will lie. */ const X = c * r, Z = 47 + s * r, near = sm((Math.hypot(X, Z - 6) - 32) / 20); P.push(X, y > -1.5 ? -1.5 + (y + 1.5) * near : y, Z); }
    for (let j = 0; j < B - 1; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); const m = new MeshStandardNodeMaterial({ side: TSL ? 2 : 2 }), p = T.positionGeometry, n = T.normalGeometry, w0 = T.pow(abs(n), vec3(4)), w3 = w0.div(w0.x.add(w0.y).add(w0.z).max(1e-4)), slow = mx_noise_float(p.mul(0.09)).mul(0.5).add(0.5), q = readScan('rock', p, w3, slow, 7), lum = dot(q.c, vec3(0.3, 0.59, 0.11));
    m.colorNode = mix(vec3(0.05, 0.047, 0.055), vec3(0.17, 0.15, 0.145), lum.mul(slow)).mul(smoothstep(-62, 2, p.y).mul(0.92).add(0.08)); m.roughnessNode = float(0.9); m.normalNode = transformNormalToView(normalize(n.sub(q.g.mul(1.1)))); const o = new Mesh(g, m); o.name = 'minos-pit'; o.receiveShadow = true; o.frustumCulled = false; return o;
  }

  /** "Always before him many of them stand" (5.13). Down both aisles, waiting; the storm has them when the wall goes, and at the end there are as many again. */
  private crowd(): Mesh {
    const R = rng(77), base = new LatheGeometry([[0.001, 0], [0.36, 0.02], [0.33, 0.35], [0.25, 0.85], [0.24, 1.2], [0.27, 1.4], [0.17, 1.52], [0.15, 1.6], [0.165, 1.74], [0.1, 1.86], [0.001, 1.9]].map(([x, y]) => new Vector2(x, y)), 12), g = new InstancedBufferGeometry(); g.index = base.index; for (const n of ['position', 'normal']) g.setAttribute(n, base.getAttribute(n)); const d: number[] = [], n = 150; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; d.push(s * (19.3 + R() * 2.9), 20 + R() * 58, 0.86 + R() * 0.24, R()); } g.setAttribute('dAt', new InstancedBufferAttribute(new Float32Array(d), 4)); g.instanceCount = n; g.boundingSphere = new Sphere(V(), 400);
    const m = new MeshStandardNodeMaterial(), A = attribute('dAt', 'vec4'), vP = varying(vec3(0)) as N, vN = varying(vec3(0)) as N, U = this.u; m.positionNode = Fn(() => {
      const p = attribute('position', 'vec3').mul(A.z).toVar(), a = A.w.mul(6.28), folds = sin(T.atan(p.z, p.x).mul(7).add(A.w.mul(40))).mul(0.045).mul(smoothstep(1.4, 0.2, p.y)); p.x.mulAssign(folds.mul(3).add(1)); p.z.mulAssign(folds.mul(3).add(0.72)); p.z.addAssign(smoothstep(1.1, 1.9, p.y).mul(0.2)); p.x.addAssign(sin(U.time.mul(0.8).add(a)).mul(0.05).mul(p.y)); const c = T.cos(a), s = sin(a), face = A.x.sign().mul(-1.57).add(A.w.sub(0.5)), cf = T.cos(face), sf = sin(face); void c; void s;
      // Carried off: up and away with the wind.
      const b = max(0, this.blown.sub(A.w.mul(3))), away = b.mul(b), q = vec3(p.x.mul(cf).add(p.z.mul(sf)), p.y, p.x.mul(sf).negate().add(p.z.mul(cf))), hall = vec3(A.x.add(sin(b.add(a)).mul(away)), away.mul(1.6), A.y.sub(away.mul(1.2))).add(T.mix(q, vec3(q.x, q.y.mul(0.4), q.y.add(q.z)), smoothstep(0, 1.5, b)));
      // The next ones: in single file round the lip of the pit to where he is.
      const k = fract(A.w.mul(0.97).add(U.time.mul(0.006))), an = k.mul(2.5).add(1.72), line = vec3(T.cos(an).mul(-29.5).sub(0), sin(U.time.mul(3).add(a)).abs().mul(0.05), sin(an).mul(39).add(47)), qb = vec3(p.x.mul(T.cos(an)).add(p.z.mul(sin(an))), p.y, p.x.mul(sin(an)).negate().add(p.z.mul(T.cos(an)))); vP.assign(vec3(attribute('position', 'vec3'))); vN.assign(attribute('normal', 'vec3')); return mix(mix(hall, vec3(0, -300, 0), step(6, b)), line.add(qb), this.bank);
    })(); const y = vP.y, f = mx_noise_float(vP.mul(vec3(9, 2, 9)).add(A.w.mul(30))); m.colorNode = mix(vec3(0.04, 0.038, 0.042), vec3(0.2, 0.185, 0.17), f.mul(0.5).add(0.5)).mul(smoothstep(1.55, 1.45, y).max(smoothstep(-0.1, -0.02, vP.z.negate()).mul(0).add(0.45))); m.roughnessNode = float(0.95); const o = new Mesh(g as BufferGeometry, m); o.name = 'minos-dead'; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o;
  }

  private warm = 4; private phase = ''; private downed = 0; private holeT = -1;
  update(sim: Sim, dt: number) {
    void sim; const g = this.g, u = this.u, late = g.phase === 'coils' || g.phase === 'duel' || g.phase === 'won' || g.ride?.id === 'gorge', k = 1 - Math.exp(-dt * 4); let fresh = false; u.time.value += dt; if (g.phase !== this.phase) { if (this.phase === '' || g.phase === 'court' || g.phase === 'judge' && this.phase !== 'court') { this.shown = g.hall; this.downed = late ? 9 : 0; fresh = this.phase === ''; } this.phase = g.phase; }
    // The roof lets go no faster than an eye can follow it.
    const to = g.phase === 'won' ? 0 : g.hall; this.shown += Math.max(-dt * 0.05, Math.min(1, to - this.shown)); if (to > this.shown + 0.2) this.shown = to; for (let i = 0; i < 64; i++) { const v = this.let[i >> 2], open = this.shown < i / 63 - 1e-4, c = i & 3, at = v.getComponent(c); if (!open) v.setComponent(c, 1e6); else if (at > 1e5) v.setComponent(c, fresh ? u.time.value - 60 : u.time.value); } u.hall.value = this.shown; this.downed = late ? this.downed + dt : 0; u.floor.value = late ? -this.downed : 1;
    g.rows.forEach((r, i) => { const w = this.rows[i]; w.x = r.k === 2 ? w.x + dt : Math.max(0, w.x - dt * 3); if (r.k !== 2 && w.x > 1.2) w.x = 0.9; w.z = r.k === 1 ? 1 : w.z * (1 - k); });
    const sin = g.sin; u.tomb.value.set(g.tomb.odd, sin === 'tombs' ? g.tomb.k : u.tomb.value.y * (1 - k), sin === 'tombs' && g.tomb.k > 0.9 ? 1 : 0, sin === 'tombs' ? 1 : u.tomb.value.w * (1 - k)); u.ice.value += ((sin === 'ice' ? 1 : 0) - u.ice.value) * (1 - Math.exp(-dt * 1.8)); u.mud.value = g.mud; this.marsh.visible = g.mud > 0.02 || this.warm-- > 0;
    if (g.ride?.id === 'seam' && g.ride.step >= 2) { if (this.holeT < 0) this.holeT = -0.9; this.holeT += dt; } const h = u.hole.value; h.x = Math.max(-9, Math.min(9, g.seat0.x)); h.y = Math.max(30, Math.min(62, g.seat0.z)); if (g.phase === 'court' && !g.ride) this.holeT = -1; else if (g.phase !== 'court' && g.phase !== 'wake' && g.phase !== 'sleep' && !g.ride) this.holeT = Math.max(this.holeT + dt, 6); h.w = this.holeT; { const W = seamWay(g.seat0), k = u.hole2.value; if (g.ride?.id === 'seam' && g.ride.step >= 6) this.holeT = Math.max(this.holeT, 3); k.x = W.x2; k.y = W.z2 - 1; k.w = this.holeT < 6 ? this.holeT - 1.75 : this.holeT; }
    this.blown.value = g.phase === 'won' ? 9 : late || g.ride?.id === 'weigh' ? this.blown.value + dt : 0; this.bank.value = g.phase === 'won' || g.ride?.id === 'gorge' && g.ride.step >= 8 ? 1 : 0; void sm; void vec2; void PILLARS; void rowOf;
  }
}
export const minosHall = (g: Minos): MinosPart => new Hall(g);
