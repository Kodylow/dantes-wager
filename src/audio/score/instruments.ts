import { hash, loudness, seeded, type Buf } from '../sfx/dsp.ts';
import type { Inst } from './craft.ts';

/** Ensembles are built once in an OfflineAudioContext, off the main thread, and kept as short stereo loops, so playing a note costs one buffer source and one gain. */
const LOOP = 5, FADE = 1, PRE = 0.4;
/** Loops are long and hold nothing above 11 kHz; struck sounds are short and keep their edge. */
const rateOf = (i: Inst) => LOOPED.has(i) ? 24000 : 48000;
export interface Sample { b: AudioBuffer; loop: boolean; root: number }
const LOOPED = new Set<Inst>(['choir_u', 'choir_o', 'choir_a', 'choir_ice', 'strings', 'organ', 'brass', 'trem', 'solo', 'reed']);
const STEP: Partial<Record<Inst, number>> = { bell: 7, bell_major: 7, glass: 7, harp: 7, organ: 5 }, FIXED: Partial<Record<Inst, number>> = { doum: 45, tak: 45, wing: 39, taiko: 45, anvil: 45, tam: 45 };
export const anchor = (i: Inst, m: number) => FIXED[i] ?? Math.round(m / (STEP[i] ?? 4)) * (STEP[i] ?? 4);
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** Formants: [Hz, dB, bandwidth]. */
const VOWEL: Record<string, [number, number, number][]> = {
  choir_a: [[650, 0, 120], [1080, -4, 150], [2650, -8, 200], [2900, -9, 220], [3250, -16, 230]],
  choir_o: [[400, 0, 110], [800, -6, 140], [2600, -13, 190], [2800, -15, 210], [3000, -22, 220]],
  choir_u: [[340, 0, 100], [680, -9, 140], [2700, -20, 190], [2900, -22, 210], [3300, -28, 210]],
};
VOWEL.choir_ice = [[330, 0, 110], [700, -13, 120], [2700, -21, 160], [3300, -26, 180]];

function noise(c: BaseAudioContext, sec: number, seed: number) { const r = seeded(seed), b = c.createBuffer(2, Math.ceil(sec * c.sampleRate), c.sampleRate); for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); for (let i = 0; i < x.length; i++) x[i] = r() * 2 - 1; } const s = c.createBufferSource(); s.buffer = b; return s; }
const gain = (c: BaseAudioContext, v: number) => { const g = c.createGain(); g.gain.value = v; return g; };
const filter = (c: BaseAudioContext, type: BiquadFilterType, f: number, q = 0.7, db = 0) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.gain.value = db; return x; };
const pan = (c: BaseAudioContext, v: number) => { const p = c.createStereoPanner(); p.pan.value = v; return p; };

/** One player: an oscillator that wanders in pitch the way a held human note does. */
function player(c: OfflineAudioContext, wave: PeriodicWave, f: number, r: () => number, o: { spread: number; vib: number; drift: number }) {
  const s = c.createOscillator(); s.setPeriodicWave(wave); s.frequency.value = f; s.detune.value = (r() * 2 - 1) * o.spread;
  for (const [rate, depth] of [[4.5 + 1.4 * r(), o.vib * (0.6 + 0.8 * r())], [0.17 + 0.3 * r(), o.drift], [0.6 + 0.9 * r(), o.drift * 0.6]]) { const l = c.createOscillator(); l.frequency.value = rate; l.connect(gain(c, depth)).connect(s.detune); l.start(r() * 0.2); }
  s.start(r() * 0.05); return s;
}
function wave(c: BaseAudioContext, n: number, amp: (h: number) => number, r: () => number) { const a = new Float32Array(n + 1), b = new Float32Array(n + 1); for (let h = 1; h <= n; h++) { const p = r() * 6.2832, v = amp(h); a[h] = v * Math.cos(p); b[h] = v * Math.sin(p); } return c.createPeriodicWave(a, b); }

