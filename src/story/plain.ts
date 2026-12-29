import type { Line } from './types.ts';
import words from './plain.json' with { type: 'json' };

const PLAIN = words as Record<string, string>;
/** The plain English of a spoken line of the poem, or null when it has none: our own writing is plain already, and the book keeps Longfellow. */
export const plain = (l: Line): string | null => l.plain ?? (l.ref ? PLAIN[l.text] ?? null : null);
