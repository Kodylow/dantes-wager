import { SINS } from '../src/sim/arsenal/sins.ts';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { World } from '../src/sim/world.ts';
import { DT, hdist, rng, v } from '../src/sim/math.ts';
import { heroMove, HERO, type HeroMove } from '../src/sim/combat/moves.ts';
import type { Solid, V3 } from '../src/sim/types.ts';
import { Arsenal, ARMS, C, FLAKE, FOES, G, GIVES, Grace, GUISES, POWERS, S, Sent, SENT, WEAPONS, type Cast, type CastMove, type Keeper, type PowerId, type Target } from '../src/sim/arsenal/index.ts';

const slab = (id: string, x: number, y: number, z: number, hx: number, hy: number, hz: number): Solid => ({ id, c: v(x, y, z), h: v(hx, hy, hz), yaw: 0 });
/** A bare floor and bodies that only record what reaches them. */
function field(bodies: { id: string; p: V3; r?: number }[] = [], extra: Solid[] = []) {
  const world = new World([slab('floor', 0, -1, 0, 40, 1, 40), ...extra]);
  const ts: (Target & { hp: number })[] = [{ id: 'hero', hero: true, p: v(), r: 0.35, h: 1.8, hp: 100 }, ...bodies.map(b => ({ id: b.id, hero: false, p: b.p, r: b.r ?? 0.4, h: 1.8, hp: 100 }))];
  const hits: { id: string; cast: Cast; by: string; dir: V3; beat: boolean }[] = []; let parry = false;
  const holds = new Map<string, { p: V3; aim: V3 }>();
  const k: Keeper = { world, rand: rng(7), targets: () => ts, struck: (id, cast, by, dir, beat) => { hits.push({ id, cast, by, dir, beat }); return !parry; }, ail: (id, d) => { ts.find(t => t.id === id)!.hp -= d; }, holds: by => holds.get(by) ?? null, nature: () => 1 };
  const a = new Arsenal(k), run = (secs: number, each?: () => void) => { for (let i = 0; i < Math.round(secs / DT); i++) { a.step(); each?.(); } };
  return { a, world, ts, hits, holds, run, body: (id: string) => ts.find(t => t.id === id)!, parry: (on: boolean) => { parry = on; } };
}
const bolt: Cast = { element: 'fire', shape: { kind: 'bolt', speed: 12, r: 0.3, life: 2 }, dmg: 10, poise: 5, react: 'flinch', push: 0, charge: 0.3 };

describe('content', () => {
  const poem = JSON.parse(readFileSync('content/poem/longfellow.json', 'utf8')) as Record<string, string[]>;
  const all = [...Object.values(POWERS), ...Object.values(WEAPONS), ...Object.values(FOES), ...Object.values(GUISES), ...Object.values(SINS)].map(x => ({ id: x.id as string, source: x.source })); all.push({ id: 'sent', source: SENT.source });
  it.each(all)('$id quotes its line exactly and says what is ours', ({ source }) => { const [c, l] = source.ref.split('.').map(Number); expect(source.line).toBe(poem[c][l - 1]); expect(source.ours.length).toBeGreaterThan(20); });
  it('never gives Dante cold or dark', () => { for (const p of Object.values(POWERS)) for (const e of [p.element, ...p.casts.map(c => c.element)]) expect(['ice', 'dark']).not.toContain(e); });
  const ids = new Set([...Object.keys(HERO), ...Object.keys(ARMS)]);
  it('every weapon move leads to a move that exists, and can be left before it ends', () => {
    for (const w of Object.values(WEAPONS)) for (const m of Object.values(w.moves)) expect(ids).toContain(m);
    for (const [id, m0] of Object.entries(ARMS)) { const m = m0 as unknown as HeroMove; for (const n of Object.values(m.then ?? {})) expect(ids, id).toContain(n); const h = m.hits.at(-1)!; for (const t of [m.light, m.heavy]) { expect(t, id).toBeGreaterThanOrEqual(h.to); expect(t, id).toBeLessThan(m.dur); } /* A guard may cut in once the blow is out, as with the blade. */ expect(m.guard, id).toBeGreaterThan(h.from); }
  });
  it('no other weapon kills faster than the blade: each is better at one thing only', () => {
    const rate = (chain: { hits: readonly { dmg: number }[]; light: number }[]) => chain.reduce((s, m) => s + m.hits.reduce((a, h) => a + h.dmg, 0), 0) / chain.reduce((s, m) => s + m.light, 0);
    const blade = rate([heroMove('light1'), heroMove('light2'), heroMove('light3'), heroMove('light4')]);
    expect(rate([ARMS.ring1, ARMS.ring2, ARMS.ring3])).toBeLessThan(blade * 0.6); expect(rate([ARMS.pierce1, ARMS.pierce2])).toBeLessThan(blade * 1.02);
  });
  it('every foe warns for at least half a second, commits before it strikes, and is open after', () => {
    for (const f of [...Object.values(FOES), ...Object.values(GUISES).map(g => ({ id: g.id, moves: { cast: g.move } as Record<string, CastMove> }))]) for (const [id, m] of Object.entries(f.moves)) {
      const first = Math.min(...m.hits.map(h => h.from), ...(m.casts ?? []).map(c => c.at)), last = Math.max(...m.hits.map(h => h.to), ...(m.casts ?? []).map(c => c.at));
      if (id !== 'therefore') expect(first, `${f.id} ${id}`).toBeGreaterThanOrEqual(0.5); expect(m.track, `${f.id} ${id}`).toBeLessThanOrEqual(last); expect(m.dur - m.open, `${f.id} ${id}`).toBeGreaterThan(0.45);
    }
  });
});

