import { describe, expect, it } from 'vitest';
import dis, { POSTS } from '../../src/levels/dis.ts';
import { CENTRE, TOMB, tombR } from '../../src/levels/dis/shape.ts';
import { trial } from '../../src/sim/guardians/trial.ts';
import { GuardedSim } from '../../src/sim/guardians/index.ts';
import { Bot, EXPERT } from '../../src/bot/bot.ts';
import { BoxGeometry, BufferAttribute } from 'three/webgpu';
import { splits, torn } from '../../src/render/props/dis/wounds.ts';
import { NO_INPUT, type Input } from '../../src/sim/types.ts';
import poem from '../../content/poem/longfellow.json';

const flat = (s: string) => s.replace(/[“”"‘’'—–/-]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
describe('dis', () => {
  it('is finished under his wind and through the turn', () => { for (let s = 1; s <= 5; s++) { const r = trial(dis, s); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.beats.map(b => b[0])).toContain('turned'); } });
  it('quotes the poem truly in its hints', () => {
    for (const t of dis.triggers) for (const a of t.actions) if (a.do === 'hint') { const m = /“(.+)” \((\d+)\.(\d+)(?:–(\d+))?\)/.exec(a.text); if (m) expect(flat((poem as Record<string, string[]>)[m[2]].slice(+m[3] - 1, +(m[4] ?? m[3])).join(' '))).toContain(flat(m[1])); else expect(a.text).not.toMatch(/[“”]/); }
  });
  it('leaves the shelf where it was when the world turns over', () => { const s = dis.solids.find(q => q.id.startsWith('c:fell') && q.c.x === 0)!; expect(s.c.y).toBeCloseTo(CENTRE); });
  it('turns every stone near the centre onto its twin, so what is seen is solid before and after', () => {
    const near = dis.solids.filter(s => s.id.startsWith('c:'));
    for (const s of near) expect(near.some(t => Math.abs(t.c.x + s.c.x) < 1e-6 && Math.abs(t.c.y - (2 * CENTRE - s.c.y)) < 1e-6 && Math.abs(t.c.z - s.c.z) < 1e-6 && Math.abs(t.h.x - s.h.x) < 1e-6), s.id).toBe(true);
  });
  it('has lee from the wind along the whole lake', () => { const s = new GuardedSim(dis, 1); let run = 0, worst = 0; const g = s.guardians.all[0] as unknown as { spec: { gusts: { zone: { c: { z: number }; h: { z: number } } }[] } }; expect(g.spec.gusts.length).toBe(5);
    for (const r of dis.route.filter(p => p.p.z > 200 && p.p.y > -4)) { const lee = dis.solids.some(q => q.c.y + q.h.y > r.p.y + 1 && q.c.y - q.h.y < r.p.y + 1 && Math.abs(q.c.x - r.p.x) < q.h.x && r.p.z - q.c.z > 0 && r.p.z - q.c.z < 5 + q.h.z); if (lee) run = r.p.z; else worst = Math.max(worst, (run || dis.spawn.z) - r.p.z); } expect(worst).toBeLessThan(36); });
  it('bars the way past the centre until he has turned, and keeps the cave from catching anyone on the way down', () => {
    const s = new GuardedSim(dis, 1), turned = dis.triggers.find(t => t.id === 'turned')!; expect(turned.after).toBe('lucifer.turned');
    expect(s.world.ray({ x: 3, y: CENTRE + 2, z: 31 }, { x: 11, y: CENTRE + 2, z: 31 })).toBeLessThan(1); expect(s.world.ground(-50, 0, -40)).toBeNull();
    for (const a of turned.actions) if (a.do === 'switch') expect(a.on, a.id).toBe(a.id !== 'bar' && !a.id.startsWith('a:'));
  });
  it('lets the slow road over the spines be finished as well as the quick one on the rim', () => {
    const p = (mode: 'run' | 'climb', x: number, y: number, z: number) => ({ mode, p: { x, y, z }, r: 1.5 }), rim = dis.route.findIndex(q => q.p.x === 11.4 && q.p.z === 33), knee = dis.route.findIndex(q => q.p.x === -49 && q.p.z === 23); expect(rim).toBeGreaterThan(0); expect(knee).toBeGreaterThan(rim);
    const over = [p('run', 16, -46, 50), p('run', 8.6, -45.2, 58), p('climb', 4, -41, 58), p('run', -0.6, -43.5, 58), p('run', -4, -46, 58), p('run', -18, -46, 56), p('run', -34.8, -45.2, 50.3), p('climb', -38, -38.5, 47), p('run', -41.2, -42.25, 43.7), p('run', -43.6, -46, 41.3), p('run', -50, -46, 32)];
    const r = trial({ ...dis, route: [...dis.route.slice(0, rim), ...over, ...dis.route.slice(knee)] }, 1); expect(r.ok, JSON.stringify(r)).toBe(true);
  });
  it('lets the turned wind carry a leap over the wide gap, and nothing else', () => {
    const p = (mode: 'run' | 'climb', x: number, y: number, z: number, r = 1.2) => ({ mode, p: { x, y, z }, r }), top = dis.route.findIndex(q => q.p.x === 21.4 && q.p.z === 247.4); expect(top).toBeGreaterThan(0);
    const route = [...dis.route.slice(0, top + 1), p('run', 16, 0, 241), p('run', 25, 0, 241.4), p('climb', 31, 5, 243.4, 0.8), p('run', 31, 5, 240.6, 0.5)];
    const leap = (windy: boolean) => { let bot: Bot | null = null, gone = false, end = ''; trial({ ...dis, route }, 1, EXPERT, 200, (s): Input => {
      bot ??= new Bot(s, EXPERT, 1); const L = s.guardians.all[0] as unknown as { wind: number; phase: string; untilWind: number }, P = s.player, on = { ...NO_INPUT, mz: -1, sprint: true };
      if (gone) { if (!end && (s.deaths || P.state === 'ground' && P.p.z < 235)) end = s.deaths ? 'fell' : `stands ${P.p.y}`; return end ? { ...NO_INPUT } : on; }
      if (bot.i < route.length) return bot.think(); if (windy ? L.wind < 0.5 : L.phase !== 'still' || L.untilWind < 4) return { ...NO_INPUT }; gone = true; return { ...on, jump: true }; }); return end; };
    expect(leap(true)).toBe('stands 0'); expect(leap(false)).toBe('fell');
    const far = trial({ ...dis, spawn: { x: 28, y: 0, z: 220 }, route: [p('climb', 28, 9, 205), p('climb', 27, 10, 193.4), p('climb', 23.6, 13.4, 184), p('climb', 31, 21, 180), p('climb', 34, 30, 172.5), p('run', 31, 21, 180), p('run', 23.6, 13.4, 184), p('run', 15.4, 12.6, 187), ...dis.route.slice(dis.route.findIndex(q => q.p.y === 12))] }, 1); expect(far.ok, JSON.stringify(far)).toBe(true);
  });
  it('cannot be walked round, along the rift or past the crest', () => {
    const w = new GuardedSim(dis, 1).world; for (const x of [-41, -39, 39, 41]) expect(w.ray({ x, y: 1, z: 266 }, { x, y: 1, z: 244 }), `rift ${x}`).toBeLessThan(1);
    for (let x = -41; x <= 41; x++) expect(w.ray({ x, y: 1, z: 212 }, { x, y: 1, z: 190 }), `crest ${x}`).toBeLessThan(1);
  });
  it('gives a lee behind the guide at each post, and lets him go on when he is passed', () => { for (const q of POSTS) { const s = dis.solids.find(o => o.id === q.id)!; expect(s.c.y + s.h.y).toBeGreaterThan(1.5); expect(dis.triggers.some(t => t.actions.some(a => a.do === 'switch' && a.id === q.id && !a.on))).toBe(true); } expect(POSTS.length).toBe(3); });
  it('gives his weight back a step at a time after the turn, by the stones or by the thigh', () => {
    const s = new GuardedSim(dis, 1), at = (y: number) => { s.player.p.x = 30; s.player.p.y = y; s.player.p.z = 40; return s.gravity; }; expect(at(-80)).toBe(1);
    for (const g of dis.gravities!) (s as unknown as { off: Set<string> }).off.delete(g.id); const felt = [-80, -70, -60, -52, -44].map(at); expect(felt[0]).toBeLessThan(0.4); expect(felt[4]).toBe(1); for (let i = 1; i < felt.length; i++) expect(felt[i]).toBeGreaterThan(felt[i - 1]);
    const far = dis.route.findIndex(q => q.p.x === 24 && q.p.z === 72), out = trial({ ...dis, route: [...dis.route.slice(0, far + 1), { mode: 'run', p: { x: 27, y: -68.4, z: 85 }, r: 1.5 }, ...dis.route.slice(far + 1)] }, 1); expect(far).toBeGreaterThan(0); expect(out.ok, JSON.stringify(out)).toBe(true);
    const F = CENTRE + 0.5, Z = 29, p = (mode: 'run' | 'climb', x: number, y: number, z: number) => ({ mode, p: { x, y, z }, r: 1.2 }), a = dis.route.findIndex(q => q.p.x === 30.4), b = dis.route.findIndex((q, i) => i > a && q.p.x === 30 && q.p.z === Z - 0.2); expect(a).toBeGreaterThan(0); expect(b).toBeGreaterThan(a);
    const r = trial({ ...dis, route: [...dis.route.slice(0, a), p('run', 30.4, F + 1.6, Z + 2.6), p('climb', 30.4, F + 10, Z - 0.2), p('run', 23.4, F + 10.6, Z), p('climb', 17, F + 20, Z - 0.2), p('run', 23.6, F + 20.8, Z), ...dis.route.slice(b)] }, 1); expect(r.ok, JSON.stringify(r)).toBe(true);
  });
  it('has a mill in the tomb that the bot rides, with every stone in step', () => {
    const r = trial(dis, 3); expect(r.ok).toBe(true); const stones = dis.movers.filter(m => m.mode === 'loop' && dis.solids.find(q => q.id === m.solid)!.c.x > 100); expect(stones.length).toBe(4);
    const s = new GuardedSim(dis, 1); for (let i = 0; i < 1200; i++) { s.step(NO_INPUT); if (s.cutscene) s.endCutscene(); } const ys = stones.map(m => s.movers.find(q => q.id === m.id)!.c); for (const [i, j] of [[0, 2], [1, 3]]) { expect(ys[i].x + ys[j].x).toBeCloseTo(256, 0); expect(ys[i].y + ys[j].y).toBeCloseTo(ys[0].y + ys[2].y, 0); }
  });
  it('has a shaft wall that stands where it is drawn', () => {
    const w = new GuardedSim(dis, 1).world; for (let y = TOMB.foot + 13; y < TOMB.lip - 9; y += 1.5) for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, r = tombR(y) - 1, x = TOMB.x + Math.cos(a), z = TOMB.z + Math.sin(a), p = { x: TOMB.x + (x - TOMB.x) * r, y, z: TOMB.z + (z - TOMB.z) * r }; expect(w.ray(p, { x: TOMB.x + (x - TOMB.x) * (r + 3), y, z: TOMB.z + (z - TOMB.z) * (r + 3) }), `${y} ${i}`).toBeLessThan(1); }
  });
  it('has his arm torn open where there is no arm underfoot, and nowhere else', () => {
    const w = new GuardedSim(dis, 1).world, box = new BoxGeometry(24, 1, 90, 1, 1, 60); box.translate(-42, 11, 122); box.setAttribute('color', new BufferAttribute(new Float32Array(box.attributes.position.count * 4).fill(1), 4));
    const g = torn(box), p = g.attributes.position, c = g.attributes.color, ix = g.index!, R = splits(); expect(R.length).toBe(2);
    for (const r of R) {
      const on = (d: number) => w.ground(r.a.x + r.t.x * d, r.a.z + r.t.z * d, 14)?.y ?? -99; expect(r.long).toBeGreaterThan(5); expect(on(-0.6)).toBeGreaterThan(8.5); expect(on(r.long + 0.6)).toBeGreaterThan(9.5); expect(on(r.long / 2)).toBeLessThan(9.1);
      for (let t = 0; t < ix.count; t += 3) { let s = 0, skin = true; for (let k = 0; k < 3; k++) { const i = ix.getX(t + k); s += ((p.getX(i) - r.a.x) * r.t.x + (p.getZ(i) - r.a.z) * r.t.z) / 3; skin &&= c.getW(i) > 0; } if (skin) expect(s < 0.6 || s > r.long - 0.6).toBe(true); }
    }
  });
  it('shuts the bay under his shoulder, so that the way down is only for who has climbed him', () => {
    const w = new GuardedSim(dis, 1).world, seen = new Set<string>(), left: [number, number][] = [[-71, 6]]; let far = 0;
    for (let q = left.pop(); q; q = left.pop()) { const [x, z] = q, k = `${x},${z}`; if (seen.has(k)) continue; seen.add(k); const g = w.ground(x, z, 1.2)?.y; if (g === undefined || g < -1 || w.blocked(x, g + 0.05, z, 0.35, 1.6)) continue; far = Math.max(far, Math.hypot(x + 68, z - 10)); if (far > 60) break; left.push([x + 0.5, z], [x - 0.5, z], [x, z + 0.5], [x, z - 0.5]); }
    expect(seen.size).toBeGreaterThan(500); expect(far).toBeLessThan(26);
  });
});
