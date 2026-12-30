import type { Scene } from '../../story/types.ts';
import { hash, seeded } from '../sfx/dsp.ts';
import type { Inst, Note } from './craft.ts';
import { fifth, type Mode, semis, type Theme, THEMES } from './theory.ts';

/** Film music that cannot drift: each shot has its own few bars, cut to its length, so skipping a shot skips its music too. */
type Mood = 'dread' | 'grief' | 'awe' | 'tender' | 'judgment' | 'wrath' | 'cold' | 'sea' | 'mock' | 'hope' | 'hush';
interface Palette { mode: Mode; /** Held notes under everything: [who, octave in degrees, level]. */ bed: [Inst, number, number][]; lead: Inst; oct: number; /** Roots it prefers, best first. */ roots: number[]; /** Second voice when it swells. */ warm: Inst; /** Struck at a cut. */ hit?: [Inst, number][]; /** Running figure, and seconds between its notes. */ run?: [Inst, number, number]; /** Seconds between drum strokes. */ pulse?: number }
const MOODS: Record<Mood, Palette> = {
  dread: { mode: 'phrygian', bed: [['strings', -7, 0.75], ['trem', 0, 0.3]], lead: 'brass', oct: 0, roots: [0, 1, -2, -1], warm: 'choir_o', hit: [['taiko', 0.55], ['tam', 0.25]] },
  grief: { mode: 'aeolian', bed: [['strings', -7, 0.6], ['choir_u', 0, 0.28]], lead: 'solo', oct: 7, roots: [0, -2, 3, -4, -3], warm: 'strings' },
  awe: { mode: 'dorian', bed: [['strings', -7, 0.6], ['choir_o', 0, 0.4]], lead: 'choir_a', oct: 7, roots: [0, 3, -1, 2], warm: 'brass', hit: [['bell', 0.3]] },
  tender: { mode: 'aeolian', bed: [['choir_u', 0, 0.36], ['strings', -7, 0.36]], lead: 'solo', oct: 7, roots: [0, -2, 2, -3], warm: 'choir_u', run: ['harp', 0.62, 0.34] },
  judgment: { mode: 'phrygian', bed: [['organ', -7, 0.42], ['choir_o', 0, 0.34]], lead: 'choir_o', oct: 0, roots: [0, -2, 1, -1], warm: 'brass', hit: [['bell', 0.42]] },
  wrath: { mode: 'phrygian', bed: [['trem', -7, 0.55], ['strings', -7, 0.4]], lead: 'brass', oct: 0, roots: [0, 1, 0, -1], warm: 'choir_a', hit: [['taiko', 0.8]], pulse: 0.75 },
  cold: { mode: 'aeolian', bed: [['choir_ice', 7, 0.3], ['strings', -7, 0.32]], lead: 'glass', oct: 14, roots: [0, -2, 0, 1], warm: 'choir_ice' },
  sea: { mode: 'dorian', bed: [['strings', -7, 0.6], ['choir_u', 0, 0.25]], lead: 'strings', oct: 7, roots: [0, 3, -1, 2, 4], warm: 'brass', run: ['harp', 0.42, 0.3] },
  mock: { mode: 'phrygian', bed: [['strings', -7, 0.4]], lead: 'reed', oct: 7, roots: [0, 1, -1], warm: 'reed', hit: [['doum', 0.5]], pulse: 1.1 },
  hope: { mode: 'ionian', bed: [['choir_u', 0, 0.42], ['strings', -7, 0.5]], lead: 'choir_o', oct: 7, roots: [0, 3, 5, 4], warm: 'strings', run: ['harp', 0.5, 0.36] },
  hush: { mode: 'aeolian', bed: [['strings', -7, 0.3]], lead: 'solo', oct: 7, roots: [0], warm: 'choir_u' },
};

