import { Music } from '../music.ts';
import type { Note } from './craft.ts';
import { compose, scoreOf } from './scores.ts';
import type { Scene } from '../../story/types.ts';
import { SCENES } from '../../story/index.ts';
import { score } from './scenes.ts';
import { want } from './instruments.ts';
import { Biquad, type Buf } from '../sfx/dsp.ts';

/** `held` leaves out struck instruments, whose attacks are meant, so that any edge left over is a click. */
/** Ears for someone who cannot hear: render a level offline, then measure it. Driven by check.mjs. */
interface Cue { t: number; intensity: number; wrath?: boolean; cutscene?: boolean; level?: string; /** The page hangs: nobody calls update. */ stall?: boolean }
const SR = 48000;
/** An error while the render is paused must be heard, and must not leave it paused for ever. */
const lost = (e: unknown) => console.error(String(e));

export async function render(id: string, sec: number, cues: Cue[], held = false) {
  const c = new OfflineAudioContext(2, sec * SR, SR), m = new Music(c as unknown as AudioContext, c.destination); if (held) { const raw = m as unknown as { note: (x: Note, ...rest: unknown[]) => void }, note = raw.note.bind(m); raw.note = (x, ...rest) => { if (!/doum|tak|bell|glass|wing|harp|taiko|anvil|tam/.test(x.i)) note(x, ...rest); }; } m.level(id); await m.ready;
  let count = 0; const make = c.createBufferSource.bind(c); c.createBufferSource = () => { count++; return make(); };
  const step = 0.05, seen = new Set<Cue>(); for (let t = 0; t < sec - 0.1; t += step) void c.suspend(t).then(async () => { const q = cues.findLast(x => t >= x.t) ?? cues[0]; if (q.level && !seen.has(q)) { seen.add(q); m.level(q.level); await m.ready; } if (!q.stall) m.update({ intensity: q.intensity, wrath: !!q.wrath, cutscene: !!q.cutscene }, step); }).catch(lost).then(() => c.resume());
  const w = performance.now(), b = await c.startRendering(); return { b, load: (performance.now() - w) / 1000 / sec, notes: count / sec };
}

/** A cutscene's music alone, cut as the game cuts it. `skip` jumps on after that many seconds of each shot. */
export async function film(s: Scene, level: string, skip = 0) {
  const T = scoreOf(level).tonic, cuts: number[] = []; let t = 0.5; for (const x of s.shots) { cuts.push(t); t += skip ? Math.min(skip, x.dur) : x.dur; } const sec = t + (s.choice ? 6 : 3); if (s.choice) cuts.push(t);
  for (let i = 0; i <= s.shots.length; i++) await Promise.all(score(s, i, T).map(x => want(x.i, x.m)));
  const c = new OfflineAudioContext(2, sec * SR, SR), m = new Music(c as unknown as AudioContext, c.destination); m.level(level); await m.ready; let i = -1, over = false;
  for (let u = 0; u < sec - 0.1; u += 0.05) void c.suspend(u).then(async () => { if (u >= cuts[i + 1]) { i++; m.scene(s, i); await 0; await 0; } if (!s.choice && u >= t && !over) { over = true; m.scene(null); } m.update({ intensity: 0, wrath: false, cutscene: !over }, 0.05); }).catch(lost).then(() => c.resume());
  return { b: await c.startRendering(), cuts, load: 0, notes: 0 };
}

function fft(re: Float64Array, im: Float64Array) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let L = 2; L <= n; L <<= 1) { const a = -2 * Math.PI / L; for (let i = 0; i < n; i += L) for (let k = 0; k < L / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + L / 2, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } } }

