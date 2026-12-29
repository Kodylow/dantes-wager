import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level, zone } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Trigger } from '../src/sim/types.ts';

const make = (triggers: Trigger[], choices = {}) => {
  const k = new Kit(); k.slab(0, 0, 0, 10, 10, 1); k.slab(0, 0, -20, 10, 10, 1); k.slab(0, -6, -10, 60, 60, 1);
  return new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, triggers }), 1, choices);
};
const run = (s: Sim, secs: number) => { for (let i = 0; i < secs * 60; i++) s.step(NO_INPUT); };
const put = (s: Sim, x: number, y: number, z: number) => { Object.assign(s.player.p, { x, y, z }); s.player.state = 'air'; s.player.vel = { x: 0, y: 0, z: 0 }; };
const cp: Trigger = { id: 'cp', zone: zone(0, 2, -14, 10, 8, 14), actions: [{ do: 'checkpoint' }] };

describe('checkpoints', () => {
  it('saves at once on the ground', () => { const s = make([cp]); run(s, 0.2); put(s, 0, 0, -18); run(s, 0.2); expect(s.checkpoint.z).toBe(-18); });
  it('reached in mid-leap, saves the landing and not the pit below', () => {
    const s = make([cp]); run(s, 0.2); put(s, 0, 2, -10); s.step(NO_INPUT); expect(s.fired.has('cp')).toBe(true); expect(s.checkpoint).toEqual(at(0, 0, 0));
    put(s, 0, 1, -17); run(s, 1); expect(s.checkpoint).toEqual(at(0, 0, -17));
  });
  it('reached in mid-leap and then lost to a fatal pit, is still there for the next try', () => {
    const s = make([cp]); s.level.killY = -5; run(s, 0.2); put(s, 0, 2, -10); run(s, 5); expect(s.deaths).toBe(1); expect(s.checkpoint).toEqual(at(0, 0, 0));
    put(s, 0, 1, -17); run(s, 1); expect(s.checkpoint).toEqual(at(0, 0, -17));
  });
  it('accepts a long drop once the player has stood safely', () => { const s = make([cp]); run(s, 0.2); put(s, 0, 2, -10); run(s, 5); expect(s.checkpoint.y).toBe(-6); });
});
describe('answers', () => it('open triggers by what was said before', () => {
  const t = (option: string | null): Trigger => ({ id: String(option), chose: { scene: 'francesca', option }, actions: [] });
  const all = [t('pity'), t('judge'), t(null)];
  for (const [c, want] of [[{ francesca: 'pity' }, 'pity'], [{}, 'null']] as const) { const s = make(all, c); run(s, 0.1); expect([...s.fired]).toEqual([want]); }
  const s = make(all); s.choose('francesca', 'judge'); run(s, 0.1); expect([...s.fired]).toEqual(['judge']);
}));