export interface Cue {
  mood: Mood; tune: Theme; /** Level of each shot, or of each phrase in a scene cut to its lines (`phrased`), 0 silence to 1. Left out: a rise to the last but one, then a settling. The last value holds for any further shots. */ e?: number[];
  lead?: Inst; mode?: Mode; /** How the last note is left. rest: home. open: the question hangs. fall: the floor goes. */ end?: 'rest' | 'open' | 'fall'; /** Shots that change the mood. */ turn?: Record<number, Mood>;
}
const q = (mood: Mood, tune: Theme, x: Omit<Cue, 'mood' | 'tune'> = {}): Cue => ({ mood, tune, ...x });

/** By scene id. `lookup` finds one for any scene, so a new scene is never without music. */
export const CUES: Record<string, Cue> = {
  'wood.waking': q('grief', 'descent', { e: [0.15, 0.4, 0.55, 0.75], end: 'open', turn: { 3: 'dread' } }), 'wood.leopard': q('dread', 'descent', { lead: 'strings', end: 'open' }), 'wood.lion': q('wrath', 'pride', { end: 'open' }), 'wood.wolf': q('dread', 'descent', { e: [0.35, 0.7, 0.6, 1, 0.5, 0.8], end: 'fall' }),
  'wood.virgil': q('awe', 'guide', { lead: 'strings', e: [0.55, 0.3, 0.3, 0.45, 0.6, 0.75, 0.55], turn: { 0: 'dread', 6: 'dread' }, end: 'open' }), 'wood.road': q('awe', 'guide', { lead: 'strings', e: [0.4, 0.55, 0.7, 0.5] }), 'wood.errand': q('tender', 'love', { e: [0.15, 0.5, 0.4, 0.5, 0.75], end: 'open' }), 'wood.ladies': q('tender', 'love', { e: [0.6, 0.6, 0.9, 0.5], turn: { 0: 'hope', 2: 'hope' } }), 'wood.refusal': q('grief', 'descent', { e: [0.35, 0.45, 0.5, 0.6, 0.4], end: 'open', turn: { 4: 'judgment' } }), 'wood.answer-afraid': q('grief', 'guide'), 'wood.answer-unworthy': q('grief', 'guide'), 'wood.answer': q('tender', 'love', { e: [0.3, 0.55, 0.5, 0.85, 0.6, 0.75, 0.8], turn: { 3: 'hope', 5: 'hope' } }),
  // The Gate speaks over the hymn for the dead, and only one line of nine gets the bell to itself.
  'gate.inscription': q('judgment', 'dies', { e: [0.4, 0.45, 0.5, 0.6, 0.7, 0.8, 1, 0.12, 0.35, 0.45, 0.5], turn: { 7: 'awe', 9: 'tender' } }), 'gate.neutrals': q('dread', 'descent', { lead: 'choir_a', e: [0.7, 0.4, 0.35, 0.8, 0.6, 0.95, 0.4], end: 'open' }), 'gate.refusal': q('grief', 'dies', { lead: 'strings', e: [0.5, 0.2, 0.5] }), 'gate.charon': q('dread', 'descent', { e: [0.45, 0.7, 0.8, 0.95, 1, 0.55, 0.65, 0.4], turn: { 5: 'grief', 7: 'tender' } }), 'gate.swoon': q('dread', 'descent', { e: [0.6, 0.35, 0.7, 0.3, 0.8, 1, 0.25], end: 'fall', turn: { 0: 'judgment', 3: 'hush' } }),
  'limbo.wake': q('hush', 'descent', { e: [0.6, 0.45, 0.4, 0.3, 0.4, 0.5, 0.4], end: 'open' }), 'limbo.sighs': q('grief', 'descent', { lead: 'choir_u', mode: 'lydian', end: 'open' }), 'limbo.poets': q('awe', 'guide', { mode: 'lydian', e: [0.5, 0.55, 0.65, 0.5, 0.85, 0.6] }),
  // The best that can be had without hope. It climbs to everything but the last note, and Virgil's line has almost nothing under it.
  'limbo.summit': q('awe', 'guide', { mode: 'lydian', e: [0.4, 0.4, 0.5, 0.95, 0.7, 0.3], end: 'open', turn: { 3: 'hope', 5: 'grief' } }), 'limbo.apart': q('hush', 'descent', { lead: 'strings', e: [0.5, 0.4], end: 'open' }), 'limbo.leave': q('grief', 'guide', { e: [0.45, 0.3] }),
  'lust-minos': q('judgment', 'dies', { e: [0.6, 0.55, 0.8, 0.3, 0.9, 0.5, 0.5], turn: { 4: 'wrath' } }), 'lust-storm': q('dread', 'descent', { lead: 'choir_a', e: [0.35, 0.9, 0.7], turn: { 2: 'grief' } }), 'lust-semiramis': q('grief', 'love', { lead: 'strings' }),
  'lust-francesca': q('tender', 'love', { e: [0, 0.2, 0.3, 0.45, 0.4, 0.6, 0.75, 0.6, 0.1], end: 'open', turn: { 8: 'hush' } }),
  // They read, and the tune is nearly allowed to finish. "That day no farther did we read therein" gets a bar of nothing.
  'lust-book': q('tender', 'love', { e: [0.25, 0.3, 0.4, 0.5, 0.7, 0.95, 0.08, 0.5, 0.3, 0], end: 'fall', turn: { 7: 'grief', 8: 'hush' } }),
  'gluttony-wake': q('dread', 'descent', { lead: 'strings' }), 'gluttony-shelter': q('grief', 'descent', { lead: 'strings' }), 'gluttony-cerberus': q('wrath', 'descent', { e: [0.6, 0.75, 1], end: 'open' }), 'gluttony-earth': q('dread', 'guide', { e: [0.7, 0.9, 0.25], turn: { 2: 'hush' } }), 'gluttony-quiet': q('grief', 'dies', { lead: 'strings', e: [0.4, 0.35], end: 'open' }), 'gluttony-ciacco': q('grief', 'descent', { end: 'open' }), 'gluttony-wakes-no-more': q('judgment', 'dies', { e: [0.2, 0.6, 0.95] }), 'gluttony-science': q('judgment', 'dies', { e: [0.4, 0.35] }), 'gluttony-descent': q('dread', 'emperor', { end: 'open' }),
  'avarice-plutus': q('wrath', 'emperor', { e: [1, 0.7, 0.4], end: 'open', turn: { 2: 'awe' } }), 'avarice-plutus-falls': q('awe', 'guide', { e: [0.6, 0.95, 0.7, 0.1], end: 'fall', turn: { 2: 'dread' } }), 'avarice-dance': q('mock', 'descent', { e: [0.5, 0.7, 0.9] }), 'avarice-clash': q('wrath', 'descent', { e: [0.8, 0.9, 1], end: 'fall' }), 'avarice-secret': q('grief', 'descent', { lead: 'strings' }),
  // Fortune turns her sphere and hears nothing: the one untroubled tune in the circle.
  'avarice-fortune': q('awe', 'descent', { e: [0.3, 0.3, 0.35, 0.3, 0.45, 0.6, 0.75, 0.85, 0.3], turn: { 5: 'hope', 6: 'hope', 7: 'hope' } }),
  'styx.fen': q('dread', 'descent', { lead: 'strings' }), 'styx.sullen': q('hush', 'descent', { lead: 'brass', e: [0.4, 0.6, 0.5, 0.2] }), 'styx.phlegyas': q('dread', 'descent', { e: [0.25, 0.7, 0.9, 0.7], turn: { 2: 'wrath' } }), 'styx.argenti': q('wrath', 'pride', { e: [0.4, 0.6, 0.85, 0.9, 0.7, 0.5], turn: { 4: 'awe' } }), 'styx.kings': q('judgment', 'pride', { lead: 'brass' }), 'styx.refused': q('dread', 'emperor', { e: [0.6, 0.75, 0.7, 0.55, 0.4, 0.45, 0.35, 0.35, 0.3, 0.1, 0.9, 0.2, 0.15, 0.35, 0.5, 0.3], end: 'open', turn: { 4: 'grief', 10: 'dread', 11: 'grief', 14: 'awe' } }), 'styx.furies': q('wrath', 'emperor', { e: [0.7, 1, 0.8, 0.5], end: 'open' }),
  // Silence, then dry feet on the water, then a little rod. No brass: he does not need it.
  'styx.messenger': q('awe', 'vexilla', { mode: 'dorian', lead: 'choir_u', e: [0.08, 0.35, 0.45, 0.55, 0.7, 0.5], turn: { 0: 'hush' } }), 'styx.opened': q('awe', 'vexilla', { mode: 'dorian', lead: 'choir_u', e: [1, 0.55, 0.4] }),
  'heresy.plain': q('dread', 'dies', { lead: 'choir_o' }), 'heresy.farinata': q('awe', 'pride', { lead: 'brass', e: [0.15, 0.3, 0.6, 1, 0.35, 0.55], end: 'open', turn: { 0: 'hush' } }), 'heresy.cavalcante': q('awe', 'pride', { lead: 'brass', e: [0.6, 0.55, 0.6, 0.35, 0.25, 0.4, 0.4, 0.55, 0.1, 0.05, 0.6, 0.3, 0.5, 0.45, 0.15, 0.6, 0.5, 0.55, 0.25], turn: { 4: 'grief', 8: 'hush', 10: 'grief', 12: 'awe', 18: 'grief' } }), 'heresy.finger': q('hush', 'descent', { lead: 'strings', e: [0.2, 0.25, 0.45, 0.4], turn: { 2: 'awe' } }), 'heresy.guido': q('grief', 'descent', { e: [0.3, 0.5, 0.2] }), 'heresy.order': q('judgment', 'descent', { lead: 'strings', e: [0.5, 0.35, 0.4, 0.45, 0.6, 0.7, 0.3] }),
  'violence.minotaur': q('wrath', 'pride', { e: [0.6, 0.9, 0.7, 1], end: 'open' }), 'violence.chiron': q('dread', 'pride', { lead: 'brass', e: [0.6, 0.45, 0.55, 0.4, 0.6, 0.75], turn: { 5: 'grief' } }),
  // The wood is treated gently. No drum, no brass, and it ends before it has finished.
  'violence.pier': q('grief', 'descent', { e: [0.25, 0.3, 0.5, 0.3, 0.45, 0.35, 0.4, 0.15], end: 'open' }), 'violence.hounds': q('dread', 'descent', { lead: 'strings', e: [0.8, 0.9, 0.4, 0.3, 0.35], turn: { 2: 'grief', 3: 'grief', 4: 'grief' } }), 'violence.leaves': q('tender', 'love', { e: [0.4] }), 'violence.brunetto': q('tender', 'guide', { e: [0.3, 0.5, 0.35, 0.45, 0.55, 0.4, 0.4, 0.6, 0.7, 0.55, 0.45, 0.25, 0.8], turn: { 10: 'grief', 11: 'grief' } }), 'violence.capaneus': q('wrath', 'pride', { e: [0.35, 0.95, 0.7, 0.9, 0.55, 0.4], turn: { 1: 'awe', 2: 'wrath', 4: 'judgment' } }), 'violence.thebes': q('judgment', 'pride', { lead: 'brass', e: [0.45, 0.3] }),
  'violence.cord': q('dread', 'descent', { lead: 'strings', e: [0.3, 0.35, 0.3, 0.2, 0.5, 0.65, 0.8, 0.9, 0.6], end: 'open', turn: { 6: 'awe' } }), 'violence.mount': q('dread', 'guide', { end: 'open' }), 'violence.flight': q('sea', 'descent', { mode: 'lydian', lead: 'solo', e: [0.5, 0.8, 0.7, 0.8, 0.9] }), 'violence.landed': q('hush', 'descent', { e: [0.5, 0.2] }),
  'malebolge-arrival': q('dread', 'descent', { lead: 'reed', end: 'open' }), 'malebolge-rim': q('dread', 'descent', { lead: 'strings', end: 'open' }), 'malebolge-malacoda': q('mock', 'descent', { e: [0.3, 0.6, 0.4, 0.55, 0.6, 0.5, 0.45], end: 'open', turn: { 0: 'dread' } }), 'malebolge-sport': q('wrath', 'descent', { lead: 'reed', e: [0.5, 0.9, 0.5, 0.75], end: 'open', turn: { 2: 'dread' } }), 'malebolge-slide': q('tender', 'guide', { lead: 'strings', e: [0.8, 0.9, 0.8, 0.4], turn: { 0: 'wrath' } }), 'malebolge-friars': q('mock', 'dies', { lead: 'organ', e: [0.5, 0.45, 0.4, 0.4, 0.35] }), 'malebolge-guido': q('grief', 'sea', { lead: 'strings' }), 'malebolge-shame': q('mock', 'descent', { e: [0.6, 0.65, 0.3, 0.25], turn: { 2: 'grief', 3: 'grief' } }), 'malebolge-thieves': q('dread', 'emperor', { lead: 'reed', e: [0.3, 0.7, 0.6, 0.7, 0.75, 0.85, 1], end: 'fall' }), 'malebolge-bertran': q('grief', 'dies', { lead: 'strings', e: [0.3, 0.5, 0.55, 0.5, 0.6, 0.65, 0.35], end: 'open' }),
  // One tune the length of the tale, a phrase to a shot: it rises the whole way to the mountain and has nowhere to go but under.
  'malebolge-ulysses': q('sea', 'sea', { e: [0.12, 0.15, 0.25, 0.35, 0.5, 0.5, 0.65, 0.85, 0.8, 0.65, 0.9, 1, 0.9, 0.7, 0.12], end: 'fall', turn: { 0: 'hush', 1: 'hush', 7: 'hope', 11: 'dread', 12: 'wrath', 13: 'dread', 14: 'hush' } }),
  'cocytus-towers': q('dread', 'pride', { e: [0.35, 0.5, 0.85, 0.7] }), 'cocytus-nimrod': q('wrath', 'pride', { e: [0.95, 0.5, 0.4], turn: { 2: 'grief' } }), 'cocytus-briareus': q('dread', 'pride', { e: [0.4, 0.6, 0.9], end: 'open' }), 'cocytus-antaeus': q('awe', 'pride', { lead: 'brass', e: [0.4, 0.4, 0.45, 0.85, 1, 0.5] }), 'cocytus-mast': q('awe', 'pride', { lead: 'brass', e: [0.6, 0.3], end: 'open' }), 'cocytus-brothers': q('cold', 'descent', { e: [0.5, 0.4] }), 'cocytus-bocca': q('cold', 'descent', { end: 'open' }), 'cocytus-alberigo': q('cold', 'descent', { e: [0.3, 0.3, 0.45, 0.4, 0.5, 0.35], end: 'open' }), 'cocytus-unkept': q('cold', 'descent', { e: [0.25, 0.1], end: 'open' }),
  // Told with total restraint: one held note, and under the worst lines not even that.
  'cocytus-ugolino': q('cold', 'descent', { lead: 'solo', e: [0.25, 0.3, 0.2, 0.25, 0.3, 0.12, 0.25, 0, 0.2, 0, 0.12, 0, 0], end: 'open', turn: { 5: 'hush', 8: 'hush', 10: 'hush' } }),
  'dis-mill': q('hush', 'vexilla', { mode: 'phrygian', e: [0.6, 0.35, 0.3], end: 'open' }), 'dis-behold': q('dread', 'emperor', { lead: 'choir_o', e: [0.2, 0.3, 0.75, 0.05] }), 'dis-straws': q('cold', 'emperor', { e: [0.15, 0.15, 0.08], end: 'open' }), 'dis-mouths': q('dread', 'emperor', { lead: 'choir_ice', e: [0.45, 0.4, 0.3, 0.3, 0.25, 0.2], end: 'open' }), 'dis-legs': q('hush', 'ascent', { mode: 'dorian', lead: 'strings', e: [0.3, 0.45, 0.5, 0.6], end: 'open' }),
  // "Thence we came forth to rebehold the stars" (34.139).
  'dis-stars': q('hope', 'ascent', { e: [0.45, 0.8, 1] }),
};
for (const [x, tail] of [['same', 0.35], ['weep', 0.35], ['more', 0.35], ['', 0]] as const) CUES['malebolge-pity' + (x && '-' + x)] = q('grief', x ? 'love' : 'descent', { e: x ? [0.3, 0.45, 0.6, 0.4, 0.8, tail] : [0.3, 0.6, 0.4, 0.8, 0.35], end: 'open', turn: { [x ? 4 : 3]: 'judgment' } });

