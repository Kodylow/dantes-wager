import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, InstancedMesh, LOD, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, NoColorSpace, type Object3D, Quaternion, SRGBColorSpace, TextureLoader, Vector3, type Texture } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { Solid, V3 } from '../../../sim/types.ts';
import type { Tick } from '../types.ts';
import { mx_noise_float } from '../../noise.ts';
import { overlay } from '../../skins/scans.ts';
import { bedGlow } from './stone-mat.ts';
import { hash } from './stone-geo.ts';
import { CLIFFS, crest } from '../../../levels/malebolge/dress-stone.ts';
import { DEPTH, DITCH, ditch, PITCH_Y } from '../../../levels/malebolge/layout.ts';
import level from '../../../levels/malebolge.ts';
import type { N } from './west-kit.ts';
const { dot, float, luminance, mix, normalMap, positionLocal, positionWorld, sqrt, texture, uv, vec3, vertexColor } = TSL as N;
/** Stones of this level that were drawn from our own words, made into figures (TRELLIS.2) and thinned by figure.py. Each is one shape in two weights, with its own colour and relief. */
export const NAMES = ['crag1', 'crag2', 'pier1', 'pier2', 'shelf1', 'shelf2', 'masonry1', 'masonry2', 'parapet', 'wall1', 'wall2', 'boulder1', 'boulder2', 'boulder3', 'shore1', 'shore2', 'crust', 'font'] as const;
export type Piece = typeof NAMES[number] | 'galley' | 'wing' | 'dragon';
interface Shape { near: BufferGeometry; far: BufferGeometry; /** Its size in metres, and the height of its trodden top: most of it, not its highest crumb. */ x: number; y: number; z: number; lid: number }
const DIR = 'assets/places/malebolge/', shapes = new Map<Piece, Shape>(); let asked: Promise<void> | null = null;
function lid(g: BufferGeometry, x: number, y: number, z: number) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), l: number[] = []; for (let i = 0; i < p.count; i++) if (n.getY(i) > 0.7 && p.getY(i) > y * 0.8 && Math.abs(p.getX(i)) < x * 0.36 && Math.abs(p.getZ(i)) < z * 0.36) l.push(p.getY(i));
  l.sort((a, b) => a - b); return l.length ? l[Math.floor(l.length * 0.6)] : y;
}
/** Packed numbers spread out again, where the file puts them. */
function spread(m: Mesh) {
  const g = new BufferGeometry(); for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) { const a = m.geometry.getAttribute(k); if (!a) continue; const f = new Float32Array(a.count * w); for (let i = 0; i < a.count; i++) for (let j = 0; j < w; j++) f[i * w + j] = a.getComponent(i, j); g.setAttribute(k, new BufferAttribute(f, w)); }
  g.setIndex(m.geometry.index); return g.applyMatrix4(m.matrixWorld);
}
async function fetchOne(name: Piece) {
  const root = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}${name}.glb`)).scene; root.updateMatrixWorld(true); let near: BufferGeometry | null = null, far: BufferGeometry | null = null;
  root.traverse(o => { const m = o as Mesh; if (m.isMesh) { const g = spread(m); if (/far/.test(`${m.name} ${m.parent?.name}`)) far = g; else near = g; } }); if (!near || !far) throw new Error(`no two weights in ${name}`);
  const n = near as BufferGeometry, f = far as BufferGeometry; n.computeBoundingBox(); const b = n.boundingBox!, c = b.getCenter(new Vector3()), s = b.getSize(new Vector3()); for (const g of [n, f]) g.translate(-c.x, -b.min.y, -c.z); shapes.set(name, { near: n, far: f, x: s.x, y: s.y, z: s.z, lid: lid(n, s.x, s.y, s.z) });
}
const fetchPieces = (): Promise<unknown> => asked ??= Promise.all(NAMES.map(n => fetchOne(n).catch(e => console.error(`the stone ${n} could not be fetched`, e)))).then(() => {});
const pics = new Map<string, Texture>(), pic = (f: string, srgb: boolean): Texture => { let t = pics.get(f); if (!t) { t = new TextureLoader().load(`${DIR}${f}.webp`); t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.flipY = false; t.anisotropy = 8; pics.set(f, t); } return t; };
const looks = new Map<string, MeshStandardNodeMaterial>();
/** Its own picture, greyed to the iron of this place, no two of it quite alike, and lit from below by whatever burns in the ditch it stands in. */
/** `rides`: it moves, so its stains are fixed to it and not to the place. */
function look(name: Piece, rides = name === 'galley'): MeshStandardNodeMaterial {
  const key = name + rides, old = looks.get(key); if (old) return old; const m = new MeshStandardNodeMaterial({ metalness: 0.04 }), t: N = texture(pic(name + '-n', false), uv()), sl = t.xy.mul(2).sub(1), c: N = texture(pic(name + '-c', true), uv()).rgb, ao = vertexColor().r.mul(vertexColor().r);
  const P: N = rides ? positionLocal : positionWorld, slow = mx_noise_float(P.mul(0.31)).mul(0.5).add(0.5), own = mx_noise_float(P.mul(0.07)).mul(0.5).add(0.5), stone = mix(vec3(luminance(c)), c, mix(0.25, 0.75, slow)).mul(mix(0.85, 1.35, own)).mul(ao.mul(0.7).add(0.3)).toVar();
  m.colorNode = stone; m.normalNode = normalMap(vec3(sl, sqrt(float(1).sub(dot(sl, sl).min(0.9)))).normalize().mul(0.5).add(0.5)); m.roughnessNode = t.z.mul(0.9).clamp(0.3, 1); m.aoNode = ao.clamp(0.02, 1); m.emissiveNode = bedGlow(stone, ao); if (name === 'galley') { m.colorNode = stone.mul(vec3(2.1, 1.75, 1.45)); overlay(m, 'wood', { travels: true, size: 1.9, deep: 1.1, strong: 0.8, worn: 0.5, dirt: 0.5 }); } looks.set(key, m); return m;
}
/** One standing copy: which stone, where the middle of its foot is, how large each way. */
interface Put { name: Piece; at: Matrix4; x: number; y: number; z: number; /** Half of its greatest length. */ r: number }
let puts: Put[] = []; const Y = new Vector3(0, 1, 0), FACE = new Vector3(0, 0, 1), /** Stood on its head. */ OVER = new Quaternion(0, 0, 1, 0);
const put = (name: Piece, x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number, over = false, roll = 0) => { const s = shapes.get(name)!, turn = new Quaternion().setFromAxisAngle(Y, yaw); if (over) turn.multiply(OVER); if (roll) turn.multiply(new Quaternion().setFromAxisAngle(FACE, roll)); puts.push({ name, at: new Matrix4().compose(new Vector3(x, over ? y + s.y * sy : y, z), turn, new Vector3(sx, sy, sz)), x, y: y + s.y * sy / 2, z, r: Math.hypot(s.x * sx, s.y * sy, s.z * sz) / 2 }); };
/** Whether a solid is drawn as one of these, and as which sort. */
export function sort(s: Solid): 'pillar' | 'shelf' | 'wall' | 'kerb' | null {
  if (s.climb || s.skin !== undefined && s.skin !== 'rock' && s.skin !== 'masonry') return null; const w = s.h.x * 2, d = s.h.z * 2, H = s.h.y * 2, a = Math.min(w, d), b = Math.max(w, d);
  if (H >= 5 && a >= 1.9 && b <= 6.2 && b / a <= 1.7) return 'pillar'; if (H >= 1.4 && H < 5 && a >= 2.3 && b <= 6.5 && b / a <= 1.8) return 'shelf'; if (s.skin === 'masonry' && H >= 2.6 && a >= 0.6 && a < 1.9 && b >= 3) return 'wall'; if (s.skin === 'masonry' && a <= 0.75 && H >= 0.8 && H <= 1.3 && b >= 3) return 'kerb'; return null;
}
function raise(s: Solid, id: number, all: readonly Solid[]) {
  const kind = sort(s), w = s.h.x * 2, d = s.h.z * 2, H = s.h.y * 2, top = s.c.y + s.h.y, foot = s.c.y - s.h.y, pick = (n: number, i = 0) => hash(id, i, 17) > 0.5 ? n : n - 1;
  if (!kind) return;
  if (kind === 'pillar' || kind === 'shelf') {
    const name = (kind === 'shelf' ? ['shelf1', 'shelf2'] : s.skin === 'masonry' ? ['pier1', 'pier2'] : ['crag1', 'crag2'])[pick(1)] as Piece, q = shapes.get(name)!, unit = q.lid * (w + d) / (q.x + q.z), n = Math.max(1, Math.round(H / unit)), grown = 1.05;
    // Laid one on another from the top down, each turned a quarter from the last.
    for (let i = 0; i < n; i++) { const turn = Math.floor(hash(id, i, 23) * 4), odd = turn % 2 === 1, sx = (odd ? d : w) / q.x * grown, sz = (odd ? w : d) / q.z * grown, sy = H / n / q.lid; put(name, s.c.x, top - (i + 1) * H / n, s.c.z, s.yaw + turn * Math.PI / 2, sx, sy, sz); }
    // What is held up by nothing is the head of something that has broken off under it.
    if (!all.some(q => q !== s && Math.abs(s.c.x - q.c.x) < q.h.x + s.h.x * 0.5 && Math.abs(s.c.z - q.c.z) < q.h.z + s.h.z * 0.5 && q.c.y - q.h.y < foot - 0.5 && q.c.y + q.h.y > foot - 1.2)) { const c = shapes.get('crag1')!, long = Math.min(7, 2.2 + (w + d) * 0.55); put('crag1', s.c.x, foot + 0.5 - long, s.c.z, s.yaw + id, w * 0.98 / c.x, long / c.y, d * 0.98 / c.z, true); } return;
  }
  const along = w >= d, brick = 1.55, L = along ? w : d, T = along ? d : w, yaw = s.yaw + (along ? 0 : Math.PI / 2), name = kind === 'kerb' ? 'parapet' : ['masonry1', 'masonry2'][Math.abs(Math.round(s.c.z / 40)) % 2] as Piece, q = shapes.get(name)!, n = Math.max(1, Math.round(L / q.x)), rows = kind === 'kerb' ? 1 : Math.max(1, Math.round(H / q.lid / brick));
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const u = (i + 0.5) / n * L - L / 2, half = hash(id * 31 + i, j, 5) > 0.5; put(name, s.c.x + Math.cos(yaw) * u, foot + j * H / rows, s.c.z - Math.sin(yaw) * u, yaw + (half ? Math.PI : 0), L / n / q.x * 1.07, H / rows / q.lid * (j < rows - 1 ? 1.06 : 1), Math.max(0.7, T / q.z * 1.12)); }
}
/** True when no other stone stands in the way of a thing put at a place. */
const clear = (all: readonly Solid[], own: Solid | null, x: number, y0: number, y1: number, z: number, m: number) => !all.some(q => q !== own && q.c.y + q.h.y > y0 && q.c.y - q.h.y < y1 && Math.abs(x - q.c.x) < q.h.x + m && Math.abs(z - q.c.z) < q.h.z + m);
/** A dike's long flanks: great broken slabs of the living rock, let into the face from under the lip down to the bed. None reaches out as far as a foot could be set. */
function flanks(all: readonly Solid[], s: Solid, id: number) {
  const top = s.c.y + s.h.y, deep = Math.min(DEPTH, s.h.y * 2 - 4), solid = all.filter(q => q.skin !== 'earth');
  for (const e of [-1, 1]) for (let d = 0.1, row = 0; d < deep; row++) {
    const tall = 4.6 + hash(row, id, 51 + e) * 2.6; for (let x = s.c.x - s.h.x + 2 + hash(row, id, 57) * 3, i = 0; x < s.c.x + s.h.x - 2; i++) {
      const a = hash(i, id * 9 + row, 61 + e), b = hash(i, id * 9 + row, 67 + e), c = hash(i, id * 9 + row, 71 + e), w = 6.4 + a * 4.2, name: Piece = b > 0.5 ? 'wall1' : 'wall2', q = shapes.get(name)!, out = 0.2 + c * 0.65 + Math.min(0.5, d * 0.05), z = s.c.z + e * s.h.z, sink = d + b * (row ? 0.9 : 0.35), m = x + w / 2;
      if (clear(solid, s, m, top - sink - tall, top - sink, z + e * 1.2, w * 0.3)) put(name, m, top - sink - tall, z + e * (out - q.z * 0.6), (hash(i, row, id) > 0.5 ? 0 : Math.PI) + (c - 0.5) * 0.12, w / q.x * 1.12, tall / q.y, 1.2, hash(i, row + 9, id) > 0.5); x += w * 0.94;
    } d += tall * 0.86;
  }
}
/** Cliffs that shut the sides of the valley, close by: slabs as large as houses, one leaning over the next.  */
function heights() {
  for (const [n, c] of CLIFFS.entries()) for (const [m, f] of c.floor.entries()) for (let z = f.z0 - 2, i = 0; z > f.z1 - 2; i++) {
    const a = hash(i, n * 20 + m, 101), k = 2 + a * 0.9; for (let j = 0, y = f.y - 3; y < crest(z) + 8; j++) { const b = hash(i * 7 + j, n * 20 + m, 103), name: Piece = b > 0.5 ? 'wall1' : 'wall2', q = shapes.get(name)!, t = k * (0.85 + b * 0.4), h = y - f.y; put(name, c.x + c.e * (q.z * t * 0.5 - 0.2 + b * 0.9 + h * 0.16), y, z - q.x * k * 0.45 + (b - 0.5) * 2, (hash(i, j, n + 31) > 0.5 ? 1 : -1) * Math.PI / 2 + (b - 0.5) * 0.3, k * (1 + hash(i, j, n + 43) * 0.45), t * 1.15, t * (1 + hash(i, j, n + 47) * 0.7), hash(i, j, n + 37) > 0.5, (hash(i, j, n + 41) - 0.5) * 0.75); y += q.y * t * 0.84; }
    z -= shapes.get('wall1')!.x * k * 0.92;
  }
}
/** What has come down: boulders along the foot of the walls, never where the way goes. */
function fallen(all: readonly Solid[], s: Solid, id: number) {
  const top = s.c.y + s.h.y; for (const e of [-1, 1]) for (let x = s.c.x - s.h.x + 3, i = 0; x < s.c.x + s.h.x - 2; i++) {
    const a = hash(i, id, 81 + e), b = hash(i, id, 87 + e), c = hash(i, id, 91 + e), r = 0.35 + a * a * 0.6, z = s.c.z + e * (s.h.z - 0.1 - r * 0.45 - b * 0.5); x += 1.6 + b * 7;
    if (c < 0.25 || !clear(all, s, x, top + 0.1, top + 2, z, r + 0.4) || ROAD().some(p => Math.hypot(p.x - x, p.z - z) < r + 1.6 && Math.abs(p.y - top) < 3)) continue;
    const name = (['boulder1', 'boulder2', 'boulder3'] as const)[Math.floor(c * 2.99)], q = shapes.get(name)!, k = r * 2 / q.x; put(name, x, top - q.y * k * (0.18 + b * 0.2), z, a * 40, k, k * (0.8 + b * 0.4), k);
  }
}
/** The pitch has crusted where it touches stone, and skins of it drift. */
function crusted(all: readonly Solid[]) {
  const d = ditch(5); for (const [z, e] of [[d.za, -1], [d.zb, 1]] as const) for (let x = -350, i = 0; x < 56; i++) { const a = hash(i, 5, 95 + e), b = hash(i, 5, 97 + e); x += 3 + a * 3.5; if (x > 7 - 4 && x < 35) continue; const name = b > 0.5 ? 'shore1' : 'shore2', q = shapes.get(name)!, k = 0.9 + a * 0.7; put(name, x, PITCH_Y - q.y * k * 0.55, z + e * 0.5, (e > 0 ? 0 : Math.PI) + (b - 0.5) * 0.5, k, k, k); }
  for (let i = 0; i < 90; i++) { const x = -345 + hash(i, 6, 1) * 398, z = d.zb + 3 + hash(i, 6, 2) * (DITCH - 6), a = hash(i, 6, 3); if (x > 3 && x < 35 || !clear(all, null, x, PITCH_Y - 1, PITCH_Y + 1, z, 1.5)) continue; const q = shapes.get('crust')!, k = 0.5 + a * 0.9; put('crust', x, PITCH_Y + 0.1 + a * 0.08 - q.y * k, z, a * 50, k, k, k); }
}
/** The way through, for things that must not lie on it. */
let road: V3[] | null = null; const ROAD = () => road ??= level.route.map(r => 'p' in r ? r.p : r) as V3[];
/** Metres at which the heavy one gives way to the light one, and at which nothing is left of it. */
const SWAP = 15, REACH = 150, SHADE = 48;
/** Throws the shadow, in the light shape, for both. */
export const ghost = (() => { const m = new MeshBasicNodeMaterial(); m.colorWrite = m.depthWrite = m.depthTest = false; return m; })();
const DRESS = (s: Solid, i: number, solids: readonly Solid[]) => { raise(s, i, solids); if (s.climb) return; if (s.skin !== 'earth' && s.skin !== 'marble' && s.skin !== 'masonry' && s.h.x > 5 && s.h.z > 5 && s.h.y > 10) flanks(solids, s, i); else if (s.skin === 'earth' && s.h.z > 5) fallen(solids, s, i); };
/** Every stone of `solids` that has a sort, and the dressing of the level's rock. */
export const pieces = (solids: readonly Solid[]) => stand(() => { solids.forEach(DRESS); crusted(solids); heights(); });
/** Round fonts cut in the livid stone (19.13-18), let into the ground to the rim, each `[x, height of the ground, z, turn]`. */
export const fonts = (list: readonly [number, number, number, number][]) => stand(() => { const q = shapes.get('font')!; for (const [x, y, z, yaw] of list) put('font', x, y + 0.24 - q.y, z, yaw, 1, 1, 1); });
/** One figure in its own colours, hung on whatever carries it: `hang` puts it where it belongs, knowing its size. It stands on y = 0, its middle on the axis. */
export function figure(name: 'wing' | 'dragon', hang: (m: Mesh, size: { x: number; y: number; z: number }) => void, copies = 1): Group {
  const g = new Group(); g.userData.ready = fetchOne(name).then(() => { const s = shapes.get(name)!; for (let i = 0; i < copies; i++) { const m = new Mesh(s.near, hide(name)); m.name = `malebolge:${name}`; m.castShadow = m.receiveShadow = true; g.add(m); hang(m, s); } }).catch(e => console.error(`the ${name} could not be fetched`, e)); return g;
}
function hide(name: Piece): MeshStandardNodeMaterial {
  const old = looks.get(name); if (old) return old; const m = new MeshStandardNodeMaterial({ metalness: 0, side: 2 }), t: N = texture(pic(name + '-n', false), uv()), sl = t.xy.mul(2).sub(1), c: N = texture(pic(name + '-c', true), uv()).rgb, ao = vertexColor().r;
  m.colorNode = c.mul(ao.mul(0.6).add(0.4)); m.normalNode = normalMap(vec3(sl, sqrt(float(1).sub(dot(sl, sl).min(0.9)))).normalize().mul(0.5).add(0.5)); m.roughnessNode = t.z.clamp(0.25, 1); looks.set(name, m); return m;
}
/** The ship of Ulysses: one long open galley, drawn whole wherever she can be seen at all. She lies along x, her keel on y = 0. */
export function galley(): Group {
  const g = new Group(); g.userData.ready = fetchOne('galley').then(() => { const s = shapes.get('galley')!, m = new Mesh(s.near, look('galley')); m.name = 'malebolge:ship'; m.castShadow = m.receiveShadow = true; g.add(m); }).catch(e => console.error('the ship could not be fetched', e)); return g;
}
/** Stones that rise, sink or travel. The game draws each as a plain box: these take its place, and are carried as it is. */
const RIDERS = level.solids.filter(s => s.skin === 'masonry' && s.h.x <= 32 && s.h.z <= 3 && s.h.x > 1 && s.h.z > 1 && level.movers?.some(m => m.solid === s.id));
export function riders(): Group {
  const root = new Group(), made = new Map<Solid, LOD>(), gone: Mesh[] = []; let done = false;
  root.userData.ready = fetchPieces().then(() => { if (shapes.size < NAMES.length) return;
    RIDERS.forEach((s, i) => {
      puts = []; const w = s.h.x * 2, d = s.h.z * 2, H = s.h.y * 2, long = w > 7;
      if (long) { const q = shapes.get('masonry1')!, n = Math.round(w / q.x / 1.5), rows = Math.round(H / q.lid / 1.5); for (let a = 0; a < n; a++) for (let b = 0; b < rows; b++) put('masonry1', s.c.x + ((a + 0.5) / n - 0.5) * w, s.c.y - s.h.y + b * H / rows, s.c.z, hash(a, b, 7) > 0.5 ? Math.PI : 0, w / n / q.x * 1.07, H / rows / q.lid * (b < rows - 1 ? 1.06 : 1), d / q.z * 1.04); }
      else raise({ ...s, climb: false, h: { ...s.h, y: Math.max(s.h.y, 0.75) }, c: { ...s.c, y: s.c.y + s.h.y - Math.max(s.h.y, 0.75) } }, i + 900, level.solids.filter(q => q.id !== s.id));
      const kinds = [...new Set(puts.map(p => p.name))], l = new LOD(), all = (heavy: boolean) => { const g = new Group(); for (const name of kinds) { const mine = puts.filter(p => p.name === name), q = shapes.get(name)!, m = new InstancedMesh(heavy ? q.near : q.far, look(name, true), mine.length); mine.forEach((p, j) => m.setMatrixAt(j, p.at)); m.position.set(-s.c.x, -s.c.y, -s.c.z); m.castShadow = name !== 'crag1'; m.receiveShadow = true; m.name = `malebolge:${name}`; m.computeBoundingSphere(); g.add(m); } return g; };
      l.position.set(s.c.x, s.c.y, s.c.z); if (!long) l.addLevel(all(true), 0); l.addLevel(all(false), long ? 0 : SWAP); l.addLevel(new Group(), REACH); made.set(s, l);
    }); });
  root.userData.tick = (() => {
    for (const m of gone) m.visible = false; /* the loading shows everything once, and puts back what it found */ if (done || !made.size) return; done = true; let top: Object3D = root; while (top.parent) top = top.parent; const boxes: Mesh[] = []; top.traverse(o => { if ((o as Mesh).isMesh && o.name.startsWith('solids:')) boxes.push(o as Mesh); });
    for (const m of boxes) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!; for (const [s, mine] of made) if (Math.hypot((b.min.x + b.max.x) / 2 - s.c.x, (b.min.z + b.max.z) / 2 - s.c.z) < 0.3 && Math.abs(b.max.y - s.c.y - s.h.y) < 0.3 && b.max.x - b.min.x < s.h.x * 2 + 1) { m.visible = false; gone.push(m); m.parent!.add(mine); made.delete(s); break; } }
  }) as Tick; return root;
}
/** Whatever `lay` puts down. Only what is near enough and in front of the eye is handed over. */
function stand(lay: () => void): Group {
  const root = new Group(), eye = new Vector3(), dir = new Vector3(), last = [1e9, 0, 0, 0, 0, 0]; let beds: { mine: Put[]; near: InstancedMesh; far: InstancedMesh; dark: InstancedMesh }[] = [], seen = false;
  // Looks out through whatever camera the picture is taken with, scenes too. The sun looks as well, for its shadows, and has no say.
  const probe = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(9), 3)), new MeshBasicNodeMaterial()); probe.frustumCulled = false; probe.userData.tick = (() => {}) as Tick;
  probe.onBeforeRender = (_r, _s, c) => { if (!(c as { isPerspectiveCamera?: boolean }).isPerspectiveCamera) return; eye.setFromMatrixPosition(c.matrixWorld); dir.set(0, 0, -1).transformDirection(c.matrixWorld); seen = true; }; root.add(probe);
  root.userData.ready = fetchPieces().then(() => {
    if (shapes.size < NAMES.length) return; puts = []; lay();
    const all = puts; beds = NAMES.filter(name => all.some(p => p.name === name)).map(name => {
      const mine = all.filter(p => p.name === name), s = shapes.get(name)!, make = (g: BufferGeometry, dark = false) => { const m = new InstancedMesh(g, dark ? ghost : look(name), Math.max(1, mine.length)); m.instanceMatrix.setUsage(DynamicDrawUsage); mine.forEach((p, i) => m.setMatrixAt(i, p.at)); m.frustumCulled = false; m.castShadow = dark; m.receiveShadow = !dark; m.count = mine.length ? 1 : 0; m.name = `malebolge:${name}`; root.add(m); return m; };
      return { mine, near: make(s.near), far: make(s.far), dark: make(s.far, true) };
    });
  });
  const tick: Tick = () => {
    if (!seen || !beds.length || Math.hypot(eye.x - last[0], eye.y - last[1], eye.z - last[2]) < 0.8 && dir.x * last[3] + dir.y * last[4] + dir.z * last[5] > 0.995) return; last.splice(0, 6, eye.x, eye.y, eye.z, dir.x, dir.y, dir.z);
    for (const { mine, near, far, dark } of beds) {
      const facing = mine[0]?.name.startsWith('wall'); /* the rock behind it throws the shadow */ let a = 0, b = 0, c = 0; for (const p of mine) { const x = p.x - eye.x, y = p.y - eye.y, z = p.z - eye.z, l = Math.hypot(x, y, z) - p.r; if (l < SHADE && !facing) dark.setMatrixAt(c++, p.at); if (l > REACH || l > 2 && x * dir.x + y * dir.y + z * dir.z < l * 0.52) continue; if (l < (facing ? SWAP / 2 : SWAP)) near.setMatrixAt(a++, p.at); else far.setMatrixAt(b++, p.at); }
      for (const [m, n] of [[near, a], [far, b], [dark, c]] as const) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
    }
  };
  root.userData.tick = tick; return root;
}
