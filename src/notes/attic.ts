/** Where notes and their pictures wait in the browser, so that closing the page loses nothing. Not `localStorage`: a few pictures would fill it, and the story's saves live there. */
import { parseNotes, type Note, type Pictures } from './post.ts';

/** A note as it waits. `filed`: it has been put in a file for the player to hand over. */
export interface Held { note: Note; pictures: Pictures | null; filed?: boolean }
export interface Attic { all(): Promise<Held[]>; put(h: Held): Promise<void>; drop(id: string): Promise<void> }
/** Where words waited before pictures could wait with them. */
const OLD = 'inferno.notes';

export function attic(name = 'inferno.notes'): Attic {
  const db = new Promise<IDBDatabase>((ok, no) => { const q = indexedDB.open(name, 1); q.onupgradeneeded = () => { q.result.createObjectStore('held', { keyPath: 'note.id' }); }; q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked')); });
  db.catch(() => {}); // told to whoever asks for something
  const act = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => { const d = await db; return new Promise<T>((ok, no) => { const t = d.transaction('held', mode), q = f(t.objectStore('held')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
  const put = async (h: Held) => { await act('readwrite', s => s.put(h)); };
  return {
    put, drop: async id => { await act('readwrite', s => s.delete(id)); },
    async all() {
      let old: string | null = null; try { old = localStorage.getItem(OLD); } catch { /* blocked */ }
      if (old !== null) { for (const note of parseNotes(old)) await put({ note, pictures: null }); localStorage.removeItem(OLD); }
      return await act('readonly', s => s.getAll() as IDBRequest<Held[]>);
    },
  };
}
