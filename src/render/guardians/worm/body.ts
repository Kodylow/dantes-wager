import { BufferAttribute, Group, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, Vector3, type BufferGeometry, type Material } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import { HEADS, M } from '../../../sim/guardians/worm/plan.ts';
import type { Worm } from '../../../sim/guardians/worm.ts';
import type { Sim } from '../../../sim/sim.ts';
import { mx_noise_float } from '../../noise.ts';
import { loadScans, readScan } from '../../skins/scans.ts';
import type { Piece } from '../minos/body-bind.ts';
import { basis, Spring, Spring3 } from '../nimrod/body-rig.ts';
import type { WormPart } from '../worm.ts';
import { clear, cl, CUT, NAPE, rgb, sm, type Skull, V, worm, WORM } from './shared.ts';
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { abs, attribute, dot, float, Fn, mix, normalize, sin, cos, smoothstep, varying, vec3 } = T;

/** The hinge of the jaw in the skull's own frame, metres, and how wide it was grown open, radians. */
const HINGE = V(0, -1.25, -1.1), OPEN = 0.72;
/** Which points go with the jaw: what lies under a line from the hinge out through the middle of the open mouth. */
function jawed(g: BufferGeometry) {
  const P = g.getAttribute('position'), a = new Float32Array(P.count), way = Math.atan2(-1.75, 4.9); for (let i = 0; i < P.count; i++) { const y = P.getY(i) - HINGE.y, z = P.getZ(i) - HINGE.z, t = Math.atan2(y, z), x = Math.abs(P.getX(i)), r = Math.hypot(y, z), under = sm((way - t) / 0.16 + 0.5), back = sm((t + 1.95) / 0.75), mane = 1 - sm((x - 2.1) / 1.1); a[i] = t < 1.6 ? under * back * mane * sm(r / 0.9) : 0; } g.setAttribute('jaw', new BufferAttribute(a, 1)); return g;
}
/** What both pieces share: the sculpture's own colour and relief, the grain of a hide near by, and the rain on it. */
function hide(p: Piece, P: N, n: N, size: number) {
  void loadScans(); const base = T.texture(p.map, T.uv()).rgb, orm = T.texture(p.orm, T.uv()), w0 = T.pow(abs(n), vec3(4)), w = w0.div(w0.x.add(w0.y).add(w0.z)), a = readScan('rock', P, w, mx_noise_float(P.mul(0.4)).mul(0.5).add(0.5), size), lum = dot(a.c, vec3(0.3, 0.59, 0.11)), far = T.length(T.cameraPosition.sub(T.positionWorld)), close = smoothstep(34, 6, far), run = mx_noise_float(vec3(P.x.mul(1.1), P.y.mul(0.2).add(WORM.time.mul(0.5)), P.z.mul(1.1)));
  return { base, orm, lum, close, wet: smoothstep(-0.1, 0.35, run) };
}

/** Three heads from one sculpture, and the body they come out of when he gets up. */
class Body implements WormPart {
  readonly root = new Group(); private g: Worm; private S: Skull[]; private heads: Mesh[]; private trunk: Mesh; private last = -1; private jaws = HEADS.map(() => ({ jaw: T.uniform(0) as N, life: T.uniform(1) as N, hurt: T.uniform(0) as N }));
  private at = HEADS.map(() => new Spring3(1.7, 0.62)); private up = HEADS.map(() => V(0, 1, 0)); private bite = HEADS.map(() => new Spring(4.2, 0.42)); private nod = HEADS.map(() => new Spring3(1.5, 0.3)); private sway = new Spring3(0.55, 0.4); private lean = T.uniform(V()) as N; private rise = T.uniform(0) as N;
  constructor(g: Worm, S: Skull[]) {
    this.g = g; this.S = S; const K = worm(); jawed(K.head.geometry); this.heads = HEADS.map(i => { const m = new Mesh(K.head.geometry, this.face(K.head, i)); m.name = `worm-head-${i}`; m.matrixAutoUpdate = false; return m; }); this.trunk = new Mesh(K.body.geometry, this.flank(K.body)); this.trunk.name = 'worm-body'; for (const m of [...this.heads, this.trunk]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.root.add(m); } this.root.name = 'worm-body';
    HEADS.forEach(i => { const p = g.frame.heads[i].p; this.at[i].x.set(p.x, p.y, p.z); });
  }
  dispose() { for (const m of [...this.heads, this.trunk]) (m.material as Material).dispose(); }

