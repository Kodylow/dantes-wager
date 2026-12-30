import { Bone, BufferAttribute, BufferGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute, Group, HemisphereLight, Matrix4, Mesh, MeshStandardNodeMaterial, Skeleton, SkinnedMesh, Sphere, Uint16BufferAttribute, Vector3, type Material, type MeshStandardMaterial } from 'three/webgpu';
import { attribute, color, float, lights, mix, normalLocal, normalMap, normalView, positionLocal, positionViewDirection, sin, smoothstep, texture, time, uniform, uv, vec3 } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { Mood } from '../../../story/types.ts';
import { gore, TEE } from '../../body/sever.ts';
import { closeUp } from '../../body/skin.ts';
import { FILM, filmed } from '../../body/shade.ts';
import { softLamp, type Wide } from '../../shadow.ts';
import { LIPS } from '../../face/controls.ts';
import { Face } from '../../face/face.ts';
import { lipsAt } from '../../face/lips.ts';
import { LAMP, sow, strand, thin, wig } from './strands.ts';

/** Beatrice as Purgatorio 30.31-33 dresses her: a white veil, a wreath of olive, a green mantle, a gown the colour of living flame. Made by graphics-cards/hf/beatrice/bglb2.py in the project files; her face is a living one (render/face).
 *  She stands on her own origin and faces -Z. Her clothes hang on four bones; the wreath and her hair go with the head. */
const HEAD: [number, number, number] = [0, 1.5565, 0], BONES: [string, number, number, number, number][] = [['Hips', 0, 0.95, 0, -1], ['Chest', 0, 1.15, 0, 0], ['Neck1', 0, 1.4835, 0.027, 1], ['Head', ...HEAD, 2]];
const HIPS = 0, CHEST = 1, TOP = 3, clamp = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x, ease = (u: number) => { u = clamp(u); return u * u * (3 - 2 * u); };
/** Which two bones carry a point of a garment, and how much of it the first has. Long hair lies on the breast and turns with the head only above the shoulders. */
function held(part: string, y: number): [number, number, number] {
  if (part === 'wreath' || part === 'tears' || part === 'hair-base') return [TOP, TOP, 1]; if (part === 'veil') return [TOP, CHEST, ease((y - 1.35) / 0.22)];
  if (part === 'hair') return [TOP, CHEST, ease((y - 1.36) / 0.17)]; return [CHEST, HIPS, ease((y - 1) / 0.25)];
}
/** Written out in metres, with its bones: the file keeps it packed. */
function dressed(m: Mesh, part: string) {
  m.updateWorldMatrix(true, false); const src = m.geometry, g = new BufferGeometry(), n = src.getAttribute('position').count, v = new Vector3(), M = m.matrixWorld, P = src.getAttribute('position'), N = src.getAttribute('normal'), p = new Float32Array(n * 3), q = new Float32Array(n * 3), ix = new Uint16Array(n * 4), w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M).toArray(p, i * 3); const [a, b, k] = held(part, v.y); ix[i * 4] = a; ix[i * 4 + 1] = b; w[i * 4] = k; w[i * 4 + 1] = 1 - k; v.fromBufferAttribute(N, i).transformDirection(M).toArray(q, i * 3); }
  g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(q, 3)); g.setAttribute('skinIndex', new Uint16BufferAttribute(ix, 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(w, 4)); g.setIndex(src.index);
  for (const k of ['uv', 'color']) { const a = src.getAttribute(k); if (!a) continue; const s = a.itemSize, f = new Float32Array(n * s); for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) f[i * s + j] = a.getComponent(i, j); g.setAttribute(k, new BufferAttribute(f, s)); } return g;
}
type N = any; // TSL's published types do not follow long chains.
/** How her light answers: the blessed are clothed in it (Par. 5.136), so cloth and hair give back a little more than falls on them. */
const GLOW = uniform(1), WEPT = uniform(0);
function matter(part: string, src: MeshStandardMaterial): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: src.roughness, metalness: src.metalness }), rim = float(1).sub((normalView as N).dot(positionViewDirection).abs()).pow(3) as N, p = positionLocal as N;
  if (part === 'gown') {
    const c = texture(src.map!, uv()) as N, o = texture(src.roughnessMap!, uv()) as N, red = smoothstep(0.02, 0.12, c.r.sub(c.g)) as N; m.colorNode = c.rgb.mul(mix(vec3(1), vec3(0.72, 0.62, 0.62), red)).mul(o.r.mul(0.7).add(0.3)); m.normalNode = normalMap(texture(src.normalMap!, uv())); m.roughnessNode = o.g; m.metalnessNode = o.b; m.emissiveNode = c.rgb.mul(red.mul(0.05).add(0.02)).add(color(0xffb070).mul(rim).mul(0.05)).mul(GLOW);
    const low = smoothstep(0.95, 0, p.y) as N; m.positionNode = p.add(vec3(sin((time as N).mul(0.8).add(p.z.mul(5))), 0, sin((time as N).mul(0.63).add(p.x.mul(6)))).mul(low.mul(low)).mul(0.010));
  } else if (part === 'veil') {
    /* Thin silk: seen through where it faces you, white at every fold. */ m.color.copy(src.color); m.transparent = true; m.depthWrite = true; m.opacityNode = rim.mul(0.5).add(0.62).clamp(0, 0.96); m.emissiveNode = color(0xfff0dc).mul(rim.mul(0.22).add(0.05)).mul(GLOW);
    const low = smoothstep(1.35, 0.5, p.y) as N; m.positionNode = p.add(vec3(sin((time as N).mul(0.9).add(p.y.mul(6)).add(p.x.mul(5))), 0, sin((time as N).mul(0.7).add(p.y.mul(7))).add(1).mul(0.8)).mul(low).mul(0.014));
  } else if (part === 'hair') {
    /* What lies under the strands (strands.ts). Locks: dark between the strands and where they lie close to her neck, gold where they come forward. */ const c = texture(src.map!, uv()) as N, near = smoothstep(0.05, 0.125, (p.xz as N).length()).mul(0.6).add(0.4), gold = c.rgb.pow(0.8).mul(attribute('color', 'vec3')).mul(vec3(0.52, 0.42, 0.32)).mul(near) as N; m.colorNode = gold; m.positionNode = p.sub((normalLocal as N).mul(0.003)); m.opacityNode = c.a; m.alphaTest = 0.4; m.emissiveNode = gold.mul(rim.mul(0.7)).mul(GLOW);
  }
  else if (part === 'wreath' || part === 'gold') m.colorNode = attribute('color', 'vec3'); else m.color.copy(src.color); if (part === 'hair-base') m.color.setRGB(0.30, 0.17, 0.065); if (part === 'hair') m.roughness = 0.6;
  if (part === 'tears') { /* It runs down as far as she has wept. */ const y = (uv() as N).y; m.transparent = true; m.color.set(0xffffff); m.opacityNode = smoothstep(WEPT, (WEPT as N).sub(0.05), y).mul(smoothstep(0, 0.1, y)).mul(rim.mul(0.5).add(0.16)); m.roughness = 0.04; m.metalness = 0; m.depthWrite = false; }
  return m;
}

