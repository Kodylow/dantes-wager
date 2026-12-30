import { describe, expect, it } from 'vitest';
import lust from '../../src/levels/lust.ts';
import { ISLES, on, STREAMS, TEETH, gale } from '../../src/levels/lust/gale.ts';
import { ROUND, ruinAt } from '../../src/levels/lust/ruin.ts';
import { SECRET } from '../../src/levels/lust/rim.ts';
import { PILLAR, SUMMIT } from '../../src/levels/lust/plan.ts';
import { Air } from '../../src/sim/flight.ts';
import { Sim } from '../../src/sim/sim.ts';
import { EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import { NO_INPUT, type Level, type RoutePoint } from '../../src/sim/types.ts';

/** The level cut down to one stretch of route, finished on arrival. */
const stretch = (from: RoutePoint['p'], route: RoutePoint[], over: Partial<Level> = {}): Level => {
  const end = route[route.length - 1].p;
  return { ...lust, spawn: { ...from }, enemies: [], strikes: [], route, triggers: [{ id: 'end', zone: { c: { x: end.x, y: end.y + 1, z: end.z }, h: { x: 2.2, y: 1.5, z: 2.2 } }, actions: [{ do: 'next', level: 'end' }] }], ...over };
};
const gusts = lust.route.map((r, i) => ({ r, i })).filter(({ r }) => r.mode === 'gust');

describe('lust', () => {
  it.each([1, 5, 9, 13, 17])('is finished by the expert on 20 seeds, four from %i', { timeout: 60000 }, a => { for (let s = a; s < a + 4; s++) { const r = play(new Sim(lust, s), EXPERT, s); expect(r.ok, JSON.stringify(r)).toBe(true); } });
  let deaths = 0; it.each([1, 5, 9, 13, 17])('is finished by the novice on 20 seeds, four from %i', { timeout: 60000 }, a => { for (let s = a; s < a + 4; s++) { const r = play(new Sim(lust, s), NOVICE, s); expect(r.ok, JSON.stringify(r)).toBe(true); deaths += r.deaths; } });
  it('kills the novice at most 3 times on average', () => expect(deaths / 20).toBeLessThanOrEqual(3));
  it('has at least seven gust gaps', () => expect(gusts.length).toBeGreaterThanOrEqual(7));
  it.each(gusts)('gust gap to route point $i needs its wind', ({ r, i }) => {
    const from = lust.route[i - 1].p;
    expect(play(new Sim(stretch(from, [r]), 1), EXPERT, 1, 60).ok, 'with wind').toBe(true);
    expect(play(new Sim(stretch(from, [{ ...r, mode: 'run' }], { winds: [] }), 1), EXPERT, 1, 40).ok, 'without wind').toBe(false);
  });
  it('throws whoever misses the first gust up to the far bank', () => {
    const w = lust.solids.find(q => q.id === 'shelf')!, far = gusts[0].r; const r = play(new Sim(stretch({ x: w.c.x, y: w.c.y + w.h.y, z: w.c.z }, [{ ...far, mode: 'run' }]), 1), EXPERT, 1, 60); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBe(0);
  });
  it('lets a climber reach the secret and dive home', () => {
    const l = lust.leaps.find(q => Math.hypot(q.zone.c.x - SECRET.at.x, q.zone.c.z - SECRET.at.z) < 1)!, a = l.to, b = SECRET.at, dx = b.x - a.x, dz = b.z - a.z, n = Math.hypot(dx, dz), P = (d: number, y: number) => ({ x: a.x + dx / n * d, y, z: a.z + dz / n * d });
    const r = play(new Sim(stretch(a, [{ p: P(18, a.y), mode: 'gust' }, { p: b, mode: 'climb' }]), 1), EXPERT, 1, 60); expect(r.ok, JSON.stringify(r)).toBe(true);
    const home = play(new Sim(stretch(b, [{ p: a, mode: 'leap' }]), 1), EXPERT, 1, 30); expect(home.ok, JSON.stringify(home)).toBe(true);
  });
  it('has no wind anywhere on the summit', () => { const s = new Sim(lust); for (let i = 0; i < 600; i++) { s.time = i / 60; for (const x of [-7, -3, 0, 3]) for (const z of [-7, 0, 7]) { const w = s.windAt({ x: SUMMIT.x + x, y: SUMMIT.y + 1, z: SUMMIT.z + z }); expect(Math.hypot(w.x, w.y, w.z)).toBe(0); } } });
  it('lets a player rest at every checkpoint for a minute', () => {
    for (const t of lust.triggers) if (t.zone && t.actions.some(a => a.do === 'checkpoint')) for (const phase of [0, 1.1, 2.2, 3.3]) {
      const c = t.zone.c, s = new Sim({ ...lust, spawn: { x: c.x, y: c.y + 0.5, z: c.z }, enemies: [], triggers: [], strikes: [], winds: lust.winds.map(w => ({ ...w, phase: w.phase + phase })) }, 1); for (let i = 0; i < 3600; i++) s.step(NO_INPUT); expect(s.deaths, `${t.id} phase ${phase}`).toBe(0);
      const y = s.player.p.y; expect(Math.abs(y - c.y + 1), `${t.id} kept its height`).toBeLessThan(1.6);
    }
  });
  it('gives no way to the edge that does not pass Francesca', () => {
    const f = lust.triggers.find(t => t.id === 'francesca')!.zone!, top = lust.solids.find(q => q.id === 'summit')!, edge = lust.leaps[lust.leaps.length - 1].zone;
    expect(f.c.z - f.h.z).toBeLessThan(top.c.z - top.h.z); expect(f.c.z + f.h.z).toBeGreaterThan(top.c.z + top.h.z); expect(f.c.x - f.h.x).toBeGreaterThan(edge.c.x + edge.h.x);
  });
  it('starts every checkpoint on stone', () => {
    const s = new Sim(lust); for (const t of lust.triggers) if (t.zone && t.actions.some(a => a.do === 'checkpoint')) for (const x of [-0.9, 0, 0.9]) for (const z of [-0.9, 0, 0.9]) {
      const { c, h } = t.zone, g = s.world.ground(c.x + h.x * x, c.z + h.z * z, c.y + h.y, 0.3); expect(g && g.y > c.y - h.y - 0.6, t.id).toBeTruthy();
    }
  });
  it('keeps the way up the keep shut until the brute has fallen', () => {
    const at = lust.route.findIndex(r => r.mode === 'climb' && r.p.y === 12), up = [lust.route[at - 1], lust.route[at]], from = lust.route[at - 2].p, open = { solids: lust.solids.map(q => q.id === 'rungs4' ? { ...q, off: false } : q) };
    expect(play(new Sim(stretch(from, up), 1), EXPERT, 1, 40).ok, 'shut').toBe(false);
    expect(play(new Sim(stretch(from, up, open), 1), EXPERT, 1, 40).ok, 'open').toBe(true);
    const X = lust.route[at].p, south = { x: X.x + 0.5, y: 4, z: X.z + 5 }; expect(play(new Sim(stretch(south, [lust.route[at]]), 1), EXPERT, 1, 60).ok, 'shut from the south').toBe(false); expect(play(new Sim(stretch(south, [lust.route[at]], open), 1), EXPERT, 1, 60).ok, 'open from the south').toBe(true);
    expect(lust.triggers.find(t => t.cleared === 'brute')!.actions).toContainEqual({ do: 'switch', id: 'rungs4', on: true });
  });
  it('takes whoever lingers after the fall, and never drags back whoever has gone', () => {
    const gone = lust.leaps[lust.leaps.length - 1].to, begin = () => { const s = new Sim({ ...lust, spawn: { ...SUMMIT }, enemies: [], triggers: lust.triggers.filter(t => t.id !== 'francesca').map(t => t.id === 'book' ? { ...t, after: undefined } : t) }, 1); for (let i = 0; i < 60; i++) { s.step(NO_INPUT); if (s.cutscene) s.endCutscene(); } return s; };
    const s = begin(); expect(s.player.p.y).toBeCloseTo(SUMMIT.y); for (let i = 0; i < 60 * 30; i++) s.step(NO_INPUT); expect(Math.hypot(s.player.p.x - gone.x, s.player.p.z - gone.z)).toBeLessThan(1); expect(s.deaths).toBe(0);
    const q = begin(); let dives = 0; for (let i = 0; i < 60 * 40; i++) { const up = q.player.p.y > 40; for (const e of q.step(up ? { ...NO_INPUT, mx: -1, jump: i % 20 === 0 && q.player.p.x < SUMMIT.x - 6 } : NO_INPUT)) if (e.t === 'dive') dives++; } expect(dives).toBe(1);
  });
  it('gives shadow from Minos at every stele, and none between', () => {
    const lit = lust.hazards.filter(h => h.id.startsWith('gaze')), inside = (x: number, y: number, z: number) => lit.some(h => Math.abs(x - h.zone.c.x) < h.zone.h.x && Math.abs(y - h.zone.c.y) < h.zone.h.y && Math.abs(z - h.zone.c.z) < h.zone.h.z);
    const stelae = lust.solids.filter(s => s.id.startsWith('stele')); expect(stelae.length).toBe(5); for (const s of stelae) expect(inside(s.c.x, -36, -121.5)).toBe(false);
    for (let i = 1; i < stelae.length; i++) expect(inside((stelae[i].c.x + stelae[i - 1].c.x) / 2, -36, -121.5)).toBe(true);
  });
  it('lets a player stand behind every stele, and on the nape, for a minute', () => {
    for (const s of [...lust.solids.filter(q => q.id.startsWith('stele')).map(q => ({ x: q.c.x, y: -37, z: -121.4 })), ...lust.solids.filter(q => q.id === 'plate2').map(q => ({ x: q.c.x, y: q.c.y + q.h.y, z: q.c.z }))]) { const sim = new Sim({ ...lust, spawn: s, enemies: [], triggers: [] }, 1); for (let i = 0; i < 3600; i++) sim.step(NO_INPUT); expect(sim.player.hp).toBe(100); }
  });
  it('sends the tail back for whoever falls from it', () => {
    const tip = lust.solids.find(q => q.id === 'tail-tip')!, sim = new Sim({ ...lust, spawn: { x: tip.c.x, y: tip.c.y + tip.h.y, z: tip.c.z }, enemies: [], triggers: lust.triggers.filter(t => t.id === 'tail-wakes') }, 1);
    for (let i = 0; i < 60 * 5; i++) sim.step(NO_INPUT); expect(sim.player.p.z).toBeGreaterThan(-140); for (let i = 0; i < 60 * 3; i++) sim.step({ ...NO_INPUT, mz: -1 }); for (let i = 0; i < 60 * 30 && !sim.deaths; i++) sim.step(NO_INPUT); expect(sim.deaths).toBe(1);
    for (let i = 0; i < 180; i++) sim.step(NO_INPUT); expect(sim.isOn('tail-ride') || Math.abs(sim.movers[0].c.z - tip.c.z) < 1).toBe(true);
  });
  it('has no short way from the tail to his shoulders', () => {
    const past = (id?: string) => !!id && /^(plate|behind|band|pauldron)/.test(id), from = lust.solids.filter(q => /^(capital|tail2\d|tail3\d|tail-tip)$/.test(q.id));
    for (const q of from) for (let a = 0; a < 360; a += 15) { const r = a * Math.PI / 180, sim = new Sim({ ...lust, spawn: { x: q.c.x, y: q.c.y + q.h.y, z: q.c.z }, enemies: [], hazards: [], triggers: [] }, 1); for (let i = 0; i < 200 && !sim.deaths; i++) { sim.step({ ...NO_INPUT, mx: Math.sin(r), mz: Math.cos(r), sprint: true, jump: i % 40 === 39 }); expect(past(sim.player.on?.id), `${q.id} ${a}`).toBe(false); } }
  });
  it('does not let a runner through under his eye', () => {
    let clean = 0; const n = 28; for (let k = 0; k < n; k++) { const sim = new Sim({ ...lust, spawn: { x: -21.5, y: -37, z: -121.4 }, enemies: [], triggers: [] }, 1); for (let i = 0; i < k * 12; i++) sim.step(NO_INPUT); for (let i = 0; i < 480 && sim.player.p.x < 17; i++) sim.step({ ...NO_INPUT, mx: 1, sprint: true }); if (sim.player.p.x >= 17 && !sim.deaths && sim.player.hp > 90) clean++; } expect(clean / n).toBeLessThan(0.2);
  });
  it('lets a player on the gallery drop on the watch below', () => {
    const e = lust.enemies.find(q => q.id === 'watch1')!, g = lust.solids.find(q => q.id === 'gallery')!;
    const s = new Sim({ ...lust, spawn: { x: e.p.x, y: g.c.y + g.h.y, z: g.c.z + g.h.z - 0.5 }, enemies: [e], hazards: [], triggers: [] }, 1); let hit = 0;
    for (let i = 0; i < 60 * 20 && !hit; i++) for (const q of s.step({ ...NO_INPUT, attack: !!s.takedown() })) if (q.t === 'takedown') hit++;
    for (let i = 0; i < 90; i++) s.step(NO_INPUT); expect(hit).toBe(1); expect(s.enemies[0].state).toBe('dead'); expect(s.player.p.y).toBeCloseTo(e.p.y, 1); expect(s.deaths).toBe(0);
  });
  it('flings the judged down the outside of the coils, and leaves the inside safe', () => {
    for (const [out, struck] of [[8.3, true], [6.4, false]] as const) for (const [deg, j] of [[140, 0], [322, 1]]) {
      const a = deg * Math.PI / 180, i = Math.round((deg - 50) / 22.5), t = lust.solids.find(q => q.id === `tail${i}`)!, s = new Sim({ ...lust, spawn: { x: PILLAR.x + Math.sin(a) * out, y: t.c.y + t.h.y, z: PILLAR.z + Math.cos(a) * out }, enemies: [], hazards: [], triggers: [] }, 1);
      let hurt = 0; for (let k = 0; k < 600; k++) hurt += s.step(NO_INPUT).filter(e => e.t === 'hurt' || e.t === 'death').length; expect(hurt > 0, `shaft ${j}, ${out} m out`).toBe(struck);
    }
  });
  it('catches whoever steps off the inner side of her tower, once nothing keeps her', () => {
    const h = ISLES.helen, a = h.deg * Math.PI / 180;
    for (const side of [-3.2, 0, 3.2]) {
      const s = new Sim({ ...lust, spawn: on(h, 6, side, 9.05), enemies: [], hazards: [], triggers: [], streams: lust.streams!.map(q => ({ ...q, off: false })) }, 1); let rode = '';
      for (let i = 0; i < 60 * 5; i++) { const fly = s.player.state === 'fly'; if (fly) rode += s.player.stream; s.step({ ...NO_INPUT, mx: fly ? 0 : -Math.sin(a), mz: fly ? 0 : -Math.cos(a) }); }
      expect(s.deaths, `${side}`).toBe(0); expect(rode).toContain('gale');
    }
  });
  it('carries whoever steps on the ruin round the storm, with the riders landing on it, and comes back for whoever stays', () => {
    const s = new Sim({ ...lust, spawn: { ...ROUND[0] }, streams: [] }, 1), riders = lust.enemies.filter(e => e.group.startsWith('riders')); let lap = 0, off = 0; const came = new Set<string>();
    for (let i = 0; i < 60 * 70; i++) {
      s.player.hp = 100; s.step(NO_INPUT); const m = s.moverOf('ruin')!, P = s.player;
      for (const e of s.enemies) if (riders.some(q => q.id === e.id) && e.state !== 'dormant' && !came.has(e.id)) { came.add(e.id); expect(Math.hypot(e.p.x - m.c.x, e.p.z - m.c.z), e.id).toBeLessThan(5); e.hp = 0; e.state = 'dead'; e.t = 0; }
      if (P.on?.id !== 'ruin') off++; if (i > 600 && Math.hypot(m.c.x - ROUND[0].x, m.c.z - ROUND[0].z) < 1) { lap = i; break; }
    }
    expect(came.size).toBe(riders.length); expect(s.deaths).toBe(0); expect(off).toBeLessThan(60); expect(lap).toBeGreaterThan(0); expect(ruinAt(0)).toEqual(ROUND[0]);
  });
  it('leaves nobody stranded on a tooth of rock', () => {
    for (const [deg, r, top] of TEETH.filter(q => q[2] < 30)) { const s = new Sim({ ...lust, spawn: gale(deg, r, top), enemies: [], hazards: [], triggers: [] }, 1); for (let i = 0; i < 150; i++) s.step(NO_INPUT); expect(s.player.on?.id ?? '', `${deg}`).not.toMatch(/^tooth/); }
  });
  // The storm from inside.
  const near = (p: RoutePoint['p']) => ({ ...p, y: p.y - 0.9 }), thread = STREAMS.find(q => q.id === 'thread')!.path, three = ['dido', 'cleopatra', 'helen'] as const;
  it('opens the way up only when all three have been freed, in any order', () => {
    for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
      const s = new Sim({ ...lust, spawn: on(ISLES.dido, 3), triggers: lust.triggers.filter(t => /^(free|keepers)/.test(t.id)), hazards: [] }, 1);
      for (const [n, k] of order.entries()) { for (const e of s.enemies) if ((e.spawn.group === 'gate' ? 'helen' : e.spawn.group) === three[k]) { e.hp = 0; e.state = 'dead'; } for (let i = 0; i < 150; i++) { s.player.hp = 100; s.step(NO_INPUT); } expect(s.isOn('ascent'), `${order} after ${n + 1}`).toBe(n === 2); expect(s.isOn('heart')).toBe(n === 2); }
    }
  });
  it('takes whoever jumps at the inner edge of a stone, and carries them on', () => {
    for (const id of three) { const s = new Sim({ ...lust, spawn: on(ISLES[id], 1), enemies: [], triggers: [], hazards: [] }, 1), a = ISLES[id].deg * Math.PI / 180; for (let i = 0; i < 40; i++) s.step(NO_INPUT); for (let i = 0; i < 60; i++) s.step({ ...NO_INPUT, mx: -Math.sin(a), mz: -Math.cos(a), jump: i < 4 }); expect(s.player.state, id).toBe('fly'); expect(s.player.stream).toBe('gale'); }
  });
  it('lets a flier who only leans go round the ring without a wound', () => {
    const s = new Sim({ ...lust, spawn: on(ISLES.dido, 1), enemies: [], triggers: [], hazards: [], route: [82, 50, 20, 350, 310, 262, 230, 195, 160, 125].map(d => ({ p: near(gale(d)), mode: 'fly' as const, r: 3.4 })) }, 1), r = play(s, EXPERT, 1, 40); expect(r.reached, JSON.stringify(r)).toBeGreaterThanOrEqual(9); expect(r.deaths).toBe(0); expect(s.player.hp).toBe(100);
  });
  it('hides Achilles up a thinner wind, and brings the finder home', () => {
    const A = ISLES.achilles, r = play(new Sim(stretch(on(ISLES.dido, 2), [...thread.slice(0, -1).map(p => ({ p: near(p), mode: 'fly' as const, r: 1.8 })), { p: on(A, 3), mode: 'run' as const }]), 1), EXPERT, 1, 60); expect(r.ok, JSON.stringify(r)).toBe(true);
    const home = play(new Sim(stretch(on(A, 2), [...STREAMS.find(q => q.id === 'home')!.path.slice(1, 5).map(p => ({ p: near(p), mode: 'fly' as const })), { p: on(ISLES.helen, 3), mode: 'run' as const }]), 1), EXPERT, 1, 60); expect(home.ok, JSON.stringify(home)).toBe(true);
    // Nobody is swept onto it by keeping still in the ring.
    const s = new Sim({ ...lust, spawn: on(ISLES.dido, 1), enemies: [], triggers: [], hazards: [] }, 1), seen = new Set<string>(); for (let i = 0; i < 60 * 8; i++) { s.step({ ...NO_INPUT, mx: i < 60 ? -1 : 0, jump: i > 40 && i < 44 }); if (s.player.stream) seen.add(s.player.stream); } expect(seen.has('thread')).toBe(false); expect(seen.has('gale')).toBe(true);
  });
  it('keeps the winds clear of everything but the teeth', () => {
    for (const st of STREAMS) if (st.id !== 'mouth') { const a = new Air(st); for (let q = 0; q < a.length - 3; q += 1) { const c = a.point(q); for (const o of lust.solids) if (!o.id.startsWith('tooth') && !o.id.startsWith('shield')) { const dx = c.x - o.c.x, dz = c.z - o.c.z, C = Math.cos(o.yaw), S = Math.sin(o.yaw), d = Math.hypot(Math.max(Math.abs(dx * C - dz * S) - o.h.x, 0), Math.max(Math.abs(c.y - o.c.y) - o.h.y, 0), Math.max(Math.abs(dx * S + dz * C) - o.h.z, 0)); expect(d, `${st.id} at ${q}, ${o.id}`).toBeGreaterThan(a.radius); } } }
  });
});
