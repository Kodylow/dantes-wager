import { heroMove } from '../src/sim/combat/moves.ts';
import { describe, expect, it } from 'vitest';
import { LEVELS, ORDER } from '../src/levels/index.ts';
import { SCENES } from '../src/story/index.ts';
import { Sim } from '../src/sim/sim.ts';
import { EXPERT, play } from '../src/bot/bot.ts';
import { NO_INPUT, type Input, type Level } from '../src/sim/types.ts';
import { at, ASHEN, Kit, level } from '../src/levels/kit.ts';
import poem from '../content/poem/longfellow.json';

const flat = (s: string) => s.replace(/[“”"‘’'—–-]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
const gapLevel = (gap: number): Level => { const k = new Kit(); k.slab(0, 0, 0, 4, 10, 1); k.slab(0, 0, -5 - gap - 5, 4, 10, 1); k.go('run', 0, 0, -5 - gap - 6); return level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 3), yaw: 0, killY: -10, triggers: [{ id: 'x', zone: { c: at(0, 1, -5 - gap - 6), h: at(2, 2, 2) }, actions: [{ do: 'next', level: 'end' }] }] }); };

describe('the tester itself', () => {
  it('clears a fair gap', () => expect(play(new Sim(gapLevel(4))).ok).toBe(true));
  it('fails an impossible gap', () => expect(play(new Sim(gapLevel(11)), EXPERT, 1, 60).ok).toBe(false));
});
describe('replays', () => it('same inputs give the same world', () => {
  const log: Input[] = [], a = play(new Sim(LEVELS.gym, 3), EXPERT, 3, 900, i => log.push(i)), s = new Sim(LEVELS.gym, 3);
  for (const i of log) { while (s.cutscene) s.endCutscene(); s.step(i); } expect(s.hash()).toBe(a.hash);
}));
describe('feel contract', () => {
  const settled = () => { const s = new Sim(LEVELS.gym); for (let i = 0; i < 30; i++) s.step(NO_INPUT); return s; };
  it('jump, attack, parry and dodge answer on the next tick', () => { for (const [b, st] of [['jump', 'air'], ['attack', 'attack'], ['parry', 'parry'], ['dodge', 'dodge']] as const) { const s = settled(); s.step({ ...NO_INPUT, [b]: true }); expect(s.player.state).toBe(st); } });
  it('buffers an attack pressed early', () => { const s = settled(); s.step({ ...NO_INPUT, attack: true }); while (s.player.t < heroMove('light1').light - 0.1) s.step(NO_INPUT); s.step({ ...NO_INPUT, attack: true }); for (let i = 0; i < 8; i++) s.step(NO_INPUT); expect(s.player.act?.id).toBe('light2'); });
});
describe.each(ORDER)('level %s', id => {
  // Each full playthrough has its own result, so a timeout identifies the seed
  // and the runner still exercises the remaining seeds.
  it.each([1, 2, 3, 4, 5])('is finished by the bot on seed %i', s => {
    const r = play(new Sim(LEVELS[id], s), EXPERT, s);
    expect(r.ok, JSON.stringify(r)).toBe(true);
  });
  it('only names scenes that exist', () => { for (const t of LEVELS[id].triggers) for (const a of t.actions) if (a.do === 'cutscene') expect(SCENES[a.id], a.id).toBeDefined(); });
});
describe('fidelity', () => it('every quoted line is really in Longfellow', () => {
  for (const s of Object.values(SCENES)) for (const sh of s.shots) { const l = sh.line; if (!l) continue; if (!l.ref) { expect(l.ours, `${s.id}: "${l.text}" needs ref or ours`).toBe(true); continue; } const [c, a, b] = l.ref; expect(flat((poem as Record<string, string[]>)[c].slice(a - 1, b).join(' ')), `${s.id} ${l.ref}`).toContain(flat(l.text)); }
}));
