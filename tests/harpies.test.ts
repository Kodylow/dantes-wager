import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import violence from '../src/levels/violence.ts';
import { NESTS } from '../src/levels/violence/brink.ts';
import { Bot, NOVICE } from '../src/bot/bot.ts';
import { BREED, BREED_MOVES } from '../src/sim/breeds/moves.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type EnemySpawn, type Input, type SimEvent, type Solid, type V3 } from '../src/sim/types.ts';

/** A bare floor over an abyss, and a stone out in it where one has her nest. */
const slab = (id: string, x: number, top: number, z: number, w: number, d: number): Solid => ({ id, c: { x, y: top - 2, z }, h: { x: w / 2, y: 2, z: d / 2 }, yaw: 0 }), NEST: V3 = { x: 0, y: 103, z: -26 };
const brink = (n: number, nests: V3[] | undefined = [NEST], z = 0, extra: EnemySpawn[] = []) => { const enemies: EnemySpawn[] = [...Array.from({ length: n }, (_, i): EnemySpawn => ({ id: `h${i}`, kind: 'umbra', breed: 'harpy', p: { x: 0, y: 100, z: 4 }, yaw: 0, group: 'g', dormant: true, nests })), ...extra];
  const s = new Sim({ ...lust, spawn: { x: 0, y: 100, z }, solids: [slab('floor', 0, 100, 0, 30, 20), slab('nest', NEST.x, NEST.y, NEST.z, 8, 8)], movers: [], winds: [], streams: [], guardians: [], enemies, strikes: [], triggers: [], hazards: [], springs: [], water: [], killY: 60 }, 3); s.summon('g'); return s; };
const run = (s: Sim, secs: number, act: (s: Sim, i: number) => Partial<Input> = () => ({}), each?: (s: Sim, ev: SimEvent[]) => void) => { const log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) { const ev = s.step({ ...NO_INPUT, look: 0, ...act(s, i) }); log.push(...ev); each?.(s, ev); } return log; };
const had = (log: SimEvent[], as: string) => log.some(e => e.t === 'wing' && e.as === as), load = (s: Sim) => s.breeds.talons.load, whole = (s: Sim) => { if (!load(s)) s.player.hp = 100; };
/** Until one has him. */
const taken = (s: Sim) => { for (let i = 0; i < 60 * 40 && !load(s); i++) { s.player.hp = 100; s.step({ ...NO_INPUT, look: 0 }); } expect(load(s)).toBeTruthy(); return load(s)!; };