const PARTIALS: Partial<Record<Inst, [number, number, number][]>> = { // [ratio, amplitude, seconds to 1/e]
  bell: [[0.5, 0.5, 2.6], [1, 0.8, 1.7], [1.19, 0.5, 1.4], [1.5, 0.22, 1], [2, 1, 1.1], [2.52, 0.18, 0.6], [2.67, 0.2, 0.55], [3.01, 0.35, 0.5], [4.1, 0.25, 0.3], [5.4, 0.15, 0.16]],
  bell_major: [[0.5, 0.45, 2.6], [1, 0.8, 1.7], [1.25, 0.4, 1.4], [1.5, 0.3, 1.1], [2, 1, 1.1], [2.5, 0.2, 0.7], [3, 0.35, 0.5], [4, 0.2, 0.3]],
  glass: [[1, 1, 1.5], [2.32, 0.1, 0.7], [4.25, 0.05, 0.3], [1.003, 0.6, 1.5]],
  doum: [[1, 1, 0.2], [1.59, 0.4, 0.09], [2.14, 0.25, 0.06], [2.65, 0.15, 0.045]], tak: [[3.6, 0.5, 0.05], [5.1, 0.4, 0.035], [7.7, 0.35, 0.025]],
  wing: [[0.5, 1, 0.7], [0.79, 0.4, 0.4]],
  /** A skin two metres across: the pitch is mostly in the belly. */
  taiko: [[0.5, 0.8, 0.3], [0.8, 0.6, 0.2], [1.13, 0.55, 0.15], [1.47, 0.4, 0.11], [2.05, 0.3, 0.08], [2.9, 0.2, 0.06]],
  anvil: [[7.1, 1, 0.42], [11.3, 0.7, 0.3], [16.9, 0.5, 0.2], [23.4, 0.3, 0.11], [31.2, 0.2, 0.07]],
  /** Plucked a fifth of the way along the string, so every fifth partial is missing. */
  harp: Array.from({ length: 12 }, (_, k): [number, number, number] => [k + 1, Math.abs(Math.sin(Math.PI * (k + 1) / 5)) / (k + 1) ** 0.9, 1.25 / (k + 1) ** 0.75]),
  /** A great bronze disc: low notes at once, then the shimmer blooms and dies first. */
  tam: Array.from({ length: 26 }, (_, k): [number, number, number] => { const x = 0.62 * 1.137 ** k * (1 + 0.03 * Math.sin(k * 7.3)); return [x, 1 / (1 + k * 0.07), 2.6 / (1 + 0.16 * k)]; }),
};
const LEN: Partial<Record<Inst, number>> = { bell: 6, bell_major: 6, glass: 5, doum: 1, tak: 0.4, wing: 3, taiko: 2.2, anvil: 1.8, harp: 4, tam: 7 };
/** Seconds until a struck partial is at its loudest. */
const bloom = (i: Inst, ratio: number) => i === 'wing' ? 0.35 : i === 'glass' ? 0.012 : i === 'tam' ? 0.004 + 0.05 * ratio : 0.003;
/** The scrape or skin in a struck sound: [Hz, Q, level, attack, decay]. */
const STRIKE: Partial<Record<Inst, [number, number, number, number, number]>> = { wing: [190, 0.6, 2.2, 0.5, 0.45], doum: [420, 0.7, 0.7, 0.003, 0.03], tak: [2300, 0.8, 0.9, 0.002, 0.022], taiko: [620, 0.45, 2.2, 0.003, 0.045], anvil: [4200, 0.7, 0.5, 0.002, 0.012], harp: [1900, 0.8, 0.12, 0.002, 0.01], tam: [700, 0.4, 0.5, 0.02, 0.5] };

