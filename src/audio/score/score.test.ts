import { describe, expect, it } from 'vitest';
import { ORDER } from '../../levels/index.ts';
import type { Note } from './craft.ts';
import { BATTLES } from './battles.ts';
import { compose, SCORES } from './scores.ts';
import { invert, MOTIF, rhyme, semis } from './theory.ts';

const key = (n: Note[]) => n.map(x => [x.i, x.l, x.t.toFixed(3), x.m, x.v.toFixed(3)].join()).join('|');
/** Share of beat-weighted overlaps between held notes that are semitones, sevenths or tritones. */
function clash(notes: Note[]) { let all = 0, bad = 0; notes.forEach((a, i) => { for (const b of notes.slice(i + 1)) { const o = Math.min(a.t + a.d, b.t + b.d) - Math.max(a.t, b.t); if (o <= 0.3) continue; const w = o * a.v * b.v, k = Math.abs(a.m - b.m) % 12; all += w; if (k === 1 || k === 11 || k === 6) bad += w; } }); return bad / all; }

describe('score', () => {
  it('has a score of its own for every level, and the way out', () => { for (const id of [...ORDER, 'ascend', 'end']) expect(SCORES[id], id).toBeDefined(); expect(new Set(ORDER.map(i => SCORES[i])).size).toBe(12); });
  it('sinks a semitone a circle, and comes out an octave under where it began', () => { ORDER.forEach((id, i) => expect(SCORES[id].tonic).toBe(50 - i)); expect(SCORES.ascend.tonic).toBe(SCORES.wood.tonic - 12); });
  it('turns the falling motif into a rising one', () => { expect(MOTIF.at(-1)! < MOTIF[0]).toBe(true); expect(invert(MOTIF)).toEqual([0, -1, 0, 2, 1, 3, 4]); });
  it('rhymes aba bcb cdc', () => expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map(rhyme)).toEqual([0, 1, 0, 1, 2, 1, 2, 3, 2]));
  it('is the same every time', () => { for (const id of ORDER) for (const n of [0, 5, 13]) expect(key(compose(id, n).notes)).toBe(key(compose(id, n).notes)); });
  it('never repeats a line exactly', () => { for (const id of ORDER.filter(i => i !== 'dis')) expect(new Set(Array.from({ length: 24 }, (_, n) => key(compose(id, n).notes))).size, id).toBe(24); });
  it('stays in range, in order and inside the line', () => { for (const id of [...ORDER, 'ascend', ...Object.keys(BATTLES)]) for (let n = 0; n < 24; n++) { const { beats, notes } = compose(id, n); let t = 0; for (const x of notes) { expect(x.t).toBeGreaterThanOrEqual(t); t = x.t; expect(x.t, id).toBeLessThan(beats + 0.05); expect(x.m, `${id} ${x.i}`).toBeGreaterThanOrEqual(26); expect(x.m, `${id} ${x.i}`).toBeLessThanOrEqual(88); expect(x.v).toBeLessThanOrEqual(1.1); expect(x.d).toBeGreaterThan(0); } } });
  it('is mostly consonant between held voices when nobody is fighting; only fraud grates', () => { for (const id of [...ORDER, 'ascend']) { let c = 0; for (let n = 0; n < 12; n++) c += clash(compose(id, n).notes.filter(x => ['bed', 'song', 'pad'].includes(x.l))) / 12; if (id === 'malebolge') { expect(c).toBeGreaterThan(0.16); expect(c).toBeLessThan(0.25); } else expect(c, id).toBeLessThan(0.16); } });
  it('is at worst rough, never noise, while something hunts you', () => { for (const id of Object.keys(BATTLES)) { let c = 0; for (let n = 0; n < 12; n++) c += clash(compose(id, n).notes.filter(x => ['bed', 'song', 'pad'].includes(x.l))) / 12; expect(c, id).toBeLessThan(id === 'furies' ? 0.5 : 0.3); } });
  it('strips dis almost bare', () => { const per = (id: string) => { const l = compose(id, 1); return l.notes.filter(x => !['pulse', 'drive', 'blaze', 'fury', 'rage'].includes(x.l)).length / (l.beats * 60 / SCORES[id].bpm); }; for (const id of ORDER.filter(i => i !== 'dis')) expect(per('dis'), id).toBeLessThan(per(id)); expect(compose('dis', 0).notes.filter(x => x.l === 'song').length).toBe(1); });
  it('cocytus loses a note a line until one is left', () => expect([0, 1, 2, 3, 4, 5, 6].map(n => compose('cocytus', n).notes.filter(x => x.l === 'song' && x.i === 'choir_ice').length)).toEqual([7, 6, 5, 4, 3, 2, 1]));
  it('avarice: tune and mirror meet on a unison', () => expect(semis('dorian', MOTIF[3])).toBe(semis('dorian', invert(MOTIF)[3])));
});
