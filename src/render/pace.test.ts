import { describe, expect, it } from 'vitest'; import { Pace } from './pace.ts';
/** A machine whose frame costs `cpu` or the pixels, whichever is more, shown on a 60 Hz screen that never shows one early. */
const run = (p: Pace, full: () => number, cpu: number, frames: number) => { let changes = 0; for (let i = 0; i < frames; i++) if (p.frame(Math.max(16.7, cpu, full() * p.scale ** 2))) changes++; return changes; };
describe('pace', () => {
  it('leaves a fast machine alone', () => { const p = new Pace(); expect(run(p, () => 9, 6, 6000)).toBe(0); expect(p.scale).toBe(1); });
  it('gives up pixels until a slow card keeps up, and settles', () => { const p = new Pace(); run(p, () => 40, 6, 1200); expect(40 * p.scale ** 2).toBeLessThan(19); expect(p.scale).toBeGreaterThan(0.55); expect(run(p, () => 40, 6, 6000)).toBeLessThan(12); });
  it('does not leave a card that is far behind waiting', () => { const p = new Pace(); let ms = 0; while (p.scale === 1 && ms < 9000) { ms += 125; p.frame(125); } expect(ms).toBeLessThan(1000); });
  it('begins smaller on a slow card, and grows if it need not have', () => { const p = new Pace(); expect(p.open(9)).toBe(false); expect(p.open(28)).toBe(true); expect(p.scale).toBeCloseTo(0.756, 2); p.open(200); expect(p.scale).toBe(0.75); for (let i = 0; i < 3000; i++) p.frame(12); expect(p.scale).toBe(1); });
  it('gives none up for good when the time goes elsewhere', () => { const p = new Pace(); let low = 0; for (let i = 0; i < 6000; i++) { p.frame(30); if (p.scale < 1) low++; } expect(low / 6000).toBeLessThan(0.08); });
  it('takes them back after the fight', () => { const p = new Pace(); let t = 0; run(p, () => (t++ < 1500 ? 45 : 10), 6, 9000); expect(p.scale).toBe(1); });
  it('draws no more than a sharp screen needs', () => { const p = new Pace(); expect(p.ratio(1920, 1080, 1, 'medium')).toBe(1); expect(p.ratio(1512, 982, 2, 'medium')).toBeCloseTo(1.19, 1); expect(p.ratio(1512, 982, 2, 'high')).toBeCloseTo(1.58, 1); });
  it('is not upset by a tab that was away', () => { const p = new Pace(); for (let i = 0; i < 400; i++) p.frame(1000); expect(p.scale).toBe(1); });
});
