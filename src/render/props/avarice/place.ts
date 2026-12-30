import { Box3, BoxGeometry, BufferAttribute, BufferGeometry, DirectionalLight, DoubleSide, Group, LinearMipmapLinearFilter, LOD, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PointLight, RepeatWrapping, Sphere, SRGBColorSpace, TextureLoader, Vector3, type Camera, type Light, type Object3D, type Texture } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as TSL from 'three/tsl';
import { mx_fractal_noise_float } from '../../noise.ts';
import { UNSEEN } from '../../arena/place.ts';
import { baked as wear, fetchScratches, scratches, worn } from '../../skins/wear.ts';
import level, { STONE } from '../../../levels/avarice.ts';
import type { Tick } from '../types.ts';
import { join } from './geo.ts';

/*
 * The fourth circle in scanned stone: tools/places/avarice.py builds it round the level's own boxes and bakes its light. Near the player the
 * cold shaft is cast live, so that everything that moves throws a shadow; farther off the baked answer to the same question takes over.
 */
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { attribute, clamp, cross, dot, float, length, lights, luminance, max, mix, normalGeometry, normalMap, normalWorldGeometry, positionGeometry, positionWorld, sin, smoothstep, sqrt, texture, time, transformNormalToView, uniform, uv, vec3 } = T;

const DIR = 'assets/places/avarice/', COLD = 2, FIRE = 1.25;
type RGB = [number, number, number];
interface Look { /** Mean lightness of the scan. */ mean?: number; scale: number; tint: RGB; bump: number; metal?: number; /** How much of the wet that runs down these walls it takes. */ wet?: number }
/** Sizes and tints as in tools/places/avarice.py. */
const LOOKS: Record<string, Look> = {
  cliff: { mean: 0.036, scale: 7, tint: [1.7, 1.6, 1.55], bump: 1.5, wet: 1 }, block: { mean: 0.151, scale: 3.2, tint: [0.8, 0.76, 0.72], bump: 1.5, wet: 0.6 }, holds: { mean: 0.26, scale: 2.6, tint: [0.72, 0.72, 0.74], bump: 1.5, wet: 0.2 }, pale: { mean: 0.245, scale: 4, tint: [0.85, 0.8, 0.74], bump: 1.5, wet: 0.7 },
  floor: { mean: 0.07, scale: 5, tint: [0.85, 0.8, 0.76], bump: 1.4, wet: 1 }, timber: { mean: 0.148, scale: 2.4, tint: [0.7, 0.64, 0.58], bump: 1.2 }, gold: { mean: 0.447, scale: 2, tint: [1.15, 0.95, 0.7], bump: 1, metal: 0.8 }, scan: { mean: 0.097, scale: 1, tint: [0.8, 0.76, 0.76], bump: 1.2, wet: 0.6 }, hide: { scale: 1.5, tint: [1.25, 0.95, 0.8], bump: 1.6 }, cloth: { scale: 1.1, tint: [0.5, 0.3, 0.13], bump: 1 },
  iron: { scale: 1.6, tint: [0.5, 0.42, 0.38], bump: 1.2, metal: 0.7 },
};
const loader = new TextureLoader(), cache = new Map<string, Promise<Texture>>(), waiting: Promise<unknown>[] = [];
function picture(name: string, srgb: boolean): Promise<Texture> {
  let p = cache.get(name); if (!p) { cache.set(name, p = loader.loadAsync(`${DIR}${name}.webp`).then(t => { t.flipY = false; if (srgb) t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 8; return t; })); } return p;
}
const maps = (k: string) => Promise.all([picture(`${k}-c`, true), picture(`${k}-n`, false)]);

/** Where the live shadows end: the player, and the way the cold light comes. */
const me = uniform(new Vector3()), key = uniform(new Vector3(level.mood.keyDir.x, level.mood.keyDir.y, level.mood.keyDir.z).normalize());

