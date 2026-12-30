import { bell, Biquad, Clip, finish, hash, seamless, seeded, VOWEL, type Buf } from './dsp.ts';
import { FOLEY, type Recipe } from './foley.ts';
import { COMBAT } from './combat.ts';
import { WORLD } from './world.ts';
import { BEASTS } from './beasts.ts';
import { WEIGHTS } from './blows.ts';
import { ASTERION } from './asterion.ts';
import { FALL } from './geryon-fall.ts';
import { CHARON } from './charon.ts';
import { MINOS } from './minos.ts';
import { WORM } from './worm.ts';
import { NIMROD } from './nimrod.ts';
import { CACUS } from './cacus.ts';
import { RIVALS } from './rivals.ts';
import INDEX from '../takes/index.json' with { type: 'json' };

export const RECIPES: Record<string, Recipe> = { ...FOLEY, ...COMBAT, ...WORLD, ...BEASTS, ...WEIGHTS, ...NIMROD, ...ASTERION, ...MINOS, ...CHARON, ...WORM, ...FALL, ...CACUS, ...RIVALS };
/** Where each recorded take lies in public/assets/sound/takes.flac: [start, length] in seconds. */
export const CUTS = INDEX as unknown as Record<string, [number, number][]>;
export type LoopName = 'pink' | 'brown' | 'white' | 'crackle' | 'rain' | 'boil' | 'grind' | 'pant';
/** Loop bodies: seconds, loudness, and one channel of sound. Left and right are drawn separately, which is what makes them wide. */
const LOOPS: Record<LoopName, { dur: number; db: number; make: (c: Clip) => void }> = {
  white: { dur: 4, db: -20, make: c => { for (let i = 0; i < c.out.length; i++) c.out[i] = c.rnd() * 2 - 1; } },
  pink: { dur: 9, db: -20, make: c => { let a = 0, b = 0, d = 0; for (let i = 0; i < c.out.length; i++) { const w = c.rnd() * 2 - 1; a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; d = 0.57 * d + w * 1.0527; c.out[i] = a + b + d + w * 0.1848; } } },
  brown: { dur: 11, db: -20, make: c => { let a = 0; for (let i = 0; i < c.out.length; i++) c.out[i] = a = a * 0.998 + (c.rnd() * 2 - 1) * 0.05; c.filter('hp', 48, 0.6); } },
  crackle: { dur: 8, db: -24, make: c => { c.noise({ dur: 8, kind: 'lp', f: 260, amp: 0.05, rough: 8, env: () => 1 }); c.grains({ dur: 7.9, n: 150, f: [900, 6500], tau: [0.0006, 0.003], amp: 1, noisy: 1 }); c.grains({ dur: 7.9, n: 14, f: [300, 1400], tau: [0.003, 0.009], amp: 1.6, noisy: 1 }); } },
  grind: { dur: 5, db: -20, make: c => { c.noise({ dur: 5, kind: 'lp', f: 240, poles: 2, amp: 0.6, rough: 9, env: () => 1 }); c.noise({ dur: 5, f: 620, q: 1, amp: 0.3, rough: 30, env: () => 1 }); c.grains({ dur: 4.95, n: 260, f: [200, 2400], tau: [0.003, 0.011], amp: 0.8, noisy: 1 }); } },
  /** Four breaths of something large running. Both ears hear the same animal, so the seed difference is only texture. */
  pant: { dur: 2.4, db: -20, make: c => { for (let i = 0; i < 4; i++) { c.throat({ at: i * 0.5, dur: 0.28, amp: 1.5, f0: u => 62 + 22 * u, v0: VOWEL.o, v1: VOWEL.a, breath: 0.6, rough: 2, env: u => Math.sin(Math.PI * u) }); c.noise({ at: i * 0.5 + 0.28, dur: 0.2, f: [1500, 900], q: 1, amp: 0.12, env: bell }); } } },
  rain: { dur: 6, db: -22, make: c => { c.noise({ dur: 6, f: 3800, q: 0.4, amp: 0.12, env: () => 1 }); c.grains({ dur: 5.95, n: 900, f: [700, 6500], tau: [0.0008, 0.004], amp: 0.8, noisy: 1 }); c.grains({ dur: 5.95, n: 90, f: [250, 900], tau: [0.004, 0.012], amp: 0.8 }); } },
  boil: { dur: 8, db: -23, make: c => { for (let i = 0; i < 230; i++) { const f = c.r(80, 420); c.tone({ at: c.rnd() * 7.8, dur: 0.14, f: [f, f * c.r(1.6, 2.6)], amp: c.rnd() ** 2, env: u => Math.sin(Math.PI * u) * u }); } c.noise({ dur: 8, kind: 'lp', f: 320, amp: 0.04, rough: 10, env: () => 1 }); } },
};

/** Everything is drawn at this rate, whatever the device runs at: buffers can then be made before a context exists. */
export const RATE = 48000;
/** `clip:<name>#<take>`, `loop:<name>` or `room:<seed>:<Space as JSON>`. Pure: a key always gives the same samples, on any thread. */
export function render(key: string): Buf[] {
  const i = key.indexOf(':'), kind = key.slice(0, i), rest = key.slice(i + 1);
  if (kind === 'loop') { const l = LOOPS[rest as LoopName]; return [1, 2].map(s => { const c = new Clip(RATE, l.dur, seeded(hash(rest) + s)); l.make(c); return finish(seamless(c.out, RATE * 0.4), RATE, l.db, true); }); }
  if (kind === 'room') { const j = rest.indexOf(':'); return impulse(JSON.parse(rest.slice(j + 1)) as Space, +rest.slice(0, j)); }
  const [name, take] = rest.split('#'); return name === 'parry' ? [draw('parry_l', 0), draw('parry_r', 0)] : [draw(name, +take)];
}
export function draw(name: string, take: number): Buf { const r = RECIPES[name], c = new Clip(RATE, r.dur, seeded(hash(name) + take * 7919)); r.make(c, take); return finish(c.out, RATE, r.db); }
export interface Drawn { key: string; ch: Buf[] }

