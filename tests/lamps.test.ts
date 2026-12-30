import { describe, expect, it } from 'vitest';
import { LAMP } from '../src/render/cine/beats.ts';
import { Flames } from '../src/render/cine/flames.ts';
import { SCENES } from '../src/story/index.ts';

const glow = (x: number, secs: number) => ({ p: { x, y: 0, z: 0 }, colour: 0xffffff, power: 10, radius: 6, secs });
describe('the lamps of a scene', () => {
  it('goes with its picture, and a fire burns on', () => {
    const f = new Flames(); f.glow(glow(1, LAMP)); f.glow(glow(2, 12)); f.dim(); f.glow(glow(3, LAMP)); f.update(1 / 60);
    expect(f.lamps.map(l => l.p.x)).toEqual([2, 3]);
  });
  it('is lit from the first frame, so that no cut opens in the dark', () => { const f = new Flames(); f.glow(glow(1, LAMP)); f.update(1 / 60); expect(f.lamps[0]!.power).toBeGreaterThan(9.8); });
  it('never asks for more of them in one picture than there are lights', () => {
    for (const s of Object.values(SCENES)) s.shots.forEach((q, i) => { const n = (q.film?.beats ?? []).flatMap(b => b.glow ?? []).filter(g => g.secs >= LAMP).length; expect(n, `${s.id} shot ${i}`).toBeLessThanOrEqual(4); });
  });
});
