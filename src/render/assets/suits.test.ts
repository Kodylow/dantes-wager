import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Book } from '../../sim/book/book.ts';
import { FIRST, SETS } from '../../sim/warrior/sets.ts';
import { bodyOf, CLOTHES, SUITS } from './suits.ts';
const there = (f: string) => existsSync(`public/assets/${f}`);
describe('what Dante can wear', () => {
  it('has a body and its clothes for every set in the book', () => {
    for (const { id } of SETS) {
      expect(SUITS).toContain(id); expect(there(`body/${bodyOf(id)}.glb`), id).toBe(true); expect(there(`body/${bodyOf(id)}.credit.json`), id).toBe(true);
      for (const g of CLOTHES[id]) for (const end of ['.json', '.bin', '-colour.webp', '-normal.webp', '-feel.webp']) expect(there(g.file + end), g.file + end).toBe(true);
    }
  });
  it('hangs its cloth on bones that the body has', () => {
    const bones = (f: string) => { const d = readFileSync(`public/assets/${f}`), n = d.readUInt32LE(12), J = JSON.parse(d.subarray(20, 20 + n).toString()) as { nodes: { name: string }[] }; return new Set(J.nodes.map(x => x.name)); };
    for (const { id } of SETS) { const has = bones(`body/${bodyOf(id)}.glb`); for (const g of CLOTHES[id]) { const P = JSON.parse(readFileSync(`public/assets/${g.file}.json`, 'utf8')) as { garments: { bones: string[] }[]; rods: { a: string; b: string }[] }; for (const b of [...P.garments.flatMap(x => x.bones), ...P.rods.flatMap(r => [r.a, r.b])]) expect(has.has(b), `${id}: ${b}`).toBe(true); } }
  });
  it('dresses him as the Hawk until he chooses, and keeps what he chose', () => {
    const b = new Book(null, () => {}); expect(b.dress).toBe('hawk'); expect(FIRST[0]).toBe('hawk'); expect(b.don('stars')).toBe(false); expect(b.don('ember')).toBe(true); expect(new Book(b.text(), () => {}).dress).toBe('ember');
  });
  it('does not take an old book, in which no armour could be seen, for a choice', () => { expect(new Book(JSON.stringify({ v: 1, sets: ['strider', 'hound'], dress: 'strider' }), () => {}).dress).toBe('hawk'); });
});