describe('the Harpies', () => {
  it('rake him with a blow a blade can stop, and come for him with one it cannot', () => {
    const log = run(brink(3), 30, () => ({}), whole); expect(log.some(e => e.t === 'windup' && e.move === 'rake' && e.tell === 'white')).toBe(true); expect(log.some(e => e.t === 'windup' && e.move === 'snatch' && e.tell === 'red')).toBe(true); expect(had(log, 'seized')).toBe(true);
  });
  it('miss whoever dodges', () => {
    const at = (s: Sim) => { const e = s.enemies.find(q => q.act?.id === 'snatch'); return e ? BREED_MOVES.harpy.snatch!.hits[0]!.from - e.act!.t : 9; };
    const log = run(brink(3), 40, s => ({ mx: s.player.p.x > 0 ? -1 : 1, dodge: at(s) < 0.1 && at(s) > -0.02 }), whole); expect(log.filter(e => e.t === 'windup' && e.move === 'snatch').length).toBeGreaterThan(1); expect(had(log, 'seized')).toBe(false); expect(log.some(e => e.t === 'slam' && e.on === 'floor')).toBe(true); // her claws close on the stone, and she is down
  });
  it('carry him over the edge to where they nest, and let him fall there alive', () => {
    const s = brink(1); taken(s); let out = 0; const log = run(s, 10, () => ({}), q => { if (load(q) && q.player.p.z < -12) out++; }); expect(out).toBeGreaterThan(30); expect(had(log, 'dropped')).toBe(true); expect(s.deaths).toBe(0); expect(s.player.p.y).toBeCloseTo(NEST.y, 0); expect(Math.abs(s.player.p.z - NEST.z)).toBeLessThan(4);
  });
  it('have no hold on him after three cuts, and he comes down where he was taken if he does nothing more', () => {
    const s = brink(1); taken(s); const log = run(s, 12, (q, i) => ({ attack: !!load(q) && !load(q)!.broken && i % 20 < 3 })); expect(log.filter(e => e.t === 'wing' && e.as === 'cut').length).toBe(BREED.harpy.cuts); expect(had(log, 'broken')).toBe(true); expect(s.deaths).toBe(0); expect(log.some(e => e.t === 'kill')).toBe(true); expect(s.player.p.y).toBeCloseTo(100, 0);
  });
  it('can be cut late, far out, and still brought back', () => { const s = brink(1); taken(s); run(s, 2.9); expect(s.player.p.z).toBeLessThan(-14); run(s, 12, (q, i) => ({ attack: !!load(q) && !load(q)!.broken && i % 20 < 3 })); expect(s.deaths).toBe(0); expect(s.player.p.y).toBeGreaterThan(99.5); });
  it('go where he steers them, four metres on for one down, and fall on whoever stands there', () => {
    const s = brink(1, [NEST], 0, [{ id: 'man', kind: 'umbra', p: { x: 0, y: NEST.y, z: NEST.z }, yaw: 0, group: 'other', dormant: true }]); taken(s); let from: V3 | null = null, far = 0, down = 0, glide = 0;
    run(s, 12, (q, i) => { const P = q.player.p, L = load(q); if (!L?.broken) return { attack: !!L && L.t > 1.4 && i % 20 < 3 }; from ??= { ...P }; far = Math.hypot(P.x - from.x, P.z - from.z); down = from.y - P.y; const dx = NEST.x - P.x, dz = NEST.z - P.z, d = Math.hypot(dx, dz) || 1; if (!L.driven) glide = far / down; return { mx: dx / d, mz: dz / d, attack: d < 1.5 && i % 6 < 3 }; }, (q, ev) => { if (ev.some(e => e.t === 'wing' && e.as === 'broken')) { q.summon('other'); } const m = q.enemies.find(e => e.id === 'man')!; if (load(q)?.broken) { m.p = { ...NEST }; } });
    expect(s.player.p.z).toBeLessThan(-20); expect(s.deaths).toBe(0); expect(glide).toBeGreaterThan(2.5); expect(s.enemies.find(e => e.id === 'man')!.hp).toBeLessThan(100);
  });
  it('let go when he jumps', () => { const s = brink(1); taken(s); const log = run(s, 6, (q, i) => load(q)?.broken ? { jump: i % 6 < 2 } : { attack: !!load(q) && i % 20 < 3 }); expect(had(log, 'broken')).toBe(true); expect(load(s)).toBe(null); expect(s.player.state).toBe('ground'); });
  it('without a nest throw him down where they took him', () => { const s = brink(1, []); taken(s); run(s, 12); expect(s.deaths).toBe(0); expect(s.player.p.y).toBeCloseTo(100, 0); });
  it('never carry him twice within a few breaths, and leave no one hanging when he dies', () => {
    const s = brink(4); let at = -99, least = 99; run(s, 60, (q, i) => ({ attack: !!load(q) && i % 20 < 3 }), (q, ev) => { q.player.hp = 100; if (ev.some(e => e.t === 'wing' && e.as === 'seized')) { least = Math.min(least, q.time - at); at = q.time; } }); expect(least).toBeGreaterThan(BREED.harpy.again);
    const d = brink(1); taken(d); d.kill('fall'); run(d, 6); expect(load(d)).toBe(null); expect(d.player.state).not.toBe('move');
  });
});
describe('the edge of the abyss', () => {
  const at = violence.route.findIndex(r => r.mode === 'fight' && r.p.z < -555);
  it('lets whoever is dropped on a nest come back by the stones', () => { for (const n of NESTS) for (const [x, z] of [[0, 0], [3, 2], [-3, -3]] as const) { const s = new Sim({ ...violence, spawn: { x: n.x + x, y: n.y, z: n.z + z }, enemies: [] }, 1), b = new Bot(s, NOVICE, 1); b.i = at; for (let i = 0; i < 60 * 14 && s.player.p.z < -571; i++) s.step(b.think()); expect(s.deaths).toBe(0); expect(s.player.p.z).toBeGreaterThan(-571.1); } });
  it('is held by a novice within two minutes, and seldom at the price of his life', () => { let fell = 0; for (let q = 1; q < 9; q++) { const s = new Sim({ ...violence, spawn: { x: -2, y: -43.9, z: -556 } }, q), b = new Bot(s, NOVICE, q); b.i = at; while (s.time < 150 && !s.fired.has('harpies-out')) s.step(b.think()); expect(s.fired.has('harpies-out'), `seed ${q}`).toBe(true); fell += s.deaths; } expect(fell).toBeLessThan(6); });
  it('never has him wake out on their rock', () => { const s = new Sim({ ...violence, spawn: { x: NESTS[0].x - 4.1, y: NESTS[0].y, z: NESTS[0].z - 2 }, enemies: [] }, 1), was = { ...s.checkpoint }; for (let i = 0; i < 30; i++) s.step(NO_INPUT); expect(s.player.on?.id).toBe('nest1'); (s as unknown as { cpWanted: boolean }).cpWanted = true; for (let i = 0; i < 60; i++) s.step(NO_INPUT); expect(s.checkpoint).toEqual(was); });
  it('has no Harpy in the wood', () => { for (const e of violence.enemies.filter(q => q.breed === 'harpy')) expect(e.p.z).toBeLessThan(-540); });
});
