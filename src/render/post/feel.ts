import type { Sim } from '../../sim/sim.ts';
/** What the image needs to know about the player. Structural, so it can be tested without a whole Sim. */
export type FeelSource = { band: Sim['band']; level: { ire: boolean }; cutscene: string | null; player: Pick<Sim['player'], 'hp' | 'sinceHurt' | 'state'> };
const LOW = 35;
/** Eased 0..1 weights for every way the player's condition colours the image. */
export class Feel {
  sullen = 0; righteous = 0; wrath = 0; hurt = 0; low = 0; dead = 0; pulse = 0; private beat = 0;
  private still: boolean;
  constructor(still = false) { this.still = still; }
  update(s: FeelSource, dt: number) {
    const on = s.level.ire && !s.cutscene, P = s.player, to = (v: number, target: number, up: number, down: number) => v + (target - v) * (1 - Math.exp(-dt * (target > v ? up : down)));
    this.sullen = to(this.sullen, on && s.band === 'sullen' ? 1 : 0, 1.1, 1.2);
    this.righteous = to(this.righteous, on && s.band === 'righteous' ? 1 : 0, 3, 2.5);
    this.wrath = to(this.wrath, on && s.band === 'wrath' ? 1 : 0, 9, 2.5);
    // Hurt is a direct function of time, so the flash lands on the frame of the blow.
    this.hurt = s.cutscene ? 0 : Math.exp(-Math.max(0, P.sinceHurt) * 4.5);
    this.low = to(this.low, s.cutscene ? 0 : Math.min(1, Math.max(0, (LOW - P.hp) / LOW + 0.25 * +(P.hp < LOW))), 4, 2);
    this.dead = to(this.dead, P.state === 'dead' ? 1 : 0, 2.5, 8);
    this.beat = (this.beat + dt * (1 + this.low * 0.5)) % 1;
    // Two soft thumps then rest: a heart, not a strobe. Under 2 Hz, and still when reduced motion is asked for.
    const b = (at: number) => Math.exp(-(((this.beat - at) / 0.07) ** 2)); this.pulse = this.still ? 0.4 : b(0.2) + 0.6 * b(0.42);
  }
}
