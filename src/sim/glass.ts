import type { Input } from './types.ts';
import type { Sim } from './sim.ts';
import { T } from './tuning.ts';
import { angDiff, clamp, DT, fwd, v, yawOf } from './math.ts';

/** On the blades of his feet. `sp`: metres a second; `yaw`: which way he goes; `lean`: how hard he carves; `stride`: metres since he began, for his legs; `brake`: 0 to 1, the sword in the ice. */
export interface Skate { sp: number; yaw: number; lean: number; stride: number; brake: number }
/** Beneath it. `t`: seconds; `from`: where he went in; `y`: the ice over him. */
export interface Under { t: number; yaw: number; y: number; far: number }
/** "The semblance had of glass, and not of water" (32.24). On the frozen lake a sprint becomes a glide: faster than he can run, round in long curves, and stopped only by the sword. The dodge takes him through the ice, and he comes up out of it elsewhere, under whoever stands there. */
export class Glass {
  private s: Sim;
  constructor(s: Sim) { this.s = s; }
  reset() { this.s.player.skate = null; this.s.player.air.under = null; this.late = null; }
  /** Is it ice he stands on, or would stand on there? */
  private ice(x: number, z: number, y: number) { const s = this.s, g = s.world.ground(x, z, y + 0.4, 0.05); return !!g && g.y > y - 0.4 && (g.s.skin === 'ice' || s.surfaceAt({ x, y: g.y, z })?.kind === 'ice'); }
  /** Is there open ice before him, level and with nothing standing on it, for so many metres? */
  private open(yaw: number, far: number) { const s = this.s, p = s.player.p, f = fwd(yaw); for (let m = 1; m < far + 1; m++) { const d = Math.min(m, far); if (!this.ice(p.x + f.x * d, p.z + f.z * d, p.y)) return false; } return s.world.ray({ x: p.x, y: p.y + 0.9, z: p.z }, { x: p.x + f.x * far, y: p.y + 0.9, z: p.z + f.z * far }) >= 1; }
  /** The glide he has just run out of ice for: for a moment it can still be leapt out of. */ private late: { sp: number; yaw: number; t: number } | null = null;
  /** One tick on his feet. True while he skates: his speed and the way he faces are set here. */
  step(inp: Input, dx: number, dz: number, slow: number): boolean {
    const s = this.s, P = s.player, G = T.glass; let K = P.skate; if (this.late && (this.late.t -= DT) <= 0) this.late = null; const on = P.state === 'ground' && s.has('glass') && slow > T.glass.numb && this.ice(P.p.x, P.p.z, P.p.y), mag = Math.hypot(dx, dz);
    if (!K) { if (!on || !inp.sprint || mag < 0.5) return false; const h = Math.hypot(P.vel.x, P.vel.z); if (h < G.from || !this.open(yawOf(P.vel.x, P.vel.z), G.room)) return false; K = P.skate = { sp: h, yaw: yawOf(P.vel.x, P.vel.z), lean: 0, stride: 0, brake: 0 }; s.at('skate'); }
    if (!on) { P.skate = null; return false; }
    // Where the ice ends he is on his feet again, with a runner's hold on it, before he is over the edge or in the wall.
    if (!this.open(K.yaw, 0.8 + K.sp * G.sees)) { this.late = { sp: K.sp, yaw: K.yaw, t: 0.45 }; P.skate = null; P.lean = 0; return false; }
    const push = inp.sprint && mag > 0.3, off = mag > 0.3 ? angDiff(yawOf(dx, dz), K.yaw) : 0, back = mag > 0.3 && Math.abs(off) > 2, stops = !push || back;
    K.brake = clamp(K.brake + (stops ? 5 : -7) * DT, 0, 1); K.lean += clamp(clamp(off / 0.7, -1, 1) * (back ? 0 : 1) - K.lean, -G.roll * DT, G.roll * DT);
    // The faster he goes the wider he comes round.
    K.yaw += K.lean * G.round * (1 - 0.45 * clamp((K.sp - 6) / (G.fast - 6), 0, 1)) * DT; K.sp = clamp(K.sp + (stops ? -G.stop * K.brake : G.gain * (1 - (K.sp / (G.fast * slow ** 0.5)) ** 3) - Math.abs(K.lean) * G.lost) * DT, 0, G.fast); K.stride += K.sp * DT;
    if (K.sp < 2.5 && stops) { P.skate = null; return false; }
    const f = fwd(K.yaw); P.vel.x = f.x * K.sp; P.vel.z = f.z * K.sp; P.yaw = K.yaw; P.lean = -K.lean; return true;
  }
  /** Out of the glide by a leap, with all of it. */
  leap(): boolean { const s = this.s, P = s.player, K = P.skate ?? this.late, G = T.glass; if (!K || s.weighed(P.p)) return false; const f = fwd(K.yaw); P.skate = this.late = null; P.lean = 0; s.drop({ x: f.x * K.sp, y: G.up, z: f.z * K.sp }, false); P.air.fling = G.flies; s.at('soar'); return true; }
  /** The dodge, gliding: through the ice. */
  dive(): boolean {
    const s = this.s, P = s.player, K = P.skate, G = T.glass; if (!K || K.sp < G.dives) return false; const f = fwd(K.yaw); for (const m of [2, 4, 6]) if (!this.ice(P.p.x + f.x * m, P.p.z + f.z * m, P.p.y)) return false;
    const yaw = K.yaw, y = P.p.y; s.grasp.drop(); P.act = null; P.skate = null; s.set('air'); P.assisted = P.plunge = false; P.vel = v(f.x * G.under, 0, f.z * G.under); P.air.under = { t: 0, yaw, y, far: 0 }; s.at('sunder'); return true;
  }
  /** One tick beneath it. Up when he asks, when he has no more breath for it, or when there is no more ice over him. */
  below(dx: number, dz: number, up: () => boolean): boolean {
    const s = this.s, P = s.player, U = P.air.under, G = T.glass; if (!U) return false; U.t += DT; if (Math.hypot(dx, dz) > 0.2) U.yaw += clamp(angDiff(yawOf(dx, dz), U.yaw), -G.turns * DT, G.turns * DT);
    const f = fwd(U.yaw), x = P.p.x + f.x * G.under * DT, z = P.p.z + f.z * G.under * DT, asked = U.t > 0.25 && up(), free = this.ice(x + f.x * 0.5, z + f.z * 0.5, U.y);
    if (free) { P.p.x = x; P.p.z = z; s.world.push(P.p, T.radius, T.height, T.step); U.far += G.under * DT; } P.p.y = U.y; P.yaw = U.yaw; P.vel = v(f.x * G.under, 0, f.z * G.under);
    if (asked || !free || U.far >= G.far) this.burst(f, U, free ? 5 : 0); return true;
  }
  private burst(f: { x: number; z: number }, U: Under, on: number) {
    const s = this.s, P = s.player, G = T.glass; P.p.y = U.y + 0.05; s.drop({ x: f.x * on, y: Math.sqrt(2 * T.gravity * (s.weighed(P.p) ? G.low : G.high)), z: f.z * on }, false); P.air.under = null; P.air.ready = P.air.leap = true; P.air.soar = 'kick'; s.at('upburst');
    for (const e of [...s.fight.live()]) { const x = e.p.x - P.p.x, z = e.p.z - P.p.z, d = Math.hypot(x, z); if (d > G.r || Math.abs(e.p.y - U.y) > 1.6 || e.state === 'held' || e.state === 'vault') continue; const big = !e.common && e.spawn.kind === 'brute'; s.fight.smite(e, { dmg: G.dmg, poise: big ? 60 : 90, react: big ? 'stagger' : 'launch', push: 1.6 }, d > 0.1 ? { x: x / d, z: z / d } : f); s.hitstop = Math.max(s.hitstop, 4); }
  }
}
