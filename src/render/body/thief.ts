import { Bone, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3, type MeshStandardMaterial } from 'three/webgpu';
import { materialColor, output, vec4 } from 'three/tsl';
import type { Enemy } from '../../sim/sim.ts';
import { BREED, BREED_MOVES } from '../../sim/breeds/moves.ts';
import { part, type BodyId } from '../assets/index.ts';
import { Actor } from './actor.ts';
import { clamp } from './anim.ts';
import { CAST } from './cast.ts';
import { HUNGRY } from './cue.ts';
import { FIGURE } from './sever.ts';

/** As it was made it lies straight, nose at 0 and 6.6 m of it along +z. */
const LONG = 6.6, SIZE = 0.62, JOINTS = 34, LEN = LONG * SIZE, STEP = LEN / (JOINTS - 1), ease = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
let skinned: Mesh | null = null;
/** The hide on a chain of joints, one every so far from the nose. */
function hide(): Mesh {
  if (skinned) return skinned; let src!: Mesh; part('serpent').traverse(o => { if (o instanceof Mesh) src = o; }); src.updateWorldMatrix(true, false); const g = src.geometry.clone(), q = src.geometry.attributes.position!, n = q.count, v = new Vector3(), p = new Float32Array(n * 3), at = new Uint16Array(n * 4), w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(q, i).applyMatrix4(src.matrixWorld).multiplyScalar(SIZE); v.toArray(p, i * 3); const u = clamp(v.z / STEP, 0, JOINTS - 1.001), k = Math.floor(u), f = u - k; at[i * 4] = k; at[i * 4 + 1] = k + 1; w[i * 4] = 1 - f; w[i * 4 + 1] = f; }
  g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('skinIndex', new Uint16BufferAttribute(at, 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(w, 4));
  const old = src.material as MeshStandardMaterial, m = new MeshStandardNodeMaterial({ map: old.map, normalMap: old.normalMap, roughnessMap: old.roughnessMap, metalnessMap: old.metalnessMap, roughness: 0.8, metalness: 0 }); /* "Livid and black as is a peppercorn" (25.83). */ m.colorNode = materialColor.mul(0.55); m.outputNode = vec4(output.rgb, FIGURE); return skinned = new Mesh(g, m);
}
const A = new Vector3(), Bk = new Vector3(), T = new Vector3(), U = new Vector3(), S = new Vector3(), O = new Vector3(), M = new Matrix4(), Q = new Quaternion(), UP = new Vector3(0, 1, 0);
/** The serpent of the seventh ditch, and Dante once it has robbed him of his shape. The body of the man is Dante's own red one; what comes and goes between the two is smoke. */
export class Thief extends Actor {
  private coil = new Group(); private bones: Bone[] = []; private mesh: SkinnedMesh; /** Where its head has been, the newest first. */ private trail: Vector3[] = []; private pts = Array.from({ length: JOINTS }, () => new Vector3()); private lift = 0; private draws = 0; private turns = 0; private age = 0;
  constructor(n: number) {
    super({ ...CAST.umbra(), skin: 'thief' as BodyId, scale: 1, glow: 0xff5a1c }, n); const h = hide();
    for (let i = 0; i < JOINTS; i++) { const b = new Bone(); b.position.set(0, 0, i * STEP); this.bones.push(b); this.coil.add(b); }
    this.coil.updateMatrixWorld(true); this.mesh = new SkinnedMesh(h.geometry, h.material); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.coil.add(this.mesh); this.mesh.bind(new Skeleton(this.bones), new Matrix4()); this.root.add(this.coil);
  }
  /** Where the body lies so many metres behind the head. */
  private back(s: number, out: Vector3): Vector3 { const L = this.trail; for (let i = 0; i + 1 < L.length; i++) { const a = L[i]!, b = L[i + 1]!, d = a.distanceTo(b); if (s <= d) return out.lerpVectors(a, b, d > 1e-6 ? s / d : 0); s -= d; } return out.copy(L[L.length - 1]!); }
  private crept(p: Vector3, yaw: number) {
    const L = this.trail, far = L[0] ? Math.hypot(L[0].x - p.x, L[0].z - p.z) : 99; if (far > 4) { /* Come from nowhere: it lies behind itself in bends. */ L.length = 0; for (let i = 0; i < 60; i++) { const s = i * 0.1, b = Math.sin(s * 2.6) * 0.32 * ease(s); L.push(new Vector3(p.x + Math.sin(yaw) * s + Math.cos(yaw) * b, p.y, p.z + Math.cos(yaw) * s - Math.sin(yaw) * b)); } return; }
    if (L.length > 1 && L[1]!.distanceTo(p) < 0.09) L[0]!.copy(p); else L.unshift(p.clone()); if (L.length > 90) L.length = 90;
  }
  override enemy(e: Enemy, dt: number) {
    super.enemy(e, dt); const g = HUNGRY.get(e.id), mode = e.state === 'dead' ? this.coil.visible && !(g?.at === 'man') ? 'dead' : 'man' : g?.at ?? 'snake', t = g?.t ?? 0, inner = this.root.children.find(o => o !== this.coil); if (!this.root.visible) return; this.age += dt;
    const melts = BREED.thief.melts, up = mode === 'melt' ? ease(t / melts) : 0, man = mode === 'man'; this.coil.visible = !man || t < 0.35; if (inner) inner.visible &&= man || mode === 'melt' && t > melts * 0.45; if (!this.coil.visible) { this.trail.length = 0; return; }
    const P = this.root.position; this.crept(O.set(P.x, P.y, P.z), this.root.rotation.y); const f = clamp(dt * 12), A_ = e.act?.id === 'dart' ? e.act : null, h = BREED_MOVES.thief.dart!.hits[0]!; let lift = 0.16, wind = 0, roll = 0;
    if (A_) { if (A_.t < 0.58) { lift = 0.85; wind = 0.45 * ease(A_.t / 0.5); } else if (A_.t < h.to) lift = 0.95; else lift = 0.06; }
    else if (mode === 'writhe') { lift = 0.25 + 0.25 * Math.sin(this.age * 11); roll = 2.4 * Math.sin(this.age * 5); } else if (mode === 'dead') { lift = 0; roll = 3; } else if (e.state === 'idle') lift = 0.35; if (e.state === 'launch' || e.state === 'fall') lift = 0.3;
    this.lift += (lift - this.lift) * (A_ && A_.t > 0.58 && A_.t < h.to ? clamp(dt * 22) : f); this.draws += (wind - this.draws) * (A_ && A_.t > 0.58 ? clamp(dt * 26) : f); this.turns += (roll - this.turns) * clamp(dt * 6);
    // Along the ground where its head has been; the neck stands up from there; and round whoever is to come out of it.
    const yaw = this.root.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw), pts = this.pts, neck = 1.15;
    for (let i = 0; i < JOINTS; i++) { const s = i * STEP, p = this.back(s, pts[i]!), k = ease(1 - s / neck), curl = Math.sin(clamp(s / neck) * Math.PI); p.y += 0.085 + this.lift * k; const b = this.draws * (k - 1.2 * curl * (1 - k)); p.x -= fx * b; p.z -= fz * b;
      if (mode === 'writhe') { const a = Math.sin(this.age * 9 + s * 4) * 0.22; p.x += Math.cos(yaw) * a; p.z -= Math.sin(yaw) * a; p.y += Math.max(0, Math.sin(this.age * 7 + s * 3)) * 0.12; }
      if (up > 0 || man) { const u = 1 - s / LEN, a = u * Math.PI * 5.5 + this.age * 2.2, r = 0.36 - 0.12 * u, c = man ? 1 : ease(up * 2.2 - (1 - u) * 1.1), y = man ? 1 - t / 0.35 : 1; A.set(P.x + Math.cos(a) * r, P.y + 0.08 + u * 1.62 * y, P.z + Math.sin(a) * r); p.lerp(A, c); } }
    this.root.updateWorldMatrix(true, false); M.copy(this.root.matrixWorld).invert(); for (const p of pts) p.applyMatrix4(M);
    for (let i = 0; i < JOINTS; i++) { const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(JOINTS - 1, i + 1)]!; Bk.subVectors(b, a); if (Bk.lengthSq() < 1e-8) Bk.set(0, 0, 1); Bk.normalize(); /* The nose keeps level when the neck stands up. */ if (i < 4 && this.lift > 0.3 && up <= 0) Bk.lerp(T.set(0, -0.1, 1), (1 - i / 4) * 0.85).normalize(); S.crossVectors(UP, Bk); if (S.lengthSq() < 1e-4) S.set(1, 0, 0); S.normalize(); U.crossVectors(Bk, S); M.makeBasis(S, U, Bk); Q.setFromRotationMatrix(M); if (this.turns) Q.multiply(ROLL.setFromAxisAngle(Z, this.turns * ease(i / 6))); this.bones[i]!.position.copy(pts[i]!); this.bones[i]!.quaternion.copy(Q); }
  }
}
const ROLL = new Quaternion(), Z = new Vector3(0, 0, 1);
