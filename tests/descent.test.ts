import { describe, expect, it } from 'vitest';
import { LEVELS, ORDER } from '../src/levels/index.ts';
import { FIRST, SETS } from '../src/sim/warrior/sets.ts';
import poem from '../content/poem/longfellow.json';
import { WAYS } from '../src/sim/ways.ts';
import { Sim } from '../src/sim/sim.ts';
import { LEARNT, WON, carried } from '../src/levels/descent.ts';

const triple = (id: string) => { const f = carried(id)!.forms!; return [f.blade ?? 0, f.spear ?? 0, f.chain ?? 0]; };
describe('what he wins on the way down', () => {
  it('starts with a sword and nothing else, and ends with three times three', () => { expect(triple('wood')).toEqual([1, 0, 0]); expect(triple('lust')).toEqual([2, 0, 0]); expect(triple('gluttony')).toEqual([2, 1, 0]); expect(triple('heresy')).toEqual([3, 2, 1]); expect(triple('cocytus')).toEqual([3, 3, 3]); });
  it('goes into the last pit as he came', () => expect(triple('dis')).toEqual([1, 0, 0]));
  it('is won one step at a time, never two at once', () => { const have: Record<string, number> = { blade: 1, spear: 0, chain: 0 }; for (const l of ORDER) { const w = WON[l]; if (!w) continue; expect(w.form).toBe(have[w.weapon]! + 1); have[w.weapon] = w.form; } expect(Object.values(have)).toEqual([3, 3, 3]); });
  it('hangs on things that really happen in the level', () => {
    for (const [id, w] of Object.entries(WON)) { const L = LEVELS[id]!, text = JSON.stringify([L.triggers.filter(t => !t.id.match(/^won-(blade|spear|chain)/))]); for (const q of w.when) { if (q.cleared) expect(L.enemies.some(e => e.group === q.cleared), `${id} ${q.cleared}`).toBe(true); if (q.after && !/^malebranche/.test(q.after) && !(q.after in (L.doors ?? {}))) expect(text.includes(`"id":"${q.after}"`), `${id} ${q.after}`).toBe(true); } expect(L.triggers.filter(t => t.id.match(/^won-(blade|spear|chain)/)).length).toBe(w.when.length); }
  });
});
describe('how he learns to move', () => {
  it('is one new way a circle, kept to the bottom', () => { const got = ORDER.flatMap(l => (LEARNT[l] ?? []).map(q => q.way)); expect(new Set(got).size).toBe(got.length); expect([...got].sort()).toEqual(Object.keys(WAYS).sort()); expect(carried('wood')!.ways).toBeUndefined(); expect(carried('dis')!.ways).toEqual(got); });
  it('hangs on things that really happen in the level', () => { for (const [id, all] of Object.entries(LEARNT)) for (const l of all) { const rest = JSON.stringify(LEVELS[id]!.triggers.filter(t => !t.id.startsWith('learnt-'))); expect(rest.includes(`"id":"${l.after}"`), `${id} ${l.after}`).toBe(true); } });
  it('quotes Longfellow word for word', () => { for (const w of Object.values(WAYS)) expect((poem as Record<string, string[]>)[w.ref[0]]![w.ref[1] - 1]!.replace(/[”“"]/g, '')).toBe(w.line); });
  it('is still his after the page is closed', () => { const L = LEVELS.limbo!, s = new Sim(L); expect(s.has('leap')).toBe(true); expect(s.has('walls')).toBe(false); s.ways.add('walls'); const k = s as unknown as { snap: { ways: string[] }; save(p: unknown, y: number): { ways: string[] } }; k.snap = k.save(s.player.p, 0); const kept = JSON.parse(JSON.stringify(s.keep())); expect(kept.ways).toEqual(['leap', 'walls']); });
});
describe('what he wears', () => {
  it('is his own and nine sets and one, four of them his from the start', () => { expect(SETS.length).toBe(11); expect(new Set(SETS.map(s => s.id)).size).toBe(11); expect(FIRST).toEqual(['hawk', 'strider', 'ember', 'florentine']); });
  it('is given in the level that says so', () => { for (const s of SETS) if (s.at) expect(LEVELS[s.at.level]!.triggers.filter(t => t.actions.some(a => a.do === 'wear' && a.set === s.id)).map(t => t.after), s.id).toEqual(s.at.after); });
});
