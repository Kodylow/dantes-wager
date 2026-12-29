import { describe, expect, it } from 'vitest';
import { Strand, type Crack } from './strand.ts';
import { ARMS, FOES } from '../../sim/arsenal/index.ts';
import type { Hit } from '../../sim/combat/moves.ts';
const crack = (h: Hit): Crack => ({ way: h.way, at: (h.from + h.to) / 2, reach: h.reach, pulls: h.push < 0 && h.way !== 'round' });
const hand = { x: 0, y: 1.2, z: 0 }, flat = () => 0, DT = 1 / 60;
const tip = (s: Strand) => { const j = (s.n - 1) * 3; return { x: s.p[j], y: s.p[j + 1], z: s.p[j + 2] }; };
describe('a lash', () => {
  it.each([['ring1', ARMS.ring1.hits[0], 11], ['ring2', ARMS.ring2.hits[0], 11], ['noose', ARMS.noose.hits[0], 11], ['peel', ARMS.peel.hits[0], 11], ['crack', FOES.scourger.moves.crack.hits[0], 5.2]] as [string, Hit, number][])('%s has its tip out in front, at full reach, when the sim says it lands', (_n, h, len) => {
    const s = new Strand(len), b = crack(h); for (let i = 0; i < 60; i++) s.step(DT, hand, 0, flat);
    let fast = 0, when = 0, was = tip(s); for (let t = DT; t <= b.at + 0.02; t += DT) { s.step(DT, hand, 0, flat, b, t); const q = tip(s), v = Math.hypot(q.x - was.x, q.y - was.y, q.z - was.z) / DT; if (t > b.at * 0.6 && v > fast) { fast = v; when = t; } was = q; }
    expect(-was.z).toBeGreaterThan(h.reach * 0.93); expect(Math.abs(was.x)).toBeLessThan(0.9); expect(b.at - when).toBeLessThan(0.12); expect(fast).toBeGreaterThan(25);
  });
  it('winds about whoever it has caught and stays taut as they come', () => {
    const s = new Strand(6.8), b = crack(ARMS.noose.hits[0]), foe = { x: 0, y: 1, z: -5 }; for (let t = 0; t < b.at + 0.4; t += DT) { if (t > b.at) foe.z += 5 * DT; s.step(DT, hand, 0, flat, b, t, t > b.at ? foe : null); }
    const q = tip(s); expect(Math.hypot(q.x - foe.x, q.z - foe.z)).toBeLessThan(0.5); for (let i = 1; i < s.n - 12; i++) expect(Math.abs(s.p[i * 3])).toBeLessThan(0.1);
  });
  it('comes to rest, and never sinks into the ground or stretches', () => {
    const s = new Strand(6.8), b = crack(ARMS.ring1.hits[0]); for (let t = 0; t < 5; t += DT) s.step(DT, hand, 0, flat, t < 0.8 ? b : null, t);
    const was = s.p.slice(); for (let i = 0; i < 30; i++) s.step(DT, hand, 0, flat); let most = 0; for (let i = 0; i < s.n * 3; i++) most = Math.max(most, Math.abs(s.p[i] - was[i])); expect(most).toBeLessThan(0.15);
    for (let i = 1; i < s.n; i++) { expect(s.p[i * 3 + 1]).toBeGreaterThanOrEqual(0.029); const j = i * 3; expect(Math.hypot(s.p[j] - s.p[j - 3], s.p[j + 1] - s.p[j - 2], s.p[j + 2] - s.p[j - 1])).toBeLessThan(s.link * 1.25); }
  });
});
