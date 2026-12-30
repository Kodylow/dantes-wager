import type { Enemy, Sim } from '../../../sim/sim.ts';
import type { Scene, Shot } from '../../../story/types.ts';
import type { EnemySpawn, V3 } from '../../../sim/types.ts';
import { foeMoves } from '../../../sim/combat/moves.ts';
import type { FoeKind } from '../../../sim/combat/moves.ts';
import { shotLength } from '../film.ts';
import type { OnScreen } from '../../props/types.ts';
import { MEETINGS, type Meeting } from './lines.ts';

/** Seconds it stands and breathes before it strikes, seconds the picture stays after the blow, and how long time all but stops for its name. */
const T = { eye: 0.55, after: 0.55, held: [0.05, 1.45] as [number, number], him: 1.7 };
/** Metres between him and it: nearer than this the fight has begun, further off nothing would be seen. */
const NEAR = 4.2, FAR = 24;
const ID = 'meet:';
/** Whom he has met, for as long as the story lasts. The game may hand over its own. */
export interface Known { has(type: string): boolean; add(type: string): void }

export const typeOf = (s: EnemySpawn): string => s.guise ?? s.kind;
const flat = (a: V3, b: V3) => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l, l }; };
const turn = (d: { x: number; z: number }, a: number) => ({ x: d.x * Math.cos(a) - d.z * Math.sin(a), z: d.x * Math.sin(a) + d.z * Math.cos(a) });
const tall = (e: Enemy) => e.spawn.kind === 'brute' ? 2.6 : e.spawn.kind === 'hound' ? 1 : e.spawn.kind === 'archer' ? 2.2 : 1.85;

/** The first sight of each kind of foe: the world stops, it shows what it does, its name is written, and he looks at it as if it were small.
 *  The foe acts with its own body and its own blows, as a likeness of itself; the fight behind the picture never moves. */
