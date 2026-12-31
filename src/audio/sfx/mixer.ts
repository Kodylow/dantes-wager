import type { V3 } from '../../sim/types.ts';
import type { Bank, Space } from './bank.ts';
import type { Layer } from './blows.ts';
import { trimDb, type Listening } from '../listening.ts';
import { db } from './dsp.ts';

export type Bus = 'foley' | 'sfx' | 'blow' | 'amb' | 'music' | 'voice';
export interface PlayOpt { p?: V3; db?: number; rate?: number; wet?: number; bus?: Bus; at?: number; /** Metres at which a sound is at its full level. */ ref?: number; /** Low-pass, for things heard through stone. */ dull?: number; pan?: number; /** Pitch at the end against pitch at the start. */ slide?: number; /** Takes hold of what was started, so that `drop` can end it early. */ grip?: Grip }
export type Grip = AudioParam[];
const BASE: Record<Bus, number> = { foley: 0, sfx: 0, blow: -2, amb: 0, music: -3, voice: 0 };
/** dB each bus gives up while someone is speaking. Music gives least: a scene's score is already written around its lines. */
const TALK: Record<Bus, number> = { foley: -9, sfx: -8, blow: -8, amb: -7, music: -2.5, voice: 0 };
/** And while Dante passes sentence. The blows give up nothing, for the last of them ends it. */
const VERDICT: Record<Bus, number> = { foley: -8, sfx: -11, blow: 0, amb: -10, music: -9, voice: 0 };
/** And over the dead, when he says it under his breath: then the blows too, and slowly. */
const PRAYER: Record<Bus, number> = { foley: -10, sfx: -16, blow: -15, amb: -10, music: -13, voice: 0 };
/** And for the great lines of the poem: nothing else in the world. It opens before the first word and closes well after the last. */
const HUSH: Record<Bus, number> = { foley: -20, sfx: -22, blow: -22, amb: -14, music: -26, voice: 0 };
/** And while a scene is spoken aloud. The hum it replaces sat inside the music; words need the music further back. */
const SPEECH: Record<Bus, number> = { foley: -10, sfx: -10, blow: -10, amb: -9, music: -9, voice: 0 };
/** dB given up for an instant so a parry or a death owns the moment. */
const STUN: Record<Bus, number> = { foley: -7, sfx: -3, blow: 0, amb: -10, music: -6, voice: 0 };

/** Azimuth and distance of a point for a listener facing `yaw` (0 faces -Z). */
export function bearing(l: V3, yaw: number, p: V3) { const dx = p.x - l.x, dz = p.z - l.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, p.y - l.y), k = flat < 1e-6 ? 0 : 1 / flat; return { d, right: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) * k * Math.min(1, flat / 2), front: (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) * k }; }
export const falloff = (d: number, ref: number) => ref / Math.max(ref, d) * Math.min(1, Math.exp(-(d - ref) / 60));

/** A convolver, unlike a buffer source, insists on the device's own rate. */
const resample = (b: AudioBuffer, sr: number) => { const o = new OfflineAudioContext(b.numberOfChannels, Math.ceil(b.duration * sr), sr), s = o.createBufferSource(); s.buffer = b; s.connect(o.destination); s.start(); return o.startRendering(); };

