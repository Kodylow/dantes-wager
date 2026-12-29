import { describe, expect, it } from 'vitest';
import poem from '../content/poem/longfellow.json';
import { crowdOf, type Foe } from './specials.kit.ts';
import { ANSWER, BACK, BAR, SPECIALS, TEN, type SpecialId } from '../src/sim/warrior/specials.ts';
import { NEEDS } from '../src/sim/warrior/calling.ts';
import { DOOM } from '../src/sim/arsenal/doom.ts';
import { POWERS } from '../src/sim/arsenal/powers.ts';

const lines = poem as unknown as Record<string, string[]>;
const ring = (n: number, r = 2.6, k?: Foe[3]): Foe[] => Array.from({ length: n }, (_, i) => [`m${i}`, Math.sin(i / n * 6.283) * r, -Math.cos(i / n * 6.283) * r, k]);
/** Calls it, waits for the moment, and presses again `late` ticks after it (or never). */
const with2 = (id: SpecialId, foes: Foe[], late: number | null) => {
  const f = crowdOf(foes, [id]); const key = id === 'wrath' ? { judge: true } : { ask: 1 }; f.run(1, key); let at = -1; for (let i = 0; i < 200 && at < 0; i++) { f.run(1); if (f.said(id, 'open')) at = i; } expect(at, `${id} never lands`).toBeGreaterThanOrEqual(0);
  if (late !== null) { f.run(late); f.run(1, key); } f.run(150); return f;
};
const weapons = TEN.filter(id => NEEDS[id]), spent = (f: ReturnType<typeof crowdOf>) => 100 - f.s.arsenal.grace.have;

