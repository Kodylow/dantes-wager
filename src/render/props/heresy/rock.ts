import { BoxGeometry, Group, Matrix4, Mesh, Vector2, Vector3, type MeshStandardNodeMaterial, type Object3D, type PerspectiveCamera } from 'three/webgpu';
import { float, positionWorld, smoothstep } from 'three/tsl';
import type { Solid } from '../../../sim/types.ts';
import { rng } from '../../../sim/math.ts';
import { PIT } from '../../../levels/heresy/court.ts';
import { LOOK, PLAN } from '../../../levels/heresy/plan.ts';
import { mx_noise_float } from '../../noise.ts';
import { Crags, loadCrags, type Country } from '../wood/crags.ts';
import { Copies, dress, has, stood, type Dress } from '../pieces.ts';
import type { Tick } from '../types.ts';
import { VOID, warmed } from './matter.ts';
import { ashAt } from './plain.ts';

/** The banks and the crag at the end wear the scanned cliffs that the Dark Wood was given (wood/crags.ts): dry, burnt, and lit from below by the fires. */
const BURNT: Country = { tint: [1.02, 0.86, 0.76], grey: 0.55, lit: smoothstep(-0.4, 0.4, mx_noise_float(positionWorld.mul(1 / 15))).mul(0.5).add(float(0.25)) };
/** The bank that the emperor's court is sunk into, which no solid of the plan stands for. */
const COURT: Solid = { id: 'bank', c: { x: -74, y: PIT.rim - 8.52, z: -258 }, h: { x: 22, y: 8.5, z: 17 }, yaw: 0 };
export const rocky = (s: Solid) => LOOK.get(s.id) === 'ash' || LOOK.get(s.id) === 'crag';

export function rock(): Object3D {
  const g = new Group(), dress = [...PLAN.solids.filter(rocky), COURT], c = new Crags(dress.map(s => ({ s, /* Hands go on the crag, and nothing may stand up at a brink and hide the leap. */ held: true, earth: false })), PLAN.solids.map(s => ({ s, form: 'rock' })), (x, z) => ashAt(x, z) - 0.6, rng(1011), BURNT);
  g.add(c.root); g.userData.ready = loadCrags().then(k => { c.fill(k); const done = new Set<unknown>(); c.root.traverse(o => { const m = (o as Mesh).material as MeshStandardNodeMaterial | undefined; if (m?.isMeshStandardNodeMaterial && !done.has(m)) { done.add(m); warmed(m); } }); });
  // It follows the eye, and lays out again what is near when the eye has moved.
  const eye = new Vector3(1e6, 0, 0), dir = new Vector3(0, 0, -1), was = new Vector3(), had = new Vector2(), look = new Vector2(); let cam: PerspectiveCamera | null = null;
  const anchor = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), VOID); anchor.frustumCulled = false; g.add(anchor); anchor.onBeforeRender = (_r, _s, q) => { const p = q as PerspectiveCamera; if (p.isPerspectiveCamera && p.fov !== 90) cam = p; };
  g.userData.tick = ((_t, _d, sim, scene) => {
    if (scene?.eye && scene.look) { eye.copy(scene.eye as Vector3); dir.copy(scene.look as Vector3).sub(eye).normalize(); } else if (cam) { eye.setFromMatrixPosition(cam.matrixWorld); dir.set(0, 0, -1).transformDirection(cam.matrixWorld); } else eye.copy(sim.player.p as Vector3);
    look.set(dir.x, dir.z).normalize(); if (was.distanceToSquared(eye) < 0.2 && look.dot(had) > 0.999) return; was.copy(eye); had.copy(look); c.share(eye.x, eye.z, look, 0.35, 125, 0.7);
  }) satisfies Tick; return g;
}

/** One of the "great rocks broken in a circle" (11.2): where its middle is, and how large. */
export interface Fallen { x: number; y: number; z: number; r: number }
const HEAP = ['cliff-a', 'wood/boulder1', 'cliff-b', 'wood/boulder0', 'wood/boulder2'], LOOK_OF: Dress = { tint: [0.72, 0.58, 0.52], grey: 0.5, grain: 2.6 };
/** Broken rock, each piece leaning on the next. Null if the pieces could not be had. */
export function broken(list: Fallen[], seed: number, shadow: boolean): Object3D | null {
  if (!has(...HEAP)) return null; const g = new Group(), r = rng(seed), at = new Map<string, Matrix4[]>(HEAP.map(n => [n, []]));
  for (const q of list) for (let k = 0; k < 2; k++) {
    // A slab stood on end, and a lump at its foot.
    const n = k ? HEAP[1 + 2 * Math.floor(r() * 2)]! : HEAP[Math.floor(r() * 5)]!, s = q.r * (k ? 0.75 + r() * 0.4 : 1.5 + r() * 0.5), a = r() * 6.28; if (n.startsWith('cliff') && k) continue;
    at.get(n)!.push(stood(n, [q.x + Math.cos(a) * k * q.r * 1.1, q.y - q.r * (k ? 1.1 : 1), q.z + Math.sin(a) * k * q.r * 1.1], [s * (0.9 + r() * 0.5), s * (n.startsWith('cliff') ? 1.1 + r() * 0.5 : 0.8 + r() * 0.3), s * (0.8 + r() * 0.4)], r() * 6.28, false, [(r() - 0.5) * 0.7, (r() - 0.5) * 0.7]));
  }
  for (const [n, m] of at) if (m.length) { warmed(dress(n, LOOK_OF), 0.8); g.add(new Copies(n, m, LOOK_OF, 14, shadow)); } return g;
}
