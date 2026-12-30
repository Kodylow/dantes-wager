import { WristGuard } from './wristguard.ts';
import { falling } from '../../sim/offer.ts';
import { Color, Group, Matrix4, Quaternion, SkinnedMesh, Sphere, Vector3, type BufferGeometry, type Object3D } from 'three/webgpu';
import type { Enemy, Player, Sim } from '../../sim/sim.ts';
import type { Carry } from '../../sim/guardians/types.ts';
import type { Mood, Pose as PoseName } from '../../story/types.ts';
import { moodOf } from '../face/controls.ts';
import { T } from '../../sim/tuning.ts';
import { angDiff } from '../../sim/math.ts';
import { Aloft } from './aloft.ts';
import { attach, clamp, Clip, ease, EVEN, Inertia, mix, REST, settle, Stepper, write, type Key, type Stance, type T3 } from './anim.ts';
import { Caps, Cloth, type Cap, type ClothSpec, type Frame } from './cloth.ts';
import { Geo } from './geo.ts';
import { bodyMaterial, look, type Look } from './material.ts';
import { away, DUEL, FAR, HERO, near, scale, type Spot } from './scene.ts';
import { B, P, side, Skel, type Build, type Pose } from './skel.ts';
import { executionOf } from '../../sim/combat/executions/index.ts';
import type { V3 } from '../../sim/types.ts';
import { HEAVES, bend, FoeReader, HeroReader, type Cue } from './cue.ts';
import { BOW, BRU, FOE_CUTS, HEFT, PROWL, UMB } from './foecuts.ts';
import { BOWS, EXECUTION_CUTS } from './executions/index.ts';
import { bowed } from '../fight/shaft.ts';
import { FINISH_CUTS } from './finishcuts.ts';
import { QUICK_CUTS } from './quickcuts.ts';
import { AWE_CUTS } from './deaths.ts';
import { GRAPPLE_CUTS } from './grapple.ts';
import { GUARD, HERO_CUTS, READY } from './herocuts.ts';
import { PRAY_CUTS } from './prayers.ts';
import type { Motion } from './motion.ts';
import { GALE, RIDE_CUTS, SADDLE, type Act } from './ridecuts.ts';
import { movesOf } from '../../sim/arsenal/keeper.ts';
import { SHOTS } from '../../sim/rivals/forms.ts';
import { marksOf, ready, type BodyId } from '../assets/index.ts';
import { Skin, type Reach, type SkinLook } from './skin.ts';
import { ampOf } from './wound.ts';
import type { Wear } from './wear.ts';
import type { Side } from '../../sim/combat/moves.ts';
import type { Gait, Walker } from './gait.ts';
import type { Trip } from './mover.ts';
import { Wait } from './wait.ts';
import { FALLEN, type Doll } from './doll.ts';
import { LET_GO } from './struck.ts';
const HANG = new Quaternion();

/** Everything that makes one figure itself. Geometry is cached by `id` and shared. */
export interface Def {
  id: string; /** The sculpted body it wears when that has been loaded. Without it the one made here stands in. */ skin?: BodyId; /** What is his own among those who wear the same body. */ wear?: Wear; /** 0 to 1: how black the fire has burnt a sculpted body. */ burnt?: number; build?: Build; scale?: number; glow?: number; sculpt: (g: Geo, k: Skel) => void; /** What it carries besides, drawn here and kept when a sculpted body takes its place. */ gear?: (g: Geo) => void; cloth?: ClothSpec[]; caps?: (k: Skel) => Cap[];
  stand?: Key; /** Used instead of `stand` whenever the scene asks for these. */ poses?: Partial<Record<PoseName, Key>>;
  /** Metres the body hovers (wind-borne souls) or sinks (souls set in tombs, mire or ice). */ lift?: number;
  wind?: T3; breath?: number; hunch?: number; feet?: boolean; lod?: number;
  extra?: (k: Skel, time: number, a: Actor) => void; /** Reach and thickness of what the hand holds, so that it rests on the ground and not in it. */ tip?: [number, number]; brute?: boolean; bow?: boolean;
}
const geos = new Map<string, BufferGeometry>();
const flat = (k: Skel, girth = 1): Cap[] => [
  { a: B.pelvis, pa: [0, -0.02, 0], b: B.chest, pb: [0, 0.02, 0], r: 0.145 * girth }, { a: B.chest, pa: [-0.09, 0.08, 0.01], b: B.chest, pb: [0.09, 0.08, 0.01], r: 0.135 * girth },
  ...[0, 1].flatMap(i => [{ a: B.thigh[i], pa: [0, 0, 0], b: B.shin[i], pb: [0, 0, 0], r: 0.088 * girth }, { a: B.shin[i], pa: [0, 0, 0], b: B.foot[i], pb: [0, 0, 0], r: 0.062 }, { a: B.arm[i], pa: [0, 0.01, 0], b: B.fore[i], pb: [0, 0, 0], r: 0.062 * (k.b.shoulder ?? 1) }, { a: B.fore[i], pa: [0, -0.03, 0], b: B.hand[i], pb: [0, 0, 0], r: 0.042 }] as Cap[]),
];
const S = new Vector3(), NOWIND = new Vector3();
/** Where the hero's hand holds a foe: metres ahead of him, and above the ground. */
const GRIP = [0.6, 1.58];
/** Down from a height: on one knee nearly, the sword arm out for balance. */
const WIDE: [number, number][] = [[1, 0.5], [3, -0.5], [4, 0.1], [6, -0.42], [7, -0.2], [9, 0.85], [12, -0.3], [13, 0.86], [14, -0.42], [15, 0.76], [16, 1.44], [17, 0.1], [30, 0.72], [31, 0.5], [32, 0.45], [40, 0]];
/** Hands, blade and what goes with them, in a pose. */
const ARMS = [12, 13, 14, 15, 16, 17, 28, 29, 30, 31, 32, 33, 34, 40], SAVE = new Float32Array(P.N);

