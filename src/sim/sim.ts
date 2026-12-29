import type { Action, EnemySpawn, EnemyState, Input, IreBand, Level, MoveKind, PlayerState, SimEvent, SimpleEvent, Solid, Trigger, V3, Wind, Zone } from './types.ts';
import { World, type Face } from './world.ts';
import { angDiff, clamp, DT, fwd, hdist, inZone, lerp, rng, turn, v, yawOf } from './math.ts';
import { T } from './tuning.ts';

export interface Player {
  p: V3; vel: V3; yaw: number; state: PlayerState; t: number; hp: number; ire: number; wrath: number;
  move: { kind: MoveKind; from: V3; to: V3; dur: number; arc: number } | null;
  climb: { s: Solid; nx: number; nz: number } | null;
  combo: number; attackHit: boolean; assisted: boolean; dive: V3 | null; sinceHurt: number; inWind: boolean;
}
export interface Enemy {
  id: string; spawn: EnemySpawn; p: V3; yaw: number; state: EnemyState; t: number; hp: number; seen: number; speed: number; leg: number;
}
export interface Strike { p: V3; t: number; dur: number; r: number; dmg: number }
type Btn = 'jump' | 'attack' | 'parry' | 'dodge' | 'interact';
const BTNS: Btn[] = ['jump', 'attack', 'parry', 'dodge', 'interact'];

export class Sim {
  level: Level; world: World; player: Player; enemies: Enemy[]; strikes: Strike[] = [];
  tick = 0; time = 0; hitstop = 0; objective = ''; hint = ''; done = false; deaths = 0;
  /** While set, gameplay is frozen until the front end (or bot) calls endCutscene. */
  cutscene: string | null = null;
  fired = new Set<string>(); seenScenes = new Set<string>();
  events: SimEvent[] = [];
  private rand: () => number;
  private held: Record<Btn, boolean> = { jump: false, attack: false, parry: false, dodge: false, interact: false };
  private buf: Record<Btn, number> = { jump: 0, attack: 0, parry: 0, dodge: 0, interact: 0 };
  private coyote = 0; private regrab = 0; private lastWall: Solid | null = null; private stepDist = 0; private token = 0;
  private cp: { p: V3; yaw: number }; private cpWait: { p: V3; t: number; died: boolean; zone?: Zone } | null = null;
  /** Answers given in scenes, by scene id. Carried from level to level by the game. */
  choices: Record<string, string>;
  /** The sense button is down. */
  sensing = false;
  private strikeOn = new Map<string, number>(); private gusting = false;

  constructor(level: Level, seed = 1, choices: Record<string, string> = {}) {
    this.choices = { ...choices };
    this.level = level; this.world = new World(level.solids); this.rand = rng(seed);
    this.cp = { p: { ...level.spawn }, yaw: level.yaw };
    this.player = this.freshPlayer();
    this.enemies = level.enemies.map(s => this.freshEnemy(s));
  }
  private freshPlayer(): Player {
    return { p: { ...this.cp.p }, vel: v(), yaw: this.cp.yaw, state: 'air', t: 0, hp: T.hp, ire: 20, wrath: 0, move: null, climb: null, combo: 0, attackHit: false, assisted: false, dive: null, sinceHurt: 99, inWind: false };
  }
  private freshEnemy(s: EnemySpawn): Enemy {
    return { id: s.id, spawn: s, p: { ...s.p }, yaw: s.yaw, state: s.dormant ? 'dormant' : 'idle', t: 0, hp: T.enemy[s.kind].hp, seen: 0, speed: 0, leg: 0 };
  }
  private emit(e: SimEvent) { this.events.push(e); }
  private at(t: SimpleEvent) { this.emit({ t, p: { ...this.player.p } }); }

  get band(): IreBand {
    const { ire, wrath } = this.player;
    return wrath > 0 ? 'wrath' : ire < T.ire.sullen ? 'sullen' : ire >= T.ire.low ? 'righteous' : 'calm';
  }
  get inCombat() { return this.enemies.some(e => e.state !== 'idle' && e.state !== 'dormant' && e.state !== 'dead'); }
  windAt(p: V3): V3 {
    const w = v();
    for (const g of this.level.winds) if (this.blowing(g) && inZone(p, g.zone)) { w.x += g.dir.x * g.strength; w.y += g.dir.y * g.strength; w.z += g.dir.z * g.strength; }
    return w;
  }
  blowing(g: Wind) { return (this.time + g.phase) % g.period < g.on; }
  endCutscene() { const id = this.cutscene; if (!id) return; this.seenScenes.add(id); this.cutscene = null; this.triggers(); }

