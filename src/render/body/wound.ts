/** What a blow does to the whole of a body, on top of whatever it was doing. Each wound is its own answer and they add up, so a second blow deepens the first instead of starting it again. */
import type { React, Way } from '../../sim/combat/moves.ts';

/** `x`, `z`: which way it is driven, in the body's own frame. `way`: how the blade went, seen by whoever held it. */
export interface Blow { x: number; z: number; way: Way; amp: number; /** The foot that leaves the ground: 0 left, 1 right. */ foot: 0 | 1; age: number; /** He gives way to the steel as a body does, and not as a sprung thing. */ gives?: boolean; /** His blade was beaten aside and nothing went into him: he is thrown open. */ open?: boolean }
/** Radians and metres to add. `bend`, `twist`, `roll` for the trunk, `nod`, `turn`, `tilt` for the head; `hx`, `hy`, `hz` move the hips; `lift` raises each foot; `fling` throws the arms out. */
export interface Jar { bend: number; twist: number; roll: number; nod: number; turn: number; tilt: number; hx: number; hy: number; hz: number; lift: [number, number]; fling: number }
const AMP: Record<React, number> = { turned: 0.35, flinch: 0.75, stagger: 1.15, launch: 1.2, down: 1.35, broken: 1.35 };
export const ampOf = (r: React, soft: boolean) => AMP[r] * (soft ? 1.15 : 1);
/** All but there in the first frame, whole in the second, and then a sprung thing coming to rest. */
export const answer = (t: number, freq: number, damp: number) => t <= 0 ? 0 : t < 1 / 30 ? Math.min(1, 0.72 + (t - 1 / 60) * 16.8) * Math.min(1, t * 60) : Math.exp(-(t - 1 / 30) * damp) * Math.cos((t - 1 / 30) * freq);
/** How much of a man's weight a foot can take that is so far off the ground, in lengths of his leg: all of it when it stands, none from a hand's breadth up. */
export const stepsOn = (high: number) => { const u = Math.max(0, Math.min(1, (0.1 - high) / 0.05)); return u * u * (3 - 2 * u); };
const LAST = 0.75, HELD = 1 / 30;
/** How a body gives way: it goes with the blade for as long as that is in him, hangs there, and only then gathers itself. `rise`: seconds to the deepest of it; the head comes `lag` later. */
export const GIVE = { rise: 0.15, lag: 0.05, hang: 0.12, back: 4.2, last: 1.25 };
export const yielding = (t: number, rise = GIVE.rise) => { if (t <= 0) return 0; if (t < rise) { const u = t / rise; return u * u * (3 - 2 * u) * 0.75 + (1 - (1 - u) * (1 - u)) * 0.25; } const d = Math.max(0, t - rise - GIVE.hang) * GIVE.back; return (1 + d) * Math.exp(-d) * (1 - 0.1 * Math.min(1, (t - rise) / GIVE.hang)); };
export class Wounds {
  private all: Blow[] = []; private odd = false; readonly jar: Jar = { bend: 0, twist: 0, roll: 0, nod: 0, turn: 0, tilt: 0, hx: 0, hy: 0, hz: 0, lift: [0, 0], fling: 0 };
  /** `x`, `z` need not be of length one. */
  take(x: number, z: number, way: Way, amp: number, gives = false, open = false) { const l = Math.hypot(x, z) || 1; this.odd = !this.odd; x /= l; z /= l; this.all.push({ x, z, way, amp, foot: Math.abs(x) > 0.5 ? x > 0 ? 0 : 1 : way === 'left' ? 1 : way === 'right' ? 0 : this.odd ? 1 : 0, age: 0, gives, open }); if (this.all.length > 4) this.all.shift(); }
  clear() { this.all.length = 0; }
  /** `held`: the game holds the body at contact; the answer comes and then waits with it. One who gives way does so only when he is let go, so that he and the blade that stuck in him move off together. Null when nothing is left of any wound. */
  step(live: number, held: boolean): Jar | null {
    const j = this.jar; j.bend = j.twist = j.roll = j.nod = j.turn = j.tilt = j.hx = j.hy = j.hz = j.fling = j.lift[0] = j.lift[1] = 0; if (!this.all.length) return null;
    for (const b of this.all) {
      b.age = held ? Math.max(b.age, Math.min(b.gives ? 0 : HELD, b.age + live)) : b.age + live; if (b.gives) { this.give(b, j); continue; } const t = b.age, body = answer(t, 11, 8) * b.amp, head = answer(t, 17, 7) * b.amp, spin = (b.way === 'left' ? -1 : b.way === 'right' ? 1 : b.way === 'round' ? 0.6 : 0.25) * b.amp;
      j.bend += b.z * 0.42 * body; j.roll -= b.x * 0.46 * body; j.twist += spin * 0.6 * answer(t, 9, 7); j.nod += b.z * 0.62 * head + (b.way === 'down' ? -0.5 : b.way === 'up' ? 0.4 : 0) * head; j.tilt -= b.x * 0.55 * head; j.turn += spin * 0.7 * answer(t, 15, 7);
      const drive = Math.min(1, t * 30) * Math.exp(-Math.max(0, t - 0.12) * 7) * b.amp; j.hx += b.x * 0.09 * drive; j.hz += b.z * 0.09 * drive; j.hy -= (b.way === 'up' ? -0.02 : b.way === 'down' ? 0.08 : 0.04) * drive; j.fling += 0.4 * body;
      j.lift[b.foot] += b.amp * 0.19 * Math.min(1, t * 45) * (t < 0.07 ? 1 : Math.max(0, 1 - (t - 0.07) / 0.13));
    }
    while (this.all.length && this.all[0].age > (this.all[0].gives ? GIVE.last : LAST)) this.all.shift(); return j;
  }
  /** He folds over the place where it went in: the hips go with the blow, the chest and the head stay behind and come down over them. Struck from behind he is bowed the other way. */
  private give(b: Blow, j: Jar) {
    const t = b.age, k = yielding(t) * b.amp, h = yielding(t - GIVE.lag, GIVE.rise + 0.03) * b.amp;
    // Beaten aside: the arms go with the steel, the breast is laid bare, and he is carried back over his heels.
    if (b.open) { const s = b.way === 'left' ? -1 : b.way === 'right' ? 1 : 0.4; j.bend -= 0.26 * k; j.twist += s * 0.42 * k; j.roll += s * 0.12 * k; j.nod -= 0.2 * h; j.turn -= s * 0.2 * h; j.hx += s * 0.03 * k; j.hz += b.z * 0.13 * k; j.hy -= 0.035 * k; j.fling += 0.75 * k; return; }
    const side = b.way === 'left' ? -1 : b.way === 'right' ? 1 : 0, face = b.z <= 0 ? 1 : -1, s = side * face, up = b.way === 'up', down = b.way === 'down', far = Math.abs(b.z);
    // The trunk: over the cut, round with it, and down on the side it came from.
    j.bend += (up ? -0.34 : face * (0.26 + 0.2 * far) * (down ? 1.15 : 1)) * k; j.twist += s * 0.55 * k; j.roll += (s * 0.3 - b.x * 0.22) * k;
    j.nod += (up ? -0.55 : down ? 0.6 : face * 0.42) * h; j.turn += s * 0.35 * h; j.tilt += (s * 0.32 - b.x * 0.2) * h;
    // The hips: driven back and down, off the feet they stood over.
    j.hx += (b.x * 0.1 + s * 0.06) * k; j.hz += b.z * 0.2 * k; j.hy -= (up ? -0.01 : down ? 0.13 : 0.075) * k; j.fling += (up ? 0.6 : 0.3) * k;
    const step = Math.max(0, Math.min(1, (t - 0.05) / 0.26)); j.lift[b.foot] += 0.13 * b.amp * Math.sin(Math.PI * step);
  }
}
