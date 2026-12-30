import { Actions } from './actions.ts';
/** Remembers the last seconds of play, so that a note can say what led up to it: a fault is mostly over by the time a hand has reached the key. */
import type { Game } from '../game.ts';
import { machine } from '../gauge.ts';
import { readSave } from '../save.ts';
import type { SimEvent, V3 } from '../sim/types.ts';
import type { Pictures } from './post.ts';

/** The strip of small pictures: how many across and down, their size, and the milliseconds between them. */
const STRIP = { across: 4, down: 3, w: 480, h: 270, every: 500 }, WIDE = 1600;
const TRAIL = { every: 250, most: 60 }, EVENTS = 60, FRAMES = 300, ERRORS = 20;
const r2 = (n: number) => Math.round(n * 100) / 100, at3 = (p: V3) => [r2(p.x), r2(p.y), r2(p.z)];
/** The route point nearest to a place, which is where tools/shot.mjs can take one to. */
export function nearestRoute(route: readonly { p: V3 }[], p: V3) { let best = -1, far = Infinity; route.forEach((q, i) => { const d = Math.hypot(q.p.x - p.x, q.p.y - p.y, q.p.z - p.z); if (d < far) { far = d; best = i; } }); return { point: best, metres: best < 0 ? null : r2(far) }; }
/** Middle and worst frame of a list of milliseconds, and frames a second over all of it. */
export function pace(ms: readonly number[]) { if (!ms.length) return null; const l = [...ms].sort((a, b) => a - b); return { fps: r2(1000 * l.length / l.reduce((a, b) => a + b, 0)), middle: r2(l[l.length >> 1]!), slow: r2(l[Math.min(l.length - 1, Math.floor(l.length * 0.95))]!), p99: r2(l[Math.ceil(l.length * 0.99) - 1]!), worst: r2(l.at(-1)!) }; }
/** An event in few words, without the long lists some of them carry. */
export function brief(e: SimEvent) { const o: Record<string, unknown> = {}; for (const [k, v] of Object.entries(e)) if (k !== 'p' && v !== null && typeof v !== 'object') o[k] = typeof v === 'number' ? r2(v) : v; return o; }

