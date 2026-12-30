import { Vector3, type InstancedMesh, type Mesh, type Object3D, type Scene, type SkinnedMesh } from 'three/webgpu';
import type { Way } from '../../sim/combat/moves.ts';
import type { Enemy, Sim } from '../../sim/sim.ts';
import type { Lost, V3 } from '../../sim/types.ts';
import { Corpses, LYING } from '../body/corpses.ts';
import { FALLEN } from '../body/doll.ts';
import { gore, PARTS, Severed, SLOPE, type Gore, type Kept } from '../body/sever.ts';
import { B } from '../body/skel.ts';
import type { Env } from '../fx/env.ts';
import type { Edge } from './path.ts';
import { Blood, STAIN } from './blood.ts';
import { Quake } from './quake.ts';

const v = new Vector3(), UP: V3 = { x: 0, y: 1, z: 0 };
/** A drawn body, found once and kept. */
interface Worn { root: Object3D; mesh: SkinnedMesh; gore: Gore; blade: Object3D | null }
/** A cut artery: it beats, weaker each time. A corpse: it bleeds where it lies. */
interface Open { mesh: SkinnedMesh; part: number; t: number; next: number; last: number }
interface Corpse { e: Enemy; w: Worn; t: number; done: boolean; x: number; z: number; /** How long the body has not stirred, and where its head was. */ calm: number; head: V3; /** Seconds it has been going into the ground, or -1. */ sink: number }
/** Bones that show whether a body still moves. */
const QUIET = 0.22, SINK = 2.2;
/** The drawn body that stands at `p` and looks along `yaw`, if there is one that nobody wears yet. Men who are to come later wait on the very spot where Dante begins, so where it stands alone does not say whose it is. */
export function bodyAt(all: readonly Object3D[], p: V3, yaw: number, taken: (o: Object3D) => boolean): Object3D | null {
  let best: Object3D | null = null, d = 0.05; for (const o of all) { if ((o as Mesh).isMesh || Math.abs(o.rotation.y - yaw) > 0.02) continue; const q = Math.hypot(o.position.x - p.x, o.position.y - p.y, o.position.z - p.z); if (q >= d || taken(o)) continue; let has = false; o.traverse(m => { has ||= !!(m as SkinnedMesh).isSkinnedMesh && !!m.userData.look; }); if (has) { d = q; best = o; } } return best;
}
/** Everything red. Reads the sim, moves nothing in it. */
export class Carnage {
  blood: Blood; severed: Severed; quake: Quake; private sim: Sim; private scene: Scene; private worn = new Map<string, Worn | null>(); private me: Worn | null = null; private edge: Gore | null = null; private opened: Open[] = []; private corpses: Corpse[] = []; private due: { e: Enemy; lost: Lost[]; push: V3 }[] = [];
  private flashed: Gore[] = []; private sought = 0; private legged: object | null = null; /** The dead whose own bodies are no longer to be drawn. */ private gone = new Set<string>(); readonly dead: Corpses;
  constructor(scene: Scene, env: Env, sim: Sim, tone: readonly [number, number, number]) {
    this.sim = sim; this.scene = scene; this.blood = new Blood(env, { floor: (x, y, z) => this.floor(x, y, z), stone: (a, b) => this.stone(a, b), backed: (at, n) => this.sim.world.ray({ x: at.x + n.x * 0.12, y: at.y, z: at.z + n.z * 0.12 }, { x: at.x - n.x * 0.12, y: at.y, z: at.z - n.z * 0.12 }) < 1 }); this.quake = new Quake(env, tone); this.severed = new Severed(scene); this.dead = new Corpses(scene); this.severed.laid = put => this.dead.ends(put);
    this.severed.ground = (x, z, y) => this.floor(x, y, z) ?? -1e3; this.severed.wall = (a, b) => this.sim.world.ray(a, b);
    this.severed.onBleed = (p, w, hard) => { const s = Math.hypot(w.x, w.z) || 1; if (hard) { this.blood.stain(STAIN.splat, { x: p.x, y: this.floor(p.x, p.y + 0.2, p.z) ?? p.y, z: p.z }, w.x / s, 0, w.z / s, 0, 1, 0, 0.35 + 0.5 * hard, 0.3 + 0.2 * hard, 0, 0); this.blood.spray(p, { x: w.x / s * 0.5, y: 0.6, z: w.z / s * 0.5 }, 3 + Math.round(hard * 6), 2.4, 0.9, p.y - 0.3, 0.8, 0.2); } else this.blood.spray(p, { x: -w.x / s * 0.3, y: 0.1, z: -w.z / s * 0.3 }, 2, 1.6, 0.6, -1e3, 0.9, 0.35); };
  }
  get meshes(): Mesh[] { return [this.blood.jets, this.blood.veils, this.blood.stains, this.quake.mesh]; }
  get caps(): InstancedMesh { return this.severed.caps; }
  dispose() { this.dead.dispose(); this.severed.dispose(this.scene); }

