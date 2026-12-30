import type { Rnd } from '../sfx/dsp.ts';
import { MOTIF, type Mode, type Roots } from './theory.ts';

export type Inst = 'choir_u' | 'choir_o' | 'choir_a' | 'choir_ice' | 'strings' | 'organ' | 'brass' | 'trem' | 'solo' | 'reed' | 'bell' | 'bell_major' | 'glass' | 'harp' | 'doum' | 'tak' | 'taiko' | 'anvil' | 'tam' | 'wing';
/** bed: drone. song: the motif. pad: harmony. toll: bells. pulse: drum. drive: string ostinato. blaze: organ and full choir. war: brass and the great drums, only when it is worst. fury: wrath only. rage: a killing streak, and nothing else, brings it in. */
export const LAYERS = ['bed', 'song', 'pad', 'toll', 'pulse', 'drive', 'blaze', 'war', 'fury', 'rage'] as const;
export type Layer = typeof LAYERS[number];
export interface Note { /** Beats from the start of the line. */ t: number; d: number; m: number; v: number; i: Inst; l: Layer; pan?: number; /** Semitones slid by the end. */ bend?: number; /** Seconds. */ att?: number; rel?: number; /** Low-pass opening from the first Hz to the second over the note: how brass gets louder. */ cut?: [number, number] }
export interface Line { beats: number; notes: Note[] }

export interface Ctx { n: number; /** Degrees this line is moved by. */ d: number; /** Same for lines that rhyme. */ r: Rnd; /** Fresh each line. */ q: Rnd; at: number[]; s: Score; add: (o: Sung) => void }
export interface Sung extends Omit<Note, 'm' | 'l'> { deg: number; alt?: number; l?: Layer }
export interface Score {
  mode: Mode; /** MIDI note of the final. */ tonic: number; bpm: number; bar: number; durs: number[]; /** Beats of rest after the motif. */ gap: number;
  /** Pitch levels the rhymes may move to. */ palette: number[]; roots?: (n: number) => Roots; move?: (n: number) => number;
  song: (c: Ctx) => void; pad?: { i: Inst; v: number; oct: number; third?: boolean; when?: (n: number) => boolean };
  toll?: (c: Ctx) => void; bed?: number; /** One character a half-beat. D strong, d soft, t rim. */ drum: string; /** Degrees above the root, a half-beat each; null rests. */ drive: (number | null)[];
  organ?: number; /** Reverb, 0..1. */ wet: number; /** dB, set by measurement. */ trim: number; /** Quietest and loudest the score will let intensity be. */ floor?: (n: number) => number; ceil?: number; motif?: number[];
  /** Which drums read `drum`. Default frame. */ kit?: Kit; /** Brass in the war layer, 0..1. */ brass?: number; /** Who sings the tune when it blazes. */ herald?: Inst; /** Shaking strings under the drive, 0..1. */ trem?: number;
  /** Lines when the tune falls silent and only the place is heard, so an hour of walking does not wear it out. */ tacet?: (n: number) => boolean;
}
export type Kit = 'frame' | 'war' | 'iron' | 'bone';
/** Drum letters, by kit: [instrument, strength]. */
export const KIT: Record<Kit, Record<'D' | 'd' | 't', [Inst, number]>> = {
  frame: { D: ['doum', 0.9], d: ['doum', 0.5], t: ['tak', 0.42] }, war: { D: ['taiko', 0.66], d: ['taiko', 0.38], t: ['tak', 0.45] },
  iron: { D: ['taiko', 0.66], d: ['doum', 0.45], t: ['anvil', 0.3] }, bone: { D: ['doum', 0.6], d: ['tak', 0.5], t: ['tak', 0.32] },
};

/** Sing the motif. `from` delays the entry; `keep` drops notes; `deg` moves it. */
export const sing = (c: Ctx, i: Inst, v: number, o: { deg?: number; from?: number; rate?: number; tune?: number[]; pan?: number; l?: Layer; legato?: number; keep?: (k: number) => boolean; bend?: (k: number) => number; att?: number; rel?: number } = {}) => {
  const tune = o.tune ?? MOTIF, k = o.rate ?? 1; tune.forEach((g, j) => { if (o.keep && !o.keep(j)) return; c.add({ t: (o.from ?? 0) + c.at[j] * k, d: c.s.durs[j] * k * (o.legato ?? 1.02), deg: g + c.d + (o.deg ?? 0), v: v * (j === 0 || j === 3 ? 1 : j === 6 ? 0.92 : 0.84), i, pan: o.pan, l: o.l, bend: o.bend?.(j), att: o.att, rel: o.rel }); });
};
export const tollOn = (deg: number, v: number, every = 1, i: Inst = 'bell') => (c: Ctx) => { if (c.n % every === 0) c.add({ t: 0, d: 8, deg: deg + c.d, v, i, l: 'toll' }); };
