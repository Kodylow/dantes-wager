import { AdditiveBlending, CylinderGeometry, DoubleSide, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Quaternion, SphereGeometry, TetrahedronGeometry, Vector3 } from 'three/webgpu';
import { float, positionWorld, uv, vec3 } from 'three/tsl';
import type { Sim } from '../../sim/sim.ts';
import { rng } from '../../sim/math.ts';
import type { Cerberus, Head } from '../../sim/guardians/cerberus.ts';
import type { GuardianEvent } from '../../sim/guardians/index.ts';
import type { GuardianRig } from './index.ts';
import type { Sculpt } from './sculpt.ts';
import { bodyClay, claws, clot, EYE, headClay, LEG, NECK, neckEnd, neckRoot, OPEN, TAIL, tailAt, teeth } from './cerberus/clay.ts';
import { mx_noise_float } from '../noise.ts';

const V = (p: readonly number[]) => new Vector3(p[0], p[1], p[2]), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
interface Foot { name: string; front: boolean; s: number; at: Vector3; from: Vector3; to: Vector3; u: number; dur: number; plant: Vector3; yaw: number }
interface Bit { p: Vector3; v: Vector3; life: number; size: number; long: number }

/** Bones follow the sim: skulls go exactly where it says, necks and body reach after them, feet stay where they are planted. */
class Rig implements GuardianRig {
  root = new Group(); private g: Cerberus; private body: Sculpt; private heads: { q: Head; s: Sculpt; eyes: MeshStandardNodeMaterial; low: Mesh; cud: Mesh; lag: Vector3; ear: number }[]; private feet: Foot[] = []; private tail: Vector3[] = [];
  private t = 0; private last = -1; private drop = 0; private roll = 0; private sway = 0; private yawWas = 0; private rest: Record<string, Vector3> = {}; private inv = new Matrix4(); private turnRate = 0; private jolt = 0;
  private bits: InstancedMesh; private pool: Bit[] = []; private mounds: InstancedMesh; private hand: Mesh; private flying: InstancedMesh; private flights: { from: Vector3; to: Vector3 | Head; t: number; dur: number }[] = []; private ring: Mesh; private r = rng(99);
  private m = new Matrix4(); private q = new Quaternion(); private q2 = new Quaternion(); private e = new Euler(0, 0, 0, 'YXZ'); private a = new Vector3(); private b = new Vector3(); private gait = 0;