/** The corners of her mouth are not drawn down as she speaks, and what she says with love keeps a little of the smile. */
const SWEET = LIPS.map(n => n === 'frownL' || n === 'frownR' || n === 'shrugLow' ? 0.15 : n === 'shrugUp' ? 0.5 : 1), WARM = LIPS.map(n => n === 'smileL' ? 0.26 : n === 'smileR' ? 0.22 : 0);

export interface Look { /** Radians: how far the head is turned to her own left, and bowed. */ turn?: number; bow?: number; mood?: Mood; /** What she says, and how many seconds into it she is. */ said?: { key: string; t: number } | null; /** Whom she looks at. */ eyes?: Vector3 | null; /** 0 to 1: how far she has wept. */ weeps?: number; /** 0 to 1: how bright she is. */ glow?: number }
export class Beatrice {
  readonly root = new Group(); face: Face | null = null; private bones: Bone[] = []; private turn = 0; private bow = 0; private t = 0; private fresh = true; private hair: SkinnedMesh | null = null;
  /** Lamps that only she can feel, as the cast has (cine/lights.ts): a lamp for the grass and for Virgil's face stands an arm's length from hers, and would burn it white. */
  private key = new DirectionalLight(0xffe6c8, 4.3); private rim = new DirectionalLight(0xffd69a, 5); private sky = new HemisphereLight(0xfff0dc, 0xa08c6a, 1.25); private lamps = lights([this.key, this.rim, this.sky]);
  /** Both throw true shadows: wreath and hair on her brow, chin on her neck. */
  private wide: Wide[] = [this.key, this.rim].map((l, i) => { l.castShadow = true; const s = l.shadow, c = s.camera; s.mapSize.setScalar(i ? 1024 : 2048); s.bias = -0.0002; c.near = 0.1; c.far = 18.1; c.layers.set(FILM); return softLamp(l, 18, i ? 0.05 : 0.1); });
  constructor() { this.root.name = 'beatrice'; if (typeof document !== 'undefined') void this.fetch().catch(e => console.warn('No Beatrice', e)); }
  private async fetch() {
    const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), at = (f: string) => new URL(`assets/${f}.glb`, new URL(import.meta.env.BASE_URL, document.baseURI)).href, [body, face, combed] = await Promise.all([l.loadAsync(at('body/beatrice')), l.loadAsync(at('face/beatrice')), fetch(at('body/beatrice-hair').replace(/glb$/, 'bin')).then(r => r.ok ? r.arrayBuffer() : null)]);
    const bones = this.bones = BONES.map(([n]) => { const b = new Bone(); b.name = n; return b; }); BONES.forEach(([, x, y, z, up], i) => { const o = up < 0 ? [0, 0, 0] : BONES[up]!.slice(1, 4) as number[]; bones[i]!.position.set(x - o[0]!, y - o[1]!, z - o[2]!); if (up >= 0) bones[up]!.add(bones[i]!); });
    const sk = new Skeleton(bones, BONES.map(([, x, y, z]) => new Matrix4().makeTranslation(-x, -y, -z))), found: Mesh[] = []; body.scene.traverse(o => { if ((o as Mesh).isMesh) found.push(o as Mesh); }); let gown: SkinnedMesh | null = null;
    for (const m of found) { const part = (m.material as MeshStandardMaterial).name, o = new SkinnedMesh(dressed(m, part), matter(part, m.material as MeshStandardMaterial)); o.name = `beatrice-${part}`; o.bind(sk, new Matrix4()); o.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.4); o.castShadow = part === 'gown'; o.receiveShadow = part !== 'tears'; if (part === 'veil') o.renderOrder = 1; if (part === 'tears') o.renderOrder = 2; if (part === 'gown') gown = o; this.root.add(o); }
    if (combed) { this.hair = wig(sow(combed, y => held('hair', y)[2], TOP, CHEST), strand(GLOW), sk); this.hair.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.4); this.root.add(this.hair); }
    this.root.add(bones[0]!); gown!.userData.rest = { Head: HEAD }; gown!.userData.gore = gore(TEE); this.root.updateMatrixWorld(true); this.face = new Face('beatrice', face.scene as Group, gown!, closeUp(), 3); this.root.traverse(o => { const m = (o as Mesh).material as Material | undefined; if (m) { (m as MeshStandardNodeMaterial).lightsNode = this.lamps; m.needsUpdate = true; } }); /* Silk lets the light through, and the locks stand for the strands. */ const cast: Mesh[] = []; this.root.traverse(o => { if ((o as Mesh).isMesh && !/veil|tears|strands|eyes|mouth/.test(o.name)) { o.receiveShadow = true; cast.push(o as Mesh); } }); if (this.hair) this.hair.receiveShadow = true; cast.forEach(filmed); this.fresh = true;
  }
  /** Light her for a picture taken from `eye`: the key three quarters to one side and above, the rim from behind on the other. `side` 1 puts the key on the right of the picture. */
  light(eye: Vector3, side: 1 | -1) {
    const p = this.root.position, n = Math.hypot(p.x - eye.x, p.z - eye.z) || 1, fx = (p.x - eye.x) / n, fz = (p.z - eye.z) / n, rx = -fz * side, rz = fx * side; LAMP.value.set(rx * 0.62 - fx * 0.8, 0.5, rz * 0.62 - fz * 0.8); const far = eye.distanceTo(p); if (this.hair) thin(this.hair, far);
    const close = far < 3.6, half = close ? 0.5 : 1.25, y = p.y + (close ? 1.45 : 0.95); this.wide.forEach(w => { w.wide.value = half * 2; });
    for (const l of [this.key, this.rim]) { l.target.position.set(p.x, y, p.z); if (l === this.key) l.position.copy(LAMP.value); else l.position.set(-rx * 0.6 + fx, 0.9, -rz * 0.6 + fz); l.position.normalize().multiplyScalar(9).add(l.target.position); const c = l.shadow.camera; c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix(); l.shadow.normalBias = 0.001 + half * 2.5 / l.shadow.mapSize.x; l.updateMatrixWorld(); l.target.updateMatrixWorld(); } this.sky.position.set(0, 1, 0); this.sky.updateMatrixWorld();
  }
  /** `now`: after a cut she is already as she should be. */
  tick(dt: number, how: Look, now = false) {
    const f = this.face; if (!f) return; now ||= this.fresh; this.fresh = false; this.t += dt; const k = now ? 1 : 1 - Math.exp(-dt * 3.2), breath = Math.sin(this.t * 1.35), speaks = how.said && how.said.t >= 0 ? lipsAt(how.said.key, how.said.t) : null, nod = speaks ? speaks[0]! * 0.05 : 0;
    this.turn += ((how.turn ?? 0) - this.turn) * k; this.bow += ((how.bow ?? 0) - this.bow) * k; const [hips, chest, neck, head] = this.bones; hips!.rotation.y = this.turn * 0.12; chest!.rotation.set(breath * 0.008, this.turn * 0.12, Math.sin(this.t * 0.41) * 0.006); chest!.position.y = 0.2 + breath * 0.002;
    neck!.rotation.set(-this.bow * 0.35, this.turn * 0.26, 0); head!.rotation.set(-this.bow * 0.65 - nod + Math.sin(this.t * 0.53) * 0.012, this.turn * 0.5 + Math.sin(this.t * 0.37) * 0.02, this.turn * 0.06 + Math.sin(this.t * 0.29) * 0.012);
    GLOW.value = how.glow ?? 1; WEPT.value = how.weeps ?? 0; const A = f.acting; A.mood = how.mood ?? 'tender'; A.lips = speaks && speaks.map((x, i) => x * SWEET[i]! + (how.mood === 'love' ? WARM[i]! : 0)); A.soon = how.said && how.said.t < 0 ? -how.said.t : undefined; f.look(how.eyes ?? null); f.step(dt, now);
  }
}
