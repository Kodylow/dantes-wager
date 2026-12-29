import { type BufferGeometry, Euler, Group, InstancedMesh, type Material, Matrix4, Mesh, Quaternion, Vector3 } from 'three/webgpu';
import { ALBERIGO, BOCCA, BRANCA, BROTHERS, FALL, HOLE, LAKE, matter, OATHS, polar, yawAt } from '../../../levels/cocytus/plan.ts';
import level, { heads } from '../../../levels/cocytus.ts';
import { rng } from '../../../sim/math.ts';
import { add, cut, egg, type Field, join, limb, noise, type Part, skinField } from './sculpt.ts';
import type { Tick } from '../types.ts';
import { shade, visor } from './matter.ts';
type P3 = [number, number, number];
/** A shade, y = 0 at the collar. `bow` tips the head down; faces are only ever brow, socket and shadow. */
function figure(o: { bow?: number; hair?: number; seed: number; torso?: boolean; arms?: 'cross' | 'down' | 'wide' }): Field {
  const b = o.bow ?? 0, h: P3 = [0, 0.27 - b * 0.06, -b * 0.13], cb = Math.cos(b), sb = Math.sin(b), H = (x: number, y: number, z: number): P3 => [h[0] + x, h[1] + y * cb + z * sb, h[2] - y * sb + z * cb], p: Part[] = [
    add(egg(H(0, 0.05, 0.005), [0.088, 0.115, 0.108]), 0.05), add(egg(H(0, -0.055, -0.035), [0.062, 0.065, 0.066]), 0.06), add(limb([0, 0, 0], H(0, -0.06, 0.02), 0.056, 0.05), 0.05),
    add(limb(H(0, 0.03, -0.1), H(0, -0.03, -0.125), 0.011, 0.018), 0.025), add(limb(H(-0.05, 0.05, -0.086), H(0.05, 0.05, -0.086), 0.014), 0.03), cut(egg(H(0.036, 0.022, -0.1), [0.024, 0.017, 0.03]), 0.02), cut(egg(H(-0.036, 0.022, -0.1), [0.024, 0.017, 0.03]), 0.02), cut(egg(H(0, -0.075, -0.1), [0.026, 0.009, 0.03]), 0.012),
  ];
  for (let i = 0; i < (o.hair ?? 0); i++) { const a = i / (o.hair! - 1) * Math.PI * 1.25 - 0.4, j = noise(i * 2.3, o.seed, 1) * 0.05; p.push(add(limb(H(Math.cos(a) * 0.055, 0.13, Math.sin(a) * 0.06), H(Math.cos(a) * 0.115 + j, -0.08 - Math.abs(j), Math.sin(a) * 0.12), 0.034, 0.014), 0.025)); }
  if (o.torso !== false) {
    p.push(add(limb([-0.17, -0.06, 0.01], [0.17, -0.06, 0.01], 0.07), 0.07), add(egg([0, -0.24, 0.01], [0.175, 0.24, 0.115]), 0.07), add(egg([0, -0.56, 0.015], [0.135, 0.22, 0.095]), 0.08), add(limb([-0.08, -0.72, 0], [-0.09, -1.18, 0.02], 0.085, 0.055), 0.05), add(limb([0.08, -0.72, 0], [0.09, -1.18, 0.02], 0.085, 0.055), 0.05));
    for (const s of [-1, 1]) { const e: P3 = o.arms === 'wide' ? [s * 0.42, -0.2, -0.05] : [s * 0.25, -0.36, 0], w: P3 = o.arms === 'cross' ? [-s * 0.07, -0.24, -0.17] : o.arms === 'wide' ? [s * 0.5, 0.02, -0.16] : [s * 0.22, -0.64, -0.04]; p.push(add(limb([s * 0.2, -0.07, 0], e, 0.052, 0.042), 0.04), add(limb(e, w, 0.042, 0.03), 0.03), add(egg(w, [0.04, 0.05, 0.03]), 0.03)); }
  }
  return join(p);
}
const cache = new Map<string, BufferGeometry>();
const cast = (id: string, f: Field, cell: number, lo: P3 = [-0.6, -1.32, -0.42], hi: P3 = [0.6, 0.56, 0.36]) => { let g = cache.get(id); if (!g) cache.set(id, g = skinField(f, lo, hi, cell, 0.1)); return g; };
const mesh = (g: BufferGeometry, m: Material = shade) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
const set = (o: Mesh, a: number, r: number, y: number, yaw = 0, pitch = 0, roll = 0, s = 1) => { const p = polar(a, r, LAKE + y); o.position.set(p.x, p.y, p.z); o.rotation.set(pitch, yaw, roll, 'YXZ'); o.scale.setScalar(s); return o; };

