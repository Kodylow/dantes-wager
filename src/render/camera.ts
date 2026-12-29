import { PerspectiveCamera, type Quaternion, Vector3 } from 'three/webgpu';
import type { Sim } from '../sim/sim.ts';
import type { Solid, V3 } from '../sim/types.ts';
import type { World } from '../sim/world.ts';
import type { CameraHint } from '../sim/guardians/types.ts';
import { angDiff, clamp, fwd, lerp, yawOf } from '../sim/math.ts';
import type { Shot } from '../story/types.ts';
import { frame } from './cine/film.ts';

/** Every framing number, in metres, seconds and radians. */
const C = {
  near: 0.06, pad: 0.18, pivotPad: 0.24, pitch: -0.2, minPitch: -1.35, maxPitch: 0.75,
  /** Critically damped smoothing times: the lag, in seconds, behind something moving steadily. */
  follow: 0.09, rise: 0.12, riseAir: 0.2, riseDive: 0.08, frame: 0.38, pullIn: 0.07, easeOut: 0.42,
  lead: 0.17, leadMax: 1.4, height: 1.5, head: 1.45,
  run: { dist: 4.3, side: 0.46, up: 0 }, climb: { dist: 6.3, side: 0.12, up: 0.6 }, fight: { dist: 5.3, side: 0.3, up: 0.12 }, dive: { dist: 3.5, side: 0, up: 0.35 }, fly: { dist: 6.6, side: 0, up: 0.5 },
  fightMax: 7.8, threatR: 13, focus: 1.3,
  /** Metres of boom given up per radian by which an obstacle misses the boom. Higher keeps more distance, lower pulls in earlier. */
  soft: 7, softPivot: 0.7,
  /** Seconds of the player's own motion the boom looks into, so it is already moving when a pillar arrives. */
  foresee: [0.04, 0.08, 0.13, 0.2, 0.28],
  fovRun: 7, fovDive: 20, fovFall: 9,
  /** Height of the body's middle: what the picture turns about when a guardian rolls it. */
  hub: 0.95,
};
const OPTIONS_KEY = 'inferno.camera';
export interface CameraOptions { /** No shake, sway, speed zoom or landing dip, and gentler dives. */ reducedMotion: boolean; /** Vertical field of view in degrees. */ fov: number; /** 0 to 1. */ shake: number; /** Swing behind the player when they stop steering the camera. */ autoAlign: boolean }
export function cameraOptions(raw: unknown, reduced = false): CameraOptions {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, n = (k: string, d: number, a: number, b: number) => typeof o[k] === 'number' && Number.isFinite(o[k]) ? clamp(o[k] as number, a, b) : d, b = (k: string, d: boolean) => typeof o[k] === 'boolean' ? o[k] as boolean : d;
  return { reducedMotion: b('reducedMotion', reduced), fov: n('fov', 62, 50, 85), shake: n('shake', 1, 0, 1), autoAlign: b('autoAlign', true) };
}

const smooth = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** Critically damped spring, solved exactly, so it is stable and alike at any frame rate. */
class Spring {
  x: number; v = 0;
  constructor(x = 0) { this.x = x; }
  to(goal: number, time: number, dt: number) { const w = 2 / time, e = Math.exp(-w * dt), d = this.x - goal, k = (this.v + w * d) * dt; this.v = (this.v - w * k) * e; this.x = goal + (d + k) * e; return this.x; }
  set(x: number) { this.x = x; this.v = 0; }
  limit(lo: number, hi: number) { if (this.x < lo) { this.x = lo; this.v = Math.max(0, this.v); } if (this.x > hi) { this.x = hi; this.v = Math.min(0, this.v); } }
}
/** Smooth, repeatable noise in about -1..1. */
const sway = (t: number, s: number) => Math.sin(t * 1.0 + s * 12.9) * 0.5 + Math.sin(t * 2.17 + s * 78.2) * 0.3 + Math.sin(t * 4.31 + s * 37.7) * 0.2;

