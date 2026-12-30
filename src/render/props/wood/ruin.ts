import { BufferGeometry, Group, InstancedMesh, type Material, Matrix4, Mesh, Quaternion, Vector3 } from 'three/webgpu';
import type { Sim } from '../../../sim/sim.ts';
import { ASKS } from '../../fx/asks.ts';

/** How much comes down as she hunts him: stones at once in the air or lying, and seconds between two of them. */
const R = { n: 72, every: 0.085, g: 19, lie: 5, /** Metres along the way, from behind him to well ahead. */ back: -7, on: 30 };
interface Stone { p: Vector3; v: Vector3; q: Quaternion; spin: Vector3; a: number; size: number; t: number; floor: number; down: boolean }
const NONE = new Matrix4().makeScale(0, 0, 0);

/** The hillside goes to pieces round the chase: stones break out of the banks, bounce across the way and shatter, and the ground jumps. Nothing here can hurt him; what can is the sim's (perils.ts), and shows itself first. */
export class Ruin {
  readonly root = new Group(); private mesh: InstancedMesh; private stones: Stone[] = []; private next = 0; private i = 0; private tree: Group; private log: Mesh; private lain = 0; private m = new Matrix4(); private s = new Vector3(); private dq = new Quaternion(); private rand: () => number; private was: object | null = null; private crashed = false; private paw = 0; private held: object | null = null; private rock: Mesh; private roll: { rim: Vector3; to: Vector3; t: number; dur: number; v: Vector3; hops: number; past: boolean; yaw: number } | null = null; private up = 0; private thrown: object | null = null;
  constructor(rock: BufferGeometry, stone: Material, trunk: BufferGeometry, bark: Material, rand: () => number) {
    this.rand = rand; this.mesh = new InstancedMesh(rock, stone, R.n); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false;
    for (let i = 0; i < R.n; i++) { this.stones.push({ p: new Vector3(0, -999, 0), v: new Vector3(), q: new Quaternion(), spin: new Vector3(1, 0, 0), a: 0, size: 0, t: 99, floor: 0, down: true }); this.mesh.setMatrixAt(i, NONE); }
    // The tree she brings down across him: hung from its foot.
    this.tree = new Group(); this.tree.rotation.order = 'YXZ'; this.log = new Mesh(trunk, bark); this.log.castShadow = true; this.log.scale.setScalar(0.62); this.log.position.set(0, 0.42, -8.7); this.tree.add(this.log); this.tree.visible = false; this.rock = new Mesh(rock, stone); this.rock.castShadow = this.rock.receiveShadow = true; this.rock.scale.setScalar(1.95); this.rock.visible = false; this.rock.frustumCulled = false; this.root.add(this.mesh, this.tree, this.rock);
  }
  /** `c`: the chase that is on. `she`: where she is drawn. */
  update(dt: number, sim: Sim, c: Sim['chases'][number] | undefined, she: Vector3, running: boolean) {
    if (dt <= 0) return; const live = !!c && (c.id === 'wolf' || c.id === 'wolf-again'); if (dt > 9) { this.clear(); return; }
    if (live && (this.next -= dt) <= 0) { this.next = R.every * (0.5 + this.rand()); this.shed(sim, c!); }
    // While the lens stands before him and looks back, nothing of any size comes between the two.
    const n = sim.perils.now, shot = n && sim.perils.left < 0.84 && sim.perils.left > -0.3 ? n : null, P = sim.player.p, fx = shot ? -Math.sin(shot.yaw) : 0, fz = shot ? -Math.cos(shot.yaw) : 0;
    let any = false; for (let i = 0; i < R.n; i++) { const o = this.stones[i]; if (o.t > R.lie) continue; any = true; this.fly(o, dt);
      if (shot && o.size > 0.26) { const x = o.p.x - P.x, z = o.p.z - P.z, on = x * fx + z * fz, off = x * -fz + z * fx, wide = 1.1 + o.size + Math.max(0, on) * 0.24; if (on > -0.8 && on < 11 && Math.abs(off) < wide) { if (shot !== this.held) { o.t = 99; this.mesh.setMatrixAt(i, NONE); continue; } const by = (Math.sign(off) || 1) * (wide - Math.abs(off)) * Math.min(1, dt * 14); o.p.x += -fz * by; o.p.z += fx * by; } } const k = o.size * (o.t > R.lie - 0.6 ? Math.max(0, (R.lie - o.t) / 0.6) : 1); if (k <= 0) { this.mesh.setMatrixAt(i, NONE); o.t = 99; } else this.mesh.setMatrixAt(i, this.m.compose(o.p, o.q, this.s.setScalar(k))); }
    this.held = shot; this.mesh.visible = any; if (any) this.mesh.instanceMatrix.needsUpdate = true; this.hill(dt, sim); this.fell(dt, sim);
    // Her weight, felt through the ground.
    if (live && running && (this.paw += dt) > 0.34) { this.paw = 0; ASKS.jolts.push({ k: 0.2, p: { x: she.x, y: she.y, z: she.z } }); ASKS.noises.push({ name: 'g_step', p: { x: she.x, y: she.y, z: she.z }, db: -2, rate: 1.25 + this.rand() * 0.2 }); if (this.rand() < 0.6) ASKS.bursts.push({ p: { x: she.x, y: she.y + 0.2, z: she.z }, what: 'dust', size: 1.7, n: 4, wide: 1.2 }); }
  }
  /** The scanned stones, once they have come. */
  dress(small: BufferGeometry, m0: Material, great: BufferGeometry, m1: Material) { this.mesh.geometry = small; this.mesh.material = m0; this.rock.geometry = great; this.rock.material = m1; }
  clear() { for (let i = 0; i < R.n; i++) { this.stones[i].t = 99; this.mesh.setMatrixAt(i, NONE); } this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = false; this.tree.visible = false; this.was = null; this.roll = null; this.rock.visible = false; }
  private shed(sim: Sim, c: Sim['chases'][number]) {
    const r = this.rand, s = Math.max(1, Math.min(c.path.length - 1, c.u + R.back + (R.on - R.back) * r())), q = c.path.at(s), yaw = c.path.yaw(s), side = r() < 0.5 ? -1 : 1, x = Math.cos(yaw) * side, z = -Math.sin(yaw) * side, off = 6 + r() * 3, big = r() ** 3, g = sim.world.ground(q.x + x * 3, q.z + z * 3, q.y + 2, 0.2);
    const o = this.stones[this.i = (this.i + 1) % R.n]; o.size = 0.16 + big * 0.85; o.p.set(q.x + x * off, q.y + 4.5 + r() * 5, q.z + z * off); o.v.set(-x * (2.5 + r() * 5), r() * 3, -z * (2.5 + r() * 5)); o.spin.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); o.a = 3 + r() * 9; o.t = 0; o.floor = (g ? g.y : q.y) + o.size * 0.5; o.down = false;
    if (big > 0.12) ASKS.bursts.push({ p: { x: o.p.x, y: o.p.y, z: o.p.z }, what: 'dust', size: 1 + big * 2, n: 4, wide: 0.8 });
  }
  /** The lip of the hill goes from under her: a whole row of stones at once, over the edge. */
  brow(p: { x: number; y: number; z: number }, yaw: number, drop = 5, many = 34) {
    const r = this.rand, fx = -Math.sin(yaw), fz = -Math.cos(yaw); for (let i = 0; i < many; i++) { const w = (r() - 0.5) * 11, d = 1 + r() * 2, o = this.stones[this.i = (this.i + 1) % R.n]; o.size = 0.2 + r() ** 2 * 0.9; o.p.set(p.x + fx * d - fz * w, p.y - r() * 1.2, p.z + fz * d + fx * w); o.v.set(fx * (1.5 + r() * 4), r() * 3.5, fz * (1.5 + r() * 4)); o.spin.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); o.a = 3 + r() * 8; o.t = -r() * 0.4; o.floor = p.y - drop + o.size * 0.4; o.down = false; }
    this.mesh.visible = true;
  }
  /** What is pushed off the shelf above him as he climbs: small stones first, and with a `boulder` a rock as high as he is, that strikes the wall once, crosses his way at the moment the sim says and goes on over the edge. */
  private hill(dt: number, sim: Sim) {
    const n = sim.perils.now; if (n && !n.peril.chase && n !== this.thrown) {
      this.thrown = n; const top = sim.perils.rim(n), yaw = n.yaw + Math.PI / 2 * n.peril.side; this.up = top ? top.y - n.from.y : 0;
      if (top) { this.brow(top, yaw, this.up, 20); ASKS.noises.push({ name: 'collapse', p: { ...top }, db: 5, rate: 1.2 }); ASKS.jolts.push({ k: 0.5, p: { ...n.p } }); ASKS.bursts.push({ p: { ...top }, what: 'dust', size: 3, n: 10, wide: 3 }); if (n.peril.kind === 'boulder') this.roll = { rim: new Vector3(top.x, top.y + 1, top.z), to: new Vector3(), t: 0, dur: n.peril.secs, v: new Vector3(), hops: 0, past: false, yaw }; }
    }
    const B = this.roll, o = this.rock; o.visible = !!B; if (!B) return; B.t += dt; const fx = -Math.sin(B.yaw), fz = -Math.cos(B.yaw), H = 1.35;
    if (n && n === this.thrown && !B.past) B.to.set(n.p.x, n.p.y + H, n.p.z);
    if (B.t < B.dur) {
      // Two arcs: off the edge and down to the foot of the wall, and from there up and into his way.
      const u = B.t / B.dur, k = 0.62, w = u < k ? u / k : (u - k) / (1 - k), reach = u < k ? 0.55 * w : 0.55 + 0.45 * w, high = u < k ? B.to.y + (B.rim.y - B.to.y) * (1 - w * w) + 0.5 * w * (1 - w) * 4 : B.to.y + 1.5 * w * (1 - w) * 4; o.position.set(B.rim.x + (B.to.x - B.rim.x) * reach, high, B.rim.z + (B.to.z - B.rim.z) * reach);
      if (u >= k && !B.hops) { B.hops = 1; this.thud(o.position, 0.8); }
    } else {
      if (!B.past) { B.past = true; const d = Math.hypot(B.to.x - B.rim.x, B.to.z - B.rim.z) * 0.45 / (B.dur * 0.38); B.v.set(fx * d, 2.5, fz * d); o.position.copy(B.to); this.thud(o.position, 1); }
      B.v.y -= R.g * dt; o.position.addScaledVector(B.v, dt); const g = sim.world.ground(o.position.x, o.position.z, o.position.y, 0.2); if (g && B.v.y < 0 && o.position.y < g.y + H) { o.position.y = g.y + H; if (B.v.y < -4) this.thud(o.position, 0.7); B.v.y *= -0.3; } if (B.t > B.dur + 4) this.roll = null;
    }
    o.quaternion.premultiply(this.dq.setFromAxisAngle(this.s.set(-fz, 0, fx).negate(), 6.5 * dt));
  }
  private thud(at: Vector3, k: number) { const p = { x: at.x, y: at.y - 1.3, z: at.z }; ASKS.bursts.push({ p, what: 'dust', size: 3, n: 10, wide: 2, deep: 1 }); ASKS.jolts.push({ k, p }); ASKS.noises.push({ name: 'collapse', p, db: 5 + k * 2, rate: 0.95 }); }
  private fly(o: Stone, dt: number) {
    o.t += dt; if (o.down) return; o.v.y -= R.g * dt; o.p.addScaledVector(o.v, dt); o.q.premultiply(this.dq.setFromAxisAngle(o.spin, o.a * dt));
    if (o.p.y > o.floor || o.v.y > 0) return; const hard = -o.v.y; o.p.y = o.floor;
    if (o.size > 0.4 && hard > 5) { const p = { x: o.p.x, y: o.p.y, z: o.p.z }; ASKS.bursts.push({ p, what: 'dust', size: 1.2 + o.size * 1.6, n: 6, wide: 0.9 }); ASKS.jolts.push({ k: 0.16 + o.size * 0.22, p }); ASKS.noises.push({ name: 'g_earth', p, db: -5 + o.size * 6, rate: 1.5 - o.size * 0.6 }); }
    if (hard < 2.2) { o.down = true; return; } o.v.y = hard * 0.32; o.v.x *= 0.72; o.v.z *= 0.72; o.a *= 0.7;
  }
  /** The tree of a `trunk` peril lands where he will be, at the moment the sim says. */
  private fell(dt: number, sim: Sim) {
    const n = sim.perils.now, T = this.tree; if (n && n.peril.kind === 'trunk' && n !== this.was) { this.was = n; this.crashed = false; this.lain = 0; T.visible = true; const p = n.from; ASKS.noises.push({ name: 'timber', p: { ...p }, db: 6, rate: 0.7 }); }
    if (!T.visible) return; if (n && n === this.was) {
      const side = n.peril.side, rx = Math.cos(n.yaw) * side, rz = -Math.sin(n.yaw) * side, left = sim.perils.left, u = Math.min(1, n.t / n.peril.secs); if (left > 0 || !this.crashed) { T.position.set(n.p.x + rx * 9.5, n.p.y, n.p.z + rz * 9.5); T.rotation.y = Math.atan2(rx, rz); }
      if (!n.peril.chase && left > 0) T.position.y += this.up * (1 - u ** 2.2); T.rotation.x = left > 0 ? 1.32 * (1 - u ** 2.4) : Math.sin(Math.min(1, -left / 0.3) * Math.PI) * 0.035;
      if (left <= 0 && !this.crashed) { this.crashed = true; for (const k of [-5, 0, 4, 8]) ASKS.bursts.push({ p: { x: n.p.x + rx * k, y: n.p.y + 0.3, z: n.p.z + rz * k }, what: 'dust', size: 3.2, n: 9, wide: 2.2, deep: 1.2 }); ASKS.jolts.push({ k: 1, p: { ...n.p } }); ASKS.noises.push({ name: 'collapse', p: { ...n.p }, db: 6 }, { name: 'timber', p: { ...n.p }, db: 8, rate: 1.4 }); }
    }
    if (this.crashed && (this.lain += dt) > 7) { T.visible = false; this.was = null; }
  }
}