/** Guess a cue from the level's nature when nobody has written one. */
const HOUSE: Record<string, Cue> = { limbo: q('awe', 'guide'), lust: q('tender', 'love'), wood: q('grief', 'descent'), cocytus: q('cold', 'descent'), dis: q('dread', 'emperor'), malebolge: q('mock', 'descent'), styx: q('wrath', 'descent'), heresy: q('awe', 'pride'), gate: q('judgment', 'dies') };
export const lookup = (id: string): Cue => CUES[id] ?? HOUSE[id.split(/[.-]/)[0]] ?? q('dread', 'descent');

/** dB for a whole scene. In Dis even the music is nearly gone, until the stars. */
export const softly = (id: string) => /^dis[.-](?!stars)/.test(id) ? -9 : /^cocytus/.test(id) ? -4 : -2;
const level = (c: Cue, i: number, n: number) => c.e ? c.e[Math.min(i, c.e.length - 1)] : i === n - 1 ? 0.45 : 0.35 + 0.45 * (i + 1) / Math.max(1, n - 1);
/** Longest first: how a phrase breathes. */
const FEET: Record<number, number[]> = { 1: [1], 2: [3, 2], 3: [3, 1, 3], 4: [3, 1, 2, 4], 5: [3, 1, 2, 2, 4] };

