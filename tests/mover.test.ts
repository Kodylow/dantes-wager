import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { open, Search } from '../src/render/body/moves.ts';
import { Mover, type Trip } from '../src/render/body/mover.ts';
import { T } from '../src/sim/tuning.ts';

let s: Search;
beforeAll(() => { const b = readFileSync('public/assets/anim/move.bin'); s = new Search(open(JSON.parse(readFileSync('public/assets/anim/move.json', 'utf8')), b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, 0.948)); });
const trip = (): Trip => ({ st: 'ground', t: 0, x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, kit: 'u', held: false, u: 0, kind: '', fell: 0, dash: false, soar: '', side: 0, edge: null });
/** The ground as the sim has it: up to speed at once, and turning as fast as it lets him. */
function go(m: Mover, t: Trip, sec: number, vx: number, vz: number, see: () => void = () => {}) {
  const a = T.accel / 60, step = (v: number, to: number) => v + Math.max(-a, Math.min(a, to - v)); for (let i = 0; i < sec * 60; i++) { t.vx = step(t.vx, vx); t.vz = step(t.vz, vz); t.x += t.vx / 60; t.z += t.vz / 60; if (vx || vz) { const w = Math.atan2(-vx, -vz) - t.yaw, d = Math.atan2(Math.sin(w), Math.cos(w)); t.yaw += Math.max(-T.turn / 60, Math.min(T.turn / 60, d)); } t.t += 1 / 60; m.step(t, 1 / 60); see(); }
}
describe('the book of movement', () => {
  test('has a take for all that he can be asked to do', () => { const kinds = new Set(s.book.clips.map(c => c.kind)); for (const k of ['idle', 'guard-idle', 'walk', 'run', 'sprint', 'leap', 'jump', 'land', 'vault', 'step-up', 'mantle', 'climb-up', 'climb-left', 'climb-right', 'roll', 'dodge-ahead', 'dodge-back', 'dodge-left', 'dodge-right']) expect(kinds, k).toContain(k); });
  test('has marks that lie inside each take', () => { for (const c of s.book.clips) if (c.to !== undefined) { expect(c.from!, c.id).toBeLessThan(c.to); expect(c.to * 30, c.id).toBeLessThan(c.n); } });
});
describe('getting about', () => {
  test('he keeps near where the sim has him, through starts, turns and stops', () => {
    const m = new Mover(s), t = trip(); let far = 0; const see = () => { far = Math.max(far, Math.hypot(m.x - t.x, m.z - t.z)); expect(Number.isFinite(m.at + m.x + m.z + m.yaw)).toBe(true); }; go(m, t, 0.5, 0, 0, see); go(m, t, 1.5, 0, -T.sprint, see); go(m, t, 1, T.sprint, 0, see); go(m, t, 1, 0, T.walk, see); go(m, t, 1, 0, 0, see); expect(far).toBeLessThan(0.55);
  });
  test('a floor that sails takes him with it, standing or on his knees', () => {
    for (const kneel of [false, true]) { const m = new Mover(s), t = trip(); t.kneel = kneel; let far = 0; go(m, t, 2, 0, 0); for (let i = 0; i < 600; i++) { const x = Math.sin(i / 60) * 5.6 - Math.sin((i - 1) / 60) * 5.6; t.x += x; t.z += 0.05; m.borne(x, 0, 0.05); m.step(t, 1 / 60); far = Math.max(far, Math.hypot(m.x - t.x, m.z - t.z)); } expect(far).toBeLessThan(0.55); }
  });
  test('he runs when it runs and stands when it stands', () => { const m = new Mover(s), t = trip(); go(m, t, 2, 0, -T.sprint); expect(m.take.kind).toMatch(/sprint|gear|run|cut/); go(m, t, 2.5, 0, 0); expect(m.take.kind).toMatch(/idle|stop/); });
  test('he does not flit from take to take', () => { const m = new Mover(s), t = trip(); let n = 0; go(m, t, 1, 0, -T.sprint); go(m, t, 3, 0, -T.sprint, () => { if (m.span) n++; }); expect(n).toBeLessThan(12); });
  // At the end of his tether, half a metre from the sim, he has to be pulled in; there the foot lock in skin.ts takes a step for him.
  test('a foot that bears weight when he goes over to another take stays where it is', () => {
    const m = new Mover(s), t = trip(); let was = [m.toe(0), m.toe(1)], on = 0, seen = 0;
    const see = () => { const now = [m.toe(0), m.toe(1)], to = s.book.feet[m.f]; if (m.span) { const both = on & to; if (both && Math.hypot(m.x - t.x, m.z - t.z) < 0.499) { const h = both & 1 ? 0 : 1; expect(Math.hypot(now[h][0] - was[h][0], now[h][1] - was[h][1])).toBeLessThan(0.03); seen++; } } was = now; on = to; }; go(m, t, 1.5, 0, -T.walk, see); go(m, t, 1, T.walk, 0, see); go(m, t, 1, 0, 0, see); expect(seen).toBeGreaterThan(0);
  });
  test('a dodge goes the way it is asked, and a vault is laid from end to end', () => {
    for (const [x, z, k] of [[1, 0, 'dodge-right'], [-1, 0, 'dodge-left'], [0, 1, 'dodge-back'], [0, -1, 'dodge-ahead']] as const) { const m = new Mover(s), t = trip(); t.kit = 'g'; t.held = true; go(m, t, 0.3, 0, 0); t.st = 'dodge'; t.t = 0; t.vx = x * 10; t.vz = z * 10; m.step(t, 1 / 60); expect(m.take.kind).toBe(k); }
    const m = new Mover(s), t = trip(); go(m, t, 1, 0, -T.sprint); t.st = 'move'; t.kind = 'vault'; for (let i = 0; i <= 25; i++) { t.u = i / 25; m.step(t, 1 / 60); } expect(m.take.kind).toBe('vault'); expect(m.at / 30).toBeCloseTo(m.take.to!, 1);
  });
});
