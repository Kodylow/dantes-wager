import type { V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED } from './moves.ts';

/** `sunk`: under the mire, and not to be reached. `deep`: metres under. */
export interface Dog { mode: 'sunk' | 'rise' | 'run' | 'howl' | 'dive'; t: number; way: number; deep: number; stir: number; /** Metres gone, for his feet. */ gait: number }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']);
export const cur = (e: Enemy) => e.spawn.breed === 'cur';

/** "Howl the rain maketh them like unto dogs" (6.19). They have forgotten how a man stands. They run round Dante on their hands and spring one after another, and where there is mire they go down into it and come up nearer. When one is killed the others lift their heads and howl, and that is the time to be among them. */
export class Curs {
  private s: Sim; private of_ = new WeakMap<Enemy, Dog>(); private wait = 1.4; private quiet = 0; private told = false; private gone = new Set<string>(); private turns = 0; private way = 1;
  constructor(s: Sim) { this.s = s; }
  reset() { this.of_ = new WeakMap(); this.wait = 1.4; this.quiet = 0; this.gone.clear(); }
  private mire(p: V3) { return this.s.surfaceAt(p)?.kind === 'mire' || this.s.matter.mud(p); }
  of(e: Enemy): Dog { let g = this.of_.get(e); if (!g) { const sunk = this.mire(e.p); g = { mode: sunk ? 'sunk' : 'run', t: 0, way: e.yaw, deep: sunk ? BREED.cur.deep : 0, stir: 0, gait: 0 }; this.of_.set(e, g); if (sunk) e.p.y -= BREED.cur.deep; if (!e.common && e.hp === T.enemy.umbra.hp) e.hp = BREED.cur.hp; } return g; }
  /** Metres under the mire. */
  deep(e: Enemy) { return cur(e) ? this.of_.get(e)?.deep ?? 0 : 0; }
  hidden(e: Enemy) { return cur(e) && this.of_.get(e)?.mode === 'sunk'; }
  private say(e: Enemy, as: 'stir' | 'rise' | 'dive' | 'howl') { this.s.emit({ t: 'cur', p: { ...e.p, y: e.p.y + this.deep(e) }, id: e.id, as }); }
  /** Once a tick, before they move. */
  step() {
    const s = this.s, C = BREED.cur; if (!s.level.enemies.some(e => e.breed === 'cur')) return; this.wait -= DT; this.quiet -= DT; if ((this.turns -= DT) < 0) { this.turns = 4 + s.rand() * 4; this.way = -this.way; }
    for (const e of s.enemies) if (cur(e) && e.state === 'dead' && !this.gone.has(e.id)) { this.gone.add(e.id); if (e.t > 5 || this.quiet > 0) continue; this.quiet = C.mourns; for (const o of s.enemies) { if (o === e || !cur(o) || o.act || o.state !== 'chase' && o.state !== 'circle' || hdist(o.p, e.p) > 14) continue; const g = this.of(o); if (g.mode === 'run') { g.mode = 'howl'; g.t = -s.rand() * 0.25; this.say(o, 'howl'); } } }
  }
  /** Puts him at that depth. */
  private sink(e: Enemy, g: Dog, to: number) { e.p.y += g.deep - to; g.deep = to; }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    if (!cur(e) || e.state === 'dormant') return false; const g = this.of(e); if (e.state === 'dead') return false; const s = this.s, P = s.player, C = BREED.cur;
    if (!RUNS.has(e.state) || e.state === 'recover' && !e.act && g.mode === 'run' || s.arsenal.held(e.id)) { if (g.deep) this.sink(e, g, 0); g.mode = 'run'; g.t = 0; g.way = e.yaw; return false; }
    if (e.act) return false; g.t += DT; e.calm += DT; e.speed = 0; const d = hdist(e.p, P.p), to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z), high = Math.abs(e.p.y + g.deep - P.p.y);
    if (g.mode === 'sunk') {
      e.state = 'chase'; if (g.deep < C.deep) this.sink(e, g, C.deep); if (d > C.wakes || high > 3) return true; e.seen = 1;
      if ((g.stir -= DT) < 0) { g.stir = 0.35 + s.rand() * 0.3; this.say(e, 'stir'); } const f = fwd(to + (e.side > 0 ? 0.5 : -0.5)), n = { x: e.p.x + f.x * C.swims * DT, y: e.p.y + g.deep, z: e.p.z + f.z * C.swims * DT }, floor = s.world.ground(n.x, n.z, n.y + 0.5, 0.05); if (d > C.up && floor && Math.abs(floor.y - n.y) < 0.4 && this.mire({ ...n, y: floor.y })) { e.p.x = n.x; e.p.z = n.z; e.p.y = floor.y - g.deep; }
      e.yaw = to; if (g.t > 1.2 + e.id.length % 3 * 0.4 && d < C.wakes * 0.8 && high < 1.2) { g.mode = 'rise'; g.t = 0; this.say(e, 'rise'); if (!this.told) { this.told = true; s.tell('They come up out of the mire where it bubbles'); } } return true;
    }
    if (g.mode === 'rise') { if (g.deep) this.sink(e, g, 0); e.state = 'recover'; e.t = 1; e.landed = false; e.yaw = turn(e.yaw, to, 3 * DT); if (g.t >= C.rises) { g.mode = 'run'; g.t = 0; g.way = e.yaw; e.state = 'chase'; } return true; }
    if (g.mode === 'dive') { e.state = 'recover'; e.t = 1; e.landed = false; if (g.t >= C.dives) { g.mode = 'sunk'; g.t = -C.stays; } return true; }
    if (g.mode === 'howl') { e.state = 'recover'; e.t = 1; e.landed = false; if (g.t >= C.howls) { g.mode = 'run'; g.t = 0; g.way = e.yaw; e.state = 'chase'; } return true; }
    if (e.state === 'idle') { if (d > C.wakes * 1.6 || high > 4) return false; e.state = 'chase'; e.seen = 1; } e.state = 'chase';
    // Hurt, he goes down where he can.
    if (e.hp < C.hp * 0.55 && g.t > 1.5 && this.mire(e.p)) { g.mode = 'dive'; g.t = 0; this.say(e, 'dive'); return true; }
    // Round him, each in his place among the rest.
    const pack = s.enemies.filter(o => cur(o) && !['dead', 'dormant', 'idle'].includes(o.state) && !this.hidden(o)), at = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); let k = 1; if (pack.length > 1) { const next = pack.map(o => { const a = angDiff(yawOf(o.p.x - P.p.x, o.p.z - P.p.z), at) * this.way; return o === e ? 9 : a > 0 ? a : a + Math.PI * 2; }).reduce((x, y) => Math.min(x, y)); k = next < Math.PI * 1.1 / pack.length ? 0.55 : 1; }
    const want = d > C.r + 2.5 ? to : to + this.way * (Math.PI / 2 + (C.r - d) * 0.45); g.way = turn(g.way, want, C.turn * DT); const f = fwd(g.way), v = C.v * k * s.arsenal.slow(e.id), was = s.fight.nudge(e, f.x * v * DT, f.z * v * DT, false, 0.5); e.yaw = turn(e.yaw, g.way, 12 * DT); e.speed = was === 'ok' ? v : 0; g.gait += e.speed * DT; if (was !== 'ok') { g.way = turn(g.way, to, 14 * DT); if (was === 'wall' && s.rand() < 0.02) this.way = -this.way; }
    if (this.wait <= 0 && d < C.leaps[1] && d > C.leaps[0] && high < 1 && P.state !== 'dead' && P.state !== 'finish' && !s.enemies.some(o => o !== e && o.act) && Math.abs(angDiff(to, s.gaze + Math.PI)) > 0.1 && s.world.ray({ ...e.p, y: e.p.y + 0.8 }, { ...P.p, y: P.p.y + 1 }) >= 1) { e.yaw = to; g.way = to; g.t = 0; s.fight.start(e, 'leap'); const n = pack.length; this.wait = (C.every[0] + s.rand() * (C.every[1] - C.every[0])) * (n > 3 ? 0.75 : 1) / s.ease; }
    return true;
  }
}