function dress(m: MeshStandardNodeMaterial, L: Look, c: Texture, n: Texture, live: Light[]) {
  const p = uv().div(L.scale), w = positionWorld, nr = texture(n, p).toVar(), up = normalWorldGeometry.y, B = attribute('color', 'vec4'), cold = B.r.mul(B.r).toVar(), fire = B.a.mul(B.a).toVar();
  const one = texture(c, p).toVar(), other = texture(c, p.add(vec3(0.37, 0.5, 0).xy)).toVar(); let base = one.rgb.mul(vec3(...L.tint)), slope = nr.xy.mul(2).sub(1).mul(L.bump), rough = nr.z;
  // The same scan nine times larger, and one shifted copy that takes over in patches, so that no two stretches of wall agree.
  const patch = smoothstep(-0.06, 0.06, mx_fractal_noise_float(w.mul(0.13).add(31), 2)); base = mix(base, other.rgb.mul(vec3(...L.tint)), patch.mul(0.85)); base = base.mul(luminance(texture(c, p.mul(0.11).add(0.23)).rgb).div(L.mean ?? 0.1).mul(0.75).add(0.3).clamp(0.45, 1.5));
  // The scanned faces were red sandstone. They take the colour of the cliff they are set in, and soot lies on their ledges.
  if (L === LOOKS.scan) base = mix(base, luminance(base).mul(vec3(1.04, 0.98, 0.95)), 0.8).mul(mix(1, 0.4, smoothstep(0.35, 0.8, up)));
  // Slow change over tens of metres breaks the tile. Water has run down the walls in streaks, and left them darker and shining.
  const slow = mx_fractal_noise_float(w.mul(vec3(0.075, 0.11, 0.075)), 3).toVar(); base = base.mul(slow.mul(0.75).add(0.95)).mul(mix(vec3(1.06, 1, 0.92), vec3(0.9, 1, 1.08), smoothstep(-0.3, 0.3, slow)));
  // Edges are rubbed pale and hollows hold dirt, from the scan's own relief and from the shape. How open each point is to the air is in the baked light already.
  const iron = L === LOOKS.iron, shape = wear(), use = worn(base, rough, float(L.metal ?? 0), { mark: mix(one.a, other.a, patch.mul(0.85)), slow: slow.add(0.5), metal: iron, rubbed: L.metal && !iron ? 0.35 : 0.75, shape: { x: shape.x, y: shape.y } }), fine = scratches(uv()); base = use.base; rough = use.rough.add(fine.rough.mul(iron ? 0.25 : 0.1)); slope = slope.add(fine.slope.mul(iron || L.metal ? 0.5 : 0.18));
  if (L.wet) {
    const run = mx_fractal_noise_float(w.mul(vec3(0.42, 0.035, 0.42)), 3), lie = mx_fractal_noise_float(w.mul(vec3(0.16, 0.3, 0.16)).add(7), 3), damp = mix(smoothstep(-0.02, 0.32, run), smoothstep(0, 0.3, lie), smoothstep(0.5, 0.85, up)).mul(L.wet).toVar();
    const flat = smoothstep(0.8, 0.95, up).mul(smoothstep(0.55, 1, damp)); base = base.mul(mix(1, 0.52, damp));
    // What stands proud is already rubbed smooth. Wet as well, it would be a mirror, and single bumps would flash white: a wall never shines more than a wet stone does.
    rough = mix(rough, max(rough.mul(0.6), 0.46), damp); rough = mix(rough, 0.08, flat); slope = slope.mul(mix(1, 0.15, flat));
  }
  // Relief finer than a pixel cannot be seen as shape, so it is seen as dullness instead of as sparks (after Kaplanyan 2016).
  const bend = dot(T.dFdx(slope), T.dFdx(slope)).add(dot(T.dFdy(slope), T.dFdy(slope))), dull = bend.mul(0.5).min(0.18); rough = rough.pow(4).add(dull).sqrt().sqrt();
  m.colorNode = base; m.normalNode = normalMap(vec3(slope, sqrt(float(1).sub(dot(slope, slope).min(0.95)))).normalize().mul(0.5).add(0.5)); m.roughnessNode = clamp(rough, 0.06, 1); m.metalnessNode = use.metal;
  // Baked light: cold with its own blueness, warm with a slow breath in it.
  const beat = sin(time.mul(7.3).add(w.x.mul(0.05))).mul(0.04).add(sin(time.mul(3.1).add(w.z.mul(0.05))).mul(0.05)).add(1), b = B.b.mul(B.b), chill = vec3(float(1).sub(b).mul(0.44), float(1).sub(b).mul(0.56), b).mul(3).mul(cold).mul(COLD), glow = vec3(1, 0.4, 0.11).mul(fire).mul(2.1 * FIRE).mul(beat), sum = chill.add(glow).mul(use.open);
  let own = base.mul(sum).mul(1 - (L.metal ?? 0) * 0.35);
  // Struck coin answers a fire with sparks: a few faces at a time, changing as you move.
  if (L.metal && L.scale === 2) { const g = nr.xy.mul(2).sub(1), V = T.normalize(T.cameraPosition.sub(w)), spark = max(0, dot(T.normalize(vec3(g.x.mul(1.6), 1, g.y.mul(1.6))), T.normalize(V.add(vec3(0.3, 0.9, 0.2))))).pow(60); own = own.add(base.mul(sum).mul(spark).mul(9)); }
  m.emissiveNode = own; m.aoNode = clamp(luminance(sum).mul(1.8), 0.04, 0.8); m.lightsNode = lights(live); m.shadowSide = DoubleSide;
  const off = length(cross(w.sub(me), key)), far = smoothstep(26, 33, off), baked = B.g.mul(B.g);
  // A wall that the light only grazes, or that turns its back, may not catch it on the bumps of its scan: they would stand in the wall's own shade.
  // Nor may the live shadows, which the cliffs do not cast, let light in where the baked ones have none.
  const faces = smoothstep(0.02, 0.3, dot(normalWorldGeometry, key)); m.receivedShadowNode = T.Fn(([s]: N[]) => mix(s.mul(smoothstep(0.01, 0.2, baked)), baked, far).mul(faces)); m.needsUpdate = true;
}

