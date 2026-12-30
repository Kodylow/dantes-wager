import { Group, Matrix4, Mesh, Quaternion, Vector3 } from 'three/webgpu';
import { K, type Charon } from '../../../sim/guardians/charon.ts';
import { HANDS, M, side, type Hand } from '../../../sim/guardians/charon/plan.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { CharonPart } from '../charon.ts';
import { basis, Bones, Spring, Spring3 } from '../nimrod/body-rig.ts';
import { fetchCharon, HAND, type Figure } from './body-bind.ts';
import { hide, tellings, type Tellings } from './body-skin.ts';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (u: number) => { u = cl(u); return u * u * (3 - 2 * u); }, UP = V(0, 1, 0), X1 = V(1), Y1 = V(0, 1, 0), Z1 = V(0, 0, 1), S = M.size, WRIST = 2.7;
interface Arm { h: Hand; s: number; a: Vector3; e: Vector3; w: Vector3; q: Quaternion; shrug: Spring3; curl: number; tips: number; ids: { sh: number; up: number; fo: number; ha: number; f: number[] } }
/** Where the picture of the flames and of what hangs in his beard can find him. */
export interface Ferryman { head: Matrix4; ready: boolean; breast: Vector3 }

/** The rules say where his palms, breast, eyes and jaw are (`g.frame`); this is what it costs an old man of thirty metres to get there: his weight goes before the blow and after it, his hair comes later still. */
class Body {
  readonly group = new Group(); private g: Charon; private b: Bones<Figure>; private T: Tellings = tellings(); private meshes: Mesh[] = []; private time = 40; private last = -1; private fresh = true; private cry = 0; private pain = 0; private out: Ferryman;
  private lean = new Spring3(0.85, 0.5); private twist = new Spring(0.75, 0.5); private bow = new Spring(0.85, 0.5); private look = { yaw: new Spring(0.95, 0.55), pitch: new Spring(1, 0.5), roll: new Spring(0.7, 0.4) }; private jaw = new Spring(2.4, 0.5); private locks = { Beard: [new Spring3(0.8, 0.28), new Spring3(0.62, 0.24), new Spring3(0.5, 0.2)], Mane: [new Spring3(0.75, 0.3), new Spring3(0.56, 0.24), new Spring3(0.46, 0.2)] }; private arms: Record<Hand, Arm>; private wasHead = V(); private headV = V();
  constructor(g: Charon, k: Figure, out: Ferryman) {
    this.g = g; this.out = out; const b = this.b = new Bones(k); for (const [n, p] of Object.entries(k.pieces)) { const m = new Mesh(p.geometry, hide(n, p, b.skin, this.T)); m.name = `charon-${n}`; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.meshes.push(m); this.group.add(m); }
    const arm = (h: Hand): Arm => { const q = h === 'L' ? 'Left' : 'Right'; return { h, s: side(h), a: V(), e: V(), w: V(), q: new Quaternion(), shrug: new Spring3(1.1, 0.55), curl: 0.4, tips: 0.4, ids: { sh: b.id(`${q}Shoulder`), up: b.id(`${q}Arm`), fo: b.id(`${q}ForeArm`), ha: b.id(`${q}Hand`), f: ['Fingers', 'Tips', 'Thumb', 'ThumbTip'].map(n => b.id(q + n)) } }; }; this.arms = { L: arm('L'), R: arm('R') };
  }
  dispose() { for (const m of this.meshes) (m.material as { dispose(): void }).dispose(); }