describe('casts', () => {
  it('a bolt hits once and is stopped by stone', () => {
    const f = field([{ id: 'a', p: v(0, 0, -6) }]); f.a.foe(bolt, 'x', 'hero', v(), 0, v()); f.run(1); expect(f.hits.map(h => h.id)).toEqual(['a']); expect(f.a.live).toHaveLength(0);
    const g = field([{ id: 'a', p: v(0, 0, -6) }], [slab('w', 0, 1, -3, 2, 1, 0.3)]); g.a.foe(bolt, 'x', 'hero', v(), 0, v()); g.run(1); expect(g.hits).toHaveLength(0);
  });
  it('a ring reaches bodies in order of distance, once each, and not behind stone', () => {
    const f = field([{ id: 'far', p: v(6, 0, 0) }, { id: 'near', p: v(-2, 0, 0) }, { id: 'hid', p: v(0, 0, 5) }, { id: 'out', p: v(0, 0, -9) }], [slab('w', 0, 1, 3, 2, 1.5, 0.3)]);
    f.a.release('lucia', v(), 0); f.run(1); expect(f.hits.map(h => h.id)).toEqual(['near', 'far']);
  });
  it('the wind turns a brand back at the one who threw it', () => {
    const f = field([{ id: 'a', p: v(0, 0, -9) }]); f.a.foe(bolt, 'brand', 'a', v(0, 0, -9), Math.PI, v()); f.run(0.15); f.a.release('hand', v(), 0); f.run(1.4);
    expect(f.hits.some(h => h.id === 'hero')).toBe(false); expect(f.hits.some(h => h.id === 'a' && h.cast.element === 'fire')).toBe(true);
  });
  it('the wind carries a fire it has crossed to whoever stands behind it', () => {
    const f = field([{ id: 'dry', p: v(4, 0, -7) }, { id: 'lit', p: v(0, 0, -7) }], []); f.a.foe(FLAKE, 'f', 'z', v(0, 0, -3), 0, v()); f.run(0.1); f.a.release('hand', v(), 0); f.run(1);
    expect(f.a.of('lit').has('burning')).toBe(true); expect(f.a.of('dry').has('burning')).toBe(false); expect(f.a.live).toHaveLength(0);
  });
  it('small fires join when left, and a joined one can no longer be trodden out', () => {
    const f = field(); f.a.foe(FLAKE, 'f', 'z', v(5, 0, 0), 0, v()); f.a.foe(FLAKE, 'f', 'z', v(6.5, 0, 0), 0, v()); f.run(1); expect(f.a.live).toHaveLength(2);
    f.run(0.5); expect(f.a.live).toHaveLength(1); expect(f.a.live[0].r).toBeGreaterThan(FLAKE.douse!); expect(f.a.casts.stamp(v(5.7, 0, 0), 0.5)).toBe(0);
    const g = field(); g.a.foe(FLAKE, 'f', 'z', v(5, 0, 0), 0, v()); expect(g.a.casts.stamp(v(5, 0, 0), 0.5)).toBe(1); expect(g.a.live).toHaveLength(0);
  });
  it('a bulwark rises, stops a bolt, throws whoever stands on it, breaks under blows and leaves no solid behind', () => {
    const f = field([{ id: 'a', p: v(0, 0, -2.2) }, { id: 'b', p: v(0, 0, -9) }]); f.a.release('bulwark', v(), 0); f.run(0.4); expect(f.hits.map(h => h.id)).toEqual(['a']);
    f.body('a').p = v(9, 0, 9); f.hits.length = 0; f.a.foe(bolt, 'x', 'b', v(0, 0, -9), Math.PI, v()); f.run(1.2); expect(f.hits).toHaveLength(0);
    const id = f.a.live[0].solid!; expect(f.world.ray(v(0, 1, 0), v(0, 1, -5))).toBeLessThan(1); f.a.casts.batter(id, 60); expect(f.a.live).toHaveLength(1); f.a.casts.batter(id, 60); expect(f.a.live).toHaveLength(0); expect(f.world.ray(v(0, 1, 0), v(0, 1, -5))).toBe(1);
    f.a.release('bulwark', v(), 0); f.run(9.2); expect(f.a.live).toHaveLength(0); expect(f.world.solid(id)).toBeUndefined();
  });
  it('a beam follows slowly enough to outrun, and ends when its holder falls', () => {
    const beam = FOES.cherub.moves.shadow.casts![0].cast, held = field([{ id: 'c', p: v(0, 0, -8) }]); held.holds.set('c', { p: v(0, 0, -8), aim: held.body('hero').p }); held.a.foe(beam, 's', 'c', v(0, 0, -8), Math.PI, v()); held.run(1); expect(held.hits.length).toBeGreaterThan(2);
    held.a.dead('c'); expect(held.a.live).toHaveLength(0);
    const run = field([{ id: 'c', p: v(0, 0, -8) }]); const h = run.body('hero'); run.holds.set('c', { p: v(0, 0, -8), aim: h.p }); h.p.x = 1.2; run.a.foe(beam, 's', 'c', v(0, 0, -8), Math.PI, v()); run.run(1.4, () => { h.p.x += 7.6 * DT; }); expect(run.hits.length).toBeLessThanOrEqual(1);
  });
  it('light undoes the dark', () => { const f = field([{ id: 'c', p: v(0, 0, -5) }]); f.a.foe({ ...bolt, element: 'dark' }, 'x', 'c', v(0, 0, -5), Math.PI, v()); f.a.release('lucia', v(), 0); f.run(1); expect(f.hits.some(h => h.id === 'hero')).toBe(false); });
  it('rain falls where it was seen to be coming, after its warning', () => {
    const f = field(), c = FOES.ember.moves.flakes.casts![0].cast, o = (f.a.foe(c, 'flakes', 'z', v(0, 0, -8), 0, v()), f.a.live[0]), spots = o.spots!.map(p => ({ ...p })); const seen: V3[] = [];
    f.run(0.9, () => { for (const e of f.a.drain()) if (e.t === 'spot') seen.push(e.p); }); expect(seen).toHaveLength(0); f.run(3, () => { for (const e of f.a.drain()) if (e.t === 'spot') seen.push(e.p); }); expect(seen).toEqual(spots); for (const p of spots) expect(hdist(p, v())).toBeLessThanOrEqual(4.3);
  });
  it('a dodged or parried cast leaves nothing clinging', () => { const f = field([{ id: 'a', p: v(0, 0, -4) }]); f.parry(true); f.a.foe({ ...bolt, charge: 1 }, 'x', 'hero', v(), 0, v()); f.run(1); expect(f.a.of('a').has('burning')).toBe(false); });
  it('never holds more than it can draw, and replays exactly', () => {
    const go = () => { const f = field([{ id: 'a', p: v(0, 0, -4) }]); for (let i = 0; i < 40; i++) { f.a.foe({ ...FLAKE, joins: undefined }, 'f', 'a', v(i % 8 * 3, 0, Math.floor(i / 8) * 3), 0, v()); f.a.foe(FOES.ember.moves.flakes.casts![0].cast, 'r', 'a', v(), 0, v(i, 0, 0)); f.run(0.1); } expect(f.a.live.length).toBeLessThanOrEqual(24); return JSON.stringify([f.a.live, f.hits]); };
    expect(go()).toBe(go());
  });
  it('a front moving at any speed skips no one', () => { for (let d = 0.6; d < 9.5; d += 0.13) { const f = field([{ id: 'a', p: v(0, 0, -d) }]); f.a.release('hand', v(), 0); f.run(0.7); expect(f.hits, `at ${d}`).toHaveLength(1); } });
  it('bounds of C are sane', () => { expect(C.shrink).toBeLessThan(1); });
});

