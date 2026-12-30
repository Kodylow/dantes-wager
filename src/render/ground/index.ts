import { BufferAttribute, BufferGeometry, Color, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshStandardNodeMaterial, Matrix4, Quaternion, Vector3, Euler } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Level, Solid } from '../../sim/types.ts';
import { rng } from '../../sim/math.ts';
import { overlay, type Scanned } from '../skins/scans.ts';
import { lay, type Amount, type Clear } from './lay.ts';
import { mx_noise_float } from '../noise.ts';
type N = any; const { attribute, float, mix, positionWorld, smoothstep, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>;

/** What gathers in each circle: the colour and scan of the banks, the colour of the stones, and how much. */
interface Kind extends Partial<Amount> { bank: number; scan: Scanned; stone: number; /** Solids, by id, that neither carry nor gather dirt. */ bare?: string[]; clear?: Clear }
/** Floors that stay clean: decks, plates, living things, and what is not ground at all. */
const BARE = ['bark', 'iron', 'flesh', 'ward', 'weight'];
const KINDS: Record<string, Kind> = {
  wood: { /* The first clearing's floor heaps itself against its trunks (props/wood/land.ts). */ clear: [[0, -28, 80, 120]], bank: 0x44392a, scan: 'earth', stone: 0x5e5244, high: 0.7 },
  gate: { bank: 0x3f4245, scan: 'earth', stone: 0x6c7074 },
  limbo: { bank: 0x3b3a44, scan: 'earth', stone: 0x565663, high: 0.35 },
  lust: { bank: 0x46484c, scan: 'earth', stone: 0x6b6e74, high: 0.6 },
  gluttony: { bank: 0x2c211a, scan: 'earth', stone: 0x4b4238, high: 0.5, stones: 1.2 },
  avarice: { bank: 0x453527, scan: 'earth', stone: 0x7a5a38, stones: 1, strewn: 0.08 },
  styx: { bank: 0x2a2530, scan: 'earth', stone: 0x4a4450, high: 0.45 },
  dis: { bank: 0xb4c8d6, scan: 'sand', stone: 0x55565c, },
  heresy: { /* His bed is a fire, not a floor. */ clear: [[-10, -299, 9.5, 4.5]], bank: 0x4a3a34, scan: 'sand', stone: 0x5c4c46 },
  violence: { /* River, wood and sand are places with a ground of their own (props/violence); and the brook where it runs on to the pit. */ clear: [[0, -359, 140, 194], [-16, -484, 2.8, 92]], bank: 0x86503f, scan: 'earth', stone: 0x6a4234 },
  malebolge: { bare: ['s19'], bank: 0x54483f, scan: 'earth', stone: 0x62605c },
  cocytus: { bank: 0xc2d4e0, scan: 'sand', stone: 0x5b6c7c, stones: 0.8 },
};

/** Banks of dirt against every wall and stones strewn about, for the levels named above. `userData.tick` hides what is far. */
export function ground(l: Level, moving: Set<string>): Group | null {
  const K = KINDS[l.id]; if (!K) return null; const g = new Group(); g.name = 'ground';
  const bare = new Set([...moving, ...(K.bare ?? [])]), floor = (s: Solid) => !BARE.includes(s.skin ?? 'rock'), cells = lay(l, bare, { high: 0.55, stones: 1.7, strewn: 0.2, big: 0.3, ...K }, floor, K.clear);
  const dirt = new MeshStandardNodeMaterial(), rock = new MeshStandardNodeMaterial(); dirt.roughness = rock.roughness = 0.95; dirt.name = 'ground:bank'; rock.name = 'ground:stone';
  const slow = mx_noise_float(positionWorld.mul(0.6)).mul(0.5).add(0.5), c = (h: number) => TSL.uniform(new Color(h)) as N;
  dirt.colorNode = c(K.bank).mul(slow.mul(0.5).add(0.72)); rock.colorNode = c(K.stone).mul(mx_noise_float(positionWorld.mul(1.7)).mul(0.35).add(0.95));
  overlay(dirt, K.scan, { size: 1.6, deep: 1.3 }); overlay(rock, 'rock', { size: 0.9, travels: false });
  // The thin edge breaks up into crumbs, so that no line shows where bank meets floor.
  const flat = vec3(positionWorld.x, 0, positionWorld.z), crumbs = mx_noise_float(flat.mul(7)).mul(0.3).add(mx_noise_float(flat.mul(31)).mul(0.3)).add(0.5); dirt.opacityNode = mix(float(1), crumbs, smoothstep(0.2, 0.75, attribute('edge', 'float'))).sub(smoothstep(0.75, 1, attribute('edge', 'float')).mul(0.5)); dirt.alphaTest = 0.42;
  const dent = (detail: number) => {
    const r = rng(31), s = new IcosahedronGeometry(1, detail), P = s.getAttribute('position'), cuts = Array.from({ length: 7 }, () => new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize());
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); for (const d of cuts) { const k = v.dot(d) - 0.62; if (k > 0) v.addScaledVector(d, -k * 0.95); } P.setXYZ(i, v.x, v.y, v.z); } s.computeVertexNormals(); return s;
  }, v = new Vector3(), block = dent(1), crumb = dent(0);
  const M = new Matrix4(), q = new Quaternion(), e = new Euler(), size = new Vector3(), parts: { o: Mesh; x: number; z: number; far: number; from: number }[] = [];
  for (const cell of cells) {
    const add = (o: Mesh, far: number, from = 0) => { o.receiveShadow = true; o.matrixAutoUpdate = false; o.visible = false; g.add(o); parts.push({ o, x: cell.x, z: cell.z, far, from }); };
    if (cell.bank.ix.length) { const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(cell.bank.p), 3)); b.setAttribute('edge', new BufferAttribute(new Float32Array(cell.bank.edge), 1)); b.setIndex(cell.bank.ix); b.computeVertexNormals(); add(new Mesh(b, dirt), 52); }
    // Blocks throw shadows close by, and stand in for themselves with fewer sides further off; crumbs are only seen near.
    for (const [list, shape, from, far, cast] of [[cell.stones.filter(t => t.r > 0.09), block, 0, 24, true], [cell.stones.filter(t => t.r > 0.09), crumb, 24, 44, false], [cell.stones.filter(t => t.r <= 0.09), crumb, 0, 26, false]] as const) {
      if (!list.length) continue; const s = new InstancedMesh(shape, rock, list.length);
      list.forEach((t, i) => { e.set((i * 0.37) % 0.5, t.turn, (i * 0.61) % 0.5); s.setMatrixAt(i, M.compose(v.set(t.x, t.y + t.r * t.squash * 0.6, t.z), q.setFromEuler(e), size.set(t.r, t.r * t.squash, t.r * (0.7 + (i % 5) * 0.12)))); }); s.castShadow = cast; s.computeBoundingSphere(); add(s, far, from);
    }
  }
  g.userData.tick = (_t: number, _dt: number, sim: { player: { p: { x: number; z: number } } }) => { const p = sim.player.p; for (const a of parts) { const d = Math.hypot(a.x - p.x, a.z - p.z); a.o.visible = d >= a.from && d < a.far; } };
  return g;
}