export class Moment {
  private actions = new Actions(); private g: Game; private seed = 1; private began = 0; private frames: number[] = []; private trail: unknown[] = []; private events: unknown[] = []; private errors: unknown[] = [];
  private strip = document.createElement('canvas'); private shots = 0; private shotAt = 0; private trailAt = 0;
  constructor(g: Game) {
    this.g = g; g.onIntent = (i, tick) => this.actions.sample(i, tick); this.strip.width = STRIP.across * STRIP.w; this.strip.height = STRIP.down * STRIP.h;
    const load = g.load.bind(g), event = g.hud.event.bind(g.hud);
    g.load = async (id, seed = 1, ...how) => { await load(id, seed, ...how); this.actions = new Actions(); this.seed = seed; this.began = performance.now(); this.frames = []; this.trail = []; this.events = []; this.shots = 0; };
    g.hud.event = e => { if (e.t !== 'step') { this.events.push({ tick: g.sim.tick, ...brief(e) }); if (this.events.length > EVENTS) this.events.shift(); } event(e); };
    const note = (what: unknown) => { this.errors.push({ at: new Date().toISOString(), level: g.id, what: String((what as Error)?.stack ?? what).slice(0, 600) }); if (this.errors.length > ERRORS) this.errors.shift(); };
    addEventListener('error', e => note(e.error ?? e.message)); addEventListener('unhandledrejection', e => note(e.reason)); const say = console.error; console.error = (...a: unknown[]) => { note(a.map(x => (x as Error)?.stack ?? x).join(' ')); say(...a); };
  }
  /** After each frame of play has been drawn, in the same breath: a canvas forgets its picture once the browser has shown it. */
  frame(ms: number) {
    const g = this.g, now = performance.now(); if (g.paused || g.opening || !g.sim) return; if (ms > 0) { this.frames.push(ms); if (this.frames.length > FRAMES) this.frames.shift(); }
    if (now - this.trailAt >= TRAIL.every) { this.trailAt = now; const P = g.sim.player; this.trail.push([g.sim.tick, ...at3(P.p), r2(P.yaw), g.sim.cutscene ? `scene ${g.sim.cutscene}` : P.act ? `${P.state}/${P.act.id}` : P.state, r2(P.hp), Math.round(ms)]); if (this.trail.length > TRAIL.most) this.trail.shift(); }
    if (now - this.shotAt >= STRIP.every) { this.shotAt = now; const i = this.shots++ % (STRIP.across * STRIP.down); this.strip.getContext('2d')?.drawImage(g.r.domElement, (i % STRIP.across) * STRIP.w, Math.floor(i / STRIP.across) * STRIP.h, STRIP.w, STRIP.h); }
  }
  /** The picture as it stands, and the seconds before it, oldest first. */
  pictures(): Promise<Pictures> {
    const v = this.g.r.domElement, c = document.createElement('canvas'), k = Math.min(1, WIDE / v.width); c.width = Math.round(v.width * k); c.height = Math.round(v.height * k); this.g.frame(0); c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
    const n = STRIP.across * STRIP.down, have = Math.min(this.shots, n), first = this.shots - have, s = document.createElement('canvas'), x = s.getContext('2d'); s.width = this.strip.width; s.height = Math.ceil(have / STRIP.across) * STRIP.h;
    for (let i = 0; i < have; i++) { const from = (first + i) % n; x?.drawImage(this.strip, (from % STRIP.across) * STRIP.w, Math.floor(from / STRIP.across) * STRIP.h, STRIP.w, STRIP.h, (i % STRIP.across) * STRIP.w, Math.floor(i / STRIP.across) * STRIP.h, STRIP.w, STRIP.h); }
    const blob = (c: HTMLCanvasElement, q: number) => new Promise<Blob | null>(r => { if (c.width && c.height) c.toBlob(r, 'image/jpeg', q); else r(null); });
    return Promise.all([blob(c, 0.82), blob(s, 0.7)]).then(([now, before]) => ({ now, before }));
  }
  /** Everything about now that could help to find it again. Taken before the note is written, while it is still true. */
  taken(page: string | null) {
    const g = this.g, s = g.sim, P = s.player, cam = g.rail.cam, film = g.director.onScreen, i = g.r.info, away = (p: V3) => Math.hypot(p.x - P.p.x, p.y - P.p.y, p.z - P.p.z), o = g.ctl.options;
    return {
      level: g.id, title: s.level.title, canto: s.level.canto, menu: page, scene: s.cutscene ? { id: s.cutscene, shot: film?.shot ?? null, through: film ? r2(film.u) : null } : null, objective: s.objective, route: nearestRoute(s.level.route, P.p), checkpoint: at3(s.checkpoint),
      sim: { seed: this.seed, tick: s.tick, seconds: r2(s.time), deaths: s.deaths, cause: s.cause, choices: { ...s.choices }, resumed: g.resumed }, /* where he last saved, to take the game up from there: Game.load(level, seed, kept) */ save: readSave(), minutesHere: r2((performance.now() - this.began) / 60000),
      dante: { p: at3(P.p), yaw: r2(P.yaw), state: P.state, t: r2(P.t), hp: r2(P.hp), ire: r2(P.ire), weapon: P.weapon, act: P.act?.id ?? null, finisher: P.fin?.id ?? null, lock: P.lock, on: P.on?.id ?? null, cold: r2(P.cold), sink: r2(P.sink) },
      camera: { p: at3(cam.position), yaw: r2(g.rail.yaw), fov: cam.fov },
      foes: s.enemies.filter(e => e.state !== 'dormant').sort((a, b) => away(a.p) - away(b.p)).slice(0, 14).map(e => ({ id: e.id, kind: e.spawn.kind, state: e.state, move: e.act?.id ?? null, hp: r2(e.hp), p: at3(e.p), metres: r2(away(e.p)) })), foesAwake: s.enemies.filter(e => e.state !== 'dormant' && e.state !== 'dead').length,
      speed: { ...pace(this.frames), /* milliseconds, newest last: an even rate can still stutter */ frames: this.frames.slice(-150).map(r2), scale: r2(g.pace.scale), calls: i.render.drawCalls, triangles: i.render.triangles },
      machine: { card: machine(g), screen: `${innerWidth} by ${innerHeight} at ${devicePixelRatio}`, browser: navigator.userAgent, device: g.ctl.device, mouse: o.mouseSensitivity, reducedMotion: g.rail.opts.reducedMotion },
      /* tick, x, y, z, yaw, what he does, health, milliseconds of the frame */ actions: [...this.actions.recent], trail: [...this.trail], events: [...this.events], errors: [...this.errors],
    };
  }
}
