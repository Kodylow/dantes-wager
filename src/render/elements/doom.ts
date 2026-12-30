import { BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, MeshStandardNodeMaterial, Mesh, MeshPhysicalNodeMaterial, Vector3, type InstancedBufferGeometry, type Material, type Object3D } from 'three/webgpu';
import { DOOM, type Doom } from '../../sim/arsenal/doom.ts';
import { clamp, fwd, rng } from '../../sim/math.ts';
import type { V3 } from '../../sim/types.ts';
import { drawn, glaze, strip } from '../fx/env.ts';
import { noiseTexture } from '../fx/noise.ts';
import { skin } from '../materials.ts';
import { tsl, type N } from '../post/nodes.ts';
import type { CastArt, Hands } from './casts.ts';
import { ramp } from './gpu.ts';
import { clock, tread } from './ground.ts';
import { overlay } from '../skins/scans.ts';
import type { Shimmer } from './haze.ts';
import { Vapour, Water } from './matter.ts';
import { MeetArt } from './meet.ts';
import type { Meet } from '../../sim/arsenal/meet.ts';
import { metresAt, sceneAt, sceneDistance } from './screen.ts';
const { attribute, cameraPosition, cameraViewMatrix, exp, float, Fn, length, max, mix, normalize, positionGeometry, positionWorld, screenUV, texture, uniform, uv, varying, vec2, vec3, vec4 } = tsl;
const noise = (p: N): N => texture(noiseTexture(), p), ease = (x: number) => 1 - (1 - clamp(x, 0, 1)) ** 3, gold = 2.39996;

