import { db, hash, seeded, type Rnd } from './sfx/dsp.ts';
import { hall, sample, want } from './score/instruments.ts';
import { compose, LAYERS, type Layer, type Line, type Note, type Score, scoreOf } from './score/scores.ts';

/** Seconds of music written ahead of the clock: longer than any ordinary frame hitch, short enough that a fight is answered at once. */
const AHEAD = 0.4;
const SEND: Record<Layer, number> = { bed: 0.35, song: 0.9, pad: 0.9, toll: 0.8, pulse: 0.4, drive: 0.35, blaze: 0.7, fury: 0.2 };
const ATT: Record<string, number> = { strings: 0.18, organ: 0.05 };
const ease = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

/** One level's score while it sounds. Two overlap briefly when the level changes. */
interface Rig { id: string; s: Score; out: GainNode; wet: GainNode; layers: Record<Layer, GainNode>; nodes: AudioNode[]; n: number; line: Line; next: Line; at: number; /** When the line began; NaN until its instruments are ready. */ t0: number; spb: number; born: number; end: number; rnd: Rnd; set: Partial<Record<Layer, number>> }

/** The adaptive score. All notes come from `compose`; this class only decides when they sound and how loud each layer is. */
export class Music {
  private ctx: AudioContext; private bus: GainNode; private send: GainNode; private clean: GainNode; private dirty: GainNode; private bend: ConstantSourceNode; private wobble: GainNode;
  private rigs: Rig[] = []; private intensity = 0; private wrath = 0; private told = -1; private lastTick = -1;
  /** Resolves when the current level's instruments exist. Offline renders wait for it; the game does not need to. */
  ready: Promise<void> = Promise.resolve();

