import { CANTOS, lineAt, LINES, pool } from '../sim/book/deeds.ts';
import { poemLine } from '../story/verse.ts';

/** A page holds five tercets, even when it straddles a canto boundary. */
export const LEAF = 15;
export const lastPage = (written: number) => Math.max(0, Math.ceil(written / LEAF) - 1);
export interface Place { level: string; offset: number }
export interface Passage extends Place { canto: number; line: number; text: string }
interface Row extends Passage { key: string }
type Totals = (level: string) => number;

export function contents(levels: string[], total: Totals) {
  return levels.flatMap(level => {
    let offset = 0;
    const written = total(level);
    return (CANTOS[level] ?? []).map(canto => {
      const of = LINES[canto - 1]!;
      const entry = { level, offset, canto, of, lines: Math.max(0, Math.min(of, written - offset)) };
      offset += of;
      return entry;
    });
  });
}

const fold = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}|['’]/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Index only verses this Journey has written. Construct on the first search, never in play. */
export function indexLines(levels: string[], total: Totals) {
  const rows: Row[] = [];
  for (const level of levels) {
    const written = total(level);
    for (let offset = 0; offset < written; offset++) {
      const { canto, line } = lineAt(level, offset)!;
      const text = poemLine(canto, line);
      if (text) rows.push({ level, offset, canto, line, text, key: fold(text) });
    }
  }
  return rows;
}

export function findLines(rows: Row[], query: string): Passage[] {
  const ref = query.trim().match(/^(?:inferno\s+)?(\d+)\s*[.:]\s*(\d+)$/i);
  if (ref) return rows.filter(r => r.canto === Number(ref[1]) && r.line === Number(ref[2]));
  const needle = fold(query);
  return needle ? rows.filter(r => r.key.includes(needle)) : [];
}

/** Reading preferences follow the reader on this browser. Never change Journey data or
 * disclose a bookmark until its page is available in the open Book. */
const KEY = 'inferno.reader';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const browserStore = () => { try { return window.localStorage; } catch { return null; } };
export class Reading {
  private pages = new Map<string, number>();
  private marks = new Set<string>();
  private store: Store | null;

  constructor(store: Store | null = browserStore()) {
    this.store = store;
    try {
      const raw = JSON.parse(store?.getItem(KEY) ?? '{}');
      const marks = new Set(Array.isArray(raw?.marks) ? raw.marks : []);
      for (const level of Object.keys(CANTOS)) {
        const page = raw?.pages?.[level], last = lastPage(pool(level));
        if (Number.isInteger(page) && page >= 0 && page <= last) this.pages.set(level, page);
        for (let i = 0; i <= last; i++) if (marks.has(level + '.' + i)) this.marks.add(level + '.' + i);
      }
    } catch { /* Reading still works with unavailable or damaged storage. */ }
  }

  resume(level: string, written: number) { return Math.min(this.pages.get(level) ?? 0, lastPage(written)); }
  remember(level: string, page: number) {
    this.pages.set(level, page);
    return this.save();
  }
  marked(level: string, page: number) { return this.marks.has(level + '.' + page); }
  toggle(level: string, page: number) {
    const key = level + '.' + page;
    if (!this.marks.delete(key)) this.marks.add(key);
    return this.save();
  }
  visible(levels: string[], total: Totals): Place[] {
    const places: Place[] = [];
    for (const level of levels) {
      const written = total(level);
      for (let offset = 0; offset < written; offset += LEAF) {
        if (this.marked(level, offset / LEAF)) places.push({ level, offset });
      }
    }
    return places;
  }
  private save() {
    if (!this.store) return false;
    try {
      this.store.setItem(KEY, JSON.stringify({ pages: Object.fromEntries(this.pages), marks: [...this.marks] }));
      return true;
    } catch { return false; }
  }
}
