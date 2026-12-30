import { DT, hdist, inZone } from './math.ts';
import type { Sim } from './sim.ts';
import { T } from './tuning.ts';
import type { Peril, V3 } from './types.ts';

/** One moment of the flight, under way. `p`: where it comes down, which is where he will be. `from`: where he was as it began. */
export interface Going { peril: Peril; t: number; p: V3; from: V3; yaw: number; /** What he has done about it. */ answer: '' | 'clear' | 'hit'; /** When he did it. */ at: number }

/** What comes at him while he is hunted, each once: the beast springs at his back, or she brings a tree down across him. The world holds its breath, and one key takes him through. Whoever does nothing, or the wrong thing, pays. */
export class Perils {
  now: Going | null = null; private done = new Set<string>(); private s: Sim;
  constructor(s: Sim) { this.s = s; }
  /** He has woken further back: it all comes again. */
  reset() { this.now = null; this.done.clear(); }
  /** Which key is wanted now, if any. */
  get ask(): Peril['ask'] | null { const n = this.now; return n && !n.answer && n.t >= n.peril.secs - T.peril.ask ? n.peril.ask : null; }
  /** Seconds until it lands. Below nothing: since. */
  get left() { return this.now ? this.now.peril.secs - this.now.t : Infinity; }
  step() {
    const s = this.s, P = s.player, L = s.level.perils; if (!L) return; if (P.state === 'dead') { this.now = null; return; }
    let n = this.now;
    if (!n) {
      if (P.state !== 'ground') return; const q = L.find(q => !this.done.has(q.id) && (!q.chase || s.isOn(q.chase)) && inZone(P.p, q.zone)); if (!q) return;
      this.done.add(q.id); if (Math.hypot(P.vel.x, P.vel.z) < 4) return; // nobody is taken off his feet who is not running
      s.strikes = []; n = this.now = { peril: q, t: 0, p: s.ahead(q.secs), from: { ...P.p }, yaw: q.yaw ?? Math.atan2(-P.vel.x, -P.vel.z), answer: '', at: 0 }; this.tell('start');
    }
    n.t += DT; const q = n.peril, left = q.secs - n.t; if (left > 0 && !(q.kind === 'boulder' && n.answer)) n.p = s.ahead(left);
    if (!n.answer && left <= T.peril.ask) {
      const did = q.ask === 'dodge' ? P.state === 'dodge' : P.state === 'air' && P.vel.y > -1 || P.state === 'move';
      if (did) { n.answer = 'clear'; n.at = n.t; this.tell('clear'); }
      else if (left <= 0) { n.answer = 'hit'; n.at = n.t; this.tell('hit'); const c = s.chases.find(c => c.id === q.chase); if (c) c.s = Math.min(c.u - (c.chase.reach ?? 1.5) - T.peril.near, c.s + T.peril.gain); s.hurt(q.damage * s.ease, n.p); }
    }
    if (n.t > q.secs + T.peril.after * (q.kind === 'brink' ? 1.4 : 1)) this.now = null;
  }
  /** The height at his side that it comes off, where he will be: its edge. Nothing, if there is none. */
  rim(n: Going): V3 | null { const x = Math.cos(n.yaw) * n.peril.side, z = -Math.sin(n.yaw) * n.peril.side; for (let d = 3; d < 18; d += 0.5) { const g = this.s.world.ground(n.p.x + x * d, n.p.z + z * d, n.from.y + 16, 0.1); if (g && g.y > n.from.y + 5) return { x: n.p.x + x * (d + 0.4), y: g.y, z: n.p.z + z * (d + 0.4) }; } return null; }
  /** Where the ground ends before him, at a `brink`: on the line he will leave it by. */
  lip(n: Going): V3 { const fx = -Math.sin(n.yaw), fz = -Math.cos(n.yaw), on = (n.p.x - n.from.x) * fx + (n.p.z - n.from.z) * fz, x = n.p.x - fx * on, z = n.p.z - fz * on, y = n.from.y; let d = 0; while (d < 16 && (this.s.world.ground(x + fx * d, z + fz * d, y + 1, 0.1)?.y ?? -9) > y - 1) d += 0.25; return { x: x + fx * d, y, z: z + fz * d }; }
  private tell(phase: 'start' | 'clear' | 'hit') { const n = this.now!; this.s.emit({ t: 'peril', p: { ...n.p }, id: n.peril.id, kind: n.peril.kind, phase }); }
  /** Nothing else springs at him while one of these is coming. */
  get busy() { return !!this.now && this.left > -0.4; }
  hash() { const n = this.now; return n ? [n.t, n.p.x, n.p.z, hdist(n.p, n.from)] : []; }
}
