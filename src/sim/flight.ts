import type { Input, Solid, V3 } from './types.ts';
import type { Enemy, Sim } from './sim.ts';
import { T } from './tuning.ts';
import { DT, clamp, hdist, v, yawOf } from './math.ts';

/** A river of air along a smooth curve through `path`. Whoever is in it is carried, and may lean across it. */
export interface Stream {
  id: string; path: V3[];
  /** Metres from the middle to the edge. Default 3. */
  radius?: number;
  /** Metres per second. Default 11. */
  speed?: number;
  off?: boolean;
  /** At the end, dive safely down to here. Without it the rider is thrown into the air as they fly. */
  land?: V3;
  /** The end joins the start. */
  loop?: boolean;
}
interface Spot { s: number; d: number }
/** Middle of the body above the feet. */
const MID = 0.9;

/** The curve of one stream, measured in metres. */
export class Air {
  readonly st: Stream; readonly length: number; readonly radius: number; readonly speed: number;
  private pts: V3[] = []; private at0: number[] = []; private lo = v(Infinity, Infinity, Infinity); private hi = v(-Infinity, -Infinity, -Infinity);
  constructor(st: Stream) {
    this.st = st; this.radius = st.radius ?? T.fly.radius; this.speed = st.speed ?? T.fly.speed;
    const p = st.path, n = p.length, last = st.loop ? n : n - 1, get = (i: number) => st.loop ? p[(i + n) % n] : p[clamp(i, 0, n - 1)];
    for (let i = 0; i < last; i++) {
      const a = get(i - 1), b = get(i), c = get(i + 1), d = get(i + 2), steps = Math.max(2, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z) / 0.75));
      for (let k = i ? 1 : 0; k <= steps; k++) { const u = k / steps, f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u); this.pts.push(v(f(a.x, b.x, c.x, d.x), f(a.y, b.y, c.y, d.y), f(a.z, b.z, c.z, d.z))); }
    }
    let l = 0; this.pts.forEach((q, i) => { if (i) { const o = this.pts[i - 1]; l += Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z); } this.at0.push(l); for (const k of ['x', 'y', 'z'] as const) { this.lo[k] = Math.min(this.lo[k], q[k]); this.hi[k] = Math.max(this.hi[k], q[k]); } });
    this.length = l;
  }
  private seg(s: number) { let a = 0, b = this.pts.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (this.at0[m] <= s) a = m; else b = m - 1; } return a; }
  wrap(s: number) { return this.st.loop ? ((s % this.length) + this.length) % this.length : clamp(s, 0, this.length); }
  point(s: number): V3 { s = this.wrap(s); const i = this.seg(s), a = this.pts[i], b = this.pts[i + 1], u = (s - this.at0[i]) / (this.at0[i + 1] - this.at0[i] || 1); return v(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u); }
  /** Directions there: `t` along, `r` to the right and level, `u` up across. */
  frame(s: number, yaw = 0) {
    const a = this.point(this.st.loop ? s - 0.6 : Math.max(0, s - 0.6)), b = this.point(this.st.loop ? s + 0.6 : Math.min(this.length, s + 0.6)), l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1, t = v((b.x - a.x) / l, (b.y - a.y) / l, (b.z - a.z) / l), h = Math.hypot(t.x, t.z);
    // Straight up or down, "right" is taken from the way the body faces.
    const r = h > 0.05 ? v(-t.z / h, 0, t.x / h) : v(Math.cos(yaw), 0, -Math.sin(yaw)); return { t, r, u: v(r.y * t.z - r.z * t.y, r.z * t.x - r.x * t.z, r.x * t.y - r.y * t.x) };
  }
  /** Nearest place on the curve, looking no further than `far` metres off, between `from` and `to` along it. */
  near(p: V3, far = Infinity, from = 0, to = this.length): Spot | null {
    if (p.x < this.lo.x - far || p.x > this.hi.x + far || p.y < this.lo.y - far || p.y > this.hi.y + far || p.z < this.lo.z - far || p.z > this.hi.z + far) return null;
    let best: Spot | null = null;
    for (let i = this.seg(from), n = this.pts.length - 1; i < n && this.at0[i] <= to; i++) {
      const a = this.pts[i], b = this.pts[i + 1], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, u = clamp(((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / (x * x + y * y + z * z || 1), 0, 1), d = Math.hypot(a.x + x * u - p.x, a.y + y * u - p.y, a.z + z * u - p.z);
      if (d <= far && (!best || d < best.d)) best = { s: this.at0[i] + (this.at0[i + 1] - this.at0[i]) * u, d };
    }
    return best;
  }
}

/** Riding the wind. Owns the state `fly`; the rest of the game goes on as ever. */
export class Flight {
  readonly airs: Air[]; air: Air | null = null; s = 0;
  /** Offset from the middle, to the right and up, and its speed; speed along. */
  side = 0; up = 0; vSide = 0; vUp = 0; along = 0;
  private sim: Sim; private left = ''; private rest = 0; private slack = 0; private burst = 0; private again = 0; /** How long the rider has leaned on the edge. */ private shove = 0; private calm = 0.3; private bx = 0; private by = 0;
  constructor(sim: Sim, streams: Stream[]) { this.sim = sim; this.airs = streams.map(s => new Air(s)); }
  reset() { this.air = null; this.left = ''; this.calm = 0.3; this.shove = this.rest = this.slack = this.burst = this.again = 0; }
  /** Untouchable for a moment, as in any dodge. */
  get safe() { return this.burst > 0; }
  hash() { return this.air ? [this.s, this.side, this.up, this.along] : []; }
  private mid(): V3 { const p = this.sim.player.p; return v(p.x, p.y + MID, p.z); }
  private live(a: Air) { return this.sim.isOn(a.st.id) && !(this.rest > 0 && a.st.id === this.left); }
  /** The stream nearest to `p` within its own edge and `extra` metres more. */
  reach(p: V3, extra = 0): { air: Air; spot: Spot } | null {
    let best: { air: Air; spot: Spot } | null = null;
    for (const air of this.airs) if (this.live(air)) { const spot = air.near(p, air.radius + extra); if (spot && (!best || spot.d < best.spot.d) && (air.st.loop || spot.s < air.length - 1)) best = { air, spot }; }
    return best;
  }
  /** Take hold of whatever stream the body is in. From the ground it takes a press, and reaches a little further. */
  enter(pressed: boolean): boolean {
    if (pressed) this.calm = 0;
    if (!this.airs.length || !pressed && this.calm > 0) return false; // nobody wakes at a checkpoint already flying
    const got = this.reach(this.mid(), pressed ? T.fly.reach : 0); if (!got) return false;
    this.board(got.air, got.spot); this.again = 0; this.sim.soar(); return true;
  }
  private board(air: Air, spot: Spot) {
    const P = this.sim.player, F = air.frame(spot.s, P.yaw), c = air.point(spot.s), m = this.mid(), dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z, off = v(m.x - c.x, m.y - c.y, m.z - c.z);
    this.air = air; this.s = spot.s; this.side = dot(off, F.r); this.up = dot(off, F.u); this.along = dot(P.vel, F.t); this.vSide = clamp(dot(P.vel, F.r) * T.fly.carry, -T.fly.lean, T.fly.lean); this.vUp = clamp(dot(P.vel, F.u) * T.fly.carry, -T.fly.lean, T.fly.lean);
    this.slack = Math.max(0, Math.hypot(this.side, this.up) - air.radius) + 0.05; P.stream = air.st.id;
  }
  private leave(vel: V3, aimed = false) { const P = this.sim.player; this.left = this.air!.st.id; this.rest = T.fly.rest; this.air = null; this.burst = 0; this.sim.drop(vel, aimed); P.stream = null; P.lean = 0; }
  idle() { this.rest -= DT; this.calm -= DT; }

  step(inp: Input, dx: number, dz: number, press: (b: 'jump' | 'dodge') => boolean) {
    const sim = this.sim, P = sim.player, F = T.fly; let air = this.air!; this.rest -= DT; this.again -= DT; this.burst -= DT;
    if (!sim.isOn(air.st.id)) return this.leave({ ...P.vel });
    // Where streams overlap, the body belongs to the nearer one: leaning into a branch takes it.
    const m = this.mid(), here = Math.hypot(this.side, this.up);
    for (const o of this.airs) if (o !== air && this.live(o)) { const q = o.near(m, Math.min(o.radius, here - F.sticky)); if (q && (o.st.loop || q.s < o.length - 1)) { this.left = air.st.id; this.rest = F.rest; this.board(o, q); air = o; break; } }
    let f = air.frame(this.s, P.yaw); const h = Math.hypot(f.t.x, f.t.z), hx = h > 0.05 ? f.t.x / h : -Math.sin(P.yaw), hz = h > 0.05 ? f.t.z / h : -Math.cos(P.yaw), ix = dx * f.r.x + dz * f.r.z, iy = dx * hx + dz * hz;
    if (this.sim.has('storm') && (this.sim.buf.attack > 0 || this.sim.buf.heavy > 0)) { const e = this.prey(dx || hx, dz || hz); if (e) return this.stoop(e); }
    if (press('jump')) return this.out(dx || hx, dz || hz);
    if (this.again <= 0 && press('dodge')) { const l = Math.hypot(ix, iy); this.bx = l ? ix / l : 1; this.by = l ? iy / l : 0; this.burst = F.burst.secs; this.again = F.burst.every; sim.mark('dodge'); }
    const lean = F.lean * (inp.sprint && this.sim.has('storm') ? F.tuck.lean : 1), ease = (want: number, now: number, acc: number = F.accel) => now < want ? Math.min(want, now + acc * DT) : Math.max(want, now - acc * DT);
    if (this.burst > 0) { this.vSide = this.bx * F.burst.speed; this.vUp = this.by * F.burst.speed; }
    else {
      this.vSide = ease(ix ? ix * lean : clamp(-this.side * 3, -F.settle, F.settle), clamp(this.vSide, -F.lean, F.lean)); this.vUp = ease(iy ? iy * lean : clamp(-this.up * 3, -F.settle, F.settle), clamp(this.vUp, -F.lean, F.lean));
    }
    this.tucked = inp.sprint && this.burst <= 0 && this.sim.has('storm'); this.along = ease(air.speed * (this.tucked ? F.tuck.more : 1), this.along, this.tucked ? F.tuck.gain : F.gain); this.s += this.along * DT; this.side += this.vSide * DT; this.up += this.vUp * DT;
    // Drawn in from outside the edge by a press: the stream closes round the body.
    if (this.slack > 0) { this.slack -= 5 * DT; const l = Math.hypot(this.side, this.up), max = air.radius + Math.max(0, this.slack); if (l > max) { this.side *= max / l; this.up *= max / l; } }
    // The edge holds. Only leaning on it, sideways and on purpose, goes through; no dodge, climb or dip ever does.
    else { const l = Math.hypot(this.side, this.up), max = air.radius - 0.2, out = ix * this.side > 0.3 && Math.abs(this.side) > max * 0.7 && this.burst <= 0; this.shove = l >= max && out ? this.shove + DT : 0;
      if (l > max && this.shove < F.shove) { const nx = this.side / l, ny = this.up / l, v = this.vSide * nx + this.vUp * ny; this.side = nx * max; this.up = ny * max; if (v > 0) { this.vSide -= nx * v; this.vUp -= ny * v; } } }
    if (!air.st.loop && this.s >= air.length) { if (air.st.land) { const to = air.st.land; this.leave(v()); sim.dive(to); return; } return this.fling(); }
    this.s = air.wrap(this.s); f = air.frame(this.s, P.yaw); const c = air.point(this.s), was = { ...P.p }, q = v(c.x + f.r.x * this.side + f.u.x * this.up, c.y + f.r.y * this.side + f.u.y * this.up - MID, c.z + f.r.z * this.side + f.u.z * this.up);
    const vel = v((q.x - was.x) / DT, (q.y - was.y) / DT, (q.z - was.z) / DT), sp = Math.hypot(vel.x, vel.y, vel.z) || 1; P.p = q; P.vel = vel; if (Math.hypot(vel.x, vel.z) > 1) P.yaw = yawOf(f.t.x || vel.x, f.t.z || vel.z);
    P.lean = clamp(this.vSide / F.lean, -1, 1);
    // Stone in the way.
    const hit = sim.world.push(q, T.radius, T.height, 0.1), n = v(q.x - was.x - vel.x * DT, 0, q.z - was.z - vel.z * DT); let l = Math.hypot(n.x, n.z);
    const floor = sim.world.ground(q.x, q.z, Math.max(was.y, q.y) + 0.3), roof = sim.world.ceiling(q.x, q.z, was.y + 1.1) - T.height;
    if (floor && q.y < floor.y) { n.y = floor.y - q.y; q.y = floor.y; l = Math.hypot(l, n.y); } else if (q.y > roof && roof > was.y - 0.5) { n.y = roof - q.y; q.y = roof; l = Math.hypot(l, n.y); }
    if ((hit || n.y) && l > 1e-6) {
      const on = -(n.x * vel.x + n.y * vel.y + n.z * vel.z) / (l * sp);
      if (on > F.head) { if (sim.catchWall(vel.x / sp, vel.z / sp)) { this.leave(v()); sim.catchWall(vel.x / sp, vel.z / sp, true); return; } const k = sp / 3 / l; this.leave(v(n.x * k, 2, n.z * k)); sim.hurt(F.crash, null, 'crush'); if ((P.state as string) !== 'dead') sim.mark('knock'); return; }
      const d = v(q.x - c.x, q.y + MID - c.y, q.z - c.z); this.side = d.x * f.r.x + d.y * f.r.y + d.z * f.r.z; this.up = d.x * f.u.x + d.y * f.u.y + d.z * f.u.z;
    }
    if (Math.hypot(this.side, this.up) > air.radius + Math.max(0, this.slack)) this.leave({ ...P.vel });
  }
  /** Where a leap that way would come down: a ledge first, or else another stream. */
  aim(dx: number, dz: number): { to: V3; ledge: Solid | null } | null {
    const F = T.fly.leap, l = this.sim.landing(dx, dz, { min: 1.5, max: F.far, up: F.up, down: F.down, cone: F.cone, ideal: 6, time: dy => this.secs(6, dy) }); if (l) return { to: l.to, ledge: l.on };
    const m = this.mid(); let best: V3 | null = null, bs = Infinity;
    for (const o of this.airs) if (o !== this.air && this.live(o)) for (let s = 0; s <= o.length; s += 1.5) { const c = o.point(s), ex = c.x - m.x, ez = c.z - m.z, d = Math.hypot(ex, ez), dy = c.y - m.y; if (d > F.far || d < 1 || dy > F.up || dy < -F.down) continue; const a = Math.acos(clamp((ex * dx + ez * dz) / d, -1, 1)); if (a > F.cone) continue; const k = a * 6 + Math.abs(d - 5) * 0.3; if (k < bs) { bs = k; best = v(c.x, c.y - MID, c.z); } }
    return best && { to: best, ledge: null };
  }
  private secs(d: number, dy: number) { return clamp(Math.max(d / T.fly.speed, Math.sqrt(Math.max(0, 2 * -dy) / T.gravity)), 0.45, 1.3); }
  private out(dx: number, dz: number) {
    const P = this.sim.player, l = Math.hypot(dx, dz) || 1, got = this.aim(dx / l, dz / l);
    if (!got) { this.fling(dx / l, dz / l, T.fly.leap.v - T.fly.fling.up); this.sim.mark('leap'); return; }
    const t = this.secs(hdist(got.to, P.p), got.to.y - P.p.y); this.leave(v((got.to.x - P.p.x) / t, (got.to.y - P.p.y) / t + T.gravity * t / 2, (got.to.z - P.p.z) / t), true); this.sim.mark('leap');
  }
  /** Folded up, falling down the wind. */ tucked = false;
  /** Out of it with all the speed it gave him, turned the way he leans. */
  private fling(dx = 0, dz = 0, more = 0) {
    const P = this.sim.player, F = T.fly.fling, w = { ...P.vel }; if (!this.sim.has('storm')) { if (more) w.y += T.fly.leap.v; return this.leave(w); }
    const h = Math.hypot(w.x, w.z); if ((dx || dz) && h > 1) { const a = Math.atan2(w.x, w.z), d = Math.atan2(Math.sin(Math.atan2(dx, dz) - a), Math.cos(Math.atan2(dx, dz) - a)), b = a + clamp(d, -0.7, 0.7); w.x = Math.sin(b) * h; w.z = Math.cos(b) * h; }
    w.x *= F.more; w.z *= F.more; w.y += F.up + more; this.leave(w); P.air.fling = F.secs;
  }
  /** In the air after it: he bends his way but does not lose it, and can still come down on somebody. True while a stoop has him. */
  fall(dx: number, dz: number, buf: { attack: number; heavy: number }): boolean {
    const s = this.sim, P = s.player, A = P.air, F = T.fly;
    if (A.stoop !== null) {
      const e = s.enemies.find(q => q.id === A.stoop); if (!e || e.state === 'dead') { A.stoop = null; return false; }
      // A wall between them, or too long on the way: he has missed, and has his body back.
      if (P.t >= F.stoop.secs || s.world.ray(this.mid(), v(e.p.x, e.p.y + 1.2, e.p.z)) < 0.98) { A.stoop = null; P.plunge = false; return false; }
      const x = e.p.x - P.p.x, z = e.p.z - P.p.z, h = Math.hypot(x, z), y = e.p.y - P.p.y, k = Math.max(0, h - 1.1) / (h || 1), l = Math.hypot(h * k, y) || 1; P.vel = v(x * k / l * F.stoop.speed, Math.min(h > 3 ? -1 : -6, y / l * F.stoop.speed) + T.gravity * DT, z * k / l * F.stoop.speed); P.yaw = yawOf(x, z); return true;
    }
    if (A.fling <= 0) return false; A.fling -= DT; if (A.dash > 0 || P.act || P.sky) { A.fling = 0; return false; } P.vel.y += T.gravity * (1 - F.fling.weight) * DT;
    if (buf.attack > 0 || buf.heavy > 0) { const h = Math.hypot(P.vel.x, P.vel.z) || 1, e = this.prey(dx || P.vel.x / h, dz || P.vel.z / h); if (e) { this.stoop(e); return true; } }
    if (dx || dz) { const h = Math.hypot(P.vel.x, P.vel.z), a = Math.atan2(P.vel.x, P.vel.z), d = Math.atan2(dx, dz) - a, against = Math.cos(d) < -0.7, t = against ? 0 : clamp(Math.atan2(Math.sin(d), Math.cos(d)), -F.fling.bend * DT, F.fling.bend * DT), back = against ? 1 - 1.2 * DT : 1;/* leaning back only holds him up */ P.vel.x = Math.sin(a + t) * h * back; P.vel.z = Math.cos(a + t) * h * back; }
    return false;
  }
  /** Whoever stands below and ahead, with nothing between. */
  prey(dx: number, dz: number): Enemy | null {
    const s = this.sim, P = s.player, S = T.fly.stoop, l = Math.hypot(dx, dz) || 1; let best: Enemy | null = null, bs = Infinity;
    for (const e of s.enemies) { if (e.state === 'dead' || e.state === 'held') continue; const x = e.p.x - P.p.x, z = e.p.z - P.p.z, h = Math.hypot(x, z), y = P.p.y - e.p.y; if (y < S.least || h < 3 && y < 1.5 || Math.hypot(h, y) > S.far) continue;
      const a = h < 1.5 ? 0 : Math.acos(clamp((x * dx + z * dz) / (h * l), -1, 1)); if (a > S.cone) continue; const k = h + y * 0.5 + a * 7; if (k < bs && s.world.ray(this.mid(), v(e.p.x, e.p.y + 1.2, e.p.z)) >= 0.98) { bs = k; best = e; } }
    return best;
  }
  private stoop(e: Enemy) {
    const s = this.sim, P = s.player; s.buf.attack = s.buf.heavy = 0; if (this.air) this.leave({ ...P.vel }); else s.drop({ ...P.vel }, false); P.plunge = true; P.air.stoop = e.id; s.mark('dive'); this.fall(0, 0, s.buf);
  }
}
