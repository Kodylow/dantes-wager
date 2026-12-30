import type { Input, Solid, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { clamp, DT, inZone } from '../math.ts';
import { Being } from './base.ts';
import type { Host, LuciferSpec } from './types.ts';

const L = {
  shelter: 5, chest: 1,            // how far upwind a solid shields, and the height it is judged at
  brace: 0.35, ramp: 0.5,          // share of the wind felt while holding fast on foot; seconds for it to build
  slip: 0.35, throw: 7,            // seconds of moving on the wall in the wind before the grip goes
  roll: 3.6, settle: 0.5, near: 4.4, sink: 1 / 3,          // the turn
};
export type Phase = 'still' | 'opening' | 'wind';
const ease = (u: number) => u * u * (3 - 2 * u);

/** Lucifer as rule, not as body: the level builds him. "He was waving them, / So that three winds proceeded forth therefrom" (34.50-51). */
export class Lucifer extends Being<LuciferSpec> {
  /** The only clock in the level. */
  phase: Phase = 'still';
  /** Wings: 0 folded, 1 "opened wide apart". */
  spread = 0;
  /** 0 calm to 1 full wind, for sound, snow and cloth. */
  wind = 0;
  /** 0 safe to 1 thrown: how near the hands are to slipping. */
  slip = 0;
  turned = false;
  private clock = 0; private taught = false; private from: V3 | null = null; private yaw = 0; private stood = false; private done = false; private saved: V3 | null = null; private part = 0; private over = 0; private idle = false;
  private readonly bars: Solid[];
  constructor(spec: LuciferSpec) { super(spec); this.bars = [spec.turn.bar ?? []].flat().map((b, i) => ({ id: `${spec.id}.bar${i}`, c: { ...b.c }, h: { ...b.h }, yaw: 0, skin: 'ice' as const })); this.solids = this.bars; }
  /** Seconds until the wind next begins; 0 while it blows. */
  get untilWind() { const c = this.spec.clock; return Math.max(0, c.still + c.opening - this.clock); }
  private beat(h: Host) {
    const c = this.spec.clock, was = this.phase, len = c.still + c.opening + c.wind; this.clock = (this.clock + DT) % len;
    this.phase = this.clock < c.still ? 'still' : this.clock < c.still + c.opening ? 'opening' : 'wind';
    const u = this.phase === 'opening' ? (this.clock - c.still) / c.opening : 0, w = this.phase === 'wind' ? this.clock - c.still - c.opening : 0;
    // One slow opening, then three beats as the wind goes out.
    this.spread = this.phase === 'opening' ? ease(u) : this.phase === 'wind' ? (1 - w / c.wind) * (0.55 + 0.45 * Math.cos(w / c.wind * Math.PI * 6)) : 0;
    this.wind = this.phase === 'wind' ? Math.min(1, w / L.ramp, (c.wind - w) / L.ramp) : 0;
    if (this.phase !== was) h.cue(this.phase, this.spec.turn.zone.c);
  }
  /** The wind that reaches this point, or null where a solid stands close upwind. */
  exposed(h: Host, p: V3) {
    const g = this.spec.gusts.find(g => inZone(p, g.zone)); if (!g) return null;
    const a = { x: p.x, y: p.y + L.chest, z: p.z }, b = { x: a.x - g.dir.x * L.shelter, y: a.y - g.dir.y * L.shelter, z: a.z - g.dir.z * L.shelter };
    return h.world.ray(a, b) < 1 ? null : g;
  }
  tick(h: Host, inp: Input) {
    const P = h.player, T = this.spec.turn; this.beat(h);
    if (this.state === 'turning') return this.turning(h, inp);
    if (inZone(P.p, T.zone) && P.state !== 'air' && h.pressed('interact')) { this.from = { ...P.p }; this.yaw = P.yaw; this.stood = P.state !== 'climb' && !!this.spec.turn.world; this.turned = false; this.part = this.over = 0; this.idle = false; this.slip = 0; this.to('turning'); h.cue('turn', P.p); return this.turning(h, inp); }
    if (this.turned && inZone(P.p, this.spec.end)) return this.win();
    const g = this.wind > 0 ? this.exposed(h, P.p) : null;
    if (P.state === 'climb') {
      if (!this.taught && this.phase === 'opening' && this.exposed(h, P.p)) { this.taught = true; h.say('hint', 'Hold fast in the wind. Do not move.'); }
      const moving = Math.hypot(inp.mx, inp.mz) > 0.1 || inp.jump;
      this.slip = clamp(this.slip + (g && moving ? DT / L.slip * this.wind : -DT * 2), 0, 1);
      if (g && this.slip >= 1) { this.slip = 0; h.cue('torn', P.p); h.fling(g.dir.x * L.throw, 2, g.dir.z * L.throw); }
      return;
    }
    this.slip = 0;
    if (g && (P.state === 'ground' || P.state === 'air' || P.state === 'dodge' || P.state === 'attack' || P.state === 'parry' || P.state === 'hurt')) {
      const k = g.strength * this.wind * (inp.parry ? L.brace : 1) * DT; P.p.x += g.dir.x * k; P.p.z += g.dir.z * k; h.world.push(P.p, 0.35, 1.8, 0.45);
    }
  }
  /** "Turned round his head where he had had his legs" (34.79). The picture rolls half over; only when it is upside down does the player change places, so nothing is seen to jump. */
  private turning(h: Host, inp: Input) {
    const T = this.spec.turn, S = T.seconds ?? L.roll;
    if (!this.done) {
      const go = !T.hold || inp.interact; this.part = clamp(this.part + (go ? DT : -DT * L.sink) / S, 0, 1);
      if (go === this.idle) { this.idle = !go; h.cue(go ? 'heave' : 'sink', this.from!, this.part); }
      if (this.part <= 0) { this.camera = null; this.to('rest'); if (this.stood || !h.cling()) h.release(); return; }
      if (this.part < 1) { h.seat(this.from!, this.yaw); this.camera = { roll: T.world ? 0 : Math.PI * ease(this.part), ...this.pull(this.part) }; return; }
      this.done = true; this.turned = true; this.saved = h.checkpoint; this.camera = { roll: 0 }; if (this.bars.length) { this.solids = []; h.rebuild(); } h.flag(`${this.spec.id}.turned`); h.cue('turned', T.world ? this.from! : T.to);
    }
    if (T.world) h.seat(this.from!, this.yaw); else h.seat(T.to, T.yaw);
    if ((this.over += DT) >= L.settle) { this.done = false; this.camera = null; this.to('rest'); if (this.stood || !h.cling()) h.release(); }
  }
  /** Draw back to see him wheel, and come in again by the end. */
  private pull(u: number) { const d = this.spec.turn.dist; return d ? { dist: L.near + (d - L.near) * Math.sin(Math.PI * u) ** 2 } : {}; }
  /** Where the turn stands, 0 to 1, for anything in the level that should follow it. */
  get rolled() { return this.state === 'turning' ? this.part : this.turned ? 1 : 0; }
  /** He has no fight: only the turn is remembered, once the checkpoint lies beyond it. */
  override keep(h: Host): object | null { return this.won ? { won: true, turned: true } : this.state === 'turning' ? null : { turned: this.turned && h.checkpoint !== this.saved }; }
  override restore(h: Host, was: Record<string, unknown>) { super.restore(h, was); this.turned = was.turned === true; this.solids = this.turned ? [] : this.bars; if (this.turned) h.flag(`${this.spec.id}.turned`); }
  /** Sent back to a checkpoint from before the turn, the player must turn again. */
  reset(h: Host) { if (this.turned && h.checkpoint === this.saved) this.turned = false; this.solids = this.turned ? [] : this.bars; this.done = false; this.part = 0; this.clock = 0; this.slip = 0; this.camera = null; this.from = null; this.to('rest'); }
  override prompt(h: Host) { const hold = this.spec.turn.hold; if (hold && this.state === 'turning' && !this.done) return 'Hold to turn round'; return this.state === 'rest' && inZone(h.player.p, this.spec.turn.zone) && h.player.state !== 'air' ? hold ? 'Hold to turn round' : 'Turn round' : null; }
  override advise(h: Host, skill: number, n: number): Input | null {
    const P = h.player, T = this.spec.turn, inp = { ...NO_INPUT }; if (this.state === 'turning') { inp.interact = !!T.hold; return inp; }
    const open = this.exposed(h, P.p), zoned = this.spec.gusts.some(g => inZone(P.p, g.zone)), late = (1 - skill) * 0.5, blown = this.phase === 'wind' ? this.spec.clock.wind - (this.spec.clock.wind + this.spec.clock.still + this.spec.clock.opening - this.clock) : -this.untilWind;
    if (P.state === 'climb') {
      if (open && blown > -0.2 + late) return inp;
      if (inZone(P.p, T.zone) && !this.turned) { inp.interact = n % 20 < 2; return inp; }
      if (this.turned) { const c = P.climb!, a = h.world.along(c.s, c.nx, c.nz, P.p), e = this.spec.end.c, side = (e.x - P.p.x) * a.tx + (e.z - P.p.z) * a.tz, s = Math.abs(side) > 1.5 ? Math.sign(side) * 0.6 : 0; inp.mx = -c.nx + a.tx * s; inp.mz = -c.nz + a.tz * s; return inp; }
      const c = P.climb!, a = h.world.along(c.s, c.nx, c.nz, P.p), side = (T.zone.c.x - P.p.x) * a.tx + (T.zone.c.z - P.p.z) * a.tz;
      if (P.p.y < T.zone.c.y - T.zone.h.y || Math.hypot(T.zone.c.x - P.p.x, T.zone.c.z - P.p.z) > T.zone.h.x + T.zone.h.z + 12) return null;
      const s = Math.abs(side) > Math.max(0.5, T.zone.h.x * 0.5) ? Math.sign(side) * 0.6 : 0; inp.mx = c.nx + a.tx * s; inp.mz = c.nz + a.tz * s; return inp;
    }
    if (inZone(P.p, T.zone) && !this.turned) { inp.interact = n % 20 < 2; return inp; }
    if (this.turned) { const e = this.spec.end.c, d = Math.hypot(e.x - P.p.x, e.z - P.p.z) || 1; if (d > 12) return null; inp.mx = (e.x - P.p.x) / d; inp.mz = (e.z - P.p.z) / d; return inp; }
    // From the brink above his flank: across the gap and onto the wall.
    if (!this.turned && P.p.y > T.zone.c.y + 4 && Math.hypot(T.zone.c.x - P.p.x, T.zone.c.z - P.p.z) < 7 && this.phase === 'still' && this.untilWind > 2.5) { const d = Math.hypot(T.zone.c.x - P.p.x, T.zone.c.z - P.p.z) || 1; inp.mx = (T.zone.c.x - P.p.x) / d; inp.mz = (T.zone.c.z - P.p.z) / d; inp.sprint = true; inp.jump = P.state === 'ground' && n % 12 === 0; return inp; }
    // Behind a shelter, wait out the wind rather than set off into it.
    return zoned && !open && P.state === 'ground' && (this.phase !== 'still' || this.untilWind < this.spec.clock.opening + 0.8) ? inp : null;
  }
  override hash() { return [this.clock, this.slip, +this.turned, this.part]; }
}
