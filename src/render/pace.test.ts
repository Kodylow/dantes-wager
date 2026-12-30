import { describe, expect, it } from 'vitest'; import { Beat, Pace } from './pace.ts';
/** A machine whose frame costs `cpu` or the pixels, whichever is more, shown on a 60 Hz screen that never shows one early. */
const run = (p: Pace, full: () => number, cpu: number, frames: number) => { let changes = 0; for (let i = 0; i < frames; i++) if (p.frame(Math.max(16.7, cpu, full() * p.scale ** 2))) changes++; return changes; };
describe('pace', () => {
  it('reserves headroom for repeated late frames even with a fast mean', () => {
    const p = new Pace();
    for (let i = 0; i < 40; i++) p.frame(i % 4 ? 13 : 19);
    expect(p.scale).toBeLessThan(1);
    const steady = new Pace();
    for (let i = 0; i < 40; i++) steady.frame(i ? 14 : 55);
    expect(steady.scale).toBe(1);
  });
  it('leaves a fast machine alone', () => { const p = new Pace(); expect(run(p, () => 9, 6, 6000)).toBe(0); expect(p.scale).toBe(1); });
  it('gives up pixels until a slow card keeps up, and settles', () => { const p = new Pace(); run(p, () => 40, 6, 1200); expect(40 * p.scale ** 2).toBeLessThan(19); expect(p.scale).toBeGreaterThan(0.55); expect(run(p, () => 40, 6, 6000)).toBeLessThan(12); });
  it('does not leave a card that is far behind waiting', () => { const p = new Pace(); let ms = 0; while (p.scale === 1 && ms < 9000) { ms += 125; p.frame(125); } expect(ms).toBeLessThan(1000); });
  it('begins smaller on a slow card, and grows if it need not have', () => { const p = new Pace(); expect(p.open(9)).toBe(false); expect(p.open(28)).toBe(true); expect(p.scale).toBeCloseTo(0.756, 2); p.open(200); expect(p.scale).toBe(0.75); for (let i = 0; i < 3000; i++) p.frame(12); expect(p.scale).toBe(1); });
  it('gives none up for good when the time goes elsewhere', () => { const p = new Pace(); let low = 0; for (let i = 0; i < 6000; i++) { p.frame(30); if (p.scale < 1) low++; } expect(low / 6000).toBeLessThan(0.08); });
  it('takes them back after the fight', () => { const p = new Pace(); let t = 0; run(p, () => (t++ < 1500 ? 45 : 10), 6, 9000); expect(p.scale).toBe(1); });
  it('draws no more than a sharp screen needs', () => { const p = new Pace(); expect(p.ratio(1920, 1080, 1, 'medium')).toBe(1); expect(p.ratio(1512, 982, 2, 'medium')).toBeCloseTo(1.19, 1); expect(p.ratio(1512, 982, 2, 'high')).toBeCloseTo(1.58, 1); });
  it('is not upset by a tab that was away', () => { const p = new Pace(); for (let i = 0; i < 400; i++) p.frame(1000); expect(p.scale).toBe(1); });
});

/** Plays `secs` on a screen that changes `hz` times a second, with pictures that take `work` ms, and returns how long each stood, in changes of the screen. */
const beat = (b: Beat, hz: number, work: (t: number) => number, secs: number, scene = false) => {
  const r = 1000 / hz, stood: number[] = []; b.tune(Array(30).fill(r)); let was = 0, busy = 0;
  for (let i = 1; i < secs * hz; i++) { const t = i * r; if (busy > t || !b.due(t, was, scene)) continue; const w = work(t); b.shown(t - was, w, scene); stood.push(Math.round((t - was) / r)); was = t; busy = t + w; } return stood;
};
describe('an even beat', () => {
  it('returns to sixty after a heavy section when frames cost fifteen milliseconds', () => {
    const s = beat(new Beat(), 120, t => t < 5000 ? 21 : 15, 20);
    expect(s.slice(-120).every(n => n === 2)).toBe(true);
  });
  it('shows every picture for three changes of a 120 Hz screen when one takes 20 ms', () => { const s = beat(new Beat(), 120, t => 19 + Math.sin(t) * 2, 20).slice(200); expect(new Set(s)).toEqual(new Set([3])); });
  it('does not swing between two and three when one takes now a little less and now a little more', () => { const s = beat(new Beat(), 120, t => 15.5 + Math.sin(t / 90) * 3, 60).slice(300); expect(new Set(s)).toEqual(new Set([3])); });
  it('lets an easy moment run at the full speed of the screen, and comes back to it after a fight', () => { const b = new Beat(); expect(new Set(beat(b, 120, () => 5, 10))).toEqual(new Set([1])); const s = beat(b, 120, t => t < 10000 ? 20 : 4, 60); expect(s.at(-1)).toBe(1); });
  it('never lets one stand longer than 25 ms in play on a 120 Hz screen, nor 33 in a scene', () => { const b = new Beat(); beat(b, 120, () => 60, 10); expect(b.n).toBe(3); beat(b, 120, () => 60, 10, true); expect(b.n).toBe(4); });
  it('learns of a new screen, and is not fooled by a card that is behind', () => { const b = new Beat(); beat(b, 120, () => 5, 5); const r = 1000 / 60; let t = 1e6; for (let i = 0; i < 600; i++) { b.due(t += r, t - r, false); b.shown(r, 4, false); } expect(b.refresh).toBeCloseTo(r, 3); const c = new Beat(); c.tune(Array(30).fill(1000 / 120)); for (let i = 0; i < 600; i++) { c.due(t += 25, t - 25, false); c.shown(25, 22, false); } expect(c.refresh).toBeCloseTo(1000 / 120, 3); });
  it('holds sixty on a 60 Hz screen, where the next step down is thirty', () => { const b = new Beat(); beat(b, 60, () => 30, 10); expect(b.n).toBe(1); });
});
