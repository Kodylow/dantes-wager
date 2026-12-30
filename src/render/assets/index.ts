import { AnimationClip, Group, Mesh, Vector3, VectorKeyframeTrack, type Object3D } from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Level } from '../../sim/types.ts';
import { fetchPlace } from '../arena/place.ts';
import { fetchKing } from '../guardians/nimrod/body-rig.ts';
import { fetchFall } from '../guardians/fall/load.ts';
import { fetchCacus } from '../guardians/cacus/bones.ts';
import { fetchMinos } from '../guardians/minos/body-bind.ts';
import { fetchCharon } from '../guardians/charon/body-bind.ts';
import { fetchWorm } from '../guardians/worm/shared.ts';
import { fetchPieces } from '../props/pieces.ts';
import { loadScans } from '../skins/scans.ts';
import { loadMud } from '../elements/mud.ts';
import { Flesh } from './flesh.ts';
import { Springs } from './springs.ts';
import { without } from '../without.ts';
import { fetchCloth, Worn, type Cloth } from './worn.ts';
import { bodyOf, CLOTHES, SUITS, type SuitId } from './suits.ts';
import { collar } from './collar.ts';
import { setChain } from '../arsenal/led.ts';
import { open as openBook, Search, type Pages } from '../body/moves.ts';

