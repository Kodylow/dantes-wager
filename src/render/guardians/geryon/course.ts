import { AdditiveBlending, BoxGeometry, BufferGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, PointLight, Quaternion, Vector3 } from 'three/webgpu';
import { attribute, color, float, instancedDynamicBufferAttribute, mix, normalView, positionGeometry, positionView, positionWorld, smoothstep, time, uv, vec2, vec3 } from 'three/tsl';
import { G, WAY, type Geryon, type Limb, type Obstacle, type Way } from '../../../sim/guardians/geryon.ts';
import { clamp, fwd, rng } from '../../../sim/math.ts';
import { noise3 } from '../sculpt.ts';
import { mx_noise_float, mx_noise_vec3 } from '../../noise.ts';

const M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), S = new Vector3();
/** Everything he brings to the shaft: stone, water, fire, the dust that tells you how fast you fall, and the shadow of his tail. */
export class Course {
  root = new Group(); private g: Geryon; private fire: InstancedMesh; private water: InstancedMesh; private fireK: Pair; private waterK: Pair; private stones: InstancedMesh; private motes: InstancedMesh; private seeds: Vector3[] = []; private glow: PointLight; private mist: Group; private hand: Mesh; tris = 0;
  constructor(g: Geryon) {
    this.g = g; const mat = stone(); for (const b of this.rocks()) { const rock = new Mesh(b, mat); rock.receiveShadow = true; rock.castShadow = b.userData.near; this.root.add(rock); this.tris += b.index!.count / 3; }
    const cyl = new CylinderGeometry(1, 1, 1, 28, 18, true), pool = (m: MeshBasicNodeMaterial, n: number) => { const i = new InstancedMesh(cyl, m, n); i.frustumCulled = false; i.instanceMatrix.setUsage(DynamicDrawUsage); this.root.add(i); return i; };
    this.fireK = pair(); this.waterK = pair();
    this.fire = pool(flame(this.fireK), 12); this.water = pool(fall(this.waterK), 12);
    this.stones = new InstancedMesh(boulder(), mat, 14); this.stones.frustumCulled = false; this.stones.castShadow = true; this.root.add(this.stones);
    const r = rng(5), dust = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }), far = positionView.z.negate(); dust.colorNode = mix(color(0x55606e), color(0xb8642c), smoothstep(20, 80, positionWorld.y.sub(g.spec.p.y).negate())); dust.opacityNode = smoothstep(12, 34, far).oneMinus().mul(smoothstep(2, 6, far)).mul(0.5);
    this.motes = new InstancedMesh(new BoxGeometry(0.03, 0.03, 1), dust, 300); this.motes.frustumCulled = false; this.root.add(this.motes); for (let i = 0; i < 300; i++) this.seeds.push(new Vector3(r() * 60, r() * 44, r() * 60));
    this.glow = new PointLight(0xff7a2a, 0, 38, 1.6); this.root.add(this.glow);
    // "Its shadow": a warm mist ahead, and the tail thrown upon it.
    this.mist = new Group(); const veil = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: DoubleSide }), d = uv().sub(0.5).length().mul(2), n = mx_noise_float(vec3(uv().mul(5), time.mul(0.25))).mul(0.22).add(0.9); veil.colorNode = mix(color(0xffb468), color(0xb8481a), d).mul(n); veil.opacityNode = smoothstep(0.35, 1, d.add(n.oneMinus().mul(0.4))).oneMinus().mul(smoothstep(0.75, 1, d).oneMinus()).mul(attribute<'float'>('k', 'float')).mul(0.82);
    const plane = new PlaneGeometry(17, 17); plane.setAttribute('k', new Float32BufferAttribute([0, 0, 0, 0], 1)); const sheet = new Mesh(plane, veil); sheet.renderOrder = 5; const ink = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: DoubleSide }); ink.colorNode = vec3(0.012, 0.006, 0.006); ink.opacityNode = attribute<'float'>('k', 'float').mul(0.95);
    this.hand = new Mesh(new BufferGeometry(), ink); const nv = 26 * 2 + 14; this.hand.geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(nv * 3), 3).setUsage(DynamicDrawUsage)); this.hand.geometry.setAttribute('k', new Float32BufferAttribute(new Float32Array(nv), 1).setUsage(DynamicDrawUsage)); const idx: number[] = []; for (let i = 0; i < 25; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); for (const b of [52, 59]) for (let i = 0; i < 2; i++) idx.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2); idx.push(56, 57, 58, 63, 64, 65);
    this.hand.geometry.setIndex(idx); this.hand.frustumCulled = false; this.hand.renderOrder = 6; this.hand.position.z = 0.1; this.mist.add(sheet, this.hand); this.root.add(this.mist);
  }
  /** The stone, in pieces along the way so that what is out of sight costs nothing; cut to the very limbs the sim collides with, and some more on the walls to measure speed by. */
  private rocks() {
    const PIECE = 50, g = this.g, r = rng(77), parts = Array.from({ length: Math.ceil((g.spiral + 1) / PIECE) * 2 }, () => ({ pos: [] as number[], idx: [] as number[], mark: [] as number[] }));
    const limb = (s: number, l: Limb, seed: number, thick = 1.25, peril = 1) => {
      const { pos, idx, mark } = parts[clamp(Math.floor(s / PIECE), 0, parts.length / 2 - 1) * 2 + peril], fall = peril ? g.slope(s) : 0, c2 = 1 / (1 + fall * fall);
      const len = Math.hypot(l[3] - l[0], l[4] - l[1]), ball = len < 0.01, RN = ball ? 10 : Math.max(7, Math.ceil(len / 0.8) + 5), SN = peril ? 16 : 11, first = pos.length / 3, ux = ball ? 1 : (l[3] - l[0]) / len, uy = ball ? 0 : (l[4] - l[1]) / len;
      for (let i = 0; i <= RN; i++) {
        const u = i / RN, span = len + l[2] * 0.9 + l[5] * 0.9, q = u * span - l[2] * 0.9, t = len ? clamp(q / len, 0, 1) : 0.5, cap = q < 0 ? Math.sqrt(Math.max(0, 1 - (q / (l[2] * 0.95)) ** 2)) : q > len ? Math.sqrt(Math.max(0, 1 - ((q - len) / (l[5] * 0.95)) ** 2)) : 1, R = (l[2] + (l[5] - l[2]) * t) * cap;
        for (let j = 0; j < SN; j++) {
          const a = j / SN * Math.PI * 2 + i * 0.22, n = 1 + noise3(ux * q * 0.45 + seed, a * 1.6, seed * 3) * 0.22 + noise3(ux * q * 0.9 + seed, Math.cos(a) * 2, Math.sin(a) * 2 + seed) * 0.2, c = Math.cos(a) * R * n, z = Math.sin(a) * R * n * thick, h = l[1] + uy * q + ux * c, along = s - z + h * fall * c2, w = g.tube(along, l[0] + ux * q - uy * c, 0); mark.push(peril); pos.push(w.x, g.rail(s).p.y + h * c2 + z * fall * c2, w.z);
          if (i < RN) { const A = first + i * SN + j, B = first + i * SN + (j + 1) % SN; idx.push(A, A + SN, B, B, A + SN, B + SN); }
        }
      }
    };
    g.obstacles.forEach((o, i) => o.rock.forEach((l, j) => { limb(o.s, l, i * 7.3 + j); const e = l[0] >= 18 ? [l[0], l[1], l[2]] : l[3] >= 18 ? [l[3], l[4], l[5]] : null; if (e) limb(o.s, [e[0], e[1], e[2] * 0.95, 27, e[1] - 1, e[2] * 1.4], i * 5.1 + j); }));
    for (let i = 0; i < 110; i++) { const s = 24 + (g.spiral - 30) * i / 110 + r() * 6, y = (r() - 0.5) * 30, R = 1.4 + r() * 2.2; if (g.obstacles.some(o => o.rock.length && Math.abs(o.s - s) < 5)) continue; limb(s, [25, y - 2.5, R * 2.2, 14.6 - R - r(), y + r() * 2, R * 0.25], i * 3.1 + 50, 1.5, 0); }
    return parts.map((q, i) => ({ ...q, near: i % 2 === 1 })).filter(q => q.idx.length).map(({ pos, idx, mark, near }) => { const b = new BufferGeometry(); b.setAttribute('position', new Float32BufferAttribute(pos, 3)); b.setAttribute('peril', new Float32BufferAttribute(mark, 1)); b.setIndex(idx); b.computeVertexNormals(); b.userData.near = near; /* ledges on the wall cast no shadow */ return b; });
  }
  update(dt: number, clock: number) {
    const g = this.g; let nf = 0, nw = 0, ns = 0, near = 0; const lit = new Vector3();
    const put = (kind: 'fire' | 'water', o: Obstacle, x: number, rx: number, y0: number, y1: number, k: number) => {
      const i = kind === 'fire' ? nf++ : nw++; if (i >= 12 || k <= 0.001) { if (kind === 'fire') nf--; else nw--; return; }
      const r = g.rail(o.s), w = g.tube(o.s, x, 0), h = y1 - y0, lo = kind === 'fire' ? y0 : y1 - h * k, hi = kind === 'fire' ? y0 + h * k : y1; { const [a, b] = kind === 'fire' ? this.fireK : this.waterK; a.setXYZW(i, w.x, w.y + lo, w.z, r.yaw); b.setXYZW(i, rx, hi - lo, Math.min(rx, 2.2), o.s + x); }
      if (kind === 'fire') { const d = Math.abs(o.s - g.s), e = k * clamp(1 - d / 45, 0, 1); if (e > near) { near = e; lit.set(w.x, w.y, w.z); } }
    };
    for (let i = Math.max(0, g.next - 2); i < Math.min(g.obstacles.length, g.next + 4); i++) {
      const o = g.obstacles[i], left = o.passed ? -1 : g.eta(o.s);
      for (const c of o.cols) put(c.kind, o, c.x, c.w, c.kind === 'fire' ? -17 : -18, c.kind === 'fire' ? 11 : 18, c.kind === 'water' ? 1 : g.state === 'fly' || o.passed ? clamp((4.6 - left) / 1.3, 0.12, 1) : 0.12);
      const f = o.fork; if (!f) continue; const k = o.passed ? clamp(1 - (g.s - o.s) / 60, 0, 1) : clamp((G.reveal + 0.12 - left) / 0.32, 0, 1); if (k <= 0) continue;
      for (const w of f.ways) {
        if (w === f.truth) continue; const [x, rx, y0, y1] = box(f.ways, w);
        if (f.peril !== 'rock') put(f.peril, o, x, rx, y0, y1, k); else for (let n = 0; n < 7 && ns < 14; n++) { const age = o.passed ? G.reveal + (g.s - o.s) / g.v : G.reveal - left, y = 13 - age * 30 - n * 2.1 * (0.6 + 0.4 * Math.sin(n * 9)), p = g.tube(o.s + Math.sin(n * 5) * 2, x + Math.sin(n * 3.7) * 2, y), z = 0.7 + 0.5 * Math.abs(Math.sin(n * 2.3)); if (y < -40) continue; this.stones.setMatrixAt(ns++, M.compose(P.set(p.x, p.y, p.z), Q.setFromAxisAngle(S.set(1, n, 2).normalize(), age * 5 + n), S.set(z, z * 0.8, z * 1.1))); }
      }
    }
    M.makeScale(0, 0, 0); for (let i = ns; i < 14; i++) this.stones.setMatrixAt(i, M); this.stones.instanceMatrix.needsUpdate = true; this.stones.visible = ns > 0;
    for (const [m, [a, b], n] of [[this.fire, this.fireK, nf], [this.water, this.waterK, nw]] as const) { for (let i = n; i < 12; i++) b.setXYZW(i, 0, 0, 0, 0); a.needsUpdate = b.needsUpdate = true; m.visible = n > 0; }
    this.glow.position.copy(lit); this.glow.intensity = near * (420 + 90 * Math.sin(clock * 17) * Math.sin(clock * 7.3));
    // Dust stands still in the air; only you move. Streaks lengthen with speed.
    const c = g.spine(0), fast = g.state === 'fly' || g.state === 'land' ? g.v : 1, r = g.rail(g.s), r2 = g.rail(g.s + 1), dir = new Vector3(r2.p.x - r.p.x, r2.p.y - r.p.y, r2.p.z - r.p.z).normalize(); Q.setFromUnitVectors(new Vector3(0, 0, 1), dir); const L = 0.05 + (fast / 10) ** 2 * 0.5, md = (a: number, n: number) => ((a % n) + n) % n - n / 2;
    this.seeds.forEach((q, i) => { const x = c.x + md(q.x - c.x, 60), y = c.y + md(q.y + clock * 1.2 - c.y, 44), z = c.z + md(q.z - c.z, 60); this.motes.setMatrixAt(i, M.compose(P.set(x, y, z), Q, S.set(1, 1, L))); }); this.motes.instanceMatrix.needsUpdate = true; void dt;
    this.shade();
  }
  private shade() {
    const g = this.g, k = g.state === 'fly' ? g.hidden : 0; this.mist.visible = k > 0.02; if (!this.mist.visible) return;
    const y = g.look, o = g.spine(G.seat), f = fwd(y), at = { x: o.x + f.x * 24 + Math.cos(y) * 1.5, y: o.y + 5.6, z: o.z + f.z * 24 - Math.sin(y) * 1.5 }; this.mist.position.set(at.x, at.y, at.z); this.mist.rotation.set(0, y, 0);
    const a = this.hand.geometry, p = a.attributes.position, kk = a.attributes.k, s = g.sting, m = Math.min(1, Math.hypot(s.x, s.y)), q = g.quiver * Math.sin(g.t * 46) * 0.16, root = { x: -s.x * 5.6 * m, y: -s.y * 5.6 * m - (1 - m) * 5.6 }, tip = { x: s.x * 1.4 + q * s.y, y: s.y * 1.4 + q * s.x + (1 - m) * 1 }, bend = { x: s.y * 1.6, y: Math.abs(s.x) * 1.9 };
    const pt = (u: number) => ({ x: root.x * (1 - u) ** 2 + 2 * u * (1 - u) * bend.x + tip.x * u * u, y: root.y * (1 - u) ** 2 + 2 * u * (1 - u) * bend.y + tip.y * u * u });
    let dx = 0, dy = 1; for (let i = 0; i < 26; i++) { const u = i / 25, c = pt(u), d = pt(Math.min(1, u + 0.02)), e = pt(Math.max(0, u - 0.02)); dx = d.x - e.x; dy = d.y - e.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const w = (0.8 - 0.45 * u) * (0.86 + 0.14 * Math.abs(Math.sin(i * 1.57))) + (u > 0.9 ? 0.35 : 0); p.setXYZ(i * 2, c.x - dy * w, c.y + dx * w, 0); p.setXYZ(i * 2 + 1, c.x + dy * w, c.y - dx * w, 0); }
    for (const [f, side] of [[52, -1], [59, 1]] as const) { const T = [[0.15, -0.35, 0.45], [0.95, 0.9, 0.36], [1.1, 1.9, 0.24], [0.65, 3, 0]]; T.forEach(([o, h, w], i) => { const X = tip.x + dx * h - dy * o * side, Y = tip.y + dy * h + dx * o * side; if (i < 3) { p.setXYZ(f + i * 2, X - dy * w * side, Y + dx * w * side, 0); p.setXYZ(f + i * 2 + 1, X + dy * w * side, Y - dx * w * side, 0); } else p.setXYZ(f + 6, X, Y, 0); }); }
    for (let i = 0; i < kk.count; i++) kk.setX(i, k); p.needsUpdate = kk.needsUpdate = true; const v = (this.mist.children[0] as Mesh).geometry.attributes.k; for (let i = 0; i < 4; i++) v.setX(i, k); v.needsUpdate = true;
  }
}
/** Middle, half width, floor and roof of what bursts in a false way. */
function box(ways: Way[], w: Way): [number, number, number, number] {
  const d = WAY[w]; if (ways.length === 2) return d.x ? [d.x * 4.7, 2.9, -17, 14] : [0, 7.5, d.y > 0 ? 1 : -16, d.y > 0 ? 15 : -1]; return d.x ? [d.x * 6, 2.3, -17, 11] : [0, 3, d.y > 0 ? 1.4 : -17, d.y > 0 ? 12 : -1.4];
}
function stone() {
  const m = new MeshStandardNodeMaterial({ roughness: 0.95, side: DoubleSide }), p = positionWorld, warp = mx_noise_float(p.mul(0.2)).mul(1.8), bed = mx_noise_float(vec3(p.x.mul(0.12), p.y.add(warp).mul(1.5), p.z.mul(0.12))), grit = mx_noise_float(p.mul(3.1)).mul(0.5).add(mx_noise_float(p.mul(8)).mul(0.3));
  // Hewn faces: light catches the beds and dies in the seams.
  m.normalNode = normalView.add(mx_noise_vec3(p.mul(vec3(0.7, 1.8, 0.7))).mul(0.5)).add(mx_noise_vec3(p.mul(vec3(2.4, 5, 2.4))).mul(0.32)).normalize();
  const lit = smoothstep(-0.7, 0.8, bed.add(grit.mul(0.7))), peril = attribute<'float'>('peril', 'float');
  // What can strike you is pale; the wall's own stone is dark.
  m.colorNode = mix(mix(color(0x161216), color(0x4a3f3d), lit), mix(color(0x3a3230), color(0xb8a48c), lit), peril);
  // Never quite lost in the dark, and never between you and the riders: what comes too near the eye crumbles away.
  const eye = positionView.length(); m.emissiveNode = m.colorNode.mul(attribute<'float'>('peril', 'float').mul(0.09).add(0.03)); m.maskNode = eye.greaterThan(mx_noise_float(p.mul(2.2)).mul(1.6).add(7.6)); return m;
}
function boulder() { const g = new CylinderGeometry(0.7, 0.9, 1.5, 7, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + noise3(p.getX(i) * 2, p.getY(i) * 2, p.getZ(i) * 2) * 0.35; p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n); } g.setAttribute('peril', new Float32BufferAttribute(new Float32Array(p.count).fill(1), 1)); g.computeVertexNormals(); return g; }
type Pair = [InstancedBufferAttribute, InstancedBufferAttribute];
const pair = (): Pair => [0, 1].map(() => new InstancedBufferAttribute(new Float32Array(12 * 4), 4).setUsage(DynamicDrawUsage)) as Pair;
/** Place a unit cylinder by foot, yaw and size; `wide` swells it. (A position node replaces the instance matrix, so the columns carry their own.) */
function stand(k: Pair) { const a = instancedDynamicBufferAttribute<'vec4'>(k[0], 'vec4'), b = instancedDynamicBufferAttribute<'vec4'>(k[1], 'vec4'); return { K: vec2(b.y, b.w), at: (wide: ReturnType<typeof vec3>) => { const q = positionGeometry.mul(wide), x = q.x.mul(b.x), z = q.z.mul(b.z), c = a.w.cos(), s = a.w.sin(); return vec3(a.x.add(x.mul(c)).add(z.mul(s)), a.y.add(q.y.add(0.5).mul(b.y)), a.z.sub(x.mul(s)).add(z.mul(c))); } }; }
/** A rising column: ragged, torn upward, hottest at the heart. */
function flame(k: Pair) {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, fog: false }), { K, at } = stand(k), a = uv().x.mul(Math.PI * 2), h = uv().y, y = h.mul(K.x), q = vec3(a.cos().mul(1.3), y.mul(0.32).sub(time.mul(3.4)), a.sin().mul(1.3)).add(K.y), n = mx_noise_float(q).add(mx_noise_float(q.mul(2.3)).mul(0.55)).mul(0.5).add(0.5);
  const wob = mx_noise_float(vec3(a.cos(), y.mul(0.22).sub(time.mul(2.2)), a.sin().add(K.y))).mul(0.45).add(1), taper = mix(float(1.15), float(0.55), h.pow(2)); m.positionNode = at(vec3(wob.mul(taper), 1, wob.mul(taper)));
  const heat = n.sub(h.pow(3).mul(0.9)).sub(smoothstep(0, 0.1, h).oneMinus().mul(0.3)); m.colorNode = mix(mix(color(0x7a1004), color(0xff5a12), smoothstep(0.3, 0.6, heat)), color(0xffd480), smoothstep(0.62, 0.95, heat)); m.opacityNode = smoothstep(0.26, 0.6, heat).mul(0.8).mul(smoothstep(45, 75, positionView.z.negate()).oneMinus()); return m;
}
/** Falling water: long threads, white where they part. */
function fall(k: Pair) {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: false }), { K, at } = stand(k), a = uv().x.mul(Math.PI * 2), y = uv().y.mul(K.x), q = vec3(a.cos().mul(3.4), y.mul(0.13).add(time.mul(2.3)), a.sin().mul(3.4)).add(K.y), n = mx_noise_float(q).add(mx_noise_float(q.mul(vec3(3, 1.6, 3))).mul(0.6)).mul(0.5).add(0.5);
  const wob = mx_noise_float(vec3(a.cos(), y.mul(0.12).add(time.mul(1.4)), a.sin().add(K.y))).mul(0.22).add(1); m.positionNode = at(vec3(wob, 1, wob)); m.colorNode = mix(color(0x16232e), color(0xb9cedb), smoothstep(0.35, 0.95, n)).mul(0.75); m.opacityNode = smoothstep(0.22, 0.75, n).mul(0.62).mul(smoothstep(0, 0.06, uv().y)).mul(smoothstep(50, 80, positionView.z.negate()).oneMinus()); return m;
}
