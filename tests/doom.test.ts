import { describe, expect, it } from 'vitest';
import { arena } from '../tools/combat.ts';
import { DOOM, DOOMS, type DoomKind } from '../src/sim/arsenal/index.ts';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { hdist, v } from '../src/sim/math.ts';
import { NO_INPUT, type EnemyKind, type Input, type SimEvent } from '../src/sim/types.ts';
import poem from '../content/poem/longfellow.json';

/** Four ranks of five before him, nobody about to strike. */
const crowd = (wrath: DoomKind | false, n = 20, kind: EnemyKind = 'umbra') => {
  const L = arena(Array.from({ length: n }, () => kind)); L.gifts = { wrath }; const s = new Sim(L); for (let i = 0; i < 40; i++) s.step(NO_INPUT); s.player.yaw = 0;
  s.enemies.forEach((e, i) => Object.assign(e, { p: v(s.player.p.x + (i % 5 - 2) * 1.4, 0, s.player.p.z - 3 - Math.floor(i / 5) * 1.5), yaw: Math.PI, state: 'chase', act: null })); return s;
};
const run = (s: Sim, n: number, i: Partial<Input> = {}, each?: () => void) => { const out: SimEvent[] = []; for (let k = 0; k < n; k++) { s.fight.token = 99; out.push(...s.step({ ...NO_INPUT, look: 0, ...i })); each?.(); } return out; };
const KINDS = ['wind', 'fire', 'water', 'earth', 'ice'] as const;