describe('guises', () => {
  it.each(Object.values(GUISES))('$id: its cast reaches Dante where it says it will, and can be left behind', g => {
    const c = g.move.casts![0].cast, near = field([{ id: 'u', p: v(0, 0, -2.5) }]); near.a.foe(c, g.id, 'u', c.shape.kind === 'field' ? v() : v(0, 0, -2.5), Math.PI, v()); near.run(3); expect(near.hits.some(h => h.id === 'hero')).toBe(true);
    const away = field([{ id: 'u', p: v(0, 0, -2.5) }]); away.a.foe(c, g.id, 'u', c.shape.kind === 'field' ? v() : v(0, 0, -2.5), Math.PI, v()); const h = away.body('hero'); away.run(3, () => { h.p.x += (h.p.x < 9 ? 7.6 : 0) * DT; h.p.z += (h.p.x < 9 ? 3 : 0) * DT; });
    if (c.shape.kind !== 'ring' && c.shape.kind !== 'field') expect(away.hits.filter(q => q.id === 'hero')).toHaveLength(0);
  });
  it('two touches of frost freeze him, unless he holds the fire', () => { const { a } = field(); const k = GUISES.frozen.move.casts![0].cast.charge; a.cling('hero', 'ice', k); a.release('fire', v(), 0); a.cling('hero', 'ice', k); expect(a.held('hero')).toBe(false); a.cling('hero', 'ice', k); expect(a.held('hero')).toBe(true); });
});

