import { expect, it } from 'vitest';
import { LEVELS } from '../src/levels/index.ts';
import { Sim, type Enemy } from '../src/sim/sim.ts';
import { T } from '../src/sim/tuning.ts';
import { Way } from '../src/teach/way.ts';
import { airOptions, FieldNotes, range, readField } from '../src/ui/field.ts';
import { parsePrefs } from '../src/ui/prefs.ts';
import { prioritize } from '../src/ui/cues.ts';

it('reports distance and meaningful changes of floor in both directions', () => {
  const a = { x: 0, y: 0, z: 0 }, b = { x: 3, y: 4, z: 0 };
  expect(range(a, b)).toBe('5 m · ↑ 4 m');
  expect(range(b, a)).toBe('5 m · ↓ 4 m');
  expect(range(a, { ...b, y: 0.1 })).toBe('3 m');
});

it('only names air actions that remain, using the current binding', () => {
  const s = new Sim(LEVELS['arena-charon'], 1), p = s.player;
  p.state = 'air'; p.t = 0.4; p.air.ready = p.air.leap = true;
  const keys = () => airOptions(s, a => a === 'jump' ? 'R' : 'B');
  expect(keys()).toBe('R  Leap   ·   B  Dash');
  p.air.leap = false;
  expect(keys()).toBe('B  Dash');
  p.air.ready = false;
  expect(keys()).toBe('');
  p.air.leap = true; p.vel.y = -T.soar.lost - 1;
  expect(keys()).toBe('');
  p.state = 'ground';
  expect(keys()).toBe('');
});

it('prioritizes strike time over spawn order and limits common attackers to one', () => {
  const make = (t: number, common = false, state = 'windup') => ({ state, t, common, seen: 1 }) as Enemy;
  const enemies = [make(0.7), make(0.1, true), make(0.8, true), make(0.25)];
  const out: Enemy[] = [];
  prioritize([...Array.from({ length: 9 }, () => make(1, false, 'idle')), ...enemies], out);
  expect(out.slice(0, 3)).toEqual([enemies[1], enemies[3], enemies[0]]);
  expect(out).toHaveLength(6);
  expect(out).not.toContain(enemies[2]);
});

it('preserves cue options and ignores unknown settings', () => {
  expect(parsePrefs('{"warnings":"always","airKeys":true}')).toMatchObject({ warnings: 'always', airKeys: true });
  expect(parsePrefs('{"warnings":"quiet"}').warnings).toBe('quiet');
  expect(parsePrefs('{"warnings":"never","airKeys":"no"}')).toEqual(parsePrefs(null));
});

it('keeps visit stats across checkpoints, clearing stale recovery advice', () => {
  const s = new Sim(LEVELS.wood, 1), way = new Way(s.level), notes = new FieldNotes(), p = s.player.p;
  notes.read({ t: 'parry', p }, s);
  notes.read({ t: 'evade', p }, s);
  s.cause = 'blow';
  notes.read({ t: 'death', p }, s);
  expect(notes.recovery(s, way)).toContain('{dodge}');
  notes.read({ t: 'checkpoint', p }, s);
  expect(notes.recovery(s, way)).toBe('');
  expect(notes.parries).toBe(1);
  expect(notes.dodges).toBe(1);
  expect(readField(s, way, notes, a => a, false).path).toBe('');
  expect(readField(s, way, notes, a => a, true).path).toContain(' m');
});
