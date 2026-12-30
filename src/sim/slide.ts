import type { Input } from './types.ts';
import type { Sim } from './sim.ts';
import { T } from './tuning.ts';
import { angDiff, clamp, DT, fwd, v, yawOf } from './math.ts';

/** Down a slope on his back foot. `sp`: metres a second along it; `yaw`: which way; `grade`: metres down for each on, as it is here; `lean`: how hard he steers; `t`: seconds. */
export interface Sled { sp: number; yaw: number; grade: number; lean: number; t: number; cut: string[] }
/** "Supine he gave him to the pendent rock" (23.43-45), as his guide went down it with him on his breast. On any slope steep enough the dodge downhill throws him on to it: he steers, gathers speed as the slope gives it, cuts the legs from whoever stands there, and leaps out of it with all of it.
 *  The slopes of this game are courses of stone, each a small step. He goes down the line that joins them. */
export class Slide {
  private s: Sim;
  constructor(s: Sim) { this.s = s; }
  reset() { this.s.player.air.slide = null; }
  /** How it falls that way from here: metres down for each on, or null where it is no slope but a wall, a brink or a stair of ledges. */
  grade(x: number, y: number, z: number, f: { x: number; z: number }): number | null {
    const S = T.slide, w = this.s.world; let was = y, steps = 0; const n = 4;
    for (let i = 1; i <= n; i++) { const d = S.look * i / n, g = w.ground(x + f.x * d, z + f.z * d, was + T.step, 0.05); if (!g || was - g.y > S.ledge * S.look / n * 2) return null; if (was - g.y > 0.05) steps++; was = g.y; }
    const k = (y - was) / S.look; return steps > 1 || k < S.steep ? k : null;
  }
  /** The dodge has been asked for, that way. */
  begin(dx: number, dz: number): boolean {
    const s = this.s, P = s.player, S = T.slide; if (!s.has('slide') || P.state !== 'ground') return false; const f = dx || dz ? { x: dx, z: dz } : null; if (!f) return false;
    // From the slope itself, or from a stride before its brow.
    let k = this.grade(P.p.x, P.p.y, P.p.z, f); if (k === null || k < S.steep) { const x = P.p.x + f.x * S.brow, z = P.p.z + f.z * S.brow, g = s.world.ground(x, z, P.p.y + T.step, 0.05); k = g && Math.abs(g.y - P.p.y) < 0.5 ? this.grade(x, g.y, z, f) : null; } if (k === null || k < S.steep) return false;
    const on = P.vel.x * f.x + P.vel.z * f.z; s.grasp.drop(); P.act = null; P.pain = null; s.set('air'); P.assisted = P.plunge = false; P.yaw = yawOf(f.x, f.z); P.air.slide = { sp: clamp(on, S.least, S.most), yaw: P.yaw, grade: k, lean: 0, t: 0, cut: [] }; s.at('slide'); return true;
  }
  /** One tick of it. True while it has him. */
  step(inp: Input, dx: number, dz: number, jump: () => boolean): boolean {
    const s = this.s, P = s.player, A = P.air, S = T.slide, O = A.slide; if (!O) return false; O.t += DT;
    const mag = Math.hypot(dx, dz), off = mag > 0.2 ? angDiff(yawOf(dx, dz), O.yaw) : 0, back = Math.abs(off) > 2.2, want = back ? 0 : clamp(off / 0.6, -1, 1);
    O.lean += clamp(want - O.lean, -S.roll * DT, S.roll * DT); O.yaw += O.lean * S.round * DT; P.yaw = O.yaw; P.lean = -O.lean; const f = fwd(O.yaw);
    const k = this.grade(P.p.x, P.p.y, P.p.z, f); O.grade += ((k ?? 0) - O.grade) * Math.min(1, DT * 10); const fall = O.grade / Math.hypot(1, O.grade);
    O.sp = clamp(O.sp + (S.pull * fall - S.drag - (back ? S.brake : 0)) * DT, 0, S.most);
    if (jump()) return this.leap(f, O);
    if (O.sp < S.stop || O.t > 0.3 && (s.buf.dodge > 0 || s.buf.attack > 0 || s.buf.heavy > 0)) { s.buf.dodge = 0; return this.up(f, O); }
    // On along the stone, at the height of the line that joins the courses.
    const from = { ...P.p }; P.p.x += f.x * O.sp * DT; P.p.z += f.z * O.sp * DT; if (s.world.push(P.p, T.radius, S.tall, T.step) && Math.hypot(P.p.x - from.x, P.p.z - from.z) < O.sp * DT * 0.4) return this.up(f, O, 0);
    const y = this.line(f, from.y); if (y === null) { // The slope ends in the air, and he goes on as it threw him.
      P.vel = v(f.x * O.sp, -Math.min(6, O.sp * Math.max(0, O.grade)), f.z * O.sp); this.off(); A.fling = S.flies; return true;
    }
    P.p.y -= O.sp * O.grade * DT; P.p.y += (y - P.p.y) * Math.min(1, DT * S.rides); P.vel = v(f.x * O.sp, (P.p.y - from.y) / DT, f.z * O.sp); this.legs(f, O); return true;
  }
  /** Where the line runs under him: the mean of the stone a little before and behind. */
  private line(f: { x: number; z: number }, y: number): number | null {
    const s = this.s, P = s.player, S = T.slide, on = (d: number) => s.world.ground(P.p.x + f.x * d, P.p.z + f.z * d, y + 0.7 + Math.max(0, -d) * 1.6, 0.05)?.y ?? null, m = on(0); if (m === null || y - m > S.leaves) return null;
let sum = m, n = 1; for (let d = 0.25; d < 1.3; d += 0.25) { const a = on(-d), b = on(d); if (a === null || b === null || Math.abs(a - m) > 0.4 + d * 1.6 || Math.abs(b - m) > 0.4 + d * 1.6) break; sum += a + b; n += 2; } return Math.max(sum / n, m - 0.3);
  }
  /** Whoever stands in his way comes down over him, once. */
  private legs(f: { x: number; z: number }, O: Sled) {
    const s = this.s, P = s.player, S = T.slide; if (O.sp < S.cuts) return;
    for (const e of [...s.fight.live()]) {
      if (O.cut.includes(e.id) || e.state === 'held' || e.state === 'vault' || e.state === 'down' || e.state === 'launch' || Math.abs(e.p.y - P.p.y) > 1.3) continue; const x = e.p.x - P.p.x, z = e.p.z - P.p.z, on = x * f.x + z * f.z; if (on < -0.4 || on > S.reach || Math.abs(x * f.z - z * f.x) > S.wide) continue;
      O.cut.push(e.id); const big = !e.common && e.spawn.kind === 'brute'; s.fight.smite(e, { dmg: S.dmg, poise: big ? S.poise : 70, react: big ? 'stagger' : 'down', push: S.push }, f); s.hitstop = Math.max(s.hitstop, 2); if (big) O.sp *= 0.6;
    }
  }
  private off() { const P = this.s.player; P.air.slide = null; P.lean = 0; }
  private leap(f: { x: number; z: number }, O: Sled) { const s = this.s, P = s.player, S = T.slide; s.drop({ x: f.x * O.sp, y: S.up, z: f.z * O.sp }, false); this.off(); P.air.leap = P.air.ready = true; P.air.fling = S.flies; P.t = 0; s.at('soar'); return true; }
  /** On to his feet, running. */
  private up(f: { x: number; z: number }, O: Sled, k = 1) { const s = this.s, P = s.player, g = s.world.ground(P.p.x, P.p.z, P.p.y + 0.6); this.off(); const sp = Math.min(O.sp, T.sprint) * k; P.vel = v(f.x * sp, 0, f.z * sp); if (g && P.p.y - g.y < 0.8) { P.p.y = g.y; P.on = g.s; s.set('ground'); } s.at('step'); return true; }
}
