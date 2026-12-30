import { Group, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry } from 'three/webgpu';
import type { Sim } from '../../../sim/sim.ts';
import { K, type Minos } from '../../../sim/guardians/minos.ts';
import { HANDS, M, side, type Hand } from '../../../sim/guardians/minos/plan.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import type { MinosPart } from '../minos.ts';
import { basis, Bones, fetchKing, Spring, Spring3, type King } from '../nimrod/body-rig.ts';
import { flesh, tellings, type Tellings } from './body-skin.ts';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (u: number) => { u = cl(u); return u * u * (3 - 2 * u); }, mix = (a: number, b: number, k: number) => a + (b - a) * k, UP = V(0, 1, 0), S = M.size, WRIST = S.hand * 0.62;
const FINGERS = [['Thumb', 0.9], ['Index', 0.72], ['Middle', 0.85], ['Ring', 1], ['Pinky', 1.15]] as const;
interface Arm { h: Hand; s: number; a: Vector3; e: Vector3; w: Vector3; q: Quaternion; shrug: Spring3; curl: number[]; wide: number; flinch: number; ids: { sh: number; up: number; fo: number; ha: number; f: number[][] } }

/** A king to the waist, and he cannot see: the crown is down over his eyes, so his head turns to what he hears and his hands feel before they strike. The rules say where his wrists, breast, ear and jaw are (`g.frame`); this is what it costs him to get there. */
class Body {
  readonly group = new Group(); private g: Minos; private b: Bones; private T: Tellings = tellings(); private meshes: Mesh[] = []; private time = 40; private last = -1; private fresh = true; private roar = 0; private pain = 0; private exact = 0;
  private lean = new Spring3(0.9, 0.5); private twist = new Spring(0.8, 0.5); private bow = new Spring(0.9, 0.5); private look = { yaw: new Spring(0.9, 0.55), pitch: new Spring(0.95, 0.5), roll: new Spring(0.7, 0.4) }; private jaw = new Spring(2.6, 0.5); private beard = [new Spring3(0.85, 0.3), new Spring3(0.7, 0.26), new Spring3(0.58, 0.22)]; private arms: Record<Hand, Arm>; private wasHead = V(); private headV = V();
  constructor(g: Minos, k: King) {
    this.g = g; const b = this.b = new Bones(k); for (const [n, geo] of k.mesh) { const m = new Mesh(geo, flesh(n, b.skin, this.T, k)); m.name = `minos-${n}`; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.meshes.push(m); this.group.add(m); }
    const arm = (h: Hand): Arm => { const q = h === 'L' ? 'Left' : 'Right'; return { h, s: side(h), a: V(), e: V(), w: V(), q: new Quaternion(), shrug: new Spring3(1.2, 0.55), curl: [0.3, 0.3, 0.3, 0.3, 0.3], wide: 0, flinch: 0, ids: { sh: b.id(`${q}Shoulder`), up: b.id(`${q}Arm`), fo: b.id(`${q}ForeArm`), ha: b.id(`${q}Hand`), f: FINGERS.map(([n]) => [1, 2, 3].map(i => b.id(`${q}${n}${i}`))) } }; }; this.arms = { L: arm('L'), R: arm('R') };
  }
  dispose() { for (const m of this.meshes) (m.material as { dispose(): void }).dispose(); }