const on2 = (t: Texture, p: N) => [p.zy, p.xz, p.xy].map(q => texture(t, q));
/** Scanned stone, wood or iron for things that move or are made in code: laid on from three sides, lit by the scene's own lights. */
const made = new Map<string, MeshStandardNodeMaterial>();
/** `folds`: the shape carries how open each point is, as vertex colour. */
export function scanned(kind: 'cliff' | 'block' | 'pale' | 'timber' | 'iron' | 'gold' | 'hide' | 'cloth', size = 1, tint: RGB = [1, 1, 1], folds = false): MeshStandardNodeMaterial {
  const id = `${kind}:${size}:${tint}:${folds}`, had = made.get(id); if (had) return had; const m = new MeshStandardNodeMaterial(), L = LOOKS[kind]; m.name = `avarice:${id}`; made.set(id, m);
  waiting.push(maps(kind).then(([c, n]) => {
    const p = positionGeometry.div(L.scale * size), g = normalGeometry, k0 = g.abs().pow(5), k = k0.div(k0.x.add(k0.y).add(k0.z)).toVar(), on = (t: Texture) => [p.zy, p.xz, p.xy].map(q => texture(t, q)), C = on(c), S = on(n), t = (q: N) => q.xy.mul(2).sub(1).mul(L.bump);
    m.colorNode = C[0].rgb.mul(k.x).add(C[1].rgb.mul(k.y)).add(C[2].rgb.mul(k.z)).mul(vec3(...L.tint)).mul(vec3(...tint)).mul(kind === 'gold' ? vec3(1.35, 1.2, 0.95) : vec3(0.72, 0.8, 0.84)); m.roughnessNode = S[0].z.mul(k.x).add(S[1].z.mul(k.y)).add(S[2].z.mul(k.z)).mul(kind === 'gold' ? 0.8 : 1).clamp(0.08, 1); m.metalnessNode = float(L.metal ?? 0); const mark = C[0].a.mul(k.x).add(C[1].a.mul(k.y)).add(C[2].a.mul(k.z)).toVar();
    // The same scan three times larger breaks the repeat. The scan of iron is of painted plate: its paint is read as bare dark metal, rubbed bright here and there, and rust blooms over it in patches.
    if (kind !== 'gold' && kind !== 'hide') {
      const wide = on2(c, p.mul(0.29).add(0.37)), W = luminance(wide[0].rgb.mul(k.x).add(wide[1].rgb.mul(k.y)).add(wide[2].rgb.mul(k.z))).div(L.mean ?? 0.16).toVar();
      if (kind === 'iron') { const raw = C[0].rgb.mul(k.x).add(C[1].rgb.mul(k.y)).add(C[2].rgb.mul(k.z)).toVar(), red = smoothstep(0.35, 0.8, raw.r.sub(raw.b).div(raw.r.add(0.01))).mul(smoothstep(1.5, 0.55, W)).toVar(); m.colorNode = mix(vec3(0.05, 0.052, 0.06).mul(W.mul(0.5).add(0.6)), raw.mul(vec3(0.62, 0.5, 0.46)), red).mul(vec3(...tint)); m.metalnessNode = mix(0.85, 0.05, red); m.roughnessNode = mix((m.roughnessNode as N).mul(0.62).add(0.12), 0.92, red).clamp(0.2, 1); }
      else m.colorNode = m.colorNode!.mul(W.mul(0.6).add(0.4).clamp(0.5, 1.4));
      const use = worn(m.colorNode, m.roughnessNode, m.metalnessNode, { mark, slow: W.mul(0.5), metal: kind === 'iron' }); m.colorNode = use.base.mul(use.open.mul(0.6).add(0.4)); m.roughnessNode = use.rough; m.metalnessNode = use.metal;
    }
    const a = t(S[0]), b = t(S[1]), d = t(S[2]); m.normalNode = transformNormalToView(g.add(vec3(0, a.y, a.x).mul(k.x)).add(vec3(b.x, 0, b.y).mul(k.y)).add(vec3(d.x, d.y, 0).mul(k.z)).normalize()); if (folds) { const o = attribute('color', 'vec4').r.max(0.03); m.aoNode = o; m.colorNode = m.colorNode!.mul(mix(0.25, 1, o)); }
    m.needsUpdate = true;
  }).catch(e => console.error('A scan could not be loaded', kind, e))); return m;
}