export function measure(b: AudioBuffer, from = 0, to = b.duration) {
  const L = b.getChannelData(0).slice(from * SR, to * SR) as Buf, R = b.getChannelData(1).slice(from * SR, to * SR) as Buf; let peak = 0, dc = 0, bad = 0, side = 0, mid = 0;
  const kw = [L, R].map(x => { const h = new Biquad('hp', SR, 38, 0.5), s = new Biquad('shelf', SR, 1500, 0.7); return x.map(v => s.run(h.run(v))); }), hop = SR / 10, e: number[] = [];
  for (let i = 0; i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); dc += L[i] + R[i]; if (!Number.isFinite(L[i] + R[i])) bad++; mid += (L[i] + R[i]) ** 2; side += (L[i] - R[i]) ** 2; }
  for (let i = 0; i + 4 * hop <= L.length; i += hop) { let a = 0; for (let j = i; j < i + 4 * hop; j++) a += kw[0][j] ** 2 + kw[1][j] ** 2; e.push(a / (4 * hop)); }
  const lu = (x: number) => -0.69 + 10 * Math.log10(x + 1e-12), mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length), g1 = e.filter(x => lu(x) > -70), rel = lu(mean(g1)) - 10, lufs = lu(mean(g1.filter(x => lu(x) > rel))), srt = e.map(lu).sort((a, b) => a - b);
  // Clicks: samples hold nothing above 12 kHz, so energy up there is a discontinuity.
  const h1 = new Biquad('hp', SR, 15000, 0.7), h2 = new Biquad('hp', SR, 15000, 0.7), hf: number[] = []; for (let i = 0; i < L.length; i += 240) { let p = 0; for (let j = i; j < Math.min(L.length, i + 240); j++) p = Math.max(p, Math.abs(h2.run(h1.run(L[j])))); hf.push(p); } const click = 20 * Math.log10(Math.max(...hf.slice(2)) + 1e-9), clickAt = from + hf.indexOf(Math.max(...hf.slice(2))) * 0.005;
  const spike = click - 20 * Math.log10([...hf].sort((a, b) => a - b)[Math.floor(hf.length * 0.98)] + 1e-9); const N = 16384, re = new Float64Array(N), im = new Float64Array(N), chroma = new Array<number>(12).fill(0), prev = new Float64Array(N / 2), rough: number[] = [], cent: number[] = [], flux: number[] = [], frames: number[][] = [], bands = [0, 0, 0, 0];
  for (let i = 0; i + N <= L.length; i += SR / 4) {
    for (let j = 0; j < N; j++) { re[j] = (L[i + j] + R[i + j]) * (0.5 - 0.5 * Math.cos(2 * Math.PI * j / N)); im[j] = 0; } fft(re, im); const mag = new Float64Array(N / 2); let top = 0, num = 0, den = 0, fl = 0; for (let k = 4; k < N / 2; k++) { mag[k] = Math.hypot(re[k], im[k]); top = Math.max(top, mag[k]); const f = k * SR / N, p = mag[k] ** 2; num += f * p; den += p; fl += Math.max(0, mag[k] - prev[k]); prev[k] = mag[k]; bands[f < 150 ? 0 : f < 600 ? 1 : f < 2400 ? 2 : 3] += p; }
    if (top < 1e-3) continue; const pk: [number, number][] = []; for (let k = 5; k < 3000 * N / SR; k++) if (mag[k] > mag[k - 1] && mag[k] >= mag[k + 1] && mag[k] > top * 0.03) pk.push([k * SR / N, mag[k]]); pk.sort((a, b) => b[1] - a[1]); pk.length = Math.min(pk.length, 24);
    let d = 0, t = 0; const fr = new Array<number>(12).fill(0); pk.forEach(([f, a], x) => { t += a * a; fr[((Math.round(12 * Math.log2(f / 440)) % 12) + 21) % 12] += a; for (let y = 0; y < x; y++) { const [g, h] = pk[y], lo = Math.min(f, g), s = 0.24 / (0.021 * lo + 19) * Math.abs(f - g); d += a * h * (Math.exp(-3.5 * s) - Math.exp(-5.75 * s)); } });
    rough.push(d / t); cent.push(num / den); flux.push(fl / top); const sum = fr.reduce((a, v) => a + v, 0); fr.forEach((v, k) => chroma[k] += v / sum); frames.push(fr.map(v => v / sum));
  }
  const cs = chroma.map(v => v / frames.length), bt = bands.reduce((a, v) => a + v, 0);
  return { lufs, peak: 20 * Math.log10(peak), p10: srt[Math.floor(srt.length * 0.1)], p95: srt[Math.floor(srt.length * 0.95)], dc: dc / 2 / L.length, bad, click, clickAt, spike, rough: mean(rough), rough95: rough.sort((a, b) => a - b)[Math.floor(rough.length * 0.95)] ?? 0, centroid: mean(cent), flux: mean(flux), width: side / mid, bands: bands.map(v => v / bt), chroma: cs, moving: mean(frames.slice(8).map((f, i) => f.reduce((s, v, k) => s + Math.abs(v - frames[i][k]), 0) / 2)) };
}

/** What roughness means: known chords, sung by the same choir, measured by the same ruler. */
export async function ruler() {
  const { sample, want } = await import('./instruments.ts'), out: Record<string, number> = {};
  for (const [name, ms] of Object.entries({ fifth: [50, 57, 62], minor: [50, 57, 62, 65], tritone: [50, 56, 62], cluster: [50, 51, 52, 53, 57, 58] })) { await Promise.all(ms.map(m => want('choir_o', m))); const c = new OfflineAudioContext(2, 4 * SR, SR); for (const m of ms) { const x = sample('choir_o', m)!, s = c.createBufferSource(); s.buffer = x.b; s.loop = true; s.playbackRate.value = 2 ** ((m - x.root) / 12); s.connect(c.destination); s.start(0, m % 5); } out[name] = measure(await c.startRendering()).rough; }
  return out;
}
export const wav = (b: AudioBuffer) => { const n = b.length, o = new Int16Array(n * 2), L = b.getChannelData(0), R = b.getChannelData(1); for (let i = 0; i < n; i++) { o[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; o[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; } let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
Object.assign(window, { M: { render, measure, ruler, compose, scoreOf, wav, film, SCENES } });