  choose(scene: string, option: string) { this.choices[scene] = option; }
  get checkpoint(): V3 { return this.cp.p; }
  /** Advance exactly one 1/60 s tick. Returns the events it produced. */
  step(inp: Input): SimEvent[] {
    this.events = []; this.tick++; this.sensing = inp.sense;
    for (const b of BTNS) {
      if (inp[b] && !this.held[b]) this.buf[b] = T.buffer; else this.buf[b] = Math.max(0, this.buf[b] - DT);
      this.held[b] = inp[b];
    }
    if (this.cutscene || this.done) return this.events;
    if (this.hitstop > 0) { this.hitstop--; return this.events; }
    this.time += DT;
    const P = this.player;
    P.t += DT; P.sinceHurt += DT; this.regrab -= DT; this.coyote -= DT; this.token -= DT;
    if (P.state === 'dead') { if (P.t > 1.6) this.respawn(); return this.events; }
    this.movePlayer(inp);
    this.anger();
    this.moveEnemies();
    this.hazards();
    if (P.p.y < this.level.killY) this.kill();
    if ((P.state as PlayerState) !== 'dead') { this.triggers(); this.saving(); }
    return this.events;
  }
  private take(b: Btn) { if (this.buf[b] > 0) { this.buf[b] = 0; return true; } return false; }
  private set(s: PlayerState) { this.player.state = s; this.player.t = 0; }

  // --- player ---------------------------------------------------------------
  private movePlayer(inp: Input) {
    const P = this.player; let mx = inp.mx, mz = inp.mz; const m = Math.hypot(mx, mz);
    if (m > 1) { mx /= m; mz /= m; }
    const mag = Math.min(1, m), dx = m > 0.1 ? mx / mag : 0, dz = m > 0.1 ? mz / mag : 0;
    switch (P.state) {
      case 'move': return this.scripted();
      case 'dive': return this.diving();
      case 'climb': return this.climbing(inp, dx, dz);
      case 'dodge': if (P.t >= T.dodgeDur) this.set('ground'); break;
      case 'parry': if (P.t >= T.parryDur) this.set('ground'); break;
      case 'hurt': if (P.t >= 0.32) this.set('ground'); break;
      case 'attack': this.attacking(dx, dz); break;
    }
    if (P.state === 'ground' || P.state === 'attack' && P.t >= T.attack[P.combo].cancel) {
      if (this.take('dodge')) {
        const f = dx || dz ? { x: dx, z: dz } : { x: -fwd(P.yaw).x, z: -fwd(P.yaw).z };
        P.vel.x = f.x * T.dodgeV; P.vel.z = f.z * T.dodgeV; this.set('dodge'); this.at('dodge');
      } else if (P.wrath <= 0 && this.take('parry')) { this.set('parry'); }
      else if (this.take('attack')) this.startAttack(dx, dz);
    }
    if (P.state === 'ground') {
      const sp = inp.sprint ? T.sprint : T.walk;
      P.vel.x = approach(P.vel.x, dx * sp * mag, T.accel * DT); P.vel.z = approach(P.vel.z, dz * sp * mag, T.accel * DT);
      if (dx || dz) P.yaw = turn(P.yaw, yawOf(dx, dz), T.turn * DT);
      if ((dx || dz) && (inp.sprint || this.buf.jump > 0) && this.obstacle(dx, dz, this.buf.jump > 0)) { this.buf.jump = 0; return; }
      if (this.take('jump')) { this.jump(dx, dz, inp.sprint); }
      else if (inp.sprint && (dx || dz)) {
        const g = this.world.ground(P.p.x + dx * 0.55, P.p.z + dz * 0.55, P.p.y + T.step, 0.05);
        if (!g || g.y < P.p.y - 1.3) { if (!this.assist(dx, dz) && (!g || g.y < P.p.y - 5)) { P.vel.x = P.vel.z = 0; } }
      }
    } else if (P.state === 'air') {
      if (!P.assisted) {
        const w = this.windAt(P.p), sp = inp.sprint ? T.sprint : T.walk;
        if (dx || dz) { P.vel.x = approach(P.vel.x, dx * sp, T.airAccel * DT); P.vel.z = approach(P.vel.z, dz * sp, T.airAccel * DT); }
        P.vel.x += w.x * DT; P.vel.z += w.z * DT; P.vel.y += w.y * DT;
      }
      if (this.coyote > 0 && this.take('jump')) this.jump(dx, dz, inp.sprint);
      const h = Math.hypot(P.vel.x, P.vel.z), ax = dx || (h > 1 ? P.vel.x / h : 0), az = dz || (h > 1 ? P.vel.z / h : 0);
      if ((ax || az) && this.regrab <= 0 && this.grab(ax, az)) return;
      if (h > 1) P.yaw = turn(P.yaw, yawOf(P.vel.x, P.vel.z), T.turn * DT);
    } else if (P.state === 'parry' || P.state === 'hurt') { P.vel.x *= 0.86; P.vel.z *= 0.86; }
    else if (P.state === 'dodge') { const k = P.t > 0.28 ? 0.86 : 0.985; P.vel.x *= k; P.vel.z *= k; }
    this.integrate();
  }