  event(e: GuardianEvent) {
    const w = e.what, L = this.lean.v, hit = (x: number, y: number, z: number) => L.set(L.x + x, L.y + y, L.z + z), s = this.g.act ? side(this.g.act.hand) : 1, coin = Math.sin(this.time * 7) > 0 ? 1 : -1;
    if (w === 'gavel') { hit(s * 2, -7, 5); this.look.pitch.v -= 2; this.look.roll.v += s * 0.9; } else if (w === 'clap') { hit(0, -2, 6); this.look.pitch.v -= 1.4; }
    // A tail as long as a hall, and it is one nerve: whatever is done to it, his whole back answers.
    else if (w === 'cut' || w === 'wound') { this.pain = Math.min(1, this.pain + 0.4); this.look.pitch.v += 1.4; this.look.roll.v += coin * 1.3; hit(coin * 2, 1.4, -3); this.roar = Math.max(this.roar, 0.35); }
    else if (w === 'opened' || w === 'crushed') { this.pain = 1; this.roar = 1; } else if (w === 'topple' || w === 'lash') hit(coin * 3, -2, 2);
    else if (w.startsWith('seam-') || w.startsWith('gorge-') || w === 'weigh-loose') { this.pain = 1; this.roar = Math.max(this.roar, w === 'gorge-bite' ? 0 : 1); this.look.pitch.v += 3; this.look.roll.v += coin * 2; }
    else if (w === 'roar' || w === 'snarl' || w.startsWith('phase-')) this.roar = 1.4; else if (w === 'verdict' || w === 'gird') { this.roar = Math.max(this.roar, 0.7); hit(0, 3, -4); }
  }

  update(sim: Sim) {
    const now = sim.time, gone = this.last < 0 ? 0 : Math.max(0, now - this.last); this.last = now; if (this.fresh || gone > 0.25) { for (let i = 0; i < 50; i++) this.step(1 / 40, i === 49); this.fresh = false; } else this.step(gone, true);
  }
  private step(dt: number, show: boolean) {
    this.time += dt; this.roar *= Math.exp(-dt * 1.1); this.pain *= Math.exp(-dt * 0.9); this.trunk(dt); for (const h of HANDS) this.reach(this.arms[h], dt); this.face(dt); if (!show) return; this.b.bake(); const g = this.g, T = this.T; T.time.value = this.time; T.rime.value += ((g.sin === 'ice' ? 0.6 : 0) - T.rime.value) * (1 - Math.exp(-dt)); T.bled.value = Math.max(cl(g.wounds / K.duel.wounds) * 0.6, g.bitten || g.won ? 1 : 0, g.ride?.id === 'gorge' ? 0.7 : 0); T.mouth.value = cl(this.jaw.x / 0.5);
  }

