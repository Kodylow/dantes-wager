import { describe, expect, it } from 'vitest';
import limbo from '../../src/levels/limbo.ts';
import { APART, BALCONY, COMPANIES, DAIS, DOWN, H, HEAVEN, LAST, LEGS, SEAT, looks, LETTERS, pol, R, secret, SPURS, wallTop } from '../../src/levels/limbo/castle.ts';
import { CAPS, LAST_LINE, LIDS, orpheus, PERCH } from '../../src/levels/limbo/descent.ts';
import { SCENES } from '../../src/story/index.ts';
import { Sim } from '../../src/sim/sim.ts';
import { Bot, EXPERT, play } from '../../src/bot/bot.ts';
import { NO_INPUT, type Level } from '../../src/sim/types.ts';

const upTo = (id: string, extra: Level['triggers'] = []): Level['triggers'] => [...limbo.triggers.filter(t => t.id === id), ...extra];
describe('limbo', () => {
  it('is finished on 20 of 20 seeds without a death', () => { for (let s = 1; s <= 20; s++) { const r = play(new Sim(limbo, s), EXPERT, s); expect(r.ok && r.deaths === 0, JSON.stringify(r)).toBe(true); } }, 120_000);
  it('is finished wherever the sighs and the planets are in their rounds', () => {
    // Planets and beads each start anywhere. Those that work together (benches, voices, sinking heavens) keep their distance and shift as one, as they do in the game.
    for (let q = 0; q < 24; q++) {
      const l: Level = { ...limbo, winds: limbo.winds.map(w => ({ ...w, phase: q * 0.37 % 4.4 })), movers: limbo.movers.map((m, i) => ({ ...m, phase: (m.phase ?? 0) + q * 1.31 + (/^(rise|fall|sink|turns)/.test(m.id) ? 0 : i * q * 0.77) })) }, m = new Sim(l, 1), b = new Bot(m, EXPERT, 1);
      // Springing on the very tick a sigh dies drops you eleven metres to the court. Whoever falls there goes back to the first pipe, as a person would: once is allowed.
      const first = limbo.route.findIndex(p => p.mode === 'gust') - 2; let falls = 0;
      while (!m.done && m.time < 420 && b.stuck < 14) {
        if (m.cutscene) { m.endCutscene(); continue; }
        for (const e of m.step(b.think())) { if (e.t === 'land' && limbo.route[b.i]?.mode === 'gust' && b.i < first + 6 && m.player.p.y < H[5] + 1) { falls++; b.i = first; } }
        expect(m.player.state, `${q} at ${b.i}`).not.toBe('dead');
      }
      expect(m.done && falls <= 1, `${q} ${falls} falls, stopped at ${b.i}`).toBe(true);
    }
  }, 120_000);
  it('will not let you leave over the walls, or meet the poets, out of order', () => {
    const s = new Sim(limbo, 1); for (const c of COMPANIES) expect(s.hidden.has(`stone-${c}`)).toBe(true); expect(limbo.triggers.find(t => t.id === 'poets')!.after).toBe('sighs');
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
  it('needs the lines: no leap joins the points of the star', () => { const r = play(new Sim({ ...limbo, triggers: limbo.triggers.map(t => t.id.startsWith('point') ? { ...t, actions: [{ do: 'checkpoint' as const }] } : t) }, 1), EXPERT, 1, 400); expect(r.ok).toBe(false); expect(limbo.route[r.reached].p.y).toBe(H[4] + 10.2); }, 60_000);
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
  const inside = (route: Level['route'], less = ''): Level => ({ ...limbo, spawn: pol(LAST.a, 20, 0, H[7]), route, triggers: [...limbo.triggers.filter(t => t.id === 'mark' || COMPANIES.includes(t.id as 'heroes')).map(t => ({ ...t, after: undefined, actions: t.actions.filter(a => a.do !== 'cutscene' && a.do !== 'talk' && !(a.do === 'switch' && a.id === `stone-${less}`)) })), { id: 'top', zone: { c: pol(0, 27, 0, BALCONY.y + 1), h: { x: 3, y: 1.5, z: 3 } }, actions: [{ do: 'next', level: 'end' }] }] });
  const legs = (order: readonly string[]) => [...order, 'end'].flatMap(c => limbo.route.slice(...LEGS[c]));
  it('lets the four companies be met in any order', () => {
    const orders = (l: readonly string[]): string[][] => l.length < 2 ? [[...l]] : l.flatMap((x, i) => orders([...l.slice(0, i), ...l.slice(i + 1)]).map(o => [x, ...o]));
    for (const o of orders(COMPANIES)) { const q = play(new Sim(inside(legs(o)), 1), EXPERT, 1, 300); expect(q.ok, `${o} ${JSON.stringify(q)}`).toBe(true); }
  }, 60_000);
  it('will not let you up to the lookout until all four have been met', () => { for (const c of COMPANIES) expect(play(new Sim(inside(legs(COMPANIES), c), 1), EXPERT, 1, 300).ok, c).toBe(false); }, 60_000);
  it('has a second road: the turning heaven carries you from company to company', () => {
    const on = (c: keyof typeof DAIS): Level['route'] => [{ mode: 'ride', p: pol(DAIS[c], HEAVEN.r, 0, SEAT.y - 0.3), r: 0.5, on: 'heaven0' }, { mode: 'run', p: pol(DAIS[c], SEAT.r, 0, SEAT.y) }];
    let ok = 0; for (let q = 0; q < 12; q++) { const l = inside([...limbo.route.slice(...LEGS.family), ...on('heroes'), ...on('others'), ...on('makers'), ...limbo.route.slice(...LEGS.end)]); if (play(new Sim({ ...l, movers: l.movers.map(m => ({ ...m, phase: (m.phase ?? 0) + q * 2.3 })) }, 1), EXPERT, 1, 300).ok) ok++; } expect(ok).toBeGreaterThanOrEqual(9);
  }, 60_000);
  const alone = (route: Level['route'], to = route.at(-1)!.p, shift = 0): Level => ({ ...limbo, spawn: { ...route[0].p, y: route[0].p.y + 0.1 }, route, winds: limbo.winds.map(w => ({ ...w, phase: w.phase + shift })), triggers: [{ id: 'laid', actions: CAPS.map(id => ({ do: 'switch' as const, id, on: true })) }, { id: 'there', zone: { c: { ...to, y: to.y + 0.8 }, h: { x: 2.2, y: 1.2, z: 2.2 } }, actions: [{ do: 'next', level: 'end' }] }] });
  it('hides Orpheus at the top of the broken scale, and he can be reached', () => { let ok = 0; for (let q = 0; q < 12; q++) if (play(new Sim(alone(orpheus.route, undefined, q * 0.37), 1), EXPERT, 1, 100).ok) ok++; expect(ok).toBe(12); });
  it('gives anyone who falls on the way back a way out of that court', () => {
    const go = (mode: 'run' | 'climb', r: number, t: number, y: number) => ({ mode, p: pol(DOWN, r, t, y) });
    const out: Level['route'][] = [
      [go('run', 80.5, 4, H[4]), go('climb', PERCH.r, 0, PERCH.y), go('run', R[4] - 1.5, 0, wallTop(4))],
      [go('run', 101, 4, H[3]), go('climb', LIDS[1].r, 0, LIDS[1].to), go('run', R[3] - 1.5, 0, wallTop(3))],
      [go('run', 116, -2, H[2]), go('run', 119, -6, H[2]), go('climb', 123, -6, wallTop(2)), go('run', R[2] - 1.5, -6, wallTop(2))],
      [go('run', 140.4, 0.4, H[1]), go('climb', LAST_LINE[4].r, LAST_LINE[4].t, LAST_LINE[4].y), go('run', R[1] - 1.5, 0, wallTop(1))],
    ];
    out.forEach((o, i) => { const q = play(new Sim(alone(o), 1), EXPERT, 1, 60); expect(q.ok, `${i} ${JSON.stringify(q)}`).toBe(true); });
  });
  it('lets nobody run round the courts along the walls, or down the pipes before the lookout', () => {
    const s = new Sim(limbo, 1); for (const id of CAPS) expect(s.hidden.has(id), id).toBe(true);
    for (const l of looks.filter(q => q.style === 'spur' && Math.hypot(q.s.c.x, q.s.c.z) > 0)) expect(l.s.c.y + l.s.h.y).toBeGreaterThan(wallTop(l.ring) + 1.1);
  });
  it('catches a leap off any part of the last wall on the way down, and opens the stair from anywhere on the plain', () => {
    for (let a = 330; a <= 343; a += 1) {
      const l: Level = { ...limbo, spawn: pol(a, R[1] - 2, 0, wallTop(1)), route: [], triggers: [{ id: 'edge', actions: [] }, ...limbo.triggers.filter(t => t.id === 'fallen')] }, s = new Sim(l, 1), d = pol(a, 1);
      for (let i = 0; i < 400; i++) s.step({ ...NO_INPUT, mx: d.x, mz: d.z, sprint: true, jump: i > 8 && i < 14 });
      expect(s.player.state, `${a}`).not.toBe('dead'); expect(s.fired.has('fallen'), `${a}`).toBe(true);
    }
  });
  it('plays every scene it owns', () => { const used = new Set(limbo.triggers.flatMap(t => t.actions).flatMap(a => a.do === 'cutscene' || a.do === 'talk' ? [a.id] : [])); for (const id of Object.keys(SCENES).filter(i => i.startsWith('limbo.'))) expect(used.has(id), id).toBe(true); expect(used.size).toBe(16); expect(SCENES['limbo.lofty'].shots.at(-1)?.cue).toEqual([3, 3.99]); });
});
