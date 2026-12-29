/** Everyone whose work we were given leave to use, read from the notes that stand beside the files, so nobody can be forgotten. */
export interface Credit { title: string; author: string; source: string; licence: string }
type Note = { title?: string; author?: string; source?: string; url?: string; licence?: string };
const files = import.meta.glob<unknown>(['../../public/assets/**/*credit.json', '../../public/assets/CREDITS.json'], { eager: true, import: 'default' });

export function gather(notes: unknown[]): Credit[] {
  const out = new Map<string, Credit>();
  for (const f of notes) for (const n of (Array.isArray(f) ? f : (f as { sources?: Note[] }).sources ?? [f]) as Note[]) {
    if (!n.title || !n.author || n.licence === 'ours') continue; const c = { title: n.title, author: n.author, source: n.source ?? n.url ?? '', licence: n.licence ?? '' }; out.set(c.source || `${c.author}|${c.title}`, c);
  }
  // Those whose licence asks for thanks come first; the rest are thanked because they deserve it.
  return [...out.values()].sort((a, b) => +b.licence.startsWith('CC-BY') - +a.licence.startsWith('CC-BY') || a.author.localeCompare(b.author));
}
export const CREDITS = gather(Object.values(files));