  private integrate() {
    const P = this.player, grounded = P.state !== 'air', prevY = P.p.y;
    if (grounded) {
      const w = this.windAt(P.p); P.inWind = !!(w.x || w.z);
      P.p.x += (P.vel.x + w.x * 0.12) * DT; P.p.z += (P.vel.z + w.z * 0.12) * DT;
    } else { P.vel.y -= T.gravity * DT; P.p.x += P.vel.x * DT; P.p.z += P.vel.z * DT; P.p.y += P.vel.y * DT; }
    if (this.world.push(P.p, T.radius, T.height, grounded ? T.step : Math.max(0.1, prevY - P.p.y + 0.02)) && P.assisted) P.assisted = false;
    if (P.vel.y > 0 && this.world.blocked(P.p.x, P.p.y + 1.2, P.p.z, 0.2, 0.7)) P.vel.y = 0;
    const g = this.world.ground(P.p.x, P.p.z, (grounded ? P.p.y + T.step : prevY) + 0.02);
    if (grounded) {
      if (g && g.y >= P.p.y - T.step - 0.05) {
        P.p.y = g.y; P.vel.y = 0;
        this.stepDist += Math.hypot(P.vel.x, P.vel.z) * DT;
        if (this.stepDist > 2.1 && P.state === 'ground') { this.stepDist = 0; this.at('step'); }
      } else { this.set('air'); P.vel.y = 0; P.assisted = false; this.coyote = T.coyote; }
    } else if (g && P.vel.y <= 0 && P.p.y <= g.y) {
      const speed = -P.vel.y; P.p.y = g.y; P.vel.y = 0; P.assisted = false; this.set('ground'); this.emit({ t: 'land', p: { ...P.p }, speed });
      if (speed > T.deathFall) this.kill(); else if (speed > T.hurtFall) this.hurt(Math.round((speed - T.hurtFall) * 8), null);
    }
  }