// ---- the sea ----
/** The side of a breaking wave, in shares of its height: from its toe up the hollow face, round the lip, over the crest and down the long back. */
const SIDE: [number, number][] = [[0.95, 0], [0.5, 0.02], [0.14, 0.1], [-0.08, 0.28], [-0.12, 0.5], [0, 0.71], [0.24, 0.85], [0.52, 0.85], [0.74, 0.74], [0.8, 0.77], [0.66, 0.92], [0.36, 1.03], [0, 1.02], [-0.42, 0.88], [-0.95, 0.64], [-1.7, 0.38], [-2.7, 0.19], [-4, 0.08], [-5.6, 0.02]];
const LIP = 8.5 / (SIDE.length - 1);
class Sea {
  readonly mesh: Mesh; private at = uniform(new Vector3()); private from = uniform(new Vector3()); private yaw = uniform(0); private tall = uniform(0); private wide = uniform(6.4); private lost = uniform(0); private seed = uniform(0); private gone = uniform(0);
  constructor() {
    const S = SIDE.length - 1, rows = S * 5, cols = 72, p: number[] = [], s0: number[] = [], ix: number[] = [], cat = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), P = (i: number) => SIDE[clamp(i, 0, S)];
    for (let j = 0; j <= rows; j++) { const f = j / rows * S, i = Math.min(S - 1, Math.floor(f)), t = f - i, x = cat(P(i - 1)[0], P(i)[0], P(i + 1)[0], P(i + 2)[0], t), y = Math.max(0, cat(P(i - 1)[1], P(i)[1], P(i + 1)[1], P(i + 2)[1], t)); for (let k = 0; k <= cols; k++) { p.push(x, y, k / cols * 2 - 1); s0.push(j / rows, k / cols); } }
    for (let j = 0; j < rows; j++) for (let k = 0; k < cols; k++) { const a = j * (cols + 1) + k, b = a + cols + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(s0), 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new MeshPhysicalNodeMaterial(), ahead = vec3(this.yaw.sin().negate(), 0, this.yaw.cos().negate()), right = vec3(this.yaw.cos(), 0, this.yaw.sin().negate()); m.name = 'el:sea'; m.transparent = true; m.side = 2; m.depthWrite = true;
    const place = Fn(([q, h]: [N, N]): N => {
      const w = q.z, across = w.mul(this.wide), a = noise(vec2(across.mul(0.055).add(this.seed), clock.mul(0.11))), b = noise(vec2(across.mul(0.21).add(this.seed), clock.mul(0.3).add(q.y.mul(0.15)))), ends = ramp(1, 0.72, w.abs()).mul(0.72).add(0.28), H = this.tall.mul(ends).mul(a.r.sub(0.5).mul(0.7).add(1)).toVar();
      const curl = ramp(0.45, 0.8, h).mul(a.g.sub(0.45).mul(1.5)).add(1), x = q.x.mul(H).mul(q.x.greaterThan(0).select(curl, float(1))).mul(this.lost.mul(1.2).add(1)), lead = a.b.sub(0.5).mul(1.7).sub(w.mul(w).mul(1.5));
      return this.at.add(ahead.mul(x.add(lead).add(b.g.sub(0.5).mul(0.35).mul(H.min(1))))).add(right.mul(across.add(b.b.sub(0.5).mul(0.3)))).add(vec3(0, q.y.mul(H).add(b.r.sub(0.5).mul(0.34).mul(ramp(0.04, 0.4, q.y)).mul(H.min(1))).add(0.03), 0));
    });
    const vs = varying(vec3(uv(), positionGeometry.y)), P0 = positionGeometry, tallNow = varying(this.tall);
    m.positionNode = place(P0, P0.y);
    const e = 0.04, along = place(P0.add(vec3(0, 0, e)), P0.y).sub(place(P0.sub(vec3(0, 0, e)), P0.y)), n1 = tsl.normalGeometry, inPlane = normalize(ahead.mul(n1.x).add(vec3(0, n1.y, 0))), N0 = varying(normalize(inPlane.sub(normalize(along).mul(inPlane.dot(normalize(along)))))) as N;
    const it = Fn(() => {
      const s = vs.x, across = vs.y.sub(0.5).mul(2).mul(this.wide), run = s.mul(ramp(LIP, 0.75, s).mul(11).add(13)), q = vec2(across.mul(0.34), run.mul(0.16).sub(clock.mul(1.05))), a = noise(q), b = noise(vec2(across.mul(0.9).add(a.r.mul(0.5)), run.mul(0.42).sub(clock.mul(2.1)))), fine = noise(vec2(across.mul(1.9), run.mul(1.1).sub(clock.mul(3.1))));
      return vec4(a.r.add(b.g.mul(0.6)).sub(0.8), a.b.add(b.b.mul(0.6)).sub(0.8), fine.r.mul(0.5).add(b.r.mul(0.5)), a.g);
    })().toVar();
    const world = normalize(normalize(N0).add(right.mul(it.x.mul(0.8))).add(vec3(0, 1, 0).mul(it.y.mul(0.7)))), eye = normalize(cameraPosition.sub(positionWorld)), nrm = world.mul(world.dot(eye).sign()).toVar(), v = cameraViewMatrix.mul(vec4(nrm, 0)).xyz;
    const all = Fn(() => {
      const s = vs.x, h = vs.z, here = positionWorld.distance(cameraPosition).toVar(), bent = screenUV.add(v.xy.mul(vec2(0.09, -0.09)).div(here.mul(0.14).add(0.6))).clamp(0.002, 0.998).toVar(), far = metresAt(bent).sub(here).toVar(), to = far.greaterThan(0).select(bent, screenUV).toVar();
      // How much water the eye looks through: a great deal at the foot, a hand's breadth at the lip, where the light comes in.
      const thick = mix(float(2.6), float(0.22), ramp(0.1, 0.95, h)).mul(tallNow.mul(0.4)).mul(ramp(LIP + 0.03, LIP + 0.16, s).mul(-0.6).add(1)).min(metresAt(to).sub(here).max(0).add(0.1)).toVar(), bed = sceneAt(to).mul(exp(vec3(1.5, 0.5, 0.42).mul(thick).negate()));
      const lip = ramp(LIP - 0.13, LIP - 0.01, s).mul(ramp(LIP + 0.32, LIP + 0.04, s)), toe = ramp(0.13, 0, s), back = ramp(LIP + 0.05, LIP + 0.25, s), churn = lip.mul(1.1).max(toe.mul(1.1)).max(back.mul(0.5)).max(0.24).add(this.lost.mul(0.75)).min(1.15).toVar();
      const lacy = noise(vec2(vs.y.sub(0.5).mul(2).mul(this.wide).mul(0.62), vs.x.mul(9).sub(clock.mul(1.7)))).b, lace = it.z.mul(0.75).add(it.w.mul(0.45)), foam = ramp(float(0.98).sub(churn.mul(0.62)), float(1.22).sub(churn.mul(0.5)), lace.mul(0.75).add(lacy.mul(0.4))).toVar();
      const glow = vec3(0.012, 0.1, 0.105).mul(ramp(0.3, 1, h)).mul(lip.max(ramp(0.35, 0.9, h).mul(0.4))).mul(1.5); return vec4(bed.add(vec3(0.003, 0.022, 0.03).mul(thick.min(2))).add(glow), foam);
    })().toVar();
    m.colorNode = vec4(mix(vec3(0.004, 0.03, 0.038), vec3(0.17, 0.24, 0.27).mul(it.z.mul(1.3).add(0.25)), all.w), 1); m.emissiveNode = all.xyz.mul(all.w.oneMinus()).add(vec3(0.02, 0.03, 0.035).mul(all.w)); m.normalNode = normalize(v); m.roughnessNode = mix(float(0.2), float(0.85), all.w); m.metalnessNode = float(0); m.ior = 1.34; m.envMapIntensity = 1.1;
    m.opacityNode = /* It rises in front of him, never over him. */ ramp(1, 3.4, positionWorld.sub(this.from).dot(ahead)).mul(ramp(1, 0.86, vs.x.add(it.z.mul(0.12))).mul(ramp(0, 0.05, vs.y)).mul(ramp(1, 0.95, vs.y)).mul(ramp(0, 0.35, float(1).sub(this.gone).mul(1.35).sub(it.z.mul(0.5))))); m.alphaTest = 0.02;
    this.mesh = new Mesh(g, m); this.mesh.name = m.name; this.mesh.frustumCulled = false; this.mesh.renderOrder = 15; this.mesh.visible = false;
  }
  set(p: V3 | null, yaw = 0, tall = 0, wide = 6.4, lost = 0, seed = 0, from: V3 | null = null) { this.mesh.visible = !!p; if (!p) return; if (from) this.from.value.set(from.x, from.y, from.z); this.at.value.set(p.x, p.y, p.z); this.yaw.value = yaw; this.tall.value = tall; this.wide.value = wide; this.lost.value = Math.min(1, lost * 2); this.gone.value = Math.max(0, lost * 1.4 - 0.4); this.seed.value = seed; }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as Material).dispose(); }
}

