import type { SimEvent } from '../types.ts';
import { BESTS, Count, type Look, type Met, type Tick } from './count.ts';
import { CANTOS, DEEDS, HANDS, pool, WHOLE, worth, type Deed, type Hand } from './deeds.ts';
import type { WeaponId } from '../arsenal/types.ts';
import type { ArtId } from '../warrior/arts.ts';
import { art, boon, BOONS, cost, paid, WORN, TAUGHT, type Boon, type BoonId, type Bought, type Lady } from './gifts.ts';
import { FIRST, SETS, type SetId } from '../warrior/sets.ts';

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
  private got: Record<string, Record<string, Got>> = {}; bought: Bought[] = []; /** Weapons he has ever won: each has something to teach. */ arms: WeaponId[] = ['blade']; worn: BoonId[] = []; /** Armour he has won, and what he has on. Kept for ever. */ sets: SetId[] = [...FIRST]; dress: SetId = FIRST[0]!; level = ''; private count = new Count(); private changed: () => void;
  constructor(text: string | null = null, changed: () => void = () => {}) {
    this.changed = changed; this.take(text);
  }
  /** Becomes the book that is saved in this text. */
  take(text: string | null) {
    this.got = {}; this.bought = []; this.arms = ['blade']; this.worn = []; this.sets = [...FIRST]; this.dress = FIRST[0]!; let o: { v?: unknown; got?: unknown; bought?: unknown; worn?: unknown; sets?: unknown; arms?: unknown; dress?: unknown } = {}; try { const x: unknown = JSON.parse(text ?? '{}'); if (x && typeof x === 'object') o = x; } catch { /* corrupt */ }
    // Whatever is saved comes from outside: only what still makes sense is taken in.
    if (o.got && typeof o.got === 'object') for (const level of Object.keys(CANTOS)) { const row = (o.got as Record<string, unknown>)[level]; if (row && typeof row === 'object') for (const d of DEEDS[level]!) { const g = (row as Record<string, unknown>)[d.id]; if (d.ids ? Array.isArray(g) : typeof g === 'number' && Number.isFinite(g) && g > 0) (this.got[level] ??= {})[d.id] = d.ids ? d.ids.filter(i => (g as unknown[]).includes(i)) : Math.min(d.of, Math.floor(g as number)); } }
    // Earlier books could credit a completed conversation without recording
    // its encounter. Only migrate IDs validated against both deed lists.
    for (const [level, row] of Object.entries(this.got)) {
      const deeds = DEEDS[level]!;
      const heard = new Set(deeds.filter(d => d.by === 'heard').flatMap(d => {
        const ids = row[d.id]; return Array.isArray(ids) ? ids : [];
      }));
      for (const d of deeds) if (d.by === 'scene' && d.ids) {
        const met = row[d.id];
        const ids = d.ids.filter(id => heard.has(id) || (Array.isArray(met) && met.includes(id)));
        if (ids.length) row[d.id] = ids;
      }
    }
    if (Array.isArray(o.bought)) for (const id of o.bought) if ((boon(id) || art(id)) && !this.bought.includes(id) && paid(this.bought.length + 1) <= this.written) this.bought.push(id);
    if (Array.isArray(o.worn)) this.worn = this.bought.filter((id): id is BoonId => !!boon(id) && (o.worn as unknown[]).includes(id)).slice(0, WORN);
    if (Array.isArray(o.arms)) this.arms = (Object.keys(TAUGHT) as WeaponId[]).filter(w => w === 'blade' || (o.arms as unknown[]).includes(w));
    if (Array.isArray(o.sets)) this.sets = SETS.map(x => x.id).filter(id => FIRST.includes(id) || (o.sets as unknown[]).includes(id)); this.dress = /* Before the second kind of book no armour could be seen, and all of them say the same. */ (o.v === 2 ? this.sets.find(id => id === o.dress) : undefined) ?? this.dress;
  }
  text() { return JSON.stringify({ v: 2, got: this.got, bought: this.bought, worn: this.worn, arms: this.arms, sets: this.sets, dress: this.dress }); }
  /** These are the weapons he has now. */
  hold(have: readonly WeaponId[]) { for (const w of have) if (w in TAUGHT && !this.arms.includes(w)) { this.arms.push(w); this.changed(); } }
  /** He has won a set of armour. False when he had it already. */
  win(id: SetId) { if (this.sets.includes(id) || !SETS.some(x => x.id === id)) return false; this.sets.push(id); this.changed(); return true; }
  /** Puts a set on. */
  don(id: SetId) { if (!this.sets.includes(id) || this.dress === id) return false; this.dress = id; this.changed(); return true; }
  /** He begins, or comes back to, a canto. */
  open(level: string) { this.level = level; this.count = new Count(); }
  /** One event of the sim. */
  read(e: SimEvent, s: Look): Won[] { return CANTOS[this.level] ? this.pay(this.count.read(e, s)) : []; }
  /** A scene is over. One that was passed over pays the same: he was there. */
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
  /** What each of his weapons has to teach next. */
  get lessons(): ArtId[] { return this.arms.flatMap(w => TAUGHT[w].find(id => !this.bought.includes(id)) ?? []); }
  get learned(): ArtId[] { return this.bought.filter((id): id is ArtId => !!art(id)); }
  /** Whether there is a gift to choose now. */
  get ready() { return this.offers.length > 0 && this.free >= this.price; }
  /** Whether there is a technique to learn now. */
  get apt() { return this.lessons.length > 0 && this.free >= this.price; }
  /** Takes what is offered, and puts it on if there is room. */
  buy(id: Bought) { if (this.free < this.price || !this.offers.some(b => b.id === id) && !this.lessons.includes(id as ArtId)) return false; this.bought.push(id); const b = boon(id); if (b && this.worn.length < WORN) this.worn.push(b.id); this.changed(); return true; }
  /** Puts a gift on, or takes it off. Nothing happens when three are worn already. */
  wear(id: BoonId) { if (!this.bought.includes(id)) return false; if (this.worn.includes(id)) this.worn = this.worn.filter(x => x !== id); else if (this.worn.length < WORN) this.worn.push(id); else return false; this.changed(); return true; }
  /** The deed nearest to being whole that is not, as something to go for next. */
  next(level: string) { return [...DEEDS[level] ?? []].filter(d => this.done(level, d) < d.of).sort((a, b) => this.done(level, b) / b.of - this.done(level, a) / a.of)[0] ?? null; }
}
export type { Met };