// --- authored motion ---------------------------------------------------------
const PRONE: Key = { y: 0.15, z: -0.1, pr: [-1.47, 0, 0.05], ch: [0, 0.1, 0.05], hd: [0.1, 0.9, 0], L: [-0.36, 1.72, -0.06], R: [0.42, 1.36, -0.08], FL: [-0.16, 0.1, 0.72], FR: [0.13, 0.1, 0.74], fp: [1.35, 1.35], splay: [0.5, 0.1], curl: [0.3, 0.3] };
const KNEEL: Key = { y: 0.5, FL: [-0.12, 0.1, 0.4], FR: [0.12, 0.1, 0.4], fp: [1.35, 1.35], splay: [0.16, 0.16], fy: [0, 0] };
const DEATH = new Clip([[0, {}], [0.14, { y: 0.84, ch: [0.35, 0.2, 0.1], hd: [0.4, 0, 0], L: [-0.45, 1.3, 0.1], R: [0.46, 1.25, 0.12], FL: [-0.12, 0.08, -0.05], FR: [0.12, 0.08, 0.15] }], [0.5, { ...KNEEL, ch: [-0.15, 0.1, 0.05], hd: [-0.5, 0, 0], L: [-0.3, 0.92, 0], R: [0.3, 0.92, 0] }], [0.72, { ...KNEEL, y: 0.47, ch: [-0.3, 0.1, 0.1], hd: [-0.6, 0, 0], L: [-0.28, 0.9, -0.1], R: [0.3, 0.9, -0.08] }], [1.05, PRONE], [1.13, { ...PRONE, y: 0.17 }], [1.25, PRONE]]);
/** Pinned from behind: chest out, then flat. Clock starts as the blade goes in. */
const PINNED = new Clip([[0, { y: 0.9, pr: [-0.1, 0, 0], ch: [0.4, 0, 0], hd: [0.5, 0, 0], L: [-0.55, 1.4, 0.05], R: [0.55, 1.36, 0.08] }], [0.11, { y: 0.66, pr: [-0.4, 0, 0], ch: [0.35, 0, 0], hd: [0.55, 0, 0], L: [-0.6, 1.5, -0.1], R: [0.6, 1.46, -0.1], FL: [-0.13, 0.1, 0.3], FR: [0.13, 0.1, 0.36], fp: [1.1, 1.2] }], [0.26, { ...PRONE, y: 0.18, ch: [0.15, 0, 0] }], [0.36, { ...PRONE, y: 0.2 }], [0.48, PRONE]]);
const DOWN = new Clip([[0, { y: 0.93, R: [0.3, 1.75, -0.2], L: [-0.4, 1.55, -0.2], b: [0, -0.4, -0.9], drawn: 1, curl: [0.3, 1], FL: [-0.12, 0.3, 0.3], FR: [0.12, 0.5, -0.35], fp: [1, 0] }], [0.45, { y: 0.95, pr: [0.05, 0, 0], ch: [0.25, -0.3, 0], hd: [-0.3, 0, 0], R: [0.24, 1.9, 0], L: [-0.42, 1.6, -0.25], b: [0, -0.5, -0.86], drawn: 1, curl: [0.3, 1], FL: [-0.14, 0.42, 0.35], FR: [0.13, 0.55, -0.35], fp: [1.1, -0.2] }], [0.8, { y: 0.72, pr: [-0.4, 0.1, 0], ch: [-0.5, 0.2, 0], hd: [0.2, -0.1, 0], R: [0.1, 1.25, -0.5], L: [-0.15, 1.3, -0.5], b: [0, -0.92, -0.38], drawn: 1, curl: [0.5, 1], FL: [-0.15, 0.1, 0.42], FR: [0.14, 0.08, -0.34], fp: [0.8, 0] }], [1, { y: 0.52, pr: [-0.5, 0.1, 0], ch: [-0.5, 0.15, 0], hd: [0.2, -0.1, 0], R: [0.08, 1.08, -0.44], L: [-0.12, 1.15, -0.45], b: [0, -0.95, -0.3], drawn: 1, curl: [0.5, 1], FL: [-0.15, 0.17, 0.42], FR: [0.14, 0.08, -0.32], fp: [0.9, 0] }]]);
const SUNK: Key = { y: 0.52, pr: [-0.45, 0.1, 0], ch: [-0.4, 0.15, 0], hd: [0.2, 0, 0], R: [0.1, 1.1, -0.42], L: [-0.2, 1.12, -0.36], b: [0, -0.9, -0.42], drawn: 1, curl: [0.5, 1], splay: [0.3, 0.3] };
/** Cutscene stances. */
const SCENE: Record<PoseName, Key> = {
  stand: { L: [-0.25, 0.95, -0.08], R: [0.25, 0.95, -0.08] },
  kneel: { ...KNEEL, ch: [-0.18, 0, 0], hd: [-0.3, 0, 0], L: [-0.1, 1.08, -0.3], R: [0.1, 1.08, -0.3], curl: [0.2, 0.2], sw: [0.2, 0.2] },
  weep: { ...KNEEL, y: 0.46, pr: [-0.12, 0, 0], ch: [-0.6, 0, 0], hd: [-0.45, 0, 0], L: [-0.07, 1.56, -0.26], R: [0.07, 1.53, -0.27], curl: [0.35, 0.35], palm: [0, 0], sw: [-0.1, -0.1] },
  point: { ch: [0, 0.2, 0], hd: [0, -0.1, 0], R: [0.24, 1.5, -0.62], L: [-0.24, 0.98, -0.1], curl: [0.35, 0.08], sw: [0, 0.1] },
  reach: { pr: [-0.12, 0, 0], ch: [-0.22, 0, 0], hd: [0.35, 0, 0], L: [-0.2, 1.52, -0.52], R: [0.17, 1.62, -0.54], curl: [0.05, 0.05], sw: [0.1, 0.1] },
  fallen: { y: 0.15, pr: [1.45, 0, 0.08], ch: [0.05, 0, 0.1], hd: [0, 0.9, 0.1], L: [-0.62, 1.5, 0.02], R: [0.34, 1.02, 0.06], FL: [-0.18, 0.09, -0.78], FR: [0.2, 0.09, -0.62], fp: [-0.9, -0.6], fy: [0.5, -0.7], splay: [0.3, 1.1], curl: [0.3, 0.45] },
  wake: { ...PRONE, y: 0.2 },
  sit: { y: 0.5, ch: [-0.18, 0, 0], hd: [-0.1, 0, 0], FL: [-0.14, 0.08, -0.4], FR: [0.14, 0.08, -0.36], L: [-0.17, 1.02, -0.36], R: [0.17, 1.02, -0.36], sw: [0.2, 0.2], splay: [0.3, 0.3] },
  embrace: { pr: [-0.05, 0, 0], ch: [-0.1, 0, 0], hd: [-0.2, 0.35, 0.15], L: [-0.08, 1.42, -0.42], R: [0.1, 1.22, -0.42], sw: [0.3, 0.3], curl: [0.25, 0.25] },
  beg: { ...KNEEL, y: 0.52, pr: [0.02, 0, 0], ch: [0.06, 0, 0], hd: [0.28, 0, 0], L: [-0.24, 1.02, -0.4], R: [0.24, 1.0, -0.4], curl: [0.2, 0.2], sw: [0.1, 0.1] },
  hands: { ch: [-0.12, 0, 0], hd: [-0.5, 0, 0], L: [-0.15, 1.18, -0.38], R: [0.15, 1.18, -0.38], curl: [0.25, 0.25], sw: [0.25, 0.25] },
  crawl: { y: 0.46, z: 0.1, pr: [-1.15, 0, 0.04], ch: [-0.1, 0.06, 0], hd: [0.75, 0, 0], L: [-0.24, 0.1, -0.62], R: [0.24, 0.08, -0.5], FL: [-0.13, 0.1, 0.62], FR: [0.13, 0.1, 0.56], fp: [1.35, 1.35], splay: [0.2, 0.2], curl: [0.1, 0.1] },
  offer: { ch: [-0.05, 0.12, 0], hd: [-0.05, 0, 0], L: [-0.25, 0.95, -0.06], R: [0.2, 1.2, -0.46], curl: [0.2, 0.12], sw: [0, 0.05] },
  level: { pr: [-0.04, 0.2, 0], ch: [-0.06, 0.15, 0], hd: [0, -0.2, 0], L: [-0.3, 1.1, -0.1], R: [0.2, 1.3, -0.46], b: [-0.12, 0.02, -1], drawn: 1, curl: [0.3, 1], sw: [0.1, 0.1] },
  sink: { ch: [-0.2, 0.05, 0], hd: [-0.2, 0, 0], L: [-0.24, 0.95, -0.1], R: [0.3, 0.92, -0.14], b: [0.15, -0.75, -0.65], drawn: 1, curl: [0.2, 0.9], sw: [0.05, 0.05] },
  frozen: { y: 0.9, pr: [-0.06, 0, 0], ch: [-0.28, 0, 0], hd: [-0.35, 0.15, 0.1], L: [0.1, 1.28, -0.2], R: [-0.08, 1.2, -0.22], sw: [0.25, 0.25], curl: [0.7, 0.7] },
};
/** The same stances as real people took them, for the bodies that can wear a recording: the clip, and the second of it that he shows, by how long he has been in it. */
export const TAKEN: Partial<Record<PoseName, [string, (since: number) => number]>> = { kneel: ['shade/kneel', t => t], weep: ['shade/weep', t => t], fallen: ['shade/lie', t => 4.8 + Math.sin(t * 1.3) * 0.35], wake: ['shade/lie', t => t < 2.6 ? t * 0.77 : 2 + Math.sin((t - 2.6) * 1.1) * 0.05], sit: ['shade/seat', t => t] };
/** How fast the body gives up the pose it was in, by what it is going to. Wounds and parries snap; a chain flows. */
/** Which way a blow on each side drives the one it lands on, in his own frame. */
const FROM: Record<Side, [number, number]> = { front: [0, 1], back: [0, -1], left: [1, 0], right: [-1, 0] };
const HALF = (id: string) => /flinch|stagger|Hit|down|launch|land/.test(id) ? 0.011 : /parry/.test(id) ? 0.02 : /finish|quick|guard|hang/.test(id) ? 0.05 : 0.03;
/** How quickly he makes up what a rush left behind: most behind after a twentieth of a second, there in a sixth. */
const HEAVE = 22;
/** What a scene asks of him beside his pose: whom he looks at, where his left hand goes, what is on his mind and which line he is saying, `t` seconds in (below 0: about to). */
export interface Heed { eyes?: V3 | null; hand?: V3 | null; mood?: Mood; say?: { key: string; t: number } | null }
export class Actor {
  root: Object3D = new Group(); k: Skel; def: Def; look: Look; caps: Caps; cloth: Cloth[]; body: SkinnedMesh; time = 0;
  private inner = new Group(); private w: Frame = { x: 0, y: 0, z: 0, sin: 0, cos: 1, s: 1 }; private o = new Float32Array(P.N); private o2 = new Float32Array(P.N); private inert = new Inertia(); private feet = new Stepper();
  private hero = new HeroReader(); private foe = new FoeReader(); private cue: Cue | null = null; /** The feet are where a clip left them, not where they were planted. */ private loose = false; private deep = false; private shiver = false; private high = 0; /** Seconds for which the cloth is still being shaken straight after a tumble. */ private furl = 0;
  private last = { x: 0, y: 0, z: 0, yaw: 0, st: '', t: 0, vy: 0, time: 0, kind: '' }; private yo = 0; private ox = 0; private oy = 0; private oz = 0; private fresh = true;
  private vx = 0; private vz = 0; private lx = 0; private lz = 0; private ux = 0; private uz = 0; private tr = 0; private sq = 0; private sv = 0; private fight = 0; private drawn = 0; private over = 0; private overKind = ''; private wind = new Vector3(); private dir = { x: 0, z: 1 };
  /** Bowstring: 0 slack, 1 at the cheek. */ draw = 0; /** The arrow has left the string. */ spent = false; private carry = { id: '', x: 0, y: 0, z: 0 }; private sink = 0; private limb = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, s: 1, rate: 5 })); private cph = 0;
  /** The sculpted body, if it wears one. */ skin: Skin | null = null; /** Seconds that go on while a body is held at contact, and how long it has been held: the game's own clock stops for it. */ private live = 0; private buzz = 0; private then = 0; private heading = '';
  constructor(d: Def, nth = 0) {
    this.root.userData.dozes = true; this.def = d; const k = this.k = new Skel(d.build), s = this.w.s = d.scale ?? 1; this.look = look(d.glow ?? 0); if (d.wear) (this.look as SkinLook).wear = d.wear; if (d.burnt) (this.look as SkinLook).fire = -d.burnt;
    if (d.skin && ready(d.skin)) { const q = this.skin = new Skin(d.skin, k, this.look, d.brute ? s : 1, nth); this.foe.adds = true; this.body = q.mesh; this.inner.add(...k.bones, q.model); this.root.add(this.inner); /* The great one's body is made at its own size. */ this.root.scale.setScalar(this.rs = d.brute ? 1 : s); this.root.userData.glow = this.look.glow; this.root.userData.blade = q.swing; this.caps = new Caps([]); this.cloth = [];
      if (d.gear) { const key = `${d.id}|gear`; let g = geos.get(key); if (!g) { const b = new Geo(k); d.gear(b); geos.set(key, g = b.build()); } const m = new SkinnedMesh(g, bodyMaterial()); m.bind(k.skeleton, m.matrixWorld.identity()); m.castShadow = true; m.userData.look = this.look; m.boundingSphere = new Sphere(new Vector3(0, 1, 0), 3); this.inner.add(m); } return; }
    let g = geos.get(d.id); if (!g) { const b = new Geo(k); b.lod = d.lod ?? 1; d.sculpt(b, k); g = b.build(); geos.set(d.id, g); }
    const m = this.body = new SkinnedMesh(g, bodyMaterial()); m.bind(k.skeleton, m.matrixWorld.identity()); m.castShadow = m.receiveShadow = true; m.userData.look = this.look; m.boundingSphere = new Sphere(new Vector3(0, 1, 0), 3);
    this.inner.add(...k.bones, m); this.root.add(this.inner); this.root.scale.setScalar(this.rs = s); this.root.userData.glow = this.look.glow;
    this.caps = new Caps(d.caps?.(k) ?? flat(k)); this.cloth = (d.cloth ?? []).map(c => new Cloth(c, k, this.look)); for (const c of this.cloth) this.inner.add(c.mesh);
  }
  private rs = 1;
  get speed() { return Math.hypot(this.vx, this.vz); }
  get tris() { let n = 0; this.root.traverse(m => { n += ((m as SkinnedMesh).geometry?.index?.count ?? 0) / 3; }); return n; }
  /** In a hold the game gives no time at all, but a struck body must still snap to its wound and shake. */
  private clock(dt: number, still: boolean) { const now = performance.now(); this.live = still && dt <= 0 ? clamp((now - this.then) / 1000, 1 / 240, 1 / 60) : dt; this.then = now; this.buzz = still ? this.buzz + this.live : 0; }
  /** What a sculpted body does when nothing in particular is asked of it. A dodge or a hard stop is a clip and comes back as a cue; walking, running and standing ready are left in `gait`. Otherwise it follows the pose worked out here. */
  private roam(who: Walker, st: string, dt: number, p: number, lock = false, still = false): Cue | null {
    const S = this.skin; this.gait = null; if (!S) return null; const w = this.w, g = this.steps, x = this.vx * w.cos - this.vz * w.sin, z = this.vx * w.sin + this.vz * w.cos, sp = Math.hypot(x, z), hero = who === 'hero', a = Math.atan2(x, -z), clip = (id: string, t: number, dur: number): Cue | null => S.has(id) ? { id, t, dur, hits: [], still: false, struck: false, fresh: false } : null;
    if (st === 'dodge') { if (p < 0.05 || !this.heading) this.heading = !lock ? 'roll' : Math.abs(a) < 0.7 ? 'dodgeF' : Math.abs(a) > 2.4 ? 'dodgeB' : a > 0 ? 'dodgeR' : 'dodgeL'; return clip('hero/' + this.heading, p, T.dodgeDur); }
    if (st !== 'ground' && st !== 'foe') { this.brake = this.dash = 0; return null; }
    // Pulled up out of a sprint, he slides to it.
    if (hero) { if (sp > 6.2 && z < 0) this.dash = 0.2; else this.dash = Math.max(0, this.dash - dt); if (this.dash > 0 && sp < 2.4) { this.brake = 0.5; this.dash = 0; } this.brake = sp > 2.6 ? 0 : Math.max(0, this.brake - dt); if (this.brake > 0) return clip('hero/stop', 0.5 - this.brake, 0.5); }
    const slow = who === 'umbra' ? [0.75, 1.1] : [0.3, 0.45]; this.going = sp > slow[this.going ? 0 : 1]; const weak = hero && (this.sink > 0.1 || this.cold > 0.05), fast = Math.min(1, sp / 7);
    Object.assign(g, { who, x, z, arms: who === 'umbra' ? 1 - ease((sp - 2.6) / 1.2) * ease((0.9 - Math.abs(a)) / 0.4) : weak ? 1 : 0, roll: clamp(-this.lx * 0.22 + this.tr * fast * 0.075, -0.32, 0.32), pitch: clamp(this.lz * 0.26, -0.26, 0.26), gaze: this.gaze * 0.9, drop: who === 'umbra' ? 0.05 : 0, stand: null });
    if (this.going) { this.gait = g; return null; } if (weak || still || hero && this.fight <= 0 || who === 'umbra' && st === 'foe' && !this.asleep) return null; g.stand = `${who}/idle`; g.roll = g.pitch = 0; g.arms = 0; if (S.has(g.stand)) this.gait = g; return null;
  }
  /** What recorded motion is to carry him through, when that is what carries him. Up to the neck in mire, frozen or on a giant's back it isn't. */
  private onward(p: Player, st: string): Trip | null {
    const S = this.skin, w = this.w; if (!S?.goes || this.aboard || SADDLE.now || this.sink > 0.1 || this.cold > 0.05 || st === 'move' && (!p.move || p.move.kind === 'takedown') || st === 'climb' && !p.climb || this.carried(p) || this.leaping(p) || !!p.air.swing || !!p.air.slide || !!p.skate || !(st === 'ground' || st === 'dodge' || st === 'air' || st === 'move' || st === 'climb')) return null;
    const sp = Math.hypot(p.vel.x, p.vel.z), held = !!p.lock, armed = this.fight > 0 && st !== 'climb' && st !== 'move'; const W = st === 'air' ? p.air.wall : null; return Object.assign(this.way, { st: W ? 'wall' : st, soar: st === 'air' ? p.air.soar : '', side: W ? Math.sign(-W.nx * -W.az + -W.nz * W.ax) : 0, t: p.t, x: w.x, y: w.y, z: w.z, yaw: Math.atan2(w.sin, w.cos), vx: p.vel.x, vy: p.vel.y, vz: p.vel.z, held: held && sp < 5, kit: this.kit(p, armed, held, sp), u: p.move ? clamp(p.t / p.move.dur) : 0, kind: st === 'move' ? p.move!.kind : '', fell: st === 'air' ? 0 : this.last.st === 'air' ? -this.last.vy : this.way.fell, dash: p.air.dash > 0, edge: this.edge(p, st), kneel: this.kneels(p, st) });
  }
  /** A place to pray in has been reached; he kneels there if he is let. */ pray() { this.vow = 20; }
  /** One of them has died by his hand: walking on, he throws the blood off the blade. */ slew() { if (DUEL.bout?.id !== 'last') /* that one ends in stillness, and he wipes it */ this.wet = 3; this.felled++; this.done = 0; }
  private felled = 0; private done = 0; private wiping = -1; private poised = 0;
  /** The last of several is down and he is left standing: one breath, then he draws the blade through the crook of his arm. Whatever he is asked to do next comes first. */
  private wipes(p: Player, st: string, dt: number): Cue | null {
    this.done += dt; if (this.done > 14) this.felled = 0; const free = st === 'ground' && !p.lock && !p.hand && Math.hypot(p.vel.x, p.vel.z) < 0.2 && HERO.foe.d > 14 && !this.sink && this.cold < 0.05 && !SADDLE.bare && !!this.skin?.has('hero/wipe'); this.poised = free ? this.poised + dt : 0;
    if (!free) { if (this.wiping >= 0) { this.wiping = -1; this.felled = 0; } return null; } if (this.wiping < 0 && (this.felled < 3 || this.poised < 0.7)) return null;
    const fresh = this.wiping < 0; this.wiping = fresh ? 0 : this.wiping + dt; const dur = marksOf('hero/wipe')?.dur ?? 4.2; if (this.wiping >= dur) { this.wiping = -1; this.felled = 0; return null; } this.wet = 0; return { id: 'hero/wipe', t: this.wiping, dur, hits: [], fresh, still: false, struck: false };
  }
  private vow = 0; private wet = 0; private calm = 0;
  /** Counted down since the floor last carried him along: nobody kneels on one that does. */ private sails = 0;
  private kneels(p: Player, st: string): boolean {
    this.vow -= this.dt; this.wet -= this.dt; this.sails -= this.dt; const still = st === 'ground' && Math.hypot(p.vel.x, p.vel.z) < 0.1 && this.fight <= 0 && this.sails <= 0 && !p.lock && !p.hand; this.calm = still ? this.calm + this.dt : 0; const down = this.way.kneel; if (HERO.foe.d < 14) { this.vow = 0; return false; } if (down && !still) { this.vow = 0; return false; } return still && (down || this.vow > 0 && this.calm > 0.9);
  }
  /** How he holds himself. The sword comes up only for a foe within reach of it; otherwise it hangs at his side, and he goes at them walking or running tall, not stepping round them. */
  private kit(p: Player, armed: boolean, held: boolean, sp: number): Trip['kit'] {
    if (!armed) return 'u'; const near = HERO.foe.d < (this.way.kit === 'g' ? 5 : 4); if (sp < 0.3) return near ? 'g' : 'a'; if (!held || sp >= 5) return 'a';
    const w = this.w, ahead = (-p.vel.x * w.sin - p.vel.z * w.cos) / sp; return ahead > (this.way.kit === 'a' ? 0.75 : 0.85) ? 'a' : 'g';
  }
  private edge(p: Player, st: string): Trip['edge'] {
    const W = st === 'air' ? p.air.wall : null; if (W) return { x: this.w.x - W.nx * 0.42, y: W.s.c.y + W.s.h.y, z: this.w.z - W.nz * 0.42, fx: -W.nx, fz: -W.nz }; if (st === 'climb') { const c = p.climb!; return { x: this.w.x - c.nx * 0.42, y: c.s.c.y + c.s.h.y, z: this.w.z - c.nz * 0.42, fx: -c.nx, fz: -c.nz }; } if (st !== 'move' || !p.move) return null;
    const m = p.move, h = Math.hypot(m.to.x - m.from.x, m.to.z - m.from.z) || 1, fx = (m.to.x - m.from.x) / h, fz = (m.to.z - m.from.z) / h, v = m.kind === 'vault'; return { x: v ? (m.from.x + m.to.x) / 2 : m.to.x - fx * 0.4, y: v ? Math.max(m.from.y, m.to.y) + m.arc - 0.15 : m.to.y, z: v ? (m.from.z + m.to.z) / 2 : m.to.z - fz * 0.4, fx, fz };
  }
  private trip: Trip | null = null; private way: Trip = { st: 'ground', t: 0, x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, kit: 'u', held: false, u: 0, kind: '', fell: 0, dash: false, soar: '', side: 0, edge: null };
  private gait: Gait | null = null; private steps: Gait = { who: 'hero', x: 0, z: 0, arms: 0, roll: 0, pitch: 0, gaze: 0, drop: 0, stand: null }; private going = false; private asleep = false; private brake = 0; private dash = 0; private cold = 0;
  /** What the ground before him offers, from the sim: a leap of faith, or an edge with none. */ brink: Sim['brink'] = null; verge = 0; private mine = false; private stands: { sp: number } | null = null;
  private wear(floor: number) {
    const S = this.skin!, buzz = this.shiver && this.buzz < 0.25 ? (Math.floor(this.buzz * 120) & 1 ? 1 : -1) * 0.012 : 0; if (S.flash > 0) S.flash = Math.max(0, S.flash - this.live * 9); if (this.fresh) S.reset(); const wd = this.def.wind; this.wind.set(0.5 + this.gx + (wd?.[0] ?? 0), 0, 0.25 + this.gz + (wd?.[2] ?? 0)); if (this.def.skin === 'hero') { this.wind.x += GALE.x; this.wind.z += GALE.z; }
    S.heel = this.aloft.on ? this.aloft.q : null;
    { const P = this.stands, k = 1 - Math.exp(-this.dt * 6), slow = P ? 1 - clamp((P.sp - 1.5) / 2) : 0, on = P && this.fight <= 0 && !this.trip?.kneel; S.over += ((on && this.brink ? ease(this.brink.k * 1.4 - 0.4) * slow : 0) - S.over) * k; S.back += ((on ? this.verge * slow : 0) - S.back) * k;
      if (this.mine) { const l = on && this.brink && this.brink.k > 0.25 ? this.brink.to : null; if (l) { this.toLocal(l.x, l.y, l.z, this.tmp, 0); S.look2 = [this.tmp[0], this.tmp[1], this.tmp[2]]; } else S.look2 = null; } }
    if (this.wet > 0 && this.trip?.st === 'ground' && this.trip.kit === 'a' && S.flick()) this.wet = 0; S.show(this.k, this.o2, this.w, this.cue ?? this.idle, this.dt, this.live, this.wind, floor > -1e5 ? floor : -1e9, buzz, this.far, this.arm.w ? this.arm : this.bear, this.gait, this.trip); this.skip ^= 1;
  }
  private idle: Cue | null = null; private dt = 0; private named = 0; private over1 = 0;
  /** If the clip on show is about to end, the feet go on from where it had them. */
  private hand() { const S = this.skin, c = this.cue ?? this.idle; if (S?.legs && !(c && S.has(c.id)) && !this.trip && !(this.gait && !this.gait.stand)) { S.feet(this.o2); this.loose = true; } }
  // --- frame plumbing ---
  private toLocal(x: number, y: number, z: number, o: Pose, i: number) { const w = this.w, dx = (x - w.x) / w.s, dz = (z - w.z) / w.s; o[i] = dx * w.cos - dz * w.sin; o[i + 1] = (y - w.y) / w.s; o[i + 2] = dx * w.sin + dz * w.cos; }
  /** Absorb teleports and snaps in the simulation so the visible body stays continuous. */
  private begin(dt: number, st: string) {
    const r = this.root, p = r.position, yaw = r.rotation.y, L = this.last; let dx = p.x - L.x, dy = p.y - L.y, dz = p.z - L.z; let jump = Math.hypot(dx, dy, dz);
    // Carried on a giant he is put from hold to hold at once: he is seen to throw himself across.
    // Where he is drawn is his seat and what is added to it: only what the two do together is a leap, and the rest is the same place told anew.
    const S = SADDLE.aside, sn = Math.sin(yaw), cs = Math.cos(yaw), sx = this.aboard ? S.x * cs + S.z * sn : 0, su = this.aboard ? S.y ?? 0 : 0, sz = this.aboard ? S.z * cs - S.x * sn : 0, ax = sx - this.ax, ay = su - this.ay, az = sz - this.az; this.ax = sx; this.ay = su; this.az = sz;
    if (this.aboard && !this.fresh && Math.max(jump, Math.hypot(ax, ay, az)) > 0.7 && jump < 60) {
      /* A hand that flings him over the ice goes a metre in a tick: that is no leap of his. */ const x = dx + ax - this.rx, y = dy + ay - this.ry, z = dz + az - this.rz, far = Math.hypot(x, y, z); const k = far > 0.7 && far < 9 && !this.leapt1 ? 0.92 : 0; this.ox -= x * k; this.oy -= y * k; this.oz -= z * k; jump = far < 9 ? 0 : far;
      const lx = ax * cs - az * sn, lz = ax * sn + az * cs; for (const q of [this.inert.out, this.inert['prev']]) for (const i of [0, 12, 15, 18, 21]) { q[i] += lx; q[i + 1] += ay; q[i + 2] += lz; }
    }
    if (dt > 0) { const x = dx + ax, y = dy + ay, z = dz + az, fast = Math.hypot(x - this.rx, y - this.ry, z - this.rz) >= 0.7, own = this.aboard && (!fast || this.leapt1); /* Twice running is no leap, but how fast he is carried. */ this.leapt1 = fast && !own; if (own || !this.aboard) { this.rx = this.aboard ? x : 0; this.ry = this.aboard ? y : 0; this.rz = this.aboard ? z : 0; } }
    // Out of a long finisher he is put down where it took him, turned as it left him. His body is there already: it keeps its place in the world, and goes on from it.
    if (!this.fresh && L.st === 'finish' && st !== L.st && this.skin && this.cue && this.cue.id in EXECUTION_CUTS) { this.skin.keep(); L.x = p.x; L.y = p.y; L.z = p.z; L.yaw = yaw; dx = dy = dz = jump = 0; this.yo = this.ox = this.oy = this.oz = 0; }
    if (this.fresh || jump > (L.st === 'finish' && st !== L.st ? 0.35 : 3) * Math.max(1, this.w.s)) { this.fresh = true; this.yo = this.ox = this.oy = this.oz = this.vx = this.vz = this.lx = this.lz = this.ux = this.uz = this.sq = this.sv = this.tr = 0; dx = dy = dz = 0; this.inert.first = true; for (const c of this.cloth) c.reset(); }
    else {
      const d = angDiff(yaw, L.yaw), m = 18 * dt + 0.02; if (this.aboard && Math.abs(d) > 1.2) this.about(d); else if (Math.abs(d) > m) this.yo -= d - Math.sign(d) * m;
      if (dt > 0) this.tr += (clamp(d / dt, -9, 9) - this.tr) * clamp(dt * 9);
      if (st === 'climb') { const h = Math.hypot(dx, dz), q = 7 * dt + 0.04; if (h > q) { this.ox -= dx * (1 - q / h); this.oz -= dz * (1 - q / h); } }
      if ((st === 'ground' || st === 'attack' || st === 'foe') && Math.abs(dy) < 0.7) this.oy -= dy - this.ride;
    }
    const e = Math.exp(-dt * 13); this.yo *= Math.exp(-dt * 16); this.ox *= e; this.oy *= e; this.oz *= e; this.heave(dx, dz, dt, st); const w = this.w, a = yaw + this.yo; const X = this.ox + this.hx + this.mx * this.late, Y = this.oy + this.hy - this.sink, Z = this.oz + this.hz + this.mz * this.late; w.x = p.x + X; w.y = p.y + Y; w.z = p.z + Z; w.sin = Math.sin(a); w.cos = Math.cos(a);
    const s = this.rs, sy = Math.sin(yaw), cy = Math.cos(yaw); this.inner.rotation.y = this.yo; this.inner.position.set((X * cy - Z * sy) / s, Y / s, (X * sy + Z * cy) / s);
    L.x = p.x; L.y = p.y; L.z = p.z; L.yaw = yaw; this.time += dt; return { dx, dy, dz };
  }
  /** How much of that lag is let show: none from just before the steel is in a man until it is through him, or it would only graze him. */ private late = 1; private mx = 0; private mz = 0; private mvx = 0; private mvz = 0; private owx = 0; private owz = 0;
  /** The game throws him at a man at eighteen metres a second from one tick to the next. No body does that: he gives up the speed he had in a few hundredths, a hand's breadth behind where the game has him, and is there again before the steel is. Stopped, he goes on by a little less. */
  private heave(dx: number, dz: number, dt: number, st: string) {
    if (this.fresh || this.def.skin !== 'hero') { this.mx = this.mz = this.mvx = this.mvz = this.owx = this.owz = 0; return; } if (dt <= 0) return; const vx = dx / dt, vz = dz / dt, gx = vx - this.owx, gz = vz - this.owz, g = Math.hypot(gx, gz); this.owx = vx; this.owz = vz;
    if (st === 'attack' && g > 2.5 && g < 40) { const q = gx * vx + gz * vz > 0 ? 1 : 0.4; this.mvx -= gx * q; this.mvz -= gz * q; }
    const W = HEAVE, e = Math.exp(-W * dt), ax = this.mvx + W * this.mx, az = this.mvz + W * this.mz; this.mx = (this.mx + ax * dt) * e; this.mz = (this.mz + az * dt) * e; this.mvx = (this.mvx - W * ax * dt) * e; this.mvz = (this.mvz - W * az * dt) * e; const m = Math.hypot(this.mx, this.mz); if (m > 0.36) { this.mx *= 0.36 / m; this.mz *= 0.36 / m; }
    const c = this.cue; let k = 1; if (st === 'attack' && c) for (const h of c.hits) { const u = c.t + dt - h; k = Math.min(k, u < 0 ? clamp((-u - 0.02) / 0.09) : clamp((u - 0.1) / 0.1)); } this.late = clamp(k, this.late - dt * 25, this.late + dt * 8);
  }
  private ride = 0; private hx = 0; private hy = 0; private hz = 0; private wait: Wait | null = null; private trot = false; private pace = 0;
  /** A foe in the hand hangs by the throat, or by the belt if it is too tall for that, at the end of the hero's arm, wherever between them the sim keeps it. */
  private hang(on: boolean, dt: number) {
    if (!on) { if (this.hx || this.hy || this.hz) { this.ox += this.hx; this.oy += this.hy; this.oz += this.hz; this.hx = this.hy = this.hz = 0; } return; }
    const w = this.w, b = this.k.bones, r = this.root.position, G = DUEL.grip; let x = r.x - HERO.x, z = r.z - HERO.z; const l = Math.hypot(x, z) || 1; x /= l; z /= l; const gx = HERO.x + x * GRIP[0], gy = HERO.y + GRIP[1], gz = HERO.z + z * GRIP[0], lo = b[B.pelvis].position, hi = S.copy(b[B.head].position).lerp(b[B.chest].position, 0.3), u = clamp(((gy - 0.27) / w.s - lo.y) / Math.max(0.05, hi.y - lo.y)), px = mix(lo.x, hi.x, u) * w.s, py = mix(lo.y, hi.y, u) * w.s, pz = mix(lo.z, hi.z, u) * w.s, thick = mix(0.17, 0.08, u) * w.s;
    const e = 1 - Math.exp(-dt * 16), ox = w.x - this.hx, oy = w.y - this.hy, oz = w.z - this.hz; this.hx += (gx + x * thick - (px * w.cos + pz * w.sin) - ox - this.hx) * e; this.hy += (gy - py - oy - this.hy) * e; this.hz += (gz + z * thick - (-px * w.sin + pz * w.cos) - oz - this.hz) * e;
    G.x = w.x + px * w.cos + pz * w.sin - x * thick; G.y = w.y + py; G.z = w.z - px * w.sin + pz * w.cos - z * thick; G.news = 3;
  }
  private hp = 0;
  /** His back against the hero's chest, on his own feet. */
  private clasp(dt: number) {
    const w = this.w, b = this.k.bones, r = this.root.position, G = DUEL.grip, l = Math.hypot(r.x - HERO.x, r.z - HERO.z) || 1, x = (r.x - HERO.x) / l, z = (r.z - HERO.z) / l, e = 1 - Math.exp(-dt * 22), n = b[B.chest].position, d = b[B.head].position;
    DUEL.hug = true; this.hx += (HERO.x + x * 0.44 - (w.x - this.hx) - this.hx) * e; this.hy += (HERO.y - (w.y - this.hy) - this.hy) * e; this.hz += (HERO.z + z * 0.44 - (w.z - this.hz) - this.hz) * e;
    // Under the jaw, and on past it to the far side of the neck.
    const px = mix(n.x, d.x, 0.5) * w.s + 0.1, py = mix(n.y, d.y, 0.42) * w.s, pz = mix(n.z, d.z, 0.5) * w.s - 0.13; G.x = w.x + px * w.cos + pz * w.sin; G.y = w.y + py; G.z = w.z - px * w.sin + pz * w.cos; G.news = 3;
  }
  /** He fights the arm, in fits, and is dragged. What strikes him drives him back on to the man who holds him. */
  private struggle(o: Pose, e: Enemy) {
    if (this.hp > e.hp + 0.01) { this.skin!.hurt(HERO.x - e.p.x, HERO.z - e.p.z, 'thrust', 1.1, this.w); this.skin!.flash = 1; } const t = this.time, fit = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.3) * 0.7 + Math.sin(t * 3.7 + 1) * 0.5), a = Math.sin(t * 11), c = Math.sin(t * 8.3 + 1), s = Math.sin(t * 6.1);
    o[4] += 0.16 * s * fit; o[5] += 0.08 * c * fit; o[6] += 0.1 * c * fit; o[7] += 0.24 * s * fit; o[8] += 0.13 * a * fit; o[9] += 0.12 * a * fit; o[10] += 0.4 * c * fit; o[1] += 0.02 * a * fit; for (const i of [12, 15]) { o[i] += 0.03 * a * fit; o[i + 1] += 0.035 * c * fit; }
    const k = Math.max(0, Math.sin(t * 3.1)) * fit; if (Math.hypot(this.vx, this.vz) < 0.5) { const f = P.foot[Math.sin(t * 1.55) > 0 ? 0 : 1]; o[f + 1] += 0.22 * k; o[f + 2] -= 0.24 * k; }
  }
  /** Holds taken on something that moves go with it. */
  private follow(s: { id: string; c: { x: number; y: number; z: number } } | null | undefined) {
    const c = this.carry; this.ride = 0; if (!s) { c.id = ''; return; }
    if (c.id === s.id) { const x = s.c.x - c.x, y = s.c.y - c.y, z = s.c.z - c.z; if ((x || y || z) && Math.hypot(x, y, z) < 1.5) { this.ride = y; for (const f of this.feet.f) { f.x += x; f.y += y; f.z += z; f.fx += x; f.fy += y; f.fz += z; } for (const l of this.limb) { l.x += x; l.y += y; l.z += z; l.fx += x; l.fy += y; l.fz += z; } this.cx += x; this.cy += y; this.cz += z; this.skin?.borne(x, y, z); if (Math.hypot(x, z) > 1e-4) this.sails = 0.6; } }
    c.id = s.id; c.x = s.c.x; c.y = s.c.y; c.z = s.c.z;
  }
  private vel(x: number, z: number, dt: number) {
    const a = clamp(dt * 16), ox = this.vx, oz = this.vz; this.vx += (x - this.vx) * a; this.vz += (z - this.vz) * a; if (dt <= 0) return;
    const ax = (this.vx - ox) / dt, az = (this.vz - oz) / dt, w = this.w, lx = (ax * w.cos - az * w.sin) / w.s, lz = (ax * w.sin + az * w.cos) / w.s;
    // Weight carries on when the feet stop, then comes back past the middle.
    this.ux += (clamp(lx, -70, 70) * 2.6 - this.lx * 100 - this.ux * 11) * dt; this.uz += (clamp(lz, -70, 70) * 2.6 - this.lz * 100 - this.uz * 11) * dt; this.lx = clamp(this.lx + this.ux * dt, -1.3, 1.3); this.lz = clamp(this.lz + this.uz * dt, -1.3, 1.3);
  }
  private slung: [Matrix4, Matrix4] | null = null;
  /** What it carries is made on the bones worked out here. While a recorded clip moves the body, or it lies limp, those stand still: the quiver then goes with its back and the bow with its hand, as it last lay there. */
  private load(S: Skin, limp = false) {
    const b = this.k.bones, back = S.bone('Chest'), hand = S.bone('RightHand'); if (!back || !hand) return; this.root.updateWorldMatrix(true, false); back.updateWorldMatrix(true, false); hand.updateWorldMatrix(true, false); this.inner.updateMatrix(); const I = LM[0].multiplyMatrices(this.root.matrixWorld, this.inner.matrix).invert(), at = [back, hand], mine = [b[B.chest], b[B.prop]];
    if (!limp && /^(walk|stand|go)?$/.test(S.playing)) { this.slung ??= [new Matrix4().makeTranslation(0, 0.05, -0.1), new Matrix4()]; mine[1].updateMatrix(); this.slung[1].multiplyMatrices(I, hand.matrixWorld).invert().multiply(mine[1].matrix); return; } if (!this.slung) return;
    mine[1].updateMatrix(); const was = LM[1].copy(mine[1].matrix).invert(); for (const i of [0, 1]) { LM[2].multiplyMatrices(I, at[i].matrixWorld).multiply(this.slung[i]); if (i) was.premultiply(LM[2]); LM[2].decompose(mine[i].position, mine[i].quaternion, LS); mine[i].scale.setScalar(1); }
    for (let i = B.extra; i < b.length; i++) { b[i].updateMatrix(); LM[2].multiplyMatrices(was, b[i].matrix).decompose(b[i].position, b[i].quaternion, LS); }
  }
  private finish(dt: number, floor = this.w.y, grounded = true) {
    const o = this.o; if (this.sq || this.sv) { const n = Math.min(4, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) { this.sv += (-this.sq * 190 - this.sv * 17) * dt / n; this.sq += this.sv * dt / n; } this.sq = clamp(this.sq, -0.42, 0.12); }
    this.dt = dt; const r = this.inert.apply(o, this.live), q = this.o2; q.set(r); q[1] += this.sq; if (this.sq < 0) { q[3] += this.sq * 0.5; q[6] += this.sq * 0.7; q[9] -= this.sq * 0.8; } if (this.k.b.sheath) q[P.drawn] = this.drawn; this.rock(q, dt); if (this.shiver && this.buzz < 0.25) { const a = Math.floor(this.buzz * 120) & 1 ? 1 : -1; q[0] += a * 0.012; q[8] += a * 0.02; q[11] -= a * 0.03; } if (floor > -1e5 && !this.deep) this.rest(q); if (grounded) settle(this.k, q);
    const lift = this.def.lift ?? 0; if (lift) { q[1] += lift / this.k.legK; for (const i of [13, 16]) q[i] += lift; for (const i of [19, 22]) q[i] += lift; }
    this.k.solve(q, this.def.extra && (k => this.def.extra!(k, this.time, this)));
    if (this.skin) { this.wear(floor); if (this.def.gear) this.load(this.skin); this.fresh = false; return; }
    this.skip ^= 1; if (this.cloth.length && !(this.far && this.skip)) { if (this.far) dt *= 2; this.caps.update(this.k, this.w); const wd = this.def.wind; this.wind.copy(NOWIND); if (wd) this.wind.set(wd[0] * this.w.cos + wd[2] * this.w.sin, wd[1], -wd[0] * this.w.sin + wd[2] * this.w.cos); this.wind.x += this.gx; this.wind.z += this.gz; if (this.furl > 0) { this.furl -= dt; for (const c of this.cloth) c.unfurl(this.w, Math.min(0.5, dt * 11)); } for (const c of this.cloth) c.step(this.k, this.w, this.caps, dt, this.wind, floor, this.time); }
    this.fresh = false;
  }
  private far = false; private gx = 0; private gz = 0;
  /** Blows shake the trunk on a loose spring: pitch, roll and yaw, each with its speed. The head is thrown the other way first. */
  private shake = new Float32Array(6); private held = 0; private fell = ''; private gaze = 0; private still = 0; private skip = 0; private seen = true;
  /** `x`, `z`: which way the blow drives the body, in the world. */
  private jolt(x: number, z: number, amt: number) { const w = this.w, l = Math.hypot(x, z) || 1, q = this.shake; q[3] += (x * w.sin + z * w.cos) / l * amt; q[4] -= (x * w.cos - z * w.sin) / l * amt; q[5] += (this.flip ? 0.6 : -0.6) * amt; }
  private rock(q: Pose, dt: number) {
    const s = this.shake, n = Math.min(4, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { s[j + 3] += (-s[j] * 210 - s[j + 3] * 13) * dt / n; s[j] += s[j + 3] * dt / n; }
    if (Math.abs(s[0]) + Math.abs(s[1]) + Math.abs(s[2]) < 1e-4) return; const [a, b, c] = s; q[3] += a * 0.35; q[6] += a * 0.8; q[9] -= a * 1.1; q[5] += b * 0.3; q[8] += b * 0.8; q[11] -= b * 1.1; q[7] += c * 0.8; q[10] -= c * 1.2;
  }
  /** What is in the hand lies along the ground rather than passing into it. */
  private rest(q: Pose) {
    const t = this.def.tip; if (!t || q[P.drawn] < 0.5) return; const b = P.blade, l = Math.hypot(q[b], q[b + 1], q[b + 2]) || 1, y = q[b + 1] / l, low = clamp((t[1] + 0.02 - q[16]) / t[0], -1, 0.6); if (y >= low) return;
    const h = Math.hypot(q[b], q[b + 2]) || 1e-3, k = Math.sqrt(1 - low * low) / h; q[b] *= k; q[b + 2] *= k; q[b + 1] = low;
  }
  /** Turn the head, and a little of the chest, towards a point. `o` is still in rest space. */
  private watch(o: Pose, x: number, z: number, dt: number, amt: number, max = 1.15) {
    let a = 0; if (amt > 0) { const w = this.w; a = angDiff(Math.atan2(-(x - w.x), -(z - w.z)), Math.atan2(w.sin, w.cos)); a = Math.abs(a) > 2.3 ? 0 : clamp(a, -max, max) * amt; }
    this.gaze += (a - this.gaze) * clamp(dt * 9); o[7] += this.gaze * 0.22; o[10] += this.gaze * 0.7;
  }
  /** Show a motion at the moment its cue asks for. Returns whether the feet are on the ground and planted. */
  private play(m: Motion, c: Cue, dt: number, rest: Stance, walk = false): boolean {
    const o = this.o, t = bend(c, m); m.sample(t, o, this.k); this.deep = m.deep; if (m.free(t)) { this.loose = true; return false; }
    this.plant(); this.feet.step(o, this.w, this.vx, this.vz, dt, m.stance(t, rest), walk); return true;
  }
  private plant() { if (this.loose) { this.loose = false; this.feet.grab(this.o2, this.w, this.w.y); } }
  // --- shared movement ---
  /** Walk to sprint: hips, spine and arms driven by the stride the feet are really taking. */
  private stride(o: Pose, dt: number, st: Stance, armed: number, hunch = 0) {
    const g = this.feet.step(o, this.w, this.vx, this.vz, dt, st); if (!g.go) return g;
    const { run, sp, phase } = g, a = Math.PI * 2 * phase, c = Math.cos(a + 0.15), k = ease(sp / 1.2), spr = ease((sp - 4.2) / 3), w = this.w, fw = -(this.vx * w.sin + this.vz * w.cos) / (sp * w.s || 1);
    o[1] = mix(0.93, mix(0.885, 0.87, spr), run) - Math.cos(2 * (a - Math.PI * g.duty)) * mix(0.022, 0.046, run) * k; o[0] = -Math.sin(a + 0.6) * mix(0.036, 0.016, run) * k; o[2] = -0.03 * run;
    const tw = c * mix(0.14, 0.24, run) * k * fw; o[4] = -tw; o[7] = tw * mix(1.7, 2.35, run); o[10] = -tw * mix(0.7, 1.35, run); /* The hip drops on the side of the swinging leg, and the shoulders answer it. */ o[5] = Math.sin(a + 0.5) * mix(0.085, 0.07, run) * k; o[8] = -o[5] * 1.6; o[11] = o[5] * 0.6;
    const lean = mix(0.03, mix(0.13, 0.3, spr), run) * fw; o[3] = -lean * 0.55; o[6] = -lean * 0.9 - hunch; o[9] = lean * 1.1 + hunch * 0.85 + Math.cos(2 * a) * 0.02 * run;
    for (let i = 0; i < 2; i++) {
      const s = side(i), q = (i ? 1 : -1) * c * fw, f = q * 0.5 + 0.5, h = P.hand[i], fl = [mix(0.24, mix(0.17, 0.12, spr), run), mix(0.99, mix(1.26, 1.4, spr), run), mix(-0.2, mix(-0.3, -0.36, spr), run)], bk = [mix(0.27, 0.33, run), mix(0.95, mix(1.06, 1.1, spr), run), mix(0.14, mix(0.17, 0.27, spr), run)];
      const m = armed * i * ease((sp - 1.8) / 1.8), x = mix(mix(bk[0], fl[0], f), 0.36, m * 0.8), y = mix(mix(bk[1], fl[1], f), 0.98, m * 0.8), z = mix(mix(bk[2], fl[2], f), 0.08, m * 0.75); o[h] = mix(o[h], s * x, k); o[h + 1] = mix(o[h + 1], y, k); o[h + 2] = mix(o[h + 2], z, k); o[P.swiv[i]] = mix(0.05, 0.12, run); o[P.curl[i]] = Math.max(o[P.curl[i]] * (1 - k), mix(0.35, 0.72, run)); o[P.splay[i]] = 0.06;
    }
    const ar = k * ease((sp - 1.8) / 1.8); if (armed) { o[30] = mix(o[30], 0.25, ar); o[31] = mix(o[31], -0.28, ar); o[32] = mix(o[32], 0.93, ar); } return g;
  }
  /** Weight shifts that belong on top of any grounded motion. */
  private weight(o: Pose) { const sp = Math.min(1, Math.hypot(this.vx, this.vz) / this.w.s / 7), roll = clamp(-this.lx * 0.36 + this.tr * sp * 0.105, -0.46, 0.46); o[5] += roll * 0.7; o[8] += roll * 0.5; o[11] -= roll * 0.75; o[0] -= roll * 0.12; const f = clamp(this.lz * 0.42, -0.4, 0.42); o[3] += f * 0.7; o[6] += f * 0.5; o[9] -= f * 0.7; o[10] += clamp(this.tr * 0.05, -0.35, 0.35); }
  private breathe(o: Pose, amt = 1) { const b = Math.sin(this.time * 1.7), c = Math.sin(this.time * 0.53); o[1] += b * 0.004 * amt - 0.004; o[6] += b * 0.026 * amt; o[13] += b * 0.006 * amt; o[16] += b * 0.006 * amt; o[0] += c * 0.012 * amt; o[5] += c * 0.012 * amt; o[10] += Math.sin(this.time * 0.37 + 1) * 0.08 * amt; }

  // --- Dante --------------------------------------------------------------------
  player(p: Player, dt: number) {
    const L = this.last, o = this.o, w = this.w, was = L.st, st = p.state, fresh = this.fresh, H = HERO, at = this.root.position;
    SADDLE.before?.(at, this.root.rotation.y, dt); H.on = true; H.x = at.x; H.y = at.y; H.z = at.z; H.thrust = p.move?.kind === 'takedown' ? Math.max(0, p.move.dur * 0.82 - p.t) : 0; const foe = H.next; H.next = H.foe; H.foe = foe; H.next.d = Infinity; if (DUEL.grip.news > 0) DUEL.grip.news--; this.follow(p.climb?.s ?? p.on); this.sink += ((p.sink || 0) * 1.4 - this.sink) * clamp(dt * 8); this.aboard = !!SADDLE.now && (st === 'move' && (p.move?.dur ?? 0) > 1e8 || st === 'air' && SADDLE.now.id === 'flung' || SADDLE.free && (st === 'ground' || st === 'guard' || st === 'parry' || st === 'attack')); this.begin(dt, st); DUEL.bout = p.fin ? { id: p.fin.id, foe: p.fin.foe, t: p.t, also: p.fin.also } : null; const now = this.fresh, had = this.cue; let cue = this.hero.read(p, dt, DUEL.clash); if (cue && st === 'ground' && cue.id !== 'hero/hurl' && Math.hypot(p.vel.x, p.vel.z) > 1.5) cue = null; cue ??= this.wipes(p, st, dt); this.cue = cue; this.clock(dt, p.still > 0); this.cold = p.cold || 0; const blades = st === 'ground' && !!p.skate; this.idle = cue || blades ? null : this.roam('hero', st, dt, p.t, !!p.lock); if (cue || blades) this.gait = null; this.trip = cue ? null : this.onward(p, st); if (this.trip) this.idle = null; this.hand(); this.deep = this.shiver = false; const enter = now || was !== st || p.t < L.t - 1e-4 || (p.move?.kind ?? '') !== L.kind;
    this.fight = Math.max(0, this.fight - dt * (p.state === 'ground' && Math.hypot(p.vel.x, p.vel.z) > 6 ? 3 : 1)); this.over = Math.max(0, this.over - dt); if (p.hand?.element === 'foe' || st === 'attack' || st === 'parry' || st === 'guard' || st === 'finish' || cue) this.fight = 3.5; /* With his eye on a foe he has the sword out before he needs it. */ else if ((p.lock || st === 'ground' && HERO.foe.d < 12) && !p.hand) this.fight = Math.max(this.fight, 0.5); /* and so has he when they have seen him and are near: he walks in with it bare, low at his side */ if (st === 'climb' || st === 'dive' || st === 'dead' || st === 'move' && p.move?.kind !== 'takedown') this.fight = 0;
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), lvx = p.vel.x * c - p.vel.z * s, lvz = p.vel.x * s + p.vel.z * c, hsp = Math.hypot(lvx, lvz), moving = st === 'move' || st === 'dive' || st === 'climb'; this.mine = true; this.stands = st === 'ground' && !p.skate ? { sp: hsp } : null; this.vel(moving ? 0 : p.vel.x, moving ? 0 : p.vel.z, dt);
    if (enter) {
      const wasAir = was === 'air' || was === 'dive' || was === 'move' || was === 'climb' || was === 'dodge', g = st === 'ground' || st === 'attack' || st === 'parry' || st === 'guard' || st === 'finish' || st === 'hurt' || st === 'dodge';
      if (now) this.feet.place(w, EVEN); else if (g && wasAir) this.feet.grab(this.o2, w, w.y);
      if (st === 'ground' && was === 'air') this.sv -= clamp((-L.vy - 2) * 0.42, 0, 9); if (st === 'ground' && was === 'dive') this.sv -= 7; 
      if (st === 'ground' && was === 'move' && L.kind === 'takedown') { this.over = 0.42; this.overKind = 'down'; this.fight = 2; } else if (st !== 'ground') this.over = 0;
      if (st === 'dodge') { const h = hsp || 1; this.dir = hsp > 0.2 ? { x: lvx / h, z: lvz / h } : { x: 0, z: 1 }; } if (st === 'climb' || st === 'move') this.hold(now);
      this.inert.cut(st === 'dodge' ? 0.045 : st === 'climb' ? 0.06 : 0.075);
    }
    const thrown = st === 'air' && p.air.dash > 0; if (thrown && !this.thrown && !now) this.inert.cut(0.04); this.thrown = thrown; this.lunge = thrown ? Math.min(1, this.lunge + dt * 22) : Math.max(0, this.lunge - dt * (st === 'air' ? 4 : 12));
    if (cue?.fresh && !now && st === 'hurt' && this.skin && p.pain) { const [x, z] = FROM[p.pain.side], w = this.w; this.skin.hurt(x * w.cos + z * w.sin, -x * w.sin + z * w.cos, p.pain.way, 0.85 * ampOf(p.pain.react, false), w); }
    if (cue?.fresh && !now) this.inert.cut(HALF(cue.id)); else if (!cue && had) this.inert.cut(st === 'dodge' ? 0.045 : 0.1); if (!cue && st !== 'air' && st !== 'move') this.plant();
    this.drawn += ((this.fight > 0 || p.move?.kind === 'takedown' ? 1 : 0) - this.drawn) * clamp(dt * (this.fight > 0 || p.move ? 30 : 9)); if (fresh) this.drawn = this.fight > 0 ? 1 : 0;
    const seat = this.aboard && SADDLE.now ? this.mount(SADDLE.now, dt) : null; if (seat) { this.fight = 3.5; this.drawn = 1; if (SADDLE.free) { this.cue = cue = null; this.idle = null; this.gait = null; } } if (SADDLE.bare) this.drawn = 0; if (this.skin) this.skin.blade.visible = !SADDLE.bare && !SADDLE.horn;
    const hung = p.state === 'air' ? p.air.swing : null, slid = p.state === 'air' ? p.air.slide : null, ice = p.state === 'ground' && !cue ? p.skate : null; if (hung && this.skin) { const x = hung.p.x - at.x, z = hung.p.z - at.z; this.aloft.hang(this.k, o, { x: x * c - z * s, y: hung.p.y - at.y - 1, z: x * s + z * c }, { x: lvx, y: p.vel.y, z: lvz }, hung.pull, dt); this.fight = 0; } else if (slid && this.skin) this.aloft.slide(this.k, o, slid, dt); else if (ice && this.skin) { this.aloft.skate(this.k, o, ice, dt); if (ice.brake > 0.05) this.fight = Math.max(this.fight, 0.6); /* it is the sword that stops him */ } else if (this.leaping(p) && this.skin && !cue) this.trust(o, p, dt); else if (this.carried(p)) { if (cue) this.borne(this.mid, p, lvx, lvz, dt); } else this.aloft.rest(dt);
    let floor = w.y, grounded = true; const u = p.move ? clamp(p.t / p.move.dur) : 0;
    const m = cue && (HERO_CUTS[cue.id] ?? FINISH_CUTS[cue.id] ?? QUICK_CUTS[cue.id] ?? GRAPPLE_CUTS[cue.id] ?? PRAY_CUTS[cue.id]);
    if (seat) { this.saddle(o, seat, SADDLE.now!, dt); grounded = !!seat.foot; floor = seat.foot ? w.y : -1e6; }
    else if (cue && m) {
      const wait = cue.id === 'hero/guard'; if (cue.id === 'hero/hang' || cue.id.startsWith('hero/borne')) floor = -1e6; grounded = this.play(m, cue, dt, READY, wait); if (wait) this.breathe(o, 0.8); if (st === 'hurt' && cue.dur > 1 && cue.t > 0.8) this.furl = 0.2;
      // Weight held at the top of a heavy: he sinks into it and it trembles.
      if (cue.gather) { const q = cue.gather; o[1] -= 0.05 * ease(q); o[7] -= 0.12 * ease(q); o[16] += Math.sin(this.time * 41) * 0.006 * q; o[30] += Math.sin(this.time * 37) * 0.02 * q; }
    } else if ((this.leaping(p) || hung || slid || ice) && this.skin) { grounded = false; floor = -1e6; } else switch (st) {
      case 'air': if (this.skin && this.carried(p)) this.borne(o, p, lvx, lvz, dt); else this.air(o, p, hsp); grounded = false; floor = -1e6; break;
      case 'climb': if (p.climb) this.climb(o, p, dt); else write(o, REST); grounded = false; floor = -1e6; break;
      case 'fly': if (this.skin) { this.borne(o, p, lvx, lvz, dt); grounded = false; floor = -1e6; break; } // falls through
      case 'dive': this.dive(o, p); grounded = false; floor = -1e6; break;
      case 'move': grounded = false; floor = -1e6; if (!p.move) write(o, REST); else if (p.move!.kind === 'takedown') { DOWN.at(u, o); attach(this.k, o); } else if (p.move!.kind === 'mantle' || p.move!.kind === 'wallrun') this.mantle(o, p, u); else this.vault(o, p, u); break;
      case 'dodge': if (this.dir.z < -0.45) { this.roll(o, clamp(p.t / T.dodgeDur)); if (p.t > T.dodgeDur * 0.72) this.furl = 0.24; grounded = false; } else this.evade(o, clamp(p.t / T.dodgeDur), dt); break;
      case 'dead': DEATH.at(Math.min(p.t, 1.25), o); attach(this.k, o); grounded = false; break;
      default: {
        const f = this.fight > 0 ? 1 : 0; if (this.over > 0 && this.overKind === 'down' && hsp < 2) write(o, SUNK); else write(o, f ? GUARD : REST);
        const g = this.stride(o, dt, f ? READY : EVEN, f); const going = g.go ? g.sp : 0; if (!g.go && this.pace > 1.2) this.sv -= Math.min(1.5, this.pace * 0.22); else if (g.go && !this.pace) this.sv -= 0.7; this.pace = going; const low = this.over1; if (low > 0.001) { o[15] = mix(o[15], 0.32, low); o[16] = mix(o[16], 0.94, low); o[17] = mix(o[17], -0.12, low); o[30] = mix(o[30], 0.12, low); o[31] = mix(o[31], -0.8, low); o[32] = mix(o[32], -0.55, low); o[P.two] *= 1 - low; } this.weight(o); this.breathe(o, g.go ? 0.3 : 1); const foe = HERO.foe; this.watch(o, foe.x, foe.z, dt, foe.d < 11 ? 1 - 0.4 * clamp(hsp / 7) : 0);
        // Left alone he rests a hand on the hilt, settles on one hip and looks about.
        this.still = g.go || f || p.cold > 0.05 || this.sink > 0.1 ? 0 : this.still + dt; const i = ease((this.still - 0.55) / 0.9); if (i) { const t = this.still, hip = 1.35 * ease((t - 0.5) / 1.3) * (Math.sin(t * 0.31) > -0.4 ? 1 : 0.4), look = Math.sin(t * 0.43) * Math.max(0, Math.sin(t * 0.19 + 0.6)); o[12] = mix(o[12], -0.21, i); o[13] = mix(o[13], 1.06, i); o[14] = mix(o[14], -0.17, i); o[28] = 0.25 * i; o[0] += 0.03 * hip; o[1] -= 0.012 * hip; o[5] += 0.05 * hip; o[8] -= 0.07 * hip; o[7] += look * 0.16; o[10] += look * 0.55; o[9] += 0.06 * i; }
        // Cold: hunched, arms in, shaking.
        const cold = p.cold || 0; if (cold > 0.05) { const q = Math.sin(this.time * 47) * 0.012 * cold; o[6] -= 0.3 * cold + q; o[9] += 0.12 * cold; o[8] += q; if (!g.go) { o[12] = mix(o[12], 0.1, cold); o[13] = mix(o[13], 1.24, cold) + q; o[14] = mix(o[14], -0.25, cold); if (!f) { o[15] = mix(o[15], -0.08, cold); o[16] = mix(o[16], 1.17, cold) - q; o[17] = mix(o[17], -0.26, cold); } } }
        if (this.sink > 0.1) { const m = clamp(this.sink); o[12] = mix(o[12], -0.55, m); o[13] = mix(o[13], 1.52, m); o[15] = mix(o[15], 0.55, m); o[16] = mix(o[16], 1.56, m); o[6] += Math.sin(this.time * 3.1) * 0.1 * m; } attach(this.k, o);
      }
    }
    if (!seat) { this.beat = ''; this.booted = this.weighed = false; this.wrists.off(); if (this.k.calm) this.k.loosen(); } const cl = p.climb; this.gx = p.inWind ? 7 : 0; this.gz = 0; if (cl) { this.gx *= cl.nz; } if (seat) { this.gx = clamp(-this.sx * 0.9, -14, 14); this.gz = clamp(-this.sz * 0.9, -14, 14); }
    this.left(p, dt); this.finish(dt, floor, grounded); if (seat) { const F = SADDLE.fist, q = this.o2; F.x = q[15]; F.y = q[16]; F.z = q[17]; F.bx = q[30]; F.by = q[31]; F.bz = q[32]; } { const A = SADDLE.at, q = this.o2, W = this.w; if (seat) { A.x = q[0] * W.cos + q[2] * W.sin; A.y = q[1] - 1; A.z = q[2] * W.cos - q[0] * W.sin; } else { const k = Math.exp(-dt * 5); A.x *= k; A.y *= k; A.z *= k; } } L.st = st; L.t = p.t; L.vy = p.vel.y; L.kind = p.move?.kind ?? '';
  }
  // --- on the body of a giant ---
  /** A guardian has him and says what he is doing. */ private aboard = false; private beat = ''; private again = 0; private sx = 0; private sz = 0; private seatAt = new Vector3();
  /** The beat being played. A second one of the same name comes from the other side, where there is one. */
  private mount(c: Carry, dt: number): Act | null {
    const a = this.root.position, key = `${c.id}|${c.dur}`; if (this.beat === '') { this.again = 0; this.seatAt.copy(a); this.sx = this.sz = 0; }
    if (dt > 0) { const k = 1 - Math.exp(-dt * 7); this.sx += (clamp((a.x - this.seatAt.x) / dt, -20, 20) - this.sx) * k; this.sz += (clamp((a.z - this.seatAt.z) / dt, -20, 20) - this.sz) * k; } this.seatAt.copy(a);
    const waited = this.waited; this.waited = c.waits; if (key !== this.beat || c.waits && !waited && c.id !== 'held') { this.again = key === this.beat ? this.again + 1 : 0; this.beat = key; this.inert.cut(0.09); }
    // Each press before the last is a wrench of its own.
    if (c.waits && SADDLE.n > this.tugs) { this.tug = 0; this.inert.cut(0.05); } this.tugs = c.waits ? SADDLE.n : 0; const w = this.tug; this.tug += dt; if (w < 0.36 && this.tug >= 0.36) this.inert.cut(0.12);
    if (c.id.endsWith('-duck')) { const d = SADDLE.duck >= 0; if (d !== this.ducking) this.inert.cut(0.05); this.ducking = d; return RIDE_CUTS[d ? c.id + '2' : c.id] ?? null; } this.ducking = false;
    return RIDE_CUTS[c.id === 'strap-cut' ? SADDLE.step === 2 !== (c.waits && SADDLE.n % 2 === 1 && this.tug >= 0.36 || !c.waits) ? c.id + '2' : c.id : this.again % 2 ? c.id + '2' : c.id] ?? RIDE_CUTS[c.id] ?? null;
  }
  /** His seat has been turned about in one tick: he has not, and comes round in his own time. */
  private about(d: number) {
    const c = Math.cos(d), s = Math.sin(d); for (const q of [this.inert.out, this.inert['prev']]) { for (const i of [0, 12, 15, 18, 21, 30]) { const x = q[i], z = q[i + 2]; q[i] = x * c - z * s; q[i + 2] = x * s + z * c; } q[4] -= d; q[26] -= d; q[27] -= d; } this.skin?.turned(d); for (const w of this.weights) for (const p of [w.x, w.v, w.t]) { const x = p[0], z = p[2]; p[0] = x * c - z * s; p[2] = x * s + z * c; } this.booted = false; this.inert.cut(0.09);
  }
  private to = new Vector3(); private from = new Vector3(); private go = new Vector3();
  /** Hands to the places they hold, and the rest of him drawn after them. */
  private take(o: Pose) {
    const G = SADDLE.grab, w = this.w; if (G.l <= 0 && G.r <= 0) return; const go = this.go.set(0, 0, 0); let n = 0; this.k.torso(o);
    for (let pass = 0; pass < 2; pass++) { for (let i = 0; i < 2; i++) { const k = i ? G.r : G.l; if (k <= 0) continue; const dx = (i ? G.rx : G.lx) - w.x, dz = (i ? G.rz : G.lz) - w.z, t = this.to.set(dx * w.cos - dz * w.sin, (i ? G.ry : G.ly) - w.y, dx * w.sin + dz * w.cos); if (!pass) { this.k.toChest(i ? 0.19 : -0.19, 1.42, 0, this.from); t.sub(this.from); const l = t.length() || 1; go.addScaledVector(t, Math.min(G.reach, Math.max(0, l - 0.53)) / l * k); n++; } else { const h = P.hand[i]; o[h] = mix(o[h], t.x, k); o[h + 1] = mix(o[h + 1], t.y, k); o[h + 2] = mix(o[h + 2], t.z, k); } }
      if (!pass) { go.multiplyScalar(1 / n); for (const i of [0, 12, 15, 18, 21]) { o[i] += go.x; o[i + 1] += go.y; o[i + 2] += go.z; } } }
  }
  private wrists = new WristGuard(); private waited = false; private tug = 9; private tugs = 0; private ducking = false;
  private under = [0, 0, 0]; private trodden = false;
  /** A hand, a boot and a sword have weight: whatever is asked of them, they gather speed and lose it at a rate that an arm can give. */
  private weights = [12, 15, 18, 21, 30].map(i => ({ i, x: [0, 0, 0], v: [0, 0, 0], t: [0, 0, 0] })); private weighed = false;
  private heft(o: Pose, dt: number) {
    const A = SADDLE.aside, off = [A.x, A.y ?? 0, A.z]; if (dt <= 0) { if (this.weighed) for (const w of this.weights) for (let k = 0; k < 3; k++) o[w.i + k] = w.x[k] + (w.i < 30 ? off[k] : 0); return; }
    for (const w of this.weights) {
      const most = w.i === 30 ? 520 : 300; let l = 0; for (let k = 0; k < 3; k++) { const t = o[w.i + k] - (w.i < 30 ? off[k] : 0); if (!this.weighed) { w.x[k] = w.t[k] = t; w.v[k] = 0; } this.e3[k] = t - w.x[k]; this.u3[k] = clamp((t - w.t[k]) / dt, -12, 12); w.t[k] = t; l += this.e3[k] ** 2; }
      l = Math.sqrt(l); const go = l > 1e-5 ? Math.min(l / dt, Math.sqrt(most * l)) / l : 0; let n = 0; for (let k = 0; k < 3; k++) { /* what it is still behind by, once it has moved as its mark did */ const want = l < 0.03 ? this.e3[k] / dt : this.u3[k] * 0.5 + this.e3[k] * go; this.d3[k] = want - w.v[k]; n += this.d3[k] ** 2; }
      n = Math.sqrt(n); const f = n > most * dt ? most * dt / n : 1; for (let k = 0; k < 3; k++) { w.v[k] += this.d3[k] * f; w.x[k] += w.v[k] * dt; o[w.i + k] = w.x[k] + (w.i < 30 ? off[k] : 0); }
    } this.weighed = true;
  }
  private e3 = [0, 0, 0]; private u3 = [0, 0, 0]; private d3 = [0, 0, 0];
  /** A boot that has come to rest stays where it is, however the rest of him is wrenched about, till he has gone so far that it must step. */
  private boots = [0, 1].map(() => ({ x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, on: false, ex: 0, ey: 0, ez: 0 })); private booted = false;
  private stay(o: Pose, dt: number) {
    const A = SADDLE.aside, e = Math.exp(-dt * 13); if (dt <= 0 && this.booted) dt = 1e-4;
    for (let i = 0; i < 2; i++) {
      const b = this.boots[i], f = P.foot[i], x = o[f] - A.x, y = o[f + 1] - (A.y ?? 0), z = o[f + 2] - A.z; if (!this.booted) { b.lx = x; b.ly = y; b.lz = z; b.on = false; b.ex = b.ey = b.ez = 0; }
      const v = Math.hypot(x - b.lx, y - b.ly, z - b.lz) / Math.max(dt, 1e-4); b.lx = x; b.ly = y; b.lz = z;
      if (b.on && Math.hypot(x - b.x, y - b.y, z - b.z) > 0.2) { b.on = false; b.ex = b.x - x; b.ey = b.y - y; b.ez = b.z - z; } else if (!b.on && v < 1.1) { b.on = true; b.x = x + b.ex; b.y = y + b.ey; b.z = z + b.ez; }
      if (!b.on) { b.ex *= e; b.ey *= e; b.ez *= e; } o[f] = (b.on ? b.x : x + b.ex) + A.x; o[f + 1] = (b.on ? b.y : y + b.ey) + (A.y ?? 0); o[f + 2] = (b.on ? b.z : z + b.ez) + A.z;
    } this.booted = true;
  }
  /** Boots on what is truly under them: a foot that bears is on it, one that is lifted is as far above it as it was drawn, and the hips go down to where both can reach. */
  private leapt1 = false; private rx = 0; private ry = 0; private rz = 0; private ax = 0; private ay = 0; private az = 0; private tread(o: Pose, dt: number) {
    const G = SADDLE.ground, w = this.w, U = this.under; if (!G) { this.trodden = false; return; } const e = this.trodden ? 1 - Math.exp(-dt * 22) : 1, up = SADDLE.aside.y ?? 0; this.trodden = true; let low = 0;
    for (let i = 0; i < 2; i++) { const f = P.foot[i], x = w.x + o[f] * w.cos + o[f + 2] * w.sin, z = w.z - o[f] * w.sin + o[f + 2] * w.cos, y = clamp(G(x, z, w.y + up) - w.y - up, -0.9, 0.6), a = o[f + 1] - up, flat = Math.abs(o[P.fpitch[i]]) < 0.9; U[i] += (y - U[i]) * e; o[f + 1] = up + U[i] + (a < 0.32 ? 0.08 + (flat ? Math.max(0, a - 0.08) * 0.12 : Math.max(0, a - 0.08) * 0.4) : a - 0.12); if (a < 0.32) low = Math.min(low, U[i]); }
    U[2] += (low - U[2]) * e; for (const i of [0, 12, 15]) o[i + 1] += U[2] * 0.85;
  }
  private saddle(o: Pose, a: Act, c: Carry, dt: number) {
    const T = this.time, g = this.tug, far = SADDLE.n / SADDLE.of, pull = c.waits && SADDLE.n > 0 ? clamp(g / 0.09) * (1 - 0.72 * ease(clamp((g - 0.2) / 0.3))) * (0.55 + 0.6 * far) : 0;
    const t = this.ducking ? Math.min(SADDLE.duck, a.m.dur) : a.loop ? c.t % a.loop : c.waits ? a.slash && SADDLE.n > 0 && g < 0.36 ? 0.06 + g : (a.heave ?? 0) * pull : Math.min(c.t * a.m.dur / Math.max(0.05, c.dur), a.m.dur); /* What it goes into drags at it: he slows to a quarter as it bites, and comes up to speed again as it cuts. */ const bite = a.stick !== undefined && t > a.stick ? t - a.stick : 0; a.m.sample(t - 0.75 * bite * Math.exp(-bite / 0.1), o, this.k); this.deep = a.m.deep; this.loose = true; if (a.rise) { const y = mix(a.rise[0], a.rise[1], clamp(t / a.m.dur)); for (const i of [1, 13, 16, 19, 22]) o[i] += y; } { const S = SADDLE.aside; if (S.x || S.z || S.y) for (const i of [0, 12, 15, 18, 21]) { o[i] += S.x; o[i + 1] += S.y ?? 0; o[i + 2] += S.z; } } this.take(o);
    if (pull > 0 && !a.slash) { const n = (Math.sin(T * 61) + Math.sin(T * 47)) * 0.02 * pull; o[2] += 0.14 * pull; o[1] -= 0.05 * pull; o[3] += 0.2 * pull; o[6] += 0.24 * pull; o[8] += (SADDLE.n % 2 ? 0.2 : -0.2) * pull + n * 2; o[4] += (SADDLE.n % 2 ? 0.16 : -0.16) * pull; o[16] += n; o[13] += n; }
    if (a.run) {
      // Flat out, on the same stride as over any ground; the climb is in the lean.
      const w = this.w; this.vx = -w.sin * a.run; this.vz = -w.cos * a.run; if (this.skin) { Object.assign(this.steps, { who: 'hero', x: 0, z: -a.run, arms: 0, roll: Math.sin(T * 5) * 0.08, pitch: -0.1 - 0.3 * clamp(SADDLE.slope, 0, 0.9), gaze: 0, drop: 0.03, stand: null }); this.gait = this.steps; }
      write(o, GUARD); this.stride(o, dt, READY, 1); attach(this.k, o); return;
    }
    // Held wound up, he is not still: the giant throws him about, and the breath goes in and out.
    const s = a.sway ?? 0, x = Math.sin(T * 5.1) * 0.6 + Math.sin(T * 8.7 + 1) * 0.4, z = Math.sin(T * 4.3 + 2) * 0.6 + Math.sin(T * 9.9) * 0.4, side = clamp((this.sx * this.w.cos - this.sz * this.w.sin) * 0.018, -0.3, 0.3); o[5] += s * x + side * (s ? 1 : 0); o[3] += s * 0.6 * z; o[8] -= (s * x + side * (s ? 1 : 0)) * 0.6; o[0] += s * 0.4 * x; if (s) o[1] += Math.sin(T * 6.2) * 0.1 * s;
    if (c.waits) { const b = Math.sin(T * 7.5); o[6] += b * 0.03; o[13] += b * 0.012; o[16] += b * 0.012; }
    const e = a.strain; if (e && t >= e[0] && t < e[1]) { const q = e[2] * ease((t - e[0]) / 0.15 + 0.3), n = Math.sin(T * 61) + Math.sin(T * 47); o[16] += n * q; o[13] += n * q; o[8] += n * q * 1.5; o[9] += Math.sin(T * 53) * q * 2; o[1] += n * q * 0.3; }
    if (a.foot) for (const f of [19, 22]) { const up = clamp(SADDLE.slope, -0.7, 0.8) * -o[f + 1]; o[f] += up; }
    this.stay(o, dt); this.tread(o, dt); { const Z = SADDLE.steel, w = this.w; if (Z.k > 0) { const dx = Z.x - w.x, dz = Z.z - w.z, t = this.to.set(dx * w.cos - dz * w.sin, Z.y - w.y, dx * w.sin + dz * w.cos), h = this.from.set(o[15], o[16], o[17]), d = this.go.copy(t).sub(h), l = d.length() || 1, far = Math.max(0, l - 0.84); d.divideScalar(l); for (let i = 0; i < 3; i++) { o[15 + i] += d.getComponent(i) * far * Z.k; o[30 + i] = mix(o[30 + i], d.getComponent(i), Z.k); } } }
    this.heft(o, dt); if (SADDLE.now) this.wrists.hold(o, this.k, dt, SADDLE.steel.k > 0.5); this.k.calm = SADDLE.now ? Math.max(dt, 1e-4) : 0;
  }
  /** The left arm, laid over whatever legs and sword are doing: a power held in it, or a palm raised over a soul that kneels. */
  private left(p: Player, dt: number) {
    if (!p.hand) DUEL.hug = false;
    const h = p.hand, A = this.arm, w = this.w, plea = DUEL.plea; plea.news = Math.max(0, plea.news - 1); const dx = plea.x - p.p.x, dz = plea.z - p.p.z, bless = !h && plea.news > 0 && p.state === 'ground' && Math.hypot(dx, dz) < 3.2 && Math.hypot(p.vel.x, p.vel.z) < 0.6;
    this.over1 += ((bless ? 1 : 0) - this.over1) * clamp(dt * 6); const go = (w1: number, x: number, y: number, z: number, palm: Reach['palm'], curl: number, twist: number, lean: number, rate: number) => { A.want = w1; A.x = x; A.y = y; A.z = z; A.palm = palm; A.curl = curl; A.twist = twist; A.lean = lean; A.rate = rate; };
    const ph = h?.phase ?? ''; if (ph !== this.phase) { if (this.phase === 'throw' || this.phase === 'set' || !ph) this.inert.cut(0.11); this.phase = ph; }
    if (h) {
      A.hook = false; const foe = h.element === 'foe', big = clamp(h.size - 1, 0, 2), hot = clamp(h.heat), S1 = Math.sin(this.time * 43), S2 = Math.sin(this.time * 31), shake = 0.003 + 0.016 * hot * hot + 0.003 * big; let hx = foe ? -0.1 : -0.16, hy = (foe ? 1.46 : 1.3) - 0.05 * big, hz = foe ? -0.62 : -0.54 + 0.05 * hot, G = DUEL.grip, from = h.from ?? p.p; A.t = h.t; if (foe && G.news > 0) { const f = this.tmp; this.toLocal(G.x, G.y, G.z, f, 0); hx = f[0]; hy = f[1]; hz = f[2]; }
      A.id = 'hero/hand-' + h.phase; if (h.phase === 'take') { const u = clamp(h.t / T.hand.take), out = ease(u / 0.45), back = ease((u - 0.5) / 0.5), f = this.tmp; f[0] = -0.3; f[1] = 0.9; f[2] = -0.6; this.toLocal(from.x, from.y, from.z, f, 0); const vx = f[0] + 0.185, vy = f[1] - 1.38, vz = f[2], l = Math.hypot(vx, vy, vz) || 1, r = Math.min(l, 0.53) / l; go(1, mix(-0.185 + vx * r, hx, back), mix(1.38 + vy * r, hy, back), mix(vz * r, hz, back), back > 0.5 ? 'up' : 'ahead', mix(0.1, foe ? 0.5 : 0.3, back), -0.35 * out * (1 - back) - 0.15 * back, -0.14 * out * (1 - back), 26); }
      else if (h.phase === 'hold') go(1, hx + S1 * shake, hy + S2 * shake, hz, foe ? 'ahead' : 'up', foe ? 0.7 : 0.22 + 0.2 * hot, -0.22 - 0.1 * hot, -0.04 - 0.1 * hot - 0.03 * big, 16);
      else if (h.phase === 'throw') { const u = clamp(h.t / T.hand.after); const a = ease(u / 0.3), b = ease((u - 0.28) / 0.3); go(1, mix(mix(hx, -0.5, a), -0.04, b), mix(mix(hy, 1.5, a), 1.4, b), mix(mix(hz, 0.16, a), -0.66, b), 'ahead', mix(0.4, 0, b), mix(0.5 * a, -0.62, b), mix(0.07 * a, -0.22, b), 60); }
      else { const u = clamp(h.t / T.hand.after), a = ease(u / 0.35), b = ease((u - 0.35) / 0.25); go(1, -0.14, mix(mix(hy, 1.66, a), 0.82, b), mix(mix(hz, -0.3, a), -0.5, b), b > 0.1 ? 'down' : 'up', 0.05, -0.1, mix(0.12 * a, -0.6, b), 60); }
      if (foe && h.phase === 'throw') { A.want = 0; A.rate = 60; } else if (foe && DUEL.hug && h.phase === 'hold') { A.hook = true; { A.x = hx; A.y = hy; A.z = hz; A.palm = 'down'; A.curl = 0.9; A.twist = -0.12; A.lean = 0.06; A.rate = 24; } }
      // Given to the sword, it needs no hand to hold it: the arm goes back to the blow.
      if (h.carried && p.act && !A.hook) { A.want = 0; A.rate = 22; }
      // The weight is taken by the knees and thrown from the hips, whatever the arm is doing.
      const o = this.o, q = A.w, u = clamp(h.t / T.hand.after), air = p.state === 'air' || p.state === 'climb' || p.state === 'fly' || p.state === 'dive' || p.state === 'move'; if (!air && !p.act) {
        if (h.phase === 'hold') { if (foe) { o[1] -= 0.07 * q; o[3] += 0.09 * q; o[5] -= 0.06 * q; } o[1] -= (0.03 * big + 0.05 * hot) * q; o[3] -= 0.05 * hot * q; } else if (h.phase === 'throw') { const a = ease(u / 0.3) * (1 - ease((u - 0.3) / 0.2)), b = ease((u - 0.28) / 0.25); o[1] -= 0.1 * a + 0.13 * b; o[2] += 0.1 * a - 0.2 * b; o[3] += 0.05 * a - 0.17 * b; o[4] += 0.3 * a - 0.34 * b; } else if (h.phase === 'set') { const b = ease((u - 0.3) / 0.3); o[1] -= 0.3 * b; o[2] -= 0.06 * b; o[3] -= 0.3 * b; } }
    } else if (bless) { A.id = 'hero/name'; A.t = 0; const a = Math.atan2(dx * w.cos - dz * w.sin, -(dx * w.sin + dz * w.cos)), s = Math.sin(clamp(a, -0.9, 0.6)), c = Math.cos(clamp(a, -0.9, 0.6)); go(1, -0.12 + s * 0.52, 1.36 + Math.sin(this.time * 1.7) * 0.012, -c * 0.52, 'down', 0.08, -0.12, -0.06, 5); }
    else { A.want = 0; A.rate = A.palm === 'down' && A.id === 'hero/name' ? 5 : 11; }
    A.w += (A.want - A.w) * (1 - Math.exp(-this.live * A.rate)); if (A.w < 0.002) A.w = 0; if (this.skin || !A.w) return; const o = this.o, k = A.w; o[7] += A.twist * k; o[6] += A.lean * k; o[10] -= A.twist * k; o[P.two] *= 1 - k; o[12] = mix(o[12], A.x, k); o[13] = mix(o[13], A.y, k); o[14] = mix(o[14], A.z, k); o[P.curl[0]] = mix(o[P.curl[0]], A.curl, k);
  }
  /** What a foe does with its left arm, whatever the rest of it is doing. Set from outside. */ bear: Reach | null = null;
  private phase = ''; private arm: Reach = { w: 0, want: 0, rate: 10, x: 0, y: 0, z: 0, palm: 'up', curl: 0, twist: 0, lean: 0, id: '', t: 0 }; private tmp = new Float32Array(3);
  /** Thrown level through the air: whether he is, and how far he is stretched out in it. */
  private thrown = false; private lunge = 0;
  private air(o: Pose, p: Player, hsp: number) {
    const vy = p.vel.y, long = ease((hsp - 2) / 4), up = ease((vy + 4.5) / 10), fall = ease((-vy - 11) / 8), fl = Math.sin(this.time * 13), left = this.feet.phase < 0.5, sg = left ? 1 : -1; write(o, REST);
    // Full stride at the top of the leap, gathering for the ground on the way down.
    o[1] = 0.95; o[3] = mix(-0.12, 0.05, 1 - up) * long - 0.05; o[6] = -0.12 - 0.12 * up; o[9] = 0.18; o[7] = sg * 0.3 * up * long;
    const fr = [mix(0.12, 0.12, up), mix(0.2, 0.5, up), mix(-0.26, mix(-0.18, -0.52, long), up)], bk = [0.12, mix(0.3, mix(0.3, 0.42, long), up), mix(0.04, mix(0.12, 0.56, long), up)], a = left ? 18 : 21, b = left ? 21 : 18, sa = left ? -1 : 1;
    o[a] = sa * fr[0]; o[a + 1] = fr[1]; o[a + 2] = fr[2]; o[b] = -sa * bk[0]; o[b + 1] = bk[1]; o[b + 2] = bk[2]; o[left ? 24 : 25] = mix(0.1, 0.35, up); o[left ? 25 : 24] = mix(0.5, 1.25, up);
    const ha = left ? 15 : 12, hb = left ? 12 : 15; o[ha] = -sa * mix(0.5, 0.26, up); o[ha + 1] = mix(1.5, 1.68, up); o[ha + 2] = mix(-0.22, -0.4, up); o[hb] = sa * mix(0.54, 0.44, up); o[hb + 1] = mix(1.42, 1.34, up); o[hb + 2] = mix(-0.08, 0.26, up);
    if (fall) { o[13] += fall * (0.15 + fl * 0.12); o[16] += fall * (0.15 - fl * 0.12); o[12] -= 0.1 * fall; o[15] += 0.1 * fall; o[20] += fl * 0.12 * fall; o[23] -= fl * 0.12 * fall; o[3] -= 0.2 * fall; }
    if (this.lunge > 0) { const k = ease(this.lunge); // head low, one arm across, the legs left behind him
      o[3] = mix(o[3], -0.95, k); o[6] = mix(o[6], 0.12, k); o[9] = mix(o[9], 0.55, k); o[ha] = mix(o[ha], sa * 0.12, k); o[ha + 1] = mix(o[ha + 1], 1.36, k); o[ha + 2] = mix(o[ha + 2], 0.42, k); o[hb] = mix(o[hb], sa * 0.5, k); o[hb + 1] = mix(o[hb + 1], 1.2, k); o[hb + 2] = mix(o[hb + 2], -0.5, k); o[a] = mix(o[a], sa * 0.1, k); o[a + 1] = mix(o[a + 1], 0.22, k); o[a + 2] = mix(o[a + 2], -0.32, k); o[b] = mix(o[b], -sa * 0.12, k); o[b + 1] = mix(o[b + 1], 0.42, k); o[b + 2] = mix(o[b + 2], -0.05, k); }
    o[33] = o[34] = 0.15; attach(this.k, o); if (this.fight > 0) { o[30] = 0.3 * this.w.cos; o[31] = -0.1; o[32] = 0.9; }
  }
  /** On the wind, or out of it and not yet his own master. */ private carried(p: Player) { return p.state === 'fly' || p.state === 'air' && !p.air.dash && !p.sky && (p.air.fling > 0 || p.air.stoop !== null || !!p.air.wheel); }
  private mid: Pose = new Float32Array(P.N); readonly aloft = new Aloft(); /** Metres to the floor under him, where somebody has measured it. */ depth = 99;
  private borne(o: Pose, p: Player, x: number, z: number, dt: number) { this.aloft.step(this.k, o, { x, y: p.vel.y, z, lean: p.lean, tuck: p.state === 'fly' && Math.hypot(p.vel.x, p.vel.y, p.vel.z) > 14, wings: !!p.air.wheel, fling: p.state === 'air' ? p.air.fling : 0, stoop: p.air.stoop !== null && p.state === 'air', floor: this.depth }, dt); }
  /** In a leap of faith, in the heap, or on his way out of it. */ private leaping(p: Player) { return p.state === 'dive' || p.state === 'move' && p.move?.kind === 'emerge' || p.state === 'ground' && p.tumble > T.faith.tumble * 0.25; }
  private trust(o: Pose, p: Player, dt: number) {
    const m = p.state === 'dive' ? p.move : null, F = T.faith, dur = m?.dur ?? 0, g = m ? falling(m.from, m.to, Math.min(1, p.t / dur + 0.02), m.bend, m.by) : null, h = g ? Math.hypot(g.x - p.p.x, g.z - p.p.z) : 0;
    this.aloft.faith(this.k, o, { t: p.t, dur, turn: F.turn, path: g ? Math.atan2(g.y - p.p.y, Math.max(0.02, h)) : 0, nest: m ? 0 : p.nest, up: p.state === 'move' ? Math.max(0.001, clamp(p.t / p.move!.dur)) : 0, tumble: p.state === 'ground' ? clamp((p.tumble / F.tumble - 0.25) / 0.75) : 0, rolls: m?.out === 'roll' }, dt);
  }
  private dive(o: Pose, p: Player) {
    const t = p.t, d = p.move?.dur ?? 1e6 /* riding the wind: the swan, held */, end = clamp((t - (d - 0.36)) / 0.36), a = ease(t / 0.4), b = ease((t - 0.2) / Math.max(0.3, d - 0.6)), tk = ease(end * 1.6); write(o, REST); o[1] = 0.95;
    // Swan out, tip over, then a last tuck so the feet come round to meet the ground.
    o[3] = -(a * 1.15 + b * 1.35) * (1 - ease(end)) - Math.PI * 2 * ease(end); o[6] = mix(0.28 * a, -0.7, tk); o[9] = mix(0.4 * a, -0.4, tk); const wob = Math.sin(this.time * 9) * 0.03;
    for (let i = 0; i < 2; i++) { const s = side(i), h = P.hand[i], f = P.foot[i]; o[h] = s * mix(mix(0.3, 0.66, a), 0.17, tk); o[h + 1] = mix(mix(1.3, 1.56 + wob * s, a), 0.86, tk); o[h + 2] = mix(mix(-0.1, 0.06, a), -0.42, tk); o[f] = s * mix(0.06, 0.1, tk); o[f + 1] = mix(mix(0.25, 0.1, a), 0.52, tk); o[f + 2] = mix(0.1 + 0.05 * i * a, -0.3, tk); o[P.fpitch[i]] = mix(1.3 * a, 0.2, tk); o[P.curl[i]] = mix(0.05, 0.6, tk); }
    if (p.state === 'fly') o[5] = -p.lean * 0.5;
    attach(this.k, o, 3, true); this.spinFeet(o);
  }
  /** Feet follow the hips when the whole body turns over. */
  private spinFeet(o: Pose) { for (const i of [24, 25]) o[i] -= o[3]; }
  private roll(o: Pose, u: number) {
    const t = ease((u - 0.02) / 0.9), k = ease(u / 0.22) * (1 - ease((u - 0.72) / 0.28)); write(o, REST); o[1] = mix(0.9, 0.34, k); o[3] = -Math.PI * 2 * t; o[6] = -1.15 * k - 0.1; o[9] = -0.85 * k; o[8] = 0.15 * k;
    for (let i = 0; i < 2; i++) { const s = side(i), h = P.hand[i], f = P.foot[i]; o[h] = s * mix(0.26, 0.17, k); o[h + 1] = mix(1.15, 0.92, k); o[h + 2] = mix(-0.35, -0.4, k); o[f] = s * 0.1; o[f + 1] = mix(0.1, i ? 0.66 : 0.58, k); o[f + 2] = mix(i ? -0.15 : 0.2, i ? -0.3 : -0.22, k); o[P.fpitch[i]] = 0.5 * k; o[P.curl[i]] = 0.6; }
    attach(this.k, o, 3, true); this.spinFeet(o); for (const f of [19, 22]) o[f] = Math.max(o[f], 0.09);
  }
  private evade(o: Pose, u: number, dt: number) {
    const k = Math.sin(Math.PI * clamp(u * 1.15) ** 0.6), d = this.dir; write(o, this.fight > 0 ? GUARD : REST); o[1] = mix(0.9, 0.68, k); o[5] = d.x * 0.32 * k; o[8] = -d.x * 0.5 * k; o[3] = -d.z * 0.3 * k; o[6] = d.z * 0.05 - 0.2 * k; o[9] = 0.2 * k; o[0] = d.x * 0.08 * k; o[2] = d.z * 0.08 * k;
    o[12] = -0.42; o[13] = mix(1.1, 1.28, k); o[14] = -0.22; o[15] = 0.4; o[16] = 1.12; o[17] = -0.2; attach(this.k, o); this.feet.step(o, this.w, this.vx, this.vz, dt, { l: [-0.24, 0.12, 0.4], r: [0.24, -0.12, -0.3], quick: 0.17 }, false);
  }
  // --- walls ---
  /** Start hand and foot holds from the current body so contact is never snapped. */
  private hold(snap: boolean) { [12, 15, 18, 21].forEach((i, n) => { const l = this.limb[n], w = this.w, q = snap ? REST : null, o = this.o2; if (q) { l.s = 1; l.x = l.y = l.z = 1e9; return; } const x = o[i] * w.s, z = o[i + 2] * w.s; l.x = w.x + x * w.cos + z * w.sin; l.y = w.y + o[i + 1] * w.s; l.z = w.z - x * w.sin + z * w.cos; l.s = 1; }); }
  private climb(o: Pose, p: Player, dt: number) {
    const c = p.climb!, nx = c.nx, nz = c.nz, rx = nz, rz = -nx, r = this.root.position, top = c.s.c.y + c.s.h.y, bot = c.s.c.y - c.s.h.y;
    if (dt > 0) { const f = clamp(dt * 14); this.cvy += ((r.y - this.cy) / dt - this.cvy) * f; this.cvs += (((r.x - this.cx) * rx + (r.z - this.cz) * rz) / dt - this.cvs) * f; } this.cy = r.y; this.cx = r.x; this.cz = r.z; this.cvy = clamp(this.cvy, -5, 8); this.cvs = clamp(this.cvs, -4, 4);
    const sp = Math.hypot(this.cvy, this.cvs), rate = sp / 1.25, on = sp > 0.25; if (on) this.cph = (this.cph + rate * dt) % 1; write(o, REST);
    const wx = r.x - nx * 0.42, wz = r.z - nz * 0.42; let pull = 0;
    for (let n = 0; n < 4; n++) {
      const l = this.limb[n], hand = n < 2, i = n & 1, s = side(i), out = hand ? 0.035 : 0.115, ph = (this.cph + (n === 1 || n === 2 ? 0 : 0.5) + (hand ? 0 : 0.92)) % 1;
      const lead = 0.17, sx = s * (hand ? 0.23 : 0.17) + this.cvs * lead, y0 = r.y + (hand ? 1.76 + (i ? 0.07 : -0.05) * (on ? 0 : 1) : 0.36 + (i ? -0.08 : 0.08)) + this.cvy * lead, y = hand ? Math.min(y0, top - 0.09) : Math.max(y0, bot + 0.1), tx = wx + rx * sx + nx * out, tz = wz + rz * sx + nz * out, d = Math.hypot(l.x - tx, l.y - y, l.z - tz);
      if (l.x > 1e8) { l.x = tx; l.y = y; l.z = tz; } else if (l.s >= 1 && (on && ph < 0.4 && d > 0.1 || d > 0.62)) { l.s = 0; l.fx = l.x; l.fy = l.y; l.fz = l.z; l.rate = Math.max(5.5, rate / 0.4); }
      if (l.s < 1) { l.s = Math.min(1, l.s + l.rate * dt); const e = ease(l.s), b = Math.sin(Math.PI * l.s) * (hand ? 0.1 : 0.09); l.x = mix(l.fx, tx, e) + nx * b; l.y = mix(l.fy, y, e); l.z = mix(l.fz, tz, e) + nz * b; } else if (hand) pull += s;
      const a = hand ? P.hand[i] : P.foot[i]; this.toLocal(l.x, l.y, l.z, o, a); if (hand) { o[P.palm[i]] = 1; o[P.curl[i]] = l.s < 1 ? 0.1 : 0.42; o[P.swiv[i]] = 0.55; } else { o[P.fpitch[i]] = -0.35; o[P.fyaw[i]] = -s * 0.25; o[P.splay[i]] = 0.75; }
    }
    pull = this.pull += (pull - this.pull) * clamp(dt * 11); // his weight goes over to the hand that holds; it is not there at once
    o[1] = 0.93 + clamp(this.cvy * 0.012, -0.04, 0.05); o[0] = pull * 0.05 + this.cvs * 0.02; o[2] = 0.03; o[3] = -0.06; o[6] = -0.1; o[9] = clamp(0.28 + this.cvy * 0.06, -0.35, 0.5); o[5] = -pull * 0.05 - this.cvs * 0.045; o[8] = -pull * 0.07; o[7] = pull * 0.12; o[10] = clamp(-this.cvs * 0.25, -0.7, 0.7); if (!on) this.breathe(o, 1); this.k.torso(o);
  }
  private flip = false; private pull = 0; private cx = 0; private cy = 0; private cz = 0; private cvy = 0; private cvs = 0;
  /** Hands stay on the real lip while the body goes up past them. */
  private mantle(o: Pose, p: Player, u: number) {
    const m = p.move!, h = Math.hypot(m.to.x - m.from.x, m.to.z - m.from.z) || 1, fx = (m.to.x - m.from.x) / h, fz = (m.to.z - m.from.z) / h, rx = -fz, rz = fx, lx = m.to.x - fx * 0.45, lz = m.to.z - fz * 0.45, y = m.to.y; write(o, REST);
    const over = ease((u - 0.34) / 0.26), up = ease((u - 0.74) / 0.26); o[1] = mix(mix(0.93, 0.5, over), 0.86, up); o[3] = mix(mix(-0.06, -0.7, over), -0.14, up); o[6] = mix(mix(-0.1, -0.5, over), -0.12, up); o[9] = mix(mix(0.35, 0.6, over), 0.1, up); o[2] = mix(0.02, 0.0, up); o[5] = Math.sin(u * Math.PI) * 0.1;
    for (let i = 0; i < 2; i++) {
      const s = side(i), g = ease(u / 0.16), rel = ease((u - (i ? 0.82 : 0.7)) / 0.2), a = P.hand[i], l = this.limb[i], hx = lx + fx * 0.05 + rx * s * 0.25, hz = lz + fz * 0.05 + rz * s * 0.25; this.k.torso(o); this.toLocal(mix(l.x, hx, g), mix(l.y, y + 0.03 - 0.1 * (1 - over), g), mix(l.z, hz, g), o, a);
      this.k.toChest(s * 0.28, 1.0, -0.2, S); for (let q = 0; q < 3; q++) o[a + q] = mix(o[a + q], S.getComponent(q), rel); o[P.palm[i]] = (1 - over) * g; o[P.curl[i]] = mix(0.5, 0.1, over); o[P.swiv[i]] = mix(0.5, 0.75, over);
      // Toes scrabble on the face, then each knee comes up and over in turn.
      const f = P.foot[i], q0 = i ? 0.44 : 0.62, sw = ease((u - q0) / 0.26), scr = r3(u * 3 + i * 0.5), ry = this.root.position.y + 0.34 + scr * 0.2, wx = lx - fx * 0.12 + rx * s * 0.15, wz = lz - fz * 0.12 + rz * s * 0.15, tx = m.to.x + fx * (i ? 0.12 : -0.14) + rx * s * 0.12, tz = m.to.z + fz * (i ? 0.12 : -0.14) + rz * s * 0.12, gl = this.limb[2 + i], hh = Math.sin(Math.PI * sw);
      this.toLocal(mix(mix(gl.x, wx, g), tx, sw) - fx * hh * 0.1, mix(mix(gl.y, Math.min(ry, y - 0.1), g), y + 0.08, sw) + hh * 0.22, mix(mix(gl.z, wz, g), tz, sw) - fz * hh * 0.1, o, f); o[P.fpitch[i]] = mix(-0.2, 0, sw) + hh * 0.8; o[P.splay[i]] = mix(0.5, 0.35, sw);
    }
  }
  private vault(o: Pose, p: Player, u: number) {
    const m = p.move!, hop = m.kind === 'hop', k = Math.sin(Math.PI * clamp(u)), h = Math.hypot(m.to.x - m.from.x, m.to.z - m.from.z) || 1, fx = (m.to.x - m.from.x) / h, fz = (m.to.z - m.from.z) / h; write(o, REST);
    if (hop) { o[1] = mix(0.86, 0.84, k); o[3] = -0.2; o[6] = -0.25; o[9] = 0.35; const a = ease(u * 1.5), b = ease((u - 0.35) * 1.6); o[18] = -0.12; o[19] = 0.1 + Math.sin(Math.PI * b) * 0.35; o[20] = mix(0.4, 0.12, b); o[24] = 1 - b; o[21] = 0.12; o[22] = 0.08 + Math.sin(Math.PI * a) * 0.38; o[23] = mix(0.1, -0.24, a); o.set([-0.24, 1.3, -0.34, 0.34, 1.1, 0.16], 12); attach(this.k, o); return; }
    // Speed vault: weight on the left hand, legs swept past on the right.
    const kk = k ** 0.7; o[1] = mix(0.9, 0.3, kk); o[3] = -0.45 * k - 0.12; o[5] = 0.5 * k; o[8] = 0.15 * k; o[6] = -0.35 * k; o[9] = 0.45 * k; o[11] = -0.4 * k; o[4] = -0.25 * k; o[0] = 0.14 * k;
    o.set([mix(-0.1, 0.4, k), mix(0.12, 0.16, k), mix(0.3, 0.1, u)], 18); o.set([mix(0.1, 0.62, k), mix(0.12, 0.26, k), mix(-0.2, -0.32, k)], 21); o[24] = 0.9 * k; o[25] = 0.5 * k; o.set([-0.3, 1.2, -0.3, 0.5, 1.42, -0.12], 12); attach(this.k, o);
    const g = ease((u - 0.04) / 0.16) * (1 - ease((u - 0.62) / 0.18)); if (g) { const top = Math.max(m.from.y, m.to.y) + m.arc - 0.15, a = 12, x = o[a], y = o[a + 1], z = o[a + 2]; this.toLocal((m.from.x + m.to.x) / 2 + fz * 0.3, top + 0.06, (m.from.z + m.to.z) / 2 - fx * 0.3, o, a); o[a] = mix(x, o[a], g); o[a + 1] = mix(y, o[a + 1], g); o[a + 2] = mix(z, o[a + 2], g); o[33] = 0.05; }
  }

  /** The sim lifts it at once. A body has to crouch, leap to the edge, take its weight on its hands and only then come over, so it is shown a little behind; both are in one place when it lands. */
  private climbs(V: { from: Spot; to: Spot; u: number }) {
    const r = this.root.position, u = V.u, H = V.to.y - V.from.y, len = Math.hypot(V.to.x - V.from.x, V.to.z - V.from.z) || 1, reach = 1.96 * this.w.s, hang = Math.max(0, H - reach), y = V.from.y + hang * ease((u - 0.12) / 0.2) + (H - hang) * ease((u - 0.44) / 0.36), near = clamp((len - 0.45 - 0.4) / len), k = near * ease(u / 0.3) + (1 - near) * ease((u - 0.56) / 0.4);
    this.hx = V.from.x + (V.to.x - V.from.x) * k - r.x; this.hy = y - r.y; this.hz = V.from.z + (V.to.z - V.from.z) * k - r.z;
  }
  private leapt = false; private drop = false; private perch = 0; private peer = 0;
  /** After the hero, up a ledge or down one. The sim carries the body; the hands keep to the real edge while it goes past them. */
  private scramble(o: Pose, V: { from: Spot; to: Spot; up: boolean; u: number }, base: Required<Key>) {
    const u = V.u, h = Math.hypot(V.to.x - V.from.x, V.to.z - V.from.z) || 1, fx = (V.to.x - V.from.x) / h, fz = (V.to.z - V.from.z) / h, rx = -fz, rz = fx; write(o, base);
    if (!V.up) {
      // Off the edge on one foot, knees up, arms flung wide, then the legs reach for the ground.
      const off = ease(u / 0.22), fly = ease((u - 0.12) / 0.3), rch = ease((u - 0.62) / 0.34); o[1] = mix(mix(0.78, 0.94, off), 0.86, rch); o[3] = mix(-0.28 * off, -0.1, rch); o[6] = -0.3 - 0.1 * rch; o[9] = 0.2 - 0.3 * fly; o[7] = -0.3 * fly; o[10] = 0.3 * fly;
      const L: T3 = [-0.62, 1.5, -0.2], R: T3 = [0.74, 1.52, 0.06]; for (let i = 0; i < 3; i++) { o[12 + i] = mix(o[12 + i], L[i], fly); o[15 + i] = mix(o[15 + i], R[i], fly); } o[30] = mix(o[30], 0.72, fly); o[31] = mix(o[31], 0.55, fly); o[32] = mix(o[32], 0.35, fly); o[40] *= 1 - fly; attach(this.k, o);
      o[18] = -0.16; o[19] = mix(mix(0.1, 0.5, fly), 0.12, rch); o[20] = mix(mix(-0.42 * off, -0.34, fly), -0.22, rch); o[21] = 0.17; o[22] = mix(mix(0.08, 0.36, fly), 0.1, rch); o[23] = mix(mix(0.1, 0.34, fly), 0.24, rch); o[24] = 0.25 * (1 - rch); o[25] = mix(0.9 * off, 0.35, rch); return;
    }
    const lip = Math.max(0.1, h - 0.45), lx = V.from.x + fx * lip, lz = V.from.z + fz * lip, y = V.to.y, spring = ease(u / 0.16), over = ease((u - 0.52) / 0.24), up = ease((u - 0.82) / 0.18);
    o[1] = mix(mix(mix(0.6, 0.98, spring), 0.55, over), 0.8, up); o[3] = mix(mix(mix(-0.4, -0.05, spring), -0.7, over), -0.2, up); o[6] = mix(mix(mix(-0.4, 0.02, spring), -0.5, over), base.ch[0], up); o[9] = mix(mix(0.6, 0.55, over), base.hd[0], up); o[5] = Math.sin(u * Math.PI) * 0.12; o[4] = o[7] = 0; o[10] = 0; o[40] = 0;
    for (let i = 0; i < 2; i++) {
      // Both hands go for the edge; the right one has the hilt in it and comes down as a fist.
      const s = side(i), a = P.hand[i], g = ease((u - (i ? 0.1 : 0.07)) / 0.17), rel = ease((u - (i ? 0.76 : 0.84)) / 0.16), b = i ? base.R : base.L, x = [0, 0, 0]; this.k.torso(o); this.k.toChest(b[0], b[1], b[2], S); S.toArray(x); this.toLocal(lx + rx * s * 0.27, y + 0.05, lz + rz * s * 0.27, o, a);
      const root = [s * 0.2, o[1] + 0.47, 0], d = Math.hypot(o[a] - root[0], o[a + 1] - root[1], o[a + 2]), f = Math.min(1, 0.6 / (d || 1)); o[a] = root[0] + (o[a] - root[0]) * f; o[a + 1] = root[1] + (o[a + 1] - root[1]) * f; o[a + 2] *= f; for (let q = 0; q < 3; q++) o[a + q] = mix(x[q], o[a + q], g * (1 - rel)); if (!i) o[P.curl[0]] = mix(0.05, 0.45, ease((u - 0.3) * 6)); o[P.swiv[i]] = mix(0.3, 0.7, over);
      // One knee over, then the other foot under it.
      const F = P.foot[i], q0 = i ? 0.52 : 0.7, sw = ease((u - q0) / 0.22), hh = Math.sin(Math.PI * sw), hang: T3 = [s * 0.13, mix(0.09, i ? 0.34 : 0.14, spring), mix(i ? -0.18 : 0.22, i ? -0.2 : 0.16, spring)], t: T3 = [0, 0, 0], tz = i ? 0.14 : -0.24, buf = this.tmp; this.toLocal(V.to.x + fx * tz + rx * s * 0.16, y + 0.08, V.to.z + fz * tz + rz * s * 0.16, buf, 0); for (let q = 0; q < 3; q++) t[q] = buf[q]; const top = o[1] - 0.12, fy = Math.min(top, Math.max(0.05, t[1])); o[F] = mix(hang[0], t[0], sw); o[F + 1] = mix(hang[1], fy, sw) + hh * 0.2; o[F + 2] = mix(hang[2], clamp(t[2], -0.6, 0.6), sw); o[P.fpitch[i]] = mix(0.9 * spring, 0, sw) + hh * 0.5;
    }
    o[30] = mix(0.35, base.b[0], up); o[31] = mix(0.75, base.b[1], up); o[32] = mix(0.55, base.b[2], up);
  }
  // --- shades and demons -----------------------------------------------------------
  private casts = true;
  enemy(e: Enemy, dt: number) {
    // Out of the scene or beyond sight: nothing is drawn and nothing is worked out.
    const far = away(this.root.position), show = this.root.visible && near(far, this.seen); this.inner.visible = this.seen = show; if (!show) { this.fresh = true; return; }
    this.far = far > FAR.cloth; this.skin?.coarse(far > (this.def.brute ? 6.5 : 5.5) && DUEL.bout?.foe !== e.id && !(DUEL.bout?.also === e.id)); const cast = far < FAR.shadow; if (this.casts !== cast) { this.casts = cast; if (this.skin) this.skin.cast = cast; else this.body.castShadow = cast; for (const c of this.cloth) c.mesh.castShadow = cast; }
    if (this.skin?.sack) { const b = this.skin.sack; b.visible = (HEAVES.get(e.id) ?? 0) > 0; /* It hangs from his fist by its neck, and is a little behind it. */ b.parent!.getWorldQuaternion(HANG); HANG.invert(); b.quaternion.slerp(HANG, 1 - Math.exp(-14 * dt)); }
    if (this.doll) { if (e.state === 'dead') { this.lies(dt); return; } FALLEN.now?.drop(this.doll); this.doll = null; delete this.skin!.mesh.userData.doll; this.skin!.risen(); this.fresh = true; }
    const awake = e.state !== 'idle' && e.state !== 'dead'; if (awake && far < HERO.next.d) { HERO.next.x = e.p.x; HERO.next.z = e.p.z; HERO.next.d = far; }
    const L = this.last, brute = !!this.def.brute, bow = !!this.def.bow, o = this.o, base = brute ? BRU : bow ? BOW : UMB, rest = brute ? HEFT : PROWL, st = e.state, hung = st === 'held' && DUEL.bout?.foe !== e.id && !(DUEL.bout?.also === e.id && executionOf(DUEL.bout.id)?.second) /* the other of two in one long finisher has a part of his own */, hug = hung && e.common && !!this.skin && e.spawn.kind === 'umbra', { leap, peer } = scale(e), wind = !!e.wing?.up && st !== 'dead', up = !!leap || wind || st === 'launch' || st === 'fall' || hung && !hug || st === 'dead' && e.hurled === 2, soul = e, mercy = e.mercy ?? 0; if (leap?.up) this.climbs(leap); else if (!hung) this.hang(false, dt); if (st === 'kneel' && mercy > this.named) DUEL.plea = { x: e.p.x, z: e.p.z, k: mercy, news: 6 }; this.named = mercy; if (!up) this.high = e.p.y;
    const { dx, dz } = this.begin(dt, up || st === 'down' ? 'air' : 'foe'), now = this.fresh, had = this.cue, cue = (this.foe.filmed = !brute && !!FALLEN.now?.ready && marksOf('man/drop') !== undefined, this.cue = this.foe.read(e, dt, DUEL.bout)); this.deep = false; this.shiver = !!cue?.struck || e.still > 0 && this.foe.since < 0.03; this.clock(dt, e.still > 0); if (now) this.high = e.p.y; if (this.foe.hit && this.skin) this.skin.flash = 1;
    if (dt > 0 && e.still <= 0) this.vel(clamp(dx / dt, -12, 12), clamp(dz / dt, -12, 12), dt); if (now) this.feet.place(this.w, EVEN);
    // What the clip does not say, a loose trunk does: a blow that is shrugged off, or one that lands on a body already falling.
    if (this.foe.hit && !now && !cue?.id.startsWith('finish/')) { /* A long finisher drew what its blows do; a second answer knocks him off the blade. */ const soft = !cue || !!e.act || st === 'launch' || st === 'down' || st === 'broken'; this.flip = !this.flip; const px = e.p.x - HERO.x, pz = e.p.z - HERO.z; if (this.skin) this.skin.hurt(px, pz, e.pain!.way, (brute ? 0.62 : this.foe.taken ? 0.3 /* the take bends him already */ : 1) * ampOf(e.pain!.react, soft), this.w, e.pain!.react === 'stagger' && e.hp >= this.hp /* parried: he is not cut */); else this.jolt(px, pz, (brute ? 0.6 : 1) * (soft ? 10 : 3)); if (soft) this.sv -= 1; if (e.pain?.react === 'stagger' && e.pain.side === 'front' && e.still >= T.stop.parry) DUEL.clash = { way: e.pain.way, n: DUEL.clash.n + 1 }; }
    if (cue?.fresh && !now) this.inert.cut(HALF(cue.id)); else if (!cue && had && !now) this.inert.cut(0.12);
    if (!!leap !== this.leapt && !now) { this.inert.cut(leap ? 0.03 : 0.045); if (!leap) { this.sv -= this.drop ? 5 : 2; this.perch = this.drop ? 0.5 : 0; } } this.leapt = !!leap; if (leap) this.drop = !leap.up; this.perch = Math.max(0, this.perch - dt); this.peer += (peer - this.peer) * (1 - Math.exp(-dt * 10));
    this.asleep = st === 'idle'; this.idle = null; if (cue || leap || st === 'dead' || !this.skin) this.gait = null; else this.roam(brute ? 'brute' : 'umbra', 'foe', dt, 0, false, this.perch > 0 || Math.abs(this.peer) > 0.05); this.hand();
    let glow = 0xff7a1e, pow = 1, heat = 0, edge = 0, grounded = true, jitter = 0; this.draw = 0; this.spent = false; const shoots = cue && BOWS[cue.id]; if (shoots) ({ draw: this.draw, spent: this.spent } = bowed(shoots, cue.t));
    let m = cue && (FOE_CUTS[cue.id] ?? FINISH_CUTS[cue.id] ?? QUICK_CUTS[cue.id] ?? AWE_CUTS[cue.id] ?? GRAPPLE_CUTS[cue.id]); if (cue?.id.endsWith('/asleep') && this.fell === '') { this.fell = -((HERO.x - e.p.x) * this.w.sin + (HERO.z - e.p.z) * this.w.cos) > 0 ? 'front' : 'back'; this.held = HERO.thrust > 0 ? HERO.thrust + e.t : 0; } if (st !== 'dead') this.fell = '';
    if (leap) { this.scramble(o, leap, base); grounded = false; this.loose = true; pow = 1.6; edge = 0.3; }
    else if (cue && m) {
      if (cue.id.includes('/getup') && cue.t > 0.3) this.furl = 0.2; const run = cue.id === 'brute/charge' && cue.t > 0.95 && cue.t < 1.75; if (cue.id.endsWith('/air') && e.hurled === 2) cue.t = Math.min(cue.t, 0.2); grounded = this.play(m, cue, dt, rest, run);
      if (run) { const a = this.feet.phase * Math.PI * 4; o[1] += Math.cos(a) * 0.05; o[5] += Math.sin(a / 2) * 0.12; o[3] += Math.sin(a) * 0.05; }
      if (st === 'stagger' || st === 'broken') { const q = clamp(this.foe.in * 3 - 1) * clamp(e.t * 2), s1 = Math.sin(this.time * 3.1), s2 = Math.sin(this.time * 2.1 + 1), k = brute ? 1.5 : 1; o[5] += s1 * 0.07 * q * k; o[8] += s2 * 0.1 * q * k; o[9] += s2 * 0.12 * q; o[11] += s1 * 0.16 * q; o[0] += s1 * 0.03 * q; }
      if (hug) this.struggle(o, e);
      else if (hung) for (let i = 0; i < 2; i++) { const a = this.time * 7.4 + i * 2.5, k = 0.6 + 0.4 * Math.sin(this.time * 1.3); o[P.foot[i] + 2] += Math.sin(a) * 0.2 * k; o[P.foot[i] + 1] += Math.max(0, Math.cos(a)) * 0.14 * k; o[P.hand[i]] += Math.sin(a * 0.8) * 0.04; o[P.hand[i] + 1] += Math.cos(a * 0.7) * 0.05; }
      // Named, the head comes up. It breathes as a man does who has run all his life.
      if (st === 'kneel' || soul.spared) { const b = Math.sin(this.time * 4.6), m = soul.spared ? 1 : ease(mercy); o[6] += b * 0.05 * (1 - m * 0.6) + (soul.spared ? 0.06 : 0.2) * m; o[1] += b * 0.006; o[9] += 0.62 * m - b * 0.03; o[13] += b * 0.012; o[16] += b * 0.012; }
    } else if (st === 'dead') {
      const t = e.t - this.held; if (t < 0) { const q = ease(1 + t / 0.3); write(o, base); o[1] = 0.9; o[6] = mix(-0.2, 0.25, q); o[9] = mix(0.1, 0.55, q); o[12] -= 0.2 * q; o[13] += 0.35 * q; o[15] += 0.2 * q; o[16] += 0.3 * q; attach(this.k, o); } else { m = this.fell === 'front' ? FOE_CUTS[`${e.spawn.kind}/down/front`] : null; if (m) m.sample(Math.min(t, 0.6), o, this.k); else { PINNED.at(Math.min(t, 0.48), o); attach(this.k, o); } } grounded = false; this.loose = true;
    } else {
      this.plant(); if (!brute && !bow && st !== 'idle') {
        const W = this.wait ??= new Wait(), sp = this.speed / this.w.s, G = W.show(o, e, dt, far, sp); this.trot = sp > (this.trot ? 2.1 : 2.7);
        if (this.trot) { const keep = SAVE; keep.set(o); this.stride(o, dt, rest, 1, 0.3); const a = 1 - 0.75 * ease((sp - 4.4) / 2); for (const i of ARMS) o[i] = mix(o[i], keep[i], a); o[13] += 0.03 * Math.sin(this.feet.phase * 12.57); o[16] += 0.03 * Math.sin(this.feet.phase * 12.57 + 0.6); }
        else { this.feet.step(o, this.w, this.vx, this.vz, dt, G, false); const [l, r] = this.feet.f, up = (f: { s: number }) => f.s < 1 ? Math.sin(Math.PI * f.s) : 0; o[0] += (up(l) - up(r)) * 0.035; o[1] += (up(l) + up(r)) * 0.018; }
        this.weight(o); this.breathe(o, 0.7);
        const P2 = Math.abs(this.peer), k = this.perch > 0 ? ease(this.perch / 0.4) : 0; if (P2 > 0.01) { o[1] -= 0.12 * P2; o[3] -= 0.08 * P2; o[6] += 0.12 * this.peer; o[9] += (this.peer > 0 ? 0.55 : -0.5) * P2; } if (k) for (const [i, x] of WIDE) o[i] = mix(o[i], x, k);
        this.watch(o, HERO.x, HERO.z, dt, HERO.on ? 1 : 0, 1.2); attach(this.k, o); const c = W.call; glow = c > 0.35 ? 0xffd890 : glow; pow = 0.7 + 1.5 * c; edge = 0.45 * c;
      } else { write(o, st === 'idle' ? { ...base, y: 0.9, ch: [base.ch[0] * 0.8, 0, 0], hd: [0.05, 0, 0], R: [brute ? 0.46 : 0.3, 0.95, -0.12], b: bow ? BOW.b : [0.12, -0.5, -0.85], L: [brute ? -0.46 : -0.28, 0.95, -0.1] } : base); if (st === 'idle') { glow = 0x9a5a22; pow = 0.55; }
      const h = -base.ch[0], g = this.stride(o, dt, st === 'idle' ? EVEN : rest, 1, h); if (g.go && brute) { o[1] -= 0.05; o[12] = -0.46; o[15] = 0.46; o[5] *= 2.6; o[8] *= 2.2; o[28] = o[29] = 0.45; o[38] = o[39] = 0.4; } this.weight(o); this.breathe(o, brute ? 2 : 1.2);
      // It hunts with the head first: the hood turns to you as its doubt grows, before the body does.
      this.watch(o, HERO.x, HERO.z, dt, !HERO.on ? 0 : st === 'idle' ? ease(e.seen * 1.4) : 1, brute ? 0.7 : 1.2); attach(this.k, o); }
    }
    // Light tells the same tale as the limbs: gathering, let go, spent, broken.
    if (e.act && movesOf(e)[e.act.id]) {
      const a = movesOf(e)[e.act.id], red = a.tell === 'red', shots = e.spawn.kind === 'archer' ? SHOTS[e.act.id] : undefined, next = shots ? shots[e.act.n]?.at : a.hits[e.act.n]?.from ?? a.casts?.[e.act.c ?? 0]?.at, u = next ? clamp(e.act.t / next) : 0;
      if (shots) { this.draw = next ? ease((e.act.t - (e.act.n ? shots[e.act.n - 1].at : 0.2)) / (e.act.n ? 0.3 : 0.45)) : 0; this.spent = !next; } else if (e.act.id === 'kick') this.spent = true;
      if (next) { glow = red ? 0xff1200 : 0xffe9b0; pow = red ? 1.4 + u * 2.4 : 1 + 1.4 * u; heat = red || brute ? ease(u * 1.8) * (brute ? red ? 0.8 : 0.25 : 0.1) : 0; edge = brute ? 0 : 0.1 + u * 0.2; jitter = brute && red ? ease((u - 0.55) * 4) * 0.02 : 0; } else { glow = red ? 0xff2a05 : 0xffb060; pow = e.act.t > a.open ? 0.55 : 1.3; heat = brute ? clamp((a.dur - e.act.t) / a.dur) * 0.7 : 0; }
    } else if (st === 'kneel' || soul.spared && e.t < 0.6) { glow = 0xffd9a0; pow = 0.5 + 1.4 * mercy; edge = 0.4 + mercy; }
    else if (st === 'stagger' || st === 'broken' || st === 'held') { glow = 0x7cc4ff; pow = 1.1 + Math.sin(this.time * 4.2) * 0.4; edge = 0.35; }
    else if (st === 'dead') { this.look.rise = soul.spared ? 1 : 0; const gone = 0.5; pow = Math.max(0, 1 - e.t * 2.5); /* only who is let go leaves as light; the rest lie where they fell */ this.look.dissolve = soul.spared ? ease((e.t - this.held - gone) / 1.6) : 0; glow = soul.spared ? 0xffd9a0 : brute ? 0xff3a10 : 0x9fb6d0; if (this.look.dissolve > 0) pow = 0.5 * (1 - this.look.dissolve); }
    this.look.low = st === 'dead' && e.t > 0.9; if (st !== 'dead') this.look.dissolve = 0; const thin = (this.root.userData.thin as number | undefined) ?? 0; if (thin > 0) { this.look.dissolve = Math.max(this.look.dissolve, thin); edge = Math.max(edge, 0.9); } if (jitter) { o[0] += Math.sin(this.time * 71) * jitter; o[2] += Math.sin(this.time * 83) * jitter; }
    const f = clamp(dt * 14), c = this.look.glow; TMP.setHex(glow).multiplyScalar(pow); c.r += (TMP.r - c.r) * f; c.g += (TMP.g - c.g) * f; c.b += (TMP.b - c.b) * f; this.look.heat += (heat - this.look.heat) * f; this.look.edge += (edge - this.look.edge) * f; if (now) { c.setRGB(TMP.r, TMP.g, TMP.b); }
    if (wind && !e.act) this.look.edge += (0.55 - this.look.edge) * f;
    if (brute && this.skin) o[P.two] = !cue || e.act ? 1 : 0;
    this.finish(dt, leap || wind ? -1e6 : up ? this.high : this.w.y, grounded); if (hug) this.clasp(dt); else if (hung) this.hang(true, dt); this.hp = e.hp; L.st = st; L.t = e.t;
    // Struck dead by an ordinary blow, and off the steel: from here on his own weight has him. A finisher shows its own end.
    if (st === 'dead' && !brute && !e.spared && e.still <= 0 && this.skin && cue && FALLEN.now?.ready) {
      const S = this.skin, film = cue.id.startsWith('struck/'), limp = LIMP.test(cue.id);
      if (film) { // He falls as the stuntman fell, and near the ground his own weight takes him on at the speed he has; a tree or a wall in his way takes him sooner.
        const b = S.bones(), h = b.at[b.names.indexOf('Hips') * 16 + 13]! - this.w.y, was = this.falling; if (was && dt > 0 && (cue.t > LET_GO.most || h < LET_GO.hips * this.w.s || FALLEN.now.meets(b.names, b.at))) { this.doll = FALLEN.now.fall(e, b.names, b.parents, b.at, false, { bones: was, dt }); this.falling = null; } else if (dt > 0 || !was) this.falling = b.at;
      } else if (limp || this.dropped(cue)) { const b = S.bones(); this.doll = FALLEN.now.fall(e, b.names, b.parents, b.at, !limp); }
      if (this.doll) S.mesh.userData.doll = this.doll;
    } else if (st !== 'dead') this.falling = null;
  }
  private doll: Doll | null = null; /** Where his bones were in the picture before, while a take has him falling. */ private falling: Float32Array | null = null;
  /** He has let go of this one before the long kill was over, and gone on to the next: nothing holds the body up any more, and it does not kneel there for him to walk through. */
  private dropped(cue: Cue): boolean { return !DUEL.bout && this.foe.loose && cue.t < cue.dur - 1.1 && this.skin!.up('Chest') - this.w.y > 0.5; }
  /** The dead: his fire goes out, and he is wherever he has fallen to. */
  private lies(dt: number) {
    const S = this.skin!, d = this.doll!, D = FALLEN.now, k = Math.exp(-dt * 5), l = this.look; l.glow.multiplyScalar(k); l.heat *= k; l.edge *= k; l.low = d.age > 0.9; if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 9); if (D) { S.letGo((i, o) => D.bone(d, i, null, o), dt, NOWIND, this.w.y); if (this.def.gear) this.load(S, true); }
  }

  /** What he looks at, and where he puts his left hand. */
  private heed(how: Heed | undefined, dt: number, now: boolean, p: PoseName) {
    const S = this.skin; if (!S) return; S.mood = how?.mood ?? moodOf(p); S.say = how?.say ?? null; const f = this.tmp, e = how?.eyes, h = how?.hand, A = this.arm; if (e) { this.toLocal(e.x, e.y, e.z, f, 0); S.look2 = [f[0], f[1], f[2]]; } else S.look2 = null; if (now) S.heed = 0;
    if (h) { this.toLocal(h.x, h.y, h.z, f, 0); A.x = f[0]; A.y = f[1]; A.z = f[2]; const low = f[1] < 1; A.palm = low ? 'ahead' : 'down'; A.curl = low ? 0.75 : 0.12; A.twist = -0.1; A.lean = -0.05; A.want = 1; A.id = ''; } else A.want = 0; A.w = now ? A.want : A.w + (A.want - A.w) * (1 - Math.exp(-dt * 5)); if (A.w < 0.002) A.w = 0;
  }
  /** On hands and knees he goes by them: a hand and the knee across from it bear him and stay where they were put, while the other two are lifted and set down ahead. `far`: metres since the last picture. */
  private creep = 0;
  private crawl(o: Pose, far: number) {
    const long = 0.66, duty = 0.64, go = this.creep = (this.creep + far / long) % 1, a = Math.PI * 2 * go;
    for (let i = 0; i < 2; i++) for (const hand of [true, false]) {
      const f = (go + (hand === (i === 0) ? 0 : 0.5) + (hand ? 0 : 0.06)) % 1, at = hand ? P.hand[i] : P.foot[i], up = f < duty ? 0 : (f - duty) / (1 - duty), k = up ? 0.5 - ease(up) : f / duty - 0.5;
      if (hand) { o[at + 1] = 0.075; o[P.palm[i]] = 1; o[P.curl[i]] = up ? 0.4 : 0.12; } o[at + 2] += k * long * duty; o[at + 1] += Math.sin(Math.PI * up) * (hand ? 0.11 : 0.05); o[at] += side(i) * Math.sin(Math.PI * up) * 0.035;
    }
    o[0] += Math.sin(a + 0.5) * 0.045; o[1] += Math.cos(a * 2) * 0.02; o[4] += Math.sin(a) * 0.1; o[5] += Math.sin(a + 0.6) * 0.09; o[7] -= Math.sin(a) * 0.16; o[8] -= Math.sin(a + 0.6) * 0.12; o[9] += Math.cos(a * 2 + 0.5) * 0.06; o[10] += Math.sin(a) * 0.08;
  }
  // --- cutscenes ----------------------------------------------------------------------
  private since = 0;
  pose(p: PoseName, time: number, how?: Heed) {
    const L = this.last, d = this.def; let dt = time - L.time; if (dt < 0 || dt > 0.5) { dt = 0; this.fresh = this.fresh || dt < 0; } L.time = time; this.live = dt; this.buzz = 0; this.shiver = false; this.cue = this.idle = this.gait = null; const { dx, dz } = this.begin(dt, 'ground'), now = this.fresh, o = this.o, ch = L.st !== p;
    if (dt > 0) this.vel(dx / dt, dz / dt, dt); if (ch) this.inert.cut(0.18); const key = d.poses?.[p] ?? (p === 'stand' ? d.stand : undefined) ?? SCENE[p], still = p === 'offer' || p === 'level' || p === 'sink' || p === 'stand' || p === 'point' || p === 'reach' || p === 'embrace';
    if (now || ch && still) { if (now) { const f = key; this.feet.place(this.w, { l: f.FL ? [f.FL[0], f.FL[2], f.fy?.[0] ?? 0.1] : [-0.1, 0.03, 0.14], r: f.FR ? [f.FR[0], f.FR[2], f.fy?.[1] ?? -0.1] : [0.11, -0.05, -0.18] }); } else this.feet.grab(this.o2, this.w, this.w.y); }
    write(o, key); let ground = still;
    if (d.lift && d.lift > 0) { ground = false; if (still) { o.set([-0.05, 0.16, 0.16], 18); o.set([0.06, 0.1, 0.06], 21); o[24] = 1.1; o[25] = 1.2; } o[1] += Math.sin(time * 1.1) * 0.03; o[5] += Math.sin(time * 0.8) * 0.05; }
    else if (still && d.feet !== false) { const st: Stance = { l: [-0.1, 0.03, 0.14], r: [0.11, -0.05, -0.18] }; const g = this.stride(o, dt, st, 0, d.hunch ?? 0); if (g.go) { if (d.stand?.drawn) o.set(d.stand.R ?? REST.R, 15); this.weight(o); } }
    if (p !== 'frozen' && p !== 'fallen' && p !== 'wake') this.breathe(o, d.breath ?? 1); if (p === 'weep') { const s = Math.max(0, Math.sin(time * 2.1)) * Math.sin(time * 13); o[6] += s * 0.03; o[9] += s * 0.04; } if (p === 'fallen') o[6] += Math.sin(time * 1.1) * 0.012;
    if (key.drawn || d.stand?.drawn) o[P.drawn] = p === 'fallen' ? 0.999 : 1; if (d.build?.sheath) this.drawn = key.drawn ?? 0; attach(this.k, o); if (p === 'crawl') this.crawl(o, Math.hypot(dx, dz) / this.w.s); const c = TAKEN[p], m = c && marksOf(c[0]); if (c && m && d.skin === 'hero' && this.skin?.has(c[0])) { if (ch || now) this.since = time; this.cue = { id: c[0], t: c[1](time - this.since) % m.dur, dur: m.dur, hits: [], still: false, struck: false, fresh: ch }; ground = false; }
    this.heed(how, dt, now, p); if (this.skin && still && !(d.lift && d.lift > 0) && this.skin.has('hero/walk0')) { this.idle = this.roam('hero', 'ground', dt, 0, false, true); this.hand(); }
    this.finish(dt, this.w.y, ground); L.st = p;
  }
}
const LM = [new Matrix4(), new Matrix4(), new Matrix4()], LS = new Vector3();
/** Deaths that are only a fall. */ const LIMP = /\/death\/(front|back|left|right|thrown|air)|^die\//;
const r3 = (x: number) => Math.sin(Math.PI * (x % 1));
const TMP = new Color();
