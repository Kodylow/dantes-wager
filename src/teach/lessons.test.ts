import { describe, expect, it } from 'vitest';
import { LESSONS, Lessons, TEACH } from './lessons.ts';
import { ACTIONS } from '../ui/input.ts';
import YARD, { STEPS } from '../levels/yard.ts';
import { crowdOf, type Foe } from '../../tests/specials.kit.ts';
import { NO_INPUT, type Input } from '../sim/types.ts';

const ring = (n: number, r = 2.6, kind?: 'elite'): Foe[] => Array.from({ length: n }, (_, i) => [`f${i}`, Math.sin(i / n * Math.PI * 2) * r, -Math.cos(i / n * Math.PI * 2) * r, kind]);
/** A fight in front of a teacher. Each tick is a sixtieth of a second to the one who plays. */
function taught(foes = ring(3, 2.2, 'elite'), known: string[] = []) {
  const f = crowdOf(foes, ['rise', 'mill']), L = new Lessons(new Set(known)), seen: string[] = []; let slowed = 0;
  const tick = (inp: Partial<Input> = {}, free = true) => { L.press({ ...NO_INPUT, ...inp }); for (const e of f.s.step({ ...NO_INPUT, ...inp })) L.event(e, f.s); const w = L.update(f.s, free, 1 / 60); if (L.now && seen.at(-1) !== L.now.id) seen.push(L.now.id); if (L.slow < 1) slowed++; return w; };
  return { f, L, seen, tick, get slowed() { return slowed; } };
}
describe('a lesson in the fight', () => {
  it('asks for keys that there are, and says what each does', () => {
    const t = crowdOf(ring(3), ['rise', 'mill']); expect(new Set(LESSONS.map(l => l.id)).size).toBe(LESSONS.length);
    for (const l of LESSONS) { const s = typeof l.say === 'string' ? l.say : l.id === 'special' ? l.say(t.s) : '{ask1} Now | x'; expect(s, l.id).toContain(' | '); const keys = [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]!); expect(keys.length, l.id).toBeGreaterThan(0); for (const k of keys) expect(ACTIONS, l.id).toContain(k); }
  });
  it('says nothing in peace, when he has turned it off, or while something else is said', () => {
    const p = crowdOf([['a', 0, -18]], []), L = new Lessons(); p.s.enemies.forEach(e => { e.state = 'idle'; }); expect(L.update(p.s, true, 5)).toBe('');
    const q = taught(); for (let i = 0; i < 240; i++) q.tick({}, false); expect(q.seen).toEqual([]); q.L.on = false; for (let i = 0; i < 240; i++) q.tick(); expect(q.seen).toEqual([]); expect(q.slowed).toBe(0);
  });
  it('comes when it can be done, one at a time, and lets time go again', () => {
    const t = taught(); for (let i = 0; i < 60 * 14 && t.f.s.player.hp > 0; i++) t.tick(); expect(t.seen.length).toBeGreaterThan(1); expect(t.slowed).toBeGreaterThan(5); expect(t.slowed).toBeLessThan(60 * TEACH.up * t.seen.length);
  });
  it('is over once he has done it often enough, and is never said again', () => {
    const t = taught(ring(3, 2.2, 'elite'), LESSONS.filter(l => l.id !== 'strike').map(l => `fight.${l.id}`)); let i = 0; for (; i < 900 && !t.L.knows('strike'); i++) t.tick({ attack: i % 20 < 2 }); expect(t.L.knows('strike')).toBe(true); const n = t.seen.length; for (i = 0; i < 300; i++) t.tick(); expect(t.seen.length).toBe(n); expect(t.L.slow).toBe(1);
  });
  it('holds the moment of the answer open until the key goes down', () => {
    const t = taught(ring(5, 2.4), LESSONS.filter(l => l.id !== 'answer').map(l => `fight.${l.id}`)); t.f.s.arsenal.grace.have = 100; t.tick({ ask: 1 }); let k = 0; for (; k < 120 && t.L.now?.id !== 'answer'; k++) t.tick(); expect(t.L.now?.id).toBe('answer'); expect(t.L.slow).toBeLessThan(0.2); expect(t.tick()).toContain('{ask1}'); t.tick({ ask: 1 }); expect(t.f.s.calling.answered).toBe(1); expect(t.L.slow).toBe(1);
  });
});
describe('the training yard', () => {
  it('asks for things that are done, with keys that there are', () => { expect(YARD.yard).toBe(true); for (const s of STEPS) for (const m of s.say.matchAll(/\{(\w+)\}/g)) expect(ACTIONS, s.id).toContain(m[1]); });
});
