import { expect, test } from 'vitest';
import { SCENES } from './index.ts';
import { plain } from './plain.ts';

const said = Object.values(SCENES).flatMap(s => s.shots.flatMap(x => x.line?.ref ? [{ id: s.id, l: x.line }] : []));
test('every spoken line of the poem has plain English to show', () => {
  expect(said.filter(({ l }) => !plain(l)).map(({ id, l }) => `${id} ${l.ref}: ${l.text}`)).toEqual([]);
});
test('the plain English has none of the old forms', () => {
  const old = /\b(thou|thee|thy|thine|hath|doth|dost|hast|behoves?|whilom|unto|ye|’tis)\b/i;
  expect(said.map(({ l }) => plain(l)!).filter(t => t && old.test(t))).toEqual([]);
});
