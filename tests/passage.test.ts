import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Bot, EXPERT, play } from '../src/bot/bot.ts';
import { LEVELS, ORDER } from '../src/levels/index.ts';
import { ASHEN, at, Kit, level, zone } from '../src/levels/kit.ts';
import { circle, told, PART } from '../src/levels/order.ts';
import { parseSave } from '../src/save.ts';
import { lint } from '../src/sim/lint.ts';
import { arrive, leave, type Way } from '../src/sim/passage.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Level } from '../src/sim/types.ts';
import { Way as Map } from '../src/teach/way.ts';

/** A circle broken in the middle by a guardian's ground: ten metres, the ground, and ten metres more behind a wall. */
const circleOf = (door = true): Level => {
  const k = new Kit(); k.slab(0, 0, 0, 8, 24, 2); k.slab(0, 0, -40, 8, 24, 2); k.go('run', 0, 0, 4); k.go('run', 0, 0, -9); if (door) k.door('beyond', 0, 0, -31, 0, 'old.won'); k.go('run', 0, 0, -36); k.go('run', 0, 0, -49);
  return level(k, { id: 'wood', title: 'Circle', canto: '', mood: ASHEN, spawn: at(0, 0, 9), yaw: 0, enemies: [{ id: 'near', kind: 'umbra', group: 'near', p: at(3, 0, -4), yaw: 0 }], triggers: [
    { id: 'opens', actions: [{ do: 'cutscene', id: 'wood.waking' }] }, { id: 'first', zone: zone(0, 1, 4, 8, 3, 2), actions: [{ do: 'objective', text: 'Go in' }, { do: 'win', weapon: 'spear', form: 2 }, { do: 'pray', power: 'hand' }] }, { id: 'in', zone: zone(0, 1, -9, 8, 3, 3), actions: [{ do: 'next', level: 'arena-test' }] },
    ...door ? [{ id: 'behind', after: 'beyond', actions: [{ do: 'objective' as const, text: 'Go on' }, { do: 'checkpoint' as const }] }] : [], { id: 'out', zone: zone(0, 1, -49, 8, 3, 3), actions: [{ do: 'next', level: 'gate' }] }] });
};
const ground = (): Level => { const k = new Kit(); k.slab(0, 0, 0, 12, 24, 2); k.go('run', 0, 0, -9); return level(k, { id: 'arena-test', title: 'Ground', canto: '', mood: ASHEN, spawn: at(0, 0, 9), yaw: 0, triggers: [{ id: 'cp', zone: zone(0, 1, 5, 12, 3, 3), actions: [{ do: 'checkpoint' }] }, { id: 'won', zone: zone(0, 1, -9, 12, 3, 3), actions: [{ do: 'win', weapon: 'chain', form: 1 }, { do: 'next', level: 'wood', at: 'beyond' }] }] }); };
const walk = (s: Sim, until = () => false) => { const b = new Bot(s), door = s.fired.has('beyond') && s.level.doors?.beyond, out: unknown[] = []; let owed = false; if (door) b.at(door.i); while (!s.done && s.time < 120 && !until()) { if (s.cutscene) { s.endCutscene(); continue; } if (s.step(b.think()).some(e => e.t === 'checkpoint')) owed = true; const k = owed && s.keep(); if (k) { owed = false; out.push(k); } } return out; };
const real = LEVELS.wood!;
beforeAll(() => { PART['arena-test'] = 'wood'; LEVELS['arena-test'] = ground(); LEVELS.wood = circleOf(); });
afterAll(() => { delete PART['arena-test']; delete LEVELS['arena-test']; LEVELS.wood = real; });

