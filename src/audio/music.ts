import { db, seeded } from './sfx/dsp.ts';
import { hall, sample, want } from './score/instruments.ts';
import { LAYERS, type Layer, type Line, type Note, type Score } from './score/craft.ts';
import { phrased, score as filmed, softly, sting, type Sting } from './score/scenes.ts';
import { compose, scoreOf } from './score/scores.ts';
import type { Scene } from '../story/types.ts';

/** Seconds of music written ahead of the clock: longer than any ordinary frame hitch, short enough that a fight is answered at once. */
const AHEAD = 0.4;
const SEND: Record<Layer, number> = { bed: 0.35, song: 0.9, pad: 0.9, toll: 0.8, pulse: 0.4, drive: 0.35, blaze: 0.7, war: 0.55, fury: 0.2, rage: 0.35 };
const ATT: Record<string, number> = { strings: 0.18, organ: 0.05, brass: 0.08, trem: 0.1, reed: 0.05 };
const ease = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

/** One level's score while it sounds. Two overlap briefly when the level changes. */
/** One shot's worth of film music, on a fader of its own so that a skip can take it down. */
interface Take { out: GainNode; wet: GainNode; end: number }
interface Rig { id: string; s: Score; out: GainNode; wet: GainNode; layers: Record<Layer, GainNode>; nodes: AudioNode[]; n: number; line: Line; next: Line; at: number; /** When the line began; NaN until its instruments are ready. */ t0: number; spb: number; born: number; end: number; set: Partial<Record<Layer, number>> }

/** The adaptive score. All notes come from `compose`; this class only decides when they sound and how loud each layer is. */
export class Music {
  private ctx: AudioContext; private bus: GainNode; private send: GainNode; private clean: GainNode; private dirty: GainNode; private bend: ConstantSourceNode; private wobble: GainNode;
  private rigs: Rig[] = []; private intensity = 0; private wrath = 0; private told = -1; private lastTick = -1; private at = new Map<string, number>(); private film: { s: Scene; i: number; take: Take | null } | null = null; private stung = -99; private rnd = seeded(977);
  /** Resolves when the current level's instruments exist. Offline renders wait for it; the game does not need to. */
  ready: Promise<void> = Promise.resolve();