  // --- who is who ---------------------------------------------------------------
  /** As the level opens everyone stands exactly where the sim has them, which is how the drawn bodies are told apart. */
  private meet(id: string, p: V3, yaw: number, taken: Set<Object3D>): Worn | null {
    const best = bodyAt(this.scene.children, p, yaw, o => id !== 'hero' && taken.has(o)), w = best && this.wear(id, best); if (w) taken.add(w.root); return w;
  }
  private lent = new Set<string>();
  private wear(id: string, best: Object3D): Worn | null {
    let mesh: SkinnedMesh | null = null, most = 0; (best as Object3D).traverse(o => { const m = o as SkinnedMesh; if (m.isSkinnedMesh && m.userData.look && m.geometry.getAttribute('grain')) { const n = m.geometry.getAttribute('position').count; if (n > most) { most = n; mesh = m; } } }); if (!mesh) return null;
    const m = mesh as SkinnedMesh, g = (m.userData.gore ??= gore(SLOPE)) as Gore, w: Worn = { root: best, mesh: m, gore: g, blade: ((best as Object3D).userData.blade as { bone: Object3D } | undefined)?.bone ?? null }; if (id !== 'hero') { const k = this.sim.enemies.find(e => e.id === id)?.spawn.kind; if (k === 'umbra' || k === 'archer') { this.severed.ready(m, w.blade); if (!this.lent.has(id)) this.dead.ready(m, w.blade); } else if (k === 'brute') this.severed.ready(m, null, ['head']); } return w;
  }
  private seek() {
    this.sought++; const P = this.sim.player, taken = new Set<Object3D>(); if (this.me) taken.add(this.me.root); for (const w of this.worn.values()) if (w) taken.add(w.root); if (!this.me) { this.me = this.meet('hero', P.p, P.yaw, taken); if (this.me?.blade) { const g = this.edge = gore(this.me.gore.cuts); this.me.blade.traverse(o => { if ((o as Mesh).isMesh) o.userData.gore = g; }); } }
    for (const e of this.sim.enemies) if (!e.common && !this.worn.get(e.id)) { /* One of the many is only ever lent a body: given one for good, he was laid down twice, and once bare of his skin. */ const w = this.meet(e.id, e.p, e.yaw, taken); if (w || this.sought > 20) this.worn.set(e.id, w); }
  }

