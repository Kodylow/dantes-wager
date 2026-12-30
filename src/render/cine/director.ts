import type { Object3D } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { Cast, Line, Scene, Shot } from '../../story/types.ts';
import type { V3 } from '../../sim/types.ts';
import { angDiff, clamp, lerp } from '../../sim/math.ts';
import { makeFigure, type Rig } from '../characters.ts';
import type { Rail } from '../camera.ts';
import type { OnScreen } from '../props/types.ts';
import { alike, doing, frame, type Frame, headOf, headroom, mixV, placeOf, project, shotLength, sight, speaker, unbroken, walks } from './film.ts';
import { CastLights } from './lights.ts';
import { Ground } from './ground.ts';
import { SCENES } from '../../story/index.ts';
import { before, keyOf } from '../../story/spoken.ts';
import { fetchLips } from '../face/lips.ts';
import { type Beat, type Blaze, type Burst, Force, type Glow, LAMP, list, type Noise, passed } from './beats.ts';
import { Rubble } from './rubble.ts';
import { Shaft } from './shaft.ts';

/** What the director may ask of the rest of the game. */
export interface Crew {
  /** Subtitle and voice for a new shot. */
  line(l: Line | null): void;
  /** How much of the picture shows through the black, 0 to 1. */
  veil(open: number): void;
  /** The shots are over. Ask the scene's question if it has one, then call `finish`. Called once. */
  ask(s: Scene): void;
  /** Hand the world back to the player. */
  over(): void;
  /** Flames, dust and sounds that a shot asks for (beats.ts). Without them the scene plays, quieter. */
  blaze?(b: Blaze, age?: number): void; glow?(b: Glow, age?: number): void; burst?(b: Burst): void; noise?(n: Noise): void;
  /** The scene begins or is over: whatever burned for it goes out. A cut inside it leaves the fire burning. */
  hush?(): void;
  /** A cut: the lamps set for the last picture are taken away (`LAMP`). */
  dim?(): void;
}
/** A lamp that is there from the first frame of its picture, lit at the cut itself. */
const standing = (b: Beat, g: Glow) => b.at === 0 && g.secs >= LAMP;
/** Focus for the lens, and who in the picture is a body and not stone. The image may use them or not. */
export interface Lens { focus?: { dist: number; amount: number } | null; figures?: { x: number; y: number; z: number; r: number }[] | null }

const T = {
  close: 0.32, open: 0.55, dip: 0.26, turn: 0.75, glide: 1.25, join: 1.7,
  /** The camera walks back to the player instead of cutting when it is this near and Dante stands this close to where he is about to move. */
  glideFar: 16, step: 0.9,
};
const ease = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
interface Player { rig: Rig; yaw: number; /** Where he is turning to. */ aim: number; p: V3; /** Shot he was last seen in. */ seen: number; turn: number; from: number }
/** Along a walk the ground is looked for at these. */
const STEPS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];
type Phase = 'close' | 'roll' | 'dip' | 'ask' | 'end';

