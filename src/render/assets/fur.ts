/** Real hair on a beast: its skin drawn again and again, each time a little further out, with only the hairs that reach so far left standing. One draw for all of the layers.
 *  The body's file brings a thin second skin, `pelt`, whose points say how long the hair is there (`_fur`, in units of the body) and which way it lies (`_comb`). tools/assets/greatbeast.py makes both. */
import { BufferAttribute, DataTexture, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, MeshStandardNodeMaterial, RepeatWrapping, RGBAFormat, SkinnedMesh, UnsignedByteType, Vector3, Quaternion, type InterleavedBufferAttribute, type MeshStandardMaterial, type Object3D, type Node, type Texture } from 'three/webgpu';
import { attribute, cameraPosition, dFdx, dFdy, exp2, float, floor, instanceIndex, log2, mix, normalLocal, positionLocal, positionWorld, smoothstep, tangentLocal, texture, transformNormalToView, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';

/** `layers`: near, `strands`: hairs across one breadth of the body's picture, `lay`: 0 stands off, 1 lies flat, `dark`: how dark it is at the root, `gloss`: how much a hair shines along its length. */
export interface Coat { layers: number; strands: number; lay: number; dark: number; gloss: number; tip?: number; /** How strongly the eyes burn. */ eyes?: number }
export const COATS: Record<string, Coat> = {
  wolf: { layers: 26, strands: 620, lay: 0.7, dark: 0.12, gloss: 0.4, tip: 1.0 },
  lion: { layers: 22, strands: 760, lay: 0.75, dark: 0.3, gloss: 0.6, tip: 1.2, eyes: 1.6 },
  leopard: { layers: 14, strands: 1000, lay: 0.85, dark: 0.45, gloss: 1, tip: 1.1, eyes: 0.9 },
};
const SIZE = 512, ACROSS = 84;
let hairs: DataTexture | null = null;
/** Hairs seen from their ends. Red: how far out this point is still hair. Green: a hair's own shade. Blue and alpha: the way to the middle of the lock it belongs to. Repeats without a seam. */
export function strands(): DataTexture {
  if (hairs) return hairs; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, d = new Uint8Array(SIZE * SIZE * 4), cell = SIZE / ACROSS, locks: [number, number, number][] = [], L = 13, wrap = (x: number) => x - Math.round(x / SIZE) * SIZE;
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) locks.push([(i + rnd()) / L * SIZE, (j + rnd()) / L * SIZE, 0.62 + 0.38 * rnd()]);
  const near = (x: number, y: number) => { let best = 1e9, k = 0; for (let q = 0; q < locks.length; q++) { const e = wrap(locks[q][0] - x) ** 2 + wrap(locks[q][1] - y) ** 2; if (e < best) best = e, k = q; } return k; };
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const k = locks[near(x + 0.5, y + 0.5)], o = (y * SIZE + x) * 4; d[o + 1] = 128; d[o + 2] = 128 + Math.max(-127, Math.min(127, wrap(k[0] - x) * 3)); d[o + 3] = 128 + Math.max(-127, Math.min(127, wrap(k[1] - y) * 3)); }
  for (let j = 0; j < ACROSS; j++) for (let i = 0; i < ACROSS; i++) {
    const cx = (i + rnd()) * cell, cy = (j + rnd()) * cell, tall = locks[near(cx, cy)][2] * (rnd() < 0.1 ? 1 : 0.45 + 0.45 * rnd()), shade = 60 + rnd() * 195, r = cell * (0.46 + 0.3 * rnd());
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r; if (q >= 1) continue; const o = (((y + SIZE) % SIZE) * SIZE + (x + SIZE) % SIZE) * 4, h = 255 * tall * (1 - q * q); if (h > d[o]) { d[o] = h; d[o + 1] = shade; } }
  }
  const t = hairs = new DataTexture(d, SIZE, SIZE, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export interface Fur { mesh: SkinnedMesh; /** Once a frame: the hair is left behind by its own speed and stirred by the wind (metres a second, in the world). How many layers are drawn it sees for itself, from the lens that draws it. */ update(dt: number, wind?: Vector3): void }
const here = new Vector3(), eye_ = new Vector3(), go = new Vector3();
/** As whole floats: the file packs them into widths WebGPU has no name for. */
const plain = (a: BufferAttribute | InterleavedBufferAttribute, k: number) => { const f = new Float32Array(a.count * k); for (let i = 0; i < a.count; i++) for (let j = 0; j < k; j++) f[i * k + j] = a.getComponent(i, j); return new BufferAttribute(f, k); };
/** Clothes `pelt` in hair. `picture` is the body's own coat, so each hair has the colour of the skin it stands on. */
export function furred(pelt: SkinnedMesh, picture: Texture, c: Coat): Fur {
  const from = pelt.geometry, g = new InstancedBufferGeometry(); for (const [n, a] of Object.entries(from.attributes)) if (n[0] !== '_') g.setAttribute(n, a); g.setAttribute('tangent', plain(from.getAttribute('_comb'), 3)); g.setAttribute('_fur', plain(from.getAttribute('_fur'), 1)); g.setIndex(from.index); g.instanceCount = c.layers; g.boundingSphere = from.boundingSphere;
  const count = uniform(c.layers), size = uniform(1), blown = uniform(new Vector3()), S = strands();
  const t = float(instanceIndex).add(1).div(count), T = varying(t, 'vFurT'), long = attribute<'float'>('_fur', 'float'), Long = varying(long, 'vFurL');
  const out = normalLocal.normalize(), along = tangentLocal.sub(out.mul(tangentLocal.dot(out))), bend = t.mul(t);   // a hair leaves the skin upright and lies over as it goes
  const m = new MeshStandardNodeMaterial(); m.positionNode = positionLocal.add(out.mul(t.mul(1 - c.lay * 0.55)).add(along.mul(bend.mul(c.lay))).add(blown.mul(bend)).add(vec3(0, -0.16, 0).mul(bend)).mul(long));
  // A hair is never drawn finer than the screen can show: from afar the same coat is drawn with fewer and thicker ones. Left to blur, all hairs come out one height, and in a low sun she looks shorn.
  const k = c.strands / ACROSS, at = uv(), wide = at.mul(k * SIZE), step = log2(dFdx(wide).length().max(dFdy(wide).length()).div(2.4)).max(0), few = floor(step), next = smoothstep(0.35, 0.65, step.sub(few));
  const tuft = (n: Node<'float'>) => { const w = at.mul(k).div(exp2(n)), lock = texture(S, w).level(float(0)).ba.sub(0.502).mul(2 * 127 / 3 / SIZE); return vec4(texture(S, w.sub(lock.mul(T.mul(T).mul(0.42)))).level(float(0)).rg, lock); };
  const hair = mix(tuft(few), tuft(few.add(1)), next), left = hair.r.sub(T);
  m.maskNode = left.greaterThan(0).and(Long.greaterThan(0.0015));
  const root = smoothstep(0, 0.75, T).mul(1 - c.dark).add(c.dark), own = hair.g.sub(0.5).mul(1.25).add(1).mul(texture(S, at.mul(k * 0.13)).g.mul(0.8).add(0.6)), base = texture(picture, at).rgb, grey = base.dot(vec3(0.3, 0.6, 0.1));
  m.colorNode = vec4(mix(base, vec3(grey), 0.15).mul(root).mul(own).mul(mix(float(1), float(c.tip ?? 1.2), T.mul(T))), 1);
  // No two hairs face the same way, so light that rakes the coat catches one and misses the next.
  const over = varying(along, 'vFurA'), up = varying(out, 'vFurU'), across = up.cross(over), lean = hair.g.sub(0.5); m.normalNode = transformNormalToView(up.add(over.mul(lean.mul(1.5))).add(across.mul(hair.b.mul(9).add(lean.mul(hair.a).mul(20))))).normalize();
  m.roughness = 0.95; m.metalness = 0; m.envMapIntensity = 1;
  // Light runs along hair and not across it: brightest where the hair lies square to the light halfway between eye and sun, and through the thin edge against the sky.
  const eye = cameraPosition.sub(positionWorld).normalize(), way = varying(along.normalize(), 'vFurW'), rim = float(1).sub(varying(out, 'vFurN').normalize().dot(eye).abs()).pow(3);
  m.emissiveNode = base.mul(rim).mul(T).mul(0.05 * c.gloss).mul(way.length()); void size; void vec2;
  const mesh = new SkinnedMesh(g, m); mesh.name = 'fur'; mesh.castShadow = false; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.bind(pelt.skeleton, pelt.bindMatrix); let fresh = true; const lag = new Vector3(), was = new Vector3();
  mesh.onBeforeRender = (_r, _s, cam) => { const far = here.setFromMatrixPosition(mesh.matrixWorld).distanceTo(eye_.setFromMatrixPosition(cam.matrixWorld)) / mesh.matrixWorld.getMaxScaleOnAxis(), n = far < 2.2 ? c.layers : far > 40 ? 0 : Math.max(6, Math.round(c.layers * 2.2 / far)); g.instanceCount = n; count.value = Math.max(n, 1); };
  return { mesh, update(dt, wind) {
    mesh.getWorldPosition(here); if (fresh || dt <= 0) { was.copy(here); fresh = false; } go.copy(here).sub(was).divideScalar(Math.max(dt, 1e-3)).multiplyScalar(-0.05); was.copy(here); if (wind) go.addScaledVector(wind, 0.05); if (go.length() > 0.55) go.setLength(0.55);
    lag.lerp(go, 1 - Math.exp(-dt * 7)); blown.value.copy(lag).applyQuaternion(mesh.parent!.getWorldQuaternion(Q).invert());
  } };
}
const Q = new Quaternion();
/** Eyes that hold a light of their own: the blue of the head's roughness picture says where. */
function lit(from: MeshStandardMaterial, k: number): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(); m.name = from.name; m.map = from.map; m.normalMap = from.normalMap; m.roughnessMap = from.roughnessMap; m.roughness = 1; m.metalness = 0; m.vertexColors = from.vertexColors; m.emissiveNode = texture(from.map!, uv()).rgb.mul(texture(from.roughnessMap!, uv()).b).mul(k); return m;
}
/** Dresses a great beast as it came from its file: skin and head get their light, `pelt` its hair. A body without a pelt is left as it is. */
export function dressed(root: Object3D, c: Coat): Fur[] {
  const pelts: SkinnedMesh[] = []; root.traverse(o => { if (!(o instanceof SkinnedMesh)) return; o.frustumCulled = false; if (o.name === 'pelt') { pelts.push(o); o.visible = o.castShadow = false; return; } o.castShadow = o.receiveShadow = o.name !== 'spit'; const m = o.material as MeshStandardMaterial; if (o.name === 'head' && m.roughnessMap) o.material = lit(m, c.eyes ?? 4); });
  return pelts.map(p => { const f = furred(p, (p.material as MeshStandardMaterial).map!, c); p.parent!.add(f.mesh); return f; });
}
