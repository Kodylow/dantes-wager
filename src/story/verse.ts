import type { Line } from './types.ts';
type Poem = Record<string, string[]>;
let poem: Poem | null = null;
/** Fetch the poem once, so that quotations can be set as verse. Until it arrives they read as prose. */
export const loadPoem = () => import('../../content/poem/longfellow.json').then(m => { poem = m.default as Poem; }, () => {});
/** One line of it, or null until it has arrived. */
export const poemLine = (canto: number, line: number): string | null => poem?.[canto]?.[line - 1] ?? null;
/** Break a quotation where the poem breaks its lines. Text that already has breaks, or that is our own, is left alone. */
export function asVerse(l: Line, from: Poem | null = poem): string {
  if (!l.ref || !from || l.text.includes('\n')) return l.text; const [c, a, b] = l.ref, lines = (from[c] ?? []).slice(a - 1, b), whole = lines.join(' '), at = whole.indexOf(l.text); if (at < 0) return l.text;
  let out = '', k = 0; const ends = new Set<number>(); for (const q of lines) { k += q.length; ends.add(k); k++; }
  for (let i = 0; i < l.text.length; i++) out += ends.has(at + i) ? '\n' : l.text[i];
  return out;
}
/** Lines of the poem as they stand, or none until it has been fetched. */
export const linesOf = ([c, a, b]: readonly [number, number, number]): string[] => (poem?.[c] ?? []).slice(a - 1, b);
