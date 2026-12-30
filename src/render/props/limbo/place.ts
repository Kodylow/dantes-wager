/**
 * The summit, drawn from scans: the stone, the turf and the light that falls on them. Built by tools/places/limbo.py from the level's own boxes.
 * One fire lights it. Its first strike is live, so that whoever walks there throws a shadow; everything it does afterwards is baked, and so is the cold.
 */
import { BoxGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PointLight, RepeatWrapping, SRGBColorSpace, TextureLoader, type BufferGeometry, type Object3D, type Texture } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { tsl, type N } from '../../post/nodes.ts';
import { mx_fractal_noise_float, mx_noise_float } from '../../noise.ts';
import { ramp } from '../../elements/gpu.ts';
import { H, inMeadow, looks } from '../../../levels/limbo/castle.ts';
const { cameraPosition, cameraViewMatrix, clamp, dot, float, lights, luminance, max, mix, normalMap, normalView, normalWorldGeometry, normalize, positionWorld, pow, reflect, smoothstep, sqrt, texture, uniform, uv, vec2, vec3, vec4 } = tsl;

const DIR = 'assets/places/limbo/', COURT = 'assets/places/arena/';
/** Only what is on this layer throws a shadow from the fire. The rest of the castle is out of its sight, and drawing it six times over would be waste. */
export const CASTS = 3;
/** Where the fire's light comes from. Must agree with FIRE in tools/places/limbo.py. */
export const LAMP = { x: 0, y: H[7] + 8.4, z: 0 }, WARM = new Color(1, 0.6, 0.27), COLD = new Color(0.36, 0.5, 0.86);
/** Candela, and how it falls off: between distance and its square, as a painter would have it. */
export const POWER = 300, FALL = 1.5;
/** How strongly the fire burns now, 1 being steady: shared by every surface it lights. */
export const flicker = uniform(1);
/** What the bake calls 1, in the game's own measure, for the bounce and for the cold. */
const BOUNCE = 0.26, CHILL = 0.3;

/** The one lamp of the summit. Made anew with each level, and wanted by every material on it. */
let lamp: PointLight | undefined;
export function kindle(): PointLight {
  const l = lamp = new PointLight(WARM, POWER, 0, FALL); l.position.set(LAMP.x, LAMP.y, LAMP.z); l.castShadow = true; const s = l.shadow; s.mapSize.set(1024, 1024); s.camera.near = 0.5; s.camera.far = 60; s.camera.layers.set(CASTS); s.bias = -0.003; s.normalBias = 0.06; s.radius = 4; s.autoUpdate = false; s.needsUpdate = true; return l;
}
export const byFire = () => lights([lamp!]);

// ---- files, each fetched once ----
const tl = new TextureLoader(), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), had = new Map<string, Promise<Texture>>();
/** Kept from one visit to the next: the level is short, and a second look should not wait. */
export function tex(path: string, o: { srgb?: boolean; wrap?: boolean } = {}): Promise<Texture> {
  let p = had.get(path); if (!p) had.set(path, p = tl.loadAsync(path).then(t => { t.flipY = false; if (o.srgb) t.colorSpace = SRGBColorSpace; if (o.wrap !== false) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; } return t; })); return p;
}
export const pair = (dir: string, n: string) => Promise.all([tex(`${dir}${n}-c.webp`, { srgb: true }), tex(`${dir}${n}-n.webp`)]);
export const model = (n: string) => loader.loadAsync(`${DIR}${n}.glb`).then(g => { g.scene.updateMatrixWorld(true); return g.scene; });
export const place = DIR;

// ---- what the light has done before the frame begins ----
/** Baked light at a place in a picture: white it would give back, in the game's measure. */
export const baked = (lm: Texture, at: N): N => { const q = texture(lm, at).rg, f = q.x.mul(q.x), c = q.y.mul(q.y); return vec3(WARM.r, WARM.g, WARM.b).mul(f.mul(BOUNCE)).mul(flicker).add(vec3(COLD.r, COLD.g, COLD.b).mul(c.mul(CHILL))); };
/** The same for something that moves about: by how far it is from the fire. */
export const guessed = (at: N): N => { const d = at.sub(vec3(LAMP.x, LAMP.y, LAMP.z)).length(); return vec3(WARM.r, WARM.g, WARM.b).mul(ramp(46, 4, d).mul(0.16)).mul(flicker).add(vec3(COLD.r, COLD.g, COLD.b).mul(CHILL * 0.55)); };
/** Where a point of the summit lies on the picture of its ground. */
export const S = 25.6;
export const groundAt = (p: N): N => vec2(p.x.add(S).div(2 * S), p.y.add(S).div(2 * S));

