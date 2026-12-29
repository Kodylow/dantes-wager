import { Vector3, WebGPURenderer } from 'three/webgpu';
import { Sim } from './sim/sim.ts';
import { DT } from './sim/math.ts';
import { LEVELS } from './levels/index.ts';
import { SCENES } from './story/index.ts';
import { loadPoem } from './story/verse.ts';
import type { Scene as Story } from './story/types.ts';
import { Stage } from './render/stage.ts';
import { Rail } from './render/camera.ts';
import { GuardianRigs } from './render/guardians/index.ts';
import { Fx } from './render/fx.ts';
import { Post } from './render/post.ts';
import { makeEnemy, makeFigure, makePlayer, type Rig } from './render/characters.ts';
import { Audio } from './audio/audio.ts';
import { Hud } from './ui/hud.ts';
import { Controls } from './ui/input.ts';
import { Bot } from './bot/bot.ts';

/** What the player has answered in earlier circles, by scene. */
const recall = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem('inferno.choices') ?? '{}'); } catch { return {}; } };
/** Owns the loop and joins the systems. Systems never import each other. */
export class Game {
  r: WebGPURenderer; sim!: Sim; stage!: Stage; rail = new Rail(); fx!: Fx; post!: Post; audio = new Audio(); hud: Hud; ctl: Controls; bot: Bot | null = null; paused = true; id = '';
  private me!: Rig; private guardians!: GuardianRigs; private foes = new Map<string, Rig>(); private cast = new Map<string, Rig>(); private acc = 0; private prev = new Vector3(); private scene: { s: Story; i: number; t: number; choosing: boolean } | null = null;
  constructor(canvas: HTMLCanvasElement, ui: HTMLElement, forceWebGL: boolean) { this.r = new WebGPURenderer({ canvas, antialias: true, forceWebGL }); this.r.shadowMap.enabled = true; this.r.info.autoReset = false; this.hud = new Hud(ui); this.ctl = new Controls(canvas); }
  async init() { void loadPoem(); await this.r.init(); this.resize(); addEventListener('resize', () => this.resize()); }
  resize() { this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(innerWidth, innerHeight, false); this.rail.cam.aspect = innerWidth / innerHeight; this.rail.cam.updateProjectionMatrix(); }
  load(id: string, seed = 1) {
    if (this.sim) { this.fx.dispose(); this.post.dispose(); this.guardians.dispose(); this.stage.dispose(); }
    const l = LEVELS[id] ?? LEVELS.gym; this.id = l.id; this.sim = new Sim(l, seed, recall()); this.stage = new Stage(l); this.fx = new Fx(this.stage.scene, this.sim); this.post = new Post(this.r, this.stage.scene, this.rail.cam); this.audio.level(l.id);
    this.guardians = new GuardianRigs(this.stage.scene, this.sim); this.me = makePlayer(); this.stage.scene.add(this.me.root); this.foes.clear(); this.cast.clear(); this.scene = null; this.bot = null; this.acc = 0;
    for (const e of this.sim.enemies) { const g = makeEnemy(e.spawn.kind); this.foes.set(e.id, g); this.stage.scene.add(g.root); }
    this.rail.snap(this.sim.player.p, l.yaw); this.prev.copy(this.sim.player.p as Vector3); try { if (id !== 'gym') localStorage.setItem('inferno.level', id); } catch { /* private mode */ }
  }
  /** One display frame. */
  frame(dt: number) {
    dt = Math.min(dt, 0.1); const s = this.sim; this.r.info.reset();
    if (!this.paused) {
      if (s.cutscene) this.play(dt);
      else {
        this.rail.look(this.ctl.lookX, this.ctl.lookY); this.ctl.lookX = this.ctl.lookY = 0; this.acc += dt;
        const inp = this.bot ? null : { ...this.ctl.read(this.rail.yaw, dt), look: this.rail.yaw };
        while (this.acc >= DT && !s.cutscene) { this.acc -= DT; this.prev.copy(s.player.p as Vector3); for (const e of s.step(inp ?? this.bot!.think())) { this.fx.event(e); this.audio.event(e); this.hud.event(e); if (e.t === 'hit' || e.t === 'strike') this.rail.kick(0.35); if (e.t === 'hurt') this.rail.kick(0.6); if (e.t === 'respawn') { this.rail.snap(s.player.p, s.player.yaw); this.prev.copy(s.player.p as Vector3); } if (e.t === 'next') { const n = e.level; queueMicrotask(() => { if (n === 'end') this.onEnd(); else this.load(n); }); } } for (const e of s.guardians.events) this.guardians.event(e); }
      }
    }
    const k = this.acc / DT, p = new Vector3().copy(this.prev).lerp(s.player.p as Vector3, s.cutscene ? 1 : k);
    this.me.root.position.copy(p); this.me.root.rotation.y = s.player.yaw; this.me.player?.(s.player, this.paused ? 0 : dt); this.me.root.visible = !s.cutscene && this.rail.fade < 0.9;
    for (const e of s.enemies) { const g = this.foes.get(e.id)!; g.root.visible = !s.cutscene && e.state !== 'dormant' && !(e.state === 'dead' && e.t > 4); g.root.position.set(e.p.x, e.p.y, e.p.z); g.root.rotation.y = e.yaw; g.enemy?.(e, dt); }
    if (!s.cutscene) this.rail.follow(s, p, dt);
    this.stage.update(s.player.p, s.level, performance.now() / 1000, dt, s, this.onScreen()); this.guardians.update(s, s.cutscene || this.paused ? 0 : dt); this.stage.moving.update(s, s.cutscene ? 1 : k, performance.now() / 1000); this.fx.update(s, dt); this.audio.listen(this.rail.yaw); this.audio.update(s, dt); this.hud.update(s, dt); this.post.render(s, dt);
  }
  /** While a choice waits, the last shot stays up, finished. */
  private onScreen() { const c = this.scene; if (!c) return null; const shot = Math.min(c.i, c.s.shots.length - 1); return { id: c.s.id, shot, u: shot < c.i ? 1 : Math.min(1, c.t / c.s.shots[shot].dur) }; }
  onEnd() { this.paused = true; }
  private play(dt: number) {
    const id = this.sim.cutscene!; if (!this.scene || this.scene.s.id !== id) { const s = SCENES[id]; if (!s) { console.warn('missing scene', id); this.sim.endCutscene(); return; } this.scene = { s, i: 0, t: 0, choosing: false }; this.ctl.skip = false; this.cue(); }
    const c = this.scene; if (c.choosing) return; const shot = c.s.shots[c.i]; c.t += dt; this.rail.shot(shot, Math.min(1, c.t / shot.dur));
    for (const a of shot.cast ?? []) { const g = this.cast.get(a.who)!, u = Math.min(1, c.t / shot.dur), to = a.to ?? a.p; g.root.position.set(a.p.x + (to.x - a.p.x) * u, a.p.y + (to.y - a.p.y) * u, a.p.z + (to.z - a.p.z) * u); g.root.rotation.y = a.yaw; g.pose(a.pose ?? 'stand', c.t); }
    if (c.t < shot.dur && !this.ctl.skip) return; this.ctl.skip = false;
    if (++c.i < c.s.shots.length) { c.t = 0; this.cue(); return; } const end = () => { this.hud.subtitle(null); for (const g of this.cast.values()) g.root.visible = false; this.scene = null; this.sim.endCutscene(); this.rail.snap(this.sim.player.p, this.sim.player.yaw); };
    if (c.s.choice) { c.choosing = true; document.exitPointerLock(); this.hud.choose(c.s.choice, o => { this.sim.choose(c.s.id, o); try { localStorage.setItem('inferno.choices', JSON.stringify(this.sim.choices)); } catch { /* private mode */ } this.sim.player.ire = c.s.choice!.options.find(x => x.id === o)!.ire; this.ctl.lock(); end(); }); } else end();
  }
  private cue() { const shot = this.scene!.s.shots[this.scene!.i]; for (const g of this.cast.values()) g.root.visible = false; for (const a of shot.cast ?? []) { let g = this.cast.get(a.who); if (!g) { g = makeFigure(a.who); this.cast.set(a.who, g); this.stage.scene.add(g.root); } g.root.visible = true; } this.hud.subtitle(shot.line ?? null); if (shot.line) this.audio.line(shot.line.who, shot.line.text); }
  // --- test hooks ---
  /** Let the bot play, unrendered, until it reaches route point `n`. */
  ff(n: number) { const s = this.sim; this.bot ??= new Bot(s); while (this.bot.i < n && s.tick < 60 * 1800) { if (s.cutscene) s.endCutscene(); if (s.done) break; for (const e of s.step(this.bot.think())) this.hud.event(e); } this.prev.copy(s.player.p as Vector3); this.rail.snap(s.player.p, s.player.yaw); }
  showShot(id: string, i: number) { this.sim.cutscene = id; this.scene = { s: SCENES[id], i, t: SCENES[id].shots[i].dur / 2, choosing: false }; this.cue(); }
  info() { const i = this.r.info; return { level: this.id, state: this.sim.player.state, p: this.sim.player.p, hp: this.sim.player.hp, objective: this.sim.objective, calls: i.render.drawCalls, tris: i.render.triangles, tick: this.sim.tick }; }
}
