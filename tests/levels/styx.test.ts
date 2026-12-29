import { describe, expect, it } from 'vitest';
import styx, { MID, PLACE, SEA } from '../../src/levels/styx.ts';
import scenes from '../../src/story/styx.ts';
import { at } from '../../src/levels/kit.ts';
import { Bot, EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import type { Level, RouteMode, RoutePoint } from '../../src/sim/types.ts';

const go = (mode: RouteMode, x: number, y: number, z: number): RoutePoint => ({ mode, p: at(x, y, z) });

describe('styx', () => {
  it('is finished on 20 of 20 seeds, by a good player and a poor one', () => {
    for (let s = 1; s <= 20; s++) for (const p of [EXPERT, NOVICE]) { const r = play(new Sim(styx, s), p, s); expect(r.ok, JSON.stringify(r)).toBe(true); }
  }, 60000);

  it('plays every scene on the road, in the order of the poem', () => {
    const s = new Sim(styx, 1), b = new Bot(s), seen: string[] = [];
    while (!s.done && s.time < 900) { if (s.cutscene) { seen.push(s.cutscene); s.endCutscene(); } else s.step(b.think()); }
    expect(seen).toEqual(scenes.map(x => x.id).filter(x => x !== 'styx.kings'));
  });

  it('lets a climber reach the drowned king and get back', () => {
    const { x, y, z } = PLACE.throne, back = at(27, 0.8, -87);
    const secret: Level = { ...styx, spawn: at(24, 0.8, -88), yaw: Math.PI / 2, enemies: [], triggers: [styx.triggers.find(t => t.id === 'king')!, { id: 'x', after: 'styx.kings', zone: { c: back, h: at(3, 2, 3) }, actions: [{ do: 'next', level: 'end' }] }],
      route: [go('run', 17, 1.6, -88), go('run', 11, 2.4, -89), go('climb', 3, 12, -88), go('run', -4.5, 13, -90), go('climb', -5, y, z + 2), go('leap', back.x, back.y, back.z)] };
    expect(Math.abs(x + 5)).toBeLessThan(1);
    const r = play(new Sim(secret, 1), EXPERT, 1, 120); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBe(0);
  });

  it('carries the player and those who board her, and stops where Argenti rises and at the far shore', () => {
    const s = new Sim(styx, 1), b = new Bot(s), hull = s.movers, moved = () => Math.round(-236 - hull[0].c.z), stops = new Map<string, number>(); let woken = 0;
    while (!s.done && s.time < 900 && !s.fired.has('quay')) {
      if (s.cutscene) { stops.set(s.cutscene, moved()); s.endCutscene(); continue; } s.step(b.think());
      for (const m of hull) expect(m.c.z - m.prev.z).toBeCloseTo(hull[0].c.z - hull[0].prev.z, 9);
      for (const e of s.enemies) if (['e', 'e2'].includes(e.spawn.group) && !['dormant', 'dead'].includes(e.state)) { woken++; expect(Math.abs(e.p.z - hull[0].c.z), e.id).toBeLessThan(11); expect(Math.abs(e.p.x - 12)).toBeLessThan(6); }
    }
    expect(stops.get('styx.argenti')).toBe(MID); expect(moved()).toBe(SEA); expect(woken).toBeGreaterThan(60); expect(s.deaths).toBe(0);
  });

  it('drowns whoever stands still in the hull', () => {
    const s = new Sim(styx, 1); s.player.p = at(30, -5.2, -112); s.player.state = 'ground'; for (let i = 0; i < 60 * 8 && !s.deaths; i++) { if (s.cutscene) s.endCutscene(); s.step({ mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false }); }
    expect(s.deaths).toBe(1); expect(s.cause).toBe('mire');
  });

  it('never runs out of enemies after the Furies, and lets them go when Dante shuts his eyes', () => {
    const s = new Sim(styx, 1), b = new Bot(s); while (!s.fired.has('flood') && s.time < 900) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); if (s.fired.has('siege1') && !s.fired.has('flee')) expect(s.world.present('bars:way')).toBe(true); }
    expect(s.world.present('bars:way')).toBe(false);
    const horde = s.enemies.filter(e => e.spawn.group === 'w4'); for (let i = 0; i < 60 * 40; i++) { for (const e of horde) if (e.state !== 'dormant') { e.hp = 0; e.state = 'dead'; } s.player.hp = 100; s.step({ mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false }); }
    expect(s.sieges.find(x => x.id === 'unending')!.on).toBe(true); expect(s.sieges.find(x => x.id === 'unending')!.wave).toBeGreaterThan(8);
    while (!s.done && s.time < 1200) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); }
    expect(s.done).toBe(true); expect(horde.every(e => e.state === 'dormant' || e.state === 'dead')).toBe(true);
  });

  it('cannot be ended by fighting: the gate opens only after Dante shuts his eyes', () => {
    const s = new Sim(styx, 1); for (const e of s.enemies) e.state = 'dead';
    s.player.p = at(-84, 3, PLACE.gate.z); s.player.state = 'ground'; for (let i = 0; i < 30; i++) { if (s.cutscene) s.endCutscene(); s.step({ mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: i % 10 < 3, sense: false }); }
    expect(s.prompt()?.id).not.toBe('exit'); expect(s.done).toBe(false);
  });
});