/** Music does not start again at every cut. A line said over several shots is one phrase, and in a scene cut that way a short silent shot belongs to what came before it. `at` holds the shot each phrase begins on. A scene with a line to a shot has a phrase to a shot, as ever. */
export interface Phrased { s: Scene; at: number[] }
const HEARD = new WeakMap<Scene, Phrased>();
export function phrased(s: Scene): Phrased {
  const had = HEARD.get(s); if (had) return had; const cut = s.shots.some(x => x.on), at: number[] = [], shots: Scene['shots'] = [];
  s.shots.forEach((x, i) => { const was = shots.at(-1); if (was && (x.on || cut && !x.line && x.dur < 4.5 && was.dur < 9)) shots[shots.length - 1] = { ...was, dur: was.dur + x.dur }; else { at.push(i); shots.push(x); } });
  const out = { s: cut ? { ...s, shots } : s, at }; HEARD.set(s, out); return out;
}

/** The music for shot `i` of a scene, in seconds from the cut. Pure. `tonic` is the level's own. Past the last shot is the wait while a choice is read. */
export function score(s: Scene, i: number, tonic: number): Note[] {
  const c = lookup(s.id), n = s.shots.length, out: Note[] = [], waiting = i >= n, dur = waiting ? 60 : s.shots[i].dur, e = waiting ? 0.3 : level(c, i, n), r = seeded(hash(s.id) + i * 7919), mood = c.turn?.[Math.min(i, n - 1)] ?? c.mood, P = MOODS[mood], mode = c.turn?.[i] ? P.mode : c.mode ?? P.mode, last = i === n - 1, first = i === 0;
  const M = (g: number) => tonic + semis(mode, g), put = (inst: Inst, t: number, d: number, m: number, v: number, x: Partial<Note> = {}) => { while (m < 28) m += 12; while (m > 84) m -= 12; if (v > 0.015) out.push({ t, d, m, v, i: inst, l: 'song', ...x }); };
  if (waiting) { put('strings', 0, dur, M(-7), 0.3, { att: 2, rel: 2 }); for (let t = 1; t < dur; t += 7) { put('harp', t, 4, M(4), 0.22, { pan: -0.3 }); put('harp', t + 1.4, 4, M(8), 0.18, { pan: 0.3 }); } return out; }
  if (e <= 0) return out;
  // The tune, shared out so that a phrase falls to each shot that has room for one.
  const tune = THEMES[c.tune], sung = s.shots.map((_, k) => level(c, k, n) > 0.1), slot = sung.slice(0, i).filter(Boolean).length, slots = Math.max(1, sung.filter(Boolean).length), size = Math.max(2, Math.min(4, Math.ceil(tune.length / slots))), from = slot * size % tune.length;
  let foot = Array.from({ length: Math.min(size, tune.length) }, (_, k) => tune[(from + k) % tune.length]); if (last && c.end !== 'open' && c.end !== 'fall') foot = [...foot.slice(0, 2), 0]; if (last && c.end === 'open') foot = [...foot.slice(0, 2), 1]; if (last && c.end === 'fall') foot = foot.slice(0, 1);
  const w = FEET[foot.length] ?? foot.map(() => 1), sum = w.reduce((a, b) => a + b, 0);
  // The chord under it is whichever of the mood's roots holds most of the phrase.
  const fits = (root: number) => foot.reduce((a, g, k) => { const x = ((g - root) % 7 + 7) % 7; return a + (x === 0 || x === 2 || x === 4 ? w[k] : x === 1 || x === 6 ? -w[k] : 0); }, 0);
  const root = last && c.end !== 'open' ? 0 : P.roots.map((g, k) => ({ g, x: fits(g) - k * 0.6 + (first && g === 0 ? 3 : 0) })).sort((a, b) => b.x - a.x)[0].g, fif = fifth(mode, root), thi = root + 2;
  const loud = 0.35 + 0.75 * e, hold = dur + 0.5;
  P.bed.forEach(([inst, oct, v], k) => { put(inst, 0, hold, M(root + oct), v * loud, { att: first ? 1.8 : 0.7, rel: 1.5, pan: 0 }); put(inst, 0.05, hold, M(fif + oct), v * loud * 0.7, { att: first ? 2.2 : 0.9, rel: 1.5, pan: k ? 0.35 : -0.35 }); });
  if (e > 0.12) {
    const lead = c.turn?.[i] && P.lead !== 'solo' ? P.lead : c.lead ?? P.lead, struck = lead === 'glass', a = first ? Math.min(1.6, dur * 0.25) : dur * 0.09, span = dur * (last ? 0.72 : 0.8), at: number[] = []; let t = a; w.forEach(x => { at.push(t); t += x / sum * span; });
    foot.forEach((g, k) => { const len = w[k] / sum * span, end = last && k === foot.length - 1, d = end ? Math.max(len, dur - at[k] - 0.2) : len * 1.02, v = (0.3 + 0.5 * e) * (k === 0 ? 1 : 0.9); put(lead, at[k], d, M(g + P.oct), struck ? v * 0.9 : v, { att: Math.min(0.35, len * 0.3), rel: end ? 2.2 : 0.6, pan: -0.12, cut: lead === 'brass' ? [450 + 700 * e, 500 + 2200 * e] : undefined, bend: end && c.end === 'fall' ? -5 : 0 });
      if (e > 0.6) put(P.warm, at[k] + 0.04, d, M(g + P.oct - (fits(g - 2) > -9 ? 2 : 0)), v * 0.5, { att: 0.3, rel: 0.7, pan: 0.4, cut: P.warm === 'brass' ? [400, 900 + 1400 * e] : undefined }); if (e > 0.85) put('choir_a', at[k], d, M(g + 7), v * 0.6, { att: 0.2, rel: 0.8, pan: -0.45 }); });
  }
  if (e > 0.45) put(P.warm === 'reed' ? 'strings' : P.warm, 0.2, hold - 0.2, M(thi), 0.3 * e, { att: dur * 0.5, rel: 1.4, pan: 0.2 });
  if (P.hit && e > 0.2 && (first || last || e >= 0.5)) for (const [inst, v] of P.hit) put(inst, 0.02, 4, inst === 'bell' ? M(root + (M(root) < 44 ? 7 : 0)) : tonic, v * (0.4 + 0.7 * e));
  if (P.run && e > 0.15) { const [inst, step, v] = P.run, fig = [root, fif, root + 7, thi + 7, fif + 7, thi + 7, root + 7, fif]; for (let k = 0; k * step < dur - 0.3; k++) if (k % 8 < 3 + 6 * e) put(inst, k * step + 0.02 * r(), 3, M(fig[k % 8]), v * loud * (0.75 + 0.35 * r()), { pan: 0.5 * Math.sin(k * 0.8) }); }
  if (P.pulse && e > 0.4) for (let t = P.pulse; t < dur - 0.2; t += P.pulse) put(mood === 'mock' ? Math.round(t / P.pulse) % 2 ? 'tak' : 'doum' : 'taiko', t, 1, tonic, (0.18 + 0.32 * e) * (0.7 + 0.5 * t / dur));
  if (last && c.end === 'fall' && e > 0.05) { put('taiko', dur * 0.55, 2, tonic - 5, 0.3 + 0.5 * e); put('tam', dur * 0.55, 6, tonic, 0.2 + 0.25 * e); }
  // A climb into the loudest shots, so that the cut lands like a door.
  const next = i + 1 < n ? level(c, i + 1, n) : 0; if (next >= 0.75 && next > e + 0.15) { const L = Math.min(2.6, dur * 0.5); put('brass', dur - L, L, M(-7), 0.5 * next, { att: L, rel: 0.12, cut: [220, 2600] }); put('trem', dur - L, L, M(0), 0.45 * next, { att: L, rel: 0.12 }); }
  return out.sort((x, y) => x.t - y.t);
}