/** Old gilding over iron. */
export const GILT = () => scanned('iron', 1, [3.4, 2.2, 0.8]);
/** A scan laid on by its own unwrapping: treasure, and cloth. */
export function wrapped(name: string, o: { metal?: number; tint?: RGB; repeat?: number; torn?: boolean } = {}): MeshStandardNodeMaterial {
  const id = `uv:${name}`, had = made.get(id); if (had) return had; const m = new MeshStandardNodeMaterial(); m.name = `avarice:${id}`; made.set(id, m); if (o.torn) m.side = DoubleSide;
  waiting.push(maps(name).then(([c, n]) => {
    const p = uv().mul(o.repeat ?? 1), a = texture(n, p), s = a.xy.mul(2).sub(1).mul(1.2); m.colorNode = texture(c, p).rgb.mul(vec3(...(o.tint ?? [1, 1, 1]))); m.roughnessNode = a.z.clamp(0.1, 1); m.metalnessNode = float(o.metal ?? 0); m.normalNode = normalMap(vec3(s, sqrt(float(1).sub(dot(s, s).min(0.95)))).mul(0.5).add(0.5));
    // Rot has opened holes in it, and frayed the hem.
    if (o.torn) { const h = mx_fractal_noise_float(vec3(uv().mul(vec3(8, 4.5, 0).xy), 2), 4, 2, 0.36), hem = smoothstep(0.34, 0, uv().y); m.opacityNode = smoothstep(0.02, 0.06, float(0.32).sub(h).sub(hem.mul(0.55))); m.alphaTest = 0.5; m.colorNode = m.colorNode!.mul(mix(0.45, 1.1, smoothstep(-0.3, 0.4, h.negate()))); }
    m.needsUpdate = true;
  }).catch(e => console.error('A scan could not be loaded', name, e))); return m;
}
/** The shapes in a model file, by name. A shape of several materials comes back in as many pieces, named by material. */
const files = new Map<string, Promise<Map<string, { look: string; geometry: BufferGeometry }[]>>>();
export function shapes(file: string) {
  let p = files.get(file); if (!p) files.set(file, p = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}${file}.glb`).then(g => {
    const out = new Map<string, { look: string; geometry: BufferGeometry }[]>(); g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { const q = o as Mesh; if (!q.isMesh) return; const top = q.parent && q.parent !== g.scene && q.parent.type === 'Group' && q.parent.name ? q.parent.name : q.name, geometry = plain(q.geometry).applyMatrix4(q.matrixWorld), list = out.get(top) ?? []; list.push({ look: (q.material as { name: string }).name, geometry }); out.set(top, list); }); return out;
  })); return p;
}
/** Unpacks what the packer squeezed into whole numbers, so that a shape can be moved and joined. */
function plain(g: BufferGeometry): BufferGeometry {
  const o = new BufferGeometry(); if (g.index) o.setIndex(g.index); for (const [k, a] of Object.entries(g.attributes)) { const n = a.itemSize, f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) f[i * n + j] = a.getComponent(i, j); o.setAttribute(k, new BufferAttribute(f, n)); } return o;
}

/** A mesh of some of another's triangles, sharing its points. */
function part(q: Mesh, list: number[]): Mesh {
  const g = q.geometry, p = g.getAttribute('position'), cut = new BufferGeometry(), box = new Box3(), v = new Vector3(); for (const [k, a] of Object.entries(g.attributes)) cut.setAttribute(k, a); cut.setIndex(list); for (const i of list) box.expandByPoint(v.fromBufferAttribute(p, i)); cut.boundingBox = box; cut.boundingSphere = box.getBoundingSphere(new Sphere());
  const o = new Mesh(cut, q.material); o.receiveShadow = true; o.name = q.name; o.position.copy(q.position); o.quaternion.copy(q.quaternion); o.scale.copy(q.scale); q.parent!.add(o); return o;
}
/** Cuts a mesh that goes all round the bowl into four, so that what is behind the player costs nothing. */
function quarter(q: Mesh) {
  const g = q.geometry, ix = g.index!, p = g.getAttribute('position'), cut: number[][] = [[], [], [], []], v = new Vector3(); q.updateMatrix();
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); v.fromBufferAttribute(p, a).applyMatrix4(q.matrix); cut[(v.x > 0 ? 1 : 0) + (v.z > 0 ? 2 : 0)].push(a, b, c); }
  for (const list of cut) if (list.length) part(q, list);
  q.removeFromParent();
}
/** Stone that some places cannot see at all: the bowl lies behind the gate, the gorge below the rim. `when` answers for the eye that is about to draw, so a cut never shows a gap. */
class Sight extends LOD {
  private when: (eye: Vector3) => boolean; private eye = new Vector3();
  constructor(when: (eye: Vector3) => boolean) { super(); this.when = when; }
  override update(c: Camera) { this.eye.setFromMatrixPosition(c.matrixWorld); const on = this.when(this.eye); for (const o of this.children) o.visible = on; }
}
/** Where nothing that lies low in the gorge can be seen, and where nothing on the floor of the bowl can. Measured from the whole route with tools/places/avarice-sight.mjs. */
const ABOVE_GORGE = (e: Vector3) => e.z < -68, IN_BOWL = (e: Vector3) => e.z > -124 && e.z < 92, SHORT_OF_RIM = (e: Vector3) => e.z > -124, LOW = /^gorge-(pale|floor|block|holds|timber)|^gorge-under/, SMALL = /^bowl-(scan|gold)/, FLAT = /^bowl-(floor|holds|timber)/;
/** Cuts off what lies wholly under a line that falls short of every eye in the bowl. */
function under(q: Mesh, y: number) {
  const g = q.geometry, ix = g.index!, p = g.getAttribute('position'), v = new Vector3(), cut: number[][] = [[], []]; q.updateMatrix();
  for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], top = Math.max(...t.map(k => v.fromBufferAttribute(p, k).applyMatrix4(q.matrix).y)); cut[top < y ? 1 : 0].push(...t); }
  cut.forEach((list, k) => { if (list.length) part(q, list).name = k ? 'gorge-under' : q.name; }); q.removeFromParent();
}
/** For what only throws a shadow. */
let ghosted: MeshBasicNodeMaterial | undefined;
export function unseen(): MeshBasicNodeMaterial { if (!ghosted) { ghosted = new MeshBasicNodeMaterial(); ghosted.colorWrite = ghosted.depthWrite = ghosted.depthTest = false; ghosted.shadowSide = DoubleSide; } return ghosted; }
/** Everything that stands still. */
export function place(): Object3D {
  const root = new Group(), ghost = unseen();
  // Dressed stones cast the shadow of their own boxes, a hand's breadth inside the drawn face.
  const boxes = STONE.map(s => new BoxGeometry(Math.max(0.1, s.h.x * 2 - 0.16), Math.max(0.1, s.h.y * 2 - 0.12), Math.max(0.1, s.h.z * 2 - 0.16)).applyMatrix4(new Matrix4().makeRotationY(s.yaw).setPosition(s.c.x, s.c.y, s.c.z)));
  const caster = new Mesh(join(boxes), ghost); caster.castShadow = true; caster.layers.set(UNSEEN); caster.frustumCulled = false; root.add(caster);
  const build = async () => {
    const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}avarice.glb`), looks = new Map<string, MeshStandardNodeMaterial>(), jobs: Promise<void>[] = [], wide: Mesh[] = []; let top: Object3D = root; while (top.parent) top = top.parent;
    const live: Light[] = []; // Lamps that props carry are in the baked light already, or only help the figures; those that follow the player hang from the scene itself.
    top.traverse(o => { if (o instanceof DirectionalLight && o.castShadow || o instanceof PointLight && (o.parent === top || o.userData.stone)) live.push(o as Light); });
    g.scene.traverse(o => {
      const q = o as Mesh; if (!q.isMesh) return; const spare = q.geometry.getAttribute('color_1'); if (spare) { q.geometry.setAttribute('wear', spare); q.geometry.deleteAttribute('color_1'); } const name = (q.material as { name: string }).name; if (name === 'shade') { q.material = ghost; q.castShadow = true; q.layers.set(UNSEEN); return; }
      // Only the crag and the gate stand near the lamp at Plutus's feet; everything else is spared it.
      const crag = q.name.startsWith('crag'), id = crag ? `crag:${name}` : name; let m = looks.get(id); if (!m) { const made = m = new MeshStandardNodeMaterial(); made.name = `avarice:${id}`; looks.set(id, m); jobs.push(maps(name).then(([c, n]) => dress(made, LOOKS[name], c, n, crag ? live : live.filter(l => !l.userData.stone)))); } q.material = m; q.receiveShadow = true; q.castShadow = false; if (q.name.startsWith('bowl') && q.geometry.index!.count > 60000) wide.push(q);
    });
    wide.forEach(quarter); const far = g.scene.children.find(o => o.name === 'gorge-cliff') as Mesh | undefined; if (far) under(far, 72);
    const deep = new Sight(ABOVE_GORGE), small = new Sight(IN_BOWL), flat = new Sight(SHORT_OF_RIM); for (const o of [...g.scene.children]) if (LOW.test(o.name)) deep.add(o); else if (SMALL.test(o.name)) small.add(o); else if (FLAT.test(o.name)) flat.add(o); g.scene.add(deep, small, flat);
    // Walls and carriers that move are built by the shared renderer. They take the same stone as everything round them.
    const swap: Record<string, 'iron' | 'pale' | 'block' | 'timber' | 'cliff'> = { iron: 'iron', marble: 'pale', masonry: 'block', bark: 'timber', rock: 'cliff' };
    top.traverse(o => { const q = o as Mesh, k = q.isMesh && q.name.startsWith('solids:') ? swap[q.name.slice(7)] : undefined; if (k) q.material = scanned(k); });
    await Promise.all([...jobs, ...waiting, fetchScratches()]); root.add(g.scene);
  };
  // The scene has to stand before its lights can be found.
  root.userData.ready = Promise.resolve().then(build); const tick: Tick = (_t, _dt, sim) => { const p = sim.player.p; me.value.set(p.x, p.y, p.z); }; root.userData.tick = tick; return root;
}