describe('the ten', () => {
  it('are nine and one', () => { expect(TEN.length).toBe(10); expect(TEN.at(-1)).toBe('wrath'); });
  it.each(TEN)('%s quotes its line exactly and says what is ours', id => { const { ref, line, ours } = SPECIALS[id].source, [c, l] = ref.split('.').map(Number); expect(line).toBe(lines[c!]![l! - 1]); expect(ours.length).toBeGreaterThan(8); });
  it('cost whole bars', () => { for (const id of TEN) expect(SPECIALS[id].bars * BAR).toBe(id === 'wrath' ? DOOM.cost : id in POWERS ? POWERS[id as 'fire'].cost : BAR); });
  it.each(TEN)('%s lands, and answered in time does more', id => {
    const foes: Foe[] = id === 'cast' ? [['a', 0, -4], ['b', 0.1, -6, 'elite'], ['c', 0, -9]] : id === 'hook' ? [['a', 0, -7, 'elite'], ['b', 1.2, -7.4], ['c', -1.4, -7.5]] : id === 'bulwark' ? [['a', 0, -5], ['b', 1.5, -7, 'elite'], ['c', -1.5, -9, 'elite']] : ring(7, 2.6, id === 'mill' ? 'elite' : undefined);
    const once = with2(id, foes, null), twice = with2(id, foes, 3); expect(once.said(id, 'answer')).toBe(false); expect(twice.said(id, 'answer')).toBe(true);
    expect(twice.harm()).toBeGreaterThan(once.harm()); expect(twice.powers.has(`answer:${id}`)).toBe(id !== 'nine');
  });
  it('an answer pays half a bar, and nothing for the same one twice running', () => {
    const f = crowdOf(ring(6, 2.6, 'elite'), ['rise', 'mill']), C = f.s.calling, one = (k: number) => { f.s.arsenal.grace.have = 50; f.run(1, { ask: k }); for (let i = 0; i < 200 && !((C.going?.open ?? -1) >= 0); i++) f.run(1); const had = f.s.arsenal.grace.have; f.run(1, { ask: k }); expect(C.last).toBe(C.slots[k - 1]); const got = C.gave; expect(f.s.arsenal.grace.have - had).toBeGreaterThanOrEqual(got); f.run(120); return got; };
    expect([one(1), one(1), one(2), one(1)]).toEqual([BACK, 0, BACK, BACK]);
  });
  it.each(['rise', 'mill'] as const)('%s is not broken off by whoever goes on striking', id => { const f = crowdOf(ring(6, 2.6, 'elite'), [id]); f.run(1, { ask: 1 }); for (let i = 0; i < 90; i++) f.run(1, { attack: i % 8 < 2, heavy: i % 8 > 5 }); expect(f.said(id, 'open')).toBe(true); });
  it('a press too soon spoils it, and so does one too late', () => {
    const f = crowdOf(ring(5), ['rise']); f.run(1, { ask: 1 }); f.run(3); f.run(1, { ask: 1 }); f.run(3); f.run(1, { ask: 1 }); f.run(60); expect(f.said('rise', 'early')).toBe(true); expect(f.said('rise', 'answer')).toBe(false); expect(f.calls('rise')).toBe(1);
    const g = crowdOf(ring(5), ['mill']); g.run(1, { ask: 1 }); g.run(10); g.run(1, { ask: 1 }); g.run(110); expect(g.said('mill', 'early')).toBe(true); expect(g.said('mill', 'answer')).toBe(false);
    const h = with2('rise', ring(5), Math.ceil(ANSWER.late * 60) + 2); expect(h.said('rise', 'answer')).toBe(false);
  });
  it('a press a hair before the moment counts', () => { const f = crowdOf(ring(5), ['rise']); f.run(1, { ask: 1 }); for (let i = 0; i < 60 && (f.s.player.act?.t ?? 0) < 0.24 - 0.05; i++) f.run(1); f.run(1, { ask: 1 }); f.run(30); expect(f.said('rise', 'answer')).toBe(true); });
  it.each(weapons)('%s draws its weapon and gives back the one he held', id => { const f = crowdOf(ring(4), [id]); const other = NEEDS[id]!.weapon === 'spear' ? 'chain' : 'spear'; f.s.player.weapon = other; f.run(1, { ask: 1 }); expect(f.s.player.weapon).toBe(NEEDS[id]!.weapon); f.run(260); expect(f.s.player.weapon).toBe(other); });
  it('is refused without the grace, and then nothing is spent', () => { const f = crowdOf(ring(3), ['rise']); f.s.arsenal.grace.have = 24; f.run(1, { ask: 1 }); f.run(20); expect(f.said('rise', 'refused')).toBe(true); expect(f.s.player.act).toBeNull(); expect(f.s.arsenal.grace.have).toBeGreaterThanOrEqual(24); });
});
describe('each one', () => {
  it('out of the deep lifts everyone before him, and the answer brings them down', () => { const f = crowdOf([['a', 0, -2, 'elite'], ['b', 1.6, -2.4, 'elite'], ['c', -1.6, -2.4, 'elite'], ['d', 0, 3, 'elite']], ['rise']); f.run(1, { ask: 1 }); for (let i = 0; i < 40 && !f.said('rise', 'open'); i++) f.run(1); f.run(14); expect(['a', 'b', 'c'].map(id => f.foe(id).p.y > 0.4)).toEqual([true, true, true]); expect(f.foe('d').p.y).toBeLessThan(0.1); });
  it('the star makes three strokes, and nine if he answers twice', () => {
    const n = (answers: number) => { const f = crowdOf(ring(8, 4, 'elite'), ['nine']); let given = 0, seen = 0; f.run(1, { ask: 1 }); for (let i = 0; i < 700; i++) { const opens = f.heard.filter(e => e.t === 'special' && e.phase === 'open').length; if (opens > seen) { seen = opens; if (given < answers) { given++; f.run(3); f.run(1, { ask: 1 }); continue; } } f.run(1); } return { f, n: Math.max(...f.heard.map(e => e.t === 'special' ? e.n : 0)) }; };
    expect(n(0).n).toBe(3); expect(n(1).n).toBe(6); const all = n(2); expect(all.n).toBe(9); expect(all.f.powers.has('answer:nine')).toBe(true); expect(spent(all.f)).toBeLessThan(BAR);
  });
  it('the long cast goes through a giant', () => { const f = crowdOf([['a', 0, -4, 'elite'], ['g', 0, -7, 'brute'], ['c', 0, -10, 'elite']], ['cast']), hp = f.foe('c').hp; f.run(1, { ask: 1 }); f.run(60); expect(f.foe('c').hp).toBeLessThan(hp); });
  it('the hook brings his friends', () => { const f = crowdOf([['a', 0, -9, 'elite'], ['b', 1.5, -9, 'elite'], ['c', -1.5, -9.4, 'elite']], ['hook']); f.run(1, { ask: 1 }); f.run(75); for (const id of ['a', 'b', 'c']) expect(Math.abs(f.foe(id).p.z - f.s.player.p.z), id).toBeLessThan(4.5); });
});
describe('what he carries', () => {
  it('fills the first free key with what he wins, and says so', () => { const f = crowdOf([], [], { weapons: [], forms: { blade: 1 }, powers: [] }); expect(f.s.calling.slots).toEqual(['rise', null, null, null]); f.s.calling.grant('lucia'); f.run(1); expect(f.s.calling.slots).toEqual(['rise', 'lucia', null, null]); expect(f.heard.some(e => e.t === 'given' && e.id === 'lucia' && e.key === 1)).toBe(true); });
  it('keeps the player’s own choice, and passes over what he has not won', () => { const f = crowdOf([], [], { weapons: [], forms: { blade: 2 }, powers: ['fire'] }); f.s.calling.wear(['hand', 'nine', null, 'rise']); expect(f.s.calling.slots).toEqual(['fire', 'nine', null, 'rise']); f.s.calling.put(0, 'nine'); expect(f.s.calling.slots.slice(0, 2)).toEqual(['nine', 'fire']); });
  it('goes back with him when he dies', () => { const f = crowdOf([], [], { weapons: [], forms: { blade: 1 }, powers: [] }); f.s.calling.grant('hand'); f.s.player.hp = 0; f.s.kill('fall'); f.run(240); expect(f.s.calling.prayers.size).toBe(0); expect(f.s.calling.slots).not.toContain('hand'); });
});
