import { describe, expect, it } from 'vitest';
import { fwd, hdist } from '../src/sim/math.ts';
import { executionOf } from '../src/sim/combat/executions.ts';
import { Bot, EXPERT, NOVICE, type Profile } from '../src/bot/bot.ts';
import { LEVELS } from '../src/levels/index.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type SimEvent } from '../src/sim/types.ts';
import { T } from '../src/sim/tuning.ts';

/** The bar Kody set: wading in. These hold the pace of it, not the look. */
const wade = (who: Profile, seed: number, secs: number) => {
  const s = new Sim(LEVELS.slaughter, seed), b = new Bot(s, who, seed), log: (SimEvent & { at: number })[] = []; let awake = 0;
  while (s.time < secs && !s.done && !s.enemies.every(e => e.state === 'dead')) { while (s.cutscene) s.endCutscene(); for (const e of s.step(b.think())) log.push({ ...e, at: s.time }); awake = Math.max(awake, s.enemies.filter(e => e.state !== 'dead' && e.state !== 'dormant').length); }
  return { s, log, awake, kills: log.filter(e => e.t === 'kill') };
};
const beside = (n = 1) => {
  const s = new Sim(LEVELS.slaughter, 3); while (s.cutscene) s.endCutscene(); for (let i = 0; i < 40; i++) s.step(NO_INPUT); s.player.p = { x: 0, y: 0, z: 4 }; s.player.yaw = 0;
  s.enemies.forEach((e, i) => { if (i < n) { e.state = 'chase'; e.p = { x: (i - (n - 1) / 2) * 1.2, y: 0, z: 2.6 - i * 0.2 }; e.yaw = Math.PI; } else e.state = 'dormant'; }); s.fight.token = 99; return s;
};
const ticks = (s: Sim, n: number, inp: Partial<typeof NO_INPUT> = {}) => { const out: SimEvent[] = []; for (let i = 0; i < n; i++) out.push(...s.step({ ...NO_INPUT, ...inp })); return out; };

