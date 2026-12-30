import type { Sim } from './sim.ts';
import { T } from './tuning.ts';
import { clamp, DT, fwd, hdist } from './math.ts';

/** The Hail (6.10-12): out of a true fall he strikes, and comes down like a stone from any height, unhurt. Whoever stands round the place is thrown from it, the farther the higher he came from; and a jump as he lands bounds him up again. */
export class Hail {
  private s: Sim; private fell = 0; private since = 9; /** Metres he came down, 0 while he is not coming down so. */ from = 0;
  constructor(s: Sim) { this.s = s; }
  reset() { this.fell = this.from = 0; this.since = 9; }
  /** Every tick, before anything else has his presses. True when it has moved him. */
  step(dx: number, dz: number): boolean {
    const s = this.s, P = s.player, H = T.hail; this.since += DT; if (P.state !== 'air') { this.fell = 0; if (P.state !== 'attack') this.from = 0; }
    else { /* Off the spread cloak he may drop so at any time. */ this.fell = P.air.wheel ? H.after + 0.1 : P.vel.y < 0 && !P.air.swing ? this.fell - P.vel.y * DT : 0; /* When he stoops on a man it is the same fall, with a man at the end of it. */ if (P.plunge && P.air.stoop !== null) this.from = this.ready ? this.fell : 0; else if (this.from) { if (P.plunge) { this.from -= P.vel.y * DT; P.vel.y = Math.min(P.vel.y, -H.v); } else this.from = 0; } }
    if (this.since > H.bound || s.buf.jump <= 0 || P.state !== 'attack' && P.state !== 'ground') return false;
    // Up again out of the crouch he landed in.
    s.buf.jump = 0; this.since = 9; P.act = null; s.set('air'); const f = dx || dz ? { x: dx, z: dz } : { x: 0, z: 0 }; P.vel = { x: f.x * H.on, y: Math.sqrt(2 * T.gravity * H.up), z: f.z * H.on }; P.p.y += 0.02; if (dx || dz) P.yaw = Math.atan2(-dx, -dz); s.at('jump'); return true;
  }
  /** Would a blow now bring him down so? Only out of a true fall, and not where the place holds him down. */
  get ready() { return this.fell > T.hail.after && this.s.has('hail'); }
  take() { this.from = this.fell; const P = this.s.player; P.assisted = false; P.vel.y = Math.min(P.vel.y, -T.hail.v); this.s.at('hail'); }
  /** He is down. */
  land() {
    const s = this.s, P = s.player, H = T.hail, k = clamp(H.least + (1 - H.least) * (this.from - H.after) / (H.full - H.after), H.least, 1), r = H.r * k; this.from = 0; this.since = 0; s.hitstop = Math.max(s.hitstop, 4);
    for (const e of s.fight.live()) {
      const d = hdist(e.p, P.p); if (e.state === 'held' || d > r || Math.abs(e.p.y - P.p.y) > 1.3) continue; const f = d > 0.2 ? { x: (e.p.x - P.p.x) / d, z: (e.p.z - P.p.z) / d } : fwd(P.yaw), near = 1 - 0.55 * d / r;
      s.fight.smite(e, e.common ? { dmg: H.dmg * near, poise: 60, react: 'launch', push: H.push * near } : { dmg: H.dmg * near * k, poise: H.poise * near, react: 'stagger', push: H.push * 0.35 * near }, f); if (e.common) e.thrown = true;
    }
    s.emit({ t: 'hailed', p: { ...P.p }, r });
  }
}