// ---- the hurricane ----
const LANES = 260;
/** A shell of driven air that bends what is behind it, brown with what it has torn off the floor, and long threads of dust drawn out after it. */
class Storm {
  readonly shell: Mesh; readonly lanes: Mesh; private at = uniform(new Vector3()); private yaw = uniform(0); private r = uniform(0); private k = uniform(0); private t = uniform(0);
  constructor() {
    const g = strip(64, 14), m = glaze(), W = DOOM.wind, a = positionGeometry.x.mul(2).mul(W.arc).add(this.yaw), h = positionGeometry.y.add(0.5), lean = h.mul(h), wob = noise(vec2(a.mul(0.8), clock.mul(0.35).add(h.mul(0.2)))).r.sub(0.5), R = this.r.mul(float(1).sub(lean.mul(0.24))).add(wob.mul(1.8).mul(ramp(1, 6, this.r))), tall = this.r.mul(0.2).add(1.9).mul(wob.mul(0.6).add(1));
    m.positionNode = this.at.add(vec3(a.sin().negate().mul(R), h.mul(tall).add(0.02), a.cos().negate().mul(R))); m.name = 'el:storm';
    m.colorNode = Fn(() => {
      const u = uv(), arc = u.x.mul(this.r).mul(W.arc * 2), p = vec2(arc.mul(0.07), u.y.mul(0.32).sub(clock.mul(0.9))), n = noise(p), b = noise(vec2(arc.mul(0.2), u.y.mul(0.75).sub(clock.mul(1.7)))), ends = ramp(0, 0.14, u.x).mul(ramp(1, 0.86, u.x)), top = ramp(1, 0.55, u.y.add(n.r.sub(0.5).mul(0.5))), here = positionWorld.distance(cameraPosition).toVar(), soft = ramp(0, 0.7, sceneDistance(cameraPosition).sub(here)), k = ends.mul(top).mul(this.k).mul(soft).mul(ramp(0.4, 2, here)).toVar();
      const bent = screenUV.add(vec2(n.g.add(b.r.mul(0.5)).sub(0.75), n.b.add(b.g.mul(0.5)).sub(0.75)).mul(0.035).mul(k)).clamp(0.002, 0.998), behind = sceneAt(bent), dust = ramp(0.35, 0.95, n.r.mul(0.7).add(b.b.mul(0.5)).add(ramp(0.7, 0, u.y).mul(0.6))).mul(k).mul(0.93), rim = ramp(0.1, 0, u.y.oneMinus().sub(n.r.mul(0.35)).abs()).mul(0.07);
      return vec4(mix(behind.mul(0.97), mix(vec3(0.05, 0.043, 0.04), vec3(0.3, 0.26, 0.23), n.g.mul(b.b).mul(1.6).min(1)), dust).add(vec3(0.5, 0.6, 0.75).mul(rim)).mul(ramp(0, 0.06, k)), ramp(0, 0.06, k));
    })();
    this.shell = drawn(g, m, 18); this.shell.name = m.name;
    const L = strip(10, 1) as InstancedBufferGeometry, rnd = rng(515); L.instanceCount = LANES; L.setAttribute('lSeed', new InstancedBufferAttribute(Float32Array.from({ length: LANES * 4 }, rnd), 4)); const s = attribute('lSeed', 'vec4') as N, M = glaze(), v = positionGeometry.x.add(0.5);
    const path = (q: N): N => { const long = s.z.mul(4).add(2), d = this.r.mul(s.x.mul(0.62).add(0.42)).sub(q.oneMinus().mul(long)).max(0.3), turn = s.y.sub(0.5).mul(W.arc * 1.9).add(this.yaw).add(d.mul(0.3).add(s.w.mul(40)).sin().mul(0.03)); return this.at.add(vec3(turn.sin().negate().mul(d), s.w.pow(1.6).mul(this.r.mul(0.16).add(1.5)).add(0.08).add(d.mul(0.5).add(s.z.mul(30)).sin().mul(0.12)), turn.cos().negate().mul(d))); };
    M.positionNode = Fn(() => { const p = path(v).toVar(), way = path(v.add(0.05)).sub(p), side = normalize(way.cross(cameraPosition.sub(p)).add(vec3(0.0001))); return p.add(side.mul(positionGeometry.y).mul(s.x.pow(3).mul(0.09).add(0.012)).mul(v.mul(v.oneMinus()).mul(4).max(0.05))); })();
    M.colorNode = Fn(() => { const k = this.k.mul(ramp(0, 0.5, uv().x)).mul(ramp(1, 0.75, uv().x)).mul(ramp(1, 0.1, uv().y.sub(0.5).abs().mul(2))).mul(ramp(0.5, 1.8, positionWorld.distance(cameraPosition))).mul(ramp(2, 5, positionWorld.sub(this.at).length())).mul(0.3).toVar(); return vec4(vec3(0.34, 0.31, 0.29).mul(k), k.mul(0.6)); })(); M.name = 'el:storm-lanes';
    this.lanes = drawn(L, M, 19); this.lanes.name = M.name; this.set(null); void this.t;
  }
  set(p: V3 | null, yaw = 0, r = 0, k = 0) { this.shell.visible = this.lanes.visible = !!p && k > 0.01; if (!p) return; this.at.value.set(p.x, p.y, p.z); this.yaw.value = yaw; this.r.value = r; this.k.value = k; }
  dispose() { for (const m of [this.shell, this.lanes]) { m.geometry.dispose(); (m.material as Material).dispose(); } }
}

