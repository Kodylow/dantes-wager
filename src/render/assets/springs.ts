import { Quaternion, Vector3, type Bone, type Object3D } from 'three/webgpu';

/** Loose things on a rigged body: a cloak, the skirts of a coat, a chain. Any run of bones named `<What><column>_<n>` hangs, swings, drags in the wind and rests on the body.
 *  Cloth this heavy lags and settles, it does not crack like a whip. So its speed over the body is held down, and a cloak has a back it may lie on or leave but never pass, and a height it may not fly above. */
interface Link { bone: Bone; rest: Vector3; len: number; p: Vector3; o: Vector3; aim: Vector3; stiff: number; /** How far behind the body's middle it must stay, in the body's own frame. */ back: number }
interface Chain { root: Bone; body: Object3D; links: Link[]; col: number; what: string; cape: boolean; /** Where the body carried it from. */ was: Vector3; v: Vector3 }
interface Limb { a: Object3D; b: Object3D; r: number; up: number; pa: Vector3; pb: Vector3; d: Vector3; l2: number }
const Q = new Quaternion(), PQ = new Quaternion(), S = new Quaternion(), CQ = new Quaternion(), CI = new Quaternion(), HQ = new Quaternion(), D = new Vector3(), E = new Vector3(), F = new Vector3(), W = new Vector3(), M = new Vector3(), CP = new Vector3(), HP = new Vector3(), H = 1 / 60;
/** Radii in metres on a man of 1.8 m. The last number reaches past the second bone, along the bone's own up. */
const LIMBS: [string, string, number, number?][] = [['Hips', 'Chest', 0.17], ['Chest', 'Neck1', 0.16], ['Neck2', 'Head', 0.145, 0.13], ['LeftLeg', 'LeftShin', 0.115], ['RightLeg', 'RightShin', 0.115], ['LeftShin', 'LeftFoot', 0.095], ['RightShin', 'RightFoot', 0.095], ['LeftArm', 'LeftForeArm', 0.08], ['RightArm', 'RightForeArm', 0.08]];
/** For each link of a cloak: the fastest it may go over the body (m/s), and how near to the shoulders' height it may swing (-1 hangs straight, 0 stands out level). */
const FAST = [1.5, 2.6, 3.4, 4, 4.4], LEVEL = [-0.62, -0.42, -0.3, -0.2, -0.12];
/** Share of its speed that cloth keeps from one tick to the next, and how hard the air takes hold of it. */
const KEEP = 0.955, AIR = 2.1, SLACK = 0.09;

