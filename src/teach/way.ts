import { ladder } from '../sim/ladder.ts';
import type { Sim } from '../sim/sim.ts';
import type { Level, RoutePoint, Trigger, V3, Zone } from '../sim/types.ts';
import { hdist, inZone } from '../sim/math.ts';

/** How near he must come to a point of the way for it to be behind him, across and up. */
const NEAR = 3.4, TALL = 2.4;
/** Metres of the way shown ahead of him, and the furthest the guiding star stands off while the way only runs on. */
export const AHEAD = 46, STAR = 30;
/** Seconds without getting on before he is told how, and before the light shows itself unasked. */
export const LOST = { hint: 22, light: 40, again: 45 };
const far = (a: V3, b: V3) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.6, a.z - b.z);
/** A place the way cannot pass until something has been done there. */
interface Gate { i: number; id: string; t?: Trigger }

/** The trigger a point of the way is there to press, if any. The same reckoning as the bot's. */
function pressed(l: Level, w: RoutePoint): Trigger | undefined {
  return l.triggers.filter(t => t.interact && !t.lie && t.zone && hdist(t.zone.c, w.p) < 4 + Math.min(4, Math.hypot(t.zone.h.x, t.zone.h.z)) && Math.abs(t.zone.c.y - w.p.y) < t.zone.h.y + 3).sort((a, b) => far(a.zone!.c, w.p) - far(b.zone!.c, w.p))[0];
}

/** Whether the straight way between two points touches a zone. He may cross a corner of one that holds no point of the way. */
function crosses(a: V3, b: V3, z: Zone) { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 1.5) || 1, wide = { c: z.c, h: { x: z.h.x + 1.5, y: z.h.y + 1.5, z: z.h.z + 1.5 } }; for (let k = 0; k <= n; k++) if (inZone({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n, z: a.z + (b.z - a.z) * k / n }, wide)) return true; return false; }

/** Where he is on the way through a level, told from what he has done and where he stands. It reads the game and never touches it.
 *  The way is `level.route`, the same that the bot must be able to finish, so whatever is built, the map is right. */
