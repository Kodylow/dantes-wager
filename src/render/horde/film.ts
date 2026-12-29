/** Every joint of every moment of the clips, in one picture that the vertex shader reads and the processor can read back. After the crowd of the tools thread (render/assets/crowd.ts), at twice the pace, for bodies that fight. */
import { AnimationMixer, DataTexture, FloatType, Matrix4, NearestFilter, RGBAFormat, type SkinnedMesh } from 'three/webgpu';
import { clipIds, makeRig, marksOf, type CreatureId } from '../assets/index.ts';

export const FPS = 30;
export interface Film { tex: DataTexture; data: Float32Array; wide: number; row: Map<string, { at: number; n: number; dur: number }>; names: string[]; parents: number[]; inverses: Float32Array; binds: Matrix4[] }
let kept: Film | null = null; let of = '';
export const skinOf = (body: CreatureId): SkinnedMesh => { let m!: SkinnedMesh; makeRig(body).root.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) m = o as SkinnedMesh; }); return m; };
export function film(body: CreatureId, wants: (id: string) => boolean): Film {
  const clips = clipIds().filter(wants).sort(), key = `${body}|${clips.join()}`; if (kept && of === key) return kept; of = key;
  const rig = makeRig(body); let skin!: SkinnedMesh; rig.root.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) skin = o as SkinnedMesh; });
  const sk = skin.skeleton, bones = sk.bones, wide = bones.length * 3, row: Film['row'] = new Map(); let h = 0; for (const c of clips) { const dur = marksOf(c)?.dur ?? rig.clip(c).duration, n = Math.max(1, Math.round(dur * FPS)); row.set(c, { at: h, n, dur }); h += n + 1; }
  const data = new Float32Array(wide * h * 4), m = new Matrix4(), mixer = new AnimationMixer(rig.root);
  for (const c of clips) {
    const { at, n } = row.get(c)!, clip = rig.clip(c).clone(); clip.tracks = clip.tracks.filter(t => t.name !== 'Root.position'); const act = mixer.clipAction(clip); act.play();
    for (let f = 0; f <= n; f++) { act.time = Math.min(f / n * clip.duration, clip.duration - 1e-4); mixer.update(0); rig.root.updateMatrixWorld(true); bones.forEach((b, i) => rows(m.multiplyMatrices(b.matrixWorld, sk.boneInverses[i]!), data, ((at + f) * wide + i * 3) * 4)); }
    act.stop(); mixer.uncacheClip(clip);
  }
  const inverses = new Float32Array(bones.length * 16); sk.boneInverses.forEach((b, i) => b.toArray(inverses, i * 16));
  return kept = { tex: sheet(data, wide, h), data, wide, row, names: bones.map(b => b.name), parents: bones.map(b => bones.indexOf(b.parent as typeof b)), inverses, binds: sk.boneInverses.map(b => b.clone().invert()) };
}
export function sheet(data: Float32Array, w: number, h: number): DataTexture { const t = new DataTexture(data, w, h, RGBAFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true; return t; }
/** The top three rows of a matrix, as the shader wants them. */
export function rows(m: Matrix4, out: Float32Array, at: number) { const e = m.elements; for (let k = 0; k < 3; k++) { out[at + k * 4] = e[k]!; out[at + k * 4 + 1] = e[k + 4]!; out[at + k * 4 + 2] = e[k + 8]!; out[at + k * 4 + 3] = e[k + 12]!; } }
/** The same, read back. */
export function read(data: Float32Array, at: number, m: Matrix4): Matrix4 { const e = m.elements; for (let k = 0; k < 3; k++) { e[k] = data[at + k * 4]!; e[k + 4] = data[at + k * 4 + 1]!; e[k + 8] = data[at + k * 4 + 2]!; e[k + 12] = data[at + k * 4 + 3]!; } e[3] = e[7] = e[11] = 0; e[15] = 1; return m; }
