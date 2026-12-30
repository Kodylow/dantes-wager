import { hash, seeded } from '../sfx/dsp.ts';
import { BATTLES } from './battles.ts';
import { KIT, sing, tollOn, type Layer, type Line, type Note, type Inst, type Score, type Sung } from './craft.ts';
import { FALL, fifth, invert, MOTIF, pick, RETRO, rhyme, RISE, semis, starts, THEMES } from './theory.ts';

/** The final falls by a semitone at each circle, so that twelve levels down the way out begins an octave below the wood, on the note where the poem began. */
const tacet = (n: number) => n > 3 && n % 5 === 4;
export const SCORES: Record<string, Score> = {
  // Lost. The tune breaks off, doubles back, and never finds its last note. Now and then a horn answers from the hill, which is no nearer.
  wood: { mode: 'aeolian', tonic: 50, bpm: 58, bar: 6, durs: [3, 1, 2, 3, 1, 2, 6], gap: 6, palette: [0, -2, 2, -3], wet: 0.45, trim: 0.1, kit: 'war', brass: 0.8, trem: 0.4, tacet, drum: 'D..t.dD.d.t.', drive: [0, 0, 4, 0, 5, 4, 0, 0, 3, 0, 2, 1], bed: 0.8,
    song: c => { const turn = c.r() < 0.5; sing(c, 'strings', 0.8, { keep: j => j < 3, pan: -0.25 }); for (const [t, d, g] of turn ? [[8, 3, 2], [11, 1, 3], [12, 2, 2], [14, 4, 1]] : [[7, 3, 2], [10, 1, 3], [11, 5, 1]]) c.add({ t, d, deg: g + c.d, v: 0.7, i: 'strings', pan: -0.25 }); if (c.n % 3 === 2) for (const [t, d, g] of [[18, 3, 4], [21, 2, 5]]) c.add({ t, d, deg: g + c.d + 7, v: 0.42, i: 'brass', pan: 0.45, att: 0.4, rel: 1.4, cut: [300, 800] }); },
    pad: { i: 'choir_u', v: 0.34, oct: 0, when: n => n % 2 === 1 }, toll: c => { if (c.n % 4 === 3) c.add({ t: 12, d: 8, deg: 7, v: 0.22, i: 'bell' }); } },
  // Procession. The tune as plainchant in parallel fifths, over a march and a tolling bell.
  gate: { mode: 'phrygian', tonic: 49, bpm: 66, bar: 4, durs: [4, 2, 2, 4, 2, 2, 8], gap: 0, palette: [0, -1, -2], wet: 0.5, trim: -1.9, kit: 'war', brass: 1, tacet, drum: 'D...d.t.', drive: [0, null, 0, 4, 0, null, 5, 4], bed: 0.9, organ: 1,
    song: c => { if (c.n % 3 === 1) { sing(c, 'organ', 0.6, { deg: 0 }); return; } sing(c, 'choir_o', 0.75, { pan: -0.2 }); MOTIF.forEach((g, j) => c.add({ t: c.at[j], d: c.s.durs[j], deg: fifth(c.s.mode, g + c.d - 7), v: 0.55, i: 'choir_o', pan: 0.25 })); },
    pad: { i: 'strings', v: 0.3, oct: -7 }, toll: c => { for (let t = 0; t < 24; t += 8) c.add({ t, d: 8, deg: t === 16 ? 0 : 4, v: 0.34, i: 'bell', l: 'toll' }); for (let t = 0; t < 24; t += 4) c.add({ t, d: 1, deg: 0, v: 0.3, i: 'doum', l: 'toll' }); } },
  // Desire without hope. Whole and gentle, but the last note always lifts off its rest and hangs there.
  limbo: { mode: 'lydian', tonic: 48, bpm: 63, bar: 3, durs: [3, 1, 2, 3, 1, 2, 2], gap: 7, palette: [0, 1, -3, 4], wet: 0.6, trim: 0.3, brass: 0.4, tacet, drum: 'd....t', drive: [0, 4, 7, 9, 7, 4], bed: 0.55,
    song: c => { sing(c, 'choir_u', 0.7, { deg: 7, pan: 0.15, att: 0.5 }); c.add({ t: 14, d: 5, deg: 8 + c.d, v: 0.62, i: c.n % 3 === 1 ? 'solo' : 'choir_u', pan: 0.15, att: 0.6, rel: 2.5 }); if (rhyme(c.n) % 2) sing(c, 'strings', 0.3, { from: 6, pan: -0.4 }); },
    pad: { i: 'choir_u', v: 0.32, oct: 0 }, toll: c => { for (let t = 0; t < 18; t += 3) if (c.r() < 0.6) c.add({ t: t + pick(c.r, [0, 1, 2]), d: 4, deg: c.d + 7 + pick(c.r, t >= 6 && t < 9 ? [-2, 2, 5] : t >= 9 && t < 12 ? [-1, 1, 3] : [0, 4, 7]), v: 0.3, i: c.q() < 0.7 ? 'harp' : 'glass', pan: c.q() - 0.5, l: 'toll' }); } },
  // The wind, and two voices that cannot part: a canon that falls out in thirds, the sweetest and least free thing in Hell.
  lust: { mode: 'aeolian', tonic: 47, bpm: 152, bar: 6, durs: [3, 1, 2, 3, 1, 2, 6], gap: 6, palette: [0, 2, -2, -1], wet: 0.5, trim: -2.0, kit: 'war', brass: 0.9, trem: 0.5, tacet, drum: 'D..d.tD..t.d', drive: [0, 4, 7, 9, 7, 4, 0, 4, 7, 9, 7, 4], bed: 0.7,
    song: c => { if (c.n % 4 !== 3) { const two = c.n % 4 === 1 ? 'solo' : 'choir_o'; sing(c, two, 0.72, { deg: 7, pan: -0.35 }); sing(c, two, 0.62, { deg: 7, from: 6, pan: 0.35 }); } const top = 0.2 + 0.2 * c.r(); for (let k = 0; k < 24; k++) { const r = k < 6 ? 0 : k < 9 ? -2 : k < 12 ? -1 : 0, gust = Math.sin(Math.PI * k / 24) ** 1.5; c.add({ t: k, d: 1.1, deg: c.d + r + [0, 4, 7, 9, 7, 4][k % 6], v: 0.08 + top * gust, i: 'strings', att: 0.09, rel: 0.5, pan: 0.8 * Math.sin(k / 24 * 6.28) }); } },
    pad: { i: 'choir_u', v: 0.28, oct: 0, third: true } },
  // Three throats, one after another, each note sagging into the mire.
  gluttony: { mode: 'phrygian', tonic: 46, bpm: 54, bar: 5, durs: [3, 1, 1, 3, 1, 1, 5], gap: 10, palette: [0, -1, -2], wet: 0.3, trim: -0.6, kit: 'war', brass: 0.9, trem: 0.4, tacet, drum: 'D..dt.D.t.', drive: [0, 0, null, 1, 0, null, 0, 0, 1, null], bed: 0.9,
    song: c => { const sag = (j: number) => j === 6 ? -1.2 : j % 3 === 2 ? -0.5 : 0; sing(c, 'strings', 0.8, { bend: sag, pan: 0 }); sing(c, 'choir_o', 0.5, { from: 5, bend: sag, pan: -0.45 }); sing(c, 'brass', 0.45, { from: 10, deg: -7, bend: sag, pan: 0.45, att: 0.25 }); },
    toll: c => { for (let t = 0; t < 25; t += 5) c.add({ t: t + 0.12 * c.q(), d: 1, deg: 0, v: 0.3 + 0.12 * c.q(), i: 'doum', l: 'toll' }); } },
  // Two crowds shove their weights in half-circles: the tune against its own mirror. They collide on a unison, change sides and begin again.
  avarice: { mode: 'dorian', tonic: 45, bpm: 90, bar: 4, durs: [4, 2, 2, 4, 2, 2, 4], gap: 4, palette: [0, 1, -2, -1], wet: 0.35, trim: -2.9, kit: 'iron', brass: 0.9, tacet, drum: 'D.t.dDt.', drive: [0, 0, 4, 0, 0, 7, 4, 0], bed: 0.7, organ: 0.8,
    song: c => { const side = c.n % 2 ? 0.6 : -0.6; sing(c, 'choir_o', 0.72, { pan: side }); sing(c, 'strings', 0.8, { tune: invert(MOTIF), pan: -side }); c.add({ t: 8, d: 2, deg: 0, v: 0.7, i: 'taiko', l: 'toll' }); c.add({ t: 8, d: 2, deg: 0, v: 0.3, i: 'anvil', l: 'toll' }); c.add({ t: 8, d: 6, deg: c.d + 2, v: 0.3, i: 'bell', l: 'toll' }); },
    pad: { i: 'strings', v: 0.25, oct: -7 }, toll: c => { for (let t = 0; t < 24; t += 4) for (const [o, p] of [[0, -0.7], [2, 0.7]]) c.add({ t: t + o, d: 1, deg: 0, v: 0.26, i: 'doum', pan: p, l: 'toll' }); } },
  // Wrath above, sullenness beneath: the quick tune is carried down by the same tune sunk under it, one note to a line.
  styx: { mode: 'phrygian', tonic: 44, bpm: 112, bar: 3, durs: [3, 1, 2, 3, 1, 2, 6], gap: 0, palette: [0], move: n => MOTIF[n % 7] - 4, wet: 0.35, trim: -2.7, kit: 'war', brass: 1, trem: 0.6, herald: 'brass', drum: 'D.tD.dD.ttdt', drive: [0, 0, 1, 0, 4, 0, 0, 0, 5, 4, 1, 0], bed: 0.4, organ: 0.7,
    song: c => { c.add({ t: 0, d: 18.6, deg: c.d, v: 0.85, i: 'strings', att: 0.5, rel: 1.4 }); c.add({ t: 0, d: 18.6, deg: c.d, v: 0.4, i: 'choir_u', att: 1, rel: 1.4 }); if (c.n % 7 !== 6) sing(c, c.n % 2 ? 'choir_a' : 'strings', 0.6, { deg: 7, legato: 0.8, pan: c.n % 2 ? 0.3 : -0.3, att: 0.05 }); },
    toll: tollOn(0, 0.24, 7) },
  // Tombs open and shut. The tune is cut into hocket between two choirs; the organ stands open for a bar and is stopped.
  heresy: { mode: 'dorian', tonic: 43, bpm: 78, bar: 4, durs: [4, 2, 2, 4, 2, 2, 4], gap: 4, palette: [0, -2, 2, -1], wet: 0.4, trim: -0.8, kit: 'war', brass: 0.9, tacet, drum: 'D.dt..D.', drive: [0, null, 4, null, 7, null, 4, null], bed: 0.6, organ: 1,
    song: c => { MOTIF.forEach((g, j) => { const len = c.s.durs[j]; for (let k = 0; k < len; k++) { const v = 0.8 - 0.1 * k; c.add({ t: c.at[j] + k, d: 0.42, deg: g + c.d + 7, v, i: 'choir_a', pan: -0.6, att: 0.05, rel: 0.25 }); c.add({ t: c.at[j] + k + 0.5, d: 0.42, deg: g + c.d + (j % 3 === 1 ? 7 : 0), v: v * 0.85, i: 'choir_o', pan: 0.6, att: 0.05, rel: 0.25 }); } });
      for (let b = c.n % 2; b < 6; b += 2) { const r = c.d + (b === 2 ? -2 : b === 3 ? -1 : 0); for (const g of [r, fifth(c.s.mode, r), r + 7]) c.add({ t: b * 4, d: b === 2 ? 1.9 : 3.4, deg: g, v: 0.34, i: 'organ', att: 0.7, rel: 0.12 }); } } },
  // Seven notes to a seven-beat bar, in three terrains: the river boils it, the thorn wood breaks it, the sand burns it thin.
  violence: { mode: 'phrygian', tonic: 42, bpm: 100, bar: 7, durs: [1, 1, 1, 1, 1, 1, 8], gap: 7, palette: [0, -1, 2, -2], wet: 0.35, trim: -0.3, kit: 'war', brass: 0.8, trem: 0.4, tacet, drum: 'D..tD.t.D.dtd.', drive: [0, 0, 4, 0, 0, 4, 0, 0, 5, 0, 4, 0, 1, 0], bed: 0.8, organ: 0.6,
    song: c => { const land = Math.floor(c.n / 3) % 3;
      if (land === 0) { MOTIF.forEach((g, j) => { for (let k = 0; k < Math.min(4, c.s.durs[j]) * 3; k++) c.add({ t: c.at[j] + k / 3, d: 0.3, deg: g + c.d, v: 0.62 - 0.03 * k + 0.08 * c.q(), i: 'strings', att: 0.03, rel: 0.12, pan: -0.2 }); }); sing(c, 'choir_o', 0.55, { from: 7, pan: 0.35, keep: j => j < 6 || c.n % 3 === 2 }); }
      else if (land === 1) { for (const [t, a] of [[0, 5], [7, 5], [14, 1]]) { c.add({ t, d: 2, deg: a + c.d + 7, v: 0.6, i: 'choir_u', pan: 0.3, att: 0.25 }); c.add({ t: t + 2, d: 3.5, deg: a - 1 + c.d + 7, v: 0.5, i: 'choir_u', pan: 0.3, rel: 1.6 }); } MOTIF.forEach((g, j) => { if (c.r() < 0.75) c.add({ t: c.at[j] * 2 + 1, d: 0.12, deg: g + c.d, v: 0.7, i: 'strings', att: 0.012, rel: 0.2, pan: -0.5 + 0.15 * j }); }); }
      else { sing(c, 'choir_a', 0.45, { deg: 7, pan: -0.15 }); sing(c, 'glass', 0.3, { deg: 14, from: 7, pan: 0.4 }); c.add({ t: 0, d: 20.5, deg: c.d + 7, v: 0.22, i: 'strings', att: 1.5, rel: 1.5 }); } } },
  // Fraud. It sounds like the tune, but it may be running backwards, a false friend may shadow it, and it settles with great assurance on the wrong note before it slides home.
  malebolge: { mode: 'aeolian', tonic: 41, bpm: 190, bar: 10, durs: [3, 3, 4, 3, 3, 4, 10], gap: 10, palette: [0, -2, 2, -1, 1], wet: 0.35, trim: 0.1, kit: 'bone', brass: 0.7, drum: 'D..t..D..d..D...t...', drive: [0, null, null, 4, null, null, 7, null, 4, null, 0, null, null, 5, null, null, 4, null, 1, null], bed: 0.7, organ: 0.8, roots: n => n % 4 === 2 ? RETRO : FALL,
    song: c => { const back = c.n % 4 === 2, tune = back ? [...MOTIF].reverse() : MOTIF; sing(c, c.n % 2 ? 'reed' : 'strings', c.n % 2 ? 0.55 : 0.8, { deg: 7, tune, keep: j => back || j < 6, legato: 0.85, att: 0.04, pan: -0.25 });
      if (!back) c.add({ t: 20, d: 10, deg: c.d + 7, alt: 1, bend: -1, v: c.n % 2 ? 0.5 : 0.75, i: c.n % 2 ? 'reed' : 'strings', pan: -0.25, rel: 1 }); if (c.n % 3 === 0) sing(c, 'choir_u', 0.42, { deg: 7, tune, from: 10, pan: 0.5, legato: 0.8, keep: j => j < 6 }); if (c.n % 3 === 1) for (const [t, g] of [[31, 0], [33, 4], [36, 1]]) c.add({ t, d: 1.6, deg: g + c.d + 7, alt: g === 4 ? -1 : 0, v: 0.36, i: 'choir_a', att: 0.03, rel: 0.3, pan: 0.6 }); } },
  // Cold takes the notes one at a time until a single one is left. No vibrato; nothing warm.
  cocytus: { mode: 'aeolian', tonic: 40, bpm: 58, bar: 6, durs: [3, 1, 2, 3, 1, 2, 6], gap: 0, palette: [0], move: () => 0, wet: 0.65, trim: 0.3, kit: 'bone', trem: 0.5, drum: 'D.....t.....', drive: [0, null, null, null, 1, null, 0, null, null, null, null, null], bed: 0.55, ceil: 0.85,
    song: c => { const lose = [1, 4, 2, 5, 3, 0], gone = new Set(lose.slice(0, c.n % 7)), keep = (j: number) => !gone.has(j); sing(c, 'choir_ice', 0.6, { deg: 14, keep, pan: -0.2, att: 0.4, rel: 1.5 }); sing(c, 'glass', 0.42, { deg: 21, keep, pan: 0.35 }); },
    pad: { i: 'choir_ice', v: 0.22, oct: 7 }, toll: c => { if (c.n % 2) c.add({ t: 1 + 4 * c.q(), d: 1, deg: 0, v: 0.12, i: 'tak', pan: c.q() * 1.4 - 0.7, l: 'toll' }); if (c.n % 7 === 6) c.add({ t: 12, d: 8, deg: 7, v: 0.2, i: 'bell', l: 'toll' }); } },
  // Privation. A breath, a wing, and one note of the tune to each line. Far off someone is singing "Vexilla Regis" in the wrong mode.
  dis: { mode: 'phrygian', tonic: 39, bpm: 42, bar: 6, durs: [3, 1, 2, 3, 1, 2, 6], gap: 0, palette: [0], move: () => 0, wet: 0.5, trim: -4.0, drum: '............', drive: [null], bed: 0, ceil: 0.3,
    song: c => { c.add({ t: 8, d: 5, deg: MOTIF[c.n % 7] + 7, v: 0.3, i: 'choir_ice', att: 1.6, rel: 3 }); for (const t of [0, 6, 12]) c.add({ t, d: 3, deg: 0, v: 0.55, i: 'strings', att: 1.8, rel: 2.6, l: 'bed' }); },
    toll: c => { for (const t of [0, 6, 12]) c.add({ t: t + 0.1, d: 3, deg: 0, v: 0.5, i: 'wing', l: 'toll' });
      if (c.n % 5 === 3) THEMES.vexilla.forEach((g, j) => c.add({ t: 1 + j * 1.75, d: 1.7, deg: g, v: 0.26, i: 'solo', att: 0.4, rel: 1.4, l: 'toll' })); } },
  // The same tune inverted, on the note the wood began on. It enters alone, and the voices gather above it as the player climbs: the director raises the floor with height.
  ascend: { mode: 'ionian', tonic: 38, bpm: 66, bar: 6, durs: [3, 1, 2, 3, 1, 2, 4], gap: 2, palette: [0, 3, 0, 4], wet: 0.6, trim: -1.8, brass: 1, herald: 'choir_a', drum: 'd...........', drive: [0, 4, 7, 9, 11, 9, 7, 4, 7, 9, 7, 4], bed: 0.6, organ: 0.7, motif: invert(MOTIF), roots: () => RISE, floor: n => Math.min(0.3, 0.1 * n),
    song: c => { const up = invert(MOTIF), last = c.at[6]; sing(c, 'choir_o', 0.6, { deg: 14, tune: up, att: 0.35 }); c.add({ t: last + 4, d: 3, deg: c.d + 21, v: 0.55, i: 'choir_o', att: 0.5, rel: 2.5 }); if (c.n > 1) sing(c, 'choir_u', 0.5, { deg: 14, tune: up, from: 6, pan: -0.4, keep: j => j < 6 }); if (c.n > 0) sing(c, 'strings', 0.4, { deg: 7, tune: up, pan: 0.35 }); },
    pad: { i: 'choir_u', v: 0.36, oct: 7, third: true, when: n => n > 0 }, toll: c => { if (c.n < 2) return; for (let t = 0; t < 18; t += 2) if (c.r() < 0.55) c.add({ t, d: 6, deg: c.d + 14 + pick(c.r, t < 6 ? [0, 2, 4] : t < 10 ? [0, 2, 5] : t < 12 ? [0, 3, 5] : [0, 4, 7]), v: 0.15 + 0.1 * c.q(), i: t % 6 ? c.q() < 0.6 ? 'harp' : 'glass' : 'bell_major', pan: c.q() - 0.5, l: 'toll' }); } },
};
SCORES.end = SCORES.stars = SCORES.ascend; Object.assign(SCORES, BATTLES); SCORES.arena = SCORES.proving = SCORES.lake = BATTLES.slaughter;
export const scoreOf = (id: string) => SCORES[id] ?? SCORES.wood;

