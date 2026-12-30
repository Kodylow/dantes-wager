/** A sculpted body worn over the procedural one. The Actor goes on working out its own pose; this shows it on the rig from `assets/`, or, wherever a clip called what the cue is called exists, shows that clip instead.
 *  So no move is ever missing, and a new clip takes over the moment it is in the file: nothing here or in actor.ts needs to know.
 *
 *  A cue is shown by the clip of its own name or by the one `NAMED` gives for it. Walking and running are not cues: gait.ts says which recorded steps to lay together, and `stride` below does it.
 *  Everything is worked out in the body's own space, so the world is only asked for where feet are planted. */
import { SADDLE } from './ridecuts.ts';
import { BufferAttribute, BufferGeometry, Color, DataArrayTexture, ImageLoader, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, DoubleSide, Euler, Float32BufferAttribute, Group, Matrix4, Mesh, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, PhysicalLightingModel, Quaternion, SkinnedMesh, Sphere, Vector3, type AnimationClip, MeshStandardMaterial, type Object3D } from 'three/webgpu';
import { attribute, diffuseColor, float, normalMap, frontFacing, luminance, materialMetalness, materialNormal, normalGeometry, materialRoughness, mix, normalView, output, positionView, positionViewDirection, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { onlyIf, speck } from './speck.ts';
import { afar, plain, standIn, standIns, stood } from './shade.ts';
import { BIG, bloodied, FIEND, FIGURE, bloodyWeapon, gore, HUNCH, TEE } from './sever.ts';
import { nape, tuckIn, weave, type Cloth } from '../assets/worn.ts';
import { Felt } from './felt.ts';
import { clipIds, faceOf, makeRig, marksOf, search, type BodyId, type Marks, type Rig, type WeaponId, wearing } from '../assets/index.ts';
import { signLight } from '../warrior/aura.ts';
import type { Cue } from './cue.ts';
import { sack } from './sack.ts';
import { ease } from './anim.ts';
import { PLAIN, type Wear } from './wear.ts';
import { stepsOn, Wounds, type Jar } from './wound.ts';
import { Blend } from './blend.ts';
import { HERO } from './scene.ts';
import { BLOW_ACTS } from './blows.ts';
import { PRAY_ACTS } from './prayers.ts';
import { AWE_ACTS, DIE_ACTS } from './deaths.ts';
import { STRUCK_ACTS } from './struck.ts';
import { hang } from './doll.ts';
import { EXECUTION_ACTS, EXECUTION_CUTS } from './executions/index.ts';
import { QUICK_ACTS } from './quickcuts.ts';
import { AIR_ACTS, MAD_ACTS } from './breeds.ts';
import { GRAPPLE_ACTS } from './grapple.ts';
import { mapped, takeAt, wayAt, type Act, type Take } from './takes.ts';
import type { Way } from '../../sim/combat/moves.ts';
import { clockOf, mixOf, PARTS, type Cycle, type Gait } from './gait.ts';
import type { Frame } from './cloth.ts';
import { ankle, near, roll, wrist, QUICK } from './man.ts';
import { FREE, GRIP, LEANT, settle, sound, type Arm, type Hold, type Memory } from './arm.ts';
import { Face } from '../face/face.ts';
import { lipsAt } from '../face/lips.ts';
import type { Mood } from '../../story/types.ts';
import { Mover, type Trip } from './mover.ts';
import { VEIL, veiled, type Look } from './material.ts';
import { B, limbQuat, P, side, type Pose, type Skel } from './skel.ts';

const STILL = { roll: 0, gaze: 0 }, clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const SIDES = ['Left', 'Right'] as const, FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
/** Two of them stand head and shoulders over any man, and swing an axe in both hands. */
const huge = (id: string) => id === 'brute' || id === 'hurler' || id === 'plutus';
/** Dante's scabbard: black leather over wood, cord-bound, with a steel mouth and shoe. The point of it lies along -Z. */
function scabbard() {
  const N = 14, at: number[] = [], shade: number[] = [], iron: number[] = [], ix: number[] = [], rows: [number, number, number][] = [], ring = (z: number, out: number, steel: number) => rows.push([z, out, steel]);
  for (const [a, b, out, steel, n] of [[0.37, 0.365, 0.001, 1, 1], [0.365, 0.312, 0.0032, 1, 3], [0.309, 0.262, 0, 0, 2], [0.259, 0.236, 0.0026, 0.4, 2], [0.233, 0.095, 0, 0, 5], [0.092, 0.069, 0.0026, 0.4, 2], [0.066, -0.302, 0, 0, 12], [-0.305, -0.395, 0.003, 1, 4]] as const) for (let i = 0; i <= n; i++) ring(a + (b - a) * i / n, out, steel);
  for (const z of [-0.41, -0.421, -0.428]) ring(z, 0.003 - (z + 0.395) * -0.02, 1);
  rows.forEach(([z, out, steel], r) => { const t = (0.37 - z) / 0.8, end = r === rows.length - 1 ? 0.12 : z < -0.4 ? Math.sqrt(Math.max(0.05, 1 - ((-0.4 - z) / 0.03) ** 2)) : 1, w = (0.0325 - 0.0115 * t + out) * end, h = (0.0125 - 0.004 * t + out) * end; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), wear = 0.8 + 0.4 * Math.abs(Math.sin(r * 12.9898 + i * 78.233) * 43758.5453 % 1) * (steel ? 0.6 : 1); at.push(Math.sign(c) * Math.abs(c) ** 0.8 * w, Math.sign(s) * Math.abs(s) ** 1.25 * h, z); const q = steel === 1 ? [0.15, 0.15, 0.16] : steel ? [0.034, 0.014, 0.008] : [0.009, 0.006, 0.005]; shade.push(...q.map(v => v * wear)); iron.push(steel === 1 ? 1 : 0); } });
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < N; i++) { const a = r * N + i, b = r * N + (i + 1) % N; ix.push(a, a + N, b, b, a + N, b + N); }
  for (let i = 1; i < N - 1; i++) { ix.push(0, i, i + 1); const e = (rows.length - 1) * N; ix.push(e, e + i + 1, e + i); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(at, 3)); g.setAttribute('color', new Float32BufferAttribute(shade, 3)); g.setAttribute('iron', new Float32BufferAttribute(iron, 1)); g.setIndex(ix); g.computeVertexNormals();
  if (!leather) { leather = new MeshStandardNodeMaterial({ vertexColors: true }); const m = attribute<'float'>('iron', 'float'); leather.metalnessNode = m.max(0.75) /* leather this black throws back less than any dry thing in the sum: else a low sun paints it tan */; leather.roughnessNode = mix(float(0.78), float(0.58), m); }
  return g;
}
const DEAD = { id: 'corpse-sword', base: 0.14, tip: 0.885 } as const, SWORD: Record<string, { id: WeaponId; base: number; tip: number }> = { fiend: { id: 'cleaver', base: 0.2, tip: 0.72 }, horned: { id: 'cleaver', base: 0.2, tip: 0.72 }, boar: { id: 'cleaver', base: 0.2, tip: 0.72 }, dog: { id: 'cleaver', base: 0.2, tip: 0.72 }, captain: DEAD, plutus: { id: 'axe', base: 0.95, tip: 1.5 }, 'umbra-skull': DEAD, 'umbra-hood': DEAD, claw: { id: 'corpse-sword', base: 0.55, tip: 1.2 }, cherub: DEAD, carried: DEAD, 'clasped-a': DEAD, 'clasped-b': DEAD, entombed: DEAD, cloven: DEAD, hurler: { id: 'axe', base: 0.95, tip: 1.5 }, homer: { id: 'arming', base: 0.12, tip: 0.83 }, brute: { id: 'axe', base: 0.95, tip: 1.5 }, hero: { id: 'sword', base: 0.12, tip: 0.83 }, umbra: { id: 'corpse-sword', base: 0.14, tip: 0.885 } };
/** Between the eyes, and half the distance between them, in the body at rest. */
const EYES: Record<string, [number, number, number, number] | null> = { hero: null, umbra: [0, 1.722, -0.1, 0.042], 'umbra-skull': [0, 1.765, -0.112, 0.038], 'umbra-hood': [0, 1.77, -0.1, 0.036], cherub: [0, 1.737, -0.122, 0.04], carried: [0, 1.69, -0.1, 0.034], 'clasped-a': [0, 1.775, -0.14, 0.034], 'clasped-b': [0, 1.75, -0.12, 0.034], hurler: [0, 2.33, -0.055, 0.06], harpy: null, claw: [0, 1.81, -0.15, 0.032], entombed: null, schicchi: [0, 1.68, -0.25, 0.048], myrrha: null, 'ram-a': null, 'ram-b': null, gorged: null, tearer: null, leaden: null, ruled: null, stung: null, cloven: null, farseer: null, squanderer: [0, 1.69, -0.125, 0.034], brute: [0, 2.17, -0.28, 0.14], horned: [0, 1.85, -0.285, 0.072], boar: [0, 1.765, -0.24, 0.078], dog: [0, 1.905, -0.17, 0.055], captain: [0, 2.14, -0.27, 0.05], plutus: [0, 2.33, -0.4, 0.095], burnt: [0, 1.86, -0.185, 0.056], archer: [0.02, 1.86, -0.16, 0.062], fiend: [0, 1.905, -0.17, 0.055] };
const X = new Vector3(1, 0, 0), UP = new Vector3(0, 1, 0), FWD = new Vector3(0, 0, 1), CYCLES = new Map<string, Cycle | null>();
const a1 = new Vector3(), a2 = new Vector3(), a3 = new Vector3(), mid = new Vector3(), end = new Vector3(), pole = new Vector3(), GUST = new Vector3(), q1 = new Quaternion(), q2 = new Quaternion(), m4 = new Matrix4();

/** What several recordings show between them. */
const ACTS: Record<string, Act> = { ...QUICK_ACTS, ...STRUCK_ACTS, ...DIE_ACTS, ...AWE_ACTS, ...GRAPPLE_ACTS, ...AIR_ACTS, ...MAD_ACTS, ...BLOW_ACTS, ...EXECUTION_ACTS, ...PRAY_ACTS };
/** Clips that go somewhere they should not after this moment are held here instead. */
const LAST: Record<string, number> = { 'hero/plunge': 0.78, 'umbra/launch': 0.62 };
/** How a body dies: the moment of the recording to show at each moment of the game. A killed man there takes half a second to believe it; here the legs go at once. */
const FALL: Record<string, [number[], number[]]> = {
  'umbra/deathF': [[0, 0.09, 0.3, 0.48, 0.75], [0.66, 0.9, 1.3, 1.62, 2.0]], 'umbra/deathB': [[0, 0.08, 0.36, 0.56], [0.13, 0.27, 0.68, 0.94]], 'umbra/deathL': [[0, 0.1, 0.42, 0.65], [0.1, 0.3, 0.84, 1.12]],
  'brute/deathF': [[0, 0.12, 0.5, 0.72, 1.0], [0.72, 0.98, 1.6, 2.1, 2.62]],
};
/** Two recordings played as one blow: which, and the share of the time between their contacts at which the second takes over. */
const PAIRS: Record<string, [string, string, number]> = { 'brute/swipes': ['brute/sweep', 'brute/back', 0.32] };
/** Moves whose trunk and arms are recorded and whose hips and legs are worked out. */
const ABOVE: Record<string, string> = { 'brute/stamp': 'brute/shove' };
/** The clip and the cue as that clip sees it: a pair is two blows, each with its own contact. */
export function part(c: Cue, has: (id: string) => boolean): { id: string; cue: Cue } | null {
  const p = PAIRS[c.id]; if (!p || c.hits.length < 2 || !has(p[0]) || !has(p[1])) return null; const over = c.hits[0] + (c.hits[1] - c.hits[0]) * p[2];
  return c.t < over ? { id: p[0], cue: { ...c, hits: [c.hits[0]] } } : { id: p[1], cue: { ...c, t: c.t - over, dur: c.dur - over, hits: [c.hits[1] - over] } };
}
/** The part of a long clip that is shown, stretched over the whole of its cue: a man takes a second and a half to roll, the game gives him less than half of one. */
const PART: Record<string, [number, number]> = { 'hero/roll': [0.36, 1.36], 'hero/dodgeF': [0.2, 0.95], 'hero/dodgeB': [0.12, 0.85], 'hero/dodgeL': [0.12, 0.9], 'hero/dodgeR': [0.12, 0.9], 'hero/stop': [0.45, 1.35], 'umbra/getup': [1.15, 2.45] };
const SIDE: Record<string, string> = { front: 'F', back: 'B', left: 'L', right: 'R' };
/** What the recordings call it. The brute reels and dies as the umbrae do, and has two of his blows from the hero. `nth`: which body asks, so that two that die together do not die alike. */
export function named(id: string, nth = 0, has: (c: string) => boolean = c => marksOf(c) !== undefined): string | null {
  if (has(id)) return id; const [who, what, side] = id.split('/'), s = SIDE[side ?? ''], of = (c: string) => has(c) ? c : null;
  /* The blade is up from the first frame of the press; which way it turns the blow is known only at contact. */ if (id === 'hero/parry') return of('hero/guard');
  if (id === 'brute/slam') return of('brute/over'); if (id === 'brute/swipes') return of('umbra/pair');
  const own = (c: string) => of(`${who}/${c}`) ?? of(`umbra/${c}`); if (s && !id.includes('thrown') && (what === 'flinch' || what === 'stagger')) return own(what + s); if (who === 'hero' || who === 'archer') return null;
  // A clip of dying is called by the way the body falls. The one to the left was spoilt in the recording and goes through the floor: `mirrored` turns the other round.
  if (what === 'death' && s) return who === 'brute' && (s === 'F' || s === 'B') ? own('deathF') : of(`umbra/death${s === 'F' ? nth % 3 ? 'B' : 'F' : s === 'B' ? 'F' : 'L'}`); if (id === `${who}/down/front`) return of('umbra/down'); if (what === 'getup' && !side || what === 'launch' || what === 'broken') return of(`umbra/${what}`); return null;
}
/** Recordings for a cutscene, of men who kneel, sit or lie: they rest on whatever part of them is lowest, and the sword stays at the hip. */
/** What he does on his feet. */ const STANDS = /^hero\/(light|heavy|gathered|dash|turn|riposte|drive|wheel|mill|parry|guard|flinch|stagger|hurl|pierce|pelian|haft|rip$|cast|recall)/;
const RESTS = /^shade\//, SLUNG: Record<string, readonly [number, number, number]> = { 'shade/lie': [-0.1, -0.99, -0.02], 'shade/kneel': [-0.12, -0.42, 0.9], 'shade/seat': [-0.2, -0.2, 0.96] };
const LIES = [['Head', 0.11], ['Chest', 0.13], ['Spine1', 0.12], ['Hips', 0.12], ['LeftShin', 0.06], ['RightShin', 0.06], ['LeftArm', 0.07], ['RightArm', 0.07]] as const;
const TAU = Math.PI * 2, RAD = Math.PI / 180, REEL = /\/(flinch|stagger)\//, EUL = new Euler();
// --- when -----------------------------------------------------------------------
/** The moment of a captured blow to show. A man winds up for longer than the game lets him, so the start of the clip is left out and not squeezed: the body is thrown into the wound pose while it blends in, then
 *  gathers slowly, whips through contact at the exact tick, and has the rest of the time to carry through at close to its own pace. */
/** How much of the recording goes before a blow lands, against the time there is: 1.75 and it runs up to it at that pace. Cuts that were quick when they were recorded are shown nearer to their own pace, or the point of the sword goes faster than any arm could drive it. */
const LEAD: Record<string, number> = { 'hero/dash': 1.05, 'hero/turn': 1.1, 'hero/light2': 1.35, 'hero/gathered': 1.4, 'hero/rise': 1.5, 'hero/wheel': 1.5 };
export function when(c: Cue, m: Marks, id = c.id): number {
  const fall = FALL[id]; if (fall) { const [X, Y] = fall, n = X.length - 1; if (c.t >= X[n]) return Math.min(m.dur, Y[n] + (c.t - X[n]) * 1.3); let i = 0; while (c.t >= X[i + 1]) i++; return Y[i] + (Y[i + 1] - Y[i]) * (c.t - X[i]) / (X[i + 1] - X[i]); }
  const n = Math.min(c.hits.length, m.hit.length), part = PART[id]; if (!n && part) return part[0] + (part[1] - part[0]) * clamp(c.t / Math.max(0.05, c.dur)); if (!n && m.hit.length) return Math.min(LAST[id] ?? m.dur, m.hit[0] + c.t * clamp(m.dur / Math.max(0.05, c.dur), /death/.test(id) ? 1.35 : 1, 1.7)); if (!n) return m.loop ? c.t % m.dur : Math.min(m.dur, c.t * clamp(m.dur / Math.max(0.05, c.dur), 1, 1.7));
  const h0 = c.hits[0], first = m.hit[0], start = Math.max(0, first - h0 * (LEAD[id] ?? 1.75));
  if (c.t < h0) { const u = c.t / h0, rate = (first - start) / h0, k = clamp(rate * 1.55, 0, 2.9) * h0 / (first - start || 1); /* leaves at 0.6 of the mean pace, arrives at 1.5 */ const s0 = 0.6; return start + (first - start) * ((u ** 3 - 2 * u * u + u) * s0 + (3 * u * u - 2 * u ** 3) + (u ** 3 - u * u) * k); }
  let i = 0; while (i < n - 1 && c.t >= c.hits[i + 1]) i++;
  if (i < n - 1) { const u = (c.t - c.hits[i]) / (c.hits[i + 1] - c.hits[i]); return m.hit[i] + (m.hit[i + 1] - m.hit[i]) * (u + 0.16 * Math.sin(2 * Math.PI * u) / Math.PI); }
  // Off the blade at twice his pace, easing to his own.
  const t = c.t - c.hits[i]; return Math.min(LAST[id] ?? m.dur, m.hit[i] + t + 0.09 * (1 - Math.exp(-t / 0.09)));
}

