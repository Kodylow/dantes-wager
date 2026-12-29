import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEVELS, ORDER } from '../levels/index.ts';
import { SCENES } from '../story/index.ts';
import { CANTOS, EPISODES } from './cantos.ts';
import { Guide, owed, WAIT } from './guide.ts';
import { NOTES } from './notes.ts';
import { cantoAt, cantosOf } from './where.ts';
const poem = JSON.parse(readFileSync('content/poem/longfellow.json', 'utf8')) as Record<string, string[]>, notes = readFileSync('docs/research/ascend-inferno-episodes.md', 'utf8');
const flat = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').replace(/[.,;:?!]+$/, '');

describe('the thirty-four cantos', () => {
  it('are all here, in order, each in a level of the poem', () => {
    expect(CANTOS.map(c => c.n)).toEqual(Array.from({ length: 34 }, (_, i) => i + 1));
    expect([...new Set(CANTOS.map(c => c.level))]).toEqual(ORDER);
  });
  it('begin at triggers that exist, and the first of each level begins with it', () => {
    for (const id of ORDER) cantosOf(id).forEach((c, i) => { const ids = LEVELS[id].triggers.map(t => t.id), from = [c.from ?? []].flat(); if (i === 0 && id !== 'styx') expect(from).toEqual([]); /* the marsh opens in the last part of Canto 7 */ else expect(from.length, `canto ${c.n}`).toBeGreaterThan(0); for (const f of from) expect(ids, `canto ${c.n}`).toContain(f); });
  });
  it.each(CANTOS.map(c => [c.n, c] as const))('canto %i quotes the poem as it is written', (n, c) => {
    const text = flat(poem[n].join(' ')); expect(c.ask.proof[0]).toBe(n); expect(c.ask.proof[2]).toBeLessThanOrEqual(poem[n].length); expect(c.ask.proof[1]).toBeLessThanOrEqual(c.ask.proof[2]);
    for (const s of [c.argument, c.ask.q, ...c.ask.options.flatMap(o => [o.text, o.why])]) for (const [, q] of s.matchAll(/“([^”]+)”/g)) expect(text, `canto ${n}`).toContain(flat(q));
  });
  it.each(CANTOS.map(c => [c.n, c.ascend] as const))('canto %i cites the podcast fairly', (n, a) => {
    const part = notes.slice(notes.indexOf(`Episode ${a.ep}:`)).split(/\n## /)[0], [lo, hi] = [[1, 1], [2, 5], [6, 11], [12, 17], [18, 25], [26, 31], [32, 34]][a.ep - 1]; expect(n).toBeGreaterThanOrEqual(lo); expect(n).toBeLessThanOrEqual(hi);
    expect(part).toContain(EPISODES[a.ep].url); if (a.at) expect(part).toContain(a.at); else expect(a.quote).toBeTruthy(); expect(a.say).not.toMatch(/["“”]/);
    // Speech was written down by a machine, so only what the show itself printed is ever quoted.
    if (a.quote) expect(part.split('\n').filter(l => l.includes('[NOTES')).join('\n').replace(/\*\*/g, '')).toContain(a.quote);
  });
  it('asks one question of each, with one right answer, not always in the same place', () => {
    for (const { n, ask } of CANTOS) { expect(ask.options, `${n}`).toHaveLength(3); expect(ask.options[ask.right]).toBeTruthy(); }
    for (const k of [0, 1, 2]) expect(CANTOS.filter(c => c.ask.right === k).length).toBeGreaterThan(8);
  });
});

describe('the margin of the book', () => {
  it('has something beside every canto, on lines that exist, and says whose it is', () => {
    for (const c of CANTOS) { const l = NOTES[c.n]!; expect(l.length, `${c.n}`).toBeGreaterThan(0); expect(l.some(x => x.source === 'ascend' && x.url && x.credit)).toBe(true); for (const x of l) { expect(x.ref[0]).toBe(c.n); expect(x.ref[2]).toBeLessThanOrEqual(poem[c.n].length); expect(x.ref[1]).toBeLessThanOrEqual(x.ref[2]); if (x.quote) expect(x.source).toBe('ascend'); } }
  });
});

describe('the guide', () => {
  const m = (o = {}) => ({ level: 'styx', fired: new Set<string>(), scene: null as string | null, fight: false, busy: false, ...o }), run = (g: Guide, x: ReturnType<typeof m>, s: number) => { for (let t = 0; t < s; t += 1 / 60) g.update(x, 1 / 60); };
  it('says what a scene was about, once it is over', () => {
    const got: string[] = [], g = new Guide(SCENES, id => got.push(id)); g.update(m({ scene: 'styx.argenti' }), 1 / 60); expect(g.now).toBeNull(); run(g, m(), WAIT.calm + 0.1);
    expect(g.now).toMatchObject({ kind: 'reading', id: 'styx.argenti', ascend: true }); expect(got).toEqual(['styx.argenti']); run(g, m(), 30); expect(g.now).toBeNull();
    g.update(m({ scene: 'styx.argenti' }), 1 / 60); run(g, m(), 3); expect(g.now).toBeNull();
  });
  it('never speaks in a fight', () => {
    const g = new Guide(SCENES); g.update(m({ scene: 'styx.argenti' }), 1 / 60); run(g, m({ busy: true }), 10); expect(g.now).toBeNull(); run(g, m(), 1.5); expect(g.now).not.toBeNull(); g.update(m({ busy: true }), 1 / 60); expect(g.now).toBeNull(); run(g, m(), 1.5); expect(g.now).not.toBeNull();
  });
  it('may name a canto while he is hunted, but not while he trades blows', () => {
    const fired = new Set(['crown2']), a = new Guide(SCENES), b = new Guide(SCENES); run(a, m(), 1); run(a, m({ fired, busy: true }), 1); expect(a.now).toMatchObject({ kind: 'canto' }); run(b, m(), 1); run(b, m({ fired, fight: true }), 5); expect(b.now).toBeNull();
  });
  it('names each new canto, and not the one a level opens with', () => {
    const g = new Guide(SCENES); run(g, m(), 3); expect(g.now).toBeNull(); run(g, m({ fired: new Set(['crown2']) }), 1.5); expect(g.now).toMatchObject({ kind: 'canto', canto: { n: 8 } }); run(g, m({ fired: new Set(['crown2']) }), 20); run(g, m(), 3); expect(g.now).toBeNull();
  });
  it('knows where he is', () => { expect(cantoAt('styx', new Set())?.n).toBe(7); expect(cantoAt('lust', new Set())?.n).toBe(5); expect(cantoAt('malebolge', new Set())?.n).toBe(18); expect(cantoAt('malebolge', new Set(['cp3b', 'cp3']))?.n).toBe(20); expect(cantoAt('arena', new Set())).toBeNull(); });
  it('credits Ascend only where the scene does', () => { expect(owed(SCENES['dis-behold'].teach.source)).toBe(true); expect(owed(SCENES['violence.capaneus'].teach.source)).toBe(false); expect(owed(SCENES['limbo.wake'].teach.source)).toBe(false); });
});
