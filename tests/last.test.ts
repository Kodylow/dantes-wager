import { describe, expect, it } from 'vitest';
import { hdist } from '../src/sim/math.ts';
import { LEVELS } from '../src/levels/index.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT } from '../src/sim/types.ts';

/** The clearing of the Dark Wood, one of them left, on his feet before Dante. */
const face = (gap: number) => {
  const s = new Sim(LEVELS.wood, 1), P = s.player; while (s.cutscene) s.endCutscene(); for (let i = 0; i < 40; i++) { s.step(NO_INPUT); while (s.cutscene) s.endCutscene(); }
  const e = s.enemies.find(o => o.spawn.kind === 'umbra')!; for (const o of s.enemies) if (o !== e) o.state = 'dormant'; P.p = { ...P.p, x: 0, y: 0, z: 3 }; P.yaw = 0; Object.assign(e, { state: 'recover', t: 0, act: null, yaw: Math.PI, p: { x: 0, y: 0, z: 3 - gap } }); return { s, e };
};
describe('the kill that ends a fight', () => {
  it('takes a man who stands and gives ground, from where he stands to where Dante stands beside him', () => {
    for (const gap of [2.2, 2.8]) {
      const { s, e } = face(gap); s.fight.finish(e, 'last'); expect(s.player.fin?.id).toBe('last'); let secs = 0; while (s.player.fin && secs < 10) { s.step(NO_INPUT); secs += 1 / 60; }
      expect(e.state).toBe('dead'); expect(e.lost).toContain('head'); expect(secs).toBeGreaterThan(5); expect(secs).toBeLessThan(8); expect(s.player.state).toBe('ground'); expect(hdist(s.player.p, e.p)).toBeLessThan(2);
    }
  });
  it('is never offered by itself: whoever stages the fight asks for it by name', () => { const { s, e } = face(2.4); e.state = 'broken'; e.t = 0.3; const ids: string[] = []; for (let i = 0; i < 240; i++) for (const v of s.step({ ...NO_INPUT, attack: i % 12 === 0 })) if (v.t === 'finish') ids.push(v.id); expect(ids).not.toContain('last'); });
});
