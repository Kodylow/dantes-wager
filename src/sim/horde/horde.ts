/** The many as one body: how they pour in, close round him, surge, leap over each other's heads, lose heart and run. What a single blow does to one is in combat/fight.ts. */
import type { Enemy, Sim } from '../sim.ts';
import type { V3 } from '../types.ts';
import { DT, angDiff, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { LIVE, helpless } from '../combat/fight.ts';

export const HORDE = {
  /** Metres between two bodies pressed together, and how far apart they would like to be. */ body: 0.62, room: 1.05,
  /** How close the front stands, and how much closer in a surge. */ front: 2.15, surge: 0.95,
  /** Running speed as a share of the kind's own; in a surge; in flight. */ run: 1.25, rush: 1.5, flee: 1.3,
  /** Seconds between surges, how long one lasts, and how wide it is to each side (radians). */ every: [3.2, 3], lasts: 1.5, wide: 0.8,
  /** Behind the camera's shoulder they keep clear, or they would hide him. */ blind: 2.45, near: 6.5,
  /** Leaps over the front rank. `from`, `to`: at what distance; `rest`: seconds between two; `arc`: metres above the straight line. */ leap: { near: 3.6, far: 8, rest: [0.9, 1.6], arc: 1.5, secs: 0.72 },
  /** What the death of a neighbour does to the heart, how fast it mends, and how many of them may run at once. */ fear: { kill: 0.13, awe: 0.3, wrath: 0.9, far: 7, mend: 0.07, share: 0.4, few: 6, secs: [1.6, 1.6] },
  /** A flying body takes others down: from what speed, how many. */ bowl: { speed: 5.5, most: 4, dmg: 7 },
} as const;
/** What one of them has in it. */
interface Mind { heart: number; fear: number; rout: number; pace: number; hand: number; look: number; leapt: boolean }
/** A place they come from: over a wall, up out of a pit. `from`: where one is first seen; `to`: where it lands. `wide`: metres to each side, along `along`. */
export interface Mouth { from: V3; to: V3; wide: number; along: { x: number; z: number } }
/** A level fought by a horde. They wake as others die: `start` at first, one more for every `grow` killed, never more than `most`. `beats`: groups that come once so many are dead. */
export interface HordeSpec { group: string; start: number; most: number; grow: number; mouths: Mouth[]; beats?: { at: number; group: string }[] }

export class Horde {
  private s: Sim; private minds = new Map<string, Mind>(); private cells = new Map<number, Enemy[]>(); private wait = 2.5; private rest = 1; private pour = 0; private mouth = 0; private called = new Set<string>(); private met = false;
  /** The surge now running: its bearing from him, and seconds left. */ wave: { a: number; t: number } = { a: 0, t: 0 };
  /** How many of the many are awake, and how many are running from him. */ awake = 0; routed = 0; dead = 0;
  constructor(s: Sim) { this.s = s; }
  reset() { this.minds.clear(); this.wait = 2.5; this.rest = 1; this.pour = 0; this.wave.t = 0; this.called.clear(); this.met = false; }
  mind(e: Enemy): Mind { let m = this.minds.get(e.id); if (!m) { const r = () => this.s.rand(); this.minds.set(e.id, m = { heart: 0.35 + r() * 0.65, fear: 0, rout: 0, pace: 0.86 + r() * 0.3, hand: r() < 0.5 ? -1 : 1, look: r() * 0.4, leapt: false }); } return m; }
  /** Running for its life: it takes no turn. */
  flees(e: Enemy) { return e.common && (this.minds.get(e.id)?.rout ?? 0) > 0; }
  private key(x: number, z: number) { return Math.floor(x / 1.5) * 4096 + Math.floor(z / 1.5); }
  /** Whoever stands within `r` (up to 1.5 m) of a place. */
  private round(p: V3, r: number, out: Enemy[]): Enemy[] {
    out.length = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const c = this.cells.get(this.key(p.x + i * 1.5, p.z + j * 1.5)); if (c) for (const o of c) if (hdist(o.p, p) < r && Math.abs(o.p.y - p.y) < 1.6) out.push(o); } return out;
  }
  private near: Enemy[] = [];

  /** Once a tick, before any of them moves. */
  tick() {
    const s = this.s, P = s.player, H = HORDE, spec = s.level.horde; for (const c of this.cells.values()) c.length = 0; this.awake = this.routed = 0;
    for (const e of s.enemies) { if (!LIVE(e) || e.state === 'held') continue; const k = this.key(e.p.x, e.p.z), c = this.cells.get(k); if (c) c.push(e); else this.cells.set(k, [e]); if (e.common) { this.awake++; if (this.flees(e)) this.routed++; } }
    if (spec) this.fill(spec); if (!this.awake || P.state === 'dead') return;
    if (this.wave.t > 0) this.wave.t -= DT; else if ((this.wait -= DT) <= 0 && this.awake > 5) { // Whichever side is thickest comes on.
      let best = 0, n = -1; for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.75; let c = s.rand() * 3; for (const e of s.enemies) if (e.common && LIVE(e) && hdist(e.p, P.p) < 10 && Math.abs(angDiff(this.at(e), a)) < H.wide) c++; if (c > n) { n = c; best = a; } }
      this.wave = { a: best, t: H.lasts }; this.wait = H.every[0] + s.rand() * H.every[1]; s.emit({ t: 'surge', p: { x: P.p.x + fwd(s.gaze + best).x * 4, y: P.p.y, z: P.p.z + fwd(s.gaze + best).z * 4 }, n: Math.round(n) });
    }
    this.rest -= DT;
  }
  /** Its bearing from him, against where he looks. */
  private at(e: Enemy) { const P = this.s.player; return angDiff(yawOf(e.p.x - P.p.x, e.p.z - P.p.z), this.s.gaze); }

  /** Keeps the place full: as they die, more come over the walls. */
  private fill(o: HordeSpec) {
    const s = this.s; let here = 0, left: Enemy | null = null; this.dead = 0; for (const e of s.enemies) if (e.spawn.group === o.group) { if (e.state === 'dead') this.dead++; else if (e.state === 'dormant') left ??= e; else here++; }
    for (const b of o.beats ?? []) if (this.dead >= b.at && !this.called.has(b.group)) { this.called.add(b.group); s.summon(b.group); }
    if (!left || here >= Math.min(o.most, o.start + Math.floor(this.dead / o.grow)) || (this.pour -= DT) > 0) return;
    if (!this.met) { // The first of them already stand there.
      this.met = true; let n = 0; for (const e of s.enemies) if (e.spawn.group === o.group && e.state === 'dormant' && n < o.start) { n++; e.state = 'chase'; e.t = 0; e.seen = 1; } return;
    }
    const m = o.mouths[this.mouth = (this.mouth + 1 + Math.floor(s.rand() * 2)) % o.mouths.length], w = (s.rand() * 2 - 1) * m.wide, e = left, from = { x: m.from.x + m.along.x * w, y: m.from.y, z: m.from.z + m.along.z * w }, k = w + (s.rand() - 0.5) * 2, to = { x: m.to.x + m.along.x * k, y: m.to.y, z: m.to.z + m.along.z * k };
    e.p = { ...from }; e.yaw = yawOf(to.x - from.x, to.z - from.z); e.seen = 1; this.leap(e, to, 0.7 + Math.max(0, from.y - to.y) * 0.05, 0.62 + Math.abs(from.y - to.y) * 0.055); this.pour = (here < o.start * 0.7 ? 0.03 : 0.09) + s.rand() * 0.12;
  }
  private leap(e: Enemy, to: V3, arc: number, secs: number) { e.state = 'vault'; e.t = secs; e.vault = { from: { ...e.p }, to, arc, secs }; e.push.x = e.push.z = 0; this.s.emit({ t: 'pounce', p: { ...e.p }, by: e.id, to: { ...to }, secs }); }
  /** One tick of a leap through the air. True once it has landed. */
  flying(e: Enemy): boolean {
    const v = e.vault!, u = clamp(1 - e.t / v.secs!, 0, 1); for (const k of ['x', 'y', 'z'] as const) e.p[k] = v.from[k] + (v.to[k] - v.from[k]) * (k === 'y' ? v.to.y < v.from.y - 1 ? u * u : u : u); e.p.y += v.arc! * 4 * u * (1 - u);
    if (e.t > 0) return false; e.p = { ...v.to }; e.vault = null; e.eager = true; e.last = -9; return true;
  }

  // --- each of them -----------------------------------------------------------
  /** How close this one wants to stand. */
  hold(e: Enemy) {
    const H = HORDE, k = e.spawn.kind === 'hound' ? 0.5 : 0, w = this.wave; if (w.t > 0 && e.rank < 16 && Math.abs(angDiff(this.at(e), w.a)) < H.wide) return H.front - H.surge + 0.5 + k;
    return H.front + k + (e.rank > 5 ? 0.9 : 0) + (e.rank > 14 ? 0.8 : 0) - (e.eager ? 0.8 : 0);
  }
  stalk(e: Enemy, d: number, to: number, sp: number, walk: (yaw: number, sp: number) => string) {
    const s = this.s, H = HORDE, M = this.mind(e), out = fwd(to + Math.PI); M.fear = Math.max(0, M.fear - H.fear.mend * DT); M.look -= DT; sp *= M.pace;
    if (M.rout > 0) {
      M.rout -= DT; const away = to + Math.PI + Math.sin(M.rout * 5 + M.heart * 9) * 0.5; e.yaw = turn(e.yaw, away, 11 * DT); e.state = 'chase'; const r = walk(away, sp * H.flee); if (r !== 'ok') { M.rout = Math.min(M.rout, 0.25); } if (M.rout <= 0) { M.fear = 0; M.heart = Math.min(1, M.heart + 0.2); } return;
    }
    if (e.p.y - s.player.p.y > 1.5 && s.player.state === 'ground' && this.down(e, d, out)) return;
    const hold = this.hold(e), gap = d - hold, w = this.wave, on = w.t > 0 && Math.abs(angDiff(this.at(e), w.a)) < H.wide, fast = sp * (on ? H.rush : H.run), /* the way his gaze turns to the right of it */ side = fwd(to - Math.PI / 2); let radial = gap > 0 ? Math.min(fast, 0.6 + gap * 3) : Math.max(-2.6, gap * 3), x = 0, z = 0, slip = 0;
    // Shoulder to shoulder: each makes room, and whoever finds a back before him goes round it.
    let ahead = 0, left = 0, right = 0; for (const o of this.round(e.p, 1.5, this.near)) if (o !== e) {
      const q = Math.max(0.05, hdist(o.p, e.p)), ax = (e.p.x - o.p.x) / q, az = (e.p.z - o.p.z) / q; if (q < H.room) { const k = (H.room - q) / H.room * (q < H.body ? 9 : 4.5) * (o.common ? 1 : 1.6); x += ax * k; z += az * k; }
      if (ax * out.x + az * out.z > 0.55) ahead++; const t = -(ax * side.x + az * side.z); if (t > 0.2) left++; else if (t < -0.2) right++;
    }
    if (ahead && gap > -0.3) { if (M.look <= 0) { M.look = 0.45; if (left !== right) M.hand = left < right ? 1 : -1; } slip = M.hand * (gap > 1 ? 2.6 : 1.5); radial *= 0.45; if (gap > 0.6 && gap < 6 && this.jump(e, d, out)) return; }
    // Not between him and whoever is watching over his shoulder.
    const a = this.at(e); if (Math.abs(a) > H.blind && d < H.near) { slip = (a > 0 ? -1 : 1) * 3.6; radial = Math.max(radial * 0.3, -1); }
    x += -out.x * radial + side.x * slip; z += -out.z * radial + side.z * slip; const v = Math.min(fast, Math.hypot(x, z)), way = yawOf(x, z); e.state = Math.abs(gap) < 0.6 ? 'circle' : 'chase';
    e.yaw = turn(e.yaw, v > 3 && d > 4.5 ? way : to, 9 * DT); if (v < 0.35) return; if (d > 9 || e.skirt) s.approach(e, d, way, v, walk); else walk(way, v);
  }
  /** Left standing on a wall: down it comes. */
  private down(e: Enemy, d: number, out: { x: number; z: number }): boolean {
    const P = this.s.player.p, W = this.s.world; for (let l = Math.min(d, 9); l > 1.6; l -= 0.8) { const to = { x: P.x + out.x * l, y: P.y, z: P.z + out.z * l }, g = W.ground(to.x, to.z, P.y + T.step, 0.2); if (!g || Math.abs(g.y - P.y) > 0.5 || W.blocked(to.x, g.y + 0.05, to.z, 0.35, 1.6)) continue; to.y = g.y; const h = e.p.y - to.y; this.leap(e, to, 0.7, 0.62 + h * 0.055); return true; } return false;
  }
  /** Over the heads of those in front. */
  private jump(e: Enemy, d: number, out: { x: number; z: number }): boolean {
    const s = this.s, P = s.player, L = HORDE.leap; if (this.rest > 0 || d < L.near || d > L.far || e.spawn.kind === 'archer' || Math.abs(this.at(e)) > 1.5 || this.awake < 8 || Math.abs(P.p.y - e.p.y) > 0.6) return false;
    const to = { x: P.p.x + out.x * 1.75, y: P.p.y, z: P.p.z + out.z * 1.75 }, g = s.world.ground(to.x, to.z, P.p.y + T.step, 0.2); if (!g || Math.abs(g.y - P.p.y) > 0.5) return false; to.y = g.y;
    if (s.world.blocked(to.x, to.y + 0.05, to.z, 0.35, 1.6) || s.world.ray({ ...e.p, y: e.p.y + 2.2 }, { ...to, y: to.y + 1.2 }) < 1) return false;
    this.rest = L.rest[0] + s.rand() * L.rest[1]; this.mind(e).leapt = true; e.yaw = yawOf(-out.x, -out.z); this.leap(e, to, L.arc, L.secs); return true;
  }

  // --- the heart --------------------------------------------------------------
  /** Something terrible at `p`. Those who see it are afraid, and some of them run. */
  dread(p: V3, much: number, far: number = HORDE.fear.far) {
    const s = this.s, F = HORDE.fear; if (this.awake < F.few) return; const stay = s.enemies.some(e => !e.common && LIVE(e) && !helpless(e) && hdist(e.p, p) < 12) ? 0.5 : 1;
    for (const e of s.enemies) { if (!e.common || !LIVE(e) || e.spawn.kind === 'archer') continue; const d = hdist(e.p, p); if (d > far) continue; const M = this.mind(e); M.fear += much * stay * (1 - 0.6 * d / far);
      if (M.fear > M.heart && !M.rout && !helpless(e) && !e.act && e.state !== 'vault' && e.state !== 'idle' && this.routed < this.awake * F.share) { M.rout = F.secs[0] + s.rand() * F.secs[1]; this.routed++; if (this.routed % 3 === 1) s.emit({ t: 'rout', p: { ...e.p }, by: e.id }); } }
  }
  /** A body flying through them takes them off their feet. */
  bowl(e: Enemy, sp: number) {
    const s = this.s, B = HORDE.bowl; if (sp < B.speed || e.trod.length >= B.most) return; const f = { x: e.push.x / sp, z: e.push.z / sp };
    for (const o of this.round(e.p, 1, [])) { if (o === e || !o.common || helpless(o) || e.trod.includes(o.id) || e.trod.length >= B.most) continue; e.trod.push(o.id); s.emit({ t: 'slam', p: { ...o.p }, target: o.id, on: 'foe', speed: sp }); s.fight.smite(o, { dmg: B.dmg, poise: 30, react: 'down', push: sp * 0.28 }, f); e.push.x *= 0.8; e.push.z *= 0.8; }
  }
}