interface Look { map: string; dir?: string; scale: number; tint: [number, number, number]; bump?: number; metal?: number; plain?: boolean; rough?: number }
const LOOKS: Record<string, Look> = {
  ashlar: { map: 'ashlar', scale: 2, tint: [0.7, 0.72, 0.8], bump: 1.5 }, stone: { map: 'stone', dir: COURT, scale: 1.7, tint: [0.74, 0.72, 0.72], bump: 1.1 }, paving: { map: 'floor', dir: COURT, scale: 3, tint: [0.95, 0.87, 0.78], bump: 1.4 },
  worn: { map: 'stone', dir: COURT, scale: 1.7, tint: [1.35, 1.2, 1.02], bump: 0.9, rough: 0.75 }, bronze: { map: 'iron', dir: COURT, scale: 1.3, tint: [0.62, 0.42, 0.2], metal: 0.8, bump: 0.8 }, wood: { map: 'iron', dir: COURT, scale: 0.8, tint: [0.32, 0.2, 0.12], bump: 1.2 },
  sky: { map: 'stone', dir: COURT, scale: 1.5, tint: [0.09, 0.13, 0.27], metal: 0.25, bump: 0.5, rough: 0.5 }, line: { map: 'stone', dir: COURT, scale: 1, tint: [1.6, 1.25, 0.7], bump: 0.3 }, earth: { map: 'turf', scale: 2.2, tint: [0.2, 0.36, 0.13], bump: 0.9 },
};
/** One material: scanned colour, slopes and roughness, the baked light, weather running down it and moss creeping up. */
async function dress(name: string, lm: Texture | null): Promise<MeshStandardNodeMaterial> {
  const L = LOOKS[name] ?? LOOKS.stone, [c, n] = await pair(L.dir ?? DIR, L.map), m = new MeshStandardNodeMaterial(); m.name = `limbo:${name}`; const p = uv().div(L.scale), w = positionWorld, nr = texture(n, p), up = normalWorldGeometry.y;
  let base = texture(c, p).rgb.mul(vec3(...L.tint)), slope = nr.xy.mul(2).sub(1).mul(L.bump ?? 1), rough = nr.z.mul(L.rough ?? 1);
  // Laid a second time, larger and turned, so that no bed of it comes round again where the eye can find it.
  if (name === 'ashlar') { const far = texture(c, p.yx.mul(0.37).add(0.31)).rgb; base = base.mul(mix(float(1), luminance(far).mul(2.6).add(0.2), 0.65)); }
  const slow = mx_fractal_noise_float(w.mul(vec3(0.31, 0.4, 0.31)), 3), h = w.y.sub(H[7]);
  if (name === 'earth') {
    // Trodden bare where the companies have gone round the fire for so long.
    const r = w.xz.length(), worn = ramp(1.3, 0.2, r.sub(7.4).abs().add(slow.mul(1.6))).mul(0.7); base = mix(base, vec3(0.16, 0.12, 0.075).mul(luminance(texture(c, p.mul(1.7)).rgb).mul(2).add(0.35)), worn);
  } else if (!L.metal) {
    const streak = mx_noise_float(vec3(w.x.mul(2.3), h.mul(0.16), w.z.mul(2.3))), wet = smoothstep(0.05, 0.6, streak.add(slow.mul(0.5))).mul(ramp(0.4, 0, up.abs()));
    base = base.mul(slow.mul(0.6).add(0.95)).mul(mix(1, 0.62, wet)); rough = mix(rough, rough.mul(0.75), wet);
    // Moss, from the turf upward and wherever a ledge will hold it.
    const moss = smoothstep(0.05, 0.4, slow.mul(0.75).add(ramp(1.5, 0, h).mul(0.62)).add(smoothstep(0.6, 1, up).mul(0.2)).sub(0.22)).mul(smoothstep(0.15, 0.5, luminance(texture(c, p).rgb).oneMinus())).mul(name === 'worn' || name === 'line' ? 0.15 : 0.8); base = mix(base, vec3(0.075, 0.095, 0.03).mul(luminance(texture(c, p).rgb).mul(2.4).add(0.25)), moss);
  }
  // Where the face itself is turned from the fire, no joint in it may catch the light: there is a whole stone in the way.
  slope = slope.mul(ramp(-0.02, 0.3, dot(normalize(normalWorldGeometry), normalize(vec3(LAMP.x, LAMP.y, LAMP.z).sub(w)))).mul(0.8).add(0.2));
  const bn = vec3(slope, sqrt(float(1).sub(dot(slope, slope).min(0.95)))).normalize(); m.normalNode = normalMap(bn.mul(0.5).add(0.5)); m.colorNode = base; m.roughnessNode = clamp(rough, L.metal ? 0.08 : 0.62, 1); m.metalnessNode = float(L.metal ?? 0); m.lightsNode = byFire(); m.shadowSide = DoubleSide; m.envNode = vec3(0); if (name === 'bronze' || name === 'wood') m.side = DoubleSide;
  const sum = lm ? baked(lm, uv(1)) : guessed(w), metal = float(L.metal ?? 0);
  // The fire is broad, and polished things show it as a tall warm shape: worked out from where the mirrored ray would pass.
  const V = normalize(w.sub(cameraPosition)), Nw = normalize(cameraViewMatrix.transpose().mul(vec4(normalView, 0)).xyz), Rr = reflect(V, Nw), F = vec3(LAMP.x, LAMP.y - 1, LAMP.z).sub(w), t = max(dot(F, Rr), 0), miss = F.sub(Rr.mul(t)).div(vec3(1.8, 4.2, 1.8)).length().div(F.length().mul(rough.mul(rough)).mul(0.16).add(1)), f0 = mix(vec3(0.04), base, metal), sheen = f0.add(pow(float(1).sub(dot(Nw, V.negate()).clamp(0, 1)), 5).mul(float(1).sub(rough)).mul(0.6));
  const seen = vec3(WARM.r, WARM.g, WARM.b).mul(ramp(1.4, 0, miss).mul(2.6).div(rough.mul(4).add(1))).mul(flicker).add(sum.mul(0.8));
  m.emissiveNode = base.mul(metal.oneMinus()).mul(sum).add(seen.mul(sheen).mul(lm ? clamp(luminance(sum).mul(14), 0.1, 1) : 0.6)); return m;
}

