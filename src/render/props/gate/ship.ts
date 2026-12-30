import { Group, Mesh, MeshStandardNodeMaterial, TorusGeometry, Vector3, type BufferGeometry, type Matrix4 } from 'three/webgpu';
import { PLAN } from '../../../levels/gate.ts';
import { Copies, has, stood } from '../pieces.ts';
import { matter } from './matter.ts';
import { finish, merge, tube } from './shape.ts';

/* What makes the sim's boxes a ship (3.82, 3.109-111): bowed oarsmen carved under the after castle, a procession of the dead along its brink, ribs, shrouds and lashings. None of it can be stood on or walked into: it hangs above a man's head, lies flat, or keeps outside the rail. */
const H = PLAN.boat, FACE = -371.95;
/** A rope from here to there, hanging a little. */
export function rope(a: Vector3, b: Vector3, r: number, slack = 0.03, n = 9): BufferGeometry {
  const l = a.distanceTo(b); return tube(Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * l * slack, a.z + (b.z - a.z) * u, r] as [number, number, number, number]; }), 5);
}
/** Shrouds: from the masthead, spread along the rail, with the rungs tied across them. */
export function shrouds(head: Vector3, x: number, y: number, z0: number, z1: number, n: number, out: BufferGeometry[]) {
  const foot = Array.from({ length: n }, (_, i) => new Vector3(x, y, z0 + (z1 - z0) * i / (n - 1))), at = (i: number, u: number) => head.clone().lerp(foot[i]!, u).add(new Vector3(0, -Math.sin(u * Math.PI) * 0.14, 0));
  for (const f of foot) out.push(rope(head, f, 0.04, 0.012));
  for (let u = 0.3, k = 0; u < 0.95; u += 0.045, k++) for (let i = 0; i < n - 1; i++) if ((k * 7 + i * 5) % 11) out.push(rope(at(i, u), at(i + 1, u), 0.022, 0.05, 4));
}
/** A turn of rope about a squared mast, from one height to another. */
export function lashing(x0: number, x1: number, z0: number, z1: number, y: number, turns: number, rand: () => number, out: BufferGeometry[]) {
  const e = 0.17, c: [number, number][] = [[x0 - e, z0 - e], [x1 + e, z0 - e], [x1 + e, z1 + e], [x0 - e, z1 + e]], p: [number, number, number, number][] = [];
  for (let i = 0; i <= turns * 4; i++) { const [x, z] = c[i % 4]!; p.push([x, y + i * 0.028 + (rand() - 0.5) * 0.02, z, 0.058]); } out.push(tube(p, 5));
}
export function ship(rand: () => number): Group {
  const g = new Group(), wood: BufferGeometry[] = [], ropes: BufferGeometry[] = [], iron: BufferGeometry[] = [];
  // Ribs climb the face of the castle and bend out under its brink.
  for (const x of [-72.6, -68.6, -64.8, -60.2, -53.9, -50.9, -47.4]) wood.push(tube([[x, H.deck + 2.6, FACE + 0.02, 0.1], [x, H.deck + 3.4, FACE + 0.1, 0.26], [x + 0.04, H.deck + 6.5, FACE + 0.2, 0.28], [x, H.castle - 1.6, FACE + 0.5, 0.3], [x, H.castle - 0.35, FACE + 0.95, 0.26], [x, H.castle - 0.1, FACE + 1.02, 0.08]], 7));
  if (has('atlas-a', 'atlas-b', 'frieze-a', 'frieze-b')) {
    const oak = { tint: [0.3, 0.255, 0.21] as [number, number, number], grey: 0.35, grain: 1.8, open: true }, foot = H.deck + 3.5, tall = H.castle - 0.9 - foot, set: Record<string, Matrix4[]> = { 'atlas-a': [], 'atlas-b': [], 'frieze-a': [], 'frieze-b': [] };
    [-70.6, -66.7, -52.4, -49.1].forEach((x, i) => set[i % 2 ? 'atlas-b' : 'atlas-a']!.push(stood(i % 2 ? 'atlas-b' : 'atlas-a', [x, foot, FACE + 0.55], [3.1, tall, 1.7], 0)));
    for (let i = 0; i < 5; i++) set[i % 2 ? 'frieze-b' : 'frieze-a']!.push(stood(i % 2 ? 'frieze-b' : 'frieze-a', [H.x - 10.4 + i * 5.2, H.castle - 0.96, FACE + 0.22], [5.2, 0.94, 0.5], 0));
    for (const n in set) g.add(new Copies(n, set[n]!, oak, 16, false));
  }
  // The two masts: lashed where their timbers meet, and held to the rail.
  for (const y of [-48.2, -45.6, H.mast - 0.9]) lashing(-69.5, -66.5, -353, -350, y, 6, rand, ropes);
  for (const y of [-48.6, -46.4, -44.6, -41.5, -38.4, -35.4]) lashing(-51.4, -48.4, -353.4, -350.4, y, 6, rand, ropes);
  shrouds(new Vector3(-69.4, -26, -352.2), H.x - H.half - 0.75, H.deck + 1.2, -345.5, -361, 6, ropes);
  shrouds(new Vector3(-48.6, -34.6, -352), H.x + H.half + 0.75, H.deck + 1.2, -346, -360, 6, ropes);
  for (const [a, b] of [[[-69.4, -25.4, -352.2], [H.x, -21, -388]], [[-69.4, -25.4, -352.2], [H.x, -47.8, -323.4]], [[-48.6, -34.4, -352.4], [H.x, -48, -323.4]], [[-69.4, -26, -352.2], [-48.6, -33, -352.2]]] as [number, number, number][][]) ropes.push(rope(new Vector3(...a!), new Vector3(...b!), 0.06, 0.05, 16));
  // Rags and ends that hang from the stays, and turns of rope flat on the planks by the rail.
  for (let i = 0; i < 16; i++) { const u = 0.1 + rand() * 0.8, x = -69.4 + u * 20.8, y = -26 - u * 7 - Math.sin(u * Math.PI) * 1.1; ropes.push(rope(new Vector3(x, y, -352.2), new Vector3(x + (rand() - 0.5), y - 1 - rand() * 3, -352.2 + (rand() - 0.5)), 0.03, 0.02, 4)); }
  for (const [x, z] of [[-70.4, -339], [-49.2, -336.5], [-71, -366], [-48.4, -363.5]]) for (let k = 0; k < 5; k++) { const t = new TorusGeometry(0.3 + k * 0.1, 0.05, 5, 22); t.rotateX(Math.PI / 2); t.translate(x! + (rand() - 0.5) * 0.04, H.deck + 0.05, z!); ropes.push(finish(t, 0.8)); }
  // Two hatches with their gratings, level with the deck: what is below has no light.
  for (const [x, z] of [[-60.5, -338], [-60, -357]] as const) { for (let i = -4; i <= 4; i++) { iron.push(tube([[x + i * 0.4, H.deck + 0.012, z - 1.7, 0.035], [x + i * 0.4, H.deck + 0.012, z + 1.7, 0.035]], 4), tube([[x - 1.7, H.deck + 0.012, z + i * 0.4, 0.035], [x + 1.7, H.deck + 0.012, z + i * 0.4, 0.035]], 4)); } for (const s of [-1, 1]) wood.push(tube([[x + s * 1.8, H.deck - 0.08, z - 1.9, 0.14], [x + s * 1.8, H.deck - 0.08, z + 1.9, 0.14]], 6), tube([[x - 1.9, H.deck - 0.08, z + s * 1.8, 0.14], [x + 1.9, H.deck - 0.08, z + s * 1.8, 0.14]], 6)); }
  const hemp = new MeshStandardNodeMaterial({ color: 0x1d1812, roughness: 0.95 });
  for (const [gs, m] of [[wood, matter('hull')], [ropes, hemp], [iron, matter('iron')]] as const) { const o = new Mesh(merge([...gs]), m); o.castShadow = o.receiveShadow = true; g.add(o); }
  return g;
}
