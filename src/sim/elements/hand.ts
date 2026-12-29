import type { V3 } from '../types.ts';
import { angDiff, DT, fwd, hdist, v, yawOf } from '../math.ts';
import type { Kind, Matter, Offer } from './matter.ts';

/** What the hand is asked this tick. */
export interface Grip { hand: boolean; light: boolean; heavy: boolean; parry: boolean; /** Where the player looks. */ look: number; /** Throws harder, and cannot keep hold. */ wrath?: boolean }
export const H = { tap: 0.18, reach: 4.2, rate: 1.5, speed: { fire: 19, water: 16, ice: 22, earth: 15, steam: 10 } as Record<Kind, number>, far: 13, help: 0.42, burst: 2, arc: 1.1 } as const;

/** Dante's left hand. Tap it empty and the air moves. Hold it and the element nearest ahead streams in; let go and it flies. Struck off the blade it rides the blow, and a heavy blow splits it in three. A parry sets it down in front of him. */
export class Hand {
  /** Where it is drawing from now. */ from: Offer | null = null; private down = false; private t = 0; private kept = 0; private spent = false;
  private m: Matter; private by: string;
  constructor(m: Matter, by = 'hero') { this.m = m; this.by = by; }
  step(g: Grip, p: V3, yaw: number, foes: readonly { p: V3 }[]) {
    const M = this.m, held = M.held(this.by), press = g.hand && !this.down, up = !g.hand && this.down; this.down = g.hand; this.from = null; if (press) { this.t = 0; this.spent = false; } if (g.hand) this.t += DT; this.kept = held ? this.kept + DT : 0;
    if (held && g.parry) { const f = fwd(yaw); M.set(this.by, v(p.x + f.x * 1.5, p.y, p.z + f.z * 1.5)); this.spent = true; return; }
    if (held && g.heavy) { M.split(this.by, 3, H.arc, this.toward(p, g.look, foes).yaw, H.speed[held.kind] * (g.wrath ? 1.3 : 1)); this.spent = true; return; }
    if (held && (g.light || up)) { const to = this.toward(p, g.look, foes).p; M.throwIt(this.by, M.aim(held.kind, held.p, to, H.speed[held.kind] * (g.wrath ? 1.3 : 1))); this.spent = true; return; }
    if (held && g.wrath && this.kept > H.burst) { M.split(this.by, 5, 5, yaw, 4, 3); this.spent = true; return; }
    if (up && !this.spent && this.t < H.tap) { M.gust(p, g.look, 1, this.by); return; }
    if (g.hand && !this.spent && (this.t >= H.tap || held)) this.from = M.draw(this.by, p, g.look, H.reach, H.rate);
    M.carry(this.by, p, yaw);
  }
  /** The foe nearest the middle of the view, or a spot on the ground ahead. */
  private toward(p: V3, look: number, foes: readonly { p: V3 }[]) {
    let best: V3 | null = null, k: number = H.help; for (const e of foes) { const d = hdist(e.p, p); if (d > 22) continue; const a = Math.abs(angDiff(yawOf(e.p.x - p.x, e.p.z - p.z), look)) + d * 0.006; if (a < k) { k = a; best = e.p; } }
    const f = fwd(look); return best ? { p: v(best.x, best.y + 1, best.z), yaw: yawOf(best.x - p.x, best.z - p.z) } : { p: v(p.x + f.x * H.far, p.y, p.z + f.z * H.far), yaw: look };
  }
}
