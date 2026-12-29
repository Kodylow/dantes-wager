import type { SimEvent } from '../types.ts';
import { BESTS, Count, type Look, type Met, type Tick } from './count.ts';
import { CANTOS, DEEDS, HANDS, pool, WHOLE, worth, type Deed, type Hand } from './deeds.ts';
import { boon, BOONS, cost, paid, WORN, type Boon, type BoonId, type Lady } from './gifts.ts';

/** Lines he has just written: how many, for what, and whether that deed is now whole. */
export interface Won { level: string; deed: Deed; lines: number; done: boolean }
/** What is kept of a deed: how much, or which ones. */
type Got = number | string[];
const amount = (g: Got | undefined) => Array.isArray(g) ? g.length : g ?? 0;
/**
 * The book. What he does in a canto writes its lines, from the first one on, and the lines are what he spends.
 * Only the deeds and what he bought are kept; every number is worked out from them, so nothing can drift. What is written stays written: he can spend it, and still read it.
 * No page, no clock and no storage in here: whoever makes it hands in the saved text, is told when it has changed, and asks for `text()` when it suits.
 */
export class Book {
  private got: Record<string, Record<string, Got>> = {}; bought: BoonId[] = []; worn: BoonId[] = []; level = ''; private count = new Count(); private changed: () => void;
  constructor(text: string | null = null, changed: () => void = () => {}) {
    this.changed = changed; let o: { got?: unknown; bought?: unknown; worn?: unknown } = {}; try { const x: unknown = JSON.parse(text ?? '{}'); if (x && typeof x === 'object') o = x; } catch { /* corrupt */ }
    // Whatever is saved comes from outside: only what still makes sense is taken in.
    if (o.got && typeof o.got === 'object') for (const level of Object.keys(CANTOS)) { const row = (o.got as Record<string, unknown>)[level]; if (row && typeof row === 'object') for (const d of DEEDS[level]!) { const g = (row as Record<string, unknown>)[d.id]; if (d.ids ? Array.isArray(g) : typeof g === 'number' && Number.isFinite(g) && g > 0) (this.got[level] ??= {})[d.id] = d.ids ? d.ids.filter(i => (g as unknown[]).includes(i)) : Math.min(d.of, Math.floor(g as number)); } }
    if (Array.isArray(o.bought)) for (const id of o.bought) if (boon(id) && !this.bought.includes(id) && paid(this.bought.length + 1) <= this.written) this.bought.push(id);
    if (Array.isArray(o.worn)) this.worn = this.bought.filter(id => (o.worn as unknown[]).includes(id)).slice(0, WORN);
  }
  text() { return JSON.stringify({ v: 1, got: this.got, bought: this.bought, worn: this.worn }); }
  /** He begins, or comes back to, a canto. */
  open(level: string) { this.level = level; this.count = new Count(); }
  /** One event of the sim. */
  read(e: SimEvent, s: Look): Won[] { return CANTOS[this.level] ? this.pay(this.count.read(e, s)) : []; }
  /** A scene was heard to its end, and not passed over. */
  heard(id: string) { return this.pay([{ by: 'heard', id }]); }
  /** What a canto asks has been rightly answered. It pays once, whenever that is. */
  learn(canto: number): Won[] { const level = Object.keys(CANTOS).find(l => CANTOS[l]!.includes(canto)); return level ? this.pay([{ by: 'learn', id: String(canto) }], level) : []; }
  /** The cantos of a level whose question is still open. */
  asks(level: string) { const d = DEEDS[level]?.find(x => x.by === 'learn'), had = d && this.got[level]?.[d.id]; return (CANTOS[level] ?? []).filter(c => !(had as string[] | undefined)?.includes(String(c))); }
  /** Has he met this scene? */
  met(id: string) { return Object.values(this.got).some(l => Object.values(l).some(g => Array.isArray(g) && g.includes(id))); }
  /** Has he gone down to the end of it? */
  ended(level: string) { return this.got[level]?.p1 === 1; }
  private pay(ticks: Tick[], level = this.level) {
    const out: Won[] = [];
    for (const t of ticks) for (const d of DEEDS[level] ?? []) {
      if (d.by !== t.by) continue; const had = this.got[level]?.[d.id];
      if ('id' in t) { if (!d.ids) out.push(...this.keep(level, d, 1)); else if (d.ids.includes(t.id) && !(had as string[] | undefined)?.includes(t.id)) out.push(...this.keep(level, d, [...had as string[] ?? [], t.id])); }
      else out.push(...this.keep(level, d, (BESTS as readonly string[]).includes(t.by) ? t.n : amount(had) + t.n));
    }
    return out;
  }
  private keep(level: string, d: Deed, now: Got): Won[] {
    const had = this.got[level]?.[d.id], was = amount(had), n = Math.min(d.of, amount(now)); if (n <= was) return []; const before = this.lines(level, d);
    (this.got[level] ??= {})[d.id] = Array.isArray(now) ? now : n; const lines = this.lines(level, d) - before, done = n >= d.of; this.changed(); return lines || done ? [{ level, deed: d, lines, done }] : [];
  }
  /** How far a deed has come, 0 to `of`. */
  done(level: string, d: Deed) { return amount(this.got[level]?.[d.id]); }
  /** Lines written: by one deed, by one hand, or in the whole of a level. */
  lines(level: string, by?: Deed | Hand) { return DEEDS[level]!.reduce((n, d, i) => by === undefined || by === d || by === d.hand ? n + Math.floor(worth(level, i) * Math.min(1, this.done(level, d) / d.of)) : n, 0); }
  whole(level: string) { return this.lines(level) >= pool(level); }
  hands(level: string) { return HANDS.map(hand => ({ hand, lines: this.lines(level, hand), of: DEEDS[level]!.reduce((n, d, i) => d.hand === hand ? n + worth(level, i) : n, 0) })); }
  get written() { return Object.keys(CANTOS).reduce((n, l) => n + this.lines(l), 0); }
  get of() { return WHOLE; }
  /** Lines he can still spend. */
  get free() { return this.written - paid(this.bought.length); }
  /** What the next thing costs, whatever it is. */
  get price() { return cost(this.bought.length); }
  /** What each Lady offers next. */
  get offers(): Boon[] { return (['gentle', 'lucia', 'beatrice'] as Lady[]).flatMap(l => BOONS.find(b => b.from === l && !this.bought.includes(b.id)) ?? []); }
  /** Whether there is something to choose now. */
  get ready() { return this.offers.length > 0 && this.free >= this.price; }
  /** Takes what is offered, and puts it on if there is room. */
  buy(id: BoonId) { if (!this.ready || !this.offers.some(b => b.id === id)) return false; this.bought.push(id); if (this.worn.length < WORN) this.worn.push(id); this.changed(); return true; }
  /** Puts a gift on, or takes it off. Nothing happens when three are worn already. */
  wear(id: BoonId) { if (!this.bought.includes(id)) return false; if (this.worn.includes(id)) this.worn = this.worn.filter(x => x !== id); else if (this.worn.length < WORN) this.worn.push(id); else return false; this.changed(); return true; }
  /** The deed nearest to being whole that is not, as something to go for next. */
  next(level: string) { return [...DEEDS[level] ?? []].filter(d => this.done(level, d) < d.of).sort((a, b) => this.done(level, b) / b.of - this.done(level, a) / a.of)[0] ?? null; }
}
export type { Met };
