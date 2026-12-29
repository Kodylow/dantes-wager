import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { open } from '../src/render/body/moves.ts';
import { GAITS, joints, LIMITS, type Pose } from '../src/render/body/man.ts';
import { clipOf, going, seam, slide, snaps, strained, type Clip, type Fault } from '../src/render/body/measure.ts';

/** docs/MOTION.md: what every clip of a man must keep to. The book of movement is held to it here; blows and finishers have tests of their own on the same measures. */
let clips: Clip[];
beforeAll(() => { const b = readFileSync('public/assets/anim/move.bin'), B = open(JSON.parse(readFileSync('public/assets/anim/move.json', 'utf8')), b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, 0.948); clips = B.clips.map(c => clipOf(B, c)); });
const say = (f: Fault[]) => f.slice(0, 5).map(x => `${x.clip} at ${x.at.toFixed(2)} s: ${x.what}`), steady = () => clips.filter(c => c.round), gait = (c: Clip) => GAITS[c.pace! < 2.6 ? 'walk' : c.pace! < 6 ? 'run' : 'sprint'];
const near = (x: number, [a, b]: readonly [number, number], what: string) => { expect(x, what).toBeGreaterThanOrEqual(a); expect(x, what).toBeLessThanOrEqual(b); };

describe('a man\'s body', () => {
  test('no joint goes past what it can do', () => expect(say(clips.flatMap(c => strained(c)))).toEqual([]));
  test('no joint snaps from one picture to the next', () => expect(say(clips.flatMap(c => snaps(c)))).toEqual([]));
  test('a foot that bears weight stays where it is', () => { const v = clips.filter(c => !/climb|wall|leap|vault|flip|dash/.test(c.id)).map(c => ({ id: c.id, v: slide(c) })); for (const x of v) expect(x.v, x.id).toBeLessThan(0.35); expect(v.reduce((s, x) => s + x.v, 0) / v.length).toBeLessThan(0.1); });
});
describe('how he goes', () => {
  test('there is a round of walking, running and sprinting, with and without the sword, and it closes', () => { for (const k of ['walk', 'run', 'sprint']) for (const set of ['u', 'a']) expect(steady().filter(c => c.id.startsWith(k + '/') && c.id.endsWith(' ' + set)).length, k + set).toBeGreaterThan(0); for (const c of steady()) expect(seam(c), c.id).toBeLessThan(4); });
  test('steps as often, as long and as light as a man at that pace, and leans no more', () => { for (const c of steady()) { const g = going(c), G = gait(c); near(g.rate, G.rate, c.id + ' steps a second'); near(g.step, G.step, c.id + ' metres a step'); near(g.down, G.down, c.id + ' share of a stride on the ground'); near(g.lean, G.lean, c.id + ' lean'); } });
  test('his hips swing against his shoulders', () => { for (const c of steady()) { const g = going(c), G = gait(c); near(g.hips, G.hips, c.id + ' hips'); near(g.chest, G.chest, c.id + ' chest'); expect(g.against, c.id).toBeLessThan(-0.8); } });
  test('his head is stiller than his chest, and hardly nods', () => { for (const c of steady()) { const g = going(c); expect(g.headNods, c.id).toBeLessThan(6); expect(g.headTurns, c.id).toBeLessThan(Math.max(8, g.chest * 0.5)); } });
});
describe('the measures themselves', () => {
  const bent = (joint: string, q: [number, number, number, number]): Pose => n => n === joint ? q : [0, 0, 0, 1], turn = (d: number): [number, number] => [Math.sin(d * Math.PI / 360), Math.cos(d * Math.PI / 360)], at = (p: Pose, j: keyof typeof LIMITS, side: string) => joints(p).find(x => x.joint === j && x.side === side)!.at;
  test('know a bent knee from one bent the wrong way, and the sides apart', () => { const [s, c] = turn(90), [s2, c2] = turn(20); expect(at(bent('LeftShin', [-s, 0, 0, c]), 'knee bends', 'left')).toBeCloseTo(90); expect(at(bent('LeftShin', [s2, 0, 0, c2]), 'knee bends', 'left')).toBeCloseTo(-20); expect(at(bent('LeftShin', [-s, 0, 0, c]), 'knee bends', 'right')).toBeCloseTo(0); });
  test('know the elbow, the wrist and the roll of the forearm', () => { const [s, c] = turn(70); expect(at(bent('RightForeArm', [0, s, 0, c]), 'elbow bends', 'right')).toBeCloseTo(70); expect(at(bent('LeftForeArm', [0, -s, 0, c]), 'elbow bends', 'left')).toBeCloseTo(70); expect(at(bent('RightHand', [0, 0, -s, c]), 'wrist bends', 'right')).toBeCloseTo(70); expect(at(bent('LeftHand', [0, 0, s, c]), 'wrist bends', 'left')).toBeCloseTo(70); expect(Math.abs(at(bent('LeftForeArm', [s, 0, 0, c]), 'forearm rolls', 'left'))).toBeCloseTo(70); });
  test('find a snap, a slide and an open round', () => {
    const [s, c] = turn(60), k: Clip = { id: 'x', n: 10, fps: 30, names: ['LeftShin'], round: 10, pose: i => bent('LeftShin', i < 5 ? [0, 0, 0, 1] : [-s, 0, 0, c]), bears: () => 1, toe: i => [i * 0.1, 0] }; expect(snaps(k)).toHaveLength(0); expect(slide(k)).toBeCloseTo(3); expect(snaps({ ...k, fps: 60 })).toHaveLength(1); expect(seam({ ...k, pose: i => bent('LeftShin', [-Math.sin(i * 0.05), 0, 0, Math.cos(i * 0.05)]) })).toBeGreaterThan(30);
  });
});
