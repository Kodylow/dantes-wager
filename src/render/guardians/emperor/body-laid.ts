/** The arm that lies along the ice, and rises with Dante on it, and is then a road. It is the Dis level's own carving, bent. */
import { BufferAttribute, Group, Quaternion, Vector3, type BufferGeometry } from 'three/webgpu';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import { ROAD, SHOULDER } from '../../../sim/guardians/emperor/plan.ts';
import { ARM } from '../../../levels/dis/shape.ts';
import { noise } from '../../props/dis/geo.ts';
import { along, Chain, cl, facing, fog, hide, mesh, mixn, near, ramp, sm, tsl, V, type Frame } from './body-kit.ts';
import { Hand } from './body-hand.ts';
import { Soup } from './body-soup.ts';
const { vec3, mix, float } = tsl;

/** Frames 0 to 2 run through the palm to the wrist, then one for every second step of the road, then two through the shoulder. */
const FIRST = 3, STEPS = 28, N = FIRST + STEPS + 2, WRISTS = 1, ELBOWS = 4, TOPS = 7, PALM = { laid: V(-30, 7.5, 164), up: V(-10, 80, 32) };
const crest = (a: number, b: number, u: number) => { let L = 0; const l: number[] = []; for (let i = a; i < b; i++) { const p = ARM[i].p, q = ARM[i + 1].p; l.push(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)); L += l.at(-1)!; } let d = u * L, i = a; while (i < b - 1 && d > l[i - a]) d -= l[i++ - a]; const f = cl(d / l[i - a]), p = ARM[i].p, q = ARM[i + 1].p; return V(mixn(p.x, q.x, f), mixn(p.y, q.y, f), mixn(p.z, q.z, f)); };
const REST = (() => { const P = [V(-29.6, 6, 170), V(-31, 7.6, 160), V(-33, 8.6, 150)]; for (let i = 0; i < STEPS; i++) { const r = i * 2; P.push(r <= 22 ? crest(WRISTS, ELBOWS, r / 22) : crest(ELBOWS, TOPS, (r - 22) / 32)); } P.push(V(-50, 40, -4), V(-50, 40, -20)); return along(P); })();
const RAISED = (() => { const d = PALM.up.clone().sub(V(ROAD[0].p.x, ROAD[0].p.y, ROAD[0].p.z)), P = [0.86, 0.55, 0.24].map(k => V(ROAD[0].p.x, ROAD[0].p.y, ROAD[0].p.z).addScaledVector(d, k)); for (let i = 0; i < STEPS; i++) { const q = ROAD[Math.min(ROAD.length - 1, i * 2)].p; P.push(V(q.x, q.y, q.z)); } P.push(V(SHOULDER.x - 3, SHOULDER.y, -4), V(SHOULDER.x - 3, SHOULDER.y, -20)); return along(P, i => i > 3 && i < 13 ? 0.9 : 1); })();
const between = (F: Frame[], on: number, q: Quaternion, p: Vector3) => { const i = Math.min(F.length - 2, Math.floor(on)), f = on - i; p.lerpVectors(F[i].p, F[i + 1].p, f); const a = F[i].q, b = F[i + 1].q, d = a.dot(b) < 0 ? -1 : 1; return q.set(mixn(a.x, b.x * d, f), mixn(a.y, b.y * d, f), mixn(a.z, b.z * d, f), mixn(a.w, b.w * d, f)).normalize(); };

/** From the measures of the raised arm to the laid one, and the other way: what Dante is to run on is measured where he runs. */
const carry = (() => { const q = new Quaternion(), r = new Quaternion(), a = V(), b = V(); return (from: Frame[], to: Frame[], o: number, x: Vector3) => { between(from, o, q, a); between(to, o, r, b); const i = Math.min(from.length - 2, Math.floor(o)), f = o - i, s = mixn(to[i].s, to[i + 1].s, f) / mixn(from[i].s, from[i + 1].s, f); return x.sub(a).applyQuaternion(q.invert()).multiplyScalar(s).applyQuaternion(r).add(b); }; })();
/** At the elbow the forearm stands over the start of the upper arm. Beside its own steps it must leave that road free. */
const clear = (w: Vector3, o: number, slack: number) => { if (o > FIRST + 11.5) return false; let top = -1e9; for (const S of ROAD) { const dx = w.x - S.p.x, dz = w.z - S.p.z, fx = Math.sin(S.yaw), fz = Math.cos(S.yaw), x = Math.abs(dx * fz - dz * fx), z = Math.abs(dx * fx + dz * fz) - S.run / 2; if (S.i <= 22 ? x < 4.4 && z < 0.3 : false) return false; if (S.i > 22 && x < 7.5 && z < 0.5) top = Math.max(top, S.p.y); } if (top < -1e8 || w.y < top - slack) return false; w.y = top - slack; return true; };

