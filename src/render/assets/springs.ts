import { Quaternion, Vector3, type Bone, type Object3D } from 'three/webgpu';

/** Loose things on a rigged body: a cloak, the skirts of a coat, a chain. Any run of bones named `<What><column>_<n>` hangs, swings, drags in the wind and rests on the body. */
interface Link { bone: Bone; rest: Vector3; len: number; p: Vector3; o: Vector3; aim: Vector3; stiff: number }
interface Chain { root: Bone; body: Object3D; links: Link[]; col: number; what: string; was: Vector3 }
interface Limb { a: Object3D; b: Object3D; r: number; pa: Vector3; pb: Vector3 }
const Q = new Quaternion(), PQ = new Quaternion(), S = new Quaternion(), D = new Vector3(), E = new Vector3(), F = new Vector3(), W = new Vector3(), G = new Vector3(), H = 1 / 60;
/** Radii in metres on a man of 1.8 m. */
const LIMBS: [string, string, number][] = [['Hips', 'Chest', 0.17], ['Chest', 'Neck1', 0.16], ['LeftLeg', 'LeftShin', 0.105], ['RightLeg', 'RightShin', 0.105], ['LeftShin', 'LeftFoot', 0.085], ['RightShin', 'RightFoot', 0.085], ['LeftArm', 'LeftForeArm', 0.08], ['RightArm', 'RightForeArm', 0.08]];

export class Springs {
  private chains: Chain[] = []; private limbs: Limb[] = []; private acc = 0; private fresh = true; private t = Math.random() * 50; private from = new Vector3(); private root: Object3D;
  constructor(root: Object3D) {
    this.root = root; const at = (n: string) => root.getObjectByName(n);
    root.traverse(b => {
      const m = /^(Cape|Skirt)(.*)_0$/.exec(b.name); if (!m) return; const links: Link[] = []; let c = b as Bone, i = 0;
      for (;;) { const n = c.children.find(x => x.name.endsWith(`_${i + 1}`)) as Bone | undefined, rest = n ? n.position.clone() : links.length ? links[links.length - 1].rest.clone() : new Vector3(0, -0.2, 0); links.push({ bone: c, rest, len: rest.length(), p: new Vector3(), o: new Vector3(), aim: new Vector3(), stiff: 0 }); if (!n) break; c = n; i++; }
      // Held firmly where it is sewn on, free at the hem.
      links.forEach((l, k) => { l.stiff = m[1] === 'Cape' ? [0.30, 0.05, 0.02, 0.012, 0.008][Math.min(k, 4)] : [0.22, 0.07, 0.04][Math.min(k, 2)]; });
      this.chains.push({ root: b as Bone, body: b.parent!, links, col: /^\d+$/.test(m[2]) ? +m[2] : -1, what: m[1], was: new Vector3() });
    });
    this.chains.sort((a, b) => a.what.localeCompare(b.what) || a.col - b.col);
    const size = (at('Hips')?.position.y ?? 1) / 0.98; if (this.chains.length) for (const [a, b, r] of LIMBS) { const x = at(a), y = at(b); if (x && y) this.limbs.push({ a: x, b: y, r: r * size, pa: new Vector3(), pb: new Vector3() }); }
  }
  /** After a teleport, or when the body appears. */
  reset() { this.fresh = true; }
  /** Call after the pose is set. Wind is in metres a second; `floor` is the height the cloth may not pass. */
  update(dt: number, wind: Vector3, floor = -1e9) {
    if (!this.chains.length) return; this.root.updateWorldMatrix(true, true); this.root.getWorldPosition(D); if (D.distanceTo(this.from) > 3) this.fresh = true; this.from.copy(D);
    for (const l of this.limbs) { l.a.getWorldPosition(l.pa); l.b.getWorldPosition(l.pb); }
    if (this.fresh) { this.fresh = false; this.acc = 0; for (const c of this.chains) { c.body.getWorldQuaternion(PQ); c.root.getWorldPosition(E); c.was.copy(E); for (const l of c.links) { E.add(D.copy(l.rest).applyQuaternion(PQ)); l.p.copy(E); l.o.copy(E); } } }
    this.acc = Math.min(this.acc + dt, H * 4); while (this.acc >= H) { this.acc -= H; this.t += H; this.step(wind, floor); }
    for (const c of this.chains) { c.body.getWorldQuaternion(PQ); c.root.getWorldPosition(E); for (const l of c.links) { D.copy(l.rest).applyQuaternion(PQ).normalize(); F.copy(l.p).sub(E).normalize(); S.setFromUnitVectors(D, F); Q.copy(S).multiply(PQ); l.bone.quaternion.copy(PQ).invert().multiply(Q); PQ.copy(Q); E.addScaledVector(F, l.len); } }
  }
  private step(wind: Vector3, floor: number) {
    for (const c of this.chains) {
      c.body.getWorldQuaternion(PQ); c.root.getWorldPosition(E); const gust = 0.6 + 0.5 * Math.sin(this.t * 1.7 + c.col * 0.6) + 0.35 * Math.sin(this.t * 4.3 + c.col * 1.9); G.copy(E).sub(c.was); c.was.copy(E);
      for (const l of c.links) {
        // Where it would hang if it were stiff, carried down the chain as it bends.
        l.aim.copy(l.rest).applyQuaternion(PQ); W.copy(l.p).sub(l.o);
        // Cloth lags behind a sudden bend, but does not fly off on its own: no faster than 5 m/s against what it hangs from.
        W.sub(G).clampLength(0, 5 * H).add(G); const v = W.clone().divideScalar(H); D.copy(wind).multiplyScalar(gust).sub(v); l.o.copy(l.p); l.p.addScaledVector(W, 0.985).addScaledVector(D, H * H * 1.6); l.p.y -= 9.8 * H * H; l.p.lerp(D.copy(E).add(l.aim), l.stiff);
        for (const m of this.limbs) { D.copy(m.pb).sub(m.pa); const k = Math.max(0, Math.min(1, F.copy(l.p).sub(m.pa).dot(D) / D.lengthSq())); F.copy(l.p).sub(D.multiplyScalar(k).add(m.pa)); const d = F.length(); if (d < m.r && d > 1e-5) { l.p.addScaledVector(F, (m.r - d) / d); l.o.lerp(l.p, 0.25); } }
        if (l.p.y < floor + 0.02) { l.p.y = floor + 0.02; l.o.lerp(l.p, 0.3); }
        F.copy(l.p).sub(E).normalize(); l.p.copy(E).addScaledVector(F, l.len); D.copy(l.aim).normalize(); S.setFromUnitVectors(D, F); PQ.premultiply(S); E.copy(l.p);
      }
    }
    // Neighbours in a cloak are one cloth: they may close up, but not tear apart.
    for (let i = 1; i < this.chains.length; i++) { const a = this.chains[i - 1], b = this.chains[i]; if (a.col < 0 || b.what !== a.what || b.col !== a.col + 1) continue; const n = Math.min(a.links.length, b.links.length); for (let k = 1; k < n; k++) { const x = a.links[k].p, y = b.links[k].p, d = x.distanceTo(y), max = 0.17 + 0.03 * k; if (d > max) { D.copy(y).sub(x).multiplyScalar((d - max) / d * 0.35); x.add(D); y.sub(D); } } }
  }
}
