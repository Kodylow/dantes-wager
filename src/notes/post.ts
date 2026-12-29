/** Carries the notes made while playing to the preview page's own store, which only its owner and the project can read. Nothing is lost on the way: a note waits in the browser until the store has it. Anywhere else there is no such store: they stay in the browser until the player saves them to a file. */
import type { Attic, Held } from './attic.ts';
import { bundle } from './file.ts';

export const TAGS = ['Bug', 'Looks wrong', 'Feels wrong', 'Too hard', 'Confusing', 'Love it', 'Idea'] as const;
export type Tag = typeof TAGS[number];
export interface Pictures { now?: Blob | null; before?: Blob | null }
/** One note. `moment` is everything the game could say about when it was made. */
export interface Note { id: string; at: string; tag: Tag; words: string; build: string; moment: unknown; pictures: { now?: string; before?: string; missing?: string } }
/** The parts of the page's host that are used here. */
interface Doc { set(data: unknown): Promise<void> }
export interface Store { doc(path: string): Doc }
export interface Shelf { upload(b: Blob): Promise<{ id: string }> }
const TRIES = [2000, 8000, 30000];
/** Rebuild from untrusted text. */
export function parseNotes(text: string | null): Note[] { try { const l: unknown = JSON.parse(text ?? '[]'); return Array.isArray(l) ? l.filter((n): n is Note => typeof n?.id === 'string' && typeof n.words === 'string' && !!n.pictures) : []; } catch { return []; } }
/** Sorts by time, and two in the same moment do not collide. */
export const newId = (at = new Date(), rand = Math.random()) => `${at.toISOString().replace(/[-:.]/g, '')}-${Math.floor(rand * 36 ** 4).toString(36).padStart(4, '0')}`;

export class Post {
  /** Notes the store does not have yet, oldest first. */ waiting: Held[] = []; /** Sent since the page was opened. */ sent = 0;
  /** False once the browser has refused to keep one: they then last only as long as the page. */ kept = true;
  /** What waited from the last visit is here. */ readonly ready: Promise<void>;
  private store: Promise<Store | null>; private shelf: Promise<Shelf | null>; private attic: Attic; private busy: Promise<void> | null = null; private tries = 0; private timer: ReturnType<typeof setTimeout> | undefined;
  /** Called whenever what waits has changed, or could not be sent. */ onChange: () => void = () => {};
  constructor(store: Promise<Store | null>, shelf: Promise<Shelf | null>, attic: Attic) {
    this.store = store; this.shelf = shelf; this.attic = attic;
    this.ready = attic.all().then(l => { const here = new Set(this.waiting.map(h => h.note.id)); this.waiting.unshift(...l.filter(h => !here.has(h.note.id))); }, e => this.lost(e)).then(() => { this.onChange(); }); void this.ready.then(() => { if (this.waiting.length) void this.flush(); });
  }
  private lost(e: unknown) { this.kept = false; console.warn('the browser does not keep notes', e); }
  private hold(h: Held) { return this.attic.put(h).catch(e => this.lost(e)); }
  async add(n: Note, pictures: Pictures) { const h: Held = { note: JSON.parse(JSON.stringify(n)) as Note, pictures }; this.waiting.push(h); this.tries = 0; await this.hold(h); await this.busy; await this.flush(); }
  /** Whether the page has a store to send them to. */
  async sends() { return !!await this.store; }
  /** Those that are in no file yet. */
  get unfiled() { return this.waiting.filter(h => !h.filed).length; }
  /** The next file: the notes that are in none yet, or all of them again when every one is. They stay here as well, because a browser does not say whether a file was really saved. */
  async file() {
    await this.ready; if (!this.waiting.length) return null; if (!this.unfiled) for (const h of this.waiting) h.filed = false;
    const f = await bundle(this.waiting.filter(h => !h.filed)); for (const h of this.waiting) if (f.ids.includes(h.note.id)) { h.filed = true; await this.hold(h); }
    this.onChange(); return { ...f, left: this.unfiled };
  }
  /** Send all that waits. One at a time, and only one such round at once; what arrives meanwhile goes with it. */
  flush(): Promise<void> { return this.busy ??= this.round().finally(() => { this.busy = null; this.onChange(); }); }
  private async round() {
    clearTimeout(this.timer);
    try {
      await this.ready; const db = await this.store; if (!db) return;
      for (let h = this.waiting[0]; h; h = this.waiting[0]) {
        const n = h.note, doc = db.doc(`notes/${n.id}`), b = h.pictures; if (!b && !n.pictures.now) n.pictures.missing ??= 'the page was closed before they were sent';
        // The words first: a picture that will not go must not hold them up.
        await doc.set(n); if (b) { await this.hang(n, b); await doc.set(n); }
        this.waiting.splice(this.waiting.indexOf(h), 1); await this.attic.drop(n.id).catch(e => this.lost(e)); this.sent++; this.tries = 0; this.onChange();
      }
    } catch (e) { console.warn('a note could not be sent yet', (e as { code?: string })?.code ?? e); const wait = TRIES[this.tries++]; if (wait) this.timer = setTimeout(() => void this.flush(), wait); }
  }
  private async hang(n: Note, b: Pictures) {
    try { const shelf = await this.shelf; if (!shelf) { n.pictures.missing = 'the page could not store pictures'; return; } for (const k of ['now', 'before'] as const) { const p = b[k]; if (p && !n.pictures[k]) n.pictures[k] = (await shelf.upload(p)).id; } }
    catch (e) { n.pictures.missing = `not stored: ${(e as { code?: string; message?: string })?.code ?? (e as Error)?.message ?? e}`; }
  }
}
