import { describe, expect, it } from 'vitest';
import limbo from '../../src/levels/limbo.ts';
import { APART, H, looks, LETTERS, pol, R, secret, SPURS, wallTop } from '../../src/levels/limbo/castle.ts';
import { SCENES } from '../../src/story/index.ts';
import { Sim } from '../../src/sim/sim.ts';
import { Bot, EXPERT, play } from '../../src/bot/bot.ts';
import { NO_INPUT, type Level } from '../../src/sim/types.ts';

const upTo = (id: string, extra: Level['triggers'] = []): Level['triggers'] => [...limbo.triggers.filter(t => t.id === id), ...extra];
describe('limbo', () => {
  it('is finished on 20 of 20 seeds without a death', () => { for (let s = 1; s <= 20; s++) { const r = play(new Sim(limbo, s), EXPERT, s); expect(r.ok && r.deaths === 0, JSON.stringify(r)).toBe(true); } }, 120_000);
  it('is finished wherever the sighs and the planets are in their rounds', () => {
    for (let q = 0; q < 24; q++) {
      const l: Level = { ...limbo, winds: limbo.winds.map(w => ({ ...w, phase: q * 0.37 % 4.4 })), movers: limbo.movers.map((m, i) => ({ ...m, phase: (m.phase ?? 0) + q * 1.31 + i * q * 0.77 })) }, m = new Sim(l, 1), b = new Bot(m, EXPERT, 1);
      // Springing on the very tick a sigh dies drops you eleven metres to the court. Whoever falls there goes back to the first pipe, as a person would: once is allowed.
      const first = limbo.route.findIndex(p => p.mode === 'gust') - 2; let falls = 0;
      while (!m.done && m.time < 420 && b.stuck < 14) {
        if (m.cutscene) { m.endCutscene(); continue; }
        for (const e of m.step(b.think())) { if (e.t === 'land' && limbo.route[b.i]?.mode === 'gust' && m.player.p.y < H[5] + 1) { falls++; b.i = first; } }
        expect(m.player.state, `${q} at ${b.i}`).not.toBe('dead');
      }
      expect(m.done && falls <= 1, `${q} ${falls} falls, stopped at ${b.i}`).toBe(true);
    }
  }, 120_000);
  it('will not let you leave over the walls, or meet the poets, out of order', () => {
    const s = new Sim(limbo, 1); expect(s.hidden.has('balcony')).toBe(true); expect(limbo.triggers.find(t => t.id === 'poets')!.after).toBe('sighs');
    for (const id of ['sighs', 'poets']) expect(limbo.triggers.find(t => t.id === id)!.zone!.h.x).toBeGreaterThanOrEqual(230);
    expect(looks.filter(l => l.style === 'dead' || l.style === 'spur').some(l => l.s.climb)).toBe(false);
  });
  it('lets anyone who comes down in the wrong part of a court walk round to its obstacle', () => {
    const start = [0, 14, 70, 145, 212, 293], r = [0, 142, 122, 100, 79, 53];
    for (const [i, back] of SPURS.filter((_, j) => j % 3 === 1)) {
      const from = back > start[i] ? back - 360 : back, route: Level['route'] = []; for (let a = from + 3; a < start[i] - 2; a += 4) route.push({ p: pol(a, r[i], 0, H[i]), mode: 'run', r: 2.5 }); route.push({ p: pol(start[i], r[i], 0, H[i]), mode: 'run' });
      const l: Level = { ...limbo, spawn: route[0].p, route, triggers: [{ id: 'there', zone: { c: route.at(-1)!.p, h: { x: 3, y: 3, z: 3 } }, actions: [{ do: 'next', level: 'end' }] }] }, q = play(new Sim(l, 1), EXPERT, 1, 300);
      expect(q.ok, `court ${i} ${JSON.stringify(q)}`).toBe(true);
    }
  }, 60_000);
  it('has no enemies and no anger', () => { expect(limbo.enemies).toHaveLength(0); expect(limbo.ire).toBe(false); });
  it('needs the wind: the organ cannot be crossed in still air', () => { const r = play(new Sim({ ...limbo, winds: [] }, 1), EXPERT, 1, 400); expect(r.ok).toBe(false); }, 60_000);
  it('needs the lines: no leap joins the points of the star', () => { const r = play(new Sim({ ...limbo, triggers: limbo.triggers.map(t => t.id.startsWith('point') ? { ...t, actions: [{ do: 'checkpoint' as const }] } : t) }, 1), EXPERT, 1, 400); expect(r.ok).toBe(false); expect(limbo.route[r.reached].p.y).toBe(H[4] + 10); }, 60_000);
  it('has a secret that can be climbed to', () => {
    const l: Level = { ...limbo, spawn: secret.route[0].p, route: secret.route, triggers: upTo('none', [{ id: 'top', zone: { c: pol(APART.a, APART.r + 1, 0, APART.y + 1), h: { x: 3, y: 1.5, z: 3 } }, actions: [{ do: 'next', level: 'end' }] }]) };
    for (let s = 1; s <= 5; s++) { const r = play(new Sim(l, s), EXPERT, s, 200); expect(r.ok, JSON.stringify(r)).toBe(true); }
  });
  it('cannot be left early: the stair stays shut until the summit has been seen', () => {
    const s = new Sim({ ...limbo, spawn: { x: -24, y: -3.9, z: 186 }, triggers: limbo.triggers.filter(t => ['leave', 'exit', 'fallen'].includes(t.id)) });
    for (let i = 0; i < 120; i++) s.step({ ...NO_INPUT, interact: i % 10 < 2 }); expect(s.cutscene).toBeNull(); expect(s.done).toBe(false);
  });
  it('is seven walls, each higher than the last, spelling its first word', () => {
    expect(R.slice(1)).toHaveLength(7); for (let i = 1; i <= 7; i++) { expect(H[i]).toBeGreaterThan(H[i - 1]); expect(looks.filter(l => l.style === 'wall' && l.ring === i).length).toBeGreaterThanOrEqual(24); expect(wallTop(i)).toBeGreaterThan(H[i]); }
    expect(LETTERS.map(l => l[0]).join('').toUpperCase()).toBe('LITTERA');
  });
  it('plays every scene it owns', () => { const used = new Set(limbo.triggers.flatMap(t => t.actions).flatMap(a => a.do === 'cutscene' ? [a.id] : [])); for (const id of Object.keys(SCENES).filter(i => i.startsWith('limbo.'))) expect(used.has(id), id).toBe(true); expect(used.size).toBe(6); expect(SCENES['limbo.summit'].shots).toHaveLength(9); });
});
