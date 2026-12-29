import { expect, test } from 'vitest';
import { Feel, type FeelSource } from './feel.ts';
const src = (o: Partial<Omit<FeelSource, 'player'>> = {}, p: Partial<FeelSource['player']> = {}): FeelSource => ({ band: 'calm', level: { ire: true }, cutscene: null, ...o, player: { hp: 100, sinceHurt: 99, state: 'ground', ...p } });
const run = (f: Feel, s: FeelSource, secs: number) => { for (let i = 0; i < secs * 60; i++) f.update(s, 1 / 60); return f; };
test('a calm, healthy player leaves the image alone', () => { const f = run(new Feel(), src(), 2); expect([f.sullen, f.righteous, f.wrath, f.low, f.dead].every(v => v === 0)).toBe(true); expect(f.hurt).toBeLessThan(1e-6); });
test('each ire band colours the image alone, and only where ire is in play', () => {
  for (const b of ['sullen', 'righteous', 'wrath'] as const) { const f = run(new Feel(), src({ band: b }), 3); for (const k of ['sullen', 'righteous', 'wrath'] as const) k === b ? expect(f[k]).toBeGreaterThan(0.95) : expect(f[k]).toBe(0); }
  expect(run(new Feel(), src({ band: 'wrath', level: { ire: false } }), 3).wrath).toBe(0); expect(run(new Feel(), src({ band: 'wrath', cutscene: 'x' }), 3).wrath).toBe(0);
});
test('a blow shows on its own frame and is gone within a second', () => { const f = new Feel(); f.update(src({}, { sinceHurt: 0 }), 1 / 60); expect(f.hurt).toBe(1); f.update(src({}, { sinceHurt: 1 }), 1 / 60); expect(f.hurt).toBeLessThan(0.02); });
test('low health warns before death, and reduced motion holds still', () => { expect(run(new Feel(), src({}, { hp: 40 }), 2).low).toBe(0); expect(run(new Feel(), src({}, { hp: 30 }), 2).low).toBeGreaterThan(0.3); const f = new Feel(true), s = src({}, { hp: 10 }); f.update(s, 0.1); const a = f.pulse; f.update(s, 0.2); expect(f.pulse).toBe(a); });