  // --- what a blade does ----------------------------------------------------------
  /** `p`: where the edge met the body. `d`: the way it was going. `k`: 0 to 1, how heavy. */
  wound(o: Enemy, p: V3, d: V3, k: number, way: Way, dies: boolean, neck = false) {
    const Q = this.sim.player.p, l = Math.hypot(o.p.x - Q.x, o.p.z - Q.z) || 1, out = { x: (o.p.x - Q.x) / l, y: 0, z: (o.p.z - Q.z) / l }, y = o.p.y, S = this.blood; if (dies) {
      S.sheet(p, d, out, 6.4 + k * 2.4, 0.3 + k * 0.14, y); if (k > 0.3) S.sheet(p, { x: d.x, y: d.y + 0.35, z: d.z }, out, 4.6 + k * 2, 0.24 + k * 0.1, y, 0.025); S.sheet(p, { x: d.x * 0.5 + out.x * 0.7, y: 0.5, z: d.z * 0.5 + out.z * 0.7 }, out, 4 + k * 2, 0.26 + k * 0.12, y); S.spray(p, d, 26 + Math.round(k * 18), 6.2 + k * 3, 0.5, y, 1.35, 0.26); S.spray(p, { x: out.x, y: 0.5, z: out.z }, 7, 3.6, 0.6, y, 1.2, 0.3);
    } else { S.spray(p, d, 16 + Math.round(k * 14), 5 + k * 2.6, 0.42, y, 0.95, 0.26); S.sheet(p, d, out, 4.6 + k * 2, 0.15 + k * 0.1, y); }
    const w = this.worn.get(o.id); if (w) { const s = o.spawn.kind === 'brute' ? 1.32 : 1, f = -Math.sin(o.yaw) * out.x - Math.cos(o.yaw) * out.z, r = Math.cos(o.yaw) * out.x - Math.sin(o.yaw) * out.z, side = (S.rand() - 0.5) * 0.1; const G = w.gore, W = G.wound, dog = o.spawn.kind === 'hound', x = dog ? -r * 0.14 : (-r * 0.13 + side) * s, h = dog ? 0.86 + (S.rand() - 0.5) * 0.14 : (way === 'down' ? 1.42 : way === 'up' ? 1.16 : way === 'round' ? 1.12 : 1.28) * s, z = dog ? f * 0.3 + side : -Math.sign(-f || 1) * 0.11 * s, more = dog ? 0.12 + 0.08 * k : (0.13 + 0.1 * k) * s, top = G.cuts.neck;
      // The head is off, or going: it all comes from there, and runs down.
      if (!dog && (neck || o.lost.includes('head') || W.w > 0 && W.y > top - 0.06)) W.set(0, top - 0.03, -0.09 * s, 0.13 * s); else
      // Cut again, the stain he has is not to leap to the new place: the wound only widens that way.
      if (W.w > 0 && G.soak > 0.12) W.set(W.x + (x - W.x) * 0.3, W.y + (h - W.y) * 0.3, W.z + (z - W.z) * 0.3, Math.min(0.34 * s, Math.max(W.w, more) + 0.03)); else W.set(x, h, z, more);
      if (!dog && !neck && FALLEN.now /* where they are few, and each is looked at */ && !o.lost.includes('half')) { const T = this.steel, G = this.severed.gash(w.mesh, new Vector3(T?.p.x ?? p.x, T?.p.y ?? p.y, T?.p.z ?? p.z), new Vector3(T?.v.x ?? d.x, T?.v.y ?? d.y, T?.v.z ?? d.z), new Vector3(-out.x, 0, -out.z), Math.min(1, k + (dies ? 0.3 : 0)), way === 'thrust'); /* and there it bleeds from */ if (G) W.set(G.at.x, G.at.y, G.at.z, more); }
      w.gore.hot = 1; this.soaks(w.gore, dies ? 0.38 : 0.2); if (W.y > top - 0.06) w.gore.want = Math.min(0.55, w.gore.want!); w.gore.wet = 1; if (!this.flashed.includes(w.gore)) this.flashed.push(w.gore); }
    this.stain(l < 3.2 ? dies ? 0.05 + 0.03 * k : 0.018 : 0);
  }
  /** It is to spread, in a second or two, as far as this from where he was opened. */
  private soaks(g: Gore, more: number, least = 0) { const want = Math.min(0.85, Math.max(least, (g.want ?? g.soak) + more)); g.want = want; if (!this.creeping.includes(g)) this.creeping.push(g); }
  private creeping: Gore[] = [];
  /** One of the many is opened by the blade. His own drops and pools are drawn with him; this is what the edge takes with it. */
  slashed(o: Enemy, p: V3, d: V3, k: number, dies: boolean) {
    const Q = this.sim.player.p, l = Math.hypot(o.p.x - Q.x, o.p.z - Q.z) || 1, out = { x: (o.p.x - Q.x) / l, y: 0, z: (o.p.z - Q.z) / l }, y = o.p.y, S = this.blood; this.splashed(o, k, dies); if (!dies) { S.sheet(p, d, out, 4.4 + k * 2, 0.14 + k * 0.1, y); return; }
    const torn = o.lost.length ? 1 : 0; S.sheet(p, d, out, 7 + k * 2.6 + torn, 0.34 + k * 0.16, y); S.sheet(p, { x: d.x, y: d.y + 0.45, z: d.z }, out, 4.8 + k * 2 + torn, 0.26 + k * 0.12, y, 0.03); S.spray(p, d, 9 + torn * 6, 6.5 + k * 2, 0.35, y, 1.2, 0.2); if (torn) S.spray(p, UP, 7, 4.6, 0.4, y, 1.25, 0.2);
  }
  /** Cut open with no ground under him: it is flung wide against the sky along the whole sweep of the edge, and rains on those who stand below. */
  rained(o: Enemy, p: V3, d: V3, k: number) {
    const Q = this.sim.player.p, l = Math.hypot(o.p.x - Q.x, o.p.z - Q.z) || 1, out = { x: (o.p.x - Q.x) / l, y: 0, z: (o.p.z - Q.z) / l }, y = this.floor(p.x, p.y, p.z) ?? o.p.y, S = this.blood;
    S.sheet(p, d, out, 7.5 + k * 2, 0.36 + k * 0.14, y); S.sheet(p, { x: d.x, y: d.y + 0.5, z: d.z }, out, 5.2 + k * 2, 0.28, y, 0.03); S.spray(p, d, 13, 7, 0.3, y, 1.5, 0.3); S.gush(p, { x: out.x * 0.5 + d.x * 0.6, y: 0.35, z: out.z * 0.5 + d.z * 0.6 }, 1.5, y); S.spray(p, { x: 0, y: -1, z: 0 }, 6, 1.4, 0.4, y, 1.3, 0.5, 0.06);
  }
  /** What lands on Dante when another draws the wound. */
  splashed(o: Enemy, k: number, dies: boolean) { const Q = this.sim.player.p; this.stain(Math.hypot(o.p.x - Q.x, o.p.z - Q.z) < 3.2 ? dies ? 0.03 + 0.02 * k : 0.01 : 0); }
  /** On him, and more on the blade. */
  private stain(k: number) { if (!k) return; if (this.me) { this.me.gore.soak = Math.min(0.85, this.me.gore.soak + k); this.me.gore.wet = 1; } if (this.edge) { this.edge.soak = Math.min(0.92, this.edge.soak + k * 5); this.edge.wet = 1; } }
  /** A foe is dead. What came off is taken off when its body has been posed for this frame. */
  fall(o: Enemy, d: V3, k: number, lost: readonly Lost[]) {
    const b = o.blow, f = Math.min(1.7, 0.75 + (b?.force ?? 1) * 0.28 + k * 0.2), push = { x: d.x * 2.6 * f + (b?.x ?? 0) * 1.7 * f, y: d.y < 0 ? d.y : d.y * 3, z: d.z * 2.6 * f + (b?.z ?? 0) * 1.7 * f }; if (lost.length) this.due.push({ e: o, lost: [...lost], push }); const w = this.worn.get(o.id); if (w && !this.lent.has(o.id)) { this.corpses.push({ e: o, w, t: 0, done: false, x: o.p.x, z: o.p.z, calm: 0, head: { x: 0, y: 0, z: 0 }, sink: -1 }); this.soaks(w.gore, 0, 0.5); }
  }
  /** Whoever has hold of what came off this one. */
  keep(id: string, part: Lost, k: Kept) { const w = this.worn.get(id); return !!w && this.severed.keep(w.mesh, part, k); }
  /** What is frozen through does not bleed. */
  private iced(w: Worn) { return ((w.mesh.userData.look as { frost?: number } | undefined)?.frost ?? 0) > 0.5; }
  /** Ice on a body: how far it has crept. */
  rime(id: string, k: number) { const l = this.worn.get(id)?.mesh.userData.look as { frost?: number } | undefined; if (l) l.frost = k; }
  /** Taken off one who still lives, in the middle of a long finisher. */
  sever(o: Enemy, lost: readonly Lost[], push: V3) { this.due.push({ e: o, lost: [...lost], push }); }
  /** One of the many has no body of his own until he is taken in hand: this is the one he is lent, until `release`, which says whether it was so. */
  adopt(id: string, root: Object3D) { if (this.worn.get(id)) return; this.lent.add(id); const w = this.wear(id, root); if (w) this.worn.set(id, w); else this.lent.delete(id); }
  release(id: string): boolean { if (!this.lent.delete(id)) return false; const w = this.worn.get(id); this.worn.set(id, null); if (w) { this.opened = this.opened.filter(o => o.mesh !== w.mesh); this.severed.mend(w.mesh, w.blade); w.gore.want = w.gore.soak = 0; w.gore.wound.w = 0; } return true; }
  /** Thrown against stone or a friend. */
  burst(p: V3, n: V3, k: number, floor: number) { this.blood.spray(p, n, 8 + Math.round(12 * k), 3 + 3 * k, 0.8, floor, 1.1, 0.3); }
  roar(p: V3, r: number) { this.quake.hit(p, r, (x, z) => this.floor(x, p.y + 0.3, z)); }