/** Everything under public/assets, loaded before a level starts and handed out at once after that. How it is made: tools/assets/README.md. */
export type BodyId = 'hero' | 'umbra' | 'umbra-skull' | 'umbra-hood' | 'brute';
/** Bodies that are not fighters. They load only for the levels in CAST that have them. */
export type CreatureId = 'minotaur-grown' | 'minotaur-cow' | 'shade' | 'shade-far' | 'centaur' | 'fiend' | 'fiend-far' | 'minotaur' | 'scourger' | 'leopard' | 'lion' | 'wolf' | 'wings' | 'cherub' | 'cherub-faces' | 'hound' | 'virgil' | 'homer' | 'horace' | 'ovid' | 'lucan' | 'throng' | 'charon' | 'farinata' | 'ciacco' | 'phlegyas' | 'lovers' | 'cavalcante' | 'bertran' | 'bertran-head' | 'horned' | 'boar' | 'dog' | 'archer' | 'shade-mid' | 'shade-dot' | 'robed' | 'penitent' | 'burnt' | 'captain' | 'plutus' | 'carried' | 'clasped-a' | 'clasped-b' | 'hurler' | 'harpy' | 'entombed' | 'roller' | 'claw' | 'schicchi' | 'myrrha' | 'farseer' | 'squanderer' | 'ram-a' | 'ram-b' | 'gorged' | 'tearer' | 'leaden' | 'ruled' | 'stung' | 'cloven' | 'thief' | 'serpent';
/** The Malebranche, grown for us (tools/assets/grown.py). Where a level brings them, they stand in for its armoured dead. */
export const DEVILS = ['horned', 'boar', 'dog', 'burnt'] as const satisfies readonly CreatureId[];
/** Foes in the ditches who are sinners and not their keepers, by the start of their names: Vanni Fucci, the thieves, those cut in two, the falsifiers. They stay men. */
export const SINNERS = /^(fucci|thief|half|false)\d/;
/** Which creatures each level brings, and so which files its loading screen waits for. Add yours. */
export const CAST: Record<string, CreatureId[]> = {
  heresy: ['farinata', 'cavalcante', 'entombed', 'farseer'],
  violence: ['harpy', 'wings', 'shade', 'shade-far', 'shade-mid', 'shade-dot', 'centaur', 'fiend', 'fiend-far'],
  slaughter: ['fiend', 'fiend-far', ...DEVILS, 'captain'],
  arena: [...DEVILS],
  wood: ['leopard', 'lion', 'wolf'],
  styx: ['tearer', 'carried', 'fiend', 'fiend-far', 'phlegyas', 'wings', 'shade-far', 'shade-mid', 'shade-dot', 'throng', 'horned'],
  gluttony: ['gorged', 'carried', 'ciacco', 'fiend', 'fiend-far', 'shade-far', 'shade-mid', 'shade-dot'],
  lust: ['lovers', 'carried', 'clasped-a', 'clasped-b', 'hurler', 'shade-far', 'shade-mid', 'shade-dot'],
  limbo: ['homer', 'horace', 'ovid', 'lucan', 'throng'],
  'arena-charon': ['shade-far', 'shade-mid', 'shade-dot'],
  'arena-worm': ['shade-far', 'shade-mid', 'shade-dot'],
  gate: ['charon', 'stung', 'wings', 'shade-far', 'shade-mid', 'shade-dot'],
  malebolge: [...DEVILS, 'captain', 'claw', 'leaden', 'cloven', 'thief', 'serpent', 'schicchi', 'myrrha', 'wings', 'bertran', 'bertran-head', 'centaur', 'shade', 'shade-far', 'shade-mid', 'shade-dot', 'throng'],
  avarice: ['roller', 'squanderer', 'plutus', 'shade-far', 'shade-mid', 'shade-dot', 'throng'],
  cocytus: ['ruled', 'ram-a', 'ram-b', 'shade', 'shade-far', 'shade-mid', 'shade-dot', 'fiend', 'fiend-far'],
  lake: ['shade', 'shade-far', 'shade-mid', 'shade-dot', 'fiend', 'fiend-far'],
};
/** Virgil goes with him through all of Hell. */
const GUIDED = new Set(['wood', 'gate', 'limbo', 'lust', 'gluttony', 'avarice', 'styx', 'dis', 'heresy', 'violence', 'malebolge', 'cocytus', 'arena-worm']);
/** Whose clips a creature moves with, where it is not its own name. */
const MOVES: Partial<Record<CreatureId, string | string[]>> = { 'minotaur-grown': 'minotaur', 'minotaur-cow': [], shade: ['shade', 'damned'], 'shade-far': ['shade', 'damned'], 'shade-mid': ['shade', 'damned'], 'shade-dot': ['shade', 'damned'], fiend: 'umbra', 'fiend-far': 'umbra', horned: 'umbra', boar: 'umbra', dog: 'umbra', burnt: 'umbra', captain: 'umbra', plutus: 'brute', archer: 'umbra', carried: ['umbra', 'fang', 'sullen'], gorged: ['brute', 'umbra', 'gorge'], tearer: ['umbra', 'fang'], leaden: ['umbra', 'leaden'], ruled: ['umbra', 'ruled', 'locked'], stung: ['umbra', 'stung'], cloven: ['umbra', 'cloven'], thief: 'umbra', serpent: [], 'clasped-a': 'umbra', 'clasped-b': 'umbra', hurler: 'brute', harpy: 'umbra', entombed: 'umbra', roller: ['brute', 'umbra', 'heave'], squanderer: 'umbra', 'ram-a': ['umbra', 'ram'], 'ram-b': ['umbra', 'ram'], schicchi: 'umbra', myrrha: 'umbra', farseer: 'umbra', claw: 'umbra', scourger: 'umbra', virgil: [], homer: [], horace: [], ovid: [], lucan: [], throng: [], charon: [], farinata: [], ciacco: [], phlegyas: [], lovers: [], cavalcante: [], bertran: [], 'bertran-head': [], wings: [], robed: [], penitent: ['damned'], 'cherub-faces': [], cherub: 'umbra' }, movesOf = (ids: CreatureId[]) => [...new Set(ids.flatMap(i => MOVES[i] ?? i))], armsOf = (ids: CreatureId[]) => [...ids.some(i => i.startsWith('fiend') || i === 'scourger' || (DEVILS as readonly string[]).includes(i)) ? ['cleaver'] : [], ...ids.includes('homer') ? ['arming'] : []];
/** The damned are not all one man. */
export const UMBRAS: BodyId[] = ['umbra', 'umbra-skull', 'umbra-hood'];
let suit: SuitId = SUITS.find(s => typeof location !== 'undefined' && new URLSearchParams(location.search).get('suit') === s) ?? 'hawk';
/** What Dante wears. */ export const wearing = () => suit;
/** Puts a suit on him. Bodies already standing keep what they had: call it before a level is built, or build him anew when it resolves. */
export async function wear(id: SuitId): Promise<void> { suit = id; fitted.forEach((_, k) => { if (k.startsWith('hero|')) fitted.delete(k); }); under.set('cloth', dress()); await under.get('cloth'); await hero(); }
/** Bodies and suits whose head is a face that lives (render/face). `still`: the squares of the body's own picture (u and v from, u and v to) that hold the head and eyes it was built with; what lies in them is left out. One more speaking figure is one more line here. */
const HIS = { file: 'face/hawk.glb', still: [[0, 0.5, 0.5, 1.001], [0.8748, 0.7498, 1.001, 0.8752]] } as const; /** The sets were made with no head of their own: nothing of them is left out. */ const BARE = { file: HIS.file, still: [] } as const;
/** What a suit's body must leave out for his face. */ export const stillOf = (s: SuitId) => s === 'pilgrim' ? undefined : s === 'hawk' ? HIS : BARE;
const FACES: Partial<Record<string, { file: string; still: readonly (readonly [number, number, number, number])[] }>> = { virgil: { file: 'face/virgil.glb', still: [] } }, headOf = (id: string) => id !== 'hero' ? FACES[id] : stillOf(suit);
/** The face for a body, if it has one and it is loaded: hang it on with `Face`. */
export const faceOf = (id: BodyId | CreatureId) => { const f = headOf(id), scene = f && got.get(f.file)?.scene; return scene ? { scene, still: f.still } : null; };
const faces = (id: string) => { const f = headOf(id); return f ? [once(f.file, () => load(f.file))] : []; };
const fileOf = (id: string) => `body/${id === 'hero' ? (suit === 'pilgrim' || clad && faceOf('hero') ? bodyOf(suit) : 'hawk') : id === 'robed' || id === 'thief' /* he has the shape Dante came in */ ? 'hero' : id}.glb`;
/** His face and clothes come first: without either of them he must not stand there in the body that lacks it. */
const hero = async () => { await Promise.all(faces('hero')); await once(fileOf('hero'), () => load(fileOf('hero'))); };
export type WeaponId = 'sword' | 'arming' | 'corpse-sword' | 'axe' | 'cleaver';
/** Seconds in the clip. `root` is the body's path over the ground, x and z, 30 a second. `plant`: when each foot is down. */
export interface Marks { dur: number; hit: number[]; loop: boolean; travel: [number, number, number]; root: [number, number][]; plant: { left: [number, number][]; right: [number, number][] } }
export interface Rig {
  /** Stands on its own origin and faces -Z. */
  root: Group; bone(name: string): Object3D;
  /** Puts a weapon in a hand, or takes it out. */
  hold(side: 'Right' | 'Left', weapon: WeaponId | null): Object3D | null;
  /** The clip fitted to the length of this body's legs. Its first track moves `Root`; drop or read it as you need. */
  clip(id: string): AnimationClip;
  /** His loose clothes, where he has any: meshes that wait for their material. */ worn: { mesh: Mesh; cloth: Cloth }[];
  /** Cloth. Call after the pose is set. */
  update(dt: number, wind: Vector3, floor?: number): void; reset(): void;
}
const at = (p: string) => new URL(`assets/${p}`, new URL(import.meta.env.BASE_URL, document.baseURI)).href;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), got = new Map<string, { scene: Group; animations: AnimationClip[] }>(), clips = new Map<string, AnimationClip>(), marks = new Map<string, Marks>(), fitted = new Map<string, AnimationClip>();
const BODIES: Record<BodyId, WeaponId> = { hero: 'sword', umbra: 'corpse-sword', 'umbra-skull': 'corpse-sword', 'umbra-hood': 'corpse-sword', brute: 'axe' }, SETS = ['hero', 'combo', 'sword', 'learnt', 'man', 'chain', 'spear', 'umbra', 'brute', 'finish'];

