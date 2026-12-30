import type { Sim } from '../../sim/sim.ts';
import type { V3, Wind } from '../../sim/types.ts';
import type { LoopName, Space } from './bank.ts';
import { db, hash, seeded } from './dsp.ts';
import { bearing, falloff, type Mixer, type PlayOpt } from './mixer.ts';

/** A continuous layer: noise through a filter that wanders. `sway` = [dB of drift, seconds between turns, octaves of pitch drift]. */
interface Layer { loop: LoopName; kind?: BiquadFilterType; f?: number; q?: number; db: number; sway?: [number, number, number]; rate?: number }
/** Something that happens now and then, somewhere out there. */
interface Now { name: string; every: [number, number]; db: number; far: [number, number]; rate?: [number, number]; wet?: number; dull?: number }
interface Bed { room: Space; layers: Layer[]; now: Now[] }
const howl = (f: number, d: number): Layer => ({ loop: 'pink', kind: 'bandpass', f, q: 9, db: d, sway: [9, 3.5, 0.7] });
const low = (f: number, d: number): Layer => ({ loop: 'brown', kind: 'lowpass', f, q: 0.5, db: d, sway: [3, 6, 0.3] });

export const BEDS: Record<string, Bed> = {
  gym: { room: { t60: 2.2, pre: 0.02, damp: 0.4, wet: 0.2, early: 0.5 }, layers: [low(180, -20), howl(420, -20)], now: [{ name: 'drip', every: [3, 8], db: -6, far: [8, 18] }] },
  wood: { room: { t60: 0.9, pre: 0.012, damp: 0.45, wet: 0.1, early: 0.35 }, layers: [low(150, -20), { loop: 'pink', kind: 'bandpass', f: 520, q: 0.7, db: -21, sway: [7, 4, 0.5] }, { loop: 'white', kind: 'highpass', f: 4200, q: 0.4, db: -28, sway: [9, 3, 0.3] }],
    now: [{ name: 'timber', every: [5, 13], db: -4, far: [6, 20], rate: [0.7, 1.1] }, { name: 'growl', every: [22, 45], db: -5, far: [25, 40], wet: 2 }, { name: 'sigh', every: [18, 36], db: -8, far: [14, 26], rate: [0.6, 0.8] }] },
  /** "Sighs, complaints, and ululations loud" (3.22). */
  gate: { room: { t60: 4.6, pre: 0.045, damp: 0.35, wet: 0.34, early: 0.6 }, layers: [low(170, -17), howl(360, -17), howl(610, -22), { loop: 'boil', kind: 'lowpass', f: 700, db: -24, sway: [4, 5, 0.2] }],
    now: [{ name: 'wail', every: [2.5, 6], db: -2, far: [16, 34], wet: 1.6 }, { name: 'moan', every: [3, 8], db: -1, far: [12, 28], wet: 1.4 }, { name: 'drip', every: [2, 6], db: -4, far: [6, 16] }] },
  /** No lament but sighs, "that tremulous made the everlasting air" (4.26-27). */
  limbo: { room: { t60: 3.1, pre: 0.03, damp: 0.45, wet: 0.3, early: 0.3 }, layers: [{ loop: 'pink', kind: 'bandpass', f: 700, q: 0.8, db: -28, sway: [6, 5, 0.4] }, low(140, -25)], now: [{ name: 'sigh', every: [3, 8], db: 0, far: [8, 22], rate: [0.8, 1.15], wet: 1.6 }] },
  lust: { room: { t60: 2.6, pre: 0.03, damp: 0.4, wet: 0.24, early: 0.4 }, layers: [low(210, -11), howl(430, -12), howl(760, -16), { loop: 'pink', kind: 'bandpass', f: 950, q: 0.6, db: -17, sway: [8, 2, 0.6] }],
    now: [{ name: 'wail', every: [3, 8], db: 1, far: [14, 30], rate: [0.9, 1.3], wet: 1.5 }, { name: 'thunder', every: [11, 26], db: -1, far: [18, 40] }, { name: 'sigh', every: [6, 14], db: 0, far: [7, 16], rate: [1, 1.3] }] },
  gluttony: { room: { t60: 1.3, pre: 0.02, damp: 0.3, wet: 0.13, early: 0.35 }, layers: [{ loop: 'rain', kind: 'lowpass', f: 9000, db: -11, sway: [3, 5, 0.2] }, low(200, -18), { loop: 'white', kind: 'bandpass', f: 1500, q: 0.5, db: -26, sway: [5, 4, 0.4] }],
    now: [{ name: 'bubble', every: [1.2, 4], db: -1, far: [4, 14] }, { name: 'bay', every: [12, 28], db: 2, far: [24, 42], rate: [0.6, 0.85], wet: 2 }, { name: 'moan', every: [9, 20], db: -5, far: [10, 22], rate: [0.7, 0.9], dull: 700 }] },
  avarice: { room: { t60: 3.8, pre: 0.04, damp: 0.32, wet: 0.28, early: 0.7 }, layers: [low(110, -12), { loop: 'brown', kind: 'bandpass', f: 320, q: 0.8, db: -18, sway: [7, 2.5, 0.4] }],
    now: [{ name: 'boulder', every: [1.8, 5], db: 1, far: [10, 28], rate: [0.65, 1.05] }, { name: 'collide', every: [6, 14], db: 0, far: [18, 36], rate: [0.7, 1] }, { name: 'moan', every: [5, 12], db: -4, far: [12, 28], rate: [0.8, 1.1] }] },
  styx: { room: { t60: 2.3, pre: 0.03, damp: 0.3, wet: 0.2, early: 0.35 }, layers: [{ loop: 'boil', kind: 'lowpass', f: 900, db: -16, sway: [5, 4, 0.3] }, low(150, -17), howl(300, -22)],
    now: [{ name: 'bubble', every: [0.8, 3], db: 0, far: [3, 13] }, { name: 'moan', every: [8, 18], db: -3, far: [6, 16], rate: [0.6, 0.8], dull: 380 }, { name: 'bellfar', every: [28, 55], db: 0, far: [30, 45], wet: 2 }] },
  heresy: { room: { t60: 2.9, pre: 0.03, damp: 0.4, wet: 0.24, early: 0.6 }, layers: [{ loop: 'crackle', kind: 'highpass', f: 60, db: -11, sway: [4, 3, 0] }, { loop: 'brown', kind: 'bandpass', f: 190, q: 0.7, db: -10, sway: [6, 1.4, 0.5] }],
    now: [{ name: 'lid', every: [8, 18], db: 0, far: [10, 26], rate: [0.8, 1.05] }, { name: 'moan', every: [5, 12], db: -2, far: [6, 18], dull: 520 }] },
  violence: { room: { t60: 1.5, pre: 0.02, damp: 0.35, wet: 0.13, early: 0.3 }, layers: [{ loop: 'boil', kind: 'lowpass', f: 1300, db: -15, sway: [4, 3, 0.2] }, { loop: 'crackle', kind: 'highpass', f: 900, db: -21 }, low(160, -16), { loop: 'pink', kind: 'bandpass', f: 600, q: 0.6, db: -25, sway: [6, 4, 0.5] }],
    now: [{ name: 'sizzle', every: [1.5, 5], db: 0, far: [4, 15] }, { name: 'timber', every: [7, 16], db: -4, far: [7, 18], rate: [0.6, 0.9] }, { name: 'moan', every: [10, 22], db: -4, far: [14, 28], rate: [0.7, 1] }] },
  malebolge: { room: { t60: 4.4, pre: 0.05, damp: 0.38, wet: 0.32, early: 0.8 }, layers: [low(130, -16), howl(270, -19), { loop: 'boil', kind: 'lowpass', f: 420, db: -23, sway: [5, 5, 0.3] }],
    now: [{ name: 'moan', every: [4, 9], db: -1, far: [16, 32], wet: 1.7 }, { name: 'drip', every: [2, 6], db: -3, far: [6, 18] }, { name: 'growl', every: [14, 30], db: -2, far: [20, 34], rate: [1.1, 1.5] }, { name: 'boulder', every: [18, 40], db: -4, far: [25, 40], rate: [0.6, 0.8] }] },
  cocytus: { room: { t60: 5.2, pre: 0.05, damp: 0.6, wet: 0.36, early: 0.6 }, layers: [howl(980, -26), low(100, -22), { loop: 'white', kind: 'highpass', f: 5200, q: 0.4, db: -37, sway: [7, 4, 0.2] }],
    now: [{ name: 'crack', every: [4, 13], db: 0, far: [10, 34], rate: [0.6, 1.1], wet: 1.7 }, { name: 'creak', every: [6, 15], db: -2, far: [6, 20], rate: [0.5, 0.9], wet: 1.4 }, { name: 'teeth', every: [7, 18], db: 0, far: [4, 10] }] },
  /** The great fall between two circles: wind, and the red water going down beside you (17.118-119). */
  'arena-geryon': { room: { t60: 5.4, pre: 0.06, damp: 0.4, wet: 0.3, early: 0.4 }, layers: [low(150, -11), howl(330, -12), howl(720, -18), { loop: 'white', kind: 'bandpass', f: 1300, q: 0.5, db: -20, sway: [4, 1.5, 0.4] }, { loop: 'boil', kind: 'lowpass', f: 700, db: -20, sway: [4, 3, 0.3] }],
    now: [{ name: 'gust', every: [2.5, 6], db: -3, far: [4, 14], rate: [0.6, 1.1] }, { name: 'boulder', every: [5, 12], db: -3, far: [16, 34], rate: [0.6, 0.9], wet: 2 }, { name: 'moan', every: [7, 15], db: -4, far: [24, 44], rate: [0.6, 0.85], wet: 2.4 }] },
  /** Almost nothing. What there is, is him. */
  dis: { room: { t60: 6.5, pre: 0.07, damp: 0.25, wet: 0.3, early: 0.25 }, layers: [low(62, -32)], now: [{ name: 'wing', every: [7, 8], db: 0, far: [4, 5] }] },
};