describe('wading in', () => {
  it('kills about one a second, and the first within three', () => {
    for (const seed of [1, 2, 3]) { const { kills, awake, s } = wade(EXPERT, seed, 40), rate = kills.length / s.time * 60; expect(kills[0].at).toBeLessThan(3); expect(rate).toBeGreaterThan(45); expect(awake).toBeGreaterThanOrEqual(9); }
  });
  it('lets someone new to it do the same', () => { const { kills, s } = wade(NOVICE, 1, 30); expect(kills.length / s.time * 60).toBeGreaterThan(35); });
  it('does not kill them all the same way', () => { const { kills, log } = wade(EXPERT, 1, 45); /* each finisher is a death of its own */ const ways = new Set([...kills.flatMap(k => k.t === 'kill' && k.move !== 'finish' ? [k.move] : []), ...log.flatMap(e => e.t === 'finish' ? [e.id] : [])]); expect(ways.size, [...ways].join()).toBeGreaterThanOrEqual(12); expect(kills.filter(k => k.t === 'kill' && k.lost?.length).length / kills.length).toBeGreaterThan(0.4); expect(log.some(e => e.t === 'finish' && e.also)).toBe(true); });
  it('takes no more than three light blows, and one strong one', () => {
    const light = beside(); let n = 0; for (let i = 0; i < 150 && light.enemies[0].state !== 'dead'; i++) for (const e of light.step({ ...NO_INPUT, attack: i % 4 === 0 })) if (e.t === 'swing') n++; expect(light.enemies[0].state).toBe('dead'); expect(n).toBeLessThanOrEqual(3);
    const strong = beside(); ticks(strong, 2, { heavy: true }); ticks(strong, 60); expect(strong.enemies[0].state).toBe('dead');
  });
  it('lets a parry or a dodge take back a blow begun from an old press, until the blade is live', () => {
    for (const b of ['dodge', 'parry'] as const) { const s = beside(1); s.enemies[0].p = { x: 0, y: 0, z: 2.4 }; s.enemies[0].common = false; s.enemies[0].hp = 194; s.enemies[0].guard = 99; s.enemies[0].state = 'recover'; s.enemies[0].t = 9; ticks(s, 1, { attack: true }); ticks(s, 6); ticks(s, 2, { attack: true }); let n = 0; while (!(s.player.act?.id === 'light2') && n++ < 60) ticks(s, 1); expect(s.player.act?.late).toBe(true); ticks(s, 3); ticks(s, 2, { [b]: true }); expect(s.player.state).toBe(b); }
  });
  it('is not stopped by a light blow from one of the many', () => { const s = beside(2); ticks(s, 1, { attack: true }); const hp = s.player.hp; s.hurt(8, s.enemies[1].p, 'blow', s.enemies[1].id, { react: 'flinch', way: 'left', push: 1, stop: 4 }); expect(s.player.hp).toBeLessThan(hp); expect(s.player.state).toBe('attack'); });
  it('holds a man as a shield, and throws him through his friends', () => {
    const s = beside(1), e = s.enemies[0]; e.p = { x: 0, y: 0, z: 2.6 }; ticks(s, 20, { hand: true, look: 0 }); expect(s.player.hand?.element).toBe('foe'); expect(e.state).toBe('held'); expect(s.grasp.shield(10)).toBe(true); expect(s.player.hp).toBe(T.hp);
    const o = s.enemies[1]; o.state = 'chase'; o.p = { x: 0, y: 0, z: -1 }; const log = ticks(s, 90, { look: 0 }); expect(e.state).toBe('dead'); expect(log.some(x => x.t === 'slam' && x.on === 'foe' && x.target === o.id)).toBe(true); expect(o.state).toBe('dead');
  });
  it('builds a streak, and loses it by standing still', () => { const { s, log } = wade(EXPERT, 2, 14); expect(log.some(e => e.t === 'streak' && e.tier >= 2)).toBe(true); s.enemies.forEach(e => { if (e.state !== 'dead') e.state = 'dormant'; }); s.level = { ...s.level, horde: undefined }; /* nobody is left, and nobody comes */ for (let i = 0; i < 600 && (s.player.state === 'finish' || s.player.state === 'ask' || s.arsenal.live.length); i++) s.step(NO_INPUT); /* a finisher holds it, and a prayer on its way still strikes */ const out = ticks(s, Math.ceil(T.streak.hold * 60) + 60); expect(s.player.streak.n).toBe(0); expect(out.some(e => e.t === 'streak' && e.n === 0)).toBe(true); });
  it('whoever is thrown out over the wall comes in again', () => {
    const s = new Sim(LEVELS.slaughter); for (let i = 0; i < 60; i++) s.step(NO_INPUT); const e = s.enemies.find(o => o.common && o.state === 'chase' || o.state === 'circle')!; e.p = { x: -18.9, y: 0, z: -5.5 }; e.act = null; for (let i = 0; i < 60 * 5; i++) { s.player.hp = 100; s.step(NO_INPUT); } expect(Math.abs(e.p.x)).toBeLessThan(14.6);
    });
  it('ends the last of a fight with a long finisher, leaves him where it took him, and lets him break off once the man is dead', () => {
    let whole = 0, was = ''; for (const early of [false, true]) {
      const s = beside(1), e = s.enemies[0]; e.common = false; e.hp = T.enemy.umbra.hp; e.p = { x: 0, y: 0, z: 1.4 }; s.fight.shatter(e); ticks(s, 2, { attack: true }); expect(executionOf(s.player.fin!.id)).not.toBeNull(); const L = executionOf(s.player.fin!.id)!, id = s.player.fin!.id, to = s.player.fin!.to, f = fwd(s.player.yaw);
      let n = 0; while (s.player.state === 'finish' && n++ < 600) ticks(s, 1, { dodge: early && n % 2 === 0 }); expect(e.state).toBe('dead'); expect(e.lost).toEqual(L.beats.find(b => b.at === L.kill)!.lost ?? []); if (early) { expect(executionOf(was as never)).toBe(L); expect(n).toBeLessThan(whole); } else { whole = n; was = id; } if (!early) expect(hdist(s.player.p, { x: to.x - f.z * L.end[0] - f.x * L.end[1], y: 0, z: to.z + f.x * L.end[0] - f.z * L.end[1] })).toBeLessThan(0.2);
    }
  });
});
