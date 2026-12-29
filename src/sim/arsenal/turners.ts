import type { CastMove } from './types.ts';
import type { Enemy, Sim } from '../sim.ts';
import type { Kind } from '../elements/matter.ts';
import { DT, clamp, fwd, hdist, yawOf } from '../math.ts';
import { LIVE, helpless } from '../combat/fight.ts';
import { GIVES } from './take.ts';

/** Demons that turn the elements as Dante does: one of them pulls fire out of a bowl, a stone out of a heap or ice off the ground, holds it over its head where all can see it, and throws it at him.
 *  They take from the same wells he does, so what they take he cannot. Kill one with its hands full, and it goes off among its friends. */
export const TURNER = {
  /** From how far one can draw, and how near and how far from Dante it dares. */ reach: 9, near: 3.6, far: 15,
  /** Seconds of drawing, then of holding it up before it flies. */ draw: 0.95, lift: 0.5, dur: 2.3,
  /** Measures a second it draws, and what it needs to be worth throwing. */ rate: 2.1, least: 0.7,
  /** Seconds between two of them beginning, and how many may be at it at once. */ rest: [2.6, 2.4], most: 2,
  speed: { fire: 14, water: 13, ice: 17, earth: 13, steam: 0 } as Record<Kind, number>,
  /** How far it goes off when its holder is struck down. */ burst: 2.4,
} as const;
const at = TURNER.draw + TURNER.lift;
/** The move that stands for it in the fight: it is told, turned and broken like any other. What it lets go is what it holds. Never chosen by chance. */
export const TURN: CastMove = { tell: 'white', near: TURNER.near, far: TURNER.far, dur: TURNER.dur, hits: [], casts: [{ at, cast: GIVES.fire.throw(1) }], go: { from: 0, to: 0, m: 0 }, warp: 0, track: at - 0.1, open: at + 0.35, weight: 0 };

export class Turners {
  private s: Sim; private busy: string[] = []; private wait = 3;
  constructor(s: Sim) { this.s = s; }
  /** Who holds something, or is drawing it. */ get at(): readonly string[] { return this.busy; }
  reset() { this.busy = []; this.wait = 3; }
  /** Once a tick, after they have moved and before what is loose flies on. */
  step() {
    const s = this.s, M = s.matter, U = TURNER; if (!this.busy.length && !s.level.turners) return;
    for (const id of [...this.busy]) {
      const e = s.enemies.find(o => o.id === id)!, h = M.held(id); if (e.act?.id === 'turn' && LIVE(e) && !helpless(e)) {
        if (e.act.t < U.draw) M.draw(id, e.p, this.to(e), U.reach, U.rate); if (M.held(id)) { M.carry(id, e.p, e.yaw); const b = M.held(id)!; b.p.y += (e.p.y + 2.15 - b.p.y) * clamp(e.act.t / U.draw, 0, 1) * 0.3; }
        // It came away with nothing: it gives up.
        else if (e.act.t > 0.4) { e.act = null; e.state = 'chase'; e.t = 0; this.drop(id); } if (e.act && e.act.t >= at + 0.05) this.drop(id); continue;
      }
      this.drop(id); if (h) this.burst(e, h.kind, h.m);
    }
    if (!s.level.turners || s.level.horde && !s.horde.on || s.horde.still || (this.wait -= DT) > 0 || this.busy.length >= U.most || s.player.state === 'dead') return; const e = this.next(); this.wait = e ? U.rest[0] + s.rand() * U.rest[1] : 0.25; if (!e) return;
    const f = s.fight, token = f.token; f.start(e, 'turn'); f.token = token; this.busy.push(e.id); // Beside the turns of the rest, not in place of one.
  }
  private drop(id: string) { this.busy = this.busy.filter(o => o !== id); }
  private from = new Map<string, number>();
  /** The way to what it draws from. */ private to(e: Enemy) { return this.from.get(e.id) ?? e.yaw; }
  /** Whoever has something to draw from, and best of all stands where he is looking. */
  private next(): Enemy | null {
    const s = this.s, P = s.player.p, U = TURNER, look = fwd(s.gaze); let best: Enemy | null = null, bs = 1.5; for (const e of s.enemies) {
      if (!LIVE(e) || helpless(e) || e.act || e.spawn.kind !== 'umbra' || e.rival || e.state !== 'chase' && e.state !== 'circle' || s.horde.flees(e)) continue; const d = hdist(e.p, P); if (d < U.near || d > U.far) continue;
      const see = ((e.p.x - P.x) * look.x + (e.p.z - P.z) * look.z) / d; if (see < 0.2) continue; const k = see * 2 + s.rand(); if (k <= bs) continue; const w = this.source(e); if (w === null || s.world.ray({ x: e.p.x, y: e.p.y + 2, z: e.p.z }, { x: P.x, y: P.y + 1.2, z: P.z }) < 0.95) continue; this.from.set(e.id, w); best = e; bs = k;
    } return best;
  }
  private source(e: Enemy): number | null {
    const M = this.s.matter; let best: number | null = null, bs: number = TURNER.reach; const try_ = (p: { x: number; y: number; z: number }) => { const d = hdist(p, e.p); if (d < bs && d > 0.6 && Math.abs(p.y - e.p.y) < 3) { bs = d; best = yawOf(p.x - e.p.x, p.z - e.p.z); } };
    for (const w of M.wells) if (w.s.p && w.m > TURNER.least) try_(w.s.p); for (const b of M.bodies) if (b.at === 'lying' && b.kind !== 'steam' && !b.solid && b.m > TURNER.least) try_(b.p); return best;
  }
  /** Lets go. */
  let(e: Enemy) { const s = this.s, M = s.matter, h = M.held(e.id), P = s.player; if (!h) return; const sp = TURNER.speed[h.kind], t = hdist(h.p, P.p) / sp * 0.6; M.throwIt(e.id, M.aim(h.kind, h.p, { x: P.p.x + P.vel.x * t, y: P.p.y + 1, z: P.p.z + P.vel.z * t }, sp)); }
  /** Struck down with its hands full. */
  private burst(e: Enemy, kind: Kind, m: number) {
    const s = this.s, M = s.matter, k = kind === 'steam' ? 'water' : kind, c = GIVES[k].throw(clamp(Math.round(m), 1, 3)); M.split(e.id, kind === 'earth' ? 3 : 4, Math.PI * 2, e.yaw, 4, 2.5);
    for (const o of [...s.fight.live()]) { const x = o.p.x - e.p.x, z = o.p.z - e.p.z, d = Math.hypot(x, z); if (o === e || o.state === 'held' || d > TURNER.burst) continue; s.fight.smite(o, { dmg: c.dmg * 0.6, poise: c.poise, react: o.common ? 'launch' : 'stagger', push: c.push + 1.5 }, d > 0.1 ? { x: x / d, z: z / d } : { x: 0, z: 1 }, 'cast'); s.arsenal.cling(o.id, k, c.charge); }
    const p = { x: e.p.x, y: e.p.y + 1.8, z: e.p.z }; s.emit({ t: 'matter', p, m: { t: 'burst', kind: k, mass: m, p: { ...p }, v: { x: 0, y: 2, z: 0 } } });
  }
}