  event(e: GuardianEvent) {
    const w = e.what, L = this.lean.v, hit = (x: number, y: number, z: number) => L.set(L.x + x, L.y + y, L.z + z), coin = Math.sin(this.time * 7) > 0 ? 1 : -1;
    if (w === 'chop' || w === 'pike' || w === 'hull') { hit(0, -6, 5); this.look.pitch.v -= 1.8; } else if (w === 'sweep' || w === 'swat' || w === 'rake') { this.twist.v += (this.g.act?.dir ?? 1) * 0.9; hit(0, -2, 3); } else if (w === 'fist' || w === 'grab' || w === 'rung') { hit(coin, -4, 4); this.look.pitch.v -= 1; } else if (w === 'mast-hit') { hit(-(this.g.act?.dir ?? 1) * 4, 1, -2); this.twist.v -= 0.6; }
    else if (w === 'turned') { hit(coin * 3, 4, -8); this.pain = 0.6; this.look.pitch.v += 2; } else if (w === 'cut') { this.pain = Math.min(1, this.pain + 0.35); this.look.roll.v += coin; hit(coin * 1.5, 1, -2); }
    else if (w === 'cry' || w === 'stands' || w === 'halves' || w.startsWith('phase-')) this.cry = 1.3; else if (w.startsWith('stave-')) { this.pain = 1; this.cry = Math.max(this.cry, 0.9); this.look.pitch.v += 2; this.look.roll.v += coin * 1.6; }
  }

  update(sim: Sim) { const now = sim.time, gone = this.last < 0 ? 0 : Math.max(0, now - this.last); this.last = now; if (this.fresh || gone > 0.25) { for (let i = 0; i < 50; i++) this.step(1 / 40, i === 49); this.fresh = false; } else this.step(gone, true); }
  private step(dt: number, show: boolean) {
    this.time += dt; this.cry *= Math.exp(-dt * 1.1); this.pain *= Math.exp(-dt * 0.9); this.trunk(dt); for (const h of HANDS) this.reach(this.arms[h], dt); this.face(dt); if (!show) return; this.b.bake(); const g = this.g, T = this.T, k = 1 - Math.exp(-dt * 3); T.time.value = this.time; T.water.value = g.flood; T.fury.value = this.cry + this.pain * 0.5;
    // "Quieted were the fleecy cheeks" (3.97): the coals sink, but they do not go out. The wheel Dante has put out stays dark.
    const burn = 1 - 0.7 * g.stilled; T.coals[0].value += ((g.wheels > 1 ? burn : 0.05) - T.coals[0].value) * k; T.coals[1].value += (burn - T.coals[1].value) * k; this.out.head.copy(this.b.m[this.b.id('Head')]); this.out.breast.copy(this.s); this.out.ready = true;
  }

