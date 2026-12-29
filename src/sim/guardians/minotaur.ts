import type { Input, Solid, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { angDiff, clamp, DT, fwd, hdist, inZone, turn, v, yawOf } from '../math.ts';
import { World } from '../world.ts';
import { Being, part, toward } from './base.ts';
import type { MinotaurSpec, Host } from './types.ts';

/** Every number of his. Metres, seconds, radians. `hurt` is out of the player's 100. */
const M = {
  r: 1.2, front: 2.1, body: 0.85, tall: 5.2, struckR: 2.4, floor: 1.6,
  walk: 3.3, trot: 5.6, gallop: 13, turn: 2.6,
  fury: { open: 1, fresh: 0.3, calmNear: 0.02, name: [0.22, 0.12, 0.05], parry: 0.26, sweep: 0.18, ring: 0.14, stone: 0.08, struck: 0.13, heavy: 0.2, gotYou: 0.06, broke: 0.1, missed: 0.5, trampled: 0.15 },
  ire: { struck: 9, flail: 4 },
  nameFar: 7, nameMax: 26, nameGap: 4.5, bellow: 1.15,
  gore: { tell: 0.9, go: 0.2, rest: 0.75, reach: 3.7, half: 1.25, lunge: 9, hurt: 18 }, turned: 1.3,
  sweep: { tell: 0.95, go: 0.26, rest: 0.7, reach: 4.1, arc: 1.9, hurt: 21 },
  stamp: { tell: 1.0, rest: 0.7, speed: 9.5, max: 14, band: 0.45, hurt: 16 },
  hurl: { tell: 1.05, fly: 0.95, rest: 0.55, r: 2.1, hurt: 20, lead: 0.45 },
  shove: { tell: 0.75, rest: 0.5, near: 3.1, hurt: 8 },
  pleased: 1.5, bite: 1.5, back: { v: 6.5, room: 10 }, first: 2.2, paw: 0.95, lock: 0.34, charge: { v: 17, from: 7, acc: 34, half: 1.3, max: 2.6, hurt: 42 }, feint: 4.4, feintOdds: 0.5,
  skid: 0.75, dazed: 1.35, cracked: 1.7, plant: 2.2, reel: 3.6, wroth: { open: 5, wall: 6.6, mercy: 2 }, steadied: 1.7,
  gap: [1.25, 0.95, 0.75, 0.9],
  /** Patience, once he may act and cannot reach: seconds with the player at his back, and seconds of being led about. Then he breaks the ground, or throws where they are going. */ patience: { back: 1.4, led: 6 }, /** Blows in vain before he is explained again. */ vain: 10,
} as const;
export type MinotaurState = 'rest' | 'stalk' | 'gore' | 'turned' | 'sweep' | 'stamp' | 'hurl' | 'bellow' | 'bite' | 'paw' | 'charge' | 'skid' | 'dazed' | 'reel' | 'plant' | 'guard' | 'gallop' | 'shove' | 'won';
export interface Slab { p: V3; yaw: number; w: number; h: number; d: number; broken: boolean; /** 0 whole to 2 split through. Only the great slab passes through 1. */ cracks: number; /** Seconds since it was last struck, and along which line. */ hit: number; dir: V3 }
export interface Stone { from: V3; to: V3; t: number; dur: number }

/** He is the player's ire meter turned inside out: calm feeds his fury, and blows soothe it. Undone by his own charge (12.14-27). */
export class Minotaur extends Being<MinotaurSpec> {
  declare state: MinotaurState;
  // Read-only for the rig and the bot.
  p: V3; yaw: number; fury: number = M.fury.open; /** Length of the present state, where it has one. */ dur = 0; /** Metres per second over the ground. */ speed = 0;
  /** 1 sweeps from his left arm across, -1 from his right. */ side = 1; /** Line of the charge. */ dir: V3 = v(0, 0, -1);
  slabs: Slab[]; stones: Stone[] = []; ring: { p: V3; r: number } | null = null; /** Seconds of the low laugh left. */ laugh = 0; /** 0 upright, 1 on all fours. */ low = 0;
  /** Where his eyes are set. */ look: V3; /** Drawn afresh for each act: what the bot rolls against. */ roll = 0; charges = 0; /** Which way he lurches while he reels. */ lurch = 0;
  readonly post: V3; readonly inward: V3;
  private bars: Solid[]; private body: Solid; private gate: Solid; private land: World | null = null;
  private told = new Set<string>(); private gap = 1; private last = ''; private names = 0; private nameWait = 0; private sinceSwing = 9; private feint = 0; private chain = 0;
  private struckYou = false; private near = false; private wrong = 0; private pleased = false; private mercy = 0; private ringHit = false; private stride = 0; private beat = 0; private opened = false; private away = 0; private led = 0; private back = 0; private vain = 0; /** This stone goes where the runner will be, along the curve they run. */ private sure = false; private course = 0; private bend = 0;

  constructor(spec: MinotaurSpec) {
    super(spec); this.p = { ...spec.p }; this.yaw = spec.yaw; this.look = { ...spec.p, y: spec.p.y + 1.6 };
    this.slabs = spec.bars.map(b => ({ ...b, p: { ...b.p }, broken: false, cracks: 0, hit: 99, dir: v() }));
    this.bars = spec.bars.map((b, i) => part(`${spec.id}.slab${i}`, v(b.p.x, b.p.y + b.h / 2, b.p.z), b.w / 2, b.h / 2, b.d / 2, b.yaw));
    const g = spec.bars[spec.bars.length - 1], f = fwd(g.yaw), s = (spec.arena.c.x - g.p.x) * f.x + (spec.arena.c.z - g.p.z) * f.z < 0 ? -1 : 1;
    this.inward = v(f.x * s, 0, f.z * s); this.post = v(g.p.x + this.inward.x * 1.3, spec.p.y, g.p.z + this.inward.z * 1.3);
    // Tall enough that no leap finds a lip. The gate is his spread arms, and stands only while he holds the passage.
    this.body = part(`${spec.id}.body`, v(this.p.x, this.p.y + M.tall / 2, this.p.z), M.body, M.tall / 2, M.body, this.yaw);
    this.gate = part(`${spec.id}.gate`, v(g.p.x, -5000, g.p.z), g.w / 2 + 0.1, M.tall / 2, 0.35, g.yaw);
    this.solids = [...this.bars, this.body, this.gate];
  }
  get broken() { return this.slabs.reduce((n, s) => n + +s.broken, 0); }
  get open() { return this.slabs.every(s => s.broken); }
  /** Beside himself: the only time the passage can be won. */
  get wroth() { return this.open && (this.state === 'reel' || this.state === 'skid' || this.state === 'charge'); }
  get steady() { return this.state === 'stalk' || this.state === 'guard'; }
  /** True once the line of a coming charge no longer follows the player. */
  get locked() { return (this.state === 'bite' || this.state === 'paw') && this.t > this.dur - M.lock; }

  // --- moving ---------------------------------------------------------------
  /** The ground without him in it. His own box would otherwise push him about. */
  private ground(h: Host) { return this.land ??= new World([...h.level.solids, ...this.bars.filter((_, i) => !this.slabs[i].broken)]); }
  private fits(h: Host, x: number, z: number) {
    const a = this.spec.arena; if (Math.abs(x - a.c.x) > a.h.x - M.r + 0.15 || Math.abs(z - a.c.z) > a.h.z - M.r + 0.15) return false;
    const g = this.ground(h).ground(x, z, this.p.y + 0.6, 0.3); return !!g && g.y > this.p.y - 0.6;
  }
  /** Walk by an offset: slides along walls, stops at a brink, and never shoulders the player through a wall. */
  private go(h: Host, dx: number, dz: number, ghost = false): boolean {
    const P = h.player.p, was = hdist(this.p, P), out = !this.fits(h, this.p.x, this.p.z), a = this.spec.arena.c;
    for (const [x, z] of [[dx, dz], [dx, 0], [0, dz]]) {
      if (!x && !z) continue; const n = { ...this.p, x: this.p.x + x, z: this.p.z + z }; this.ground(h).push(n, M.r, 3, 0.5);
      if (!(this.fits(h, n.x, n.z) || out && hdist(n, a) < hdist(this.p, a))) continue;
      const d = hdist(n, P); if (!ghost && d < M.floor && d < was) continue;
      const moved = hdist(n, this.p); if (moved < 1e-5) continue;
      const g = this.ground(h).ground(n.x, n.z, this.p.y + 0.6, 0.3); this.p = { x: n.x, y: g ? g.y : this.p.y, z: n.z }; this.speed = moved / DT;
      this.stride += moved; const step = this.low > 0.5 ? 2.6 : 1.5; if (this.stride > step) { this.stride = 0; h.cue('step', this.p, this.low > 0.5 ? 1 : 0.5); }
      return true;
    }
    return false;
  }
  private face(p: V3, rate: number) { this.yaw = turn(this.yaw, yawOf(p.x - this.p.x, p.z - this.p.z), rate * DT); }
  private act(s: MinotaurState, dur: number, h?: Host) { this.to(s); this.sure = false; if (s !== 'stalk' && s !== 'bellow') this.led = this.back = 0; this.dur = dur; if (h) this.roll = h.rand(); this.beat = 0; }
  private settle(h: Host) { const n = this.open ? 3 : this.broken; this.gap = M.gap[n] * (0.8 + h.rand() * 0.5) + (this.pleased ? M.pleased : 0); this.pleased = false; if (this.open) this.act(hdist(this.p, this.post) > 2.5 ? 'gallop' : 'guard', 0); else this.act('stalk', 0); }
  private once(h: Host, key: string, text: string) { if (this.told.has(key)) return; this.told.add(key); h.say('hint', text); }
  private anger(d: number) { this.fury = clamp(this.fury + d, 0, 1); }
  /** Hurt the player. True if it landed: a dodge or a leap may have spared them. */
  private hit(h: Host, dmg: number, from: V3) { const hp = h.player.hp; h.hurt(dmg, from); if (h.player.hp < hp) { this.anger(-M.fury.gotYou); this.pleased = true; this.laugh = Math.max(this.laugh, 1.1); return true; } return false; }

  // --- one tick -------------------------------------------------------------
  tick(h: Host, _inp: Input) {
    const P = h.player, d = hdist(this.p, P.p); this.speed = 0; this.laugh = Math.max(0, this.laugh - DT); this.nameWait -= DT; this.gap -= DT; this.sinceSwing += DT; for (const s of this.slabs) s.hit += DT;
    if (!this.opened) { this.opened = true; if (!this.won) this.act('bite', M.first, h); }
    const four = this.state === 'charge' || this.state === 'gallop' || this.state === 'skid' || (this.state === 'bite' || this.state === 'paw') && this.t > this.dur - 0.4; this.low = clamp(this.low + (four ? 4 : -2.4) * DT, 0, 1);
    this.look = this.state === 'reel' || this.state === 'won' ? { x: this.p.x + Math.sin(h.time * 1.7) * 4, y: this.p.y + 1, z: this.p.z + Math.cos(h.time * 1.1) * 4 } : { x: P.p.x, y: P.p.y + 1.5, z: P.p.z };
    if (this.won) { this.stagger(h, 0.7); this.place(h); return; }
    if (P.state === 'attack') this.sinceSwing = 0;
    if (Math.hypot(P.vel.x, P.vel.z) > 2) { const c = yawOf(P.vel.x, P.vel.z); this.bend += (clamp(angDiff(c, this.course) / DT, -2, 2) - this.bend) * 3 * DT; this.course = c; } else this.bend = 0;
    if (h.blow) { if (hdist(h.blow.p, this.p) < M.struckR && P.p.y < this.p.y + 3) this.struck(h, h.blow.heavy); else if (d < 9) h.addIre(M.ire.flail); }
    if (d < 11 && this.sinceSwing > 2.5 && this.steady) this.anger(M.fury.calmNear * DT);
    if (h.pressed('interact') && this.canName(h)) this.named(h);
    this.move(h, d); this.hurled(h); this.shock(h);
    if (h.support === this.body) h.fling(-fwd(this.yaw).x * 6 + 0.1, 4, -fwd(this.yaw).z * 6);
    this.passage(h); if (!this.won) this.place(h);
    const charging = this.low > 0.3; this.camera = this.wroth && this.state !== 'charge' ? { dist: 6.5, height: 0.3, look: { ...this.spec.passage.c } } : { dist: charging ? 8.5 : 7, height: charging ? 0.2 : 0.5, look: { x: this.p.x, y: this.p.y + 2.4, z: this.p.z } };
  }
  private move(h: Host, d: number) {
    const P = h.player, t = this.t;
    switch (this.state) {
      case 'stalk': this.stalk(h, d); break;
      case 'guard': this.guard(h, d); break;
      case 'bellow': this.face(P.p, 2); if (t >= this.dur) this.settle(h); break;
      case 'turned': { const k = t < 0.3 ? 2.4 : 0; if (k) this.go(h, -this.dir.x * k * DT, -this.dir.z * k * DT); if (t >= this.dur) this.settle(h); break; }
      case 'gore': this.gore(h); break;
      case 'sweep': this.sweep(h); break;
      case 'stamp':
        this.face(P.p, t < M.stamp.tell ? 1.5 : 0);
        if (!this.beat && t >= M.stamp.tell) { this.beat = 1; this.ring = { p: { ...this.p }, r: 1.2 }; this.ringHit = false; h.cue('stamp', this.p, 1); }
        if (t >= this.dur) this.settle(h); break;
      case 'hurl':
        this.face(P.p, t < M.hurl.tell ? 3 : 0.5);
        if (!this.beat && t > 0.3) { this.beat = 1; h.cue('tear', this.p); }
        if (this.beat === 1 && t >= M.hurl.tell) {
          this.beat = 2; const f = fwd(this.yaw), to = { ...P.p }, lead = this.sure ? M.hurl.fly : M.hurl.lead, w = this.sure ? this.bend : 0;
          for (let i = 0, n = 12; i < n; i++) { const a = w * lead * (i + 0.5) / n, c = Math.cos(a), s = Math.sin(a); to.x += (P.vel.x * c + P.vel.z * s) * lead / n; to.z += (P.vel.z * c - P.vel.x * s) * lead / n; }
          const g = h.world.ground(to.x, to.z, P.p.y + 0.6); if (g) to.y = g.y;
          this.stones.push({ from: { x: this.p.x + f.x * 1.3, y: this.p.y + 4.4, z: this.p.z + f.z * 1.3 }, to, t: 0, dur: M.hurl.fly }); this.near = hdist(P.p, to) < M.hurl.r + 2.5; h.strike(to, M.hurl.r, M.hurl.fly, M.hurl.hurt); h.cue('hurl', this.p);
        }
        if (t >= this.dur) this.settle(h); break;
      case 'shove':
        this.face(P.p, t < M.shove.tell ? 4 : 0);
        if (!this.beat && t >= M.shove.tell) { this.beat = 1; if (d < M.shove.near + 0.9) this.throwBack(h); h.cue('shove', this.p); }
        if (t >= this.dur) this.settle(h); break;
      case 'bite': case 'paw':
        if (!this.beat && t > 0.12) { this.beat = 1; h.cue(this.state === 'bite' ? 'bite' : 'paw', this.p, this.fury); }
        // A blow now is what he wanted. He forgets to be angry.
        if (this.state === 'bite' && this.fury < 0.88) { h.cue('calmed', this.p); this.settle(h); break; }
        if (!this.locked) this.face(P.p, this.state === 'paw' ? 7 : 5);
        // He tears himself away with his teeth in his own arm, and so has room to run.
        if (!this.locked && t > 0.15 && d < M.back.room && this.charges > 0) { const b = this.beside(P.p), c = this.spec.arena.c, q = hdist(c, this.p) || 1, w = this.state === 'bite' ? 0.9 : 0.3, x = -b.x + (c.x - this.p.x) / q * w, z = -b.z + (c.z - this.p.z) / q * w, m = Math.hypot(x, z) || 1, k = M.back.v * Math.min(1, (t - 0.15) * 4) * DT / m; this.go(h, x * k, z * k); }
        if (t >= this.dur) this.launch(h); break;
      case 'charge': this.charge(h); break;
      case 'skid': {
        const k = Math.max(0, 1 - t / 0.6) * 9; if (k > 0) { const f = this.dir; if (!this.go(h, f.x * k * DT, f.z * k * DT, true)) this.t = Math.max(this.t, 0.6); }
        if (t >= this.dur) this.spent(h, false); break;
      }
      case 'dazed': if (t < 0.25) this.go(h, -this.dir.x * 3 * DT, -this.dir.z * 3 * DT, true); if (t >= this.dur) { if (this.chain > 0) this.again(h); else this.settle(h); } break;
      case 'reel': {
        this.stagger(h, t < 0.4 ? 2.6 : 1.9);
        // Whoever is already running for it gets there.
        if (this.open && this.dur - t < 0.5 && this.mercy < M.wroth.mercy && hdist(P.p, this.spec.passage.c) < 10 && P.vel.x * -this.inward.x + P.vel.z * -this.inward.z > 2) { this.dur += DT; this.mercy += DT; }
        if (t >= this.dur) { h.cue('steady', this.p); this.settle(h); } break;
      }
      case 'plant': this.toPost(h, 3.2, true); if (t >= this.dur) { h.cue('plant', this.p); this.settle(h); } break;
      case 'gallop': {
        this.toPost(h, M.gallop, true); if (d < 1.9 && P.state !== 'air') { const s = this.beside(P.p); h.fling(s.x * 6, 3.5, s.z * 6); }
        if (hdist(this.p, this.post) < 0.4 || t > 4) { if (this.behind(P.p)) this.throwBack(h); this.act('guard', 0); this.gap = 0.7; } break;
      }
    }
  }
  private stalk(h: Host, d: number) {
    const P = h.player.p, a = this.spec.arena, high = P.y > this.p.y + 1.3, far = Math.abs(P.x - a.c.x) > a.h.x + 1 || Math.abs(P.z - a.c.z) > a.h.z + 1;
    this.away = high || far ? this.away + DT : 0; this.face(P, M.turn);
    if (this.fury >= 1 && !high && !far) return this.enrage(h);
    // Out of reach is not out of danger: he throws what he can tear up.
    if (this.away > 2.5 && this.gap <= 0 && d < 30) { this.away = 1; return this.act('hurl', M.hurl.tell + M.hurl.rest, h); }
    const facing = Math.abs(angDiff(yawOf(P.x - this.p.x, P.z - this.p.z), this.yaw));
    if (d > 2.7) { const f = fwd(this.yaw), sp = (d > 11 ? M.trot : M.walk + this.fury) * clamp(1.4 - facing, 0.15, 1); this.go(h, f.x * sp * DT, f.z * sp * DT); }
    if (this.gap > 0 || high || far) { this.back = 0; return; }
    if (d < 4.1 && facing < 0.6) return this.close(h);
    // Nobody may live at his back, or be followed round the ring for ever.
    this.led += DT; this.back = d < 4.1 ? this.back + DT : 0;
    if (this.back > M.patience.back) return this.stamp(h);
    if (this.led > M.patience.led) { this.act('hurl', M.hurl.tell + M.hurl.rest, h); this.sure = true; return; }
    if (this.broken >= 2) { if (d > 8) this.act('hurl', M.hurl.tell + M.hurl.rest, h); else if (d > 4.6 && h.rand() < 0.02) this.stamp(h); }
  }
  private stamp(h: Host) { this.act('stamp', M.stamp.tell + M.stamp.rest, h); h.cue('rear', this.p); }
  /** Something at arm's length: horns to be turned, or an arm to step out from. Never the same three times. */
  private close(h: Host) {
    const heads = h.rand() < 0.55, same = this.last.length >= 2 ? this.last[0] : ''; const gore = same === 'g' ? false : same === 's' ? true : heads; const c = gore ? 'g' : 's'; this.last = this.last.endsWith(c) ? this.last + c : c;
    this.side = h.rand() < 0.5 ? -1 : 1; this.near = true; if (gore) { this.act('gore', M.gore.tell + M.gore.go + M.gore.rest, h); h.cue('lower', this.p); } else { this.act('sweep', M.sweep.tell + M.sweep.go + M.sweep.rest, h); h.cue('draw', this.p); }
  }
  private gore(h: Host) {
    const P = h.player, G = M.gore, t = this.t; if (t < G.tell - 0.12) this.face(P.p, 2.8);
    if (t < G.tell || this.beat === 2) { if (t >= this.dur) this.settle(h); return; }
    if (!this.beat) { this.beat = 1; this.dir = { ...fwd(this.yaw), y: 0 }; h.cue('gore', this.p); }
    const rx = P.p.x - this.p.x, rz = P.p.z - this.p.z, along = rx * this.dir.x + rz * this.dir.z, off = Math.abs(rx * this.dir.z - rz * this.dir.x);
    if (along > -0.3 && along < G.reach && off < G.half && P.p.y < this.p.y + 2.4) {
      this.beat = 2;
      if (h.parrying) { this.names = 0; this.anger(M.fury.parry); h.addIre((55 - P.ire) * 0.5); this.act('turned', M.turned, h); h.cue('parried', { x: (this.p.x + P.p.x) / 2, y: P.p.y + 1.3, z: (this.p.z + P.p.z) / 2 }, 1); return; }
      this.hit(h, G.hurt, this.p); return;
    }
    if (t < G.tell + G.go) this.go(h, this.dir.x * G.lunge * DT, this.dir.z * G.lunge * DT); else this.beat = 2;
  }
  private sweep(h: Host) {
    const P = h.player, S = M.sweep, t = this.t; if (t < S.tell - 0.2) this.face(P.p, 2.2);
    if (!this.beat && t >= S.tell) { this.beat = 1; this.struckYou = false; h.cue('sweep', this.p, this.side); }
    if (this.beat === 1) {
      // The arm travels: whoever stands on the far side has a moment longer.
      const u = (t - S.tell) / S.go, rel = angDiff(yawOf(P.p.x - this.p.x, P.p.z - this.p.z), this.yaw) * this.side;
      if (!this.struckYou && hdist(this.p, P.p) < S.reach && P.p.y < this.p.y + 1.9 && Math.abs(rel) < S.arc / 2 + 0.35 && rel > S.arc / 2 - u * S.arc - 0.3) this.struckYou = this.hit(h, S.hurt, this.p);
      if (u >= 1) { this.beat = 2; if (!this.struckYou) { this.names = 0; this.anger(M.fury.sweep); h.cue('whiff', this.p); } }
    }
    if (t >= this.dur) this.settle(h);
  }
  private enrage(h: Host) { this.chain = this.broken === 1 || this.broken === 2 ? 1 : 0; this.act('bite', M.bite, h); }
  private launch(h: Host) {
    const again = this.state === 'paw'; this.dir = { ...fwd(this.yaw), y: 0 }; this.charges++; this.struckYou = false; this.mercy = 0;
    this.feint = !again && this.broken >= 1 && h.rand() < M.feintOdds ? M.feint : 0; this.act('charge', M.charge.max, h); h.cue('charge', this.p, 1);
  }
  private again(h: Host) { this.chain = 0; this.act('paw', M.paw, h); }
  private charge(h: Host) {
    const P = h.player, C = M.charge, D = this.dir, sp = this.speedNow(), front = M.front + sp * DT;
    if (this.feint > 0) { this.feint -= sp * DT; if (this.feint <= 0) { h.cue('feint', this.p); return this.again(h); } }
    for (let i = 0; i < this.slabs.length; i++) if (!this.slabs[i].broken && this.meets(i, front)) return this.smash(h, i);
    const eye = { x: this.p.x, y: this.p.y + 1.2, z: this.p.z };
    if (this.ground(h).ray(eye, { x: eye.x + D.x * front, y: eye.y, z: eye.z + D.z * front }, 0.3) < 1) {
      for (let i = 0; i < this.slabs.length; i++) if (!this.slabs[i].broken && this.meets(i, front + 0.9)) return this.smash(h, i);
      h.cue('wall', { x: eye.x + D.x * M.front, y: eye.y, z: eye.z + D.z * M.front }, 1); this.missed(h);
      if (this.open) return this.beside12(h, M.wroth.wall); return this.act('dazed', M.dazed, h);
    }
    const n = { x: this.p.x + D.x * sp * DT, y: this.p.y, z: this.p.z + D.z * sp * DT }; this.ground(h).push(n, M.r, 3, 0.5);
    if (!this.fits(h, n.x, n.z) || this.t > this.dur) { this.missed(h); h.cue('skid', this.p); return this.act('skid', M.skid, h); }
    this.stride += sp * DT; if (this.stride > 2.6) { this.stride = 0; h.cue('step', n, 1); } this.p = n; this.speed = sp;
    const rx = P.p.x - n.x, rz = P.p.z - n.z, along = rx * D.x + rz * D.z, off = rx * D.z - rz * D.x;
    if (!this.struckYou && along > -1.1 && along < M.front && Math.abs(off) < C.half && P.p.y < n.y + 2.2 && this.hit(h, C.hurt, n)) {
      // Satisfied: the rage goes out of him before the wall does its work.
      this.struckYou = true; this.fury = M.fury.trampled; this.chain = 0; const s = off < 0 ? -1 : 1; h.fling(D.x * 9 + D.z * s * 4, 5, D.z * 9 - D.x * s * 4); h.cue('trample', P.p, 1); this.laugh = 1.4; this.act('skid', M.skid, h);
    }
  }
  /** Speed now, for the charge: he gathers himself in the first strides. */
  private speedNow() { return Math.min(M.charge.v, M.charge.from + this.t * M.charge.acc); }
  private missed(h: Host) { if (this.struckYou) return; this.fury = M.fury.missed; if (++this.wrong >= 2 && !this.broken) this.once(h, 'line', 'He charges straight. Stand with a stone slab behind you.'); }
  private meets(i: number, front: number): boolean {
    const b = this.slabs[i], c = Math.cos(b.yaw), s = Math.sin(b.yaw), D = this.dir, rx = this.p.x - b.p.x, rz = this.p.z - b.p.z, lx = rx * c - rz * s, lz = rx * s + rz * c, dx = D.x * c - D.z * s, dz = D.x * s + D.z * c;
    const face = b.d / 2 * Math.sign(lz || 1); if (dz * lz >= 0) return false; const k = (face - lz) / dz; return k >= -0.5 && k <= front + 0.15 && Math.abs(lx + dx * k) < b.w / 2 + 0.35;
  }
  private smash(h: Host, i: number) {
    const s = this.slabs[i], great = i === this.slabs.length - 1; s.hit = 0; s.dir = { ...this.dir }; const at = { x: this.p.x + this.dir.x * M.front, y: this.p.y + 1.5, z: this.p.z + this.dir.z * M.front };
    // The great slab is twice as thick. It splits only when the others no longer hold up the rock with it.
    if (great && this.broken < this.slabs.length - 1) { s.cracks = Math.max(1, s.cracks); this.fury = M.fury.missed; h.cue('crack', at, 0.7); this.once(h, 'great', 'This slab holds while the others stand. Bring him to those first.'); return this.act('dazed', M.cracked, h); }
    s.broken = true; s.cracks = 2; this.land = null; this.solids = this.solids.filter(q => q !== this.bars[i]); h.rebuild(); this.chain = 0; this.names = 0; this.fury = M.fury.broke;
    h.flag(`${this.spec.id}.bar${this.broken}`); h.cue('shatter', at, 1);
    if (this.open) { this.fury = M.fury.fresh; h.say('objective', 'Draw him out of the passage'); return this.act('plant', M.plant, h); }
    const g = this.slabs[this.slabs.length - 1]; if (this.broken === this.slabs.length - 1) { g.cracks = 1.5; g.hit = 0; g.dir = v(); h.cue('split', g.p, 0.8); }
    this.act('reel', M.reel, h);
  }
  /** A charge that ended in nothing. */
  private spent(h: Host, _wall: boolean) {
    if (this.struckYou) return this.settle(h);
    if (this.open) return this.beside12(h, M.wroth.open);
    if (this.chain > 0) this.again(h); else this.settle(h);
  }
  /** "Who cannot walk, but staggers here and there" (12.24). */
  private beside12(h: Host, secs: number) { this.act('reel', secs, h); this.fury = M.fury.fresh; h.cue('wroth', this.p, 1); this.once(h, 'run', 'Run to the passage!'); }
  private stagger(h: Host, sp: number) {
    if (this.t - this.beat > 0.75) { this.beat = this.t; this.lurch = (h.rand() - 0.5) * 4.4; h.cue('stagger', this.p, 0.6); }
    const u = Math.max(0, Math.sin((this.t - this.beat) / 0.75 * Math.PI)), k = this.yaw + this.lurch, f = fwd(k); this.yaw += Math.sin(this.t * 2.3) * 0.9 * DT;
    // Lurch away from the player and never into the way out.
    const P = h.player.p; let x = f.x, z = f.z; if (hdist(P, this.p) < 3.2) { const s = this.beside(P); x -= s.x * 1.2; z -= s.z * 1.2; } if (hdist(this.p, this.post) < 7) { x += this.inward.x; z += this.inward.z; }
    if (!this.go(h, x * sp * u * DT, z * sp * u * DT, true)) this.lurch += 1.9 * DT * 6;
  }
  private guard(h: Host, d: number) {
    const P = h.player.p; if (hdist(this.p, this.post) > 0.25) this.toPost(h, 5, false); this.face(P, 3.2);
    if (this.behind(P) && d < 7) return this.throwBack(h);
    const high = P.y > this.p.y + 1.3; if (this.fury >= 1 && !high && inZone(P, { c: this.spec.arena.c, h: { x: this.spec.arena.h.x + 1, y: 50, z: this.spec.arena.h.z + 1 } })) return this.enrage(h);
    if (d < M.shove.near && this.gap < 0.6) return this.act('shove', M.shove.tell + M.shove.rest, h);
    if (this.gap > 0) return; if (d < 4.2 && !high) return this.close(h);
    if (d < 9 && !high && h.rand() < 0.45) this.stamp(h); else if (d < 34) this.act('hurl', M.hurl.tell + M.hurl.rest, h);
  }
  private toPost(h: Host, sp: number, ghost: boolean) {
    const d = hdist(this.p, this.post); if (d < 0.05) { if (this.state === 'plant') this.face(h.player.p, 2); return; } const k = Math.min(d, sp * DT) / d, x = (this.post.x - this.p.x) * k, z = (this.post.z - this.p.z) * k; if (this.state === 'gallop' && d > 3) this.face(this.post, 9); else this.face(h.player.p, 5);
    if (!this.go(h, x, z, ghost)) { const n = Math.min(sp * DT, 0.1); this.go(h, z > 0 ? n : -n, x > 0 ? -n : n, ghost); }
  }
  /** Past the line of the last slab: where nobody comes while he is steady. */
  private behind(q: V3) { const g = this.slabs[this.slabs.length - 1]; return (q.x - g.p.x) * this.inward.x + (q.z - g.p.z) * this.inward.z < 0.2 && hdist(q, g.p) < g.w / 2 + 6; }
  private beside(q: V3) { const d = hdist(q, this.p) || 1; return { x: d > 0.01 ? (q.x - this.p.x) / d : 1, z: (q.z - this.p.z) / d }; }
  private throwBack(h: Host) { const c = this.spec.arena.c, P = h.player.p, d = hdist(c, P) || 1, over = this.open ? 6 : 14.5; this.hit(h, M.shove.hurt, this.p); h.fling((c.x - P.x) / d * 10, over, (c.z - P.z) / d * 10); this.gap = Math.max(this.gap, 0.8); this.laugh = 1; h.cue('throw', P, 1); }

  // --- what the player does to him ------------------------------------------
  private canName(h: Host) { const P = h.player, d = hdist(P.p, this.p); return this.steady && this.nameWait <= 0 && this.fury < 1 && d >= M.nameFar && d <= M.nameMax && P.state === 'ground' && Math.abs(P.p.y - this.p.y) < 1.3; }
  private named(h: Host) { this.anger(M.fury.name[Math.min(this.names, 2)]); this.names++; this.nameWait = M.nameGap; this.act('bellow', M.bellow, h); h.cue('named', h.player.p); h.cue('bellow', this.p, this.fury); }
  private struck(h: Host, heavy: boolean) {
    this.anger(-(heavy ? M.fury.heavy : M.fury.struck)); this.laugh = 0.9; h.addIre(M.ire.struck); h.cue('laugh', this.p, 1 - this.fury); if (++this.vain > M.vain) { this.vain = 0; this.told.delete('blows'); } this.once(h, 'blows', 'Blows please him. Keep your temper, and he will lose his.');
    if (this.state === 'reel') this.dur -= M.steadied;
  }
  override prompt(h: Host) { return this.canName(h) ? 'Name the Duke of Athens' : null; }

  // --- what he has loosed ---------------------------------------------------
  private hurled(h: Host) {
    for (const s of this.stones) { s.t += DT; if (s.t >= s.dur) { h.cue('stone', s.to, 0.8); if (this.near && hdist(h.player.p, s.to) >= M.hurl.r) this.anger(M.fury.stone); } } this.stones = this.stones.filter(s => s.t < s.dur);
  }
  private shock(h: Host) {
    const R = this.ring, P = h.player; if (!R) return; const d = hdist(P.p, R.p), was = R.r; R.r += M.stamp.speed * DT;
    if (!this.ringHit && d > was - M.stamp.band && d < R.r + M.stamp.band && P.state !== 'air' && P.p.y < R.p.y + 0.35 && this.hit(h, M.stamp.hurt, R.p)) this.ringHit = true;
    if (R.r > M.stamp.max) { if (!this.ringHit && d < M.stamp.max) { this.names = 0; this.anger(M.fury.ring); } this.ring = null; }
  }
  private passage(h: Host) {
    const P = h.player; if (!inZone(P.p, this.spec.passage)) return;
    if (this.wroth) { this.win(); this.t = 0; this.beat = 0; return; }
    if (!this.open && P.state !== 'move' && P.state !== 'air') this.throwBack(h);
  }
  /** Put his box where he is. On a charge he has none: horns decide, not a wall that shoves. */
  private place(h: Host) {
    const P = h.player.p, ghost = this.state === 'charge' || this.state === 'gallop' || this.state === 'skid', inside = hdist(P, this.p) < M.floor - 0.15 && this.body.c.y < -1000, holding = this.open && !this.won && ['guard', 'plant', 'gore', 'sweep', 'stamp', 'hurl', 'shove', 'bellow', 'bite', 'turned'].includes(this.state) && hdist(this.p, this.post) < 4 && !this.behind(P);
    h.move(this.body, { x: this.p.x, y: ghost || inside ? -5000 : this.p.y + M.tall / 2, z: this.p.z }, this.yaw);
    const g = this.slabs[this.slabs.length - 1].p; h.move(this.gate, { x: g.x, y: holding ? g.y + M.tall / 2 : -5000, z: g.z });
  }
  /** Beaten: every slab is down, and he goes on tearing at himself where he stands. */
  override restore(h: Host, was: Record<string, unknown>) { if (!was.won) return; for (const s of this.slabs) { s.broken = true; s.cracks = 2; } this.land = null; this.opened = true; this.solids = this.solids.filter(q => !this.bars.includes(q)); this.p = { ...this.spec.arena.c, y: this.spec.p.y }; this.win(); this.place(h); }
  reset(h: Host) {
    this.p = this.open ? { ...this.post } : { ...this.spec.p }; this.yaw = this.open ? yawOf(this.inward.x, this.inward.z) : this.spec.yaw; this.fury = M.fury.fresh; this.stones = []; this.ring = null; this.names = 0; this.nameWait = 1.5; this.laugh = 0; this.low = 0; this.chain = 0; this.feint = 0; this.struckYou = false; this.away = 0; this.last = '';
    this.act(this.open ? 'guard' : 'stalk', 0); this.gap = 2; this.place(h);
  }

  // --- the bot --------------------------------------------------------------
  /** Where to stand so that his line ends in slab `i`: on the way from him to it. `square` is how directly he would meet it. */
  private bait(i: number): { p: V3; square: number } {
    const b = this.slabs[i], f = fwd(b.yaw), a = this.spec.arena.c, s = (a.x - b.p.x) * f.x + (a.z - b.p.z) * f.z < 0 ? -1 : 1, nx = f.x * s, nz = f.z * s, d = hdist(this.p, b.p) || 1, x = (this.p.x - b.p.x) / d, z = (this.p.z - b.p.z) / d, square = x * nx + z * nz;
    const k = 3.3 + b.d / 2; return square > 0.45 && d > 6.5 && this.state !== 'stalk' && this.state !== 'bellow' ? { p: v(b.p.x + x * k, b.p.y, b.p.z + z * k), square } : { p: v(b.p.x + nx * 7, b.p.y, b.p.z + nz * 7), square };
  }
  override advise(h: Host, skill: number, n: number): Input {
    const P = h.player, p = P.p, d = hdist(p, this.p), good = this.roll < 0.25 + skill * 0.78, late = (1 - skill) * 0.22, tap = n % 2 === 0, none = { ...NO_INPUT }, t = this.t;
    if (P.state !== 'ground' && P.state !== 'air') return none;
    // Nearest slab that will go; the great one last; then anywhere before the passage.
    let k = this.slabs.length - 1, best = Infinity; this.slabs.forEach((s, i) => { if (i === this.slabs.length - 1 || s.broken) return; const q = hdist(s.p, p) - this.bait(i).square * 9; if (q < best) { best = q; k = i; } });
    const spot = this.open ? v(this.post.x + this.inward.x * 11, p.y, this.post.z + this.inward.z * 11) : this.bait(k).p, at = hdist(p, spot);
    const line = (dir: V3) => { const rx = p.x - this.p.x, rz = p.z - this.p.z; return { along: rx * dir.x + rz * dir.z, off: rx * dir.z - rz * dir.x }; };
    // Step across a line, to whichever side has more floor.
    const cross = (dir: V3, dodge: boolean): Input => { const { off } = line(dir), a = this.spec.arena.c, s0 = Math.abs(off) > 0.4 ? Math.sign(off) : Math.sign((a.x - p.x) * dir.z - (a.z - p.z) * dir.x) || 1; return { ...NO_INPUT, mx: dir.z * s0, mz: -dir.x * s0, sprint: true, dodge: dodge && tap }; };
    const walk = (q: V3): Input => { // Round him, not through him.
      const w = toward(p, q), rx = this.p.x - p.x, rz = this.p.z - p.z, al = rx * w.mx + rz * w.mz, off = rx * w.mz - rz * w.mx; if (al > 0 && al < 6 && Math.abs(off) < 2.4 && hdist(p, q) > al - 1) { const s = off > 0 ? -1 : 1; w.mx += w.mz * s * 1.1; w.mz -= w.mx * s * 0.9; const m = Math.hypot(w.mx, w.mz); w.mx /= m; w.mz /= m; } return w;
    };
    const stone = this.stones.find(s => hdist(s.to, p) < M.hurl.r + 0.7 && s.t > late * 2);
    if (this.wroth && (this.state !== 'charge' || line(this.dir).along < -1.5)) { if (skill < 0.6 && t < late * 4) return none; return walk(this.spec.passage.c); }
    if (this.state === 'charge' && !this.open || this.state === 'charge') { const l = line(this.dir), sp = this.speedNow(); return good && l.along > -1 && l.along < 3 + sp * 0.2 && Math.abs(l.off) < 2.2 ? cross(this.dir, l.along < 1.5 + sp * 0.17 && Math.abs(l.off) < 1.7) : good && l.along > 0 && Math.abs(l.off) < 2.2 ? cross(this.dir, false) : none; }
    if (this.state === 'bite' || this.state === 'paw') { if (!this.locked) return at > 0.5 && (d > 3 || at > 2) ? { ...walk(spot), sprint: at > 1.5 } : none; return good && t > this.dur - M.lock + late ? cross({ ...fwd(this.yaw), y: 0 }, d < 6) : none; }
    if (this.ring && good) { const q = hdist(p, this.ring.p) - this.ring.r; if (q > 0 && q < 1.5) return { ...NO_INPUT, jump: P.state === 'ground' && tap }; }
    if (stone && good) { const s = hdist(stone.to, p) || 1, a = this.spec.arena.c, ax = s > 0.3 ? (p.x - stone.to.x) / s : (a.x - p.x) / 9, az = s > 0.3 ? (p.z - stone.to.z) / s : (a.z - p.z) / 9; return { ...NO_INPUT, mx: ax, mz: az, sprint: true, dodge: stone.dur - stone.t < 0.2 && tap }; }
    if (this.state === 'gore' && t < M.gore.tell + M.gore.go) { const left = M.gore.tell - t; return good && left < 0.09 && d < 6 ? { ...NO_INPUT, parry: tap } : none; }
    if ((this.state === 'sweep' || this.state === 'shove') && t < M.sweep.tell + M.sweep.go) { if (!good || t < 0.2 + late * 2) return none; const s = this.beside(p); const w = { ...NO_INPUT, mx: s.x, mz: s.z, sprint: true, dodge: d < M.sweep.reach + 0.3 && t > M.sweep.tell - 0.08 && tap }; if (this.pinned(h, p, s)) { w.mx = s.z; w.mz = -s.x; } return w; }
    // A poor hand loses patience, and swings.
    if (skill < 0.6 && this.roll > 0.86 && d < 3.4) return { ...toward(p, this.p, false), attack: n % 24 === 0 };
    if (this.canName(h) && this.names < (skill > 0.8 ? 2 : 3)) return { ...NO_INPUT, interact: tap };
    if (this.state === 'guard' && this.names >= 1 && d > 4.6 && this.nameWait > 0) return walk(v(this.post.x + this.inward.x * 5.2, p.y, this.post.z + this.inward.z * 5.2));
    if (d < 2.6 && this.state === 'stalk') { const s = this.beside(p); if (!this.pinned(h, p, s)) return { ...NO_INPUT, mx: s.x, mz: s.z }; }
    return at > 1.2 ? { ...walk(spot), sprint: at > 4 } : none;
  }
  private pinned(h: Host, p: V3, s: { x: number; z: number }) { const g = h.world.ground(p.x + s.x * 1.8, p.z + s.z * 1.8, p.y + 0.5); return !g || g.y < p.y - 1 || h.world.blocked(p.x + s.x * 1.5, p.y + 0.1, p.z + s.z * 1.5, 0.35, 1.6, this.body); }
  override hash() { return [this.p.x, this.p.z, this.yaw, this.fury, this.broken, this.charges, this.stones.length, this.ring?.r ?? 0]; }
}
