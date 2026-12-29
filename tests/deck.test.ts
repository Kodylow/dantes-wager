import { expect, it } from 'vitest';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT } from '../src/sim/types.ts';

it('jumping again and again on a boat under way keeps you on the same boards', () => {
  const k = new Kit(); k.slab(0, 0, 0, 4, 10, 1, { id: 'boat' });
  const l = level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -20, movers: [{ id: 'm', solid: 'boat', path: [at(0, -0.5, 0), at(0, -0.5, -300)], speed: 5, mode: 'once' }] });
  const s = new Sim(l); for (let i = 0; i < 60; i++) s.step(NO_INPUT);
  const off = () => s.player.p.z - s.moverOf('boat')!.c.z, was = off();
  for (let i = 0; i < 900; i++) s.step({ ...NO_INPUT, jump: i % 10 === 0 });
  expect(s.deaths).toBe(0); expect(Math.abs(off() - was)).toBeLessThan(0.6);
});
