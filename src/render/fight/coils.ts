import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Mesh, MeshStandardNodeMaterial, Vector3, type Scene } from 'three/webgpu';

const N = 15, SIDES = 7, A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), UP = new Vector3(0, 1, 0);
/** How long each is in metres, how thick, how far along the wound it hangs from, and whether its other end is caught there too. */
const ROPES = [{ long: 1.15, fat: 0.026, at: 0.2, end: 0.75 }, { long: 0.95, fat: 0.022, at: 0.55, end: null }, { long: 0.7, fat: 0.03, at: 0.4, end: 0.95 }] as const;
interface Rope { p: Vector3[]; o: Vector3[]; out: number }
/** What a blade lets out of a belly: three wet ropes on short lines, that fall, swing, drag and lie. One mesh, made with the level and shown when it is wanted. */
export class Coils {
  private mesh: Mesh; private at: Float32Array; private n: Float32Array; private ropes: Rope[]; private lies = 0; private warm = 40; private rest = 0; private live = false;
  constructor(scene: Scene) {
    const k = ROPES.length * N, g = new BufferGeometry(), ix: number[] = []; this.at = new Float32Array(k * SIDES * 3); this.n = new Float32Array(k * SIDES * 3); g.setAttribute('position', new BufferAttribute(this.at, 3).setUsage(DynamicDrawUsage)); g.setAttribute('normal', new BufferAttribute(this.n, 3).setUsage(DynamicDrawUsage));
    ROPES.forEach((_, r) => { for (let i = 0; i < N - 1; i++) for (let s = 0; s < SIDES; s++) { const a = (r * N + i) * SIDES + s, b = (r * N + i) * SIDES + (s + 1) % SIDES; ix.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); } }); g.setIndex(ix);
    const m = new MeshStandardNodeMaterial({ color: new Color(0.2, 0.026, 0.022), roughness: 0.26, metalness: 0 }); this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.scale.setScalar(1e-4); scene.add(this.mesh);
    this.ropes = ROPES.map(() => ({ p: Array.from({ length: N }, () => new Vector3()), o: Array.from({ length: N }, () => new Vector3()), out: 0 }));
  }
  /** `along`: a place on the wound, 0 to 1, in the world. `open`: how far along it is open. `dt`: the kill's own seconds, slow when it is slow. */
  hold(along: (u: number, out: Vector3) => Vector3, open: number, dt: number, floor: number) {
    if (open <= 0) return; const m = this.mesh; m.visible = true; m.scale.setScalar(1); this.lies = 2.2;
    if (!this.live) { this.live = true; this.rest = 0; this.ropes.forEach((r, i) => { r.out = 0; for (let k = 0; k < N; k++) { along(ROPES[i].at, r.p[k]); r.o[k].copy(r.p[k]); } }); }
    this.rest += Math.min(dt, 0.05); const h = 1 / 120; while (this.rest >= h) { this.rest -= h; this.step(along, open, h, floor); } this.draw();
  }
  private step(along: (u: number, out: Vector3) => Vector3, open: number, h: number, floor: number) {
    ROPES.forEach((K, i) => {
      const r = this.ropes[i], top = along(K.at, A); if (open < K.at) { for (const q of [r.p, r.o]) for (const v of q) v.copy(top); return; }
      r.out = Math.min(1, r.out + h * 2.6); const seg = K.long * r.out / (N - 1), pin = K.end !== null && open > K.end ? along(K.end, B) : null;
      for (let k = 1; k < N; k++) { const p = r.p[k], o = r.o[k], low = p.y < floor + K.fat * 1.3, f = low ? 0.86 : 0.992; C.copy(p).sub(o).multiplyScalar(f); C.clampLength(0, 0.09); o.copy(p); p.add(C); p.y -= 9.8 * h * h; }
      r.p[0].copy(top); if (pin) r.p[N - 1].copy(pin);
      for (let n = 0; n < 6; n++) for (let k = 0; k < N - 1; k++) { const a = r.p[k], b = r.p[k + 1], l = C.copy(b).sub(a).length(); if (l <= seg || l < 1e-6) continue; C.multiplyScalar((l - seg) / l); const fa = k === 0, fb = !!pin && k === N - 2; if (fa && fb) continue; a.addScaledVector(C, fa ? 0 : fb ? 1 : 0.5); b.addScaledVector(C, fb ? 0 : fa ? -1 : -0.5); }
      /* It is stiff enough not to fold on itself. */ for (let k = 1; k < N - 1; k++) { C.copy(r.p[k - 1]).add(r.p[k + 1]).multiplyScalar(0.5).sub(r.p[k]); r.p[k].addScaledVector(C, 0.08); }
      for (let k = 1; k < N; k++) r.p[k].y = Math.max(r.p[k].y, floor + K.fat * 0.8);
    });
  }
  private draw() {
    ROPES.forEach((K, i) => { const r = this.ropes[i]; for (let k = 0; k < N; k++) {
      const p = r.p[k]; D.copy(r.p[Math.min(N - 1, k + 1)]).sub(r.p[Math.max(0, k - 1)]); if (D.lengthSq() < 1e-8) D.copy(UP); D.normalize(); A.set(0.31, 0.2, 0.93).addScaledVector(D, -D.dot(A)).normalize(); B.crossVectors(D, A); const f = K.fat * (0.82 + 0.3 * Math.sin(k * 2.3 + i) ** 2) * (K.end === null && k > N - 3 ? 0.35 + 0.3 * (N - 1 - k) : 1) * Math.min(1, r.out * 3);
      for (let s = 0; s < SIDES; s++) { const u = s / SIDES * Math.PI * 2, x = Math.cos(u), y = Math.sin(u), j = ((i * N + k) * SIDES + s) * 3; for (const [c, a, b, q] of [[0, A.x, B.x, p.x], [1, A.y, B.y, p.y], [2, A.z, B.z, p.z]] as const) { const v = a * x + b * y; this.n[j + c] = v; this.at[j + c] = q + v * f; } }
    } }); const g = this.mesh.geometry; g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  /** After the kill they lie a moment and go with the body. */
  update(dt: number) { if (this.warm > 0 && --this.warm === 0 && !this.live) this.mesh.visible = false; if (this.live && (this.lies -= dt) <= 0) { this.live = false; this.mesh.visible = false; } }
  drop() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); }
}