// --- look -----------------------------------------------------------------------
const HM = new Matrix4(), BM = new Matrix4(), HV = new Vector3();
export interface SkinLook extends Look { /** The colours of his plate and cloth, and his mud. */ wear?: Wear; flash?: number; /** 0 to 1: how far fire has run down inside it, from the throat to the belly. It shows between the ribs. Below 0: burnt black, by so much. */ fire?: number; /** 0 to 1: how far ice has crept over it. */ frost?: number }
const mats = new Map<string, MeshStandardNodeMaterial>();
/** How wide one repeat is, in repeats for each unit of his atlas, so that every thread and scratch has its true size. By quarter: coat and legs, hood and breastplate, face; last, cape and gloves. */
const FINE = { wool: 52, leather: [80, 63, 80, 44], steel: [33, 26, 33, 17], skin: 40 };
let fine: DataArrayTexture | null = null;
/** What the eye looks for at arm's length and no figure of this size can carry: twill, the grain of leather, scratches, pores. Four layers in that order; red and green lean the light, blue is roughness, alpha is what lies deep. Flat until the picture is here. */
export function closeUp(): DataArrayTexture {
  if (fine) return fine; const N = 512, data = new Uint8Array(N * N * 16); for (let i = 0; i < data.length; i += 4) { data[i] = data[i + 1] = data[i + 2] = 128; data[i + 3] = 255; }
  const t = fine = new DataArrayTexture(data, N, N, 4); t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8; t.generateMipmaps = true; t.needsUpdate = true;
  if (typeof document !== 'undefined') new ImageLoader().loadAsync('assets/skins/close.webp').then(im => {
    const c = document.createElement('canvas'); c.width = N * 4; c.height = N * 2; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0); const px = g.getImageData(0, 0, N * 4, N * 2).data;
    for (let l = 0; l < 4; l++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = (y * N * 4 + l * N + x) * 4, b = a + N * N * 16, o = ((l * N + y) * N + x) * 4; data[o] = px[a]; data[o + 1] = px[a + 1]; data[o + 2] = px[a + 2]; data[o + 3] = px[b]; } t.needsUpdate = true;
  }).catch(e => { console.warn('close-up skin detail failed to load', e); }); return t;
}
/** Dante alone gets this: wool, leather, steel and skin each answer the light in their own way, down to the thread. Which is which is read from where it lies in his atlas and whether it is metal. */
function close(src: MeshStandardMaterial, at: ReturnType<typeof vec3>) {
  const p = uv(), orm = texture(src.roughnessMap!, p), n = texture(src.normalMap!, p), right = p.x.greaterThan(0.5), low = p.y.greaterThan(0.5), metal = smoothstep(0.35, 0.6, orm.b), steel = orm.b.greaterThan(0.45), skin = right.not().and(low), /* His hose are of the same twill as his hood, dyed near black, with a seam down the outside of each leg and creases where hip and knee bend. */ hose = right.not().and(low.not()).and(steel.not()).and(at.y.greaterThan(0.44)).and(at.y.lessThan(1.02)), /* Below, only his cloak is red: beside it lies the leather of his sleeves. */ dyed = texture(src.map!, p), wool = right.and(low.not().or(p.x.lessThan(0.75).and(dyed.r.greaterThan(dyed.g.mul(3))))).and(steel.not()).or(hose);
  const bend = smoothstep(0.17, 0.02, at.y.sub(0.52).abs()).max(smoothstep(0.16, 0.03, at.y.sub(0.9).abs())).mul(0.75).add(0.25), fold = speck(at.mul(vec3(7, 26, 7))).xy.mul(bend), seam = at.z.sub(0.005).add(speck(at.mul(9)).x.mul(0.006)), line = smoothstep(0.0045, 0.001, seam.abs()).mul(smoothstep(0.1, 0.13, at.x.abs())), hosed = hose.select(float(1), float(0));
  const by = (a: number[]) => low.select(right.select(float(a[3]), float(a[2])), right.select(float(a[1]), float(a[0]))), kind = <T,>(w: T, l: T, i: T, f: T) => (wool as never as { select(a: unknown, b: unknown): ReturnType<typeof float> }).select(w, skin.select(f as never, steel.select(i as never, l as never)));
  const layer = kind(float(0), float(1), float(2), float(3)), many = kind(hose.select(float(66), float(FINE.wool)), by(FINE.leather), by(FINE.steel), float(FINE.skin)), t = texture(closeUp(), p.mul(many)).depth(layer.toInt() as never), lean = t.xy.sub(0.5).mul(2).mul(kind(float(2.2), float(1), float(0.8), float(0.45))), rub = t.z.sub(0.5).mul(2);
  return { normal: normalMap(vec3(n.xy.add(lean.mul(0.5)).add(fold.mul(0.75).add(vec2(seam.mul(260).clamp(-1, 1).mul(line.mul(0.8)), 0)).mul(hosed)) as never, n.z)), deep: mix(float(1), t.w, kind(float(0.75), float(0.8), float(0.35), float(0.3))).mul(/* Oiled leather is dark. As pale as it was painted, a low sun turned it to bare skin. */ kind(hose.select(vec3(0.2, 0.225, 0.28).mul(fold.x.mul(0.5).add(1)).mul(line.mul(-0.6).add(1)), vec3(1)), vec3(0.24, 0.27, 0.33), vec3(1), vec3(1)) as never) as unknown as ReturnType<typeof vec3>, wool: wool.select(float(1), float(0)).mul(metal.oneMinus()), /** Fibres and pores swallow most of what a smooth skin would throw back. */ dull: kind(float(0.35), float(0.42), float(1), float(0.8)),
    rough: kind(float(0.9).add(rub.mul(0.3)), orm.g.mul(0.8).add(rub.mul(0.7)).clamp(0.34, 0.82), orm.g.mul(0.92).add(rub.mul(0.55)), materialRoughness.add(rub.mul(0.2))).clamp(0.16, 1) };
}
/** Light creeps round a fold of coarse wool: its shadow side begins softly and is never cut with a knife. */
class Felted extends PhysicalLightingModel {
  direct(...given: Parameters<PhysicalLightingModel['direct']>) {
    super.direct(...given); type V = ReturnType<typeof vec3>; const i = given[0] as unknown as { lightDirection: V; lightColor: V; reflectedLight: { directDiffuse: { addAssign(n: unknown): void } } }, d = normalView.dot(i.lightDirection), round = d.add(0.45).div(1.45).clamp(0, 1).pow(1.6).sub(d.clamp(0, 1)).max(0);
    i.reflectedLight.directDiffuse.addAssign(i.lightColor.mul(diffuseColor.rgb).mul(round).mul(0.3183 * 0.6));
  }
}
class Wool extends MeshStandardNodeMaterial { setupLightingModel(): never { return new Felted() as never; } }
/** Virgil's toga: the weave of coarse wool close by. What is smoother than wool on him is skin. */
function woollen(src: MeshStandardMaterial) {
  const p = uv(), n = texture(src.normalMap!, p), g = attribute<'vec3'>('grain', 'vec3'), wool = smoothstep(0.66, 0.8, texture(src.roughnessMap!, p).g), /* Spun by hand: no thread runs straight, and here and there the nap lies over them. */ slub = speck(g.mul(vec3(14, 9, 14))), t = texture(closeUp(), vec2(g.x.add(g.z), g.y).mul(19).add(slub.xy.mul(0.12))).depth(float(0).toInt() as never), lean = t.xy.sub(0.5).mul(slub.x.mul(1.6).add(1.5).clamp(0.4, 2.4)).mul(wool), rub = t.z.sub(0.5).mul(2);
  return { normal: normalMap(vec3(n.xy.add(lean.mul(0.5)), n.z)), deep: mix(float(1), t.w, wool.mul(0.75)), wool, rough: materialRoughness.add(rub.mul(0.2).mul(wool)).clamp(0.3, 1) };
}
/** The dead men of the wood: steel that is dark and answers a low sun with a tight glint, and gloves, bone and linen taken down from the white of plaster, all with the grain and scratches of the same close-up. */
function grim(src: MeshStandardMaterial) {
  const p = uv(), orm = texture(src.roughnessMap!, p), n = texture(src.normalMap!, p), c = texture(src.map!, p).rgb, metal = smoothstep(0.3, 0.65, orm.b), t = texture(closeUp(), p.mul(mix(float(19), float(9), metal))).depth(orm.b.greaterThan(0.45).select(float(2), float(1)).toInt() as never), rub = t.z.sub(0.5).mul(2), pale = smoothstep(0.06, 0.4, luminance(c));
  return { colour: c.mul(mix(mix(float(1), float(0.42), pale), mix(float(0.75), float(0.5), pale), metal)).mul(mix(vec3(1.04, 0.98, 0.9), vec3(0.94, 0.98, 1.04), metal)).mul(mix(float(1), t.w, 0.7)), normal: normalMap(vec3(n.xy.add(t.xy.sub(0.5).mul(mix(float(1), float(0.7), metal))), n.z)), rough: mix(orm.g.mul(0.92).add(rub.mul(0.5)), orm.g.mul(0.62).add(rub.mul(0.5)), metal).clamp(0.2, 1) };
}
/** His laurel is old bronze and no paper crown: its veins are not drawn in yellow, and it has no light of its own. */
const wreath = (g: ReturnType<typeof vec3>) => { const p = uv(); return smoothstep(1.6, 1.62, g.y).mul(p.x.greaterThan(0.75).and(p.x.lessThan(0.875)).and(p.y.greaterThan(0.75)).and(p.y.lessThan(0.875)).select(float(1), float(0))); };
/** 1 on the outside of him, almost nothing on his lining: the back of any cloth, and whatever within the hood faces inward or is not the hood's own red. No lamp may show it: they shine through cloth, and lit it reads as a pale mask. */
const FILL = 0.8;
function lining(g: ReturnType<typeof vec3>, c: ReturnType<typeof vec3>) {
  const inward = smoothstep(-0.25, 0.1, normalGeometry.dot(vec3(g.x, g.y.sub(1.68), g.z.add(0.01)).normalize())), red = smoothstep(1.25, 1.9, c.r.div(c.g.max(0.004)));
  return mix(float(1), inward.mul(red), smoothstep(1.54, 1.6, g.y)).mul(frontFacing.select(float(1), float(0.12))).mul(0.96).add(0.04);
}
/** The sculptor's own surface, with what the game needs of it: it burns away, its eyes and edges light, and it flares when struck. */
function skinMaterial(id: BodyId, src: MeshStandardMaterial, whole = false, cloth: { mesh: Mesh; cloth: Cloth } | null = null): MeshStandardNodeMaterial {
  const dress = id === 'hero' ? wearing() : id, old = dress === 'pilgrim', key = `${id === 'hero' ? 'hero/' : ''}${dress}${whole ? '/whole' : ''}`, had = cloth ? undefined : mats.get(key); if (had) return had; const m: MeshStandardNodeMaterial = id === 'hero' && !old ? new (cloth?.cloth.plan.wool ? Felt : MeshPhysicalNodeMaterial)({ side: DoubleSide }) : new ((id as string) === 'virgil' ? Wool : MeshStandardNodeMaterial)({ side: DoubleSide }); m.map = src.map; m.normalMap = src.normalMap; m.normalScale.copy(src.normalScale); m.roughnessMap = src.roughnessMap; m.metalnessMap = src.metalnessMap; m.roughness = src.roughness; m.metalness = src.metalness; m.color.copy(src.color); m.alphaTest = whole ? 0 : src.alphaTest;
  const of = (o: Object3D | null | undefined) => o?.userData.look as SkinLook | undefined, grain = attribute<'vec3'>('grain', 'vec3'), glow = uniform(new Color()).onObjectUpdate(({ object }, self) => { const l = of(object); if (l) self.value.copy(l.glow); });
  const dis = uniform(0).onObjectUpdate(({ object }) => of(object)?.dissolve ?? 0), heat = uniform(0).onObjectUpdate(({ object }) => of(object)?.heat ?? 0), edge = uniform(0).onObjectUpdate(({ object }) => of(object)?.edge ?? 0);
  const rise = uniform(0).onObjectUpdate(({ object }) => of(object)?.rise ?? 0), gone = dis.mul(1.05).mul(float(1).sub(rise)).add(dis.mul(2.6).sub(grain.y.mul(0.85)).clamp(0, 1.05).mul(rise)), /* Nothing is worked out for a body that is all there. */ left = onlyIf(dis.greaterThan(0), float(1), () => speck(grain.mul(vec3(9, 5, 9)).add(vec3(0, time.mul(-0.5), 0))).x.mul(0.62).add(speck(grain.mul(27)).y.mul(0.3)).add(0.5).clamp(0.02, 0.98).sub(gone)), cut = bloodied(grain, id === 'hero'), plain = src.map ? texture(src.map, uv()) : vec4(1), /* His tunic was painted pure red, with nothing else in it, and glowed beside a dyed cloak. */ vivid = plain.r.sub(plain.g.max(plain.b)), raw = old ? vec4(plain.rgb.mul(smoothstep(0.05, 0.16, vivid).mul(-0.68).add(1)).add(vec3(0, 0.004, 0.0035).mul(smoothstep(0.05, 0.16, vivid))), plain.a) : plain, skin = cloth?.cloth.dye ? vec4(mix(vec3(...cloth.cloth.dye).mul(plain.r.div(0.043).pow(0.75)), plain.rgb, texture(src.metalnessMap!, uv()).b.mul(1.2).min(1)), plain.a) : raw, lined = old ? lining(grain as never, plain.rgb as never) : id === 'hero' ? (cloth ? /* its lining is wool too, and takes light */ frontFacing.select(float(1), float(0.75)) : frontFacing.or(uv().x.max(uv().y).lessThan(0.5)).select(float(1), float(0.2))) : float(1) /* The first quarter of his picture is coat and legs: thin layers that push through each other when he walks, and must not show as black holes. */, here = left.greaterThan(0).and(cut.here); if (id !== 'hero') { m.maskShadowNode = here; m.maskNode = here.and(veiled()); }
  const cold = uniform(0).onObjectUpdate(({ object }) => of(object)?.frost ?? 0), icy = id === 'hero' ? float(0) : onlyIf(cold.greaterThan(0), float(0), () => smoothstep(0, 0.16, cold.mul(1.3).sub(speck(grain.mul(vec3(7, 5, 7))).x.mul(0.5).add(speck(grain.mul(31)).y.mul(0.22)).add(0.5).clamp(0.02, 1.1)))), vein = id === 'hero' ? float(0) : onlyIf(cold.greaterThan(0), float(0), () => smoothstep(0.07, 0, speck(grain.mul(19)).x.abs()));
  // Plate and cloth are told apart by what shines. Mud lies thickest at the feet, and what it covers is dull.
  const wears = id.startsWith('umbra'), w3 = (f: (w: Wear) => readonly number[]) => uniform(new Vector3(1, 1, 1)).onObjectUpdate(({ object }, self) => { const v = f(of(object)?.wear ?? PLAIN); /* Half as strong as on the plain bodies these colours were mixed for: each now has colours of his own. */ self.value.set(v[0] ** 0.5, v[1] ** 0.5, v[2] ** 0.5); }), mire = uniform(0).onObjectUpdate(({ object }) => of(object)?.wear?.mud ?? 0), mud = wears ? smoothstep(-0.12, 0.16, mire.mul(1.15).sub(grain.y).add(speck(grain.mul(vec3(16, 9, 16))).x.mul(0.22)).add(speck(grain.mul(41)).y.mul(0.1))).mul(smoothstep(0, 0.02, mire)).mul(0.86) : float(0);
  type C3 = ReturnType<typeof vec3>; const worn = (c: C3): C3 => wears ? mix(c.mul(mix(w3(w => w.cloth), w3(w => w.metal), smoothstep(0.3, 0.6, materialMetalness))), vec3(0.034, 0.024, 0.016).mul(speck(grain.mul(23)).x.mul(0.35).add(1)), mud) as unknown as C3 : c;
  const dead = wears && src.map && src.normalMap && src.roughnessMap ? grim(src) : null, char = id === 'hero' ? float(0) : uniform(0).onObjectUpdate(({ object }) => Math.max(0, -(of(object)?.fire ?? 0))), flesh = mix(cut.colour(worn((dead ? dead.colour : skin.rgb).mul(uniform(src.color)) as never) as never), vec3(0.009, 0.007, 0.006), char.mul(0.94)); const near = cloth ? weave(m, cloth.mesh, cloth.cloth) : id === 'hero' && !old ? close(src, grain as never) : (id as string) === 'virgil' ? woollen(src) : null; m.colorNode = vec4(mix(near ? flesh.mul(near.deep).mul(id === 'hero' && !cloth ? mix(vec3(1), vec3(0.62, 0.5, 0.4).mul(float(0.3).div(luminance(plain.rgb).max(0.01)).min(1)), wreath(grain as never)) : vec3(1)) : flesh, mix(flesh.mul(vec3(0.25, 0.4, 0.55)).add(vec3(0.16, 0.3, 0.4)), vec3(0.8, 0.93, 1), vein.mul(0.7)), icy.mul(0.92)), skin.a); if (near) m.normalNode = near.normal; if (near && 'dull' in near) { const nap = m as MeshPhysicalNodeMaterial; /* The down on wool catches the light at its edge. */ nap.sheenNode = flesh.mul(1.0).add(vec3(0.012, 0.008, 0.008)).mul(near.wool); nap.sheenRoughnessNode = float(0.55); nap.specularIntensityNode = near.dull; } else if (cut.normal) m.normalNode = cut.normal((dead ? dead.normal : materialNormal) as never); else if (dead) m.normalNode = dead.normal; m.roughnessNode = mix(cut.rough((near ? near.rough : wears ? mix(dead ? dead.rough : materialRoughness, float(0.92), mud) : materialRoughness) as never), float(0.12), icy.mul(0.85)); m.metalnessNode = cut.metal((wears ? materialMetalness.mul(mud.oneMinus()) : materialMetalness) as never).mul(icy.mul(0.7).oneMinus());
  const burn = smoothstep(0.12, 0.0, left).mul(smoothstep(0.0, 0.05, dis)), rim = float(1).sub(normalView.dot(positionViewDirection).abs()), thin = rim.pow(4), wide = rim.pow(2);
  let light = glow.mul(burn.mul(1.6).add(thin.mul(edge).mul(0.05)).add(wide.mul(heat).mul(0.2))).add((id === 'hero' ? /* Among eighty of them the eye must find him at once. */ old ? vec3(0.13, 0.085, 0.08) : vec3(0.075, 0.066, 0.07) : vec3(0.0175, 0.019, 0.026)).mul(rim.pow(id === 'hero' ? 4 : 3)).mul(id === 'hero' ? smoothstep(2.2, 4.5, positionView.z.negate()) : float(1))).add(id === 'hero' ? /* And his red carries across a court. */ flesh.mul(smoothstep(2.5, 4.5, positionView.z.negate()).mul(smoothstep(0.02, 0.12, vivid)).mul(old ? 0.95 : 0.12)).add(/* A little light of the lens's own: with the sun behind him he was a black shape. */ flesh.mul(vec3(0.85, 0.95, 1.1)).mul(normalView.dot(positionViewDirection).max(0)).mul(old ? 0 : FILL).mul(wreath(grain as never).mul(-0.85).add(1))) : vec3(0)).add(cut.flash).add(vec3(0.16, 0.42, 0.62).mul(icy).mul(wide.mul(0.5).add(vein.mul(0.12))));
  const e = EYES[id]; if (e) { const big = (id as string) === 'plutus' ? 1.5 : huge(id) ? 0.7 : id.startsWith('umbra') ? 2.1 : 1 /* An ember deep in the socket, not a lamp on the face. */, p = vec3(grain.x.abs().sub(e[3]), grain.y.sub(e[1]), grain.z.sub(e[2])), d = p.mul(id.startsWith('umbra') ? vec3(1.15, 1.35, 0.55) : vec3(1, 1.5, 0.55)).length().mul(big); light = light.add(glow.mul(smoothstep(0.022, 0.004, d).mul(3.2).add(smoothstep(0.05, 0.0, d).mul(0.35)))); }
  if (id !== 'hero') {
    const fire = uniform(0).onObjectUpdate(({ object }) => of(object)?.fire ?? 0), tall = EYES[id]?.[1] ?? 1.62;
    light = light.add(onlyIf(fire.greaterThan(0), vec3(0), () => {
      const y = grain.y.div(tall), x = grain.x.abs().div(tall), down = float(0.96).sub(fire.mul(0.36)), run = smoothstep(down, down.add(0.07), y).mul(smoothstep(0.94, 0.88, y)).mul(smoothstep(0.125, 0.08, x)).mul(smoothstep(0, 0.05, fire)), warp = speck(grain.mul(11)).x, ribs = y.mul(190).add(x.mul(95)).add(warp.mul(1.9)).sin().mul(0.5).add(0.5), between = ribs.pow(5).mul(smoothstep(0.004, 0.03, x)).mul(warp.mul(0.9).add(0.75).clamp(0.12, 1.3)), beat = speck(grain.mul(vec3(14, 8, 14)).add(vec3(0, time.mul(2.4), 0))).y.mul(0.5).add(0.75);
      return vec3(7, 1.35, 0.13).mul(run).mul(between.add(0.035)).mul(beat);
    }));
  }
  if (id === 'hero') light = light.add(vec3(0.3, 0.45, 0.58).mul(rim.pow(2.2)).mul(uniform(0).onObjectUpdate(() => SADDLE.rim)).mul(normalView.y.mul(0.5).add(0.6))).add(flesh.mul(vec3(1.25, 0.98, 0.9)).mul(normalView.dot(positionViewDirection).max(0).mul(0.55).add(0.45)).mul(uniform(0).onObjectUpdate(() => SADDLE.fill)));
  m.outputNode = vec4(output.rgb.mul(lined), FIGURE); m.emissiveNode = near && !old ? light.add(signLight().mul(float(1).sub(texture(src.roughnessMap!, uv()).r)).mul(luminance(texture(src.map!, uv()).rgb).mul(1.5).add(0.06))) : light; m.envMapIntensity = src.envMapIntensity; if (!cloth) mats.set(key, m); return m;
}
/** Only the torn hem of Dante's cloak has holes in it. All the rest of him is drawn with no test for holes: a card that must first ask whether a point is there at all cannot throw away the shirt behind the cloak, and works out every layer of him. */
const TORN = { pilgrim: [0.74, 1, 0.86], hawk: [0.5, 0.75, 0.85] };
function parted(g: BufferGeometry) {
  if (g.groups.length || !g.index) return; const t = g.getAttribute('uv'), ix = g.index, solid: number[] = [], torn: number[] = [], [lo, hi, top] = wearing() === 'pilgrim' ? TORN.pilgrim : TORN.hawk, holed = (i: number) => t.getX(i) > lo && t.getX(i) < hi && t.getY(i) > top;
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); (holed(a) || holed(b) || holed(c) ? torn : solid).push(a, b, c); }
  g.setIndex([...solid, ...torn]); g.addGroup(0, solid.length, 0); if (torn.length) g.addGroup(solid.length, torn.length, 1);
}
/** The still head and eyes that a body was built with are left out where a living face takes their place. They go on throwing its shadow. */
function behead(g: BufferGeometry, still: readonly (readonly [number, number, number, number])[], cell: number) {
  if (g.userData.headless || !g.index) return; g.userData.headless = true; plain(g, cell); const t = g.getAttribute('uv'), ix = g.index, keep: number[] = [], of = (i: number) => { const x = t.getX(i), y = t.getY(i); return still.findIndex(s => x >= s[0] && y >= s[1] && x <= s[2] && y <= s[3]); };
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); const n = of(a); if (n < 0 || of(b) !== n || of(c) !== n) keep.push(a, b, c); } g.setIndex(keep);
}
/** Where each point is on the body at rest, in metres: the file packs positions into its own units. */
function grain(m: SkinnedMesh) {
  if (!m.userData.rest) { const at = new Vector3(); m.updateWorldMatrix(true, false); m.userData.rest = Object.fromEntries(m.skeleton.bones.map(b => [b.name, b.getWorldPosition(at).toArray()])); }
  if (m.geometry.getAttribute('grain')) return; const p = m.geometry.getAttribute('position'), out = new Float32Array(p.count * 3), v = new Vector3(); m.skeleton.update();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld).toArray(out, i * 3); } m.geometry.setAttribute('grain', new Float32BufferAttribute(out, 3));
}
let leather: MeshStandardNodeMaterial | null = null;

