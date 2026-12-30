import { Group, type InstancedMesh, type Material, Mesh, type MeshStandardNodeMaterial, Vector2, Vector3 } from 'three/webgpu';
import level from '../../../levels/cocytus.ts';
import { LAKE, matter } from '../../../levels/cocytus/plan.ts';
import type { Solid } from '../../../sim/types.ts';
import { rng } from '../../../sim/math.ts';
import type { Tick } from '../types.ts';
import { Crags, loadCrags, type Slab } from '../wood/crags.ts';
import { frozenFace, frozenRock } from './matter.ts';

/** What wears panels, and how. Rock: the cliffs round the rim, and the foot of the well's far side, where only the lake is walked, are `sheer` and never floor; of the terraces one walks on, only the sides. Ice: walls nobody can climb are `sheer`, and the blocks one stands on are not. */
export const wears = (s: Solid): 'sheer' | 'side' | null => {
  const m = matter.get(s.id), top = s.c.y + s.h.y; if (m === 'ice') return s.h.y < 2 || Math.min(s.h.x, s.h.z) < 0.7 ? null : !s.climb && top > LAKE + 7 ? 'sheer' : 'side'; if (m !== 'rock') return null;
  const r = Math.hypot(s.c.x, s.c.z), a = (Math.atan2(-s.c.x, s.c.z) * 180 / Math.PI + 360) % 360; return top >= 9.9 || r > 112 && a > 111 && a < 357 && s.h.y > 7 || top < -20 && s.h.y > 6 ? 'sheer' : s.h.y > 1 && r > 30 ? 'side' : null;
};
/** The columns of the hall wear their ice further in, for the panels stand up to half a metre proud, and what clings to a column must be seen whole. */
export const set = (s: Solid): Solid => s.id.startsWith('post') ? { ...s, h: { ...s.h, x: s.h.x - 0.45, z: s.h.z - 0.45 } } : s;
/** Living rock through the snow of the terraces: thickest along the brinks, so that no terrace ends in a ruled line, and here and there in the open. It stands a hand's breadth proud, and no more. */
const bare = (all: Solid[]): Slab[] => {
  const out: Slab[] = [], r = rng(907); for (const s of all) {
    const top = s.c.y + s.h.y; if (wears(s) !== 'side' || matter.get(s.id) !== 'rock' || top < -2) continue; const c = Math.cos(s.yaw), n = Math.sin(s.yaw), put = (x: number, z: number, k: number) => {
      const X = s.c.x + x * c + z * n, Z = s.c.z - x * n + z * c; if (all.some(o => { if (o === s || o.c.y + o.h.y < top + 0.05 || o.c.y - o.h.y > top + 2) return false; const dx = X - o.c.x, dz = Z - o.c.z, C = Math.cos(o.yaw), N = Math.sin(o.yaw); return Math.abs(dx * C - dz * N) < o.h.x + 0.4 && Math.abs(dx * N + dz * C) < o.h.z + 0.4; })) return; out.push({ x: X, z: Z, y: top, gx: 0, gz: 0, s: k, out: 0.12 }); };
    for (const [w, d, turned] of [[s.h.x, s.h.z, 0], [s.h.z, s.h.x, 1]] as const) for (const side of [-1, 1]) for (let l = -w + r() * 2; l < w; l += 2 + r() * 2.6) { const k = 0.45 + r() * 0.45, in_ = d - k * 1.9; if (in_ < 0) continue; if (turned) put(side * in_, l, k); else put(l, side * in_, k); }
    for (let i = 0; i < s.h.x * s.h.z / 14; i++) put((r() * 2 - 1) * s.h.x * 0.8, (r() * 2 - 1) * s.h.z * 0.8, 0.5 + r() * 0.6);
  }
  return out;
};
/** The rock and the ice of the well: the scanned cliffs of the Dark Wood, laid over its walls, with the colour frozen out of them and his snow on every ledge. */
export function crags(): Group {
  const G = new Group(), look = new Vector2(), eye = new Vector3(), to = new Vector3(), was = new Vector3(1e9, 0, 0), turned = new Vector2(), all = level.solids.filter(s => matter.has(s.id) && matter.get(s.id) !== 'unseen').map(s => ({ s, form: 'rock' })); let on = false;
  const sets = ([['rock', frozenRock], ['ice', frozenFace]] as const).map(([m, make], i) => { const C = new Crags(level.solids.filter(s => matter.get(s.id) === m && wears(s)).map(s => ({ s: set(s), held: wears(s) === 'side', earth: false })), all, () => m === 'ice' ? LAKE - 0.4 : -Infinity, rng(3133 + i)); if (m === 'rock') C.lay(bare(all.map(q => q.s)), rng(71)); G.add(C.root); return { C, make }; });
  G.userData.ready = loadCrags().then(shapes => { for (const { C, make } of sets) { const cold = new Map<Material, Material>(); C.fill(shapes); C.root.traverse(o => { const m = o as InstancedMesh; if (!m.isInstancedMesh || m.castShadow) return; const was = m.material as Material; let is = cold.get(was); if (!is) cold.set(was, is = make(was as MeshStandardNodeMaterial)); m.material = is; }); } on = true; });
  // Whose view it is, is only known when it is drawn: one point that is always in sight says so, a frame late, and the panels are shared out with room to spare.
  const watch = new Mesh(); watch.frustumCulled = false; watch.onBeforeRender = (_r, _s, cam) => { cam.getWorldPosition(eye); cam.getWorldDirection(to); }; watch.scale.setScalar(1e-4); G.add(watch);
  G.userData.tick = ((_t, _dt, _sim, scene) => { if (scene?.eye && scene.look) { eye.set(scene.eye.x, scene.eye.y, scene.eye.z); to.set(scene.look.x - scene.eye.x, 0, scene.look.z - scene.eye.z); } if (!on) return; look.set(to.x, to.z).normalize(); if (was.distanceTo(eye) < 0.7 && turned.dot(look) > 0.995) return; was.copy(eye); turned.copy(look); for (const { C } of sets) C.share(eye.x, eye.z, look, 0.2, 80, 1); }) as Tick;
  return G;
}