async function build(i: Inst, m: number): Promise<Sample> {
  const RATE = rateOf(i), loop = LOOPED.has(i), len = loop ? PRE + LOOP + FADE : LEN[i]!, c = new OfflineAudioContext(2, Math.ceil(len * RATE), RATE), r = seeded(hash(i + m)), f = hz(m), top = Math.max(1, Math.floor(RATE * 0.46 / f)), out = gain(c, 0.1); out.connect(c.destination);
  if (i.startsWith('choir')) {
    const ice = i === 'choir_ice', size = m > 60 ? 1.14 : m > 48 ? 1 : 0.93, w = wave(c, Math.min(top, 90), h => h ** -1.05, r);
    for (let s = 0; s < 3; s++) { // Three sections of three singers, each section with its own throat and place.
      const mix = gain(c, 1), place = pan(c, (s - 1) * 0.6); place.connect(out); for (let k = 0; k < 3; k++) player(c, w, f, r, ice ? { spread: 5, vib: 1, drift: 3 } : { spread: 11, vib: 17, drift: 7 }).connect(gain(c, 0.8 + 0.4 * r())).connect(mix);
      const air = noise(c, len, 31 + s); air.connect(gain(c, ice ? 0.05 : 0.03)).connect(mix); air.start(); const throat = size * (0.95 + 0.05 * s);
      for (const [F, db, bw] of VOWEL[i]) mix.connect(filter(c, 'bandpass', F * throat, F / bw * 0.8)).connect(gain(c, 10 ** (db / 20))).connect(place); mix.connect(filter(c, 'lowpass', 300, 0.5)).connect(gain(c, 0.12)).connect(place);
    }
  } else if (i === 'strings') {
    const w = wave(c, Math.min(top, 80), h => 1 / h * (1 + 0.5 * Math.cos(h * 0.9)), r), body = gain(c, 1); let x: AudioNode = body; for (const [F, q, db] of [[95, 1.2, -2], [240, 1.5, 3], [480, 2, 3], [1200, 1, -4], [2600, 1.2, 6]]) x = x.connect(filter(c, 'peaking', F, q, db)); x.connect(filter(c, 'lowpass', Math.min(7000, 1900 + 9 * f), 0.5)).connect(out);
    for (let k = 0; k < 6; k++) player(c, w, f, r, { spread: 8, vib: 7, drift: 6 }).connect(pan(c, (k - 2.5) / 4)).connect(body); const bow = noise(c, len, 7); bow.connect(filter(c, 'bandpass', 1700, 0.6)).connect(gain(c, 0.05)).connect(body); bow.start();
  } else if (i === 'brass') {
    // Four horns and trombones, closed above 1.5 kHz as if heard down a gallery. Louder notes are opened by the score, not here.
    const w = wave(c, Math.min(top, 60), h => h ** -0.55 / (1 + (h * f / 1500) ** 2.4), r); let x: AudioNode = gain(c, 1); const body = x; for (const [F, q, db] of [[260, 1, 2], [560, 1.3, 4], [1250, 1.4, 3]]) x = x.connect(filter(c, 'peaking', F, q, db)); x.connect(filter(c, 'highpass', 45, 0.6)).connect(out);
    for (let k = 0; k < 4; k++) player(c, w, f, r, { spread: 6, vib: 2, drift: 4 }).connect(pan(c, (k - 1.5) / 2.6)).connect(body); const air = noise(c, len, 13); air.connect(filter(c, 'bandpass', 900, 0.7)).connect(gain(c, 0.012)).connect(body); air.start();
  } else if (i === 'trem') {
    // Each bow shakes in its own time: the edge of the seat.
    const w = wave(c, Math.min(top, 70), h => 1 / h * (1 + 0.4 * Math.cos(h * 1.3)), r), body = gain(c, 1); body.connect(filter(c, 'peaking', 2300, 1, 4)).connect(filter(c, 'lowpass', Math.min(6500, 1800 + 8 * f), 0.5)).connect(out);
    for (let k = 0; k < 6; k++) { const g = gain(c, 0.55), l = c.createOscillator(); l.type = 'triangle'; l.frequency.value = 10.5 + 2.6 * r(); l.connect(gain(c, 0.45)).connect(g.gain); l.start(r() * 0.09); player(c, w, f, r, { spread: 9, vib: 0, drift: 6 }).connect(g).connect(pan(c, (k - 2.5) / 3)).connect(body); }
  } else if (i === 'solo') {
    // One person, close, never quite steady. A second, fainter, is the same voice coming back off the rock.
    const w = wave(c, Math.min(top, 80), h => h ** -1.15, r), size = m > 57 ? 1.16 : 1; for (const [a, p] of [[1, -0.08], [0.22, 0.7]]) { const mix = gain(c, a), place = pan(c, p); place.connect(out); player(c, w, f, r, { spread: a === 1 ? 0 : 6, vib: 21, drift: 5 }).connect(mix); const air = noise(c, len, 41); air.connect(gain(c, 0.035)).connect(mix); air.start(); for (const [F, db, bw] of [[520, 0, 110], [960, -5, 130], [2750, -10, 180], [3150, -13, 200]]) mix.connect(filter(c, 'bandpass', F * size, F / bw * 0.8)).connect(gain(c, 10 ** (db / 20))).connect(place); mix.connect(filter(c, 'lowpass', 340, 0.5)).connect(gain(c, 0.2)).connect(place); }
  } else if (i === 'reed') {
    // Shawm and bladder pipe: all nose.
    const w = wave(c, Math.min(top, 60), h => (h % 2 ? 1 : 0.7) * h ** -0.35 / (1 + (h * f / 2600) ** 2), r), body = gain(c, 1); body.connect(filter(c, 'peaking', 1150, 2.2, 9)).connect(filter(c, 'peaking', 380, 1.5, -5)).connect(filter(c, 'lowpass', 4200, 0.6)).connect(out);
    for (let k = 0; k < 2; k++) player(c, w, f, r, { spread: 9, vib: 9, drift: 8 }).connect(pan(c, k - 0.5)).connect(body);
  } else if (i === 'organ') {
    for (const [ratio, a, h] of [[1, 1, 12], [1.001, 0.5, 8], [2, 0.5, 8], [3, 0.16, 5], [4, 0.2, 4], [0.5, 0.4, 3]]) { const s = player(c, wave(c, Math.max(1, Math.min(h, Math.floor(top / ratio))), n => n ** -1.4, r), f * ratio, r, { spread: 1.5, vib: 0, drift: 0.7 }); s.connect(gain(c, a)).connect(pan(c, r() * 0.8 - 0.4)).connect(out); }
    const wind = noise(c, len, 5); wind.connect(filter(c, 'bandpass', 900, 0.5)).connect(gain(c, 0.012)).connect(out); wind.start();
  } else {
    const drum = i === 'doum' || i === 'tak' || i === 'wing' || i === 'taiko', up0 = i === 'wing' ? 0.35 : 0.012;
    for (const [ratio, a, tau] of PARTIALS[i]!) { if (f * ratio > RATE * 0.45) continue; for (const side of drum ? [0] : [-1, 1]) { const s = c.createOscillator(), g = gain(c, 0), F = f * ratio * (1 + side * 0.0006); s.frequency.setValueAtTime(F * (drum && i !== 'tak' ? 1.35 : 1), 0); if (drum) s.frequency.setTargetAtTime(F, 0, 0.03); g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(a, bloom(i, ratio)); g.gain.setTargetAtTime(0, Math.max(up0, bloom(i, ratio)), tau * (drum || FIXED[i] ? 1 : (72 / Math.max(48, m)))); s.connect(g).connect(pan(c, side * 0.5)).connect(out); s.start(); } }
    if (i !== 'glass') { const s = noise(c, len, 9), g = gain(c, 0), [F, q, a, up, tau] = STRIKE[i] ?? [3200, 0.7, 0.1, 0.002, 0.012]; g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(a, up); g.gain.setTargetAtTime(0, up, tau); s.connect(filter(c, 'bandpass', F, q)).connect(g).connect(out); s.start(); }
  }
  const raw = await c.startRendering(), n = loop ? LOOP * RATE : raw.length, b = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: RATE }), ch: Buf[] = [];
  for (let k = 0; k < 2; k++) { const x = raw.getChannelData(k); let y: Buf; if (loop) { const p = PRE * RATE, X = FADE * RATE; y = x.slice(p, p + n) as Buf; for (let j = 0; j < X; j++) { const u = j / X * Math.PI / 2; y[j] = x[p + j] * Math.sin(u) + x[p + n + j] * Math.cos(u); } } else { y = x.slice() as Buf; const T = Math.floor(0.05 * RATE); for (let j = 0; j < T; j++) y[n - 1 - j] *= j / T; } ch.push(y); }
  // Every sample leaves here equally loud, so a velocity means the same thing in every register.
  const loud = Math.max(loudness(ch[0], RATE, loop ? 1 : 0.1), loudness(ch[1], RATE, loop ? 1 : 0.1)), g = 10 ** (((loop ? -20 : -17) - loud) / 20); ch.forEach((y, k) => { for (let j = 0; j < y.length; j++) y[j] *= g; b.copyToChannel(y, k); });
  return { b, loop, root: m };
}

