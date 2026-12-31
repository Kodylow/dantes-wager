import { describe, it, expect } from 'vitest';
import { Bot } from '../src/bot/bot.ts';
import yard, { DRILLS, STEPS, trainingYard } from '../src/levels/yard.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT } from '../src/sim/types.ts';
import { LESSONS, Lessons, due } from '../src/teach/lessons.ts';
import { ACTIONS } from '../src/ui/input.ts';

describe('single exercises in the training yard', () => {
  it('keeps the complete course available and only asks for real keys and lessons', () => {
    expect(trainingYard('')).toBe(yard);
    expect(trainingYard('unknown')).toBe(yard);
    expect(yard.triggers.filter(t => t.did)).toHaveLength(STEPS.length);
    expect(new Set(DRILLS.map(s => s.id)).size).toBe(DRILLS.length);
    for (const s of DRILLS) {
      for (const m of s.say.matchAll(/\{(\w+)\}/g)) expect(ACTIONS, s.id).toContain(m[1]);
      for (const lesson of s.only) expect(LESSONS.some(l => l.id === lesson), lesson).toBe(true);
      const l = trainingYard(s.id);
      expect(l.enemies.every(e => e.group === s.foes)).toBe(true);
      expect(l.sieges).toHaveLength(1);
      expect(l.triggers.filter(t => t.did)).toHaveLength(1);
      expect(l.triggers.some(t => t.actions.some(a => a.do === 'next'))).toBe(false);
    }
  });
  for (const { id } of STEPS) it('can start and finish ' + id + ' from a fresh visit', () => {
    const s = new Sim(trainingYard(id), 1), bot = new Bot(s);
    for (let i = 0; i < 9000 && s.step1; i++) s.step(bot.think());
    expect(s.fired.has('did-' + id)).toBe(true);
    expect(s.objective).toBe('Drill complete');
    expect(s.sieges[0].on).toBe(false);
    expect(s.fight.live()).toHaveLength(0);
    expect(new Sim(trainingYard(id), 1).step1?.done).toBe(0);
  });
  it('gives no perfect dodge credit for rolling in empty space', () => {
    const s = new Sim(trainingYard('evade'), 1);
    const events = Array.from({ length: 50 }, (_, i) => s.step({ ...NO_INPUT, dodge: i === 6 }).map(e => e.t)).flat();
    expect(events).toContain('dodge');
    expect(s.step1?.done).toBe(0);
  });
  for (const id of ['evade', 'riposte', 'arrow']) it('can clear ' + id + ' by following the coach alone', () => {
    const s = new Sim(trainingYard(id), 1), lessons = new Lessons();
    let prompt = '';
    for (let i = 0; i < 3600 && s.step1; i++) {
      const key = prompt.match(/^\{(\w+)\}/)?.[1];
      const input = { ...NO_INPUT, parry: key === 'parry', attack: key === 'attack', dodge: key === 'dodge', mz: key === 'dodge' ? -1 : 0 };
      lessons.press(input);
      for (const e of s.step(input)) lessons.event(e, s);
      prompt = lessons.update(s, true, 1 / 60);
      if (prompt) expect(s.level.teaches?.[0].only).toContain(lessons.now?.id);
    }
    expect(s.fired.has('did-' + id)).toBe(true);
    expect(prompt).toBe('');
  });
  for (const id of ['evade', 'riposte', 'arrow', 'drive']) it('clears ' + id + ' using ordinary player inputs', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = new Sim(trainingYard(id), seed);
      for (let i = 0; i < 3600 && s.step1; i++) {
        const p = s.player, e = s.fight.live()[0], d = e && due(e), input = { ...NO_INPUT };
        if (id === 'arrow') input.parry = s.arrows.some(a => !a.returned && Math.hypot(a.p.x - p.p.x, a.p.z - p.p.z) < 2.5);
        if (id === 'evade' && d && d.left < 0.1) { input.dodge = true; input.mz = -1; }
        if (id === 'riposte') { input.parry = !!d && !d.red && d.left < 0.11; input.attack = p.edge > 0 && i % 2 === 0; }
        if (id === 'drive' && e) {
          const a = p.act;
          if (!a) {
            const len = Math.hypot(e.p.x - p.p.x, e.p.z - p.p.z);
            if (len > 2.5) { input.mx = (e.p.x - p.p.x) / len; input.mz = (e.p.z - p.p.z) / len; }
            else input.attack = i % 2 === 0;
          } else if (a.id === 'light3') input.heavy = a.t > 0.4 && i % 2 === 0;
          else if (a.id === 'light1' || a.id === 'light2') input.attack = a.t > 0.23 && i % 2 === 0;
        }
        s.step(input);
      }
      expect(s.fired.has('did-' + id), 'seed ' + seed).toBe(true);
      expect(s.step1).toBeNull();
    }
  });
});