// ---- the ruin ----
interface Slab { x: number; z: number; d: number; late: number; up: number; lean: Vector3; spin: number; from: number; to: number; rest: number; /** Is there floor here to be torn up? */ floor: boolean }
/** The floor itself, broken along its own cracks: every piece is cut to fit its neighbours, so that at rest it is a floor again. */
class Ruin {
  readonly mesh: Mesh; readonly pit: Mesh; private slabs: Slab[] = []; private p0!: Float32Array; private n0!: Float32Array; private at = uniform(new Vector3()); private open = uniform(0); private r = uniform(0); private hot = uniform(1);
  constructor(first: Material) {
    const R = DOOM.earth.r, r = rng(2077), gap = 1.75, seeds: [number, number][] = [], pos: number[] = [], nor: number[] = [];
    for (let i = -7; i <= 7; i++) for (let k = -7; k <= 7; k++) { const x = (i + (k & 1) * 0.5) * gap + (r() - 0.5) * 1.15, z = k * gap * 0.87 + (r() - 0.5) * 1.15; seeds.push([x, z]); }
    for (const [x, z] of seeds) {
      const d = Math.hypot(x, z); if (d > R - 0.2) continue; let poly: [number, number][] = [[-3, -3], [3, -3], [3, 3], [-3, 3]];
      for (const [a, b] of seeds) { const nx = a - x, nz = b - z, l = Math.hypot(nx, nz); if (!l || l > 5) continue; const c = l / 2 - 0.012, out: [number, number][] = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], u = (p[0] * nx + p[1] * nz) / l - c, w = (q[0] * nx + q[1] * nz) / l - c; if (u <= 0) out.push(p); if (u * w < 0) { const t = u / (u - w); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } poly = out; }
      if (poly.length < 3) continue; const from = pos.length / 3, deep = 0.45 + r() * 0.9, tri = (A: number[], B: number[], C: number[]) => { const u = B.map((q, i) => q - A[i]), w = C.map((q, i) => q - A[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; for (const q of [A, B, C]) { pos.push(...q); nor.push(n[0] / l, n[1] / l, n[2] / l); } };
      // Its top is the floor; below, it is torn off in ledges to a ragged keel.
      const ring = (k: number, y: number, rough: number) => poly.map(([a, b], i) => { const j = Math.sin(i * 7.1 + x * 3 + z * 5 + y * 9) * rough; return [a * (k + j), y + j * 0.5, b * (k + j)]; }), rings = [ring(1, 0, 0), ring(0.99, -0.12, 0.02), ring(0.8, -deep * 0.5, 0.13), ring(0.42, -deep, 0.16)];
      for (let i = 1; i + 1 < poly.length; i++) tri(rings[0][0], rings[0][i + 1], rings[0][i]); for (let j = 0; j < 3; j++) for (let i = 0; i < poly.length; i++) { const k = (i + 1) % poly.length, a = rings[j], b = rings[j + 1]; tri(a[i], a[k], b[i]); tri(a[k], b[k], b[i]); } for (let i = 1; i + 1 < poly.length; i++) tri(rings[3][0], rings[3][i], rings[3][i + 1]);
      this.slabs.push({ x, z, d, late: d * 0.035 + r() * 0.05, up: (1.15 - 0.55 * d / R) * (0.75 + r() * 0.5), lean: new Vector3(r() - 0.5, 0, r() - 0.5).multiplyScalar(0.9), spin: (r() - 0.5) * 0.7, from, to: pos.length / 3, rest: (r() - 0.35) * 0.3, floor: true });
    }
    this.p0 = new Float32Array(pos); this.n0 = new Float32Array(nor); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(this.p0.slice(), 3)); g.setAttribute('normal', new BufferAttribute(this.n0.slice(), 3)); this.mesh = new Mesh(g, first); this.mesh.name = 'el:ruin'; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    // Where the floor was: a hole that goes down to fire.
    const q = strip(1, 1), m = glaze(); m.name = 'el:pit'; m.positionNode = this.at.add(vec3(positionGeometry.x.mul(R * 2.3), 0.035, positionGeometry.y.mul(R * 2.3)));
    m.colorNode = Fn(() => {
      const o = positionWorld.xz.sub(this.at.xz).toVar(), eye = positionWorld.sub(cameraPosition).toVar(), slope = eye.xz.div(eye.y.min(-0.4)).mul(-1).toVar(), edge = noise(positionWorld.xz.mul(0.13)).r.sub(0.5).mul(2.4).add(noise(positionWorld.xz.mul(0.5)).g.sub(0.5).mul(0.7)), d = length(o), inside = ramp(this.r.add(0.15), this.r.sub(0.35), d.add(edge)).mul(this.open).toVar();
      const layer = (deep: number, size: number): N => noise(positionWorld.xz.add(slope.mul(deep)).mul(size).add(deep)), a = layer(0.35, 0.4), b = layer(1, 0.27), c = layer(2.2, 0.16), rock = a.r.mul(0.6).add(b.g.mul(0.4)), vein = ramp(0.085, 0.0, b.b.sub(0.5).abs()).mul(ramp(0.3, 0.75, c.r)), heat = ramp(0.42, 0.85, c.g.mul(0.7).add(c.r.mul(0.4))).mul(ramp(0.72, 0.35, rock)), k = ramp(this.r, this.r.mul(0.2), d).mul(this.hot);
      const col = vec3(0.012, 0.009, 0.008).add(vec3(0.09, 0.07, 0.06).mul(rock.mul(rock)).mul(0.7)).add(vec3(3.4, 0.62, 0.07).mul(vein.mul(0.9).add(heat.mul(heat).mul(0.8))).mul(k)); return vec4(col.mul(inside), inside.mul(0.98));
    })(); this.pit = drawn(q, m, 3); this.pit.name = m.name; this.set(null, 0, 0, 0);
  }
  /** Asked once, as it breaks: past a brink, or where a wall stands, no floor is torn up. */
  lay(d: V3, floor: (x: number, z: number, y: number) => number | null) { const on = (x: number, z: number) => { const y = floor(d.x + x, d.z + z, d.y); return y !== null && Math.abs(y - d.y) < 0.35; }; for (const s of this.slabs) s.floor = [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([a, b]) => on(s.x + a!, s.z + b!)); }
  /** `t`: since it began. `left`: since it ended. */
  set(d: V3 | null, yaw: number, t: number, left: number, stuff?: Material) {
    this.mesh.visible = this.pit.visible = !!d; if (!d) return; if (stuff && this.mesh.material !== stuff) this.mesh.material = stuff; const E = DOOM.earth, down = E.falls + E.lands, cool = ease((left - 1.5) / 1.5);
    this.at.value.set(d.x, d.y, d.z); this.r.value = Math.min(E.r, 1 + t * 26); this.open.value = 1 - cool; this.hot.value = clamp(t * 4, 0, 1) * (1 - ease((left - 0.2) / 1.6)); void yaw;
    const p = (this.mesh.geometry.getAttribute('position') as BufferAttribute), n = (this.mesh.geometry.getAttribute('normal') as BufferAttribute), P = p.array as Float32Array, Q = n.array as Float32Array;
    // It breaks under them, not under him, nor between him and the eye behind him.
    const T = tread.value, back = fwd(yaw); for (const s of this.slabs) {
      const hx = d.x + s.x - T.x, hz = d.z + s.z - T.z, on = hx * back.x + hz * back.z, away = clamp((Math.hypot(hx, hz) - 1.6) / 3.6, 0, 1) * clamp((on + 2.5) / 3.5, 0, 1), calm = 0.06 + 0.94 * away * away * (3 - 2 * away);
      // One throw, as the men on it are thrown: up and over and down under its own weight, turning at one rate all the way. Then a hop, and it settles; long after, it sinks, a little at a time.
      const u = clamp((t - s.late) / (down - s.late), 0, 1), since = Math.max(0, t - down), hop = clamp(since / 0.26, 0, 1), still = ease(since / 0.5), sink = ease((since - 5 - (s.late * 37 % 1) * 2) / 3) * 1.6, high = (E.up - 0.55) * s.up * calm;
      const y = 0.03 + high * 4 * u * (1 - u) + 4 * hop * (1 - hop) * 0.12 * high / 2 + still * (s.rest * 0.18) - sink, k = (0.62 * u - 0.42 * still) * calm, a = s.lean.x * k, c = s.lean.z * k, w = s.spin * k, out = 1 + 0.02 * u;
      const sa = Math.sin(a), ca = Math.cos(a), sc = Math.sin(c), cc = Math.cos(c), sw = Math.sin(w), cw = Math.cos(w), turn = (A: Float32Array, B: Float32Array, i: number, ox: number, oy: number, oz: number) => { const x = A[i], y0 = A[i + 1], z = A[i + 2], y1 = y0 * ca - z * sa, z1 = y0 * sa + z * ca, x2 = x * cc - y1 * sc, y2 = x * sc + y1 * cc; B[i] = x2 * cw + z1 * sw + ox; B[i + 1] = y2 + oy; B[i + 2] = z1 * cw - x2 * sw + oz; };
      const lost = u <= 0 || !s.floor || sink >= 1.6; for (let i = s.from * 3; i < s.to * 3; i += 3) if (lost) { P[i] = d.x; P[i + 1] = d.y - 3; P[i + 2] = d.z; } else { turn(this.p0, P, i, d.x + s.x * out, d.y + y, d.z + s.z * out); turn(this.n0, Q, i, 0, 0, 0); }
    }
    p.needsUpdate = n.needsUpdate = true;
  }
  /** Every piece, for dust that falls off it. */
  each(fn: (x: number, z: number, i: number) => void) { this.slabs.forEach((s, i) => { if (s.floor) fn(s.x, s.z, i); }); }
  dispose() { this.mesh.geometry.dispose(); this.pit.geometry.dispose(); (this.pit.material as Material).dispose(); }
}

