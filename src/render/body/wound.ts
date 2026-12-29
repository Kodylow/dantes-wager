/** What a blow does to the whole of a body, on top of whatever it was doing. Each wound is its own answer and they add up, so a second blow deepens the first instead of starting it again. */
import type { React, Way } from '../../sim/combat/moves.ts';

/** `x`, `z`: which way it is driven, in the body's own frame. `way`: how the blade went, seen by whoever held it. */
export interface Blow { x: number; z: number; way: Way; amp: number; /** The foot that leaves the ground: 0 left, 1 right. */ foot: 0 | 1; age: number }
/** Radians and metres to add. `bend`, `twist`, `roll` for the trunk, `nod`, `turn`, `tilt` for the head; `hx`, `hy`, `hz` move the hips; `lift` raises each foot; `fling` throws the arms out. */
export interface Jar { bend: number; twist: number; roll: number; nod: number; turn: number; tilt: number; hx: number; hy: number; hz: number; lift: [number, number]; fling: number }
const AMP: Record<React, number> = { turned: 0.35, flinch: 0.75, stagger: 1.15, launch: 1.2, down: 1.35, broken: 1.35 };
export const ampOf = (r: React, soft: boolean) => AMP[r] * (soft ? 1.15 : 1);
/** All but there in the first frame, whole in the second, and then a sprung thing coming to rest. */
export const answer = (t: number, freq: number, damp: number) => t <= 0 ? 0 : t < 1 / 30 ? Math.min(1, 0.72 + (t - 1 / 60) * 16.8) * Math.min(1, t * 60) : Math.exp(-(t - 1 / 30) * damp) * Math.cos((t - 1 / 30) * freq);
const LAST = 0.75, HELD = 1 / 30;
export class Wounds {
  private all: Blow[] = []; private odd = false; readonly jar: Jar = { bend: 0, twist: 0, roll: 0, nod: 0, turn: 0, tilt: 0, hx: 0, hy: 0, hz: 0, lift: [0, 0], fling: 0 };
  /** `x`, `z` need not be of length one. */
  take(x: number, z: number, way: Way, amp: number) { const l = Math.hypot(x, z) || 1; this.odd = !this.odd; x /= l; z /= l; this.all.push({ x, z, way, amp, foot: Math.abs(x) > 0.5 ? x > 0 ? 0 : 1 : way === 'left' ? 1 : way === 'right' ? 0 : this.odd ? 1 : 0, age: 0 }); if (this.all.length > 4) this.all.shift(); }
  clear() { this.all.length = 0; }
  /** `held`: the game holds the body at contact; the answer comes and then waits with it. Null when nothing is left of any wound. */
  step(live: number, held: boolean): Jar | null {
    const j = this.jar; j.bend = j.twist = j.roll = j.nod = j.turn = j.tilt = j.hx = j.hy = j.hz = j.fling = j.lift[0] = j.lift[1] = 0; if (!this.all.length) return null;
    for (const b of this.all) {
      b.age = held ? Math.max(b.age, Math.min(HELD, b.age + live)) : b.age + live; const t = b.age, body = answer(t, 11, 8) * b.amp, head = answer(t, 17, 7) * b.amp, spin = (b.way === 'left' ? -1 : b.way === 'right' ? 1 : b.way === 'round' ? 0.6 : 0.25) * b.amp;
      j.bend += b.z * 0.42 * body; j.roll -= b.x * 0.46 * body; j.twist += spin * 0.6 * answer(t, 9, 7); j.nod += b.z * 0.62 * head + (b.way === 'down' ? -0.5 : b.way === 'up' ? 0.4 : 0) * head; j.tilt -= b.x * 0.55 * head; j.turn += spin * 0.7 * answer(t, 15, 7);
      const drive = Math.min(1, t * 30) * Math.exp(-Math.max(0, t - 0.12) * 7) * b.amp; j.hx += b.x * 0.09 * drive; j.hz += b.z * 0.09 * drive; j.hy -= (b.way === 'up' ? -0.02 : b.way === 'down' ? 0.08 : 0.04) * drive; j.fling += 0.4 * body;
      j.lift[b.foot] += b.amp * 0.19 * Math.min(1, t * 45) * (t < 0.07 ? 1 : Math.max(0, 1 - (t - 0.07) / 0.13));
    }
    while (this.all.length && this.all[0].age > LAST) this.all.shift(); return j;
  }
}
