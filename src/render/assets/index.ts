import { AnimationClip, Group, Mesh, Vector3, VectorKeyframeTrack, type Object3D } from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Level } from '../../sim/types.ts';
import { fetchPlace } from '../arena/place.ts';
import { loadScans } from '../skins/scans.ts';
import { Springs } from './springs.ts';

/** Everything under public/assets, loaded before a level starts and handed out at once after that. How it is made: tools/assets/README.md. */
export type BodyId = 'hero' | 'umbra' | 'umbra-skull' | 'umbra-hood' | 'brute' | 'shade' | 'shade-far' | 'centaur';
/** The damned are not all one man. */
export const UMBRAS: BodyId[] = ['umbra', 'umbra-skull', 'umbra-hood'];
export type WeaponId = 'sword' | 'corpse-sword' | 'axe';
/** Seconds in the clip. `root` is the body's path over the ground, x and z, 30 a second. `plant`: when each foot is down. */
export interface Marks { dur: number; hit: number[]; loop: boolean; travel: [number, number, number]; root: [number, number][]; plant: { left: [number, number][]; right: [number, number][] } }
export interface Rig {
  /** Stands on its own origin and faces -Z. */
  root: Group; bone(name: string): Object3D;
  /** Puts a weapon in a hand, or takes it out. */
  hold(side: 'Right' | 'Left', weapon: WeaponId | null): Object3D | null;
  /** The clip fitted to the length of this body's legs. Its first track moves `Root`; drop or read it as you need. */
  clip(id: string): AnimationClip;
  /** Cloth. Call after the pose is set. */
  update(dt: number, wind: Vector3, floor?: number): void; reset(): void;
}
const at = (p: string) => new URL(`assets/${p}`, new URL(import.meta.env.BASE_URL, document.baseURI)).href;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), got = new Map<string, { scene: Group; animations: AnimationClip[] }>(), clips = new Map<string, AnimationClip>(), marks = new Map<string, Marks>(), fitted = new Map<string, AnimationClip>();
const BODIES: Record<BodyId, WeaponId | null> = { hero: 'sword', umbra: 'corpse-sword', 'umbra-skull': 'corpse-sword', 'umbra-hood': 'corpse-sword', brute: 'axe', shade: null, 'shade-far': null, centaur: null }, SETS = ['hero', 'umbra', 'brute', 'shade', 'centaur'];
let busy: Promise<void> | undefined;

const load = async (p: string) => { const g = await loader.loadAsync(at(p)); g.scene.traverse(o => { if (o instanceof Mesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); got.set(p, { scene: g.scene as Group, animations: g.animations }); };
/** Runs behind the loading screen, so that whatever builds a level can ask for what it needs without waiting. Safe to call again: it only waits.
 *  Resolves even when a file is missing and says so in the console: ask `ready` before you rely on a body, and leave the code-made one standing. */
export async function prepare(level?: Level, progress: (share: number) => void = () => {}): Promise<void> {
  const jobs = [bodies, loadScans, ...(level?.place === 'arena' ? [fetchPlace] : [])], done = jobs.map(() => 0);
  await Promise.all(jobs.map((job, i) => job(k => { done[i] = k; progress(done.reduce((a, b) => a + b) / jobs.length); }))); progress(1);
}
function bodies(progress: (share: number) => void): Promise<void> {
  if (busy) return busy.then(() => progress(1));
  return busy = (async () => {
    const ids = Object.keys(BODIES) as BodyId[], files = [...ids.map(b => `body/${b}.glb`), ...[...new Set(Object.values(BODIES))].filter(w => w).map(w => `weapon/${w}.glb`)]; let n = 0; const all = files.length + SETS.length, step = () => progress(++n / all);
    const quiet = (p: string, w: Promise<unknown>) => w.catch(e => console.warn('asset', p, e)).finally(step);
    await Promise.all([...files.map(f => quiet(f, load(f))), ...SETS.map(s => quiet(s, (async () => { const [, m] = await Promise.all([load(`anim/${s}.glb`), fetch(at(`anim/${s}.json`)).then(r => r.json() as Promise<Record<string, Marks>>)]); for (const c of got.get(`anim/${s}.glb`)!.animations) clips.set(c.name, c); for (const [k, v] of Object.entries(m)) marks.set(k, v); })()))]);
  })();
}
export const ready = (b: BodyId) => got.has(`body/${b}.glb`) && clips.size > 0;
export const clipIds = () => [...clips.keys()];
export const marksOf = (id: string) => marks.get(id);
export function makeRig(id: BodyId): Rig {
  const src = got.get(`body/${id}.glb`); if (!src) throw new Error(`body ${id} is not loaded: await prepare() first`);
  const root = new Group(); root.name = `body-${id}`; root.add(clone(src.scene)); const bones = new Map<string, Object3D>(); root.traverse(o => { if (o.name) bones.set(o.name, o); });
  const bone = (n: string) => bones.get(n) ?? (() => { throw new Error(`no bone ${n}`); })(), hip = bone('Hips').position.y, held: Partial<Record<string, Object3D>> = {}, springs = new Springs(root);
  return {
    root, bone,
    hold(side, w) { held[side]?.removeFromParent(); delete held[side]; if (!w) return null; const s = got.get(`weapon/${w}.glb`); if (!s) throw new Error(`weapon ${w} is not loaded`); const o = s.scene.clone(); bone(`${side}Grip`).add(o); return held[side] = o; },
    clip(c) { const key = `${id}|${c}`, had = fitted.get(key); if (had) return had; const raw = clips.get(c); if (!raw) throw new Error(`no clip ${c}`); const f = raw.clone(); f.tracks = f.tracks.map(t => t.name === 'Hips.position' ? new VectorKeyframeTrack(t.name, t.times as never, Array.from(t.values, v => v * hip) as never) : t); fitted.set(key, f); return f; },
    update: (dt, wind, floor) => springs.update(dt, wind, floor), reset: () => springs.reset(),
  };
}
