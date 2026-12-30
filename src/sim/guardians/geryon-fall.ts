import type { Input, Solid, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { clamp, DT, hdist, lerp, v } from '../math.ts';
import { Being, part } from './base.ts';
import type { Carry, GeryonFallSpec, Host } from './types.ts';
import { lens } from './fall/lens.ts';
import { across, add, back, cross, dist, dot, F, mix, RIDES, S, unit, type RideId } from './fall/plan.ts';
import { Snake } from './fall/snake.ts';
import { Operator } from './operator.ts';

/** Every number of the fight. Metres, seconds, and what a mistake costs. */
export const K = {
  /** Steering: metres a second across the shaft as he falls each way, and how soon he has it. */ steer: { wide: 9.5, own: 7.5, dive: 5.5, gain: 26 }, dash: { v: 15, t: 0.26, safe: 0.46, again: 0.62 },
  cut: { again: 0.42, reach: 3.3 },
  /** Three holds under his back. `see`: how long both can be seen before one may be taken; `most`: how long his hands last. */ hang: { n: 3, see: 0.9, most: 3.4, noose: 18, slip: 14, bite: 5, free: 3 },
  /** He comes up from below. `paw` and `cord`: seconds into the pass at which each is beside Dante. */ rake: { paw: 1.72, cord: 2.2, early: 0.16, late: 0.3, dmg: 21, clang: 7, off: 3.5 },
  /** He draws the air to him with his paws and lets it go (17.105). */ gale: { blow: 2.1, early: 0.55, late: 0.12, dmg: 18, over: 1.5, from: 0.55, to: 1.42 },
  /** From behind the blood, with a spur of the cliff on the other side. */ spur: { hit: 2.45, early: 0.6, lane: 5, dmg: 30, lie: 2.6, reach: 7.5 },
  /** Seconds of diving after which he is under him before he knows: he is quicker than a fall. */ dive: { most: 2.3, dmg: 18 },
  locust: { dmg: 7, r: 1.35, v: 13, lock: 0.5, cut: 3.4 },
  /** The second body: blind, and quick. */ blind: { tell: 0.78, through: 0.42, r: 3.1, dmg: 17, bared: 1.25, reach: 8.5, quiet: 3.6, wounds: 3 },
  dark: { wear: 6 },
  /** Rings that close. `from`: how far below it is first seen; `r` open, and shut. */ ring: { from: 120, open: 8.6, shut: 0.6, dmg: 24 },
  /** The fork from outside: seconds from the first sign to the blow, and when it no longer follows him. */ stab: { tell: 1.3, lock: 0.42, r: 2.3, dmg: 24, rest: 1.5 },
  /** He lets it come. */ wait: { feint: 1.5, open: 2.75, shut: 3.6, dmg: 38, flinch: 10 },
} as const;
export type Phase = 'sleep' | 'lie' | 'hang' | 'fall' | 'blind' | 'walls' | 'neck' | 'won';
export type ActKind = 'rake' | 'gale' | 'spur';
/** The order in which he comes. */ const PASSES: ActKind[] = ['rake', 'gale', 'spur', 'rake'];
/** When each ring stands open, seconds from the first sight of it: the first is shut to whoever dives, the second to whoever does not, and the third to both. */
export const RINGS = [{ open: 5.0, shut: 9 }, { open: -1, shut: 4.15 }, { open: 3.95, shut: 5.3 }] as const;
export interface Locust { id: number; p: V3; v: V3; t: number; gone: number; big: number }
export interface Ring { n: number; t: number; /** Depth at which it stands. */ s: number; c: V3; r: number; past: boolean; hit: boolean }
export interface Act { kind: ActKind; t: number; /** Seconds of his own time: slower while steel drags in him. */ u: number; e: V3; from: V3; hit: boolean; won: boolean; clang: boolean; over: number }

/** Geryon, as a fall. Whatever Dante leans on is false once: his face, his hide, the rock itself (Inferno 16.106 to 17.136). */
export class GeryonFall extends Being<GeryonFallSpec> {
  phase: Phase = 'sleep'; pt = 0;
  /** Metres fallen, and how fast. */ depth = 0; v = 0; /** How far under him the fires are. */ floor = 1500;
  /** Dante in the falling frame: where, how fast across, and which way he looks. */ d = v(0, 0, 60); dv = v(); yaw = 0; mode: 'wide' | 'own' | 'dive' = 'own';
  /** What his body is doing on top of falling, and for how long. */ doing: 'none' | 'cut' | 'dash' | 'struck' | 'thrown' | 'over' = 'none'; dt = 9; private swung = 9; private dashed = 9; private safe = 0;
  /** He who came up out of the pit: painted hide and all. And what was in it. */ a = new Snake(v(0, 3, 40.5), v(0, -0.12, -1)); b = new Snake(v(0, -60, 0), v(0, -1, 0)); /** Seconds since the hide came off him; under 0 while it is on. */ bare = -1;
  /** Where his face looks from the way he is going: across and up, -1 to 1; and how much it smiles. */ gaze = v(); smile = 0; /** Paws drawing the air to him, a turn of the clock; and wide open to throw it. */ stroke = 0; paws = 0;
  virgil = v(0, 0, 3); /** The ones that are cut. */ cut = new Set<number>(); /** The cord to cut now, and how bright it is. */ mark = -1; glow = 0; /** Where his steel is in him: joint and place, 0 to 1 sure. */ steel = { k: 0, p: v() };
  hang: { n: number; t: number; /** Which side is false: his face looks that way. */ lie: 1 | -1; joint: number; /** Metres to his right that the hold is from the ridge of his back. */ x: number; from: V3; move: number; noose: number; cuts: number } | null = null;
  act: Act | null = null; locusts: Locust[] = []; /** A spur of the cliff on the way up. */ spur: { s: number; x: number; z: number; broke: number } | null = null; private made = 0; private due = 2;
  /** What it heard, and where. */ ear: { p: V3; t: number; e: V3; done: boolean; breath: boolean } | null = null; quiet = 0; bared = -1; wounds = 0;
  /** How far awake the rock is, 0 to 1. */ wake = 0; ring: Ring | null = null; pins = 0; private rung = 0; /** The great fork: from the wall at `from`, for `at`. */ stab: { t: number; from: V3; at: V3; hit: boolean; set: boolean } | null = null; /** Where the coils are nailed: depth and way. */ nails: { s: number; e: V3 }[] = [];
  /** The sting that comes round Virgil. */ wait: { t: number; feint: boolean } | null = null; tries = 0;
  ride: { id: RideId; step: number; t: number; go: boolean; wait: number; n: number; from: V3; cost: number } | null = null; op = new Operator(); private hook: { s: Snake; j: number; t: number } | null = null; private lull = 1.4; private n = 0; private told = new Set<string>(); private stand = 0; private plate = v(); private circled = 0; private dove = 0; /** Holds that were asked of him so far. */ asked = 0; /** How high they were when he began to bear them down. */ private high = 150;
  constructor(s: GeryonFallSpec) { super(s); this.a.swim = 0.15; this.solids = this.build(); }

  // --- frames ----
  world(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + q.x * c + q.z * s, p.y + q.y, p.z - q.x * s + q.z * c); }
  mine(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw), x = q.x - p.x, z = q.z - p.z; return v(x * c - z * s, q.y - p.y, x * s + z * c); }
  /** The way the lens looks, over the ground: whatever comes near passes on the far side of Dante. */ get ahead(): V3 { const a = (this.op.live ? this.op.side : 0) * Math.PI / 180; return v(-Math.sin(a), 0, -Math.cos(a)); }
  private stick(inp: Input): V3 { const o = this.mine(add(this.spec.p, v(inp.mx, 0, inp.mz))); const l = Math.hypot(o.x, o.z); return l > 1 ? v(o.x / l, 0, o.z / l) : v(o.x, 0, o.z); }
  private build(): Solid[] {
    const id = this.spec.id, out: Solid[] = []; if (this.phase === 'sleep' || this.phase === 'lie') { if (!this.ride) { const c = this.world(v(0, -3, F.brink + 20)); out.push(part(`${id}.brink`, c, 24, 3, 20, this.spec.yaw)); const b = this.world(v(0, 1.2, 40)); out.push(part(`${id}.breast`, b, 2.6, 1.6, 6, this.spec.yaw)); } }
    else if (this.phase === 'won') { const c = this.world(v(0, -3, 0)); out.push(part(`${id}.floor`, c, 60, 3, 60, this.spec.yaw)); }
    else { const c = this.world(add(this.plate, v(0, -0.5, 0))); out.push(part(`${id}.plate`, c, 1, 0.5, 1)); }
    return out;
  }
  private renew(h: Host) { this.solids = this.build(); h.rebuild(); }
  private once(h: Host, key: string, text: string) { if (!this.told.has(key)) { this.told.add(key); h.say('hint', text); } }
  private go(h: Host, p: Phase) { this.phase = p; this.to(p); this.pt = 0; this.act = null; this.locusts = []; this.spur = null; this.lull = 1.6; this.n = 0; this.plate = { ...this.d }; this.stand = 4; h.flag(`${this.spec.id}.${p}`); h.cue(`phase-${p}`, this.world(this.d)); this.renew(h); }
  get carry(): Carry | null {
    const R = this.ride; if (R) { const B = RIDES[R.id][R.step] ?? RIDES[R.id].at(-1)!; return { id: `${R.id}-${B.cue}`, t: R.go ? R.t : R.wait, dur: R.go ? B.dur : B.fuse ?? B.dur, waits: !R.go }; }
    const H = this.hang; if (H) return H.noose > 0 ? { id: 'hang-noose', t: H.t, dur: 9, waits: false } : H.move < 1 ? { id: 'hang-reach', t: H.move * 0.5, dur: 0.5, waits: false } : { id: 'hang-hold', t: H.t, dur: 99, waits: false };
    if (this.phase === 'fall' || this.phase === 'blind' || this.phase === 'walls' || this.phase === 'neck') return this.doing !== 'none' ? { id: `fall-${this.doing}`, t: this.dt, dur: { cut: 0.42, dash: 0.42, struck: 0.8, thrown: 1.5, over: K.gale.over }[this.doing], waits: false } : { id: `fall-${this.wait ? 'wait' : this.mode}`, t: this.pt, dur: 99, waits: false };
    return null;
  }
  /** How far down the whole of it he is, 0 to 1: by this the fires grow. */
  get far() { return { sleep: 0, lie: 0, hang: 0.08, fall: 0.12 + 0.2 * this.cut.size / 4, blind: 0.36 + 0.14 * this.wounds / 3, walls: 0.55 + 0.25 * this.pins / 3, neck: 0.85, won: 1 }[this.phase]; }

  // --- a tick ----
  tick(h: Host, inp: Input) {
    this.pt += DT; this.dt += DT; this.swung += DT; this.dashed += DT; this.safe -= DT; h.rouse(); this.glow = Math.max(0, this.glow - DT * 2); this.steel.k = Math.max(0, this.steel.k - DT / 0.12);
    if (this.phase !== 'sleep' && this.phase !== 'lie' && this.phase !== 'won' && !(this.ride?.id === 'end')) { const to = lerp(1500, 330, this.far ** 0.7); this.floor += (to - this.floor) * (1 - Math.exp(-DT * 0.5)); } this.depth += this.v * DT; if (this.bare >= 0) this.bare += DT;
    if (h.player.state === 'dead') return;
    if (this.ride) this.riding(h);
    else switch (this.phase) {
      case 'sleep': this.phase = 'lie'; this.to('lie'); this.pt = 0; h.flag(`${this.spec.id}.lie`); h.say('objective', 'Mount him'); break;
      case 'lie': this.lying(h); break;
      case 'hang': this.hanging(h, inp); break;
      case 'fall': this.falling(h, inp); break;
      case 'blind': this.hunted(h, inp); break;
      case 'walls': this.closing(h, inp); break;
      case 'neck': this.letting(h, inp); break;
    }
    if ((h.player.state as string) === 'dead') return; this.hooked(); this.follow();
    if (this.ride || this.phase !== 'lie' && this.phase !== 'won') this.hold(h);
    this.camera = lens(this, this.phase === 'lie' && !this.ride || this.phase === 'won' ? this.mine(h.player.p) : this.d);
  }
  /** He is held by the rules, except for the breath in which he stands on firm ground to be remembered there. */
  private hold(h: Host) {
    const P = h.player, q = this.world(this.d), yaw = this.yaw + this.spec.yaw;
    if (this.stand > 0 && !this.ride) { this.stand--; const s = this.solids.find(s => s.id.endsWith('.plate')); this.plate = { ...this.d }; if (s) { h.move(s, this.world(add(this.d, v(0, -0.5, 0)))); h.release(); P.p = q; P.vel = v(); P.move = null; P.climb = null; P.on = s; P.state = 'ground'; P.yaw = yaw; return; } }
    h.seat(q, yaw);
  }
  /** Virgil is midway, between him and the sting (17.83-84), and always a little farther off than he. */
  private follow() {
    const R = this.ride; if (this.phase === 'lie' || R?.id === 'seat') { this.virgil = this.a.at(F.virgil, 0, back(F.virgil)); return; } if (R?.id === 'end') return;
    /* While Dante is on the blind one he keeps wide of it, on the side the lens is not. */ if (R?.id === 'pale') { const w = this.b.way(8), r = cross(this.b.upAt(8), w); this.virgil = mix(this.virgil, add(add(add(this.d, r, -6.5), v(0, 1, 0), 0.6), w, -3.5), 1 - Math.exp(-DT * 6)); return; }
    const fork = this.stab ? this.stab.from : this.bare < 0 ? this.a.fork : this.phase === 'neck' ? add(this.d, v(-6, 5, -5)) : this.b.fork, to = add(this.d, v(0, 1, 0)), w = across(add(fork, to, -1), v(0, 1, 0), v(1, 0, 0)), f = this.ahead, r = v(-f.z, 0, f.x), side = dot(w, r) < 0 ? -1 : 1, q = add(add(this.d, r, side * 3.5), v(f.x * 3.4, 0.1 + 0.35 * Math.sin(this.pt * 1.3), f.z * 3.4)), k = 1 - Math.exp(-DT * 2.4); this.virgil = mix(this.virgil, q, k);
  }
  private hurt(h: Host, dmg: number, what = 'struck') { if (this.safe > 0) return; this.safe = 0.7; this.doing = 'struck'; this.dt = 0; h.cue(what, this.world(this.d)); h.hurt(dmg, null); }

  // --- free fall: one rule for all of it ----
  private steer(h: Host, inp: Input, free = true) {
    const m = this.stick(inp), D = K.dash; if (this.doing !== 'none' && this.dt > { cut: 0.42, dash: 0.42, struck: 0.8, thrown: 1.5, over: K.gale.over }[this.doing]) this.doing = 'none';
    if (free && h.pressed('dodge') && this.dashed > D.again && this.doing !== 'over' && this.doing !== 'thrown') { const l = Math.hypot(m.x, m.z), e = l > 0.25 ? v(m.x / l, 0, m.z / l) : v(-this.ahead.x, 0, -this.ahead.z); this.dashed = 0; this.safe = Math.max(this.safe, D.safe); this.dv = v(e.x * D.v, 0, e.z * D.v); this.doing = 'dash'; this.dt = 0; h.cue('dash', this.world(this.d)); }
    this.mode = !free ? 'own' : inp.dodge && this.dashed > 0.24 ? 'dive' : inp.jump ? 'wide' : 'own'; const want = F.fall[this.mode]; this.v += clamp(want - this.v, -15 * DT, 18 * DT);
    const s = K.steer[this.mode], g = this.dashed < D.t ? 10 : K.steer.gain, slow = this.doing === 'struck' ? 0.4 : 1; this.dv.x += clamp(m.x * s * slow - this.dv.x, -g * DT, g * DT); this.dv.z += clamp(m.z * s * slow - this.dv.z, -g * DT, g * DT); this.d.x += this.dv.x * DT; this.d.z += this.dv.z * DT;
    const l = Math.hypot(this.d.x, this.d.z); if (l > F.room) { /* The wall of the wind: it bears him in, and is not a wall. */ const n = Math.max(F.room, l - ((l - F.room) * 7 + 2) * DT); this.d.x *= n / l; this.d.z *= n / l; } this.d.y += -this.d.y * (1 - Math.exp(-DT * 3)); const f = this.ahead, y = Math.atan2(-f.x, -f.z); this.yaw += Math.atan2(Math.sin(y - this.yaw), Math.cos(y - this.yaw)) * (1 - Math.exp(-DT * 3));
  }
  /** The blade goes: true on the tick of a stroke. */
  private stroked(h: Host) { if (!h.pressed('attack') || this.swung < K.cut.again || this.doing === 'struck' && this.dt < 0.35 || this.doing === 'thrown') return false; this.swung = 0; if (this.doing !== 'over') { this.doing = 'cut'; this.dt = 0; } h.cue('swing', this.world(this.d)); return true; }
  /** Steel in him: he drags Dante with him while it is in. */
  private bite(h: Host, s: Snake, i: number, what: string) { this.steel.k = 1; this.steel.p = s.at(i, 0, back(i) - 0.25); h.cue(what, this.world(this.steel.p), this.cut.size); h.addIre(9); }

  // --- I. he lies on the edge ----
  private get laid() { return this.pt >= F.rise + 1.6; }
  private lying(h: Host) { const P = this.mine(h.player.p), rise = F.rise; /* "Swimming upward through that gross and dusky air", as he comes back up who went down to loose an anchor (16.130-136). */
    if (this.pt < rise + 1.6) { const s = this.a, from = v(0.3, 3, 40.5); if (!s.flying && this.pt < 0.1) { s.lay(v(5, -58, 6), v(-0.35, -1, -0.25)); s.fly([[1.5, v(-4, -22, 13)], [2.7, v(0.5, 9.5, 27)], [3.4, v(0.4, 8.6, 36)], [rise, from]]); } s.swim = lerp(0.12, 0.8, S((rise - this.pt) / 1.6)); s.reach = 0.7 * S((this.pt - rise) / 1.6); s.sting = v(9, 6, 24); const was = s.flying; s.tick(from, 0.6); if (was && !s.flying) h.cue('breathe', this.world(v(0, 1, 40))); if (!s.flying) s.settle(s.head, v(0, -0.12, -1), 0.09); this.d = P; return; }
    this.a.swim = 0.12; this.a.sting = v(9 + 2 * Math.sin(this.pt * 0.7), 6 + Math.sin(this.pt), 24); this.a.reach = 0.7; this.a.tick(v(0.3 * Math.sin(this.pt * 0.5), 3 + 0.15 * Math.sin(this.pt * 1.2), 40.5), 0.6); this.gaze.x += (clamp((P.x - this.a.head.x) * 0.12, -0.7, 0.7) - this.gaze.x) * DT * 2; this.d = P; if (this.laid && hdist(P, F.mount) < 4.2 && h.pressed('interact')) this.start(h, 'seat'); }
  override prompt(h: Host) { return this.phase === 'lie' && this.laid && !this.ride && hdist(this.mine(h.player.p), F.mount) < 4.2 ? 'Mount him' : null; }

  // --- under his back, by the hands ----
  underHold(j: number, x = 0): V3 { const q = this.a.at(j, x, back(j, x) + 0.12); return v(q.x, q.y - 2.02, q.z); }
  private newHang(h: Host, first = false) { const H = this.hang, n = H?.n ?? 0; this.asked++; this.hang = { n, t: 0, lie: h.rand() < 0.5 ? 1 : -1, joint: H?.joint ?? F.seat, x: H?.x ?? 0, from: { ...this.d }, move: first ? 1 : 1, noose: 0, cuts: 0 }; h.cue('look', this.world(this.a.head)); }
  /** The two holds he may take next: his face looks at the one that is a noose, and the sting points at the other. */
  holds(): { p: V3; x: number; lie: boolean; side: 1 | -1 }[] { const H = this.hang; if (!H) return []; return ([1, -1] as const).map(side => ({ side, lie: side === H.lie, x: H.x * 0.3 + side * 1.2, p: this.a.at(H.joint - 1.1, H.x * 0.3 + side * 1.2, back(H.joint - 1.1, H.x * 0.3 + side * 1.2) + 0.1) })); }
  private hanging(h: Host, inp: Input) {
    const H = this.hang ?? (this.newHang(h, true), this.hang!), G = K.hang, m = this.stick(inp), r = cross(this.a.upAt(H.joint), this.a.way(H.joint)); H.t += DT; this.v += clamp(9 - this.v, -10 * DT, 10 * DT); this.drift(1); this.a.face = v(0.12 * Math.sin(this.pt * 0.9), -1, 0.1 * Math.cos(this.pt * 0.7));
    this.gaze.x += (H.lie * 0.9 - this.gaze.x) * DT * 5; this.smile = 0.6 + 0.4 * Math.sin(this.pt); this.a.sting = add(this.holds().find(o => !o.lie)?.p ?? this.d, v(0, -4.5, 0)); this.a.reach = Math.min(1, H.t * 1.2) * 0.9; this.once(h, 'hang', '{left}{right} + {interact} The next hold. His face lies');
    if (H.move < 1) { H.move = Math.min(1, H.move + DT / 0.5); }
    if (H.noose > 0) { h.wear(G.bite * DT); if (h.pressed('attack')) { H.cuts++; h.cue('noose-cut', this.world(this.d)); if (H.cuts >= G.free) { H.noose = 0; this.newHang(h); } } }
    else if (H.move >= 1) {
      if (H.t > G.see && h.pressed('interact') && Math.hypot(m.x, m.z) > 0.35) { const side = dot(m, r) > 0 ? 1 : -1; if (side === H.lie) { H.noose = 1; H.cuts = 0; h.cue('noose', this.world(this.d)); h.hurt(G.noose, null); this.once(h, 'noose', '{attack} {attack} {attack} Cut the cord'); }
        else { const from = { ...this.d }, j = H.joint - 1.1, x = H.x * 0.3 + side * 1.2; H.n++; h.cue('grip', this.world(this.d), H.n); if (H.n >= G.n) { this.thrown(h); return; } this.newHang(h); this.hang!.joint = j; this.hang!.x = x; this.hang!.from = from; this.hang!.move = 0; } }
      else if (H.t > G.most) { h.cue('slip', this.world(this.d)); h.hurt(G.slip, null); this.newHang(h); }
    }
    const q = this.hang; if (q) { const to = this.underHold(q.joint, q.x), u = S(q.move); this.d = q.move < 1 ? add(mix(q.from, to, u), v(0, 0.35 * Math.sin(u * Math.PI), 0)) : to; const t = this.a.way(q.joint); this.yaw = Math.atan2(t.x, t.z); }
  }
  /** A slow round of the shaft, riding on nothing. */
  private drift(k: number) { this.circled += DT * 0.42 * k; const a = this.circled, r = 17; this.a.swim += (0.8 - this.a.swim) * DT; this.stroke += DT * 3.4; this.a.tick(v(Math.sin(a) * r, 2.5 + 1.5 * Math.sin(a * 1.7), Math.cos(a) * r), 11); }
  private thrown(h: Host) { this.hang = null; h.cue('thrown', this.world(this.d)); this.a.face = v(0, 1, 0); this.a.reach = 0; const D = { ...this.d }; this.go(h, 'fall'); this.d = D; this.doing = 'thrown'; this.dt = 0; this.dv = v(-D.x * 0.8, 0, -D.z * 0.8); this.safe = 2; this.away(3.4); this.lull = 3; h.say('objective', 'Cut the four cords'); this.once(h, 'fall', '{dodge} Dive   {jump} Spread'); }

  // --- II. the fall: three ways he comes ----
  /** Off, and round below, where he can be seen coming. */
  private away(t = 2.2) { const f = this.ahead, a = this.a.head, r = v(-f.z, 0, f.x), s = this.n % 2 ? 1 : -1; this.a.fly([[t * 0.5, v(a.x * 0.5 + f.x * 20 + r.x * s * 14, Math.max(a.y, 14) * 0.5, a.z * 0.5 + f.z * 20 + r.z * s * 14)], [t, v(f.x * 22, -20, f.z * 22)]]); }
  private falling(h: Host, inp: Input) {
    this.steer(h, inp); const A = this.act, struck = this.stroked(h); this.a.swim += (0.9 - this.a.swim) * DT; this.stroke += DT * 5; this.a.reach *= 1 - DT * 2; this.swarm(h, struck); if (h.player.state === 'dead') return;
    const f = this.ahead, P = add(this.d, v(0, 1, 0)), toward = (q: V3) => unit(add(P, q, -1)); if (!A || !['gale'].includes(A.kind)) this.a.face = mix(this.a.face, toward(this.a.head), DT * 5);
    this.dove = this.mode === 'dive' ? this.dove + DT : 0; if (this.dove > K.dive.most && !A) { this.dove = 0; this.hurt(h, K.dive.dmg, 'overtaken'); this.once(h, 'dove', 'He is quicker than a fall'); if ((h.player.state as string) === 'dead') return; }
    if (!A) {
      this.gaze = mix(this.gaze, v(0, 0, 0), DT * 3); this.paws *= 1 - DT * 3; this.a.tick(add(v(f.x * 19, -15 + 3 * Math.sin(this.pt), f.z * 19), v(-f.z, 0, f.x), 9 * Math.sin(this.pt * 0.7)), 17); this.mark = -1;
      if ((this.lull -= DT) > 0 || this.doing === 'thrown') return; if (this.cut.size >= F.cords.length) { this.unhide(h); return; } const kind = PASSES[this.n++ % PASSES.length], r = v(-f.z, 0, f.x);
      this.act = { kind, t: 0, u: 0, e: kind === 'spur' ? v(-1, 0, 0) : r, from: { ...this.a.head }, hit: false, won: false, clang: false, over: -1 }; h.cue(`${kind}-tell`, this.world(this.a.head)); const E = this.act, D = this.d;
      if (kind === 'rake') { const o = add(D, f, K.rake.off), T = K.rake; this.a.fly([[T.paw - 0.62, v(o.x + r.x * 2.5, -16, o.z + r.z * 2.5)], [T.paw - 0.28, v(o.x, 7, o.z)], [T.cord, v(o.x + f.x * 1.2, 15, o.z + f.z * 1.2)], [T.cord + 0.7, v(o.x + f.x * 5, 32, o.z + f.z * 5)], [T.cord + 1.8, v(f.x * 24 + r.x * 12, 26, f.z * 24 + r.z * 12)], [T.cord + 3, v(f.x * 24, -4, f.z * 24)]]); this.once(h, 'rake', '{dodge} his claws, then {attack} the cord'); }
      else if (kind === 'gale') { this.a.fly([[1.1, v(D.x + f.x * 17 + r.x * 3, 3, D.z + f.z * 17 + r.z * 3)], [2, v(D.x + f.x * 12, 1.5, D.z + f.z * 12)], [2.6, v(D.x + f.x * 10.5, -1.5, D.z + f.z * 10.5)], [K.gale.blow + K.gale.over + 0.4, v(D.x + f.x * 8, -6.5, D.z + f.z * 8)], [5.4, v(D.x + f.x * 20 + r.x * 8, -24, D.z + f.z * 20 + r.z * 8)]]); this.once(h, 'gale', '{jump} Spread, and let his wind throw you'); }
      else { this.spur = { s: this.depth + this.v * (K.spur.hit + 0.12) + 1, x: -15.5, z: D.z, broke: -1 }; this.a.fly([[1.0, v(F.river.x + 5, -7, F.river.z - 4)], [1.75, v(F.river.x - 9, -4, lerp(F.river.z, D.z, 0.6))], [K.spur.hit, v(D.x, 0.6, D.z)]]); this.once(h, 'spur', 'Lead him on to the rock, then {dodge}'); } void E; return;
    }
    // Steel in him holds him back.
    const slow = this.steel.k > 0.05 || A.won && A.t < 0 ? 0.3 : 1; A.t += DT; A.u += DT * slow; this.a.tick(null, 0, slow); const cord = F.cords.find(c => !this.cut.has(c)) ?? F.cords[0]; this.mark = cord; const near = () => dist(P, this.a.at(cord, 0, back(cord)));
    const won = (what = 'cord') => { A.won = true; this.cut.add(cord); this.bite(h, this.a, cord, what); this.locusts = []; this.burst(h, cord); this.doing = 'cut'; this.dt = 0; };
    if (A.kind === 'rake') {
      const T = K.rake; if (A.t < T.paw - 0.5) { const d = v(this.dv.x * DT, 0, this.dv.z * DT); this.a.lead(d, T.paw - 0.7); } this.paws = S((A.t - T.paw + 0.9) / 0.6) * (1 - S((A.u - T.paw) / 0.3)); this.gaze.y = 0.5;
      if (!A.hit && A.u >= T.paw) { A.hit = true; h.cue('rake', this.world(P)); if (this.safe <= 0 && hdist(P, this.a.at(6)) < 6.5) this.hurt(h, T.dmg); }
      this.glow = A.won ? 0 : S((A.u - T.paw - 0.02) / 0.2) * (1 - S((A.u - T.cord - T.late) / 0.1)); if (struck && !A.won && A.u > T.paw - 0.5 && A.u < T.cord + 0.9) { if (A.u > T.cord - T.early && A.u < T.cord + T.late && this.doing !== 'struck') won(); else if (!A.clang) this.turned(h, A); }
      if (A.won && this.steel.k > 0.05) this.pulled(cord); if (A.u > T.cord + 2.6) this.over();
    } else if (A.kind === 'gale') {
      const G = K.gale; this.a.face = A.u > G.blow - 0.3 ? mix(this.a.face, v(-f.x * 0.2, 1, -f.z * 0.2), DT * 6) : v(0, 1, 0); this.paws = A.u < G.blow ? -S((A.u - 0.7) / 1.1) : S((A.u - G.blow) / 0.12) * (1 - S((A.u - G.blow - 0.8) / 0.6)); this.gaze.y = 0;
      if (!A.hit && A.u >= G.blow) { A.hit = true; h.cue('gale', this.world(this.a.head)); if (this.mode === 'wide' && this.doing !== 'struck') { A.over = 0; A.from = { ...this.d }; this.doing = 'over'; this.dt = 0; this.safe = G.over; h.cue('lifted', this.world(P)); } else if (this.mode !== 'dive') { this.hurt(h, G.dmg, 'blown'); this.dv = mix(v(), f, -13); } }
      if (A.over >= 0 && !A.won) { A.over += DT; const u = A.over / G.over, o = this.a.at(cord, 0, back(cord) + 0.9), top = add(mix(A.from, o, S(u * 0.5)), v(0, 8.5, 0)); this.d = u < 0.5 ? mix(A.from, top, S(u * 2)) : add(mix(top, add(o, v(0, -0.7, 0)), S(u * 2 - 1)), v()); this.glow = S((A.over - 0.35) / 0.2); if (struck && A.over > G.from) { if (A.over < G.to + 0.12) won(); } else if (A.over >= G.over) { A.over = -2; this.doing = 'none'; this.dv = mix(v(), f, -7); h.cue('slip', this.world(P)); } }
      if (A.won && this.steel.k > 0.05) this.pulled(cord); if (A.u > 5) this.over();
    } else {
      const G = K.spur, Q = this.spur!; if (A.u < G.hit - G.early) this.a.lead(v(0, 0, this.dv.z * DT), G.hit - 0.01); if (A.u < G.hit - 0.9) Q.z += (this.d.z - Q.z) * DT * 1.5; this.paws = -S((A.u - 1.2) / 0.5) * (1 - S((A.u - G.hit + 0.15) / 0.12));
      if (!A.hit && this.dashed < DT * 1.5 && A.u > G.hit - G.early) { A.clang = true; } if (!A.hit && A.u >= G.hit - 0.02) {
        A.hit = true; const saved = A.clang && this.mode !== 'dive', head = this.a.head;
        if (saved) { Q.broke = 0; this.a.vel = v(); this.a.fly([[0.24, v(Q.x + 2, 0.8, Q.z)], [0.6, v(Q.x + 1.2, 1.4, Q.z)], [G.lie, v(Q.x + 3.5, 4, Q.z + f.z * 2)], [G.lie + 1.4, v(f.x * 18, 16, f.z * 18)], [G.lie + 2.4, v(f.x * 24, -8, f.z * 24)]]); h.cue('spur', this.world(v(Q.x + 2, 0.5, Q.z))); A.from = { ...head }; }
        else { this.hurt(h, G.dmg, 'dashed'); this.dv = v(-14, 0, 0); Q.broke = 0; this.a.fly([[0.5, v(-9, 11, Q.z + f.z * 9)], [1.4, v(f.x * 20, 20, f.z * 20)], [2.6, v(f.x * 24, -8, f.z * 24)]]); }
      }
      if (Q.broke >= 0) Q.broke += DT; if (A.hit && Q.broke >= 0 && A.clang && !A.won) { this.a.limp = 1; const T = A.u - G.hit; this.glow = S((T - 0.25) / 0.25) * (1 - S((T - G.lie + 0.2) / 0.2)); if (T > 0.25 && T < G.lie && struck) { if (near() < G.reach) { this.hook = { s: this.a, j: cord, t: 0 }; won(); } } }
      if (A.won && this.steel.k > 0.05) this.pulled(cord); if (A.u > G.hit + (A.clang ? G.lie + 1.6 : 2)) { this.a.limp = 0; this.over(); this.spur = null; } else if (A.u > G.hit + G.lie) this.a.limp = 0;
    }
  }
  private over() { this.act = null; this.mark = -1; this.lull = this.cut.size >= F.cords.length ? 0.5 : 0.9; this.paws = 0; }
  /** While the blade is in the cord he goes where it goes. */
  /** Flung on to him behind his own blade: a sixth of a second, from wherever he was. */
  private hooked() { const H = this.hook; if (!H) return; H.t += DT; const f = this.ahead, to = add(H.s.at(H.j, 0, back(H.j) * 0.8), v(-f.x * 1.1, -1.1, -f.z * 1.1)), d = add(to, this.d, -1), l = Math.hypot(d.x, d.y, d.z), n = Math.min(l, 32 * DT); if (l > 0.01) this.d = add(this.d, d, n / l); if (H.t > 0.3 || this.ride) this.hook = null; }
  private pulled(c: number) { const u = this.a.upAt(c), q = add(this.a.at(c, 0, back(c) + 0.75), v(0, -1, 0)); void u; const s = mix(this.d, q, 0.35), l = Math.hypot(s.x - this.d.x, s.y - this.d.y, s.z - this.d.z); this.d = l > 32 * DT ? mix(this.d, s, 32 * DT / l) : s; this.steel.p = this.a.at(c, 0, back(c) - 0.3); }
  /** A shield turns the blade, and the arm with it. */
  private turned(h: Host, A: Act) { A.clang = true; h.cue('clang', this.world(add(this.d, v(0, 1, 0)))); this.once(h, 'shield', 'Not the shields. The cord'); this.dv = mix(v(), this.ahead, -9); this.hurt(h, K.rake.clang, 'turned'); }
  /** Shields torn loose come at him like the locusts that had the faces of men, and stings in their tails (Revelation 9:7-10). */
  private burst(h: Host, i: number) { for (let k = 0; k < 2 + Math.min(2, this.cut.size); k++) { const q = this.a.at(i + k - 1, (k % 2 ? 1 : -1) * 1.8, back(i)); this.locusts.push({ id: ++this.made, p: q, v: v((h.rand() - 0.5) * 22, 7 + h.rand() * 6, (h.rand() - 0.5) * 22), t: -0.5 - k * 0.45, gone: 0, big: 0.8 + h.rand() * 0.4 }); } h.cue('locusts', this.world(this.d)); }
  private swarm(h: Host, struck: boolean) {
    const L = K.locust, P = add(this.d, v(0, 1, 0)), f = this.ahead; if (!this.act && this.cut.size && (this.due -= DT) < 0 && this.locusts.length < 3) { this.due = 1.5 + h.rand(); this.locusts.push({ id: ++this.made, p: add(P, v(f.x * 26 + (h.rand() - 0.5) * 24, -16, f.z * 26 + (h.rand() - 0.5) * 24)), v: v(), t: 0, gone: 0, big: 0.8 + h.rand() * 0.4 }); }
    for (const l of this.locusts) {
      l.t += DT; if (l.gone > 0) { l.gone += DT; l.p = add(l.p, l.v, DT); l.v.y += 9 * DT; continue; } const to = add(P, l.p, -1), d = Math.hypot(to.x, to.y, to.z);
      if (l.t < 0) l.v = mix(l.v, v(0, 2, 0), DT * 1.5); else if (d > L.v * L.lock) l.v = mix(l.v, mix(v(), unit(to), L.v), DT * 5); l.p = add(l.p, l.v, DT);
      if (struck && d < L.cut) { l.gone = 0.01; l.v = add(mix(v(), unit(to), -9), v(0, 9, 0)); h.cue('locust-cut', this.world(l.p)); h.addIre(3); continue; } if (d < L.r && l.t > 0) { l.gone = 0.01; l.v = v(-l.v.x, 12, -l.v.z); if (this.safe <= 0) this.hurt(h, L.dmg, 'locust'); if (h.player.state === 'dead') return; } else if (l.t > 4.5) l.gone = 0.01;
    } this.locusts = this.locusts.filter(l => l.gone < 2.5);
  }
  /** The last cord is cut, and the hide lets go. */
  private unhide(h: Host) { this.locusts = []; this.b = new Snake(this.a.head, v(0, -1, 0)); const s = this.a; this.b = Object.assign(new Snake(s.head, v(0, -1, 0)), { face: s.face }); (this.b as unknown as { q: V3[]; o: V3[] }).q = s.p.map(p => ({ ...p })); (this.b as unknown as { o: V3[] }).o = s.up.map(p => ({ ...p })); this.b.vel = { ...s.vel }; this.bare = 0; this.start(h, 'skin'); }

  // --- III. what was in it hunts by ear ----
  private hunted(h: Host, inp: Input) {
    const B = K.blind, struck = this.stroked(h); this.steer(h, inp); this.stroke += DT * 9; const f = this.ahead, r = v(-f.z, 0, f.x), P = add(this.d, v(0, 1, 0)); this.b.swim = 0.7; if (this.pt < 0.1) this.once(h, 'blind', 'It is blind. It hears the blade'); this.bared = Math.max(-1, this.bared - DT); this.quiet += DT; const E = this.ear;
    if (struck) { h.cue('ring', this.world(P)); this.quiet = 0; const near = this.b.near(P);
      if (this.bared > 0 && near.d < B.reach) { this.wounds++; this.bared = -1; const j = clamp(near.i, 5, 14); this.hook = { s: this.b, j, t: 0 }; this.bite(h, this.b, j, 'wound'); this.steel.p = this.b.at(j, 0, back(j) * 0.6); this.doing = 'cut'; this.dt = 0; if (this.wounds >= B.wounds) { this.ear = null; this.start(h, 'pale'); return; } } else if (!E) this.ear = { p: { ...P }, t: 0, e: r, done: false, breath: false }; if (this.ear && this.ear.t === 0) h.cue('heard', this.world(this.b.head)); }
    if (this.pt > 1.2 && !E && !this.ear && this.quiet > B.quiet) { this.quiet = 0; this.ear = { p: { ...P }, t: 0, e: r, done: false, breath: true }; h.cue('heard', this.world(this.b.head)); }
    const Q = this.ear; if (!Q) { this.b.face = mix(this.b.face, unit(add(P, this.b.head, -1)), DT * 4); const a = this.pt * 1.1; this.b.tick(add(add(v(0, -5 + 3 * Math.sin(this.pt * 1.7), 0), f, 13 + 3 * Math.sin(a)), r, 11 * Math.cos(a)), 15); this.paws *= 1 - DT * 3; return; }
    const T = B.tell * (Q.breath ? 1.15 : 1); if (Q.t === 0) { const a = this.b.head, e = unit(add(Q.p, a, -1)); Q.e = e; this.b.fly([[T * 0.55, add(a, e, -2.5)], [T, add(Q.p, e, -6)], [T + 0.16, { ...Q.p }], [T + 0.62, add(add(Q.p, e, 15), v(0, 3, 0))], [T + 1.7, add(add(Q.p, f, 17), v(0, -3, 0))], [T + 2.3, add(v(0, -5, 0), f, 15)]]); }
    Q.t += DT; this.b.face = mix(this.b.face, unit(add(P, this.b.at(9), -1)), DT * 7); this.b.tick(null, 0, this.steel.k > 0.05 ? 0.4 : 1); this.paws = -S(Q.t / T) * (1 - S((Q.t - T) / 0.1)) + S((Q.t - T) / 0.1) * (1 - S((Q.t - T - 0.5) / 0.3));
    if (!Q.done && Q.t >= T + 0.14) { Q.done = true; h.cue('lunge', this.world(Q.p)); if (hdist(Q.p, P) < B.r) this.hurt(h, B.dmg, 'mauled'); else if (!Q.breath) { this.bared = B.bared; h.cue('missed', this.world(Q.p)); this.once(h, 'flank', '{attack} as it goes by'); } }
    this.glow = this.bared > 0 ? 1 : 0; if (Q.t > T + 1.55) this.ear = null;
  }

  // --- IV. the walls move ----
  private closing(h: Host, inp: Input) {
    const struck = this.stroked(h); void struck; this.wake = Math.min(1, this.wake + DT / 3.4); this.b.limp = 1; this.b.swim = 0.25; { const f = this.ahead, a = this.b; a.tick(v(f.x * 24 - f.z * 9, 13 + 2 * Math.sin(this.pt), f.z * 24 + f.x * 9), 5); }
    if (this.pt < 6) { this.steer(h, inp, false); if (this.pt > 5.4 && this.pt < 5.5) this.once(h, 'rings', 'Through, before it shuts'); if (this.pt < DT * 1.5) h.cue('breathe', this.world(this.d)); return; } this.steer(h, inp);
    const R = this.ring, X = this.stab; if (R) {
      const Q = RINGS[R.n % RINGS.length], G = K.ring; R.t += DT; const wide = S((R.t - Q.open) / 0.9) * (1 - S((R.t - Q.shut) / 1.1)); R.r = lerp(G.shut, G.open, wide); const y = this.depth - R.s;
      if (!R.past && y >= 0) { R.past = true; const off = Math.hypot(this.d.x - R.c.x, this.d.z - R.c.z), ok = off < Math.max(R.r - 0.3, 0.9) && R.r > 2; h.cue(ok ? 'through' : 'coil', this.world(this.d)); if (!ok) { R.hit = true; this.safe = 0; this.hurt(h, G.dmg, 'crushed'); this.dv = v((R.c.x - this.d.x) * 2, 0, (R.c.z - this.d.z) * 2); if (h.player.state === 'dead') return; } this.point(h); }
      if (R.past && y > 90 && !this.stab) this.ring = null;
    }
    if (X) {
      const G = K.stab; X.t += DT; if (X.t < G.tell - G.lock) X.at = mix(X.at, add(this.d, v(0, 1, 0)), 1 - Math.exp(-DT * 9)); if (!X.set && X.t >= G.tell) { X.set = true; const hit = dist(X.at, add(this.d, v(0, 1, 0))) < G.r && this.safe <= 0; h.cue('stab', this.world(X.at)); if (hit) { X.hit = true; this.hurt(h, G.dmg, 'stung'); if (h.player.state === 'dead') return; } else { this.pins++; const e = unit(v(X.at.x - X.from.x, 0, X.at.z - X.from.z)); this.nails.push({ s: this.depth, e }); h.cue('pinned', this.world(add(X.at, e, 20)), this.pins); h.addIre(12); this.once(h, 'pins', 'It nails itself'); } }
      if (X.t > G.tell + G.rest) { this.stab = null; if (this.pins >= 3) { this.go(h, 'neck'); h.say('objective', 'Let it come'); return; } this.lull = 0.3; }
    }
    if (!this.stab && (!R || R.past) && (this.lull -= DT) < 0) { this.lull = 9; const n = this.rung++, a = 2.1 * n + 0.6, far = n % 3 === 0 ? 0 : 4.4; this.ring = { n, t: 0, s: this.depth + K.ring.from, c: v(Math.sin(a) * far, 0, Math.cos(a) * far), r: K.ring.shut, past: false, hit: false }; h.cue('ring-tell', this.world(add(this.d, v(0, -30, 0)))); }
  }
  private point(h: Host) { const f = this.ahead, r = v(-f.z, 0, f.x), s = this.pins % 2 ? 1 : -1, from = add(add(this.d, r, s * 34), v(f.x * 12, 8, f.z * 12)); this.stab = { t: 0, from, at: add(this.d, v(0, 1, 0)), hit: false, set: false }; h.cue('stab-tell', this.world(from)); this.once(h, 'stab', '{dodge} The fork, from outside'); }

  // --- V. his own neck ----
  private letting(h: Host, inp: Input) {
    this.stroked(h); this.steer(h, { ...inp, jump: false, dodge: false }, false); this.d.x *= 1 - DT * 0.8; this.d.z *= 1 - DT * 0.8; { const f = this.ahead; this.b.tick(v(f.x * 13 - f.z * 5, 9, f.z * 13 + f.x * 5), 6); } if (this.pt < 3.2) return; const W = K.wait, Q = this.wait ?? (this.wait = { t: 0, feint: false }, h.cue('sting-tell', this.world(this.sting())), this.wait); Q.t += DT;
    if (!Q.feint && Q.t > W.feint) { Q.feint = true; h.cue('feint', this.world(this.sting())); } if (Q.t > W.open && Q.t - DT <= W.open) h.cue('comes', this.world(this.sting())); this.glow = Q.t > W.open && Q.t < W.shut ? 1 : 0;
    if (Q.t > W.open - 0.05) this.once(h, 'now', '{interact} Now'); else this.once(h, 'wait', 'Not yet');
    if (h.pressed('interact')) { if (Q.t > W.open && Q.t < W.shut) { this.wait = null; this.start(h, 'end'); return; } if (Q.t > 0.4) { h.cue('flinch', this.world(this.d)); this.hurt(h, W.flinch, 'flinched'); this.again(h); return; } }
    if (Q.t >= W.shut) { this.safe = 0; this.hurt(h, W.dmg, 'stung'); this.again(h); }
  }
  private again(h: Host) { this.tries++; this.wait = null; if (h.player.state !== 'dead') this.pt = 2; }
  /** Where the great fork is while it waits for him, round Virgil's back. */
  sting(): V3 { const Q = this.wait, f = this.ahead, r = v(-f.z, 0, f.x), W = K.wait, t = Q?.t ?? 0, out = Q ? lerp(17, 11, S(t / 1)) - 4.5 * S((t - W.feint) / 0.14) * (1 - S((t - W.feint - 0.3) / 0.4)) - 9.5 * S((t - W.open) / (W.shut - W.open)) ** 2 : 19; const a = 0.9 + 0.35 * Math.sin(this.pt * 0.8); return add(add(this.d, r, -Math.cos(a) * out), v(f.x * Math.sin(a) * out, 1.2 + out * 0.32, f.z * Math.sin(a) * out)); }

  // --- what is staged ----
  private start(h: Host, id: RideId) { this.ride = { id, step: 0, t: 0, go: true, wait: 0, n: 0, from: { ...this.d }, cost: 0 }; this.doing = 'none'; this.act = null; this.steel.k = 0; h.flag(`${this.spec.id}.${id}`); h.cue(`${id}-${RIDES[id][0].cue}`, this.world(this.d)); this.renew(h); }
  private riding(h: Host) {
    const R = this.ride!, L = RIDES[R.id], B = L[R.step];
    if (!R.go) { R.wait += DT; if (R.wait > 0.15 && B.hint) this.once(h, `${R.id}${R.step}`, B.hint);
      if (h.pressed(B.ask!)) { R.n++; h.cue(`${R.id}-${B.cue}`, this.world(this.d), R.n); if (R.n >= (B.n ?? 1)) { R.go = true; R.t = 0; } } else if (B.fuse && R.wait > B.fuse) { R.wait = -0.5; h.cue('scraped', this.world(this.d)); h.hurt(B.dmg ?? 15, null); if (h.player.state === 'dead') return; } if (R.id === 'skin') h.wear(K.dark.wear * DT); if (h.player.state === 'dead') return; }
    else { R.t += DT; if (R.t >= B.dur) { R.step++; R.t = R.wait = R.n = 0; if (R.step >= L.length) { this.ended(h, R.id); return; } R.go = !L[R.step].ask; if (R.go) h.cue(`${R.id}-${L[R.step].cue}`, this.world(this.d)); } }
    this.staged(h);
  }
  private staged(h: Host) {
    const R = this.ride!, B = RIDES[R.id][R.step], t = R.go ? R.t : 0, u = clamp(t / B.dur, 0, 1), f = this.ahead, r = v(-f.z, 0, f.x), begun = R.go && (R.step ? t === 0 : t <= DT * 1.01), sit = (s: Snake, j: number, up = 0) => { this.d = add(s.at(j, 0, back(j)), v(0, up - 0.35, 0)); const w = s.way(j); this.yaw = Math.atan2(w.x, w.z); };
    if (R.id === 'seat') {
      const s = this.a; s.reach *= 1 - DT; this.gaze.x *= 1 - DT * 2; if (B.cue === 'up') { s.tick(v(0, 3, 40.5), 0.4); const q = add(s.at(F.seat, 0, back(F.seat)), v(0, -0.35, 0)), k = S(u * 1.15); this.d = add(mix(R.from, q, k), v(0, Math.sin(k * Math.PI) * 1.5, 0)); const w = s.way(F.seat); this.yaw = Math.atan2(w.x, w.z); return; }
      if (B.cue === 'back') { if (begun) s.fly([[2.1, v(0, 3.6, 19)], [3.1, v(5, 3, 14)], [4.2, v(15, 1.5, 6)]]); s.swim += (0.7 - s.swim) * DT; this.v += clamp(2 - this.v, -DT, DT); this.stroke += DT * 2.6; s.tick(null, 0); sit(s, F.seat); this.circled = Math.atan2(15, 6); return; }
      if (B.cue === 'circle') { this.v += clamp(8 - this.v, -3 * DT, 3 * DT); s.face = v(-Math.sin(this.circled) * 0.35, 1, -Math.cos(this.circled) * 0.35); this.drift(1.1); sit(s, F.seat); return; }
      if (B.cue === 'smile') { this.drift(0.8); this.gaze.x = S(u * 1.6); this.smile = S(u * 2 - 0.8); sit(s, F.seat); return; }
      { const a = Math.PI * S(u * 1.25), w = s.way(F.seat), rr = across(cross(v(0, 1, 0), w), w); s.face = add(mix(v(), v(0, 1, 0), Math.cos(a)), rr, Math.sin(a)); this.gaze.x *= 1 - DT * 3; this.drift(0.8); const on = add(s.at(F.seat, 0, back(F.seat)), v(0, -0.35, 0)), un = this.underHold(F.seat); this.d = mix(on, un, S((u - 0.3) / 0.45)); this.yaw = Math.atan2(w.x, w.z); return; }
    }
    if (R.id === 'skin') { this.v += clamp(24 - this.v, -9 * DT, 9 * DT); this.d.x *= 1 - DT; this.d.z *= 1 - DT; this.d.y *= 1 - 3 * DT; const s = this.b; this.b.swim = 0.6; if (begun && B.cue === 'off') s.fly([[0.7, add(s.head, v(f.x * 10, -12, f.z * 10))], [1.6, v(f.x * 20, -30, f.z * 20)]]); if (s.flying) s.tick(null, 0); else s.tick(v(f.x * 22, -18, f.z * 22), 14); return; }
    if (R.id === 'pale') { this.v += clamp(27 - this.v, -9 * DT, 9 * DT); this.onPale(B.cue, t, u, begun, sit); return; }
    if (R.step < 5) this.floor = Math.max(60, this.floor - this.v * DT); /* From there on he is borne down to it. */ this.last(h, B.cue, t, u, f, r, begun);
  }
  /** Dante on the back of the blind one: joint 7, behind the skull. It drives on through whatever is there. */
  private onPale(cue: string, t: number, u: number, begun: boolean, sit: (s: Snake, j: number, up?: number) => void) {
    const s = this.b, R = this.ride!, f = this.ahead; s.swim = 0.5; this.stroke += DT * 8; this.steel.k = 0; const a = this.pt * 1.35, wall = cue === 'wall' || cue === 'neck' && R.wait < 0.4;
    const goal = cue === 'blood' ? v(lerp(4, F.river.x + 10, u), 2, lerp(-4, F.river.z, u)) : wall ? v(-30, 2 + 3 * Math.sin(a), -20) : cue === 'slit' || cue === 'off' ? v(f.x * 14, 3, f.z * 14) : v(Math.sin(a) * 13, 1.5 * Math.sin(a * 1.6), Math.cos(a) * 13 - 4);
    s.face = mix(s.face, wall ? v(0.7, 0.8, 0.2) : cue === 'arch' && R.go ? v(0.8, 0.5, 0) : v(0.25 * Math.sin(a * 1.3), 1, 0), DT * 5); s.limp = cue === 'off' ? 1 : 0; /* It cannot turn on the spot: it bears round to where it is going. */ const ahead = unit(add(s.head, s.p[4], -1)), way = unit(add(goal, s.head, -1)), c = dot(way, ahead), bear = c > 0.55 ? goal : add(s.head, unit(add(across(way, ahead, v(0, 1, 0)), ahead, 1.1)), 16); if (s.flying) { s.stop(); const l = Math.hypot(s.vel.x, s.vel.y, s.vel.z); if (l > 26) s.vel = mix(v(), s.vel, 26 / l); } s.tick(bear, cue === 'slit' ? 6 : 15); const j = cue === 'slit' ? lerp(7, 20, S(u * 1.05)) : cue === 'off' ? 20 : 7; const was = { ...this.d }; sit(s, j); if (cue === 'on') this.d = mix(R.from, this.d, S(u * 1.6)); void begun;
    if (cue === 'slit') { this.steel.k = 1; this.steel.p = s.at(j - 0.8, 0, back(j - 0.8) - 0.4); } else if (cue === 'neck') { const q = R.n > 0 && !R.go || R.go ? 1 : 0; this.steel.k = q; this.steel.p = s.at(6.2, 0, back(6.2) - 0.3); } else if (cue === 'off') { if (begun) R.from = was; this.d = add(mix(R.from, v(), S(u)), v(0, 1.6 * Math.sin(u * Math.PI), 0)); }
  }
  /** The end, in one breath. Where the great fork is, and what it goes through, is for the picture to read off `ride`. */
  private last(h: Host, cue: string, t: number, u: number, f: V3, r: V3, begun: boolean) {
    const R = this.ride!, on = add(v(), f, 1); void on; void h; const e = r;
    if (cue === 'turn' || cue === 'throat' || cue === 'three') {
      this.v += clamp(22 - this.v, -6 * DT, 6 * DT); this.d = mix(this.d, v(0, 0, 0), DT * 2); this.b.limp = 1; this.b.swim = 0.2;
      if (cue === 'turn') { const a = Math.PI * S(u), w = add(mix(v(), r, -Math.cos(a) * 0.62), f, Math.sin(a) * 0.62); this.virgil = add(this.d, v(w.x, 0.05, w.z)); this.yaw = Math.atan2(-w.x, -w.z); }
      else { const w = mix(v(), e, 0.62 + 2.2 * S(cue === 'three' ? u : 0)); this.virgil = mix(this.virgil, add(this.d, v(w.x, 0.1, w.z)), DT * 6); this.yaw = Math.atan2(-e.x, -e.z); }
      this.b.tick(add(v(e.x * 24, 1, e.z * 24), f, 5), 9); return;
    }
    if (cue === 'groan') { this.v += clamp(12 - this.v, -7 * DT, 7 * DT); this.b.tick(add(v(e.x * 24, 0, e.z * 24), f, 5), 4); return; }
    // He is again the size he was, and comes under them.
    const s = this.a; if (cue === 'fold') { this.wake = 1 - S(u); if (begun) { const q = add(v(e.x * 24, -5, e.z * 24), f, 8); s.lay(q, add(e, f, 0.4)); s.face = v(0, 1, 0); s.limp = 0; this.gaze = v(0, -0.6, 0); this.smile = 0; s.fly([[1.4, v(e.x * 10, -4.5, e.z * 10)], [3, add(v(0, -back(F.seat) - 1.2, 0), e, -F.seat)]]); this.circled = 0; } s.swim = 0.3; this.bare = -1; s.tick(null, 0); this.v += clamp(14 - this.v, -6 * DT, 6 * DT); this.stroke += DT * 2; const q = add(s.at(F.seat, 0, back(F.seat)), v(0, -0.35, 0)); this.d = mix(this.d, q, S((u - 0.45) / 0.5) ** 2); if (u > 0.6) { const w = s.way(F.seat); this.yaw = Math.atan2(w.x, w.z); } this.virgil = mix(this.virgil, s.at(F.virgil, 0, back(F.virgil)), S((u - 0.4) / 0.5) ** 2); if (u > 0.97) { this.circled = Math.atan2(s.head.x, s.head.z); } return; }
    const seated = () => { const q = add(s.at(F.seat, 0, back(F.seat)), v(0, -0.35, 0)), w = s.way(F.seat); this.d = q; this.yaw = Math.atan2(w.x, w.z); this.virgil = s.at(F.virgil, 0, back(F.virgil)); };
    s.sting = add(s.at(F.seat + 1.5, 1.1, back(F.seat) + 0.2), v()); s.reach = Math.min(1, s.reach + DT * 0.8);
    if (cue === 'bear') { if (begun) this.high = this.floor; this.gaze.y = -0.6; this.floor = this.high * (1 - u) ** 1.5 + 3 * u; this.v = this.high * 1.5 / 6.5 * Math.sqrt(1 - u); this.circled += DT * 0.62; const a = this.circled, k = lerp(17, 12, u); s.swim = 0.5; this.stroke += DT * 3; s.face = v(-Math.sin(a) * 0.4, 1, -Math.cos(a) * 0.4); s.tick(v(Math.sin(a) * k, -1, Math.cos(a) * k), 10.5); seated(); return; }
    if (cue === 'set') { const y0 = -3; this.floor += (0 - this.floor) * (1 - Math.exp(-DT * 2.6)); this.v = Math.max(0, this.v - 6 * DT); s.tick(v(s.head.x + s.way(0).x * -3, y0 + 5.6, s.head.z + s.way(0).z * -3), 3.2 * (1 - u)); if (u < 0.55) seated(); else { const g = v(7.5, -this.floor, 9), k = S((u - 0.55) / 0.42); this.d = add(mix(R.from, g, k), v(0, Math.sin(k * Math.PI) * 1.1, 0)); this.virgil = mix(this.virgil, v(9.6, -this.floor, 10.4), DT * 6); this.yaw += (Math.atan2(this.d.x - s.p[8].x, this.d.z - s.p[8].z) - this.yaw) * DT * 3; } if (u < 0.55) R.from = { ...this.d }; s.reach = 0; return; }
    this.v = 0; this.floor *= 1 - DT * 6; if (cue === 'away') { if (begun) { const w = s.way(0), a = s.head; s.fly([[0.5, add(a, w, 2.2)], [0.78, add(add(a, w, -30), v(0, 9, 0))], [1.3, add(add(a, w, -120), v(0, 120, 0))], [1.9, v(-40, 420, -120)]]); s.swim = 0; h.cue('arrow', this.world(a)); } s.tick(null, 0); } else if (s.flying) s.tick(null, 0);
    const g = v(7.5, 0, 9); this.d = mix(this.d, g, DT * 8); this.virgil = mix(this.virgil, v(9.6, 0, 10.4), DT * 4); const w = Math.atan2(this.d.x - 0, this.d.z + 40); this.yaw += Math.atan2(Math.sin(w - this.yaw), Math.cos(w - this.yaw)) * DT * 3;
  }
  private ended(h: Host, id: RideId) {
    this.ride = null; if (id === 'seat') { this.go(h, 'hang'); this.hang = null; h.say('objective', 'Hold on'); return; }
    if (id === 'skin') { this.d = v(0, 0, 0); this.go(h, 'blind'); this.ear = null; this.quiet = 0; this.bared = -1; h.say('objective', 'Strike, and be somewhere else'); return; }
    if (id === 'pale') { this.d.y = 0; this.go(h, 'walls'); this.lull = 0; h.say('objective', 'Down'); return; }
    this.phase = 'won'; this.floor = 0; this.d = v(7.5, 0, 9); this.renew(h); h.release(); h.place(this.world(v(7.5, 0.02, 9)), this.yaw + this.spec.yaw); this.win(); this.t = 0;
  }

  // --- death, and what is remembered ----
  reset(h: Host) {
    this.ride = null; this.hang = null; this.act = null; this.locusts = []; this.spur = null; this.ear = null; this.hook = null; this.ring = null; this.stab = null; this.wait = null; this.doing = 'none'; this.steel.k = 0; this.glow = 0; this.mark = -1; this.op.drop(); this.lull = 2; this.pt = 0; this.safe = 1.2; this.bared = -1; this.quiet = 0; this.paws = 0; this.gaze = v();
    if (this.phase === 'hang') { this.d = v(0, 0, 0); this.v = 9; this.a = new Snake(v(0, 2.5, 17), v(-1, 0, -0.3)); this.a.face = v(0, -1, 0); for (let i = 0; i < 60; i++) this.drift(1); this.stand = 0; this.plate = v(); this.renew(h); return; }
    if (this.phase === 'sleep' || this.phase === 'lie') { this.phase = 'lie'; this.pt = 0; this.depth = this.v = 0; this.floor = 1500; this.a = new Snake(v(0, 3, 40.5), v(0, -0.12, -1)); this.a.swim = 0.15; this.renew(h); return; }
    const f = this.ahead; this.d = v(0, 0, 0); this.dv = v(); this.stand = 0; this.v = 22; if (this.phase === 'fall') { this.cut.clear(); this.n = 0; this.bare = -1; this.a = new Snake(v(f.x * 20, -12, f.z * 20), v(-f.z, -0.4, f.x)); }
    if (this.phase !== 'fall') { for (const c of F.cords) this.cut.add(c); this.bare = 30; this.b = new Snake(v(f.x * 20, -6, f.z * 20), v(-f.z, -0.3, f.x)); } if (this.phase === 'blind') this.wounds = 0; if (this.phase === 'walls') { this.pins = this.rung = 0; this.nails = []; this.pt = 4.2; this.wake = 1; this.lull = 0; } if (this.phase === 'neck') { this.wake = 1; this.pt = 1.6; } this.plate = v(); this.renew(h);
  }
  override keep(): object | null { const p = this.phase; return this.won ? { won: true } : p === 'sleep' || p === 'lie' ? {} : { phase: p }; }
  override restore(h: Host, was: Record<string, unknown>) { super.restore(h, was); if (this.won) { this.phase = 'won'; this.floor = 0; this.renew(h); return; } const p = was.phase as Phase; if (!['hang', 'fall', 'blind', 'walls', 'neck'].includes(p)) return; this.phase = p; this.to(p); for (const x of ['lie', 'hang', 'fall', 'blind', 'walls', 'neck']) { h.flag(`${this.spec.id}.${x}`); if (x === p) break; } this.floor = lerp(1500, 330, this.far ** 0.7); this.reset(h); /* Something under his feet where the save has him, for the tick before the fall takes him again. */ this.plate = this.mine(h.player.p); this.renew(h); }

  // --- the bot ----
  override advise(h: Host, skill: number, n: number): Input | null {
    const inp: Input = { ...NO_INPUT }, late = (1 - skill) * 0.3, tap = n % 4 < 2, P = this.d; if (this.won) return null;
    /* A place across the shaft, as the stick has it. */ const to = (q: V3, near = 0.3) => { const x = q.x - P.x, z = q.z - P.z, l = Math.hypot(x, z); if (l < near) return; const k = Math.min(1, l) / l, w = add(this.world(v(x * k, 0, z * k)), this.world(v()), -1); inp.mx = w.x; inp.mz = w.z; }, wrong = (k: number) => skill < 0.8 && (Math.sin(this.asked * 2.7 + this.n * 7.3 + k * 3.1 + h.player.hp) + 1) / 2 > 0.35 + skill * 0.7;
    const R = this.ride; if (R) { const B = RIDES[R.id][R.step]; if (!R.go && R.wait > 0.35 + late) inp[B.ask!] = tap; return inp; }
    if (this.phase === 'sleep') return inp; if (this.phase === 'lie') { const p = this.mine(h.player.p); this.d = p; to(v(F.mount.x, 0, F.mount.z), 0.6); inp.interact = this.laid && hdist(p, F.mount) < 3 && tap; inp.sprint = hdist(p, F.mount) > 6; return inp; }
    const H = this.hang; if (H) { if (H.noose > 0) { inp.attack = tap; return inp; } if (H.t > K.hang.see + 0.25 + late * 2 && H.move >= 1) { const o = this.holds().find(o => o.lie === wrong(this.asked))!; const c = this.a.at(H.joint - 1.1, 0, back(H.joint)), w = unit(add(o.p, c, -1)), q = add(this.world(w), this.world(v()), -1); inp.mx = q.x; inp.mz = q.z; inp.interact = tap; } return inp; }
    const f = this.ahead, r = v(-f.z, 0, f.x), side = n % 240 < 120 ? 1 : -1;
    if (this.phase === 'fall') {
      const A = this.act, near = this.locusts.find(l => !l.gone && l.t > 0 && dist(l.p, add(P, v(0, 1, 0))) < 3.1 - late * 2), on = (t: number, len = 0.1) => A!.u > t && A!.u < t + len;
      if (A?.kind === 'rake') { const T = K.rake; inp.dodge = on(T.paw - 0.34 + late, 0.05); if (inp.dodge) { inp.mx = r.x * side * 0.3; inp.mz = r.z * side * 0.3; } else if (!A.won && A.u > T.cord - 0.05 + late * 0.8 && A.u < T.cord + T.late && !wrong(1)) inp.attack = tap; else if (skill < 0.8 && wrong(2) && on(T.paw - 0.1)) inp.attack = true; return inp; }
      if (A?.kind === 'gale') { const G = K.gale; inp.jump = A.u > 0.9 + late * 3 && A.u < G.blow + 0.1 && !wrong(3); if (A.over >= 0 && !A.won && A.over > G.from + 0.2 + late) inp.attack = tap; return inp; }
      if (A?.kind === 'spur') { const G = K.spur; if (A.u < G.hit - 0.4) { to(v(1, 0, P.z), 1.2); } if (on(G.hit - 0.42 + late, 0.05) && !wrong(4)) { inp.dodge = true; const q = add(this.world(v(0, 0, 1)), this.world(v()), -1); inp.mx = q.x; inp.mz = q.z; } else if (A.hit && A.clang && !A.won && A.u > G.hit + 0.4 + late) { to(this.a.at(this.mark, 0, 0)); inp.attack = tap; } return inp; }
      if (near && !wrong(5)) inp.attack = tap; else to(v(0, 0, 0), 2); return inp;
    }
    if (this.phase === 'blind') { const Q = this.ear; if (!Q) { to(v(0, 0, 0), 3); inp.attack = this.pt > 1.6 && this.quiet > 0.5 + late * 2 && tap; return inp; } if (!Q.done) { if (Q.t > 0.1 + late * (wrong(6) ? 3.4 : 1.4)) { const o = hdist(P, Q.p) > 0.3 ? unit(v(P.x - Q.p.x, 0, P.z - Q.p.z)) : v(r.x * side, 0, r.z * side), out = Math.hypot(P.x + o.x * 5, P.z + o.z * 5) > F.room ? v(-P.x, 0, -P.z) : o; to(add(P, unit(out), 4)); inp.dodge = tap && Q.t < 0.5; } return inp; } if (this.bared > 0 && this.bared < K.blind.bared - 0.12 - late) inp.attack = tap; return inp; }
    if (this.phase === 'walls') {
      const X = this.stab; if (X && !X.set) { if (X.t > K.stab.tell - K.stab.lock - 0.02 + late * (wrong(7) ? 1.5 : 0.7)) { const e = unit(v(X.at.x - X.from.x, 0, X.at.z - X.from.z)), s = P.x * -e.z + P.z * e.x > 0 ? -1 : 1; to(add(P, v(-e.z * s, 0, e.x * s), 5)); inp.dodge = tap; } return inp; }
      const G = this.ring; if (G && !G.past) { to(v(G.c.x, 0, G.c.z), 0.4); const Q = RINGS[G.n % 3], left = G.s - this.depth, at = (sp: number) => G.t + left / sp; if (G.t > 0.4 + late) { if (at(F.fall.own) < Q.open + 0.9) inp.jump = true; else if (at(F.fall.own) > Q.shut - 0.1) inp.dodge = this.dashed < 0.2 || this.mode === 'dive' || tap; if (Q.open < 0 && !inp.jump) inp.dodge = true; } } return inp;
    }
    const W = this.wait; if (W && W.t > K.wait.open + 0.12 + late) inp.interact = tap; else if (W && skill < 0.8 && wrong(8) && W.t > K.wait.feint + 0.1 && W.t < K.wait.feint + 0.2 && this.tries < 1) inp.interact = tap; return inp;
  }
  override hash() { return [this.pt, this.depth, this.d.x, this.d.y, this.d.z, this.cut.size, this.wounds, this.pins, this.ride?.step ?? -1, ...this.a.hash(), ...this.b.hash()]; }
}
