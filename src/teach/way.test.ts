import { describe, expect, it } from 'vitest';
import { Bot } from '../bot/bot.ts';
import { LEVELS, ORDER } from '../levels/index.ts';
import { DT } from '../sim/math.ts';
import { Sim } from '../sim/sim.ts';
import { NO_INPUT, type SimEvent } from '../sim/types.ts';
import { toneOf } from '../ui/chart.ts';
import { ACTIONS } from '../ui/input.ts';
import { T } from '../sim/tuning.ts';
import { Coach, COACH, SKILLS } from './coach.ts';
import { LOST, Way } from './way.ts';

/** Plays a level to a point of its way, with the map looking on. */
function played(id: string, to: number) {
  const s = new Sim(LEVELS[id]!, 1), bot = new Bot(s, undefined, 1), way = new Way(s.level); let off = 0, n = 0;
  while (bot.i < to && !s.done && s.time < 1200) { if (s.cutscene) { s.endCutscene(); continue; } s.step(bot.think()); way.update(s, DT); n++; if (Math.abs(way.i - bot.i) > 4) off++; } return { s, bot, way, off: off / n };
}
const idle = (s: Sim, way: Way, secs: number, coach = new Coach()) => { const said: string[] = []; for (let k = 0; k < secs / DT; k++) { if (s.cutscene) s.endCutscene(); for (const e of s.step(NO_INPUT)) coach.event(e, s); way.update(s, DT); const t = coach.update(s, way, true, DT); if (t) said.push(t); } return said; };

describe('the way', () => {
  // `node tools/way/check.ts all` does this for every level to its end.
  it.each([['wood', 99], ['gate', 60], ['limbo', 70]] as const)('is known in %s, as well as the bot knows it', (id, to) => { const { off } = played(id, to); expect(off).toBeLessThan(0.05); });
  it('does not send him to a place where he has already done what there was to do', () => {
    const { s, way } = played('wood', 61); for (const id of ['break-stair', 'break-king']) expect(s.fired.has(id)).toBe(true); expect(way.star(s.player.p)!.p.x).toBeGreaterThan(92); // the third tree, and neither of the others
  });
  it('is found again from a save', () => {
    const { s, way } = played('wood', 75), kept = JSON.parse(JSON.stringify(s.keep())), again = new Sim(LEVELS.wood!, 2); expect(again.resume(kept)).toBe(true); const w = new Way(again.level); for (let k = 0; k < 12; k++) { again.step(NO_INPUT); w.update(again, DT); }
    expect(w.i).toBeGreaterThan(way.i - 12); expect(w.i).toBeLessThanOrEqual(way.i + 2);
  });
  it('is marked from where he stands, step by step', () => { const { s, way } = played('gate', 5), a = way.ahead(s.player.p); expect(a.length).toBeGreaterThan(4); for (let i = 1; i < a.length; i++) expect(Math.hypot(a[i]!.x - a[i - 1]!.x, a[i]!.y - a[i - 1]!.y, a[i]!.z - a[i - 1]!.z)).toBeLessThan(3.5); });
});
describe('what he is told', () => {
  it('is how to get on, once he has stood about for long enough, and not every moment after', () => { const { s, way } = played('wood', LEVELS.wood!.route.findIndex(w => w.mode === 'climb')), said = idle(s, way, LOST.hint + 15).filter(t => !SKILLS.some(k => k.say === t)); expect(said).toHaveLength(1); expect(said[0]).toContain('The way is up'); });
  it('names only keys that there are', () => { const tips = ORDER.flatMap(id => { const s = new Sim(LEVELS[id]!, 1), w = new Way(s.level); return s.level.route.map((r, i) => { w.i = i; s.player.p = { x: r.p.x + 5, y: r.p.y, z: r.p.z }; return w.tip(s); }); }); for (const t of [...tips, ...SKILLS.map(k => k.say)]) { expect(t.length).toBeGreaterThan(10); for (const [, a] of t.matchAll(/\{(\w+)\}/g)) expect(ACTIONS as readonly string[]).toContain(a); } });
  it('is nothing when he wants no hints, or something else is being said', () => { const { s, way } = played('wood', 10), c = new Coach(); c.on = false; expect(idle(s, way, 40, c)).toEqual([]); for (let k = 0; k < 600; k++) { way.update(s, DT); expect(new Coach().update(s, way, false, DT)).toBe(''); } });
  it('is nothing about the way before a guardian who is not yet beaten', () => { const s = new Sim(LEVELS['arena-asterion']!, 1), way = new Way(s.level), c = new Coach(), bot = new Bot(s, undefined, 1); let faced = 0; for (let k = 0; k < 120 / DT; k++) { if (s.cutscene) s.endCutscene(); s.player.hp = T.hp; for (const e of s.step(bot.think())) c.event(e, s); way.update(s, DT); if (!s.guardians.active) continue; faced++; expect(c.update(s, way, true, DT)).toBe(''); } expect(faced * DT).toBeGreaterThan(35); });
  it('is never what he has shown that he can do', () => {
    let kept = 0; const c = new Coach([], () => { kept++; }), s = new Sim(LEVELS.wood!, 1), tell = (e: Partial<SimEvent> & { t: string }) => c.event({ p: s.player.p, ...e } as SimEvent, s); c.mapped(); tell({ t: 'dash' }); c.mapped(); expect([...c.known]).toEqual(['map', 'dash']); expect(kept).toBe(2);
  });
  it('is said twice at the most', () => { const { s, way } = played('wood', 10), said = idle(s, way, 400); for (const k of SKILLS) expect(said.filter(t => t === k.say).length).toBeLessThanOrEqual(COACH.times); });
});
describe('the map', () => {
  it('tells floor, ledge, wall, drop and what is overhead', () => { expect(toneOf(0, -5, 0)).toBe('floor'); expect(toneOf(2, -5, 0)).toBe('ledge'); expect(toneOf(9, -5, 0)).toBe('wall'); expect(toneOf(-8, -12, 0)).toBe('deep'); expect(toneOf(-60, -70, 0)).toBe(null); expect(toneOf(8, 7, 0)).toBe('over'); });
  it('sees a bridge as floor from on it and as a bridge from beneath', () => { expect(toneOf(10, 9, 10)).toBe('floor'); expect(toneOf(10, 9, 0)).toBe('over'); });
});

it('guides someone below the final deck to the moving ladder only once it drops', () => {
  const s = new Sim(LEVELS.gate!), guide = new Way(s.level);
  guide.i = s.level.route.findIndex(w => w.until === 'midriver');
  const id = s.level.route[guide.i].ladder!;
  expect(id).toBeTruthy();
  s.player.p.y = -50;
  expect(guide.tip(s)).not.toContain('ladder');
  s.hidden.delete(id);
  expect(guide.tip(s)).toContain('ladder');
  s.player.p.y = -39;
  expect(guide.tip(s)).not.toContain('ladder');
});