  private jump(dx: number, dz: number, sprint: boolean) {
    const P = this.player;
    for (const l of this.level.leaps) if (inZone(P.p, l.zone)) {
      P.dive = { ...l.to }; P.move = { kind: 'vault', from: { ...P.p }, to: { ...l.to }, dur: Math.max(0.9, Math.sqrt(2 * Math.max(1, P.p.y - l.to.y) / T.gravity) * 1.15), arc: 0 };
      P.yaw = yawOf(l.to.x - P.p.x, l.to.z - P.p.z); this.set('dive'); this.at('dive'); return;
    }
    if ((dx || dz) && this.assist(dx, dz)) return;
    P.vel.y = T.jumpV; P.assisted = false; this.coyote = 0;
    if (dx || dz) { const s = sprint ? T.sprint : T.walk; P.vel.x = dx * s; P.vel.z = dz * s; }
    this.set('air'); this.at('jump');
  }
  /** Freerun: if a ledge is reachable roughly where the player is heading, aim the leap so it lands. */
  assist(dx: number, dz: number): boolean {
    const P = this.player, here = this.world.ground(P.p.x, P.p.z, P.p.y + 0.1)?.s;
    const ahead = this.world.ground(P.p.x + dx * 1.7, P.p.z + dz * 1.7, P.p.y + T.step, 0.05);
    if (ahead && ahead.y > P.p.y - 0.9) return false;
    const w = this.windAt(P.p), tail = clamp((w.x * dx + w.z * dz) / 20, -0.5, 0.6), max = T.leapMax * (1 + tail);
    let best: V3 | null = null, bs = Infinity;
    for (let d = T.leapMin; d <= max; d += 0.6) this.world.tops(P.p.x + dx * d, P.p.z + dz * d, 2.2, (x, y, z, s) => {
      const ex = x - P.p.x, ez = z - P.p.z, dist = Math.hypot(ex, ez), dy = y - P.p.y;
      if (s === here || dist < T.leapMin || dist > max || dy > T.leapUp || dy < -T.leapDown) return;
      const ang = Math.acos(clamp((ex * dx + ez * dz) / dist, -1, 1)); if (ang > T.leapCone) return;
      const score = ang * 6 + Math.abs(dist - 4) * 0.35 + Math.abs(dy) * 0.4;
      if (score >= bs || this.world.blocked(x, y, z, 0.25, 1.6, s)) return;
      const top = this.world.ground(x, z, y + 1.5, 0.05); if (top && top.y > y + 0.05) return;
      best = { x, y, z }; bs = score;
    });
    if (!best) return false;
    const to: V3 = best, dy = to.y - P.p.y, t = (T.jumpV + Math.sqrt(Math.max(0, T.jumpV ** 2 - 2 * T.gravity * dy))) / T.gravity;
    P.vel = { x: (to.x - P.p.x) / t, y: T.jumpV, z: (to.z - P.p.z) / t };
    P.assisted = true; P.yaw = yawOf(P.vel.x, P.vel.z); this.coyote = 0; this.set('air'); this.at('leap'); return true;
  }
  private script(kind: MoveKind, to: V3, dur: number, arc: number) {
    const P = this.player; P.move = { kind, from: { ...P.p }, to, dur, arc }; P.vel = v(); P.climb = null; this.set('move');
    this.at(kind === 'takedown' ? 'takedown' : kind === 'vault' || kind === 'hop' ? 'vault' : kind === 'mantle' ? 'mantle' : 'grab');
  }
  private standAt(f: Face, inset: number): V3 { const P = this.player, k = f.dist + inset; return { x: P.p.x - f.nx * k, y: f.top, z: P.p.z - f.nz * k }; }
  private clear(p: V3) { return !this.world.blocked(p.x, p.y + 0.02, p.z, 0.25, 1.6); }
  /** Ground contact with something in the way: vault it, hop on it, mantle it or start climbing. */
  private obstacle(dx: number, dz: number, jumping: boolean): boolean {
    const P = this.player, f = this.world.face(P.p, dx, dz, 0.75); if (!f) return false;
    const rise = f.top - P.p.y; P.yaw = yawOf(-f.nx, -f.nz);
    if (rise <= T.vaultMax && f.thick < 1.3) {
      const over = this.standAt(f, f.thick + 0.7), g = this.world.ground(over.x, over.z, P.p.y + 0.5);
      if (g && Math.abs(g.y - P.p.y) < 0.6 && !this.world.blocked(over.x, g.y, over.z, 0.3, 1.6)) { this.script('vault', { ...over, y: g.y }, 0.42, f.top - Math.max(P.p.y, g.y) + 0.15); P.vel = { x: dx * T.sprint, y: 0, z: dz * T.sprint }; return true; }
    }
    const top = this.standAt(f, 0.45);
    if (rise <= T.mantleMax && this.clear(top)) { this.script(rise <= T.vaultMax ? 'hop' : 'mantle', top, rise <= T.vaultMax ? 0.28 : 0.55, rise <= T.vaultMax ? 0.25 : 0); return true; }
    if (f.s.climb) { this.attach(f); return true; }
    if (jumping && rise <= T.wallrunMax && this.clear(top)) { this.script('mantle', top, 0.8, 0); return true; }
    return false;
  }
  private attach(f: Face) {
    const P = this.player; P.p.x += f.nx * (0.42 - f.dist); P.p.z += f.nz * (0.42 - f.dist);
    P.climb = { s: f.s, nx: f.nx, nz: f.nz }; P.vel = v(); P.assisted = false; P.yaw = yawOf(-f.nx, -f.nz); this.set('climb'); this.at('grab');
  }
  private grab(dx: number, dz: number): boolean {
    const P = this.player; if (P.vel.y > 5) return false;
    const f = this.world.face(P.p, dx, dz, T.grabReach, this.regrab > 0 ? this.lastWall ?? undefined : undefined); if (!f) return false;
    const rise = f.top - P.p.y, top = this.standAt(f, 0.45);
    if (rise > 0.45 && rise < 2.3 && this.clear(top)) { P.yaw = yawOf(-f.nx, -f.nz); this.script('mantle', top, 0.3 + rise * 0.12, 0); return true; }
    if (f.s.climb) { this.attach(f); return true; }
    return false;
  }
  private climbing(inp: Input, dx: number, dz: number) {
    const P = this.player, c = P.climb!;
    if (this.take('dodge')) { this.regrab = T.regrab; this.lastWall = c.s; P.climb = null; P.vel = { x: c.nx, y: 0, z: c.nz }; this.set('air'); return; }
    const into = -(dx * c.nx + dz * c.nz), a = this.world.along(c.s, c.nx, c.nz, P.p), side = dx * a.tx + dz * a.tz;
    if (this.take('jump')) {
      if (into < 0.4) {
        const jx = into < -0.3 || !side ? (dx || c.nx) : a.tx * Math.sign(side) * 0.85 + c.nx * 0.5, jz = into < -0.3 || !side ? (dz || c.nz) : a.tz * Math.sign(side) * 0.85 + c.nz * 0.5, l = Math.hypot(jx, jz);
        this.regrab = 0.12; this.lastWall = c.s; P.climb = null; P.yaw = yawOf(jx, jz);
        P.p.x += c.nx * 0.05; P.p.z += c.nz * 0.05;
        if (!this.assist(jx / l, jz / l)) { P.vel = { x: jx / l * T.sprint, y: T.jumpV * 0.9, z: jz / l * T.sprint }; P.assisted = false; this.set('air'); this.at('jump'); }
        return;
      }
      P.vel.y = 6.5;
    }
    const w = this.windAt(P.p); P.inWind = !!(w.x || w.y || w.z); const k = P.inWind ? 0.35 : 1;
    P.vel.y = Math.max(0, P.vel.y - 20 * DT);
    const old = { ...P.p };
    P.p.y += (into > 0.2 ? T.climbUp * (inp.sprint ? 1.25 : 1) : into < -0.2 ? -T.climbDown : 0) * k * DT + P.vel.y * DT;
    let off = a.off + (Math.abs(side) > 0.3 ? Math.sign(side) * T.climbSide * k * DT : 0);
    if (Math.abs(off) > a.half) {
      const s = Math.sign(off), nx = a.tx * s, nz = a.tz * s, b = this.world.along(c.s, nx, nz, P.p);
      const np = { x: c.s.c.x + nx * (b.depth + 0.42) + c.nx * (b.half - 0.05), y: P.p.y, z: c.s.c.z + nz * (b.depth + 0.42) + c.nz * (b.half - 0.05) };
      if (Math.abs(side) > 0.3 && !this.world.blocked(np.x, np.y, np.z, 0.3, 1.7, c.s)) { P.p = np; c.nx = nx; c.nz = nz; P.yaw = yawOf(-nx, -nz); return; }
      off = s * a.half;
    }
    P.p.x = c.s.c.x + c.nx * (a.depth + 0.42) + a.tx * off; P.p.z = c.s.c.z + c.nz * (a.depth + 0.42) + a.tz * off;
    if (this.world.blocked(P.p.x, P.p.y + 0.1, P.p.z, 0.3, 1.6, c.s)) { P.p = old; P.vel.y = 0; }
    this.stepDist += Math.abs(P.p.y - old.y) + Math.hypot(P.p.x - old.x, P.p.z - old.z);
    if (this.stepDist > 0.8) { this.stepDist = 0; this.at('grab'); }
    const top = c.s.c.y + c.s.h.y, bot = c.s.c.y - c.s.h.y;
    if (P.p.y + 1.45 >= top) {
      const to = { x: P.p.x - c.nx * 0.87, y: top, z: P.p.z - c.nz * 0.87 };
      if (into > 0.2 && this.clear(to)) return this.script('mantle', to, 0.5, 0);
      if (into > 0.2) { const f = this.world.face({ ...P.p, y: P.p.y + 0.6 }, -c.nx, -c.nz, 0.9, c.s); if (f?.s.climb) { P.p.y += 0.6; return this.attach(f); } }
      P.p.y = top - 1.45;
    }
    if (P.p.y + 1.6 < bot) P.p.y = bot - 1.6;
    const g = this.world.ground(P.p.x, P.p.z, old.y + 0.05);
    if (into < -0.2 && g && P.p.y <= g.y) { P.p.y = g.y; P.climb = null; this.set('ground'); }
  }
  private scripted() {
    const P = this.player, m = P.move!, u = Math.min(1, P.t / m.dur);
    // A mantle goes up first, then over the lip.
    const h = m.kind === 'mantle' ? Math.max(0, (u - 0.55) / 0.45) : u, y = m.kind === 'mantle' ? Math.min(1, u / 0.7) : u;
    P.p.x = lerp(m.from.x, m.to.x, h); P.p.z = lerp(m.from.z, m.to.z, h); P.p.y = lerp(m.from.y, m.to.y, y) + Math.sin(u * Math.PI) * m.arc;
    if (u >= 1) { P.p = { ...m.to }; P.move = null; this.set('ground'); }
  }
  private diving() {
    const P = this.player, m = P.move!, u = Math.min(1, P.t / m.dur);
    P.p.x = lerp(m.from.x, m.to.x, u); P.p.z = lerp(m.from.z, m.to.z, u); P.p.y = lerp(m.from.y, m.to.y, u * u) + Math.sin(Math.min(1, u * 1.6) * Math.PI) * 1.1 * (1 - u);
    if (u >= 1) { P.p = { ...m.to }; P.move = null; P.dive = null; P.vel = v(); this.set('ground'); this.at('splash'); }
  }