export function souls(): Group {
  const G = new Group(), near = new Group(), far = new Group(), rand = rng(3133), kinds = [figure({ bow: 0.85, hair: 9, seed: 1, arms: 'cross' }), figure({ bow: 0.6, hair: 0, seed: 2, arms: 'down' }), figure({ bow: 0.15, hair: 7, seed: 3, arms: 'wide' })], coarse = kinds.map((f, i) => cast(`c${i}`, f, 0.072)), specks = kinds.map((f, i) => cast(`s${i}`, f, 0.15));
  G.add(near, far); const put = new Map<string, Matrix4[]>(), stone = level.solids.filter(s => matter.get(s.id) === 'ice' || matter.get(s.id) === 'rock');
  const inside = (x: number, z: number) => stone.some(s => { const dx = x - s.c.x, dz = z - s.c.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return Math.abs(dx * c - dz * n) < s.h.x + 0.5 && Math.abs(dx * n + dz * c) < s.h.z + 0.5; });
  const drop = (zone: string, k: number, x: number, y: number, z: number, e: Euler, s: number) => { const id = `${zone}:${k}:${y < -0.85 ? 'deep' : ''}`; (put.get(id) ?? put.set(id, []).get(id)!).push(new Matrix4().compose(new Vector3(x, LAKE + y, z), new Quaternion().setFromEuler(e), new Vector3(s, s, s))); };
  // Those the player can stumble on: bowed, "as far down as where shame appears" (32.34).
  for (const h of heads) { const p = polar(h.a, h.r); drop(h.a < 175 ? 'caina' : 'antenora', h.a < 175 ? 0 : 1, p.x, 0.36, p.z, new Euler(0, rand() * 6.28, (rand() - 0.5) * 0.2, 'YXZ'), 1.25); }
  // And the thousand beneath the glass (32.70), fewer and stranger as you go in.
  const field = (zone: string, a0: number, a1: number, r0: number, r1: number, n: number, supine: boolean) => { for (let i = 0; i < n; i++) { const a = a0 + rand() * (a1 - a0), r = r0 + rand() * (r1 - r0), p = polar(a, r); if (inside(p.x, p.z)) continue; const k = supine ? 2 : Math.floor(rand() * 3), deep = (supine ? 0.22 : 0.4) + rand() ** 1.7 * 1.5; drop(zone, k, p.x, -deep, p.z, supine ? new Euler(1.45 + rand() * 0.25, rand() * 6.28, 0, 'YXZ') : new Euler((rand() - 0.3) * 1.5, rand() * 6.28, (rand() - 0.5) * 0.9, 'YXZ'), 1.1 + rand() * 0.2); } };
  field('caina', 84, 180, 81, 108, 130, false); field('antenora', 164, 262, 55, 77, 120, false); field('ptolomea', 0, 360, 10, 50, 130, true);
  field('caina', 110, 126, 88, 97, 26, false); field('caina', 144, 178, 84, 96, 34, false); field('antenora', 233, 262, 60, 70, 24, false); field('ptolomea', 256, 304, 14, 46, 60, true);
  for (const [id, ms] of put) { for (const [set, to] of [[coarse, near], [specks, far]] as const) { const m = new InstancedMesh((id.endsWith('deep') ? specks : set)[+id.split(':')[1]], shade, ms.length); ms.forEach((x, i) => m.setMatrixAt(i, x)); m.receiveShadow = true; m.computeBoundingSphere(); to.add(m); } }
  // From the rim the lake is forty metres down, and a rougher cut of the same bodies will do.
  G.userData.tick = ((_t, _dt, sim) => { near.visible = sim.player.p.y < LAKE + 14; far.visible = !near.visible; }) as Tick;
  // The two brothers, breast to breast, their hair grown together (32.41–42).
  const fineA = cast('fa', figure({ bow: 0.45, hair: 13, seed: 7, arms: 'down' }), 0.022), fineB = cast('fb', figure({ bow: 0.55, hair: 11, seed: 11, arms: 'cross' }), 0.022), bald = cast('fc', figure({ bow: 0.7, hair: 0, seed: 5, arms: 'down' }), 0.022), up = cast('fd', figure({ bow: -0.1, hair: 9, seed: 8, arms: 'wide' }), 0.022);
  const y0 = yawAt(BROTHERS.a); G.add(set(mesh(fineA), BROTHERS.a + 0.09, BROTHERS.r, 0.26, y0 + 1.57, 0, 0, 1.3), set(mesh(fineB), BROTHERS.a - 0.11, BROTHERS.r, 0.24, y0 - 1.57, 0, 0, 1.3), set(mesh(bald), BROTHERS.a + 0.3, BROTHERS.r - 1, 0.3, y0 + 2.6, 0, 0, 1.3));
  G.add(set(mesh(fineA), BOCCA.a, BOCCA.r, 0.24, yawAt(BOCCA.a) + 2.3, 0.1, 0, 1.3), set(mesh(bald), BOCCA.a - 2, BOCCA.r - 0.7, 0.28, 1, 0, 0, 1.3), set(mesh(bald), BOCCA.a + 2.6, BOCCA.r - 0.9, 0.2, 4, 0.1, 0, 1.25));
  // "Two frozen in one hole, so that one head a hood was to the other" (32.125–126).
  // Both face the same way: Ruggieri in front and lower, Ugolino's mouth at "where the brain is to the nape united" (32.129).
  const y1 = yawAt(HOLE.a) + 1.57; G.add(set(mesh(bald), HOLE.a + 0.34, HOLE.r + 0.02, 0.04, y1, -0.1, 0.06, 1.3), set(mesh(fineB), HOLE.a, HOLE.r, 0.3, y1 - 0.06, -0.12, -0.05, 1.3));
  G.add(set(mesh(bald), BRANCA.a, BRANCA.r + 1.2, FALL.top + 0.3, yawAt(BRANCA.a) + 0.5, 0, 0, 1.3));
  // Alberigo, face to the dark, with "the manner of a crystal visor" (33.98).
  const y2 = yawAt(ALBERIGO.a), al = set(mesh(up), ALBERIGO.a, ALBERIGO.r, 0.02, y2 + 0.6, 1.4, 0, 1.3), ice = new Mesh(cast('visor', join([add(egg([0.036, 0.29, -0.11], [0.034, 0.024, 0.03]), 0.03), add(egg([-0.036, 0.29, -0.11], [0.034, 0.024, 0.03]), 0.03), add(limb([-0.05, 0.27, -0.1], [-0.08, 0.21, -0.07], 0.012, 0.005), 0.02), add(limb([0.05, 0.27, -0.1], [0.085, 0.2, -0.06], 0.012, 0.005), 0.02)]), 0.008, [-0.12, 0.15, -0.17], [0.12, 0.36, -0.04]), visor); al.add(ice); G.add(al, set(mesh(up), ALBERIGO.a + 3.4, ALBERIGO.r + 1.6, 0, y2 + 2, 1.45, 0, 1.3));
  for (const [a, r] of [[262, 41], [280, 43], [287, 39], [301, 29], [286, 25], [258, 30], [252, 37], [266, 44], ...OATHS.map(o => [o.a, o.r])]) G.add(set(mesh(coarse[2]), a, r, 0, a, 1.45, 0, 1.3));
  return G;
}
