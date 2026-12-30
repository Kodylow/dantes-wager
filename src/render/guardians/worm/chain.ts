import { BufferAttribute, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, Vector3, type BufferGeometry, type Material } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { LINKS, M } from '../../../sim/guardians/worm/plan.ts';
import type { Worm } from '../../../sim/guardians/worm.ts';
import type { Sim } from '../../../sim/sim.ts';
import { mx_noise_float } from '../../noise.ts';
import { fbm, finish, merge, tube } from '../../props/gate/shape.ts';
import { loadScans, readScan } from '../../skins/scans.ts';
import type { WormPart } from '../worm.ts';
import { cl, rgb, sm, V, WORM } from './shared.ts';
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { dot, float, Fn, mix, normalize, smoothstep, uniform, varying, vec3 } = T;

/** One link lying flat, its top at y 0: a bar as thick as a barrel bent round, a stud across it, and what was torn off his neck still rolled up in it (9.99). */
function link(w: number, l: number, r: number): BufferGeometry {
  const pts: [number, number, number, number][] = [], R = w - r, L = l - r; for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), k = 0.55; pts.push([Math.sign(c) * Math.abs(c) ** k * R, 0, Math.sign(s) * Math.abs(s) ** 0.8 * L, r * (1 + 0.05 * Math.sin(t * 9))]); } const bar = tube(pts, 14), stud = tube([[-R, 0, 0, r * 0.95], [-R * 0.4, 0, 0, r * 0.72], [R * 0.4, 0, 0, r * 0.72], [R, 0, 0, r * 0.95]], 10), p = bar.getAttribute('position'); for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j), n = 0.05 * fbm(x * 2, y * 2, z * 2); p.setXYZ(j, x * (1 + n * 0.3), y > 0 ? Math.min(y, r * 0.8) + n * 0.4 : y + n, z * (1 + n * 0.2)); } bar.computeVertexNormals();
  return merge([finish(bar), finish(stud)]).translate(0, -r * 0.8, 0);
}
const FLAT = LINKS.length, TOP = [[1.6, 28.9, -36], [5.3, 29.0, -29.4], [6.9, 28.7, -22.6], [7.1, 28.5, -15.8], [6.6, 28.6, -9], [4.6, 28.3, -2.6]] as const;

