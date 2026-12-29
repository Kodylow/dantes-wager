import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT } from '../src/sim/types.ts';

/** A fast fall can end a tick with the feet inside the floor. That must land the player, not push them out of the slab's side. */
describe('landing', () => it('never moves the player sideways', () => {
  for (let h = 2; h <= 12; h += 0.1) {
    const k = new Kit(); k.slab(0, 0, 0, 70, 70, 2);
    const s = new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(3, h, 5), yaw: 0 }));
    for (let i = 0; i < 120; i++) s.step(NO_INPUT);
    expect(s.player.p, `drop ${h.toFixed(1)} m`).toEqual({ x: 3, y: 0, z: 5 });
  }
}));
