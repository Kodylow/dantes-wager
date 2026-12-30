import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { FINISH } from '../src/sim/combat/moves.ts';
import { PATHS, STEP } from '../src/sim/combat/executions/paths.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT } from '../src/sim/types.ts';
import { pathsOf } from '../tools/paths/read.ts';

describe('where a long finisher has taken him', () => {
  it('is what was recorded: run `node tools/paths.ts` when a recording has changed', () => expect(PATHS).toEqual(pathsOf(JSON.parse(readFileSync('public/assets/anim/finish.json', 'utf8')))));
  for (const id of Object.keys(PATHS) as (keyof typeof FINISH)[]) it(`${id}, broken off for the next cut, leaves him where his feet are`, () => {
    const k = new Kit(); k.slab(0, 0, 0, 60, 60, 1); k.enemy('e', 'umbra', 0, 0, -1.6, 'g'); k.enemy('f', 'umbra', 12, 0, 12, 'far');
    const s = new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -40 })), P = s.player; for (let i = 0; i < 5; i++) s.step(NO_INPUT);
    (s.fight as unknown as { finish(e: unknown, id: string): void }).finish(s.enemies[0], id); expect(P.state).toBe('finish'); let was = { ...P.p }, most = 0, n = 0;
    while (P.state === 'finish' && n++ < 600) { was = { ...P.p }; s.step({ ...NO_INPUT, attack: s.fight.freed && n % 2 === 0 }); most = Math.max(most, Math.hypot(P.p.x - was.x, P.p.z - was.z)); }
    expect(n).toBeLessThan(600); expect(P.t).toBeLessThan(FINISH[id].dur); expect(most).toBeLessThan(0.25); expect(PATHS[id]!.length).toBe(Math.ceil(FINISH[id].dur / STEP - 1e-6) + 1);
  });
});