export class Entrances {
  /** Off for bots and for photographs. */ on = true;
  private sim: Sim; private known: Known; private cast: { e: Enemy; double: Enemy; m: Meeting; scene: Scene; go: { x: number; z: number; from: number; to: number; m: number }; hit: number; end: number } | null = null; private shown = '';
  constructor(sim: Sim, known: Known) { this.sim = sim; this.known = known; }
  /** After the game has moved: someone to be met now, or null. It never breaks into a fight, a fall or a finisher. */
  look(): Scene | null {
    const s = this.sim, P = s.player; if (!this.on || s.cutscene || s.done || s.guardians.active || P.fin || P.state !== 'ground' && P.state !== 'guard' || s.hitstop > 0) return null;
    let best: Enemy | null = null, far = FAR;
    for (const e of s.enemies) {
      if (e.state === 'dormant' || e.state === 'dead' || e.state === 'held' || e.common || e.rival) continue; const type = typeOf(e.spawn); if (!(type in MEETINGS) || this.known.has(type)) continue;
      const d = flat(e.p, P.p).l; if (d < NEAR || d > far || Math.abs(e.p.y - P.p.y) > 7) continue; if (e.state === 'idle' && d > 15) continue;
      if (e.state !== 'idle' && e.state !== 'chase' && e.state !== 'circle') continue; best = e; far = d;
    }
    if (!best || s.enemies.some(e => e !== best && e.state !== 'idle' && e.state !== 'dormant' && e.state !== 'dead' && flat(e.p, P.p).l < NEAR + 1.5)) return null;
    if (s.world.ray({ x: P.p.x, y: P.p.y + 1.6, z: P.p.z }, { x: best.p.x, y: best.p.y + tall(best) * 0.7, z: best.p.z }) < 0.98) return null;
    return this.stage(best);
  }
  /** The scene for this foe, where it stands. Null if there is nowhere to put a camera; it is then met without one. */
  stage(e: Enemy): Scene | null {
    const s = this.sim, type = typeOf(e.spawn), m = MEETINGS[type]; this.known.add(type); const mv = foeMoves(e.spawn.kind as FoeKind)[m.move]; if (!mv) return null;
    const d = flat(e.p, s.player.p), h = tall(e), reach = e.spawn.kind === 'hound' ? 2.6 : Math.min(mv.go.m, 2.2), end = { x: e.p.x + d.x * reach, y: e.p.y, z: e.p.z + d.z * reach }, big = e.spawn.kind === 'brute' ? 1.45 : 1;
    // A place for the lens: low, before it and a little to one side, with nothing between.
    let eye: V3 | null = null; const mid = { x: end.x, y: end.y + h * 0.6, z: end.z };
    for (const a of [0.5, -0.5, 0.8, -0.8, 0.2, -0.2, 1.2, -1.2]) for (const r of [2.9, 2.2]) { if (eye) break; const q = turn(d, a), c = { x: end.x + q.x * r * big, y: end.y + 0.62, z: end.z + q.z * r * big }, floor = s.world.ray({ ...c, y: c.y + 1 }, { ...c, y: c.y - 1.4 }); if (s.world.ray(mid, c, 0.25) > 0.99 && floor * 2.4 > 1.15) eye = c; }
    if (!eye) return null;
    const dur = T.eye + m.at + T.after, first: Shot = { dur, from: { ...eye, y: eye.y + 0.25 }, to: eye, look: { x: end.x, y: end.y + h * 0.5, z: end.z }, fov: 46, line: { who: m.who, text: m.text, ref: m.ref }, film: { exact: true, path: 'line', hand: 1.6, focus: { x: end.x, y: end.y + h * 0.7, z: end.z }, beats: [] } };
    const long = shotLength(first), hit = Math.min(T.eye + m.at, long - T.after), u = hit / long, foot = { x: end.x + d.x * 0.7, y: end.y + 0.05, z: end.z + d.z * 0.7 };
    first.film!.beats = [{ at: 0.02, sound: { name: m.cry, p: e.p, db: 5 } }, { at: u, shake: m.force, secs: 0.8, slow: T.held, sound: [{ name: m.blow, p: end, db: 5 }, ...(m.force >= 1 ? [{ name: 'land_crush', p: end, db: 3 }] : [])],
      ...(m.force >= 0.6 ? { burst: { p: foot, what: 'dust' as const, size: 1 + m.force, n: 10, wide: 1, deep: 1 } } : {}), ...(m.force >= 1 ? { rubble: { p: foot, n: 14, size: 0.16, speed: 3.4, wide: 0.8, deep: 0.8, floor: end.y } } : {}) }];
    const P = s.player.p, shots = [first]; for (const a of [-1.05, 1.05, -0.7, 0.7]) { const q = turn({ x: -d.x, z: -d.z }, a), c = { x: P.x + q.x * 2.1, y: P.y + 0.85, z: P.z + q.z * 2.1 }; if (s.world.ray({ x: P.x, y: P.y + 1.5, z: P.z }, c, 0.25) < 0.99) continue;
      shots.push({ dur: T.him, from: c, to: { x: P.x + q.x * 1.8, y: P.y + 0.95, z: P.z + q.z * 1.8 }, look: { x: P.x, y: P.y + 1.42, z: P.z }, fov: 40, cast: [{ who: 'dante', p: { ...P }, yaw: Math.atan2(d.x, d.z) }], film: { cut: 'cut', path: 'line', focus: 'dante' } }); break; }
    const scene: Scene = { id: ID + type, canto: String(m.ref[0]), teach: { point: '', source: '' }, shots };
    this.cast = { e, m, scene, double: { ...e, p: { ...e.p }, yaw: Math.atan2(-d.x, -d.z), act: null, pain: null, still: 0, state: 'chase' }, go: { x: d.x * reach, z: d.z * reach, from: T.eye + mv.go.from, to: T.eye + Math.max(mv.go.to, mv.go.from + 0.1), m: reach }, hit, end: T.eye + mv.dur }; return scene;
  }
  /** The scene now playing, if it is one of these. */
  of(id: string | null): Scene | null { return id?.startsWith(ID) && this.cast?.scene.id === id ? this.cast.scene : null; }
  /** What this foe's body should show instead of itself while it is on screen, or null. */
  double(e: Enemy, on: OnScreen | null): Enemy | null {
    const c = this.cast; if (!c || !on || c.e !== e || on.id !== c.scene.id || on.shot !== 0) return null; const t = on.u * shotLength(c.scene.shots[0]), x = c.double, a = t - T.eye, mv = foeMoves(e.spawn.kind as FoeKind)[c.m.move], k = Math.min(1, Math.max(0, (t - c.go.from) / (c.go.to - c.go.from)));
    x.p.x = e.p.x + c.go.x * k; x.p.z = e.p.z + c.go.z * k; x.speed = k > 0 && k < 1 ? c.go.m / (c.go.to - c.go.from) : 0;
    if (a < 0 || t >= c.end) { x.act = null; x.state = 'circle'; x.t = Math.max(0, a < 0 ? t : t - c.end); return x; }
    if (!x.act) x.act = { id: c.m.move, t: 0, n: 1 }; x.act.t = a; const from = mv.hits[0]?.from ?? c.m.at, to = mv.hits[0]?.to ?? from + 0.1, st = a < from ? 'windup' : a < to ? 'strike' : 'recover'; x.t = a - (st === 'windup' ? 0 : st === 'strike' ? from : to); x.state = st; return x;
  }
  /** The name to be written on the picture now, or null. */
  name(on: OnScreen | null): Meeting | null { const c = this.cast; return c && on && on.id === c.scene.id && on.shot === 0 && on.u * shotLength(c.scene.shots[0]) >= c.hit - 0.02 ? c.m : null; }
  /** Call every frame with what `name` gave: true when it has changed. */
  changed(m: Meeting | null) { const n = m?.name ?? ''; if (n === this.shown) return false; this.shown = n; return true; }
}
/** Remembers in this browser, until the game's own memory of the story is there to be handed in. */
export function rememberMet(key = 'inferno.met'): Known {
  let all: string[] = []; try { all = JSON.parse(localStorage.getItem(key) ?? '[]') as string[]; } catch { /* private mode */ }
  const set = new Set(all); return { has: t => set.has(t), add: t => { if (set.has(t)) return; set.add(t); try { localStorage.setItem(key, JSON.stringify([...set])); } catch { /* private mode */ } } };
}
