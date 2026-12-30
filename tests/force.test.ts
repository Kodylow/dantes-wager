import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Input, type Level } from '../src/sim/types.ts';

/** Main Force (docs/WAYS.md): springing off men, on a bare plain. */
const plain = (men: [number, number][], o: Partial<Level> = {}, kind: 'umbra' | 'brute' = 'umbra') => { const k = new Kit(); k.slab(0, 0, 0, 200, 200, 1); men.forEach(([x, z], i) => k.enemy(`m${i}`, kind, x, 0, z, 'g')); return new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -60, triggers: [], gifts: { ways: ['force'] }, ...o })); };
const step = (s: Sim, i: Partial<Input>) => s.step({ ...NO_INPUT, ...i });
/** Dropped on to the first man, moving north, with the key pressed as his feet come to him. */
const drop = (s: Sim, vz = -5) => { for (let i = 0; i < 5; i++) step(s, {}); const e = s.enemies[0]!, P = s.player; P.p = { x: e.p.x, y: 3.4, z: e.p.z + 0.4 }; s.drop({ x: 0, y: -4, z: vz }, false); for (let i = 0; i < 40; i++) { const ev = step(s, { mz: -1, sprint: true, jump: i > 3 && !!s.force.under(0, -1) }); if (ev.some(q => q.t === 'spring')) return true; } return false; };

describe('Main Force', () => {
  it('sends him up and on off a man, and the man the other way', () => {
    const s = plain([[0, -6]]); expect(drop(s)).toBe(true); const e = s.enemies[0]!, from = { ...s.player.p }, his = e.p.z; let top = 0; for (let i = 0; i < 90 && (i < 5 || s.player.state === 'air'); i++) { step(s, { mz: -1, sprint: true }); top = Math.max(top, s.player.p.y); }
    expect(top - from.y).toBeGreaterThan(3); expect(top - from.y).toBeLessThan(4); expect(from.z - s.player.p.z).toBeGreaterThan(6); expect(e.p.z).toBeGreaterThan(his + 0.5); expect(e.hp).toBeLessThan(194); expect(s.player.hp).toBe(100);
  });
  it('goes from head to head without touching the ground', () => {
    const s = plain([[0, -6], [0, -15], [0, -24]]); expect(drop(s)).toBe(true); let n = 1, ground = false; for (let i = 0; i < 240 && !ground; i++) { const q = s.enemies.filter(e => e.state !== 'down' && e.p.z < s.player.p.z + 0.3).sort((a, b) => b.p.z - a.p.z)[0], z = q ? q.p.z - s.player.p.z : -1, x = q ? q.p.x - s.player.p.x : 0, l = Math.hypot(x, z) || 1; if (step(s, { mx: x / l, mz: z / l, sprint: true, jump: s.player.vel.y < 0 && !!s.force.under(0, -1) }).some(e => e.t === 'spring')) n++; ground = s.player.state === 'ground'; } expect(n).toBeGreaterThanOrEqual(3);
  });
  it('only shakes a great one', () => { const s = plain([[0, -6]], {}, 'brute'); expect(drop(s)).toBe(true); for (let i = 0; i < 20; i++) step(s, {}); expect(s.enemies[0]!.state).not.toBe('down'); });
  it('is nothing to him before he has won it, and spends no press in the open', () => { const s = plain([[0, -6]], { gifts: {} }); expect(drop(s)).toBe(false); const w = plain([[0, -40]], { gifts: { ways: ['force'] } }); for (let i = 0; i < 10; i++) step(w, {}); step(w, { jump: true }); let sprung = false; for (let i = 0; i < 50; i++) sprung ||= step(w, { jump: i % 6 < 2 }).some(e => e.t === 'spring'); expect(sprung).toBe(false); });
});
