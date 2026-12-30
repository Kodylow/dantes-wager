import { describe, expect, it } from 'vitest';
import { at, ASHEN, Kit, level } from '../src/levels/kit.ts';
import { makeEnemy } from '../src/render/characters.ts';
import { FAR, HERO } from '../src/render/body/scene.ts';
import { Sim, type Enemy } from '../src/sim/sim.ts';
import { hdist } from '../src/sim/math.ts';
import { T } from '../src/sim/tuning.ts';
import { NO_INPUT, type EnemyKind } from '../src/sim/types.ts';

/** A wall `half` metres to each side stands between the player and one waking foe. */
const walled = (kind: EnemyKind, half: number, x = 0, siege = false, others = 0) => {
  const k = new Kit(); k.slab(0, 0, 0, 60, 60, 1); if (half) k.slab(0, 2, -5, half * 2, 1, 2); k.enemy('e', kind, x, 0, -10, 'g'); for (let i = 0; i < others; i++) k.enemy('o' + i, kind, 6, 0, -8, 'g'); if (siege) k.siege('s', 'g', 60);
  const s = new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, triggers: [] })), e = s.enemies[0]; for (let n = 0; n < 30; n++) s.step(NO_INPUT); for (const q of s.enemies) Object.assign(q, { state: 'chase', seen: 1 }); return { s, e };
};
const hurry = (s: Sim, e: Enemy, secs: number, near: number) => { for (let n = 0; n < secs * 60; n++) { s.player.hp = 100; s.step(NO_INPUT); if (hdist(e.p, s.player.p) < near) return n / 60; } return Infinity; };

describe('a foe on its way', () => {
  it('goes round a wall that stands squarely between, whichever kind it is', () => { for (const k of ['umbra', 'brute', 'hound'] as const) for (const x of [0, 2, -2]) { const { s, e } = walled(k, 4.5, x); expect(hurry(s, e, 14, 3.8), `${k} from ${x}`).toBeLessThan(14); } });
  it('is not slowed when nothing is in the way', () => { const { s, e } = walled('umbra', 0); expect(hurry(s, e, 5, 3.8)).toBeLessThan(2); });
});
it('a foe goes round a wall too low to hide behind but too high to step over', () => { for (const top of [0.6, 0.8]) { const k = new Kit(); k.slab(0, 0, 0, 60, 60, 1); k.slab(0, top, -5, 6, 1, top); k.enemy('e', 'umbra', 0, 0, -10, 'g'); const w = new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, triggers: [] })); for (let n = 0; n < 30; n++) w.step(NO_INPUT); Object.assign(w.enemies[0], { state: 'chase', seen: 1 }); expect(hurry(w, w.enemies[0], 14, 3.8), `top ${top}`).toBeLessThan(14); } });
describe('bodies far from the hero', () => {
  it('are not drawn, and come back', () => {
    for (const kind of ['umbra', 'brute', 'archer', 'hound'] as const) {
      const f = makeEnemy(kind), { e } = walled(kind, 0), draws = () => { let n = 0; f.root.traverseVisible(o => { if ((o as { isMesh?: boolean }).isMesh) n++; }); return n; };
      Object.assign(HERO, { on: true, x: 0, y: 0, z: 0 }); const put = (z: number) => { e.p.z = z; f.root.position.set(0, 0, z); f.enemy!(e, 1 / 60); return draws(); };
      const close = put(-10); expect(close, kind).toBeGreaterThan(0); expect(put(-FAR.hide - 5), kind).toBe(0); expect(put(-20), kind).toBe(close);
    }
    HERO.on = false;
  });
});
it('a sprint carries over a gap that the feet span, and still stops at a wide drop', () => {
  for (const [gap, crosses] of [[0.5, true], [0.65, true], [12, false]] as const) {
    const k = new Kit(); k.slab(0, 0, 0, 4, 4, 1); k.slab(0, 0, -4 - gap, 4, 4, 1);
    const s = new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, triggers: [] })); for (let n = 0; n < 30; n++) s.step(NO_INPUT);
    // From rest at the brink, where the freerun leap does not help.
    s.player.p.z = -1.5; for (let n = 0; n < 40; n++) s.step({ ...NO_INPUT, mz: -1, sprint: true }); expect(s.player.p.z < -2.5, `gap ${gap}`).toBe(crosses); expect(s.player.p.y).toBeGreaterThan(-0.5);
  }
});
it('falling fire eases after repeated deaths, as blows do', () => {
  const burnt = (struggle: number) => { const { s } = walled('umbra', 0); s.enemies[0].state = 'dormant'; s.struggle = struggle; s.player.hp = 100; s.strikes.push({ p: { ...s.player.p }, r: 2, t: 0, dur: 0.02, dmg: 40 } as never); for (let n = 0; n < 4; n++) s.step(NO_INPUT); return 100 - s.player.hp; };
  expect(burnt(0)).toBeCloseTo(40, 5); expect(burnt(9)).toBeCloseTo(40 * T.pity.least, 5);
});
