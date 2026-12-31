import { describe, expect, it } from 'vitest';
import { listening, trimDb } from '../src/audio/listening.ts';
import { parsePrefs } from '../src/ui/prefs.ts';
import { Transcript } from '../src/ui/transcript.ts';

describe('listening preferences', () => {
  it('leaves the authored mix alone for old saves', () => {
    expect(parsePrefs('{"volume":0.35}').mix).toBeUndefined();
    for (const b of ['blow', 'foley', 'sfx', 'music', 'voice', 'amb'] as const)
      expect(trimDb({}, b, true)).toBe(0);
  });
  it('filters malformed data and bounds each channel', () => {
    expect(listening({ voice: -1, amb: 7, music: NaN, effects: 'off', focus: 1, night: true }))
      .toEqual({ voice: 0, amb: 1, night: true });
    const mix = { voice: 1, music: 0, effects: 0.5, amb: 0.8, focus: true, night: true };
    expect(parsePrefs(JSON.stringify({ mix })).mix).toEqual(mix);
  });
  it('changes all effect sends without lowering speech or score', () => {
    for (const b of ['blow','sfx','foley'] as const) expect(trimDb({ effects: 0 }, b, false)).toBe(-Infinity);
    expect(trimDb({ effects: 0 }, 'music', false)).toBe(0);
    expect(trimDb({ effects: 0 }, 'voice', false)).toBe(0);
  });
  it('makes room for audible voices only while speaking', () => {
    expect(trimDb({ focus: true }, 'music', true)).toBe(-9);
    expect(trimDb({ focus: true }, 'voice', true)).toBe(0);
    expect(trimDb({ focus: true }, 'music', false)).toBe(0);
    expect(trimDb({ focus: true, voice: 0 }, 'amb', true)).toBe(0);
  });
});
it('keeps the last sixty distinct consecutive subtitles with attribution', () => {
  const t = new Transcript();
  for (let i = 0; i < 65; i++) t.record('A', String(i));
  t.record('A', '64');
  t.record('B', '64', 'ref');
  expect(t.recent).toHaveLength(60);
  expect(t.recent[0]).toEqual({ speaker: 'B', words: '64', source: 'ref' });
  expect(t.recent.at(-1)?.words).toBe('6');
});
