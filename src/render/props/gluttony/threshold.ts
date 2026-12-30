import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three/webgpu';
import type { Solid } from '../../../sim/types.ts';
import { G } from '../../../levels/gluttony/plan.ts';
import { rng } from '../../../sim/math.ts';
import { Copies, has, stood } from '../pieces.ts';
import type { Lying } from './dead.ts';
import { build } from './masonry.ts';
import * as M from './matter.ts';
import { noise, Soup } from './mesh.ts';
import { sculpted, Strewn } from './strewn.ts';

/** Where Dante comes out into Cerberus's field: the kennel's other mouth, in the back of the nave's wall, and those who lie before it. Everything here stands behind z 46, where the beast never comes. */
export function threshold(): Group {
  const g = new Group(), r = rng(61), face = 64.4, K = G.kennel, wall = new Soup(), core = new Soup(), front = new Soup(); wall.core = core;
  const s: Solid = { id: 'wall', c: { x: 0, y: 3.4, z: face + 1 }, h: { x: 27, y: 4.6, z: 1 }, yaw: 0 };
  build(wall, s, r, { course: 0.75, long: 1.7, face: front }); // Above that it is a ruin against the sky, and lower to either side.
  for (let i = 0; i < 34; i++) { const w = 27 / 34, u = -27 + w * (2 * i + 1), h = (6.5 * Math.pow(noise(u * 0.3, 4, 1), 1.4) + 1.5 + noise(u * 2.1, 9, 3) * 0.7) * Math.min(1, (27 - Math.abs(u)) / 9); if (h > 0.3) build(wall, { id: 'wall', c: { x: u, y: 8 + h / 2, z: s.c.z }, h: { x: w, y: h / 2, z: s.h.z - 0.05 }, yaw: 0 }, r, { course: 0.62, long: 1.2, ruin: 0.07, face: front }); }
  for (const [q, m, cast] of [[wall, M.masonry(), false], [front, M.coursed(), false], [core, M.masonry(), true]] as const) { if (q.empty) continue; const o = new Mesh(q.geometry(), m); o.castShadow = cast; o.receiveShadow = true; g.add(o); }
  const dark = new Mesh(new PlaneGeometry(K.wide - K.foot * 2 + 1.4, 7), new MeshBasicMaterial({ color: 0x020202, fog: false })); dark.position.set(0, 3.4, face - 0.4); dark.rotation.y = Math.PI; g.add(dark);
  if (has('kennel')) g.add(new Copies('kennel', [stood('kennel', [0, -0.15, face - 1.5], [K.wide, K.high, K.deep], Math.PI)], { grey: 0.45, tint: [1.15, 1.2, 1.2], foot: 0.9, grain: 1.2 }, 26));
  if (has('bones')) g.add(new Copies('bones', ([[-6.6, 60.6, 1.3, 0.4], [7, 61, 1.5, 2.1], [-11, 57, 1.1, 4], [10.5, 54, 1.3, 5.2]] as const).map(([x, z, k, yaw]) => stood('bones', [x, -0.04, z], [2.3 * k, 0.62 * k, 1.8 * k], yaw)), { grey: 0.35, tint: [1, 1, 0.95], rough: 0.8 }, 12, false));
  // Thick about the way out, thinner on either hand; the way itself is left open.
  const lie: Lying[] = []; for (let i = 0; i < 400 && lie.length < 70; i++) { const side = r() < 0.5 ? -1 : 1, x = side * (2.6 + 24 * r() ** 1.7), z = 47 + r() * 15; if (Math.abs(x) < 7 && z > 60 || lie.some(b => Math.hypot(b.x - x, b.z - z) < 1.3)) continue; lie.push({ x, y: 0.02, z, yaw: r() * 6.283, s: 0.92 + r() * 0.2, pose: 0 }); }
  if (sculpted()) g.add(new Strewn(lie)); g.userData.ready = M.ready(); return g;
}