/** The chain by which Hercules led him up to the light, and the kennel of rock at the other end of it. */
class Chain implements WormPart {
  readonly root = new Group(); private g: Worm; private flat: InstancedMesh; private edge: InstancedMesh; private kennel: Mesh; private drop = uniform(0) as N; private when = Array.from({ length: FLAT }, () => 0); private m = new Matrix4(); private q = new Quaternion(); private r = new Quaternion(); private p = V(); private s = V(1, 1, 1); private a = V(); private z = V(); private pull = 0;
  constructor(g: Worm) {
    this.g = g; const c = M.chain, iron = this.iron(); this.flat = new InstancedMesh(link(c.w + 0.25, c.l + 0.3, 0.86), iron, FLAT + 3); this.edge = new InstancedMesh(link(c.w + 0.05, 3.1, 0.8).translate(0, 0.64, 0), iron, FLAT + 4); this.kennel = new Mesh(this.crag(), this.rock()); for (const m of [this.flat, this.edge]) { m.instanceMatrix.setUsage(DynamicDrawUsage); m.name = 'worm-chain'; } this.kennel.name = 'worm-kennel'; for (const m of [this.flat, this.edge, this.kennel]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.root.add(m); } this.root.name = 'worm-chain';
  }
  dispose() { for (const m of [this.flat, this.edge, this.kennel]) { m.geometry.dispose(); (m.material as Material).dispose(); } }
  private iron(): MeshStandardNodeMaterial {
    void loadScans(); const m = new MeshStandardNodeMaterial({ metalness: 0.55 }), P = T.positionGeometry, n = T.normalGeometry, w0 = T.pow(T.abs(n), vec3(4)), w = w0.div(w0.x.add(w0.y).add(w0.z)), slow = mx_noise_float(P.mul(0.7).add(T.instanceIndex.toFloat().mul(3.7))).mul(0.5).add(0.5), a = readScan('iron', P, w, slow, 1.9), lum = dot(a.c, vec3(0.3, 0.59, 0.11)), rust = smoothstep(0.35, 0.7, slow.add(lum.mul(0.25))), worn = smoothstep(0.5, 1, n.y).mul(smoothstep(0.35, 0.7, lum.add(0.2)));
    m.colorNode = mix(mix(rgb(0x1a1a1b), rgb(0x6d6a66), lum), mix(rgb(0x200f08), rgb(0x6b3318), lum), rust.mul(0.85)).mul(worn.mul(0.6).add(0.75)); m.roughnessNode = mix(float(0.34), float(0.85), rust).sub(worn.mul(0.15)); m.metalnessNode = mix(float(0.85), float(0.15), rust); m.normalNode = T.transformNormalToView(normalize(n.sub(a.g.mul(0.8)))); m.name = 'worm:iron'; return m;
  }
  private rock(): MeshStandardNodeMaterial { void loadScans(); const m = new MeshStandardNodeMaterial(), P = varying(T.positionGeometry) as N, n = T.normalGeometry, w0 = T.pow(T.abs(n), vec3(4)), w = w0.div(w0.x.add(w0.y).add(w0.z)), a = readScan('rock', P, w, mx_noise_float(P.mul(0.1)).mul(0.5).add(0.5), 5), lum = dot(a.c, vec3(0.3, 0.59, 0.11)); m.positionNode = Fn(() => { const p = T.positionGeometry, u = this.drop, c = T.cos(u.mul(0.35)), s = T.sin(u.mul(0.35)), q = p.sub(vec3(0, -30, -126)); return vec3(q.x, q.y.mul(c).sub(q.z.mul(s)), q.z.mul(c).add(q.y.mul(s))).add(vec3(0, -30, -126)).add(vec3(0, u.mul(u).mul(-95), u.mul(-16))); })(); m.colorNode = mix(rgb(0x141312), rgb(0x6b6660), lum.mul(1.1)).mul(smoothstep(-90, -10, P.y).mul(0.8).add(0.2)); m.normalNode = T.transformNormalToView(normalize(n.sub(a.g))); m.roughnessNode = float(0.75); m.name = 'worm:kennel'; return m; }
  /** A crag with a hole in it, high enough for him, on the last of the shelf. */
  private crag(): BufferGeometry {
    const parts: BufferGeometry[] = []; for (const [x, z, k, h] of [[-13, -128, 9, 25], [13, -129, 10, 21], [0, -141, 13, 34], [-6, -150, 11, 29], [9, -149, 12, 27]] as const) { const g = tube([[x, -110, z, k * 1.9], [x, -60, z, k * 1.6], [x, -20, z, k * 1.35], [x * 0.95, 0, z, k * 1.1], [x * 0.8, h * 0.6, z, k * 0.8], [x * 0.55, h, z, k * 0.42], [x * 0.5, h + 3, z, 0.2]], 30), p = g.getAttribute('position'), v = V(); for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j); const w = fbm(v.x * 0.09, v.y * 0.05, v.z * 0.09) * 7 + fbm(v.x * 0.4, v.y * 0.3, v.z * 0.4) * 1.6; p.setXYZ(j, v.x + w, v.y, v.z - w); } g.computeVertexNormals(); parts.push(g); }
    { const g = tube([[0, 4, -120, 6.5], [0, 7.6, -122, 6], [0, 8.4, -126, 5], [0, 8, -134, 4]], 16), p = g.getAttribute('position'); for (let j = 0; j < p.count; j++) p.setY(j, Math.min(8.6, p.getY(j)) + fbm(p.getX(j) * 0.4, 3, p.getZ(j) * 0.4) * 0.6); g.computeVertexNormals(); parts.push(g); } const m = merge(parts.map(g => finish(g))); void BufferAttribute; return m;
  }

  private lay(o: InstancedMesh, i: number, x: number, y: number, z: number, to: Vector3, roll: number, fall: number) { const d = to.normalize(); this.a.set(d.z, 0, -d.x).normalize(); const up = new Vector3().crossVectors(d, this.a); this.m.makeBasis(this.a, up, d); this.q.setFromRotationMatrix(this.m); if (roll) this.q.multiply(this.r.setFromAxisAngle(this.z.set(0, 0, 1), roll)); if (fall) this.q.multiply(this.r.setFromAxisAngle(this.z.set(1, 0.2 * (i % 3 - 1), 0).normalize(), fall * (0.7 + (i % 4) * 0.25))); o.setMatrixAt(i, this.m.compose(this.p.set(x, y, z), this.q, this.s)); }
  update(sim: Sim, dt: number) {
    const g = this.g, on = g.phase === 'stand' || g.phase === 'chain' || g.phase === 'back' || g.ride?.id === 'burst' && g.ride.step > 0, up = g.frame.up; this.root.visible = on && up > 0.02; void sim; if (!this.root.visible) { this.when.fill(0); this.drop.value = 0; return; }
    const Y = g.acts.find(a => a.kind === 'yank'); this.pull += ((Y ? 1 : 0) - this.pull) * Math.min(1, dt * 6); const low = (1 - up) * -34, now = g.since, n = Math.floor(g.gone); this.drop.value = cl(this.drop.value + (g.gone > 0.02 || g.phase === 'back' ? dt * 0.28 : -1), 0, 1.6);
    const at = (i: number, out: Vector3) => { const q = LINKS[i], f = this.when[i] ? now - this.when[i] : 0; let y = q.y; if (Y && Y.t > 1) { const z = M.chain.z1 + 6 - Y.u, k = Math.exp(-(((q.z - z) / 6) ** 2)); y += k * 1.1; } return out.set(q.x, y - 4.9 * 1.4 * f * f, q.z - f * 1.5); };
    LINKS.forEach((_, i) => { if (i < n) this.when[i] ||= now; else this.when[i] = 0; }); const A = V(), B = V(), D = V(); for (let i = 0; i < FLAT; i++) { at(i, A); at(Math.min(FLAT - 1, i + 1), B); D.set(0, 0, 1).setY((LINKS[Math.min(FLAT - 1, i + 1)].y - LINKS[Math.max(0, i - 1)].y) / 17 * 0.35); const f = this.when[i] ? now - this.when[i] : 0, sway = 0.03 * Math.sin(now * 1.3 + i); this.lay(this.flat, i, A.x, A.y + low * (i / FLAT), A.z, D, sway, f); }
    for (let i = 0; i < FLAT - 1; i++) { at(i, A); at(i + 1, B); const f = Math.max(this.when[i] ? now - this.when[i] : 0, 0); this.lay(this.edge, i, (A.x + B.x) / 2, (A.y + B.y) / 2 - 0.72 + low * (i / FLAT), (A.z + B.z) / 2, D.subVectors(B, A).setY(D.y * 0.7), Math.PI / 2 + 0.12 * Math.sin(i * 2.1), f * 0.8); }
    // Along his flank to the collar, half sunk in the sods.
    const W = [[LINKS[FLAT - 1].x, LINKS[FLAT - 1].y, LINKS[FLAT - 1].z], ...TOP] as [number, number, number][]; let e = FLAT - 1, k = FLAT; for (let i = 0; i < W.length - 1; i++) { const a = W[i], b = W[i + 1], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2; D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (i % 2 === 0 && e < FLAT + 4) this.lay(this.edge, e++, x, y - 0.5 + low, z, D, Math.PI / 2 + 0.3, 0); else if (k < FLAT + 3) this.lay(this.flat, k++, x, y + 0.2 + low, z, D, 0.1, 0); } while (e < FLAT + 4) this.lay(this.edge, e++, 0, -400, 0, D.set(0, 0, 1), 0, 0); while (k < FLAT + 3) this.lay(this.flat, k++, 0, -400, 0, D.set(0, 0, 1), 0, 0); this.flat.instanceMatrix.needsUpdate = this.edge.instanceMatrix.needsUpdate = true; void sm; void WORM;
  }
}
export const wormChain = (g: Worm): WormPart => new Chain(g);
