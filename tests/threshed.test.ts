/** The man swung as a flail: it has to clear the ground about him, and leave alone what it cannot reach. */
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels/index.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT } from '../src/sim/types.ts';
import { hdist } from '../src/sim/math.ts';

const start = () => {
  const s = new Sim(LEVELS.slaughter, 3); while (s.cutscene) s.endCutscene(); for (let i = 0; i < 40; i++) s.step(NO_INPUT);
  const P = s.player, all = s.enemies.filter(e => e.common && e.spawn.kind === 'umbra').slice(0, 12); for (const e of s.enemies) if (!all.includes(e)) { e.state = 'dormant'; e.p.y = -40; }
  P.p = { x: 0, y: 0, z: 2 }; P.yaw = 0; all.forEach((e, i) => { const a = i * 0.57; e.p = i ? { x: Math.sin(a) * 3, y: 0, z: 2 + Math.cos(a) * 3 } : { x: 0, y: 0, z: 0.7 }; e.state = i ? 'chase' : 'broken'; e.t = 9; e.act = null; e.seen = 1; });
  (s.fight as unknown as { finish(e: unknown, id: string): void }).finish(all[0], 'threshed'); return { s, P, all };
};
describe('threshed', () => {
  it('draws them in, and throws most of those about him before the man comes down', () => {
    const { s, P, all } = start(), thrown = new Set<string>(); let near = 9;
    for (let i = 0; i < 60 * 8 && P.state === 'finish'; i++) { s.step(NO_INPUT); if (P.t < 1.9) near = Math.min(near, ...all.slice(1).map(e => hdist(e.p, P.p))); if (!P.fin?.killed) for (const e of all.slice(1)) if (e.state === 'launch' || e.state === 'dead') thrown.add(e.id); }
    expect(near).toBeLessThan(2.9); expect(thrown.size).toBeGreaterThanOrEqual(6); expect(all[0].state).toBe('dead'); expect(P.hp).toBeGreaterThan(0);
  });
  it('is the same each time, and takes a great one off his feet too, without killing him', () => {
    const run = () => { const { s, all } = start(); const b = all[1]; b.spawn = { ...b.spawn, kind: 'brute' }; b.common = false; b.hp = 300; let up = false; for (let i = 0; i < 60 * 4; i++) { s.step(NO_INPUT); up ||= b.state === 'launch'; } return JSON.stringify([up, b.hp, all.map(e => [e.state, e.p])]); };
    const a = run(); expect(a).toBe(run()); const [up, hp] = JSON.parse(a); expect(up).toBe(true); expect(hp).toBeGreaterThan(200);
  });
});