const lift = (m: number, lo: number) => { while (m < lo) m += 12; while (m >= lo + 12) m -= 12; return m; };
/** Write out line `n` of a level. Pure: the same id and n always give the same notes. */
export function compose(id: string, n: number): Line {
  const s = scoreOf(id), h = hash(id), L = rhyme(n), at = starts(s.durs), span = at[6] + s.durs[6], beats = span + s.gap, tune = s.motif ?? MOTIF, notes: Note[] = [];
  const level = (l: number): number => l === 0 ? 0 : s.palette[(Math.floor(seeded(h + l * 97)() * (s.palette.length - 1)) + 1 + s.palette.indexOf(level(l - 1))) % s.palette.length];
  const d = s.move ? s.move(n) : level(L), r = seeded(h ^ (L * 7919 + 1)), q = seeded(h ^ (n * 104729 + 3));
  const add = (o: Sung) => { const { deg, alt, l, ...rest } = o; notes.push({ ...rest, m: s.tonic + semis(s.mode, deg) + (alt ?? 0), l: l ?? 'song' }); };
  s.song({ n, d, r, q, at, s, add }); s.toll?.({ n, d, r, q, at, s, add: o => add({ ...o, l: 'toll' }) });
  const put = (l: Layer, i: Inst, t: number, dur: number, m: number, v: number, o: Partial<Note> = {}) => notes.push({ t, d: dur, m, v, i, l, ...o }), M = (g: number) => s.tonic + semis(s.mode, g);
  const segs = (s.roots?.(n) ?? FALL).map(([j, root], k, a) => ({ t: at[j], e: k + 1 < a.length ? at[a[k + 1][0]] : beats, r: root + d })), rootAt = (t: number) => segs.findLast(g => t >= g.t)!.r;
  if (s.bed) { const m = lift(M(d), 34); for (let k = 0; k < 2; k++) { put('bed', 'strings', k * beats / 2, beats / 2 + 0.4, m, s.bed * (k ? 0.75 : 0.9), { att: 1.4, rel: 1.8 }); put('bed', 'choir_u', k * beats / 2, beats / 2, m + 12, s.bed * 0.3, { att: 1.6, rel: 2 }); } }
  const p = s.pad; if (p && (p.when?.(n) ?? true)) for (const g of segs) { const base = g.r + p.oct, ch = [base, fifth(s.mode, base), ...(p.third ? [base + 2] : [])]; ch.forEach((x, k) => put('pad', p.i, g.t, g.e - g.t + 0.1, M(x), p.v * (k ? 0.85 : 1), { att: 0.6, rel: 1.3, pan: [-0.4, 0.4, 0][k] })); }
  const kit = KIT[s.kit ?? 'frame']; for (let k = 0; k < beats * 2; k++) {
    const c = s.drum[k % s.drum.length], t = k / 2, fill = k >= beats * 2 - 3 && q() < 0.3; if (c !== '.' || fill) { const [i, v] = kit[c === '.' ? 't' : c as 'D']; put('pulse', i, t, 1, s.tonic, v * (0.88 + 0.24 * q()), { pan: c === 't' ? 0.35 : -0.1 }); }
    const g = s.drive[k % s.drive.length]; if (g !== null) { const root = rootAt(t), hi = root + (g === 4 ? fifth(s.mode, root) - root : g); put('drive', 'strings', t, 0.36, lift(M(root), 36) + M(hi) - M(root), (k % (s.bar * 2) === 0 ? 0.95 : 0.7) * (0.9 + 0.2 * q()), { att: 0.026, rel: 0.13, pan: 0.2 }); }
    put('fury', 'strings', t, 0.3, lift(M(d), 32) + (k % 4 === 3 ? 1 : 0), 0.8, { att: 0.012, rel: 0.1 }); if (k % 4 === 0) put('fury', 'doum', t, 1, s.tonic - 5, 0.7);
  }
  const org = s.organ ?? 0; for (const g of segs) for (let t = g.t; t < g.e; t += s.bar) { const len = Math.min(s.bar, g.e - t) - 0.06, lo = lift(M(g.r), 36); if (org) for (const [m, v] of [[lo, 0.55], [lo + M(fifth(s.mode, g.r)) - M(g.r), 0.4], [lo + 12, 0.45]]) put('blaze', 'organ', t, len, m, v * org, { att: 0.04, rel: 0.3 }); else put('blaze', s.ceil ? 'choir_ice' : 'choir_a', t, len, lo + 12, 0.45, { att: 0.08, rel: 0.4 }); }
  const oct = lift(M(tune[0] + d), 57) - M(tune[0] + d); if (s.ceil === undefined) tune.forEach((g, j) => put('blaze', s.herald ?? 'choir_a', at[j], s.durs[j] * 0.96, M(g + d) + oct, s.herald ? 0.55 : 0.7, { att: 0.05, rel: 0.4, cut: s.herald === 'brass' ? [900, 2600] : undefined }));
  const tr = s.trem ?? 0; if (tr) for (const g of segs) { const lo = lift(M(g.r), 50); for (const m of [lo, lo + M(fifth(s.mode, g.r)) - M(g.r)]) put('drive', 'trem', g.t, g.e - g.t, m, 0.34 * tr, { att: 0.3, rel: 0.25, pan: m === lo ? -0.45 : 0.45 }); }
  // The worst of it: brass under everything, great drums on the bar, and a roll that throws the line into the next.
  const br = s.brass ?? 0; if (br) {
    for (const g of segs) { const lo = lift(M(g.r), 36), up = M(fifth(s.mode, g.r)) - M(g.r); for (const [m, v] of [[lo, 0.6], [lo + up, 0.42], [lo + 12, 0.42]]) put('war', 'brass', g.t, (g.e - g.t) * 0.94, m, v * br, { att: 0.06, rel: 0.25, pan: m === lo ? 0 : m === lo + up ? 0.4 : -0.4, cut: [2400, 900] }); }
    // Rage: the drums stop marking the time and run ahead of it, and the brass will not hold a note.
    if (s.ceil === undefined) for (let k = 0; k < beats * 2; k++) { const t = k / 2, b = k % (s.bar * 2), g = rootAt(t), lo = lift(M(g), 36); put('rage', 'taiko', t, 1, s.tonic - (k % 2 ? 0 : 5), b === 0 ? 0.62 : [0.42, 0.2, 0.3, 0.24][k % 4], { pan: k % 2 ? 0.5 : -0.5 }); put('rage', 'strings', t, 0.22, lo + (k % 4 === 2 ? 12 : 0), 0.62, { att: 0.012, rel: 0.09, pan: -0.25 }); if (b === 0 || b === 3 || b === 6) for (const [m, v] of [[lo, 0.6], [lo + 12, 0.45]]) put('rage', 'brass', t, b === 6 ? 0.9 : 0.45, m, v * br, { att: 0.02, rel: 0.12, pan: m === lo ? -0.2 : 0.3, cut: [2800, 1100] }); }
    for (let t = 0; t < beats - s.bar; t += s.bar) { put('war', 'taiko', t, 1, s.tonic - 5, 0.55, { pan: -0.45 }); put('war', 'taiko', t + s.bar - 0.5, 1, s.tonic, 0.34, { pan: 0.45 }); } for (let k = 0; k < s.bar * 2; k++) put('war', 'taiko', beats - s.bar + k / 2, 1, s.tonic - (k % 2 ? 0 : 5), 0.2 + 0.4 * k / (s.bar * 2), { pan: k % 2 ? 0.45 : -0.45 }); if (n % 2 === 0) put('war', 'tam', 0, 6, s.tonic, 0.4);
  }
  if (s.tacet?.(n)) for (let k = notes.length; k--;) if (notes[k].l === 'song' || notes[k].l === 'pad') notes.splice(k, 1);
  // A hand is never quite exact.
  return { beats, notes: notes.filter(x => x.v > 0).map(x => ({ ...x, t: Math.max(0, x.t + (x.l === 'pulse' || x.l === 'drive' || x.l === 'war' ? 0.012 : 0.03) * (q() - 0.3)) })).sort((a, b) => a.t - b.t) };
}
