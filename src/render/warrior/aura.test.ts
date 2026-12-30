import { Scene } from 'three/webgpu';
import { expect, it } from 'vitest';
import { Sim } from '../../sim/sim.ts';
import { LEVELS } from '../../levels/index.ts';
import { Aura, HEAT, heatOf } from './aura.ts';
it('heats with the streak, and goes dark at a wound', () => {
  const s = new Sim(LEVELS.slaughter!, 1), a = new Aura(new Scene()); while (s.cutscene) s.endCutscene(); const run = (secs: number) => { for (let t = 0; t < secs; t += 1 / 60) a.update(s, 1 / 60); };
  run(1); expect(HEAT.value).toBe(0); s.player.streak.n = 5; run(2); const five = HEAT.value; expect(five).toBeGreaterThan(0.3); s.player.streak.n = 25; run(3); expect(HEAT.value).toBeGreaterThan(0.95);
  a.event({ t: 'hurt', p: s.player.p }); run(0.5); expect(HEAT.value).toBe(0); run(2); expect(HEAT.value).toBeGreaterThan(five); expect(heatOf(99)).toBe(1); a.dispose(); expect(HEAT.value).toBe(0);
});
