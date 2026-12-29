import type { Enemy, Sim } from '../sim.ts';
import type { BoonId } from './gifts.ts';
import { G } from '../arsenal/grace.ts';
import { DOOM } from '../arsenal/doom.ts';
import { hdist } from '../math.ts';
import { T } from '../tuning.ts';

/** Every number of the gifts. Metres and seconds. */
export const B = {
  /** The share of a wound that grace takes, what a point of health costs it, and how much of it there must be: as much as the wrath of God asks. */ before: { share: 1 / 4, price: 3, least: DOOM.cost }, mercy: { haste: 3 },
  broken: { r: 6, push: 4.5 }, eyes: { r: 5.5 }, cruel: { r: 5 }, third: 3,
  moved: { r: 1.25, dmg: 14, poise: 40, push: 2.6 }, ardour: { r: 4.5, dmg: 12, poise: 45, push: 3.4, rest: 9 }, swift: 27,
} as const;
/** The gifts he wears, at work in the fight. They watch what each tick has done and answer it. With none worn nothing here runs, and the game is what it was. */
export class Boons {
  private worn = new Set<BoonId>(); private s: Sim; private parries = 0; private passed = new Set<string>(); private rest = 0;
  constructor(s: Sim) { this.s = s; }
  wear(ids: readonly BoonId[]) { this.worn = new Set(ids); this.parries = 0; }
  has(id: BoonId) { return this.worn.has(id); }
  /** What is left of a wound once grace has taken its share. */
  soften(dmg: number) { const g = this.s.arsenal.grace; if (!this.has('before') || g.have < B.before.least) return dmg; const k = Math.min(g.have / B.before.price, dmg * B.before.share); g.have -= k * B.before.price; return dmg - k; }
  /** How many times faster he names a sin and lets it go. */
  get haste() { return this.has('mercy') ? B.mercy.haste : 1; }
  private near(r: number) { const s = this.s, P = s.player; return s.fight.live().filter(e => e.state !== 'held' && e.state !== 'vault' && e.state !== 'kneel' && Math.abs(e.p.y - P.p.y) < 2 && hdist(e.p, P.p) < r); }
  private away(e: Enemy) { const P = this.s.player, x = e.p.x - P.p.x, z = e.p.z - P.p.z, l = Math.hypot(x, z); return l > 0.05 ? { x: x / l, z: z / l } : { x: -Math.sin(P.yaw), z: -Math.cos(P.yaw) }; }
  private hurl(r: number, h: { dmg: number; poise: number; push: number }, but = '') { const s = this.s; for (const e of this.near(r)) if (e.id !== but) s.fight.smite(e, { ...h, react: 'down' }, this.away(e)); }
  /** Once a tick, after everything else. */
  tick() {
    if (!this.worn.size) return; const s = this.s, P = s.player; this.rest -= 1 / 60; if (P.state === 'dead') { this.parries = 0; return; }
    for (const e of [...s.events]) switch (e.t) {
      case 'hurt': if (e.by) this.parries = 0; break;
      case 'dodge': case 'dash': this.passed.clear(); break;
      case 'parry': {
        if (this.has('cruel')) for (const o of this.near(B.cruel.r)) if (o.id !== e.by && (o.state === 'windup' || o.state === 'strike')) s.fight.smite(o, { dmg: 0, poise: T.parryPoise, react: 'stagger', push: 0.4, opens: true }, this.away(o));
        if (this.has('third') && ++this.parries >= B.third) { this.parries = 0; s.arsenal.release('lucia', P.p, P.yaw); } break;
      }
      case 'evade': if (this.has('eyes')) for (const o of this.near(B.eyes.r)) s.arsenal.of(o.id).feel('light', 1); break;
      case 'last': if (this.has('broken')) { s.arsenal.grace.have = G.max; P.guard = T.block.most; this.hurl(B.broken.r, { dmg: 0, poise: T.guard.breaks, push: B.broken.push }); s.emit({ t: 'roar', p: { ...P.p } }); } break;
      case 'spare': if (this.has('mercy')) P.hp = T.hp; break;
      case 'kill': {
        if (this.has('swift') && e.streak && e.streak % B.swift === 0) s.arsenal.grace.have = G.max;
        if (this.has('ardour') && e.move === 'finish' && this.rest <= 0) { this.rest = B.ardour.rest; this.hurl(B.ardour.r, B.ardour, e.target); s.emit({ t: 'roar', p: { ...P.p } }); } break;
      }
    }
    if (this.has('moved') && (P.state === 'dodge' && P.t < T.iTo || P.air.dash > 0)) for (const o of this.near(B.moved.r)) if (!this.passed.has(o.id)) { this.passed.add(o.id); s.fight.smite(o, { ...B.moved, react: o.common ? 'down' : 'stagger' }, this.away(o)); }
  }
}