  private face(p: Piece, i: number): MeshStandardNodeMaterial {
    const m = clear(new MeshStandardNodeMaterial({ side: 2 })), J = this.jaws[i], P = varying(T.positionGeometry) as N, NN = varying(T.normalGeometry) as N, jw = varying(attribute('jaw', 'float')) as N;
    m.positionNode = Fn(() => {
      const w = attribute('jaw', 'float'), a = J.jaw.oneMinus().mul(-OPEN).mul(w), c = cos(a), s = sin(a), q = T.positionGeometry.sub(vec3(HINGE.x, HINGE.y, HINGE.z)).toVar(), n = T.normalGeometry, y = q.y.mul(c).sub(q.z.mul(s)), z = q.z.mul(c).add(q.y.mul(s)); // The jaw goes up about its hinge.
      const p2 = vec3(q.x, y, z).add(vec3(HINGE.x, HINGE.y, HINGE.z)).toVar(), ear = smoothstep(2.6, 4.4, abs(T.positionGeometry.x)).mul(smoothstep(-1, 1.5, T.positionGeometry.y)), t = WORM.time.mul(3.1).add(i * 2); p2.y.addAssign(sin(t.add(T.positionGeometry.x.sign())).mul(0.22).mul(ear)); p2.addAssign(n.mul(mx_noise_float(T.positionGeometry.mul(0.5).add(vec3(0, t.mul(0.25), 0))).mul(0.09)));
      T.normalLocal.assign(vec3(n.x, n.y.mul(c).sub(n.z.mul(s)), n.z.mul(c).add(n.y.mul(s)))); return p2; })();
    const n = normalize(NN), h = hide(p, P, n, 1.1), red = h.base.r.sub(h.base.g.max(h.base.b)), inside = smoothstep(0.1, 0.22, red), hair = smoothstep(0.1, 0.03, red).mul(smoothstep(0.32, 0.12, dot(h.base, vec3(0.33))));
    m.colorNode = h.base.mul(mix(float(1), h.lum.mul(1.4).add(0.45), h.close.mul(0.6))).mul(mix(vec3(1), vec3(0.72, 0.66, 0.6), hair)).mul(J.life.mul(0.35).add(0.65)); m.roughnessNode = mix(mix(h.orm.g.max(0.35), float(0.3), h.wet.mul(0.6)), float(0.2), inside.mul(0.8)); m.metalnessNode = float(0); m.aoNode = h.orm.r.mul(0.8).add(0.2); m.normalNode = T.normalMap(T.texture(p.normal, T.uv()), T.vec2(1.3, 1.3)).mul(T.faceDirection);
    // "Red eyes he has" (6.16).
    const e = (s: number) => T.length(P.sub(vec3(1.175 * s + 0.227, 0.92, 1.08)).mul(vec3(1, 1.1, 0.7))), eye = smoothstep(0.62, 0.3, e(1).min(e(-1))), glow = smoothstep(0.16, 0.42, red).mul(eye), beat = mx_noise_float(vec3(WORM.time.mul(1.7), i * 7, 0)).mul(0.25).add(0.9); m.emissiveNode = vec3(1, 0.05, 0.018).mul(glow.mul(9).add(eye.mul(0.02))).mul(J.life).mul(beat).add(vec3(0.5, 0.03, 0.02).mul(inside).mul(J.jaw).mul(0.05)); void jw; m.name = `worm:head${i}`; return m;
  }
  private flank(p: Piece): MeshStandardNodeMaterial {
    const m = new MeshStandardNodeMaterial({ side: 2 }), P = varying(T.positionGeometry) as N, NN = varying(T.normalGeometry) as N, W = varying(vec3(0)) as N;
    m.positionNode = Fn(() => {
      const q = T.positionGeometry, n = T.normalGeometry, t = WORM.time, high = q.y.add(5).div(34).clamp(0, 1.2), ribs = smoothstep(9, 15, q.y).mul(smoothstep(27, 21, q.y)).mul(smoothstep(-22, -12, q.z)).mul(smoothstep(8, 0, q.z)), breath = sin(t.mul(1.35)).mul(0.28).mul(ribs), shiver = sin(t.mul(17).add(q.z.mul(0.24))).mul(WORM.shake).mul(0.5).mul(high);
      // His paws keep their ground and all the rest of him goes with his weight. Getting up, he comes forelegs first, as a dog does.
      const late = smoothstep(0, 1, this.rise.mul(1.5).sub(smoothstep(6, -44, q.z).mul(0.5)).clamp(0, 1)), o = q.add(n.mul(breath)).add(this.lean.mul(high)).add(vec3(shiver, 0, 0)).add(vec3(0, late.oneMinus().mul(-37), 0)); W.assign(o); T.normalLocal.assign(n); return o; })();
    const n = normalize(NN), h = hide(p, P, n, 2.6), mud = smoothstep(0.1, 0.75, n.y.add(mx_noise_float(P.mul(0.35)).mul(0.6))).mul(0.75), low = smoothstep(4, -5, W.y).mul(0.6); m.colorNode = mix(h.base.mul(mix(float(1), h.lum.mul(1.5).add(0.4), h.close.mul(0.75).add(0.1))).mul(vec3(1.12, 1.02, 0.94)), mix(rgb(0x0e0b09), rgb(0x3b322a), h.lum), mud.max(low)); m.roughnessNode = mix(h.orm.g.max(0.4), float(0.3), h.wet.mul(0.65)); m.metalnessNode = float(0); m.aoNode = h.orm.r.mul(0.75).add(0.25); m.normalNode = T.normalMap(T.texture(p.normal, T.uv()), T.vec2(1.3, 1.3)).mul(T.faceDirection); m.name = 'worm:body'; return m;
  }

