import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three/webgpu';
import type { Enemy, Sim } from '../sim/sim.ts';
import { FINISH, HERO, heroMove, type HeroMoveId, type Way } from '../sim/combat/moves.ts';
import { ARMS } from '../sim/arsenal/weapons.ts';
import type { Leap, SimEvent, Solid, V3 } from '../sim/types.ts';
import type { World } from '../sim/world.ts';
import type { CameraHint } from '../sim/guardians/types.ts';
import { angDiff, clamp, fwd, inZone, lerp, yawOf } from '../sim/math.ts';
import { offered, outward } from '../sim/offer.ts';
import type { Shot } from '../story/types.ts';
import { frame } from './cine/film.ts';
import { VEIL } from './body/material.ts';
import { SUB } from './body/sub.ts';
import { SADDLE } from './body/ridecuts.ts';
import { SHOW } from './fight/execution.ts';

/** Every framing number, in metres, seconds and radians. */
const C = {
  near: 0.06, pad: 0.18, pivotPad: 0.24, pitch: -0.2, minPitch: -1.35, maxPitch: 0.75,
  /** Critically damped smoothing times: the lag, in seconds, behind something moving steadily. */
  follow: 0.09, rise: 0.12, riseAir: 0.2, /** Taken up by a storm, faster than legs can throw him: the view goes up with him. */ riseHurled: 0.06, riseDive: 0.08, frame: 0.38, pullIn: 0.055, easeOut: 0.42,
  lead: 0.17, leadMax: 1.4, height: 1.5, head: 1.45,
  run: { dist: 4.3, side: 0.46, up: 0 }, climb: { dist: 6.3, side: 0.12, up: 0.6 }, dive: { dist: 2.5, side: 0, up: 0.3 }, /** `fold`: folded up and racing, thrown out or falling on somebody, the lens closes in by this and opens by `fov`; `roll` is how far it leans with him, radians. */ swing: { dist: 5.8, side: 0.2, up: 0.75 }, glide: { dist: 5.6, side: 0, up: 0.95 }, slide: { dist: 4.4, side: 0.3, up: -0.1 }, fly: { dist: 4.5, side: 0.25, up: 0.35, fold: 1, fov: 12, roll: 0.075 },
  /** Close, low and over the right shoulder. It draws back only for foes who press, and never so far that the fight looks like a board game. */
  fight: { dist: 3.2, side: 0.75, up: -0.14 }, lock: { dist: 3.5, side: 0.66, up: -0.06 }, duel: { dist: 2.7, side: 0.12, up: -0.12 },
  /** The last of them is down and he has not moved on: it stays with him, and does not draw off as it does behind one who walks. */ won: { dist: 2.6, side: 0.66, up: -0.12, secs: 10 },
  /** Up in the air with a foe: beside the two of them, out over the crowd and a little below, so that the sky is behind them and the ground far down. `turn` is how far round, radians; `down` where it looks as he drives him into the ground. */
  /** How quickly the view goes round to the side of a wall he runs up, and never faster than `most` radians a second. */ flank: { dist: 4.8, side: 0, up: -0.1, quick: 7, most: 2.5 },
  air: { dist: 4.5, side: 0, up: -0.3, turn: 1.05, pitch: 0.16, down: -0.16, quick: 4.6 },
  /** With a foe at arm's length the lens steps out by `side`, from `from` metres on. */ close: { side: 0.8, /** The whole step aside, as a share of how far the lens stands behind him: he stands no further out than about a quarter of the way in. */ edge: 0.38, from: 6, time: 0.16 },
  /** While something is in the hand: nearer, further out over the shoulder, a longer lens. */ aim: { dist: -0.5, side: 0.25, fov: -3 },
  /** What a full crowd adds, eight or more awake about him: further back, higher so that he stands in the low third with the ring of them above, a wider lens in place of the long one, slower to turn; and seconds of lag in a rush. */
  crowd: { /** A handful is a fight, seen from beside him; from this many on it begins to be a crowd. */ from: 4, full: 9, dist: 1.4, up: 1, side: 0.3, fov: 6, pitch: -0.1, tilt: -0.19, least: 3.45, rush: 0.085, /** Metres he may be ahead of the lens at most. */ tail: 0.9, turn: 0.7, /** With three or more standing before him the lens goes up by this much, and looks down on them by this much. */ over: 0.6, down: -0.11 },
  /** A quick finisher in a crowd: a step in, a longer lens, a lean. Never a cut. */ push: { dist: 1.15, fov: -6, roll: 0.055, /** How much of that a counter gets. */ answer: 0.8 },
  fightMax: 5.8, few: 4.4, lockMax: 4.8, threatR: 13, focus: 1.1,
  /** Added to the player's own field of view: a longer lens gives bodies weight. */
  fovFight: -11, fovDuel: -14,
  /** Pitch the view settles at; slack added to the follow so that a lunge does not drag the lens; and where a fixed foe stands, as a share of half the picture right of its middle. */
  /** The view comes up by this while anyone rides the air about him. */ over: 0.17, fightPitch: -0.12, loose: 0.05, /** The same on an open road: he pulls away a little, and it catches him up. */ stroll: 0.04, aside: 0.2, /** The diagonal of a fight. How far off the line from hero to foe the view may be asked to stand, how far round it may be left, beyond which angle on the wrong side the other shoulder is nearer, and how far off a foe must be for the right one to be taken again. */ slant: 0.7, slantMax: 1.25, cross: 1.35, part: 3, turnFight: 4.2, turnLock: 6.5, turnDuel: 5,
  /** Metres of boom given up per radian by which an obstacle misses the boom. Higher keeps more distance, lower pulls in earlier. */
  soft: 7, softPivot: 0.7,
  /** Seconds of the player's own motion the boom looks into, so it is already moving when a pillar arrives. */
  foresee: [0.04, 0.08, 0.13, 0.2, 0.28],
  fovRun: 7, fovDive: 13, fovFall: 9,
  /** The weight of the lens, none of it on the player's own hand, which turns the view at once. Radians and metres at most, for a hard turn, start or stop: `lean` into the turn, `nod` back as he sets off and forward as he stops, `trail` more boom as he sets off. `at` is the push, m/s², that gives three quarters of it. Then how stiff and how damped the swing back is, and what is left of it all in a fight and with a foe fixed. */
  /** Radians round from the wall's own face, for a climber. */ cling: 0.7,
  heft: { lean: 0.042, nod: 0.02, trail: 0.5, at: 17, stiff: 6.5, damp: 0.5, fight: 0.5, lock: 0.3 },
  /** Height of the body's middle: what the picture turns about when a guardian rolls it. */
  hub: 0.95,
};
/** What shakes the ground itself, for whoever draws a thing heavy enough. `kicks` are blows: how hard, and which way in the world. `hum` is a lasting tremor, 0 to 1, set anew every frame by its owner. */
/** 1 while a staged shot has the lens: then nothing of a giant thins out before it. */
export const STAGED = { k: 0 };
export const QUAKE: { kicks: { k: number; dir: V3 | null }[]; hum: number } = { kicks: [], hum: 0 };
const OPTIONS_KEY = 'inferno.camera';
export interface CameraOptions { /** No shake, sway, speed zoom or landing dip, and gentler dives. */ reducedMotion: boolean; /** Vertical field of view in degrees. */ fov: number; /** 0 to 1. */ shake: number; /** Swing behind the player when they stop steering the camera. */ autoAlign: boolean }
export function cameraOptions(raw: unknown, reduced = false): CameraOptions {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, n = (k: string, d: number, a: number, b: number) => typeof o[k] === 'number' && Number.isFinite(o[k]) ? clamp(o[k] as number, a, b) : d, b = (k: string, d: boolean) => typeof o[k] === 'boolean' ? o[k] as boolean : d;
  return { reducedMotion: b('reducedMotion', reduced), fov: n('fov', 62, 50, 85), shake: n('shake', 1, 0, 1), autoAlign: b('autoAlign', true) };
}

const rightOf = (yaw: number) => ({ x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) });
/** The world direction of a blow swung this way by a body facing `yaw`. */
export function along(way: Way, yaw: number): V3 {
  const f = fwd(yaw), r = rightOf(yaw), s = way === 'left' ? -1 : way === 'right' || way === 'round' ? 1 : 0, y = way === 'down' ? -1 : way === 'up' ? 1 : 0, a = way === 'thrust' ? 1 : 0.35;
  return { x: r.x * s + f.x * a, y, z: r.z * s + f.z * a };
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

const FLAME = 'flame:';
/** No lens goes into a standing fire: for the camera the flame over a bowl or a hearth is as solid as its foot. */
const flames = (sim: Sim): Solid[] => (sim.level.springs ?? []).flatMap(q => q.kind !== 'fire' || !q.p ? [] : [{ id: FLAME + q.id, c: { x: q.p.x, y: q.p.y + 1.2, z: q.p.z }, h: { x: 0.8, y: 1.3, z: 0.8 }, yaw: 0 }]);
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
      const bodies = sim.guardians.all.flatMap(g => g.solids), moving = new Set([...sim.level.movers?.map(m => m.solid) ?? [], ...bodies.map(b => b.id)]), past = new Set(sim.level.movers?.filter(m => m.passes).map(m => m.solid));
      // What was already seen moving is still moving: forget that and its forecast is lost for some frames.
      const known = new Map(w === this.src ? this.reachable.filter(o => o.was).map(o => [o.s.id, o]) : []); this.src = w; this.far = far; this.ox = p.x; this.oy = p.y; this.oz = p.z;
      this.reachable = [...sim.level.solids, ...bodies, ...sim.horde.piers, ...flames(sim)].filter(s => !past.has(s.id) && (moving.has(s.id) || Math.hypot(p.x - s.c.x, p.z - s.c.z) < R + Math.hypot(s.h.x, s.h.z) && Math.abs(p.y - s.c.y) < R + s.h.y))
        .map(s => ({ s: moving.has(s.id) ? w.solid(s.id) ?? s : s, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw), was: moving.has(s.id) ? { ...(known.get(s.id)?.was ?? (w.solid(s.id) ?? s).c) } : null, v: known.get(s.id)?.v ?? { x: 0, y: 0, z: 0 } }));
    }
    // The boom, its lead and the moment it looks ahead stay within this of the player.
    this.moving = false;
    for (const o of this.reachable) if (o.was && dt > 0) {
      const c = o.s.c, f = 1 / dt, v = { x: (c.x - o.was.x) * f, y: (c.y - o.was.y) * f, z: (c.z - o.was.z) * f }, k = 1 - Math.exp(-dt * 25), jump = Math.hypot(v.x, v.y, v.z) > 30;
      for (const a of ['x', 'y', 'z'] as const) { o.v[a] = jump ? 0 : o.v[a] + (v[a] - o.v[a]) * k; o.was[a] = c[a]; }
    }
    this.near.length = 0; for (const o of this.reachable) if ((w.present(o.s.id) || o.s.id.startsWith(FLAME)) && this.box(o, p.x, p.y + 1.5, p.z) < 11.5 + far) { this.near.push(o); if (Math.abs(o.v.x) + Math.abs(o.v.y) + Math.abs(o.v.z) > 0.3) this.moving = true; }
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

/** How high the nook lies, radians. */ const LOW = [0.3, 0.7, 1.05], STEEP = [0.72, 0.95, 1.15];
/** How far along unit `d` from `a` a lens may stand before it comes to a beast's body: never nearer than arm's length, so that Dante stays in the picture. */
function posts(k: NonNullable<CameraHint['keep']>, a: V3, d: V3, len: number) {
  let best = len; for (const p of k.p) { const x = p.x - a.x, z = p.z - a.z, h = Math.hypot(d.x, d.z); if (h < 0.05) continue; const t = (x * d.x + z * d.z) / (h * h), miss = Math.hypot(x - d.x * t, z - d.z * t); if (t < 0 || miss > k.r || Math.hypot(x, z) < k.r) continue; const u = t - Math.sqrt(k.r * k.r - miss * miss) / h; if (u < best && a.y + d.y * u < p.y + k.h) best = u; } return Math.max(best - 0.3, Math.min(len, 2.1));
}