  // --- the trunk ----
  private to = V(); private s = V(); private up = V(); private right = V(); private fwd = V(); private qc = new Quaternion(); private qh = new Quaternion(); private q = new Quaternion(); private p = V(); private p2 = V(); private yaw = 0;
  private trunk(dt: number) {
    const g = this.g, F = g.frame, a = g.act, t = this.time, to = this.to.set(0, 0, 0), calm = 1 - g.stilled * 0.6; let yaw = 0, bow = 0, f = 0.85, z = 0.5; const br = Math.sin(t * 1.15); to.y = br * 0.16; bow = br * 0.012;
    const wind = (u: number, back: number, turn: number) => { to.set(-turn * 1.4 * u, 1.5 * u, -back * u); yaw = -turn * 0.3 * u; bow = -0.16 * u; }, throwIn = (turn: number) => { to.set(turn, -2, 2.4); yaw = turn * 0.24; bow = 0.22; f = 2.8; };
    if (a?.kind === 'sweep') { const u = a.t / K.sweep.tell; if (u < 1) { yaw = a.dir * 0.42 * sm(u); to.x = a.dir * 1.6 * sm(u); } else { yaw = cl(a.u * 0.5, -0.4, 0.4); to.x = a.dir * -1.2; f = 1.8; } }
    else if (a?.kind === 'chop') { if (a.t < K.chop.tell) wind(sm(a.t / K.chop.tell), 3, 0); else throwIn(0); } else if (a?.kind === 'pike') { if (a.t < K.pike.tell) wind(sm(a.t / K.pike.tell), 2.4, 1); else throwIn(-1); }
    else if (a?.kind === 'swat' || a?.kind === 'rake') { const T0 = a.kind === 'swat' ? K.swat.tell : K.keel.rake; if (a.t < T0) wind(sm(a.t / T0), 1.4, a.dir); else throwIn(a.dir * 1.4); } else if (a?.kind === 'heave' || a?.kind === 'rock') { to.set(0, Math.sin(t * 9) * 0.2, -1.6); bow = 0.12 + 0.03 * Math.sin(t * 13); f = 1.6; }
    else if (a?.kind === 'fist' || a?.kind === 'grab') { const T0 = a.kind === 'grab' ? K.grab.tell : g.phase === 'halves' ? K.rung.tell : a.dir < 0 ? K.keel.quick : K.keel.tell, s = side(a.hand); if (a.t < T0 && !a.stuck) wind(sm(a.t / T0), 2, -s); else throwIn(-s); }
    else if (g.ride?.id === 'stave') { to.set(Math.sin(t * 7) * 0.5, Math.sin(t * 9) * 0.4, Math.sin(t * 5) * 0.5); yaw = 0.12 * Math.sin(t * 4); f = 1.8; } else { yaw = 0.07 * Math.sin(t * 0.53) * calm; to.x = 0.7 * Math.sin(t * 0.53 + 0.6) * calm; }
    const e = this.lean.step(to, dt, f, z); this.twist.step(yaw, dt, f, z); this.bow.step(bow, dt, f, z); this.yaw = F.yaw + this.twist.x; const l = F.lean, b = this.b, rest = b.k.rest, C = b.id('Chest'), H = b.id('Hips');
    const mid = this.s.set(F.base.x + l * Math.sin(F.yaw) + e.x * Math.cos(F.yaw) + e.z * Math.sin(F.yaw), F.base.y + Math.sqrt(Math.max(9, S.shoulder ** 2 - l * l)) + e.y, F.base.z + l * Math.cos(F.yaw) - e.x * Math.sin(F.yaw) + e.z * Math.cos(F.yaw));
    this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); const lean = this.up.set(mid.x - F.base.x, mid.y - F.base.y, mid.z - F.base.z).normalize(); this.fwd.crossVectors(this.right, lean).normalize(); lean.crossVectors(this.fwd, this.right); basis(this.right, lean, this.fwd, this.qc); this.qc.multiply(this.q.setFromAxisAngle(X1, this.bow.x)); this.qh.setFromAxisAngle(UP, F.yaw + this.twist.x * 0.35);
    const cp = this.p2.set(0, rest[C].y - S.shoulder, 0).applyQuaternion(this.qc).add(mid), hx = F.base.x, hy = F.base.y, hz = F.base.z; b.m[C].makeRotationFromQuaternion(this.qc).setPosition(cp); b.m[H].makeRotationFromQuaternion(this.qh).setPosition(hx, hy, hz);
    const L = Math.max(5, cp.y - hy), m1 = this.fwd.set(0, L, 0).applyQuaternion(this.qc), at = (n: string, u: number) => { const i = b.id(n), u2 = u * u, u3 = u2 * u, h1 = 2 * u3 - 3 * u2 + 1, h2 = u3 - 2 * u2 + u, h3 = 1 - h1, h4 = u3 - u2; this.q.slerpQuaternions(this.qh, this.qc, sm(u)); b.m[i].makeRotationFromQuaternion(this.q).setPosition(hx * h1 + cp.x * h3 + m1.x * h4, hy * h1 + L * h2 + cp.y * h3 + m1.y * h4, hz * h1 + cp.z * h3 + m1.z * h4); }; at('Spine1', 1 / 3); at('Spine2', 2 / 3);
  }

  // --- the arms ----
  private d = V(); private o = V(); private x = V(); private y = V(); private zz = V(); private at = V(); private tm = new Matrix4(); private e3 = V(); private qf = new Quaternion(); private qg = new Quaternion();
  private reach(A: Arm, dt: number) {
    const g = this.g, l = g.frame[A.h], s = A.s, b = this.b, R = b.k.rest, t = this.time, P = this.at.set(l.p.x, l.p.y, l.p.z), gripping = l.curl > 0.8; let curl = l.curl; if (this.pain > 0.05 && !gripping) { P.y += 1.6 * this.pain; curl += 0.25 * this.pain * Math.sin(t * 23 + s); }
    const mid = this.s, c = Math.cos(this.yaw), q = Math.sin(this.yaw); A.a.set(mid.x + s * S.half * c, mid.y, mid.z - s * S.half * q); const far = this.d.subVectors(P, A.a), n = far.length(), over = Math.max(0, n - (S.upper + S.fore) * 0.93); far.multiplyScalar(Math.min(3.6, over) / Math.max(1, n)); far.y += cl((P.y - A.a.y) * 0.1, -0.6, 1.6) + 0.14 * Math.sin(t * 1.15); A.a.add(A.shrug.step(far, dt, gripping ? 3 : 1.6));
    // A hand on the oar lies across it: the fingers go round the shaft, and the forearm comes to it from his shoulder.
    const f = this.x, back = this.y, th = this.zz, shaft = g.tip.d, held = gripping && Math.abs(shaft.x) + Math.abs(shaft.y) + Math.abs(shaft.z) > 0.1 && this.near(P); 
    if (held) { th.set(shaft.x, shaft.y, shaft.z).normalize(); back.subVectors(P, A.a); f.copy(back).addScaledVector(th, -back.dot(th)).normalize(); back.crossVectors(th, f).multiplyScalar(s); if (back.y < -0.2) { back.negate(); th.negate(); } A.w.copy(P).addScaledVector(f, -WRIST * 0.8).addScaledVector(back, 0.7); }
    else { const cp = Math.cos(l.pitch), sp = Math.sin(l.pitch), cy = Math.cos(l.yaw), sy = Math.sin(l.yaw), cr = Math.cos(l.roll), sr = Math.sin(l.roll); f.set(sy * cp, sp, cy * cp); back.set(-sy * sp, cp, -cy * sp); th.crossVectors(f, back).multiplyScalar(s); this.p.copy(back); back.multiplyScalar(cr).addScaledVector(th, -sr); th.multiplyScalar(cr).addScaledVector(this.p, sr); A.w.copy(P).addScaledVector(f, -WRIST); }
    f.multiplyScalar(s); th.crossVectors(f, back); basis(f, back, th, this.qf); A.q.slerp(this.qf, 1 - Math.exp(-dt * 16));
    const D = this.d.subVectors(A.w, A.a), len = Math.max(0.01, D.length()), kk = Math.max(1, len / (S.upper + S.fore) * 1.002), U = S.upper * kk, L = S.fore * kk, x = (U * U - L * L + len * len) / (2 * len), out = Math.sqrt(Math.max(0, U * U - x * x)); D.divideScalar(len); const o = this.o.set(c * s * 0.9 - q * 0.35, -0.55, -q * s * 0.9 - c * 0.35); o.addScaledVector(D, -o.dot(D)).normalize(); A.e.copy(A.a).addScaledVector(D, x).addScaledVector(o, out);
    const thumb = this.p2.set(0, 0, 1).applyQuaternion(A.q), bone = (i: number, from: Vector3, to: Vector3, long: number, zx: Vector3) => { const X = this.x.subVectors(to, from), n = X.length(); X.multiplyScalar(s / n); const Z = this.zz.copy(zx).addScaledVector(X, -zx.dot(X)).normalize(), Y = this.y.crossVectors(Z, X); b.m[i].makeBasis(X.multiplyScalar(n / long), Y, Z).setPosition(from); };
    this.p.copy(o).negate(); bone(A.ids.up, A.a, A.e, S.upper, this.p); this.p.copy(o).negate(); const X = this.fwd.subVectors(A.w, A.e).normalize(); this.p.addScaledVector(X, -this.p.dot(X)).normalize(); thumb.addScaledVector(X, -thumb.dot(X)); if (thumb.lengthSq() > 0.05) this.p.multiplyScalar(0.5).addScaledVector(thumb.normalize(), 0.5); bone(A.ids.fo, A.e, A.w, S.fore, this.p);
    const cI = b.id('Chest'), i = A.ids.sh, root = this.p.subVectors(R[i], R[cI]).applyMatrix4(b.m[cI]), v0 = this.p2.subVectors(R[A.ids.up], R[i]).applyQuaternion(this.qc).normalize(), v1 = this.fwd.subVectors(A.a, root).normalize(); this.q.setFromUnitVectors(v0, v1).multiply(this.qc); b.m[i].makeRotationFromQuaternion(this.q).setPosition(root); b.m[A.ids.ha].makeRotationFromQuaternion(A.q).setPosition(A.w);
    // The claw was grown half shut: 0.45 is how it was, less opens it and 1 shuts it on a shaft or into a fist.
    A.curl += (curl - A.curl) * (1 - Math.exp(-dt * 11)); A.tips += (curl - A.tips) * (1 - Math.exp(-dt * 7)); const bend = (i: number, pa: number, at: Vector3, less: Vector3 | null, qq: Quaternion) => { const p = this.e3.copy(at); if (less) p.sub(less); this.tm.makeRotationFromQuaternion(qq).setPosition(p); b.m[i].multiplyMatrices(b.m[pa], this.tm); }, H = HAND[A.h], live = Math.sin(t * 2.1 + s) * 0.06 * (gripping ? 0 : 1), c1 = A.curl - 0.45 + live, c2 = A.tips - 0.45 + live;
    bend(A.ids.f[0], A.ids.ha, H[0], null, this.qf.setFromAxisAngle(Z1, -s * c1 * 1.5)); bend(A.ids.f[1], A.ids.f[0], H[1], H[0], this.qf.setFromAxisAngle(Z1, -s * c2 * 1.7)); bend(A.ids.f[2], A.ids.ha, H[2], null, this.qf.setFromAxisAngle(Z1, -s * c1 * 0.7).multiply(this.qg.setFromAxisAngle(Y1, s * c1 * 0.7))); bend(A.ids.f[3], A.ids.f[2], H[3], H[2], this.qf.setFromAxisAngle(Y1, s * c2 * 0.9));
  }
  /** Whether a hand is on the oar at all. */
  private near(P: Vector3) { const T = this.g.tip, d = this.o.set(P.x - T.p.x, P.y - T.p.y, P.z - T.p.z), k = d.x * T.d.x + d.y * T.d.y + d.z * T.d.z; return Math.hypot(d.x - T.d.x * k, d.y - T.d.y * k, d.z - T.d.z * k) < 2; }

  // --- the head, and all that hair ----
  private face(dt: number) {
    const g = this.g, F = g.frame, b = this.b, R = b.k.rest, C = b.id('Chest'), H = b.id('Head'), N = b.id('Neck'), mid = this.s, t = this.time, gx = F.gaze.x - mid.x, gy = F.gaze.y - mid.y - 3.4, gz = F.gaze.z - mid.z, c = Math.cos(this.yaw), q0 = Math.sin(this.yaw), ahead = Math.max(3, gx * q0 + gz * c), aside = gx * c - gz * q0, e = this.e3, held = g.ride?.id === 'stave' && (g.ride.step === 4 || g.ride.step === 3) ? 1 : 0;
    const yaw = cl(Math.atan2(aside, ahead), -1, 1) * (1 - 0.6 * g.stilled) + 0.07 * Math.sin(t * 0.8), pitch = cl(Math.atan2(gy, Math.hypot(aside, ahead)) * 0.75, -0.8, 0.5) * (1 - held) + this.cry * 0.28 - g.stilled * 0.35, k = this.look, sh = this.cry * 0.02 + held * 0.04;
    k.yaw.step(this.yaw + yaw * (1 - held) + held * 0.35 * Math.sin(t * 5), dt); k.pitch.step(pitch, dt); k.roll.step(cl(k.yaw.v * 0.1, -0.25, 0.25) + 0.07 * Math.sin(t * 0.6) + held * 0.24 * Math.sin(t * 6.3), dt); k.pitch.x = cl(k.pitch.x, -0.85, 0.7); k.roll.x = cl(k.roll.x, -0.32, 0.32);
    const q = this.q; q.setFromAxisAngle(UP, k.yaw.x + Math.sin(t * 47) * sh); q.multiply(this.qg.setFromAxisAngle(X1, -k.pitch.x + Math.sin(t * 39) * sh)); q.multiply(this.qg.setFromAxisAngle(Z1, k.roll.x)); const put = (i: number, pa: number, qq: Quaternion) => { e.subVectors(R[i], R[pa]).applyMatrix4(b.m[pa]); b.m[i].makeRotationFromQuaternion(qq).setPosition(e); };
    put(N, C, this.qf.slerpQuaternions(this.qc, q, 0.45)); put(H, N, q); this.jaw.step(cl(F.jaw * 0.3 + this.cry * 0.2, 0, 0.4), dt);
    const hp = this.p.setFromMatrixPosition(b.m[H]); if (dt > 0) { this.d.subVectors(hp, this.wasHead).divideScalar(dt); if (this.d.lengthSq() > 3600) this.d.set(0, 0, 0); this.o.subVectors(this.d, this.headV).multiplyScalar(-0.016); this.headV.lerp(this.d, 1 - Math.exp(-dt * 12)); } this.wasHead.copy(hp); const ax = this.o.x * c - this.o.z * q0 + 0.0035 * Math.sin(t * 1.7), az = this.o.x * q0 + this.o.z * c + 0.004 * Math.sin(t * 1.3 + 1), lean = Math.asin(cl(this.up.z * c + this.up.x * q0, -0.9, 0.9));
    // Hair hangs from the head and lies on the breast: it stays where the earth pulls it while the head goes, and it swings on.
    for (const n of ['Beard', 'Mane'] as const) { let pa = H; const front = n === 'Beard'; for (let i = 0; i < 3; i++) { const sp = this.locks[n][i]; sp.v.x -= cl(az, -1, 1) * 0.5 * (i + 1); sp.v.z += cl(ax, -1, 1) * 0.5 * (i + 1); const w = 0.4 + 0.27 * i, x = sp.step(this.d.set(0, 0, 0), dt); x.x = cl(x.x, front ? -0.5 : -0.12, front ? 0.12 : 0.5); x.z = cl(x.z, -0.4, 0.4); this.qf.setFromAxisAngle(UP, k.yaw.x + (this.yaw - k.yaw.x) * w).multiply(this.qg.setFromAxisAngle(X1, Math.min(lean, 0.5) * (front ? 0.6 : 0.95) + (front ? 0.02 - this.jaw.x * 0.2 : 0) + x.x)).multiply(this.qg.setFromAxisAngle(Z1, x.z)); const qq = this.qh.copy(q).slerp(this.qf, w); if (front && i === 0) qq.multiply(this.qg.setFromAxisAngle(X1, this.jaw.x)); const id = b.id(`${n}${i}`); put(id, pa, qq); pa = id; } }
  }
}

export function charonBody(g: Charon, out: Ferryman): CharonPart {
  const root = new Group(); let body: Body | null = null, over = false; root.name = 'charon-body';
  fetchCharon().then(k => { if (over) return; body = new Body(g, k, out); root.add(body.group); }, e => console.error('Charon’s body could not be fetched', e));
  return { root, update(sim) { body?.update(sim); }, event(e) { body?.event(e); }, dispose() { over = true; body?.dispose(); } };
}