  event(e: GuardianEvent) {
    const w = e.what, g = this.g, a = g.acts, kick = (i: number, x: number, y: number, z: number) => this.nod[i].v.add(this.o.set(x, y, z));
    if (w === 'torn') for (const q of a) if (q.got >= 0) { kick(q.got, 5, 3, 6); this.jaws[q.got].hurt.value = 1; } if (w === 'cut') for (const q of a) if (q.kind === 'bite' && q.hit) { kick(q.head, Math.sin(g.since * 9) * 3, 1.6, 2); this.jaws[q.head].hurt.value = 0.6; }
    if (w === 'bite' || w === 'fangs') for (const q of a) if (q.kind === w) kick(q.head, 0, -4, 0); if (w === 'shake' || w === 'field-goes') this.sway.v.set(6, 3, 2); if (w === 'yank') this.sway.v.set(0, 4, 9); if (w === 'earth-ram') for (const i of HEADS) kick(i, 4, -5, 3);
  }

  private o = V(); private z = V(); private x = V(); private y = V(); private q = new Quaternion(); private r = new Quaternion(); private to = V();
  update(sim: Sim) {
    const g = this.g, F = g.frame, dt = this.last < 0 || sim.time - this.last > 0.25 ? 1 : Math.max(0, sim.time - this.last), t = g.since; this.last = sim.time;
    for (const i of HEADS) {
      const h = F.heads[i], S = this.S[i], J = this.jaws[i], fast = g.acts.some(a => a.head === i && a.kind !== 'swallow') || !!g.ride || g.phase === 'wake', s = this.at[i]; if (dt >= 1 || h.p.y < -7 && Math.hypot(s.x.x - h.p.x, s.x.z - h.p.z) > 8) { s.x.set(h.p.x, h.p.y, h.p.z); s.v.set(0, 0, 0); } else s.step(this.to.set(h.p.x, h.p.y, h.p.z), dt, fast ? 6.5 : 1.7, fast ? 0.85 : 0.62);
      const nod = this.nod[i]; if (dt < 1) nod.step(this.to.set(0, 0, 0), dt, 1.5, 0.28); const life = h.life > 0.5 ? 1 : 0.15, idle = life * (fast ? 0.25 : 1);
      this.z.set(h.d.x + 0.13 * Math.sin(t * 0.8 + i * 2.3) * idle + nod.x.x * 0.12, h.d.y + 0.09 * Math.sin(t * 1.27 + i) * idle + nod.x.y * 0.12, h.d.z + nod.x.z * 0.06).normalize(); const U = this.up[i];
      // Which way is up for him: the world's, unless he looks straight up, and then his brow goes to the back of him; or down, and then what it was before.
      const level = 1 - sm((Math.abs(this.z.y) - 0.72) / 0.22); U.lerp(this.y.set(0, 1, 0), level * Math.min(1, dt * 7)).lerp(this.o.set(0, 0, -1), this.z.y > 0 ? (1 - level) * Math.min(1, dt * 7) : 0).addScaledVector(this.z, -U.dot(this.z)); if (U.lengthSq() < 0.01) U.set(0, 0, this.z.y > 0 ? -1 : 1).addScaledVector(this.z, -U.dot(this.z)); U.normalize(); this.x.crossVectors(U, this.z); basis(this.x, U, this.z, this.q); this.q.multiply(this.r.setFromAxisAngle(this.o.set(0, 0, 1), h.roll + 0.1 * Math.sin(t * 0.7 + i * 1.9) * idle + nod.x.x * 0.1));
      const m = this.heads[i].matrix.makeRotationFromQuaternion(this.q).setPosition(s.x); this.heads[i].matrixWorldNeedsUpdate = true; S.m.copy(m); S.way.copy(NAPE).applyQuaternion(this.q); S.neck.copy(s.x).addScaledVector(S.way, CUT); const jaw = this.bite[i]; if (dt >= 1) jaw.x = h.jaw; else jaw.step(h.jaw, dt); S.jaw = cl(jaw.x / 1.2, -0.02, 1.12); J.jaw.value = S.jaw; J.life.value += ((h.life > 0.5 ? 1 : 0.04) - J.life.value) * Math.min(1, dt * 3); J.hurt.value *= Math.exp(-dt * 2);
      this.heads[i].visible = !(g.phase === 'won' && g.pt > 3);
    }
    const act = g.act; this.to.set(1.1 * Math.sin(t * 0.55), 0.35 * Math.sin(t * 1.35), 0.8 * Math.cos(t * 0.43)); if (act?.kind === 'yank') this.to.z += act.t < 1 ? -2 : 3; if (dt < 1) this.sway.step(this.to, dt); this.lean.value.copy(this.sway.x).multiplyScalar(g.phase === 'back' || g.ride?.id === 'earth' ? 0.3 : 1); this.rise.value = F.up; this.trunk.visible = F.up > 0.001; void M;
  }
}
export const wormBody = (g: Worm, S: Skull[]): WormPart => new Body(g, S);
void Matrix4; void Vector3;
