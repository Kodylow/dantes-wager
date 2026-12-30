import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import SOURCES from '../content/verdicts.sources.json';
import POEM from '../content/poem/longfellow.json';
import { EXECUTIONS, pace, type BeatKind, type Execution } from '../src/sim/combat/executions.ts';
import type { Sim } from '../src/sim/sim.ts';
import { CUTS, RECIPES } from '../src/audio/sfx/bank.ts';
import { long } from '../src/audio/sfx/execution.ts';
import { Judge, SPOKEN, VERDICTS, wait } from '../src/story/verdicts.ts';

const bare = (s: string) => s.toLowerCase().replace(/[‘’']/g, '’').replace(/[^\p{L}’]+/gu, ' ').replace(/’ /g, '’').trim(), poem = POEM as Record<string, string[]>;
describe('what he says', () => {
  it.each(Object.entries(VERDICTS))('%s is written where it says it is, in both tongues', (_, v) => {
    expect([v.ref, v.verse, v.prayer].filter(Boolean).length).toBe(1); expect(v.for.length).toBeGreaterThan(0);
    if (v.ref) { const [c, a, b] = v.ref; expect(poem[c].slice(a - 1, b).join(' ')).toContain(v.en.replace(/[.,;!]$/, '')); expect(bare((SOURCES.inferno as Record<string, string>)[`${c}.${a}${b > a ? `-${b}` : ''}`])).toContain(bare(v.text)); }
    else if (v.prayer) { const s = (SOURCES.prayers as Record<string, { latin: string; english: string }>)[v.prayer]; expect(bare(s.english)).toContain(bare(v.en)); expect(bare(s.latin)).toContain(bare(v.text)); }
    else { const s = (SOURCES.verses as Record<string, { vulgate: string; kingJames: string }>)[v.verse!]; expect(bare(s.kingJames)).toContain(bare(v.en)); expect(bare(s.vulgate)).toContain(bare(v.text)); }
  });
  it('has a voice for every line, one after another in one file', () => { expect(Object.keys(SPOKEN)).toEqual(Object.keys(VERDICTS)); expect(existsSync('public/assets/sound/dante.flac')).toBe(true); let end = 0; for (const [id, [at, len, land]] of Object.entries(SPOKEN)) { expect(at, id).toBeGreaterThanOrEqual(end); expect(land, id).toBeGreaterThan(0.3); expect(land, id).toBeLessThan(len); expect(len, id).toBeLessThan(7); end = at + len; }
    // FLAC keeps its own length: 36 bits of samples in the first block.
    const b = readFileSync('public/assets/sound/dante.flac'), rate = b.readUIntBE(18, 3) >> 4, n = (b[21] & 15) * 2 ** 32 + b.readUInt32BE(22); expect(n / rate).toBeGreaterThanOrEqual(end - 0.01); });
  it('knows every line that a finisher asks for', () => { for (const [id, e] of Object.entries(EXECUTIONS) as [string, Execution][]) for (const l of e.verdict?.says ?? []) expect(VERDICTS[l], `${id} asks for ${l}`).toBeDefined(); });
});
/** A finisher run as the game runs it: slowed where it is slowed, held where it is held, sixty frames a second. */
function run(x: Execution, id: string, fps = 60) {
  const fin = { id, foe: 'a' }, s = { cutscene: null, hitstop: 0, player: { state: 'finish', t: 0, fin } } as unknown as Sim, j = new Judge(), P = s.player as { t: number; state: string; fin: unknown }; let time = 0, stop = 0, acc = 0, kill = NaN, said = NaN, line = '', quiet = NaN;
  for (; time < 14; time += 1 / fps) {
    acc += 1 / fps * (s.hitstop > 0 || P.state !== 'finish' ? 1 : pace(x, P.t)); while (acc >= 1 / 60) { acc -= 1 / 60; if (s.hitstop > 0) { s.hitstop--; continue; } P.t += 1 / 60; const q = x.stops[stop]; if (q && P.t >= q.at) { stop++; s.hitstop = q.ticks; if (q.at === x.kill) kill = time; } if (P.t >= x.dur) { P.state = 'move'; P.fin = null; } }
    const l = j.update(s, 1 / fps); if (l) { expect(said).toBeNaN(); said = time; line = l; } if (line && !j.now && Number.isNaN(quiet)) quiet = time;
  }
  return { kill, said, line, quiet };
}
describe('when he says it', () => {
  const sayable = (Object.entries(EXECUTIONS) as [string, Execution][]).filter(([, e]) => e.verdict && !e.verdict.after && e.stops[e.verdict.blow!].at === e.kill);
  it.each(sayable)('%s: the last word is out just before the steel is in', (id, x) => { for (const fps of [30, 60, 144]) { const r = run(x, id, fps), gap = r.kill - (r.said + SPOKEN[r.line][2]); expect(gap, `${fps}`).toBeGreaterThan(0.08); expect(gap, `${fps}`).toBeLessThan(0.26); expect(r.quiet).toBeGreaterThan(r.said + SPOKEN[r.line][1]); } });
  it.each(Object.entries(EXECUTIONS) as [string, Execution][])('%s leaves room for each of its lines before its blow', (_, x) => { const v = x.verdict; if (v?.blow === undefined) return; const room = wait(x, 0, x.stops[v.blow].at); for (const l of v.says) expect(SPOKEN[l][2] + 0.16, `${l} in ${room.toFixed(2)} s`).toBeLessThanOrEqual(room); });
  it('waits for the body, if it is told to', () => { const x = { ...EXECUTIONS.scissors, verdict: { says: ['pass'], after: true } } as Execution, was = EXECUTIONS.scissors.verdict; (EXECUTIONS.scissors as Execution).verdict = x.verdict; const r = run(x, 'scissors'); (EXECUTIONS.scissors as Execution).verdict = was; expect(r.line).toBe('pass'); expect(r.said).toBeGreaterThan(r.kill + 0.3); });
  it('gives the dead man as long as it is told to before the prayer', () => { const E = EXECUTIONS.scissors as Execution, was = E.verdict, at = (after: number | true) => { E.verdict = { says: ['requiescat.1'], after }; const r = run(E, 'scissors'); E.verdict = was; expect(r.line).toBe('requiescat.1'); return r.said - r.kill; }; expect(at(0.8)).toBeGreaterThan(at(true) + 0.3); });
  it('says nothing over the short ones', () => expect(run({ ...EXECUTIONS.scissors }, 'front1').line).toBe(''));
});
describe('how a long finisher sounds', () => {
  const heard = (x: Execution, on: 'umbra' | 'brute') => { const f = long(x, on, () => 0.5); for (const l of [...f.stops.flat(), ...f.cues.flatMap(c => c.ls)]) { expect(CUTS[l.n] ?? RECIPES[l.n], l.n).toBeDefined(); expect(Number.isFinite(l.db)).toBe(true); expect(l.db).toBeLessThan(8); } return f; };
  it.each(Object.entries(EXECUTIONS) as [string, Execution][])('%s has a sound for each stop, and quiet before the last', (_, x) => { const f = heard(x, 'umbra'); expect(f.stops).toHaveLength(x.stops.length); expect(f.stops.every(l => l.length > 2)).toBe(true); expect(f.cues.some(c => c.hush && c.t < x.kill && c.t > x.kill - 0.3)).toBe(true); });
  it('knows every kind of beat there is', () => { const all: BeatKind[] = ['start', 'catch', 'crack', 'take', 'stab', 'pierce', 'knee', 'step', 'tear', 'lay', 'hold', 'cut', 'slice', 'boot', 'fall', 'slide', 'climb', 'wrench', 'leap', 'land', 'lift', 'slam', 'press', 'jaw', 'pour', 'rise', 'freeze', 'shatter', 'raise', 'toss', 'burst']; for (const kind of all) for (const on of ['umbra', 'brute'] as const) heard({ ...EXECUTIONS.scissors, beats: [{ at: 0, kind, ticks: 0 }, { at: 1, kind, ticks: 6 }], kill: 1, stops: [{ at: 1, ticks: 6 }] } as Execution, on); });
});
