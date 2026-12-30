import type { V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import type { Hit } from '../combat/moves.ts';
import { BREED, BREED_MOVES } from './moves.ts';

/** A weight and whose it is. `p`: where it touches the ground. `v`: over the ground, metres a second. `spin`: how far it has rolled, in radians, about `axis` (a yaw: the way it rolls). */
export interface Weight { id: string; who: string; r: number; p: V3; v: { x: number; z: number }; vy: number; spin: number; axis: number; mode: 'held' | 'loose' | 'lost'; /** Who set it rolling last. */ by: 'foe' | 'hero' | null; t: number; hit: string[]; /** Seconds for which he shoves back, once a strong blow has shaken him behind it. */ shook: number; /** Seconds something has stood in its way. */ jams: number; /** It is on its way, and a slope has a say in it. */ live?: boolean; /** Dante has gone over it, on this one run of it. */ over: boolean }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']);
export const roller = (e: Enemy) => e.spawn.breed === 'roller';

/** The hoarders, "Rolling weights forward by main force of chest" (7.27). He is behind his weight, and nothing reaches him through it. He sends it at Dante, who goes over the top or sends it back; and "They clashed together, and then at that point / Each one turned backward, rolling retrograde" (7.28-29): two of them, from two sides, have each other if he is not there. Without his weight he is only a big man who runs after it. */
export class Rolls {
  private s: Sim; readonly all: Weight[] = []; private wait = 1.6; private told = false; private rest = new WeakMap<Enemy, number>(); private after = new WeakMap<Enemy, number>(); private blind = new WeakMap<Enemy, number>();
  constructor(s: Sim) { this.s = s; }
  of(e: Enemy) { return this.all.find(w => w.who === e.id) ?? null; }
  /** He has it before him. */
  holds(e: Enemy) { return roller(e) && this.of(e)?.mode === 'held'; }
  /** He thinks of nothing but his weight, and strikes nobody. */
  minds(e: Enemy) { return this.holds(e) || (this.after.get(e) ?? -9) > this.s.time - 0.1; }
  /** Metres of stone between him and whoever stands before him. */
  keeps(e: Enemy) { return this.holds(e) ? BREED.roller.r * 2 : 0; }
  /** After a death or an old save everybody has his own again. */
  reset() { this.all.length = 0; this.wait = 1.6; }
  /** Which way the floor falls about it, metres to the metre, or null where it is as good as level. */
  private fall(w: Weight) {
    const l = BREED.roller.feels, h = (x: number, z: number) => { const g = this.s.world.ground(w.p.x + x, w.p.z + z, w.p.y + 0.5, 0.05); return g && Math.abs(g.y - w.p.y) < 0.7 ? g.y : null; };
    const by = (x: number, z: number) => { const a = h(x, z), b = h(-x, -z); return a === null || b === null ? 0 : (b - a) / (2 * l); }, x = by(l, 0), z = by(0, l); return Math.hypot(x, z) > 0.04 ? { x, z } : null;
  }
  /** Something else has taken his eye: he lets go of it where it is. */
  leave(e: Enemy) { const w = this.of(e); if (w?.mode === 'held') { this.loose(w, fwd(e.yaw), 0.4, 'foe'); w.by = null; } this.rest.set(e, BREED.roller.fists * 0.5); }
  private man(w: Weight) { return this.s.enemies.find(e => e.id === w.who) ?? null; }
  private say(w: Weight, as: 'grab' | 'shove' | 'back' | 'over' | 'wall' | 'clash' | 'stone' | 'fall' | 'crush' | 'jolt') { this.s.emit({ t: 'roll', p: { ...w.p, y: w.p.y + w.r }, id: w.id, as, speed: Math.hypot(w.v.x, w.v.z) }); }
  private before(e: Enemy, r: number): V3 { const f = fwd(e.yaw), l = r + T.enemy.brute.r * 0.7; return { x: e.p.x + f.x * l, y: e.p.y, z: e.p.z + f.z * l }; }
  private give(e: Enemy): Weight { const r = BREED.roller.r, w: Weight = { id: `${e.id}-weight`, who: e.id, r, p: this.before(e, r), v: { x: 0, z: 0 }, vy: 0, spin: 0, axis: e.yaw, mode: 'held', by: null, t: 0, hit: [], shook: 0, jams: 0, over: false }; this.all.push(w); this.wait = Math.max(this.wait, 2); return w; }
  /** Moves it over the ground, turning as it goes. False: something as tall as itself stands there. */
  private move(w: Weight, x: number, z: number): boolean {
    const n = { x: w.p.x + x, y: w.p.y, z: w.p.z + z }, wx = n.x, wz = n.z; this.s.world.push(n, w.r * 0.92, w.r * 1.8, 0.3); const l = Math.hypot(n.x - w.p.x, n.z - w.p.z);
    if (l > 1e-5) { w.axis = yawOf(n.x - w.p.x, n.z - w.p.z); w.spin += l / w.r; } w.p.x = n.x; w.p.z = n.z; return Math.hypot(n.x - wx, n.z - wz) < Math.hypot(x, z) * 0.5 + 1e-4;
  }
  private loose(w: Weight, f: { x: number; z: number }, v: number, by: 'foe' | 'hero') { w.mode = 'loose'; w.v = { x: f.x * v, z: f.z * v }; w.by = by; w.t = 0; w.hit = []; w.over = false; }
  /** Where a weight he strikes goes: at whoever stands about where he looks, and first at him whose it is. */
  private aim(w: Weight): { x: number; z: number } {
    const s = this.s, P = s.player, C = BREED.roller; let best: Enemy | null = null, bs = C.aim as number;
    for (const e of s.fight.live()) { const d = hdist(e.p, w.p); if (d > 20 || Math.abs(e.p.y - w.p.y) > 1.5) continue; const a = Math.abs(angDiff(yawOf(e.p.x - w.p.x, e.p.z - w.p.z), P.yaw)) * (e.id === w.who ? 0.5 : 1); if (a < bs) { bs = a; best = e; } }
    if (!best) return fwd(P.yaw); const d = hdist(best.p, w.p) || 1; return { x: (best.p.x - w.p.x) / d, z: (best.p.z - w.p.z) / d };
  }
  /** Back over whoever sent it. */
  private back(w: Weight, k = 1) { const s = this.s, o = this.man(w), was = w.mode; this.loose(w, this.aim(w), Math.max(BREED.roller.back, Math.hypot(w.v.x, w.v.z) * 1.2) * k, 'hero'); this.say(w, 'back'); s.hitstop = Math.max(s.hitstop, 5); if (was === 'held' && o) this.run(w, o); }
  /** A strong blow of Dante's meets whatever weight stands or rolls before him. */
  struck(h: Pick<Hit, 'poise'>) { const P = this.s.player, C = BREED.roller; for (const w of this.all) if (w.mode !== 'lost' && !(w.by === 'hero' && w.t < 0.8) && Math.abs(w.p.y - P.p.y) < 1.2 && hdist(w.p, P.p) < w.r + C.reach && Math.abs(angDiff(yawOf(w.p.x - P.p.x, w.p.z - P.p.z), P.yaw)) < 1) { if (h.poise < T.guard.breaks) this.rings(w); else if (w.mode === 'held') this.jolt(w); else this.back(w); } }
  /** He leans his whole weight against it, and stands, and shoves Dante off with it. Caught while he draws back to send it, it goes over him. */
  private jolt(w: Weight) {
    const s = this.s, P = s.player, e = this.man(w), C = BREED.roller; if (!e || e.act?.id === 'shove') { this.back(w); return; } const f = fwd(P.yaw); this.say(w, 'jolt'); s.hitstop = Math.max(s.hitstop, 4);
    s.fight.nudge(e, f.x * 0.4, f.z * 0.4, false, 0.4); e.state = 'recover'; e.t = C.sways; e.landed = true; w.shook = C.shoves; this.wait = Math.min(this.wait, C.sways);
  }
  private rings(w: Weight) { this.say(w, 'stone'); if (w.mode === 'held' && !this.told) { this.told = true; this.s.tell('No blade goes through his weight. Go over it, or send it back with {heavy}'); } }
  /** Blows from in front of him fall upon stone. True: this one did. */
  shields(e: Enemy): boolean {
    const w = roller(e) ? this.of(e) : null, P = this.s.player; if (!w || w.mode !== 'held' || Math.abs(angDiff(yawOf(P.p.x - e.p.x, P.p.z - e.p.z), e.yaw)) > BREED.roller.cover) return false;
    return true;
  }
  /** Something in the air strikes a weight. */
  stops(p: V3) { return this.all.some(w => w.mode !== 'lost' && Math.hypot(p.x - w.p.x, p.y - w.p.y - w.r, p.z - w.p.z) < w.r); }
  /** Over one foe. */
  private run(w: Weight, e: Enemy) {
    if (w.hit.includes(e.id)) return; w.hit.push(e.id); const s = this.s, C = BREED.roller, sp = Math.hypot(w.v.x, w.v.z), f = sp > 0.1 ? { x: w.v.x / sp, z: w.v.z / sp } : fwd(w.axis), own = e.id === w.who; this.say(w, 'crush');
    if (own) { e.act = null; e.struck = false; } if (e.spawn.kind === 'brute') { s.fight.smite(e, { dmg: C.own, poise: C.poise, react: 'down', push: 3, opens: true }, f); if (e.state === 'stagger') e.t = C.flat; } else s.fight.toss(e, { dmg: e.common ? 999 : C.dmg, poise: C.poise, push: Math.min(9, sp * 0.8), tears: e.common, force: 4 }, f, 6.5);
  }
  /** Once a tick, before they move. */
  step() {
    const s = this.s, P = s.player, C = BREED.roller; this.wait -= DT;
    for (const w of this.all) {
      const e = this.man(w); if (w.mode === 'lost') continue; w.t += DT;
      if (w.mode === 'held') { // whatever takes him off his feet takes his weight from him
        if (!e || !RUNS.has(e.state) || s.arsenal.held(e.id)) { this.loose(w, fwd(w.axis), 1.2, 'foe'); w.by = null; continue; }
        const to = this.before(e, w.r); this.move(w, to.x - w.p.x, to.z - w.p.z); w.p.y = e.p.y; const short = Math.hypot(to.x - w.p.x, to.z - w.p.z);
        // Stone stops his stone, and so him; and if it does not come free he leaves it and comes without.
        if (short > 0.06) { const f = fwd(e.yaw); s.fight.nudge(e, -f.x * Math.min(short, 5 * DT), -f.z * Math.min(short, 5 * DT), false, 0.3); w.jams += DT; if (w.jams > C.jams) { w.jams = 0; e.act = null; if (e.state !== 'chase') e.state = 'chase'; this.loose(w, f, 0, 'foe'); w.by = null; this.rest.set(e, C.fists); continue; } } else w.jams = Math.max(0, w.jams - DT * 0.5);
        if (w.shook > 0) { w.shook -= DT; const f = fwd(e.yaw); if (hdist(w.p, P.p) < w.r + 1.3 && P.state !== 'dodge' && P.state !== 'finish') { P.act = null; if (P.state === 'attack') s.set('ground'); P.vel.x = f.x * C.off; P.vel.z = f.z * C.off; s.lip(f); } } w.v = { x: 0, z: 0 }; this.meet(w, false); continue;
      }
      const sp = Math.hypot(w.v.x, w.v.z), g = s.world.ground(w.p.x, w.p.z, w.p.y + 0.35, 0.1), low = g ? g.y : -Infinity;
      if (w.p.y > low + 0.02) { w.vy -= T.gravity * DT; w.p.y = Math.max(low, w.p.y + w.vy * DT); if (w.p.y === low) { if (w.vy < -5) this.say(w, 'fall'); w.vy = 0; } } else { w.p.y = low; w.vy = 0; }
      if (w.p.y < s.level.killY || w.p.y < P.p.y - 60) { w.mode = 'lost'; continue; }
      if (sp > 0) {
        if (!this.move(w, w.v.x * DT, w.v.z * DT)) { if (sp > 3) this.say(w, 'wall'); w.v.x *= -0.28; w.v.z *= -0.28; w.by = null; }
        const k = Math.max(0, 1 - (w.p.y > low + 0.02 ? 0 : C.drag * (w.live && this.fall(w) ? C.eases : 1) * DT / Math.max(0.2, sp))); w.v.x *= k; w.v.z *= k;
      }
      if (sp > C.harm) w.live = true; else if (sp < 0.1 && w.live && !this.fall(w)) w.live = false;
      // Downhill it gathers way; uphill it stops, and comes back.
      const q = w.live && this.fall(w); if (q) { const up = w.v.x * q.x + w.v.z * q.z < 0; w.v.x += q.x * T.gravity * DT; w.v.z += q.z * T.gravity * DT; if (up && w.v.x * q.x + w.v.z * q.z >= 0) { w.by = null; w.hit = []; } }
      if (sp > C.harm) {
        for (const o of s.fight.live()) if (!(o.id === w.who && w.by === 'foe') && o.state !== 'held' && Math.abs(o.p.y - w.p.y) < 1.4 && hdist(o.p, w.p) < w.r + T.enemy[o.spawn.kind].r && (o.p.x - w.p.x) * w.v.x + (o.p.z - w.p.z) * w.v.z > 0) { this.run(w, o); const n = o.spawn.kind === 'brute' ? 0.55 : o.common ? 0.97 : 0.85; w.v.x *= n; w.v.z *= n; }
        for (const o of this.all) if (o !== w && o.mode !== 'lost' && Math.abs(o.p.y - w.p.y) < 1 && hdist(o.p, w.p) < w.r + o.r && (o.p.x - w.p.x) * (w.v.x - o.v.x) + (o.p.z - w.p.z) * (w.v.z - o.v.z) > 0) this.clash(w, o);
      }
      this.meet(w, sp > C.harm && w.by === 'foe');
    }
  }
  /** Stone upon stone: "Why keepest?" and "Why squanderest thou?" (7.30). Each goes back to him it came from. */
  private clash(a: Weight, b: Weight) {
    const s = this.s, x = b.p.x - a.p.x, z = b.p.z - a.p.z, d = Math.hypot(x, z) || 1, n = { x: x / d, z: z / d }, va = Math.max(4, Math.hypot(a.v.x, a.v.z)), both = Math.hypot(b.v.x, b.v.z) > BREED.roller.harm; this.say(a, 'clash');
    const was = b.mode === 'held' ? this.man(b) : null; this.loose(b, n, va * 0.8, 'hero'); this.loose(a, { x: -n.x, z: -n.z }, both ? va * 0.8 : va * 0.3, 'hero'); if (was) this.run(b, was); s.hitstop = Math.max(s.hitstop, 6);
    if (both) for (const w of [a, b]) { const e = this.man(w); if (e && RUNS.has(e.state)) { e.act = null; e.struck = false; e.state = 'stagger'; e.t = BREED.roller.stun; } }
  }
  /** Where it touches Dante. */
  private meet(w: Weight, rolls: boolean) {
    const s = this.s, P = s.player, C = BREED.roller, d = hdist(w.p, P.p), near = w.r + T.radius, up = P.p.y - w.p.y; if (d > near || up > w.r * 2 + 0.05 || up < -1.6 || P.state === 'dead' || P.state === 'finish' || P.state === 'move' || P.state === 'climb' || P.state === 'dive') return;
    // In the air he has a foot on it, and it throws him on over.
    if (P.state === 'air' && up > C.foot) { if (P.vel.y > C.spring * 0.8) return; const l = Math.hypot(P.vel.x, P.vel.z), f = l > 1 ? { x: P.vel.x / l, z: P.vel.z / l } : fwd(P.yaw), k = Math.max(l, C.leap); s.drop({ x: f.x * k, y: C.spring, z: f.z * k }, false); if (!w.over) { w.over = true; this.say(w, 'over'); s.rites.gain('evade'); } return; }
    if (rolls && !w.hit.includes('dante')) {
      const from = { ...w.p }, faces = Math.abs(angDiff(yawOf(w.p.x - P.p.x, w.p.z - P.p.z), P.yaw)) < T.block.arc;
      if (P.state === 'dodge' && P.t > T.iFrom && P.t < s.dodgeTo) { w.hit.push('dante'); P.edge = T.edge; P.counterFoe = undefined; s.rites.gain('evade'); return; }
      if (P.state === 'parry' && P.t <= s.parryWindow) { s.parried(from, 'thrust', w.who); this.back(w); return; }
      w.hit.push('dante'); if (P.state === 'guard' && faces) { P.guard -= C.guard; P.sinceGuard = 0; s.bruise(C.hurt * T.block.chip, w.who); s.emit({ t: 'clash', p: { ...P.p }, by: w.who, way: 'thrust' }); const f = fwd(w.axis); P.vel.x = f.x * 6; P.vel.z = f.z * 6; w.v = { x: 0, z: 0 }; if (P.guard <= 0) { P.guard = T.block.most * 0.5; s.emit({ t: 'guardbreak', p: { ...P.p } }); } return; }
      s.hurt(C.hurt, from, 'blow', w.who, { react: 'down', way: 'thrust', push: 4, stop: 8 }); w.v.x *= 0.5; w.v.z *= 0.5; return;
    }
    if (rolls || P.state === 'dodge') return; // it stands in his way as any stone does
    const k = near - d, x = d > 0.05 ? (P.p.x - w.p.x) / d : -fwd(P.yaw).x, z = d > 0.05 ? (P.p.z - w.p.z) / d : -fwd(P.yaw).z; if (P.state === 'air') return;
    // One that nobody holds gives way before him, slowly, or lets him by.
    if (w.mode === 'loose' && Math.hypot(w.v.x, w.v.z) < C.gives) { const go = Math.max(0, -(P.vel.x * x + P.vel.z * z)); if (go > 0.5) { const side = P.vel.x * z - P.vel.z * x > 0 ? 1 : -1; w.v = { x: (-x * 0.7 - z * side * 0.7) * C.gives, z: (-z * 0.7 + x * side * 0.7) * C.gives }; w.by = null; } }
    P.p.x += x * k; P.p.z += z * k; s.world.push(P.p, T.radius, T.height, T.step);
  }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    const s = this.s, P = s.player, C = BREED.roller; if (e.state === 'dormant' || e.state === 'dead') return false; const w = this.of(e) ?? this.give(e); if (!RUNS.has(e.state) || e.state === 'idle') return false;
    const d = hdist(e.p, P.p), to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z), off = angDiff(to, e.yaw);
    if (e.act?.id === 'shove') return this.shove(e, w, to); if (e.act) { if (w.mode === 'held') { this.loose(w, fwd(e.yaw), 0.8, 'foe'); w.by = null; } return false; }
    if (w.mode !== 'held') return this.fetch(e, w, d);
    e.calm += DT; if (e.state === 'recover') { e.t -= DT; if (e.t > 0) return true; } e.state = 'chase';
    // Dante is round behind him: he lets go of it and turns with his fists.
    if (d < C.round && Math.abs(off) > C.cover + 0.25) { this.loose(w, fwd(e.yaw), 0.6, 'foe'); w.by = null; this.rest.set(e, C.fists); return false; }
    // A wall between: the stone will not go over it, but he will go round. While Dante is far off or high above he keeps it, and waits for him to come.
    const above = P.p.y - e.p.y > 2.5; this.blind.set(e, d > C.to + 3 || above || this.clear(w) ? 0 : (this.blind.get(e) ?? 0) + DT); if (this.blind.get(e)! > C.blind) { this.blind.set(e, 0); this.loose(w, fwd(e.yaw), 0, 'foe'); w.by = null; this.rest.set(e, C.fists); return false; }
    // From here it cannot be sent: enough of it.
    if (!above && w.t > C.sick && this.wait <= -1 && d < C.to) { this.loose(w, fwd(e.yaw), 0.6, 'foe'); w.by = null; this.rest.set(e, C.fists); this.wait = 0.5; return false; }
    e.yaw = turn(e.yaw, to, C.turn * DT); const f = fwd(e.yaw), v = above ? 0 : Math.abs(off) > 0.7 ? 0.5 : d > w.r + 1.6 ? C.v : 0; e.speed = v; if (v && s.fight.nudge(e, f.x * v * DT, f.z * v * DT, false, w.r * 2) === 'edge') e.speed = 0;
    if (this.wait <= 0 && d > C.from && d < C.to && Math.abs(off) < 0.16 && Math.abs(e.p.y - P.p.y) < 1 && P.state !== 'dead' && P.state !== 'finish' && this.free(e) && this.way(e, w)) {
      s.fight.start(e, 'shove'); this.wait = (C.every[0] + s.rand() * (C.every[1] - C.every[0])) / s.ease; s.fight.token = Math.max(s.fight.token, 1);
      // Another on the far side sends his in the same breath.
      const o = s.enemies.find(o => o !== e && this.holds(o) && !o.act && o.state === 'chase' && hdist(o.p, P.p) < C.to && Math.abs(angDiff(yawOf(o.p.x - P.p.x, o.p.z - P.p.z), yawOf(e.p.x - P.p.x, e.p.z - P.p.z))) > C.apart); if (o) s.fight.start(o, 'shove');
    }
    return true;
  }
  /** Nothing stands between them that would stop the stone. */
  private way(e: Enemy, w: Weight) { const f = fwd(e.yaw), P = this.s.player.p, k = w.r * 0.9; return [-k, 0, k].every(o => this.s.world.ray({ x: e.p.x + f.z * o, y: e.p.y + 0.5, z: e.p.z - f.x * o }, { x: P.x + f.z * o, y: P.y + 0.5, z: P.z - f.x * o }) >= 1); }
  /** The same, from the stone itself. */
  private clear(w: Weight) { const P = this.s.player.p, x = P.x - w.p.x, z = P.z - w.p.z, l = Math.hypot(x, z) || 1, k = w.r * 0.9; return [-k, 0, k].every(o => this.s.world.ray({ x: w.p.x + z / l * o, y: w.p.y + 0.5, z: w.p.z - x / l * o }, { x: P.x + z / l * o, y: P.y + 0.5, z: P.z - x / l * o }) >= 1); }
  private free(e: Enemy) { return !this.s.enemies.some(o => o !== e && o.act && !roller(o)); }
  private shove(e: Enemy, w: Weight, to: number): boolean {
    const s = this.s, C = BREED.roller, A = e.act!, m = BREED_MOVES.roller.shove!, h = m.hits[0]!; A.t += DT; e.speed = 0; if (A.t < m.track) e.yaw = turn(e.yaw, to, C.turn * 1.6 * DT);
    if (A.t < C.loose) { // two steps back with it, then all of him behind it
      const f = fwd(e.yaw), v = A.t < 0.6 ? -clamp((C.stand - hdist(e.p, s.player.p)) * 4, 0.8, 3.4) : (A.t - 0.6) / (C.loose - 0.6) * 3.4; s.fight.nudge(e, f.x * v * DT, f.z * v * DT, false, 0.4); e.speed = Math.abs(v); e.state = 'windup'; e.t = h.from - A.t;
      if (w.mode !== 'held') { e.act = null; e.state = 'recover'; e.t = 0.6; }
    } else {
      if (A.t - DT < C.loose && w.mode === 'held') { const d = Math.max(0, hdist(w.p, s.player.p) - w.r); this.loose(w, fwd(e.yaw), clamp(d / (h.from + 0.05 - C.loose), C.speed[0], C.speed[1]), 'foe'); this.say(w, 'shove'); }
      e.state = 'recover'; e.landed = false; e.t = m.dur - A.t;
    }
    if (e.act && A.t >= m.dur) { e.act = null; e.state = 'chase'; e.struck = false; this.rest.set(e, 0); } return true;
  }
  /** It lies somewhere, and he can think of nothing else. */
  private fetch(e: Enemy, w: Weight, d: number): boolean {
    const s = this.s, P = s.player, C = BREED.roller, q = (this.rest.get(e) ?? 0) - DT; this.rest.set(e, q);
    if (!this.clear(w)) { this.rest.set(e, Math.max(q, 0.8)); return false; } // from there it could not be rolled at him: he comes as he is
    if (w.mode === 'lost' || e.state === 'recover' || Math.abs(w.p.y - e.p.y) > 0.6 + hdist(e.p, w.p) * 0.12 || Math.hypot(w.v.x, w.v.z) > 2 || q > 0 || q < -C.tires) { if (q < -C.tires) this.rest.set(e, C.fists); return false; }
    const x = P.p.x - w.p.x, z = P.p.z - w.p.z, l = Math.hypot(x, z) || 1, near = hdist(e.p, w.p), gap = w.r + T.enemy.brute.r * 0.7; let to = { x: w.p.x - x / l * gap, z: w.p.z - z / l * gap };
    const side = (e.p.x - w.p.x) * x + (e.p.z - w.p.z) * z; if (side > 0 && near < gap + 2.4) { const k = (e.p.x - w.p.x) * z - (e.p.z - w.p.z) * x > 0 ? 1 : -1; to = { x: w.p.x + z / l * k * (gap + 0.6) - x / l * 0.5, z: w.p.z - x / l * k * (gap + 0.6) - z / l * 0.5 }; } // round it, not through it
    const tx = to.x - e.p.x, tz = to.z - e.p.z, r = Math.hypot(tx, tz); e.state = 'chase'; if (d > C.round) this.after.set(e, s.time); e.calm += DT;
    if (r < 0.35 && side <= 0) { e.yaw = turn(e.yaw, yawOf(x, z), 6 * DT); e.speed = 0; if (Math.abs(angDiff(e.yaw, yawOf(x, z))) < 0.3) { w.mode = 'held'; w.v = { x: 0, z: 0 }; w.t = 0; this.rest.set(e, 0); this.wait = Math.max(this.wait, 0.9); this.say(w, 'grab'); } return true; }
    e.yaw = turn(e.yaw, yawOf(tx, tz), 6 * DT); const v = Math.min(C.run, r / DT); s.fight.nudge(e, tx / (r || 1) * v * DT, tz / (r || 1) * v * DT, false, 0.3); e.speed = v; return true;
  }
}
