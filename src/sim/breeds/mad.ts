import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED, BREED_MOVES } from './moves.ts';

/** How one of them runs. `past`: he has gone by, and does not look round yet. `drag`: seconds he still has Dante by the neck. `was`: her life when last she changed. */
interface Run { yaw: number; past: boolean; t: number; drag: number; was: number; false: boolean; gone: number }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']);
export const mad = (e: Enemy) => e.spawn.breed === 'schicchi' || e.spawn.breed === 'myrrha';

/** The counterfeiters of persons, "Who, biting, in the manner ran along / That a boar does, when from the sty turned loose" (30.26-27). They never stand and fence: they run at him and past. Gianni Schicchi has him by the nape and drags him; Myrrha came "By counterfeiting of another's form" (30.41): there are three of her, and two are nothing. The three are ours. */
export class Mad {
  private s: Sim; private runs = new WeakMap<Enemy, Run>(); private wait = 1.2; private told = false;
  constructor(s: Sim) { this.s = s; }
  private run(e: Enemy): Run {
    let r = this.runs.get(e); if (r) return r;
    r = { yaw: e.yaw, past: false, t: 0, drag: 0, was: BREED.mad.hp, false: false, gone: 0 }; this.runs.set(e, r); if (!e.common && e.hp === T.enemy.umbra.hp) e.hp = BREED.mad.hp;
    // Which of the three is she, nobody is told.
    const all = this.three(e); if (all.length > 1 && all.every(o => this.runs.has(o))) { const n = Math.floor(this.s.rand() * all.length); all.forEach((o, i) => { this.runs.get(o)!.false = i !== n; }); }
    return r;
  }
  private three(e: Enemy) { return e.spawn.breed === 'myrrha' && e.spawn.pair ? this.s.enemies.filter(o => o.spawn.breed === 'myrrha' && o.spawn.pair === e.spawn.pair && o.spawn.group === e.spawn.group) : [e]; }
  /** One of her that is not there. The sight shows it. */
  false(e: Enemy) { return e.spawn.breed === 'myrrha' && !!this.runs.get(e)?.false; }
  /** Struck, it goes up like dust. True: there was nothing to strike. */
  burst(e: Enemy): boolean {
    if (!this.false(e)) return false; const s = this.s, r = this.runs.get(e)!; if (e.state === 'dormant' || e.state === 'dead') return true; s.emit({ t: 'mad', p: { ...e.p }, id: e.id, as: 'burst' }); e.act = null; e.state = 'dormant'; r.gone = 0; if (s.player.lock === e.id) s.player.lock = null;
    if (!this.told) { this.told = true; s.tell('Two of her are nothing. {sense} shows which one is she'); } return true;
  }
  /** Once a tick, before they move. */
  step() {
    const s = this.s; this.wait -= DT; const seen = new Set<string>();
    for (const e of s.enemies) if (e.spawn.breed === 'myrrha' && e.spawn.pair && !seen.has(e.spawn.group + e.spawn.pair)) {
      const all = this.three(e), she = all.find(o => this.runs.has(o) && !this.false(o)); seen.add(e.spawn.group + e.spawn.pair); if (!she || all.length < 2) continue;
      if (she.state === 'dead') { for (const o of all) if (o !== she && o.state !== 'dead') { if (o.state !== 'dormant') s.emit({ t: 'mad', p: { ...o.p }, id: o.id, as: 'burst' }); o.act = null; o.state = 'dead'; o.hp = 0; o.t = 99; o.p = { ...o.p, y: s.level.killY - 60 }; } continue; }
      if (she.state === 'dormant') continue; const r = this.run(she), none = all.every(o => o === she || o.state === 'dormant'); r.gone = none ? r.gone + DT : 0;
      if ((r.was - she.hp > BREED.mad.sheds || r.gone > BREED.mad.lone) && ['chase', 'circle', 'stagger', 'down', 'recover'].includes(she.state) && !she.act && (she.pain?.t ?? 9) > 0.3) this.change(all, she);
    }
  }
  /** All of her are gone, and stand elsewhere, and she is another of them. */
  private change(all: Enemy[], she: Enemy) {
    const s = this.s, P = s.player.p, turnTo = s.rand() * Math.PI * 2, n = all.length, next = all[Math.floor(s.rand() * n)]!, hp = she.hp, poise = she.poise; s.emit({ t: 'mad', p: { ...she.p }, id: she.id, as: 'change' });
    all.forEach((o, i) => {
      const r = this.run(o); let at = o.state === 'dormant' ? { ...she.p } : { ...o.p };
      for (let k = 0; k < 8; k++) { const f = fwd(turnTo + i / n * Math.PI * 2 + k * 0.35), l = BREED.mad.ring - (k >> 2), x = P.x + f.x * l, z = P.z + f.z * l, g = s.world.ground(x, z, P.y + 1, 0.1); if (!g || Math.abs(g.y - P.y) > 0.8 || s.world.blocked(x, g.y + 0.5, z, 0.5, 1.2) || s.world.ray({ x: P.x, y: P.y + 1, z: P.z }, { x, y: g.y + 1, z }) < 1) continue; at = { x, y: g.y, z }; break; }
      o.p = at; o.state = 'chase'; o.act = null; o.t = 0; o.vy = 0; o.push = { x: 0, z: 0 }; o.seen = 1; o.hp = hp; o.poise = poise; r.false = o !== next; r.was = hp; r.gone = 0; r.past = false; r.t = 0; r.yaw = o.yaw = yawOf(P.x - at.x, P.z - at.z); s.emit({ t: 'mad', p: { ...at }, id: o.id, as: 'stand' });
    });
    this.wait = Math.max(this.wait, 1.3);
  }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    const s = this.s, P = s.player, C = BREED.mad; if (e.state === 'dormant') return false; if (!RUNS.has(e.state) || e.state === 'recover' && !e.act || s.arsenal.held(e.id)) { const q = this.runs.get(e); if (q) { q.t = 0; q.past = false; q.yaw = e.yaw; } if (e.state !== 'dead') this.run(e); return false; }
    const r = this.run(e), d = hdist(e.p, P.p), to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z); if (e.state === 'idle') { if (d > 22 || Math.abs(e.p.y - P.p.y) > 4) return false; e.state = 'chase'; e.seen = 1; } e.calm += DT; r.t += DT;
    if (r.drag > 0) { r.drag -= DT; if (P.state === 'hurt') { const f = fwd(r.yaw); P.vel.x = f.x * C.drags; P.vel.z = f.z * C.drags; s.brink(f); } else r.drag = 0; }
    if (P.state === 'dead') { e.act = null; e.state = 'chase'; }
    if (e.act) return this.bite(e, r, d, to);
    e.state = 'chase'; const off = angDiff(to, r.yaw);
    if (r.past) { if (r.t > C.by || d > C.wide) { r.past = false; r.t = 0; } } else if (d < 1.7 || Math.abs(off) > 1.7 && d < 4.5) { r.past = true; r.t = 0; }
    else r.yaw = turn(r.yaw, to, (d > 5 ? C.turn : C.turn * 0.4) * DT);
    if (this.go(e, r, C.v * (!r.past && Math.abs(off) > 0.8 ? 0.62 : 1))) return true;
    if (!r.past && this.wait <= 0 && d > C.from && d < C.to && Math.abs(off) < 0.4 && Math.abs(e.p.y - P.p.y) < 1 && P.state !== 'dead' && P.state !== 'finish' && !s.enemies.some(o => o !== e && o.act) && s.world.ray({ ...e.p, y: e.p.y + 1 }, { ...P.p, y: P.p.y + 1 }) >= 1) { s.fight.start(e, 'maul'); this.wait = (C.every[0] + s.rand() * (C.every[1] - C.every[0])) / s.ease; }
    return true;
  }
  /** Moves it on. True: it ran its head against stone, or stands at an edge and turns. */
  private go(e: Enemy, r: Run, v: number): boolean {
    const s = this.s, f = fwd(r.yaw), was = s.fight.nudge(e, f.x * v * DT, f.z * v * DT); e.yaw = turn(e.yaw, r.yaw, 12 * DT); e.speed = v;
    if (was === 'edge') { r.yaw += (e.side > 0 ? 1 : -1) * 7 * DT; e.speed = v * 0.5; return true; }
    if (was !== 'wall') return false; if (!r.past && !e.act || this.false(e)) { r.yaw += (e.side > 0 ? 1 : -1) * 5 * DT; return true; }
    // Too mad to look where it goes.
    s.emit({ t: 'slam', p: { ...e.p }, target: e.id, on: 'wall', speed: v }); e.act = null; e.struck = false; e.state = 'stagger'; e.t = BREED.mad.dazed; e.speed = 0; e.push = { x: -f.x * 2.5, z: -f.z * 2.5 }; r.past = false; r.t = 0; r.yaw += Math.PI; return true;
  }
  private bite(e: Enemy, r: Run, d: number, to: number): boolean {
    const s = this.s, C = BREED.mad, A = e.act!, m = BREED_MOVES[e.spawn.breed!].maul!, h = m.hits[0]!; A.t += DT;
    if (A.t < m.track) r.yaw = turn(r.yaw, to, 3.4 * DT); const v = A.t < h.from ? clamp((d - 0.9) / Math.max(DT, h.from - A.t), 3, C.rush) : C.v;
    if (this.go(e, r, v) && e.act !== A) return true; e.yaw = r.yaw;
    if (A.t < h.from) { e.state = 'windup'; e.t = h.from - A.t; }
    else if (A.t < h.to) { e.state = 'strike'; e.t = h.to - A.t; if (this.false(e)) { if (d < h.reach && !e.struck) { e.struck = true; s.emit({ t: 'mad', p: { ...e.p }, id: e.id, as: 'through' }); } } else if (!e.struck) s.fight.blow(e, h, m); if (e.act !== A) return true; if (e.landed && e.spawn.breed === 'schicchi' && !r.drag && s.player.state === 'hurt') { r.drag = C.hold; s.emit({ t: 'mad', p: { ...e.p }, id: e.id, as: 'seized' }); } }
    else { e.state = 'recover'; e.t = m.dur - A.t; }
    if (A.t >= m.dur) { e.act = null; e.landed = false; e.struck = false; e.state = 'chase'; r.past = true; r.t = 0; } return true;
  }
}