export class Rail {
  cam = new PerspectiveCamera(62, 16 / 9, C.near, 600); yaw = 0; pitch = C.pitch;
  opts: CameraOptions;
  /** 0 to 1: how much the player's body should fade because the camera is pressed up against it. */
  fade = 0;
  /** True for the one frame on which the picture was cut to another place, so that nothing smears or carries over from the last one. */
  jumped = true; private filming: number | null = null;
  private lean = new Heave(); private nod = new Heave(); private trail = new Spring(); private went2 = { x: 0, z: 0 }; private pull = { x: new Spring(), z: new Spring() };
  private probe = new Probe(); private near = 9; private fresh = true; private idle = 9; private time = 0;
  private x = new Spring(); private y = new Spring(); private z = new Spring(); private leadX = new Spring(); private leadZ = new Spring(); private focX = new Spring(); private focZ = new Spring();
  private loose = new Spring(); private cut = new Spring(); private give = [new Spring(), new Spring(), new Spring()]; private was: V3[] = []; private wasDt = 0; /** The foe the view is fixed on, or the pair in a finisher. */ private held = false; private duel: { yaw: number } | null = null; private taking = new Spring(); private mass = new Spring(); private press = new Spring(); private push = new Spring(); private bank = new Spring(); private fold2 = new Spring(); private leanIn = new Spring(); private rush = new Spring(); private leanTo = 1; /** The way the most of them are, from the hero, or null. */ private throng: number | null = null; /** Where follow last put the lens: when it is elsewhere a film is running, and nobody is faded. */ private placed = new Vector3(1e9, 0, 0); private want = new Spring(C.run.dist); private side = new Spring(C.run.side); private up = new Spring(); private lift = new Spring(); private tilt = new Spring(); private fov = new Spring(62); private len = new Spring(C.run.dist); private reach = new Spring(1); private rise = new Spring(C.rise);
  /** 1 just after the body stops or changes grip abruptly, easing to 0: the follow loosens so the jolt is absorbed. */
  /** Whom he is up in the air with, how far the view has gone over to that, and from which side it looks. */ private soaring: string | null = null; private aloft = new Spring(); private beside: number | null = null;
  private close = 0; private dwelt = -9; /** The second foe on the blade of this finisher. */ private other = ''; private skirt = new Spring(); private fold = new Spring(1); private round = 0; private jolt = 0; private avoid = new Spring(); private side0 = 1; private yawV = 0; private pitchV = 0; private last = new Vector3(); private lastState = ''; private fallV = 0; private heading = 0;
  /** What the guardian being faced asks of the picture, and how far the view has given itself up to a roll. */
  private grip = new Spring(); private wideFov = new Spring(); private high = new Spring(); /** A tower of fire is walking in view: the lens opens and lifts to hold the whole of it. */ private tower = new Spring();
  private trauma = 0; private kicks: { k: number; dir: V3 | null }[] = []; private punch = { x: new Bounce(), y: new Bounce(), r: new Bounce(), dip: new Bounce(), zoom: new Bounce() };
  constructor() {
    let raw: unknown = null, reduced = false;
    if (typeof window !== 'undefined') { try { raw = JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? 'null'); } catch { /* blocked or corrupt: defaults */ } reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }
    this.opts = cameraOptions(raw, reduced); VEIL.of = (x, y, z) => this.veil(x, z);
  }
  /** How far a body standing here is to be faded, 0 to 1: it stands between the lens and the hero, or against the lens. Read by the body material for each body as it is drawn. */
  veil(x: number, z: number) {
    const c = this.cam.position, h = this.last; if (c.distanceToSquared(this.placed) > 1e-6) return 0; const dx = h.x - c.x, dz = h.z - c.z, l = Math.hypot(dx, dz), bx = x - c.x, bz = z - c.z; if (l < 0.3 || Math.hypot(x - h.x, z - h.z) < 0.3) return 0;
    const t = (bx * dx + bz * dz) / l, off = Math.abs(bx * dz - bz * dx) / l, wide = 0.55 + 0.45 * clamp(t / l, 0, 1), near = Math.hypot(bx, bz);
    return 0.94 * Math.max(smooth((wide + 0.3 - off) / 0.3) * smooth((l - 0.2 - t) / 0.3) * smooth((t + 0.8) / 0.4) * (1 - 0.25 * smooth((t - l + 1.1) / 0.3)), smooth((1.7 - near) / 0.5));
  }
  /** Change options from the menu. They are remembered. */
  setOptions(o: Partial<CameraOptions>) { this.opts = cameraOptions({ ...this.opts, ...o }); if (typeof window !== 'undefined') try { localStorage.setItem(OPTIONS_KEY, JSON.stringify(this.opts)); } catch { /* private mode */ } }

  /** Radians: positive dx turns right, positive dy looks down. */
  look(dx: number, dy: number) {
    if (Math.abs(dx) + Math.abs(dy) < 1e-5) return; if (this.led) { this.leant.x -= dx; this.leant.y = clamp(this.leant.y - dy, -0.35, 0.7); this.idle = 0; return; }
    // Fixed on a foe the view belongs to the fight: it can be leaned on, not taken away, and a sideways flick chooses another.
    if (this.held) { this.yaw -= clamp(dx * 0.18, -0.03, 0.03); this.pitch = clamp(this.pitch - dy * 0.5, C.minPitch, C.maxPitch); return; }
    this.yaw -= dx; this.pitch = clamp(this.pitch - dy, C.minPitch, C.maxPitch); this.idle = 0; this.yawV = this.pitchV = 0;
  }
  /** Shake by `k` (0 to 1). `dir` is the world direction of the blow; without it the camera works it out from the fight. */
  kick(k: number, dir: V3 | null = null) { this.kicks.push({ k, dir }); }
  /** Answer one event of the fight: a push along the blow, as large as the blow. A swing that meets nothing moves nothing. Returns its size, 0 to 1. */
  feel(e: SimEvent, sim: Sim): number {
    const P = sim.player, near = 1 - smooth((Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z) - 4) / 10), go = (k: number, d: V3 | null) => { k *= near; if (k > 0.02) this.kick(k, d); return k; };
    /** A blow's size is how long it stops the blade: a cut 0.14, a gathered heavy 0.8. */
    const size = (stop: number) => clamp((stop - 2) / 14, 0.05, 1);
    switch (e.t) {
      case 'hit': case 'kill': {
        if (e.t === 'kill' && e.streak === 0) return 0; // not his doing
        // One of the many: along the blade's own way, harder for what it took off.
        if (e.t === 'kill' && e.way && sim.enemies.find(o => o.id === e.target)?.common) return go(clamp(0.34 + (e.lost?.length ?? 0) * 0.12 + sim.player.streak.tier * 0.05 + (e.move === 'finish' ? 0.14 : 0), 0, 0.8), along(e.way, P.yaw));
        const m = e.move; if (m === 'slam') return 0; // the slam itself has been felt
        if (m && (m in HERO || m in ARMS)) { const h = heroMove(m as HeroMoveId).hits, i = h[e.t === 'hit' ? Math.min(e.n ?? 0, h.length - 1) : h.length - 1], d = along(e.t === 'hit' && e.way || i.way, P.yaw); if (e.t === 'hit' && e.blocked) return go(size(i.stop) * 0.8 + 0.06, { x: -d.x, y: -d.y, z: -d.z }); return go(size(i.stop) * (e.t === 'kill' ? 1.3 : 1), d); }
        if (m === 'finish') return e.t === 'kill' ? go(0.6, along('down', P.yaw)) : go(0.32, along('thrust', P.yaw)); return go(m === 'brute' ? 0.5 : m === 'takedown' ? 0.4 : 0.15, m === 'brute' ? { x: 0, y: -1, z: 0 } : null);
      }
      case 'hailed': return go(0.55 + e.r * 0.09, { x: 0, y: -1, z: 0 });
      case 'slam': { const f = fwd(P.yaw); return go(clamp(e.speed / 26, 0.3, 0.9) * (e.on === 'foe' ? 0.6 : 1), e.on === 'floor' ? { x: 0, y: -1, z: 0 } : { x: f.x, y: -0.4, z: f.z }); }
      case 'topple': return e.down ? go(clamp(1.1 - Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z) * 0.05, 0.3, 0.95), { x: 0, y: -1, z: 0 }) : 0;
      case 'guardbreak': { const f = fwd(P.yaw); return go(0.85, { x: -f.x, y: -0.5, z: -f.z }); }
      case 'clash': case 'hurt': case 'parry': {
        const by = sim.enemies.find(o => o.id === e.by); if (!by) return e.t === 'hurt' ? go(0.4, null) : 0; const d = along(e.way ?? 'thrust', by.yaw);
        return e.t === 'hurt' ? go(Math.max(0.35, size(e.stop ?? 4) * 1.5), d) : e.t === 'parry' ? go(0.34, { x: -d.x, y: -d.y, z: -d.z }) : go(0.2, d);
      }
      // The wrath of God is felt wherever it falls.
      case 'doom': { const f = fwd(e.yaw), k = e.phase === 'let' ? 0.75 : e.phase === 'fall' ? 1 : e.phase === 'burst' ? 0.95 : 0; if (k) this.kick(k, e.kind === 'earth' ? { x: 0, y: e.phase === 'let' ? 1 : -1, z: 0 } : { x: f.x, y: -0.25, z: f.z }); return k; }
      case 'meet': return go(e.kind === 'whirl' ? e.phase === 'let' ? 0.7 : e.phase === 'end' ? 0.6 : 0.1 : e.phase === 'strike' ? e.n === 1 ? 1 : 0.22 : 0, null);
      case 'broken': return go(0.25, null);
      // The floor goes out from under the fight: down first, for all of it.
      case 'ice': return e.phase === 'open' ? go(clamp(0.2 + e.n * 0.045, 0, 0.9), { x: 0, y: -1, z: 0 }) : e.phase === 'in' ? go(e.by === 'hero' ? 0.8 : e.r > 1.2 ? 0.45 : 0, { x: 0, y: -1, z: 0 }) : 0;
      case 'roar': if (!this.opts.reducedMotion) this.punch.zoom.hit(150); return go(0.75, { x: 0, y: 1, z: 0 });
      case 'strike': return go(e.what === 'shaft' ? 0.08 : 0.35, { x: 0, y: -1, z: 0 });
      default: return 0;
    }
  }
  /** Whether this moment is worth slowing for, as [share of full speed, seconds], or null. In a crowd one dies every second, so only about one death in nine is: a step of the streak, the last of the fight, one of the great ones, or two on one finisher. */
  savour(e: SimEvent, sim: Sim): [number, number] | null {
    const since = sim.time - this.dwelt, go = (rate: number, secs: number): [number, number] => { this.dwelt = sim.time; return [rate, secs]; }; if (since < 0) this.dwelt = -9;
    if (e.t === 'finish') this.other = e.also ?? ''; if (e.t === 'streak') return e.n > e.was && e.tier > 0 ? go(since > 1 || since < 0 ? 0.28 : 0.5 /* the same blow has slowed the clock already: much more, and the two of them stand there stuck */, 0.2 + e.tier * 0.05) : null; if (e.t !== 'kill') return null;
    const two = e.move === 'finish' && e.target === this.other, foe = sim.enemies.find(o => o.id === e.target);
    if (!sim.inCombat) return go(0.22, 0.42); if (since < 2.5) return null; if (foe && !foe.common) return go(0.45, 0.2); return two ? go(0.4, 0.13) : null;
  }
  /** Cut to behind the player: the next `follow` starts settled. */
  /** `close`: a long finisher is over. The lens is right behind him, whatever the crowd or the place asks, and draws back over a second and a half. */
  snap(p: V3, yaw: number, close = false) { this.close = close ? 1 : 0; this.yaw = yaw; this.pitch = C.pitch; this.last.set(p.x, p.y, p.z); this.len.set(C.run.dist); this.fresh = true; this.idle = 9; this.home = null; }

  follow(sim: Sim, p: V3, dt: number) {
    if (SHOW.film(this, sim, dt, SUB.t + SUB.fin)) return;
    this.jumped = this.fresh && !this.home; this.filming = null;
    const real = Math.min(dt, 0.1), P = sim.player, st = P.state, calm = this.opts.reducedMotion, hint = sim.guardians.camera ?? this.view(sim), rolling = hint?.roll !== undefined;
    // While the picture rolls, a jump is the change of place at the bottom of the turn: face the new wall, level, so that this picture is the last one turned over.
    if (Math.hypot(p.x - this.last.x, p.y - this.last.y, p.z - this.last.z) > 4) { this.fresh = true; if (rolling) { this.yaw = P.yaw; this.pitch = 0; this.yawV = this.pitchV = 0; } }
    if (this.fresh) dt = 0; dt = Math.min(dt, 0.1); this.time += dt; this.idle += dt; this.probe.gather(sim, p, dt, Math.max(hint?.dist ?? 0, this.want.x));
    const S = (s: Spring, goal: number, time: number) => { if (this.fresh) { s.set(goal); return goal; } return dt > 0 ? s.to(goal, time, dt) : s.x; };
    const sp = Math.hypot(P.vel.x, P.vel.z), diving = st === 'dive' && P.move, climbing = st === 'climb' && P.climb, fighting = sim.inCombat && !diving && !climbing; this.fought = fighting ? C.won.secs : sp > 0.5 || st !== 'ground' && st !== 'finish' ? 0 : this.fought - dt; const won = !fighting && this.fought > 0;
    // A finisher first, then the foe that is fixed. Both take the view; the rest only lean on it.
    const quick = st === 'finish' && !!P.fin && (P.fin.rate ?? 1) > 1.3, /* The man is dead, he is only rising from him, and the player's mark has gone on to another: so does the view. */ rising = st === 'finish' && !!P.fin?.killed && !!P.lock && P.lock !== P.fin.foe && P.t > FINISH[P.fin.id].dur - 0.35, pair = st === 'finish' && P.fin && !quick && !rising ? sim.enemies.find(e => e.id === P.fin!.foe) ?? null : null, mark = !pair && P.lock && !diving && !climbing ? sim.enemies.find(e => e.id === P.lock && e.state !== 'dead') ?? null : null; this.held = !!(pair || mark);
    const soar = st === 'air' && (P.sky || P.plunge && this.soaring) ? sim.enemies.find(e => e.id === (P.sky?.foe ?? this.soaring)) ?? null : null; this.soaring = soar?.id ?? null; const aloft = S(this.aloft, soar ? 1 : 0, 0.18);
    if (this.lastState === 'dive' && st === 'ground') { this.kicks.push({ k: 0.55, dir: { x: 0, y: -1, z: 0 } }); if (!calm) this.punch.dip.hit(-3.2); }
    else if (this.lastState === 'air' && st === 'ground' && this.fallV > 6) { if (!calm) this.punch.dip.hit(-Math.min(2.6, this.fallV * 0.13)); if (this.fallV > 13) this.kicks.push({ k: this.fallV * 0.025, dir: { x: 0, y: -1, z: 0 } }); }
    if (st !== this.lastState && (st === 'climb' || st === 'move' || this.lastState === 'move' || this.lastState === 'climb' || this.lastState === 'dive' || st === 'finish')) this.jolt = 1; this.jolt = Math.max(0, this.jolt - dt / 0.5);
    this.lastState = st; this.fallV = st === 'air' ? Math.max(0, -P.vel.y) : 0; if (dt > 0) this.went += (Math.hypot(p.x - this.last.x, p.y - this.last.y, p.z - this.last.z) / dt - this.went) * Math.min(1, dt * 12); this.last.set(p.x, p.y, p.z);

    const many = fighting ? sim.fight.many(C.threatR) : 0, after = smooth(this.close = Math.max(0, this.close - real / 1.5)), crowd = S(this.mass, clamp((many - C.crowd.from) / (C.crowd.full - C.crowd.from), 0, 1), 0.55) * (1 - after) * (1 - aloft); let mx = 0, mz = 0;
    if (quick && !this.push.x) this.leanTo = -this.leanTo; /** A man turned aside and answered is looked at from nearer, if nobody else who could strike next would be left out of that picture. */ const answer = !calm && P.act?.id === 'riposte' ? C.push.answer * (1 - this.alarm) * (1 - this.astray) : 0; const push = S(this.push, calm ? 0 : quick ? 1 : st === 'ask' ? 0.8 : answer, quick ? 0.1 : /* and out again at once when one is */ lerp(answer ? 0.14 : 0.24, 0.08, Math.max(this.alarm, this.astray))), bank = S(this.bank, quick && !calm ? this.leanTo * C.push.roll : 0, quick ? 0.11 : 0.26); if (!quick && push < 0.05) this.push.x = 0;

    let before = 0; if (crowd > 0.05) for (const e of sim.enemies) if (e.state !== 'dead' && e.state !== 'dormant' && Math.abs(e.p.y - p.y) < 2 && Math.hypot(e.p.x - p.x, e.p.z - p.z) < 6 && this.veil(e.p.x, e.p.z) > 0.2) before++; const pack = S(this.press, crowd * clamp(before / 3, 0, 1), 0.5);
    // Who must stay in the picture: everyone awake and close, most of all whoever is about to strike.
    const met = fighting && !crowd && (st === 'parry' || st === 'attack' || sim.enemies.some(o => (o.state === 'windup' || o.state === 'strike' || o.state === 'stagger') && Math.hypot(o.p.x - p.x, o.p.z - p.z) < 3.6)); this.alarm = 0; this.astray = 0; let about = 0, fx = 0, fz = 0, fw = 0, need = 0, swing = 0, swingW = 0, due = 0, dueW = 0;
    const half = Math.atan(Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect), t = Math.tan(half * 0.8), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    if (pair ?? soar ?? mark) { const e = (pair ?? soar ?? mark)!, dx = e.p.x - p.x, dz = e.p.z - p.z, k = pair || soar ? 3 * Math.min(1, 1.8 / (Math.hypot(dx, dz) || 1)) : 3; fx = dx * k; fz = dz * k; fw = 3; } // a body thrown from a ledge is let go
    if (fighting) for (const e of sim.enemies) {
      if (pair && (e === pair || e.state !== 'windup' && e.state !== 'strike')) continue; // while he finishes one, only a blow on its way from another may move the view
      if (e.state === 'dead' || e.state === 'dormant' || e.state === 'idle') continue;
      const dx = e.p.x - p.x, dz = e.p.z - p.z, d = Math.hypot(dx, dz); if (d > C.threatR || Math.abs(e.p.y - p.y) > 5) continue;
      const hot = e.state === 'windup' || e.state === 'strike', w = (hot ? 3 : P.act?.foe === e.id ? 2.4 : d < 3.4 ? 1.6 : 1) * smooth((C.threatR - d) / 5);
      if (e.common && d > 0.1) { const q = smooth((11 - d) / 6); mx += dx / d * q; mz += dz / d * q; }
      if (!mark && !pair && !soar) { fx += dx * w; fz += dz * w; fw += w; }
      about++; const right = dx * cy - dz * sy, ahead = -dx * sy - dz * cy; need = Math.max(need, (Math.abs(right) / t - ahead) * smooth((C.threatR - d) / 4) * (hot ? 1 : /* While blades meet, one who only waits, well off, does not hold the lens back from them. */ met ? lerp(1, 0.45, smooth((d - 3.8) / 0.8)) : e.rank < 2 ? 1 : 0.7)); if (hot && ahead < 0) need = Math.max(need, 1.9 - ahead);
      /* Whoever is about to strike is measured from where the lens really stands, which is to one side of the hero and behind where it is going. */ const c = this.cam.position, off = hot && !this.fresh ? Math.atan2((e.p.x - c.x) * cy - (e.p.z - c.z) * sy, Math.max(0.05, -(e.p.x - c.x) * sy - (e.p.z - c.z) * cy)) : Math.atan2(right, ahead + this.len.x), over = Math.abs(off) - half * 0.4 /* the longer lens sees less to the sides, so it turns to him sooner */; if (P.act?.foe !== e.id && d < 7) this.astray = Math.max(this.astray, smooth((Math.abs(off) - half * 0.6) / 0.25), /* or so near before the lens that a step in would leave him behind it */ smooth(((e.p.x - c.x) * sy + (e.p.z - c.z) * cy + C.push.dist + 1.2) / 0.5)); if (over > 0) { swing -= Math.sign(off) * over * w; swingW += w; if (hot && d < 10) { this.alarm = Math.max(this.alarm, smooth(over / 0.4)); due -= Math.sign(off) * over * w; dueW += w; } }
      // One that stands between the lens and the hero hides both what it does and what is done to it: swing out from behind it.
      if (ahead < 0) { const b = Math.atan2(right, -ahead), hid = (0.85 - Math.abs(b)) * smooth((this.len.x + 0.6 + ahead) / 1.2); if (hid > 0) { const g = (b < 0 ? -1 : 1) * hid * w; swing -= g; swingW += w; if (hot && d < 7) { this.alarm = Math.max(this.alarm, smooth(hid / 0.4)); due -= g; dueW += w; } } }
    }
    this.throng = Math.hypot(mx, mz) > 1.1 ? yawOf(mx, mz) : null;
    const grip = S(this.grip, rolling ? 1 : 0, 0.3), hold = 1 - grip;
    this.steer(sim, dt, sp, pair, soar, mark, /* A blow on its way from outside the picture is not averaged away by those already in it. */ fighting ? lerp(swingW ? swing / swingW : 0, dueW ? due / dueW : 0, this.alarm) : null, hint, p, dueW ? due / dueW * this.alarm : 0);

    const own = st === 'attack' || st === 'dodge' || st === 'hurt' || pair ? 0.25 : 1; // a lunge is not a journey
    const flung = st === 'air' && (P.air.fling > 0 || P.air.stoop !== null || !!P.air.swing || !!P.air.wheel || !!P.air.slide), fold = S(this.fold2, P.air.slide ? smooth((P.air.slide.sp - 6) / 8) * 0.8 : P.air.wheel ? smooth((P.air.wheel.sp - 9) / 6) : P.air.swing ? 0.5 : flung || st === 'fly' && Math.hypot(P.vel.x, P.vel.y, P.vel.z) > 14 ? 1 : 0, 0.22), rolls = S(this.leanIn, (st === 'fly' || P.air.wheel || P.air.slide) && !calm ? P.lean : 0, 0.3) * C.fly.roll;
    const F = diving ? C.dive : this.flank !== null && st === 'air' && !flung ? C.flank : P.air.swing ? C.swing : P.air.wheel ? C.glide : P.air.slide ? C.slide : climbing ? C.climb : pair ? C.duel : soar ? C.air : mark ? C.lock : fighting && !flung ? C.fight : won ? C.won : st === 'fly' || flung ? C.fly : C.run, u = diving ? clamp(P.t / P.move!.dur, 0, 1) : 0;
    const held = S(this.taking, P.hand && (P.hand.phase === 'take' || P.hand.phase === 'hold') && !pair && F !== C.climb && F !== C.dive && F !== C.fly ? P.hand.element === 'foe' ? 0 : 1 - crowd : sim.warrior.aiming ? 1 : 0, 0.22);
    const near = pair ? clamp(need, F.dist + (pair.spawn.kind === 'brute' ? 1.1 : 0), C.lockMax) : soar ? F.dist : mark ? clamp(Math.max(need, F.dist + Math.max(0, Math.hypot(fx, fz) / 3 - 3) * 0.14, mark.spawn.kind === 'brute' ? 4.3 : 0), F.dist, C.lockMax) : F === C.fly ? F.dist - fold * C.fly.fold : fighting ? clamp(need, F.dist + crowd * C.crowd.dist, Math.min(C.fightMax, /* with one or two left the men are what there is to see, and not the wood round them; unless one of them is about to strike from outside the picture */ lerp(C.few + 0.7 * Math.max(0, about - 2), C.fightMax, this.alarm)) - crowd * 0.2) : F.dist + (F === C.run ? sp * 0.09 : 0);
    const weight = this.heft(P.vel, st === 'ground' || st === 'air' ? (1 - held) * hold * (mark ? C.heft.lock : fighting ? C.heft.fight : 1) : 0, calm, dt);
    const asked = lerp(S(this.want, diving ? near : hint?.dist !== undefined ? (fighting ? Math.max(near, hint.dist) : hint.dist) : near, diving ? 0.22 : C.frame), 2.7, after) + held * C.aim.dist + weight.trail - push * C.push.dist * (1 - 0.35 * crowd), want = Math.max(asked, C.crowd.least * smooth(crowd * 5)), high = S(this.high, diving ? 0 : hint?.height ?? 0, C.frame) * (1 - after), side = (S(this.side, F.side * (F === C.fight ? this.hand * smooth((this.len.x + 0.6) / 3) : 1), C.frame) + (held * C.aim.side + crowd * C.crowd.side) * this.hand + S(this.wide, fighting && !pair && !soar ? C.close.side * (1 - this.alarm) * this.upon(sim, p) * this.hand * /* the nearer the lens, the shorter the step, or he slides out at the edge of the picture */ clamp(((this.len.x - 0.9) * C.close.edge - F.side) / C.close.side, 0, 1) : 0, C.close.time)) * hold, up = lerp(S(this.up, F.up, C.frame) + (crowd * C.crowd.up + pack * C.crowd.over) * (1 - push * 0.4) + high, C.hub - C.height, grip);
    // In a dive the view tips over the edge, holds on the drop, then lifts to meet the ground.
    const tilt = S(this.tilt, (calm ? 0.4 : 1) * (diving ? -0.95 * smooth(u / 0.3) * (1 - 0.6 * smooth((u - 0.75) / 0.25)) : -0.4 * smooth((this.fallV - 8) / 12)), diving ? 0.2 : 0.32);
    const fall = diving ? smooth(u / 0.5) : 0, base = this.opts.fov, open = calm ? 0 : pair ? C.fovDuel : diving ? C.fovDive * (0.25 + 0.75 * fall) : Math.max(own * C.fovRun * smooth((sp - 4.4) / 3.2), C.fovFall * smooth((this.fallV - 7) / 12)) + (F === C.fly ? 0 : fighting || mark ? C.fovFight + crowd * C.crowd.fov : 0) + (calm ? 0 : fold * C.fly.fov);
    const T = sim.rites.dooms.meets.live.find(m => !m.over && (m.kind === 'bolt' || m.t < m.life - 0.3)), tower = S(this.tower, T && !diving ? smooth((Math.cos(Math.atan2(p.x - T.p.x, p.z - T.p.z) - this.yaw) - 0.2) / 0.5) : 0, 0.45);
    const fov = tower * 7 + S(this.fov, base + open, diving ? 0.25 : 0.34) + held * C.aim.fov + push * C.push.fov + S(this.wideFov, hint?.fov !== undefined ? hint.fov - base : 0, C.frame);

    // Pivot: a point by the shoulder that trails the body a little and leads its motion.
    // Nobody leads into a wall: the lead gives way as one comes up, before the pivot would have to be pulled out of it.
    const go = sp > 1 ? this.probe.hard({ x: p.x, y: p.y + C.head, z: p.z }, { x: P.vel.x / sp, y: 0, z: P.vel.z / sp }, 2.2, 0.3) / 2.2 : 1, ease = go < 1 ? 0.16 : 0.3;
    const lx = S(this.leadX, own * go * clamp(P.vel.x * C.lead, -C.leadMax, C.leadMax) * (calm ? 0.55 : 1), ease), lz = S(this.leadZ, own * go * clamp(P.vel.z * C.lead, -C.leadMax, C.leadMax) * (calm ? 0.55 : 1), ease);
    const fk = fw ? pair || soar ? 0.5 / fw : Math.min(0.4, C.focus / (Math.hypot(fx, fz) / fw + 1e-6)) / fw : 0, ox = S(this.focX, fx * fk, 0.45), oz = S(this.focZ, fz * fk, 0.45);
 /* A rush across the floor may outrun the lens by so much and no more. */ const tail = fighting && !pair && !this.fresh ? lerp(6, C.crowd.tail, crowd) : 99;
    const rise = S(this.rise, diving || flung && P.air.stoop !== null ? C.riseDive * (diving ? 1 : 0.5) : st === 'air' ? this.flank !== null ? C.riseHurled : lerp(C.riseAir, C.riseHurled, smooth((P.vel.y - 8.2) / 2.5)) : C.rise, st === 'air' && P.vel.y > 8.2 ? flung ? 0.03 : 0.08 : flung ? 0.03 : 0.2), slack = 0.13 * smooth(this.jolt) + S(this.loose, fighting || pair ? C.loose : st === 'ground' && !calm ? C.stroll : 0, 0.3) + C.crowd.rush * S(this.rush, fighting && !pair && st === 'attack' ? many > 0 ? smooth((sp - 4) / 4) : smooth((sp - 9) / 5) : 0, 0.07), X0 = S(this.x, p.x, C.follow + slack), Y = S(this.y, p.y, this.flank !== null && st === 'air' ? rise : Math.max(rise, C.rise + slack)), Z0 = S(this.z, p.z, C.follow + slack), far = Math.hypot(X0 - p.x, Z0 - p.z), hold0 = far > tail ? tail / far : 1, X = p.x + (X0 - p.x) * hold0, Z = p.z + (Z0 - p.z) * hold0; if (hold0 < 1) { this.x.limit(X, X); this.z.limit(Z, Z); }
    const lift = hold * S(this.lift, 0.45 * smooth((2 - this.len.x) / 1.4), 0.18), dip = this.punch.dip.step(dt, 11, 0.8);
    const press = -(P.lock ? 0.45 : 0.75) * lift / 0.45, vp = clamp((this.pitch + tilt) * hold + press, C.minPitch, C.maxPitch), syw = Math.sin(this.yaw), cyw = Math.cos(this.yaw), head = { x: p.x, y: p.y + C.head, z: p.z };
    // The boom hangs from where the smoothed body is, not the raw one, so a snap to a wall or ledge is absorbed. That
    // point trails along the path just walked, so it is clear; the check is for the rare corner cut.
    const lag = { x: X - head.x, y: Y + C.head - head.y, z: Z - head.z }, ll = Math.hypot(lag.x, lag.y, lag.z);
    if (ll > 1e-4) { const clear = this.probe.hard(head, { x: lag.x / ll, y: lag.y / ll, z: lag.z / ll }, ll, 0.28) / ll, stone = this.probe.hard(head, { x: lag.x / ll, y: lag.y / ll, z: lag.z / ll }, ll, C.pad + 0.02) / ll, k = this.fresh ? (this.tow.set(clear), clear) : (S(this.tow, clear, clear < this.tow.x ? 0.03 : 0.08), this.tow.limit(0, Math.max(clear, stone)), this.tow.x); /* a corner that comes between pulls it in, but not in one frame, and never through the stone */ head.x += lag.x * k; head.y += lag.y * k; head.z += lag.z * k; }
    // Pressed close, a lead would put the lens in front of the face, so it folds away with the boom.
    const g = smooth((this.len.x - 0.3) / 2.2) * hold, g2 = smooth((this.len.x - 1.3) / 1.9) * hold, q = { x: lx * g + ox * g2 + cyw * side, y: C.height - C.head + up + lift + dip, z: lz * g + oz * g2 - syw * side };
    // However hard the fight pulls to one side, the hero keeps his place in the picture; the shorter the boom, the less there is to give.
    const room = Math.tan(half) * 0.4 * Math.max(0.4, this.len.x), lat = (q.x + X - p.x) * cyw - (q.z + Z - p.z) * syw, out = Math.max(0, Math.abs(lat) - room), cut = hold * S(this.cut, Math.sign(lat) * out * out / (out + room * 0.5), 0.07); q.x -= cyw * cut; q.z += syw * cut; const ql = Math.hypot(q.x, q.y, q.z);
    const at = { ...head }, on = this.probe.carrier(p, P.climb ? P.climb.s : null), gx = P.vel.x + on.x, gy = P.vel.y + on.y, gz = P.vel.z + on.z, gl = Math.hypot(gx, gy, gz), /* Leaning on stone is not going anywhere. */ vl = this.went < 0.4 && gl < 8 ? 0 : gl, vn = { x: gx / (vl || 1), y: gy / (vl || 1), z: gz / (vl || 1) };
    // The feet stop the body before the head would meet the floor.
    const clearPath = vl < 0.5 ? 0 : this.probe.hard({ x: p.x, y: p.y + 0.4, z: p.z }, vn, vl * C.foresee[4], 0.33);
    /** The soft limit now and a few moments ahead along the player's path, as far as that path is open. */
    const foresee = (a: V3, n: V3, len: number, pad: number, k: number, folds = false) => {
      let m = this.probe.soft(a, n, len, pad, k);
      // The boom hangs from a body that is still catching up, most of all after a drop: look along the way it has yet to come.
      if (ll > 0.03) for (const u of [0.35, 0.7, 1]) { const b = { x: a.x - lag.x * u, y: a.y - lag.y * u, z: a.z - lag.z * u }; if (this.probe.gap(b.x, b.y, b.z) > pad) m = Math.min(m, this.probe.soft(b, n, m, pad, k)); }
      if (vl < 0.5 && !this.probe.moving) return m; const room = Math.min(clearPath, this.probe.hard(a, vn, vl * C.foresee[4], pad + 0.08));
      for (const t of C.foresee) {
        const o = Math.min(room, vl * t), b = { x: a.x + vn.x * o, y: a.y + vn.y * o, z: a.z + vn.z * o }; this.probe.ahead = t;
        // A mover forecast to be where the player will be is going to push them or stop them, so that forecast says nothing.
        if (!this.probe.moving || this.probe.gap(b.x, b.y, b.z) > pad) m = Math.min(m, this.probe.soft(b, n, m, pad, k)); else if (folds && t < 0.15) m = 0; /* but the shoulder's point draws in to him before it comes */ this.probe.ahead = 0; if (o === room && !this.probe.moving) break;
      }
      return m;
    };
    if (ql > 1e-4) {
      const n = { x: q.x / ql, y: q.y / ql, z: q.z / ql }, soft = foresee(head, n, ql, C.pivotPad, C.softPivot, true) / ql, hard = this.probe.hard(head, n, ql, C.pivotPad) / ql;
      /* a stone rolling in between folds it, but not in one picture, and never through the stone */ const stone = hard < this.reach.x ? this.probe.hard(head, n, ql, C.pad + 0.02) / ql : hard; S(this.reach, Math.min(soft, hard), hard < this.reach.x ? 0.03 : soft < this.reach.x ? 0.06 : 0.25); this.reach.limit(0, Math.max(hard, stone));
      // Where the shoulder looks out behind a corner and the head does not, he is seen past the head: the pivot, and what it trails behind him, folds in as far as it must at once, and comes out again slowly.
      const cp = Math.cos(vp), by = -Math.sin(vp), full = clamp(this.reach.x, 0, 1) * ql, sx = head.x - p.x + n.x * full, sy = head.y - p.y - C.head + n.y * full, sz = head.z - p.z + n.z * full, folds = (yaw: number) => {
        const bx = Math.sin(yaw) * cp, bz = Math.cos(yaw) * cp, open = (f: number) => this.probe.hard({ x: p.x + sx * f, y: p.y + C.head + sy * f, z: p.z + sz * f }, { x: bx, y: by, z: bz }, want, C.pad); let fold = 1;
        if (Math.hypot(sx, sy, sz) > 0.1 && open(1) < want * 0.7) { const most = Math.max(...[0.75, 0.5, 0.25, 0].map(open)); if (most > open(1) + 0.8) while (fold > 0 && open(fold) < most * 0.9) fold = Math.max(0, fold - 0.1); } return fold;
      }, fold = folds(this.yaw);
      // While the view swings of its own accord the corner is seen coming, and he begins to fold before he must.
      let soon = fold; if (!this.fresh && Math.abs(this.yawV) > 0.25) for (const t of [0.08, 0.16, 0.24]) soon = Math.min(soon, folds(this.yaw + this.yawV * t));
      if (this.fresh) this.fold.set(fold); else S(this.fold, soon, fold < this.fold.x ? 0.03 : soon < this.fold.x ? 0.1 : 0.3);
      const k = this.fold.x; at.x = p.x + sx * k; at.y = p.y + C.head + sy * k; at.z = p.z + sz * k;
    }

    // Measured from his head to the lens, whatever the pivot has done: in a crowd never nearer than this but for stone.
    const vx = at.x - p.x, vy = at.y - p.y - C.head, vz = at.z - p.z, vd = (vx * syw + vz * cyw) * Math.cos(vp) - vy * Math.sin(vp), least = C.crowd.least * smooth(crowd * 5), boom = Math.max(want, -vd + Math.sqrt(Math.max(0, vd * vd + least * least - vx * vx - vy * vy - vz * vz)));
    // Boom: ease in ahead of trouble, ease out slowly, and never pass a surface whatever the spring says.
    const cp = Math.cos(vp), d = { x: syw * cp, y: -Math.sin(vp), z: cyw * cp }, hard = Math.min(this.probe.hard(at, d, boom, C.pad), hint?.keep ? posts(hint.keep, at, d, boom) : boom), turning = (len: number) => {
      // The view is swinging of its own accord: look along where the boom will be, too, so that it is short before it meets the wall.
      if (Math.abs(this.yawV) > 0.25) for (const t of [0.07, 0.14, 0.22]) { const y = this.yaw + this.yawV * t; len = Math.min(len, this.probe.soft(at, { x: Math.sin(y) * cp, y: d.y, z: Math.cos(y) * cp }, len, C.pad + 0.03, C.soft)); } return len;
    }, easy = turning(Math.min(hard, foresee(at, d, boom, C.pad + 0.03, C.soft))), free = lerp(easy, hard, grip);
    // A stone rolling past close behind may take the last of the room at any moment. Then the lens goes right to the eyes and is slow to trust an opening.
    const tight = this.near = this.fresh || this.near > 1.5 ? free : Math.min(free, this.near + 12 * dt), soft = tight < 0.6 ? tight * smooth(tight / 0.6) : tight;
    // Nobody walks during a roll, so there is nothing to be swept into and the boom may use all the room there is.
    // The goal is never more than a stride away, which caps how sharply the pull can start.
    // Pushed by stone, it keeps the speed it was pushed at.
    const len0 = this.len.x; S(this.len, Math.max(soft, this.fresh ? 0 : this.len.x - 1.25), soft < this.len.x ? C.pullIn : this.len.x < least ? C.easeOut * 0.5 : C.easeOut); if (this.len.x > hard && dt > 0) { this.len.v = Math.min(this.len.v, Math.max(-12, (hard - len0) / dt)); this.len.x = hard; } this.len.limit(0.02, hard); const l = this.len.x;
    // Pinned with nobody steering: look for the more open side and swing that way.
    const pinned = smooth((lerp(2.4, C.crowd.least + 0.5, smooth(crowd * 5)) - l) / 1.4) * smooth((this.idle - 0.35) / 0.4);
    if (pinned > 0 && this.opts.autoAlign) { const room = (o: number) => this.probe.hard(at, { x: Math.sin(this.yaw + o) * cp, y: d.y, z: Math.cos(this.yaw + o) * cp }, 3, C.pad), a = room(0.7), b = room(-0.7); if (this.toward) this.side0 = this.toward; else if (Math.abs(a - b) > 0.25) this.side0 = a > b ? 1 : -1; S(this.avoid, this.side0 * 0.9 * pinned, 0.15); } else S(this.avoid, 0, 0.25);
    this.cam.position.set(at.x + d.x * l, at.y + d.y * l, at.z + d.z * l); if (grip < 0.01 && want < 9) this.absorb(at, dt); else this.was.length = 0;
    this.fade = smooth((1.25 - Math.hypot(this.cam.position.x - p.x, this.cam.position.y - p.y - C.head, this.cam.position.z - p.z)) / 0.75);
    // Squeezed up against the player the lens rides over the shoulder: it never aims so high that the body leaves the picture.
    const eye = this.cam.position, ahead = (eye.x - p.x) * syw + (eye.z - p.z) * cyw, below = Math.atan2(eye.y - p.y - 1.1, Math.max(0.1, ahead)), over = Math.max(0, vp + below - this.cam.fov * Math.PI / 360 * 0.88), aim = vp - over * Math.max(smooth((2.2 - l) / 0.6), hint?.look && hint.dist !== undefined && !climbing && !diving ? 1 : 0) * hold + (C.crowd.tilt + C.crowd.down * pack) * smooth(crowd * 1.6) * smooth((l - 1.4) / 1.6) * hold + tower * 0.13 * smooth((l - 1.4) / 1.6);
    this.shakeAndAim(sim, p, aim + weight.nod, dt, fov, fall, (calm ? 0 : hint?.roll ?? 0) + bank * hold + weight.lean - rolls); this.cornered(hint, p, at, l, dt); this.arrive(p, dt); this.staged(sim, p, hint?.shot ?? null, real); this.placed.copy(this.cam.position);
    this.fresh = false;
  }

  /** Backed into a corner by a beast, the boom has no room at all and the lens would end inside Dante's hood, looking at bare stone. Then it goes up and round to whichever side is open, and the view turns after it until the boom has room again. */
  private nook = { k: 0, t: 0, a: 0, e: 0.6, l: 3, d: { x: 0, y: 0, z: 0 }, v: new Vector3(), q: new Quaternion(), m: new Vector3() };
  private cornered(hint: CameraHint | null, p: V3, at: V3, l: number, dt: number) {
    const N = this.nook, on = !!hint?.keep && !hint.shot, high = on ? hint!.keep!.high ?? 0 : 0, ask = on ? Math.max(smooth((2.7 - l) / 1.2), smooth((high - 0.4) / 0.3)) : 0; if (ask > 0.6) N.t = 1.1; else N.t -= dt; /* Once up it stays up a while: a lens that goes up and down is worse than either. */
    const want = on && N.t > 0 ? 1 : ask, c = this.cam, a0 = { x: p.x, y: p.y + C.head, z: p.z };
    const room = (a: number, e: number) => { const d = N.d, q = Math.cos(e); d.x = Math.sin(this.yaw + a) * q; d.y = Math.sin(e); d.z = Math.cos(this.yaw + a) * q; return this.probe.hard(a0, d, 4.6 + high * 1.6, C.pad); };
    // Never from beyond the beast, or there is only its flank to see.
    const behind = (d: V3) => { let m = 0; if (on) for (const q of hint!.keep!.p) { const x = q.x - p.x, z = q.z - p.z; m = Math.max(m, (x * d.x + z * d.z) / (Math.hypot(x, z) || 1)); } return Math.max(0, m - 0.15); };
    if (want > 0 && (N.k < 0.02 || room(N.a, N.e) < 1.2)) { let best = -9; for (const e of high > 0.5 ? STEEP : LOW) for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) { const s = room(a, e) - Math.abs(a) * 0.5 - e * 0.9 - behind(N.d) * (1.4 + high * 1.8); if (s > best) { best = s; N.a = a; N.e = e; } } if (N.k < 0.02) N.l = Math.max(1.6, room(N.a, N.e)); }
    N.k = this.fresh ? want : N.k + (want - N.k) * (1 - Math.exp(-dt * (want > N.k ? 16 : 5))); if (N.k < 0.01) { N.k = 0; return; }
    const r = room(N.a, N.e); N.l = Math.min(r, N.l + (r - N.l) * (1 - Math.exp(-dt * 8))); N.v.set(a0.x + N.d.x * N.l, a0.y + N.d.y * N.l, a0.z + N.d.z * N.l); const k = smooth(N.k), b = hint?.look, /* a thing far off may turn his head, but not lift Dante out of the picture */ w = b ? Math.min(0.16, 0.3 * N.l / Math.max(1, Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z))) : 0; N.q.copy(c.quaternion);
    c.position.lerp(N.v, k); c.lookAt(N.m.set(lerp(p.x, b?.x ?? 0, w), lerp(p.y + 1.1, b?.y ?? 0, w), lerp(p.z, b?.z ?? 0, w))); c.rotateY(this.tremor.y); c.rotateX(this.tremor.x); c.quaternion.slerp(N.q, 1 - k);
    const turn = clamp(N.a, -1, 1) * Math.min(1, dt * 1.8) * k; this.yaw += turn; this.turned += turn; N.a -= turn;
    this.fade = smooth((1.25 - Math.hypot(c.position.x - p.x, c.position.y - p.y - C.head, c.position.z - p.z)) / 0.75); void at;
  }

  /** The staged shot in progress. `k`: how far it has the picture. `eo` and `ao`: what is left of the last jump of the lens and of what it looks at, dying away, so that two shots without a cut between them are one move. */
  private take = { k: 0, live: false, glance: false, cut: undefined as number | undefined, /** How far the horizon has turned over, radians. */ roll: 0, eye: new Vector3(), at: new Vector3(), fov: 50, eo: [new Spring(), new Spring(), new Spring()], ao: [new Spring(), new Spring(), new Spring()], q: new Quaternion(), q2: new Quaternion(), e: new Vector3(), a: new Vector3(), ve: new Vector3(), va: new Vector3(), home: new Vector3() };
  private tremor = { x: 0, y: 0, z: 0 };
  /** A guardian leads the play view, and how far the stick has leaned it round Dante and up, radians. */ private led = false; private leant = { x: 0, y: 0 }; private lent = { x: new Spring(), y: new Spring() };
  /** A shot asked for by a guardian takes the picture from the play camera, which goes on working underneath, and gives it back. */
  private staged(sim: Sim, p: V3, s: NonNullable<CameraHint['shot']> | null, dt: number) {
    const F = this.take, cam = this.cam; STAGED.k = s && !s.play || !s && F.k > 0.6 && !this.led ? 1 : 0; this.led = !!s?.play; if (!s && F.k <= 0) { F.live = false; if (cam.near !== C.near) { cam.near = C.near; cam.updateProjectionMatrix(); } return; }
    if (s) {
      // Dante is drawn between two ticks and the shot is given at the last of them: what follows him closely takes the same step back.
      const P = sim.player.p, w = clamp(1 - (Math.hypot(s.eye.x - P.x, s.eye.y - P.y, s.eye.z - P.z) - 12) / 25, 0, 1), dx = (p.x - P.x) * w, dy = (p.y - P.y) * w, dz = (p.z - P.z) * w; F.e.set(s.eye.x + dx, s.eye.y + dy, s.eye.z + dz); F.a.set(s.at.x + dx, s.at.y + dy, s.at.z + dz); if (s.rider) { const A = SADDLE.at; F.e.x += A.x; F.e.y = Math.max(F.e.y + A.y, F.e.y - 1.5); F.e.z += A.z; F.a.x += A.x; F.a.y += A.y; F.a.z += A.z; }
      const L = this.leant, N = this.lent, turn1 = angDiff(L.x, 0); /* once round is nowhere */ N.x.x += turn1 - L.x; L.x = turn1; const l0 = N.x.x; if (!s.play || !s.play.free && this.idle > 0.9) { const k = Math.exp(-dt * (s.play ? 1.6 : 5)); L.x *= k; L.y *= k; } if (this.fresh) L.x = L.y = 0; N.x.to(L.x, 0.07, dt); N.y.to(L.y, 0.07, dt); const lean = N.x.x - l0;
      if (Math.abs(N.x.x) + Math.abs(N.y.x) > 1e-4) for (const q of [F.e, F.a]) { const x = q.x - p.x, z = q.z - p.z, c = Math.cos(N.x.x), n = Math.sin(N.x.x); q.x = p.x + x * c + z * n; q.z = p.z - x * n + z * c; if (q === F.e) { const h = Math.hypot(x, z), y = q.y - p.y - 1.1, a = Math.atan2(y, h), e = clamp(a - N.y.x, Math.min(a, 0), 1.2), R = Math.hypot(h, y), k = R * Math.cos(e) / (h || 1); q.x = p.x + (q.x - p.x) * k; q.z = p.z + (q.z - p.z) * k; q.y = p.y + 1.1 + R * Math.sin(e); } }
      const cut = F.live && s.cut !== F.cut; if (cut) this.jumped = true; const first = !F.live || cut; if (this.fresh && !F.live || cut || s.glance) F.k = 1; F.cut = s.cut;
      const near = lerp(300, Math.hypot(s.eye.x - P.x, s.eye.y - P.y, s.eye.z - P.z), w * w); this.join(F.e, F.eye, F.ve, F.eo, first, dt, 0.4 * near); this.join(F.a, F.at, F.va, F.ao, first, dt, 0.12 * near); F.fov = first ? s.fov : F.fov + (s.fov - F.fov) * (1 - Math.exp(-dt * 6)); F.roll = this.opts.reducedMotion ? 0 : first ? s.roll ?? 0 : F.roll + ((s.roll ?? 0) - F.roll) * (1 - Math.exp(-dt * 2.6)); F.live = true; F.glance = !!s.glance; F.k = Math.min(1, F.k + dt / 0.35);
      // The play camera comes round behind it, so that giving back is a step and not a spin, and the stick means what the eye sees.
      if (F.k >= 1 && (!s.glance || s.turn)) { const fx = F.at.x - F.eye.x, fz = F.at.z - F.eye.z, d = angDiff(yawOf(fx, fz), this.yaw); this.yaw += d; this.turned += d - lean; this.yawV = this.pitchV = 0; this.pitch = clamp(Math.atan2(F.at.y - F.eye.y, Math.hypot(fx, fz)) * 0.5, -0.4, 0.3); if (!s.play) this.idle = 9; }
    } else { F.k = this.fresh || F.glance ? 0 : Math.max(0, F.k - dt / 0.7); if (F.k <= 0) { F.live = false; return; } }
    const k = smooth(F.k), T = this.tremor, was = cam.fov; F.home.copy(cam.position); F.q.copy(cam.quaternion); F.e.set(F.eye.x + F.eo[0].x, F.eye.y + F.eo[1].x, F.eye.z + F.eo[2].x); F.a.set(F.at.x + F.ao[0].x, F.at.y + F.ao[1].x, F.at.z + F.ao[2].x);
    cam.position.copy(F.e); cam.lookAt(F.a); cam.rotateY(T.y); cam.rotateX(T.x); cam.rotateZ(T.z + F.roll); F.q2.copy(cam.quaternion); this.lens(F.fov); cam.position.lerpVectors(F.home, F.e, k); cam.quaternion.copy(F.q).slerp(F.q2, k); cam.fov = lerp(was, cam.fov, k); /* Nothing stands between a staged lens and Dante: not a slab, not a lock of the mane. */ cam.near = k > 0.8 ? clamp(Math.hypot(cam.position.x - p.x - SADDLE.at.x, cam.position.y - p.y - SADDLE.at.y - 1, cam.position.z - p.z - SADDLE.at.z) - 1.7, C.near, 0.6) : C.near; cam.updateProjectionMatrix();
    this.fade = Math.max(this.fade * (1 - k), smooth((0.95 - Math.hypot(cam.position.x - p.x, cam.position.y - p.y - C.head, cam.position.z - p.z)) / 0.3)); this.was.length = 0;
  }
  /** Carries a point on from where it was. Further off than its own motion explains, and it is another shot: the difference is kept and let go of slowly. */
  private join(now: Vector3, was: Vector3, v: Vector3, o: Spring[], first: boolean, dt: number, most: number) {
    const dx = now.x - was.x, dy = now.y - was.y, dz = now.z - was.z;
    if (first) { for (const s of o) s.set(0); v.set(0, 0, 0); }
    else if (dt > 0) { const ex = dx - v.x * dt, ey = dy - v.y * dt, ez = dz - v.z * dt; if (Math.hypot(ex, ey, ez) > 0.3 + 14 * dt + Math.hypot(v.x, v.y, v.z) * Math.min(dt, 0.05)) { o[0].x -= ex; o[1].x -= ey; o[2].x -= ez; } else v.set(dx / dt, dy / dt, dz / dt); for (const s of o) s.to(0, 0.42, dt);
      // It may trail a man who is flung, but never lose him.
      const l = Math.hypot(o[0].x, o[1].x, o[2].x); if (l > most) for (const s of o) s.x *= most / l; }
    was.copy(now);
  }

  /** A sudden change of speed, whatever caused it, is taken up by a little give in the boom and let out again: the lens has weight. The line of sight may pass close by a corner on the way; the lens itself keeps its distance. */
  private absorb(at: V3, dt: number) {
    const c = this.cam.position, now = { x: c.x, y: c.y, z: c.z }, [a, b] = this.was, G = this.give; if (this.fresh || !a) { this.was = [now]; for (const s of G) s.set(0); return; } if (dt <= 0) return;
    if (b) {
      /* Speeds, not steps: frames are never quite the same length. */ const q = this.wasDt || dt, j = [(now.x - b.x) / dt - (b.x - a.x) / q, (now.y - b.y) / dt - (b.y - a.y) / q, (now.z - b.z) / dt - (b.z - a.z) / q], n = Math.hypot(...j), most = 1.6, k = n > most ? 1 - most / n : 0; G.forEach((s, i) => { s.v -= j[i] * k; s.to(0, 0.18, dt); });
      const o = { x: now.x + G[0].x - at.x, y: now.y + G[1].x - at.y, z: now.z + G[2].x - at.z }, l = Math.hypot(o.x, o.y, o.z) || 1;
      if (Math.abs(G[0].x) + Math.abs(G[1].x) + Math.abs(G[2].x) > 1e-4) { let u = Math.max(0.02, this.probe.hard(at, { x: o.x / l, y: o.y / l, z: o.z / l }, l, 0.05)) / l; const clear = (k: number) => this.probe.gap(at.x + o.x * k, at.y + o.y * k, at.z + o.z * k) >= C.pad; if (!clear(u)) { const n = this.probe.hard(at, { x: o.x / l, y: o.y / l, z: o.z / l }, l, C.pad) / l; let a = Math.min(n, u), z = u; for (let i = 0; i < 6; i++) { const m = (a + z) / 2; if (clear(m)) a = m; else z = m; } u = Math.max(0.02 / l, a); } c.set(at.x + o.x * u, at.y + o.y * u, at.z + o.z * u); if (u < 1) { G[0].x = c.x - now.x; G[1].x = c.y - now.y; G[2].x = c.z - now.z; } }
    }
    this.was = [b ?? a, now]; this.wasDt = dt;
  }
  /** Swing behind the player when they are not steering the view themselves. */
  /** What the level says is worth looking at from here. Its own object, so nothing is made each frame. */
  private seen: CameraHint = {};
  /** While a peril of the flight waits for his answer the lens stands in front of him, low, and looks back: there he is, and there she is over him. */
  private perilous(sim: Sim): CameraHint | null {
    const n = sim.perils.now; if (!n || this.opts.reducedMotion || sim.perils.left > 0.78 || sim.perils.left < (n.peril.kind === 'brink' ? -1 : -0.24)) return null; const P = sim.player.p, fx = -Math.sin(n.yaw), fz = -Math.cos(n.yaw), side = n.peril.side, tree = n.peril.kind === 'trunk', on = tree ? 9 : 5.6, off = tree ? 1.8 : 2.2;
    // Off the height at his side: from before him and below, up past him to the edge it comes from.
    if (!n.peril.chase) { const ux = -fz * side, uz = fx * side, y = P.y + 0.7, d = 5; return { shot: { eye: { x: P.x + fx * d - ux * 2, y, z: P.z + fz * d - uz * 2 }, at: { x: P.x + ux * 1.7, y: P.y + 3.1, z: P.z + uz * 1.7 }, fov: 70, cut: 500 + n.peril.id.charCodeAt(n.peril.id.length - 1), glance: true } }; }
    // At the brink: from out over the drop, level with the lip. He comes off it into the picture, and behind him so does she.
    if (n.peril.kind === 'brink') { const A = this.lip; if (A.of !== n) { const L = sim.perils.lip(n); A.of = n; A.x = L.x + fx * 5.6 + fz * side * 2.3; A.y = L.y + 0.6; A.z = L.z + fz * 5.6 - fx * side * 2.3; A.lx = L.x - fx; A.lz = L.z - fz; }
      return { shot: { eye: { x: A.x, y: A.y, z: A.z }, at: { x: P.x * 0.45 + A.lx * 0.55, y: P.y * 0.12 + n.from.y * 0.88 + 1.9, z: P.z * 0.45 + A.lz * 0.55 }, /* close on him as he comes, and wide for her */ fov: 34 + 28 * Math.min(1, Math.max(0, (0.5 - sim.perils.left) / 0.45)), cut: 999, glance: true } }; }
    const x = P.x + fx * on + fz * side * off, z = P.z + fz * on - fx * side * off, g = sim.world.ground(x, z, P.y + 1.5, 0.2), y = Math.min(P.y + 1.8, Math.max(P.y - 2.6, g ? g.y : P.y) + (tree ? 1.7 : 0.4));
    return { shot: { eye: { x, y, z }, at: { x: P.x - fx * 1.5, y: P.y + (tree ? 1.9 : 2.5), z: P.z - fz * 1.5 }, fov: tree ? 46 : 62, cut: n.peril.id.length + n.peril.side * 100, glance: true } };
  }
  /** High on a wall, while the player leaves the view alone: from above him and to one side, down past him to what he would fall on. The stick goes on meaning what it meant. */
  private sheer(sim: Sim, v: { id: string; zone: { c: V3; h: V3 }; dist?: number }): CameraHint | null {
    const P = sim.player, c = P.climb; if (!c || P.state !== 'climb' || !v.dist || this.opts.reducedMotion || this.idle < 0.6 || P.p.y < v.zone.c.y - v.zone.h.y + 2.4) return null;
    const side = v.id.charCodeAt(v.id.length - 1) % 2 ? 1 : -1, tx = -c.nz * side, tz = c.nx * side; let out = 4.6, off = 4.2, up = 5.2, eye = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 4; i++, out *= 0.85, off *= 0.8, up *= 0.6) { eye = { x: P.p.x + c.nx * out + tx * off, y: P.p.y + up, z: P.p.z + c.nz * out + tz * off }; if (this.probe.gap(eye.x, eye.y, eye.z) > 0.5) break; if (i === 3) return null; }
    return { shot: { eye, at: { x: P.p.x - tx * 1.4, y: P.p.y - 1.2, z: P.p.z - tz * 1.4 }, fov: 58, cut: 7000 + v.id.charCodeAt(v.id.length - 1), glance: true } };
  }
  private lip = { of: null as object | null, x: 0, y: 0, z: 0, lx: 0, lz: 0 };
  private view(sim: Sim) { const q = this.perilous(sim); if (q) return q; const v = sim.level.views?.find(q => inZone(sim.player.p, q.zone) && (!q.after || sim.fired.has(q.after) || sim.seenScenes.has(q.after))); if (!v) return null; const down = this.sheer(sim, v); if (down) return down; this.seen.look = v.at; this.seen.dist = v.dist; this.seen.fov = v.fov; return this.seen; }
  /** Seconds it stays with him yet after a fight, while he stands where he won it. */ private fought = 0;
  /** Running up a wall he will come off it backwards, and the lens behind him would have him in its face: so it goes round to where wall and leap are both seen from the side, chosen once, and stays there until he has hold of something. */
  private flank: number | null = null; private spot = ''; /** The way that wall faces: another wall is another choice. */ private faces = { x: 0, z: 0 };
  private scales(sim: Sim, p: V3, dt: number): boolean {
    const P = sim.player, W = P.state === 'air' ? P.air.wall : null; if (P.state !== 'air' || !W && P.air.soar === '') { this.flank = null; this.spot = ''; return false; } if (W && (W.ax || W.az)) { this.flank = null; this.spot = ''; return false; }
    // Chosen at each wall and each leap, for where he will be in a moment as well as for where he is.
    const now = W ? `${W.nx} ${W.nz}` : P.air.soar; if (now !== this.spot && (W || this.flank !== null)) {
      if (W) { this.faces.x = W.nx; this.faces.z = W.nz; } const n = this.faces, from = { x: p.x + n.x * 0.3, y: p.y + 1.6, z: p.z + n.z * 0.3 }, go = W ? { x: n.x, y: 4, z: n.z } : { x: P.vel.x * 0.4, y: P.vel.y * 0.4, z: P.vel.z * 0.4 }, gl = Math.hypot(go.x, go.y, go.z) || 1, open = this.probe.hard(from, { x: go.x / gl, y: go.y / gl, z: go.z / gl }, gl * 1.8, 0.4) / gl; let top = -1e9, best = 0;
      for (const side of [1, -1]) for (const out of W ? [0.15, 0.4, 0.8] : [-0.8, -0.4, 0, 0.4]) { const x = n.z * side + n.x * out, z = -n.x * side + n.z * out, l = Math.hypot(x, z), d = { x: x / l, y: 0.12, z: z / l }, y = Math.atan2(d.x, d.z), room = [0, 1, 1.8].map(o => this.probe.soft({ x: from.x + go.x * Math.min(o, open), y: from.y + go.y * Math.min(o, open), z: from.z + go.z * Math.min(o, open) }, d, 5.5, C.pad + 0.03, C.soft)), k = room[0] * 0.5 + room[1] + room[2] * 0.7 - Math.abs(angDiff(y, this.yaw)) * 0.7 - Math.abs(out) * 0.3;  if (k > top) { top = k; best = y; } }
      this.flank = best;
    } this.spot = now;
    if (this.flank === null || this.opts.reducedMotion || !this.opts.autoAlign) return false; const free = smooth((this.idle - 0.15) / 0.3); this.turnTo(angDiff(this.flank, this.yaw), 0.02 - this.pitch, free, free, dt, C.flank.quick, C.flank.most); return true;
  }
  private steer(sim: Sim, dt: number, sp: number, pair: Enemy | null, soar: Enemy | null, mark: Enemy | null, fight: number | null, hint: CameraHint | null, p: V3, due = 0) {
    const P = sim.player; let yaw = 0, pitch = 0, wy = 0, wp = 0; const was = this.toward; this.toward = 0;
    if (sp > 1) this.heading = yawOf(P.vel.x, P.vel.z); if (fight === null) this.hand = 1;
    if (hint?.roll !== undefined) {
      // The world itself is turning and wants to be seen whole: find where the camera can stand that far off, once.
      if (hint.roll === 0 && (hint.dist ?? 0) > 9) this.vista ??= this.farthest(sim, p); this.turnTo(angDiff(this.vista ?? P.yaw, this.yaw), -this.pitch, 1, 2.5, dt); return;
    }
    this.vista = null;
    if (pair) {
      // Beside the pair rather than behind it, on whichever hand has room and is less far to go. Chosen once.
      if (!this.duel) {
        const a = { x: (p.x + pair.p.x) / 2, y: p.y + 1.3, z: (p.z + pair.p.z) / 2 }; let best = this.yaw, top = -1e9; const by = sim.enemies.filter(e => e !== pair && e.state !== 'dead' && e.state !== 'dormant' && e.state !== 'idle' && Math.hypot(e.p.x - p.x, e.p.z - p.z) < 6).map(e => yawOf(e.p.x - p.x, e.p.z - p.z));
        for (const o of [0.65, -0.65, 0.95, -0.95, 0.35, -0.35]) { const y = P.yaw + o, room = this.probe.hard(a, { x: Math.sin(y), y: 0.08, z: Math.cos(y) }, 4, 0.3), k = room * 1.2 - Math.abs(angDiff(y, this.yaw)) * 0.9 - (Math.abs(o) < 0.5 ? 0.6 : 0) - by.filter(b => Math.abs(angDiff(b, y)) > 1).length * 1.2; if (k > top) { top = k; best = y; } }
        this.duel = { yaw: best };
      }
      if (this.opts.reducedMotion) return; this.turnTo(angDiff(this.duel.yaw, this.yaw) * (1 - Math.min(1, Math.abs(due) * 2)) + due, -0.1 - this.pitch, 1, 2, dt, C.turnDuel); return;
    }
    this.duel = null; if (P.state !== 'climb') this.cling = 0;
    if (soar) { // Beside them, on the side with room that is less far to go. Chosen once; a hand on the view overrules it.
      if (this.beside === null) { const a = { x: (p.x + soar.p.x) / 2, y: p.y + 1.6, z: (p.z + soar.p.z) / 2 }, to = yawOf(soar.p.x - p.x, soar.p.z - p.z); let best = this.yaw, top = -1e9;
        for (const o of [C.air.turn, -C.air.turn, 0.6, -0.6]) { const y = to + o, room = this.probe.hard(a, { x: Math.sin(y), y: -0.1, z: Math.cos(y) }, 4.6, 0.3), k = room * 1.2 - Math.abs(angDiff(y, this.yaw)) * 0.9 - (Math.abs(o) < 1 ? 0.7 : 0); if (k > top) { top = k; best = y; } } this.beside = best; }
      if (this.opts.reducedMotion) return; const free = smooth((this.idle - 0.15) / 0.3); this.turnTo(angDiff(this.beside, this.yaw), (P.plunge ? C.air.down : C.air.pitch) - this.pitch, free, 2.2 * free, dt, C.air.quick); return;
    } this.beside = null; if (!mark) { this.round = 0; this.skirt.set(0); }
    if (this.scales(sim, p, dt)) return;
    if (mark) {
      // Turned so far that the foe stands a little right of the middle, clear of the hero's shoulder.
      const dx = mark.p.x - p.x, dz = mark.p.z - p.z, d = Math.max(0.9, Math.hypot(dx, dz)), t = C.aside * Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect; let a = 0;
      for (let i = 0; i < 4; i++) a = Math.asin(clamp((this.side.x + t * (this.len.x + d * Math.cos(a))) / d, 0, 0.58));
      const tall = mark.spawn.kind === 'brute' ? 1.9 : mark.spawn.kind === 'hound' ? 0.6 : 1.2, y = clamp(Math.atan2(mark.p.y + tall - p.y - C.height, d + this.len.x) * 0.8 + C.fightPitch + 0.03, -0.5, 0.35);
      // Where stone stands behind that line, the nearest one from which he is seen here and all the way to the foe: he will cross that ground in a tenth of a second, too fast to follow him round a corner. It is kept until another is clearly better.
      const goal = yawOf(dx, dz) + a, on = [0, 0.45, 0.9].map(u => ({ x: p.x + dx * u, y: p.y + 1.5, z: p.z + dz * u })); let best = this.round, top = -1e9;
      for (let i = -5; i <= 5; i++) { const o = i * 0.25, eye = { x: p.x + Math.sin(goal + o) * 3.3, y: p.y + 2.1, z: p.z + Math.cos(goal + o) * 3.3 };
        const open = on.map((h, n) => { if (n && this.probe.gap(h.x, h.y, h.z) < 0.3) return 1; const x = eye.x - h.x, y = eye.y - h.y, z = eye.z - h.z, l = Math.hypot(x, y, z); return this.probe.hard(h, { x: x / l, y: y / l, z: z / l }, l, 0.28) / l; }), k = 3 * open[0] + 1.6 * Math.min(open[1], open[2]) - Math.abs(o) * 0.8 - Math.abs(o - this.round) * 0.5; if (k > top) { top = k; best = o; } } this.round = best;
      if (dt > 0) this.skirt.to(best, 0.12, dt); this.turnTo(angDiff(goal + this.skirt.x, this.yaw), y - this.pitch, 1, 1, dt, C.turnLock + 3.5 * smooth((Math.abs(angDiff(yawOf(dx, dz), this.yaw)) - 0.5) / 0.7), 3.8); /* round at once to one who stands behind, yet never faster than the eye can follow */ return;
    }
    // A thing worth looking at, but never one behind the view: that would whip the player round.
    if (hint?.look && this.opts.autoAlign && this.idle > 0.4) {
      const dx = hint.look.x - p.x, dz = hint.look.z - p.z, d = Math.hypot(dx, dz), off = angDiff(yawOf(dx, dz), this.yaw);
      if (d > 1.5 && Math.abs(off) < 1.9) { this.turnTo(off + (hint.dist !== undefined ? this.room(p, this.yaw + off) : 0), clamp(Math.atan2(hint.look.y - p.y - C.height, d + this.len.x) * 0.7, -0.5, 0.45) - this.pitch, 1, 1, dt); return; }
    }
    if (!this.opts.autoAlign && fight === null) { this.yawV = this.pitchV = 0; return; }
    let brink: Leap | null = null;
    if (P.state === 'dive' && P.dive) { if (this.idle > 0.2) { yaw = angDiff(P.yaw, this.yaw); wy = 1; pitch = C.pitch - this.pitch; wp = 1; } }
    else if (fight === null && P.state === 'ground' && Math.hypot(P.vel.x, P.vel.z) < 2 && (brink = offered(sim))) { // Where a leap of faith can be made he is shown what will catch him: the lens leans over with him.
      if (this.idle > 0.3) { const o = outward(brink), far = Math.hypot(brink.to.x - p.x, brink.to.z - p.z) + this.len.x; yaw = angDiff(yawOf(o.x - p.x, o.z - p.z), this.yaw); wy = Math.abs(yaw) < 1.3 ? 0.7 : 0; pitch = clamp(Math.atan2(brink.to.y - p.y - C.head, far) + 0.06, -1.1, C.pitch) - this.pitch; wp = 1; }
    } else if (P.state === 'climb' && P.climb) { if (this.idle > 0.9) { // From one side and a little under him: his own shape, the way up and the sky over it, and not a blank wall with a back on it.
        const wall = yawOf(-P.climb.nx, -P.climb.nz), eye = { x: p.x, y: p.y + C.head, z: p.z }, room = (o: number) => this.probe.hard(eye, { x: Math.sin(wall + o), y: -0.1, z: Math.cos(wall + o) }, 4, C.pad); if (!this.cling) { const l = room(-C.cling), r = room(C.cling), now = angDiff(this.yaw, wall); this.cling = Math.abs(l - r) > 0.8 ? (r > l ? 1 : -1) : now < 0 ? -1 : 1; }
        yaw = angDiff(wall + this.cling * C.cling * smooth((room(this.cling * C.cling) - 1.6) / 1.4), this.yaw); wy = 0.8; pitch = 0.1 - this.pitch; wp = 0.8; } }
    else if (fight !== null) { if (this.opts.autoAlign) { const e = this.choose(sim, p, dt); const thick = this.mass.x, over = sim.enemies.some(q => q.wing?.up && q.state !== 'dead' && Math.hypot(q.p.x - p.x, q.p.z - p.z) < 15); yaw = e ? this.slant(sim, e, p, fight) : fight;
      // Those who have gone up to mend: a glance after them when they go, and all the way while he rises.
      const nest = sim.enemies.find(q => q.wing?.up && q.wing.mode === 'nest' && q.state !== 'dead' && (P.state === 'air' || q.wing.t > 0.6 && q.wing.t < 3) && q.p.y > p.y - 2 && Math.hypot(q.p.x - p.x, q.p.z - p.z) < 18); if (nest) yaw = angDiff(yawOf(nest.p.x - p.x, nest.p.z - p.z), this.yaw);
      // Among many the picture is of all of them: it turns slowly toward where the most are, and no longer follows each blow.
      if (thick > 0.05) { const g = this.throng === null ? 0 : angDiff(this.throng, this.yaw), all = Math.sign(g) * Math.max(0, Math.abs(g) - 0.45); yaw = lerp(yaw, all * 0.8 + fight * 0.35, clamp(thick * 1.6, 0, 1) * (1 - this.alarm * 0.7)); }
      // Between two foes he runs to the next, and the view goes with him.
      if (sp > 4.4 && !P.act && (!e || Math.hypot(e.p.x - p.x, e.p.z - p.z) > 4)) { const h = angDiff(this.heading, this.yaw); if (Math.abs(h) > 0.5) yaw = lerp(yaw, h, 0.7 * (1 - this.alarm) * (1 - smooth((Math.abs(h) - 2.5) / 0.5))); }
      /* While the hand is still on the view it is only leaned on, and only for the last few degrees. */ wy = Math.max(smooth((this.idle - 0.15) / 0.3), e && Math.abs(yaw) < 0.7 && Math.abs(yaw) > 0.02 ? (P.act ? lerp(1, 0.45, this.alarm) : 0.45) : 0); /* Nearly half round, either way is as short: go on the way begun. */ if (Math.abs(yaw) > 2.75 && was) yaw = was * Math.abs(yaw); this.toward = Math.abs(yaw) > 0.4 ? Math.sign(yaw) : 0; pitch = (nest ? clamp(Math.atan2(nest.p.y - p.y - C.height, Math.hypot(nest.p.x - p.x, nest.p.z - p.z) + this.len.x) * 0.75, C.fightPitch, 0.5) : C.fightPitch + thick * C.crowd.pitch * (over ? 0.3 : 1) + (over ? C.over : 0)) - this.pitch; wp = 0.7 * wy; } }
    else if (this.idle > 0.7 && (sp > (sim.can('sprint') ? 5.2 : 3) || P.state === 'move')) { // where he may not run, his walk is the way he goes
      // Running at the camera is a choice, so the pull fades out before the view would have to flip.
      yaw = angDiff(this.heading, this.yaw); wy = 1 - smooth((Math.abs(yaw) - 2.1) / 0.7); pitch = C.pitch - this.pitch; wp = 0.6;
    }
    // The counter has gone in: the lens comes round without haste to where he falls. At its usual speed the wood flies past; held still, Dante hides him.
    if (fight !== null && P.act?.id === 'riposte' && sim.enemies.some(o => o.id === P.act!.foe && o.state === 'dead')) wy *= lerp(0.5, 1, this.alarm);
    if (this.idle > 0.35 && Math.abs(this.avoid.x) > 0.02) { const k = Math.min(1, Math.abs(this.avoid.x)); yaw = yaw * wy * (1 - k) + this.avoid.x; wy = 1; }
    this.turnTo(yaw, pitch, wy, wp, dt, C.turnFight * (fight === null ? 1 : 1 - (1 - C.crowd.turn) * this.mass.x * (1 - this.alarm)) + (fight === null ? 0 : 1.6 * this.alarm + (P.act ? 1 - this.alarm : 0)), 2.5);
  }
  /** With a wall at the hero's back the lens would end up inside his head: how far round it has to stand to have room, on the side it began with. */
  private room(p: V3, yaw: number) {
    const at = { x: p.x, y: p.y + C.head, z: p.z }, one = (o: number) => this.probe.hard(at, { x: Math.sin(yaw + o), y: 0.12, z: Math.cos(yaw + o) }, 4, C.pad + 0.1), free = (o: number) => Math.min(one(o - 0.3), one(o), one(o + 0.3)); if (free(0) > (this.bend ? 3.4 : 2.6)) { this.bend = 0; return 0; }
    let best = 0, top = 0; for (const o of [0.5, 0.85, 1.2, 1.6]) for (const s of [1, -1]) { const k = Math.min(3.2, free(o * s)) - o * 0.5 + (s === this.bend ? 0.7 : 0); if (k > top + 0.05) { top = k; best = o * s; } } this.bend = Math.sign(best); return best;
  }
  /** The heading a stick is read by. On a wall that he is watched from one side of, up is still up. */
  squared(P: { state: string; climb: { nx: number; nz: number } | null }) { if (P.state !== 'climb' || !P.climb) return this.yaw; const w = yawOf(-P.climb.nx, -P.climb.nz); return Math.abs(angDiff(w, this.yaw)) < C.cling + 0.35 ? w : this.yaw; }
  /** Which side of a wall he is watched from as he climbs it: -1, 1, or not yet chosen. */ private cling = 0;
  private bend = 0; /** How fast he has really been moving, whatever his legs say. */ private went = 0;
  private vista: number | null = null;
  /** The foe the picture is composed for, and how long it still is after the blow. */
  private subject = { id: '', t: 0 }; /** The shoulder looked over: 1 is the right. */ private hand = 1; /** 0 to 1: a blow is coming from outside the picture, and to show it matters more than how this one looks. */ private alarm = 0; /** 0 to 1: someone near enough to strike next stands outside the picture. */ private astray = 0; /** Which way round the fight is wanted: against a wall the view slides off that way. */ private toward = 0;
  /** Radians the view has turned by itself, not by the player's hand, since the start. The controls use it to keep a held stick pointing where it was pushed. */
  turned = 0;
  /** Whoever is being struck, or whoever the next blow would go to: chosen before the blow, so the view has already come round when it lands. */
  private choose(sim: Sim, p: V3, dt: number): Enemy | null {
    const P = sim.player, S = this.subject; S.t -= dt; let best: Enemy | null = null, top = 1e9;
    if (P.act?.foe) { S.id = P.act.foe; S.t = 1; }
    for (const e of sim.enemies) {
      if (e.state === 'dead' && !(S.id === e.id && S.t > 0.55) || e.state === 'dormant' || e.state === 'idle') continue; const dx = e.p.x - p.x, dz = e.p.z - p.z, d = Math.hypot(dx, dz); const hot = e.state === 'windup' || e.state === 'strike'; const wing = hot && !!e.wing?.up; if (d > (wing ? 13 : hot ? 10 : 6) || Math.abs(e.p.y - p.y) > (wing ? 7 : 2.5)) continue;
      const k = d + 1.2 * Math.abs(angDiff(yawOf(dx, dz), P.yaw)) - (S.id === e.id ? S.t > 0 && (P.act || e.state !== 'dead') ? 50 : 1.6 : 0) - (hot ? 3 : 0); if (k < top) { top = k; best = e; }
    }
    if (best && best.id !== S.id) { S.id = best.id; S.t = 0.5; } return best;
  }
  /** The least angle off the line to a foe at which the hero, over this shoulder, no longer stands in front of it, and it is near the middle of the picture. */
  private clear(e: Enemy, d: number) {
    const L = Math.max(1.2, this.len.x), s = Math.abs(this.side.x), r = e.spawn.kind === 'brute' ? 0.62 : e.spawn.kind === 'hound' ? 0.5 : 0.36; let a = 0;
    for (let i = 0; i < 4; i++) { const far = L + d * Math.cos(a); a = Math.asin(clamp((s + far * Math.max(0.62 / L + r / far - s / L, 0.02)) / Math.max(0.7, d), 0, Math.sin(C.slant))); } return a;
  }
  private wide = new Spring(); private tow = new Spring(1);
  /** 0 to 1: how near the foe in hand is. At arm's length his own back would hide what the blade does, and only a step aside, not a turn, may be taken while the player's hand is on the view. */
  private upon(sim: Sim, p: V3) { const e = sim.enemies.find(o => o.id === this.subject.id); return e && e.state !== 'dormant' && Math.abs(e.p.y - p.y) < 2 ? smooth((C.close.from - Math.hypot(e.p.x - p.x, e.p.z - p.z)) / 1.6) : 0; }
  /** What to add to the view so that the blow is seen from the side: the lean toward the others gives way to the foe in hand. Nothing moves while it is already in the clear. */
  private slant(sim: Sim, e: Enemy, p: V3, lean: number) {
    const dx = e.p.x - p.x, dz = e.p.z - p.z, d = Math.hypot(dx, dz); if (d < 0.35) return lean;
    const off = angDiff(this.yaw, yawOf(dx, dz)); if (d > C.part && !sim.player.act) this.hand = 1; else if (this.hand > 0 ? off < -C.cross && off > -2.4 : off > 0) this.hand = -this.hand;
    const near = smooth((6 - d) / 2) * (1 - this.alarm), o = off * this.hand, lo = this.clear(e, d), go = this.hand * (clamp(o + lean * this.hand, lerp(-3.2, lo, near), lerp(3.2, C.slantMax, near)) - o);
    // Against a wall there may be no room for a finer angle; a foe out of the picture is still turned to.
    return go * Math.max(smooth((this.len.x - 1.2) / 1.4), smooth((Math.abs(go) - 0.4) / 0.4));
  }
  /** The yaw that leaves most room behind the camera and has something standing close in front of it. */
  private farthest(sim: Sim, p: V3) {
    const a = { x: p.x, y: p.y + C.hub, z: p.z }, room = (y: number, el: number, l: number) => l * sim.world.ray(a, { x: a.x + Math.sin(y) * Math.cos(el) * l, y: a.y + Math.sin(el) * l, z: a.z + Math.cos(y) * Math.cos(el) * l }, 0.3); let best = this.yaw, top = -1e9;
    for (let i = 0; i < 32; i++) { const y = i / 32 * Math.PI * 2, s = Math.min(room(y, 0, 60), room(y - 0.3, 0, 60), room(y + 0.3, 0, 60)) - [-0.3, 0, 0.3].reduce((n, o) => n + room(y + Math.PI + o, 0.35, 25), 0) - Math.abs(angDiff(y, this.yaw)); if (s > top) { top = s; best = y; } }
    return best;
  }
  /** Swing the view by an angle, critically damped, with a cap on how hard it may pull. */
  private turnTo(yaw: number, pitch: number, wy: number, wp: number, dt: number, w = C.turnFight, most = Infinity) {
    const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
    for (let i = 0; i < n; i++) { this.yawV += (w * w * clamp(yaw, -0.95, 0.95) * wy - 2 * w * this.yawV) * h; this.yawV = clamp(this.yawV, -most, most); this.pitchV += (w * w * 0.4 * clamp(pitch, -0.6, 0.6) * wp - 2 * w * this.pitchV) * h; yaw -= this.yawV * h; pitch -= this.pitchV * h; this.yaw += this.yawV * h; this.turned += this.yawV * h; this.pitch += this.pitchV * h; }
  }

  /** What the hero's own push does to the lens that follows him: it is thrown back as he sets off, leans into his turns, and swings once past level when he stops. Turning the view by hand is not a push and does none of this. */
  private heft(vel: V3, share: number, calm: boolean, dt: number) {
    const H = C.heft, o = this.went2, a = this.pull; if (this.fresh || calm) { o.x = vel.x; o.z = vel.z; a.x.set(0); a.z.set(0); this.trail.set(0); this.lean.x = this.lean.v = this.nod.x = this.nod.v = 0; return { lean: 0, nod: 0, trail: 0 }; }
    if (dt > 0) { a.x.to((vel.x - o.x) / dt, 0.11, dt); a.z.to((vel.z - o.z) / dt, 0.11, dt); o.x = vel.x; o.z = vel.z; }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), right = Math.tanh((a.x.x * c - a.z.x * s) / H.at) * share, ahead = Math.tanh(-(a.x.x * s + a.z.x * c) / H.at) * share;
    this.lean.to(-right * H.lean, H.stiff, H.damp, dt); this.nod.to(ahead * H.nod, H.stiff, H.damp, dt); if (dt > 0) this.trail.to(Math.max(0, ahead) * H.trail, 0.22, dt);
    return { lean: this.lean.x, nod: this.nod.x, trail: this.trail.x };
  }
  /** Shake turns the camera and never moves it, so it cannot push the lens through a wall. */
  private shakeAndAim(sim: Sim, p: V3, vp: number, dt: number, fov: number, fall: number, roll: number) {
    const amount = this.opts.reducedMotion ? 0 : this.opts.shake, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    if (QUAKE.kicks.length) { this.kicks.push(...QUAKE.kicks); QUAKE.kicks.length = 0; }
    for (const k of this.kicks) {
      const v = k.dir ?? this.blow(sim, p), l = Math.hypot(v.x, v.y, v.z) || 1, right = (v.x * c - v.z * s) / l, ahead = (-v.x * s - v.z * c) / l, up = v.y / l;
      this.trauma = Math.min(1, this.trauma + Math.max(0, k.k - 0.22) * 0.9); this.punch.zoom.hit(-Math.max(0, k.k - 0.3) * 90); this.punch.x.hit(-right * k.k * 0.95); this.punch.y.hit((up * 1.1 - ahead * 0.45) * k.k); this.punch.r.hit(-right * k.k * 0.8);
    }
    this.kicks.length = 0; this.trauma = Math.max(QUAKE.hum, this.trauma - dt * 2.4);
    const t = this.time, n = this.trauma * this.trauma * 0.016 + fall * 0.004, px = this.punch.x.step(dt, 24, 0.42), py = this.punch.y.step(dt, 24, 0.42), pr = this.punch.r.step(dt, 20, 0.4);
    this.tremor.x = (py + sway(t * 26, 1) * n) * amount; this.tremor.y = (px + sway(t * 26, 2) * n) * amount; this.tremor.z = (pr + sway(t * 23, 3) * n * 1.3) * amount;
    this.cam.rotation.set(vp + (py + sway(t * 26, 1) * n) * amount, this.yaw + (px + sway(t * 26, 2) * n) * amount, (pr + sway(t * 23, 3) * n * 1.3 - clamp(this.yawV, -1.5, 1.5) * -0.008) * amount + roll, 'YXZ');
    this.lens(fov + this.punch.zoom.step(dt, 22, 0.55) * amount);
    // Whatever has thrown the lens or the hero about, he cannot leave the picture: near its edge the aim is brought to him, however close he is.
    if (Math.abs(roll) >= 0.2) return; const e = this.cam.position, r = this.cam.rotation, dx = p.x - e.x, dy = p.y + 1.1 - e.y, dz = p.z - e.z, flat = Math.hypot(dx, dz), up = this.cam.fov * Math.PI / 360, wide = Math.atan(Math.tan(up) * this.cam.aspect), past = (a: number, m: number) => Math.sign(a) * Math.max(0, Math.abs(a) - m);
    // Straight above him there is no way to turn, only to look down, past the upright if need be.
    r.y += past(angDiff(Math.atan2(-dx, -dz), r.y), wide * 0.8) * Math.max(smooth((flat - 0.08) / 0.25), 1 - smooth(Math.abs(dy) / 0.5)); const ahead = -dx * Math.sin(r.y) - dz * Math.cos(r.y); /* Among many he bends and kneels to his work, so his chest is held higher off the bottom edge. */ const low = Math.atan2(dy, ahead) - r.x; r.x += past(low, up * (low < 0 ? lerp(0.84, 0.56, smooth(this.mass.x * 1.6)) : 0.84));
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
    this.jumped = this.filming !== seed; this.filming = seed; seed = Math.abs(seed) % 10; const k = this.opts.reducedMotion ? 0 : hand, at = this.cam.position.set(eye.x, eye.y, eye.z), to = new Vector3(look.x, look.y, look.z), near = Math.min(1, at.distanceTo(to) / 3);
    at.x += sway(t * 0.9, seed) * 0.018 * k * near; at.y += (Math.sin(t * 1.55 + seed) * 0.013 + sway(t * 0.7, seed + 1) * 0.008) * k * near; at.z += sway(t * 0.8, seed + 2) * 0.012 * k * near;
    this.lens(fov); this.cam.rotation.order = 'YXZ'; this.cam.lookAt(to);
    const r = 0.0055 * k * fov / 42; this.cam.rotateX(sway(t * 1.1, seed + 3) * r + tilt); this.cam.rotateY(sway(t * 0.95, seed + 4) * r); this.cam.rotateZ(sway(t * 0.6, seed + 5) * r * 0.8);
    this.fresh = true; this.kicks.length = 0; this.home = null;
  }
  private home: { p: Vector3; q: Quaternion; fov: number; t: number; secs: number; rel?: Vector3 } | null = null;
  /** After a scene: travel from the film's last frame to the player's shoulder. Call after `snap`. */
  glide(from: { p: Vector3; q: Quaternion; fov: number }, secs: number) { if (!this.opts.reducedMotion) this.home = { ...from, t: 0, secs }; }
  /** From near him the way home goes round him, never through him, and what the lens saw of him slides across the picture instead of leaving it. False from far away, where a straight line serves. */
  private around(h: { p: Vector3; q: Quaternion; rel?: Vector3 }, p: V3, goal: Vector3, k: number): boolean {
    const mid = new Vector3(p.x, p.y + C.head * 0.8, p.z), a = h.rel ??= h.p.clone().sub(mid), b = goal.clone().sub(mid), ra = Math.hypot(a.x, a.z), rb = Math.hypot(b.x, b.z); if (ra > 9 || ra < 0.3 || rb < 0.3) return false;
    const ta = Math.atan2(a.x, a.z), d = Math.atan2(b.x, b.z) - ta, t = ta + Math.atan2(Math.sin(d), Math.cos(d)) * k, r = lerp(ra, rb, k), y = lerp(a.y, b.y, k), up = new Vector3(0, 1, 0), m = new Matrix4();
    /** How the lens is turned away from looking straight at him. */
    const off = (o: Vector3, q: Quaternion) => new Quaternion().setFromRotationMatrix(m.lookAt(o, new Vector3(), up)).invert().multiply(q), q = off(a, h.q).slerp(off(b, this.cam.quaternion), k), at = new Vector3(Math.sin(t) * r, y, Math.cos(t) * r);
    this.cam.position.copy(mid).add(at); this.cam.quaternion.setFromRotationMatrix(m.lookAt(at, new Vector3(), up)).multiply(q); return true;
  }
  private arrive(p: V3, dt: number) {
    const h = this.home; if (!h) return; h.t += dt; if (h.t >= h.secs) { this.home = null; return; }
    // The last stretch is played by the follow camera itself, so it need not be still for this to land softly.
    const k = smooth(h.t / h.secs), cam = this.cam, goal = cam.position.clone(), fov = cam.fov; if (!this.around(h, p, goal, k)) { cam.position.lerpVectors(h.p, goal, k); cam.quaternion.copy(h.q.clone().slerp(cam.quaternion, k)); }
    // Never through a wall on the way, nor through the player.
    const a = { x: p.x, y: p.y + C.head, z: p.z }, d = cam.position.clone().sub(a as Vector3), l = d.length() || 1; d.divideScalar(l); const free = this.probe.hard(a, d, l, C.pad); if (free < l) cam.position.set(a.x + d.x * free, a.y + d.y * free, a.z + d.z * free);
    this.lens(lerp(h.fov, fov, k)); this.fade = Math.max(this.fade * k, smooth((1.1 - Math.min(l, free)) / 0.6));
  }
}
/** Underdamped spring toward a goal: it swings once past it and settles. `w` is how stiff, `z` how damped. */
class Heave {
  x = 0; v = 0;
  to(goal: number, w: number, z: number, dt: number) { const n = Math.ceil(dt / 0.006), h = dt / (n || 1); for (let i = 0; i < n; i++) { this.v += (w * w * (goal - this.x) - 2 * z * w * this.v) * h; this.x += this.v * h; } }
}
/** Underdamped spring back to zero: a jolt that overshoots once and dies. */
class Bounce {
  private x = 0; private v = 0;
  hit(v: number) { this.v += v; }
  step(dt: number, w: number, z: number) { const n = Math.ceil(dt / 0.006), h = dt / (n || 1); for (let i = 0; i < n; i++) { this.v += (-w * w * this.x - 2 * z * w * this.v) * h; this.x += this.v * h; } return this.x; }
}