export class Laid {
  readonly root = new Group(); readonly chain = new Chain(REST); readonly hand = new Hand(false, 'laid-hand', true); private flat: ReturnType<typeof mesh> | null = null; private k = 0; private curl = 0.1; private up = 0; private stuff; private rolls;
  constructor() {
    this.stuff = hide({ warp: this.chain, baked: true, white: 0.9 }); this.rolls = mesh(this.folds(), hide({ warp: this.chain, size: 0.5, white: 0.5, over: ({ c, p }) => { c.assign(mix(c, vec3(0.05, 0.035, 0.033), ramp(0.35, 0.6, fog(p.xz.mul(0.12)).r).mul(float(0.6)))); } }), 'folds', true); this.rolls.visible = false; this.root.add(this.hand.root, this.rolls); this.root.name = 'emperor-laid'; this.hand.root.visible = false;
  }
  /** The carving of the arm, and of the hand that lies open in the ice until it is wanted. */
  give(arm: BufferGeometry, hand: BufferGeometry) {
    const q = new Quaternion(), p = V(), v = V(), l = V(), e = V(); for (const g of [arm, hand]) {
      this.chain.number(g); const P = g.getAttribute('position') as BufferAttribute, on = g.getAttribute('aOn'), n = g.getAttribute('normal') as BufferAttribute;
      // Where he is walked on he is level, to a hand's breadth.
      for (let i = 0; i < P.count; i++) { between(REST, on.getX(i), q, p); v.fromBufferAttribute(P, i); l.copy(v).sub(p).applyQuaternion(q.clone().invert()); const k = sm((7 - Math.abs(l.x)) / 1.9) * sm((l.y + 4.2) / 2.4) * (l.y > 0 ? 1 : mixn(sm((n.getY(i) - 0.05) / 0.5), 1, sm((l.y + 1) / 1))); if (!k || on.getX(i) < FIRST) continue; l.y = mixn(l.y, cl(l.y * 0.03, -0.06, 0.08) + 0.05 * noise(v.x * 0.4, v.z * 0.4, 5), k); e.set(0, 1, 0).applyQuaternion(q); n.setXYZ(i, ...v.fromBufferAttribute(n, i).lerp(e, k * 0.93).normalize().toArray()); P.setXYZ(i, ...l.applyQuaternion(q).add(p).toArray()); }
      for (let i = 0; i < P.count; i++) { const o = on.getX(i); if (o < FIRST || o > FIRST + 12) continue; carry(REST, RAISED, o, v.fromBufferAttribute(P, i)); if (clear(v, o, 0.35)) P.setXYZ(i, ...carry(RAISED, REST, o, v).toArray()); }
    }
    this.root.add(mesh(arm, this.stuff, 'laid-arm', true)); this.flat = mesh(hand, this.stuff, 'laid-palm', true); this.root.add(this.flat);
  }
  /** Down the forearm the road goes in steps: each is a fold of hide across the arm. Made in the raised arm's measures and carried back to where it was carved. */
  private folds() {
    const s = new Soup({ aOn: 1 });
    ROAD.slice(0, 23).forEach((S, i) => { const o = FIRST + i / 2, fx = Math.sin(S.yaw), fz = Math.cos(S.yaw), run = S.run / 2; s.sheet(26, 13, (u, v, to) => { const x = (u - 0.5) * (12.6 - 3.2 * sm((i - 12) / 5)), side = Math.abs(u - 0.5) * 2, w = v * 13, lip = run + 0.42 + 0.16 * noise(x * 0.5, i, 3), wob = 0.05 * noise(x * 0.9, i * 3, w), drop = side > 0.82 ? ((side - 0.82) / 0.18) ** 2 * 2.6 : 0; let along_: number, y: number; if (w <= 8) { along_ = mixn(-run - 0.9, lip - 0.35, w / 8); y = wob * (w > 7 ? 0.4 : 1); } else { const t = (w - 8) / 5; along_ = lip - 0.35 + 0.42 * Math.sin(Math.min(1, t * 1.7) * Math.PI / 2) - 0.9 * Math.max(0, t - 0.6); y = -1.75 * t ** 1.5 + 0.06 * noise(x, t * 4, i); }
      // Along the road is -Z turned by its yaw.
      to.set(S.p.x + x * fz - along_ * fx, S.p.y + y - 0.02 - drop, S.p.z - x * fx - along_ * fz); clear(to, o, 0.3); carry(RAISED, REST, o, to); }, { aOn: [o] }, false); });
    // The wrist, from the heel of the hand into the forearm; and the ball of the shoulder, which closes what opens there when the arm goes up.
    s.sheet(34, 30, (u, v, to) => { const o = v * 3.9, k = sm(v), t = u * 6.2832, rx = mixn(4.7, 7.1, k), ry = mixn(3.8, 5.1, k), c = Math.cos(t), e = Math.sin(t), q = new Quaternion(), p = V(), sq = 1 + 0.24 * Math.abs(c * e) * k + 0.06 * noise(c * 3, o * 2, e * 3); between(RAISED, o, q, p); to.set(c * rx * sq, -ry - 0.16 + e * ry * sq, 0).applyQuaternion(q).add(p); carry(RAISED, REST, o, to); }, { aOn: (_u, v) => [v * 3.9] }, true);
    const oS = N - 1.5; s.sheet(40, 20, (u, v, to) => { const t = u * 6.2832, b = v * Math.PI, d = 1 + 0.07 * noise(Math.cos(t) * 2, b * 2, Math.sin(t) * 2); to.set(-46 + Math.sin(b) * Math.cos(t) * 12.5 * d, Math.min(45.8, 38.6 + Math.cos(b) * 8 * d), 9 + Math.sin(b) * Math.sin(t) * 13 * d); carry(RAISED, REST, oS, to); }, { aOn: [oS] }, true); return s.done();
  }
  update(g: Emperor, dt: number, lift: number) {
    const R = g.ride, riding = R?.id === 'lift', up = ['beast', 'wound', 'descent', 'won'].includes(g.phase), u = riding ? R!.step === 0 ? 0 : R!.step === 1 ? sm(cl(R!.t / 2.4)) : 1 : up ? 1 : 0; this.k = u; const k = this.k, now = this.chain.now, bump = Math.sin(k * Math.PI), shake = g.act?.kind === 'shake' && g.act.t > 1 ? Math.sin(g.act.t * 31) * 0.05 * Math.max(0, 1 - (g.act.t - 1) / 1.1) : 0;
    now.forEach((f, i) => { const a = REST[i], b = RAISED[i], w = 1 - i / (N - 1); f.p.lerpVectors(a.p, b.p, k); f.p.z += bump * 22 * w; f.p.y += bump * 5 * (1 - w) * w * 4; if (i >= N - 3 && k < 1) f.p.y = 40 + lift; f.q.copy(a.q).slerp(b.q, k); f.s = mixn(a.s, b.s, k); if (shake) f.q.multiply(new Quaternion().setFromAxisAngle(V(0, 0, 1), shake * (1 - w * 0.4))); });
    // The palm under his feet. It comes up out of the ice round him and shuts.
    const on = riding || up; this.hand.root.visible = on; if (this.flat) this.flat.visible = !on; this.rolls.visible = k > 0.05; if (on) {
      const emerge = riding && R!.step === 0 ? sm(R!.t / 0.7) : 1, palm = PALM.laid.clone().lerp(PALM.up, k); palm.z += bump * 22; const pry = riding && R!.step === 2 ? (R!.go ? 1 : R!.n / 5) : 0, want = riding ? (R!.step < 2 ? 0.2 + 0.62 * sm(R!.step === 0 ? (R!.t - 0.4) / 0.7 : 1) : R!.step === 2 ? mixn(0.82, 0.22, pry) + Math.sin(g.pt * 23) * 0.02 : 0.15) : 0.3 + 0.1 * Math.sin(g.pt * 0.8); this.curl += (want - this.curl) * near(dt, 9);
      const dir = V(0.1, 0.05, 1).lerp(PALM.up.clone().sub(RAISED[FIRST].p).normalize(), k).normalize(), turn = facing(dir, V(0, 1, 0)); turn.multiply(new Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI)); const n = V(0, -1, 0).applyQuaternion(turn); this.up = emerge; palm.addScaledVector(n, -1.95 - (1 - emerge) * 5);
      if (up && !riding) palm.add(V(-7, -3, 5)); this.hand.pose(palm, turn, this.curl, dt, 0.4); const w = this.hand.wrist, x = V(0, 1.8, 0).applyQuaternion(turn); for (let i = 0; i < 3; i++) now[i].p.lerpVectors(w.p.clone().sub(x).addScaledVector(dir, -1 - i * 0.5), now[FIRST].p, [0.05, 0.38, 0.7][i]); for (let i = 0; i < 3; i++) facing(V().subVectors(now[i + 1].p, now[i].p), V(0, 1, 0), now[i].q), now[i].s = 0.8;
    }
    this.chain.push(); void this.up;
  }
}
