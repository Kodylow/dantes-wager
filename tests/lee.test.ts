import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels/index.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT } from '../src/sim/types.ts';

/** On the lake of Dis he has no sword. What he lifts from it can still stand between him and the wind of the wings. */
describe('ice for a shelter', () => {
  const blown = (own: boolean) => {
    const s = new Sim(LEVELS.dis), P = s.player; for (let i = 0; i < 90; i++) { s.step(NO_INPUT); while (s.cutscene) s.endCutscene(); }
    P.p = { x: 14, y: 0, z: 350 }; P.vel = { x: 0, y: 0, z: 0 }; P.yaw = 0; for (let i = 0; i < 20; i++) s.step(NO_INPUT);
    if (own) { for (let i = 0; i < 240 && P.hand?.size !== 3; i++) s.step({ ...NO_INPUT, hand: true }); expect(P.hand?.element).toBe('ice'); s.step({ ...NO_INPUT, hand: true, parry: true }); for (let i = 0; i < 40; i++) s.step(NO_INPUT); expect(s.matter.bodies.some(b => b.solid)).toBe(true); }
    const z = P.p.z; let far = 0; for (let i = 0; i < 1100; i++) { s.step(NO_INPUT); while (s.cutscene) s.endCutscene(); far = Math.max(far, Math.abs(P.p.z - z)); } return far;
  };
  it('drives him back in the open', () => expect(blown(false)).toBeGreaterThan(2));
  it('and not behind a block he has set there', () => expect(blown(true)).toBeLessThan(0.3));
  it('without giving him back the sword', () => { const s = new Sim(LEVELS.dis); for (let i = 0; i < 90; i++) { s.step(NO_INPUT); while (s.cutscene) s.endCutscene(); } expect(s.can('attack')).toBe(false); });
});