  constructor(g: Cerberus, sim: Sim) {
    this.g = g; this.yawWas = g.yaw; this.body = bodyClay(); this.body.mesh.scale.setScalar(1); this.root.add(this.body.mesh); for (const [n, b] of Object.entries(this.body.bone)) this.rest[n] = b.position.clone();
    const bone = new MeshStandardNodeMaterial({ color: 0x9a8c6c, roughness: 0.42 }), nail = new MeshStandardNodeMaterial({ color: 0x17130f, roughness: 0.35 }), earth = new MeshStandardNodeMaterial({ color: 0x2b2018, roughness: 0.95 });
    this.heads = g.heads.map((q, i) => {
      const s = headClay(q.sense), t = teeth(q.sense), eyes = new MeshStandardNodeMaterial({ color: 0x060000, emissive: 0xff1206, emissiveIntensity: 5, roughness: 0.2 }), up = new Mesh(t.up, bone), low = new Mesh(t.low, bone), cud = new Mesh(clot(i + 3, 0.2, 0.75), earth);
      s.bone.skull.add(up); s.bone.jaw.add(low); low.rotation.x = -OPEN; s.bone.jaw.add(cud); cud.position.set(0, -0.02, -0.55); cud.visible = false;
      const big = q.sense === 'eye' ? 0.048 : 0.033, ball = new SphereGeometry(big, 10, 8); const two = new InstancedMesh(ball, eyes, 2); [-1, 1].forEach((x, k) => two.setMatrixAt(k, new Matrix4().makeTranslation(x * EYE[0], EYE[1], EYE[2] + 0.005))); s.bone.skull.add(two);
      s.mesh.rotation.order = 'YXZ'; this.root.add(s.mesh); return { q, s, eyes, low, cud, lag: new Vector3(), ear: 0 };
    });
    for (const [name, L] of Object.entries(LEG)) { const front = name[0] === 'f', c = new Mesh(claws(front), nail); this.body.bone[name + 3].add(c); const p = V(L[3]); this.feet.push({ name, front, s: Math.sign(p.x), at: p.clone(), from: p.clone(), to: p.clone(), u: 1, dur: 0.3, plant: p.clone(), yaw: 0 }); }
    this.tail = Array.from({ length: TAIL + 1 }, (_, i) => V(tailAt(i)));
    this.mounds = new InstancedMesh(clot(1, 1.25, 0.62), earth, g.spec.earth.length); this.mounds.castShadow = this.mounds.receiveShadow = true; this.mounds.frustumCulled = false; this.root.add(this.mounds);
    this.hand = new Mesh(clot(8, 0.2, 0.8), earth); this.hand.castShadow = true; this.hand.visible = false; this.root.add(this.hand); this.flying = new InstancedMesh(clot(5, 0.17), earth, 12); this.flying.frustumCulled = false; this.root.add(this.flying);
    this.bits = new InstancedMesh(new TetrahedronGeometry(1, 1), new MeshStandardNodeMaterial({ color: 0x241c16, roughness: 1, flatShading: true }), 160); this.bits.instanceMatrix.setUsage(DynamicDrawUsage); this.bits.frustumCulled = false; this.root.add(this.bits); this.pool = Array.from({ length: 160 }, () => ({ p: new Vector3(), v: new Vector3(), life: 0, size: 0, long: 1 }));
    const w = new MeshBasicNodeMaterial({ color: 0x9fb4c8, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }); w.opacityNode = float(1).sub(uv().y).pow(4).mul(mx_noise_float(positionWorld.mul(vec3(0.7, 1.6, 0.7))).add(0.55).clamp(0, 1)).mul(0.2); this.ring = new Mesh(new CylinderGeometry(1, 1, 1, 72, 1, true), w); this.ring.visible = false; this.root.add(this.ring);
    this.update(sim, 0);
  }
  private spray(p: Vector3 | { x: number; y: number; z: number }, n: number, out: number, up: number, size: number, long = 1) { for (let i = 0; i < n; i++) { const b = this.pool.find(o => o.life <= 0); if (!b) return; const a = this.r() * 6.283, k = out * (0.4 + this.r()); b.p.set(p.x, p.y + 0.1, p.z); b.v.set(Math.cos(a) * k, up * (0.4 + this.r()), Math.sin(a) * k); b.life = 0.5 + this.r() * 0.7; b.size = size * (0.5 + this.r()); b.long = long; } }
  event(e: GuardianEvent) {
    const p = e.p;
    if (e.what === 'bite') { this.spray(p, 26, 4, 5, 0.06); this.jolt = 1; } else if (e.what === 'stone') { this.spray(p, 40, 5, 6, 0.08); this.jolt = 1.3; } else if (e.what === 'slam' || e.what === 'fall') { this.spray(p, 60, 7, 6, 0.08); this.jolt = 1.6; }
    else if (e.what === 'throw') this.flights.push({ from: new Vector3(p.x, p.y, p.z), to: this.g.heads[e.k ?? 0], t: 0, dur: 0.3 }); else if (e.what === 'spill' || e.what === 'thud') this.spray(p, 18, 2.5, 2, 0.05); else if (e.what === 'step') this.spray({ ...p, y: p.y }, 4, 2, 1.6, 0.04);
  }
  /** Place a bone so that the limb modelled from its rest joint toward `restTo` now runs from `p` toward `to`. */
  private limb(name: string, p: Vector3, restTo: Vector3, to: Vector3, tilt?: Quaternion) { const b = this.body.bone[name]; b.position.copy(p); this.a.copy(restTo).sub(this.rest[name]).normalize(); if (tilt) this.a.applyQuaternion(tilt); this.b.copy(to).sub(p).normalize(); b.quaternion.setFromUnitVectors(this.a, this.b); if (tilt) b.quaternion.multiply(tilt); }