  constructor(ctx: AudioContext, out: AudioNode) {
    this.ctx = ctx; const G = (v: number) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    this.bus = G(1); this.send = G(1); this.clean = G(1); this.dirty = G(0); this.bus.connect(this.clean).connect(out);
    const room = ctx.createConvolver(); room.buffer = hall(ctx); this.send.connect(room).connect(this.bus);
    // Wrath: the whole score driven into a lopsided curve, then its rumble and fizz taken off.
    const pre = ctx.createBiquadFilter(), sh = ctx.createWaveShaper(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), k = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i - 1024) / 1024; k[i] = 0.34 * (Math.tanh(7 * x + 0.35) - Math.tanh(0.35)); }
    pre.type = 'highpass'; pre.frequency.value = 70; sh.curve = k; hp.type = 'highpass'; hp.frequency.value = 45; lp.type = 'lowpass'; lp.frequency.value = 3400; this.bus.connect(pre).connect(sh).connect(hp).connect(lp).connect(this.dirty).connect(out);
    this.bend = ctx.createConstantSource(); this.bend.offset.value = 0; this.bend.start(); const w = ctx.createOscillator(); w.frequency.value = 0.83; this.wobble = G(0); w.connect(this.wobble).connect(this.bend.offset); w.start();
  }

  /** Begin a level's score, crossfading from the last. Also takes 'ascend' (or 'end') for the way out. Asking again for what is already playing changes nothing. */
  level(id: string) {
    const c = this.ctx, now = c.currentTime, cur = this.rigs.at(-1), s = scoreOf(id); if (cur && cur.end === Infinity && cur.s === s) return;
    if (cur && cur.end === Infinity) { cur.end = now + 3.2; if (isNaN(cur.t0)) cur.end = now; else for (const { gain: g } of [cur.out, cur.wet]) { g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + 3); } }
    const G = (v: number) => { const g = c.createGain(); g.gain.value = v; return g; }, trim = db(s.trim), out = G(trim), wet = G(trim * s.wet), nodes: AudioNode[] = [out, wet], layers = {} as Record<Layer, GainNode>; out.connect(this.bus); wet.connect(this.send);
    for (const l of LAYERS) { const g = layers[l] = G(0), x = G(SEND[l]); g.connect(out); g.connect(x).connect(wet); nodes.push(g, x); }
    const rig: Rig = { id, s, out, wet, layers, nodes, n: 0, line: compose(id, 0), next: compose(id, 1), at: 0, t0: NaN, spb: 60 / s.bpm, born: now, end: Infinity, rnd: seeded(hash(id) ^ 5), set: {} }; this.rigs.push(rig); this.told = -1;
    const need: Promise<void>[] = []; for (const l of [rig.line, rig.next, compose(id, 2)]) for (const x of l.notes) need.push(want(x.i, x.m)); this.ready = Promise.all(need).then(() => { if (isNaN(rig.t0)) rig.t0 = Math.max(this.ctx.currentTime + 0.1, rig.born + (cur ? 1.6 : 0.1)); });
  }

  update(s: { intensity: number; wrath: boolean; cutscene: boolean }, dt: number) {
    const c = this.ctx, now = c.currentTime; this.intensity = s.cutscene ? 0 : Math.min(1, Math.max(0, s.intensity)); this.wrath += ((s.wrath && !s.cutscene ? 1 : 0) - this.wrath) * (1 - Math.exp(-dt * 5)); if (this.wrath < 0.004) this.wrath = 0;
    if (now - this.lastTick >= 0.08 || now < this.lastTick) { this.lastTick = now; this.balance(s.cutscene, now); }
    for (const r of this.rigs) if (now >= r.end) for (const n of r.nodes) n.disconnect(); if (this.rigs.some(r => now >= r.end)) this.rigs = this.rigs.filter(r => now < r.end);
    for (const r of this.rigs) if (r.end === Infinity && !isNaN(r.t0)) this.write(r, now);
  }

  private levels(r: Rig, cutscene: boolean): Record<Layer, number> {
    const i = Math.min(r.s.ceil ?? 1, Math.max(r.s.floor?.(r.n) ?? 0, this.intensity)), w = r.s.ceil !== undefined && r.s.ceil < 0.5 ? this.wrath * 0.3 : this.wrath, hush = cutscene && !r.s.floor, up = ease(0, 0.55, i);
    return { bed: 0.5 + 0.15 * up, song: (0.72 + 0.28 * up) * (hush ? 0.45 : 1), pad: 0.6 + 0.4 * up, toll: 0.65 * (hush ? 0.4 : 1), pulse: 0.85 * ease(0.08, 0.5, i), drive: 0.85 * ease(0.25, 0.6, i), blaze: 0.85 * ease(0.5, 0.9, i), fury: 0.8 * w };
  }
  private balance(cutscene: boolean, now: number) {
    for (const r of this.rigs) { const want = this.levels(r, cutscene); for (const l of LAYERS) { const was = r.set[l] ?? 0; if (Math.abs(want[l] - was) < 0.015 && (want[l] > 0 || was === 0)) continue; r.set[l] = want[l]; r.layers[l].gain.setTargetAtTime(want[l], now, want[l] > was ? 0.22 : 0.9); } }
    if (Math.abs(this.wrath - this.told) < 0.01 && (this.wrath > 0 || this.told === 0)) return; const w = this.told = this.wrath;
    this.clean.gain.setTargetAtTime(1 - 0.55 * w, now, 0.08); this.dirty.gain.setTargetAtTime(0.5 * w, now, 0.08); this.bend.offset.setTargetAtTime(-55 * w, now, 0.12); this.wobble.gain.setTargetAtTime(22 * w, now, 0.12);
  }

  private write(r: Rig, now: number) {
    for (let guard = 0; guard < 400; guard++) {
      if (r.at >= r.line.notes.length) { // The next line is written, and its instruments asked for, a whole line early.
        const end = r.t0 + r.line.beats * r.spb; if (end > now + AHEAD) return; r.t0 = end; r.n++; r.line = r.next; r.next = compose(r.id, r.n + 1); r.at = 0; for (const x of r.next.notes) void want(x.i, x.m); r.spb = 60 / (r.s.bpm * (1 + (r.s.floor ? 0 : 0.07 * this.intensity))); continue;
      }
      const x = r.line.notes[r.at]; let t = r.t0 + x.t * r.spb; if (t > now + AHEAD) return;
      if (t < now) { r.t0 += now + 0.03 - t; t = now + 0.03; } // The page stalled: pause the music rather than spill the missed notes at once.
      r.at++; if ((r.set[x.l] ?? 0) > 0.02) this.note(r, x, t);
    }
  }

  /** Envelopes are straight lines that begin and end at zero, so nothing can click. */
  private note(r: Rig, x: Note, t: number) {
    const smp = sample(x.i, x.m); if (!smp) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), a = g.gain, len = x.d * r.spb, v = x.v, all: AudioNode[] = [s, g], rate = 2 ** ((x.m - smp.root) / 12); s.buffer = smp.b; let stop: number;
    if (smp.loop) {
      const att = Math.min(x.att ?? ATT[x.i] ?? 0.22, len * 0.8 + 0.01), rel = x.rel ?? (x.i === 'organ' ? 0.35 : 0.7), hold = Math.max(t + att, t + len), long = hold - t - att > 1.6; s.loop = true; a.value = 0; a.setValueAtTime(0, t); a.linearRampToValueAtTime(v * (long ? 0.8 : 1), t + att);
      if (long && x.i !== 'organ') a.linearRampToValueAtTime(v, t + att + (hold - t - att) * 0.45); a.linearRampToValueAtTime(v * (long ? 0.8 : 1), hold); a.linearRampToValueAtTime(v * 0.25, hold + rel * 0.45); a.linearRampToValueAtTime(0, hold + rel); stop = hold + rel + 0.02;
    } else { a.value = v; stop = t + smp.b.duration / rate + 0.02; }
    s.playbackRate.setValueAtTime(rate, t); if (x.bend) { s.playbackRate.setValueAtTime(rate, t + len * 0.45); s.playbackRate.linearRampToValueAtTime(rate * 2 ** (x.bend / 12), t + len * 0.95); }
    let tail: AudioNode = s.connect(g); if (x.pan) { const p = c.createStereoPanner(); p.pan.value = x.pan; tail = tail.connect(p); all.push(p); } tail.connect(r.layers[x.l]);
    const bends = !!s.detune && smp.loop; if (bends) this.bend.connect(s.detune); s.onended = () => { if (bends) this.bend.disconnect(s.detune); for (const n of all) n.disconnect(); };
    s.start(t, smp.loop ? r.rnd() * smp.b.duration : 0); s.stop(stop);
  }
}
