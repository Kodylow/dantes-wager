import { Bone, BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Quaternion, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3 } from 'three/webgpu';
import { attribute, color, float, normalView, positionGeometry, positionWorld, smoothstep } from 'three/tsl';
import type { Minotaur, Slab } from '../../../sim/guardians/minotaur.ts';
import { rng } from '../../../sim/math.ts';
import { noise3 } from '../sculpt.ts';
import { mx_noise_float, mx_noise_vec3 } from '../../noise.ts';

/** Broken rock: one material for all of it. `tone` darkens the faces that have only just seen light. */
export function rockMaterial(tone = true) {
  const m = new MeshStandardNodeMaterial({ roughness: 0.93 }), p = positionGeometry, n = mx_noise_float(p.mul(1.3)).mul(0.3).add(mx_noise_float(p.mul(5.5)).mul(0.16)).add(mx_noise_float(p.mul(21)).mul(0.1)).add(0.92);
  // Beds in the rock, and a shallow bump: a deep one breaks into spots wherever the light only grazes.
  const bed = smoothstep(0.25, 0.6, mx_noise_float(p.y.mul(2.3).add(mx_noise_float(p.mul(0.5)).mul(1.4)))).mul(0.2), c = color(0x6a5650).mul(n.sub(bed)); m.colorNode = tone ? c.mul(attribute<'float'>('tone', 'float')) : c; m.normalNode = normalView.add(mx_noise_vec3(p.mul(6)).mul(0.07).add(mx_noise_vec3(p.mul(19)).mul(0.05))).normalize(); return m;
}
const V = new Vector3(), Q = new Quaternion(), TILT = new Quaternion(), M = new Matrix4(), S = new Vector3();

