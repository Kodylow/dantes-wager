import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Input, type Level, type SimEvent } from '../src/sim/types.ts';

/** The Hail (docs/WAYS.md): a pillar over a plain, and men below. */
const high = (h: number, o: Partial<Level> = {}, more: (k: Kit) => void = () => {}) => { const k = new Kit(); k.slab(0, h, 0, 6, 6, h); k.slab(0, 0, 0, 200, 200, 1); more(k); return new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, h, 0), yaw: 0, killY: -60, triggers: [], gifts: { ways: ['hail'] }, ...o })); };
const run = (s: Sim, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const ev: SimEvent[] = []; for (let i = 0; i < n; i++) ev.push(...s.step({ ...NO_INPUT, ...f(i) })); return ev; };
/** Off the edge, and `deep` metres down. */
const off = (s: Sim, deep: number) => { const y = s.player.p.y; run(s, 20); for (let k = 0; k < 300 && s.player.p.y > y - deep; k++) run(s, 1, () => ({ mz: s.player.state === 'air' ? 0 : -1 })); };

describe('The Hail', () => {
  it('brings him down unhurt from a height that kills', () => {
    const s = high(45); off(s, 6); const ev = run(s, 200, i => ({ attack: i === 0 })); expect(ev.some(e => e.t === 'hailed')).toBe(true); expect(s.player.hp).toBe(100); expect(s.deaths).toBe(0);
    const w = high(45, { gifts: {} }); off(w, 6); run(w, 200, i => ({ attack: i === 0 })); expect(w.deaths).toBe(1);
  });
  it('throws all who stand round the place, the farther the higher he came from, and none beyond', () => {
    const thrown = (h: number) => { const s = high(h, {}, k => { for (const [i, x, z] of [[0, 2.2, -5], [1, -0.6, -5], [2, 1.5, -8.4], [3, 0, -16]] as const) k.enemy(`m${i}`, 'umbra', x, 0, z, 'g'); }); off(s, 4.4); const was = s.enemies.map(e => e.hp); for (let i = 0; i < 200; i++) if (run(s, 1, () => ({ attack: i === 0 })).some(e => e.t === 'hailed')) break; return s.enemies.map((e, i) => e.hp < was[i]!); };
    const deep = thrown(22), low = thrown(7); expect(deep.slice(0, 3).filter(Boolean).length).toBeGreaterThanOrEqual(2); expect(deep[3]).toBe(false); expect(low.filter(Boolean).length).toBeLessThanOrEqual(deep.filter(Boolean).length);
  });
  it('bounds up again on a jump as he lands, three metres and no more', () => {
    const s = high(20); off(s, 5); let top = 0, down = false; for (let i = 0; i < 200; i++) { const e = run(s, 1, () => ({ attack: i === 0, jump: down && i % 2 === 0 && s.player.state !== 'air' && top < 0.5 })); down ||= e.some(q => q.t === 'hailed'); if (down) top = Math.max(top, s.player.p.y); } expect(top).toBeGreaterThan(2.6); expect(top).toBeLessThan(3.5);
  });
  it('is not to be had out of a plain jump, nor where the place holds him down', () => {
    const s = high(1); s.player.p = { x: 0, y: 0, z: 40 }; run(s, 20); expect(run(s, 90, i => ({ jump: i === 0, attack: i === 30 })).some(e => e.t === 'hailed')).toBe(false);
    const w = high(30, { heavy: [{ c: at(0, 0, 0), h: at(99, 99, 99) }] }); off(w, 6); expect(run(w, 200, i => ({ attack: i === 0 })).some(e => e.t === 'hailed')).toBe(false);
  });
});
