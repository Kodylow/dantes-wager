import { CANTOS, type Canto } from './cantos.ts';
const froms = (c: Canto) => c.from === undefined ? [] : Array.isArray(c.from) ? c.from : [c.from];
/** The cantos of a level, in order. */
export const cantosOf = (level: string) => CANTOS.filter(c => c.level === level);
/** A level that opens in the last part of a canto named in the level before. */
const OPENS: Record<string, number> = { styx: 7 };
/** Which canto he has come to: the furthest whose beginning has been passed. Null in a level that is not of the poem. */
export function cantoAt(level: string, fired: ReadonlySet<string>): Canto | null {
  let at: Canto | null = CANTOS[(OPENS[level] ?? 0) - 1] ?? null; for (const c of cantosOf(level)) if (!c.from || froms(c).some(t => fired.has(t))) at = c; return at;
}
