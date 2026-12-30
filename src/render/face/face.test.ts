import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RECORDED } from '../../story/spoken.ts';
import { C, CONTROLS, LIPS, MOODS } from './controls.ts';
import { type Acting, Life, lid, REST } from './life.ts';
import { has, lipsAt, open } from './lips.ts';

const FACES = new URL('../../../public/assets/face/', import.meta.url), dt = 1 / 60;
const live = (secs: number, a: Partial<Acting>, each: (l: Life, t: number) => void, seed = 1) => { const l = new Life(seed), A = { ...REST, ...a }; l.settle(A); for (let t = 0; t < secs; t += dt) { l.step(A, dt); each(l, t); } return l; };
describe('a living face', () => {
  it('blinks about as often as a man does, shuts right down and opens again', () => {
    for (const seed of [1, 2, 3]) { let n = 0, shut = false, most = 0, held = 0, longest = 0; live(60, {}, l => { const b = l.out[C.blinkL]; most = Math.max(most, b); if (b > 0.9) { if (!shut) n++; shut = true; } else if (b < 0.1) shut = false; held = b > 0.5 ? held + dt : 0; longest = Math.max(longest, held); }, seed); expect(n).toBeGreaterThan(8); expect(n).toBeLessThan(30); expect(most).toBeGreaterThan(0.99); expect(longest).toBeLessThan(0.25); }
  });
  it('shuts faster than it opens', () => { expect(lid(-0.01)).toBe(0); expect(lid(0.08)).toBe(1); expect(lid(0.4)).toBe(0); expect(lid(0.035)).toBeCloseTo(0.5, 1); });
  it('never holds quite still, and never leaves what a face can do', () => {
    for (const mood of Object.keys(MOODS) as (keyof typeof MOODS)[]) for (const extra of [{}, { ire: 1, strike: 1, toil: 1 }, { hurt: 1 }, { gaze: [2, 2] as const }, { dead: true }]) { let moved = 0, was = -1; live(8, { mood, ...extra }, l => { for (const x of l.out) { expect(Number.isFinite(x)).toBe(true); expect(x).toBeGreaterThanOrEqual(-0.3); expect(x).toBeLessThanOrEqual(1.1); } expect(Math.abs(l.yaw)).toBeLessThan(0.63); expect(Math.abs(l.pitch)).toBeLessThan(0.43); const s = l.out.reduce((a, b) => a + b, 0) + l.yaw; moved = Math.max(moved, Math.abs(s - was)); was = s; }); if (!('dead' in extra)) expect(moved).toBeGreaterThan(0.001); }
  });
  it('bares his teeth for a blow and shuts his eyes when he is hit', () => { const calm = live(1, {}, () => {}), blow = live(1, { ire: 1, strike: 1 }, () => {}), hit = live(1, { hurt: 1 }, () => {}); expect(blow.out[C.noseL] - calm.out[C.noseL]).toBeGreaterThan(0.4); expect(blow.out[C.upperUpL]).toBeGreaterThan(0.4); expect(hit.out[C.blinkL]).toBeGreaterThan(0.35); });
  it('looks where he is told to, within a tenth of a second', () => { const l = new Life(4); l.settle(REST); for (let i = 0; i < 6; i++) l.step({ ...REST, gaze: [0.3, 0.1] }, dt); expect(Math.abs(l.yaw - 0.3)).toBeLessThan(0.09); });
  it('says with his lips what the voice says', () => { const lips = new Float32Array(LIPS.length); lips[LIPS.indexOf('jaw')] = 0.6; const l = live(0.6, { lips }, () => {}); expect(l.out[C.jaw]).toBeGreaterThan(0.55); expect(l.out[C.jaw]).toBeLessThan(0.75); });
});
describe('the files of faces', () => {
  for (const f of readdirSync(FACES).filter(f => f.endsWith('.glb'))) it(`${f} has the controls, in their order`, () => {
    const b = readFileSync(new URL(f, FACES)), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { nodes: { name: string }[]; meshes: { name: string; primitives: { targets?: unknown[] }[]; extras?: { targetNames: string[] } }[] };
    for (const n of ['EyeL', 'EyeR']) expect(g.nodes.some(x => x.name === n)).toBe(true); for (const n of ['skin', 'mouth', 'hair']) { const m = g.meshes.find(x => x.name === n)!; expect(m.extras!.targetNames).toEqual([...CONTROLS]); expect(m.primitives[0].targets!.length).toBe(CONTROLS.length); }
  });
  it('every recorded line has its lips, as long as the line', () => {
    const cantos = new Set(Object.keys(RECORDED).map(k => k.split('.')[0])); for (const c of cantos) { const f = new URL(`lips/${c}.bin`, FACES); expect(existsSync(f), `run tools/voice/lips.py for canto ${c}`).toBe(true); const b = readFileSync(f); open(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); }
    for (const [k, secs] of Object.entries(RECORDED)) { expect(has(k), `${k}: run tools/voice/lips.py`).toBe(true); expect(lipsAt(k, secs * 0.5), k).not.toBeNull(); expect(lipsAt(k, Math.max(0, secs - 0.3)), k).not.toBeNull(); expect(lipsAt(k, secs + 0.5)?.[0] ?? 0, `${k} goes on talking`).toBeLessThan(0.15); let open = 0; for (let t = 0; t < secs; t += 0.05) open = Math.max(open, lipsAt(k, t)?.[0] ?? 0); expect(open, `${k} never opens his mouth`).toBeGreaterThan(0.1); }
  });
});
