import type { Input, Solid } from './types.ts';
import type { Sim } from './sim.ts';
import { T } from './tuning.ts';
import { clamp, DT, v, yawOf } from './math.ts';

/** He runs on a wall: which one, the way out of it, the way along it (0, 0 when he goes straight up), and for how long he has. */
export interface OnWall { s: Solid; nx: number; nz: number; ax: number; az: number; t: number }
/** What jump does when his feet are off the ground: a run along the wall beside him, a run up the wall ahead, or, in the open, a second leap. */
export class Soar {
  private last: Solid | null = null; /** Where he came off it and which way it faced: the next stone of the same wall is the same wall. */ private left: { x: number; z: number; nx: number; nz: number } | null = null; private s: Sim; private felt = false; private told = false;
  constructor(s: Sim) { this.s = s; }
  reset() { this.last = this.left = null; this.felt = false; }
  /** Feet or hands on something: all of it may be done again. */
  land() { this.last = this.left = null; this.felt = false; }
  /** The place weighs on him (`heavy` in types.ts): he is to feel that it was the air here and not his thumb, and is told so once. The press stays, for the floor. */
  refuse() { if (this.felt) return; this.felt = true; this.s.at('heavy'); if (!this.told) { this.told = true; this.s.tell('The air is heavy here, and will not bear a second leap'); } }
  /** The press is spent if there is something to spend it on. */
  press(dx: number, dz: number, sprint: boolean): boolean {
    const s = this.s, P = s.player, A = P.air; if (P.plunge || P.vel.y < -T.soar.lost) return false;
    // A press the floor will answer in time waits for it.
    if (P.vel.y < 0) { const g = s.world.ground(P.p.x, P.p.z, P.p.y + 0.1); if (g && P.p.y - g.y < 0.05 - P.vel.y * T.buffer * 0.8) return false; }
    if (s.has('walls') && this.wall(dx, dz)) return true; if (!A.leap || !s.has('leap')) return false;
    const w = sprint ? T.sprint : T.walk, h = Math.hypot(P.vel.x, P.vel.z); A.leap = A.hand = false; A.dash = 0; P.assisted = false; P.vel.y = T.soar.leap; if (dx || dz) { const k = Math.max(w, Math.min(h, T.sprint)); P.vel.x = dx * k; P.vel.z = dz * k; P.yaw = yawOf(dx, dz); }
    A.soar = 'leap'; P.t = 0; s.at('soar'); return true;
  }
  private wall(dx: number, dz: number): boolean {
    const s = this.s, P = s.player, h = Math.hypot(P.vel.x, P.vel.z), x = dx || (h > 1 ? P.vel.x / h : 0), z = dz || (h > 1 ? P.vel.z / h : 0); if (!x && !z) return false;
    const l = this.left, same = (f: { nx: number; nz: number }) => !!l && f.nx * l.nx + f.nz * l.nz > 0.5 && Math.hypot(P.p.x - l.x, P.p.z - l.z) < T.soar.again;
    const tall = (f: { s: Solid; top: number; nx: number; nz: number } | null) => !!f && f.s !== this.last && !same(f) && f.top > P.p.y + 1.9 && !s.moverOf(f.s.id);
    const up = s.world.face(P.p, x, z, T.soar.reach); if (up && tall(up) && -(x * up.nx + z * up.nz) > 0.8) return this.take(up, 0, 0);
    if (h < T.walk) return false; for (const k of [1, -1]) { const f = s.world.face(P.p, -z * k, x * k, T.soar.reach); if (!f || !tall(f)) continue; const tx = -f.nz, tz = f.nx, q = Math.sign(x * tx + z * tz) || 1; return this.take(f, tx * q, tz * q); }
    return false;
  }
  private take(f: { s: Solid; nx: number; nz: number; dist: number }, ax: number, az: number): boolean {
    const s = this.s, P = s.player, A = P.air; P.p.x += f.nx * (0.42 - f.dist); P.p.z += f.nz * (0.42 - f.dist); A.wall = { s: f.s, nx: f.nx, nz: f.nz, ax, az, t: 0 }; A.hand = false; A.dash = 0; P.assisted = false; P.yaw = ax || az ? yawOf(ax, az) : yawOf(-f.nx, -f.nz); P.t = 0; this.last = f.s; s.at('grab'); return true;
  }
  /** One tick on the wall. False once he has left it. */
  run(inp: Input, jump: () => boolean): boolean {
    const s = this.s, P = s.player, A = P.air, w = A.wall!, W = T.soar, up = !w.ax && !w.az; w.t += DT;
    if (jump()) { // Off it, away from the wall and on the way he was going, with everything given back.
      const out = up ? W.kick : W.off; this.off(); A.leap = A.ready = true; P.vel = v(w.nx * out + w.ax * W.along * 0.8, W.rise, w.nz * out + w.az * W.along * 0.8); P.yaw = yawOf(P.vel.x, P.vel.z); A.soar = 'kick'; P.t = 0; s.at('soar'); return false;
    }
    // A wall is built of many stones, may bend, and may be a row of pillars: where one ends and the next goes on, so does he, and his run carries him over a gap no wider than a stride.
    let f = s.world.face(P.p, -w.nx, -w.nz, 0.95), over = false, next: Solid = w.s;
    if (!up) for (const d of [0, 0.4, 0.9, W.gap]) { const n = s.world.face({ x: P.p.x + w.ax * d, y: P.p.y, z: P.p.z + w.az * d }, -w.nx, -w.nz, 0.95, w.s); if (!n || n.nx * w.nx + n.nz * w.nz < 0.6 || n.top < P.p.y + 1 || s.moverOf(n.s.id)) continue;
      if (!d && (!f || f.s !== w.s || n.dist < f.dist)) { const q = Math.sign(-w.ax * n.nz + w.az * n.nx) || 1; w.s = n.s; w.nx = n.nx; w.nz = n.nz; w.ax = -n.nz * q; w.az = n.nx * q; P.yaw = yawOf(w.ax, w.az); f = s.world.face(P.p, -w.nx, -w.nz, 0.95); } else if (!d) continue; else { over = !f; if (over || n.dist > 0.1) next = n.s; } break; }
    const into = -(inp.mx * w.nx + inp.mz * w.nz), on = inp.mx * w.ax + inp.mz * w.az;
    if (!f && !over || f && f.top < P.p.y + 1 || w.t > (up ? W.climb : W.time) || (up ? into < 0.2 : on < 0.2) || s.world.blocked(P.p.x + w.ax * 0.5, P.p.y + 0.3, P.p.z + w.az * 0.5, 0.25, 1.4, over ? next : w.s) && s.world.blocked(P.p.x + w.ax * 0.5, P.p.y + 0.3, P.p.z + w.az * 0.5, 0.25, 1.4, next)) { this.off(); P.vel.y = Math.min(P.vel.y, up ? 1.5 : 0.5); return false; }
    // The pull of the earth is taken off again by what holds him there.
    const vy = up ? W.up * (1 - w.t / W.climb * 0.75) : W.lift * (1 - 2 * w.t / W.time); P.vel = v(w.ax * W.along, vy + T.gravity * DT, w.az * W.along); const to = f ? clamp(0.42 - f.dist, -0.1, 0.1) : 0; P.p.x += w.nx * to; P.p.z += w.nz * to; return true;
  }
  private off() { const P = this.s.player, w = P.air.wall; if (w) { this.last = w.s; this.left = { x: P.p.x, z: P.p.z, nx: w.nx, nz: w.nz }; } P.air.wall = null; }
}
export type Soaring = '' | 'leap' | 'kick';