export class Way {
  /** The next point of the way. */ i = 0;
  /** Seconds he has not got on, while nothing else was keeping him. */ lost = 0;
  /** Where he has been, a crumb every few metres. */ readonly crumbs: V3[] = [];
  private climb: RoutePoint | null = null;
  private readonly level: Level; private readonly gates: Gate[] = []; private readonly marks = new Map<string, number>(); private best = 0; private n = 0; private last: V3 | null = null; private deaths = 0; private near = Infinity;
  /** Times he has died on the way to the point he is still going to. */ falls = 0;
  constructor(level: Level) {
    this.level = level; const { route, triggers } = level;
    route.forEach((w, i) => { if (w.mode === 'wait' && w.until) this.gates.push({ i, id: w.until }); else if (w.mode === 'interact') { const t = pressed(level, w); if (t && !this.gates.some(g => g.id === t.id)) this.gates.push({ i, id: t.id, t }); } });
    for (const t of triggers) if (t.zone && !t.interact && !t.lie) { const i = route.findIndex((w, i) => crosses(route[Math.max(0, i - 1)]!.p, w.p, t.zone!)); if (i >= 0) this.marks.set(t.id, i); }
    for (const g of this.gates) this.marks.set(g.id, g.i);
    for (const [id, d] of Object.entries(level.doors ?? {})) this.marks.set(id, d.i);
  }
  /** What has been done says that he has come at least to `lo` and cannot have passed `hi`. */
  private bounds(s: Sim): [number, number] {
    let lo = 0; for (const [id, i] of this.marks) if (i > lo && s.fired.has(id)) lo = i;
    let door = 0; for (const [id, d] of Object.entries(this.level.doors ?? {})) if (d.i > door && s.fired.has(id)) door = d.i; // what lay before a door he has come in by is behind him, done or not
    const g = this.gates.find(g => g.i >= door && !s.fired.has(g.id) && !(g.t?.chose && (s.choices[g.t.chose.scene] ?? null) !== g.t.chose.option)), hi = g ? g.i : this.level.route.length - 1; return [Math.min(lo, hi), hi];
  }
  private closest(p: V3, lo: number, hi: number) { let b = Infinity, k = lo; for (let j = lo; j <= hi; j++) { const d = far(this.level.route[j]!.p, p); if (d < b) { b = d; k = j; } } return { k, d: b }; }
  update(s: Sim, dt: number) {
    const R = this.level.route, P = s.player; if (!R.length) return; const idle = !!s.cutscene || P.state === 'dead';
    if (s.deaths !== this.deaths) { this.deaths = s.deaths; this.falls++; this.last = null; this.n = 0; }
    const w = R[this.i]; if (!idle && !s.inCombat && !s.guardians.active && !(w && (w.mode === 'wait' || w.mode === 'ride' || w.mode === 'warm') && hdist(w.p, P.p) < 5)) this.lost += dt;
    if (idle || this.n++ % 6) return; const p = P.p, [lo, hi] = this.bounds(s), was = this.last; this.last = { ...p };
    if (!was || Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z) > 9 || this.i > hi || this.i < lo) this.i = this.next(p, lo, hi); // woken, carried, taken up from a save, or something is done
    for (let j = this.i; j <= Math.min(hi, this.i + 8); j++) { const q = R[j]!.p; if (hdist(q, p) < Math.max(NEAR, R[j]!.r ?? 0) && Math.abs(q.y - p.y) < TALL) { this.i = Math.min(hi, j + 1); break; } }
    // Fallen, or gone round: the way is taken up again at the nearest of it, if that is a good deal nearer.
    if (P.state === 'ground') { const c = this.closest(p, lo, hi), d = far(R[this.i]!.p, p); if (d > 16 && c.d < d * 0.4 && c.d < 12) this.i = this.next(p, lo, hi); }
    this.climb = ladder(s, R[this.i]);
    const d = far(R[this.i]!.p, p); if (this.i > this.best) { this.best = this.i; this.near = d; this.lost = 0; this.falls = 0; } else if (this.i === this.best && d < this.near - 2.5) { this.near = d; this.lost = Math.max(0, this.lost - 6); }
    if (this.i < this.best && hi < this.best) this.best = this.i;
    const c = this.crumbs.at(-1); if (P.state !== 'air' && (!c || far(c, p) > 9) && !this.crumbs.some(q => far(q, p) < 7)) this.crumbs.push({ ...p });
  }
  /** The point to go to from `p`: past the nearest one if he stands on it or has it behind him. */
  private next(p: V3, lo: number, hi: number) {
    const R = this.level.route, { k } = this.closest(p, lo, hi), a = R[k]!.p, b = R[Math.min(hi, k + 1)]!.p, l = far(a, b); return l > 0.1 && Math.abs(a.y - p.y) < TALL && far(b, p) < l ? Math.min(hi, k + 1) : k;
  }
  /** Points of the way that he is known to have come by: for the great map. */
  known(): V3[] { return [...this.level.route.slice(0, this.i + 1).map(w => w.p), ...this.crumbs]; }
  /** The way before him, from where he stands, a point every `step` metres. */
  ahead(p: V3, step = 3.4, metres = AHEAD): V3[] {
    if (this.climb) return [this.climb.p];
    const out: V3[] = [], R = this.level.route; let a = p, left = step, run = 0;
    for (let j = this.i; j < R.length && run < metres; j++) {
      const b = R[j]!.p, d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); let at = left; while (at <= d && run < metres) { const k = at / d; out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }); at += step; run += step; } left = at - d; a = b;
      if (R[j]!.mode === 'interact' || R[j]!.mode === 'wait') break;
    }
    return out;
  }
  /** Where the star stands: the next thing to be done, or as far along as he can well see. */
  star(p: V3): { p: V3; w: RoutePoint } | null {
    if (this.climb) return { p: this.climb.p, w: this.climb };
    const R = this.level.route; let a = p, run = 0; for (let j = this.i; j < R.length; j++) { const w = R[j]!; run += Math.hypot(w.p.x - a.x, w.p.y - a.y, w.p.z - a.z); a = w.p; if (w.mode !== 'run' && w.mode !== 'fight' || run > STAR || j === R.length - 1) return { p: w.p, w }; } return null;
  }
  /** What to tell a man who does not get on: how the next piece of the way is taken. Ours, not Dante's. `{jump}` and the like become the key in use. */
  tip(s: Sim): string {
    const w = this.level.route[this.i], p = s.player.p; if (!w) return ''; const up = w.p.y - p.y, d = hdist(w.p, p);
    if (ladder(s, w)) return 'The ladder is down. Hold {sprint} and run at it to climb back up.';
    if (w.past) return 'Keep running. The crowd keeps coming. Follow the route past them.';
    if (w.dash && s.can('dodge') && d > 3 && d < 14) return 'Too wide for a leap alone. Leap from the edge, and in the air press {dodge}.';
    switch (w.mode) {
      case 'interact': return d < 7 ? 'Something here answers to your hand. Go up to it and press {interact}.' : 'Something ahead waits for your hand. Follow the marks on the map to the star.';
      case 'leap': return d < 9 ? 'The way is down. Stand at the edge and press {jump}: what lies below will catch you.' : 'The way is a long leap down. Follow the marks on the map to the edge.';
      case 'gust': return 'It is too wide to leap alone. Wait at the edge for the wind, run with it, and press {jump}.';
      case 'fly': return 'The wind here will bear you. Leap into it, or press {jump} beside it.';
      case 'ride': return 'Something here moves. Step onto it when it comes, and let it carry you.';
      case 'wait': return 'The way is not open yet. Hold your ground.';
      case 'warm': return 'The cold must leave you first. Stand in the warmth.';
      case 'fight': if (s.enemies.some(e => e.state !== 'dead' && e.state !== 'dormant' && hdist(e.p, w.p) < 20)) return 'They stand on the way. Go through them.'; break;
      default:
    }
    if (d < 14 && up > 2.4) return 'The way is up. Hold {sprint} and run at the wall: your hands will find the rest.';
    if (d < 14 && up < -4) return 'The way is down. Look over the edge for a ledge to drop to.';
    if (d > 3 && d < 14 && !this.floor(s, p, w.p)) return 'That gap can be leapt. Hold {sprint}, run straight at the edge, and do not stop.';
    if (d < 14 && up > 0.5) return 'The way goes up. Run at the ledge, or press {jump} beneath it.';
    return 'Follow the marks on the map. Hold {sense}, and a star shows where they lead.';
  }
  private floor(s: Sim, a: V3, b: V3) { for (let k = 0.1; k < 1; k += 0.1) { const y = a.y + (b.y - a.y) * k, g = s.world.ground(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, Math.max(a.y, y) + 1, 0.2); if (!g || g.y < Math.min(a.y, b.y) - 2) return false; } return true; }
}
