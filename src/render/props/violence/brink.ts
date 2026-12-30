import { BoxGeometry, BufferAttribute, Group, Matrix4, Mesh, type BufferGeometry } from 'three/webgpu';
import { Y } from '../../../levels/violence/places.ts';
import { FOOT, STACKS } from '../../../levels/violence/brink.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from './land.ts';
import { MATTER } from './mats.ts';
import { Copies, dress, has, joined, stood, type Dress } from '../pieces.ts';

/** The edge of the abyss: broken cliff under the lip, the stacks that stand out of the dark before it, a Harpy's nest on the two highest, and a foot of baked clay, broken off one like the Old Man of Crete (14.110). The foot and the nests are ours. */
const ROCK: Dress = { grey: 0.55, tint: [0.92, 0.86, 0.86], grain: 1.6 };
/** The heart of a stack, and its floor: a block whose edges have crumbled. */
function core(x: number, top: number, z: number, w: number, d: number): BufferGeometry {
  const g = new BoxGeometry(w - 0.2, 48, d - 0.2, 14, 24, 14), p = g.attributes.position as BufferAttribute, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y0 = p.getY(i), Z = p.getZ(i), rim = Math.max(Math.abs(X) / w, Math.abs(Z) / d) * 2, n = noise((x + X) * 0.7, Y0 * 0.5, (z + Z) * 0.7), k = 1 - Math.max(0, n) * 0.09 * (rim > 0.95 ? 1 : 0); p.setXYZ(i, x + X * k, top - 24 + Y0 - (Y0 > 23.9 && rim > 0.95 ? 0.12 + Math.abs(n) * 0.35 : Y0 > 23.9 ? Math.abs(n) * 0.05 : 0), z + Z * k); const v = 0.45 + 0.55 * Math.max(0, (Y0 + 24) / 48); c.set([v, v, v], i * 3); }
  g.setAttribute('color', new BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
export function brink(rand: () => number): Group {
  const o = new Group(); if (!has('cliff-a', 'cliff-b', 'foot', 'nest')) return o;
  const a: Matrix4[] = [], b: Matrix4[] = [], r = (s: number) => (rand() - 0.5) * s;
  // Under the lip, lower than the floor by a step, so that nobody takes the ledge for ground.
  for (let i = 0; i < 9; i++) { const x = -32 + i * 8; a.push(stood('cliff-a', [x + r(1), i % 2 ? Y.verge + 0.08 : Y.verge - 0.5 - rand() * 0.5, (i % 2 ? -571.6 : -571.9) + r(0.3)], [9.6, 6 + r(1.4), 4.4], r(0.24) + (i % 2) * Math.PI, true)); b.push(stood('cliff-b', [x + 3 + r(1.5), Y.verge - 5.6 + r(1), -571 + r(0.6)], [10, 15 + r(4), 4.6], r(0.2) + (i % 2) * Math.PI, true)); }
  // Each stack is faced on its four sides, wider as it goes down.
  for (const [, x, up, z, w, d] of STACKS) for (let k = 0; k < 4; k++) {
    const q = k * Math.PI / 2 + r(0.12), side = k % 2 ? w : d, wide = (k % 2 ? d : w) * 1.2, n = [Math.sin(q), Math.cos(q)]; let top = Y.verge + up + 0.1;
    for (let j = 0; j < 3; j++) { const h = [5, 11, 16][j] + r(1.5), out = side / 2 - 0.15 + j * 0.6; (j ? b : a).push(stood(j ? 'cliff-b' : 'cliff-a', [x + n[0] * out, top - r(0.3), z + n[1] * out], [wide + j * 1.5, h, 2.7 + j * 0.5], q + (j % 2) * Math.PI, true)); top -= h * 0.82; }
  }
  const heart = new Mesh(mergeGeometries(STACKS.map(([, x, up, z, w, d]) => core(x, Y.verge + up, z, w, d)))!, MATTER.rock!()); heart.castShadow = heart.receiveShadow = true; o.add(heart);
  o.add(new Copies('cliff-a', a, ROCK, 16), new Copies('cliff-b', b, ROCK, 12));
  o.add(new Copies('nest', STACKS.filter(s => s[0].startsWith('nest')).map(([, x, up, z], i) => stood('nest', [x + 0.4, Y.verge + up - 0.06, z - 1.1], [6, 0.8, 5.4], i * 2.1)), { grey: 0.2, tint: [1.5, 1.4, 1.3] }, 18));
  const clay = new Mesh(joined('foot', [stood('foot', [FOOT.x, Y.verge - 0.25, FOOT.z], [2.5, 10.4, 9.6], FOOT.yaw, false, [0, 0.05])]), dress('foot', { grey: 0.25, tint: [0.8, 0.74, 0.72], foot: 1.4, grain: 1.1 })); clay.castShadow = clay.receiveShadow = true; clay.name = 'foot of clay'; o.add(clay);
  return o;
}