/** Short phrases for things the player has just done. Seconds, in the key of whatever is sounding. */
export type Sting = 'danger' | 'won' | 'secret' | 'guardian';
export function sting(kind: Sting, tonic: number, mode: Mode): Note[] {
  const M = (g: number) => { let m = tonic + semis(mode, g); while (m < 30) m += 12; return m; }, N = (i: Inst, t: number, d: number, m: number, v: number, x: Partial<Note> = {}): Note => ({ t, d, m, v, i, l: 'song', ...x });
  switch (kind) {
    case 'danger': return [N('taiko', 0, 1, tonic, 0.7), N('trem', 0, 1.6, M(0), 0.4, { att: 0.05, rel: 0.6 }), N('brass', 0.02, 1.3, M(-7), 0.6, { att: 0.04, rel: 0.5, cut: [2200, 400] }), N('brass', 0.02, 1.3, M(-6), 0.34, { att: 0.04, rel: 0.5, cut: [2000, 400], pan: 0.4 })];
    // The fight's last chord, let go of.
    case 'won': return [N('taiko', 0, 1, tonic, 0.6), N('strings', 0, 2.6, M(-7), 0.6, { att: 0.05, rel: 2.2 }), N('brass', 0, 1.9, M(0), 0.45, { att: 0.05, rel: 1.6, cut: [1600, 350] }), N('choir_o', 0.1, 2.8, M(fifth(mode, 0)), 0.4, { att: 0.3, rel: 2.2, pan: 0.3 }), N('harp', 0.5, 3, M(7), 0.3, { pan: -0.3 }), N('harp', 0.75, 3, M(11), 0.24)];
    case 'secret': return [0, 4, 7, 8, 11].map((g, k) => N(k === 4 ? 'glass' : 'harp', k * 0.22, 4, M(g + 7), 0.36 - 0.03 * k, { pan: k * 0.2 - 0.4 })).concat(N('choir_u', 0.5, 3, M(7), 0.36, { att: 0.8, rel: 2 }));
    case 'guardian': return [N('tam', 0, 6, tonic, 0.5), N('taiko', 0, 1, tonic - 5, 0.8), ...[0, 4, 7].map((g, k) => N('brass', 0.05, 3.4, M(g), 0.55 - 0.1 * k, { att: 0.08, rel: 2.2, cut: [2400, 300], pan: k * 0.4 - 0.4 })), ...[7, 11].map((g, k) => N('choir_a', 0.3, 4, M(g), 0.42, { att: 0.5, rel: 2.6, pan: k - 0.5 }))];
  }
}