describe('the wrath of God', () => {
  it('each comes from the poem, word for word', () => { for (const k of KINDS) { const { ref, line } = DOOMS[k].source, [c, n] = ref.split('.').map(Number); expect(JSON.stringify(poem)).toContain(JSON.stringify(line).slice(1, -1)); expect(c).toBeLessThan(35); expect(n).toBeGreaterThan(0); } });
  it.each(KINDS)('%s: a crowd leaves the ground, and none of it is left whole', kind => {
    const s = crowd(kind), up = new Set<string>(), hp = s.enemies.map(e => e.hp); run(s, 3, { judge: true }); run(s, 150, {}, () => { for (const e of s.enemies) if (e.p.y > 0.5) up.add(e.id); });
    expect(up.size).toBeGreaterThanOrEqual(kind === 'ice' ? 9 : 20); expect(s.enemies.filter((e, i) => e.hp < hp[i]).length).toBeGreaterThanOrEqual(kind === 'ice' ? 9 : 20);
  });
  it('the wind takes a whole rank over an edge', () => {
    const k = new Kit(); k.slab(0, 0, 0, 24, 20, 2); for (let i = 0; i < 10; i++) k.enemy(`e${i}`, 'umbra', (i % 5 - 2) * 1.4, 0, -4 - Math.floor(i / 5) * 1.5, 'g'); k.go('fight', 0, 0, -3);
    const s = new Sim(level(k, { id: 'shelf', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -20, triggers: [] })); run(s, 20);
    run(s, 3, { judge: true }); run(s, 200); expect(s.enemies.filter(e => e.state === 'dead').length).toBeGreaterThanOrEqual(8);
  });
  it('the wave carries them the length of the hall', () => { const s = crowd('water', 10), z = s.enemies.map(e => e.p.z); let far = 0; run(s, 3, { judge: true }); run(s, 130, {}, () => { far = Math.max(far, ...s.enemies.map((e, i) => z[i] - e.p.z)); }); expect(far).toBeGreaterThan(9); });
  it('the ground lifts them, holds them, and drops them all at once', () => {
    const s = crowd('earth'); run(s, 3, { judge: true }); run(s, 70); expect(s.enemies.filter(e => e.p.y > 1.4).length).toBeGreaterThan(14); const ev = run(s, 30); expect(ev.some(e => e.t === 'doom' && e.phase === 'fall')).toBe(true);
  });
  it('the ground throws them once: every one rises, turns and falls under one weight, and nobody hangs', () => {
    const s = crowd('earth'), y = s.enemies.map(() => [] as number[]); run(s, 3, { judge: true }); run(s, 110, {}, () => { const d = s.rites.dooms.live[0]; if (d && !d.over && d.phase < 2 && d.t > 0.5) s.enemies.forEach((e, i) => { if (e.state === 'launch') y[i].push(e.p.y); }); });
    let n = 0; for (const h of y) for (let i = 2; i < h.length; i++) { const g = (h[i] - 2 * h[i - 1] + h[i - 2]) * 3600; expect(g).toBeLessThan(-8); expect(g).toBeGreaterThan(-40); n++; } expect(n).toBeGreaterThan(200);
  });
  it('the ground throws up the stones that lie on it too', () => { const s = crowd('earth', 5), p = s.player.p; s.matter.spawn('earth', 1.5, v(p.x + 3, 0.1, p.z - 6)); run(s, 40); const b = s.matter.bodies.find(q => q.kind === 'earth')!; expect(b.at).toBe('lying'); let top = 0; run(s, 3, { judge: true }); run(s, 60, {}, () => { top = Math.max(top, b.p.y); }); expect(top).toBeGreaterThan(0.8); run(s, 80); expect(b.at).toBe('lying'); });
  it('nothing goes through stone', () => { const s = crowd('wind', 5); s.world.add({ id: 'screen', c: v(0, 2, s.player.p.z - 1.6), h: v(8, 2, 0.2), yaw: 0, skin: 'rock' } as never); const hp = s.enemies.map(e => e.hp); run(s, 3, { judge: true }); run(s, 60); expect(s.enemies.map(e => e.hp)).toEqual(hp); });
  it('costs grace, is not heard without it, and there is enough for one at the start', () => {
    const s = crowd('wind', 2); expect(s.arsenal.grace.have).toBe(DOOM.start); run(s, 3, { judge: true }); expect(s.arsenal.grace.have).toBe(DOOM.start - DOOM.cost); run(s, 200); s.arsenal.grace.have = 0; expect(run(s, 4, { judge: true }).some(e => e.t === 'unheard')).toBe(true); expect(s.player.state).not.toBe('ask');
  });
  it('takes his own wrath instead of grace, and leaves him calm', () => { const s = crowd('wind', 3); s.level.ire = true; s.player.ire = 100; s.player.wrath = 4; const g = s.arsenal.grace.have; run(s, 3, { judge: true }); expect(s.arsenal.grace.have).toBe(g); expect(s.player.wrath).toBe(0); });
  it('grace pours in from sentences carried out: five of them pay for another', () => { const s = crowd('wind', 8); s.arsenal.grace.have = 0; for (const e of s.enemies.slice(0, 5)) s.fight.slay(e, 'light1', 1); expect(s.arsenal.grace.have).toBeGreaterThanOrEqual(DOOM.cost); });
  it('what is nearest decides; from the air it is the ground', () => {
    const s = crowd('wind', 1); expect(s.rites.dooms.kind()).toBe('wind'); s.matter.spawn('fire', 2, v(s.player.p.x, 0.1, s.player.p.z - 2)); run(s, 20); expect(s.rites.dooms.kind()).toBe('fire'); run(s, 14, { jump: true }); expect(s.player.state).toBe('air'); expect(s.rites.dooms.kind()).toBe('earth');
    const ev = [...run(s, 3, { judge: true }), ...run(s, 40)]; expect(ev.find(e => e.t === 'doom')).toMatchObject({ kind: 'earth' });
  });
  it('the frozen one is thrown through the others', () => { const s = crowd('ice', 12), e = s.enemies[2], z = e.p.z; let far = 0; run(s, 3, { judge: true }); run(s, 120, {}, () => { far = Math.max(far, hdist(e.p, { ...e.p, z })); }); expect(far).toBeGreaterThan(6); expect(e.state).toBe('dead'); });
  it('a level may have none', () => { const s = crowd(false, 2); expect(s.rites.dooms.kind()).toBeNull(); });
  it('is the same twice', () => { const go = () => { const s = crowd('water'); run(s, 3, { judge: true }); run(s, 120); return s.enemies.map(e => [e.p.x, e.p.y, e.p.z, e.hp]); }; expect(go()).toEqual(go()); });
});
