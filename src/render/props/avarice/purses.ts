import { DynamicDrawUsage, Group, InstancedMesh, Matrix4, Quaternion, Vector3, type Mesh, type Object3D } from 'three/webgpu';
import { BREED } from '../../../sim/breeds/moves.ts';
import { sack } from '../../body/sack.ts';
import type { Tick } from '../types.ts';
import { coin, GOLD } from './geo.ts';

const EACH = 46, HEAPS = BREED.squanderer.most + 1, G = 14;
interface Coin { p: Vector3; v: Vector3; q: Quaternion; ax: Vector3; w: number; at: Vector3; k: number; rest: boolean }
/** The purses the squanderers throw (`src/sim/breeds/purse.ts`), and the gold that is on the floor where one has burst: it springs out, rings and lies, and goes a handful at a time as a hoarder gathers it. */
export function purses(): Object3D {
  const root = new Group(), bags: Mesh[] = [], heap = new InstancedMesh(coin(), GOLD(), EACH * HEAPS), got = new Map<number, { slot: number; c: Coin[] }>(), m = new Matrix4(), one = new Vector3(), spin = new Quaternion(), flat = new Quaternion(), up = new Vector3(0, 1, 0), none = new Matrix4().makeScale(0, 0, 0);
  heap.instanceMatrix.setUsage(DynamicDrawUsage); heap.castShadow = heap.receiveShadow = true; heap.frustumCulled = false; for (let i = 0; i < heap.count; i++) heap.setMatrixAt(i, none); root.add(heap); let seed = 7; const rand = () => (seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 3266489917 >>> 0) / 4294967296;
  const tick: Tick = (_t, dt, sim) => {
    const S = sim.breeds.purses; S.air.forEach((a, i) => {
      let b = bags[i]; if (!b) { b = bags[i] = sack(); b.scale.setScalar(1.1); root.add(b); } b.visible = true; b.position.set(a.p.x, a.p.y + 0.12, a.p.z); one.set(a.v.x, 0, a.v.z).normalize(); b.quaternion.setFromAxisAngle(new Vector3(one.z, 0, -one.x), a.t * 9); // over and over as it goes
    }); for (let i = S.air.length; i < bags.length; i++) bags[i].visible = false;
    const here = new Set(S.gold.map(g => g.id)); for (const [id, h] of got) if (!here.has(id)) { for (let i = 0; i < EACH; i++) heap.setMatrixAt(h.slot * EACH + i, none); got.delete(id); }
    for (const g of S.gold) {
      let h = got.get(g.id); if (!h) {
        const used = new Set([...got.values()].map(q => q.slot)); let slot = 0; while (used.has(slot)) slot++; if (slot >= HEAPS) continue;
        h = { slot, c: Array.from({ length: EACH }, () => { const a = rand() * 6.283, far = rand() ** 1.5 * 1.15, t = 0.35 + rand() * 0.3, pile = Math.max(0, 0.4 - far) * rand() * 0.22; return { p: new Vector3(g.p.x, g.p.y + 0.25, g.p.z), v: new Vector3(Math.cos(a) * far / t, G * t / 2 - 0.2 / t, Math.sin(a) * far / t), q: new Quaternion().setFromAxisAngle(up, a), ax: new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(), w: 14 + rand() * 18, at: new Vector3(0, g.p.y + 0.012 + pile, 0), k: 0.85 + rand() * 0.6, rest: false }; }) }; got.set(g.id, h);
      }
      const gone = Math.max(g.eats / BREED.squanderer.eats, (g.t - BREED.squanderer.lies + 1) / 1) * EACH;
      h.c.forEach((c, i) => {
        if (!c.rest) { c.v.y -= G * dt; c.p.addScaledVector(c.v, dt); c.q.premultiply(spin.setFromAxisAngle(c.ax, c.w * dt)); if (c.p.y <= c.at.y && c.v.y < 0) { c.p.y = c.at.y; if (c.v.y < -1.6) { c.v.y *= -0.28; c.v.x *= 0.4; c.v.z *= 0.4; c.w *= 0.5; } else { c.rest = true; const s = Math.sin(i * 12.9) * 0.22; c.q.copy(flat.setFromAxisAngle(up, i * 2.4)).multiply(spin.setFromAxisAngle(one.set(1, 0, 0), s)); } } }
        heap.setMatrixAt(h!.slot * EACH + i, i < gone ? none : m.compose(c.p, c.q, one.setScalar(c.k)));
      });
    }
    heap.instanceMatrix.needsUpdate = true; heap.visible = got.size > 0;
  };
  root.userData.tick = tick; return root;
}
