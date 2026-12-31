import { circle, ORDER, told } from '../levels/order.ts';

/** The player's journeys, up to nine of them. The one being played lives under the browser keys the game has always used, so that a save from before there were several opens as it did. The others lie beside it as whole copies of those keys.
 *  The page tells us when to put a copy away and when to bring another out. */
export interface Shelf { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
/** All that belongs to one journey and not to the player. */
export const LIVE = ['inferno.save', 'inferno.level', 'inferno.known', 'inferno.met', 'inferno.book', 'inferno.choices', 'inferno.rivals'] as const;
/** The part of `inferno.ui` that belongs to a journey: how far it came, and what lies on his four keys. */
export interface Reach { reached: number; finished: boolean; slots: unknown[] }
export const FRESH: Reach = { reached: 0, finished: false, slots: [] };
/** What the page of journeys shows of one. */
export interface Card { id: string; name?: string; protected?: boolean; /** When it was last played. */ at: number; level: string; /** What he was about. */ place: string; lines: number; /** Seconds played. */ secs: number; /** A small picture, as a data address. */ pic: string }
export interface Progress { level: string; objective: string; unlocked: number; finished: boolean }
interface Kept { keys: Record<string, string>; reach: Reach }
export type ImportResult = { card: Card } | { error: 'full' | 'invalid' | 'version' | 'storage' };
export const MOST = 9;
const INDEX = 'inferno.journeys', ONE = 'inferno.journey.', FORMAT = 'dantes-wager-journey';
const text = (x: unknown, d = '', most = 200) => typeof x === 'string' ? x.slice(0, most) : d, count = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : 0;
const picture = (x: unknown) => typeof x === 'string' && x.length < 200000 && /^data:image\/(jpeg|webp|png);base64,[\w+/=]+$/.test(x) ? x : '';
export const NAME_LENGTH = 32;
const nameOf = (x: unknown) => Array.from(text(x).trim().replace(/\s+/g, ' ')).slice(0, NAME_LENGTH).join('');
function card(x: unknown): Card | null {
  if (!x || typeof x !== 'object') return null;
  const c = x as Record<string, unknown>, id = text(c.id, '', 40), name = nameOf(c.name);
  return /^\w+$/.test(id) ? { id, ...(name && { name }), ...(c.protected === true && { protected: true }),
    at: count(c.at), level: text(c.level, '', 40), place: text(c.place), lines: Math.round(count(c.lines)), secs: count(c.secs), pic: picture(c.pic) } : null;
}
function kept(x: unknown): Kept | null {
  if (!x || typeof x !== 'object') return null; const o = x as { keys?: unknown; reach?: unknown }, keys: Record<string, string> = {}; if (!o.keys || typeof o.keys !== 'object') return null;
  for (const k of LIVE) { const v = (o.keys as Record<string, unknown>)[k]; if (typeof v === 'string') keys[k] = v; }
  const r = (o.reach && typeof o.reach === 'object' ? o.reach : {}) as Record<string, unknown>; return { keys, reach: { reached: Math.round(count(r.reached)), finished: r.finished === true, slots: Array.isArray(r.slots) ? r.slots.slice(0, 4) : [] } };
}
const json = (t: string | null): unknown => { try { return JSON.parse(t ?? 'null'); } catch { return null; } };

function checkpointLevel(keys: Record<string, string>) {
  const s = json(keys['inferno.save']) as { level?: unknown; kept?: unknown } | null;
  if (s?.kept != null && (typeof s.kept !== 'object' || Array.isArray(s.kept))) return null;
  // A damaged modern checkpoint must not quietly become an older chapter.
  const level = 'inferno.save' in keys ? text(s?.level) : keys['inferno.level'];
  return level && told(level) ? level : null;
}

export class Journeys {
  private S: Shelf; private cards: Card[] = []; private live = '';
  // Keep the last few erasures in this tab only. Erasing must free space on
  // the shelf, even when no more checkpoints can be written.
  private removed: { card: Card; kept: Kept }[] = [];
  constructor(S: Shelf) {
    this.S = S; const o = json(this.get(INDEX)) as { now?: unknown; cards?: unknown } | null; if (Array.isArray(o?.cards)) for (const c of o.cards) { const x = card(c); if (x && !this.cards.some(y => y.id === x.id)) this.cards.push(x); }
    // Whoever played before there were several has one: the one he is in.
    this.live = this.cards.some(c => c.id === o?.now) ? o!.now as string : ''; if (!this.live) { const c = this.blank(); this.cards.push(c); this.live = c.id; }
  }
  private get(k: string) { try { return this.S.getItem(k); } catch { return null; } }
  private blank(): Card { let n = 1; while (this.cards.some(c => c.id === `j${n}`)) n++; return { id: `j${n}`, at: 0, level: '', place: '', lines: 0, secs: 0, pic: '' }; }
  private write() { this.S.setItem(INDEX, JSON.stringify({ v: 1, now: this.live, cards: this.cards })); }
  /** The last played first. */ get list(): readonly Card[] { return [...this.cards].sort((a, b) => +(b.id === this.live) - +(a.id === this.live) || b.at - a.at); }
  get now(): Card { return this.cards.find(c => c.id === this.live)!; } get full() { return this.cards.length >= MOST; }
  /** Says how the journey being played stands. False where the browser keeps nothing, or no more. */
  tell(c: Partial<Omit<Card, 'id'>>): boolean {
    Object.assign(this.now, c); try { this.write(); return true; } catch { /* full: the pictures go before the words do */ }
    const pics = this.cards.map(c => c.pic); for (const c of this.cards) c.pic = ''; try { this.write(); return true; } catch { this.cards.forEach((c, i) => { c.pic = pics[i]!; }); return false; }
  }
  private copy(reach: Reach): Kept { const keys: Record<string, string> = {}; for (const k of LIVE) { const v = this.get(k); if (v !== null) keys[k] = v; } return { keys, reach }; }
  /** Puts these under the live keys, or if the browser will not have it, leaves everything as it was. */
  private lay(k: Kept): boolean {
    const was = this.copy(FRESH).keys, put = (x: Record<string, string>) => { for (const n of LIVE) this.S.removeItem(n); for (const [n, v] of Object.entries(x)) this.S.setItem(n, v); };
    try { put(k.keys); return true; } catch { try { put(was); } catch { /* it fitted a moment ago */ } return false; }
  }
  /** Puts the one being played away and takes up another. Gives how far that one had come, or null, with nothing changed. */
  go(id: string, reach: Reach): Reach | null {
    if (id === this.live) return reach; const next = kept(json(this.get(ONE + id))); if (!next || !this.cards.some(c => c.id === id)) return null; return this.over(id, next, reach);
  }
  private over(id: string, next: Kept, reach: Reach): Reach | null {
    const from = this.live; try { this.S.setItem(ONE + from, JSON.stringify(this.copy(reach))); } catch { this.drop(ONE + from); return null; }
    if (!this.lay(next)) { this.drop(ONE + from); return null; } this.live = id;
    // Its copy goes only once the page of contents says that it is the one being played.
    try { this.write(); } catch { this.live = from; this.lay(kept(json(this.get(ONE + from)))!); this.drop(ONE + from); return null; } this.drop(ONE + id); return next.reach;
  }
  private drop(k: string) { try { this.S.removeItem(k); } catch { /* blocked */ } }
  /** Puts the one being played away and begins another from nothing. */
  fresh(reach: Reach): Reach | null { if (this.full) return null; const c = this.blank(); c.at = Date.now(); this.cards.push(c); const r = this.over(c.id, { keys: {}, reach: { ...FRESH } }, reach); if (!r) this.cards = this.cards.filter(x => x !== c); return r; }
  /** Write a change to the index without touching any of the seven save keys. */
  private change(id: string, edit: (c: Card) => void) {
    const i = this.cards.findIndex(c => c.id === id);
    if (i < 0) return false;
    const before = this.cards[i]!, after = { ...before };
    edit(after);
    this.cards[i] = after;
    try { this.write(); return true; } catch { this.cards[i] = before; return false; }
  }
  rename(id: string, name: string) {
    return this.change(id, c => { const n = nameOf(name); if (n) c.name = n; else delete c.name; });
  }
  protect(id: string) {
    return this.change(id, c => { if (c.protected) delete c.protected; else c.protected = true; });
  }
  /** The captured picture can be ahead of the actual restart point. Use the
   * checkpoint itself for the next objective and the guardian's own level. */
  progress(id: string, reach: Reach): Progress | null {
    const c = this.cards.find(c => c.id === id);
    if (!c) return null;
    const stored = id === this.live ? null : kept(json(this.get(ONE + id)));
    if (!stored && id !== this.live) return null;
    const value = (key: string) => stored ? stored.keys[key] ?? null : this.get(key);
    const s = json(value('inferno.save')) as { level?: unknown; kept?: { objective?: unknown } } | null;
    const level = [text(s?.level), value('inferno.level'), c.level].find(l => l && told(l)) || '';
    const r = stored?.reach ?? reach;
    const unlocked = r.finished ? ORDER.length : Math.min(ORDER.length, 1 + Math.max(ORDER.indexOf(circle(level)), r.reached));
    return { level, objective: text(s?.kept?.objective), unlocked, finished: r.finished };
  }
  /** A branch starts at the last checkpoint and is independent immediately. */
  duplicate(id: string, reach: Reach): Card | null {
    if (this.full) return null;
    const source = this.cards.find(c => c.id === id);
    const k = id === this.live ? this.copy(reach) : kept(json(this.get(ONE + id)));
    if (!source || !k) return null;
    const branch = { ...source, name: nameOf(source.name ? 'Copy of ' + source.name : 'Copy') };
    delete branch.protected;
    return this.insert(branch, k);
  }
  erase(id: string): boolean {
    const c = this.cards.find(c => c.id === id);
    if (!c || c.protected || id === this.live) return false;
    const snapshot = kept(json(this.get(ONE + id)));
    if (!snapshot) return false;
    const before = this.cards;
    this.cards = before.filter(x => x !== c);
    try { this.write(); } catch { this.cards = before; return false; }
    this.removed.push({ card: c, kept: snapshot });
    if (this.removed.length > MOST) this.removed.shift();
    this.drop(ONE + id);
    return true;
  }
  get erased(): Card | null { return this.removed.at(-1)?.card ?? null; }
  undo(): Card | null {
    const last = this.removed.at(-1);
    if (!last) return null;
    const restored = this.insert(last.card, last.kept);
    if (restored) this.removed.pop();
    return restored;
  }
  /** Build a file without writing it to the shelf. The active journey may
   * have newer values in memory when storage was full. Never mix slots. */
  pack(id: string, reach: Reach, current?: Partial<Record<typeof LIVE[number], string>>): string | null {
    const c = this.cards.find(c => c.id === id), k = id === this.live ? this.copy(reach) : kept(json(this.get(ONE + id)));
    if (!c || !k) return null;
    if (id === this.live && current) Object.assign(k.keys, current);
    return JSON.stringify({ format: FORMAT, v: 1, card: c, ...k });
  }
  /** A failed scene may have replaced the player and world already. Take
   * only the last checkpoint and its saved companions, without a new save. */
  rescue(reach: Reach, queued: string | null) {
    const k = this.copy(reach);
    if (queued) k.keys['inferno.save'] = queued;
    const level = checkpointLevel(k.keys);
    if (!level) return null;
    const c = { ...this.now, level: circle(level) };
    return JSON.stringify({ format: FORMAT, v: 1, card: c, ...k });
  }
  /** A journey from a file goes beside the others. Never silently turn a
   * broken checkpoint or a newer format into a journey starting in the wood. */
  restore(file: string): ImportResult {
    const o = json(file) as { format?: unknown; card?: unknown; v?: unknown; keys?: Record<string, unknown> } | null;
    if (this.full) return { error: 'full' };
    if (o?.format !== FORMAT || !o.keys || typeof o.keys !== 'object' || Array.isArray(o.keys)) return { error: 'invalid' };
    if (o.v !== undefined && o.v !== 1) return { error: 'version' };
    const k = kept(o), c = card(o.card);
    if (!k || !c) return { error: 'invalid' };
    if ('inferno.save' in o.keys && typeof o.keys['inferno.save'] !== 'string') return { error: 'invalid' };
    const level = checkpointLevel(k.keys);
    if (level) c.level = circle(level);
    else if (c.level || 'inferno.save' in o.keys || 'inferno.level' in o.keys) return { error: 'invalid' };
    const added = this.insert(c, k);
    return added ? { card: added } : { error: 'storage' };
  }
  unpack(file: string): Card | null {
    const result = this.restore(file);
    return 'card' in result ? result.card : null;
  }
  /** Copies, file imports and restored cards all go into a free slot. */
  private insert(source: Card, k: Kept): Card | null {
    if (this.full) return null;
    const c = { ...source, id: this.blank().id };
    this.cards.push(c);
    try { this.S.setItem(ONE + c.id, JSON.stringify(k)); this.write(); return c; } catch { this.cards = this.cards.filter(x => x !== c); this.drop(ONE + c.id); return null; }
  }
}