export class Springs {
  private chains: Chain[] = []; private limbs: Limb[] = []; private acc = 0; private fresh = true; private t = Math.random() * 50; private from = new Vector3(); private root: Object3D; private chest?: Object3D; private hips?: Object3D; private knees: Object3D[] = []; /** 0 to 1: how far the body is rolled into a ball, when a cloak goes round it. */ private ball = 0;
  constructor(root: Object3D, which = /^(Cape|Skirt)(.*)_0$/) {
    this.root = root; const at = (n: string) => root.getObjectByName(n); this.chest = at('Chest'); this.hips = at('Hips'); for (const n of ['LeftShin', 'RightShin']) { const k = at(n); if (k) this.knees.push(k); } root.updateWorldMatrix(true, true); const hip = this.hips?.getWorldPosition(new Vector3()) ?? new Vector3();
    root.traverse(b => {
      const m = which.exec(b.name); if (!m) return; const links: Link[] = [], cape = m[1] === 'Cape'; let c = b as Bone, i = 0;
      for (;;) { const n = c.children.find(x => x.name.endsWith(`_${i + 1}`)) as Bone | undefined, rest = n ? n.position.clone() : links.length ? links[links.length - 1].rest.clone() : new Vector3(0, -0.2, 0); links.push({ bone: c, rest, len: rest.length(), p: new Vector3(), o: new Vector3(), aim: new Vector3(), stiff: 0, back: 0 }); if (!n) break; c = n; i++; }
      // Held firmly where it is sewn on, free at the hem.
      links.forEach((l, k) => { l.stiff = cape ? [0.30, 0.06, 0.028, 0.018, 0.012][Math.min(k, 4)] : [0.22, 0.07, 0.04][Math.min(k, 2)]; l.bone.localToWorld(D.copy(l.rest)).sub(hip); l.back = D.z - SLACK; });
      this.chains.push({ root: b as Bone, body: b.parent!, links, col: /^\d+$/.test(m[2]) ? +m[2] : -1, what: m[1], cape, was: new Vector3(), v: new Vector3() });
    });
    this.chains.sort((a, b) => a.what.localeCompare(b.what) || a.col - b.col);
    const size = (at('Hips')?.position.y ?? 1) / 0.98; if (this.chains.length) for (const [a, b, r, up] of LIMBS) { const x = at(a), y = at(b); if (x && y) this.limbs.push({ a: x, b: y, r: r * size, up: (up ?? 0) * size, pa: new Vector3(), pb: new Vector3(), d: new Vector3(), l2: 1 }); }
  }
  /** After a teleport, or when the body appears. */
  reset() { this.fresh = true; }
  /** Call after the pose is set. Wind is in metres a second; `floor` is the height the cloth may not pass. */
  update(dt: number, wind: Vector3, floor = -1e9) {
    if (!this.chains.length) return; this.root.updateWorldMatrix(true, true); this.root.getWorldPosition(D); if (D.distanceTo(this.from) > 3) this.fresh = true; this.from.copy(D);
    for (const l of this.limbs) { l.a.getWorldPosition(l.pa); l.b.getWorldPosition(l.pb); if (l.up) l.pb.add(D.set(0, l.up, 0).applyQuaternion(l.b.getWorldQuaternion(S))); l.d.copy(l.pb).sub(l.pa); l.l2 = Math.max(1e-6, l.d.lengthSq()); }
    if (this.chest && this.hips) { this.chest.getWorldQuaternion(CQ); this.chest.getWorldPosition(CP); this.hips.getWorldQuaternion(HQ); this.hips.getWorldPosition(HP); CI.copy(CQ).invert(); let far = 0; for (const k of this.knees) far = Math.max(far, k.getWorldPosition(D).distanceTo(CP)); this.ball = this.knees.length ? Math.max(0, Math.min(1, (0.56 - far) / 0.12)) : 0; }
    if (this.fresh) { this.fresh = false; this.acc = 0; for (const c of this.chains) { c.body.getWorldQuaternion(PQ); c.root.getWorldPosition(E); c.was.copy(E); for (const l of c.links) { E.add(D.copy(l.rest).applyQuaternion(PQ)); l.p.copy(E); l.o.copy(E); } } }
    for (const c of this.chains) { c.root.getWorldPosition(E); if (dt > 0) c.v.copy(E).sub(c.was).divideScalar(dt); c.was.copy(E); }
    this.acc = Math.min(this.acc + dt, H * 4); while (this.acc >= H) { this.acc -= H; this.t += H; this.step(wind, floor); }
    for (const c of this.chains) { c.body.getWorldQuaternion(PQ); c.root.getWorldPosition(E); for (const l of c.links) { D.copy(l.rest).applyQuaternion(PQ).normalize(); F.copy(l.p).sub(E).normalize(); S.setFromUnitVectors(D, F); Q.copy(S).multiply(PQ); l.bone.quaternion.copy(PQ).invert().multiply(Q); PQ.copy(Q); E.addScaledVector(F, l.len); } }
  }
  /** Pushes a point out of every limb, or gives the push to `out`. */
  private clear(p: Vector3, o: Vector3 | null, out: Vector3 | null) {
    for (const m of this.limbs) { const k = Math.max(0, Math.min(1, F.copy(p).sub(m.pa).dot(m.d) / m.l2)); F.copy(p).sub(m.pa).addScaledVector(m.d, -k); const d2 = F.lengthSq(); if (d2 >= m.r * m.r || d2 < 1e-9) continue; const d = Math.sqrt(d2); (out ?? p).addScaledVector(F, (m.r - d) / d); if (o) o.lerp(p, 0.4); }
  }
  private step(wind: Vector3, floor: number) {
    for (const c of this.chains) {
      c.body.getWorldQuaternion(PQ); c.root.getWorldPosition(E); const gust = 0.6 + 0.5 * Math.sin(this.t * 1.7 + c.col * 0.6) + 0.35 * Math.sin(this.t * 4.3 + c.col * 1.9);
      for (let i = 0; i < c.links.length; i++) {
        // Where it would hang if it were stiff, carried down the chain as it bends.
        const l = c.links[i]; l.aim.copy(l.rest).applyQuaternion(PQ); W.copy(l.p).sub(l.o); M.copy(wind).multiplyScalar(gust).addScaledVector(W, -1 / H);
        // Its speed is judged against the back that carries it: a dash takes the cloak along, a sudden stop does not fling it over the shoulder.
        const b = c.v.length(), sc = b > 12 ? 12 / b : 1, max = (c.cape ? FAST[Math.min(i, 4)] : 3) * H; W.addScaledVector(c.v, -H * sc); const s = W.length(); if (s > max) W.multiplyScalar(max / s); if (c.cape && W.y > max * 0.45) W.y = max * 0.45; W.multiplyScalar(KEEP).addScaledVector(c.v, H * sc * 0.985);
        l.o.copy(l.p); l.p.add(W).addScaledVector(M, H * H * AIR); l.p.y -= 9.8 * H * H; l.p.lerp(D.copy(E).add(l.aim), l.stiff);
        if (c.cape && this.ball > 0) l.p.lerp(HP, 0.3 * this.ball);
        this.clear(l.p, l.o, null); if (c.cape && i > 0) { M.copy(E).add(l.p).multiplyScalar(0.5); this.clear(M, null, l.p); }
        if (c.cape && this.chest) {
          // The back it lies on: the chest's for the first of it, the hips' for the rest.
          const k = Math.min(1, i / 3); D.set(0, 0, 1).applyQuaternion(CQ).multiplyScalar(1 - k).add(F.set(0, 0, 1).applyQuaternion(HQ).multiplyScalar(k)).normalize(); M.copy(CP).lerp(HP, k); const z = F.copy(l.p).sub(M).dot(D); if (z < l.back) { l.p.addScaledVector(D, l.back - z); l.o.lerp(l.p, 0.5); }
        }
        F.copy(l.p).sub(E).normalize();
        if (c.cape && this.ball < 0.5) { const top = LEVEL[Math.min(i, 4)]; F.applyQuaternion(CI); if (F.y > top) { const h = Math.hypot(F.x, F.z) || 1e-4, q = Math.sqrt(1 - top * top) / h; F.set(F.x * q, top, F.z * q); l.o.lerp(l.p, 0.6); } F.applyQuaternion(CQ); }
        l.p.copy(E).addScaledVector(F, l.len); if (l.p.y < floor + 0.02) { l.p.y = floor + 0.02; l.o.lerp(l.p, 0.3); F.copy(l.p).sub(E).normalize(); l.p.copy(E).addScaledVector(F, l.len); }
        D.copy(l.aim).normalize(); S.setFromUnitVectors(D, F); PQ.premultiply(S); E.copy(l.p);
      }
    }
    // Neighbours in a cloak are one cloth: they may close up, but not tear apart.
    for (let i = 1; i < this.chains.length; i++) { const a = this.chains[i - 1], b = this.chains[i]; if (a.col < 0 || b.what !== a.what || b.col !== a.col + 1) continue; const n = Math.min(a.links.length, b.links.length); for (let k = 1; k < n; k++) { const x = a.links[k].p, y = b.links[k].p, d = x.distanceTo(y), max = 0.17 + 0.03 * k; if (d > max) { D.copy(y).sub(x).multiplyScalar((d - max) / d * 0.35); x.add(D); y.sub(D); } } }
  }
}