/** Plays a level's cutscenes: camera, cast, light, focus and the way in and out. One per level. It reads the sim and never changes it. */
export class Director {
  private rail: Rail; private root: Object3D; private sim: Sim; private crew: Crew; private lights: CastLights; private troupe = new Map<string, Player>();
  private s: Scene | null = null; private i = 0; private t = 0; private clock = 0; private phase: Phase = 'close'; private open = 1; private push = 0; private lift: [number, number, number] = [0, 0, 0]; private step = 0; private seed = 0;
  /** The last picture of the shot before, when this one is joined to it instead of cut. */
  private joined: (Frame & { fov: number }) | null = null;
  /** Seconds since the black at the end of a scene, while the picture opens again over play. */
  private fade = 9;
  private force = new Force(); private rubble = new Rubble(); private shaft = new Shaft();
  /** Share of normal speed the scene is running at. The rest of the picture should keep to it. */
  rate = 1;
  constructor(rail: Rail, root: Object3D, sim: Sim, crew: Crew) { this.rail = rail; this.root = root; this.sim = sim; this.crew = crew; this.lights = new CastLights(root, sim.level.mood); root.add(this.rubble.mesh, this.shaft.root); const id = sim.level.id; this.ground = new Ground(root, Object.values(SCENES).filter(s => s.id.startsWith(id + '.') || s.id.startsWith(id + '-')).flatMap(s => s.shots.flatMap(x => (x.cast ?? []).flatMap(c => walks(c) ? STEPS.map(u => placeOf(c, u)) : [c.p])))); }
  private ground: Ground;
  /** Where he stands on what is drawn, and not on what the rules say. */
  private stands(c: Cast, u: number): V3 { const p = placeOf(c, u); if (!walks(c)) return { ...p, y: p.y + this.ground.under(p) }; const n = STEPS.length - 1, k = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(k)), a = this.ground.under(placeOf(c, STEPS[i])), b = this.ground.under(placeOf(c, STEPS[i + 1])); return { ...p, y: p.y + a + (b - a) * (k - i) }; }

  /** True while the picture is the film's: the player's own body and the foes should be out of it. */
  get rolling() { return !!this.s && this.phase !== 'close'; }
  get scene() { return this.s; }
  /** For props that play a part. While a question waits, the last shot stays up, finished. */
  get onScreen(): OnScreen | null { if (!this.s || !this.rolling) return null; const u = Math.min(1, this.t / this.dur), f = frame(this.shot, u), now = this.phase === 'ask' ? 1 : u, c = this.shot.cue, q = c && Math.min(lerp(c[0], c[1], now), Math.ceil(c[1]) - 1e-4); return { id: this.s.id, shot: q === undefined ? this.i : Math.floor(q), u: q === undefined ? now : q % 1, eye: f.eye, look: f.look, said: this.saying() }; }
  private saying() { const s = this.s!; let i = this.i, t = this.t; while (i > 0 && s.shots[i].on) t += shotLength(s.shots[--i]!); const l = s.shots[i].line; return l?.ref ? { who: l.who, key: keyOf(l), t: t - before(l) } : undefined; }
  /** Where the picture is about: shadows should be drawn round here. Null when the player is. */
  get centre(): V3 | null {
    if (!this.rolling) return null; const s = this.shot, u = Math.min(1, this.t / this.dur), f = frame(s, u), d = Math.hypot(f.look.x - f.eye.x, f.look.z - f.eye.z), near = s.cast?.map(c => placeOf(c, u)).filter(p => Math.hypot(p.x - f.look.x, p.z - f.look.z) < 40);
    return near?.length ? near.reduce((a, p) => ({ x: a.x + p.x / near.length, y: a.y + p.y / near.length, z: a.z + p.z / near.length }), { x: 0, y: 0, z: 0 }) : d > 30 ? mixV(f.eye, f.look, 30 / d) : f.look;
  }
  private get shot(): Shot { return this.s!.shots[this.i]; }
  private get dur() { return shotLength(this.shot); }

  /** How far a shot that begins in the dark has come out of it. */
  private get lit() { const b = this.rolling && this.shot.film?.black; return b ? ease((this.t / this.dur - b[0]) / (b[1] - b[0])) : 1; }

  /** One display frame while the sim holds a cutscene. `skip` goes on to the next line, over whatever is silent before it; 'scene' goes to the end of it all, where only a question still waits. */
  play(s: Scene, dt: number, skip: boolean | 'scene') {
    if (this.s?.id !== s.id) this.begin(s, this.sim.tick > 3 && !skip);
    if (skip === 'scene' && this.phase !== 'ask') return this.pass(s);
    const real = dt; this.rate = this.force.rate(dt); dt *= this.rate; const c = this.phase; this.clock += dt; if (c === 'ask' || c === 'end') this.push += dt;
    if (c === 'close') { this.open = Math.max(0, this.open - dt / T.close); if (this.open <= 0 || skip) this.cut(skip ? this.line(0) : 0); }
    else if (c === 'dip') { this.open = Math.max(0, this.open - dt / T.dip); if (this.open <= 0 || skip) this.cut(skip ? this.line(this.i + 1) : this.i + 1); }
    else if (c === 'end') { this.open = Math.max(0, this.open - dt / T.close); if (this.open <= 0 || skip) return this.leave(false); }
    else {
      this.open = Math.min(1, this.open + dt / T.open); if (c === 'roll') { const was = this.t / this.dur; this.t += dt; this.strike(was, this.t / this.dur); }
      if (c === 'roll' && (this.t >= this.dur || skip)) { const to = skip ? s.shots.findIndex((x, j) => j > this.i && x.line && !x.on) : this.i + 1, n = s.shots[to]; if (!n) { if (skip) this.t = this.dur; this.last(); if (!this.s) return; } else if (n.film?.cut === 'dip' && !skip) this.phase = 'dip'; else this.cut(to); }
    }
    this.crew.veil(ease(this.open) * this.lit); this.rubble.update(dt); this.shaft.update(dt, this.rail.cam.position); if (this.rolling) this.picture(dt, real);
  }
  /** The first shot from `i` on that begins a line, or `i` when no more is said. */
  private line(i: number) { const s = this.s!.shots, k = s.findIndex((x, j) => j >= i && x.line && !x.on); return k < 0 ? i : k; }
  /** The rest of the scene is not wanted. */
  private pass(s: Scene) { if (!s.choice || this.phase === 'end') return this.leave(false); this.cut(s.shots.length - 1); this.t = this.dur; this.last(); }
  /** After the player has answered, or straight away when nothing was asked. */
  finish() {
    if (!this.s) return; const d = this.troupe.get('dante'), P = this.sim.player.p, cam = this.rail.cam.position, near = Math.hypot(cam.x - P.x, cam.y - P.y - 1.4, cam.z - P.z);
    const here = !!d && d.seen === this.i && Math.hypot(d.p.x - P.x, d.p.y - P.y, d.p.z - P.z) < T.step;
    if (here && near < T.glideFar && near > 1.2 && this.sim.world.ray({ x: P.x, y: P.y + 1.5, z: P.z }, cam, 0.25) > 0.99) this.leave(true); else { this.phase = 'end'; this.crew.line(null); }
  }
  /** Drop the scene at once, as when a level is left or a run is replayed without pictures. */
  stop() { if (!this.s) return; this.s = null; this.rate = 1; this.force.clear(); this.rubble.clear(); this.shaft.clear(); this.crew.hush?.(); this.open = 1; this.crew.veil(1); for (const a of this.troupe.values()) a.rig.root.visible = false; }
  /** For photographs: the shot as it stands at `u`, with nothing fading. */
  show(s: Scene, i: number, u = 0.5) { this.begin(s, false); this.clock = 5; this.cut(clamp(i, 0, s.shots.length - 1)); this.t = this.dur * u;
    // A direct seek into a continuing line bypasses its first shot.
    if (this.shot.on) {
      let first = this.i;
      while (first > 0 && s.shots[first].on) first--;
      this.crew.line(s.shots[first].line ?? null);
    }
    for (const b of passed(this.shot, 0, u)) { const age = (u - b.at) * this.dur; if (b.shaft) this.shaft.shine(b.shaft, age); for (const q of list(b.glow)) if (!standing(b, q)) this.crew.glow?.(q, age); for (const q of list(b.fire)) this.crew.blaze?.(q, age); for (const q of list(b.rubble)) { this.rubble.throw(q); for (let k = 0; k < age * 30; k++) this.rubble.update(1 / 30); } } for (const c of this.shot.cast ?? []) this.settle(this.troupe.get(c.who.toLowerCase())!.rig, c, u); this.open = 1; for (const a of this.troupe.values()) a.turn = 9; }
  /** Hands focus and figures to the image, if the image has a use for them. */
  dress(image: object) {
    const lens = image as Lens; if (!('focus' in lens) && !('figures' in lens)) return; if (!this.rolling) { lens.focus = null; lens.figures = null; return; }
    const s = this.shot, u = Math.min(1, this.t / this.dur), f = frame(s, u), want = s.film?.focus, who = typeof want === 'string' ? s.cast?.find(c => c.who.toLowerCase() === want.toLowerCase()) : want ? undefined : speaker(s);
    let at = typeof want === 'object' ? want : f.look; if (who) { const p = placeOf(who, u), q = { x: p.x, y: p.y + (headOf(who) ?? 1), z: p.z }, v = project(f, s.fov ?? 42, this.rail.cam.aspect, q); if (v.z > 0.5 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1.1) at = q; }
    const dist = Math.hypot(at.x - f.eye.x, at.y - f.eye.y, at.z - f.eye.z);
    // A long lens on something near throws the rest soft; a wide view of a valley is sharp all through.
    lens.focus = { dist, amount: clamp((1 - (dist - 2) / 12) * (50 / (s.fov ?? 42)), 0, 1) * (s.film?.soft ?? 1) }; lens.figures = (s.cast ?? []).map(c => ({ ...placeOf(c, u), r: Math.max(0.75, (headOf(c) ?? 1.6) * 0.45) }));
    // The image reads only the first few, so the nearest come first.
    const far = (p: V3) => Math.hypot(p.x - f.eye.x, p.y - f.eye.y, p.z - f.eye.z); lens.figures.sort((a, b) => far(a) - far(b));
  }
  /** Everything the shot asks for between these two moments. */
  private strike(from: number, to: number) { for (const b of passed(this.shot, from, to)) { this.force.take(b); for (const q of list(b.rubble)) this.rubble.throw(q); if (b.shaft) this.shaft.shine(b.shaft); for (const q of list(b.glow)) if (!standing(b, q)) this.crew.glow?.(q); for (const q of list(b.fire)) this.crew.blaze?.(q); for (const q of list(b.burst)) this.crew.burst?.(q); for (const q of list(b.sound)) this.crew.noise?.(q); } }
  dispose() { this.rubble.dispose(); this.shaft.dispose(); this.stop(); this.lights.dispose(); for (const a of this.troupe.values()) a.rig.root.removeFromParent(); this.troupe.clear(); }

  private begin(s: Scene, close: boolean) { this.force.clear(); this.rubble.clear(); this.shaft.clear(); this.crew.hush?.(); this.rate = 1; for (const a of this.troupe.values()) { a.rig.root.visible = false; a.seen = -9; } this.s = s; this.i = 0; this.t = this.clock = this.push = 0; this.phase = 'close'; this.open = !close ? 0 : this.fade < T.open ? ease(this.fade / T.open) : 1; this.fade = 9; this.lights.refresh(); for (const x of s.shots) if (x.line?.ref) void fetchLips(keyOf(x.line)); }
  private last() { this.phase = 'ask'; this.push = 0; const s = this.s!; if (s.choice) this.crew.ask(s); else this.finish(); }
  private leave(glide: boolean) {
    this.s = null; this.rate = 1; this.force.clear(); this.rubble.clear(); this.shaft.clear(); this.crew.hush?.(); for (const a of this.troupe.values()) a.rig.root.visible = false; this.crew.line(null);
    const cam = this.rail.cam, from = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov }; this.crew.over(); if (glide) this.rail.glide(from, T.glide); else this.fade = 0; if (glide) this.crew.veil(1);
  }
  /** Every frame of play. Lifts the last black. */
  idle(dt: number) { if (this.s) this.stop(); if (this.fade >= T.open) return; this.fade += dt; this.open = 1; this.crew.veil(ease(this.fade / T.open)); }

  private cut(i: number) {
    const b = this.phase === 'roll' && i === this.i + 1 ? this.shot : null, x = this.s!.shots[i], step = this.step, end = b ? frame(b, Math.min(1, this.t / shotLength(b))) : null;
    this.joined = b && end && !x.film?.cut && unbroken(b, x) && alike(b, x) ? { eye: mixV(end.eye, end.look, step), look: end.look, fov: b.fov ?? 42 } : null;
    this.crew.dim?.(); for (const b of this.s!.shots[i].film?.beats ?? []) for (const q of list(b.glow)) if (standing(b, q)) this.crew.glow?.(q);
    this.i = i; this.t = 0; this.phase = 'roll'; const s = this.shot, f = frame(s, 0); if (!this.joined) { const on = this.about(s, f); this.lights.set(f.eye, f.look, s.film, on?.far, s.fov, on?.c.yaw); }
    for (const a of this.troupe.values()) a.rig.root.visible = false;
    for (const c of s.cast ?? []) {
      let a = this.troupe.get(c.who.toLowerCase());
      if (!a) { a = { rig: makeFigure(c.who.split('#')[0]), yaw: c.yaw, aim: c.yaw, p: c.p, seen: -9, turn: 9, from: c.yaw }; this.lights.dress(a.rig.root); this.root.add(a.rig.root); this.troupe.set(c.who.toLowerCase(), a); }
      // Someone who has not moved since the last shot turns on his feet; anyone else was simply already facing that way.
      const stayed = a.seen === i - 1 && Math.hypot(a.p.x - c.p.x, a.p.y - c.p.y, a.p.z - c.p.z) < 0.5; a.from = stayed ? a.yaw : c.yaw; a.turn = stayed && Math.abs(angDiff(c.yaw, a.from)) > 0.06 ? 0 : 9; a.aim = c.yaw; a.seen = i; a.rig.root.visible = true; if (!stayed) this.settle(a.rig, c);
    }
    if (!this.joined) this.seed = i * 3.7 + s.from.x; const exact = s.film?.exact, fov = s.fov ?? 42, asp = this.rail.cam.aspect; this.lift = exact ? [0, 0, 0] : [headroom(s, 0, fov, asp), headroom(s, 0.5, fov, asp), headroom(s, 1, fov, asp)]; this.step = exact ? 0 : this.clear(s); if (!s.on) this.crew.line(s.line ?? null);
  }
  /** Whoever stands nearest to the middle of the picture, and how far from the lens. The lamps are hung for them. */
  private about(s: Shot, f: { eye: V3; look: V3 }) {
    const d = Math.hypot(f.look.x - f.eye.x, f.look.y - f.eye.y, f.look.z - f.eye.z) || 1, x = (f.look.x - f.eye.x) / d, y = (f.look.y - f.eye.y) / d, z = (f.look.z - f.eye.z) / d; let best: { c: Cast; far: number } | null = null, off = Infinity;
    for (const c of s.cast ?? []) { const p = placeOf(c, 0), px = p.x - f.eye.x, py = p.y + 1.4 - f.eye.y, pz = p.z - f.eye.z, far = px * x + py * y + pz * z; if (far < 0.3) continue; const o = Math.hypot(px - x * far, pz - z * far) / far; if (o < off) { off = o; best = { c, far }; } } return best;
  }
  /** Run a figure in before the cut, unseen: cloth hangs, and whoever is walking is already in stride. */
  private settle(rig: Rig, c: Cast, u = 0) {
    // Bodies step to wherever they are put if it is near. Seen far off first, they know it for a cut and simply stand there.
    const n = 24, h = 1 / 30; rig.root.position.set(c.p.x, c.p.y + 500, c.p.z); const d = doing(c, u), how = { eyes: sight(this.shot, d.eyes, u), hand: d.hand, mood: d.mood }; rig.pose(d.pose, this.clock - (n + 1) * h, how); rig.root.rotation.y = d.yaw;
    for (let k = n; k > 0; k--) { const p = this.stands(c, u - k * h / this.dur); rig.root.position.set(p.x, p.y, p.z); rig.pose(d.pose, this.clock - k * h, how); }
  }
  /** How far along its own view a camera left standing in rock must step to be out of it, for the whole of the shot. */
  private clear(s: Shot) {
    const w = this.sim.world, solids = this.sim.level.solids.filter(q => !q.hidden && w.present(q.id)).map(q => w.solid(q.id) ?? q), inside = (p: V3) => solids.some(q => { const x = p.x - q.c.x, z = p.z - q.c.z, c = Math.cos(q.yaw), n = Math.sin(q.yaw); return Math.abs(p.y - q.c.y) < q.h.y + 0.08 && Math.abs(x * c - z * n) < q.h.x + 0.08 && Math.abs(x * n + z * c) < q.h.z + 0.08; });
    let k = 0; for (const u of [0, 0.25, 0.5, 0.75, 1]) { const f = frame(s, u), d = Math.hypot(f.look.x - f.eye.x, f.look.y - f.eye.y, f.look.z - f.eye.z) || 1; let j = k; while (j < 0.6 && inside(mixV(f.eye, f.look, j))) j += 0.15 / d; if (j < 0.6) k = j; } return k;
  }
  private picture(dt: number, real = dt) {
    const s = this.shot, u = Math.min(1, this.t / this.dur), f = frame(s, u); if (this.step) f.eye = mixV(f.eye, f.look, this.step);
    // While the question waits the camera goes on creeping in, slower and slower, and the cast go on breathing.
    if (this.push) f.eye = mixV(f.eye, f.look, 0.09 * (1 - Math.exp(-this.push / 9)));
    let fov = s.fov ?? 42; const j = this.joined, k = j ? ease(this.t / T.join) : 1; if (j && k < 1) { f.eye = mixV(j.eye, f.eye, k); f.look = mixV(j.look, f.look, k); fov = j.fov + (fov - j.fov) * k; }
    const [a, b, c] = this.lift, tilt = u < 0.5 ? a + (b - a) * ease(u * 2) : b + (c - b) * ease(u * 2 - 1);
    this.lights.follow(f.eye, f.look); this.rail.film(f.eye, f.look, fov, this.clock, this.seed, tilt, s.film?.hand ?? 1); const [x, y, z, h] = this.force.shake(real); if (!this.rail.opts.reducedMotion) { const m = this.rail.cam, r = s.film?.roll; m.position.y += h; m.rotateX(x); m.rotateY(y); m.rotateZ(z + (r ? lerp(r[0], r[1], ease(clamp(u * 1.6 - 0.15, 0, 1))) : 0)); }
    const says = s.line ? speaker(s) : undefined; for (const c of s.cast ?? []) {
      const m = this.troupe.get(c.who.toLowerCase())!, p = this.stands(c, u), d = doing(c, u); m.turn += dt; m.p = p; if (Math.abs(angDiff(d.yaw, m.aim)) > 0.06) { m.from = m.yaw; m.turn = 0; m.aim = d.yaw; } m.yaw = m.turn < T.turn ? m.from + angDiff(d.yaw, m.from) * ease(m.turn / T.turn) : d.yaw;
      m.rig.root.position.set(p.x, p.y, p.z); m.rig.root.rotation.y = m.yaw; m.rig.pose(d.pose, this.clock, { eyes: sight(s, d.eyes, u), hand: d.hand, mood: d.mood, say: c === says ? { key: keyOf(s.line!), t: this.t - before(s.line!) } : null });
    }
  }
}
