import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { foeMoves, type FoeKind } from '../../../sim/combat/moves.ts';
import { GUISES } from '../../../sim/arsenal/guises.ts';
import { Sim } from '../../../sim/sim.ts';
import { LEVELS } from '../../../levels/index.ts';
import { shotLength } from '../film.ts';
import { Entrances, typeOf } from './index.ts';
import { MEETINGS } from './lines.ts';

const poem = JSON.parse(readFileSync('content/poem/longfellow.json', 'utf8')) as Record<string, string[]>;
const plain = (s: string) => s.replace(/[“”‘’"]/g, '').replace(/\s+/g, ' ').trim();
const known = () => { const s = new Set<string>(); return { has: (t: string) => s.has(t), add: (t: string) => { s.add(t); } }; };

describe('first meetings', () => {
  it('speaks only the words of the poem', () => { for (const [k, m] of Object.entries(MEETINGS)) { const [c, a, b] = m.ref; expect(plain(poem[String(c)].slice(a - 1, b).join(' ')), k).toContain(plain(m.text)); } });
  it('shows a blow the foe really has', () => { for (const [k, m] of Object.entries(MEETINGS)) { const kind = (k in GUISES || k === 'miser' ? 'umbra' : k) as FoeKind; const mv = foeMoves(kind)[m.move]; expect(mv, k).toBeTruthy(); expect(m.at).toBeLessThan(mv.dur); } });
  it('plays once for each kind, changes nothing in the fight, and gives the body back', () => {
    const s = new Sim(LEVELS.gate), k = known(), x = new Entrances(s, k), e = s.enemies.find(q => q.spawn.kind === 'brute')!; Object.assign(s.player.p, { x: e.p.x, y: e.p.y, z: e.p.z + 8 }); const before = JSON.stringify(s.enemies);
    const scene = x.stage(e); expect(k.has('brute')).toBe(true); expect(JSON.stringify(s.enemies)).toBe(before); if (!scene) return;
    const len = shotLength(scene.shots[0]); let struck = false; for (let t = 0; t < len; t += 1 / 30) { const d = x.double(e, { id: scene.id, shot: 0, u: t / len })!; expect(d).toBeTruthy(); struck ||= d.state === 'strike'; } expect(struck).toBe(true);
    expect(x.double(e, null)).toBeNull(); expect(x.name({ id: scene.id, shot: 0, u: 0.99 })?.name).toBe('Brute'); expect(JSON.stringify(s.enemies)).toBe(before); expect(typeOf(e.spawn)).toBe('brute');
  });
});