/** A slab cut into pieces that fit exactly, one bone to each: whole, cracked, then flying. */
export class SlabRig {
  mesh: SkinnedMesh; private s: Slab; private pieces: { bone: Bone; at: Vector3; low: number; spin: Vector3; v: Vector3; crack: Vector3; tilt: Vector3 }[] = []; private quiet = -1;
  constructor(s: Slab, seed: number, mat: MeshStandardNodeMaterial, great: boolean) {
    this.s = s; const r = rng(seed * 97 + 5), nx = great ? 6 : 5, ny = great ? 5 : 4, pos: number[] = [], nor: number[] = [], tone: number[] = [], si: number[] = [], sw: number[] = [];
    const cx: number[][] = [], cy: number[][] = [];
    for (let j = 0; j <= ny; j++) { cx.push([]); cy.push([]); for (let i = 0; i <= nx; i++) { const ex = i === 0 || i === nx, ey = j === 0 || j === ny; cx[j].push(((i + (ex ? 0 : (r() - 0.5) * 0.75)) / nx - 0.5) * s.w); cy[j].push(((j + (ey ? 0 : (r() - 0.5) * 0.75)) / ny) * s.h); } }
    // Weathered face: hewn hollows, worn edges, a broken crest.
    const face = (x: number, y: number) => { const e = Math.min(s.w / 2 - Math.abs(x), s.h - y), worn = Math.max(0, 0.35 - e) ** 2 * 1.6; return s.d / 2 - worn + noise3(x * 1.4 + seed * 7, y * 1.4, seed) * 0.07 + noise3(x * 4.5, y * 4.5, seed) * 0.03 + (Math.abs(((y * 1.05 + noise3(x * 0.7, y, 3) * 0.12) % 1.1) - 0.5) < 0.05 ? -0.05 : 0); };
    const crest = (x: number, y: number) => y > s.h * 0.72 ? (noise3(x * 1.7, seed, 2) * 0.28 - 0.12) * (y / s.h - 0.72) / 0.28 : 0, K = 5;
    const put = (p: number[], n: number[], t: number, b: number) => { pos.push(...p); nor.push(...n); tone.push(t); si.push(b, 0, 0, 0); sw.push(1, 0, 0, 0); };
    const tri = (a: number[], b: number[], c: number[], t: number, id: number) => { const u = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), w = new Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), n = u.cross(w).normalize().toArray(); for (const q of [a, b, c]) put(q, n, t, id); };
    const bones: Bone[] = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const id = bones.length, P = (u: number, v: number) => { const L = (a: number, b: number, t: number) => a + (b - a) * t, x = L(L(cx[j][i], cx[j][i + 1], u), L(cx[j + 1][i], cx[j + 1][i + 1], u), v), y = L(L(cy[j][i], cy[j][i + 1], u), L(cy[j + 1][i], cy[j + 1][i + 1], u), v); return [x, y + crest(x, y)]; };
      const nrm = (x: number, y: number, k: number) => { const e = 0.05; return new Vector3(-(face(x + e, y) - face(x - e, y)) / (2 * e), -(face(x, y + e) - face(x, y - e)) / (2 * e), 1).normalize().multiply(new Vector3(1, 1, k)).toArray(); };
      for (const k of [1, -1]) for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) { const c = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b], [a + 1, b + 1], [a, b + 1]]; if (k < 0) c.reverse(); for (const [u, w] of c) { const [x, y] = P(u / K, w / K); put([x, y, face(x, y) * k], nrm(x, y, k), 1, id); } }
      const rim: [number, number][] = []; for (let a = 0; a < K; a++) rim.push([a / K, 0]); for (let a = 0; a < K; a++) rim.push([1, a / K]); for (let a = K; a > 0; a--) rim.push([a / K, 1]); for (let a = K; a > 0; a--) rim.push([0, a / K]);
      rim.forEach(([u, w], q) => { const [u1, w1] = rim[(q + 1) % rim.length], [x, y] = P(u, w), [x1, y1] = P(u1, w1), z = face(x, y), z1 = face(x1, y1), out = q < K ? j === 0 : q < 2 * K ? i === nx - 1 : q < 3 * K ? j === ny - 1 : i === 0, t = out ? 0.95 : 0.55; tri([x, y, z], [x, y, -z], [x1, y1, -z1], t, id); tri([x, y, z], [x1, y1, -z1], [x1, y1, z1], t, id); });
      const [mx, my] = P(0.5, 0.5), bone = new Bone(); bone.position.set(mx, my, 0); bones.push(bone);
      const rx = (r() - 0.5) * 2, up = my / s.h; this.pieces.push({ bone, at: new Vector3(mx, my, 0), low: 0.18 + r() * 0.22, spin: new Vector3(rx * 5, (r() - 0.5) * 6, (r() - 0.5) * 6), v: new Vector3(mx * 1.5 + (r() - 0.5) * 2, 2.2 + up * 3 + r() * 2.5, great ? 4.5 + r() * 6.5 - Math.abs(mx) * 1.1 : 0.5 - r() * r() * 7), crack: new Vector3(mx * 0.022 + (r() - 0.5) * 0.05, (r() - 0.6) * 0.035, (r() - 0.5) * 0.16), tilt: new Vector3((r() - 0.5) * 0.09, (r() - 0.5) * 0.09, (r() - 0.5) * 0.06) });
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('tone', new Float32BufferAttribute(tone, 1)); g.setAttribute('skinIndex', new Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(sw, 4));
    this.mesh = new SkinnedMesh(g, mat); for (const b of bones) this.mesh.add(b); this.mesh.updateMatrixWorld(true); this.mesh.bind(new Skeleton(bones)); this.mesh.position.set(s.p.x, s.p.y, s.p.z); this.mesh.rotation.y = s.yaw; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  update() {
    const s = this.s, key = s.broken ? (s.hit > 5 ? 9 : -2) : s.hit < 0.6 ? -2 : s.cracks; if (key === this.quiet && key !== -2) return; this.quiet = key;
    // Along his line, in the slab's own frame.
    const c = Math.cos(s.yaw), q = Math.sin(s.yaw), dx = s.dir.x * c - s.dir.z * q, dz = s.dir.x * q + s.dir.z * c, still = !s.dir.x && !s.dir.z;
    for (const p of this.pieces) {
      const b = p.bone, open = s.cracks * (s.cracks > 1 ? 1.15 : 0.7);
      if (!s.broken) {
        const j = s.hit < 0.5 ? Math.sin(s.hit * 70) * (0.5 - s.hit) * 0.12 : 0; b.position.copy(p.at).addScaledVector(p.crack, open); b.position.z += j; b.rotation.set(p.tilt.x * open, p.tilt.y * open, p.tilt.z * open); continue;
      }
      const t = s.hit, g = 13, land = (p.v.y + Math.sqrt(p.v.y ** 2 + 2 * g * Math.max(0, p.at.y - p.low))) / g, a = Math.min(t, land), h2 = Math.max(0, t - land), vy = Math.min(3, (g * land - p.v.y) * 0.24), up = 2 * vy / g, k = Math.min(h2, up), sl = 1 - Math.exp(-3.4 * h2), sp = p.v.z * (still ? 0.3 : 1);
      const go = a + sl * 0.16; b.position.set(p.at.x + p.v.x * go + dx * sp * go, h2 > 0 ? p.low + vy * k - g / 2 * k * k : p.at.y + p.v.y * a - g / 2 * a * a, p.at.z + dz * sp * go);
      const w = a + (1 - Math.exp(-5 * h2)) * 0.12; b.rotation.set(p.spin.x * w, p.spin.y * w, p.spin.z * w);
    }
  }
}