/** The parts that move, by the name of the solid each one is drawn for. Filled when the files have come. */
export const movable = new Map<string, Object3D>();
export function summit() {
  const g = new Group(); g.position.y = H[7]; movable.clear();
  // Shadows are thrown by a plain double of the place: the boxes themselves, drawn in from their edges.
  const ghost = new MeshBasicNodeMaterial(); ghost.colorWrite = ghost.depthWrite = ghost.depthTest = false; ghost.shadowSide = DoubleSide; const casters = double(ghost); g.add(casters);
  g.userData.ready = (async () => {
    const [scene, ...lms] = await Promise.all([model('limbo'), ...['ground', 'stone', 'crown'].map(n => tex(`${DIR}${n}-lm.webp`, { wrap: false }))]), LM: Record<string, Texture> = { ground: lms[0], stone: lms[1], crown: lms[2] }, mats = new Map<string, Promise<MeshStandardNodeMaterial>>(), jobs: Promise<void>[] = [];
    const roots = [...scene.children]; for (const root of roots) {
      const lm = LM[root.name] ?? null, moves = !lm;
      root.traverse(o => { const m = o as Mesh; if (!m.isMesh) return; const name = (Array.isArray(m.material) ? m.material[0] : m.material).name, id = `${name}:${lm ? root.name : 'moves'}`; if (!lm) (m.geometry as BufferGeometry).deleteAttribute('uv1'); let q = mats.get(id); if (!q) mats.set(id, q = dress(name, lm)); jobs.push(q.then(x => { m.material = x; })); m.receiveShadow = true; m.castShadow = moves; if (moves) m.layers.enable(CASTS); });
      if (moves) movable.set(root.name, root); else g.add(root);
    }
    await Promise.all(jobs);
  })();
  return g;
}
function double(m: MeshBasicNodeMaterial) {
  const parts: BufferGeometry[] = [], put = (g: BufferGeometry, x: number, y: number, z: number, yaw = 0) => { g.rotateY(yaw); g.translate(x, y, z); parts.push(g); };
  for (const l of looks) if (inMeadow(l) && ['dais', 'plinth', 'prism', 'number', 'true', 'stump', 'step', 'altar', 'balcony'].includes(l.style)) { const { c, h, yaw } = l.s, r = l.style === 'number' || l.style === 'true' ? 0.84 : 1; put(new BoxGeometry(2 * h.x * r - 0.06, 2 * h.y - 0.04, 2 * h.z * r - 0.06), c.x, c.y - H[7] - 0.02, c.z, yaw); }
  put(new CylinderGeometry(1.98, 0.8, 0.9, 20), 0, 4.5, 0); const q = new Mesh(mergeGeometries(parts)!, m); q.castShadow = true; q.layers.set(CASTS); return q;
}
