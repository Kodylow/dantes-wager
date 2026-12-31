import { describe, expect, it } from 'vitest';
import { FRESH, Journeys, LIVE, MOST, type Shelf } from './journeys.ts';
/** A browser's storage with only so much room. */
class Box implements Shelf { m = new Map<string, string>(); room = 1e6; getItem(k: string) { return this.m.get(k) ?? null; } removeItem(k: string) { this.m.delete(k); } setItem(k: string, v: string) { let n = v.length; for (const [q, x] of this.m) if (q !== k) n += x.length; if (n > this.room) throw new Error('full'); this.m.set(k, v); } }
const live = (b: Box) => LIVE.map(k => b.getItem(k)), reach = { reached: 3, finished: false, slots: ['nine'] };
const played = () => { const b = new Box(); b.setItem('inferno.save', '{"level":"limbo","kept":null}'); b.setItem('inferno.book', '{"v":1}'); b.setItem('inferno.rivals', '[1]'); return b; };
describe('journeys', () => {
  it('exports the pending checkpoint from a full browser without overwriting either slot', () => {
    const b = played(), j = new Journeys(b);
    j.fresh(reach);
    b.setItem('inferno.save', '{"level":"wood","kept":null}');
    const before = [...b.m], current = { 'inferno.save': '{"level":"gate","kept":{"p":[7,1,9]}}', 'inferno.book': '{"lines":12}' };
    b.room = 0;
    const file = j.pack(j.now.id, reach, current)!;
    expect(JSON.parse(file).keys).toMatchObject(current);
    expect(JSON.parse(j.pack('j1', reach, current)!).keys['inferno.save']).toContain('limbo');
    expect([...b.m]).toEqual(before);
    const other = new Box(), restored = new Journeys(other);
    expect(restored.go(restored.unpack(file)!.id, FRESH)).toEqual(reach);
    expect(other.getItem('inferno.save')).toBe(current['inferno.save']);
    expect(other.getItem('inferno.book')).toBe(current['inferno.book']);
  });
  it('takes a save from before there were several as the first, and does not touch it', () => { const b = played(), was = live(b), j = new Journeys(b); expect(j.list).toHaveLength(1); expect(j.now.id).toBe('j1'); expect(live(b)).toEqual(was); });
  it('begins another from nothing and goes back to the first with nothing lost', () => {
    const b = played(), was = live(b), j = new Journeys(b); j.tell({ level: 'limbo', at: 5 }); expect(j.fresh(reach)).toEqual(FRESH); expect(live(b).every(x => x === null)).toBe(true);
    b.setItem('inferno.save', '{"level":"wood","kept":null}'); expect(j.list).toHaveLength(2); expect(j.go('j1', FRESH)).toEqual(reach); expect(live(b)).toEqual(was); expect(new Journeys(b).now.level).toBe('limbo');
    expect(j.go('j2', reach)).toEqual(FRESH); expect(b.getItem('inferno.save')).toContain('wood'); expect(b.getItem('inferno.rivals')).toBeNull(); expect(new Journeys(b).now.id).toBe('j2');
  });
  it('changes nothing when the browser has no room', () => { const b = played(), was = live(b), j = new Journeys(b); j.tell({ at: 5 }); b.room = [...b.m.values()].reduce((n, x) => n + x.length, 0) + 20; expect(j.fresh(reach)).toBeNull(); expect(live(b)).toEqual(was); expect(j.list).toHaveLength(1); expect(j.now.id).toBe('j1'); expect(new Journeys(b).list).toHaveLength(1); });
  it('lets the pictures go before the story', () => { const b = played(), j = new Journeys(b); b.room = 400; expect(j.tell({ pic: 'data:image/jpeg;base64,' + 'A'.repeat(500), level: 'limbo' })).toBe(true); expect(new Journeys(b).now).toMatchObject({ level: 'limbo', pic: '' }); });
  it('erases another one, and never the one being played', () => { const b = played(), j = new Journeys(b); j.fresh(reach); expect(j.erase('j2')).toBe(false); expect(j.erase('j1')).toBe(true); expect(b.getItem('inferno.journey.j1')).toBeNull(); expect(new Journeys(b).list).toHaveLength(1); });
  it('keeps no more than nine', () => { const j = new Journeys(new Box()); for (let i = 0; i < 12; i++) j.fresh(FRESH); expect(j.list).toHaveLength(MOST); });
  it('goes into a file and out of it in another browser', () => { const b = played(), j = new Journeys(b); j.tell({ level: 'limbo', lines: 97 }); const file = j.pack('j1', reach)!, c = new Box(), k = new Journeys(c), got = k.unpack(file)!; expect(got).toMatchObject({ level: 'limbo', lines: 97, id: 'j2' }); expect(k.go(got.id, FRESH)).toEqual(reach); expect(live(c)).toEqual(live(b)); });
  it('takes no rubbish', () => { const b = new Box(), j = new Journeys(b); for (const s of ['', '{', 'null', '7', '{"format":"dantes-wager-journey"}', '{"format":"dantes-wager-journey","keys":{},"card":{"id":"<b>"}}']) expect(j.unpack(s)).toBeNull(); b.setItem('inferno.journeys', '{"now":"x","cards":[7,{"id":"a b"},{"id":"j1","pic":"javascript:1","at":"soon"}]}'); const k = new Journeys(b); expect(k.list.find(c => c.id === 'j1')).toMatchObject({ pic: '', at: 0 }); });
  it('takes only the keys of a journey out of a file', () => { const j = new Journeys(new Box()), f = JSON.parse(j.pack('j1', FRESH)!); f.keys['inferno.notes'] = 'x'; const b = new Box(), k = new Journeys(b); k.go(k.unpack(JSON.stringify(f))!.id, FRESH); expect(b.getItem('inferno.notes')).toBeNull(); });
});
