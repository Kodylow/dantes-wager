import { describe, expect, it } from 'vitest';
import type {} from '../src/sim/guardians/types.ts';
import { ASHEN, at, Kit, level, zone } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Trigger } from '../src/sim/types.ts';

const make = (triggers: Trigger[]) => { const k = new Kit(); k.slab(0, 0, 0, 80, 80, 1); return new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, triggers })); };
const run = (s: Sim, secs: number) => { for (let i = 0; i < secs * 60; i++) s.step(NO_INPUT); };

describe('dying after a scene', () => {
  it('still lets what waits on the scene happen', () => {
    const s = make([{ id: 'enter', zone: zone(0, 1, 0, 9, 9, 9), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'talk' }] }, { id: 'door', after: 'talk', zone: zone(20, 1, 0, 4, 9, 4), actions: [] }]);
    run(s, 0.2); expect(s.cutscene).toBe('talk'); s.endCutscene(); run(s, 0.1); s.kill('fall'); run(s, 2.5); expect(s.cutscene).toBeNull();
    s.player.p.x = 20; run(s, 0.1); expect(s.fired.has('door')).toBe(true);
  });
});
describe('dying again and again', () => it('softens blows from the second death, and a checkpoint takes one step back', () => {
  const s = make([{ id: 'cp', zone: zone(20, 1, 0, 4, 9, 4), actions: [{ do: 'checkpoint' }] }]); run(s, 0.2);
  for (const want of [1, 0.82, 0.64]) { s.kill('blow'); run(s, 2); expect(s.ease).toBeCloseTo(want); }
  s.player.p.x = 20; run(s, 0.2); expect(s.ease).toBeCloseTo(0.82);
}));
