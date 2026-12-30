import { Group, Scene, SkinnedMesh } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../levels/index.ts';
import { Sim } from '../../sim/sim.ts';
import type { V3 } from '../../sim/types.ts';
import { bodyAt, Carnage } from './carnage.ts';

const body = (p: V3) => { const g = new Group(), m = new SkinnedMesh(); m.userData.look = {}; g.add(m); g.position.set(p.x, p.y, p.z); return g; }, at = { x: 1, y: 0, z: 2 };
describe('who wears which body', () => {
  it('three who stand on one spot get a body each', () => {
    const all = [body(at), body(at), body(at)], had = new Set<unknown>(); for (let i = 0; i < 3; i++) { const b = bodyAt(all, at, 0, o => had.has(o)); expect(b).not.toBeNull(); expect(had.has(b)).toBe(false); had.add(b); } expect(bodyAt(all, at, 0, o => had.has(o))).toBeNull();
  });
  it('no foe is ever given the body of Dante, in any level', () => {
    for (const [id, l] of Object.entries(LEVELS)) { const s = new Sim(l), hero = body(s.player.p); hero.rotation.y = s.player.yaw; const scene = new Scene(); scene.add(hero); const c = Object.create(Carnage.prototype) as Record<string, unknown>; Object.assign(c, { sim: s, scene, worn: new Map(), me: null, sought: 0, wear: (_: string, root: unknown) => ({ root, blade: null }) });
      (c as unknown as { seek(): void }).seek(); expect((c.me as { root: unknown }).root).toBe(hero); for (const [who, w] of c.worn as Map<string, { root: unknown } | null>) expect(w?.root === hero, `${id}: ${who}`).toBe(false); }
  });
  it('one of the many is never given for good the body he is lent', () => {
    const s = new Sim(LEVELS.slaughter!), e = s.enemies.find(q => q.common)!, scene = new Scene(), hero = body(s.player.p), lent = body(e.p); lent.rotation.y = e.yaw; scene.add(hero, lent); const c = Object.create(Carnage.prototype) as Record<string, unknown>;
    Object.assign(c, { sim: s, scene, worn: new Map(), lent: new Set(), me: null, sought: 0, wear: (_: string, root: unknown) => ({ root, blade: null }) }); (c as unknown as { seek(): void }).seek(); expect((c.worn as Map<string, unknown>).get(e.id) ?? null).toBeNull();
    (c as unknown as Carnage).adopt(e.id, lent); expect((c.worn as Map<string, { root: unknown }>).get(e.id)!.root).toBe(lent); expect((c as unknown as Carnage).release('nobody')).toBe(false);
  });
  it('one of a few who is met only as he is seized keeps his wounds when he is let go', () => {
    const s = new Sim(LEVELS.wood!), e = s.enemies.find(q => q.spawn.kind === 'umbra')!, own = body(e.p), c = Object.create(Carnage.prototype) as Record<string, unknown>; e.common = false;
    Object.assign(c, { sim: s, worn: new Map(), lent: new Set(), wear: (_: string, root: unknown) => ({ root, blade: null }) }); (c as unknown as Carnage).adopt(e.id, own); expect((c as unknown as Carnage).release(e.id)).toBe(false); expect((c.worn as Map<string, { root: unknown }>).get(e.id)!.root).toBe(own);
  });
});