/** Hood and cloak, pieces of their own over a body made without them. A suit that is not here still has its cloak on bones. */
let clad: Cloth[] | null = null;
const dress = async () => { const f = without('cloth') || suit === 'pilgrim' ? undefined : CLOTHES[suit]; clad = null; if (f) await Promise.all(f.map(async g => ({ ...await fetchCloth(at(g.file), g.dye && at('cloth/hawk')), dye: g.dye }))).then(c => { clad = c; }, e => console.warn('cloth', f, e)); };
const load = async (p: string) => { const g = await loader.loadAsync(at(p)); g.scene.traverse(o => { if (o.name.startsWith('stub')) o.visible = false; if (o instanceof Mesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); got.set(p, { scene: g.scene as Group, animations: g.animations }); };
/** Runs behind the loading screen, so that whatever builds a level can ask for what it needs without waiting. Safe to call again: it only waits.
 *  Resolves even when a file is missing and says so in the console: ask `ready` before you rely on a body, and leave the code-made one standing. */
export async function prepare(level?: Level, progress: (share: number) => void = () => {}): Promise<void> {
  const jobs = [(k: (share: number) => void) => bodies(level, k), loadScans, loadMud, (k: (share: number) => void) => fetchPieces(level?.id, k), ...(level?.place === 'arena' ? [fetchPlace] : []), ...(level?.guardians?.some(g => g.kind === 'nimrod') ? [fetchKing] : []), ...(level?.guardians?.some(g => g.kind === 'minos') ? [fetchMinos] : []), ...(level?.guardians?.some(g => g.kind === 'charon') ? [fetchCharon] : []), ...(level?.guardians?.some(g => g.kind === 'worm') ? [fetchWorm] : []), ...(level?.guardians?.some(g => g.kind === 'geryon-fall') ? [fetchFall] : []), ...(level?.guardians?.some(g => g.kind === 'cacus') ? [fetchCacus] : [])], done = jobs.map(() => 0);
  await Promise.all(jobs.map((job, i) => job(k => { done[i] = k; progress(done.reduce((a, b) => a + b) / jobs.length); }))); progress(1);
}
/** How Dante gets about: one book of movement, opened once for his height. */
let pages: { json: Pages; bin: ArrayBuffer } | null = null, finder: Search | null = null;
const fetchMoves = async () => { const [json, bin] = await Promise.all([fetch(at('anim/move.json')).then(r => r.json() as Promise<Pages>), fetch(at('anim/move.bin')).then(r => r.arrayBuffer())]); pages = { json, bin }; };
export const search = (tall: number): Search | null => finder ??= pages && new Search(openBook(pages.json, pages.bin, tall));
const fetchChain = async () => { const [json, bin] = await Promise.all([fetch(at('anim/chain-lines.json')).then(r => r.json()), fetch(at('anim/chain.bin')).then(r => r.arrayBuffer())]); setChain(json, bin); };
const under = new Map<string, Promise<void>>();
/** One file, fetched once however many ask. */
const once = (p: string, how: () => Promise<unknown>): Promise<void> => { let w = under.get(p); if (!w) under.set(p, w = how().then(() => {}, e => { console.warn('asset', p, e); })); return w; };
async function clipSet(s: string): Promise<void> { const [, m] = await Promise.all([load(`anim/${s}.glb`), fetch(at(`anim/${s}.json`)).then(r => r.json() as Promise<Record<string, Marks>>)]); for (const c of got.get(`anim/${s}.glb`)!.animations) clips.set(c.name, c); for (const [k, v] of Object.entries(m)) marks.set(k, v); }
const work = (ids: string[], weapons: string[], sets: string[]) => [...(ids.includes('hero') ? [once('cloth', dress).then(hero)] : []), ...ids.filter(b => b !== 'hero').map(b => once(fileOf(b), () => load(fileOf(b)))), ...ids.filter(b => b !== 'hero').flatMap(faces), ...weapons.map(w => once(`weapon/${w}.glb`, () => load(`weapon/${w}.glb`))), ...sets.map(x => once(`anim/${x}`, () => clipSet(x))), ...(sets.includes('hero') ? [once('anim/move', fetchMoves)] : []), ...(sets.includes('chain') ? [once('anim/chain.bin', fetchChain)] : [])];
/** Fetches creatures and their clips outside a level's loading screen: for a test page, or a scene that comes late. */
export const bring = async (ids: CreatureId[]): Promise<void> => { await Promise.all(work(ids, armsOf(ids), movesOf(ids))); };
async function bodies(level: Level | undefined, progress: (share: number) => void): Promise<void> {
  const cast: CreatureId[] = [...CAST[level?.id ?? ''] ?? [], ...(GUIDED.has(level?.id ?? '') ? ['virgil'] as const : []), ...(level?.id === 'violence' || level?.enemies.some(e => e.kind === 'hound') ? ['hound'] as const : []), ...(level?.enemies.some(e => e.kind === 'archer') ? ['archer'] as const : []), ...(level?.enemies.some(e => e.kind === 'cherub') ? ['cherub', 'cherub-faces', 'wings', 'robed'] as const : []), ...(level?.sent ? ['wings', 'lucan'] as const : [])], all = work([...Object.keys(BODIES), ...cast], [...new Set([...Object.values(BODIES), ...armsOf(cast)])], [...new Set([...SETS, ...(level?.rivals ? ['rival-brute', 'rival-umbra'] : []), ...(GUIDED.has(level?.id ?? '') ? ['damned'] : []), ...movesOf(cast)])]); let n = 0;
  await Promise.all(all.map(w => w.then(() => progress(++n / all.length))));
}
export const ready = (b: BodyId | CreatureId) => got.has(fileOf(b)) && clips.size > 0;
export const clipIds = () => [...clips.keys()];
export const marksOf = (id: string) => marks.get(id);
/** Something with bones of its own that is worn by a body and has no clips: wings. */
export function part(id: CreatureId): Group { const src = got.get(fileOf(id)); if (!src) throw new Error(`${id} is not loaded: await prepare() first`); const g = new Group(); g.add(clone(src.scene)); return g; }
export function makeRig(id: BodyId | CreatureId): Rig {
  const src = got.get(fileOf(id)); if (!src) throw new Error(`body ${id} is not loaded: await prepare() first`);
  const root = new Group(); root.name = `body-${id}`; root.add(clone(src.scene)); const bones = new Map<string, Object3D>(); root.traverse(o => { if (o.name) bones.set(o.name, o); });
  const bone = (n: string) => bones.get(n) ?? (() => { throw new Error(`no bone ${n}`); })(), hip = bone('Hips').position.y, held: Partial<Record<string, Object3D>> = {}, worn = id === 'hero' && clad && faceOf('hero') ? clad.map(cloth => ({ cloth, on: new Worn(cloth, root) })) : [], springs = new Springs(root, worn.length ? /^(Skirt)(.*)_0$/ : undefined), flesh = new Flesh(root);
  const short = worn.length && suit !== 'pilgrim' ? CLOTHES[suit].find(g => g.file === 'cloth/cowl')?.dye : undefined; if (short) collar(root, short);
  return {
    root, bone, worn: worn.map(w => ({ mesh: w.on.mesh, cloth: w.cloth })),
    hold(side, w) { held[side]?.removeFromParent(); delete held[side]; if (!w) return null; const s = got.get(`weapon/${w}.glb`); if (!s) throw new Error(`weapon ${w} is not loaded`); const o = s.scene.clone(); if (w === 'cleaver' && side === 'Left') o.rotation.z = Math.PI; bone(`${side}Grip`).add(o); return held[side] = o; },
    clip(c) { const key = `${id}|${c}`, had = fitted.get(key); if (had) return had; const raw = clips.get(c); if (!raw) throw new Error(`no clip ${c}`); const f = raw.clone(); f.tracks = f.tracks.map(t => t.name === 'Hips.position' ? new VectorKeyframeTrack(t.name, t.times as never, Array.from(t.values, v => v * hip) as never) : t); fitted.set(key, f); return f; },
    update: (dt, wind, floor) => { flesh.update(); springs.update(dt, wind, floor); if (worn.length) root.updateWorldMatrix(true, true); for (const w of worn) w.on.update(dt, wind, floor); }, reset: () => { springs.reset(); for (const w of worn) w.on.reset(); },
  };
}
CAST['arena-geryon'] = ['virgil']; CAST['arena-asterion'] = ['minotaur-grown', 'minotaur-cow', 'shade-far'];