describe('states', () => {
  it('cold gathers to ice, a strong blow shatters it, and it holds less each time', () => {
    const f = field([{ id: 'a', p: v(5, 0, 0) }]), a = f.a; a.cling('a', 'ice', 0.6); expect(a.slow('a')).toBeLessThan(1); expect(a.held('a')).toBe(false); a.cling('a', 'ice', 0.6); expect(a.held('a')).toBe(true); expect(a.slow('a')).toBe(0);
    expect(a.shatter('a')).toEqual(S.shatter); expect(a.shatter('a')).toBeNull(); a.cling('a', 'ice', 1); const first = a.of('a').left.frozen!; expect(first).toBeCloseTo(S.hold.frozen * S.tire);
  });
  it('contraries undo each other', () => {
    const { a } = field(); a.cling('hero', 'fire', 1); expect(a.of('hero').has('burning')).toBe(true); a.cling('hero', 'wind', 0.1); expect(a.of('hero').has('burning')).toBe(false);
    a.cling('x', 'water', 1); a.cling('x', 'fire', 1); expect(a.of('x').has('burning')).toBe(false); a.cling('y', 'water', 1); a.cling('y', 'ice', 0.5); expect(a.held('y')).toBe(true);
    a.cling('hero', 'ice', 0.8); a.release('fire', v(), 0); expect(a.slow('hero')).toBe(1); expect(a.of('hero').amount('burning')).toBe(0); expect(a.edge?.element).toBe('fire');
  });
  it('burning takes health and stops', () => { const f = field([{ id: 'a', p: v(5, 0, 0) }]); f.a.cling('a', 'fire', 1); f.run(6); expect(f.body('a').hp).toBeCloseTo(100 - S.burn.foe * S.hold.burning, 0); });
  it('the spear opens a wound, then closes it', () => { const { a } = field(); expect(a.of('a').wound()).toBe(false); expect(a.of('a').wound()).toBe(true); expect(a.of('a').has('wound')).toBe(false); });
  it('the fire burns out', () => { const f = field(); f.a.release('fire', v(), 0); f.run(POWERS.fire.imbue!.secs + 0.1); expect(f.a.edge).toBeNull(); });
});

describe('grace', () => {
  it('is refused in wrath and under dread, and spends nothing then', () => { const g = new Grace(); g.have = 100; expect(g.ask(POWERS.lucia, 'wrath')).toBe('wrath'); expect(g.ask(POWERS.lucia, 'righteous', true)).toBe('dread'); expect(g.have).toBe(100); expect(g.ask(POWERS.lucia, 'righteous')).toBe('given'); expect(g.have).toBe(100 - POWERS.lucia.cost); });
  it('sparing one foe is worth any one power but no two', () => { for (const id of ['lucia', 'bulwark', 'hand'] as PowerId[]) expect(POWERS[id].cost).toBeLessThanOrEqual(G.spare); expect(G.spare).toBeLessThan(50); });
  it('a logician answers only what is repeated', () => { expect(Arsenal.answers(FOES.cherub, 'light1', 'light1')).toBe(true); expect(Arsenal.answers(FOES.cherub, 'light2', 'light1')).toBe(false); expect(Arsenal.answers(FOES.ember, 'light1', 'light1')).toBe(false); });
});

