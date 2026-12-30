import type { Enemy, Sim } from './sim.ts';
import type { V3, Zone } from './types.ts';
import { clamp, DT, fwd, hdist, inZone } from './math.ts';
import { heroMove } from './combat/moves.ts';
import { movesOf } from './arsenal/keeper.ts';

/** A frozen lake that a fight can break. */
export interface LakeSpec {
  /** The level's solids whose top is the ice. Nothing stands on them where it is open. */ sheet: string[]; y: number;
  /** Where it can break: outside of these it is as thick as it is deep. */ thin: { x: number; z: number; r: number }[];
  /** Places inside those that hold for ever: a way in, a road, whatever would shut him out. */ firm?: Zone[];
  /** Metres to the bed. */ deep: number;
}
export const ICE = {
  /** Metres from the middle of one plate to the next. */ plate: 1.5,
  /** Seconds it stays open; then it knits from the edges inward for so long, and bears again once `bears` of that is done. */ open: 11, knit: 3.5, bears: 0.7,
  /** New ice is weaker: this much of what breaks it has been done already. Whole ice forgets a crack at so much a second. */ scar: 0.4, heals: 0.012,
  /** Most plates open at once. After that it only cracks. */ most: 70,
  /** What a plate that goes does to those beside it. */ spread: 0.14,
  /** Who goes in. Metres under: when he is in, and how deep a giant stands in it. */ in: 0.35, waist: 1.25,
  giant: { dmg: 0.16, secs: 3.4, out: 0.8 }, hero: { dmg: 9, cold: 0.6, secs: 1.15, from: 1.3 },
  /** What does it: radius, and force at the middle. One is enough for whole ice. */
  by: { plunge: [3.6, 1.9], down: [1.5, 0.45], slam: [2.3, 0.85], stamp: [2.5, 0.6], ruin: [7.5, 1.9], body: [1.1, 0.3], giant: [2.4, 1.3], burst: [1.3, 0.35], sky: [0, 0.9], fire: [2.7, 0.085], burn: [1, 0.006] } as const,
} as const;
const hash = (i: number, j: number, k: number) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

