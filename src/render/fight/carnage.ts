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
import type { Cut, Solved } from './solved.ts';

const v = new Vector3(), UP: V3 = { x: 0, y: 1, z: 0 };
/** A drawn body, found once and kept. */
interface Worn { root: Object3D; mesh: SkinnedMesh; gore: Gore; blade: Object3D | null }
/** A cut artery: it beats, weaker each time. A corpse: it bleeds where it lies. */
interface Open { mesh: SkinnedMesh; part: number; t: number; next: number; last: number; /** Where the cut was, and how fast it goes. */ at?: V3; v?: V3 }
interface Corpse { e: Enemy; w: Worn; t: number; done: boolean; x: number; z: number; /** How long the body has not stirred, and where its head was. */ calm: number; head: V3; /** Seconds it has been going into the ground, or -1. */ sink: number }
/** A cut artery with solved blood: seconds from beat to beat, which grow, and how many times as long as with the older blood it goes on. */
const BEAT = { every: 0.33, long: 1.5 };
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
    this.severed.onBleed = (p, w, hard) => { const s = Math.hypot(w.x, w.z) || 1; if (hard) { this.blood.stain(STAIN.splat, { x: p.x, y: this.floor(p.x, p.y + 0.2, p.z) ?? p.y, z: p.z }, w.x / s, 0, w.z / s, 0, 1, 0, 0.35 + 0.5 * hard, 0.3 + 0.2 * hard, 0, 0); this.blood.spray(p, { x: w.x / s * 0.5, y: 0.6, z: w.z / s * 0.5 }, 3 + Math.round(hard * 6), 2.4, 0.9, p.y - 0.3, 0.8, 0.2); } else { const y = this.floor(p.x, p.y + 0.1, p.z) ?? -1e3; this.blood.spray(p, { x: -w.x / s * 0.4, y: 0.25, z: -w.z / s * 0.4 }, 4, 1.9, 0.7, y, 1.2, 0.35); this.blood.splash(p, { x: -w.x / s * 0.5, y: 0.1, z: -w.z / s * 0.5 }, 3, 1.5, 0.9, y, 1); } };
  }
  get meshes(): Mesh[] { return [this.blood.jets, this.blood.veils, this.blood.stains, this.quake.mesh]; }
  get caps(): InstancedMesh { return this.severed.caps; }
  dispose() { this.dead.dispose(); this.severed.dispose(this.scene); }

  // --- who is who ---------------------------------------------------------------
  /** As the level opens everyone stands exactly where the sim has them, which is how the drawn bodies are told apart. */
  private meet(id: string, p: V3, yaw: number, taken: Set<Object3D>): Worn | null {
    const best = bodyAt(this.scene.children, p, yaw, o => id !== 'hero' && (taken.has(o) || /* Dante is nobody else, even before he is known for himself. */ !!o.getObjectByName('body-hero'))), w = best && this.wear(id, best); if (w) taken.add(w.root); return w;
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
    const Q = this.sim.player.p, l = Math.hypot(o.p.x - Q.x, o.p.z - Q.z) || 1, out = { x: (o.p.x - Q.x) / l, y: 0, z: (o.p.z - Q.z) / l }, y = o.p.y, S = this.blood; ({ p, d } = this.path(p, d)); this.load(dies ? 0.6 + 0.4 * k : 0.25 + 0.4 * k, p); /* It comes out where the steel comes out, and a little where it went in. */ const r = 0.17, ex = { x: p.x + d.x * r, y: p.y + d.y * r, z: p.z + d.z * r }, en = { x: p.x - d.x * r, y: p.y - d.y * r, z: p.z - d.z * r }; S.spray(en, { x: -d.x * 0.6 - out.x * 0.5, y: 0.25 - d.y * 0.4, z: -d.z * 0.6 - out.z * 0.5 }, dies ? 9 : 5, 2.6, 0.8, y, 0.9, 0.2); if (this.solved?.ready) this.pour(ex, d, out, k, dies, way); else if (dies) {
      S.sheet(ex, d, out, 5 + k * 2, 0.3 + k * 0.14, y); S.splash(ex, d, 24 + Math.round(k * 14), 7.4 + k * 2, 0.6, y, 1.25); S.splash(ex, { x: d.x * 0.5 + out.x * 0.6, y: d.y * 0.4 + 0.55, z: d.z * 0.5 + out.z * 0.6 }, 18, 5.6, 0.9, y, 1.3); S.spray(ex, d, 40 + Math.round(k * 26), 5.4 + k * 2.4, 0.42, y, 1.3, 0.24); S.spray(ex, { x: d.x + out.x * 0.5, y: d.y + 0.5, z: d.z + out.z * 0.5 }, 16, 3.2, 0.7, y, 1.5, 0.3);
    } else { S.spray(ex, d, 22 + Math.round(k * 16), 4.4 + k * 2.4, 0.42, y, 1.05, 0.24); S.sheet(ex, d, out, 4 + k * 2, 0.15 + k * 0.1, y); S.splash(ex, d, 9 + Math.round(k * 7), 5.6 + k * 1.6, 0.5, y, 0.95); }
    const w = this.worn.get(o.id); if (w) { const s = o.spawn.kind === 'brute' ? 1.32 : 1, f = -Math.sin(o.yaw) * out.x - Math.cos(o.yaw) * out.z, r = Math.cos(o.yaw) * out.x - Math.sin(o.yaw) * out.z, side = (S.rand() - 0.5) * 0.1; const G = w.gore, W = G.wound, dog = o.spawn.kind === 'hound', x = dog ? -r * 0.14 : (-r * 0.13 + side) * s, h = dog ? 0.86 + (S.rand() - 0.5) * 0.14 : (way === 'down' ? 1.42 : way === 'up' ? 1.16 : way === 'round' ? 1.12 : 1.28) * s, z = dog ? f * 0.3 + side : -Math.sign(-f || 1) * 0.11 * s, more = dog ? 0.12 + 0.08 * k : (0.13 + 0.1 * k) * s, top = G.cuts.neck;
      // The head is off, or going: it all comes from there, and runs down.
      if (!dog && (neck || o.lost.includes('head') || W.w > 0 && W.y > top - 0.06)) W.set(0, top - 0.03, -0.09 * s, 0.13 * s); else
      // Cut again, the stain he has is not to leap to the new place: the wound only widens that way.
      if (W.w > 0 && G.soak > 0.12) W.set(W.x + (x - W.x) * 0.3, W.y + (h - W.y) * 0.3, W.z + (z - W.z) * 0.3, Math.min(0.34 * s, Math.max(W.w, more) + 0.03)); else W.set(x, h, z, more);
      if (!dog && !neck && FALLEN.now /* where they are few, and each is looked at */ && !o.lost.includes('half')) { const T = this.steel, G = this.severed.gash(w.mesh, new Vector3(T?.p.x ?? p.x, T?.p.y ?? p.y, T?.p.z ?? p.z), new Vector3(T?.v.x ?? d.x, T?.v.y ?? d.y, T?.v.z ?? d.z), new Vector3(-out.x, 0, -out.z), Math.min(1, k + (dies ? 0.3 : 0)), way === 'thrust'); /* and there it bleeds from */ if (G) W.set(G.at.x, G.at.y, G.at.z, more); }
      w.gore.hot = 1; this.soaks(w.gore, dies ? 0.38 : 0.2); if (W.y > top - 0.06) w.gore.want = Math.min(0.55, w.gore.want!); w.gore.wet = 1; if (!this.flashed.includes(w.gore)) this.flashed.push(w.gore); }
    this.stain(l < 3.2 ? dies ? 0.05 + 0.03 * k : 0.018 : 0);
  }
  /** Blood that was solved, where a level has it. */ solved: Solved | null = null; /** Red mist, likewise. */ mist: ((p: V3, d: V3, k: number, floor: number) => void) | null = null;
  /** The same wound, with solved blood: the great shapes come from there, and only the fine drops and what lies on the ground from here. */
  private pour(ex: V3, d: V3, out: V3, k: number, dies: boolean, way: Way) {
    const S = this.blood, Q = this.solved!, R = S.rand, y = this.floor(ex.x, ex.y, ex.z) ?? ex.y - 1.2, cut: Cut = way === 'thrust' ? 'thrust' : dies ? k > 0.55 ? 'heavy' : 'slash' : k > 0.6 ? 'slash' : 'light', to = way === 'thrust' ? out : d;
    const near = S.near ? 0.6 : 1 /* in a finisher the lens stands beside him */, lean = (R() < 0.5 ? -1 : 1) * (0.12 + R() * 0.3), big = (dies ? 1.75 : 1.25) * (0.92 + R() * 0.16) * near, far = { x: ex.x - d.x * 0.16, y: ex.y + 0.03, z: ex.z - d.z * 0.16 }; Q.splash(cut, ex, to, out, big, 0, lean);
    if (dies) { Q.splash('light', ex, { x: to.x, y: to.y + 0.35, z: to.z }, out, 1.9 * near, 0.01, -Math.sign(lean) * 0.6); Q.splash('back', far, { x: out.x * 0.8 + d.x * 0.5, y: 0.4, z: out.z * 0.8 + d.z * 0.5 }, { x: d.x, y: 0, z: d.z }, 1.7 * near, 0.012, lean); }
    S.spray(ex, to, dies ? 16 : 8, 4.6 + k * 2, 0.45, y, 0.8, 0.3); S.marks(ex, to, dies ? 11 : 5, 3.4 + k * 1.6, 0.45, dies ? 1.2 : 0.8); if (dies) S.marks(ex, { x: out.x * 0.7, y: 0.2, z: out.z * 0.7 }, 5, 2.4, 0.6); this.mist?.(ex, to, dies ? 0.5 + 0.35 * k : 0.25 + 0.2 * k, y);
  }
  /** The heart goes on for a little: one solved beat, from where the neck is now and the way it points now. `k`: 1 at the first, 0 at the last. */
  private beat(p: V3, d: V3, k: number, half: boolean, v?: V3) {
    const S = this.blood, R = S.rand, y = this.floor(p.x, p.y + 0.2, p.z) ?? p.y - 1.2, l = Math.hypot(d.x, d.z), a = R() * 6.283, h = l > 0.12 ? { x: d.x / l, y: 0, z: d.z / l } : { x: Math.cos(a), y: 0, z: Math.sin(a) }, out = { x: -h.z, y: 0, z: h.x }, size = (0.5 + 0.5 * k) * (half ? 0.9 : 1) * (S.near ? 0.85 : 1.15) * (0.9 + R() * 0.2);
    if (d.y > 0.5) { /* Still up: it stands over him, leaned the way the neck leans, and rains back. */ this.solved!.splash('neck', p, { x: h.x, y: -Math.min(0.8, Math.acos(Math.min(1, d.y))), z: h.z }, out, size, 0, 0, v); S.marks(p, { x: h.x * 0.5, y: 0.8, z: h.z * 0.5 }, 2 + Math.round(4 * k), 1.6 + k, 0.8, 0.6); }
    else { /* He lies, or is going down: along the ground. */ this.solved!.splash('thrust', p, { x: h.x, y: Math.max(-0.3, d.y), z: h.z }, out, size * 0.8, 0, (R() - 0.5) * 0.6, v); S.marks(p, h, 3 + Math.round(5 * k), 1.8 + 1.4 * k, 0.4, 0.7); }
    S.spray(p, d, 3 + Math.round(5 * k), 1.6 + 1.6 * k, 0.5, y, 0.7, 0.2);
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
  adopt(id: string, root: Object3D) { if (this.worn.get(id)) return; /* One of a few is only met late: the body is his own, and what is cut off it stays off. */ if (this.sim.enemies.find(e => e.id === id)?.common !== false) this.lent.add(id); const w = this.wear(id, root); if (w) this.worn.set(id, w); else this.lent.delete(id); }
  release(id: string): boolean { if (!this.lent.delete(id)) return false; const w = this.worn.get(id); this.worn.set(id, null); if (w) { this.opened = this.opened.filter(o => o.mesh !== w.mesh); this.severed.mend(w.mesh, w.blade); w.gore.want = w.gore.soak = 0; w.gore.wound.w = 0; } return true; }
  /** Thrown against stone or a friend. */
  burst(p: V3, n: V3, k: number, floor: number) { this.blood.spray(p, n, 8 + Math.round(12 * k), 3 + 3 * k, 0.8, floor, 1.1, 0.3); }
  roar(p: V3, r: number) { this.quake.hit(p, r, (x, z) => this.floor(x, p.y + 0.3, z)); }

  /** Dante's edge this frame, for the plane of a cut: where in a body it is, along the blade, and the way it goes. */ private steel: { p: Vector3; b: Vector3; v: Vector3 } | null = null; private edgeWas: Edge | null = null; /** The edge as it is in his hand in this frame and the two before, act or no act. */ private hand: Edge[] = [];
  /** What the blade carries out of a body: strands, each with its place along the edge, its share of the speed there, how thick it is and how many metres of swing it lasts. */ private film: { k: number; f: number; w: number; left: number; seed: number; out: number }[] = []; private dripped = 0;
  /** Told every frame before `update`. `e`: null when no blow is being struck. `held`: the edge in his hand whatever he does. */
  blade(e: Edge | null, near: V3 | null, held: Edge | null = e) {
    const o = this.edgeWas; if (e && o) { const b = new Vector3(e[3] - e[0], e[4] - e[1], e[5] - e[2]), l = b.length() || 1, k = near ? Math.min(1, Math.max(0.25, ((near.x - e[0]) * b.x + (near.z - e[2]) * b.z) / (b.x * b.x + b.z * b.z || 1))) : 0.7, at = (q: Edge) => new Vector3(q[0] + (q[3] - q[0]) * k, q[1] + (q[4] - q[1]) * k, q[2] + (q[5] - q[2]) * k), p = at(e), v = p.clone().sub(at(o)); if (v.lengthSq() > 1e-5) this.steel = { p, b: b.divideScalar(l), v }; } else if (!e) this.steel = null;
    this.edgeWas = e ? [...e] as Edge : null; if (!held) this.hand.length = 0; else { this.hand.unshift([...held] as Edge); if (this.hand.length > 3) this.hand.pop(); }
  }
  /** The steel is in him: which way it really goes and where it is, if it is anywhere near `p`. */
  private path(p: V3, d: V3): { p: V3; d: V3 } { const s = this.steel; if (!s || s.v.length() < 0.02 || Math.hypot(s.p.x - p.x, s.p.y - p.y, s.p.z - p.z) > 0.75) return { p, d }; const l = s.v.length(); return { p: { x: (s.p.x + p.x) / 2, y: (s.p.y * 2 + p.y) / 3, z: (s.p.z + p.z) / 2 }, d: { x: s.v.x / l, y: s.v.y / l, z: s.v.z / l } }; }
  /** The blade comes away wet: `k` 0 to 1. */
  private load(k: number, at: V3) {
    const R = this.blood.rand, e = this.hand[0]; let m = 0.7; if (e) { const x = e[3] - e[0], y = e[4] - e[1], z = e[5] - e[2]; m = Math.min(0.95, Math.max(0.3, ((at.x - e[0]) * x + (at.y - e[1]) * y + (at.z - e[2]) * z) / (x * x + y * y + z * z || 1))); }
    const n = Math.round(7 + 15 * k); this.film.length = 0; for (let i = 0; i < n; i++) { const big = i < n * 0.28; this.film.push({ k: Math.min(1, Math.max(0.12, m + (R() - 0.35) * (big ? 0.4 : 0.85))), f: big ? 0.16 + R() * 0.14 : 0.2 + R() * 0.3, w: (big ? 0.008 + R() * 0.011 : 0.0028 + R() * R() * 0.006) * (0.7 + 0.5 * k), left: (big ? 0.5 + R() * 0.9 : 0.7 + R() * R() * 2.6) * (0.6 + 0.6 * k), seed: R(), out: 0.08 + R() * 0.25 }); }
  }
  /** What is on the steel leaves it along the arc the steel is really drawn on. */
  private shed(dt: number) {
    const [e, o, z] = this.hand; if (!e || !o || dt < 1e-4) return; const S = this.blood, R = S.rand, tip = Math.hypot(e[3] - o[3], e[4] - o[4], e[5] - o[5]), wet = this.edge?.soak ?? 0;
    if (tip > 2.5 || tip / dt < 3) { // Held still, it runs down to the point and lets go there.
      if (tip / dt < 2.2 && wet > 0.18) { this.dripped -= dt; if (this.dripped <= 0) { this.dripped = (0.12 + R() * 0.4) / Math.min(1, wet * 1.4); const low = e[4] < e[1] ? 3 : 0, p = { x: e[low], y: e[low + 1], z: e[low + 2] }; S.drip(p, this.floor(p.x, p.y + 0.1, p.z) ?? -1e3); } } return; }
    if (!this.film.length) return; const n = Math.min(4, Math.ceil(tip / 0.35)), h = dt / n, at = (k: number, u: number): V3 => { const c = (i: number) => { const g = (q: Edge) => q[i] + (q[i + 3] - q[i]) * k, b = g(o), a = z ? g(z) : b * 2 - g(e), d = g(e), run = d - b, m = (d - a) / 2, w = run * 1.5 - m * 0.5, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * d + (u3 - u2) * w; }; return { x: c(0), y: c(1), z: c(2) }; };
    const lx = e[3] - e[0], ly = e[4] - e[1], lz = e[5] - e[2], L = Math.hypot(lx, ly, lz) || 1, y0 = this.floor(e[3], e[4] + 0.4, e[5]) ?? -1e3; for (const f of this.film) for (let i = 0; i < n && f.left > 0; i++) {
      const p = at(f.k, i / n), q = at(f.k, (i + 1) / n), a = at(f.k, i / n - 0.05), b = at(f.k, (i + 1) / n + 0.05), dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, far = Math.hypot(dx, dy, dz), v = far / h; if (v < 2) continue; f.left -= far; const g = f.f * Math.min(1, 15 / v), go = (s: V3, t: V3, w: number): V3 => { const l = Math.hypot(t.x - s.x, t.y - s.y, t.z - s.z) || 1, k = v * g * w; return { x: (t.x - s.x) / l * k + lx / L * k * f.out * 2, y: (t.y - s.y) / l * k + ly / L * k * f.out * 2, z: (t.z - s.z) / l * k + lz / L * k * f.out * 2 }; };
      S.flung(p, q, go(a, { x: p.x + (p.x - a.x), y: p.y + (p.y - a.y), z: p.z + (p.z - a.z) }, 1), go({ x: q.x - (b.x - q.x), y: q.y - (b.y - q.y), z: q.z - (b.z - q.z) }, b, 1), h, f.w * Math.min(1, 0.35 + f.left), y0, f.seed, R() < 0.3 ? 0.07 + f.w * 9 : 0);
    } this.film = this.film.filter(f => f.left > 0);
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
      const w = this.worn.get(c.e.id); if (!w) continue; const ice = this.iced(w); if (this.steel && c.lost.includes('half')) this.severed.steer(w.mesh, this.steel.p, this.steel.b, this.steel.v); for (const part of c.lost) for (const q of this.severed.cut(w.mesh, [part], c.push, S.rand, w.blade, c.e.still / 60)) { if (ice) continue; this.opened.push({ mesh: w.mesh, part: PARTS.indexOf(part), t: 0, next: 0, last: part === 'head' ? 1.9 : part === 'half' ? 1.3 : 1.4 }); const a = Math.hypot(c.push.x, c.push.z) || 1, d = { x: c.push.x / a, y: 0.25, z: c.push.z / a }; S.spray(q.p, d, 16, 7, 0.45, c.e.p.y, 1.4, 0.3); if (part === 'half') { const v = this.steel?.v, m = v?.length() || 1; S.sheet(q.p, v ? { x: v.x / m, y: v.y / m + 0.1, z: v.z / m } : d, { x: d.x, y: 0, z: d.z }, 4.6, 0.34, c.e.p.y); S.spray(q.p, { x: d.x * 0.6, y: 0.35, z: d.z * 0.6 }, 14, 2.4, 1.1, c.e.p.y, 1.7, 0.3); } else S.sheet(q.p, d, q.d, 5, 0.2, c.e.p.y); }
    } this.due.length = 0;
    const p = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 };
    for (const o of this.opened) { o.t += flow; const beats = !!this.solved?.ready && (PARTS[o.part] === 'head' || PARTS[o.part] === 'half'), end = beats ? o.last * BEAT.long : o.last; if (beats && flow > 1e-4 && this.severed.stump(o.mesh, o.part, p, d)) { const a = o.at, w = o.v ??= { x: 0, y: 0, z: 0 }; if (a) { const x = (p.x - a.x) / flow, y = (p.y - a.y) / flow, z = (p.z - a.z) / flow, l = Math.max(1, Math.hypot(x, y, z) / 4); w.x += (x / l - w.x) * 0.5; w.y += (y / l - w.y) * 0.5; w.z += (z / l - w.z) * 0.5; } o.at = { ...p }; } while (o.next < o.t && o.next < end) { if (beats) { if (this.severed.stump(o.mesh, o.part, p, d)) this.beat(p, d, 1 - o.next / end, PARTS[o.part] === 'half', o.v); o.next += BEAT.every * (1 + 0.35 * o.next / end); continue; } if (this.severed.stump(o.mesh, o.part, p, d)) { const f = this.floor(p.x, p.y + 0.2, p.z) ?? -1e3; S.gush(p, d, 1 - o.next / o.last, f, PARTS[o.part] === 'half' ? 0.13 : 0.035); } o.next += 0.085 + 0.13 * (Math.floor(o.next / 0.085) % 3 === 2 ? 1 : 0); } } this.opened = this.opened.filter(o => o.t < o.last * (this.solved?.ready ? BEAT.long : 1));
    for (const c of this.corpses) {
      c.t += dt; if (c.e.state !== 'dead') { c.done = true; c.sink = 99; this.gone.delete(c.e.id); this.severed.mend(c.w.mesh, c.w.blade); this.rime(c.e.id, 0); c.w.gore.want = c.w.gore.soak = 0; c.w.gore.wound.w = 0; continue; }
      const m = Math.hypot(c.e.p.x - c.x, c.e.p.z - c.z); if (m > 0.55 && m < 3 && c.e.hurled !== 2) { const f = this.floor(c.e.p.x, c.e.p.y + 0.3, c.e.p.z); if (f !== null && c.e.p.y - f < 0.2) S.stain(STAIN.smear, { x: (c.x + c.e.p.x) / 2, y: f, z: (c.z + c.e.p.z) / 2 }, (c.e.p.x - c.x) / m, 0, (c.e.p.z - c.z) / m, 0, 1, 0, m * 1.5, 0.5); c.x = c.e.p.x; c.z = c.e.p.z; } else if (m >= 3) { c.x = c.e.p.x; c.z = c.e.p.z; }
      if (c.t > 0.75 && !c.done && this.iced(c.w)) c.done = true;
      if (c.t > 0.75 && !c.done && (c.t > 3 || c.e.p.y - (this.floor(c.e.p.x, c.e.p.y + 0.3, c.e.p.z) ?? -1e3) < 0.25)) { c.done = true; const cut = c.w.gore.lost.findIndex(x => x === 1), b = c.w.mesh.skeleton.bones; if (cut < 0 || !this.severed.stump(c.w.mesh, cut, p, d)) { v.setFromMatrixPosition((b.find(q => q.name === 'Chest') ?? b[B.chest] ?? b[0]).matrixWorld); p.x = v.x; p.y = v.y; p.z = v.z; } S.pool({ x: p.x + d.x * 0.15, y: p.y, z: p.z + d.z * 0.15 }, cut >= 0 ? 1.5 + S.rand() * 0.6 : 1.15 + S.rand() * 0.4, 2.6); }
      if (c.sink < 0) this.settle(sim, c, dt);
    } this.lie(dt);
    this.shed(flow); this.severed.update(dt); S.update(flow); this.solved?.update(flow); this.quake.update();
  }
  /** Once it has stopped moving, and stopped bleeding out, it is set down among the dead, and its own body is put away. */
  private settle(sim: Sim, c: Corpse, dt: number) {
    if (c.w.gore.gash?.length || c.e.t < 46 && sim.level.enemies.some(e => e.breed === 'gorged') /* one who eats them pulls them about first */) return; /* an open cut is on his own body only */ const F = sim.player.fin; if (!this.dead.can(c.w.mesh) || !c.w.root.visible || F && (F.foe === c.e.id || F.also === c.e.id) /* still in his hands, however quiet */) return; const b = c.w.mesh.skeleton.bones.find(q => q.name === 'Head'); if (!b) return; v.setFromMatrixPosition(b.matrixWorld); const far = Math.hypot(v.x - c.head.x, v.y - c.head.y, v.z - c.head.z); c.head.x = v.x; c.head.y = v.y; c.head.z = v.z; if (dt > 0) c.calm = far / dt < 0.06 ? c.calm + dt : 0;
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
  private floor(x: number, y: number, z: number): number | null { const g = this.sim.world.ground(x, z, y + 0.4, 0.05); return g && y - g.y < 40 && !this.sim.level.movers.some(m => m.solid === g.s.id) ? g.y + this.soft(x, g.y, z) : null; }
  /** How far the drawn ground stands above or below the level floor of the rules here. */ soft: (x: number, y: number, z: number) => number = () => 0;
  /** The drawn body of this one, the hero under 'hero'. */
  bodyOf(id: string): Object3D | null { return (id === 'hero' ? this.me : this.worn.get(id))?.root ?? null; }
  /** What a drop meets on its way that is not floor. Two more lines, either side, tell which way the stone faces. */
  private stone(a: V3, b: V3): { at: V3; n: V3 } | null {
    const W = this.sim.world, k = W.ray(a, b); if (k >= 1) return null; const at = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }, f = this.floor(at.x, at.y, at.z); if (f !== null && at.y - f < 0.12) return null;
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, sx = -dz / l * 0.08, sz = dx / l * 0.08, far = 1.6, end = (s: number) => ({ x: a.x + dx * far + sx * s, y: at.y, z: a.z + dz * far + sz * s }), from = (s: number) => ({ x: a.x + sx * s, y: at.y, z: a.z + sz * s }), r = W.ray(from(1), end(1)), q = W.ray(from(-1), end(-1)); let nx = -dx / l, nz = -dz / l;
    if (r < 1 && q < 1) { const X = 2 * sx + dx * far * (r - q), Z = 2 * sz + dz * far * (r - q), m = Math.hypot(X, Z) || 1, s = Z / m * nx - X / m * nz > 0 ? 1 : -1; nx = Z / m * s; nz = -X / m * s; } return { at: { x: at.x + nx * 0.015, y: at.y, z: at.z + nz * 0.015 }, n: { x: nx, y: 0, z: nz } };
  }
}