  // --- the trunk ----
  private to = V(); private s = V(); private up = V(); private right = V(); private fwd = V(); private qc = new Quaternion(); private qh = new Quaternion(); private q = new Quaternion(); private q2 = new Quaternion(); private p = V(); private p2 = V(); private yaw = 0;
  private trunk(dt: number) {
    const g = this.g, F = g.frame, a = g.act, R = g.ride, to = this.to.set(0, 0, 0), t = this.time; let yaw = 0, bow = 0, f = 0.9, z = 0.5; const br = Math.sin(t * 1.25);
    to.y = br * 0.18; bow = br * 0.012;
    if (a?.kind === 'gavel') { const s = side(a.hand), u = sm(a.t / K.gavel.aim); if (a.t < K.gavel.aim) { to.set(-s * u, 1.7 * u, -3 * u); yaw = s * 0.3 * u; bow = -0.16 * u; } else { to.set(s, -2.2, 2.6); yaw = -s * 0.22; bow = 0.2; f = 3.2; } }
    else if (a?.kind === 'clap') { const u = sm(a.t / K.duel.clap); if (a.t < K.duel.clap - 0.1) { to.set(0, 1.2 * u, -2.2 * u); bow = -0.12 * u; } else { to.set(0, -1, 2.2); bow = 0.16; f = 3; } }
    else if (a?.kind === 'roar') { const u = sm(a.t / K.duel.roar); if (a.t < K.duel.roar) { to.set(0, 2 * u, -2.6 * u); bow = -0.26 * u; } else { to.set(Math.sin(t * 41) * 0.12, -0.8, 1.4); bow = 0.2; f = 2.6; } }
    else if (a) { const w = Math.sin(a.t * 2.6); to.set(2.2 * w, 0.4, -0.6); yaw = 0.2 * w; }
    else if (g.phase === 'judge' && g.stage === 'gird') { const u = sm(g.st / K.gird); to.set(0, 1.6 * Math.sin(u * 3.14), -1.6); yaw = (g.girds % 2 ? 1 : -1) * 0.34 * Math.sin(u * 3.14); bow = -0.14; } else if (g.phase === 'won') { yaw = 0.18 * Math.sin(t * 0.5); to.x = Math.sin(t * 0.63); }
    if (g.bitten > 0 && R) { to.set(Math.sin(t * 11) * 0.7, Math.sin(t * 13) * 0.5, Math.sin(t * 7) * 0.6); yaw = 0.16 * Math.sin(t * 6); f = 2; }
    const hold = R?.id === 'gorge' && R.step < 5 ? 1 : 0; this.exact += (hold - this.exact) * (1 - Math.exp(-dt * 7)); const k = 1 - this.exact, e = this.lean.step(to, dt, f, z); this.twist.step(yaw, dt, f, z); this.bow.step(bow, dt, f, z); this.yaw = F.yaw + this.twist.x * k;
    const l = F.lean, b = this.b, rest = b.k.rest, C = b.id('Chest'), H = b.id('Hips'), mid = this.s.set(F.base.x + l * Math.sin(F.yaw) + e.x * k, F.base.y + Math.sqrt(Math.max(9, S.shoulder ** 2 - l * l)) + e.y * k, F.base.z + l * Math.cos(F.yaw) + e.z * k);
    this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); const lean = this.up.set(mid.x - F.base.x, mid.y - F.base.y, mid.z - F.base.z).normalize(); this.fwd.crossVectors(this.right, lean).normalize(); lean.crossVectors(this.fwd, this.right); basis(this.right, lean, this.fwd, this.qc); this.q.setFromAxisAngle(this.p.set(1, 0, 0), this.bow.x); this.qc.multiply(this.q); this.qh.setFromAxisAngle(UP, this.yaw * 0.45);
    const cp = this.p2.set(rest[C].x, rest[C].y - S.shoulder, rest[C].z).applyQuaternion(this.qc).add(mid), hx = F.base.x, hy = F.base.y + rest[H].y, hz = F.base.z + rest[H].z; b.m[C].makeRotationFromQuaternion(this.qc).setPosition(cp); b.m[H].makeRotationFromQuaternion(this.qh).setPosition(hx, hy, hz);
    const L = Math.max(6, cp.y - hy), m1 = this.fwd.set(0, L, 0).applyQuaternion(this.qc), at = (n: string, u: number) => { const i = b.id(n), u2 = u * u, u3 = u2 * u, h1 = 2 * u3 - 3 * u2 + 1, h2 = u3 - 2 * u2 + u, h3 = 1 - h1, h4 = u3 - u2; this.q.slerpQuaternions(this.qh, this.qc, sm(u)); b.m[i].makeRotationFromQuaternion(this.q).setPosition(hx * h1 + cp.x * h3 + m1.x * h4, hy * h1 + L * h2 + cp.y * h3 + m1.y * h4, hz * h1 + cp.z * h3 + m1.z * h4); }; at('Spine1', 1 / 3); at('Spine2', 2 / 3);
  }

  // --- the arms ----
  private d = V(); private o = V(); private x = V(); private y = V(); private zz = V(); private at = V(); private tm = new Matrix4();
  private reach(A: Arm, dt: number) {
    const g = this.g, l = g.frame[A.h], a = g.act, s = A.s, b = this.b, R = b.k.rest, t = this.time, mine = a?.hand === A.h && a.kind === 'gavel', w = 1 - this.exact; const P = this.at.set(l.p.x, l.p.y, l.p.z); let yaw = l.yaw, pitch = l.pitch, roll = l.roll, curl = l.curl, wide = 0;
    if (mine && a.t < K.gavel.aim) { const u = sm(a.t / 0.8); P.y += 3.4 * u; P.z -= 5 * u; pitch += 0.4 * u; }
    // The hand he is not striking with feels along the air for whoever is there: a blind man's hand.
    else if (!mine && a?.kind !== 'clap' && !g.ride && g.phase !== 'judge') { P.x += Math.sin(t * 1.3 + s) * 1.6; P.y += Math.sin(t * 1.9 + s * 2) * 1.1; P.z += Math.sin(t * 1.1 + s * 3) * 1.4; pitch += 0.2 * Math.sin(t * 1.7 + s); curl += 0.16 * Math.sin(t * 2.3 + s); wide = 0.6; }
    if (g.phase === 'judge' && g.stage === 'gird') { wide = 1; curl = 0.05 + 0.1 * Math.sin(t * 5 + s); } if (a?.kind === 'roar') { P.x += s * 5 * sm(a.t / 0.8); P.y += 3 * sm(a.t / 0.8); wide = 1; curl = 0.35; }
    if (this.pain > 0.05) { P.y += 2.2 * this.pain * (mine ? 0 : 1); curl += 0.3 * this.pain + 0.06 * this.pain * Math.sin(t * 31 + s); } A.wide += (wide - A.wide) * (1 - Math.exp(-dt * 5)); curl = cl(curl, -0.05, 1);
    // The yoke goes with the arm: up behind it and out after it, as far as a blade of the shoulder goes, before a bone would have to stretch.
    const mid = this.s, c = Math.cos(this.yaw), q = Math.sin(this.yaw); A.a.set(mid.x + s * S.half * c, mid.y, mid.z - s * S.half * q); const far = this.d.subVectors(P, A.a), n = far.length(), over = Math.max(0, n - (S.upper + S.fore) * 0.93); far.multiplyScalar(Math.min(4, over) / Math.max(1, n)); far.y += cl((P.y - A.a.y) * 0.1, -0.6, 1.8) + 0.16 * Math.sin(t * 1.25); A.a.addScaledVector(A.shrug.step(far, dt, mine ? 3 : 1.4), w);
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw), f = this.x.set(sy * cp, sp, cy * cp), back = this.y.set(-sy * sp, cp, -cy * sp), th = this.zz.crossVectors(f, back).multiplyScalar(s), cr = Math.cos(roll), sr = Math.sin(roll); A.w.copy(P).addScaledVector(f, -WRIST); this.p.copy(back); back.multiplyScalar(cr).addScaledVector(th, -sr); th.multiplyScalar(cr).addScaledVector(this.p, sr); f.multiplyScalar(s); basis(f, back, th, A.q);
    const D = this.d.subVectors(A.w, A.a), len = Math.max(0.01, D.length()), kk = Math.max(1, len / (S.upper + S.fore) * 1.002), U = S.upper * kk, L = S.fore * kk, x = (U * U - L * L + len * len) / (2 * len), out = Math.sqrt(Math.max(0, U * U - x * x)); D.divideScalar(len); const o = this.o.set(s * 0.9, -0.5, -0.35); o.addScaledVector(D, -o.dot(D)).normalize(); A.e.copy(A.a).addScaledVector(D, x).addScaledVector(o, out);
    const thumb = this.p2.copy(th), bone = (i: number, from: Vector3, to: Vector3, rest: number, zx: Vector3) => { const X = this.x.subVectors(to, from), n = X.length(); X.multiplyScalar(s / n); const Z = this.zz.copy(zx).addScaledVector(X, -zx.dot(X)).normalize(), Y = this.y.crossVectors(Z, X); b.m[i].makeBasis(X.multiplyScalar(n / rest), Y, Z).setPosition(from); };
    this.p.copy(o).negate(); bone(A.ids.up, A.a, A.e, S.upper, this.p); this.p.copy(o).negate(); const X = this.fwd.subVectors(A.w, A.e).normalize(); this.p.addScaledVector(X, -this.p.dot(X)).normalize(); thumb.addScaledVector(X, -thumb.dot(X)); if (thumb.lengthSq() > 0.05) this.p.multiplyScalar(0.5).addScaledVector(thumb.normalize(), 0.5); bone(A.ids.fo, A.e, A.w, S.fore, this.p);
    const cI = b.id('Chest'), i = A.ids.sh, root = this.p.subVectors(R[i], R[cI]).applyMatrix4(b.m[cI]), v0 = this.p2.subVectors(R[A.ids.up], R[i]).applyQuaternion(this.qc).normalize(), v1 = this.fwd.subVectors(A.a, root).normalize(); this.q.setFromUnitVectors(v0, v1).multiply(this.qc); b.m[i].makeRotationFromQuaternion(this.q).setPosition(root);
    b.m[A.ids.ha].makeRotationFromQuaternion(A.q).setPosition(A.w); for (let k = 0; k < 5; k++) A.curl[k] += (curl + (A.wide > 0.1 ? 0.07 * Math.sin(t * 2.6 + k * 1.1 + s) : 0) - A.curl[k]) * (1 - Math.exp(-dt * (9 + k * 2.2))); this.fingers(b.m, A);
  }
  private e3 = V(); private qf = new Quaternion(); private qg = new Quaternion();
  private fingers(m: Matrix4[], A: Arm) {
    const R = this.b.k.rest, s = A.s, e = this.e3; for (let k = 0; k < 5; k++) { let pa = A.ids.ha; const c = A.curl[k], w = FINGERS[k][1], ids = A.ids.f[k]; for (let j = 0; j < 3; j++) {
      const i = ids[j], q = this.qf; if (k === 0) { if (j === 0) { q.setFromAxisAngle(e.set(1, 0, 0), c * 1.15); q.multiply(this.qg.setFromAxisAngle(e.set(0, 1, 0), s * (c * 0.35 - 0.1 - 0.45 * A.wide))); } else q.setFromAxisAngle(e.set(0, 1, 0), s * c * (j === 1 ? 0.95 : 0.8)); } else { const spread = (1 - c) * (2.6 - k) * (0.09 + 0.17 * A.wide); q.setFromAxisAngle(e.set(0, 0, 1), -s * (c * [1.42, 1.72, 1.05][j] * (0.9 + 0.1 * w) + (j === 0 ? -0.06 : 0.12))); if (j === 0) q.premultiply(this.qg.setFromAxisAngle(e.set(0, 1, 0), -s * spread)); }
      this.tm.makeRotationFromQuaternion(q).setPosition(e.subVectors(R[i], R[pa])); m[i].multiplyMatrices(m[pa], this.tm); pa = i; } }
  }

  // --- the head ----
  private face(dt: number) {
    const g = this.g, F = g.frame, b = this.b, R = b.k.rest, C = b.id('Chest'), H = b.id('Head'), J = b.id('Jaw'), n1 = b.id('Neck1'), n2 = b.id('Neck2'), mid = this.s, t = this.time, gx = F.gaze.x - mid.x, gy = F.gaze.y - mid.y - 5, gz = Math.max(4, F.gaze.z - mid.z - 3), e = this.e3, bite = g.bitten > 0 ? 1 : 0;
    // He listens: the ear goes to the sound first, and the face after it.
    const yaw = cl(Math.atan2(gx, gz), this.yaw - 1, this.yaw + 1) + 0.1 * Math.sin(t * 0.9), pitch = cl(Math.atan2(gy, Math.hypot(gx, gz)) * 0.7, -0.75, 0.6) + this.roar * 0.3, k = this.look, sh = this.roar * 0.022 + bite * 0.05; k.yaw.step(yaw, dt); k.pitch.step(pitch - bite * 0.2, dt); k.roll.step(cl(k.yaw.v * 0.12, -0.25, 0.25) + 0.09 * Math.sin(t * 0.6) + bite * 0.22 * Math.sin(t * 8), dt); k.pitch.x = cl(k.pitch.x, -0.85, 0.85); k.roll.x = cl(k.roll.x, -0.32, 0.32);
    const q = this.q; q.setFromAxisAngle(UP, k.yaw.x + Math.sin(t * 47) * sh); q.multiply(this.qg.setFromAxisAngle(e.set(1, 0, 0), -k.pitch.x + Math.sin(t * 39) * sh)); q.multiply(this.qg.setFromAxisAngle(e.set(0, 0, 1), k.roll.x)); const put = (i: number, pa: number, qq: Quaternion) => { e.subVectors(R[i], R[pa]).applyMatrix4(b.m[pa]); b.m[i].makeRotationFromQuaternion(qq).setPosition(e); };
    put(n1, C, this.qf.slerpQuaternions(this.qc, q, 0.3)); put(n2, n1, this.qf.slerpQuaternions(this.qc, q, 0.66)); put(H, n2, q); this.jaw.step(cl(F.jaw * 0.42 + this.roar * 0.3, 0, 0.62) + (this.roar > 0.2 ? Math.sin(t * 53) * 0.015 : 0), dt); this.qf.copy(q).multiply(this.qg.setFromAxisAngle(e.set(1, 0, 0), Math.max(-0.02, this.jaw.x))); put(J, H, this.qf);
    const hp = this.p.setFromMatrixPosition(b.m[H]); if (dt > 0) { this.d.subVectors(hp, this.wasHead).divideScalar(dt); if (this.d.lengthSq() > 3600) this.d.set(0, 0, 0); this.o.subVectors(this.d, this.headV).multiplyScalar(-0.016); this.headV.lerp(this.d, 1 - Math.exp(-dt * 12)); } this.wasHead.copy(hp); const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), ax = this.o.x * cy - this.o.z * sy + g.gale.x * 0.004, az = this.o.x * sy + this.o.z * cy, lean = Math.asin(cl(this.up.z * cy + this.up.x * sy, -0.9, 0.9)); let pa = J;
    for (let i = 0; i < 3; i++) { const sp = this.beard[i]; sp.v.x -= cl(az, -1, 1) * 0.55 * (i + 1); sp.v.z += cl(ax, -1, 1) * 0.55 * (i + 1); const w = 0.45 + 0.27 * i, x = sp.step(this.d.set(0, 0, 0), dt); x.x = cl(x.x, -0.5, 0.12); x.z = cl(x.z, -0.45, 0.45); this.qg.setFromAxisAngle(UP, mix(k.yaw.x, this.yaw, w)); this.qf.copy(this.qg).multiply(this.qg.setFromAxisAngle(this.d.set(1, 0, 0), Math.min(lean, 0.5) * 0.85 - 0.1 - 0.3 * cl(this.jaw.x / 0.5) + x.x)); this.qf.multiply(this.qg.setFromAxisAngle(this.d.set(0, 0, 1), x.z)); this.q2.copy(q).slerp(this.qf, w); const id = b.id(`Beard_${i}`); put(id, pa, this.q2); pa = id; }
  }
}

/** Until his own figure has come, he is cut from the same king as Nimrod, at his own measure. */
const STAND = S.shoulder / 17;
async function stand(): Promise<King> { const k = await fetchKing(), mesh = new Map<string, BufferGeometry>(); for (const n of ['skin', 'hand']) { const g = k.mesh.get(n)!.clone(); g.scale(STAND, STAND, STAND); mesh.set(n, g); } return { ...k, rest: k.rest.map(r => r.clone().multiplyScalar(STAND)), mesh }; }

export function minosBody(g: Minos): MinosPart {
  const root = new Group(); let body: Body | null = null, over = false; root.name = 'minos-body';
  stand().then(k => { if (over) return; body = new Body(g, k); root.add(body.group); }, e => console.error('Minos’ body could not be fetched', e));
  return { root, update(sim) { body?.update(sim); }, event(e) { body?.event(e); }, dispose() { over = true; body?.dispose(); } };
}
