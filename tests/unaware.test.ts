import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels/index.ts';
import { Sim } from '../src/sim/sim.ts';
import { EXECUTIONS, type Execution } from '../src/sim/combat/executions.ts';

/** Walks up behind Rinier Pazzo on the bank of the river of blood, or in front of him, and strikes. */
const taken = (side: 1 | -1) => {
  const s = new Sim(LEVELS.violence, 1), P = s.player, c = s.enemies.find(e => e.spawn.name === 'pazzi')!, ids: string[] = [], emit = s.emit.bind(s); s.emit = e => { if (e.t === 'finish') ids.push(e.id); return emit(e); };
  P.p = { x: c.p.x, y: c.p.y, z: c.p.z + 4 * side }; let woke = false;
  for (let i = 0; i < 900; i++) { const d = P.p.z - c.p.z, go = P.state === 'ground' && c.state !== 'dead'; s.step({ mx: 0, mz: go ? -Math.sign(d) : 0, sprint: false, jump: false, attack: go && Math.abs(d) < 2.1, parry: false, dodge: false, interact: false, sense: false }); if (P.fin) woke ||= s.enemies.some(e => e.spawn.group === 'bank' && e !== c && e.state !== 'dormant'); }
  return { ids, dead: c.state === 'dead', woke };
};
describe('a man who does not know he is there', () => {
  it('gives Rinier Pazzo the death that is kept for him, and nothing breaks in on it', () => expect(taken(1)).toEqual({ ids: ['pazzi'], dead: true, woke: false }));
  it('gives it to nobody who sees him coming', () => expect(taken(-1).ids).not.toContain('pazzi'));
});
describe('a silent kill', () => {
  const quiet = Object.entries(EXECUTIONS).filter(([, e]) => (e as Execution).when?.includes('unaware'));
  it('comes from behind, says nothing unless it is kept for one man, and is not long', () => { expect(quiet.length).toBeGreaterThan(2); for (const [id, e] of quiet as [string, Execution][]) { expect(e.when, id).toContain('behind'); if (id !== 'pazzi') { expect(e.verdict, id).toBeUndefined(); expect(e.dur, id).toBeLessThan(3.6); } } });
});
