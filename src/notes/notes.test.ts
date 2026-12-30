import { describe, expect, it, vi } from 'vitest';
import { brief, nearestRoute, pace } from './moment.ts';
import type { Attic, Held } from './attic.ts';
import { bundle } from './file.ts';
import { newId, parseNotes, Post, type Note, type Shelf, type Store } from './post.ts';

const note = (id: string): Note => ({ id, at: '', tag: 'Bug', words: `words ${id}`, build: 't', moment: { p: [1, 2, 3] }, pictures: {} });
/** What the browser keeps: as there, only a copy of what was put, and it lasts from one page to the next. */
const keep = () => { const held = new Map<string, Held>(); const k: Attic = { all: async () => [...held.values()].map(h => structuredClone(h)), put: async h => { held.set(h.note.id, structuredClone(h)); }, drop: async id => { held.delete(id); } }; return Object.assign(k, { held }); };
const nowhere = Promise.resolve(null);
const store = (fails = 0) => { const got = new Map<string, Note>(), writes: string[] = []; const s: Store = { doc: p => ({ set: async d => { if (fails-- > 0) throw { code: 'unavailable' }; writes.push(p); got.set(p, structuredClone(d) as Note); } }) }; return { s, got, writes }; };
const shelf: Shelf = { upload: async b => ({ id: `pic${b.size}` }) }, pic = new Blob(['abc']);

describe('notes made while playing', () => {
  it('arrive with their pictures, words first', async () => {
    const { s, got, writes } = store(), k = keep(), p = new Post(Promise.resolve(s), Promise.resolve(shelf), k); await p.add(note('a'), { now: pic, before: null });
    expect(writes).toEqual(['notes/a', 'notes/a']); expect(got.get('notes/a')).toMatchObject({ words: 'words a', pictures: { now: 'pic3' } }); expect(p.waiting).toEqual([]); expect(k.held.size).toBe(0); expect(p.sent).toBe(1);
  });
  it('wait in the browser with nowhere to go, and go out the next time with their pictures', async () => {
    const k = keep(), p = new Post(nowhere, nowhere, k); await p.add(note('a'), { now: pic }); expect(p.sent).toBe(0); expect(k.held.size).toBe(1);
    const { s, got } = store(), q = new Post(Promise.resolve(s), Promise.resolve(shelf), k); await q.flush(); expect(got.get('notes/a')!.pictures).toEqual({ now: 'pic3' }); expect(k.held.size).toBe(0);
  });
  it('lose nothing that is written before the last visit has been read, or where the browser keeps nothing', async () => {
    const k = keep(); await k.put({ note: note('a'), pictures: null }); const p = new Post(nowhere, nowhere, k); await p.add(note('b'), {}); expect(p.waiting.map(h => h.note.id)).toEqual(['a', 'b']);
    vi.spyOn(console, 'warn').mockImplementation(() => {}); const no = async () => { throw new Error('blocked'); }, q = new Post(nowhere, nowhere, { all: no, put: no, drop: no }); await q.add(note('c'), { now: pic }); expect(q.kept).toBe(false); expect((await q.file())!.ids).toEqual(['c']); vi.restoreAllMocks();
  });
  it('go into a file with their pictures, each once, and all again when asked again', async () => {
    const k = keep(), p = new Post(nowhere, nowhere, k); expect(await p.file()).toBeNull(); await p.add(note('a'), { now: pic, before: null }); await p.add(note('b'), {}); const f = (await p.file())!, read = JSON.parse(await f.blob.text());
    expect(read.inferno).toBe('notes'); expect(read.notes[0]).toMatchObject({ id: 'a', words: 'words a', pictures: { now: `data:;base64,${btoa('abc')}` } }); expect(read.notes[1].pictures.missing).toBeTruthy(); expect(p.unfiled).toBe(0);
    const q = new Post(nowhere, nowhere, k); await q.add(note('c'), {}); expect(q.unfiled).toBe(1); expect((await q.file())!.ids).toEqual(['c']); expect((await q.file())!.ids).toEqual(['a', 'b', 'c']);
  });
  it('are shared out among files that can be handed over', async () => { const l = ['a', 'b', 'c'].map(i => ({ note: note(i), pictures: null })); expect((await bundle(l, new Date(0), 1)).ids).toEqual(['a']); expect((await bundle(l, new Date(0), 400)).ids).toEqual(['a', 'b']); expect((await bundle(l, new Date(0))).name).toBe('inferno-notes-19700101-0000.json'); });
  it('try again after a failure, and keep their order', async () => {
    vi.useFakeTimers(); try { const { s, got } = store(1), p = new Post(Promise.resolve(s), Promise.resolve(shelf), keep()); vi.spyOn(console, 'warn').mockImplementation(() => {}); await p.add(note('a'), {}); expect(p.waiting).toHaveLength(1); await vi.advanceTimersByTimeAsync(2100); expect(p.waiting).toHaveLength(0); expect([...got.keys()]).toEqual(['notes/a']); } finally { vi.useRealTimers(); vi.restoreAllMocks(); }
  });
  it('keep their words when a picture will not go', async () => {
    const { s, got } = store(), p = new Post(Promise.resolve(s), Promise.resolve({ upload: async () => { throw { code: 'too_large' }; } }), keep()); await p.add(note('a'), { now: pic }); expect(got.get('notes/a')).toMatchObject({ words: 'words a', pictures: { missing: 'not stored: too_large' } }); expect(p.sent).toBe(1);
  });
  it('all go when several are made at once', async () => { const { s, got } = store(), p = new Post(Promise.resolve(s), Promise.resolve(shelf), keep()); await Promise.all(['a', 'b', 'c'].map(i => p.add(note(i), {}))); expect([...got.keys()]).toEqual(['notes/a', 'notes/b', 'notes/c']); expect(p.sent).toBe(3); });
  it('have ids the store takes, in order of time', () => { const a = newId(new Date(1e12), 0), b = newId(new Date(1e12 + 1), 0.5); expect(a < b).toBe(true); expect(a).toMatch(/^[\w-]+$/); });
  it('survive a spoiled store in the browser', () => { expect(parseNotes('{')).toEqual([]); expect(parseNotes('[1,{"id":"x"}]')).toEqual([]); });
  it('say where, how fast and what happened', () => {
    expect(nearestRoute([{ p: { x: 0, y: 0, z: 0 } }, { p: { x: 0, y: 0, z: -10 } }], { x: 1, y: 0, z: -10 })).toEqual({ point: 1, metres: 1 }); expect(nearestRoute([], { x: 0, y: 0, z: 0 }).metres).toBeNull();
    expect(pace([10, 10, 10, 50])).toMatchObject({ fps: 50, middle: 10, worst: 50 }); expect(pace([])).toBeNull(); expect(brief({ t: 'land', speed: 9.876, p: { x: 0, y: 0, z: 0 } })).toEqual({ t: 'land', speed: 9.88 });
  });
});