  /** Dante's edge this frame, for the plane of a cut: where in a body it is, along the blade, and the way it goes. */ private steel: { p: Vector3; b: Vector3; v: Vector3 } | null = null; private edgeWas: Edge | null = null;
  /** Told every frame before `update`. Null: no blade in his hand. */
  blade(e: Edge | null, near: V3 | null) {
    const o = this.edgeWas; if (e && o) { const b = new Vector3(e[3] - e[0], e[4] - e[1], e[5] - e[2]), l = b.length() || 1, k = near ? Math.min(1, Math.max(0.25, ((near.x - e[0]) * b.x + (near.z - e[2]) * b.z) / (b.x * b.x + b.z * b.z || 1))) : 0.7, at = (q: Edge) => new Vector3(q[0] + (q[3] - q[0]) * k, q[1] + (q[4] - q[1]) * k, q[2] + (q[5] - q[2]) * k), p = at(e), v = p.clone().sub(at(o)); if (v.lengthSq() > 1e-5) this.steel = { p, b: b.divideScalar(l), v }; } else if (!e) this.steel = null;
    this.edgeWas = e ? [...e] as Edge : null;
  }
  // --- every frame ------------------------------------------------------------------
  update(sim: Sim, dt: number, flow = dt) {
    this.sim = sim; if (this.sought < 22) this.seek(); const H = this.me?.gore, S = this.blood;
    for (const g of this.flashed) g.hot = Math.max(0, g.hot - Math.max(flow, 1 / 120) * 34); this.flashed = this.flashed.filter(g => g.hot > 0);
    for (const g of this.creeping) g.soak = Math.min(g.want ?? 0, g.soak + ((g.want ?? 0) - g.soak) * Math.min(1, flow * 0.45) + flow * 0.02); this.creeping = this.creeping.filter(g => g.soak < (g.want ?? 0));
    if (H) { H.soak = Math.max(0, H.soak - dt * 0.007); H.wet *= Math.exp(-dt / 16); } if (this.edge) { this.edge.soak = Math.max(0, this.edge.soak - dt * 0.018); this.edge.wet *= Math.exp(-dt / 12); }
    // The low cut that takes the leg comes before the one that kills.
    const F = sim.player.fin; if (F && (F.id as string) === 'reap' && F.stop >= 1 && this.legged !== F) { this.legged = F; const e = sim.enemies.find(q => q.id === F.foe); if (e) { const y = sim.player.yaw; this.due.push({ e, lost: ['legL'], push: { x: -Math.cos(y) * 3, y: 0.6, z: Math.sin(y) * 3 } }); } }
    for (const c of this.due) {
      const w = this.worn.get(c.e.id); if (!w) continue; const ice = this.iced(w); if (this.steel && c.lost.includes('half')) this.severed.steer(w.mesh, this.steel.p, this.steel.b, this.steel.v); for (const part of c.lost) for (const q of this.severed.cut(w.mesh, [part], c.push, S.rand, w.blade, c.e.still / 60)) { if (ice) continue; this.opened.push({ mesh: w.mesh, part: PARTS.indexOf(part), t: 0, next: 0, last: part === 'head' ? 1.9 : part === 'half' ? 1.3 : 1.4 }); const a = Math.hypot(c.push.x, c.push.z) || 1, d = { x: c.push.x / a, y: 0.25, z: c.push.z / a }; S.spray(q.p, d, 16, 7, 0.45, c.e.p.y, 1.4, 0.3); S.sheet(q.p, d, q.d, 5.6, part === 'half' ? 0.36 : 0.22, c.e.p.y); if (part === 'half') S.spray(q.p, UP, 12, 3.6, 0.9, c.e.p.y, 1.5, 0.35); }
    } this.due.length = 0;
    const p = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 };
    for (const o of this.opened) { o.t += flow; while (o.next < o.t && o.next < o.last) { if (this.severed.stump(o.mesh, o.part, p, d)) { const f = this.floor(p.x, p.y + 0.2, p.z) ?? -1e3; S.gush(p, d, 1 - o.next / o.last, f); } o.next += 0.085 + 0.13 * (Math.floor(o.next / 0.085) % 3 === 2 ? 1 : 0); } } this.opened = this.opened.filter(o => o.t < o.last);
    for (const c of this.corpses) {
      c.t += dt; if (c.e.state !== 'dead') { c.done = true; c.sink = 99; this.gone.delete(c.e.id); this.severed.mend(c.w.mesh, c.w.blade); this.rime(c.e.id, 0); c.w.gore.want = c.w.gore.soak = 0; c.w.gore.wound.w = 0; continue; }
      const m = Math.hypot(c.e.p.x - c.x, c.e.p.z - c.z); if (m > 0.55 && m < 3 && c.e.hurled !== 2) { const f = this.floor(c.e.p.x, c.e.p.y + 0.3, c.e.p.z); if (f !== null && c.e.p.y - f < 0.2) S.stain(STAIN.smear, { x: (c.x + c.e.p.x) / 2, y: f, z: (c.z + c.e.p.z) / 2 }, (c.e.p.x - c.x) / m, 0, (c.e.p.z - c.z) / m, 0, 1, 0, m * 1.5, 0.5); c.x = c.e.p.x; c.z = c.e.p.z; } else if (m >= 3) { c.x = c.e.p.x; c.z = c.e.p.z; }
      if (c.t > 0.75 && !c.done && this.iced(c.w)) c.done = true;
      if (c.t > 0.75 && !c.done && (c.t > 3 || c.e.p.y - (this.floor(c.e.p.x, c.e.p.y + 0.3, c.e.p.z) ?? -1e3) < 0.25)) { c.done = true; const cut = c.w.gore.lost.findIndex(x => x === 1), b = c.w.mesh.skeleton.bones; if (cut < 0 || !this.severed.stump(c.w.mesh, cut, p, d)) { v.setFromMatrixPosition((b.find(q => q.name === 'Chest') ?? b[B.chest] ?? b[0]).matrixWorld); p.x = v.x; p.y = v.y; p.z = v.z; } S.pool({ x: p.x + d.x * 0.15, y: p.y, z: p.z + d.z * 0.15 }, cut >= 0 ? 1.5 + S.rand() * 0.6 : 1.15 + S.rand() * 0.4, 2.6); }
      if (c.sink < 0) this.settle(sim, c, dt);
    } this.lie(dt);
    this.severed.update(dt); S.update(flow); this.quake.update();
  }
  /** Once it has stopped moving, and stopped bleeding out, it is set down among the dead, and its own body is put away. */
  private settle(sim: Sim, c: Corpse, dt: number) {
    if (c.w.gore.gash?.length) return; /* an open cut is on his own body only */ const F = sim.player.fin; if (!this.dead.can(c.w.mesh) || !c.w.root.visible || F && (F.foe === c.e.id || F.also === c.e.id) /* still in his hands, however quiet */) return; const b = c.w.mesh.skeleton.bones.find(q => q.name === 'Head'); if (!b) return; v.setFromMatrixPosition(b.matrixWorld); const far = Math.hypot(v.x - c.head.x, v.y - c.head.y, v.z - c.head.z); c.head.x = v.x; c.head.y = v.y; c.head.z = v.z; if (dt > 0) c.calm = far / dt < 0.06 ? c.calm + dt : 0;
    // A siege raises its dead again after two seconds: there it is set down before that, whatever it is doing.
    const again = !!sim.level.sieges?.length, ripe = c.t > 1.95 && c.calm > QUIET && !this.opened.some(o => o.mesh === c.w.mesh); if (!ripe && !(again && c.e.t > 1.88) && c.t < 6) return;
    if (this.dead.lay(c.w.mesh, c.w.blade, c.w.gore, c.e.p, this.severed.ends(c.w.mesh))) { this.gone.add(c.e.id); c.w.root.visible = false; c.sink = 99; }
  }
  /** Who lies here still, in his own body or among the rest, and who goes. */
  private lie(dt: number) {
    const own = this.corpses.filter(c => c.sink < 0 && c.done && (c.w.gore.gash?.length || !this.dead.can(c.w.mesh))); if (own.length + this.dead.count > LYING && own.length) { const c = own.reduce((a, b) => this.dead.weight(a.e.p, a.t) > this.dead.weight(b.e.p, b.t) ? a : b); if (c.t > 12) c.sink = this.dead.seen(c.e.p) ? 0 : SINK; }
    for (const c of this.corpses) if (c.sink >= 0 && c.sink < 90) { c.sink += dt; const u = Math.min(1, c.sink / SINK); c.w.root.position.y -= 0.9 * u * u; if (u >= 1) { this.gone.add(c.e.id); c.w.root.visible = false; c.sink = 99; } }
    this.corpses = this.corpses.filter(c => c.sink < 90); this.dead.update(dt, own.length); if (this.sim.cutscene) this.dead.hidden = true;
  }
  /** The ground has closed over it. */
  swallow(id: string) { this.gone.add(id); for (const c of this.corpses) if (c.e.id === id) { c.w.root.visible = false; c.done = true; c.sink = 99; } }
  /** Whether this one's own body is no longer to be drawn. */
  buried(id: string) { return this.gone.has(id); }
  /** Back at the last checkpoint: the floor is cleared of the dead, not of the blood. */
  risen() { this.dead.clear(); this.gone.clear(); for (const c of this.corpses) this.severed.mend(c.w.mesh, c.w.blade); this.corpses.length = 0; this.opened.length = 0; }
  private floor(x: number, y: number, z: number): number | null { const g = this.sim.world.ground(x, z, y + 0.4, 0.05); return g && y - g.y < 40 && !this.sim.level.movers.some(m => m.solid === g.s.id) ? g.y : null; }
  /** What a drop meets on its way that is not floor. Two more lines, either side, tell which way the stone faces. */
  private stone(a: V3, b: V3): { at: V3; n: V3 } | null {
    const W = this.sim.world, k = W.ray(a, b); if (k >= 1) return null; const at = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }, f = this.floor(at.x, at.y, at.z); if (f !== null && at.y - f < 0.12) return null;
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, sx = -dz / l * 0.08, sz = dx / l * 0.08, far = 1.6, end = (s: number) => ({ x: a.x + dx * far + sx * s, y: at.y, z: a.z + dz * far + sz * s }), from = (s: number) => ({ x: a.x + sx * s, y: at.y, z: a.z + sz * s }), r = W.ray(from(1), end(1)), q = W.ray(from(-1), end(-1)); let nx = -dx / l, nz = -dz / l;
    if (r < 1 && q < 1) { const X = 2 * sx + dx * far * (r - q), Z = 2 * sz + dz * far * (r - q), m = Math.hypot(X, Z) || 1, s = Z / m * nx - X / m * nz > 0 ? 1 : -1; nx = Z / m * s; nz = -X / m * s; } return { at: { x: at.x + nx * 0.015, y: at.y, z: at.z + nz * 0.015 }, n: { x: nx, y: 0, z: nz } };
  }
}