interface Bit { p: Vector3; v: Vector3; t: number; life: number; r: number; grow: number; floor: number }
/** Dust that swells and thins, and chips that bounce. Two draw calls. */
export class Debris {
  root = new Group(); private dust: Bit[] = []; private chips: Bit[] = []; private dm: InstancedMesh; private cm: InstancedMesh; private fade: InstancedBufferAttribute; private r = rng(5); private nd = 0; private nc = 0;
  constructor(mat: MeshStandardNodeMaterial) {
    const D = 190, C = 150, dg = new IcosahedronGeometry(1, 2); this.fade = new InstancedBufferAttribute(new Float32Array(D), 1); this.fade.setUsage(DynamicDrawUsage); dg.setAttribute('fade', this.fade);
    const dm = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); dm.colorNode = color(0x4e3a32); const n = normalView.z.clamp(0, 1); dm.opacityNode = n.mul(n).mul(attribute<'float'>('fade', 'float')).mul(smoothstep(-0.45, 0.55, mx_noise_float(positionWorld.mul(1.5)).add(mx_noise_float(positionWorld.mul(4)).mul(0.4)).add(float(n).sub(0.6))));
    this.dm = new InstancedMesh(dg, dm, D); this.dm.frustumCulled = false; this.dm.renderOrder = 3;
    this.cm = new InstancedMesh(boulder(0.3, 3, 1), mat, C); this.cm.castShadow = true; this.cm.frustumCulled = false; this.root.add(this.dm, this.cm);
    const none = (): Bit => ({ p: new Vector3(0, -99, 0), v: new Vector3(), t: 9, life: 1, r: 0, grow: 0, floor: 0 }); for (let i = 0; i < D; i++) this.dust.push(none()); for (let i = 0; i < C; i++) this.chips.push(none());
  }
  puff(p: { x: number; y: number; z: number }, n: number, r: number, speed: number, dir = { x: 0, y: 0, z: 0 }, life = 1.3) { for (let i = 0; i < n; i++) { const a = this.r() * 6.28, b = this.dust[this.nd++ % this.dust.length]; b.p.set(p.x + Math.cos(a) * r * 0.5, p.y + this.r() * r * 0.4, p.z + Math.sin(a) * r * 0.5); b.v.set(Math.cos(a) * speed * this.r() + dir.x, speed * 0.35 * this.r() + dir.y, Math.sin(a) * speed * this.r() + dir.z); b.t = 0; b.life = life * (0.7 + this.r() * 0.6); b.r = r * (0.4 + this.r() * 0.4); b.grow = r * 0.9; } }
  chip(p: { x: number; y: number; z: number }, n: number, speed: number, floor: number, size = 0.12, dir = { x: 0, y: 0, z: 0 }) { for (let i = 0; i < n; i++) { const a = this.r() * 6.28, b = this.chips[this.nc++ % this.chips.length]; b.p.set(p.x, p.y + 0.05, p.z); b.v.set(Math.cos(a) * speed * this.r() + dir.x, speed * (0.4 + this.r() * 0.8), Math.sin(a) * speed * this.r() + dir.z); b.t = 0; b.life = 4 + this.r() * 3; b.r = size * (0.4 + this.r()); b.floor = floor; } }
  update(dt: number) {
    this.dust.forEach((b, i) => { b.t += dt; const u = b.t / b.life; if (u < 1) { b.v.multiplyScalar(Math.exp(-2.2 * dt)); b.p.addScaledVector(b.v, dt); } const r = u < 1 ? b.r + b.grow * Math.sqrt(u) : 0; M.compose(b.p, Q.identity(), S.setScalar(Math.max(1e-4, r))); this.dm.setMatrixAt(i, M); this.fade.array[i] = u < 1 ? 0.34 * (1 - u) ** 1.6 * Math.min(1, b.t * 14) : 0; }); this.dm.instanceMatrix.needsUpdate = true; this.fade.needsUpdate = true;
    this.chips.forEach((b, i) => { b.t += dt; const on = b.t < b.life; if (on) { b.v.y -= 16 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < b.floor + b.r * 0.4) { b.p.y = b.floor + b.r * 0.4; b.v.y *= -0.32; b.v.x *= 0.55; b.v.z *= 0.55; if (Math.abs(b.v.y) < 0.4) b.v.set(0, 0, 0); } } const a = Math.min(b.t, 1.1) * 7 + i; Q.setFromAxisAngle(V.set(Math.sin(i), Math.cos(i * 2), Math.sin(i * 3)).normalize(), a); M.compose(b.p, Q, S.setScalar(on ? b.r * 3 * Math.min(1, (b.life - b.t) * 2) : 1e-4)); this.cm.setMatrixAt(i, M); }); this.cm.instanceMatrix.needsUpdate = true;
  }
}
/** A knocked-about stone. */
export function boulder(r: number, seed: number, detail = 2): BufferGeometry {
  const g = new IcosahedronGeometry(r, detail), p = g.getAttribute('position'), t: number[] = [];
  for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).normalize(); const f = Math.max(...[0, 1, 2, 3, 4].map(k => { const a = seed * 1.7 + k * 2.1, n = [Math.sin(a) * 0.8, Math.cos(a * 1.3) * 0.7, Math.sin(a * 2.2) * 0.8], l = Math.hypot(...n); return (V.x * n[0] + V.y * n[1] + V.z * n[2]) / l; })), k = r * (f > 0.5 ? 0.62 / f : 1.2) * (1 + noise3(V.x * 2 + seed, V.y * 2, V.z * 2) * 0.16); p.setXYZ(i, V.x * k, V.y * k * 0.82, V.z * k); t.push(1); }
  g.setAttribute('tone', new Float32BufferAttribute(t, 1)); g.computeVertexNormals(); return g;
}
/** The ground itself, lifted in a running wave: jump it. Slabs of it stand up at the front, rubble tumbles behind, and the dust hangs where it has been. */
export class Wave {
  mesh: InstancedMesh; private g: Minotaur; private d: Debris; private was = 0;
  constructor(g: Minotaur, mat: MeshStandardNodeMaterial, d: Debris) { this.g = g; this.d = d; this.mesh = new InstancedMesh(boulder(0.5, 9, 2), mat, 132); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false; }
  update() {
    const R = this.g.ring; this.mesh.visible = !!R; if (!R) { this.was = 0; return; }
    const n = this.mesh.count / 3, fade = Math.min(1, (14 - R.r) / 2.5);
    for (let i = 0; i < n * 3; i++) {
      // Row 0 is the crest, where it hurts: broad plates tipped outward. Each spot on the ring heaves in its own time.
      const row = Math.floor(i / n), a = ((i % n) + row * 0.37) / n * Math.PI * 2 + Math.sin(i * 7.3) * 0.06, r = Math.max(0.3, R.r - row * 0.62 + Math.sin(i * 3.7) * 0.14), heave = 0.78 + 0.32 * Math.sin(i * 12.9 + R.r * 2.1), h = [1.75, 1.15, 0.6][row] * fade * heave, w = Math.PI * 2 * r / n * [1.7, 1.3, 1][row] + 0.22;
      Q.setFromAxisAngle(V.set(0, 1, 0), -a + 0.35 * Math.sin(i * 5)).multiply(TILT.setFromAxisAngle(V.set(0, 0, 1), [-0.55, 0.5 * Math.sin(i * 2.3), 0.7 * Math.sin(i * 1.9)][row]));
      M.compose(V.set(R.p.x + Math.cos(a) * r, R.p.y - 0.08, R.p.z + Math.sin(a) * r), Q, S.set([0.62, 0.8, 0.7][row], Math.max(0.02, h), w)); this.mesh.setMatrixAt(i, M);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    for (; this.was < R.r; this.was += 0.5) for (let k = 0; k < 5; k++) { const a = this.was * 9.1 + k * 1.2566, c = Math.cos(a), s = Math.sin(a), p = { x: R.p.x + c * this.was, y: R.p.y + 0.15, z: R.p.z + s * this.was }; this.d.puff(p, 1, 0.75, 0.6, { x: c * 2.2, y: 0.7, z: s * 2.2 }, 1.1); if (k % 2) this.d.chip(p, 1, 2.4, R.p.y, 0.09, { x: c * 2, y: 1.5, z: s * 2 }); }
  }
}
export const rockMesh = (mat: MeshStandardNodeMaterial, seed: number, r = 0.55) => { const m = new Mesh(boulder(r, seed, 3), mat); m.castShadow = true; m.visible = false; return m; };