const cache = new Map<string, Sample>(), asked = new Map<string, Promise<void>>(), line: (() => void)[] = []; let busy = 0;
const slot = () => new Promise<void>(go => { if (busy < 2) { busy++; go(); } else line.push(go); }), free = () => { const next = line.shift(); if (next) next(); else busy--; };
export const sample = (i: Inst, m: number) => cache.get(i + anchor(i, m));
export function want(i: Inst, m: number): Promise<void> {
  const a = anchor(i, m), key = i + a; let p = asked.get(key); if (!p) asked.set(key, p = slot().then(() => build(i, a)).then(s => { cache.set(key, s); }, e => { console.warn('music: no', key, e); }).finally(free)); return p;
}

/** A large stone room. Highs die first; the first reflections arrive late, because the walls are far away. */
export function hall(c: BaseAudioContext, sec = 3): AudioBuffer {
  const sr = c.sampleRate, n = Math.floor(sec * sr), b = c.createBuffer(2, n, sr), r = seeded(1300);
  for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); let lp = 0, hp = 0; for (let i = Math.floor(0.028 * sr); i < n; i++) { const t = i / sr, a = 0.45 * Math.exp(-t * 1.6) + 0.035; lp += a * ((r() * 2 - 1) - lp); hp += 0.012 * (lp - hp); x[i] = (lp - hp) * Math.exp(-t * 6.9 / sec) * Math.min(1, (t - 0.028) / 0.05) * Math.min(1, (n - i) / (0.1 * sr)) / Math.sqrt(a); } }
  return b;
}
