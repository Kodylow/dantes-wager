import { expect, it } from 'vitest';
import { CREDITS, gather } from '../src/ui/credits.ts';

it('names everyone whose licence asks to be named', () => {
  for (const who of ['Taylor (r.taylor)', 'DJMaesen (bumstrum)']) expect(CREDITS.some(c => c.author === who && c.licence === 'CC-BY-4.0' && c.source.startsWith('https://')), who).toBe(true);
  expect(CREDITS[0].licence).toMatch(/^CC-BY/);
});
it('thanks a source once, however many files came from it', () => expect(gather([[{ title: 'a', author: 'b', source: 'c', licence: 'CC0-1.0' }], { sources: [{ title: 'a', author: 'b', url: 'c', licence: 'CC0-1.0' }] }])).toHaveLength(1));
