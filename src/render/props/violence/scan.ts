import { BufferAttribute, DataTexture, DoubleSide, Group, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, TextureLoader, type Light, type Object3D, type Scene, type Texture } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { noiseTexture } from '../../fx/noise.ts';
import { ramp } from '../../elements/gpu.ts';
import { readScan, type Scanned } from '../../skins/scans.ts';
import { tsl, type N } from '../../post/nodes.ts';
const { abs, attribute, cameraViewMatrix, dot, float, lights, mix, normalMap, normalWorldGeometry, positionWorld, sqrt, texture, uv, vec3, vec4 } = tsl;

/** What the scanned places of this level have in common: fetching, the skins of stone, and which lamps reach them. */
export const noise = (p: N): N => texture(noiseTexture(), p);
/** What Blender worked out for a surface of colour `base`, with what burns now: `cold` and `fire` as stored, square roots. */
export type Baked = (base: N, cold: N, fire: N, w: N) => N;
const DIR = 'assets/places/violence/', COURT = 'assets/places/arena/';
const plain = (v: number[]) => { const t = new DataTexture(new Uint8Array([...v, 255]), 1, 1); t.needsUpdate = true; return t; };
const unit = (s: N): N => vec3(s, sqrt(float(1).sub(dot(s, s).min(0.95)))).normalize();

interface Skin { scan?: Scanned; map?: 'boulder' | 'cliff' | 'marble'; tint: [number, number, number]; deep?: number; size?: number; /** The least rough it may be. */ rough?: number }
const SKINS: Record<string, Skin> = { rock: { scan: 'rock', tint: [0.13, 0.115, 0.11], deep: 1.2 }, stone: { scan: 'marble', tint: [0.25, 0.225, 0.2], deep: 1.1, size: 3.1 }, boulder: { map: 'boulder', tint: [0.5, 0.47, 0.48] }, cliff: { map: 'cliff', tint: [0.34, 0.32, 0.34] }, marble: { map: 'marble', tint: [0.5, 0.49, 0.5], rough: 0.52 }, bob: { map: 'marble', tint: [0.5, 0.49, 0.5], rough: 0.52 } };

function stone(m: MeshStandardNodeMaterial, S: Skin, tex: (n: string) => Texture, baked: Baked, ground: number, stain?: (base: N, rough: N, w: N) => [N, N]) {
  const w = positionWorld, B = attribute('color', 'vec4'), slow = noise(w.xz.mul(0.023).add(w.y.mul(0.031))); let base: N, r: N;
  if (S.scan) {
    const N0 = normalWorldGeometry, k = abs(N0).pow(4), q = readScan(S.scan, w, k.div(k.x.add(k.y).add(k.z).max(1e-4)), slow.r, S.size), g = q.g.sub(N0.mul(dot(q.g, N0))).mul(S.deep ?? 1); base = q.c.mul(vec3(...S.tint)); r = q.r; m.normalNode = cameraViewMatrix.mul(vec4(N0.sub(g), 0)).xyz.normalize();
  } else { const nr = texture(tex(`${S.map}-n`), uv()); base = texture(tex(`${S.map}-c`), uv()).rgb.mul(vec3(...S.tint)); r = nr.z; m.normalNode = normalMap(unit(nr.xy.mul(2).sub(1).mul(1.25)).mul(0.5).add(0.5)); }
  // Soot from below, ash on what faces up, and at the foot the sand has drifted and stained it.
  const N1 = normalWorldGeometry, foot = ramp(1.1, 0, w.y.sub(ground).add(noise(w.xz.mul(0.4)).r.sub(0.5).mul(0.9))), ash = ramp(0.6, 1.0, N1.y.add(noise(w.xz.mul(0.31)).r.sub(0.5).mul(0.7)));
  base = base.mul(slow.g.mul(0.7).add(0.62)); base = mix(base, vec3(0.16, 0.12, 0.09), ash.mul(0.35).max(foot.mul(0.6))); r = r.clamp(S.rough ?? 0.3, 1); if (stain) [base, r] = stain(base, r, w); m.colorNode = base; m.roughnessNode = r;
  m.emissiveNode = baked(base, B.rgb, B.a, w);
}


