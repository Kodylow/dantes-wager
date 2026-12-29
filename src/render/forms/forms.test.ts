import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, type Mesh, type Object3D } from 'three/webgpu';
import * as F from '../forms.ts';
import { rng } from '../../sim/math.ts';
type Make = (r: () => number) => Object3D;
/** Every builder with its default options and the most triangles it may cost. */
const ALL: Record<string, [Make, number]> = {
  rock: [F.rock, 4e3], boulder: [F.boulder, 6e3], rubble: [F.rubble, 12e3], spire: [F.spire, 25e3], cliff: [F.cliff, 25e3], stalactite: [F.stalactite, 6e3], stalagmite: [F.stalagmite, 6e3], iceShard: [F.iceShard, 6e3], column: [F.column, 9e3], brokenColumn: [F.brokenColumn, 12e3], arch: [F.arch, 22e3], vault: [F.vault, 45e3], gothicWindow: [F.gothicWindow, 9e3], ruinWall: [F.ruinWall, 16e3], tomb: [r => F.tomb(r, { fire: true }), 14e3], statue: [F.statue, 22e3], soul: [F.soul, 9e3], frozenFigure: [F.frozenFigure, 18e3], bones: [F.bones, 42e3], skull: [F.skull, 6e3],
  deadTree: [F.deadTree, 35e3], thornTree: [F.thornTree, 35e3], root: [F.root, 9e3], ropeBridge: [F.ropeBridge, 15e3], boat: [F.boat, 1e4], shipRibs: [F.shipRibs, 1e4], wheel: [F.wheel, 4e3], chain: [F.chain, 6e3], stake: [F.stake, 500], bell: [F.bell, 9e3], gate: [F.gate, 7e4], torch: [F.torch, 2e3], brazier: [F.brazier, 5e3], fire: [F.fire, 3e3], hangingCloth: [F.hangingCloth, 4e3], banner: [F.banner, 5e3], citySilhouette: [F.citySilhouette, 3e4], crowd: [r => F.crowd(r, { count: 10 }), 6e3],
};
const meshes = (o: Object3D) => { const l: Mesh[] = []; o.traverse(q => { if ((q as Mesh).isMesh) l.push(q as Mesh); }); return l; }, tris = (o: Object3D) => meshes(o).reduce((s, m) => s + m.geometry.getAttribute('position').count / 3 * ((m.geometry as { instanceCount?: number }).instanceCount ?? 1), 0);
describe('forms', () => {
  for (const [name, [make, max]] of Object.entries(ALL)) it(`${name}: finite, seeded, within budget`, () => {
    for (const seed of [1, 2, 3]) {
      const a = meshes(make(rng(seed))), b = meshes(make(rng(seed))); expect(a.length).toBe(b.length); expect(a.length).toBeLessThanOrEqual(5);
      a.forEach((m, i) => { const ga = m.geometry, gb = b[i].geometry; for (const k of ['position', 'normal', 'form']) { const x = ga.getAttribute(k).array, y = gb.getAttribute(k).array; expect(x.length).toBeGreaterThan(0); expect(x.length).toBe(y.length); let bad = 0; for (let j = 0; j < x.length; j++) if (!Number.isFinite(x[j]) || x[j] !== y[j]) bad++; expect(bad).toBe(0); } });
      expect(a.reduce((s, m) => s + m.geometry.getAttribute('position').count / 3 * ((m.geometry as { instanceCount?: number }).instanceCount ?? 1), 0)).toBeLessThan(max);
    }
  });
  it('bake merges still parts by material, keeps moving ones, and keeps every triangle', () => {
    const g = new Group(), r = rng(4); for (let i = 0; i < 4; i++) { const c = F.column(r); c.position.x = i * 3; g.add(c); } g.add(F.bell(r), F.crowd(r, { count: 5 })); const n = tris(g), before = meshes(g).length, b = F.bake(g); expect(tris(b)).toBeCloseTo(n, 5); expect(meshes(b).length).toBeLessThan(before); let ticks = 0; b.traverse(o => { if (o.userData.tick) ticks++; }); expect(ticks).toBe(1);
  });
  it('convert lets foreign geometry merge', () => { expect(F.merge([F.convert(new BoxGeometry(1, 1, 1)), F.rockGeo(rng(1))]).getAttribute('form')).toBeTruthy(); expect(() => F.merge([new BoxGeometry(1, 1, 1), F.rockGeo(rng(1))])).toThrow(); });
});
