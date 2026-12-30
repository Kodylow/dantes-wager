import { describe, expect, it } from 'vitest';
import { Kit, at, level } from '../src/levels/kit.ts';
import { hdist } from '../src/sim/math.ts';
import { Sim } from '../src/sim/sim.ts';
import { T } from '../src/sim/tuning.ts';
import { NO_INPUT, type SimEvent } from '../src/sim/types.ts';

/** One man on a bare floor, `d` metres ahead, who does nothing. */
const facing = (d: number) => {
  const k = new Kit(); k.slab(0, 0, 0, 120, 120, 2); k.go('fight', 0, 0, -3); k.enemy('e0', 'umbra', 0, 0, -d, 'a', { yaw: Math.PI }); k.enemy('far', 'umbra', 0, 0, -45, 'b', { yaw: Math.PI });
  const s = new Sim(level(k, { id: 'arena', title: '', canto: '', mood: { sky: 0, fog: 0, fogDensity: 0, key: 0, keyDir: at(0, 1, 0), ambient: 0, accent: 0, weather: 'none' }, spawn: at(0, 0, 0), yaw: 0, killY: -20, ire: false }), 1), e = s.enemies[0]; e.state = 'recover'; e.t = 9; e.common = true; e.hp = 500; s.fight.token = 99; return { s, e };
};
const run = (d: number, more: (n: number) => Partial<typeof NO_INPUT> = () => ({}), n = 120) => {
  const { s, e } = facing(d); let top = 0, hit = -1, begun = -1; const log: SimEvent[] = [];
  for (let i = 0; i < n; i++) { e.p.z = -d; e.state = 'recover'; e.t = 9; const ev = s.step({ ...NO_INPUT, attack: i === 0, ...more(i) }); log.push(...ev); if (hit < 0) top = Math.max(top, Math.hypot(s.player.vel.x, s.player.vel.z)); if (begun < 0 && s.player.act) begun = i; if (hit < 0 && ev.some(x => x.t === 'hit')) hit = i; }
  return { s, e, top, hit, begun, log };
};
describe('the way to a man', () => {
  it('is run, no faster than a man runs, and ends in the blow', () => { for (const d of [2.4, 3, 3.8, 5, 6.5]) { const r = run(d); expect(r.hit, `${d} m`).toBeGreaterThan(0); expect(r.top, `${d} m`).toBeLessThanOrEqual(T.flow.top); expect(r.hit / 60, `${d} m`).toBeGreaterThan((d - 1.6) / T.close.v); expect(r.hit / 60, `${d} m`).toBeLessThan(1.2); } });
  it('keeps the time from the start of the blow to the steel', () => { const near = run(1.5), far = run(3); expect(near.begun).toBeLessThanOrEqual(1); expect(far.begun).toBeGreaterThan(5); expect(Math.abs((far.hit - far.begun) - (near.hit - near.begun))).toBeLessThanOrEqual(1); });
  it('gives way at once to a parry, a dodge, or a stick pulled back', () => {
    const p = run(5, i => ({ parry: i === 8 }), 10); expect(p.s.player.state).toBe('parry'); expect(p.s.fight.close.on).toBeNull(); const q = run(5, i => i === 8 ? { dodge: true, mx: 1 } : {}, 10); expect(q.s.player.state).toBe('dodge');
    const b = run(5, i => i > 7 ? { mz: 1 } : {}, 40); expect(b.log.some(e => e.t === 'swing')).toBe(false); expect(hdist(b.s.player.p, b.e.p)).toBeGreaterThan(5);
  });
  it('remembers a second press made on the way', () => { const r = run(4.5, i => ({ attack: i === 0 || i === 9 })); expect(r.log.filter(e => e.t === 'swing').length).toBe(2); });
});