interface Box { s: Solid; cos: number; sin: number; /** Movers: last centre and velocity. */ was: V3 | null; v: V3 }
const STILL: V3 = { x: 0, y: 0, z: 0 };
/** Camera collision against the few solids in reach of the boom. */
class Probe {
  private src: World | null = null; private reachable: Box[] = []; private near: Box[] = []; private far = 0; private ox = 0; private oy = 0; private oz = 0;
  /** Seconds ahead at which `gap` and `soft` are asked: movers are taken where they will be by then. */
  ahead = 0; moving = false;
  /** Every frame. Still solids are gathered again only after a couple of metres; movers are always kept, and read live. */
  gather(sim: Sim, p: V3, dt: number, boom = 0) {
    // A guardian may ask for a boom far longer than the usual one; reach grows in steps so it is not gathered every frame.
    const w = sim.world, far = Math.max(0, Math.ceil((boom - 9) / 12) * 12), R = 14 + far;
    if (w !== this.src || far !== this.far || Math.hypot(p.x - this.ox, p.y - this.oy, p.z - this.oz) > 2) {
      const bodies = sim.guardians.all.flatMap(g => g.solids), moving = new Set([...sim.level.movers?.map(m => m.solid) ?? [], ...bodies.map(b => b.id)]);
      // What was already seen moving is still moving: forget that and its forecast is lost for some frames.
      const known = new Map(w === this.src ? this.reachable.filter(o => o.was).map(o => [o.s.id, o]) : []); this.src = w; this.far = far; this.ox = p.x; this.oy = p.y; this.oz = p.z;
      this.reachable = [...sim.level.solids, ...bodies].filter(s => moving.has(s.id) || Math.hypot(p.x - s.c.x, p.z - s.c.z) < R + Math.hypot(s.h.x, s.h.z) && Math.abs(p.y - s.c.y) < R + s.h.y)
        .map(s => ({ s: moving.has(s.id) ? w.solid(s.id) ?? s : s, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw), was: moving.has(s.id) ? { ...(known.get(s.id)?.was ?? (w.solid(s.id) ?? s).c) } : null, v: known.get(s.id)?.v ?? { x: 0, y: 0, z: 0 } }));
    }
    // The boom, its lead and the moment it looks ahead stay within this of the player.
    this.moving = false;
    for (const o of this.reachable) if (o.was && dt > 0) {
      const c = o.s.c, f = 1 / dt, v = { x: (c.x - o.was.x) * f, y: (c.y - o.was.y) * f, z: (c.z - o.was.z) * f }, k = 1 - Math.exp(-dt * 25), jump = Math.hypot(v.x, v.y, v.z) > 30;
      for (const a of ['x', 'y', 'z'] as const) { o.v[a] = jump ? 0 : o.v[a] + (v[a] - o.v[a]) * k; o.was[a] = c[a]; }
    }
    this.near.length = 0; for (const o of this.reachable) if (w.present(o.s.id) && this.box(o, p.x, p.y + 1.5, p.z) < 11.5 + far) { this.near.push(o); if (Math.abs(o.v.x) + Math.abs(o.v.y) + Math.abs(o.v.z) > 0.3) this.moving = true; }
  }
  private box(o: Box, x: number, y: number, z: number) {
    const t = this.ahead, dx = x - o.s.c.x - o.v.x * t, dz = z - o.s.c.z - o.v.z * t, qx = Math.abs(dx * o.cos - dz * o.sin) - o.s.h.x, qy = Math.abs(y - o.s.c.y - o.v.y * t) - o.s.h.y, qz = Math.abs(dx * o.sin + dz * o.cos) - o.s.h.z;
    // A mover's forecast is widened a little: it may speed up.
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - (t > 0 && o.was ? 0.3 : 0);
  }
  /** Velocity of the mover carrying someone whose feet, or grip, are at `p`. */
  carrier(p: V3, grip: Solid | null): V3 { for (const o of this.near) if (o.was && (grip ? o.s.id === grip.id : Math.abs(p.y - o.s.c.y - o.s.h.y) < 0.35 && this.box(o, p.x, p.y, p.z) < 0.35)) return o.v; return STILL; }
  /** Signed distance to the nearest solid. */
  gap(x: number, y: number, z: number) { let g = 99; for (const o of this.near) g = Math.min(g, this.box(o, x, y, z)); return g; }
  /** Clear distance from `a` along unit `d`, up to `len`, for a probe of radius `pad`. */
  hard(a: V3, d: V3, len: number, pad: number) {
    let best = len;
    for (const o of this.near) {
      // Already closer than `pad`: shrink the probe rather than report a hit at zero.
      const g = this.box(o, a.x, a.y, a.z); if (g <= 0.005) continue; const r = Math.min(pad, g - 0.004);
      const dx = a.x - o.s.c.x, dz = a.z - o.s.c.z, h = o.s.h; let t0 = 0, t1 = best, ok = true;
      for (let k = 0; k < 3; k++) {
        const p = k === 0 ? dx * o.cos - dz * o.sin : k === 1 ? a.y - o.s.c.y : dx * o.sin + dz * o.cos, q = k === 0 ? d.x * o.cos - d.z * o.sin : k === 1 ? d.y : d.x * o.sin + d.z * o.cos, e = (k === 0 ? h.x : k === 1 ? h.y : h.z) + r;
        if (Math.abs(q) < 1e-9) { if (Math.abs(p) > e) { ok = false; break; } continue; }
        const u = (-e - p) / q, w = (e - p) / q; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); if (t0 > t1) { ok = false; break; }
      }
      if (ok) best = Math.min(best, t0);
    }
    return best;
  }
  /** Like `hard`, but it also shortens for things the boom is about to sweep into. A plain ray jumps when a corner
   *  crosses it; this changes continuously as the player moves or the view turns, so the camera never pops. */
  soft(a: V3, d: V3, len: number, pad: number, k: number) {
    let best = len; const step = Math.max(0.05, len / 32);
    for (let s = step; s < best; s += step) best = Math.min(best, s + k * Math.max(0, this.gap(a.x + d.x * s, a.y + d.y * s, a.z + d.z * s) - pad) / s);
    return best;
  }
}

