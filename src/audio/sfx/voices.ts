import { db, hash, VOWEL, type V } from './dsp.ts';
import type { Mixer } from './mixer.ts';

/** How a speaker colours the air. This is never speech: no syllables, only a held tone and breath that swell and close once. */
interface Colour { f: number; from: V; to: V; tone: number; breath: number; beat?: number; oct?: boolean; wet: number }
const C = (f: number, from: V, to: V, tone: number, breath: number, wet = 0.5, x: Partial<Colour> = {}): Colour => ({ f, from, to, tone, breath, wet, ...x });
const { a, o, u, e, m } = VOWEL;
const CAST: [RegExp, Colour][] = [
  [/inscription|gate|words/, C(55, u, m, 1, 0.3, 1.4, { oct: true, beat: 0.6 })], [/dante/, C(110, o, u, 0.45, 0.6, 0.35)], [/virgil/, C(146.8, o, a, 0.9, 0.2, 0.5, { oct: true })], [/beatrice|lucia|messenger|angel/, C(293.7, u, a, 0.8, 0.25, 1.1, { oct: true })],
  [/francesca/, C(220, u, o, 0.55, 0.65, 1)], [/charon/, C(73.4, a, o, 1, 0.45, 0.8, { beat: 7 })], [/minos/, C(65.4, o, u, 1, 0.35, 0.9, { beat: 9, oct: true })], [/plutus|argenti|filippo/, C(98, a, e, 0.8, 0.6, 0.5, { beat: 13 })], [/ciacco/, C(92, m, o, 0.6, 0.7, 0.3)],
  [/farinata/, C(82.4, o, a, 1.1, 0.15, 0.8, { oct: true })], [/cavalcant/, C(123, e, u, 0.4, 0.8, 0.6)], [/pier|vigna|tree/, C(116.5, e, m, 0.45, 0.9, 0.4, { beat: 5 })], [/brunetto/, C(130.8, a, o, 0.6, 0.5, 0.4)], [/ulysses/, C(110, u, a, 0.9, 0.5, 0.9, { beat: 3, oct: true })],
  [/bertran|bornio/, C(103.8, e, o, 0.5, 0.7, 0.8)], [/ugolino/, C(87.3, m, u, 0.8, 0.6, 1.2)], [/dis|lucifer|satan|emperor/, C(36.7, u, m, 0.9, 0.5, 1.3)], [/chorus|souls|shades|crowd/, C(138.6, a, u, 0.6, 0.7, 1.5, { beat: 0.9, oct: true })],
];
const unknown = (who: string): Colour => { const h = hash(who); return C(82 * 2 ** ((h % 12) / 12), [a, o, e][h % 3], [u, m][(h >> 4) & 1], 0.6, 0.45, 0.6); };
/** How much of the place is in a speaker's voice. */
export const wetOf = (who: string) => (CAST.find(([r]) => r.test(who.toLowerCase()))?.[1] ?? unknown(who)).wet;
/** Lines by one speaker move among these steps, like slow chant. */
const STEPS = [0, 0, 2, 3, -2, 5];
const near = (f: number, final: number) => { const m = 69 + 12 * Math.log2(f / 440); let best = Infinity, at = m; for (let o = -3; o < 5; o++) for (const x of [0, 5, 7, 10]) { const y = final + 12 * o + x, d = Math.abs(y - m); if (d < best) { best = d; at = y; } } return 440 * 2 ** ((at - 69) / 12); };
/** Seconds a reader needs. */
export const reading = (text: string) => Math.min(7, Math.max(1.6, 0.6 + text.length * 0.052));

export class Voices {
  private m: Mixer; private cur: { g: GainNode; stop: number; kill: () => void } | null = null; until = 0;
  constructor(m: Mixer) { this.m = m; }
  hush(fade = 0.2) { const c = this.cur; if (!c) return; this.cur = null; const t = this.m.ctx.currentTime; if (t < c.stop) { c.g.gain.cancelAndHoldAtTime?.(t); c.g.gain.setTargetAtTime(0, t, fade); } c.kill(); this.until = t; }
  /** `final` is the MIDI note the music stands on. Every speaker is moved, by three semitones at most, onto its first, fourth, fifth or lower seventh, so that a voice never argues with the score. */
  say(who: string, text: string, final = 38) {
    this.hush(); const key = who.toLowerCase(), k = CAST.find(([r]) => r.test(key))?.[1] ?? unknown(key), c = this.m.ctx, t = c.currentTime + 0.05, dur = reading(text), f0 = near(k.f * 2 ** (STEPS[hash(text) % STEPS.length] / 12), final), end = t + dur + 0.9;
    const mix = c.createGain(), out = c.createGain(), wet = c.createGain(), srcs: AudioScheduledSourceNode[] = [], nodes: AudioNode[] = [mix, out, wet]; out.connect(this.m.bus.voice); out.connect(wet).connect(this.m.wetBus.voice); wet.gain.value = k.wet * 0.4;
    // Low voices put many harmonics under each vowel and would drown the high ones.
    const level = db(7) * Math.min(1.15, Math.max(0.55, (f0 / 135) ** 0.55)); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(level, t + 0.45); out.gain.linearRampToValueAtTime(level * 0.6, t + dur * 0.7); out.gain.linearRampToValueAtTime(0, end);
    k.from.forEach((f, i) => { const b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.Q.value = 6 + i * 2; b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime((f + k.to[i]) / 2, t + dur * 0.5); b.frequency.linearRampToValueAtTime(k.to[i], end); g.gain.value = [1, 0.4, 0.12][i]; mix.connect(b).connect(g).connect(out); nodes.push(b, g); });
    const tone = (f: number, gain: number, det: number) => { const s = c.createOscillator(), g = c.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f * 0.985, t); s.frequency.linearRampToValueAtTime(f, t + 0.5); s.frequency.linearRampToValueAtTime(f * 0.965, end); s.detune.value = det; g.gain.value = gain; s.connect(g).connect(mix); srcs.push(s); nodes.push(s, g); return g; };
    const main = tone(f0, 0.16 * k.tone, -5); tone(f0, 0.12 * k.tone, 6); if (k.oct) tone(f0 * 1.5, 0.05 * k.tone, 0);
    if (k.beat) { const l = c.createOscillator(), g = c.createGain(); l.frequency.value = k.beat; g.gain.value = 0.07 * k.tone; l.connect(g).connect(main.gain); srcs.push(l); nodes.push(l, g); }
    const n = c.createBufferSource(), ng = c.createGain(); n.buffer = this.m.bank.now('loop:pink'); n.loop = true; ng.gain.setValueAtTime(k.breath * 1.5, t); ng.gain.linearRampToValueAtTime(k.breath * 0.5, t + dur * 0.4); ng.gain.linearRampToValueAtTime(k.breath * 1.1, end); n.connect(ng).connect(mix); srcs.push(n); nodes.push(n, ng);
    for (const s of srcs) { s.start(t); s.stop(end + 0.1); } n.onended = () => { for (const x of nodes) x.disconnect(); };
    this.until = t + dur; this.cur = { g: out, stop: end, kill: () => { const at = c.currentTime + 1; for (const s of srcs) s.stop(Math.min(at, end + 0.1)); } };
  }
}