  private heat = 0;
  constructor(ctx: AudioContext, out: AudioNode) {
    this.ctx = ctx; const G = (v: number) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    this.bus = G(1); this.send = G(1); this.clean = G(1); this.dirty = G(0); this.bus.connect(this.clean).connect(out);
    const room = ctx.createConvolver(); room.buffer = hall(ctx); this.send.connect(room).connect(this.bus);
    // Wrath: the whole score driven into a lopsided curve, then its rumble and fizz taken off.
    const pre = ctx.createBiquadFilter(), sh = ctx.createWaveShaper(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), k = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i - 1024) / 1024; k[i] = 0.34 * (Math.tanh(7 * x + 0.35) - Math.tanh(0.35)); }
    pre.type = 'highpass'; pre.frequency.value = 70; sh.curve = k; hp.type = 'highpass'; hp.frequency.value = 45; lp.type = 'lowpass'; lp.frequency.value = 3400; this.bus.connect(pre).connect(sh).connect(hp).connect(lp).connect(this.dirty).connect(out);
    this.bend = ctx.createConstantSource(); this.bend.offset.value = 0; this.bend.start(); const w = ctx.createOscillator(); w.frequency.value = 0.83; this.wobble = G(0); w.connect(this.wobble).connect(this.bend.offset); w.start();
  }

  /** The final the music now stands on, for anything else that has a pitch. */
  get tonic() { return this.rigs.at(-1)?.s.tonic ?? 38; }
  /** Have these ready before they are needed: other scores the level may turn to, then its scenes, then the stings. */
  warm(scores: string[], scenes: Scene[], tonic: number) {
    void this.ready.then(() => { for (const k of ['danger', 'won', 'secret', 'guardian'] as const) for (const x of sting(k, tonic, 'aeolian')) void want(x.i, x.m); for (const { s } of scenes.map(phrased)) for (let i = 0; i <= s.shots.length; i++) if (i < s.shots.length || s.choice) for (const x of filmed(s, i, tonic)) void want(x.i, x.m); for (const id of scores) for (let n = 0; n < 3; n++) for (const x of compose(id, n).notes) void want(x.i, x.m); });
  }

  /** Begin a score, crossfading from the last. Also takes 'ascend' (or 'end') for the way out. Asking again for what is already playing changes nothing. `quick` is for a turn within a level: the old one lets go at once, and coming back to a score takes it up a line further on. */
  level(id: string, quick = false) {
    const c = this.ctx, now = c.currentTime, cur = this.rigs.at(-1), s = scoreOf(id); if (cur && cur.end === Infinity && cur.s === s) return;
    if (cur && cur.end === Infinity) { const out = quick ? 1.1 : 3; this.at.set(cur.id, cur.n + 1); cur.end = now + out + 0.2; if (isNaN(cur.t0)) cur.end = now; else for (const { gain: g } of [cur.out, cur.wet]) { g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + out); } }
    const G = (v: number) => { const g = c.createGain(); g.gain.value = v; return g; }, trim = db(s.trim), out = G(trim), wet = G(trim * s.wet), nodes: AudioNode[] = [out, wet], layers = {} as Record<Layer, GainNode>; out.connect(this.bus); wet.connect(this.send);
    for (const l of LAYERS) { const g = layers[l] = G(0), x = G(SEND[l]); g.connect(out); g.connect(x).connect(wet); nodes.push(g, x); } const n = quick ? this.at.get(id) ?? 0 : 0;
    const rig: Rig = { id, s, out, wet, layers, nodes, n, line: compose(id, n), next: compose(id, n + 1), at: 0, t0: NaN, spb: 60 / s.bpm, born: now, end: Infinity, set: {} }; this.rigs.push(rig); this.told = -1;
    const need: Promise<void>[] = []; for (const l of [rig.line, rig.next, compose(id, n + 2)]) for (const x of l.notes) need.push(want(x.i, x.m)); this.ready = Promise.all(need).then(() => { if (isNaN(rig.t0)) rig.t0 = Math.max(this.ctx.currentTime + 0.1, rig.born + (cur ? quick ? 0.25 : 1.6 : 0.1)); });
  }

  /** Follow a cutscene to shot `i`, `late` seconds in. One past the last shot is the wait while a choice is read. Null when it is over: the level's score then starts a fresh line. */
  scene(told: Scene | null, shot = 0, late = 0) {
    const p = told && phrased(told), s = p && p.s, i = !p || shot >= told.shots.length ? p ? p.s.shots.length : 0 : p.at.indexOf(shot); if (i < 0) return; // the same phrase goes on over the cut
    const f = this.film, now = this.ctx.currentTime; if (!s && !f) return; if (f && s && f.s === s && f.i === i) return;
    if (f?.take) { const t = f.take, cutShort = t.end > now + 0.3 || !s; if (cutShort) for (const { gain: g } of [t.out, t.wet]) { g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + (s ? 0.5 : 1.4)); } }
    if (!s) { this.film = null; for (const r of this.rigs) if (r.end === Infinity && !isNaN(r.t0)) { r.n++; r.line = r.next; r.next = compose(r.id, r.n + 1); r.at = 0; r.t0 = now + 0.6; for (const x of r.next.notes) void want(x.i, x.m); } return; }
    const mine = this.film = { s, i, take: null as Take | null }, notes = filmed(s, i, this.tonic), len = i < s.shots.length ? s.shots[i].dur : 60; if (!notes.length) return;
    void Promise.all(notes.map(x => want(x.i, x.m))).then(() => { if (this.film !== mine) return; mine.take = this.take(notes, now - late, now - late + len, 0.62, softly(s.id)); });
  }
  /** A short phrase over whatever is playing. */
  sting(k: Sting) { const r = this.rigs.at(-1), now = this.ctx.currentTime; if (!r || this.film || now - this.stung < 2.5) return; this.stung = now; const notes = sting(k, r.s.tonic, r.s.mode); if (notes.every(x => sample(x.i, x.m))) this.take(notes, now + 0.01, now + 1, 0.6, -1); else for (const x of notes) void want(x.i, x.m); }
  private take(notes: Note[], t0: number, end: number, room: number, level: number): Take {
    const c = this.ctx, now = c.currentTime, out = c.createGain(), wet = c.createGain(); out.gain.value = db(level); wet.gain.value = db(level) * room; out.connect(this.bus); wet.connect(this.send); let last = 0;
    for (const x of notes) { let t = t0 + x.t, d = x.d; if (t < now + 0.005) { const lost = now + 0.005 - t; if (lost > 0.15 && d - lost < 0.8) continue; t += lost; d = Math.max(0.1, d - lost); } last = Math.max(last, t + d + (x.rel ?? 0.7) + 7); this.note({ ...x, d }, t, 1, [out, wet]); }
    setTimeout(() => { out.disconnect(); wet.disconnect(); }, (last - now) * 1000); return { out, wet, end };
  }

  update(s: { intensity: number; /** The step of the killing streak, 0 to 3. */ heat?: number; wrath: boolean; cutscene: boolean }, dt: number) {
    const c = this.ctx, now = c.currentTime; this.intensity = s.cutscene ? 0 : Math.min(1, Math.max(0, s.intensity)); const heat = s.cutscene ? 0 : s.heat ?? 0; this.heat += (heat - this.heat) * (1 - Math.exp(-dt * (heat > this.heat ? 3 : 0.7))); this.wrath += ((s.wrath && !s.cutscene ? 1 : 0) - this.wrath) * (1 - Math.exp(-dt * 5)); if (this.wrath < 0.004) this.wrath = 0;
    if (now - this.lastTick >= 0.08 || now < this.lastTick) { this.lastTick = now; this.balance(s.cutscene, now); }
    for (const r of this.rigs) if (now >= r.end) for (const n of r.nodes) n.disconnect(); if (this.rigs.some(r => now >= r.end)) this.rigs = this.rigs.filter(r => now < r.end);
    for (const r of this.rigs) if (r.end === Infinity && !isNaN(r.t0)) this.write(r, now);
  }

  private levels(r: Rig, cutscene: boolean): Record<Layer, number> {
    const i = Math.min(r.s.ceil ?? 1, Math.max(r.s.floor?.(r.n) ?? 0, this.intensity)), w = r.s.ceil !== undefined && r.s.ceil < 0.5 ? this.wrath * 0.3 : this.wrath, hush = cutscene && !r.s.floor, up = ease(0, 0.55, i);
    return { bed: 0.5 + 0.15 * up, song: (0.72 + 0.28 * up) * (hush ? 0.45 : 1), pad: 0.6 + 0.4 * up, toll: 0.65 * (hush ? 0.4 : 1), pulse: 0.85 * ease(0.08, 0.5, i), drive: 0.85 * ease(0.25, 0.6, i), blaze: 0.85 * ease(0.5, 0.9, i), war: 0.8 * ease(0.72, 0.95, i), fury: 0.8 * w, rage: r.s.ceil === undefined && !cutscene ? 0.9 * ease(1.2, 3, this.heat) : 0 };
  }
  private balance(cutscene: boolean, now: number) {
    for (const r of this.rigs) { const want = this.levels(r, cutscene); if (this.film) for (const l of LAYERS) want[l] = 0; for (const l of LAYERS) { const was = r.set[l] ?? 0; if (Math.abs(want[l] - was) < 0.015 && (want[l] > 0 || was === 0)) continue; r.set[l] = want[l]; r.layers[l].gain.setTargetAtTime(want[l], now, want[l] > was ? 0.22 : this.film ? 0.5 : 0.9); } }
    if (Math.abs(this.wrath - this.told) < 0.01 && (this.wrath > 0 || this.told === 0)) return; const w = this.told = this.wrath;
    this.clean.gain.setTargetAtTime(1 - 0.55 * w, now, 0.08); this.dirty.gain.setTargetAtTime(0.5 * w, now, 0.08); this.bend.offset.setTargetAtTime(-55 * w, now, 0.12); this.wobble.gain.setTargetAtTime(22 * w, now, 0.12);
  }

  private write(r: Rig, now: number) {
    for (let guard = 0; guard < 400; guard++) {
      if (r.at >= r.line.notes.length) { // The next line is written, and its instruments asked for, a whole line early.
        const end = r.t0 + r.line.beats * r.spb; if (end > now + AHEAD) return; r.t0 = end; r.n++; r.line = r.next; r.next = compose(r.id, r.n + 1); r.at = 0; for (const x of r.next.notes) void want(x.i, x.m); r.spb = 60 / (r.s.bpm * (1 + (r.s.floor ? 0 : 0.07 * this.intensity + 0.035 * this.heat))); continue;
      }
      const x = r.line.notes[r.at]; let t = r.t0 + x.t * r.spb; if (t > now + AHEAD) return;
      if (t < now) { r.t0 += now + 0.03 - t; t = now + 0.03; } // The page stalled: pause the music rather than spill the missed notes at once.
      r.at++; if ((r.set[x.l] ?? 0) > 0.02) this.note(x, t, r.spb, [r.layers[x.l]]);
    }
  }

  /** Envelopes are straight lines that begin and end at zero, so nothing can click. */
  private note(x: Note, t: number, spb: number, to: AudioNode[]) {
    const smp = sample(x.i, x.m); if (!smp) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), a = g.gain, len = x.d * spb, v = x.v, all: AudioNode[] = [s, g], rate = 2 ** ((x.m - smp.root) / 12); s.buffer = smp.b; let stop: number;
    if (smp.loop) {
      const att = Math.min(x.att ?? ATT[x.i] ?? 0.22, len * 0.92 + 0.01), rel = x.rel ?? (x.i === 'organ' ? 0.35 : 0.7), hold = Math.max(t + att, t + len), long = hold - t - att > 1.6; s.loop = true; a.value = 0; a.setValueAtTime(0, t); a.linearRampToValueAtTime(v * (long ? 0.8 : 1), t + att);
      if (long && x.i !== 'organ') a.linearRampToValueAtTime(v, t + att + (hold - t - att) * 0.45); a.linearRampToValueAtTime(v * (long ? 0.8 : 1), hold); a.linearRampToValueAtTime(v * 0.25, hold + rel * 0.45); a.linearRampToValueAtTime(0, hold + rel); stop = hold + rel + 0.02;
    } else { a.value = v; stop = t + smp.b.duration / rate + 0.02; }
    s.playbackRate.setValueAtTime(rate, t); if (x.bend) { s.playbackRate.setValueAtTime(rate, t + len * 0.45); s.playbackRate.linearRampToValueAtTime(rate * 2 ** (x.bend / 12), t + len * 0.95); }
    let tail: AudioNode = s.connect(g); if (x.pan) { const p = c.createStereoPanner(); p.pan.value = x.pan; tail = tail.connect(p); all.push(p); }
    if (x.cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.6; f.frequency.setValueAtTime(x.cut[0], t); f.frequency.exponentialRampToValueAtTime(x.cut[1], t + Math.max(0.05, len * 0.9)); tail = tail.connect(f); all.push(f); } for (const n of to) tail.connect(n);
    const bends = !!s.detune && smp.loop; if (bends) this.bend.connect(s.detune); s.onended = () => { if (bends) this.bend.disconnect(s.detune); for (const n of all) n.disconnect(); };
    s.start(t, smp.loop ? this.rnd() * smp.b.duration : 0); s.stop(stop);
  }
}