/** Holds every buffer once drawn. A worker draws ahead of need from the moment the game loads; anything wanted sooner is drawn on the spot. */
export class Bank {
  private got = new Map<string, AudioBuffer>(); private last = new Map<string, number>(); private rnd = seeded(77); private worker: Worker | null = null; private asked = new Set<string>(); private waiting = new Map<string, ((b: AudioBuffer) => void)[]>();
  /** `ahead` false draws everything on this thread, which offline rendering needs to be repeatable. */
  constructor(ahead = true) {
    if (!ahead || typeof Worker === 'undefined') return;
    try { this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); this.worker.onmessage = (e: MessageEvent<Drawn>) => { this.keep(e.data.key, e.data.ch); }; this.worker.onerror = () => { this.worker = null; for (const k of [...this.waiting.keys()]) this.now(k); }; } catch { this.worker = null; }
  }
  /** True once the recordings are in. Until then, or if they cannot be fetched, blows fall back on drawn sounds. */
  recorded = false; private fetching = false;
  async record(ctx: BaseAudioContext, url = new URL('assets/sound/takes.flac', document.baseURI).href) {
    if (this.recorded || this.fetching) return; this.fetching = true;
    try {
      const r = await fetch(url); if (!r.ok) throw new Error(`${r.status}`); const b = await ctx.decodeAudioData(await r.arrayBuffer()), sr = b.sampleRate, x = b.getChannelData(0);
      for (const [name, cuts] of Object.entries(CUTS)) cuts.forEach(([at, dur], k) => { const o = new AudioBuffer({ numberOfChannels: 1, length: Math.ceil(dur * sr), sampleRate: sr }), i = Math.round(at * sr); o.copyToChannel(x.slice(i, i + o.length), 0); this.got.set(`clip:${name}#${k}`, o); }); this.recorded = true;
    } catch (e) { console.warn('no recorded sounds', e); } this.fetching = false;
  }
  private keep(key: string, ch: Buf[]): AudioBuffer { let b = this.got.get(key); if (!b) { b = new AudioBuffer({ numberOfChannels: ch.length, length: ch[0].length, sampleRate: RATE }); ch.forEach((x, i) => b!.copyToChannel(x, i)); this.got.set(key, b); } const w = this.waiting.get(key); this.waiting.delete(key); w?.forEach(f => f(b!)); return b; }
  private ask(key: string) { if (!this.worker || this.got.has(key) || this.asked.has(key)) return; this.asked.add(key); this.worker.postMessage(key); }
  now(key: string): AudioBuffer { return this.got.get(key) ?? this.keep(key, render(key)); }
  /** Calls back at once if it is ready, else when it has been drawn. */
  later(key: string, f: (b: AudioBuffer) => void) { const b = this.got.get(key); if (b) return f(b); if (!this.worker) return f(this.now(key)); const w = this.waiting.get(key); if (w) w.push(f); else this.waiting.set(key, [f]); this.ask(key); }
  /** A take of a clip, never the same one twice running. With `idle`, gives null rather than draw it now. */
  get(name: string, idle = false): AudioBuffer | null {
    if (CUTS[name] && !this.recorded) return null; const n = CUTS[name]?.length ?? RECIPES[name]?.takes ?? 1, l = this.last.get(name); let k = n > 1 ? Math.floor(this.rnd() * (l === undefined ? n : n - 1)) : 0; if (n > 1 && l !== undefined && k >= l) k++;
    const key = `clip:${name}#${k}`; if (idle && this.worker && !this.got.has(key)) { this.ask(key); return null; } this.last.set(name, k); return this.now(key);
  }
  /** Draw these in the background, in this order. */
  warm(names: string[]) { for (const n of names) if (n === 'parry') this.ask('clip:parry#0'); else for (let k = 0; k < (RECIPES[n]?.takes ?? 0); k++) this.ask(`clip:${n}#${k}`); }
}

export interface Space { t60: number; pre: number; damp: number; wet: number; early: number }
/** Cavern impulse: scattered first reflections, then a tail whose highs die first. */
function impulse(s: Space, seed: number): Buf[] {
  const sr = RATE, n = Math.ceil((s.pre + s.t60 * 1.05) * sr);
  return [0, 1].map(ch => {
    const rnd = seeded(seed + ch * 101), x: Buf = new Float32Array(n), p = Math.round(s.pre * sr), k = Math.exp(-6.91 / (s.t60 * sr)), hiK = Math.exp(-6.91 / (s.t60 * s.damp * sr)), lo = new Biquad('lp', sr, 700, 0.5), hi = new Biquad('hp', sr, 700, 0.5), air = new Biquad('lp', sr, 7500, 0.6); let g = 1, h = 1;
    for (let i = p; i < n; i++) { const w = rnd() * 2 - 1, on = Math.min(1, (i - p) / (0.03 * sr)); x[i] = (lo.run(w) * 1.5 * g + air.run(hi.run(w)) * h) * on * 0.35; g *= k; h *= hiK; }
    for (let i = 0; i < 14; i++) { const t = p * 0.4 + rnd() ** 1.4 * 0.11 * sr; x[Math.floor(t)] += (rnd() < 0.5 ? -1 : 1) * s.early * (1 - i / 18) * (0.4 + rnd() * 0.6); }
    return x;
  });
}