  cast(g: Cerberus) { if (this.g === g) return; this.g = g; this.heads.forEach((h, i) => { h.q = g.heads[i]; }); }
  update(sim: Sim, dt: number) {
    const g = this.g, first = this.last < 0, jump = first || Math.abs(sim.time - this.last) > 0.25, live = sim.cutscene ? dt : Math.max(0, sim.time - this.last); this.last = sim.time; this.t += dt; const t = this.t, ease = (r: number) => jump ? 1 : 1 - Math.exp(-r * dt);
    const mesh = this.body.mesh; mesh.position.set(g.p.x, g.p.y, g.p.z); mesh.rotation.y = g.yaw; mesh.updateMatrix(); this.inv.copy(mesh.matrix).invert();
    const spin = live > 1e-4 && !jump ? clamp((g.yaw - this.yawWas) / live, -3, 3) : 0; this.yawWas = g.yaw; this.turnRate += (spin - this.turnRate) * ease(6); this.jolt *= Math.exp(-6 * dt); if (jump) this.jolt = 0;
    // --- trunk: breath, weight, sag, rearing ---
    const run = g.speed / 5.5, hard = g.state === 'inhale' ? 1 : 0, breath = Math.sin(t * (g.won ? 0.9 : 2.1 + run * 3)), gait = this.gait += g.speed * dt * 1.15, bob = Math.sin(gait * 2) * 0.09 * Math.min(1, run * 1.5), shake = g.ride?.phase === 'shake' ? 1 : 0, gather = g.ride?.phase === 'gather' ? 1 : 0;
    this.drop += (mix(g.slump * 0.82, 1.66, g.lie) - this.drop) * ease(14); this.roll += (this.turnRate * -0.05 + g.heads.reduce((a, q) => a + (q.fed ? q.side : 0), 0) * -0.05 - this.roll) * ease(4); this.sway += (Math.sin(gait) * 0.07 * run - this.sway) * ease(8);
    const pitch = g.rear * 0.27, front = g.bow * 0.75 + this.jolt * 0.06, trunk = (n: string, sink: number, roll: number, swell = 1) => {
      const b = this.body.bone[n], o = this.rest[n]; let y = o.y - this.drop - sink + bob * (n === 'pelvis' ? -1 : 1), z = o.z; const dz = z - 2.9, dy = o.y - 2.5; y += -Math.sin(pitch) * dz + (Math.cos(pitch) - 1) * dy; z = 2.9 + Math.cos(pitch) * dz + Math.sin(pitch) * dy;
      b.position.set(o.x + this.sway * (n === 'pelvis' ? -1 : 1) + shake * Math.sin(t * 26 + o.z) * 0.1, y, z); b.quaternion.setFromEuler(this.e.set(pitch - front * 0.13, shake * Math.sin(t * 26 + o.z * 0.8) * 0.05, this.roll + roll + shake * Math.sin(t * 24 + o.z * 0.7) * 0.12)); b.scale.setScalar(swell);
    };
    const swell = 1 + breath * 0.014 + hard * Math.min(1, g.t) * 0.07 + gather * 0.03; trunk('pelvis', 0, this.sway * -0.5); trunk('loin', front * 0.2, 0); trunk('ribs', front * 0.6, this.sway * 0.3, swell); trunk('chest', front, this.sway * 0.6, 1 + (swell - 1) * 0.6);
    trunk('belly', front * 0.45 + breath * 0.025 - g.lie * 0.62 - g.slump * 0.1, Math.sin(gait - 0.7) * 0.07 * run + Math.sin(t * 1.3) * 0.015, 1 + breath * 0.02); this.body.bone.belly.scale.x *= 1 + g.lie * 0.25; this.body.bone.belly.scale.y *= 1 - g.lie * 0.4; this.body.bone.belly.position.x += Math.sin(gait - 0.9) * 0.08 * run;
    // --- heads: exactly where the sim has them ---
    const chest = this.body.bone.chest;
    this.heads.forEach((h, i) => {
      const { q, s } = h, w = t * (1.7 + i * 0.31) + i * 2; let yaw = q.yaw, roll = Math.sin(w * 0.7) * 0.07 + (q.sense === 'ear' && q.sure < 0.4 && !q.fed ? Math.sin(t * 0.9) * 0.3 : 0), px = q.pitch;
      if (q.state === 'gnaw' || q.state === 'gag') roll += Math.sin(t * 9) * 0.18; if (q.state === 'quiet') { roll = q.side * -0.25 + Math.sin(gait * 1.0) * 0.12 * run; yaw += Math.sin(gait) * 0.06 * run; } if (q.state === 'stuck') { roll += Math.sin(q.t * 17) * 0.05; yaw += Math.sin(q.t * 12) * 0.03; px += Math.sin(q.t * 8) * 0.03; } if (g.won) roll = q.side * 0.35;
      s.mesh.position.set(q.at.x, q.at.y, q.at.z); s.mesh.rotation.set(px, yaw, roll); s.mesh.updateMatrix();
      const gape = clamp(q.jaw, 0, 1), chatter = q.state === 'track' && !g.won ? Math.max(0, Math.sin(t * 7 + i * 2)) * 0.05 : 0; s.bone.jaw.rotation.x = OPEN + 0.04 - gape * 1.1 - chatter;
      const prick = q.fed ? -0.7 : q.sense === 'ear' ? 0.15 + q.sure * 0.3 : -0.1, tw = q.fed ? 0 : Math.max(0, Math.sin(t * 2.3 + i * 4) - 0.82) * 2; h.ear += (prick - (q.state === 'rear' ? 0.7 : 0) - h.ear) * ease(9); s.bone.earL.rotation.set(-h.ear * 0.6, tw, 0.2 - h.ear * 0.6); s.bone.earR.rotation.set(-h.ear * 0.6, -tw * 0.6, -0.2 + h.ear * 0.6);
      h.eyes.emissiveIntensity = q.fed || g.lie > 0.95 ? 0 : 1.1 + q.sure * 0.9 + (g.lead === i ? 0.7 : 0); h.cud.visible = q.filled > 0; h.cud.scale.setScalar(q.fed ? 1.25 : 0.8);
      // Neck: a curve from the shoulders to the base of the skull, sagging when slack.
      const A = V(neckRoot(q.side)).sub(this.rest.chest).applyQuaternion(chest.quaternion).add(chest.position), f = new Vector3(0, 0, -1).applyQuaternion(s.mesh.quaternion), B = new Vector3(q.at.x, q.at.y, q.at.z).addScaledVector(f, -0.62).applyMatrix4(this.inv); f.transformDirection(this.inv);
      const len = A.distanceTo(B), k = len * 0.36, slack = Math.max(0, 2.75 - len) * (q.fed ? -0.5 : 0.4), c1 = A.clone().add(new Vector3(q.side * 0.12, 0.28 + slack * 0.6 - g.lie * 0.4, -0.95).applyQuaternion(chest.quaternion).multiplyScalar(k)), c2 = B.clone().addScaledVector(f, -k); c2.y += slack * 0.25;
      h.lag.lerp(new Vector3(Math.sin(t * 1.1 + i) * 0.05, 0, 0), ease(5)); const at = (u: number) => { const v = 1 - u; return new Vector3().addScaledVector(A, v * v * v).addScaledVector(c1, 3 * v * v * u).addScaledVector(c2, 3 * v * u * u).addScaledVector(B, u * u * u).addScaledVector(h.lag, Math.sin(u * Math.PI)); };
      const E = V(neckEnd(q.side)), R = V(neckRoot(q.side)); let p = at(0); for (let j = 0; j < NECK; j++) { const n = at((j + 1) / NECK); if (n.y < 0.42) n.y = 0.42; this.limb(`n${i}${j}`, p, R.clone().lerp(E, (j + 1) / NECK), n); const gulp = q.state === 'gag' || q.state === 'gnaw' && q.t < 1.5 ? Math.max(0, 1 - Math.abs((q.t * 0.9) * NECK - (NECK - 1 - j)) * 0.7) * 0.28 : 0; this.body.bone[`n${i}${j}`].scale.setScalar(1 + gulp); p = n; }
      // Rope of drool.
      if (!g.won && live > 0 && !jump && this.r() < (gape > 0.5 ? 0.5 : 0.1)) { const m = g.mouth(q), d = this.pool.find(o => o.life <= 0); if (d) { d.p.set(m.x + (this.r() - 0.5) * 0.25, m.y - 0.25 - gape * 0.35, m.z + (this.r() - 0.5) * 0.25); d.v.set(0, -0.6, 0); d.life = 0.9; d.size = 0.013 + this.r() * 0.012; d.long = 6; } }
    });
    // --- feet: planted in the world, lifted in diagonal pairs ---
    const fwd = new Vector3(-Math.sin(g.yaw), 0, -Math.cos(g.yaw)), lie = g.lie;
    for (const f of this.feet) {
      const L = LEG[f.name][3], home = new Vector3(L[0] * mix(1, f.front ? 1.18 : 1.45, lie), L[1] + g.p.y * 0, L[2] + (f.front ? mix(0, -1.25, lie) - g.bow * 0.35 : mix(0, -0.55, lie))); home.applyMatrix4(mesh.matrix).addScaledVector(fwd, Math.min(0.75, g.speed * 0.13)); home.y = g.p.y + L[1];
      const air = f.front && g.rear > 0.02, mate = this.feet.filter(o => o !== f && (o.front !== f.front) === (o.s === f.s));
      if (jump || air) { f.plant.copy(home); f.at.copy(home); f.u = 1; f.yaw = g.yaw; if (air) { f.at.y += g.rear * (1.5 + f.s * 0.12) + Math.sin(t * 7 + f.s) * 0.08 * g.rear; f.at.addScaledVector(fwd, 0.35 * g.rear); } }
      else if (f.u >= 1) { f.at.copy(f.plant); const far = f.plant.distanceTo(home); if (far > (g.speed > 0.4 ? 0.55 : 0.3) && !mate.some(o => o.u < 0.55) || far > 1.5) { f.from.copy(f.plant); f.u = 0; f.dur = clamp(0.42 - g.speed * 0.035, 0.18, 0.42); } }
      if (f.u < 1) { f.u = Math.min(1, f.u + dt / f.dur); f.to.copy(home).addScaledVector(fwd, Math.min(0.5, g.speed * 0.07)); const e = f.u * f.u * (3 - 2 * f.u); f.at.lerpVectors(f.from, f.to, e); f.at.y += Math.sin(Math.PI * f.u) * (0.22 + run * 0.28); f.yaw = g.yaw; if (f.u >= 1) f.plant.copy(f.to); }
      this.leg(f, mesh.matrix, pitch, g.rear > 0.02 && f.front ? g.rear : 0);
    }
    this.wag(dt, jump, run, shake); this.small(sim, dt, jump);
  }
  /** Two long bones to the ankle, then the foot flat on the ground. */
  private leg(f: Foot, m: Matrix4, pitch: number, hang: number) {
    const L = LEG[f.name], n = f.name, holder = this.body.bone[f.front ? 'chest' : 'pelvis'], hr = this.rest[f.front ? 'chest' : 'pelvis'], hip = V(L[0]).sub(hr).applyQuaternion(holder.quaternion).add(holder.position), foot = f.at.clone().applyMatrix4(this.inv); void m; void pitch;
    const lift = clamp((f.at.y - this.g.p.y - 0.13) * 1.6, 0, 0.9) + hang * 0.6, ank = V(L[2]).sub(V(L[3])); this.q2.setFromAxisAngle(X, f.front ? lift : lift * 0.7 + this.g.lie * 0.95); ank.applyQuaternion(this.q2); const ankle = foot.clone().add(ank);
    const u = V(L[0]).distanceTo(V(L[1])), l = V(L[1]).distanceTo(V(L[2])), d = ankle.clone().sub(hip), len = clamp(d.length(), Math.abs(u - l) + 0.05, (u + l) * 1.12), dir = d.clone().normalize(), k = Math.max(1, len / (u + l) * 1.002), U = u * k, W = l * k, c = clamp((U * U + len * len - W * W) / (2 * U * len), -1, 1);
    const pole = new Vector3(f.s * (0.1 + this.g.lie * 0.9), 0.1 + this.g.lie * 0.5, f.front ? 1 : -1); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const knee = hip.clone().addScaledVector(dir, U * c).addScaledVector(pole, U * Math.sqrt(1 - c * c));
    this.limb(n + 0, hip, V(L[1]), knee); this.limb(n + 1, knee, V(L[2]), ankle); this.limb(n + 2, ankle, V(L[3]), foot); const b = this.body.bone[n + 3]; b.position.copy(foot); b.quaternion.setFromAxisAngle(Y, f.yaw - this.g.yaw).multiply(this.q.setFromAxisAngle(X, -lift * 0.8));
  }
  private wag(dt: number, jump: boolean, run: number, shake: number) {
    const b = this.body.bone.pelvis, r0 = this.rest.pelvis, t = this.t, g = this.g, step = Math.min(dt, 0.05);
    this.tail[0].copy(V(tailAt(0))).sub(r0).applyQuaternion(b.quaternion).add(b.position);
    for (let i = 1; i <= TAIL; i++) {
      const o = V(tailAt(i)).sub(r0).applyQuaternion(b.quaternion).add(b.position), k = i / TAIL; o.x += Math.sin(t * (g.won ? 0.7 : 2.3) - i * 0.65) * 0.55 * k * (g.won ? 0.2 : 1) - this.turnRate * 0.4 * k + shake * Math.sin(t * 24 - i) * 0.3 * k; o.y += (run * 0.7 + g.rear * 0.4) * k; if (g.heads.filter(q => q.fed).length === 2) o.y -= 0.3 * k; o.y = Math.max(0.12, o.y);
      if (g.lash) { const u = clamp(g.t / 0.95, 0, 1), hit = clamp((u - 0.86) / 0.14, 0, 1), spot = new Vector3(g.lash.x, g.lash.y + 0.12, g.lash.z).applyMatrix4(this.inv); o.y += Math.min(1, u * 1.8) * (1 - hit) * 3.4 * k; o.z -= Math.min(1, u * 1.8) * (1 - hit) * 1.6 * k; o.lerp(spot.lerp(this.tail[0], 1 - k), hit); }
      this.tail[i].lerp(o, jump ? 1 : 1 - Math.exp(-(g.lash ? 26 : 14 - i * 1.6) * step)); const l = V(tailAt(i)).distanceTo(V(tailAt(i - 1))), d = this.tail[i].clone().sub(this.tail[i - 1]); this.tail[i].copy(this.tail[i - 1]).addScaledVector(d.normalize(), l); if (this.tail[i].y < 0.12) this.tail[i].y = 0.12;
    }
    for (let i = 0; i < TAIL; i++) this.limb(`t${i}`, this.tail[i], V(tailAt(i + 1)), this.tail[i + 1]);
  }
  /** Mounds, the clot in the hand, earth in the air, mud, drool, and the ring of the howl. */
  private small(sim: Sim, dt: number, jump: boolean) {
    const g = this.g, m = this.m, P = sim.player, none = new Matrix4().makeScale(0, 0, 0);
    g.spec.earth.forEach((e, i) => { const k = 1 - clamp(g.spent[i] / 6, 0, 1) * 0.72; this.mounds.setMatrixAt(i, m.makeRotationY(i * 1.9).scale(this.a.set(1, k, 1)).setPosition(e.x, e.y - 0.12, e.z)); }); this.mounds.instanceMatrix.needsUpdate = true;
    this.hand.visible = g.carrying && P.state !== 'dead'; if (this.hand.visible) this.hand.position.set(P.p.x - Math.sin(P.yaw) * 0.38, P.p.y + 1.08, P.p.z - Math.cos(P.yaw) * 0.38);
    let n = 0; const put = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, u: number, h: number) => { if (n < 12) this.flying.setMatrixAt(n++, m.makeRotationFromEuler(this.e.set(u * 7, u * 5, 0)).setPosition(mix(a.x, b.x, u), mix(a.y, b.y, u) + Math.sin(u * Math.PI) * h, mix(a.z, b.z, u))); };
    for (const c of g.clods) put(c.from, c.to, c.t / c.dur, 2.2); for (const f of this.flights) { f.t += dt; put(f.from, f.to instanceof Vector3 ? f.to : g.mouth(f.to), Math.min(1, f.t / f.dur), 0.5); } this.flights = this.flights.filter(f => f.t < f.dur && !jump); for (let i = n; i < 12; i++) this.flying.setMatrixAt(i, none); this.flying.instanceMatrix.needsUpdate = true;
    this.pool.forEach((b, i) => { if (b.life <= 0) { this.bits.setMatrixAt(i, none); return; } b.life -= dt; b.v.y -= 14 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < g.p.y) b.life = 0; const s = b.size * Math.min(1, b.life * 4); this.bits.setMatrixAt(i, m.makeScale(s, s * b.long, s).setPosition(b.p)); }); this.bits.instanceMatrix.needsUpdate = true;
    const w = g.waves[g.waves.length - 1]; this.ring.visible = !!w && w.r > 0.5; if (w) { const k = 1 - w.r / 46; this.ring.scale.set(w.r, 0.3 + 2 * k, w.r); this.ring.position.set(w.p.x, w.p.y + this.ring.scale.y / 2, w.p.z); }
  }
  dispose() { this.root.traverse(o => { const q = o as Mesh; if (q.isMesh) { q.geometry.dispose(); (q.material as MeshStandardNodeMaterial).dispose(); } }); }
}
export const cerberusRig = (g: Cerberus, sim: Sim): GuardianRig => new Rig(g, sim);
