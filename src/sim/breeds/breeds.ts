/** The foes that belong to one circle and no other. They stand among the rest in `sim.enemies`, so that every blow, throw and finisher works on them; what is here is how they move and what brings them down. */
import type { V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { impact } from '../combat/fight.ts';
import { BREED, BREED_MOVES } from './moves.ts';
import { Talons } from './harpy.ts';
import type { BreedId } from './moves.ts';
import { Mad, mad } from './mad.ts';
import { Rolls, roller } from './roll.ts';
import { Purses } from './purse.ts';
import { Gorge } from './gorge.ts';
import { Leads } from './lead.ts';
import { Clefts } from './cleft.ts';
import { Stings } from './sting.ts';
import { Sullens } from './sullen.ts';
import { Ruleds } from './ruled.ts';
import { Neutrals } from './neutral.ts';
import { Lockeds } from './locked.ts';
import { Thieves } from './thief.ts';
import { Tears } from './tear.ts';
import { Curs } from './cur.ts';
import { Rams } from './ram.ts';
import { Seers, Tombs } from './tomb.ts';

/** A foe with a breed. `up`: the wind has it, and nothing that walks applies to it. */
export interface Wing {
  up: boolean; /** come: in from the storm. ride: round him. dive: through him. grip: in the giant's hand. seek: back to the other of the two. nest: the two, up on a stone, mending. bear: he hangs in her claws. */ mode: 'come' | 'ride' | 'dive' | 'grip' | 'seek' | 'nest' | 'bear'; /** How many of their stones they have used. */ nests: number; /** Seconds in this mode. */ t: number;
  /** Where it rides: angle about him, metres out, metres up; which way round. */ a: number; r: number; h: number; way: number;
  v: V3; from: V3; to: V3; out: V3; /** The other of the two, whoever holds it, or whom it holds. */ mate: string | null; /** She has been cut too often to fly. */ limp?: boolean; /** Seconds: on foot, until its next turn. */ foot: number; next: number;
}
const WINGED: readonly BreedId[] = ['carried', 'clasped', 'hurler', 'claw', 'harpy', 'neutral'];
const mix = (a: number, b: number, k: number) => a + (b - a) * k, ORDINARY = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'vault', 'idle']);
export const flying = (e: Enemy) => !!e.wing?.up;
export class Breeds {
  private s: Sim; private wait = 1.4; private both = 4; readonly talons: Talons; readonly tombs: Tombs; readonly seers: Seers; readonly mad: Mad; readonly rolls: Rolls; readonly purses: Purses; readonly rams: Rams; readonly gorge: Gorge; readonly tears: Tears; readonly curs: Curs; readonly leads: Leads; readonly clefts: Clefts; readonly stings: Stings; readonly sullens: Sullens; readonly ruleds: Ruleds; readonly thieves: Thieves; readonly lockeds: Lockeds; readonly neutrals: Neutrals;
  constructor(s: Sim) { this.s = s; this.talons = new Talons(s); this.tombs = new Tombs(s); this.seers = new Seers(s); this.mad = new Mad(s); this.rolls = new Rolls(s); this.purses = new Purses(s); this.rams = new Rams(s); this.gorge = new Gorge(s); this.tears = new Tears(s); this.curs = new Curs(s); this.leads = new Leads(s); this.clefts = new Clefts(s); this.stings = new Stings(s); this.sullens = new Sullens(s); this.ruleds = new Ruleds(s); this.thieves = new Thieves(s); this.lockeds = new Lockeds(s); this.neutrals = new Neutrals(s); }
  /** Nothing comes down on him, and the giant throws nothing, for so long. */
  hush(t: number) { this.wait = Math.max(this.wait, t); for (const e of this.s.enemies) if (e.wing && e.spawn.breed === 'hurler') e.wing.next = Math.max(e.wing.next, t); }
  /** What a foe begins with. */
  static born(breed: string | undefined, id: string): Wing | null {
    if (!breed || !WINGED.includes(breed as BreedId)) return null; let h = 7; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const k = (n: number) => (h >>> n & 255) / 255, C = breed === 'claw' ? BREED.claw : breed === 'harpy' ? BREED.harpy : BREED.carried;
    return { up: breed !== 'hurler', mode: 'come', nests: 0, t: 0, a: k(0) * Math.PI * 2, r: mix(C.r[0], C.r[1], k(8)), h: mix(C.h[0], C.h[1], k(16)), way: 1, v: { x: 0, y: 0, z: 0 }, from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 0, z: 0 }, out: { x: 0, y: 0, z: 0 }, mate: null, foot: k(4), next: breed === 'hurler' ? 0.8 : 1.6 + k(12) * 1.5 };
  }
  private riders(id?: string) { return this.s.enemies.filter(e => e.wing?.up && (id ? e.spawn.breed === id : e.spawn.breed === 'carried' || e.spawn.breed === 'claw' || e.spawn.breed === 'harpy') && e.state !== 'dead' && e.state !== 'dormant'); }
  private get him() { return !this.talons.load &&  this.s.player.state !== 'dead' && this.s.player.state !== 'finish' && this.s.player.state !== 'fly'; }

  /** Once a tick, before the foes: whose turn it is to come down. */
  direct() {
    const s = this.s, P = s.player, up = this.riders(); this.both -= DT; this.talons.check(); this.tombs.step(); this.mad.step(); this.rolls.step(); this.purses.step(); this.rams.step(); this.gorge.step(); this.tears.step(); this.curs.step(); this.clefts.step(); this.stings.step(); this.sullens.step(); this.lockeds.step(); this.neutrals.step(); if (!up.length) { this.wait = Math.max(this.wait, 0.6); return; } if (!this.him || (this.wait -= DT) > 0) return;
    if (up.some(e => e.act)) return; const G = up.some(e => e.spawn.breed === 'harpy') ? BREED.harpy.gap : BREED.carried.gap;
    // Nothing on the ground may land in the same breath.
    if (s.enemies.some(e => e.act && !e.wing?.up && Math.abs(impact(e) - 0.96) < 0.4)) return;
    const ready = up.filter(e => e.wing!.mode === 'ride' && hdist(e.p, P.p) < (e.spawn.breed === 'harpy' ? BREED.harpy.r[1] + 3 : BREED.carried.far) && this.clear(e));
    const seen = (e: Enemy) => Math.abs(angDiff(yawOf(e.p.x - P.p.x, e.p.z - P.p.z), s.gaze)); ready.sort((a, b) => a.last - b.last + (seen(a) - seen(b)) * 1.5); const e = ready[0]; if (!e) return;
    if (seen(e) > 1.5 && this.wait > -1.2) return; // from behind only if nobody in front will
    // Two of the Claws, from two sides.
    const claw = e.spawn.breed === 'claw', q = claw && this.both <= 0 ? ready.find(o => o !== e && o.spawn.breed === 'claw' && Math.abs(angDiff(yawOf(o.p.x - P.p.x, o.p.z - P.p.z), yawOf(e.p.x - P.p.x, e.p.z - P.p.z))) > BREED.claw.apart) : undefined;
    if (q) { this.both = BREED.claw.every[0] + s.rand() * (BREED.claw.every[1] - BREED.claw.every[0]); for (const [o, m] of [[e, q], [q, e]] as const) { this.begin(o, 'pincer'); o.wing!.mate = m.id; } this.wait = 3.2 / s.ease; s.fight.token = Math.max(s.fight.token, 1.6); return; }
    const bird = e.spawn.breed === 'harpy'; const take = bird && this.talons.may(e); if (take) this.talons.wait = BREED.harpy.again; this.begin(e, claw ? 'gaff' : bird ? take ? 'snatch' : 'rake' : 'swoop'); const giant = s.enemies.some(o => o.spawn.breed === 'hurler' && o.state !== 'dead' && o.state !== 'dormant'); this.wait = (1.1 + G[Math.min(G.length - 1, up.length - 1)] * (0.85 + s.rand() * 0.4)) * (giant ? BREED.hurler.awe : 1) / s.ease * (bird && this.talons.out() ? BREED.harpy.alone : 1); s.fight.token = Math.max(s.fight.token, 0.9);
  }
  private clear(e: Enemy) { const P = this.s.player.p; return this.s.world.ray({ x: e.p.x, y: e.p.y + 0.9, z: e.p.z }, { x: P.x, y: P.y + 1.2, z: P.z }) >= 1; }
  private begin(e: Enemy, id: string) { const w = e.wing!; this.s.fight.start(e, id); w.mode = 'dive'; w.t = 0; w.from = { ...e.p }; w.to = { ...this.s.player.p }; if (e.spawn.breed === 'harpy') this.s.emit({ t: 'wing', p: { ...e.p }, by: e.id, as: 'dive' }); }

  /** One foe, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    if (this.purses.tick(e) || this.rams.tick(e) || this.gorge.tick(e) || this.tears.tick(e) || this.curs.tick(e) || this.leads.tick(e) || this.clefts.tick(e) || this.stings.tick(e) || this.sullens.tick(e) || this.ruleds.tick(e) || this.thieves.tick(e) || this.lockeds.tick(e) || this.neutrals.tick(e)) return true; if (e.spawn.breed === 'entombed') return this.tombs.tick(e); if (mad(e)) return this.mad.tick(e); if (roller(e)) return this.rolls.tick(e); const w = e.wing; if (!w || e.state === 'dormant') return false;
    if (e.spawn.breed === 'hurler') return e.state !== 'dead' && this.hurler(e, w);
    if (w.up && (!ORDINARY.has(e.state) || this.s.arsenal.held(e.id))) { this.drop(e, w); return false; }
    if (!w.up) return this.afoot(e, w);
    w.t += DT; e.calm += DT; if (e.act && w.mode !== 'dive') e.act = null;
    // Frightened or cut at, it only swings wide: the wind does not let go of it for that.
    if (!e.act && e.state !== 'chase') { e.state = 'chase'; e.landed = false; if (w.mode === 'dive') w.mode = 'ride'; }
    if (e.spawn.breed === 'clasped') this.pair(e, w); else if (w.mode === 'bear') { /* what bears him moves her: harpy.ts */ } else if (w.mode === 'grip') this.gripped(e, w); else if (w.mode === 'dive') this.dive(e, w); else this.ride(e, w);
    const K = T.enemy[e.spawn.kind]; e.speed = Math.hypot(w.v.x, w.v.z); if (e.calm > T.poise.rest) e.poise = Math.min(K.poise, e.poise + T.poise.back * K.poise * DT); return true;
  }
  /** Struck out of the air. */
  private drop(e: Enemy, w: Wing) {
    const s = this.s, was = e.state, held = was === 'held'; w.up = false; w.foot = 0; w.t = 0; e.act = null; if (held) return;
    const over = e.p.y - (s.world.ground(e.p.x, e.p.z, e.p.y + T.step, 0.12)?.y ?? -Infinity);
    if (was === 'dead') { e.hurled = 2; e.vy = Math.max(e.vy, 1.5); return; } if (over < 0.25 && was !== 'launch') return;
    // It keeps what the wind had given it, and comes down with that.
    const hard = was !== 'stagger' && was !== 'launch'; if (was !== 'launch') { e.state = 'launch'; e.t = 9; e.vy = hard ? 0 : 2.4; e.lifted = Math.max(1, e.lifted); } if (hard && e.common) { e.thrown = true; e.trod = []; }
    const l = Math.hypot(w.v.x, w.v.z); if (l > 1 && Math.hypot(e.push.x, e.push.z) < 3) { e.push.x += w.v.x * 0.35; e.push.z += w.v.z * 0.35; e.hurled = 1; } this.home(e);
  }
  /** Nobody is lost over the edge for having been struck there: with no floor under it, it comes down toward him. */
  private home(e: Enemy) {
    const P = this.s.player.p, w = e.wing!; w.v = { x: 0, y: 0, z: 0 }; const d = hdist(e.p, P) || 1, x = (e.p.x - P.x) / d, z = (e.p.z - P.z) / d; if ([0, 1.4].every(k => { const g = this.s.world.ground(e.p.x + x * k, e.p.z + z * k, e.p.y + 0.5, 0); return g && g.y > P.y - 2.5; })) return; const v = clamp(d * 0.8, 4, 11); w.v = { x: (P.x - e.p.x) / d * v, y: 0, z: (P.z - e.p.z) / d * v }; e.push = { x: 0, z: 0 }; e.vy = Math.max(e.vy, 5); e.hurled = 1;
  }
  /** On its feet it fights as any shade does, until the wind takes it up again. */
  private afoot(e: Enemy, w: Wing): boolean {
    const s = this.s, C = e.spawn.breed === 'claw' || e.spawn.breed === 'harpy' ? { ...BREED.carried, foot: BREED[e.spawn.breed].foot } : BREED.carried, pair = e.spawn.breed === 'clasped', mate = pair ? this.mate(e) : null, low = !(pair && mate) && Math.abs(s.player.p.y - e.p.y) > 2.5; if (e.state !== 'launch' && e.state !== 'down') w.foot += DT * (low ? 6 : 1); if (e.act || e.state !== 'chase' && e.state !== 'circle' || s.arsenal.held(e.id)) return false; if (pair && !mate && !low) return false;
    if (w.foot < (pair ? BREED.clasped.foot : mix(C.foot[0], C.foot[1], e.side > 0 ? 0.2 : 0.8))) return false;
    if (pair && mate) { const q = mate; if (q.act || q.state !== 'chase' && q.state !== 'circle' && !q.wing!.up) return false; }
    w.up = true; w.mode = pair && mate ? 'seek' : 'ride'; w.t = 0; w.next = 2; w.v = { x: 0, y: C.lift, z: 0 }; w.a = yawOf(e.p.x - s.player.p.x, e.p.z - s.player.p.z); s.emit({ t: 'wing', p: { ...e.p }, by: e.id, as: 'up' }); return true;
  }

  // --- the Carried ------------------------------------------------------------
  /** Toward `to` at `v` metres a second at most, as something with weight goes. */
  private steer(e: Enemy, w: Wing, to: V3, v: number, pull: number) {
    const x = to.x - e.p.x, y = to.y - e.p.y, z = to.z - e.p.z, d = Math.hypot(x, y, z) || 1, sp = Math.min(v, d * 2.6), ax = x / d * sp - w.v.x, ay = y / d * sp - w.v.y, az = z / d * sp - w.v.z, a = Math.hypot(ax, ay, az), k = a > 0 ? Math.min(1, pull * DT / a) : 0;
    w.v.x += ax * k; w.v.y += ay * k; w.v.z += az * k; this.go(e, w.v.x * DT, w.v.y * DT, w.v.z * DT); if (Math.hypot(w.v.x, w.v.z) > 1) e.yaw = turn(e.yaw, yawOf(w.v.x, w.v.z), 5 * DT);
  }
  /** Moves it, and says whether stone was in the way. */
  private go(e: Enemy, x: number, y: number, z: number): boolean {
    const s = this.s, n = { x: e.p.x + x, y: e.p.y + y, z: e.p.z + z }, wx = n.x, wz = n.z; s.world.push(n, T.enemy[e.spawn.kind].r, 1.8, 0.1); e.p.x = n.x; e.p.z = n.z;
    const g = s.world.ground(n.x, n.z, Math.max(e.p.y, n.y) + 0.5, 0.2); e.p.y = g && n.y < g.y ? g.y : n.y; return Math.hypot(n.x - wx, n.z - wz) > 0.05;
  }
  private ride(e: Enemy, w: Wing) {
    const s = this.s, C = e.spawn.breed === 'claw' || e.spawn.breed === 'harpy' ? { ...BREED.carried, v: BREED[e.spawn.breed].v } : BREED.carried, P = s.player.p;
    if (w.mode === 'come') { if (w.t <= DT * 1.5) { const f = fwd(w.a); e.p = { x: P.x + f.x * 34, y: P.y + 13, z: P.z + f.z * 34 }; } if (hdist(e.p, P) < 13) w.mode = 'ride'; }
    // They keep apart: whoever is close behind another hangs back.
    let k = 1; for (const o of this.riders()) if (o !== e && o.wing!.mode !== 'dive') { const q = angDiff(o.wing!.a, w.a); if (Math.abs(q) < 0.7) k += (q > 0 ? -1 : 1) * (q === 0 && o.id < e.id ? -1 : 1) * 0.35; }
    w.a += C.turn * clamp(k, 0.4, 1.8) * DT; const f = fwd(w.a), h = w.h + Math.sin(s.time * 1.3 + w.foot * 9) * 0.6;
    this.steer(e, w, { x: P.x + f.x * w.r, y: P.y + h, z: P.z + f.z * w.r }, w.mode === 'come' ? C.v * 1.6 : C.v, C.pull);
  }
  /** Through him: the hanging, the fall, and the way out. The giant's throw is the same without the hanging. */
  private dive(e: Enemy, w: Wing) {
    const s = this.s, P = s.player, A = e.act; if (!A) { w.mode = 'ride'; w.t = 0; return; }
    const thrown = A.id === 'missile', claw = e.spawn.breed === 'claw', bird = e.spawn.breed === 'harpy', m = BREED_MOVES[claw ? 'claw' : bird ? 'harpy' : 'carried'][A.id]!, h = m.hits[0]!, warn = thrown ? 0 : claw ? BREED.claw.warn : bird ? BREED.harpy.warn : BREED.carried.warn, meet = (h.from + h.to) / 2; A.t += DT;
    if (A.t < warn) { // it stalls against the wind and looks at him
      const k = Math.exp(-DT * 5); w.v.x *= k; w.v.y = w.v.y * k + 2.2 * DT; w.v.z *= k; this.go(e, w.v.x * DT, w.v.y * DT, w.v.z * DT); w.from = { ...e.p }; e.yaw = turn(e.yaw, yawOf(P.p.x - e.p.x, P.p.z - e.p.z), 9 * DT); e.state = 'windup'; e.t = h.from - A.t; return;
    }
    if (A.t < meet) {
      if (A.t < m.track) w.to = { x: P.p.x + P.vel.x * 0.12, y: P.p.y + (A.id === 'snatch' ? 1.1 : 0.25), z: P.p.z + P.vel.z * 0.12 };
      const u = clamp((A.t - warn) / (meet - warn), 0, 1), q = thrown ? u : u * u * (1.6 - 0.6 * u), n = { x: mix(w.from.x, w.to.x, q), y: mix(w.from.y, w.to.y, thrown ? u * u * 0.4 + u * 0.6 : 1 - (1 - q) ** 2), z: mix(w.from.z, w.to.z, q) }, x = n.x - e.p.x, y = n.y - e.p.y, z = n.z - e.p.z;
      const wall = this.go(e, x, y, z); w.v = { x: x / DT, y: y / DT, z: z / DT }; e.yaw = turn(e.yaw, yawOf(x, z), 16 * DT); if (wall && Math.hypot(w.v.x, w.v.z) > 6) { this.crash(e, w); return; }
      const f = fwd(yawOf(w.to.x - w.from.x, w.to.z - w.from.z)); w.out = { x: f.x, y: 0, z: f.z };
    } else { // on past him, and up
      const u = (A.t - meet) / (m.dur - meet), sp = thrown ? 13 : 15; w.v = { x: w.out.x * sp, y: thrown ? -5 : 13 * u, z: w.out.z * sp }; const was = e.p.y;
      if (this.go(e, w.v.x * DT, w.v.y * DT, w.v.z * DT)) { this.crash(e, w); return; } if (thrown && e.p.y >= was - 0.01) { this.crash(e, w, true); return; }
    }
    if (A.id === 'pincer' && A.t >= h.to && A.t - DT < h.to && this.grapple(e, w)) return;
    // Her claws close on the stone where he stood, and it brings her down.
    if (A.id === 'snatch' && A.t >= h.to && A.t - DT < h.to && !e.landed && hdist(e.p, P.p) < 5) { w.v = { x: w.out.x * 9, y: 0, z: w.out.z * 9 }; this.crash(e, w, true); return; }
    // On their own rock there is no room to pull out of a stoop: she comes down beside him, and he has his turn.
    if (A.id === 'rake' && A.t >= h.to && A.t - DT < h.to && this.talons.out() && hdist(e.p, P.p) < 4) { w.v = { x: w.out.x * 2, y: 0, z: w.out.z * 2 }; this.crash(e, w, true); return; }
    if (A.t < h.from) { e.state = 'windup'; e.t = h.from - A.t; } else if (A.t < h.to) { e.state = 'strike'; e.t = h.to - A.t; if (!e.struck) s.fight.blow(e, h, m); if (e.act !== A) return; if (A.id === 'snatch' && e.landed && P.hp > 0 && s.player.state !== 'dead') { this.talons.seize(e); return; } } else { A.n = 1; e.state = 'recover'; e.t = m.dur - A.t; }
    if (A.t >= m.dur) { e.act = null; e.state = 'chase'; w.mode = 'ride'; w.t = 0; w.a = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); if (thrown) this.crash(e, w, true); }
  }
  /** Both came for him and he was not there: they have hold of each other, and go down together, with whatever lies under them. */
  private grapple(e: Enemy, w: Wing): boolean {
    const s = this.s, C = BREED.claw, q = w.mate ? this.foe(w.mate) : null; w.mate = null; if (!q || e.landed || q.landed || q.act?.id !== 'pincer' || Math.hypot(e.p.x - q.p.x, e.p.y - q.p.y, e.p.z - q.p.z) > 3) return false;
    const mid = { x: (e.p.x + q.p.x) / 2, y: Math.max(e.p.y, q.p.y) + 0.6, z: (e.p.z + q.p.z) / 2 }, away = e.wing!.out; s.emit({ t: 'slam', p: { ...mid }, target: e.id, on: 'foe', speed: 16 }); s.emit({ t: 'wing', p: { ...mid }, by: e.id, as: 'grappled' });
    for (const [o, side] of [[e, 1], [q, -1]] as const) {
      const v = o.wing!; v.up = false; v.foot = -C.stun; v.mate = null; v.v = { x: 0, y: 0, z: 0 }; o.act = null; o.struck = false; o.poise = 0; o.hp -= Math.min(o.hp, C.dmg); if (o.hp <= 0) { s.fight.slay(o, 'ledge', C.dmg, 'launch', away, 3); o.hurled = 2; o.vy = 5; continue; }
      o.p = { x: mid.x + away.z * 0.35 * side, y: mid.y, z: mid.z - away.x * 0.35 * side }; o.state = 'launch'; o.t = 9; o.vy = 5; o.lifted = 1; o.hurled = 1; o.push = { x: away.x * 3.4, z: away.z * 3.4 };
    }
    return true;
  }
  /** Into stone, or along the ground: whoever makes him miss is given him. */
  private crash(e: Enemy, w: Wing, floor = false) {
    const s = this.s, sp = Math.hypot(w.v.x, w.v.z); s.emit({ t: 'slam', p: { ...e.p }, target: e.id, on: floor ? 'floor' : 'wall', speed: sp }); w.up = false; w.foot = 0; e.act = null; e.struck = false; e.state = 'launch'; e.t = 9; e.vy = floor ? 1.5 : 2.6; e.lifted = 1; const k = floor ? 0.4 : -0.22; e.push = { x: w.v.x * k, z: w.v.z * k }; this.home(e);
  }

  // --- the Hurler ---------------------------------------------------------------
  /** Too heavy for the wind. Where he can't come he throws what the wind brings by. */
  private hurler(e: Enemy, w: Wing): boolean {
    const s = this.s, P = s.player, C = BREED.hurler, A = e.act; w.next -= DT; const q = w.mate ? this.foe(w.mate) : null;
    if (A?.id !== 'heave') {
      if (q?.wing?.mode === 'grip') q.wing.mode = 'ride'; w.mate = null; if (A || e.state !== 'chase' && e.state !== 'circle' || w.next > 0 || !this.him) return false;
      const d = hdist(e.p, P.p), high = P.p.y - e.p.y > 2; if (d > C.far || d < C.near && !high || s.enemies.some(o => o !== e && o.act && impact(o) < 1.4)) return false;
      const o = this.riders('carried').filter(o => o.wing!.mode === 'ride' && Math.hypot(o.p.x - e.p.x, o.p.y - e.p.y, o.p.z - e.p.z) < C.reach).sort((a, b) => hdist(a.p, e.p) - hdist(b.p, e.p))[0]; if (!o) return false;
      s.fight.start(e, 'heave'); w.mate = o.id; w.next = C.every[0] + s.rand() * (C.every[1] - C.every[0]); o.wing!.mode = 'grip'; o.wing!.t = 0; o.wing!.from = { ...o.p }; o.wing!.mate = e.id; this.wait = Math.max(this.wait, 2.6); s.fight.token = Math.max(s.fight.token, 2); return true;
    }
    const m = BREED_MOVES.hurler.heave!; A.t += DT; e.speed = 0; if (A.t < m.track) e.yaw = turn(e.yaw, yawOf(P.p.x - e.p.x, P.p.z - e.p.z), 5 * DT);
    if (A.t < C.loose) { e.state = 'windup'; e.t = C.loose - A.t; } else {
      if (A.t - DT < C.loose && q?.wing?.mode === 'grip') { q.wing.mode = 'ride'; q.wing.mate = null; if (this.him) { this.begin(q, 'missile'); s.emit({ t: 'wing', p: { ...q.p }, by: q.id, as: 'thrown' }); } } w.mate = null; e.state = 'recover'; e.landed = false; e.t = m.dur - A.t;
    }
    if (A.t >= m.dur) { e.act = null; e.state = 'chase'; } return true;
  }
  /** In his hand. */
  private gripped(e: Enemy, w: Wing) {
    const g = w.mate ? this.foe(w.mate) : null, C = BREED.hurler; if (!g?.act || g.act.id !== 'heave' || g.wing!.mate !== e.id) { w.mode = 'ride'; w.mate = null; return; }
    const f = fwd(g.yaw), back = clamp((g.act.t - C.take) / (C.loose - C.take), 0, 1), k = clamp(w.t / C.take, 0, 1) ** 2, lean = back < 0.75 ? -0.7 : mix(-0.7, 1.1, (back - 0.75) * 4), to = { x: g.p.x + f.x * lean, y: g.p.y + 2.35, z: g.p.z + f.z * lean };
    const was = { ...e.p }; e.p = { x: mix(w.from.x, to.x, k), y: mix(w.from.y, to.y, k), z: mix(w.from.z, to.z, k) }; w.v = { x: (e.p.x - was.x) / DT, y: (e.p.y - was.y) / DT, z: (e.p.z - was.z) / DT }; e.yaw = turn(e.yaw, g.yaw, 8 * DT);
  }

  // --- the Clasped ----------------------------------------------------------------
  private foe(id: string) { return this.s.enemies.find(e => e.id === id && e.state !== 'dead' && e.state !== 'dormant') ?? null; }
  private mate(e: Enemy) { return this.s.enemies.find(o => o !== e && o.spawn.breed === 'clasped' && o.spawn.pair === e.spawn.pair && o.state !== 'dead' && o.state !== 'dormant') ?? null; }
  /** Two that turn about each other. While they hold they mend; what parts them brings both down. */
  private pair(e: Enemy, w: Wing) {
    const s = this.s, C = BREED.clasped, P = s.player, q = this.mate(e), v = q?.wing; if (!q || !v) { this.alone(e, w); return; }
    // The other has been struck loose.
    if (!v.up && w.mode !== 'seek') { this.alone(e, w); if (!w.up) s.emit({ t: 'wing', p: { ...e.p }, by: e.id, as: 'parted' }); return; }
    if (w.mode === 'seek') { // both go up to where they can meet, and are open to him on the way
      const to = { x: (e.p.x + q.p.x) / 2, y: Math.max(P.p.y, Math.min(e.p.y, q.p.y)) + C.meet, z: (e.p.z + q.p.z) / 2 }; if (w.t > 8 && !v.up) { this.alone(e, w); return; } if (!v.up) { this.steer(e, w, { ...e.p, y: P.p.y + C.meet }, 3, 12); return; }
      this.steer(e, w, to, 5, 16); if (Math.hypot(e.p.x - q.p.x, e.p.y - q.p.y, e.p.z - q.p.z) < 1.5) { const n = Math.max(w.nests, v.nests), up = e.spawn.nests?.[n] ?? q.spawn.nests?.[n]; if (up) s.tell('They mend on the stone above. Jump where the wind rises'); for (const o of [e, q]) { o.wing!.mode = up ? 'nest' : 'ride'; o.wing!.nests = n; o.wing!.t = 0; o.wing!.next = 2; o.hp = Math.min(T.enemy.umbra.hp, o.hp + T.enemy.umbra.hp * C.whole); if (o === e) s.emit({ t: 'wing', p: { ...e.p }, by: e.id, as: 'whole' }); } } return;
    }
    const leads = e.id < q.id; if (w.mode !== 'dive') e.hp = Math.min(T.enemy.umbra.hp, e.hp + C.heal * (w.mode === 'nest' ? C.brood : 1) * DT); if (!leads) return; // the one leads, and sets both in their places
    const mid = { x: (e.p.x + q.p.x) / 2, y: (e.p.y + q.p.y) / 2, z: (e.p.z + q.p.z) / 2 }; if (w.mode === 'come' && w.t <= DT * 1.5) { const f = fwd(w.a); mid.x = P.p.x + f.x * 30; mid.y = P.p.y + 10; mid.z = P.p.z + f.z * 30; }
    const ghost = { ...e, p: mid, yaw: e.yaw } as Enemy; let fast = 1;
    // They do not begin with him: they settle where he has to come to them.
    if (w.mode === 'come' && w.nests === 0 && w.t > 0.8 && (e.spawn.nests ?? q.spawn.nests)) { w.mode = 'nest'; w.t = 0; s.tell('They mend each other, out of reach. Jump where the wind rises, and go up after them'); }
    if (w.mode === 'nest') { // out of his reach, until he comes to them
      const n = e.spawn.nests?.[w.nests] ?? q.spawn.nests?.[w.nests]; fast = 0.6; if (n) this.steer(ghost, w, { x: n.x, y: n.y + C.hover, z: n.z }, 11, 30);
      if (!n || w.t > C.stay || P.state !== 'air' && Math.abs(P.p.y - n.y) < 1 && hdist(P.p, n) < C.found) { w.mode = 'ride'; w.t = 0; w.next = 1.1; w.nests++; w.a = yawOf(mid.x - P.p.x, mid.z - P.p.z); }
    } else if (w.mode === 'come' || w.mode === 'ride') {
      if (w.mode === 'come' && hdist(mid, P.p) < 9) { w.mode = 'ride'; w.t = 0; } w.a += 0.8 * DT; const f = fwd(w.a); this.steer(ghost, w, { x: P.p.x + f.x * C.r, y: P.p.y + C.h + Math.sin(s.time * 1.7) * 0.4, z: P.p.z + f.z * C.r }, w.mode === 'come' ? 18 : C.v, 26);
      w.next -= DT; if (w.mode === 'ride' && w.next <= 0 && this.him && !s.enemies.some(o => o.act && o !== e && impact(o) < 1.6) && s.world.ray({ ...mid, y: mid.y + 1 }, { ...P.p, y: P.p.y + 1.2 }) >= 1) { w.next = C.every[0] + s.rand() * (C.every[1] - C.every[0]); this.begin(e, 'whirl'); w.from = { ...mid }; this.wait = Math.max(this.wait, 2.2); s.fight.token = Math.max(s.fight.token, 1.8); }
    } else if (e.act) {
      const A = e.act, m = BREED_MOVES.clasped.whirl!, h = m.hits[0]!, warn = 0.6, meet = 1.14; A.t += DT; fast = 1.9;
      if (A.t < warn) { const k = Math.exp(-DT * 5); w.v.x *= k; w.v.y = w.v.y * k + 1.5 * DT; w.v.z *= k; this.go(ghost, w.v.x * DT, w.v.y * DT, w.v.z * DT); w.from = { ...ghost.p }; }
      else if (A.t < meet) { if (A.t < m.track) w.to = { ...P.p, y: P.p.y + 0.1 }; const u = (A.t - warn) / (meet - warn), k = u * u * (3 - 2 * u) * 0.4 + u * 0.6, x = mix(w.from.x, w.to.x, k) - mid.x, y = mix(w.from.y, w.to.y, 1 - (1 - k) ** 2) - mid.y, z = mix(w.from.z, w.to.z, k) - mid.z; this.go(ghost, x, y, z); w.v = { x: x / DT, y: y / DT, z: z / DT }; const f = fwd(yawOf(w.to.x - w.from.x, w.to.z - w.from.z)); w.out = { x: f.x, y: 0, z: f.z }; }
      else { const u = (A.t - meet) / (m.dur - meet), sp = u < 0.25 ? 11 : 3; fast = u < 0.3 ? 1.9 : 0.55; w.v = { x: w.out.x * sp, y: u < 0.75 ? 0 : 5, z: w.out.z * sp }; this.go(ghost, w.v.x * DT, w.v.y * DT, w.v.z * DT); } // spent and low: now they can be parted
      if (A.t < h.from) { e.state = 'windup'; e.t = h.from - A.t; } else if (A.t < h.to) { e.state = 'strike'; e.t = h.to - A.t; const own = e.p; e.p = ghost.p; if (!e.struck) s.fight.blow(e, h, m); e.p = own; if (e.act !== A) return; } else { A.n = 1; for (const o of [e, q]) if (o.state !== 'stagger') { o.state = 'recover'; o.landed = false; o.t = m.dur - A.t; } }
      if (A.t >= m.dur) { e.act = null; for (const o of [e, q]) if (o.state === 'recover') o.state = 'chase'; w.mode = 'ride'; w.t = 0; w.a = yawOf(ghost.p.x - P.p.x, ghost.p.z - P.p.z); }
    } else w.mode = 'ride';
    v.mode = w.mode === 'dive' ? 'ride' : w.mode; v.t = 1; w.r += C.spin * fast * DT; const f = fwd(w.r), c = ghost.p; [e, q].forEach((o, i) => { const k = i ? -C.half : C.half; o.p = { x: c.x + f.x * k, y: c.y, z: c.z + f.z * k }; o.yaw = w.r + (i ? 0 : Math.PI); }); v.v = { ...w.v };
  }
  /** With nobody to hold, it can't stay up: it makes for him and comes down at the first floor. */
  private alone(e: Enemy, w: Wing) {
    const P = this.s.player.p, g = this.s.world.ground(e.p.x, e.p.z, e.p.y + 0.5, 0), d = hdist(e.p, P) || 1, k = this.s.world.ground(e.p.x + (e.p.x - P.x) / d * 1.2, e.p.z + (e.p.z - P.z) / d * 1.2, e.p.y + 0.5, 0);
    if (e.act) e.act = null; if (e.state !== 'chase') e.state = 'chase'; if (g && k && Math.min(g.y, k.y) > P.y - 2.5 && g.y < P.y + 2.5 /* nor on a ledge he can't come up to, where the fight would never end */) this.fall(e, w); else this.steer(e, w, { x: P.x, y: P.y + (d > 3 ? 4 : 1), z: P.z }, 9, 30);
  }
  private fall(e: Enemy, w: Wing) { if (!w.up) return; w.up = false; w.foot = 0; e.act = null; e.state = 'launch'; e.t = 9; e.vy = 2; e.lifted = 1; e.push = { x: w.v.x * 0.3, z: w.v.z * 0.3 }; this.home(e); }

  // --- the storm --------------------------------------------------------------------
  /** A body off its feet in a rising wind. Whoever belongs to the storm rides again; whoever does not is taken by it. */
  lift(e: Enemy) {
    const C = BREED.storm; if (e.wing && !e.wing.up && e.state === 'launch' && (e.wing.v.x || e.wing.v.z)) this.s.fight.nudge(e, e.wing.v.x * DT, e.wing.v.z * DT);
    const s = this.s, wind = s.windAt({ x: e.p.x, y: e.p.y + 0.5, z: e.p.z }), y = wind.y; if (e.state === 'launch' && e.spawn.kind !== 'brute') { e.push.x += wind.x * C.side * DT; e.push.z += wind.z * C.side * DT; } if (y < 9 || e.state !== 'launch' || !e.lifted) return; e.vy = Math.min(C.top, e.vy + (T.lift.g + y * C.up * 0.6) * DT); if (e.spawn.kind === 'brute') return;
    e.from = e.from || e.p.y; const up = e.p.y - (s.world.ground(e.p.x, e.p.z, e.p.y + 0.3, 0.05)?.y ?? e.p.y); if (up < C.take) return;
    if (e.wing) { if (e.thrown) return; e.wing.up = true; e.wing.mode = 'ride'; e.wing.t = 0; e.wing.v = { x: 0, y: e.vy, z: 0 }; e.state = 'chase'; e.lifted = 0; e.from = 0; return; }
    const f = fwd(yawOf(e.p.x - s.player.p.x, e.p.z - s.player.p.z)); s.fight.slay(e, 'ledge', e.hp, 'launch', f, 3); e.hurled = 2; e.vy = 16; e.push = { x: f.x * 16, z: f.z * 16 }; s.emit({ t: 'wing', p: { ...e.p }, by: e.id, as: 'taken' });
  }
}