  // --- combat ---------------------------------------------------------------
  private live() { return this.enemies.filter(e => e.state !== 'dead' && e.state !== 'dormant'); }
  /** The enemy an attack in this direction should go to. */
  target(dx: number, dz: number, range: number = T.lunge): Enemy | null {
    const P = this.player, f = dx || dz ? { x: dx, z: dz } : fwd(P.yaw); let best: Enemy | null = null, bs = Infinity;
    for (const e of this.live()) {
      const d = hdist(e.p, P.p); if (d > range || Math.abs(e.p.y - P.p.y) > 1.6) continue;
      const ang = Math.acos(clamp(((e.p.x - P.p.x) * f.x + (e.p.z - P.p.z) * f.z) / (d || 1), -1, 1)), s = d + ang * 2;
      if (s < bs && (ang < 1.9 || d < 1.5)) { bs = s; best = e; }
    }
    return best;
  }
  /** An unaware enemy in reach, including one below a ledge the player stands on. */
  takedown(): Enemy | null {
    const P = this.player;
    return this.live().find(e => {
      const d = hdist(e.p, P.p), drop = P.p.y - e.p.y; if (e.state !== 'idle' || e.spawn.kind === 'brute' && drop < 2) return false;
      if (drop >= 2 && drop < 9) return d < 3.4;
      return Math.abs(drop) < 1 && d < T.takedownRange;
    }) ?? null;
  }
  private startAttack(dx: number, dz: number) {
    const P = this.player, sneak = this.takedown();
    if (sneak) {
      const d = hdist(sneak.p, P.p) || 1;
      P.yaw = yawOf(sneak.p.x - P.p.x, sneak.p.z - P.p.z);
      this.slay(sneak, 0); const drop = P.p.y - sneak.p.y;
      this.script('takedown', { x: sneak.p.x - (sneak.p.x - P.p.x) / d * 0.7, y: sneak.p.y, z: sneak.p.z - (sneak.p.z - P.p.z) / d * 0.7 }, 0.45 + Math.max(0, drop) * 0.05, drop > 1 ? 0.8 : 0); return;
    }
    P.combo = P.state === 'attack' ? (P.combo + 1) % 3 : 0; P.attackHit = false;
    const e = this.target(dx, dz);
    if (e) P.yaw = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); else if (dx || dz) P.yaw = yawOf(dx, dz);
    this.set('attack'); this.at('swing'); if (this.level.ire && this.inCombat) this.addIre(T.ire.swing);
  }
  private attacking(dx: number, dz: number) {
    const P = this.player, a = T.attack[P.combo], e = this.target(dx, dz), f = fwd(P.yaw);
    const gap = e ? hdist(e.p, P.p) - 1.4 : 0.4, s = P.t < a.hit ? clamp(gap / Math.max(DT, a.hit - P.t), 0, 13) : 0;
    P.vel.x = f.x * s; P.vel.z = f.z * s;
    if (!P.attackHit && P.t >= a.hit) {
      P.attackHit = true;
      const mul = this.level.ire ? { sullen: 0.7, calm: 1, righteous: 1.4, wrath: 1.6 }[this.band] : 1;
      for (const o of this.live()) {
        const d = hdist(o.p, P.p); if (d > T.reach + T.enemy[o.spawn.kind].r || Math.abs(o.p.y - P.p.y) > 1.6) continue;
        if (d > 0.8 && ((o.p.x - P.p.x) * f.x + (o.p.z - P.p.z) * f.z) / d < 0.35) continue;
        const wasOpen = o.state === 'stagger', dmg = wasOpen ? (o.spawn.kind === 'umbra' ? 999 : 70) : a.dmg * mul;
        o.hp -= dmg; o.seen = 1;
        if (o.hp <= 0) this.slay(o, 6);
        else {
          this.hitstop = P.combo === 2 ? 5 : 3; this.emit({ t: 'hit', p: { ...o.p }, target: o.id, heavy: P.combo === 2 });
          const armoured = o.spawn.kind === 'brute' && !wasOpen;
          if (!armoured) { o.state = 'recover'; o.t = 0.25; this.nudge(o, f.x * 0.35, f.z * 0.35); } else if (o.state === 'idle') { o.state = 'chase'; o.t = 0; }
        }
      }
    }
    if (P.t >= a.dur) this.set('ground');
  }
  private slay(e: Enemy, stop: number) { e.state = 'dead'; e.t = 0; e.hp = 0; this.hitstop = stop; this.emit({ t: 'kill', p: { ...e.p }, target: e.id }); }
  private nudge(e: Enemy, x: number, z: number) {
    const n = { ...e.p, x: e.p.x + x, z: e.p.z + z }, r = T.enemy[e.spawn.kind].r; this.world.push(n, r, 1.8, T.step);
    const g = this.world.ground(n.x, n.z, n.y + T.step + 0.02, 0.1); if (g && g.y > e.p.y - 0.6) { e.p.x = n.x; e.p.z = n.z; e.p.y = g.y; return true; } return false;
  }
  private addIre(d: number) {
    const P = this.player; if (P.wrath > 0) return; P.ire = clamp(P.ire + d, 0, 100);
    if (P.ire >= 100) { P.wrath = T.ire.wrathDur; this.at('wrath'); }
  }
  /** Anger is a good, wrath its excess: it must be bridled by parrying, not spent by flailing. */
  private anger() {
    const P = this.player;
    if (this.level.ire) { if (P.wrath > 0) { P.wrath -= DT; if (P.wrath <= 0) { P.wrath = 0; P.ire = 10; } } else P.ire = clamp(P.ire - (P.ire > T.ire.high ? 2 : 1) * T.ire.idle * DT * (this.inCombat ? 0.5 : 1), this.inCombat ? 0 : 16, 100); }
    if (P.sinceHurt > T.regenDelay && !this.inCombat && P.hp < T.hp) P.hp = Math.min(T.hp, P.hp + T.regen * DT);
  }
  private moveEnemies() {
    const P = this.player;
    for (const e of this.enemies) {
      if (e.state === 'dead') { e.t += DT; continue; } if (e.state === 'dormant') continue;
      const K = T.enemy[e.spawn.kind], d = hdist(e.p, P.p), same = Math.abs(e.p.y - P.p.y) < 1.5, to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z);
      e.speed = 0; const walk = (yaw: number, sp: number) => { const f = fwd(yaw); if (this.nudge(e, f.x * sp * DT, f.z * sp * DT)) e.speed = sp; };
      if (e.state === 'idle') {
        const pts = e.spawn.patrol; if (pts?.length) { const q = pts[e.leg % pts.length]; if (hdist(q, e.p) < 0.4) e.leg++; else { e.yaw = turn(e.yaw, yawOf(q.x - e.p.x, q.z - e.p.z), 3 * DT); walk(e.yaw, 1.4); } }
        const near = d < T.sight && Math.abs(e.p.y - P.p.y) < 5, eye = { ...e.p, y: e.p.y + 1.6 }, head = { ...P.p, y: P.p.y + 1.4 };
        const sees = near && Math.abs(angDiff(to, e.yaw)) < T.fov && this.world.ray(eye, head) >= 1;
        const hears = same && d < T.hearing && Math.hypot(P.vel.x, P.vel.z) > 5.5;
        e.seen = clamp(e.seen + (sees ? DT * (d < 5 ? 4 : 1.6) : hears ? DT * 2.5 : -DT * 0.5), 0, 1);
        if (e.seen >= 1) for (const o of this.live()) if (o.state === 'idle' && o.spawn.group === e.spawn.group && hdist(o.p, e.p) < 14) { o.state = 'chase'; o.t = 0; o.seen = 1; this.emit({ t: 'alert', p: { ...o.p } }); }
        continue;
      }
      e.t -= DT;
      switch (e.state) {
        case 'chase': case 'circle': {
          e.yaw = turn(e.yaw, to, 7 * DT);
          if (d > 32 || P.p.y - e.p.y > 7) { e.state = 'idle'; e.seen = 0; break; }
          const busy = this.enemies.filter(o => o.state === 'windup' || o.state === 'strike').length >= T.tokens;
          const hold = K.reach + 1.7;
          if (same && d < hold + 0.6 && !busy && this.token <= 0) { e.state = 'windup'; e.t = K.windup; this.token = T.tokenGap + this.rand() * 0.5; this.emit({ t: 'windup', p: { ...e.p } }); }
          else if (d > hold) walk(e.yaw, K.speed);
          else { e.state = 'circle'; const side = e.id.charCodeAt(e.id.length - 1) % 2 ? 1 : -1; walk(e.yaw + side * 1.57 + (d < hold - 0.8 ? side * 0.9 : 0), 1.5); }
          for (const o of this.live()) if (o !== e) { const q = hdist(o.p, e.p); if (q < 1.3 && q > 0.01) this.nudge(e, (e.p.x - o.p.x) / q * 2 * DT, (e.p.z - o.p.z) / q * 2 * DT); }
          break;
        }
        case 'windup':
          if (e.t > 0.15) e.yaw = turn(e.yaw, to, 5 * DT);
          if (e.t < 0.3 && d > K.reach * 0.75) walk(e.yaw, 7.5);
          if (e.t <= 0) { e.state = 'strike'; e.t = 0.12; this.blow(e, K, d, same); }
          break;
        case 'strike': if (e.t <= 0) { e.state = 'recover'; e.t = K.recover; } break;
        case 'recover': case 'stagger': if (e.t <= 0) e.state = 'chase'; break;
      }
    }
  }
  private blow(e: Enemy, K: (typeof T.enemy)['umbra'] | (typeof T.enemy)['brute'], d: number, same: boolean) {
    const P = this.player;
    if (!same || d > K.reach + 0.5 || Math.abs(angDiff(yawOf(P.p.x - e.p.x, P.p.z - e.p.z), e.yaw)) > 1) return;
    const win = this.level.ire && this.band === 'righteous' ? T.parryWinRight : T.parryWin;
    if (P.state === 'parry' && P.t <= win && !K.unblockable) {
      e.state = 'stagger'; e.t = T.stagger; this.hitstop = 5; this.at('parry'); this.set('ground'); P.yaw = yawOf(e.p.x - P.p.x, e.p.z - P.p.z);
      if (this.level.ire) P.ire += (T.ire.parry - P.ire) * 0.6; return;
    }
    this.hurt(K.dmg, e.p);
  }
  private hurt(dmg: number, from: V3 | null) {
    const P = this.player;
    if (P.state === 'dead' || P.state === 'move' || P.state === 'dive' || P.state === 'dodge' && P.t > T.iFrom && P.t < T.iTo) return;
    P.hp -= dmg; P.sinceHurt = 0; if (this.level.ire) this.addIre(T.ire.hurt); this.hitstop = 3; this.at('hurt');
    if (P.hp <= 0) return this.kill();
    if (P.state === 'climb') return;
    if (P.state !== 'air') this.set('hurt');
    if (from) { const d = hdist(from, P.p) || 1; P.vel.x = (P.p.x - from.x) / d * 6; P.vel.z = (P.p.z - from.z) / d * 6; }
  }
  private kill() { if (this.player.state === 'dead') return; this.player.hp = 0; this.player.climb = null; this.player.vel = v(); this.set('dead'); this.deaths++; if (this.cpWait) this.cpWait.died = true; this.at('death'); }
  private respawn() {
    this.player = this.freshPlayer(); this.strikes = []; this.regrab = 0; this.token = 0;
    // Groups already cleared stay cleared; everyone else resets.
    this.enemies = this.enemies.map(e => {
      if (this.groupCleared(e.spawn.group)) return e;
      const n = this.freshEnemy(e.spawn); if (e.spawn.dormant && e.state !== 'dormant') n.state = 'idle'; return n;
    });
    this.at('respawn');
  }

  // --- level logic ----------------------------------------------------------
  private hazards() {
    const P = this.player;
    for (const s of this.level.strikes) {
      const next = this.strikeOn.get(s.id); if (next === undefined || !inZone(P.p, s.zone)) continue;
      if (next > s.every) { this.strikeOn.set(s.id, 0); const p = { x: P.p.x + P.vel.x * 0.5, y: P.p.y, z: P.p.z + P.vel.z * 0.5 }; this.strikes.push({ p, t: 0, dur: s.warn, r: s.radius, dmg: s.damage }); this.emit({ t: 'warn', p, r: s.radius, dur: s.warn }); }
      else this.strikeOn.set(s.id, next + DT);
    }
    for (const s of this.strikes) { s.t += DT; if (s.t >= s.dur) { this.emit({ t: 'strike', p: s.p, r: s.r }); if (hdist(s.p, P.p) < s.r && Math.abs(P.p.y - s.p.y) < 2.5) this.hurt(s.dmg, s.p); } }
    this.strikes = this.strikes.filter(s => s.t < s.dur);
    const g = this.level.winds.some(w => this.blowing(w) && inZone(P.p, w.zone)); if (g && !this.gusting) this.at('gust'); this.gusting = g;
  }
  groupCleared(group: string) { const g = this.enemies.filter(e => e.spawn.group === group); return g.length > 0 && g.every(e => e.state === 'dead'); }
  /** Trigger waiting on the interact button here, if any: used for the prompt. */
  prompt(): Trigger | null { return this.level.triggers.find(t => t.interact && this.ready(t)) ?? null; }
  private ready(t: Trigger) {
    return !this.fired.has(t.id) && (!t.zone || inZone(this.player.p, t.zone)) && (!t.cleared || this.groupCleared(t.cleared)) && (!t.chose || (this.choices[t.chose.scene] ?? null) === t.chose.option) && (!t.after || this.seenScenes.has(t.after) || this.fired.has(t.after));
  }
  private triggers() {
    for (const t of this.level.triggers) {
      if (this.cutscene || this.done) return;
      if (!this.ready(t) || t.interact && !this.take('interact')) continue;
      this.fired.add(t.id); for (const a of t.actions) this.act(a, t);
    }
  }
  /** A checkpoint reached in the air or on a wall is saved where the player next stands, so it is never the bottom of a pit.
   *  A landing far from where it was reached must first prove safe. After a death it waits until the player reaches the place again. */
  private saving() {
    const P = this.player, w = this.cpWait; if (!w) return;
    if (w.died) { if (w.zone && !inZone(P.p, w.zone)) return; w.p = { ...P.p }; w.died = false; }
    if (P.state === 'air' || P.state === 'climb' || P.state === 'move' || P.state === 'dive') { w.t = 0; return; }
    w.t += DT; const near = hdist(P.p, w.p) < 12 && P.p.y > w.p.y - 3;
    if (!near && w.t < 1.5) return;
    this.cp = { p: { ...P.p }, yaw: P.yaw }; this.cpWait = null; this.at('checkpoint');
  }
  private act(a: Action, by: Trigger) {
    const P = this.player;
    switch (a.do) {
      case 'cutscene': this.cutscene = a.id; this.emit({ t: 'cutscene', p: { ...P.p }, id: a.id }); break;
      case 'checkpoint': this.cpWait = { p: { ...P.p }, t: 0, died: false, zone: by.zone }; break;
      case 'objective': this.objective = a.text; this.emit({ t: 'objective', p: { ...P.p }, text: a.text }); break;
      case 'hint': this.hint = a.text; this.emit({ t: 'hint', p: { ...P.p }, text: a.text }); break;
      case 'spawn': for (const e of this.enemies) if (e.spawn.group === a.group && e.state === 'dormant') { e.state = 'chase'; e.t = 0; e.seen = 1; this.emit({ t: 'alert', p: { ...e.p } }); } break;
      case 'strikes': if (a.on) this.strikeOn.set(a.id, 0); else { this.strikeOn.delete(a.id); this.strikes = []; } break;
      case 'heal': P.hp = T.hp; break;
      case 'next': this.done = true; this.emit({ t: 'next', p: { ...P.p }, level: a.level }); break;
    }
  }
  /** Compact fingerprint for replay determinism tests. */
  hash(): string {
    const P = this.player, n = [this.tick, P.p.x, P.p.y, P.p.z, P.hp, P.ire, ...this.enemies.flatMap(e => [e.p.x, e.p.z, e.hp])];
    let h = 2166136261; for (const c of n.map(x => x.toFixed(6)).join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(16);
  }
}
const approach = (a: number, b: number, d: number) => a < b ? Math.min(b, a + d) : Math.max(b, a - d);
