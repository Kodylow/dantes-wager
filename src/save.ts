import { ORDER } from './levels/index.ts';

/** Where the story stands: the canto, and the last checkpoint in it, or null at its beginning. One place in the browser, written over at every checkpoint. */
export interface Save { level: string; kept: unknown }
const KEY = 'inferno.save', OLD = 'inferno.level';
export function parseSave(text: string | null, old: string | null = null): Save | null {
  try { const x = JSON.parse(text ?? 'null') as Partial<Save> | null; if (x && typeof x === 'object' && typeof x.level === 'string' && ORDER.includes(x.level)) return { level: x.level, kept: x.kept ?? null }; } catch { /* corrupt */ }
  return old && ORDER.includes(old) ? { level: old, kept: null } : null; // from before there were checkpoints in it
}
/** Whom he has met and killed (`sim/known.ts`). Beside the save, since going back to a checkpoint takes none of it away. */
const KNOWN = 'inferno.known';
export function parseKnown(text: string | null): { met: string[]; slain: string[] } {
  const some = (x: unknown) => Array.isArray(x) ? x.filter((k): k is string => typeof k === 'string') : [];
  try { const x = JSON.parse(text ?? 'null') as { met?: unknown; slain?: unknown } | null; return { met: some(x?.met), slain: some(x?.slain) }; } catch { return { met: [], slain: [] }; }
}
export const readKnown = () => { try { return parseKnown(localStorage.getItem(KNOWN)); } catch { return parseKnown(null); } };
export const writeKnown = (k: { met: string[]; slain: string[] } | null) => { try { if (k) localStorage.setItem(KNOWN, JSON.stringify(k)); else localStorage.removeItem(KNOWN); } catch { /* the browser keeps nothing */ } };
export const readSave = (): Save | null => { try { return parseSave(localStorage.getItem(KEY), localStorage.getItem(OLD)); } catch { return null; } };
/** False where the browser keeps nothing: the story then lasts only as long as the page. */
export const writeSave = (s: Save): boolean => { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } };
