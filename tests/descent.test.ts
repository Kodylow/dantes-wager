import { describe, expect, it } from 'vitest';
import { LEVELS, ORDER } from '../src/levels/index.ts';
import { WON, carried } from '../src/levels/descent.ts';

const triple = (id: string) => { const f = carried(id)!.forms!; return [f.blade ?? 0, f.spear ?? 0, f.chain ?? 0]; };
describe('what he wins on the way down', () => {
  it('starts with a sword and nothing else, and ends with three times three', () => { expect(triple('wood')).toEqual([1, 0, 0]); expect(triple('lust')).toEqual([2, 0, 0]); expect(triple('gluttony')).toEqual([2, 1, 0]); expect(triple('heresy')).toEqual([3, 2, 1]); expect(triple('cocytus')).toEqual([3, 3, 3]); });
  it('goes into the last pit as he came', () => expect(triple('dis')).toEqual([1, 0, 0]));
  it('is won one step at a time, never two at once', () => { const have: Record<string, number> = { blade: 1, spear: 0, chain: 0 }; for (const l of ORDER) { const w = WON[l]; if (!w) continue; expect(w.form).toBe(have[w.weapon]! + 1); have[w.weapon] = w.form; } expect(Object.values(have)).toEqual([3, 3, 3]); });
  it('hangs on things that really happen in the level', () => {
    for (const [id, w] of Object.entries(WON)) { const L = LEVELS[id]!, text = JSON.stringify([L.triggers.filter(t => !t.id.match(/^won-(blade|spear|chain)/))]); for (const q of w.when) { if (q.cleared) expect(L.enemies.some(e => e.group === q.cleared), `${id} ${q.cleared}`).toBe(true); if (q.after && !/^(cerberus|malebranche)/.test(q.after)) expect(text.includes(`"id":"${q.after}"`), `${id} ${q.after}`).toBe(true); } expect(L.triggers.filter(t => t.id.match(/^won-(blade|spear|chain)/)).length).toBe(w.when.length); }
  });
});