/** Buses, room, ducking, limiter. Everything audible passes through here. */
export class Mixer {
  ctx: BaseAudioContext; bank: Bank; bus = {} as Record<Bus, GainNode>; /** The same buses on their way into the room, so ducking and pausing take the echo down too. */ wetBus = {} as Record<Bus, GainNode>; send: GainNode; ear: V3 = { x: 0, y: 0, z: 0 }; yaw = 0; talk: false | 'scene' | 'speech' | 'hush' | 'verdict' | 'prayer' = false; paused = false; sense = false; /** 0..1, how much of the place itself is heard. The story hushes it. */ air = 1; /** dB the music steps back while something is listened for. */ quiet = 0;
  /** Set by the owner to ask whether stone stands between the ear and a point. */
  blocked: ((p: V3) => boolean) | null = null;
  private settings: Listening = {};
  private limiter: DynamicsCompressorNode;
  private trim: GainNode;
  private sum: GainNode; private vol: GainNode; private rooms: { c: ConvolverNode; g: GainNode }[] = []; private stunT = 0; private live = 0; private wet = 0.2; private cur: Partial<Record<Bus, number>> = {};
  constructor(ctx: BaseAudioContext, bank: Bank) {
    this.ctx = ctx; this.bank = bank; this.sum = ctx.createGain(); this.send = ctx.createGain(); this.vol = ctx.createGain();
    // Chrome adds makeup gain of (1/reduction at 0 dBFS)^0.6; `trim` takes it back out so quiet sounds pass at unity.
    const lim = this.limiter = ctx.createDynamicsCompressor(), th = -9, ratio = 12; lim.threshold.value = th; lim.ratio.value = ratio; lim.knee.value = 4; lim.attack.value = 0.002; lim.release.value = 0.16;
    const trim = this.trim = ctx.createGain(); trim.gain.value = db(0.6 * th * (1 - 1 / ratio));
    const clip = ctx.createWaveShaper(), curve = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = i / 2048 - 1, a = Math.abs(x); curve[i] = a < 0.7 ? x : Math.sign(x) * (0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); } clip.curve = curve;
    this.sum.connect(lim).connect(trim).connect(clip).connect(this.vol).connect(ctx.destination);
    for (const b of Object.keys(BASE) as Bus[]) { const g = this.bus[b] = ctx.createGain(); g.gain.value = db(BASE[b]); g.connect(this.sum); const w = this.wetBus[b] = ctx.createGain(); w.gain.value = db(BASE[b]); w.connect(this.send); }
  }
  balance(settings: Listening) {
    const changed = !!settings.night !== !!this.settings.night;
    this.settings = settings;
    if (changed) {
      // Lower the peak ceiling. Compensate for the browser's compressor makeup
      // so quiet details stay at the authored level in either mode.
      const threshold = settings.night ? -23 : -9, time = this.ctx.currentTime;
      this.limiter.threshold.setTargetAtTime(threshold, time, 0.045);
      this.trim.gain.setTargetAtTime(db(0.6 * threshold * (1 - 1 / 12)), time, 0.045);
    }
    this.update(0);
  }
  volume(v: number) { this.vol.gain.setTargetAtTime(Math.max(0, v) ** 1.6, this.ctx.currentTime, 0.03); }
  room(s: Space, seed: number) {
    const t = this.ctx.currentTime, c = this.ctx.createConvolver(), g = this.ctx.createGain(); this.bank.later(`room:${seed}:${JSON.stringify(s)}`, b => { if (b.sampleRate === this.ctx.sampleRate) c.buffer = b; else void resample(b, this.ctx.sampleRate).then(x => { c.buffer = x; }); }); this.wet = s.wet; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.8); this.send.connect(c).connect(g).connect(this.sum);
    for (const o of this.rooms) { o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, 0.25); setTimeout(() => { this.send.disconnect(o.c); o.c.disconnect(); o.g.disconnect(); }, 2500); } this.rooms = [{ c, g }];
  }
  stun(sec: number) { this.stunT = Math.max(this.stunT, sec); }
  /** Everything but the blows steps back by `db` for `sec`: a heavy blow is alone for the instant the bodies hold still. */
  clear(db: number, sec: number) { const until = this.ctx.currentTime + sec; if (db >= this.gap.db || this.ctx.currentTime > this.gap.until) this.gap = { db, until: Math.max(until, this.gap.until) }; }
  private gap = { db: 0, until: -1 };
  /** Many layers as one sound. */
  blow(ls: Layer[], o: PlayOpt = {}) { const t = o.at ?? this.ctx.currentTime; for (const l of ls) this.play(l.n, { bus: 'blow', ...o, db: l.db + (o.db ?? 0), rate: (l.rate ?? 1) * (o.rate ?? 1), at: t + (l.at ?? 0), wet: (l.wet ?? 1) * (o.wet ?? 1), dull: Math.min(l.dull ?? 20000, o.dull ?? 20000), slide: l.slide }); }
  /** Let go of sounds that are under way or still to come: a swing cut off before it lands. */
  drop(g: Grip, sec = 0.05) { for (const p of g) p.setTargetAtTime(0, this.ctx.currentTime, sec / 3); g.length = 0; }
  update(dt: number) {
    this.stunT = Math.max(0, this.stunT - dt); const t = this.ctx.currentTime, alone = t < this.gap.until;
    for (const b of Object.keys(BASE) as Bus[]) {
      const want = BASE[b] + trimDb(this.settings, b, !!this.talk) + (this.talk ? { scene: TALK, speech: SPEECH, hush: HUSH, verdict: VERDICT, prayer: PRAYER }[this.talk][b] : 0) + (this.stunT > 0 ? STUN[b] : 0) - (alone && b !== 'blow' && b !== 'voice' ? this.gap.db : 0) + (this.paused ? -16 : 0) + (this.sense && b !== 'sfx' && b !== 'blow' ? -6 : 0) - (b === 'music' ? this.quiet : 0) + (b === 'amb' ? 20 * Math.log10(Math.max(0.01, this.air)) : 0); if (this.cur[b] === want) continue;
      const down = want < (this.cur[b] ?? 0); this.cur[b] = want; const tau = down ? alone ? 0.004 : this.stunT > 0 ? 0.012 : this.talk === 'prayer' ? 0.16 : this.talk === 'hush' ? 0.3 : 0.09 : t - this.gap.until < 0.1 ? 0.09 : 0.35; for (const g of [this.bus[b], this.wetBus[b]]) g.gain.setTargetAtTime(db(want), t, tau);
    }
  }
  /** One-shot. With `p` it is placed in the world: panned, thinned by distance, duller behind you or behind stone, and wetter far off. */
  play(name: string, o: PlayOpt = {}): number {
    if (this.live > 72) return 0;
    let g = db(o.db ?? 0), pan = o.pan ?? 0, cut = o.dull ?? 20000, wet = this.wet * (o.wet ?? 1);
    if (o.p) {
      const b = bearing(this.ear, this.yaw, o.p), f = falloff(b.d, o.ref ?? 5); if (g * f < 0.0008) return 0;
      g *= f; pan = b.right * 0.85; cut = Math.min(cut, 20000 * Math.exp(-b.d / 38)) * (b.front < 0 && b.d > 1.5 ? 1 + 0.45 * b.front : 1); wet *= Math.min(3, 1 / Math.sqrt(f)); if (b.d > 3 && b.d < 45 && this.blocked?.(o.p)) { cut = Math.min(cut, 1100); g *= 0.6; }
    }
    const body = this.bank.get(name, o.bus === 'amb'); if (!body) return 0; const c = this.ctx, t = Math.max(c.currentTime, o.at ?? 0), s = c.createBufferSource(), a = c.createGain(), all: AudioNode[] = [s, a]; s.buffer = body; s.playbackRate.value = o.rate ?? 1; a.gain.value = g; o.grip?.push(a.gain); if (o.slide) { s.playbackRate.setValueAtTime(o.rate ?? 1, t); s.playbackRate.linearRampToValueAtTime((o.rate ?? 1) * o.slide, t + body.duration / (o.rate ?? 1)); } let tail: AudioNode = s;
    if (cut < 16000) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(180, cut); lp.Q.value = 0.3; tail = tail.connect(lp); all.push(lp); } tail = tail.connect(a);
    if (Math.abs(pan) > 0.01) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); tail = tail.connect(p); all.push(p); }
    tail.connect(this.bus[o.bus ?? 'sfx']); if (wet > 0.005) { const w = c.createGain(); w.gain.value = wet; tail.connect(w).connect(this.wetBus[o.bus ?? 'sfx']); all.push(w); }
    this.live++; s.onended = () => { this.live--; for (const n of all) n.disconnect(); }; s.start(t); return body.duration / s.playbackRate.value;
  }
}
