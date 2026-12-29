import { describe, expect, it, vi } from 'vitest';
import { brief, nearestRoute, pace } from './moment.ts';
import { newId, parseNotes, Post, type Keep, type Note, type Shelf, type Store } from './post.ts';

const note = (id: string): Note => ({ id, at: '', tag: 'Bug', words: `words ${id}`, build: 't', moment: { p: [1, 2, 3] }, pictures: {} });
const keep = (): Keep & { v: string | null } => ({ v: null, getItem() { return this.v; }, setItem(_, v) { this.v = v; } });
const store = (fails = 0) => { const got = new Map<string, Note>(), writes: string[] = []; const s: Store = { doc: p => ({ set: async d => { if (fails-- > 0) throw { code: 'unavailable' }; writes.push(p); got.set(p, structuredClone(d) as Note); } }) }; return { s, got, writes }; };
const shelf: Shelf = { upload: async b => ({ id: `pic${b.size}` }) }, pic = new Blob(['abc']);

describe('notes made while playing', () => {
  it('arrive with their pictures, words first', async () => {
    const { s, got, writes } = store(), k = keep(), p = new Post(Promise.resolve(s), Promise.resolve(shelf), k); await p.add(note('a'), { now: pic, before: null });
    expect(writes).toEqual(['notes/a', 'notes/a']); expect(got.get('notes/a')).toMatchObject({ words: 'words a', pictures: { now: 'pic3' } }); expect(p.waiting).toEqual([]); expect(k.v).toBe('[]'); expect(p.sent).toBe(1);
  });
  it('wait in the browser with nowhere to go, and go out the next time', async () => {
    const k = keep(), p = new Post(Promise.resolve(null), Promise.resolve(null), k); await p.add(note('a'), { now: pic }); expect(p.sent).toBe(0); expect(parseNotes(k.v)).toHaveLength(1);
    const { s, got } = store(), q = new Post(Promise.resolve(s), Promise.resolve(shelf), k); await q.flush(); expect(got.get('notes/a')!.pictures.missing).toContain('closed'); expect(k.v).toBe('[]');
  });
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