/** The five great answers, as large as the rules say they are: each is drawn from its own true edge, tick by tick. */
export class DoomArt {
  readonly objects: Object3D[]; private art: CastArt; private sea = new Sea(); private storm = new Storm(); private ruin: Ruin; private smoke = new Vapour(200); private meets: MeetArt; private spray = new Water(420); private root = new Group(); private done = new Map<string, true>(); /** Broken ground stays when the rules have done with it. */ private broke: { at: V3; yaw: number; t: number; left: number; stuff: Material } | null = null; private bends: Shimmer[] = []; private beat = 0; private r = rng(606);
  /** What the floor is made of there, so that what is torn up is the floor. */ private stuff: (p: V3) => string;
  constructor(art: CastArt, stuff: (p: V3) => string, here: V3) { this.art = art; this.stuff = stuff; this.meets = new MeetArt(art, this.smoke); this.ruin = new Ruin(/* ready for the floor he begins on */ this.floor(stuff(here))); this.root.add(this.sea.mesh, this.storm.shell, this.storm.lanes, this.ruin.mesh, this.ruin.pit, this.smoke.mesh, this.spray.mesh, this.spray.small, ...this.meets.objects); this.objects = [this.root]; }
  private once(d: Doom, what: string) { const k = `${d.id}${what}`; if (this.done.has(k)) return false; if (this.done.size > 60) this.done.clear(); this.done.set(k, true); return true; }
  draw(live: readonly Doom[], met: readonly Meet[], H: Hands, dt: number, wind: V3) {
    this.smoke.begin(); this.spray.begin(); this.bends = []; this.beat = Math.max(0, this.beat - dt); const go = this.beat <= 0 && dt > 0; if (go) this.beat = 0.033; let sea = false, storm = false, ruin = false;
    for (const d of live) { const f = fwd(d.yaw); if (d.kind === 'water') { sea = true; this.water(d, f, H, go); } else if (d.kind === 'wind') { storm = true; this.wind(d, f, H, go); } else if (d.kind === 'earth') { ruin = true; this.earth(d, H, go); } else if (d.kind === 'fire') this.fire(d, f, H, go); else this.ice(d, f, H, go); }
    this.meets.draw(met, H, this.bends, dt, go); if (!sea) this.sea.set(null); if (!storm) this.storm.set(null); if (!ruin) { const b = this.broke; if (b) { b.t += dt; b.left += dt; if (b.left > 11) this.broke = null; } if (this.broke) this.ruin.set(b!.at, b!.yaw, b!.t, b!.left, b!.stuff); else this.ruin.set(null, 0, 0, 0); } this.smoke.end(dt, wind); this.spray.end(dt, H);
  }
  shimmer() { return this.bends; }
  private floors = new Map<string, Material>();
  /** Bare rock, scanned, has long beds in it which look like planks when it is laid flat; what is torn up is dry broken boulder instead. */
  private floor(name: string) { if (name !== 'rock' && name !== 'masonry' && name !== 'earth') return skin(name); let m = this.floors.get('rock'); if (!m) { const q = new MeshStandardNodeMaterial({ color: 0x4a4340, roughness: 0.85 }); q.name = 'el:torn'; this.floors.set('rock', m = overlay(q, 'earth', { size: 1.9, deep: 1.2 })); } return m; }
  private water(d: Doom, f: { x: number; z: number }, H: Hands, go: boolean) {
    const W = DOOM.water, up = ease(d.t / 0.45), lost = d.over ? d.left / 1.7 : 0, tall = 3.5 * up * (1 - ease(lost * 1.5) * 0.93), at = { x: d.at.x + f.x * lost * 3, y: d.at.y, z: d.at.z + f.z * lost * 3 }; this.sea.set(lost < 1 ? at : null, d.yaw, tall, W.half + 0.5, lost, d.id * 0.37, d.from); if (!go || lost >= 1) return;
    const side = (o: number, on: number, y: number): V3 => ({ x: at.x + f.z * o + f.x * on, y: at.y + y, z: at.z - f.x * o + f.z * on }), n = d.over ? 4 : 9, sp = d.over ? 3 : W.speed;
    for (let i = 0; i < n; i++) { const o = (this.r() * 2 - 1) * W.half, h = tall * (1 - (o / W.half) ** 2 * 0.4); this.spray.fling(side(o, tall * 0.75, h * 0.85), 4, 0.13, 2.6, d.at.y, { x: f.x * sp * 0.95, y: 0.8, z: f.z * sp * 0.95 }); }
    for (let i = 0; i < 2; i++) { const o = (this.r() * 2 - 1) * W.half; this.smoke.puff(side(o, tall * 0.85, 0.15), 1, 1.1, 1, 0.26, 1.1, 0.8, { x: f.x * sp * 0.8, y: 1.2, z: f.z * sp * 0.8 }); this.smoke.puff(side(o * 0.9, 0.1, tall * 1.02), 1, 0.9, 0.6, 0.15, 1.1, 0.8, { x: f.x * sp * 0.45, y: 1.4, z: f.z * sp * 0.45 }); }
    for (let i = 0; i < 4; i++) { const p = side((i / 3 * 2 - 1) * W.half * 0.8, -0.5, 0); H.stamp({ x: p.x, z: p.z, r: 2, wet: 0.8, press: 0.8, ripple: -0.25, heat: -0.6 }); } this.bends.push({ p: new Vector3(at.x, at.y + 1.4, at.z), size: 2.4, power: 0.5 * (1 - lost), lift: 0.8 });
    if (d.over && this.once(d, 'break')) for (let i = 0; i < 12; i++) { const p = side((i / 11 * 2 - 1) * W.half, 1.4, 1); this.spray.fling(p, 14, 0.2, 5.5, d.at.y, { x: f.x * 5, y: 4.5, z: f.z * 5 }); this.smoke.puff(p, 2, 1.1, 2.5, 0.5, 1.3, 1.5, { x: f.x * 4, y: 2.6, z: f.z * 4 }); }
  }
  private fire(d: Doom, f: { x: number; z: number }, H: Hands, go: boolean) {
    const F = DOOM.fire, k = Math.min(1, d.t / 0.14) * (d.over ? 1 - ease(d.left / 1.1) : 1); if (k <= 0.02) return;
    // Low tongues that lick ahead, the wall itself, and what still burns behind it.
    const rows = [{ on: 1, n: 20, size: 0.8, wob: 0.6 }, { on: 0.2, n: 26, size: 2.3, wob: 0.5 }, { on: -0.4, n: 22, size: 3.3, wob: 0.4 }, { on: -1.3, n: 18, size: 2.3, wob: 0.8 }, { on: -2.9, n: 14, size: 0.95, wob: 1.3 }];
    for (const [j, w] of rows.entries()) for (let i = 0; i < w.n; i++) { const a = i * gold + j * 1.3 + d.id, u = (i + 0.5) / w.n * 2 - 1, o = u * F.half + Math.sin(a * 5) * 0.25, on = w.on + Math.sin(a * 3 + d.t * 6) * w.wob - u * u * 1.1; if (d.r + on < 0.4) continue; const e = 1 - Math.abs(u) ** 5 * 0.45; H.flame({ x: d.at.x + f.z * o + f.x * on, y: d.at.y - w.size * 0.42 * k, high: true, z: d.at.z - f.x * o + f.z * on, size: w.size * e * k * (0.72 + 0.5 * (i * 0.618 % 1)), power: 1, seed: 1 + i * 0.137 + j * 0.31 }); }
    for (const o of [-3.6, 0, 3.6]) { const p = { x: d.at.x + f.z * o - f.x * 0.4, y: d.at.y + 1.7, z: d.at.z - f.x * o - f.z * 0.4 }; H.lamp(p, 0xff7a2c, 150 * k, 26); } if (!go) return;
    for (let i = 0; i < 3; i++) { const o = (this.r() * 2 - 1) * F.half; this.smoke.puff({ x: d.at.x + f.z * o - f.x * 1.3, y: d.at.y + 3.2 + this.r(), z: d.at.z - f.x * o - f.z * 1.3 }, 1, 1.1, 0.8, 0.42 * k, 0.13, 1.9, { x: f.x * 5, y: 3.4, z: f.z * 5 }); }
    for (const o of [-3.7, 0, 3.7]) H.stamp({ x: d.at.x + f.z * o, z: d.at.z - f.x * o, r: 2.1, heat: 0.7 * k, mark: 0.4, press: 0.9 });
  }
  private wind(d: Doom, f: { x: number; z: number }, H: Hands, go: boolean) {
    const W = DOOM.wind, live = d.r < W.len - 0.1, k = live ? 1 : Math.max(0, 1 - (d.t - (W.len - 2) / W.speed) / 0.75), r = d.r + (live ? 0 : (1 - k) * 3); this.storm.set(d.from, d.yaw, r, k);
    for (let i = -2; i <= 2; i++) { const a = d.yaw + i * 0.38, q = fwd(a); if (k > 0) this.bends.push({ p: new Vector3(d.from.x + q.x * r * 0.85, d.from.y + 1.3, d.from.z + q.z * r * 0.85), size: 1.2 + r * 0.17, power: 0.8 * k, lift: 0.9 }); } if (!go || k <= 0) return; void f;
    for (let i = 0; i < 7; i++) { const a = d.yaw + (this.r() * 2 - 1) * W.arc, q = fwd(a), e = r * (0.75 + this.r() * 0.2), p = { x: d.from.x + q.x * e, y: H.floor(d.from.x + q.x * e, d.from.z + q.z * e, d.from.y) + 0.15, z: d.from.z + q.z * e }; this.smoke.puff(p, 1, 0.6 + r * 0.045, 1, 0.5 * k, 0.24, 1.5, { x: q.x * 15, y: 2.2, z: q.z * 15 }); if (i < 4 && live) this.art.rocks.fling(p, 2, 0.2, 2, p.y, 0.4, { x: q.x * 17, y: 3 + this.r() * 3, z: q.z * 17 }); if (i < 3) H.stamp({ x: p.x, z: p.z, r: 1.6, long: 2, yaw: a, press: 0.85, ripple: -0.3 }); }
  }
  private earth(d: Doom, H: Hands, go: boolean) {
    const E = DOOM.earth, at = { x: d.at.x, y: H.floor(d.at.x, d.at.z, d.at.y), z: d.at.z }, t = d.over ? E.secs + d.left : d.t, left = d.over ? d.left : 0, stuff = this.floor(this.stuff(at)); if (this.once(d, 'lay')) this.ruin.lay(at, (x, z, y) => H.under(x, z, y)); this.broke = { at, yaw: d.yaw, t, left, stuff }; this.ruin.set(at, d.yaw, t, left, stuff);
    const hot = Math.min(1, d.t * 4) * (d.over ? Math.max(0, 1 - d.left) : 1); if (hot > 0) { for (const a of [0, 2.1, 4.2]) H.lamp({ x: at.x + Math.cos(a) * 3.6, y: at.y + 0.35, z: at.z + Math.sin(a) * 3.6 }, 0xff5a1c, 46 * hot, 12); }
    if (this.once(d, 'up')) this.ruin.each((x, z, i) => { const p = { x: at.x + x, y: at.y + 0.1, z: at.z + z }; this.art.rocks.fling(p, 2, 0.24, 5, at.y, 0.6, { x: 0, y: 4, z: 0 }); if (i % 2) this.smoke.puff(p, 1, 0.9, 1.4, 0.5, 0.3, 1.3, { x: 0, y: 2.4, z: 0 }); });
    if (d.t >= E.falls + E.lands && this.once(d, 'down')) { this.ruin.each((x, z, i) => { const l = Math.hypot(x, z) || 1, p = { x: at.x + x, y: at.y + 0.15, z: at.z + z }; this.art.rocks.fling(p, 2, 0.26, 5, at.y, 0.5, { x: x / l * 4, y: 3.5, z: z / l * 4 }); if (i % 2) this.smoke.puff(p, 1, 1.3, 1.5, 0.62, 0.34, 2.1, { x: x / l * 6, y: 1.7, z: z / l * 6 }); }); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; this.smoke.puff({ x: at.x + Math.cos(a) * E.r * 0.9, y: at.y + 0.2, z: at.z + Math.sin(a) * E.r * 0.9 }, 1, 1.2, 0.6, 0.6, 0.32, 1.9, { x: Math.cos(a) * 11, y: 0.9, z: Math.sin(a) * 11 }); } H.stamp({ x: at.x, z: at.z, r: E.r, press: 1, mark: 0.7, ripple: -0.5 }); this.bends.push({ p: new Vector3(at.x, at.y + 0.6, at.z), size: 3, power: 3, lift: 0.5 }); }
    if (go && d.t < E.falls && d.t > 0.15) for (let i = 0; i < 3; i++) { const a = this.r() * 6.283, l = Math.sqrt(this.r()) * E.r * 0.9; this.art.rocks.fling({ x: at.x + Math.cos(a) * l, y: at.y + 1.4 + this.r(), z: at.z + Math.sin(a) * l }, 1, 0.12, 0.3, at.y, 0.3); }
  }
  private ice(d: Doom, f: { x: number; z: number }, H: Hands, go: boolean) {
    const I = DOOM.ice, p = d.at, flying = d.phase === 1;
    if (d.phase < 2 && !d.over) { // Splinters grown out of him on every side.
      const u = ease(d.t / I.lift), spin = flying ? d.t * 11 : 0; for (let i = 0; i < 34; i++) { const y = 1 - 2 * (i + 0.5) / 34, a = i * gold + d.id + spin, late = clamp(u * 1.6 - (i * 0.618 % 1) * 0.6, 0, 1), long = (1.05 + (i * 0.382 % 1) * 1.25) * late, tip = Math.acos(clamp(y, -1, 1)); if (long > 0.03) this.art.ice.put(p.x, p.y + 0.95 + y * 0.35, p.z, 0.62 * late, long * 1.25, 0.62 * late, a, tip); }
      H.lamp({ x: p.x, y: p.y + 1, z: p.z }, 0x8fd0ff, 40 * u, 12); if (go) { this.smoke.puff({ x: p.x, y: p.y + 0.6, z: p.z }, flying ? 3 : 1, 0.8, 0.8, 0.4, 1.1, 1.1, { x: 0, y: flying ? 0.3 : -1.2, z: 0 }); if (flying) { this.art.ice.fling({ x: p.x, y: p.y + 0.8, z: p.z }, 3, 0.2, 2.5, H.floor(p.x, p.z, p.y), 0.6, { x: f.x * 10, y: 1, z: f.z * 10 }); H.stamp({ x: p.x, z: p.z, r: 1.7, frost: 0.9, press: 0.6 }); } } return;
    }
    const y = H.floor(p.x, p.z, p.y); if (this.once(d, 'burst')) { this.art.ice.fling({ x: p.x, y: y + 1, z: p.z }, 70, 0.5, 11, y, 0.8, { x: f.x * 4, y: 3, z: f.z * 4 }); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; this.smoke.puff({ x: p.x, y: y + 0.5, z: p.z }, 1, 1.1, 1.5, 0.6, 1.15, 1.7, { x: Math.cos(a) * 12, y: 1.6, z: Math.sin(a) * 12 }); } H.stamp({ x: p.x, z: p.z, r: I.burst + 1, frost: 1.2, press: 0.9, ripple: -0.5 }); H.stamp({ x: p.x, z: p.z, r: 2.4, mark: 0.7 }); }
    // It takes the floor as it goes: a crown of ice, tallest in the middle, all leaning out.
    const melt = 1 - ease((d.left - 1.7) / 0.8); for (let i = 0; i < 54; i++) { const u = Math.sqrt((i + 0.5) / 54), a = i * gold + d.id, l = u * I.burst, k = ease((d.left - u * 0.16) / 0.14) * melt; if (k <= 0.02) continue; const h = (3.4 - 2.1 * u) * (0.6 + (i * 0.618 % 1) * 0.8) * k; this.art.ice.put(p.x + Math.cos(a) * l, y - 0.1, p.z + Math.sin(a) * l, 0.5 * (0.6 + h * 0.3), h, 0.5 * (0.6 + h * 0.3), 1.5708 - a, 0.2 + u * 0.55); }
    H.lamp({ x: p.x, y: y + 1.4, z: p.z }, 0x8fd0ff, 90 * Math.max(0, 1 - d.left * 1.3), 16);
  }
  dispose() { this.sea.dispose(); this.storm.dispose(); this.ruin.dispose(); this.smoke.dispose(); this.spray.dispose(); this.meets.dispose(); }
}
void max;