/** Clips this place will want soon. */
BEDS.lake = BEDS.cocytus!;
export const bedNames = (id: string) => (BEDS[id] ?? BEDS.gym).now.map(n => n.name);
const FIRE = /fire|flame|torch|brazier|pyre|ember|burn|candle|lamp/, WATER = /waterfall|cascade|spring|fountain|river|stream/;
interface Source { key: object; p: V3; loop: LoopName; db: number; ref: number; reach: number; rate: number; cut: number }
interface Emitter { key: object; g: GainNode; pan: StereoPannerNode; f: BiquadFilterNode; src: AudioBufferSourceNode; kill: () => void }
interface Voice { l: Layer; g: GainNode; f: BiquadFilterNode; src: AudioBufferSourceNode; next: number }

/** The sound of a place: its wandering layers, its chance events, the wind the sim is blowing, and the fires near you. */
export class Beds {
  private m: Mixer; private bed: Bed = BEDS.gym; private group: GainNode | null = null; private voices: Voice[] = []; private due: number[] = []; private rnd = seeded(5); private t = 0; private think = 0;
  private gustG: GainNode; private gustF: BiquadFilterNode; private keenG: GainNode; private keenF: BiquadFilterNode; private windPan: StereoPannerNode; private rushG: GainNode; private rushF: BiquadFilterNode; private wrathG: GainNode;
  private dead = new WeakSet<AudioNode>(); private running = new WeakSet<AudioNode>(); private emit: Emitter[] = []; private props: Source[] = []; private coldG: GainNode; private mireG: GainNode; private mireF: BiquadFilterNode; gust = 0;
  constructor(m: Mixer) {
    this.m = m; const c = m.ctx, amb = m.bus.amb; this.windPan = c.createStereoPanner(); this.windPan.connect(amb);
    const chain = (loop: LoopName, kind: BiquadFilterType, q: number, out: AudioNode): [GainNode, BiquadFilterNode] => { const s = this.source(loop), f = c.createBiquadFilter(), g = c.createGain(); f.type = kind; f.Q.value = q; f.frequency.value = 400; g.gain.value = 0; s.connect(f).connect(g).connect(out); return [g, f]; };
    [this.gustG, this.gustF] = chain('pink', 'bandpass', 0.7, this.windPan); [this.keenG, this.keenF] = chain('pink', 'bandpass', 11, this.windPan); [this.rushG, this.rushF] = chain('pink', 'bandpass', 0.6, m.bus.sfx);
    let cf: BiquadFilterNode; [this.coldG, cf] = chain('white', 'bandpass', 3, m.bus.sfx); cf.frequency.value = 6200; [this.mireG, this.mireF] = chain('boil', 'lowpass', 0.7, m.bus.sfx);
    // Wrath: blood in the ears, beating.
    let wf: BiquadFilterNode; [this.wrathG, wf] = chain('brown', 'lowpass', 1.2, m.bus.sfx); wf.frequency.value = 210; const o = c.createOscillator(), od = c.createGain(); o.frequency.value = 5.2; od.gain.value = 110; o.connect(od).connect(wf.frequency); o.start();
  }
  /** Starts as soon as its body has been drawn, from a random point, so twins never line up. */
  private source(loop: LoopName) { const s = this.m.ctx.createBufferSource(), at = this.rnd(); s.loop = true; this.m.bank.later('loop:' + loop, b => { if (this.dead.has(s)) return; s.buffer = b; s.start(this.m.ctx.currentTime, at * b.duration); this.running.add(s); }); return s; }
  private halt(s: AudioBufferSourceNode, at = 0) { this.dead.add(s); if (this.running.has(s)) s.stop(at); }
  set(id: string) {
    const c = this.m.ctx, t = c.currentTime, old = this.group, gone = this.voices; if (old) { old.gain.cancelScheduledValues(t); old.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => { for (const v of gone) { this.halt(v.src); v.src.disconnect(); v.f.disconnect(); v.g.disconnect(); } old.disconnect(); }, 4000); }
    this.bed = BEDS[id] ?? BEDS.gym; this.rnd = seeded(hash(id)); this.m.room(this.bed.room, hash(id)); const g = this.group = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 2.5); g.connect(this.m.bus.amb);
    this.voices = this.bed.layers.map(l => { const src = this.source(l.loop), f = c.createBiquadFilter(), v = c.createGain(); src.playbackRate.value = l.rate ?? 1; f.type = l.kind ?? 'lowpass'; f.frequency.value = l.f ?? 20000; f.Q.value = l.q ?? 0.7; v.gain.value = db(l.db); src.connect(f).connect(v).connect(g); return { l, g: v, f, src, next: 0 }; });
    this.due = this.bed.now.map(n => this.t + 2 + this.rnd() * n.every[1] * 0.6); for (const e of this.emit) e.kill(); this.emit = []; this.props = [];
  }
  private r(a: [number, number]) { return a[0] + (a[1] - a[0]) * this.rnd(); }
  /** 0..1.3. Rises a little before the sim's gust does, so a listening player can time a leap. */
  private windNow(s: Sim, w: Wind) { const P = s.player.p, z = w.zone, out = Math.max(Math.abs(P.x - z.c.x) - z.h.x, Math.abs(P.y - z.c.y) - z.h.y, Math.abs(P.z - z.c.z) - z.h.z, 0); if (out > 25) return 0; const u = (s.clock + w.phase) % w.period, lead = w.period - u, k = s.blowing(w) ? 1 : lead < 0.8 ? 0.35 * (1 - lead / 0.8) : 0; return k * Math.min(1.3, Math.hypot(w.dir.x, w.dir.y, w.dir.z) * w.strength / 14) * (1 - out / 25) ** 2; }
  update(s: Sim, dt: number) {
    this.t += dt; const m = this.m, t = m.ctx.currentTime, P = s.player, sp = Math.hypot(P.vel.x, P.vel.z), scene = !!s.cutscene;
    for (const v of this.voices) if (v.l.sway && this.t > v.next) { const [d, sec, oct] = v.l.sway, tau = sec * 0.4; v.next = this.t + sec * (0.6 + this.rnd() * 0.8); v.g.gain.setTargetAtTime(db(v.l.db - d * 0.75 + d * this.rnd()), t, tau); if (v.l.f) v.f.frequency.setTargetAtTime(v.l.f * 2 ** ((this.rnd() * 2 - 1) * oct), t, tau); }
    this.bed.now.forEach((n, i) => { if (this.t < this.due[i]) return; this.due[i] = this.t + this.r(n.every); const a = this.rnd() * 2 * Math.PI, d = this.r(n.far), o: PlayOpt = { p: { x: m.ear.x + Math.sin(a) * d, y: m.ear.y + this.rnd() * 6 - 1, z: m.ear.z + Math.cos(a) * d }, ref: n.far[0], db: n.db, bus: 'amb', wet: n.wet, dull: n.dull, rate: n.rate ? this.r(n.rate) : 0.94 + this.rnd() * 0.12 }; m.play(n.name, o); });
    // Wind: level and pitch both follow the strength the sim applies, and it comes from where it blows from.
    let g = 0, wx = 0, wz = 0; for (const w of s.level.winds) { const k = this.windNow(s, w); if (k > g) g = k; wx -= w.dir.x * k; wz -= w.dir.z * k; } this.gust = g; const from = bearing({ x: 0, y: 0, z: 0 }, m.yaw, { x: wx * 9, y: 0, z: wz * 9 });
    this.gustG.gain.setTargetAtTime(g ** 1.3 * db(5), t, 0.12); this.gustF.frequency.setTargetAtTime(280 + 520 * g, t, 0.18); this.keenG.gain.setTargetAtTime(g * g * db(1), t, 0.2); this.keenF.frequency.setTargetAtTime(480 + 560 * g + Math.sin(this.t * 1.7) * 90 * g, t, 0.25); this.windPan.pan.setTargetAtTime(g > 0.02 ? from.right * 0.5 : 0, t, 0.2);
    // Air past the hood.
    const fall = P.state === 'dive' && P.move ? Math.min(1, P.t / P.move.dur) : P.state === 'air' ? Math.min(1, Math.max(0, -P.vel.y - 6) / 18) * 0.8 : 0, rush = scene ? 0 : Math.max(P.state === 'dive' && P.move ? 0.15 + fall * 0.95 : fall, Math.max(0, sp - 6) * 0.05);
    this.rushG.gain.setTargetAtTime(rush ** 1.6 * db(3), t, rush ? 0.06 : 0.05); this.rushF.frequency.setTargetAtTime(350 + 1500 * rush, t, 0.08); this.wrathG.gain.setTargetAtTime(P.wrath > 0 && !scene ? db(-3) : 0, t, 0.2);
    this.coldG.gain.setTargetAtTime(scene ? 0 : P.cold ** 1.5 * db(-16), t, 0.4); this.mireG.gain.setTargetAtTime(scene || P.state === 'dead' ? 0 : P.sink ** 1.3 * db(2), t, 0.15); this.mireF.frequency.setTargetAtTime(1500 - 1000 * P.sink, t, 0.2);
    if ((this.think -= dt) > 0) return; this.think = 0.1;
    if (!this.props.length && s.level.props.length) this.props = s.level.props.flatMap(p => { const loop: LoopName | null = FIRE.test(p.kind) ? 'crackle' : WATER.test(p.kind) ? 'boil' : null; return loop ? [{ key: p, p: p.p, loop, db: -6, ref: 2.5, reach: 24, rate: 1, cut: 9000 }] : []; });
    this.emitters(scene ? this.props : [...this.props, ...this.moving(s)]);
  }
  /** Weights that roll, vents that burn, things that hunt you: each heard from where it is, as fast as it goes. */
  private moving(s: Sim): Source[] {
    const out: Source[] = [], P = s.player.p;
    for (const m of s.movers) { const v = Math.hypot(m.vel.x, m.vel.y, m.vel.z), h = s.world.solid(m.solid)?.h, big = h ? Math.min(1, Math.max(h.x, h.y, h.z) / 3) : 0.5; if (m.on && v > 0.15) out.push({ key: m, p: m.c, loop: 'grind', db: -9 + 8 * big + Math.min(6, v), ref: 5, reach: 45, rate: Math.min(1.5, (0.55 + v * 0.09) * (1.3 - 0.4 * big)), cut: 700 + v * 500 }); }
    for (const h of s.hazards) if (h.phase === 'on' && h.hazard.kind !== 'gaze') { const z = h.hazard.zone, on = (a: number, c: number, r: number) => Math.min(c + r, Math.max(c - r, a)); out.push({ key: h, p: { x: on(P.x, z.c.x, z.h.x), y: on(P.y, z.c.y, z.h.y), z: on(P.z, z.c.z, z.h.z) }, loop: h.hazard.kind === 'jet' ? 'brown' : 'crackle', db: h.hazard.kind === 'jet' ? -2 : -8, ref: 3, reach: 28, rate: h.hazard.kind === 'jet' ? 2.6 : 1, cut: 2600 }); }
    for (const c of s.chases) if (c.on) out.push({ key: c, p: c.p, loop: c.chase.kind === 'beast' ? 'pant' : 'pink', db: -3, ref: 8, reach: 70, rate: c.chase.kind === 'beast' ? 1.25 : 0.55, cut: 1700 });
    return out;
  }
  /** The five loudest sources get a voice; the rest are masked anyway. */
  private emitters(all: Source[]) {
    const m = this.m, c = m.ctx, t = c.currentTime, lv = (x: Source) => { const b = bearing(m.ear, m.yaw, x.p); return db(x.db) * falloff(b.d, x.ref) * Math.max(0, 1 - b.d / x.reach); }, near = all.map(x => ({ x, g: lv(x) })).filter(n => n.g > 0.004).sort((a, b) => b.g - a.g).slice(0, 5);
    this.emit = this.emit.filter(e => near.some(n => n.x.key === e.key) || (e.kill(), false));
    for (const { x, g } of near) {
      let e = this.emit.find(o => o.key === x.key);
      if (!e) { const src = this.source(x.loop), f = c.createBiquadFilter(), v = c.createGain(), pan = c.createStereoPanner(); f.frequency.value = x.cut; f.Q.value = 0.4; v.gain.value = 0; src.playbackRate.value = x.rate; src.connect(f).connect(v).connect(pan).connect(m.bus.amb); this.emit.push(e = { key: x.key, g: v, pan, f, src, kill: () => { const now = c.currentTime; v.gain.cancelScheduledValues(now); v.gain.setTargetAtTime(0, now, 0.12); this.halt(src, now + 0.9); src.onended = () => { for (const n of [src, f, v, pan]) n.disconnect(); }; } }); }
      const b = bearing(m.ear, m.yaw, x.p); e.g.gain.setTargetAtTime(g, t, 0.08); e.pan.pan.setTargetAtTime(b.right * 0.8, t, 0.08); e.f.frequency.setTargetAtTime(Math.max(300, x.cut * Math.exp(-b.d / 40) * (b.front < 0 ? 1 + 0.35 * b.front : 1)), t, 0.1); e.src.playbackRate.setTargetAtTime(x.rate, t, 0.15);
    }
  }
}