/** Plates: every place belongs to the nearest of a scatter of points, so they are broken the way ice is, and the picture can work out the same edges from the same points. */
export class Ice {
  readonly spec: LakeSpec; private s: Sim;
  /** The grid: its corner in cells, and how many each way. One point in each cell. */ readonly i0: number; readonly j0: number; readonly w: number; readonly d: number;
  readonly px: Float32Array; readonly pz: Float32Array; /** 1: it never opens. */ readonly firm: Uint8Array;
  /** 0 whole to 1 broken. */ readonly hurt: Float32Array; /** Seconds since it went, or -1. */ readonly age: Float32Array;
  /** Where what broke it came from, and how hard, for the pieces. */ readonly from: Float32Array;
  /** Goes up whenever a plate opens or shuts. */ turns = 0; /** Goes up whenever anything about it changes. */ marks = 0; openNow = 0;
  /** Set by a way of moving that takes him under: then he neither falls in nor is hauled out. Let go when he dies. */ holds = false;
  /** Grooves cut since they were last read, for the picture. */ readonly grooves: { a: V3; b: V3; deep: number }[] = [];
  private live = new Set<number>(); private acts = new Map<string, string>(); private stuck = new Map<string, { t: number; bed: string }>(); private sunk = new Set<string>(); private steps = new Map<string, number>();
  constructor(s: Sim, spec: LakeSpec) {
    this.s = s; this.spec = spec; const c = ICE.plate, lo = (k: 'x' | 'z') => Math.floor(Math.min(...spec.thin.map(q => q[k] - q.r)) / c) - 2, hi = (k: 'x' | 'z') => Math.ceil(Math.max(...spec.thin.map(q => q[k] + q.r)) / c) + 2;
    this.i0 = lo('x'); this.j0 = lo('z'); this.w = hi('x') - this.i0; this.d = hi('z') - this.j0; const n = this.w * this.d; this.px = new Float32Array(n); this.pz = new Float32Array(n); this.firm = new Uint8Array(n); this.hurt = new Float32Array(n); this.age = new Float32Array(n).fill(-1); this.from = new Float32Array(n * 3);
    const sheet = new Set(spec.sheet), on = s.level.solids.filter(o => !sheet.has(o.id) && !o.off && o.c.y - o.h.y < spec.y + 0.4 && o.c.y + o.h.y > spec.y + 0.02);
    for (let j = 0; j < this.d; j++) for (let i = 0; i < this.w; i++) {
      const k = j * this.w + i, x = this.px[k] = (this.i0 + i + 0.5 + (hash(this.i0 + i, this.j0 + j, 1) - 0.5) * 0.8) * c, z = this.pz[k] = (this.j0 + j + 0.5 + (hash(this.i0 + i, this.j0 + j, 2) - 0.5) * 0.8) * c, p = { x, y: spec.y + 0.5, z };
      const edge = i < 2 || j < 2 || i > this.w - 3 || j > this.d - 3, near = (o: typeof on[0]) => { const a = Math.cos(o.yaw), b = Math.sin(o.yaw), dx = x - o.c.x, dz = z - o.c.z; return Math.abs(dx * a - dz * b) < o.h.x + 1.1 && Math.abs(dx * b + dz * a) < o.h.z + 1.1; };
      if (edge || !spec.thin.some(q => Math.hypot(x - q.x, z - q.z) < q.r) || spec.firm?.some(q => inZone(p, q)) || on.some(near)) this.firm[k] = 1;
    }
    s.world.pierce(spec.sheet, (x, z) => this.isOpen(x, z) && !(s.player.fin && Math.hypot(x - s.player.p.x, z - s.player.p.z) < 2.6) /* a finisher is one piece: the floor waits until it is done */);
  }
  /** Which plate this place belongs to, or -1 off the grid. */
  at(x: number, z: number): number {
    const c = ICE.plate, i = Math.floor(x / c) - this.i0, j = Math.floor(z / c) - this.j0; if (i < 1 || j < 1 || i > this.w - 2 || j > this.d - 2) return -1; let best = Infinity, k = -1;
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) { const q = b * this.w + a, dx = this.px[q]! - x, dz = this.pz[q]! - z, l = dx * dx + dz * dz; if (l < best) { best = l; k = q; } } return k;
  }
  /** How far a plate has frozen over again: 0 open water, 1 shut. */
  shut(k: number) { const a = this.age[k]!; return a < 0 ? 1 : clamp((a - ICE.open) / ICE.knit, 0, 1); }
  isOpen(x: number, z: number) { if (!this.openNow) return false; const k = this.at(x, z); return k >= 0 && this.age[k]! >= 0 && this.shut(k) < ICE.bears; }
  /** For whoever is under it: the height of its underside, whether it is shut there, and where the bed is. */
  roof(x: number, z: number) { return { y: this.spec.y - 0.35, shut: !this.isOpen(x, z), bed: this.spec.y - this.spec.deep }; }
  /** A line cut into it, by a skate or a blade. It weakens nothing. */
  groove(a: V3, b: V3, deep: number) { if (this.grooves.length < 64) this.grooves.push({ a: { ...a }, b: { ...b }, deep }); }

  private around(p: V3, r: number, fn: (k: number, d: number) => void) {
    const c = ICE.plate, a0 = Math.max(0, Math.floor((p.x - r) / c) - this.i0 - 1), a1 = Math.min(this.w - 1, Math.floor((p.x + r) / c) - this.i0 + 1), b0 = Math.max(0, Math.floor((p.z - r) / c) - this.j0 - 1), b1 = Math.min(this.d - 1, Math.floor((p.z + r) / c) - this.j0 + 1);
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) { const k = j * this.w + i, l = Math.hypot(this.px[k]! - p.x, this.pz[k]! - p.z); if (l < r) fn(k, l); }
  }
  /** Something comes down on it. `his`: Dante's own blow never takes the ice from under his own feet. Returns how many plates went. */
  strike(p: V3, r: number, force: number, his = false): number {
    if (Math.abs(p.y - this.spec.y) > 1.2) return 0; const P = this.s.player.p, mine = his ? this.at(P.x, P.z) : -1, go: number[] = []; let hit = 0;
    this.around(p, r + 0.3, (k, l) => {
      if (this.age[k]! >= 0) { /* knitting ice goes again at a touch */ if (this.shut(k) > 0 && force > 0.2) { this.age[k] = 0; this.turns++; this.marks++; } return; }
      const f = force * (1 - 0.75 * (l / (r + 0.3)) ** 2); if (f < 0.002) return; hit++; const was = this.hurt[k]!, holds = this.firm[k] || k === mine || his && Math.hypot(this.px[k]! - P.x, this.pz[k]! - P.z) < 0.95; this.hurt[k] = Math.min(holds ? 0.92 : 1, was + f); this.live.add(k); this.marks++; if (this.hurt[k]! >= 1) go.push(k);
    });
    let n = 0; for (const k of go) if (this.break(k, p, force)) n++; if (n) { this.tell('open', p, n, r); } else if (hit && force > 0.2) this.tell('crack', p, hit, r); return n;
  }
  /** Open at once, whatever state it is in. */
  open(p: V3, r: number): number { let n = 0; this.around(p, r, k => { if (!this.firm[k] && this.age[k]! < 0 && this.break(k, p, 1.2)) n++; }); const k = this.at(p.x, p.z); if (k >= 0 && !this.firm[k] && this.age[k]! < 0 && this.break(k, p, 1.2)) n++; if (n) this.tell('open', p, n, r); return n; }
  private break(k: number, p: V3, force: number): boolean {
    if (this.openNow >= ICE.most || this.age[k]! >= 0) { this.hurt[k] = Math.min(this.hurt[k]!, 0.95); return false; }
    this.age[k] = 0; this.hurt[k] = 1; this.from.set([p.x, p.z, force], k * 3); this.live.add(k); this.openNow++; this.turns++; this.marks++;
    for (const q of [k - 1, k + 1, k - this.w, k + this.w]) if (this.age[q]! < 0) { this.hurt[q] = Math.min(0.96, this.hurt[q]! + ICE.spread); this.live.add(q); } return true;
  }
  /** It freezes over at once. */
  mend(p: V3, r: number) { this.around(p, r, k => { if (this.age[k]! >= 0 && this.age[k]! < ICE.open) { this.age[k] = ICE.open; this.marks++; } }); }
  private tell(phase: 'crack' | 'open' | 'shut' | 'in' | 'out', p: V3, n: number, r: number, by?: string) { this.s.emit({ t: 'ice', p: { x: p.x, y: this.spec.y, z: p.z }, phase, n, r, by }); }
  reset() { this.hurt.fill(0); this.age.fill(-1); this.live.clear(); this.acts.clear(); this.sunk.clear(); this.steps.clear(); this.grooves.length = 0; for (const o of this.stuck.values()) this.s.world.remove(o.bed); this.stuck.clear(); this.openNow = 0; this.holds = false; this.turns++; this.marks++; }

  step() {
    for (const e of [...this.s.events]) this.feel(e); this.blows(); this.knit(); this.foes(); this.hero();
  }
  /** What has just happened on it. */
  private feel(e: Sim['events'][number]) {
    const B = ICE.by, s = this.s;
    switch (e.t) {
      case 'swing': if (e.move === 'plunge') this.strike(e.p, B.plunge[0], B.plunge[1], true); break;
      case 'doom': if (e.kind === 'earth' && e.phase === 'fall') this.strike(e.p, B.ruin[0], B.ruin[1], true); else if (e.kind === 'ice' && e.phase === 'burst') this.mend(e.p, 6); break;
      case 'slam': if (e.on === 'floor') { const o = s.enemies.find(q => q.id === e.target), k = Math.min(1.4, e.speed / 9); if (o && o.spawn.kind !== 'umbra' && o.spawn.kind !== 'hound' && o.spawn.kind !== 'archer') this.strike(e.p, B.giant[0], B.giant[1] * k, true); else this.strike(e.p, B.body[0], B.body[1] * k, true); } break;
      case 'kill': { const o = s.enemies.find(q => q.id === e.target); if (o?.spawn.kind === 'brute') this.strike(e.p, B.giant[0], B.giant[1], true); break; }
      case 'burst': this.strike(e.p, B.burst[0], B.burst[1], true); break;
      case 'strike': if (e.what !== 'shaft') this.strike(e.p, e.r + 0.4, B.sky[1]); break;
      case 'matter': if (e.m.t === 'land' && (e.m.kind === 'earth' || e.m.kind === 'ice')) this.strike(e.m.p, 0.7 + e.m.mass * 0.5, e.m.mass * (e.m.kind === 'earth' ? 0.55 : 0.25), true); break;
    }
  }
  /** Blows that come down, his and theirs, at the moment they land; the tread of giants; and fire. */
  private blows() {
    const s = this.s, P = s.player, B = ICE.by, fresh = (id: string, a: { id: string; n: number } | null) => { if (!a) { this.acts.delete(id); return false; } const now = `${a.id}/${a.n}`, was = this.acts.get(id); this.acts.set(id, now); return a.n > 0 && was !== now; };
    if (fresh('hero', P.act) && P.act!.id !== 'plunge' && P.state === 'attack') { const h = heroMove(P.act!.id).hits[P.act!.n - 1]; if (h?.way === 'down') { const f = fwd(P.yaw); this.strike({ x: P.p.x + f.x * 1.6, y: P.p.y, z: P.p.z + f.z * 1.6 }, B.down[0], B.down[1] * (P.act!.id === 'gathered' ? 2 : 1), true); } }
    for (const e of s.enemies) {
      if (e.common || e.state === 'dead' || e.state === 'dormant' || e.spawn.kind !== 'brute' && e.spawn.kind !== 'scourger') continue;
      if (fresh(e.id, e.act)) { const h = movesOf(e)[e.act!.id]?.hits[e.act!.n - 1], f = fwd(e.yaw); if (h?.way === 'down') this.strike({ x: e.p.x + f.x * 1.9, y: e.p.y, z: e.p.z + f.z * 1.9 }, B.slam[0], B.slam[1]); else if (h?.way === 'round') this.strike(e.p, B.stamp[0], B.stamp[1]); }
      if (e.speed > 1 && !this.stuck.has(e.id)) { const far = (this.steps.get(e.id) ?? 0) + e.speed * DT; if (far > 1.3) { this.steps.set(e.id, 0); this.strike(e.p, 0.9, 0.1); } else this.steps.set(e.id, far); }
    }
    for (const d of s.rites.dooms.live) if (!d.over && d.kind === 'fire') this.strike(d.at, B.fire[0], B.fire[1], true);
    for (const b of s.matter.bodies) if (b.kind === 'fire' && b.at === 'lying') this.strike(b.p, B.burn[0], B.burn[1] * Math.min(1.5, b.m), true);
  }
  private knit() {
    for (const k of this.live) {
      if (this.age[k]! < 0) { this.hurt[k] = Math.max(0, this.hurt[k]! - ICE.heals * DT); if (!this.hurt[k]) this.live.delete(k); continue; }
      let a = this.age[k]! + DT; if (a > ICE.open && this.held(k)) a = Math.min(a, ICE.open); this.age[k] = a; if (a > ICE.open) this.marks++; if (a < ICE.open + ICE.knit) continue;
      this.age[k] = -1; this.hurt[k] = ICE.scar; this.openNow--; this.turns++; this.marks++; this.tell('shut', { x: this.px[k]!, y: 0, z: this.pz[k]! }, 1, ICE.plate / 2);
    }
  }
  /** Somebody is in it: it does not close over him. */
  private held(k: number) { for (const id of this.stuck.keys()) { const e = this.s.enemies.find(q => q.id === id); if (e && this.at(e.p.x, e.p.z) === k) return true; } const P = this.s.player.p; return P.y < this.spec.y - 0.1 && this.at(P.x, P.z) === k; }

  private foes() {
    const s = this.s, y = this.spec.y;
    for (const [id, o] of this.stuck) {
      const e = s.enemies.find(q => q.id === id); if (!e || e.state === 'dead' || e.state === 'held' || e.state === 'broken') { if (e?.state === 'held' || e?.state === 'broken') continue; s.world.remove(o.bed); this.stuck.delete(id); if (e) this.drown(e); continue; }
      o.t += DT; if (o.t < ICE.giant.secs) { if (e.state !== 'stagger' || e.t < 0.2) { s.fight.cease(e); e.act = null; e.state = 'stagger'; e.t = 0.3; } e.push.x = e.push.z = 0; e.poise = Math.max(e.poise, 40); continue; }
      const to = this.ashore(e.p, 0.9); if (!to) { o.t = ICE.giant.secs - 1; continue; } s.world.remove(o.bed); this.stuck.delete(id); e.state = 'vault'; e.t = ICE.giant.out; e.vault = { from: { ...e.p }, to, arc: 0.5, secs: ICE.giant.out }; this.tell('out', e.p, 1, 1.2, id);
    }
    if (!this.openNow) return;
    for (const e of s.enemies) {
      if (e.state === 'dormant' || e.state === 'held' || e.state === 'vault' || this.stuck.has(e.id) || e.p.y > y + 0.06 || e.p.y < y - 6 || e.wing) continue;
      if (e.state === 'dead') { if (!e.hurled && this.isOpen(e.p.x, e.p.z)) { if (!this.sunk.has(e.id)) { this.sunk.add(e.id); this.tell('in', e.p, 1, 0.8, e.id); } e.p.y -= DT * 0.7; } continue; }
      if (this.sunk.has(e.id)) this.sunk.delete(e.id); if (!this.isOpen(e.p.x, e.p.z) && e.p.y > y - ICE.in) continue; if (e.state === 'idle') { e.state = 'chase'; e.t = 0; e.seen = 1; } if (e.p.y > y - ICE.in) continue;
      this.tell('in', e.p, 1, e.spawn.kind === 'brute' ? 1.8 : 0.8, e.id); const great = !e.common && (e.spawn.kind === 'brute' || e.spawn.kind === 'scourger' || !!e.rival || !!e.spawn.breed);
      if (great) { const dmg = Math.round(e.hp > 0 ? Math.max(e.hp * 0.1, e.hp * ICE.giant.dmg) : 0); e.hp -= dmg; const bed = `ice-bed-${e.id}`; e.p.y = y - ICE.waist; s.world.remove(bed); s.world.add({ id: bed, c: { x: e.p.x, y: e.p.y - 0.5, z: e.p.z }, h: { x: 0.7, y: 0.5, z: 0.7 }, yaw: 0 }); this.stuck.set(e.id, { t: 0, bed }); s.fight.cease(e); e.act = null; e.vy = 0; e.hurled = 0; e.push.x = e.push.z = 0; e.state = 'stagger'; e.t = 0.3; s.emit({ t: 'hit', p: { ...e.p }, target: e.id, heavy: true, move: 'slam', dmg, react: 'stagger' }); }
      else this.drown(e);
    }
  }
  private drown(e: Enemy) { if (e.state !== 'dead') { e.thrown = true; this.s.fight.slay(e, 'ledge', e.hp, 'down'); } e.hurled = 2; this.sunk.add(e.id); }
  /** The nearest firm ice to climb out on. */
  ashore(p: V3, room: number): V3 | null {
    const s = this.s; for (let r = 0.9; r < 16; r += 0.45) { let best: V3 | null = null, bs = Infinity; for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, q = { x: p.x + Math.sin(a) * r, y: this.spec.y, z: p.z + Math.cos(a) * r }; if (this.isOpen(q.x, q.z) || [0, 1, 2, 3].some(n => this.isOpen(q.x + Math.sin(n * 1.571) * room * 0.45, q.z + Math.cos(n * 1.571) * room * 0.45))) continue; const g = s.world.ground(q.x, q.z, q.y + 0.3, 0.05); if (!g || Math.abs(g.y - q.y) > 0.3 || !s.clear({ ...q, y: g.y })) continue; const near = s.fight.live().reduce((n, e) => n + (hdist(e.p, q) < 1.6 ? 1 : 0), 0); if (near < bs) { bs = near; best = { ...q, y: g.y }; } } if (best) return best; } return null;
  }
  private hero() {
    const s = this.s, P = s.player; if (this.holds || P.state !== 'air' || P.p.y > this.spec.y - ICE.in || P.p.y < this.spec.y - 4) return; if (this.at(P.p.x, P.p.z) < 0) return;
    const to = this.ashore(P.p, 0.5); if (!to) return; const H = ICE.hero; this.tell('in', P.p, 1, 1, 'hero'); P.p.y = this.spec.y - H.from; P.hp = Math.max(1, P.hp - H.dmg); P.cold = Math.max(P.cold, H.cold); P.sinceHurt = 0; P.plunge = false; P.act = null; s.grasp.drop(); s.haul(to, H.secs);
  }
}