/** Where the left hand is to go, in body space, and how much of that to show. `twist` turns the shoulders to the left, `lean` tips them back. */
export interface Reach { w: number; want: number; rate: number; x: number; y: number; z: number; palm: 'up' | 'down' | 'ahead'; curl: number; twist: number; lean: number; /** A clip of this name takes the arm over. */ id: string; t: number; /** Locked round a neck: the elbow comes up in front. */ hook?: boolean }
const LEFT = ['Chest', 'Neck1', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', ...FINGERS.flatMap(f => [1, 2].map(j => `Left${f}${j}`))];
// --- body -----------------------------------------------------------------------
interface Part { o: Object3D; up: number; rest: Vector3 }
interface Track { bone: number; at: { evaluate(t: number): ArrayLike<number> }; hips: boolean }
interface Shoe { on: boolean; x: number; z: number; dx: number; dz: number; /** 0 on the ground, or how far through a step. */ sw: number }
export class Skin {
  /** Whether to draw him in fewer triangles: for one who is some way off. */ coarse: (on: boolean) => void = () => {};
  readonly model = new Group(); readonly mesh: SkinnedMesh; /** The sword. Its own -Z runs to the point. */ readonly blade = new Group(); /** What a squanderer has in his hand. */ sack: Mesh | null = null;
  /** His face, if he has one that lives. */ face: Face | null = null;
  /** Name of the clip on show, or '' when the body follows the procedural pose. */ playing = '';
  private id: BodyId; private rig: Rig; private parts: Part[] = []; private n = new Map<string, number>(); private q: Quaternion[] = []; private shown: Quaternion[] = []; private gp: Vector3[] = []; private gq: Quaternion[] = [];
  private hips = new Vector3(); private hipsShown = new Vector3(); private blend: Blend; private first = true; private clips = new Map<string, Track[]>(); private fist: Quaternion[] = []; private open: Quaternion[] = [];
  private shoe: Shoe[] = [0, 1].map(() => ({ on: false, x: 0, z: 0, dx: 0, dz: 0, sw: 0 })); private grip: { p: Vector3; q: Quaternion }[]; private len: { up: number; low: number; leg: number; ankle: number; thigh: number; shin: number }; private bindArm: Quaternion[]; private sheathQ = new Quaternion(); private left = false; private stays = new Matrix4(); private under = LEFT.map(() => new Quaternion()); private look: SkinLook; private skip = 0; private wx = 0; private wz = 0; private cx = 0; private cz = 0;
  constructor(id: BodyId, k: Skel, look: SkinLook, unit = 1, nth = 0) {
    this.id = id; this.look = look; this.unit = unit; this.nth = nth; const rig = this.rig = makeRig(id); this.model.add(rig.root); rig.root.updateMatrixWorld(true); let mesh!: SkinnedMesh; rig.root.traverse(o => { if (o instanceof SkinnedMesh) mesh = o; }); this.mesh = mesh;
    grain(mesh); { const src = mesh.material as MeshStandardMaterial; const f = faceOf(id); if (f) behead(mesh.geometry, f.still, id === 'hero' ? 0.045 : 0.06); if (id === 'hero') { parted(mesh.geometry); mesh.material = [skinMaterial(id, src, true), skinMaterial(id, src)]; } else mesh.material = skinMaterial(id, src); } mesh.userData.look = look; if (id === 'hero') VEIL.spare = look; mesh.userData.gore = gore((id as string) === 'brute' ? HUNCH : huge(id) ? BIG : (id as string) === 'fiend' ? FIEND : TEE); for (const w of rig.worn) { tuckIn(mesh.geometry, mesh.geometry.getAttribute('grain') as BufferAttribute, mesh.matrixWorld.clone().multiply(mesh.bindMatrixInverse).multiply(mesh.skeleton.bones[0]!.matrixWorld).multiply(mesh.skeleton.boneInverses[0]!).multiply(mesh.bindMatrix), w.cloth); const c = w.cloth.maps, d = new MeshStandardMaterial({ map: c.colour, normalMap: c.normal, roughnessMap: c.feel, metalnessMap: c.feel, metalness: 1, roughness: 1 }); d.envMapIntensity = (mesh.material as MeshStandardMaterial[])[0]!.envMapIntensity; w.mesh.material = skinMaterial(id, d, true, w); w.mesh.userData.look = look; w.mesh.userData.gore = mesh.userData.gore; standIn(w.mesh, 0.045); } mesh.boundingSphere = new Sphere(new Vector3(0, 1, 0), 2.6); mesh.frustumCulled = true; standIn(mesh, id === 'hero' ? 0.045 : huge(id) ? 0.09 : 0.06); if (id !== 'hero') this.coarse = afar(mesh);
    { const f = faceOf(id); if (f) { mesh.updateWorldMatrix(true, false); this.face = new Face(id === 'hero' ? wearing() : id, f.scene, mesh, closeUp(), nth + 1); for (const w of rig.worn) { const g = this.face.skin.geometry, at = (mesh.userData.rest as Record<string, number[]>).Head!; nape(g); tuckIn(g, g.getAttribute('grain') as BufferAttribute, new Matrix4().makeTranslation(at[0]!, at[1]!, at[2]!), w.cloth); } } }
    const walk = (o: Object3D, up: number) => { if (/^(Cape|Skirt|Body|Eye)/.test(o.name) || /(Grip|Twist|Elbow|Knee)$/.test(o.name)) return; const i = this.parts.length; this.parts.push({ o, up, rest: o.position.clone() }); this.n.set(o.name, i); for (const c of o.children) walk(c, i); }; walk(rig.bone('Root'), -1);
    for (const _ of this.parts) { this.q.push(new Quaternion()); this.shown.push(new Quaternion()); this.gp.push(new Vector3()); this.gq.push(new Quaternion()); this.fist.push(new Quaternion()); this.open.push(new Quaternion()); }
    { const limb = new Array<number>(this.parts.length).fill(-1); SIDES.forEach((n, i) => { for (const [k, on] of [[0, ['Arm', 'ForeArm', 'Hand']], [2, ['Leg', 'Shin', 'Foot']]] as const) for (const b of on) limb[this.n.get(n + b)!] = i + k; }); this.blend = new Blend(this.parts.length, limb); } this.grip = SIDES.map(s => { const g = rig.bone(`${s}Grip`); return { p: g.position.clone(), q: g.quaternion.clone() }; }); const L = (n: string) => this.parts[this.n.get(n)!].rest, shin = L('LeftShin').length(), low = L('LeftFoot').length(), ankle = rig.bone('LeftFoot').getWorldPosition(new Vector3()).y;
    this.hipsUp = rig.bone('Hips').getWorldPosition(new Vector3()).y; this.len = { up: L('LeftForeArm').length(), low: L('LeftHand').length(), thigh: shin, shin: low, leg: (shin + low) / (k.thigh + k.shin), ankle };
    // Their arms rest straight out, ours half way down.
    this.bindArm = [0, 1].map(i => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), side(i) * Math.PI / 4).multiply(k.bindQ[B.arm[i]]).invert());
    const w = rig.hold('Right', SWORD[id]?.id ?? null); if (w) { w.removeFromParent(); this.blade.add(w); if (id === 'hero') { bloodyWeapon(w); w.traverse(o => { o.userData.gore = this.mesh.userData.gore; }); } standIns(w); } if ((id as string) === 'squanderer') { this.sack = sack(); this.sack.scale.setScalar(1.1); this.blade.add(this.sack); } this.blade.name = 'blade'; this.model.add(this.blade);
    // How a hand closes is taken from one that is holding a sword.
    const any = clipIds().find(c => c === (id === 'hero' ? 'hero/light1' : huge(id) ? 'brute/idle' : 'umbra/cut')); if (any) { this.sample(any, marksOf(any)!.hit[0] ?? 0); FINGERS.forEach(f => SIDES.forEach(s => [1, 2].forEach(j => { const i = this.n.get(`${s}${f}${j}`); if (i !== undefined) this.fist[i].copy(this.q[i]); }))); SIDES.forEach((s, h) => FINGERS.forEach(f => [1, 2].forEach(j => { const i = this.n.get(`${s}${f}${j}`), o = this.n.get(`Right${f}${j}`); if (i !== undefined && o !== undefined && !h) { const q = this.fist[o]; this.fist[i].set(q.x, -q.y, -q.z, q.w); } }))); }
    const sh = k.b.sheath; if (sh) {
      this.slung = this.sling(sh.d);
      const g = scabbard();
      const s = new Mesh(g, leather!), h = rig.bone('Hips'); s.castShadow = s.receiveShadow = true; h.add(s); this.scabbard = { o: s, at: new Vector3(...sh.p).sub(k.bindP[B.pelvis]), d: sh.d }; this.sling(sh.d);
    }
  }
  private scabbard: { o: Object3D; at: Vector3; d: readonly number[] } | null = null; private slung = '';
  /** Which way the scabbard hangs from the hip. It swings to lie along a man who lies down, and back behind one who kneels, or it would stand in the air or in the ground. */
  private sling(d: readonly number[]) { const s = this.scabbard; a1.set(d[0], d[1], d[2]).normalize(); a2.copy(a1).negate(); a3.copy(UP).cross(a2).normalize(); this.sheathQ.setFromRotationMatrix(m4.makeBasis(a3, new Vector3().crossVectors(a2, a3), a2)); if (s) { s.o.quaternion.copy(this.sheathQ); s.o.position.copy(s.at).addScaledVector(a1, 0.05 + 0.37 * s.o.scale.z); } return d.join(); }
  get swing() { return { bone: this.blade as Object3D, base: SWORD[this.id]?.base ?? 0, tip: SWORD[this.id]?.tip ?? 0 }; }
  has(id: string) { return this.find(id) !== null; }
  bone(name: string): Object3D | undefined { const i = this.n.get(name); return i === undefined ? undefined : this.parts[i].o; }
  private names = new Map<string, string | null>();
  /** The clip that shows a cue, or null. */
  find(id: string) { let n = this.names.get(id); if (n === undefined) this.names.set(id, n = named(id, this.nth)); return n; }
  /** After a teleport, or when it comes back into sight. */
  /** The next motion starts from the body just as it was last drawn, bent limbs and all, and where that was in the world, however its root has been moved since. */
  keep() { this.held = true; } private held = false; private stayed = false;
  private stay() {
    const i = this.n.get('Hips')!, h = this.parts[i].o, up = h.parent!; this.parts.forEach((p, j) => this.shown[j].copy(p.o.quaternion)); up.updateWorldMatrix(true, false); HM.copy(up.matrixWorld).invert().multiply(h.matrixWorld).decompose(this.hipsShown, this.shown[i], HV); this.blend.stop(); this.stayed = true;
  }
  reset() { this.first = true; this.rig.reset(); for (const s of this.shoe) { s.on = false; s.dx = s.dz = s.sw = 0; } this.trod = null; this.wounds.clear(); }

  // --- a captured moment ---
  private tracks(id: string) {
    let t = this.clips.get(id); if (t) return t; const c: AnimationClip = this.rig.clip(id); t = []; for (const k of c.tracks) { const [name, what] = k.name.split('.'), bone = this.n.get(name); if (bone === undefined || name === 'Root' || what === 'scale' || what === 'position' && name !== 'Hips') continue; t.push({ bone, hips: what === 'position', at: (k as unknown as { createInterpolant(): Track['at'] }).createInterpolant() }); }
    this.clips.set(id, t); return t;
  }
  private sample(id: string, t: number) { for (const q of this.q) q.identity(); for (const k of this.tracks(id)) { const v = k.at.evaluate(t); if (k.hips) this.hips.set(v[0], v[1], v[2]); else this.q[k.bone].set(v[0], v[1], v[2], v[3]).normalize(); } }
  /** Where every joint is, from `rot` and the hips. */
  private fk(rot: Quaternion[], hips: Vector3) { for (let i = 0; i < this.parts.length; i++) { const p = this.parts[i], u = p.up; if (u < 0) { this.gp[i].copy(p.rest); this.gq[i].copy(rot[i]); continue; } this.gq[i].copy(this.gq[u]).multiply(rot[i]); if (p.o.name === 'Hips') this.gp[i].copy(hips); else this.gp[i].copy(p.rest).applyQuaternion(this.gq[u]).add(this.gp[u]); } }
  private set(i: number, g: Quaternion, rot: Quaternion[]) { this.gq[i].copy(g); const u = this.parts[i].up; rot[i].copy(this.gq[u]).invert().multiply(g); }
  /** Bends one leg so that its ankle comes to `at`, the knee keeping its side. */
  private leg(i: number, at: Vector3, rot: Quaternion[], k: Skel, knee: Vector3, hinge: Vector3, foot: Quaternion) {
    const s = SIDES[i], a = this.n.get(`${s}Leg`)!, b = this.n.get(`${s}Shin`)!, c = this.n.get(`${s}Foot`)!, root = this.gp[a].copy(this.parts[a].rest).applyQuaternion(this.gq[this.parts[a].up]).add(this.gp[this.parts[a].up]); pole.copy(knee);
    k.ik(root, at, this.len.thigh, this.len.shin, pole, mid, end); limbQuat(a1.copy(mid).sub(root), hinge, q1); this.set(a, q1, rot); limbQuat(a1.copy(end).sub(mid), hinge, q1); this.gp[b].copy(mid); this.set(b, q1, rot); this.gp[c].copy(end); this.set(c, foot, rot);
  }
  /** 1 in the air of a rush, 0 from just before the blow lands: he strikes with his feet on the ground, or sliding along it. */ private skim = 1;
  /** The last step of each foot in a rush: from, to, how long, how far through. */ private land = [0, 1].map(() => ({ d: 0, t: 0, x: 0, z: 0, tx: 0, tz: 0, up: 0 }));
  private gwx = 0; private gwz = 0; private gwy = 0; private gale = new Vector3(); private asked = -1;
  /** Where the feet were last seen, in the world: x and z of each. */ private trod: number[] | null = null; private px = 0; private pz = 0; private rush = 0;
  /** Feet that bear weight stay where they are in the world, however far the sim carries the body over them, and when it has gone too far one of them steps after it. A body thrown forward faster than legs can follow is in the air until it lands. */
  private plant(id: string, t: number, w: Frame, dt: number, k: Skel, begins: boolean, rem = 0, to: { x: number; z: number; first: boolean }[] | null = null) {
    const M = marksOf(id)!, act = M.hit.length > 0 && !/death|down|launch|getup/.test(id), low = this.len.ankle * 1.3; this.fk(this.q, this.hips); const vx = dt > 0 ? (w.x - this.px) / dt : 0, vz = dt > 0 ? (w.z - this.pz) / dt : 0, sp = Math.hypot(vx, vz); if (dt > 0) this.rush = sp < 25 ? sp : 0; const fast = this.rush > 4.8 * Math.sqrt(w.s);
    for (let i = 0; i < 2; i++) {
      const s = this.shoe[i], u = this.shoe[1 - i], c = this.n.get(`${SIDES[i]}Foot`)!, p = this.gp[c], left = (i === 0) !== this.mirror, down = M.plant[left ? 'left' : 'right'].some(r => t >= r[0] - 0.02 && t <= r[1]) || act && p.y < low, wx = w.x + (p.x * w.cos + p.z * w.sin) * w.s, wz = w.z + (-p.x * w.sin + p.z * w.cos) * w.s;
      // The blow begins from the feet as they stand, so that getting to where it wants them is a step.
      if (begins && act && this.trod) { s.dx = this.trod[i * 2] - wx; s.dz = this.trod[i * 2 + 1] - wz; const l = Math.hypot(s.dx, s.dz); if (l > 0.7) { s.dx *= 0.7 / l; s.dz *= 0.7 / l; } s.on = false; s.sw = 0; }
      // The last step of a rush goes to where the blow will be struck from, and the body arrives over it.
      if (to) { const a = to[i], m = this.land[i]; if (m.d <= 0) { m.d = Math.max(rem * 0.5, a.first ? rem - 0.3 * w.s / sp : rem, 0.02); m.t = 0; m.x = wx + s.dx; m.z = wz + s.dz; m.tx = w.x + vx * rem + (a.x * w.cos + a.z * w.sin) * w.s; m.tz = w.z + vz * rem + (-a.x * w.sin + a.z * w.cos) * w.s; } }
      if (this.land[i].d > 0) { const m = this.land[i]; m.t += dt; const u = Math.min(1, m.t / m.d), e = u * (2 - u) * 0.35 + u * u * (3 - 2 * u) * 0.65; s.on = true; s.sw = 0; s.x = m.x + (m.tx - m.x) * e; s.z = m.z + (m.tz - m.z) * e; s.dx = s.x - wx; s.dz = s.z - wz; m.up = u < 1 ? Math.sin(Math.PI * u) * 0.09 : 0; if (rem <= 0 && u >= 1) m.d = 0; continue; } this.land[i].up = 0;
      if (s.sw > 0) { s.sw += dt / 0.16; if (fast) s.sw = Math.min(s.sw, 0.6); const e = 1 - Math.exp(-dt * 22), lead = fast ? 0 : 0.05; s.dx += (vx * lead - s.dx) * e; s.dz += (vz * lead - s.dz) * e; if (s.sw >= 1) { s.sw = 0; s.on = down; s.x = wx + s.dx; s.z = wz + s.dz; } }
      else if (down && !s.on && fast && act && !begins) s.sw = 0.5;
      else if (down) {
        if (!s.on) { s.on = true; s.x = wx + s.dx; s.z = wz + s.dz; } s.dx = s.x - wx; s.dz = s.z - wz; const l = Math.hypot(s.dx, s.dz), far = act ? 0.8 : 0.34;
        if (act && dt > 0 && (fast && l > 0.1 || l > 0.5 || l > 0.17 && (u.sw === 0 || u.sw > 0.7))) { s.sw = 0.14; s.on = false; } if (l > far) { s.dx *= far / l; s.dz *= far / l; s.x = wx + s.dx; s.z = wz + s.dz; }
      } else { s.on = false; const e = Math.exp(-dt * 13); s.dx *= e; s.dz *= e; }
    }
    this.px = w.x; this.pz = w.z;
    // Hips go half way with the feet, so that a long step is taken by the whole body and not by one knee.
    /* But as his steel arrives the body is where the blow is struck from, and the legs make up the rest. */ const [l, r] = this.shoe, b0 = Math.hypot(l.dx + r.dx, l.dz + r.dz) * 0.25, bk = this.id === 'hero' && act && b0 > 0 ? Math.min(1, 0.4 * this.skim / b0) : 1, bx = (l.dx + r.dx) * 0.25 * bk, bz = (l.dz + r.dz) * 0.25 * bk, body = (x: number, z: number, o: Vector3) => o.set((x * w.cos - z * w.sin) / w.s, 0, (x * w.sin + z * w.cos) / w.s); body(bx, bz, a1); this.hips.add(a1); this.fk(this.q, this.hips);
    for (let i = 0; i < 2; i++) {
      const s = this.shoe[i], n = SIDES[i], h = this.n.get(`${n}Leg`)!, c = this.n.get(`${n}Foot`)!, at = body(s.dx - bx, s.dz - bz, new Vector3()).add(this.gp[c]), low = this.len.ankle * 0.9; if (at.y < low) at.y = low; if (this.land[i].d > 0) at.y += this.land[i].up * this.hipsUp; else if (s.sw > 0) at.y += Math.sin(Math.PI * Math.min(1, s.sw)) * 0.15 * this.hipsUp * (fast ? this.skim : 1); else if (at.y > low && at.distanceToSquared(this.gp[c]) < 1e-6) continue;
      const kn = this.gp[this.n.get(`${n}Shin`)!].clone().sub(this.gp[h]), hinge = new Vector3(1, 0, 0).applyQuaternion(this.gq[h]), toe = this.n.get(`${n}ToeBase`)!, tq = this.q[toe].clone(); this.leg(i, at, this.q, k, kn, hinge, this.gq[c].clone()); this.q[toe].copy(tq);
    }
  }

  // --- getting about on recorded motion ---
  private mover: Mover | null = null; private seat: number[] = []; private lock = [0, 1].map(() => ({ on: false, x: 0, z: 0, dx: 0, dz: 0, up: 0, low: 0 }));
  /** Whether he has the book of movement and can be asked to go by it. */ get goes() { if (this.id !== 'hero') return false; if (!this.mover) { const s = search(this.hipsUp); if (s) { this.mover = new Mover(s); this.seat = s.book.joints.map(j => this.n.get(j)!); } } return !!this.mover; }
  /** The arms of the guard every blow begins from, and how far he has gone into it: the sword's, and the spear's with both hands on it. */ private wards: ({ i: number; q: Quaternion; arm: boolean }[] | null)[] = [null, null]; private ready = 0; private tilt = 0;
  private guards() {
    const two = HERO.spear && !!marksOf('hero/spear-thrust'), had = this.wards[+two]; if (had) return had; const keep = this.q.map(q => q.clone()), h = this.hips.clone(); this.sample(two ? 'hero/spear-thrust' : ['hero/stance', 'hero/cuts'].find(c => marksOf(c)) ?? 'hero/light1', 0);
    const ward = ['Spine1', 'Spine2', 'Chest', ...SIDES.flatMap(s => [`${s}Shoulder`, `${s}Arm`, `${s}ForeArm`, `${s}Hand`])].filter(n => this.n.has(n)).map(n => ({ i: this.n.get(n)!, q: this.q[this.n.get(n)!].clone(), arm: /Left|Right/.test(n) })), c = this.mover?.s.book.clips.find(c => c.kind === 'guard-idle');
    if (c) { const B = this.mover!.s.book, J = this.seat.length, of = (i: number, q: Quaternion) => { const j = this.seat.indexOf(i), o = (c.at + 20) * J * 4 + j * 4; if (j >= 0) q.set(B.turn[o], B.turn[o + 1], B.turn[o + 2], B.turn[o + 3]).normalize(); return j >= 0; };
      /* The arms are where a blow begins, and with the sword those of the wide guard, blade out beside him and its point low, so that he can be read as a shape; the back is that of a man standing up straight. A spear is held across a chest turned away from the foe, so there what the hips lack of that turn the back makes good. */
      if (!two) { for (const g of ward) if (!g.arm) of(g.i, g.q); } else { const y = (q: Quaternion) => 2 * Math.atan2(q.y, q.w), i = this.n.get('Hips')!, q = new Quaternion(); if (of(i, q)) { const d = Math.atan2(Math.sin(y(this.q[i]) - y(q)), Math.cos(y(this.q[i]) - y(q))) / 3; for (const g of ward) if (!g.arm) g.q.premultiply(q1.setFromAxisAngle(UP, d)); } } }
    this.q.forEach((q, i) => q.copy(keep[i])); this.hips.copy(h); return this.wards[+two] = ward;
  }
  /** Lays a moment of a take, `at` pictures in, into the pose: every joint, and the hips where the path has them. */
  private lay(c: { at: number; n: number }, at: number, m: Mover, w: Frame, armed: number) {
    const B = m.s.book, J = this.seat.length, i = Math.max(0, Math.min(c.n - 1, at)), a = Math.floor(i), b = Math.min(c.n - 1, a + 1), u = i - a, A = (c.at + a) * J * 4, Z = (c.at + b) * J * 4, R = B.turn, P = B.path, p = (c.at + a) * 6, q = (c.at + b) * 6; for (const r of this.q) r.identity();
    for (let j = 0; j < J; j++) { const o = A + j * 4, e = Z + j * 4, s = R[o] * R[e] + R[o + 1] * R[e + 1] + R[o + 2] * R[e + 2] + R[o + 3] * R[e + 3] < 0 ? -u : u, v = 1 - u; this.q[this.seat[j]].set(R[o] * v + R[e] * s, R[o + 1] * v + R[e + 1] * s, R[o + 2] * v + R[e + 2] * s, R[o + 3] * v + R[e + 3] * s).normalize(); }
    if (this.ready > 0.001) for (const g of this.guards()) this.q[g.i].slerp(g.q, this.ready * (g.arm || HERO.spear ? 1 : 0.6));
    const d = m.yaw - Math.atan2(w.sin, w.cos), dx = m.x - w.x, dz = m.z - w.z; this.hips.set(P[p + 3] + (P[q + 3] - P[p + 3]) * u, P[p + 4] + (P[q + 4] - P[p + 4]) * u, P[p + 5] + (P[q + 5] - P[p + 5]) * u).applyAxisAngle(UP, d); this.hips.x += dx * w.cos - dz * w.sin; this.hips.z += dx * w.sin + dz * w.cos; this.q[this.n.get('Hips')!].premultiply(q1.setFromAxisAngle(UP, d));
    SIDES.forEach((s, h) => FINGERS.forEach(f => [1, 2].forEach(k => { const x = this.n.get(`${s}${f}${k}`); if (x !== undefined) this.q[x].slerpQuaternions(this.open[x], this.fist[x], h ? Math.max(0.35, armed) : HERO.spear ? Math.max(0.35, this.ready) : 0.35); })));
  }
  /** The floor he is on has moved, and all that holds to it: his path, and the places his feet and hands are held to. */
  borne(x: number, y: number, z: number) {
    this.mover?.borne(x, y, z); for (const l of this.lock) { l.x += x; l.z += z; } for (const s of this.sole) { s.x += x; s.z += z; s.fx += x; s.fz += z; } for (const h of this.hung) { h.x += x; h.y += y; h.z += z; } this.bx += x; this.bz += z; if (this.trod) for (const i of [0, 2]) { this.trod[i] += x; this.trod[i + 1] += z; }
  }
  /** One frame of it. Says whether another moment was gone over to, and leaves the span of that in `m.span`. */
  private travel(t: Trip, w: Frame, dt: number, live: number, armed: number, begins: boolean): boolean {
    const m = this.mover!; if (begins) { m.begin(t); this.ready = t.kit === 'g' ? 1 : 0; } m.step(t, dt); this.ready += ((t.kit === 'g' ? t.st === 'dodge' ? 0.5 : t.st === 'ground' ? 0.92 : 0 : 0) - this.ready) * (1 - Math.exp(-dt * 9)); const cut = begins || m.span > 0; if (cut && live > 0 && !this.first) { this.lay(m.take, m.at - live * 30 * m.rate, m, w, armed); this.blend.before(this.q, this.hips); } this.lay(m.take, m.at, m, w, armed); return cut;
  }
  private drew: Quaternion[] = []; private quick: number[] | null = null; private held6: [number, Quaternion][] = [];
  /** After everything has had its say, no joint of his is drawn turning faster than a man's can, whatever asked for it: it takes the short way there in the next few pictures. Busy with a blow he may go as fast as a man at all can; otherwise at less than half that. */
  private temper(live: number, blow: boolean, cold: boolean) {
    const Q = this.shown; this.held6.length = 0; this.quick ??= this.parts.map(p => { const n = p.o.name; return /Hand$/.test(n) ? QUICK.wrist : n.endsWith('ForeArm') ? QUICK.elbow : n.endsWith('Shoulder') ? QUICK.back : n.endsWith('Arm') ? QUICK.arm : n.endsWith('Leg') ? QUICK.thigh : n.endsWith('Shin') ? QUICK.knee : /Foot$|Toe/.test(n) ? QUICK.foot : /Spine|Chest/.test(n) ? QUICK.back : /Neck|Head/.test(n) ? QUICK.neck : 0; });
    const arm = new Set<number>(); if (!cold && this.drew.length && live > 0) for (const { j: [, a, f, h] } of this.arms ?? []) {
      // An arm goes as a whole. How the upper arm is rolled in its sleeve is no movement of his, so it is only the way it points that has a speed; forearm and hand are timed against the shoulder and not against each other, or one that waits would carry the other off with it.
      arm.add(a).add(f).add(h); const d = this.drew, k = RAD * live * (blow ? 0.96 : 0.42), to = [Q[a].clone(), Q[a].clone().multiply(Q[f]), new Quaternion()], from = [d[a].clone(), d[a].clone().multiply(d[f]), new Quaternion()]; to[2].copy(to[1]).multiply(Q[h]); from[2].copy(from[1]).multiply(d[h]);
      const x = new Vector3(1, 0, 0).applyQuaternion(to[0]), was = new Vector3(1, 0, 0).applyQuaternion(from[0]), turn = x.angleTo(was), m = QUICK.arm * k; let late = false; if (turn > m) { late = true; to[0].premultiply(q1.identity().slerp(q2.setFromUnitVectors(x, was), 1 - m / turn)); }
      for (const [n, most] of [[1, QUICK.arm + 600], [2, QUICK.arm + 1800]] as const) { const g = from[n].angleTo(to[n]); if (g > most * k) { late = true; to[n].slerpQuaternions(from[n], q1.copy(to[n]), most * k / g); } }
      if (!late) continue; for (const i of [a, f, h]) this.held6.push([i, Q[i].clone()]); Q[a].copy(to[0]); Q[f].copy(to[0]).invert().multiply(to[1]); Q[h].copy(to[1]).invert().multiply(to[2]); for (const i of [a, f, h]) this.parts[i].o.quaternion.copy(Q[i]);
    }
    if (!cold && this.drew.length && live > 0) Q.forEach((q, i) => { if (arm.has(i)) return; const n = this.parts[i].o.name; if (this.afoot && /Leg|Shin|Foot|Toe/.test(n)) return; /* they go where the ground has them */ const m = this.quick![i] * RAD * live * (blow || !/Arm|Hand|Neck|Head|Spine|Chest/.test(n) ? 0.96 : 0.42); if (!m) return; const a = this.drew[i].angleTo(q); if (a <= m) return; this.held6.push([i, q.clone()]); q.slerpQuaternions(this.drew[i], q1.copy(q), m / a); this.parts[i].o.quaternion.copy(q); });
    Q.forEach((q, i) => { if (this.drew[i]) this.drew[i].copy(q); else this.drew.push(q.clone()); });
  }
  private arms: { j: number[]; a: Arm; m: Memory }[] | null = null; private eased: [number, Quaternion][] = [];
  private bows = 50;
  /** He bends at the hips and knees, and goes low with a straight back. Between a roll and a blow, or a landing and a guard, the blend would have him hunched over his own sword: what is past `most` degrees of stoop is taken out of the back, and half of it out of the look down. Comes before `able`, for the arms hang from this. */
  private stands(hips: Vector3, most: number, live: number) {
    this.bows += (most - this.bows) * (1 - Math.exp(-live * 14)); this.eased.length = 0; if (this.bows > 85) return; const Q = this.shown, i = (n: string) => this.n.get(n)!; this.fk(Q, hips); const up = a1.set(0, 1, 0).applyQuaternion(this.gq[i('Chest')]); if (up.y < -0.3) return;
    const stoop = Math.atan2(-up.z, up.y) / RAD, over = stoop - near(stoop, [-180, this.bows], 12); if (over < 0.05) return;
    for (const [n, k] of [['Spine1', 0.4], ['Spine2', 0.35], ['Chest', 0.25], ['Neck1', -0.5]] as const) { const j = i(n); this.eased.push([j, Q[j].clone()]); this.fk(Q, hips); this.set(j, this.gq[j].clone().premultiply(q1.setFromAxisAngle(X, over * k * RAD)), Q); this.parts[j].o.quaternion.copy(Q[j]); }
  }
  /** Brings both arms within what a man's can do: see arm.ts. `last`: only the hand still gives, after the speed of the joints has had its say. */
  private able(hips: Vector3, how: Hold[], last: boolean, most = 0) {
    const Q = this.shown; this.arms ??= SIDES.map(s => { const j = [...['Shoulder', 'Arm', 'ForeArm', 'Hand'].map(b => this.n.get(s + b)!)]; return { j, a: { on: this.gq[j[0]], upper: this.gq[j[1]], fore: this.gq[j[2]], hand: this.gq[j[3]], shoulder: this.gp[j[1]], elbow: this.gp[j[2]], wrist: this.gp[j[3]], slip: new Quaternion() }, m: { swing: 0, hinge: 0, roll: 0 } }; });
    this.fk(Q, hips); this.arms.forEach(({ j, a, m }, i) => { if (!last) for (const x of j) this.eased.push([x, Q[x].clone()]); if (last) settle(a, side(i), how[i], m, most); else sound(a, side(i), how[i], m); for (let x = 1; x < 4; x++) { this.set(j[x], this.gq[j[x]].clone(), Q); this.parts[j[x]].o.quaternion.copy(Q[j[x]]); if (last && this.drew[j[x]]) this.drew[j[x]].copy(Q[j[x]]); } });
  }
  // --- small things he does with the sword ---
  private rite = 0; private hang = 0; private whip = 9; private arms6: { j: number; q: Quaternion }[] | null = null;
  /** Throws the blood off the blade. False while his hands are still busy with the last blow. */ flick(): boolean { if (this.idler < 0.55 || this.playing !== 'go' || this.whip < 0.8) return false; this.whip = 0; return true; }
  /** On top of whatever carries him: the flick of the blade, and at prayer both hands on the sword, stood before him on its point like a cross. Returns how far the sword is out of its place and into theirs. */
  private hands(k: Skel, live: number, hips: Vector3): number {
    const kneels = this.playing === 'go' && this.mover?.take.kind === 'kneel'; this.rite = clamp(this.rite + (kneels ? live : -live * 2.6), 0, 1.7); this.whip += live; const Q = this.shown, i = (n: string) => this.n.get(n)!; const T = this.mover?.take, low = this.playing === 'go' && T && T.set === 'a' && !/dodge|roll/.test(T.kind) ? 1 - this.ready : 0; this.hang += (low - this.hang) * (1 - Math.exp(-live * 8)); if (this.hang < 0.01) this.hang = 0; if (this.rite <= 0 && this.whip > 0.7 && !this.hang) return 0;
    this.arms6 = SIDES.flatMap(s => ['Shoulder', 'Arm', 'ForeArm', 'Hand', ...FINGERS.flatMap(f => [f + 1, f + 2])].flatMap(b => { const j = this.n.get(s + b); return j === undefined ? [] : [{ j, q: Q[j].clone() }]; })); this.fk(Q, hips);
    // The sword hangs from a loose hand, its point ahead of him and near the ground, whatever the take did with an empty one.
    if (this.hang > 0) { const h = i('RightHand'), f = i('RightForeArm'), q = this.gq[h].clone(), d = new Vector3(0, 0, -1).applyQuaternion(q2.copy(q).multiply(this.grip[1].q)), to = new Vector3(0.16, -0.78, -0.6).normalize(); q.premultiply(q1.setFromUnitVectors(d, to).slerp(q2.identity(), 1 - 0.9 * this.hang)); this.set(h, q, Q); const e = Q[h].toArray() as [number, number, number, number]; Q[h].fromArray(wrist(roll(Q[f].toArray() as [number, number, number, number], e, 1), 1, false)); this.fk(Q, hips); }
    if (this.whip <= 0.7 && this.playing === 'go') {
      // Across him and up, then out and down in a tenth of a second, and it hangs again.
      const u = this.whip, back = ease(u / 0.2) * (1 - ease((u - 0.2) / 0.1)), out = ease((u - 0.2) / 0.1) * (1 - ease((u - 0.34) / 0.36)), h = i('RightHand'), at = this.gp[h].clone().add(new Vector3(-0.16 * back + 0.14 * out, 0.2 * back + 0.05 * out, -0.16 * back - 0.05 * out)); this.limb(i('RightArm'), i('RightForeArm'), h, at, new Vector3(0.5, -0.8, 0.3), k); this.fk(Q, hips); const q = this.gq[h].clone().premultiply(q1.setFromAxisAngle(FWD, -0.55 * back + 0.5 * out)); this.set(h, q, Q); const e = Q[h].toArray() as [number, number, number, number]; Q[h].fromArray(wrist(e, 1, false)); this.fk(Q, hips);
    }
    if (this.rite <= 0) return 0;
    const t = this.rite, up = ease((t - 0.3) / 0.75), sh = k.b.sheath; if (sh) { a1.set(...sh.p).sub(k.bindP[B.pelvis]).applyQuaternion(this.gq[i('Hips')]).add(this.gp[i('Hips')]); q2.copy(this.gq[i('Hips')]).multiply(this.sheathQ); this.cross.p.copy(a1); this.cross.q.copy(q2); }
    const S = SWORD[this.id], chest = this.gp[i('Chest')]; a2.set(chest.x * 0.6, S.tip + 0.02, chest.z - 0.4); this.cross.p.lerp(a2, up); this.cross.p.z -= 0.16 * Math.sin(Math.PI * up); this.cross.p.y += 0.1 * Math.sin(Math.PI * up); this.cross.q.slerp(q2.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2), up);
    SIDES.forEach((s, h) => {
      const on = h ? ease(t / 0.3) : ease((t - 0.75) / 0.5); if (on <= 0) return; const hand = i(s + 'Hand'), fore = i(s + 'ForeArm'), g = this.grip[h], from = this.gp[hand].clone(), hold = this.cross.p.clone().add(new Vector3(0, 0, h ? 0.02 : 0.11).applyQuaternion(this.cross.q)), own = this.gq[hand].clone(); let best = -9, turn = new Quaternion(), at = from;
      // Round the grip as a wrist likes it, thumbs to the pommel.
      for (let n = 0; n < 24; n++) { const q = this.cross.q.clone().multiply(new Quaternion().setFromAxisAngle(FWD, n / 24 * Math.PI * 2)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI)).multiply(g.q.clone().invert()), p = hold.clone().sub(g.p.clone().applyQuaternion(q)), el = this.gp[i(s + 'Arm')].clone().add(new Vector3(side(h) * 0.12, -0.26, 0.02)), d = new Vector3(side(h), 0, 0).applyQuaternion(q).dot(p.clone().sub(el).normalize()); if (d > best) { best = d; turn = q; at = p; } }
      this.limb(i(s + 'Arm'), fore, hand, from.lerp(at, on), new Vector3(side(h) * 0.6, -0.8, 0.2), k); this.fk(Q, hips); this.set(hand, own.slerp(turn, on), Q); const e = Q[hand].toArray() as [number, number, number, number]; Q[hand].fromArray(wrist(roll(Q[fore].toArray() as [number, number, number, number], e, side(h)), side(h), true)); FINGERS.forEach(f => [1, 2].forEach(m => { const x = this.n.get(`${s}${f}${m}`); if (x !== undefined) Q[x].slerp(this.fist[x], on); })); this.fk(Q, hips);
    });
    return ease(t / 0.3);
  }
  private cross = { p: new Vector3(), q: new Quaternion() };
  /** Brings the end of a limb to a place and leaves the rest as the take has it: nothing at all moves when it is there already, and it never comes quite straight, or a knee would snap in the frame it bends again. The end keeps its own turn. */
  private limb(a: number, b: number, c: number, at: Vector3, bend: Vector3, k: Skel) {
    const Q = this.shown, root = this.gp[a].clone(), knee = this.gp[b].clone(), tip = this.gp[c].clone(), up = knee.distanceTo(root), low = tip.distanceTo(knee), long = up + low, give = long * 0.05, free = long - give, turn = this.gq[c].clone(), short = (p: Vector3) => { const d = p.distanceTo(root); return d > free ? long - give * Math.exp(-(d - free) / give) : d; };
    // What the take itself does near full length is let be; only what is added to it is softened.
    const own = tip.distanceTo(root), soft = short(at) + Math.max(0, own - short(tip)) * Math.exp(-at.distanceTo(tip) * 25), to = at.clone().sub(root).setLength(Math.max(0.05, Math.min(long * 0.9995, soft))).add(root); if (to.distanceToSquared(tip) < 1e-7) return;
    const line = tip.clone().sub(root).normalize(), out = knee.clone().sub(root); out.addScaledVector(line, -out.dot(line)); const pole = out.addScaledVector(bend, 0.02 * Math.exp(-out.length() * 20)).applyQuaternion(new Quaternion().setFromUnitVectors(line, to.clone().sub(root).normalize())); k.ik(root, to, up, low, pole, mid, end); const el = mid.clone(), wr = end.clone(), by = new Quaternion(), was = this.gq[b].clone();
    by.setFromUnitVectors(knee.clone().sub(root).normalize(), el.clone().sub(root).normalize()); this.set(a, by.clone().multiply(this.gq[a]), Q); was.premultiply(by); const shin = tip.sub(knee).applyQuaternion(by).normalize(); this.gp[b].copy(el); this.set(b, by.setFromUnitVectors(shin, wr.clone().sub(el).normalize()).multiply(was).clone(), Q); const h = this.parts[c].o.name; if (h.endsWith('Hand')) turn.slerp(this.gq[b].clone().multiply(Q[c]), 0.65); /* mostly the hand goes with its forearm */ this.gp[c].copy(wr); this.set(c, turn, Q); const x = Q[c].toArray() as [number, number, number, number]; Q[c].fromArray(h.endsWith('Hand') ? wrist(roll(Q[b].toArray() as [number, number, number, number], x, h[0] === 'L' ? -1 : 1), h[0] === 'L' ? -1 : 1, true) : ankle(x, true)); this.gq[c].copy(this.gq[b]).multiply(Q[c]);
  }
  /** After the blend, the feet: one that bears weight stays where it came down, and gives the difference back while it is in the air. The body leans over them and the head looks where it should. */
  private tread(t: Trip, g: { roll: number; gaze: number }, w: Frame, dt: number, k: Skel) {
    const m = this.mover!, Q = this.shown, on = t.st === 'ground' || t.st === 'dodge' ? m.s.book.feet[m.f] : 0, i = (n: string) => this.n.get(n)!; this.fk(Q, this.hipsShown); const feet = SIDES.map(s => ({ at: this.gp[i(`${s}Foot`)].clone(), toe: this.gp[i(`${s}ToeBase`)].clone(), q: this.gq[i(`${s}Foot`)].clone() }));
    if (t.st === 'wall') { /* His feet are on the wall beside him, and the rest of him hangs out from it. */ this.tilt += (t.side * 0.62 - this.tilt) * (1 - Math.exp(-dt * 16)); } else this.tilt *= Math.exp(-dt * 11); if (Math.abs(this.tilt) > 0.005) { const lift = this.tilt; Q[i('Hips')].premultiply(q1.setFromAxisAngle(FWD, lift)); this.hipsShown.x -= Math.sin(lift) * 0.3; this.fk(Q, this.hipsShown); SIDES.forEach((s, h) => { const f = feet[h], n = i(`${s}Foot`); f.at.copy(this.gp[n]); f.toe.copy(this.gp[i(`${s}ToeBase`)]); f.q.copy(this.gq[n]); }); }
    if (g.roll && t.st !== 'wall') { const roll = g.roll * 0.25; Q[i('Hips')].premultiply(q1.setFromAxisAngle(FWD, roll)); this.hipsShown.x -= Math.sin(roll) * this.hipsShown.y * 0.8; this.fk(Q, this.hipsShown); } if (g.gaze) for (const [n, a] of [['Chest', 0.25], ['Neck1', 0.75]] as const) { q1.setFromAxisAngle(UP, g.gaze * a).multiply(this.gq[i(n)]); this.set(i(n), q1.clone(), Q); this.fk(Q, this.hipsShown); }
    feet.forEach((f, h) => {
      const s = this.lock[h], wx = w.x + (f.toe.x * w.cos + f.toe.z * w.sin) * w.s, wz = w.z + (-f.toe.x * w.sin + f.toe.z * w.cos) * w.s, o = this.lock[1 - h], /* Walking, one foot is always on the ground: the one that bears him waits until the other has come down. */ alone = t.st === 'ground' && Math.hypot(t.vx, t.vz) < 2.6 && s.on && !(o.on && o.up <= 0), own = !!(on & (h ? 2 : 1)) && f.toe.y < 0.1, down = own || alone;
      // Left too far behind, it is picked up and put down again under him, and not dragged.
      if (s.up > 0) { s.up = Math.max(0, s.up - dt / 0.15); const e = Math.exp(-dt * 16); s.dx *= e; s.dz *= e; } else if (down) { if (!s.on) { s.on = true; s.x = wx + s.dx; s.z = wz + s.dz; } s.dx = s.x - wx; s.dz = s.z - wz; if (Math.hypot(s.dx, s.dz) > (alone ? 0.5 : 0.3)) s.up = 1; } else { const e = Math.exp(-dt * 12); s.dx *= e; s.dz *= e; } if (s.up > 0 || !down) s.on = false; s.low = alone && s.up <= 0 ? Math.max(s.low * Math.exp(-dt * 16), Math.max(0, f.toe.y - 0.03)) : s.low * Math.exp(-dt * 16); f.at.y -= s.low; f.at.y += Math.sin(Math.PI * s.up) * 0.09;
      f.at.x += (s.dx * w.cos - s.dz * w.sin) / w.s; f.at.z += (s.dx * w.sin + s.dz * w.cos) / w.s; if (t.st === 'ground') { const under = Math.max(this.len.ankle * 0.8 - f.at.y, 0.012 - f.toe.y); /* a foot still coming up over a lip is brought up, and is not simply there */ this.lift[h] = Math.max(0, Math.min(under, this.lift[h] + dt * 2.4)); f.at.y += this.lift[h]; } else this.lift[h] = 0; this.gq[i(`${SIDES[h]}Foot`)].copy(f.q); this.limb(i(`${SIDES[h]}Leg`), i(`${SIDES[h]}Shin`), i(`${SIDES[h]}Foot`), f.at, new Vector3(0, 0, -1).applyQuaternion(this.gq[i('Hips')]), k);
    });
  }

  /** In a blow, after the blend: his feet as they are drawn. A foot on the ground is nailed to it. When the body has gone on too far for it, it is picked up and set down where the body will be, one foot after the other, the last of them as the steel arrives. */
  private sole = [0, 1].map(() => ({ x: 0, z: 0, fx: 0, fz: 0, t: 0, d: 0, far: 0, up: 0, dx: 0, dz: 0 })); private afoot = false; private bx = 0; private bz = 0; private bvx = 0; private bvz = 0;
  private footing(w: Frame, dt: number, rem: number, k: Skel) {
    const Q = this.shown, i = (n: string) => this.n.get(n)!, F = this.sole; this.fk(Q, this.hipsShown); if (!this.afoot) { this.afoot = true; F.forEach((s, h) => { s.x = this.trod![h * 2]; s.z = this.trod![h * 2 + 1]; s.d = 0; s.up = this.rose[h]; }); this.bvx = this.bvz = 0; } else if (dt > 0) { this.bvx = (w.x - this.bx) / dt; this.bvz = (w.z - this.bz) / dt; } this.bx = w.x; this.bz = w.z;
    const vx = this.bvx, vz = this.bvz, ankle = this.len.ankle, hip = SIDES.map(s => this.gp[i(`${s}Leg`)].clone()), pose = SIDES.map(s => { const p = this.gp[i(`${s}Foot`)]; return { x: w.x + (p.x * w.cos + p.z * w.sin) * w.s, z: w.z + (-p.x * w.sin + p.z * w.cos) * w.s, y: p.y, q: this.gq[i(`${s}Foot`)].clone(), toe: this.gp[i(`${s}ToeBase`)].clone().sub(p) }; }), long = (this.len.thigh + this.len.shin) * 0.995;
    // No foot is set down where his leg does not reach.
    pose.forEach((p, h) => { const o = hip[h], hx = w.x + (o.x * w.cos + o.z * w.sin) * w.s, hz = w.z + (-o.x * w.sin + o.z * w.cos) * w.s, y = o.y - ankle - 0.04, far = Math.sqrt(Math.max(0.01, long * long - y * y)) * w.s, l = Math.hypot(p.x - hx, p.z - hz); if (l > far) { p.x = hx + (p.x - hx) * far / l; p.z = hz + (p.z - hz) * far / l; } });
    const go = (h: number, d: number) => { const s = F[h]; s.fx = s.x; s.fz = s.z; s.t = 0; s.d = d; s.far = off(h); }, off = (h: number) => Math.hypot(pose[h].x + vx * 0.06 - F[h].x, pose[h].z + vz * 0.06 - F[h].z), a = off(0), b = off(1), lead = a > b ? 0 : 1, worst = Math.max(a, b), other = F[1 - lead];
    if (dt > 0) { const time = (l: number) => { const d = Math.min(0.2, 0.09 + 0.12 * l); return rem > 0.05 && rem < d + 0.05 ? rem : d; }; if (F[lead].d <= 0 && worst > 0.13 && (other.d <= 0 || worst > 0.55 && other.t / other.d > 0.5)) go(lead, time(worst)); }
    F.forEach((s, h) => {
      const p = pose[h]; if (s.d > 0) { s.t += dt; const u = Math.min(1, s.t / s.d), e = u * u * (3 - 2 * u), left = (s.d - s.t) * 0.5, tx = p.x + (left > 0 ? vx * left : 0), tz = p.z + (left > 0 ? vz * left : 0); s.x = s.fx + (tx - s.fx) * e; s.z = s.fz + (tz - s.fz) * e; s.up = Math.max(s.up * (1 - u), Math.sin(Math.PI * u) * Math.min(0.17, 0.05 + s.far * 0.13)); if (u >= 1) { s.d = 0; s.up = 0; } } else s.up *= Math.exp(-dt * 26);
      s.dx = s.x - p.x; s.dz = s.z - p.z; const lx = s.x - w.x, lz = s.z - w.z, at = new Vector3((lx * w.cos - lz * w.sin) / w.s, ankle * 0.95 + s.up / w.s, (lx * w.sin + lz * w.cos) / w.s), foot = i(`${SIDES[h]}Foot`), flat = Math.hypot(at.x - hip[h].x, at.z - hip[h].z);
      // As far behind as his leg reaches, he comes up on to the ball of the foot.
      const need = hip[h].y - Math.sqrt(Math.max(0.01, long * long - flat * flat)); if (at.y < need) at.y = Math.min(need, 0.02 + p.toe.length() * 0.92);
      const l = p.toe.length(), y = Math.max(-l * 0.98, Math.min(0.1, 0.02 + s.up * 0.7 / w.s - at.y)), n = Math.hypot(p.toe.x, p.toe.z) || 1, r = Math.sqrt(Math.max(0, l * l - y * y)) / n; p.q.premultiply(q1.setFromUnitVectors(p.toe.clone().normalize(), new Vector3(p.toe.x * r, y, p.toe.z * r).normalize())); this.gq[foot].copy(p.q); this.limb(i(`${SIDES[h]}Leg`), i(`${SIDES[h]}Shin`), foot, at, new Vector3(0, 0, -1).applyQuaternion(this.gq[i('Hips')]), k);
    });
  }
  /** What he still lags in a blow out of a run, in the world, and the second at which it must be gone. */ private behind = { for: 0, x: 0, z: 0 };
  private rose = [0, 0];
  private lift = [0, 0];
  private owed = [0, 1, 2, 3].map(() => new Vector3());
  private hung = [0, 1, 2, 3].map(() => ({ on: false, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 })); private wall = { x: 0, y: 0, z: 0, live: false, vx: 0, vy: 0, vz: 0 };
  /** Hands on the lip he goes over, and on a wall hands and feet, each held to one place on the stone while the body goes by it. */
  private clutch(t: Trip, w: Frame, dt: number, k: Skel) {
    const m = this.mover!, e = t.edge, V = this.wall, Q = this.shown, i = (n: string) => this.n.get(n)!; const took = [false, false, false, false];
    // What a hand or foot was held away by when it lets go is given back over a moment, not at once.
    const give = () => { this.owed.forEach((o, n) => { if (took[n]) return; o.multiplyScalar(Math.exp(-dt * 13)); if (o.lengthSq() < 1e-4 || n < 2 && t.st !== 'move' && t.st !== 'air') { o.set(0, 0, 0); return; } const s = SIDES[n & 1], j = i(s + (n > 1 ? 'Hand' : 'Foot')), at = this.gp[j].clone().add(o); this.limb(i(s + (n > 1 ? 'Arm' : 'Leg')), i(s + (n > 1 ? 'ForeArm' : 'Shin')), j, at, n > 1 ? new Vector3(side(n & 1) * 0.5, -0.8, 0.3) : new Vector3(side(n & 1) * 0.5, 0, -1), k); }); };
    if (!e) { V.live = false; if (this.owed.some(o => o.lengthSq() > 0)) { this.fk(Q, this.hipsShown); give(); } return; }
    const local = (x: number, y: number, z: number) => { const dx = (x - w.x) / w.s, dz = (z - w.z) / w.s; return new Vector3(dx * w.cos - dz * w.sin, (y - w.y) / w.s, dx * w.sin + dz * w.cos); }, world = (p: Vector3) => new Vector3(w.x + (p.x * w.cos + p.z * w.sin) * w.s, w.y + p.y * w.s, w.z + (-p.x * w.sin + p.z * w.cos) * w.s);
    const arm = (h: number, at: Vector3) => { took[h + 2] = true; const o = this.owed[h + 2], now = this.gp[i(`${SIDES[h]}Hand`)]; /* it reaches, and is not simply there */ o.lerp(at.sub(now), t.st === 'climb' ? 1 : 1 - Math.exp(-dt * 20)); at.copy(now).add(o); this.limb(i(`${SIDES[h]}Arm`), i(`${SIDES[h]}ForeArm`), i(`${SIDES[h]}Hand`), at, new Vector3(side(h) * 0.5, -0.8, 0.3), k); };
    this.fk(Q, this.hipsShown);
    if (t.st === 'move') {
      V.live = false; const g = m.take.grip; if (!g) { give(); return; } const [a, b, which] = g, on = ease((t.u - a + 0.16) / 0.24) * (1 - ease((t.u - b) / 0.2)); if (on <= 0) { give(); return; }
      for (let h = 0; h < 2; h++) { if (which !== 'b' && (which === 'l') !== (h === 0)) continue; const o = side(h) * 0.24, at = local(e.x - e.fz * o, e.y + 0.05, e.z + e.fx * o), c = this.gp[i(`${SIDES[h]}Hand`)]; const sh = this.gp[i(`${SIDES[h]}Arm`)], far = at.distanceTo(sh) / (this.len.up + this.len.low), k1 = on * (1 - ease((far - 1.05) / 0.5)) * (1 - ease((at.z - sh.z + 0.02) / 0.22)) /* let go of once it is out of reach, or behind him */; if (k1 > 0) arm(h, at.lerpVectors(c, at, k1)); } give(); return;
    }
    if (t.st === 'wall' && t.side) { V.live = false; const h = t.side > 0 ? 1 : 0, c = this.gp[i(`${SIDES[h]}Hand`)], sh = this.gp[i(`${SIDES[h]}Arm`)], p = world(new Vector3(sh.x, sh.y - 0.12, sh.z - 0.28)), gap = (p.x - e.x) * e.fx + (p.z - e.z) * e.fz + 0.05, at = local(p.x - e.fx * gap, p.y, p.z - e.fz * gap); arm(h, at.lerpVectors(c, at, ease(Math.min(1, Math.abs(this.tilt) / 0.5)) * 0.9)); give(); return; }
    if (!V.live || dt > 0 && Math.hypot(w.x - V.x, w.y - V.y, w.z - V.z) > 0.6) { V.live = true; V.vx = V.vy = V.vz = 0; for (const h of this.hung) { h.on = false; h.dx = h.dy = h.dz = 0; } } else if (dt > 0) { const f = Math.min(1, dt * 12); V.vx += ((w.x - V.x) / dt - V.vx) * f; V.vy += ((w.y - V.y) / dt - V.vy) * f; V.vz += ((w.z - V.z) / dt - V.vz) * f; } V.x = w.x; V.y = w.y; V.z = w.z;
    const B = m.s.book, c = m.take, f = m.f, sp = Math.hypot(V.vx, V.vy, V.vz);
    for (let n = 0; n < 4; n++) {
      const hand = n > 1, s = SIDES[n & 1], j = i(s + (hand ? 'Hand' : 'Foot')), p = world(this.gp[j]), H = this.hung[n], down = !!(B.feet[f] & 1 << n); let run = 1; if (down) while (run < 24 && f + run < c.at + c.n && B.feet[f + run] & 1 << n) run++;
      // Off the plane of the stone by the thickness of a hand, or of a boot's toe.
      const gap = (p.x - e.x) * e.fx + (p.z - e.z) * e.fz + (hand ? 0.06 : 0.16);
      if (down) {
        if (!H.on) { H.on = true; const more = sp > 0.3 ? Math.max(0, 1 - (c.way ?? 0.5) * 2.2 / sp) * Math.min(0.2, run / 66 / 2) : 0; H.x = p.x + Math.max(-0.3, Math.min(0.3, V.vx * more)) + H.dx * 0.3 - e.fx * gap; H.y = p.y + Math.max(-0.3, Math.min(0.3, V.vy * more)); H.z = p.z + Math.max(-0.3, Math.min(0.3, V.vz * more)) + H.dz * 0.3 - e.fz * gap; if (hand) H.y = Math.min(H.y, e.y - 0.05); }
        // The hand gets there in a moment and is not simply there.
        const q = 1 - Math.exp(-dt * 18); H.dx += (H.x - p.x - H.dx) * q; H.dy += (H.y - p.y - H.dy) * q; H.dz += (H.z - p.z - H.dz) * q; if (Math.hypot(H.dx, H.dy, H.dz) > 0.6) H.on = false;
      } else { H.on = false; const q = Math.exp(-dt * 11); H.dx *= q; H.dy *= q; H.dz *= q; const cut = (p.x + H.dx - e.x) * e.fx + (p.z + H.dz - e.z) * e.fz + (hand ? 0.1 : 0.2); if (cut > 0) { H.dx -= e.fx * cut; H.dz -= e.fz * cut; } if (hand && p.y + H.dy > e.y - 0.03) H.dy = e.y - 0.03 - p.y; }
      const at = local(p.x + H.dx, p.y + H.dy, p.z + H.dz); if (hand) arm(n & 1, at); else took[n] = true, this.owed[n].copy(at).sub(this.gp[j]), this.limb(i(`${s}Leg`), i(`${s}Shin`), j, at, new Vector3(side(n) * 0.5, 0, -1), k);
    }
  }

  // --- walking and running ---
  /** Whether the legs on show are a clip's, and not the pose's. */ legs = false;
  private unit = 1; private nth = 0; private hipsUp = 1; private clock = 0; private gx = 0; private gz = 0; private sum: Quaternion[] = []; private pro: Quaternion[] = []; private proSpine = new Quaternion();
  private cycle(id: string): Cycle | null {
    const key = `${this.id}|${id}`, had = CYCLES.get(key); if (had !== undefined) return had; const m = marksOf(id); if (!m) { CYCLES.set(key, null); return null; }
    const N = 60, l = Math.hypot(m.travel[0], m.travel[2]) || 1, dx = m.travel[0] / l, dz = m.travel[2] / l, ahead: [number[], number[]] = [[], []], low: [number[], number[]] = [[], []];
    for (let i = 0; i < N; i++) { this.sample(id, i / N * m.dur); this.fk(this.q, this.hips); SIDES.forEach((s, j) => { const a = this.gp[this.n.get(`${s}Foot`)!], t = this.gp[this.n.get(`${s}ToeBase`)!]; ahead[j].push((a.x - this.hips.x) * dx + (a.z - this.hips.z) * dz); low[j].push(Math.min(a.y - this.len.ankle, t.y - this.len.ankle * 0.3)); }); }
    const c = clockOf(ahead[0], ahead[1], low, 0.035 * this.hipsUp), from = id.startsWith('hero') ? 0.948 : id.startsWith('brute') ? 1.3 : 1.01, speed = l / m.dur * this.hipsUp / from, out: Cycle = { id, dur: m.dur, speed, stride: speed * m.dur / c.turns, ...c }; CYCLES.set(key, out); return out;
  }
  /** Lays the recorded steps for this way and pace together, on one clock that runs as fast as the ground goes by. Feet that bear weight are held where they came down. */
  private stride(g: Gait, k: Skel, o: Pose, w: Frame, dt: number, first: boolean) {
    const Q = this.q, hip = this.n.get('Hips')!, sp1 = this.n.get('Spine1')!, feet = SIDES.map(s => this.n.get(`${s}Foot`)!), aim = [new Vector3(), new Vector3()], turn = [new Quaternion(), new Quaternion()], x = g.x / w.s, z = g.z / w.s, sp = Math.hypot(x, z);
    if (g.arms || g.stand) { this.follow(k, o); while (this.pro.length < Q.length) this.pro.push(new Quaternion()); Q.forEach((q, i) => this.pro[i].copy(q)); this.proSpine.copy(this.gq[sp1]); feet.forEach((f, i) => { aim[i].copy(this.gp[f]); turn[i].copy(this.gq[f]); }); }
    let down = [false, false];
    if (g.stand) { this.clock = 0; const m = marksOf(g.stand)!; this.idle = (this.idle + dt) % m.dur; this.sample(g.stand, this.idle); this.gx = x; this.gz = z; }
    else {
      const e = first ? 1 : 1 - Math.exp(-dt * 11); this.gx += (x - this.gx) * e; this.gz += (z - this.gz) * e; if (first) { const [l, r] = feet.map(f => this.gp[f].x * x + this.gp[f].z * z); this.clock = l >= r ? 0.08 : 0.58; for (const s of this.shoe) s.on = false; }
      /* No two of them run alike: some come with the sword over their heads. */ const eager = g.who === 'umbra' && this.gz < -2.6 ? 1 + (this.nth * 2 % 3) * 0.24 : 1, mix = mixOf(g.who, this.gx * eager, this.gz * eager, id => this.cycle(id)); if (!mix.length) { this.follow(k, o); return; } const long = mix.reduce((n, [c, a]) => n + c.stride * a, 0); this.clock = (this.clock + Math.min(3.4, sp / Math.max(0.2, long)) * dt) % 12;
      while (this.sum.length < Q.length) this.sum.push(new Quaternion()); for (const q of this.sum) q.set(0, 0, 0, 0); const h = new Vector3(), at = Math.floor((this.clock % 1) * PARTS) % PARTS, load = [0, 0];
      for (const [c, a] of mix) { this.sample(c.id, ((this.clock + c.lead) / c.turns % 1) * c.dur); h.addScaledVector(this.hips, a); Q.forEach((q, i) => { const s = this.sum[i], v = s.dot(q) < 0 ? -a : a; s.set(s.x + q.x * v, s.y + q.y * v, s.z + q.z * v, s.w + q.w * v); }); load[0] += c.down[0][at] ? a : 0; load[1] += c.down[1][at] ? a : 0; }
      Q.forEach((q, i) => q.copy(this.sum[i]).normalize()); this.hips.copy(h); down = load.map(v => v > 0.5);
    }
    this.fk(Q, this.hips); const knees = SIDES.map(s => this.gp[this.n.get(`${s}Shin`)!].clone().sub(this.gp[this.n.get(`${s}Leg`)!])), hinge = SIDES.map(s => new Vector3(1, 0, 0).applyQuaternion(this.gq[this.n.get(`${s}Leg`)!])), toes = SIDES.map(s => Q[this.n.get(`${s}ToeBase`)!].clone());
    if (!g.stand) feet.forEach((f, i) => {
      const s = this.shoe[i], p = this.gp[f], toe = this.gp[this.n.get(`${SIDES[i]}ToeBase`)!], wx = w.x + (toe.x * w.cos + toe.z * w.sin) * w.s, wz = w.z + (-toe.x * w.sin + toe.z * w.cos) * w.s;
      if (down[i]) { if (!s.on) { s.on = true; s.x = wx + s.dx; s.z = wz + s.dz; } s.dx = s.x - wx; s.dz = s.z - wz; const l = Math.hypot(s.dx, s.dz), max = 0.2 * w.s; if (l > max) { s.dx *= max / l; s.dz *= max / l; s.x = wx + s.dx; s.z = wz + s.dz; } } else { s.on = false; const e = Math.exp(-dt * 14); s.dx *= e; s.dz *= e; }
      aim[i].set(p.x + (s.dx * w.cos - s.dz * w.sin) / w.s, Math.max(this.len.ankle * 0.9, p.y), p.z + (s.dx * w.sin + s.dz * w.cos) / w.s); turn[i].copy(this.gq[f]);
    });
    // Then the whole of him leans with the turn or the start, over feet that stay where they are.
    this.hips.y -= g.drop; if (g.roll || g.pitch) { q2.setFromAxisAngle(X, g.pitch).multiply(q1.setFromAxisAngle(FWD, g.roll)); Q[hip].premultiply(q2); this.hips.x -= Math.sin(g.roll) * this.hipsUp * 0.7; }
    if (g.arms) { q1.copy(Q[sp1]); this.pro.forEach((q, i) => { if (!this.lower.has(i)) Q[i].slerp(q, g.arms); }); Q[sp1].copy(Q[hip]).invert().multiply(this.proSpine); Q[sp1].slerp(q1, 1 - g.arms); this.fk(Q, this.hips); }
    else { this.fk(Q, this.hips); if (g.gaze) for (const [n, a] of [['Chest', 0.25], ['Neck1', 0.75]] as const) { const i = this.n.get(n)!; q1.setFromAxisAngle(UP, g.gaze * a).multiply(this.gq[i]); this.set(i, q1.clone(), Q); this.fk(Q, this.hips); } }
    feet.forEach((_, i) => { this.leg(i, aim[i], Q, k, knees[i], hinge[i], turn[i]); Q[this.n.get(`${SIDES[i]}ToeBase`)!].copy(g.stand ? this.pro[this.n.get(`${SIDES[i]}ToeBase`)!] : toes[i]); });
  }
  private idle = 0;
  private get lower() { return this.below ??= new Set(['Root', 'Hips', ...SIDES.flatMap(s => ['Leg', 'Shin', 'Foot', 'ToeBase'].map(n => s + n))].map(n => this.n.get(n) ?? -1)); } private below: Set<number> | null = null;

  // --- the procedural pose, on this body ---
  private follow(k: Skel, o: Pose) {
    const b = k.bones, r = this.q, put = (n: string, q: Quaternion) => { const i = this.n.get(n)!, u = this.parts[i].up; this.gp[i].copy(this.parts[i].rest).applyQuaternion(this.gq[u]).add(this.gp[u]); this.set(i, q, r); return i; }, pel = b[B.pelvis].quaternion, spi = b[B.spine].quaternion, che = b[B.chest].quaternion, hd = b[B.head].quaternion, sc = this.len.leg, U = this.unit;
    for (const q of r) q.identity(); this.gq[0].identity(); this.gp[0].set(0, 0, 0);
    // The hip joints stand as high over the ankles, for the length of these legs, as ours do.
    const hi = this.n.get('Hips')!, lk = this.parts[this.n.get('LeftLeg')!].rest, rk = this.parts[this.n.get('RightLeg')!].rest; a1.copy(b[B.thigh[0]].position).add(b[B.thigh[1]].position).multiplyScalar(0.5); a1.y = this.len.ankle + (a1.y - k.ankle) * sc; a1.x *= U; a1.z *= U; if (a1.y < 0.17 && !SADDLE.aside.y) a1.y = 0.17; /* On a giant there is no ground under his seat to lie on. */
    a2.copy(lk).add(rk).multiplyScalar(0.5).applyQuaternion(pel); this.hips.copy(a1).sub(a2); this.gp[hi].copy(this.hips); this.set(hi, pel, r);
    put('Spine1', q1.copy(pel).slerp(spi, 0.65)); put('Spine2', q1.copy(spi).slerp(che, 0.5)); put('Chest', che); put('Neck1', q1.copy(che).slerp(hd, 0.3)); put('Neck2', q1.copy(che).slerp(hd, 0.65)); put('Head', hd);
    const drawn = o[P.drawn], two = o[P.two] * drawn, bl = a3.set(o[30], o[31], o[32]).normalize().clone();
    for (const i of [1, 0]) {
      const s = SIDES[i], g = this.grip[i]; put(`${s}Shoulder`, b[B.clav[i]].quaternion); const arm = put(`${s}Arm`, q1.copy(b[B.arm[i]].quaternion).multiply(this.bindArm[i])), fq = new Quaternion().copy(b[B.fore[i]].quaternion).multiply(this.bindArm[i]), hq = new Quaternion().copy(b[B.hand[i]].quaternion).multiply(this.bindArm[i]);
      const fore = put(`${s}ForeArm`, fq), out = (q: Quaternion, v: Vector3) => v.set(side(i), 0, 0).applyQuaternion(q), hold = i ? drawn : two;
      if (hold > 0.001) {
        // The grip lies across the palm: the point ahead, an edge where the knuckles are.
        const held = (q: Quaternion, f: Vector3) => { a1.copy(bl).negate(); a2.copy(f).multiplyScalar(side(i)); a2.addScaledVector(a1, -a2.dot(a1)); if (a2.lengthSq() < 1e-4) a2.set(1, 0, 0).applyQuaternion(fq).addScaledVector(a1, -a1.x); a2.normalize(); q.setFromRotationMatrix(m4.makeBasis(a2, new Vector3().crossVectors(a1, a2), a1)); return q.multiply(q2.copy(g.q).invert()); };
        const grip = held(new Quaternion(), out(fq, new Vector3())); if (SADDLE.flip) grip.multiply(q2.copy(g.q)).multiply(q2.setFromAxisAngle(X, SADDLE.flip * Math.PI)).multiply(q2.copy(g.q).invert());
        if (!i) {
          // Second hand: brought to the hilt whatever the length of the arm.
          const R = this.grip[1], rh = this.n.get('RightHand')!, hilt = R.p.clone().applyQuaternion(this.gq[rh]).add(this.gp[rh]).addScaledVector(bl, huge(this.id) ? 0.42 : -0.115), wrist = hilt.sub(g.p.clone().applyQuaternion(grip)), root = this.gp[arm], el = this.gp[fore].clone(), was = el.clone().add(out(fq, new Vector3()).multiplyScalar(this.len.low)); wrist.lerp(was, 1 - two);
          k.ik(root, wrist, this.len.up, this.len.low, pole.copy(el).sub(root), mid, end); const turn = (j: number, from: Vector3, to: Vector3) => { q1.setFromUnitVectors(from.normalize(), to.normalize()).multiply(this.gq[j]); this.set(j, q1, r); }; const e2 = mid.clone(), h2 = end.clone(); turn(arm, out(this.gq[arm], new Vector3()), e2.clone().sub(root)); this.gp[fore].copy(e2); this.gq[fore].copy(fq); turn(fore, out(fq, new Vector3()), h2.sub(e2)); fq.copy(this.gq[fore]);
        }
        hq.slerp(grip, hold);
      }
      // Half of any turn of the wrist is taken by the forearm, as it is in an arm.
      q1.copy(fq).invert().multiply(hq); const tw = 2 * Math.atan2(q1.x, q1.w), t = Math.atan2(Math.sin(tw), Math.cos(tw)); q2.setFromAxisAngle(X, clamp(t, -1.8, 1.8) * 0.5); fq.multiply(q2); this.set(fore, fq, r); put(`${s}Hand`, hq);
      const curl = Math.max(o[P.curl[i]], hold > 0.5 ? 1 : 0); for (const f of FINGERS) for (const j of [1, 2]) { const n = this.n.get(`${s}${f}${j}`); if (n !== undefined) r[n].slerpQuaternions(this.open[n], this.fist[n], clamp(curl)); }
    }
    for (let i = 0; i < 2; i++) {
      const foot = b[B.foot[i]], th = b[B.thigh[i]], at = new Vector3(0, this.len.ankle - k.ankle * U, 0).applyQuaternion(foot.quaternion).addScaledVector(foot.position, U), knee = b[B.shin[i]].position.clone().sub(th.position), hinge = new Vector3(1, 0, 0).applyQuaternion(th.quaternion); this.leg(i, at, r, k, knee, hinge, foot.quaternion);
      r[this.n.get(`${SIDES[i]}ToeBase`)!].copy(foot.quaternion).invert().multiply(b[B.toe[i]].quaternion);
    }
  }

  /** The left arm brought to a point in body space, the shoulders going with it, over whatever pose is on show. */
  private reach(a: Reach, k: Skel) {
    const r = this.shown, i = (n: string) => this.n.get(n)!, ch = i('Chest'), nk = i('Neck1'), arm = i('LeftArm'), fo = i('LeftForeArm'), ha = i('LeftHand'), keep = LEFT.map(n => { const j = this.n.get(n); return j === undefined ? null : [j, r[j].clone()] as [number, Quaternion]; }), done = () => { for (const q of keep) if (q) { q1.copy(r[q[0]]); r[q[0]].slerpQuaternions(q[1], q1, a.w); } };
    if (this.has(a.id)) { for (const t of this.tracks(a.id)) if (!t.hips && LEFT.includes(this.parts[t.bone].o.name)) { const v = t.at.evaluate(Math.min(a.t, marksOf(a.id)!.dur)); r[t.bone].set(v[0], v[1], v[2], v[3]); } done(); return; }
    r[ch].multiply(q1.setFromAxisAngle(UP, a.twist)).multiply(q1.setFromAxisAngle(X, a.lean)); r[nk].premultiply(q1.setFromAxisAngle(UP, -a.twist * 0.9)).premultiply(q1.setFromAxisAngle(X, -a.lean * 0.8)); this.fk(r, this.hipsShown);
    const root = this.gp[arm].clone(), at = new Vector3(a.x, a.y, a.z); (a.hook ? pole.set(-0.9, -0.15, -0.6) : pole.set(-0.55, -0.75, 0.25)).applyQuaternion(this.gq[ch]); k.ik(root, at, this.len.up, this.len.low, pole, mid, end); const el = mid.clone(), wr = end.clone(), aim = (j: number, d: Vector3) => { const from = new Vector3(-1, 0, 0).applyQuaternion(this.gq[j]); this.set(j, q1.setFromUnitVectors(from, d.normalize()).multiply(this.gq[j]).clone(), r); };
    aim(arm, el.clone().sub(root)); this.gp[fo].copy(el); this.gq[fo].copy(this.gq[arm]); aim(fo, wr.sub(el)); const f = new Vector3(-1, 0, 0).applyQuaternion(this.gq[fo]), palm = a.palm === 'up' ? new Vector3(0, 1, 0) : a.palm === 'down' ? new Vector3(0, -1, 0) : new Vector3(0, 0.1, -1).normalize(), fing = a.palm === 'ahead' ? new Vector3(0, 1, 0).addScaledVector(f, 0.35) : f;
    // Fingers run on from the arm, the palm faces what it works on; the forearm takes half the turn.
    a1.copy(fing).addScaledVector(palm, -fing.dot(palm)); if (a1.lengthSq() < 1e-3) a1.set(0, 0, -1); a1.normalize().negate(); a2.copy(palm).negate(); const h = new Quaternion().setFromRotationMatrix(m4.makeBasis(a1, a2, new Vector3().crossVectors(a1, a2))), bent = this.gq[fo].clone().invert().multiply(h), tw = 2 * Math.atan2(bent.x, bent.w); this.set(fo, this.gq[fo].clone().multiply(q2.setFromAxisAngle(X, clamp(Math.atan2(Math.sin(tw), Math.cos(tw)), -2, 2) * 0.6)), r); this.set(ha, h, r);
    for (const g of FINGERS) for (const j of [1, 2]) { const n = this.n.get(`Left${g}${j}`); if (n !== undefined) r[n].slerpQuaternions(this.open[n], this.fist[n], a.curl); } done();
  }

  // --- wounds and weight ---
  readonly wounds = new Wounds(); private bare: Quaternion[] = []; private bareHips = new Vector3(); private mirror = false; private then = 0; private when = 0; /** Which of the reelings this is, in a run of them. */ private turn = 0; private warm = 0; /** Seconds since his last blow. */ private idler = 9; private heft = false; private pairs: [number, number][] | null = null;
  /** Called at each wound. `x`, `z`: which way it drives the body, in the world. */
  hurt(x: number, z: number, way: Way, amp: number, w: Frame, open = false) { this.wounds.take(x * w.cos - z * w.sin, x * w.sin + z * w.cos, way, amp, this.id !== 'hero' && !huge(this.id), open); this.turn++; }
  private ran = false;
  private pick(c: Cue) { const id = this.find(c.id); /* A blow begun at a run is the end of the run. */ if (id === 'umbra/high') { if (c.fresh) this.ran = this.pace > 2.4; if (this.ran && this.has('umbra/charge')) return 'umbra/charge'; } return id === 'brute/staggerF' && this.turn > 1 && !(this.turn & 1) && this.has('umbra/staggerF') ? 'umbra/staggerF' : id; }
  /** The pose just sampled, seen in a glass. The fingers stay as they were: the sword is still in the right hand. */
  private slow = false; private actOn = ''; private takeOn = 0; private path = [0, 0, 0, 0, 0, 0];
  /** The whole body turned, thrown and carried, about its hips, over whatever pose was just sampled. */
  /** The ground a recorded body covers, which the file keeps apart from the body: laid back in, to the inch, for two who were recorded together. */
  private along(m: Marks, t: number, s: number) { const R = m.root, f = clamp(t * 30, 0, R.length - 1), i = Math.min(R.length - 2, Math.floor(f)), u = f - i; if (i < 0) return; this.hips.x += (R[i][0] + (R[i + 1][0] - R[i][0]) * u) / s; this.hips.z += (R[i][1] + (R[i + 1][1] - R[i][1]) * u) / s; }
  /** A recorded turn begins in the way he was facing and ends in the new one, whatever the game has made of the turning in between. */
  private about(w: Frame, t: number) {
    if (this.from === null) return; const e = clamp((t - 0.01) / 0.17), u = e * e * (3 - 2 * e), d = this.from - Math.atan2(w.sin, w.cos), back = ((d % TAU) - TAU) % TAU, a = back * (1 - u) - Math.PI * u; q1.setFromAxisAngle(UP, a); this.hips.applyAxisAngle(UP, a); this.q[this.n.get('Hips')!].premultiply(q1);
  }
  /** For the scenes: what is on his mind, and which recorded line he is in the middle of, by how many seconds. */ mood: Mood = 'calm'; say: { key: string; t: number } | null = null; private ire = 0; private toil = 0;
  /** What his face makes of all this: teeth bared for the blow, eyes shut when he is hit, hard breath long after. */
  private mien(f: Face, cue: Cue | null, dt: number, live: number, w: Frame, cold: boolean) {
    const A = f.acting, id = cue?.id ?? '', near = cue?.hits.reduce((n, h) => { const d = cue.t - h; return Math.max(n, d < 0 ? 1 + d / 0.24 : 1 - Math.max(0, d - 0.06) / 0.3); }, 0) ?? 0, hit = /flinch|stagger|down|launch/.test(id) ? clamp(1 - (cue!.t - 0.12) / 0.45) : 0, fights = !!cue && (cue.hits.length > 0 || /guard|parry/.test(id)); this.ire = fights ? Math.min(1, this.ire + dt * 5) : this.ire * Math.exp(-dt * 0.3); this.toil = clamp(this.toil + dt * (fights ? 0.22 : this.pace > 5 ? 0.1 : -0.06));
    A.mood = this.mood; A.ire = this.ire < 0.05 ? 0 : this.ire; A.strike = clamp(near); A.hurt = hit; A.toil = this.toil; A.dead = /death|^die/.test(id); const s = this.say; A.lips = s && s.t >= 0 ? lipsAt(s.key, s.t) : null; A.soon = s && s.t < 0 ? -s.t : undefined;
    if (this.look2) { const p = this.look2; a1.set(w.x + (p[0] * w.cos + p[2] * w.sin) * w.s, w.y + p[1] * w.s, w.z + (-p[0] * w.sin + p[2] * w.cos) * w.s); f.look(a1); } else f.look(null); f.step(live, cold);
  }
  private from: number | null = null; private other = false; private away = false; /** How fast he is going, in metres a second. */ private pace = 0;
  private carry(a: Act, t: number) {
    if (!a.go) return; const p = wayAt(a.go, t, this.path), U = this.hipsUp, h = this.n.get('Hips')!; this.hips.applyAxisAngle(UP, p[0] * RAD); q1.setFromAxisAngle(UP, p[0] * RAD).multiply(q2.setFromEuler(EUL.set(p[4] * RAD, 0, p[5] * RAD, 'YXZ'))); this.q[h].premultiply(q1); this.hips.x += p[1] * U; this.hips.y += p[2] * U; this.hips.z += p[3] * U;
  }
  private flip() {
    this.pairs ??= this.parts.flatMap((p, i) => { const l = p.o.name; if (!l.startsWith('Left') || FINGERS.some(f => l.startsWith('Left' + f))) return []; const j = this.n.get('Right' + l.slice(4)); return j === undefined ? [] : [[i, j] as [number, number]]; });
    const Q = this.q; for (const [a, b] of this.pairs) { q1.copy(Q[a]); Q[a].copy(Q[b]); Q[b].copy(q1); } for (let i = 0; i < Q.length; i++) { const l = this.parts[i].o.name; if (FINGERS.some(f => l.slice(4).startsWith(f) || l.slice(5).startsWith(f))) continue; Q[i].set(Q[i].x, -Q[i].y, -Q[i].z, Q[i].w); } this.hips.x = -this.hips.x;
  }
  /** A body that has fallen lies on the ground, not in it. */
  private bared = false;
  /** A recorded death begins with a man on his feet. Whoever is killed bent double, or on one knee, must not leap up to die: the further his trunk is from where the recording has it, the longer he takes to come into it, and far enough gone he never does: his own weight has him first. Seconds. */
  private dying = false; /** How far his hips hung below where the motion has them. */ private slump = 0;
  private bowed(): number { let a = this.slump / this.hipsUp * 4; for (const b of ['Hips', 'Spine', 'Spine1', 'Chest']) { const i = this.n.get(b); if (i !== undefined) a += this.shown[i].angleTo(this.q[i]); } return Math.min(1.3, Math.max(0, a - 0.6) * 1.2); }
  /** One the wind has keeps hold of his blade; two who hold each other have none in their hands. */
  private clench(id: string) { const two = /clasp|whirl/.test(id); if (two !== this.bared) this.blade.visible = !(this.bared = two); if (!two) for (const f of FINGERS) for (const j of [1, 2]) { const i = this.n.get(`Right${f}${j}`); if (i !== undefined) this.q[i].copy(this.fist[i]); } }
  /** As he is drawn, held to a man's speed, he may come late out of a roll: the ground is still under his head and hands. */
  private aground(hips: Vector3) { this.fk(this.shown, hips); let under = 0; for (const [n, r] of [...LIES, ['LeftHand', 0.05], ['RightHand', 0.05]] as const) { const i = this.n.get(n); if (i !== undefined) under = Math.max(under, r * this.hipsUp - this.gp[i].y); } hips.y += under; }
  private bed() { this.fk(this.q, this.hips); let under = 0; for (const [n, r] of LIES) { const i = this.n.get(n); if (i !== undefined) under = Math.max(under, r * this.hipsUp - this.gp[i].y); } this.hips.y += under; }
  /** And not over it. `k`: how much of the gap is closed. */
  private sink(k: number) { this.fk(this.q, this.hips); let gap = 9; for (const [n, r] of LIES) { const i = this.n.get(n); if (i !== undefined) gap = Math.min(gap, this.gp[i].y - r * this.hipsUp); } for (const s of SIDES) gap = Math.min(gap, this.gp[this.n.get(`${s}ToeBase`)!].y - 0.03); if (gap < 9) this.hips.y -= gap * k; }
  /** Nor do its feet go through it: the knee gives instead. */
  private spare(k: Skel) {
    this.fk(this.q, this.hips); const low = this.len.ankle * 0.85; SIDES.forEach((n, i) => { const c = this.n.get(`${n}Foot`)!, at = this.gp[c]; if (at.y >= low) return; const h = this.n.get(`${n}Leg`)!, up = at.clone(); up.y = low; const kn = this.gp[this.n.get(`${n}Shin`)!].clone().sub(this.gp[h]), hinge = new Vector3(1, 0, 0).applyQuaternion(this.gq[h]), toe = this.n.get(`${n}ToeBase`)!, tq = this.q[toe].clone(); this.leg(i, up, this.q, k, kn, hinge, this.gq[c].clone()); this.q[toe].copy(tq); });
  }
  /** Off the ground: the legs of the recording bore weight, these only trail and gather. They turn with the hips and keep the bend of its feet. */
  private dangle(keys: NonNullable<Take['legs']>, t: number, k: Skel) {
    this.fk(this.q, this.hips); const p = wayAt(keys, t, this.path), U = this.hipsUp, hq = this.gq[this.n.get('Hips')!].clone(), at = new Vector3(), knee = new Vector3(), hinge = new Vector3(1, 0, 0).applyQuaternion(hq);
    SIDES.forEach((n, i) => { const f = this.n.get(`${n}Foot`)!, toe = this.n.get(`${n}ToeBase`)!, fq = this.q[f].clone(), tq = this.q[toe].clone(); at.set(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!).multiplyScalar(U).applyQuaternion(hq).add(this.gp[this.n.get('Hips')!]); knee.set((i ? 1 : -1) * 0.18, 0.1, -1).applyQuaternion(hq); this.leg(i, at.clone(), this.q, k, knee, hinge, hq); this.q[f].copy(fq).slerp(q1.identity(), 0.5); this.q[toe].copy(tq); }); this.fk(this.q, this.hips);
  }
  /** A share of another clip laid into the pose just sampled. */
  private stir(id: string, t: number, a: number) { if (!this.has(id)) return; const Q = this.q; while (this.sum.length < Q.length) this.sum.push(new Quaternion()); Q.forEach((q, i) => this.sum[i].copy(q)); a3.copy(this.hips); this.sample(id, t); Q.forEach((q, i) => q.slerpQuaternions(this.sum[i], q1.copy(q), a)); this.hips.lerpVectors(a3, this.hips, a); }
  /** Trunk and arms of a recording over the hips and legs of the pose. */
  private above(c: Cue, id: string) {
    const Q = this.q, h = this.hips.clone(), sp1 = this.n.get('Spine1')!; while (this.pro.length < Q.length) this.pro.push(new Quaternion()); Q.forEach((q, i) => this.pro[i].copy(q)); const pel = this.gq[this.n.get('Hips')!].clone(); this.sample(id, when(c, marksOf(id)!, id)); this.fk(Q, this.hips); this.proSpine.copy(this.gq[sp1]);
    const share = this.pro[sp1].clone(); this.lower.forEach(i => { if (i >= 0) Q[i].copy(this.pro[i]); }); this.hips.copy(h); /* Half of the stoop is the stamp's own. */ Q[sp1].copy(pel).invert().multiply(this.proSpine).slerp(share, 0.4);
  }
  /** The point he looks at, in his own space, or null; how much of the look is on; and the turn of the head it asks for, which trails the point as a head does. */
  look2: [number, number, number] | null = null; heed = 0; private seen = new Vector3(); private sees(dt: number) { const p = this.look2; if (p) { a1.set(p[0], p[1], p[2]); if (this.heed < 0.01) this.seen.copy(a1); else this.seen.lerp(a1, 1 - Math.exp(-dt * 7)); } this.heed += ((p ? 1 : 0) - this.heed) * (1 - Math.exp(-dt * 5)); if (!p && this.heed < 0.004) this.heed = 0; return this.heed > 0; }
  /** Turns the head to it, the neck and shoulders giving some of the way. He cannot look behind him. */
  private regard() {
    const Q = this.shown, i = (n: string) => this.n.get(n)!; this.fk(Q, this.hipsShown); const hd = i('Head'), up = i('Chest'), c = a2.set(0, 0, -1).applyQuaternion(this.gq[up]), body = Math.atan2(-c.x, -c.z), d = a1.copy(this.seen).multiplyScalar(this.unit).sub(this.gp[hd]); if (d.lengthSq() < 0.01) return; d.normalize();
    let yaw = Math.atan2(-d.x, -d.z) - body; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); const w = this.heed * clamp((2.6 - Math.abs(yaw)) / 0.5), to = body + clamp(yaw, -1.2, 1.2), tilt = clamp(Math.asin(clamp(d.y, -1, 1)), -0.75, 0.7), goal = new Quaternion().setFromEuler(EUL.set(tilt, to, 0, 'YXZ'));
    for (const [n, s] of [['Chest', 0.14], ['Neck1', 0.4], ['Head', 1]] as const) { const a = i(n), was = this.gq[hd].clone(), turn = goal.clone().multiply(was.invert()); if (turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w); q2.identity().slerp(turn, s * w); const g = q2.clone().multiply(this.gq[a]); Q[a].copy(this.gq[this.parts[a].up]).invert().multiply(g); this.fk(Q, this.hipsShown); }
  }
  /** 0 to 1. `over`: he stands at a leap and leans out over it to see where he will come down. `back`: he stands at a drop that is only a drop, and his weight goes to his heels. */ over = 0; back = 0; private sway = 0;
  private balance(j: Jar, dt: number): Jar {
    this.sway += dt; const u = this.over, b = this.back, w = Math.sin(this.sway * 2.3) * 0.5 + Math.sin(this.sway * 3.7 + 1) * 0.5;
    j.bend += 0.34 * u - 0.2 * b; j.nod += 0.1 * u + 0.34 * b; j.hz += -0.035 * u + 0.075 * b; j.hy -= 0.03 * u + 0.05 * b; j.hx += w * 0.008 * (u + b); j.roll += w * 0.02 * (u + b); j.fling += 0.2 * u + (0.42 + 0.08 * w) * b; return j;
  }
  /** Adds the answer to a wound, and the shift of weight into a blow, over feet that stay where they are but for the one that is lifted. */
  private jarred(j: Jar | null, hy: number, hz: number, k: Skel) {
    const Q = this.shown, U = this.hipsUp, i = (n: string) => this.n.get(n)!; this.fk(Q, this.hipsShown); const feet = SIDES.map(s => ({ at: this.gp[i(`${s}Foot`)].clone(), q: this.gq[i(`${s}Foot`)].clone(), knee: this.gp[i(`${s}Shin`)].clone().sub(this.gp[i(`${s}Leg`)]), hinge: new Vector3(1, 0, 0).applyQuaternion(this.gq[i(`${s}Leg`)]) })), stands = this.hipsShown.y > 0.5 * U;
    const turn = (n: string, x: number, y: number, z: number) => { const a = this.n.get(n); if (a === undefined) return; const u = this.parts[a].up; /* About the body's own axes, whatever the bone's. */ q2.setFromEuler(EUL.set(x, y, z, 'YXZ')).multiply(this.gq[a]); this.gq[a].copy(q2); Q[a].copy(this.gq[u]).invert().multiply(q2); this.fk(Q, this.hipsShown); };
    this.hipsShown.y += hy * U; this.hipsShown.z += hz * U;
    if (j) {
      const m = stands ? 1 : 0.55; if (stands) { this.hipsShown.x += j.hx * U; this.hipsShown.y += j.hy * U; this.hipsShown.z += j.hz * U; } this.fk(Q, this.hipsShown); if (stands) turn('Hips', j.bend * 0.2, j.twist * 0.25, j.roll * 0.25); turn('Spine2', j.bend * 0.4 * m, j.twist * 0.4 * m, j.roll * 0.4 * m); turn('Chest', j.bend * 0.4 * m, j.twist * 0.35 * m, j.roll * 0.35 * m); turn('Neck1', j.nod * 0.45 * m, j.turn * 0.4 * m, j.tilt * 0.45 * m); turn('Head', j.nod * 0.55 * m, j.turn * 0.6 * m, j.tilt * 0.55 * m);
      turn('LeftArm', -j.bend * 0.5, 0, -j.fling * m); if (!huge(this.id)) turn('RightArm', -j.bend * 0.4, 0, j.fling * 0.5 * m);
    }
    if (!stands) return; /* He steps with one foot only while the other carries him. */ const high = SIDES.map((n, s) => Math.min(this.gp[i(`${n}ToeBase`)].y, feet[s].at.y - this.len.ankle * 0.8)), bears = high.map(h => stepsOn(h / U)); const free = feet.map((f, s) => { const up = j ? j.lift[s] * U * (this.id === 'hero' ? 1 : bears[1 - s]) : 0; if (f.at.y > this.len.ankle * 2.6 && !up) return true; f.at.y += up; if (up) f.q.premultiply(q1.setFromAxisAngle(X, -up * 2.4)); return false; }), set = () => feet.forEach((f, s) => { if (free[s]) return; const toe = i(`${SIDES[s]}ToeBase`), tq = Q[toe].clone(); this.leg(s, f.at, Q, k, f.knee, f.hinge, f.q); Q[toe].copy(tq); }); set();
    // Hips driven further back than the leg is long would hang him from them: he comes down until the leg reaches.
    if (this.id !== 'hero' && feet.some((f, s) => f.at.y < this.len.ankle * 2.6 || high[s] < 0.06 * U)) {
      const hangs = () => { this.fk(Q, this.hipsShown); return Math.min(...SIDES.map(n => this.gp[i(`${n}ToeBase`)].y)) - 0.03; }; let over = hangs();
      /* No further than a hand's breadth, though: beyond that they are not driven so far. In the middle of a stride he went down a third of a metre, and shot up again as the stride ended. */ if (j && over > 0.08 * U) { const less = 1 - 0.08 * U / over; this.hipsShown.x -= j.hx * U * less; this.hipsShown.z -= j.hz * U * less; this.fk(Q, this.hipsShown); set(); over = hangs(); }
      /* Dying, he does not come up again out of his knees first. */ const down = Math.max(0, over); if (!this.dying) this.slump = down; else if (this.slump > down) { this.hipsShown.y -= this.slump - down; this.fk(Q, this.hipsShown); set(); }
      this.hipsShown.y -= down;
    }
  }

  /** Turned about by his seat, and not by himself. */
  turned(d: number) { this.blend.about(this.n.get('Hips')!, d, this.shown, this.hipsShown); }
  /** One frame. `cue`: what is asked for, or null. `dt`: seconds of the game for cloth and feet. `live`: seconds that go on in a hold, for blending. */
  /** The whole of him turned about his hips, whatever shows him: aloft.ts. */ heel: Quaternion | null = null;
  show(k: Skel, o: Pose, w: Frame, cue: Cue | null, dt: number, live: number, wind: Vector3, floor: number, shiver: number, far = false, left: Reach | null = null, gait: Gait | null = null, trip: Trip | null = null) {
    if (this.unit !== 1) w = { ...w, s: w.s / this.unit };
    // The great one buckles, goes down on his axe and gets up off it, all with his own body; the lesser sink and rise by the pose.
    if (cue?.id === 'hero/dash') { if (cue.t < 0.1) this.away = this.pace > 17; } else this.away = false; if (cue?.id === 'hero/turn') { if (cue.fresh) { this.other = !this.other; this.from = Math.atan2(w.sin, w.cos); } } else this.from = null;
    const act = cue && ACTS[this.away ? 'hero/dash/far' : this.from !== null && this.other ? 'hero/turn/behind' : cue.id] || null, ti = act ? takeAt(act, cue!.t) : 0, tk = act?.takes[ti], was = this.playing, broke = !!cue?.id.endsWith('/broken'), great = broke && huge(this.id) && this.has('brute/broken'), kneels = broke && !great && (cue!.t < 0.62 || cue!.dur - cue!.t < 0.6), two = !act && cue ? part(cue, id => this.has(id)) : null, c = tk ? tk.hit ? { ...cue!, id: tk.clip ?? '', t: cue!.t - tk.at, dur: 9, hits: [tk.hit[0] - tk.at] } : tk.flow ? cue! : tk.map ? { ...cue!, hits: [] } : { ...cue!, id: tk.clip ?? '', t: cue!.t - tk.at, dur: cue!.dur - tk.at, hits: cue!.hits.map(h => h - tk.at) } : two ? two.cue : cue;
    const on = tk ? tk.clip && marksOf(tk.clip) ? tk.clip : '' : cue && !kneels && (two ? two.id : great ? cue.t < 0.26 && this.has('brute/staggerF') ? 'brute/staggerF' : cue.dur - cue.t < 0.55 ? 'brute/idle' : 'brute/broken' : this.pick(cue)) || ''; let again = (act ? cue!.id : '') !== this.actOn || !!act && ti !== this.takeOn; this.actOn = act ? cue!.id : ''; this.takeOn = ti; const over = again;
    if (on) {
      const m = marksOf(on)!, r = REEL.test(cue!.id); again ||= on === was && cue!.t < this.then - 0.02; const begins = on !== was || again; if (begins) this.mirror = tk ? !!tk.mirror : /\/death\/right/.test(cue!.id) || !huge(this.id) && (r ? /[FB]$/.test(on) && !!(this.turn & 1) : /death[FB]$/.test(on) && !!(this.nth & 2)); this.then = cue!.t;
      // One already reeling is caught part of the way through the next one.
      const at = (ago: number) => tk ? mapped(tk, cue!.t - ago, m) ?? when({ ...c!, t: Math.max(0, c!.t - ago) }, tk.hit ? { ...m, hit: [tk.hit[1]] } : m, on) : when(ago ? { ...c!, t: Math.max(0, c!.t - ago) } : c!, m, on) + (r && this.turn > 1 && this.warm > 0 ? 0.09 : 0), lay = (t: number, ago: number) => { this.sample(on, Math.min(m.dur, t)); if (r && /[LR]$/.test(on) && this.turn & 1) this.stir(on.slice(0, -1) + 'F', t, 0.4); if (this.mirror) this.flip(); if (tk?.whole) { this.along(m, t, w.s); if (tk.fallen !== undefined && cue!.t > tk.fallen) this.sink(clamp((cue!.t - tk.fallen) * 8)); } if (on === 'hero/behind') this.about(w, cue!.t - ago); if (act) this.carry(act, cue!.t - ago); };
      if (begins && live > 0 && !this.first && c!.t > live * 0.5) { lay(at(live), live); this.blend.before(this.q, this.hips); }
      this.when = at(0); lay(this.when, 0); const rests = RESTS.test(on); if (rests) { this.bed(); this.sink(1); }  else if (r && this.id !== 'hero') this.sink(1); /* the recorded man springs off both feet; one who is struck has the ground under one of them */ if (tk?.legs) this.dangle(tk.legs, cue!.t, k); else if (tk?.loose) this.spare(k); if (cue!.id.startsWith('air/')) this.clench(cue!.id); else if (this.bared) this.blade.visible = !(this.bared = false); if (r) this.warm = 0.9; this.skim = c!.hits.length ? clamp((c!.hits[0] - 0.02 - c!.t) / 0.05) : 1; if (!rests && !tk?.loose && !tk?.whole) {
        if (begins) for (const l of this.land) l.d = 0; const rem = c!.hits.length ? Math.max(0, c!.hits[0] + (cue!.id === 'hero/dash' ? 0.035 : 0) - c!.t) : 0; let to: { x: number; z: number; first: boolean }[] | null = null;
        if (dt > 0 && rem > 0.01 && rem < 0.13 && !this.land.some(l => l.d > 0) && !/death|down|launch|getup/.test(on)) {
          const vx = (w.x - this.px) / dt, vz = (w.z - this.pz) / dt, sp = Math.hypot(vx, vz); if (sp > 2.5 && sp < 40) { lay(at(-rem), -rem); this.fk(this.q, this.hips); to = SIDES.map(n => { const p = this.gp[this.n.get(`${n}Foot`)!]; return { x: p.x, z: p.z, first: false }; }); const far = to.map(p => (p.x * w.cos + p.z * w.sin) * vx + (-p.x * w.sin + p.z * w.cos) * vz); to[far[0] >= far[1] ? 0 : 1].first = true; lay(this.when, 0); }
        }
        this.plant(on, this.when, w, dt, k, begins, rem, to); if (r && this.id !== 'hero') this.sink(1); /* and again, when one foot steps after him while the recorded man has the other in the air */
      }
    } else if (trip && !cue) { again = this.travel(trip, w, dt, live, o[P.drawn], was !== 'go'); } else if (gait && !cue) this.stride(gait, k, o, w, dt, was !== 'walk'); else { this.follow(k, o); if (act) this.carry(act, cue!.t); else if (cue && ABOVE[cue.id] && marksOf(ABOVE[cue.id])) this.above(cue, ABOVE[cue.id]); }
    if (!on || !REEL.test(cue!.id)) { this.warm -= dt; if (this.warm <= 0) this.turn = 0; }
    const now = on || (trip && !cue ? 'go' : gait && !cue ? gait.stand ? 'stand' : 'walk' : ''); this.playing = now; this.legs = !!on || now === 'walk' || now === 'go'; const cut = now !== was || again || over, blows = !!on && c!.hits.length > 0 && c!.hits[0] > 0.04, chained = this.idler < 0.6; this.idler = blows ? 0 : this.idler + live; if (cut) this.heft = blows && chained;
    const long = !!cue && cue.id in EXECUTION_CUTS; if (this.held) { this.held = false; if (!this.first) this.stay(); }
    const was0 = a2.copy(this.hipsShown), cold = this.first; if (this.first) { this.first = false; this.blend.stop(); } else if (cut) { const dies = this.id !== 'hero' && !long && cue && cue.t < 0.2 && /death|^die/.test(cue.id) ? this.bowed() : 0, span = this.stayed ? 0.34 : long && cue!.t < 0.12 ? 0.22 /* from whatever he was doing into the long one */ : tk?.span ? tk.span + dies : long ? 0.16 : act && !BLOW_ACTS[cue!.id] ? 0.1 : great && cue!.t > 0.2 ? 0.45 : !on && now ? 0.2 : on ? /dodge|roll/.test(on) ? 0.09 : /flinch|stagger|down|launch|death|die|broken/.test(on) ? this.id === 'hero' ? 0.05 : 0.12 /* the blade is in him for that long: he gives way to it, and is not there at once */ + dies : two && c !== cue && cue!.t > cue!.hits[0] ? 0.16 : /^hero\/(light|turn|dash|riposte|wheel|rise|drive|heavy)/.test(on) ? Math.min(chained ? 0.17 : 0.22, 0.02 + c!.hits[0] * (chained ? 0.85 : 0.75)) /* the sword is drawn back through all the time there is before it lands, and not flicked there in two frames */ : 0.1 : cue && /flinch|stagger|down|launch|Hit|finish/.test(cue.id) ? 0.06 : 0.24; this.slow = this.id !== 'hero' && !!act && span >= 0.15; this.blend.cut(this.shown, this.hipsShown, this.q, this.hips, span, live); this.stayed = false; }
    // The old motion dies away under the new one, and hands over the speed it had. A dying body does not go on falling through a hold.
    this.blend.nailed = this.id === 'hero' && !!SADDLE.now; this.blend.step(this.q, this.hips, this.shown, this.hipsShown, this.slow && dt <= 0 ? live * 0.15 : live);
    // Out of a run he comes into the blow behind his place. He makes that up evenly until the steel lands: hurried, his hips would lurch ahead of his run and then stand.
    if (cut) { const R = this.behind, H = was0; R.for = this.id === 'hero' && !cold && blows && this.pace > 4 && STANDS.test(cue!.id) ? c!.hits[0] : 0; R.x = H.x * w.cos + H.z * w.sin; R.z = -H.x * w.sin + H.z * w.cos; }
    if (this.behind.for > 0) { const R = this.behind, u = on && blows ? c!.t / R.for : 1; if (u >= 1) R.for = 0; else { const H = this.hipsShown, x = R.x * w.cos - R.z * w.sin, z = R.x * w.sin + R.z * w.cos; H.x = x + (H.x - x) * u; H.z = z + (H.z - z) * u; } }
    this.parts.forEach((p, i) => p.o.quaternion.copy(this.shown[i])); if ((this.id as string) === 'gorged') this.fill();
    // What was done to it, and the weight it puts into what it does, go on top and leave no trace in the next blend.
    this.dying = this.id !== 'hero' && !!cue && /death|^die/.test(cue.id); if (!this.dying) this.slump = 0; else if (dt > 0) this.slump *= Math.exp(-1.5 * dt);
    let jar = this.wounds.step(live, dt <= 0); if (this.over > 0.004 || this.back > 0.004) jar = this.balance(jar ?? this.wounds.jar, live); const bare = this.bare; let hy = 0, hz = 0; if (blows && !huge(this.id)) { const u = c!.t / Math.max(0.05, c!.hits[0]), q = this.heft ? 1 : 0.45; hy = -0.055 * q * Math.sin(Math.PI * Math.min(1, u)); hz = u < 1 ? q * (0.075 * Math.sin(Math.PI * Math.min(1, u * 1.35)) - 0.06 * u * u * u) : -0.06 * q * Math.max(0, 1 - (c!.t - c!.hits[0]) / 0.3); }
    const stands = this.id === 'hero' && !!on && !!this.trod && !cold && !tk?.whole && !tk?.loose && !!cue && STANDS.test(cue.id); const hip = this.parts[this.n.get('Hips')!].o, sees = this.sees(live), moved = !!jar || hy !== 0 || hz !== 0 || sees || !!this.heel || now === 'go' || stands; if (moved) { while (bare.length < this.shown.length) bare.push(new Quaternion()); this.shown.forEach((q, i) => bare[i].copy(q)); this.bareHips.copy(this.hipsShown); if (now === 'go') { if (this.afoot) { this.afoot = false; this.lock.forEach((l, h) => { l.on = false; l.dx = this.sole[h].dx; l.dz = this.sole[h].dz; l.up = 0; }); } this.tread(trip!, gait ?? STILL, w, dt, k); this.clutch(trip!, w, dt, k); } else this.lock.forEach(l => { l.on = false; l.dx = l.dz = l.up = 0; }); if (jar || hy || hz) this.jarred(jar, hy, hz, k); if (stands) this.footing(w, dt, c!.hits.reduce((n, h) => h > c!.t ? Math.min(n, h - c!.t) : n, 9), k); if (this.heel) this.shown[this.n.get('Hips')!].premultiply(this.heel); if (sees) this.regard(); this.shown.forEach((q, i) => this.parts[i].o.quaternion.copy(q)); }
    hip.position.copy(this.hipsShown); if (shiver) hip.position.x += shiver; if (left) { const keep = this.under; LEFT.forEach((n, i) => { const j = this.n.get(n); if (j !== undefined) keep[i].copy(this.shown[j]); }); this.reach(left, k); LEFT.forEach(n => { const j = this.n.get(n); if (j !== undefined) this.parts[j].o.quaternion.copy(this.shown[j]); }); }
    const held = this.id === 'hero' ? this.hands(k, live, hip.position) : 0; if (this.arms6) for (const a of this.arms6) this.parts[a.j].o.quaternion.copy(this.shown[a.j]); 
    if (this.id === 'hero') { const hangs = trip && !cue && (trip.st === 'climb' || trip.st === 'move' || trip.st === 'wall') || !!cue && /climb|vault|getup|down|grapple|saddle/.test(cue.id), how = hangs || this.rite > 0 ? [LEANT, /* knocked down, he still has hold of it */ cue && /getup|down/.test(cue.id) && this.blade.visible ? GRIP : LEANT] : [FREE, this.blade.visible ? GRIP : FREE]; const folds = hangs || long || !!cue && /roll|dodge|dash|plunge|hang|death|down|launch|kneel/.test(cue.id + on) || trip && !cue && (trip.st === 'dodge' || trip.st === 'air') || this.rite > 0; this.stands(hip.position, folds ? 95 : cue && c!.hits.length ? 48 : 36, live); this.able(hip.position, how, false); this.temper(cue && /down/.test(cue.id) ? live * 9 /* he is thrown: that is the blow's speed and not his own */ : live, !!cue, cold); this.able(hip.position, how, true, cold ? 360 : 2600 * live); if (cue && /down/.test(cue.id)) this.aground(hip.position); }
    // An empty scabbard as long as the sword reads as a second blade in every outline. Without the sword it is two fifths shorter.
    if (this.scabbard) { const own = this.scabbard.d, low = this.id === 'hero' ? Math.round(12 * Math.min(1, Math.max(0, (0.88 - hip.position.y) / 0.26))) / 12 : 0, back = SLUNG['shade/kneel']; /* In a deep stance the floor pushes it back behind him. */ const d = SLUNG[on] ?? (low ? own.map((v, i) => v + (back[i] - v) * low) : own), n = d.join(); const z = 1 - 0.42 * ease(((on && !RESTS.test(on) ? 1 : o[P.drawn]) - 0.35) / 0.6), s = this.scabbard.o; if (Math.abs(z - s.scale.z) > 0.002) { s.scale.z = z; this.slung = ''; } if (n !== this.slung) this.slung = this.sling(d); }
    // The sword is in the hand, or on its way to the hip.
    this.fk(this.shown, hip.position); const rh = this.n.get('RightHand')!, g = this.grip[1]; this.blade.position.copy(g.p).applyQuaternion(this.gq[rh]).add(this.gp[rh]); this.blade.quaternion.copy(this.gq[rh]); if (this.arms) this.blade.quaternion.multiply(this.arms[1].a.slip); this.blade.quaternion.multiply(g.q); if (this.id === 'hero') { if (SADDLE.flip) this.blade.quaternion.multiply(q1.setFromAxisAngle(X, -SADDLE.flip * Math.PI)); if (SADDLE.let) { if (!this.left) { this.left = true; this.stays.compose(this.blade.position, this.blade.quaternion, this.blade.scale).premultiply(this.model.matrixWorld); } m4.copy(this.model.matrixWorld).invert().multiply(this.stays).decompose(this.blade.position, this.blade.quaternion, a1); } else this.left = false; }
    const sh = k.b.sheath, d = on && !RESTS.test(on) ? 1 : o[P.drawn]; if (sh && d < 0.999 && !this.left) { const h = this.n.get('Hips')!; a1.set(...sh.p).sub(k.bindP[B.pelvis]).applyQuaternion(this.gq[h]).add(this.gp[h]); this.blade.position.lerp(a1, 1 - d); this.blade.quaternion.slerp(q1.copy(this.gq[h]).multiply(this.sheathQ), 1 - d); } if (held > 0) { this.blade.position.lerp(this.cross.p, held); this.blade.quaternion.slerp(this.cross.q, held); } for (const [j, q] of this.held6) this.shown[j].copy(q); if (this.id === 'hero') for (const [j, q] of this.eased) this.shown[j].copy(q); if (this.arms6) { for (const a of this.arms6) this.shown[a.j].copy(a.q); this.arms6 = null; }
    // Cloth lives in a world that goes part of the way with the body, or a cloak would be left behind by a sprint and then crack like a whip.
    const top = this.model.parent?.parent, at = top?.position; if (cold || Math.hypot(w.x - this.wx, w.z - this.wz) > 2) this.cx = this.cz = 0; else { this.cx += (w.x - this.wx) * 0.78; this.cz += (w.z - this.wz) * 0.78; } this.wx = w.x; this.wz = w.z;
    if (this.face) this.mien(this.face, cue, dt, live, w, cold);
    // The pose under the arm is what the next blend starts from.
    if (left) LEFT.forEach((n, i) => { const j = this.n.get(n); if (j !== undefined) this.shown[j].copy(this.under[i]); });
    if (moved) { this.shown.forEach((q, i) => q.copy(bare[i])); this.hipsShown.copy(this.bareHips); }
    this.trod ??= [0, 0, 0, 0]; SIDES.forEach((n, i) => { const p = this.gp[this.n.get(`${n}Foot`)!]; this.trod![i * 2] = w.x + (p.x * w.cos + p.z * w.sin) * w.s; this.trod![i * 2 + 1] = w.z + (-p.x * w.sin + p.z * w.cos) * w.s; this.rose[i] = Math.max(0, p.y - this.len.ankle * 0.95) * w.s; }); if (!stands) this.afoot = false;
    this.skip ^= 1; if (far && !this.skip) return; if (this.id !== 'hero') { if (dt > 0) { const sp = Math.hypot(w.x - this.gwx, w.z - this.gwz) / dt; this.pace = sp > 30 ? 0 : this.pace + (sp - this.pace) * 0.3; } this.gwx = w.x; this.gwz = w.z; } else { const vx = live > 0 ? (w.x - this.gwx) / live : 0, vz = live > 0 ? (w.z - this.gwz) / live : 0, sp = Math.hypot(vx, vz), u = sp > 40 ? 0 : clamp((sp - 8) / 10), e = Math.exp(-live * 6); this.gwx = w.x; this.gwz = w.z; if (dt > 0) this.pace = sp > 60 ? 0 : sp; /* A rush tears at the cloak, and it goes on streaming a moment after he has stopped. */ if (sp * u > this.gale.length()) this.gale.set(-vx * u, 0, -vz * u); else this.gale.multiplyScalar(e); /* What is granted goes out from him in a ring, and takes the cloak with it. */ if (cue && cue.id in PRAY_ACTS) { const u = cue.t - cue.hits[0], was = this.asked; this.asked = u; if (u >= 0 && was < 0) { const o = cue.id.length & 1 ? 20 : -20; this.gale.set(w.sin * 24 + w.cos * o, 40, w.cos * 24 - w.sin * o); } } else this.asked = -1; if (this.heel && live > 0 && sp < 60) { /* Lying on the wind, all of it goes past him, and bears the cloak up off his back. */ const k = Math.min(1, live * 14); this.gale.lerp(GUST.set(-vx * 1.15, -(w.y - this.gwy) / live * 1.15 + 5, -vz * 1.15), k); } this.gwy = w.y; wind = GUST.copy(wind).add(this.gale); } if (at) { at.x -= this.cx; at.z -= this.cz; } this.rig.update(far ? dt * 2 : dt, wind, floor); if (at) { at.x += this.cx; at.z += this.cz; }
  }
  /** Dead, and a thing with weight: his bones hang where `at` says, and nothing recorded is shown any more. */
  letGo(at: (i: number, out: Matrix4) => Matrix4, dt: number, wind: Vector3, floor: number) {
    if (!this.limp) this.steel = null;
    this.ups ??= this.parts.map(p => p.up); this.limp = true; this.mesh.frustumCulled = false; hang(this.parts.map(p => p.o), this.ups, at); const h = this.parts[this.n.get('RightHand')!].o, g = this.grip[1]; h.updateWorldMatrix(true, false); HM.copy(this.blade.parent!.matrixWorld).invert().multiply(h.matrixWorld).multiply(BM.compose(g.p, g.q, HV.set(1, 1, 1))).decompose(this.blade.position, this.blade.quaternion, HV); this.unhand(h, dt, floor); this.rig.update(dt, wind, floor);
  }
  /** A dead hand opens as it meets the ground, and the sword tips over and lies flat, instead of standing up out of his fist. */
  private steel: { p: Vector3; q: Quaternion; flat: Quaternion; low: number; v: number; u: number } | null = null;
  private unhand(hand: Object3D, dt: number, floor: number) {
    const b = this.blade, up = b.parent!; if (!this.steel) {
      if (hand.getWorldPosition(a1).y > floor + 0.32) return; b.updateWorldMatrix(true, false); const p = new Vector3(), q = new Quaternion(); b.matrixWorld.decompose(p, q, HV); const d = new Vector3(0, 0, -1).applyQuaternion(q), l = new Vector3(d.x, 0, d.z); if (l.lengthSq() < 0.02) l.set(-1, 0, 0).applyQuaternion(q).setY(0); if (l.lengthSq() < 1e-4) l.set(1, 0, 0);
      this.steel = { p, q, flat: new Quaternion().setFromUnitVectors(d, l.normalize()).multiply(q), low: Math.min(p.y, floor + 0.035), v: 0, u: 0 };
    }
    // It falls over as a stick does: slow at first, and all at once at the end.
    const s = this.steel; s.u = Math.min(1, s.u + dt / 0.26); s.v -= 9.8 * dt; s.p.y = Math.max(s.low, s.p.y + s.v * dt); q1.copy(s.q).slerp(s.flat, s.u * s.u); up.updateWorldMatrix(true, false); HM.copy(up.matrixWorld).invert().multiply(BM.compose(s.p, q1, HV.set(1, 1, 1))).decompose(b.position, b.quaternion, HV);
  }
  /** What he has eaten is in his belly: the lower back swells with it, and the chest and all above it keep their size. */
  private fill() { let o = this.model as Object3D | null; while (o && o.userData.fed === undefined) o = o.parent; const f = (o?.userData.fed as number | undefined) ?? 0, a = this.parts[this.n.get('Spine1')!].o, c = this.parts[this.n.get('Chest')!].o; if (!f && a.scale.x === 1) return; const w = 1 + f * 0.13, d = 1 + f * 0.17, h = 1 + f * 0.015; a.scale.set(w, h, d); c.scale.set(1 / w, 1 / h, 1 / d); }
  private ups: number[] | null = null; private limp = false;
  /** On his feet again. */
  risen() { if (!this.limp) return; this.limp = false; this.mesh.frustumCulled = true; for (const p of this.parts) { p.o.position.copy(p.rest); } this.reset(); }
  /** His bones as they are drawn, in the world, sixteen numbers each, and what they are called. */
  /** How high a bone is in the world. */ up(n: string): number { const i = this.n.get(n); return i === undefined ? 0 : this.parts[i].o.getWorldPosition(a1).y; }
  bones(): { names: string[]; parents: number[]; at: Float32Array } { const at = new Float32Array(this.parts.length * 16); this.parts[0].o.updateWorldMatrix(true, true); this.parts.forEach((p, i) => p.o.matrixWorld.toArray(at, i * 16)); return { names: this.parts.map(p => p.o.name), parents: this.parts.map(p => p.up), at }; }
  /** Tells the procedural pose where this body has its feet, so that it can take them over without a slip. */
  feet(o: Pose) { for (let i = 0; i < 2; i++) { const p = this.gp[this.n.get(`${SIDES[i]}Foot`)!], f = P.foot[i]; o[f] = p.x / this.unit; o[f + 1] = 0.08; o[f + 2] = p.z / this.unit; } }
  set cast(on: boolean) { this.model.traverse(o => { if ((o as Mesh).isMesh && (o.name === 'stand-in' || o.name !== 'from-afar' && !o.name.startsWith('face-') && !stood(o as Mesh))) o.castShadow = on; }); }
  get flash() { return this.look.flash ?? 0; } set flash(v: number) { this.look.flash = v; }
}
