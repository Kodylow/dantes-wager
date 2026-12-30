import type { Sim } from './sim.ts';
import { T } from './tuning.ts';
import type { V3 } from './types.ts';
import { DT, hdist, v } from './math.ts';

/** Fire put down in this name burns others and not him (arsenal/keeper.ts). */
const OWN = 'wrath';
/** Through the Flame (9.118): "For flames between the sepulchres were scattered". A dash that meets fire goes on through it unhurt, twice as far and with another in hand, and his steel burns when he is out. A dodge on foot through it lights him the same. */
export class Flame {
  private s: Sim; /** Seconds in which no fire takes hold of him. */ proof = 0; /** Seconds in which he still lets it fall behind him. */ private sheds = 0; private rest = 0; private at = v(); /** The fire he is in has done it already. */ private spent = false; /** Where it has, since his feet last touched stone: no fire carries him twice in one flight. */ private been: V3[] = []; private told = false;
  constructor(s: Sim) { this.s = s; }
  reset() { this.proof = this.sheds = this.rest = 0; this.spent = false; this.been = []; }
  /** Is he in the kind of haste that goes through fire? */
  private get rash() { const s = this.s, P = s.player; return s.dashing || P.state === 'dodge' && P.t < T.dodgeDur * 0.8; }
  /** Fire that lies where he is and is not told of by the place: what was thrown down or spilled, and floor that burns. His own trail is not in it. */
  private near() {
    const s = this.s, P = s.player; if (s.matter.bodies.some(b => b.kind === 'fire' && b.at === 'lying' && b.by !== OWN && hdist(b.p, P.p) < 0.5 + 0.8 * Math.sqrt(b.m) && P.p.y - b.p.y < 1.8 && b.p.y - P.p.y < 1.2)) return true;
    return s.ground.patches.length > 0 && s.ground.heat(P.p) > 0;
  }
  /** Every tick. `hot`: fire of the place is on him now; `sheer`: such fire as nobody goes through. True while fire can't hurt him. */
  step(hot: boolean, sheer = false): boolean {
    const s = this.s, P = s.player, F = T.flame; this.proof -= DT; this.rest -= DT; this.sheds -= DT;
    if (this.sheds > 0 && hdist(P.p, this.at) > F.every && P.state !== 'dead') { this.at = { ...P.p }; const g = s.world.ground(P.p.x, P.p.z, P.p.y + 0.3); if (g && P.p.y - g.y < 4) s.matter.spawn('fire', F.mass, v(P.p.x, g.y + 0.15, P.p.z), v(), OWN); }
    if (sheer) { if (this.rash && s.has('flame') && !this.told) { this.told = true; s.tell('This fire is too deep to go through'); } return this.proof > 0; }
    if (P.state !== 'air') this.been.length = 0; if (!this.spent && !this.rash) return this.proof > 0;
    const inside = hot || this.near(); if (!inside) this.spent = false; else if (!this.spent && this.rest <= 0 && this.rash && s.has('flame') && !this.been.some(q => hdist(q, P.p) < F.apart)) this.catch();
    return this.proof > 0;
  }
  private catch() {
    const s = this.s, P = s.player, F = T.flame; this.proof = F.proof; this.sheds = F.sheds; this.rest = F.rest; this.at = { ...P.p }; this.spent = true;
    if (P.state === 'air') { this.been.push({ ...P.p }); P.air.ready = P.air.leap = true; P.air.dash = F.secs; const l = Math.hypot(P.vel.x, P.vel.z) || 1; P.vel = v(P.vel.x / l * F.v, 0, P.vel.z / l * F.v); }
    s.arsenal.light(F.lit); s.at('ablaze');
  }
}
