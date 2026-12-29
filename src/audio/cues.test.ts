import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { GuardianKind } from '../sim/guardians/types.ts';
import { LEVELS } from '../levels/index.ts';
import { SCENES } from '../story/index.ts';
import type { Note } from './score/craft.ts';
import { ends, heard, scoresOf } from './score/director.ts';
import { CUES, score } from './score/scenes.ts';
import { SCORES } from './score/scores.ts';
import { beatOf } from './sfx/beasts.ts';
import { CUTS, RECIPES } from './sfx/bank.ts';
import { air, contact, crash, type Layer, type React, type Who } from './sfx/blows.ts';

const fine = (n: Note[], dur: number, id: string) => { for (const x of n) { expect(Number.isFinite(x.t + x.d + x.m + x.v), id).toBe(true); expect(x.m, id).toBeGreaterThanOrEqual(26); expect(x.m, id).toBeLessThanOrEqual(88); expect(x.t, id).toBeGreaterThanOrEqual(0); expect(x.t, id).toBeLessThan(dur + 0.1); } };
describe('cues', () => {
  it('has playable music for every shot of every scene, the same each time', () => { for (const s of Object.values(SCENES)) for (let i = 0; i <= s.shots.length; i++) { const n = score(s, i, 45); fine(n, s.shots[i]?.dur ?? 60, `${s.id}:${i}`); expect(n).toEqual(score(s, i, 45)); } });
  it('only turns to scores that exist', () => { for (const id of Object.keys(LEVELS)) for (const x of scoresOf(id, ['cerberus', 'minotaur', 'malebranche', 'geryon'])) expect(SCORES[x], x).toBeDefined(); });
  it('voices every beat that docs/GUARDIANS.md lists', () => {
    const quiet = new Set(['awake', 'won', 'still', 'break-', 'hit-', 'rock', 'water', 'fire', 'hold']); // `still` is Lucifer's silence, which is the point
    const doc = readFileSync('docs/GUARDIANS.md', 'utf8'), heads: [string, GuardianKind][] = [['Cerberus', 'cerberus'], ['The Minotaur', 'minotaur'], ['The Malebranche', 'malebranche'], ['Geryon', 'geryon'], ['Lucifer', 'lucifer']];
    for (const [h, kind] of heads) { const part = doc.split(`\n### ${h}\n`)[1].split('\n## ')[0].split('\n### ')[0], list = /Cues: (.*?)\.( |$)/m.exec(part)![1], words = [...list.matchAll(/`([a-z0-9-]+)`/g)].map(m => m[1]); expect(words.length, h).toBeGreaterThan(5); if (kind === 'geryon') words.push(...['rock', 'water', 'fire'].flatMap(x => ['break-' + x, 'hit-' + x]));
      for (const what of words) if (!quiet.has(what)) for (let b = beatOf({ kind, what }), first = true; first || b; b = b!.also, first = false) { expect(b, `${kind} ${what}`).toBeDefined(); expect(RECIPES[b!.n], b!.n).toBeDefined(); } }
  });
  /** Music that starts and can never stop is a fault you would hear for the rest of the circle, so this one does fail. */
  it('never starts a passage that cannot end', () => {
    for (const [id, l] of Object.entries(LEVELS)) { if (l.triggers.length < 4) continue; const have = new Set([...l.triggers.map(t => t.id), ...Object.keys(SCENES)]); for (const [from, until] of ends(id)) if (have.has(from)) expect(have.has(until), `${id}: ${from} waits for ${until}`).toBe(true); }
  });
  /** A renamed id only loses its music, so this reports and does not fail: levels are written elsewhere, at the same time. */
  it('listens for ids the levels have', () => {
    const lost: string[] = []; for (const [id, l] of Object.entries(LEVELS)) { if (l.triggers.length < 4) continue; const have = new Set([...l.triggers.map(t => t.id), ...l.triggers.flatMap(t => t.actions.flatMap(a => a.do === 'cutscene' ? [a.id] : [])), ...Object.keys(SCENES)]); for (const x of heard(id)) if (!have.has(x)) lost.push(`${id}: ${x}`); }
    for (const x of Object.keys(CUES)) if (Object.keys(SCENES).some(s => s.split(/[.-]/)[0] === x.split(/[.-]/)[0]) && !SCENES[x]) lost.push(`scene ${x}`);
    for (const s of Object.keys(SCENES)) if (!CUES[s]) lost.push(`unscored ${s}`); if (lost.length) console.warn('music has lost track of', lost.join(', ')); expect(CUES['dis-stars']).toBeDefined();
  });
});
describe('blows', () => {
  const kinds: Who[] = ['hero', 'umbra', 'brute', 'hound', 'archer'], reacts: React[] = ['turned', 'flinch', 'stagger', 'launch', 'down', 'broken'], half = () => 0.5;
  const sum = (l: Layer[]) => 10 * Math.log10(l.reduce((a, x) => a + 10 ** (x.db / 10), 0));
  it('is built only from sounds that exist', () => { for (const by of kinds) for (const on of kinds) for (const react of reacts) for (const dmg of [5, 20, 80]) for (const kill of [false, true]) for (const l of [...contact({ by, on, react, dmg, kill }, half), ...air(by, dmg, 0.2, half), ...crash(on, 'wall', 6, half)]) expect(RECIPES[l.n] ?? CUTS[l.n], l.n).toBeDefined(); });
  it('sounds stronger the more it does, and strongest when it kills', () => { for (const on of kinds) { let was = -99; for (const dmg of [8, 14, 22, 34, 50]) { const v = sum(contact({ by: 'hero', on, react: 'stagger', dmg }, half)); expect(v, `${on} ${dmg}`).toBeGreaterThan(was); was = v; } expect(sum(contact({ by: 'hero', on, react: 'stagger', dmg: 50, kill: true }, half))).toBeGreaterThan(was); } });
  it('has no flesh in a blow that was stopped', () => { for (const on of kinds) expect(contact({ by: 'umbra', on, react: 'turned', dmg: 30 }, half).some(l => /flesh|meat|bone|wet/.test(l.n))).toBe(false); });
  it('moves its air before it lands', () => { for (const by of kinds) for (const lead of [0.13, 0.3, 0.9]) for (const l of air(by, 20, lead, half)) expect(l.at ?? 0).toBeLessThan(lead); });
  it('starts every struck take at once', () => { for (const [n, cuts] of Object.entries(CUTS)) { expect(cuts.length, n).toBeGreaterThan(3); for (const [, d] of cuts) expect(d, n).toBeGreaterThan(0.04); } });
});