export type Pick = (n: string) => Texture;
const pictures = new Map<string, Promise<Texture>>(), PLAIN: Record<string, number[]> = { c: [90, 85, 80], n: [128, 128, 217], lm: [140, 150, 170], fire: [110, 110, 110] };
const picture = (n: string) => { let p = pictures.get(n); if (!p) pictures.set(n, p = new TextureLoader().loadAsync(`${n.startsWith('cliff') ? COURT : DIR}${n}.webp`).catch(e => { console.error(`${n} could not be fetched`, e); return plain(PLAIN[n.split('-')[1]]); }).then(t => { const k = n.split('-')[1]; t.flipY = false; if (k === 'c') t.colorSpace = SRGBColorSpace; if (k.length === 1) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; } return t; })); return p; };
/**
 * Fetches a place and dresses it. `own` paints the groups that are not stone; `ready` settles when it stands. `light(o)` must be called each
 * frame: once the place is up it gives the stone its lamps, which are the key and every point light, but not the sky, since that is baked.
 */
export function stand(name: string, own: Record<string, (m: MeshStandardNodeMaterial, tex: Pick) => void>, baked: Baked, ground: number, extra: string[] = [], stain?: (base: N, rough: N, w: N) => [N, N]) {
  const root = new Group(), mats: MeshStandardNodeMaterial[] = [], far: Object3D[] = [], parts = new Map<string, Mesh>(); let lit = false;
  const ready = (async () => {
    const names = ['boulder-c', 'boulder-n', 'cliff-c', 'cliff-n', `${name}-lm`, `${name}-fire`, ...extra], [glb, ...pics] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}${name}.glb`), ...names.map(picture)]), tex: Pick = n => pics[names.indexOf(n)];
    glb.scene.updateMatrixWorld(true); glb.scene.traverse(q => {
      const m = q as Mesh; if (!m.isMesh) return; const id = m.name.split(/[._]/)[0]; parts.set(id, m); m.receiveShadow = id !== 'cliff';
      if (id === 'shade') { const g = new MeshBasicNodeMaterial(); g.colorWrite = g.depthWrite = g.depthTest = false; g.shadowSide = DoubleSide; m.material = g; m.castShadow = true; m.receiveShadow = false; return; }
      const s = new MeshStandardNodeMaterial(); s.name = `violence:${name}:${id}`; s.metalness = 0; s.aoNode = float(0.12); mats.push(s); if (own[id]) own[id](s, tex); else stone(s, SKINS[id] ?? SKINS.rock, tex, baked, ground, stain); m.material = s;
    }); root.add(glb.scene);
  })();
  const light = (o: Object3D, more: MeshStandardNodeMaterial[] = []) => {
    if (lit || !mats.length) return; let top: Object3D = o; while (top.parent) top = top.parent; const L: Light[] = []; (top as Scene).traverse(q => { const l = q as Light & { isPointLight?: boolean; isDirectionalLight?: boolean }; if (l.isPointLight || l.isDirectionalLight && l.castShadow) L.push(l); });
    far.push(...top.children.filter(q => { const g = (q as Mesh).isMesh && (q as Mesh).geometry.attributes.position ? (q as Mesh).geometry : null; g?.computeBoundingBox(); const b = g?.boundingBox; return !!b && b.max.x - b.min.x > 900; }));
    for (const m of [...mats, ...more]) { m.lightsNode = lights(L); m.needsUpdate = true; } lit = true;
  };
  return { root, ready, light, /** The far cliffs of Hell, for places whose own smoke hides them. */ far, parts };
}
/** One card, many times over; the shader says where each stands. */
export function card(n: number) { const q = new PlaneGeometry(1, 1), g = new InstancedBufferGeometry(); g.setIndex(q.index); g.setAttribute('position', q.attributes.position as BufferAttribute); g.setAttribute('uv', q.attributes.uv as BufferAttribute); g.instanceCount = n; return g; }

