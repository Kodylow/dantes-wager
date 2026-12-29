/** Carries the notes made while playing to the preview page's own store, which only its owner and the project can read. Nothing is lost on the way: a note waits in the browser until the store has it. */
export const TAGS = ['Bug', 'Looks wrong', 'Feels wrong', 'Too hard', 'Confusing', 'Love it', 'Idea'] as const;
export type Tag = typeof TAGS[number];
export interface Pictures { now?: Blob | null; before?: Blob | null }
/** One note. `moment` is everything the game could say about when it was made. */
export interface Note { id: string; at: string; tag: Tag; words: string; build: string; moment: unknown; pictures: { now?: string; before?: string; missing?: string } }
/** The parts of the page's host that are used here. */
interface Doc { set(data: unknown): Promise<void> }
export interface Store { doc(path: string): Doc }
export interface Shelf { upload(b: Blob): Promise<{ id: string }> }
export interface Keep { getItem(k: string): string | null; setItem(k: string, v: string): void }
const KEY = 'inferno.notes', TRIES = [2000, 8000, 30000];
/** Rebuild from untrusted text. */
export function parseNotes(text: string | null): Note[] { try { const l: unknown = JSON.parse(text ?? '[]'); return Array.isArray(l) ? l.filter((n): n is Note => typeof n?.id === 'string' && typeof n.words === 'string' && !!n.pictures) : []; } catch { return []; } }
/** Sorts by time, and two in the same moment do not collide. */
export const newId = (at = new Date(), rand = Math.random()) => `${at.toISOString().replace(/[-:.]/g, '')}-${Math.floor(rand * 36 ** 4).toString(36).padStart(4, '0')}`;

export class Post {
  /** Notes the store does not have yet, oldest first. */ waiting: Note[]; /** Sent since the page was opened. */ sent = 0;
  private blobs = new Map<string, Pictures>(); private store: Promise<Store | null>; private shelf: Promise<Shelf | null>; private keep: Keep; private busy: Promise<void> | null = null; private tries = 0; private timer: ReturnType<typeof setTimeout> | undefined;
  /** Called whenever something was sent, or could not be. */ onChange: () => void = () => {};
  constructor(store: Promise<Store | null>, shelf: Promise<Shelf | null>, keep: Keep) { this.store = store; this.shelf = shelf; this.keep = keep; let was: string | null = null; try { was = keep.getItem(KEY); } catch { /* blocked */ } this.waiting = parseNotes(was); if (this.waiting.length) void this.flush(); }
  add(n: Note, pictures: Pictures) { this.waiting.push(JSON.parse(JSON.stringify(n)) as Note); this.blobs.set(n.id, pictures); this.save(); this.tries = 0; return (this.busy ?? Promise.resolve()).then(() => this.flush()); }
  /** Everything not sent, in words, for copying by hand. */
  written() { return JSON.stringify(this.waiting, null, 1); }
  private save() { try { this.keep.setItem(KEY, JSON.stringify(this.waiting)); } catch { /* full or blocked: it lasts for this visit */ } }
  /** Send all that waits. One at a time, and only one such round at once; what arrives meanwhile goes with it. */
  flush(): Promise<void> { return this.busy ??= this.round().finally(() => { this.busy = null; this.onChange(); }); }
  private async round() {
    clearTimeout(this.timer);
    try {
      const db = await this.store; if (!db) return;
      for (let n = this.waiting[0]; n; n = this.waiting[0]) {
        const doc = db.doc(`notes/${n.id}`), b = this.blobs.get(n.id); if (!b && !n.pictures.now) n.pictures.missing ??= 'the page was closed before they were sent';
        // The words first: a picture that will not go must not hold them up.
        await doc.set(n); if (b) { await this.hang(n, b); await doc.set(n); }
        this.waiting.shift(); this.blobs.delete(n.id); this.sent++; this.tries = 0; this.save(); this.onChange();
      }
    } catch (e) { console.warn('a note could not be sent yet', (e as { code?: string })?.code ?? e); const wait = TRIES[this.tries++]; if (wait) this.timer = setTimeout(() => void this.flush(), wait); }
  }
  private async hang(n: Note, b: Pictures) {
    try { const shelf = await this.shelf; if (!shelf) { n.pictures.missing = 'the page could not store pictures'; return; } for (const k of ['now', 'before'] as const) { const p = b[k]; if (p && !n.pictures[k]) n.pictures[k] = (await shelf.upload(p)).id; } }
    catch (e) { n.pictures.missing = `not stored: ${(e as { code?: string; message?: string })?.code ?? (e as Error)?.message ?? e}`; }
  }
}
