import { describe, expect, it } from 'vitest';
import { LEVELS, ORDER } from '../src/levels/index.ts';
import { Bot } from '../src/bot/bot.ts';
import { parseSave } from '../src/save.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT } from '../src/sim/types.ts';

/** Saves as the game does: at each checkpoint, or as soon after it as one can be made. */
const saves = (id: string, upTo: number) => { const s = new Sim(LEVELS[id]!, 1), b = new Bot(s), out: { text: string; i: number }[] = []; let owed = false; while (!s.done && s.time < upTo) { if (s.cutscene) s.endCutscene(); if (s.step(b.think()).some(e => e.t === 'checkpoint')) owed = true; const k = owed && s.keep(); if (k) { owed = false; out.push({ text: JSON.stringify(k), i: b.i }); } } return out; };
/** `node tools/resume.ts all` does this from every checkpoint of every level. */
const finish = (id: string, k: { text: string; i: number }) => { const t = new Sim(LEVELS[id]!, 1); expect(t.resume(JSON.parse(k.text))).toBe(true); const c = new Bot(t).resume(new Bot(t), k.i); while (!t.done && t.time < 1200) { if (t.cutscene) t.endCutscene(); t.step(c.think()); } expect(t.done).toBe(true); };

describe('a save', () => {
  it('is the same place again: what was done, who fell, what he had', () => {
    const all = saves('wood', 150), k = JSON.parse(all.at(-1)!.text), t = new Sim(LEVELS.wood!, 1); expect(all.length).toBeGreaterThan(5); expect(t.resume(k)).toBe(true);
    expect([...t.fired].sort()).toEqual([...k.fired].sort()); expect(t.enemies.filter(e => e.state === 'dead').map(e => e.id)).toEqual(k.dead); expect(t.arsenal.grace.have).toBe(k.grace); expect(t.player.p.x).toBeCloseTo(k.p[0]); expect(JSON.parse(JSON.stringify(t.keep()))).toMatchObject({ level: 'wood', fired: k.fired, dead: k.dead });
  });
  it('leads to the end of the canto', () => { const all = saves('wood', 9999); finish('wood', all[Math.floor(all.length / 2)]!); }, 60000);
  it('is made in every canto, small enough for the browser, and taken up again', () => { for (const id of ORDER) { const all = saves(id, 60); expect(all.length, id).toBeGreaterThan(0); for (const k of all) { expect(k.text.length).toBeLessThan(20000); expect(new Sim(LEVELS[id]!, 1).resume(JSON.parse(k.text)), id).toBe(true); } } }, 60000);
  it('is not made in the middle of a scene', () => { const s = new Sim(LEVELS.wood!, 1); s.step(NO_INPUT); s.cutscene = 'x'; expect(s.keep()).toBeNull(); });
  it('of another canto, or spoilt, is refused, and never throws', () => {
    const k = JSON.parse(saves('wood', 60).at(-1)!.text); for (const x of [null, 3, 'a', {}, [], { ...k, level: 'gate' }, { ...k, v: 99 }, { ...k, p: [1, null, 2] }, { ...k, p: [9000, 0, 9000] }]) expect(new Sim(LEVELS.wood!, 1).resume(x)).toBe(false);
    const t = new Sim(LEVELS.wood!, 1); expect(t.resume({ v: k.v, level: 'wood', p: k.p, fired: 'no', movers: 7, burnt: { patches: [1] }, guardians: null, weapon: 'spoon' })).toBe(true); expect(t.player.weapon).toBe('blade'); for (let i = 0; i < 60; i++) t.step(NO_INPUT);
  });
  it('holds the arms he has won on the way', () => { const s = new Sim(LEVELS.lust!, 1), b = new Bot(s); while (!s.done && !s.warrior.forms.spear) { if (s.cutscene) s.endCutscene(); s.step(b.think()); } let k = null; while (!s.done && !(k = s.events.some(e => e.t === 'checkpoint') ? s.keep() : null)) { if (s.cutscene) s.endCutscene(); s.step(b.think()); } const t = new Sim(LEVELS.lust!, 1); expect(t.resume(JSON.parse(JSON.stringify(k)))).toBe(true); expect(t.warrior.forms.spear).toBe(1); }, 60000);
  it('from before there were checkpoints still knows the canto', () => { expect(parseSave(null, 'lust')).toEqual({ level: 'lust', kept: null }); expect(parseSave('{"level":"gym"}', null)).toBeNull(); expect(parseSave('{{', 'nowhere')).toBeNull(); });
});
describe('a save', () => it('keeps the weapons he won on the way', () => {
  const s = new Sim(LEVELS.styx!, 1); s.warrior.win('chain', 1); s.warrior.win('spear', 3); (s as unknown as { snap: { forms: object } }).snap.forms = { ...s.warrior.forms }; const t = new Sim(LEVELS.styx!, 1); expect(t.resume(JSON.parse(JSON.stringify(s.keep())))).toBe(true);
  expect(t.warrior.forms).toEqual(s.warrior.forms); expect(t.player.weapon).toBe(s.player.weapon);
}));