export class Rail {
  cam = new PerspectiveCamera(62, 16 / 9, C.near, 600); yaw = 0; pitch = C.pitch;
  opts: CameraOptions;
  /** 0 to 1: how much the player's body should fade because the camera is pressed up against it. */
  fade = 0;
  private probe = new Probe(); private near = 9; private fresh = true; private idle = 9; private time = 0;
  private x = new Spring(); private y = new Spring(); private z = new Spring(); private leadX = new Spring(); private leadZ = new Spring(); private focX = new Spring(); private focZ = new Spring();
  private want = new Spring(C.run.dist); private side = new Spring(C.run.side); private up = new Spring(); private lift = new Spring(); private tilt = new Spring(); private fov = new Spring(62); private len = new Spring(C.run.dist); private reach = new Spring(1); private rise = new Spring(C.rise);
  /** 1 just after the body stops or changes grip abruptly, easing to 0: the follow loosens so the jolt is absorbed. */
  private jolt = 0; private avoid = new Spring(); private side0 = 1; private yawV = 0; private pitchV = 0; private last = new Vector3(); private lastState = ''; private fallV = 0; private heading = 0;
  /** What the guardian being faced asks of the picture, and how far the view has given itself up to a roll. */
  private grip = new Spring(); private wideFov = new Spring(); private high = new Spring();
  private trauma = 0; private kicks: { k: number; dir: V3 | null }[] = []; private punch = { x: new Bounce(), y: new Bounce(), r: new Bounce(), dip: new Bounce() };
  constructor() {
    let raw: unknown = null, reduced = false;
    if (typeof window !== 'undefined') { try { raw = JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? 'null'); } catch { /* blocked or corrupt: defaults */ } reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }
    this.opts = cameraOptions(raw, reduced);
  }
  /** Change options from the menu. They are remembered. */
  setOptions(o: Partial<CameraOptions>) { this.opts = cameraOptions({ ...this.opts, ...o }); if (typeof window !== 'undefined') try { localStorage.setItem(OPTIONS_KEY, JSON.stringify(this.opts)); } catch { /* private mode */ } }

  /** Radians: positive dx turns right, positive dy looks down. */
  look(dx: number, dy: number) {
    if (Math.abs(dx) + Math.abs(dy) < 1e-5) return;
    this.yaw -= dx; this.pitch = clamp(this.pitch - dy, C.minPitch, C.maxPitch); this.idle = 0; this.yawV = this.pitchV = 0;
  }
  /** Shake by `k` (0 to 1). `dir` is the world direction of the blow; without it the camera works it out from the fight. */
  kick(k: number, dir: V3 | null = null) { this.kicks.push({ k, dir }); }
  /** Cut to behind the player: the next `follow` starts settled. */
  snap(p: V3, yaw: number) { this.yaw = yaw; this.pitch = C.pitch; this.last.set(p.x, p.y, p.z); this.len.set(C.run.dist); this.fresh = true; this.idle = 9; this.home = null; }

  follow(sim: Sim, p: V3, dt: number) {
    const P = sim.player, st = P.state, calm = this.opts.reducedMotion, hint = sim.guardians.camera, rolling = hint?.roll !== undefined;
    // While the picture rolls, a jump is the change of place at the bottom of the turn: face the new wall, level, so that this picture is the last one turned over.
    if (Math.hypot(p.x - this.last.x, p.y - this.last.y, p.z - this.last.z) > 4) { this.fresh = true; if (rolling) { this.yaw = P.yaw; this.pitch = 0; this.yawV = this.pitchV = 0; } }
    if (this.fresh) dt = 0; dt = Math.min(dt, 0.1); this.time += dt; this.idle += dt; this.probe.gather(sim, p, dt, Math.max(hint?.dist ?? 0, this.want.x));
    const S = (s: Spring, goal: number, time: number) => { if (this.fresh) { s.set(goal); return goal; } return dt > 0 ? s.to(goal, time, dt) : s.x; };
    const sp = Math.hypot(P.vel.x, P.vel.z), diving = st === 'dive' && P.move, climbing = st === 'climb' && P.climb, fighting = sim.inCombat && !diving && !climbing;
    if (this.lastState === 'dive' && st === 'ground') { this.kicks.push({ k: 0.55, dir: { x: 0, y: -1, z: 0 } }); if (!calm) this.punch.dip.hit(-3.2); }
    else if (this.lastState === 'air' && st === 'ground' && this.fallV > 6) { if (!calm) this.punch.dip.hit(-Math.min(2.6, this.fallV * 0.13)); if (this.fallV > 13) this.kicks.push({ k: this.fallV * 0.025, dir: { x: 0, y: -1, z: 0 } }); }
    if (st !== this.lastState && (st === 'climb' || st === 'move' || this.lastState === 'move' || this.lastState === 'climb' || this.lastState === 'dive')) this.jolt = 1; this.jolt = Math.max(0, this.jolt - dt / 0.5);
    this.lastState = st; this.fallV = st === 'air' ? Math.max(0, -P.vel.y) : 0; this.last.set(p.x, p.y, p.z);

    // Who must stay in the picture: everyone awake and close, most of all whoever is about to strike.
    let fx = 0, fz = 0, fw = 0, need = 0, swing = 0, swingW = 0;
    const half = Math.atan(Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect), t = Math.tan(half * 0.8), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    if (fighting) for (const e of sim.enemies) {
      if (e.state === 'dead' || e.state === 'dormant' || e.state === 'idle') continue;
      const dx = e.p.x - p.x, dz = e.p.z - p.z, d = Math.hypot(dx, dz); if (d > C.threatR || Math.abs(e.p.y - p.y) > 5) continue;
      const hot = e.state === 'windup' || e.state === 'strike', w = (hot ? 3 : 1) * smooth((C.threatR - d) / 5);
      fx += dx * w; fz += dz * w; fw += w;
      const right = dx * cy - dz * sy, ahead = -dx * sy - dz * cy; need = Math.max(need, (Math.abs(right) / t - ahead) * smooth((C.threatR - d) / 4));
      const off = Math.atan2(right, ahead + this.len.x), over = Math.abs(off) - half * 0.6; if (over > 0) { swing -= Math.sign(off) * over * w; swingW += w; }
    }
    const grip = S(this.grip, rolling ? 1 : 0, 0.3), hold = 1 - grip;
    this.steer(sim, dt, sp, fighting ? (swingW ? swing / swingW : 0) : null, hint, p);

    const F = diving ? C.dive : climbing ? C.climb : fighting ? C.fight : st === 'fly' ? C.fly : C.run, u = diving ? clamp(P.t / P.move!.dur, 0, 1) : 0;
    const near = fighting ? clamp(need, F.dist, C.fightMax) : F.dist + (F === C.run ? sp * 0.09 : 0);
    const want = S(this.want, diving ? near : hint?.dist !== undefined ? (fighting ? Math.max(near, hint.dist) : hint.dist) : near, diving ? 0.22 : C.frame), high = S(this.high, diving ? 0 : hint?.height ?? 0, C.frame), side = S(this.side, F.side, C.frame) * hold, up = lerp(S(this.up, F.up, C.frame) + high, C.hub - C.height, grip);
    // In a dive the view tips over the edge, holds on the drop, then lifts to meet the ground.
    const tilt = S(this.tilt, (calm ? 0.4 : 1) * (diving ? -0.95 * smooth(u / 0.3) * (1 - 0.6 * smooth((u - 0.75) / 0.25)) : -0.4 * smooth((this.fallV - 8) / 12)), diving ? 0.2 : 0.32);
    const fall = diving ? smooth(u / 0.5) : 0, base = this.opts.fov, open = calm ? 0 : diving ? C.fovDive * (0.25 + 0.75 * fall) : Math.max(C.fovRun * smooth((sp - 4.4) / 3.2), C.fovFall * smooth((this.fallV - 7) / 12));
    const fov = S(this.fov, base + open, diving ? 0.25 : 0.34) + S(this.wideFov, hint?.fov !== undefined ? hint.fov - base : 0, C.frame);

    // Pivot: a point by the shoulder that trails the body a little and leads its motion.
    // Nobody leads into a wall: the lead gives way as one comes up, before the pivot would have to be pulled out of it.
    const go = sp > 1 ? this.probe.hard({ x: p.x, y: p.y + C.head, z: p.z }, { x: P.vel.x / sp, y: 0, z: P.vel.z / sp }, 2.2, 0.3) / 2.2 : 1, ease = go < 1 ? 0.16 : 0.3;
    const lx = S(this.leadX, go * clamp(P.vel.x * C.lead, -C.leadMax, C.leadMax) * (calm ? 0.55 : 1), ease), lz = S(this.leadZ, go * clamp(P.vel.z * C.lead, -C.leadMax, C.leadMax) * (calm ? 0.55 : 1), ease);
    const fk = fw ? Math.min(0.4, C.focus / (Math.hypot(fx, fz) / fw + 1e-6)) / fw : 0, ox = S(this.focX, fx * fk, 0.45), oz = S(this.focZ, fz * fk, 0.45);
    const rise = S(this.rise, diving ? C.riseDive : st === 'air' ? C.riseAir : C.rise, 0.2), slack = 0.13 * smooth(this.jolt), X = S(this.x, p.x, C.follow + slack), Y = S(this.y, p.y, Math.max(rise, C.rise + slack)), Z = S(this.z, p.z, C.follow + slack);
    const lift = hold * S(this.lift, 0.45 * smooth((2 - this.len.x) / 1.4), 0.18), dip = this.punch.dip.step(dt, 11, 0.8);
    const press = -0.75 * lift / 0.45, vp = clamp((this.pitch + tilt) * hold + press, C.minPitch, C.maxPitch), syw = Math.sin(this.yaw), cyw = Math.cos(this.yaw), head = { x: p.x, y: p.y + C.head, z: p.z };
    // The boom hangs from where the smoothed body is, not the raw one, so a snap to a wall or ledge is absorbed. That
    // point trails along the path just walked, so it is clear; the check is for the rare corner cut.
    const lag = { x: X - head.x, y: Y + C.head - head.y, z: Z - head.z }, ll = Math.hypot(lag.x, lag.y, lag.z);
    if (ll > 1e-4) { const k = this.probe.hard(head, { x: lag.x / ll, y: lag.y / ll, z: lag.z / ll }, ll, 0.2) / ll; head.x += lag.x * k; head.y += lag.y * k; head.z += lag.z * k; }
    // Pressed close, a lead would put the lens in front of the face, so it folds away with the boom.
    const g = smooth((this.len.x - 0.3) / 2.2) * hold, q = { x: (lx + ox) * g + cyw * side, y: C.height - C.head + up + lift + dip, z: (lz + oz) * g - syw * side }, ql = Math.hypot(q.x, q.y, q.z);
    const at = { ...head }, on = this.probe.carrier(p, P.climb ? P.climb.s : null), gx = P.vel.x + on.x, gy = P.vel.y + on.y, gz = P.vel.z + on.z, vl = Math.hypot(gx, gy, gz), vn = { x: gx / (vl || 1), y: gy / (vl || 1), z: gz / (vl || 1) };
    // The feet stop the body before the head would meet the floor.
    const clearPath = vl < 0.5 ? 0 : this.probe.hard({ x: p.x, y: p.y + 0.4, z: p.z }, vn, vl * C.foresee[4], 0.33);
    /** The soft limit now and a few moments ahead along the player's path, as far as that path is open. */
    const foresee = (a: V3, n: V3, len: number, pad: number, k: number) => {
      let m = this.probe.soft(a, n, len, pad, k); if (vl < 0.5 && !this.probe.moving) return m; const room = Math.min(clearPath, this.probe.hard(a, vn, vl * C.foresee[4], pad + 0.08));
      for (const t of C.foresee) {
        const o = Math.min(room, vl * t), b = { x: a.x + vn.x * o, y: a.y + vn.y * o, z: a.z + vn.z * o }; this.probe.ahead = t;
        // A mover forecast to be where the player will be is going to push them or stop them, so that forecast says nothing.
        if (!this.probe.moving || this.probe.gap(b.x, b.y, b.z) > pad) m = Math.min(m, this.probe.soft(b, n, m, pad, k)); this.probe.ahead = 0; if (o === room && !this.probe.moving) break;
      }
      return m;
    };
    if (ql > 1e-4) {
      const n = { x: q.x / ql, y: q.y / ql, z: q.z / ql }, soft = foresee(head, n, ql, C.pivotPad, C.softPivot) / ql, hard = this.probe.hard(head, n, ql, C.pivotPad) / ql;
      S(this.reach, soft, soft < this.reach.x ? 0.06 : 0.25); this.reach.limit(0, hard);
      const k = clamp(this.reach.x, 0, 1) * ql; at.x += n.x * k; at.y += n.y * k; at.z += n.z * k;
    }

    // Boom: ease in ahead of trouble, ease out slowly, and never pass a surface whatever the spring says.
    const cp = Math.cos(vp), d = { x: syw * cp, y: -Math.sin(vp), z: cyw * cp }, hard = this.probe.hard(at, d, want, C.pad), easy = Math.min(hard, foresee(at, d, want, C.pad + 0.03, C.soft)), free = lerp(easy, hard, grip);
    // A stone rolling past close behind may take the last of the room at any moment. Then the lens goes right to the eyes and is slow to trust an opening.
    const tight = this.near = this.fresh || this.near > 1.5 ? free : Math.min(free, this.near + 12 * dt), soft = tight < 0.6 ? tight * smooth(tight / 0.6) : tight;
    // Nobody walks during a roll, so there is nothing to be swept into and the boom may use all the room there is.
    // The goal is never more than a stride away, which caps how sharply the pull can start.
    S(this.len, Math.max(soft, this.fresh ? 0 : this.len.x - 1.25), soft < this.len.x ? C.pullIn : C.easeOut); this.len.limit(0.02, hard); const l = this.len.x;
    // Pinned with nobody steering: look for the more open side and swing that way.
    const pinned = smooth((2.4 - l) / 1.4) * smooth((this.idle - 0.35) / 0.4);
    if (pinned > 0 && this.opts.autoAlign) { const room = (o: number) => this.probe.hard(at, { x: Math.sin(this.yaw + o) * cp, y: d.y, z: Math.cos(this.yaw + o) * cp }, 3, C.pad), a = room(0.7), b = room(-0.7); if (Math.abs(a - b) > 0.25) this.side0 = a > b ? 1 : -1; S(this.avoid, this.side0 * 0.9 * pinned, 0.15); } else S(this.avoid, 0, 0.25);
    this.cam.position.set(at.x + d.x * l, at.y + d.y * l, at.z + d.z * l);
    this.fade = smooth((1.25 - Math.hypot(this.cam.position.x - p.x, this.cam.position.y - p.y - C.head, this.cam.position.z - p.z)) / 0.75);
    // Squeezed up against the player the lens rides over the shoulder: it never aims so high that the body leaves the picture.
    const eye = this.cam.position, ahead = (eye.x - p.x) * syw + (eye.z - p.z) * cyw, below = Math.atan2(eye.y - p.y - 1.1, Math.max(0.1, ahead)), over = Math.max(0, vp + below - this.cam.fov * Math.PI / 360 * 0.88), aim = vp - over * smooth((1.4 - l) / 0.6) * hold;
    this.shakeAndAim(sim, p, aim, dt, fov, fall, calm ? 0 : hint?.roll ?? 0); this.arrive(p, dt);
    this.fresh = false;
  }

  /** Swing behind the player when they are not steering the view themselves. */
  private steer(sim: Sim, dt: number, sp: number, fight: number | null, hint: CameraHint | null, p: V3) {
    const P = sim.player; let yaw = 0, pitch = 0, wy = 0, wp = 0;
    if (sp > 1) this.heading = yawOf(P.vel.x, P.vel.z);
    if (hint?.roll !== undefined) {
      // The world itself is turning and wants to be seen whole: find where the camera can stand that far off, once.
      if (hint.roll === 0 && (hint.dist ?? 0) > 9) this.vista ??= this.farthest(sim, p); this.turnTo(angDiff(this.vista ?? P.yaw, this.yaw), -this.pitch, 1, 2.5, dt); return;
    }
    this.vista = null;
    // A thing worth looking at, but never one behind the view: that would whip the player round.
    if (hint?.look && this.opts.autoAlign && this.idle > 0.4) {
      const dx = hint.look.x - p.x, dz = hint.look.z - p.z, d = Math.hypot(dx, dz), off = angDiff(yawOf(dx, dz), this.yaw);
      if (d > 1.5 && Math.abs(off) < 1.9) { this.turnTo(off, clamp(Math.atan2(hint.look.y - p.y - C.height, d + this.len.x) * 0.7, -0.5, 0.45) - this.pitch, 1, 1, dt); return; }
    }
    if (!this.opts.autoAlign && fight === null) { this.yawV = this.pitchV = 0; return; }
    if (P.state === 'dive' && P.dive) { if (this.idle > 0.2) { yaw = angDiff(P.yaw, this.yaw); wy = 1; pitch = C.pitch - this.pitch; wp = 1; } }
    else if (P.state === 'climb' && P.climb) { if (this.idle > 0.9) { yaw = angDiff(yawOf(-P.climb.nx, -P.climb.nz), this.yaw); wy = 0.8; pitch = -0.1 - this.pitch; wp = 0.8; } }
    else if (fight !== null) { if (this.idle > 0.4 && this.opts.autoAlign) { yaw = fight; wy = 1; pitch = -0.27 - this.pitch; wp = 0.7; } }
    else if (this.idle > 0.7 && (sp > 5.2 || P.state === 'move')) {
      // Running at the camera is a choice, so the pull fades out before the view would have to flip.
      yaw = angDiff(this.heading, this.yaw); wy = 1 - smooth((Math.abs(yaw) - 2.1) / 0.7); pitch = C.pitch - this.pitch; wp = 0.6;
    }
    if (this.idle > 0.35 && Math.abs(this.avoid.x) > 0.02) { const k = Math.min(1, Math.abs(this.avoid.x)); yaw = yaw * wy * (1 - k) + this.avoid.x; wy = 1; }
    this.turnTo(yaw, pitch, wy, wp, dt);
  }
  private vista: number | null = null;
  /** The yaw that leaves most room behind the camera and has something standing close in front of it. */
  private farthest(sim: Sim, p: V3) {
    const a = { x: p.x, y: p.y + C.hub, z: p.z }, room = (y: number, el: number, l: number) => l * sim.world.ray(a, { x: a.x + Math.sin(y) * Math.cos(el) * l, y: a.y + Math.sin(el) * l, z: a.z + Math.cos(y) * Math.cos(el) * l }, 0.3); let best = this.yaw, top = -1e9;
    for (let i = 0; i < 32; i++) { const y = i / 32 * Math.PI * 2, s = Math.min(room(y, 0, 60), room(y - 0.3, 0, 60), room(y + 0.3, 0, 60)) - [-0.3, 0, 0.3].reduce((n, o) => n + room(y + Math.PI + o, 0.35, 25), 0) - Math.abs(angDiff(y, this.yaw)); if (s > top) { top = s; best = y; } }
    return best;
  }
  /** Swing the view by an angle, critically damped, with a cap on how hard it may pull. */
  private turnTo(yaw: number, pitch: number, wy: number, wp: number, dt: number) {
    const w = 4.2, n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
    for (let i = 0; i < n; i++) { this.yawV += (w * w * clamp(yaw, -0.95, 0.95) * wy - 2 * w * this.yawV) * h; this.pitchV += (w * w * 0.4 * clamp(pitch, -0.6, 0.6) * wp - 2 * w * this.pitchV) * h; yaw -= this.yawV * h; pitch -= this.pitchV * h; this.yaw += this.yawV * h; this.pitch += this.pitchV * h; }
  }

  /** Shake turns the camera and never moves it, so it cannot push the lens through a wall. */
  private shakeAndAim(sim: Sim, p: V3, vp: number, dt: number, fov: number, fall: number, roll: number) {
    const amount = this.opts.reducedMotion ? 0 : this.opts.shake, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    for (const k of this.kicks) {
      const v = k.dir ?? this.blow(sim, p), l = Math.hypot(v.x, v.y, v.z) || 1, right = (v.x * c - v.z * s) / l, ahead = (-v.x * s - v.z * c) / l, up = v.y / l;
      this.trauma = Math.min(1, this.trauma + k.k * 0.6); this.punch.x.hit(-right * k.k * 0.95); this.punch.y.hit((up * 1.1 - ahead * 0.45) * k.k); this.punch.r.hit(-right * k.k * 0.8);
    }
    this.kicks.length = 0; this.trauma = Math.max(0, this.trauma - dt * 2.4);
    const t = this.time, n = this.trauma * this.trauma * 0.016 + fall * 0.004, px = this.punch.x.step(dt, 24, 0.42), py = this.punch.y.step(dt, 24, 0.42), pr = this.punch.r.step(dt, 20, 0.4);
    this.cam.rotation.set(vp + (py + sway(t * 26, 1) * n) * amount, this.yaw + (px + sway(t * 26, 2) * n) * amount, (pr + sway(t * 23, 3) * n * 1.3 - clamp(this.yawV, -1.5, 1.5) * -0.008) * amount + roll, 'YXZ');
    this.lens(fov);
  }
  /** Direction of an undirected kick: away from the nearest attacker when hurt, otherwise the way the player strikes. */
  private blow(sim: Sim, p: V3): V3 {
    const P = sim.player; if (P.sinceHurt < 0.1) { let b: V3 | null = null, bd = 6; for (const e of sim.enemies) { const d = Math.hypot(e.p.x - p.x, e.p.z - p.z); if (e.state !== 'dead' && e.state !== 'dormant' && d < bd - (e.state === 'strike' ? 0 : 2)) { bd = d; b = { x: p.x - e.p.x, y: 0, z: p.z - e.p.z }; } } return b ?? { x: 0, y: -1, z: 0 }; }
    const f = fwd(P.yaw); return { x: f.x, y: 0, z: f.z };
  }
  /** Portrait screens get a taller view so the sides are not lost. */
  private lens(fov: number) {
    const a = this.cam.aspect; if (a < 1.25) fov = Math.min(96, Math.atan(Math.tan(fov * Math.PI / 360) * 1.25 / a) * 360 / Math.PI);
    if (Math.abs(this.cam.fov - fov) > 1e-3) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }

  /** Cutscene camera at `u` (0 to 1) of a shot. */
  shot(s: Shot, u: number) { const f = frame(s, u); this.film(f.eye, f.look, s.fov ?? 42, u * s.dur, s.from.x * 1.7 + s.from.z * 2.3 + s.look.y); }
  /** Point the film camera: an operator breathing behind the move. `tilt` is extra headroom in radians, `hand` how unsteady the operator is. */
  film(eye: V3, look: V3, fov: number, t: number, seed: number, tilt = 0, hand = 1) {
    seed = Math.abs(seed) % 10; const k = this.opts.reducedMotion ? 0 : hand, at = this.cam.position.set(eye.x, eye.y, eye.z), to = new Vector3(look.x, look.y, look.z), near = Math.min(1, at.distanceTo(to) / 3);
    at.x += sway(t * 0.9, seed) * 0.018 * k * near; at.y += (Math.sin(t * 1.55 + seed) * 0.013 + sway(t * 0.7, seed + 1) * 0.008) * k * near; at.z += sway(t * 0.8, seed + 2) * 0.012 * k * near;
    this.lens(fov); this.cam.rotation.order = 'YXZ'; this.cam.lookAt(to);
    const r = 0.0055 * k * fov / 42; this.cam.rotateX(sway(t * 1.1, seed + 3) * r + tilt); this.cam.rotateY(sway(t * 0.95, seed + 4) * r); this.cam.rotateZ(sway(t * 0.6, seed + 5) * r * 0.8);
    this.fresh = true; this.kicks.length = 0; this.home = null;
  }
  private home: { p: Vector3; q: Quaternion; fov: number; t: number; secs: number } | null = null;
  /** After a scene: travel from the film's last frame to the player's shoulder. Call after `snap`. */
  glide(from: { p: Vector3; q: Quaternion; fov: number }, secs: number) { if (!this.opts.reducedMotion) this.home = { ...from, t: 0, secs }; }
  private arrive(p: V3, dt: number) {
    const h = this.home; if (!h) return; h.t += dt; if (h.t >= h.secs) { this.home = null; return; }
    // The last stretch is played by the follow camera itself, so it need not be still for this to land softly.
    const k = smooth(h.t / h.secs), cam = this.cam, goal = cam.position.clone(), fov = cam.fov; cam.position.lerpVectors(h.p, goal, k); cam.quaternion.copy(h.q.clone().slerp(cam.quaternion, k));
    // Never through a wall on the way, nor through the player.
    const a = { x: p.x, y: p.y + C.head, z: p.z }, d = cam.position.clone().sub(a as Vector3), l = d.length() || 1; d.divideScalar(l); const free = this.probe.hard(a, d, l, C.pad); if (free < l) cam.position.set(a.x + d.x * free, a.y + d.y * free, a.z + d.z * free);
    this.lens(lerp(h.fov, fov, k)); this.fade = Math.max(this.fade * k, smooth((1.1 - Math.min(l, free)) / 0.6));
  }
}
/** Underdamped spring back to zero: a jolt that overshoots once and dies. */
class Bounce {
  private x = 0; private v = 0;
  hit(v: number) { this.v += v; }
  step(dt: number, w: number, z: number) { const n = Math.ceil(dt / 0.006), h = dt / (n || 1); for (let i = 0; i < n; i++) { this.v += (-w * w * this.x - 2 * z * w * this.v) * h; this.x += this.v * h; } return this.x; }
}