describe('the one sent', () => {
  it('is heard before it is seen, stops to lift the rod, and sees Dante bow only if he is still', () => {
    const s = new Sent({ id: 's', path: [v(0, 0, -20), v(0, 0, 0), v(10, 0, 0)], rod: { at: 20, secs: 3 } }); expect(s.begin()).toBe('clangour'); expect(s.flees(v(0, 0, -19))).toBe(false); const cues: string[] = [];
    for (let i = 0; i < 60 * 60 && s.phase !== 'gone'; i++) cues.push(...s.tick(i < 600)); expect(cues).toEqual(['seen', 'bow', 'rod', 'open', 'gone']); expect(s.p.x).toBeCloseTo(10);
    const t = new Sent({ id: 't', path: [v(), v(5, 0, 0)] }); t.begin(); const c2: string[] = []; for (let i = 0; i < 3600; i++) c2.push(...t.tick(true)); expect(c2).toEqual(['seen', 'gone']);
  });
});

describe('taking up what is there', () => {
  const lamp = { id: 'well', p: v(0, 0, -4), r: 0.5, mass: 2, back: 3 };
  const place = (element: 'fire' | 'water' | 'ice' | 'earth' | 'wind' | 'light', bodies: { id: string; p: V3 }[] = []) => { const f = field(bodies); return { ...f, a: new Arsenal((f.a as unknown as { k: Keeper }).k, [{ ...lamp, element }]) }; };
  it('finds nothing where there is nothing: he makes none of it', () => { const f = field(); expect(f.a.reach(v(), 0)).toBeNull(); expect(f.a.take(v(), 0)).toBeNull(); });
  it('empties a source, which fills again in time', () => {
    const { a } = place('fire'); expect(a.take(v(), 0)?.element).toBe('fire'); expect(a.take(v(), 0)).toMatchObject({ mass: 1, heat: 1 }); expect(a.take(v(), 0)).toBeNull();
    for (let i = 0; i < 3.1 / DT; i++) a.step(); expect(a.take(v(), 0)).not.toBeNull();
  });
  it('does not reach behind him, or through a wall', () => { const { a, world } = place('water'); expect(a.reach(v(), Math.PI)).toBeNull(); world.add(slab('w', 0, 1, -2, 3, 2, 0.2)); expect(a.reach(v(), 0)).toBeNull(); });
  it('catches what is flying at him before anything that lies still, and sends it home', () => {
    const { a, hits } = place('water', [{ id: 'foe', p: v(0, 0, -9) }]); a.foe(bolt, 'brand', 'foe', v(0, 0, -6), Math.PI, v()); for (let i = 0; i < 12; i++) a.step();
    const r = a.reach(v(), 0)!; expect(r).toMatchObject({ element: 'fire', flying: true }); const h = a.take(v(), 0)!; expect(a.live.length).toBe(0); a.give(h, 'throw', 'hero', v(), 0, v(0, 0, -9)); for (let i = 0; i < 60; i++) a.step();
    expect(hits.some(x => x.id === 'foe' && x.by === 'hero')).toBe(true); expect(hits.some(x => x.id === 'hero')).toBe(false);
  });
  it('takes a fire off the ground, and the ground is that much cooler', () => { const f = field(); f.a.foe(FLAKE, 'fire', 'foe', v(0, 0, -3), 0, v()); expect(f.a.take(v(), 0)?.element).toBe('fire'); expect(f.a.live.length).toBe(0); });
  it('water set down puts out a fire', () => { const f = field(); f.a.foe({ ...FLAKE, joins: undefined }, 'fire', 'foe', v(0, 0, -1.6), 0, v()); f.a.give({ element: 'water', mass: 2, heat: 0 }, 'set', 'hero', v(), 0); f.run(0.1); expect(f.a.live.map(o => o.cast.element)).toEqual(['water']); });
  it('stone set down stands as a wall; more stone, a wider one', () => { const f = field(), one = f.a.give({ element: 'earth', mass: 1, heat: 0 }, 'set', 'hero', v(), 0), w = one.r; f.run(0.4); expect(f.world.ray(v(0, 1, 0), v(0, 1, -5))).toBeLessThan(1); f.a.reset(); expect(f.a.give({ element: 'earth', mass: 3, heat: 0 }, 'set', 'hero', v(), 0).r).toBeGreaterThan(w); });
  it('every element can be thrown, swept and set down, and more of it is never weaker', () => { for (const [e, g] of Object.entries(GIVES)) for (const [how, f] of Object.entries(g)) { const a = f(1), b = f(3); expect(a.element, `${e}/${how}`).toBe(e); expect(b.dmg + b.poise + b.charge).toBeGreaterThanOrEqual(a.dmg + a.poise + a.charge); } });
});
