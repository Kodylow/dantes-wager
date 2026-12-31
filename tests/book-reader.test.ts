import { beforeAll, describe, expect, it } from 'vitest';
import { CANTOS, lineAt, pool, WHOLE } from '../src/sim/book/deeds.ts';
import { loadPoem } from '../src/story/verse.ts';
import { Reading, contents, findLines, indexLines, lastPage } from '../src/ui/book-reader.ts';

beforeAll(async () => { await loadPoem(); });

describe('An index of earned verses', () => {
  it('crosses from the first to the second canto in the middle of a page', () => {
    const entries = contents(['wood'], () => 138);
    expect(entries.map(e => [e.canto, e.offset, e.lines])).toEqual([[1, 0, 136], [2, 136, 2]]);
    expect(lastPage(135)).toBe(8);
    expect(lastPage(136)).toBe(9);
    expect(lastPage(0)).toBe(0);
  });
  it('covers all 34 cantos without gaps or duplicate lines', () => {
    const entries = contents(Object.keys(CANTOS), pool);
    expect(entries.map(e => e.canto)).toEqual(Array.from({ length: 34 }, (_, i) => i + 1));
    for (const e of entries) expect(lineAt(e.level, e.offset)).toEqual({ canto: e.canto, line: 1 });
    expect(entries.reduce((n, e) => n + e.lines, 0)).toBe(WHOLE);
  });
  it('matches exact citations and words with punctuation, case and spacing differences', () => {
    const rows = indexLines(['wood', 'gate'], pool);
    expect(findLines(rows, 'Inferno 3.9')).toEqual(findLines(rows, '03:09'));
    expect(findLines(rows, 'all HOPE abandon ye  who')).toEqual(findLines(rows, '3.9'));
    expect(findLines(rows, '3.9')[0]).toMatchObject({ level: 'gate', offset: 8, text: 'All hope abandon, ye who enter in!”' });
    expect(findLines(rows, '2.1')[0]?.offset).toBe(136);
  });
  it('keeps the unwritten lines of an open chapter hidden', () => {
    const rows = indexLines(['gate'], () => 8);
    for (const query of ['hope abandon', '3.9', ' ', '.', '.*']) expect(findLines(rows, query)).toEqual([]);
    expect(findLines(rows, '3.8')).toHaveLength(1);
  });
});

describe('Reader preferences', () => {
  it('restores each chapter separately without overwriting progression or revealing locked pages', () => {
    const data = new Map([['inferno.book', 'untouched']]);
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } };
    const first = new Reading(store);
    first.remember('wood', 3);
    first.remember('gate', 7);
    first.toggle('wood', 3);
    first.toggle('gate', 7);
    const next = new Reading(store);
    expect(next.resume('wood', 95)).toBe(3);
    expect(next.resume('gate', 136)).toBe(7);
    expect(next.resume('gate', 1)).toBe(0);
    expect(next.visible(['wood', 'gate'], () => 46)).toEqual([{ level: 'wood', offset: 45 }]);
    expect(next.visible(['gate'], () => 0)).toEqual([]);
    next.toggle('wood', 3);
    expect(new Reading(store).visible(['wood', 'gate'], pool)).toEqual([{ level: 'gate', offset: 105 }]);
    expect(data.get('inferno.book')).toBe('untouched');
  });
  it('rejects invalid page numbers and keeps helping if storage fills up', () => {
    for (const raw of ['{', 'null', '{"pages":{"wood":-1},"marks":["wood.-1","gate.83","wood.1.2"]}']) {
      const reader = new Reading({ getItem: () => raw, setItem: () => { throw Error('full'); } });
      expect(reader.resume('wood', 200)).toBe(0);
      expect(reader.visible(['wood', 'gate'], pool)).toEqual([]);
      expect(reader.toggle('wood', 0)).toBe(false);
      expect(reader.marked('wood', 0)).toBe(true);
    }
  });
});
