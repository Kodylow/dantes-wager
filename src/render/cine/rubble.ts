import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Quaternion, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rng } from '../../sim/math.ts';
import { mx_noise_float } from '../noise.ts';
import type { Rubble as Throw } from './beats.ts';

const CAP = 220, G = 13; // under real gravity great stones look like pebbles
const TONE: Record<NonNullable<Throw['tone']>, number> = { stone: 0x6d5a50, ice: 0x9fc3d6, earth: 0x3b2d24, bronze: 0x8a5a2c, gold: 0xe0a83a };
interface Bit { p: Vector3; v: Vector3; q: Quaternion; axis: Vector3; spin: number; s: Vector3; floor: number; rest: number }

/** Broken stone for the cutscenes: real pieces that fly, tumble, strike the floor, skip and lie still. One draw, made with the level and empty until something breaks. */
export class Rubble {
  readonly mesh: InstancedMesh; private bits: Bit[] = []; private rand = rng(4711); private m = new Matrix4(); private dq = new Quaternion();
  constructor() {
    const mat = new MeshStandardNodeMaterial({ roughness: 0.94, metalness: 0, flatShading: false }), p = TSL.positionGeometry, seed = TSL.float(TSL.instanceIndex as never).mul(7.31), n = (f: number) => mx_noise_float(p.mul(f).add(seed) as never).mul(0.5).add(0.5);
    // Broken stone: pale fresh breaks, soot in the hollows, grit all over. The grit also tilts the light, so a piece that passes the lens is still stone.
    const grit = n(17).mul(0.6).add(n(41).mul(0.4)), vein = n(4.5); mat.colorNode = TSL.materialColor.mul(vein.mul(0.9).add(0.35)).mul(grit.mul(0.9).add(0.5)); mat.roughnessNode = grit.mul(0.25).add(0.72); mat.normalNode = TSL.bumpMap(grit.mul(0.05).add(vein.mul(0.06)) as never, TSL.float(1));
    this.mesh = new InstancedMesh(shard(), mat, CAP); this.mesh.name = 'cine:rubble'; this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); for (let i = 0; i < CAP; i++) this.mesh.setColorAt(i, new Color(TONE.stone)); this.mesh.count = 0; this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  throw(t: Throw) {
    const R = this.rand, d = new Vector3(t.dir?.x ?? 0, t.dir?.y ?? 1, t.dir?.z ?? 0).normalize(), c = new Color(TONE[t.tone ?? 'stone']);
    for (let i = 0; i < t.n; i++) {
      // Few great pieces, many small ones; the small fly furthest.
      const k = 0.16 + 0.84 * R() ** 3, s = t.size * k * 0.5, v = d.clone().multiplyScalar(t.speed * (0.45 + 0.75 * R()) * (1.25 - 0.45 * k)); v.x += (R() - 0.5) * t.speed * 0.75; v.y += R() * t.speed * 0.2; v.z += (R() - 0.5) * t.speed * 0.75;
      const b: Bit = { p: new Vector3(t.p.x + (R() - 0.5) * (t.wide ?? 0.5), t.p.y + R() * s, t.p.z + (R() - 0.5) * (t.deep ?? 0.5)), v, q: new Quaternion().setFromAxisAngle(new Vector3(R(), R(), R()).normalize(), R() * 6), axis: new Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), spin: (3 + R() * 7) / (0.6 + s), s: new Vector3(s * (0.7 + R() * 0.6), s * (0.5 + R() * 0.5), s * (0.7 + R() * 0.5)), floor: t.floor, rest: 0 };
      if (this.bits.length >= CAP) this.bits.shift(); this.bits.push(b);
      const n = this.bits.length - 1, j = this.mesh.instanceColor!; j.setXYZ(n, c.r * (0.8 + R() * 0.4), c.g * (0.8 + R() * 0.4), c.b * (0.8 + R() * 0.4)); j.needsUpdate = true;
    }
    this.place();
  }
  clear() { this.bits.length = this.mesh.count = 0; this.mesh.visible = false; }
  update(dt: number) {
    if (!this.bits.length) return; const h = Math.min(dt, 0.05); let moved = false;
    for (const b of this.bits) {
      if (b.rest > 0.25) continue; moved = true; b.v.y -= G * h; b.p.addScaledVector(b.v, h); b.q.premultiply(this.dq.setFromAxisAngle(b.axis, b.spin * h)).normalize(); const low = b.floor + b.s.y * 0.55;
      if (b.p.y < low && b.v.y < 0) { b.p.y = low; b.v.y *= -0.28; b.v.x *= 0.62; b.v.z *= 0.62; b.spin *= 0.55; if (Math.abs(b.v.y) < 0.7) b.v.y = 0; } if (b.p.y <= low + 0.01 && b.v.lengthSq() < 0.3) { b.rest += h; b.v.multiplyScalar(0.8); b.spin *= 0.7; }
    }
    if (moved) this.place();
  }
  private place() { const o = this.mesh; this.bits.forEach((b, i) => o.setMatrixAt(i, this.m.compose(b.p, b.q, b.s))); o.count = this.bits.length; o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); this.mesh.dispose(); }
}
/** A lump broken along a dozen flat faces, about two units across: a ball cut by planes, so its edges are sharp and its faces are faces. */
function shard(): BufferGeometry {
  const g = new IcosahedronGeometry(1, 5), a = g.getAttribute('position') as BufferAttribute, v = new Vector3(), R = rng(97), cuts = Array.from({ length: 13 }, () => { const n = new Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(); return { n, d: 0.55 + R() * 0.3 }; });
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).normalize(); let r = 1; for (const c of cuts) { const k = v.dot(c.n); if (k > 0.05) r = Math.min(r, c.d / k); } r *= 1 + 0.035 * Math.sin(v.x * 9 + v.y * 13) * Math.sin(v.z * 11 - v.y * 5); a.setXYZ(i, v.x * r, v.y * r, v.z * r); }
  g.computeVertexNormals(); return g; // the icosahedron shares no points, so every little face is flat and the edges stay hard
}
