import { expect, it } from 'vitest';
import { at, Kit, level, zone, ASHEN } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { Rail } from '../src/render/camera.ts';

const turned = (side: number, after?: string) => {
  const k = new Kit(); k.slab(0, 0, 0, 60, 60, 2); k.view(zone(0, 1, 0, 6, 4, 6), at(20 * side, 2, -20), after);
  const s = new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -30 }), 1), r = new Rail(); r.snap(s.player.p, 0); for (let i = 0; i < 300; i++) r.follow(s, s.player.p as never, 1 / 60);
  return r.yaw;
};
it('the view turns to what a level says is worth seeing, and not before its time', () => { const l = turned(-1), r = turned(1); expect(l * r).toBeLessThan(0); expect(Math.abs(r)).toBeGreaterThan(0.5); expect(Math.abs(turned(1, 'never'))).toBeLessThan(0.05); });
