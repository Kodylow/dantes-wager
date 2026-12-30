import type { Input } from './types.ts';
import type { Sim } from './sim.ts';
import { T } from './tuning.ts';
import { angDiff, clamp, DT, fwd, v, yawOf } from './math.ts';

const approach = (a: number, b: number, d: number) => a < b ? Math.min(b, a + d) : Math.max(b, a - d);
/** The cloak spread. `sp`: metres a second along the way he faces; `lean`: -1 to 1, how hard he banks; `t`: seconds open. */
export interface Spread { sp: number; lean: number; t: number }
/** Geryon's way down (17.115-117): "Wheels and descends". Falling, he holds the jump and the cloak bears him: far out for a little down, slowly round when he leans, up where the wind goes up. Let go, and he only falls again.
 *  Height is all he has to spend. Leaning on makes him fast and steep, leaning back slow and flat; the speed of a dive carries him level for a while when he comes out of it. */
export class Wheel {
  private s: Sim; private fell = 0; private shut = 0; private down = 0;
  constructor(s: Sim) { this.s = s; }
  reset() { this.fell = this.shut = this.down = 0; }
  private floor() { const P = this.s.player, g = this.s.world.ground(P.p.x, P.p.z, P.p.y + 0.3); return g ? P.p.y - g.y : Infinity; }
  /** One tick in the air. `held`: jump is down. True while it bears him. */
  step(inp: Input, dx: number, dz: number, held: boolean): boolean {
    const s = this.s, P = s.player, A = P.air, W = T.wheel; this.shut = Math.max(0, this.shut - DT); this.down = held ? this.down + DT : 0; let O = A.wheel;
    if (!O) {
      // Only in a true fall and on a key that is held: no jump on level ground and no tapping ever turns into this.
      this.fell = P.vel.y < 0 ? this.fell - P.vel.y * DT : 0; const lifted = s.windAt(P.p).y > 0;
      if (this.down < W.press || this.shut > 0 || A.wall || A.swing || A.stoop !== null || A.dash > 0 || P.plunge || P.assisted || P.act || P.sky || !(this.fell > W.after || lifted && P.vel.y < 0.5) || !s.has('wheel') || this.floor() < (lifted ? 1 : W.room)) return false;
      const h = Math.hypot(P.vel.x, P.vel.z); O = A.wheel = { sp: clamp(h + Math.max(0, -P.vel.y - 4) * W.turn, W.least, W.most), lean: 0, t: 0 }; A.hand = false; A.extra = 0; A.fling = 0; if (h > 1.5) P.yaw = yawOf(P.vel.x, P.vel.z); s.at('spread');
    }
    O.t += DT; const low = this.floor(), blow = s.buf.attack > 0 || s.buf.heavy > 0;
    if (!held || blow || low < 0.6 || P.act || A.ready && s.buf.dodge > 0) return this.close(blow);
    const f = fwd(P.yaw), mag = Math.hypot(dx, dz), on = dx * f.x + dz * f.z, off = mag > 0.2 ? angDiff(yawOf(dx, dz), P.yaw) : 0;
    // Hard back is a brake and no turn; anything else brings him round.
    const back = on < -0.75 * mag && mag > 0.2, want = back ? 0 : clamp(off / 0.7, -1, 1); O.lean += clamp(want - O.lean, -W.roll * DT, W.roll * DT); P.yaw += O.lean * W.round * DT; P.lean = -O.lean;
    const steep = inp.sprint && mag > 0.2 && !back, goal = steep ? W.fast : back ? W.slow : W.cruise, over = O.sp - goal; O.sp = approach(O.sp, goal, (over > 0 ? W.drag : W.gain) * DT);
    // What he has over the pace of the glide holds him up.
    const w = s.windAt(P.p), sink = (steep ? W.dive : back ? W.flat : W.sink) + Math.abs(O.lean) * W.lost - (steep ? 0 : clamp(over, 0, 6) * W.hold), up = w.y > 0 ? Math.min(W.lift, w.y * W.wind) : 0;
    const vy = clamp(P.vel.y + clamp(up - sink - P.vel.y, -W.gives * DT, W.catches * DT), -40, W.lift), g = fwd(P.yaw); P.vel = v(g.x * O.sp + w.x * W.wind * 0.3, vy + T.gravity * s.gravity * DT, g.z * O.sp + w.z * W.wind * 0.3);
    if (s.catchWall(g.x, g.z)) { this.close(false); s.catchWall(g.x, g.z, true); return true; }
    return true;
  }
  /** Shut. For a blow he keeps his flight a moment, and `Flight.fall` finds whom he comes down on. */
  private close(blow: boolean) { const P = this.s.player; P.air.wheel = null; P.lean = 0; this.fell = 0; this.shut = T.wheel.again; if (blow) P.air.fling = 0.25; this.s.at('furl'); return false; }
}