describe('a guardian with ground of his own', () => {
  const into = () => { const a = new Sim(LEVELS.wood!, 1); walk(a); expect(a.going).toEqual({ level: 'arena-test' }); a.arsenal.grace.have = 63; a.player.weapon = 'spear'; const way = JSON.parse(JSON.stringify(leave(a))) as Way; return { a, way, b: arrive(LEVELS['arena-test']!, way) }; };
  it('gets him with all he has, and gives him back behind the door with what he won', () => {
    const { a, way, b } = into(), dead = a.enemies.filter(e => e.state === 'dead').map(e => e.id); expect(b.level.id).toBe('arena-test'); expect(b.arsenal.grace.have).toBe(63); expect(b.player.weapon).toBe('spear'); expect(b.warrior.forms.spear).toBe(2); expect(b.calling.prayers.has('hand')).toBe(true);
    walk(b); const back = leave(b, way)!; expect(back.at).toBe('beyond'); const c = arrive(LEVELS.wood!, back); expect(c.player.p.z).toBeCloseTo(-31); expect(c.warrior.forms).toMatchObject({ spear: 2, chain: 1 }); expect(c.fired.has('first')).toBe(true); expect(c.enemies.filter(e => e.state === 'dead').map(e => e.id)).toEqual(dead);
    walk(c); expect(c.going).toEqual({ level: 'gate' }); expect(leave(c)).toBeNull(); expect(c.objective).toBe('Go on');
  });
  it('is where a death there takes him back to, with all of it', () => { const { b } = into(); walk(b, () => b.time > 2); b.giveUp(); for (let i = 0; i < 20; i++) b.step(new Bot(b).think()); expect(b.level.id).toBe('arena-test'); expect(b.warrior.forms.spear).toBe(2); });
  it('is taken up again from a save made in it, and the circle behind it from one made there', () => {
    const { way, b } = into(), k = walk(b)[0]; expect(k).toBeTruthy(); const v = parseSave(JSON.stringify({ level: 'arena-test', kept: k, way }))!; expect(v.level).toBe('arena-test'); expect(circle(v.level)).toBe('wood'); const t = new Sim(LEVELS['arena-test']!, 1); expect(t.resume(v.kept)).toBe(true); expect(t.warrior.forms.spear).toBe(2); walk(t);
    const c = arrive(LEVELS.wood!, leave(t, v.way!)); expect(c.fired.has('first')).toBe(true); const [q] = walk(c); const d = new Sim(LEVELS.wood!, 1); expect(d.resume(JSON.parse(JSON.stringify(q)))).toBe(true); expect(d.player.p.z).toBeLessThan(-28); expect(d.warrior.forms.chain).toBe(1);
    const e = parseSave(JSON.stringify({ level: 'wood', kept: null, way: leave(t, v.way!) }))!; expect(arrive(LEVELS.wood!, e.way!).player.p.z).toBeCloseTo(-31); // the page closed while the circle was still loading
  });
  it('still lets him out where the kept circle no longer fits, and shrugs at rubbish', () => {
    for (const held of [{ v: 99 }, { v: 1, level: 'lust', p: [0, 0, 0] }, undefined]) { const c = arrive(LEVELS.wood!, { at: 'beyond', held, bears: { grace: 1e9, weapon: 'spoon', forms: { spear: 9, spoon: 2 }, prayers: ['cake'] } }); expect(c.player.p.z).toBeCloseTo(-31); c.step(NO_INPUT); expect(c.cutscene).toBeNull(); expect(c.warrior.forms.spear).toBe(3); expect(c.arsenal.grace.have).toBe(100); expect(c.player.weapon).toBe('blade'); walk(c); expect(c.done).toBe(true); }
    expect(arrive(LEVELS.wood!, { at: 'nowhere' }).player.p.z).toBeCloseTo(9); expect(parseSave('{"level":"arena-test","kept":null,"way":7}')).toEqual({ level: 'arena-test', kept: null }); expect(parseSave('{"level":"arena-test","way":{"at":3,"held":"x","bears":{"forms":1}}}')!.way).toEqual({ bears: { grace: 0, weapon: 'undefined', forms: {}, prayers: [] } });
  });
  it('is passed over by whoever plays the circle by itself, who comes to its end', () => { const s = new Sim(LEVELS.wood!, 1), r = play(s, EXPERT, 1, 120); expect(r.ok).toBe(true); expect(r.reached).toBeGreaterThanOrEqual(3); expect(s.going).toEqual({ level: 'gate' }); });
  it('leaves an old save in its place: what stood for the door has opened it', () => { const s = new Sim(circleOf(), 1), k = { ...s.leave()!, p: [0, 0, -33], fired: ['first', 'in', 'old.won'] }; expect(s.resume(k)).toBe(true); expect(s.fired.has('beyond')).toBe(true); });
  it('lets the map know that what lay before the door is done', () => { const s = arrive(LEVELS.wood!, { at: 'beyond' }), m = new Map(s.level); for (let i = 0; i < 12; i++) m.update(s, 1 / 60); expect(m.i).toBeGreaterThanOrEqual(2); });
  it('has a door that can be stood in', () => { expect(lint(LEVELS.wood!)).toEqual([]); const l = circleOf(); l.doors!.beyond!.p = at(0, 0, -20); expect(lint(l).join()).toContain('door "beyond"'); });
});
describe('the places within the circles', () => it('are entered from their circle, and lead back to a door of it or on to the next', () => {
  for (const [id, home] of Object.entries(PART)) {
    if (id === 'arena-test') continue; expect(ORDER, id).toContain(home); expect(ORDER).not.toContain(id); expect(told(id)).toBe(true); const acts = (l: Level) => l.triggers.flatMap(t => t.actions).flatMap(a => a.do === 'next' ? [a] : []), l = home === 'wood' ? real : LEVELS[home]!;
    expect(acts(l).some(a => a.level === id), `${home} leads into ${id}`).toBe(true); for (const a of acts(LEVELS[id]!)) if (a.level === home) expect(l.doors, `${id} leads to ${a.at}`).toHaveProperty(a.at!); else expect(a.level).toBe(ORDER[ORDER.indexOf(home) + 1]);
  }
}));
