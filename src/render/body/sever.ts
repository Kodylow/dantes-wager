/** What a blade takes off a body, and the blood on what is left. A body is never rebuilt: its surface is thrown away beyond a plane laid through it at rest, and the part beyond that plane is drawn again as a thing of its own,
 *  from the same vertices, held in the pose the blow found it in. */
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, Skeleton, SkinnedMesh, Sphere, Vector3, Vector4, Bone, type MeshStandardMaterial, type Node, type Object3D, type Scene } from 'three/webgpu';
import { attribute, bool, cameraPosition, float, frontFacing, max, min, mix, modelWorldMatrix, positionLocal, reflectVector, select, texture, uniform, uv, vec3, vec4 } from 'three/tsl';
import type { Lost, V3 } from '../../sim/types.ts';
import { B } from './skel.ts';
import { onlyIf, speck } from './speck.ts';
import { FALLEN, HEAD, type Doll } from './doll.ts';
import { gashed, MOST, sizeOf, skinAt, type Gash } from './gash.ts';

export const PARTS: Lost[] = ['head', 'armL', 'armR', 'legL', 'legR', 'half'];
/** Where a body of this make is cut, in metres at rest. `along`: which way the arms lie. `arm`: how far out along them. `axis`: how high they lie across that. */
export interface Cuts { neck: number; waist: number; leg: number; arm: number; axis: number; along: [number, number]; /** How the cut through the neck lies: by how much it is lower for each metre behind him. Left out, near level. Well below 0 for one whose head hangs out before his breast. */ lean?: number; /** Half the width and depth of the neck there, if it is not a man's. */ collar?: [number, number]; /** How steeply the cut through the trunk runs down from its right side to its left; 0.32 when nobody says. */ tilt?: number }

/** Recorded bodies rest with their arms straight out, the hand-built ones with them half way down. */
export const TEE: Cuts = { neck: 1.585, waist: 1.13, leg: 0.72, arm: 0.325, axis: 1.461, along: [1, 0] }, SLOPE: Cuts = { neck: 1.5, waist: 1.1, leg: 0.68, arm: -0.76, axis: 1.15, along: [Math.SQRT1_2, -Math.SQRT1_2] };
/** The giant, and the many of the horde. */
const BIG_: Cuts = { neck: 2.13, waist: 1.46, leg: 0.93, arm: 0.52, axis: 1.997, along: [1, 0] }; export const BIG = BIG_, /** The bull-headed giant, whose skull hangs before his hump: from the throat up to the nape. tools/assets/nod.mjs gives the head its points along the same plane. */ HUNCH: Cuts = { ...BIG_, neck: 2.135, lean: -1.376, collar: [0.17, 0.21] }, FIEND: Cuts = { neck: 1.68, waist: 1.12, leg: 0.74, arm: 0.32, axis: 1.525, along: [1, 0] };
const LEAN = 0.12, wideOf = (c: Cuts) => Math.max(1, c.neck / TEE.neck);
/** What is on one body. `lost`: 1 gone, -1 all that there is, 0 whole. `wound`: where it was last struck, at rest, and how wide. `hot`: the flash there, a frame or two. `soak`: 0 to 1, how much blood is on it. `wet`: 1 fresh, 0 dry. */
export interface Gore { lost: number[]; wound: Vector4; hot: number; soak: number; /** How far the soaking is on its way to. */ want?: number; wet: number; cuts: Cuts; /** Cuts that stand open. */ gash?: Gash[] }
export const gore = (cuts: Cuts): Gore => ({ lost: [0, 0, 0, 0, 0, 0], wound: new Vector4(0, 0, 0, 0), hot: 0, soak: 0, wet: 1, cuts });
const CLEAN = gore(TEE), of = (o: Object3D | null | undefined): Gore => (o?.userData.gore as Gore | undefined) ?? CLEAN;
const TILT = 0.32, tiltOf = (c: Cuts) => c.tilt ?? TILT;
/** The highest and lowest a blade may go through the middle of the trunk, and the steepest: the shoulders and the hips stay whole. */
const HIGH = 1.33, LOW = 0.98, STEEP = 0.95;
/** Lays the cut through this trunk where the steel is. `a`, `b`: two points of the edge's own plane, at rest, on either side of the body's middle. Only for one still whole there. */
export function slant(g: Gore, ax: number, ay: number, bx: number, by: number) { if (g.lost[5]) return; const s = wideOf(g.cuts), k = Math.abs(ax - bx) > 1e-4 ? (ay - by) / (ax - bx) : 0, t = Math.max(-STEEP, Math.min(STEEP, -k)), y = ay + t * ax; g.cuts = { ...g.cuts, waist: Math.max(LOW * s, Math.min(HIGH * s, y)), tilt: t }; }
/** How far inside a part a point at rest lies; below 0 it belongs to what stays. The shader's `beyond` says the same. */
export function inside(part: number, x: number, y: number, z: number, c: Cuts): number {
  const a = Math.abs(x), s = part === 1 || part === 3 ? -1 : 1, [nx, ny] = c.along, arm = (side: number) => Math.min(a * nx + y * ny - c.arm, 0.3 - Math.abs(y * nx - a * ny - c.axis), side ? x * side : 9);
  switch (part) { case 0: { const lean = c.lean ?? LEAN, up = y - c.neck; /* Wider the higher it is: horns and ears go with the head, shoulders stay. */ return Math.min(up + x * 0.3 + z * lean, 0.2 * wideOf(c) - a + Math.max(0, up - 0.06) * 1.2 + Math.max(0, -lean), lean < 0 ? up - z * 0.8 + 0.09 : 9); } case 1: case 2: return arm(s); case 3: case 4: return Math.min(c.leg - y + x * s * 0.35, x * s); default: return Math.max(y - c.waist + x * tiltOf(c), arm(0)); }
}
type F = Node<'float'>; type V = Node<'vec3'>; type V4 = Node<'vec4'>;
const ramp = (a: number, b: number, x: F) => { const t = x.sub(a).div(b - a).clamp(0, 1); return t.mul(t).mul(t.mul(-2).add(3)); };
const FRESH = vec3(0.046, 0.0016, 0.0018), DRY = vec3(0.017, 0.0032, 0.0026);
/** For a body's material: what is gone from it, and how blood changes the rest. `hero`: it gathers on the arms, the breast, the edge of the hood and the hem. */
export interface Bled { A: V; L: V; C: V4; N: V4; W: V4; H: V; /** The lean of the neck's cut. */ T?: F }
/** What a body writes where a wall writes one, so that the picture can tell flesh from stone. */
export const FIGURE = 0.5;
/** `from`: where a body's losses and wounds are read. Left out, from the object itself. */
export function bloodied(g: V, hero = false, from?: Bled) {
  const n3 = (f: (x: Gore) => number[]) => uniform(new Vector3()).onObjectUpdate(({ object }, self) => { const v = f(of(object)); self.value.set(v[0], v[1], v[2]); }), n4 = (f: (x: Gore) => number[]) => uniform(new Vector4()).onObjectUpdate(({ object }, self) => { const v = f(of(object)); self.value.set(v[0], v[1], v[2], v[3]); });
  const own = (): Bled => { const A = n3(x => x.lost), L = n3(x => [x.lost[3], x.lost[4], x.lost[5]]), C = n4(x => [x.cuts.neck, x.cuts.waist, x.cuts.leg, x.cuts.axis]), N = n4(x => [...x.cuts.along, x.cuts.arm, tiltOf(x.cuts)]), W = uniform(new Vector4()).onObjectUpdate(({ object }, self) => { self.value.copy(of(object).wound); }), H = n3(x => [x.hot, x.soak, x.wet]), T = uniform(LEAN).onObjectUpdate(({ object }) => of(object).cuts.lean ?? LEAN); return { A, L, C, N, W, H, T } as unknown as Bled; }, { A, L, C, N, W, H, T = float(LEAN) as unknown as F } = from ?? own(), up = g.y.sub(C.x);
  const a = g.x.abs(), reach = min(a.mul(N.x).add(g.y.mul(N.y)).sub(N.z), float(0.3).sub(g.y.mul(N.x).sub(a.mul(N.y)).sub(C.w).abs()));
  const parts: [F, F][] = [[A.x, min(min(up.add(g.x.mul(0.3)).add(g.z.mul(T)), C.x.div(TEE.neck).max(1).mul(0.2).sub(a).add(up.sub(0.06).max(0).mul(1.2)).add(T.negate().max(0))), up.sub(g.z.mul(0.8)).add(0.09).add(T.max(0).mul(99)))], [A.y, min(reach, g.x.negate())], [A.z, min(reach, g.x)], [L.x, min(C.z.sub(g.y).sub(g.x.mul(0.35)), g.x.negate())], [L.y, min(C.z.sub(g.y).add(g.x.mul(0.35)), g.x)], [L.z, max(g.y.sub(C.y).add(g.x.mul(N.w)), reach)]];
  const all = (f: (flag: F, d: F) => F) => parts.map(([k, d]) => f(k, d)).reduce((x, y) => max(x, y)), short = A.abs().dot(vec3(1)).add(L.abs().dot(vec3(1))), torn = short.greaterThan(0), struck = W.w.greaterThan(0.001);
  // The edge is torn by a finger's breadth, not ruled. A whole body, and one with no blood on it, are spared all of this.
  const here = onlyIf(torn, bool(true) as unknown as Node<'bool'>, () => { const tear = speck(g.mul(38)).x.mul(0.012); return all((k, d) => k.mul(d.add(tear.mul(k.abs())))).lessThanEqual(0.0005) as unknown as Node<'bool'>; });
  const hurt = () => g.sub(W.xyz).mul(vec3(1, 0.8, 1)).length().div(W.w.max(0.001));
  /** How much blood, how thick, how much raw flesh; and in the last both how fresh (whole steps) and how blotched (what is left over). */
  const paint = onlyIf(short.add(H.y.sub(0.05).max(0)).add(W.w).greaterThan(0.001) as unknown as Node<'bool'>, vec4(0, 0, 0, 0) as unknown as V4, () => {
    const low = speck(g.mul(vec3(13, 6, 13))).toVar(), high = speck(g.mul(vec3(43, 18, 43))).toVar(), blot = low.x.mul(0.6).add(high.x.mul(0.4)).mul(0.5).add(0.5).toVar(), runs = speck(g.mul(vec3(46, 3.2, 46))).x.mul(0.5).add(0.5).toVar();
    const lip = all((k, d) => k.abs().mul(ramp(0.028, 0.004, d.abs()))), /* From a cut, as from a wound, it creeps: how far is told by how much he has lost. */ creep = H.y.mul(0.5).add(0.04), near = all((k, d) => k.abs().mul(d.abs().div(creep).oneMinus().clamp(0, 1))).toVar(), inner = all((k, d) => k.abs().mul(ramp(0.3, 0.2, d.abs()))), on = struck.select(float(1), float(0));
    const spread = H.y.mul(2.4).add(0.25).min(1), gash = ramp(1, 0.25, hurt().div(spread).add(blot.sub(0.5).mul(0.9))).mul(on), below = ramp(0.42, 0.62, runs).mul(ramp(1.6, 0.3, g.x.sub(W.x).abs().add(g.z.sub(W.z).abs().mul(0.5)).div(W.w.max(0.001)))).mul(ramp(-1, 0, g.y.sub(W.y).div(H.y.mul(1.3).add(0.06)))).mul(ramp(0.02, -0.08, g.y.sub(W.y))).mul(on);
    const where = hero ? ramp(0.42, 0.66, a).mul(0.5).add(ramp(0.05, -0.12, g.z).mul(0.22)).add(ramp(1.62, 1.72, g.y).mul(0.12)).add(ramp(0.55, 0.15, g.y).mul(0.3)).add(0.12) : float(0.3);
    // On Dante it is other men's, and lands anywhere. On a foe it is his own: it spreads from the wound, faster down than up, with a ragged shore.
    const off = g.sub(W.xyz), far = off.mul(vec3(1.15, off.y.lessThan(0).select(float(0.55), float(1.3)), 0.8)).length().add(blot.sub(0.5).mul(0.3)).add(runs.sub(0.5).mul(off.y.lessThan(0).select(float(0.42), float(0.14))));
    const splash = hero ? ramp(0.02, 0.16, H.y.mul(where.add(0.5)).sub(blot.mul(0.95)).add(runs.sub(0.5).mul(0.16))) : ramp(0.06, -0.02, far.sub(H.y.mul(0.62))).mul(on), much = max(max(gash, below), max(ramp(0.3, 0.62, near.mul(0.95).add(blot.mul(0.5)).sub(0.22)).mul(near.greaterThan(0.001).select(float(1), float(0))), splash)).clamp(0, 1).toVar(), wet = max(H.z, max(lip, gash)).clamp(0, 1).toVar();
    // Cloth drinks it and stays dull. It shines only where it lies thick and has not dried: in clots, never over the whole of him.
    const pool = low.y.mul(0.65).add(high.y.mul(0.35)).mul(0.5).add(0.5), clot = ramp(hero ? 0.6 : 0.52, hero ? 0.7 : 0.66, pool).mul(ramp(0.55, 0.95, much)).mul(ramp(0.35, 0.9, wet)).max(gash.mul(hero ? 0 : 0.8)), raw = max(lip, frontFacing.select(float(0), inner));
    return vec4(much, clot, raw, wet.mul(63).floor().add(blot.clamp(0, 0.999))) as unknown as V4;
  }).toVar() as unknown as V4;
  const G = hero || from ? null : gashed(g, o => of(o).gash), much = (G ? max(paint.x, G.lip) : paint.x) as unknown as F, clot = paint.y, raw = (G ? max(paint.z, G.lip.mul(G.lip)) : paint.z) as unknown as F, wet = paint.w.floor().div(63), blot = paint.w.fract(), cloth = mix(DRY, FRESH, wet).mul(blot.mul(0.7).add(0.65)).mul(hero ? 0.62 : 1.15), meat = mix(vec3(0.075, 0.004, 0.004), vec3(0.018, 0.0008, 0.001), ramp(0.35, 0.7, blot));
  return {
    here, colour: (c: V): V => { const q = mix(mix(c, cloth, much.mul(hero ? clot.mul(0.25).add(0.62) : float(0.97))), meat, raw) as unknown as V; return G ? mix(q, G.colour, G.isOpen) as unknown as V : q; }, /** Null where the surface has none of its own. */ normal: G?.normal ?? null, rough: (r: F): F => mix(mix(mix(r, max(r, float(0.88)), much), float(hero ? 0.36 : 0.58), clot), float(0.32), G ? max(raw, G.isOpen) : raw), /* On a foe it throws back light as metal does, in its own red: the white sheen of other wet things would turn it pink under a near lamp. */ metal: (k: F): F => hero ? k.mul(much.oneMinus()).mul(raw.oneMinus()) : G ? mix(mix(k, float(0.6), max(much, raw)), G.bone.oneMinus().mul(0.55), G.isOpen) as unknown as F : mix(k, float(0.6), max(much, raw)),
    /** Light at the wound and nowhere else. */ flash: vec3(1, 0.42, 0.24).mul(H.x).mul(ramp(0.1, 0.015, g.sub(W.xyz).length())).mul(0.9),
  };
}
/** A blade is a mirror, and in a dark wood it mirrors nothing and turns into a black bar. As a photographer hangs a white cloth over a knife, a pale sky is always there for it to catch: soft on the flat, which flashes as it turns, and hard on the honed edge. */
function whetted(tone: V, rough: F): V {
  const x = positionLocal.x.abs().mul(0.482), along = positionLocal.z.mul(-0.482).add(0.35), on = ramp(0.13, 0.17, along as unknown as F), wide = mix(float(0.0235), float(0.0135), along.sub(0.13).div(0.62).clamp(0, 1)), edge = ramp(0.72, 0.97, x.div(wide) as unknown as F).max(ramp(0.76, 0.83, along as unknown as F));
  const sky = ramp(-0.15, 0.95, reflectVector.y as unknown as F).pow(2);
  return tone.mul(vec3(0.62, 0.72, 0.86)).mul(sky.mul(0.27).mul(rough.oneMinus()).add(edge.mul(0.24))).mul(on) as unknown as V;
}
const steels = new Map<MeshStandardMaterial, MeshStandardNodeMaterial>();
/** Four and a half millimetres of steel seen edge-on from five metres are less than a point of the picture, and the sword goes out of his hand. The flat is thickened with distance until its edge is always about two points wide; full on, nobody can tell. */
const stout = () => positionLocal.mul(vec3(1, select(positionLocal.z.lessThan(0.48), cameraPosition.distance(modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz).mul(0.5).clamp(1, 4), 1), 1));
/** Lets a weapon carry blood. Its `userData.gore` says how much. */
export function bloodyWeapon(o: Object3D) {
  o.traverse(q => { const w = q as Mesh; if (!w.isMesh) return; const src = w.material as MeshStandardMaterial; if ((src as unknown as { isNodeMaterial?: boolean }).isNodeMaterial) return; let m = steels.get(src);
    if (!m) { m = new MeshStandardNodeMaterial(); m.side = src.side; m.normalMap = src.normalMap; m.normalScale.copy(src.normalScale); m.envMapIntensity = src.envMapIntensity; const H = uniform(new Vector3()).onObjectUpdate(({ object }, self) => { const x = of(object); self.value.set(x.hot, x.soak, x.wet); }), p = positionLocal, k = onlyIf(H.y.greaterThan(0.001) as unknown as Node<'bool'>, float(0) as unknown as F, () => { const n = speck(p.mul(vec3(30, 30, 9)) as unknown as V).x.mul(0.6).add(speck(p.mul(70) as unknown as V).y.mul(0.4)).mul(0.5).add(0.5); return ramp(0, 0.14, H.y.mul(1.05).sub(n) as unknown as F) as unknown as F; }).toVar(), tone = src.map ? texture(src.map, uv()).rgb : vec3(1);
      m.colorNode = mix(tone.mul(uniform(src.color)), mix(DRY, FRESH, H.z), k.mul(0.95)); m.roughnessNode = mix(src.roughnessMap ? texture(src.roughnessMap, uv()).g.mul(src.roughness) : float(src.roughness), mix(float(0.55), float(0.16), H.z), k); m.metalnessNode = (src.metalnessMap ? texture(src.metalnessMap, uv()).b.mul(src.metalness) : float(src.metalness)).mul(k.mul(0.9).oneMinus()); if (src.name === 'sword') m.emissiveNode = whetted(tone as unknown as V, (src.roughnessMap ? texture(src.roughnessMap, uv()).g : float(0.5)) as unknown as F).mul(k.oneMinus()); if (src.name === 'sword') m.positionNode = stout(); steels.set(src, m); }
    w.material = m; });
}

// --- what comes off --------------------------------------------------------------
/** The bone a cut goes through, by both sets of names; the point a part turns about, and the bone that carries it; how wide the cut is, x and z; half its length and its thickness. */
const SPOTS: Record<Lost, { cut: [string, number]; at: (c: Cuts) => V3; mid: [string, number]; hub: (c: Cuts) => V3; wide: [number, number]; long: number; thick: number; up: number }> = {
  head: { cut: ['Neck2', B.neck], at: c => ({ x: 0, y: c.neck, z: -0.02 }), mid: ['Head', B.head], hub: c => ({ x: 0, y: c.neck + 0.14 * wideOf(c), z: -0.04 }), wide: [0.062, 0.07], long: 0.06, thick: 0.1, up: 1 },
  ...Object.fromEntries((['L', 'R'] as const).flatMap((s, i) => { const k = i ? 1 : -1, out = (d: number) => (c: Cuts): V3 => { const [x, y] = c.along, u = c.arm + d; return { x: k * (x * u - y * c.axis), y: y * u + x * c.axis, z: -0.02 }; }; return [
    [`arm${s}`, { cut: [i ? 'RightArm' : 'LeftArm', B.arm[i]], at: out(0), mid: [i ? 'RightForeArm' : 'LeftForeArm', B.fore[i]], hub: (c: Cuts) => out(0.22 * wideOf(c))(c), wide: [0.058, 0.058], long: 0.22, thick: 0.055, up: 0.5 }],
    [`leg${s}`, { cut: [i ? 'RightLeg' : 'LeftLeg', B.thigh[i]], at: (c: Cuts) => ({ x: k * 0.104 * wideOf(c), y: c.leg + 0.03, z: -0.01 }), mid: [i ? 'RightShin' : 'LeftShin', B.shin[i]], hub: (c: Cuts) => ({ x: k * 0.104 * wideOf(c), y: c.leg - 0.3 * wideOf(c), z: -0.01 }), wide: [0.085, 0.09], long: 0.3, thick: 0.07, up: 0.35 }]]; })) as Record<'armL' | 'armR' | 'legL' | 'legR', never>,
  half: { cut: ['Spine1', B.spine], at: c => ({ x: 0, y: c.waist, z: -0.02 }), mid: ['Chest', B.chest], hub: c => ({ x: 0, y: c.waist + 0.26 * wideOf(c), z: -0.02 }), wide: [0.15, 0.115], long: 0.28, thick: 0.13, up: 0.55 },
};
/** A thick neck is held by the breast: hung from the neck's own bone, its raw end would swing away from the hide round it as he falls. */
const cutOf = (S: { cut: [string, number]; long: number }, c: Cuts): [string, number] => c.collar && S === SPOTS.head ? ['Chest', B.chest] : S.cut;
/** How each make stands at rest, for finding where a point at rest is now. */
interface Rest { inv: Matrix4[]; index: (n: [string, number]) => number }
interface Piece {
  part: number; hold: Group; mesh: SkinnedMesh; sword: Object3D | null; gore: Gore; p: Vector3; v: Vector3; q: Quaternion; w: Vector3; axis: Vector3; t: number; /** Seconds it still hangs together, while the steel is in it. */ wait: number; rest: boolean; bounced: number; /** Where the cut is and which way it faces, in the piece's own space. */ wound: Matrix4; look: { glow: Color; dissolve: number; edge: number; heat: number; frost?: number }; bleed: number;
  /** Which way its middle bone stood as it came off, and who has hold of it. */ was: Quaternion; kept: Kept | null; /** Seconds it has gone its own way, in the air or in a hand. */ apart: number; from: SkinnedMesh | null; /** Whose weight moves it, and where its raw end and its sword sit on the bones that carry them. */ doll: Doll | null; end: Matrix4; hilt: Matrix4; /** Bones with no weight of their own, a grip or a rag, against the middle one. */ along: [number, Matrix4][];
}
/** A piece in somebody's hand: where its middle is in the world, and which way it is turned from how it stands at rest. */
export interface Kept { p: Vector3; q: Quaternion; /** 0 to 1: how far it has come to the hand. */ w: number; /** When let go. */ v: Vector3; free: boolean; /** Set when it is taken hold of: its middle, how its middle bone stood, and the grip of the sword still in its fist, all as they were when it came off. */ at?: Vector3; was?: Quaternion; hilt?: { p: Vector3; q: Quaternion } }
interface Kit { /** What this make can lose at all. */ only: readonly Lost[]; rest: Rest; pieces: Piece[]; cuts: Cuts }
/** A body that has lost something, for as long as it is seen. */
interface Stump { mesh: SkinnedMesh; kit: Kit; part: number; cuts: Cuts }
const m1 = new Matrix4(), m2 = new Matrix4(), m3 = new Matrix4(), v1 = new Vector3(), v2 = new Vector3(), q1 = new Quaternion(), q2 = new Quaternion(), ONE = new Vector3(1, 1, 1), NIL = new Matrix4().makeScale(0, 0, 0), UP = new Vector3(0, 1, 0);
const LIFE = 24, CAPS = 96, SHARE: Record<Lost, number> = { head: 4, armL: 1, armR: 3, legL: 3, legR: 0, half: 2 };
/** Everything that has been cut off, and the raw end of every cut. */
export class Severed {
  caps: InstancedMesh; private kits = new Map<BufferGeometry, Kit>(); private flying: Piece[] = []; private stumps: Stump[] = []; private scene: Scene; private warm = 4;
  /** What came off strikes the ground: `heavy` for half a man, less for a limb; `hard` 0 to 1. */ onLand: (p: V3, hard: number, heavy: number) => void = () => {}; /** A cut end struck the ground, or bleeds as it flies. */ onBleed: (p: V3, v: V3, hard: number) => void = () => {}; ground: (x: number, z: number, y: number) => number = () => 0; wall: (a: V3, b: V3) => number = () => 1;
  constructor(scene: Scene) { this.scene = scene; this.caps = new InstancedMesh(endOf(), rawFlesh(), CAPS); this.caps.frustumCulled = false; this.caps.castShadow = false; for (let i = 0; i < CAPS; i++) this.caps.setMatrixAt(i, NIL); scene.add(this.caps); }
  /** Make ready everything that a body of this make can lose. Call for each at load; the second of a kind costs nothing. */
  ready(mesh: SkinnedMesh, blade: Object3D | null, only: readonly Lost[] = PARTS) {
    const g = mesh.geometry as BufferGeometry; if (this.kits.has(g) || !g.getAttribute('grain') || !g.index) return; const names = new Map(mesh.skeleton.bones.map((b, i) => [b.name, i])), tee = names.has('Neck2'), own = mesh.userData.rest as Record<string, [number, number, number]> | undefined, cuts = (mesh.userData.gore as Gore | undefined)?.cuts ?? (tee ? TEE : SLOPE), rest = (n: string) => own?.[n] ?? REST[n] ?? [0, 0, 0], gr = g.getAttribute('grain'), ix = g.index.array;
    // At rest every recorded bone stands unturned, so its place there is enough; the hand-built keep theirs in metres already.
    const inv = mesh.skeleton.bones.map((_, i) => tee ? (([x, y, z]) => new Matrix4().makeTranslation(-x, -y, -z))(rest(mesh.skeleton.bones[i].name)) : mesh.skeleton.boneInverses[i]), kit: Kit = { only, cuts, pieces: [], rest: { inv, index: n => tee ? names.get(n[0]) ?? 0 : n[1] } };
    PARTS.forEach((name, part) => {
      if (!SHARE[name] || !only.includes(name)) return; const keep: number[] = [], wide = { ...cuts, waist: LOW * wideOf(cuts), tilt: 0 }, d = (i: number) => { const x = gr.getX(i), y = gr.getY(i); return inside(part, x, y + (part === 5 ? Math.abs(x) * STEEP : 0), gr.getZ(i), part === 5 ? wide : cuts); }; for (let i = 0; i < ix.length; i += 3) if (Math.max(d(ix[i]), d(ix[i + 1]), d(ix[i + 2])) > -0.03) keep.push(ix[i], ix[i + 1], ix[i + 2]); if (!keep.length) return;
      const sub = new BufferGeometry(); for (const k of Object.keys(g.attributes)) sub.setAttribute(k, g.attributes[k]); sub.setIndex(new BufferAttribute(new Uint32Array(keep), 1));
      for (let n = 0; n < SHARE[name]; n++) {
        const own = gore(cuts), look = { glow: new Color(0), dissolve: 0, edge: 0, heat: 0 }; own.lost[part] = -1; own.soak = 0.22; const s = new SkinnedMesh(sub, mesh.material), bones = mesh.skeleton.bones.map(b => { const q = new Bone(); q.name = b.name; return q; }); s.bindMode = 'detached'; s.bind(new Skeleton(bones, mesh.skeleton.boneInverses), mesh.bindMatrix.clone()); s.userData.look = look; s.userData.gore = own; s.castShadow = s.receiveShadow = true; s.boundingSphere = new Sphere(new Vector3(), 1e3); s.frustumCulled = false; s.matrixAutoUpdate = false; s.matrix.copy(mesh.bindMatrix);
        const hold = new Group(); hold.add(s); hold.position.y = -50; let sword: Object3D | null = null; if (blade && (name === 'armR' || name === 'half')) { sword = blade.clone(); sword.matrixAutoUpdate = false; hold.add(sword); } this.scene.add(hold);
        kit.pieces.push({ part, hold, mesh: s, sword, gore: own, look, p: new Vector3(), v: new Vector3(), q: new Quaternion(), w: new Vector3(), axis: new Vector3(0, 1, 0), t: LIFE + 9, wait: 0, rest: true, bounced: 0, wound: new Matrix4(), bleed: 0, was: new Quaternion(), kept: null, apart: 0, from: null, doll: null, end: new Matrix4(), hilt: new Matrix4(), along: [] });
      }
    }); this.kits.set(g, kit);
  }
  /** Where a point at rest is on a living body now: a frame there, y along the bone out of the cut. */
  private spot(mesh: SkinnedMesh, kit: Kit, bone: [string, number], at: V3, out: Matrix4) { const i = kit.rest.index(bone); return out.multiplyMatrices(m3.multiplyMatrices(mesh.skeleton.bones[i].matrixWorld, kit.rest.inv[i]), m2.makeTranslation(at.x, at.y, at.z)); }
  /** Opens his trunk where the steel is. `p`: a point of the edge. `v`: the way it goes. `out`: from him to whoever holds it. All in the world. `k`: how heavy, 0 to 1. */
  gash(mesh: SkinnedMesh, p: Vector3, v: Vector3, out: Vector3, k: number, thrust: boolean): Gash | null {
    const kit = this.kits.get(mesh.geometry), own = mesh.userData.gore as Gore | undefined, gr = mesh.geometry.getAttribute('grain') as BufferAttribute | undefined; if (!kit || !own || !gr || own.lost[5]) return null; mesh.updateWorldMatrix(true, false); const c = own.cuts, s = wideOf(c), j = kit.rest.index(SPOTS.half.mid); mesh.skeleton.bones[j].updateWorldMatrix(true, false);
    const back = m1.multiplyMatrices(mesh.skeleton.bones[j].matrixWorld, kit.rest.inv[j]).invert(), q = p.clone().applyMatrix4(back), n = out.clone().transformDirection(back); n.y *= 0.25; n.normalize(); const l = v.clone().transformDirection(back); l.addScaledVector(n, -l.dot(n)); if (l.lengthSq() < 0.01 || thrust) l.set(0, 1, 0).addScaledVector(n, -n.y); l.normalize();
    // The steel may meet him at the arm or beside him: the mouth is on his trunk, as near to there as it goes.
    q.y = Math.max(c.waist - 0.03 * s, Math.min(c.neck - 0.2 * s, q.y)); const side = v1.set(n.z, 0, -n.x).normalize().clone(), a = Math.max(-0.07 * s, Math.min(0.07 * s, q.dot(side))); q.set(side.x * a, q.y, side.z * a - 0.02); const t = skinAt(gr, q, n, (x, y, z) => inside(1, x, y, z, c) > -0.02 || inside(2, x, y, z, c) > -0.02); if (t === null) return null;
    const z = sizeOf(k, thrust), G: Gash = { at: q.addScaledVector(n, t), n, l, long: z.long * s, wide: z.wide * s, deep: z.deep * s }; own.gash = [...(own.gash ?? []), G].slice(-MOST); return G;
  }
  /** Turns the cut that is about to go through this trunk into the plane the steel moves in. `p`: a point of the edge in the body. `b`: along the blade. `v`: the way it goes. All in the world. */
  steer(mesh: SkinnedMesh, p: Vector3, b: Vector3, v: Vector3) {
    const kit = this.kits.get(mesh.geometry), own = mesh.userData.gore as Gore | undefined; if (!kit || !own || !kit.only.includes('half')) return; mesh.updateWorldMatrix(true, false); const j = kit.rest.index(SPOTS.half.cut); mesh.skeleton.bones[j].updateWorldMatrix(true, false);
    const back = m1.multiplyMatrices(mesh.skeleton.bones[j].matrixWorld, kit.rest.inv[j]).invert(), r = p.clone().applyMatrix4(back), n = b.clone().cross(v).transformDirection(back); if (n.y < 0) n.negate(); const up = Math.max(n.y, 0.12), y = (x: number) => r.y - (n.x * (x - r.x) - n.z * r.z) / up; slant(own, -0.12, y(-0.12), 0.12, y(0.12));
  }
  /** Takes parts off a drawn body. `push`: metres a second along the blade's way. Returns where the blood comes from, and which way. */
  cut(mesh: SkinnedMesh, lost: readonly Lost[], push: V3, rand: () => number, blade: Object3D | null, wait = 0): { p: V3; d: V3 }[] {
    const kit = this.kits.get(mesh.geometry), own = mesh.userData.gore as Gore | undefined; if (!kit || !own) return []; const out: { p: V3; d: V3 }[] = []; mesh.updateWorldMatrix(true, false); for (const b of mesh.skeleton.bones) b.updateWorldMatrix(true, false);
    for (const name of lost) {
      const part = PARTS.indexOf(name), S = SPOTS[name], C = own.cuts; if (own.lost[part] || !kit.only.includes(name)) continue; own.lost[part] = 1; this.stumps.push({ mesh, kit, part, cuts: C }); this.spot(mesh, kit, cutOf(S, C), S.at(C), m1); const from = new Vector3().setFromMatrixPosition(m1), dir = faceOf(part, C, v1).transformDirection(m1).clone(); out.push({ p: { x: from.x, y: from.y, z: from.z }, d: { x: dir.x, y: dir.y, z: dir.z } });
      const has = name === 'armR' || name === 'half', fist = has && blade ? mesh.skeleton.bones.find(b => b.name === 'RightHand') : null; /* What he has let fall lies where it fell, and does not fly off with the arm. */ let gone = has; if (fist && blade) { blade.updateWorldMatrix(true, false); gone = v1.setFromMatrixPosition(blade.matrixWorld).distanceTo(v2.setFromMatrixPosition(fist.matrixWorld)) < 0.5; } const all = kit.pieces.filter(q => q.part === part), P = all.reduce<Piece | null>((a, b) => !a || b.t > a.t ? b : a, null); if (!P) { if (gone && blade) blade.visible = false; continue; }
      const c = P.p.setFromMatrixPosition(this.spot(mesh, kit, S.mid, S.hub(kit.cuts), m2)), back = new Matrix4().makeTranslation(-c.x, -c.y, -c.z); P.mesh.skeleton.bones.forEach((b, i) => { b.matrixWorld.multiplyMatrices(back, mesh.skeleton.bones[i].matrixWorld); });
      P.gore.cuts = C; P.gore.gash = own.gash; if (name === 'half') for (let i = 0; i < 3; i++) P.gore.lost[i] = own.lost[i] === 1 ? 1 : 0; // An arm that went before does not grow again on what goes now.
      P.from = mesh; P.mesh.material = mesh.material; /* as it looks now: a rival wears another skin on the same body */ P.kept = null; m2.copy(mesh.skeleton.bones[kit.rest.index(S.mid)].matrixWorld).decompose(v2, P.was, v1); P.wound.copy(back).multiply(m1.multiply(turn(part, C, -1, S.wide))); P.axis.copy(c).sub(from).normalize(); if (P.sword && blade) { blade.updateWorldMatrix(true, false); P.sword.visible = gone && (name === 'armR' || own.lost[2] !== 1); P.sword.matrix.multiplyMatrices(back, blade.matrixWorld); } if (gone && blade) blade.visible = false;
      const k = name === 'half' ? 0.62 : name === 'head' ? 1.15 : 1; P.v.set(push.x * k + (rand() - 0.5) * 1.2, Math.max(0, push.y) * k + (name === 'half' ? 1.5 : 3.1 + rand() * 1.6) * (0.6 + S.up * 0.4) * Math.max(0, 1 + Math.min(0, push.y)) /* a stroke that goes down lets it drop */, push.z * k + (rand() - 0.5) * 1.2); P.q.identity();
      /* An arm with the sword still in its fist is long and heavy: it turns over once and comes down, where a bare one whirls. */ const armed = !!P.sword?.visible && name === 'armR';
      // It turns about the line across its flight, as a thing struck off does, and not about any axis.
      P.w.set(P.v.z, 0, -P.v.x).normalize().multiplyScalar(name === 'half' ? 3.6 : armed ? 4 + rand() * 2 : 9 + rand() * 6); P.w.y += (rand() - 0.5) * (armed ? 2 : 7); P.t = 0; P.apart = 0; P.wait = wait; P.doll = null; P.rest = false; P.bounced = 0; P.bleed = 0; P.look.dissolve = 0; const was = mesh.userData.look as { glow: Color; frost?: number } | undefined; if (was) { P.look.glow.copy(was.glow); P.look.frost = was.frost ?? 0; } if (!this.flying.includes(P)) this.flying.push(P);
    }
    return out;
  }
  /** Somebody takes hold of what came off this body: from now on it is where `k` says, until `k.free`. False while there is no such piece. */
  keep(mesh: SkinnedMesh, part: Lost, k: Kept): boolean { const P = this.flying.filter(q => q.from === mesh && PARTS[q.part] === part).sort((a, b) => a.t - b.t)[0]; if (!P) return false; P.kept = k; k.at = P.p.clone(); if (P.sword) { k.hilt = { p: new Vector3(), q: new Quaternion() }; P.sword.matrix.decompose(k.hilt.p, k.hilt.q, v1); } k.was = P.was.clone(); return true; }
  /** Whole again, after a return to the last checkpoint. */
  mend(mesh: SkinnedMesh, blade: Object3D | null) { const g = mesh.userData.gore as Gore | undefined; if (g) g.gash = undefined; if (!g || !g.lost.some(Boolean)) return; g.lost.fill(0); g.cuts = this.kits.get(mesh.geometry)?.cuts ?? g.cuts; g.soak = 0; g.wound.w = 0; this.stumps = this.stumps.filter(s => s.mesh !== mesh); if (blade) blade.visible = true; }
  /** Raw ends on bodies that others keep. */ laid: ((put: (m: Matrix4) => void) => void) | null = null;
  /** An end that went with the half it was on. */
  private bare(s: { mesh: SkinnedMesh; part: number }) { const l = (s.mesh.userData.gore as Gore | undefined)?.lost; return !!l && l[PARTS.indexOf('half')] === 1 && (['head', 'armL', 'armR'] as Lost[]).includes(PARTS[s.part]); }
  /** Every raw end on this body as it is now. */
  ends(mesh: SkinnedMesh): Matrix4[] { return this.stumps.filter(s => s.mesh === mesh && !this.bare(s)).map(s => { const S = SPOTS[PARTS[s.part]]; this.spot(mesh, s.kit, cutOf(S, s.cuts), S.at(s.cuts), m1); return new Matrix4().multiplyMatrices(m1, turn(s.part, s.cuts, 1, S.wide)); }); }
  /** The end of a cut on a body still standing or falling: where it is now and which way it points. False when it has gone. */
  stump(mesh: SkinnedMesh, part: number, p: V3, d: V3): boolean { const s = this.stumps.find(q => q.mesh === mesh && q.part === part); if (!s || this.bare(s)) return false; const S = SPOTS[PARTS[part]]; this.spot(mesh, s.kit, cutOf(S, s.cuts), S.at(s.cuts), m1); v2.setFromMatrixPosition(m1); faceOf(part, s.cuts, v1).transformDirection(m1); p.x = v2.x; p.y = v2.y; p.z = v2.z; d.x = v1.x; d.y = v1.y; d.z = v1.z; return true; }
  update(dt: number) {
    const warm = this.warm > 0; if (warm) this.warm--; let n = 0;
    for (const kit of this.kits.values()) for (const P of kit.pieces) if (P.t > LIFE) P.hold.visible = warm;
    for (const P of this.flying) {
      P.t += dt; if (P.t > LIFE) continue; P.hold.visible = true; P.mesh.castShadow = !P.rest; P.gore.wet = Math.max(0.15, 1 - P.t / 20);
      if (P.kept) this.carried(P, dt); else if (this.fallen(P)) { this.lies(P, dt); if (n < CAPS) this.caps.setMatrixAt(n++, m1.copy(P.wound)); continue; } else if (P.wait > 0) P.wait -= dt; else { P.apart += dt; if (!P.rest) this.fly(P, dt); } P.hold.position.copy(P.p); P.hold.position.y -= 0.4 * Math.max(0, (P.t - LIFE + 2.2) / 2.2) ** 2; P.hold.quaternion.copy(P.q); P.hold.updateMatrixWorld(true); if (n < CAPS) this.caps.setMatrixAt(n++, m1.multiplyMatrices(P.hold.matrixWorld, P.wound));
    }
    this.flying = this.flying.filter(P => P.t <= LIFE); this.stumps = this.stumps.filter(s => s.mesh.parent && shown(s.mesh));
    for (const s of this.stumps) { const l = s.mesh.userData.look as { dissolve: number } | undefined; if (n >= CAPS || l && l.dissolve > 0.3 || this.bare(s)) continue; const S = SPOTS[PARTS[s.part]]; this.spot(s.mesh, s.kit, cutOf(S, s.cuts), S.at(s.cuts), m1); this.caps.setMatrixAt(n++, m1.multiply(turn(s.part, s.cuts, 1, S.wide))); }
    this.laid?.(m => { if (n < CAPS) this.caps.setMatrixAt(n++, m); });
    this.caps.count = Math.max(1, n); if (!n) this.caps.setMatrixAt(0, NIL); this.caps.instanceMatrix.needsUpdate = true; this.caps.visible = n > 0 || warm;
  }
  private carried(P: Piece, dt: number) {
    const K = P.kept!; P.apart += dt; if (K.free) { P.kept = null; P.v.copy(K.v); P.w.set(P.v.z, 0, -P.v.x).multiplyScalar(2.4); P.w.x += 1.5; P.rest = false; P.t = Math.min(P.t, 1); P.bounced = 0; return; }
    P.p.lerp(K.p, K.w); P.q.slerp(q1.copy(K.q).multiply(q2.copy(P.was).invert()), K.w); P.t = Math.min(P.t, 2); P.bleed += dt; if (P.bleed > 0.09) { P.bleed = 0; v1.setFromMatrixPosition(m1.multiplyMatrices(P.hold.matrixWorld, P.wound)); this.onBleed(v1, v2.set(0, -1, 0), 0); }
  }
  /** Whether the body it came off has been let go: then so is the piece, by the same rules. But not one that was off long before he fell: a head struck from a kneeling man flew back to his neck as he went limp. */
  private fallen(P: Piece): boolean {
    if (P.doll) return true; const d = P.from?.userData.doll as Doll | undefined, D = FALLEN.now, name = PARTS[P.part]; if (!d || !D || !d.lost.includes(name) || d.age > 0.3 || P.apart > d.age + 0.12) return false; P.doll = d;
    // As it was in the moment of the cut: the piece's own bones still stand so, about `P.p`.
    const mid = P.mesh.skeleton.bones.findIndex(b => b.name === HEAD[name]), hand = P.mesh.skeleton.bones.findIndex(b => b.name === 'RightHand'); P.end.copy(P.mesh.skeleton.bones[mid].matrixWorld).invert().multiply(P.wound); if (P.sword) P.hilt.copy(P.mesh.skeleton.bones[hand].matrixWorld).invert().multiply(P.sword.matrix); P.along = P.mesh.skeleton.bones.flatMap((b, i) => D.named(b.name) < 0 ? [[i, P.mesh.skeleton.bones[mid].matrixWorld.clone().invert().multiply(b.matrixWorld)] as [number, Matrix4]] : []); return true;
  }
  private lies(P: Piece, dt: number) {
    const D = FALLEN.now, d = P.doll!, name = PARTS[P.part], B = P.mesh.skeleton.bones; P.hold.position.set(0, -0.4 * Math.max(0, (P.t - LIFE + 2.2) / 2.2) ** 2, 0); P.hold.quaternion.identity(); P.hold.updateMatrix(); if (!D) return;
    B.forEach(b => { const i = D.named(b.name); if (i >= 0) D.bone(d, i, name, b.matrixWorld); }); const mid = B.find(b => b.name === HEAD[name])!; for (const [i, k] of P.along) B[i].matrixWorld.multiplyMatrices(mid.matrixWorld, k); P.wound.copy(P.hold.matrix).multiply(m1.multiplyMatrices(mid.matrixWorld, P.end)); if (P.sword) P.sword.matrix.multiplyMatrices(B.find(b => b.name === 'RightHand')!.matrixWorld, P.hilt); P.hold.updateMatrixWorld(true);
    v1.setFromMatrixPosition(mid.matrixWorld); const down = -P.v.y; if (dt > 0) P.v.copy(v1).sub(P.p).divideScalar(dt); P.p.copy(v1); if (P.bounced < 1 && down > 1.4 && -P.v.y < down * 0.6) { const g = this.ground(v1.x, v1.z, v1.y + 0.4); if (v1.y - g < 0.45) { P.bounced = 1; this.onLand({ x: v1.x, y: g, z: v1.z }, Math.min(1, down / 6), 1); } } P.rest = D.asleep(d); P.bleed += dt; if (P.t < 0.9 && P.bleed > 0.05 && P.v.lengthSq() > 1) { P.bleed = 0; v2.setFromMatrixPosition(P.wound); this.onBleed(v2, P.v, 0); }
  }
  private fly(P: Piece, dt: number) {
    const S = SPOTS[PARTS[P.part]]; P.v.y -= 15 * dt; v1.copy(P.v).multiplyScalar(dt); const to = { x: P.p.x + v1.x, y: P.p.y + v1.y, z: P.p.z + v1.z }; if (this.wall({ x: P.p.x, y: P.p.y + 0.1, z: P.p.z }, { x: to.x + v1.x * 2, y: P.p.y + 0.1, z: to.z + v1.z * 2 }) < 1) { P.v.x *= -0.3; P.v.z *= -0.3; this.onBleed(P.p, P.v, 1); } else { P.p.x = to.x; P.p.z = to.z; } P.p.y = to.y;
    const a = P.w.length(); if (a > 1e-3) P.q.premultiply(q1.setFromAxisAngle(v2.copy(P.w).divideScalar(a), a * dt)).normalize();
    v2.copy(P.axis).applyQuaternion(P.q); const h = Math.abs(v2.y) * S.long + S.thick * 0.85, g = this.ground(P.p.x, P.p.z, P.p.y + 0.4); P.bleed += dt; if (P.bounced < 1 && P.bleed > 0.05) { P.bleed = 0; this.onBleed(P.p, P.v, 0); }
    if (P.p.y < g + h) {
      const hit = -P.v.y; P.p.y += (g + h - P.p.y) * Math.min(1, dt * 24); if (hit > 0) { if (hit > 2.2) { this.onBleed({ x: P.p.x, y: g, z: P.p.z }, P.v, Math.min(1, hit / 7)); if (P.bounced < 1) this.onLand({ x: P.p.x, y: g, z: P.p.z }, Math.min(1, hit / 7), 0.4); } P.v.y = hit > 1.6 ? hit * 0.3 : 0; P.bounced++; const f = P.part === 0 ? 0.72 : 0.5; P.v.x *= hit > 1.6 ? f : 1; P.v.z *= hit > 1.6 ? f : 1; P.w.multiplyScalar(hit > 1.6 ? 0.55 : 1); }
      // Laid flat by its own weight; a head rolls on.
      const k = Math.exp(-dt * (P.part === 0 ? 2.4 : 6)); P.v.x *= k; P.v.z *= k; P.w.multiplyScalar(Math.exp(-dt * 5)); if (P.part === 0) { const r = 1 / 0.11; P.w.x += (P.v.z * r - P.w.x) * Math.min(1, dt * 14); P.w.z += (-P.v.x * r - P.w.z) * Math.min(1, dt * 14); } else if (Math.abs(v2.y) > 0.04) { v1.crossVectors(v2, UP).normalize().multiplyScalar(-Math.sign(v2.y || 1) * Math.abs(v2.y) * 34 * dt); P.w.sub(v1.multiplyScalar(-1)); }
      if (P.bounced > 2 && P.v.lengthSq() < 0.01 && P.w.lengthSq() < 0.06 || P.t > 6) { P.rest = true; }
    }
  }
  dispose(scene: Scene) { scene.remove(this.caps); this.caps.dispose(); this.caps.geometry.dispose(); for (const k of this.kits.values()) for (const P of k.pieces) { scene.remove(P.hold); P.mesh.skeleton.dispose(); } }
}
const shown = (o: Object3D | null): boolean => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
/** Out of the body, square to the cut. */
function faceOf(part: number, c: Cuts, out: Vector3) { switch (part) { case 0: return out.set(0.25, 1, (c.lean ?? LEAN) * 0.83).normalize(); case 1: return out.set(-c.along[0], c.along[1], 0); case 2: return out.set(c.along[0], c.along[1], 0); case 3: return out.set(-0.3, -1, 0).normalize(); case 4: return out.set(0.3, -1, 0).normalize(); default: return out.set(tiltOf(c), 1, 0).normalize(); } }
function turn(part: number, c: Cuts, way: number, wide: [number, number]) { return m2.compose(v2.set(0, 0, 0), q1.setFromUnitVectors(UP, faceOf(part, c, new Vector3()).multiplyScalar(way)), ONE).multiply(part === 0 && c.collar ? m3.makeScale(c.collar[0], 0.16, c.collar[1]) : m3.makeScale(wide[0] * wideOf(c) * (part === 5 ? Math.hypot(1, tiltOf(c)) / Math.hypot(1, TILT) : 1), 0.1 * wideOf(c), wide[1] * wideOf(c))); }
/** Joints of the recorded bodies at rest: only those a cut asks for. */
const REST: Record<string, [number, number, number]> = { Neck2: [0, 1.56, -0.017], Head: [0, 1.641, -0.052], RightArm: [0.201, 1.461, -0.024], LeftArm: [-0.201, 1.461, -0.024], RightForeArm: [0.411, 1.461, -0.024], LeftForeArm: [-0.411, 1.461, -0.024], LeftLeg: [-0.104, 0.931, -0.007], RightLeg: [0.104, 0.931, -0.007], LeftShin: [-0.104, 0.601, -0.007], RightShin: [0.104, 0.601, -0.007], Spine1: [0, 1.085, -0.022], Chest: [0, 1.385, -0.017] };
/** The end of a cut: a ragged round of muscle a little drawn in, and the bone in it standing proud. Unit wide, y out of the body. */
function endOf(): BufferGeometry {
  const p: number[] = [0, 0.12, 0], c: number[] = [0.12, 0.006, 0.006], ix: number[] = [], N = 18, RINGS: [number, number, number[]][] = [[0.3, 0.15, [0.16, 0.008, 0.007]], [0.62, -0.1, [0.085, 0.003, 0.004]], [0.9, 0.1, [0.2, 0.014, 0.011]], [1.08, -0.12, [0.05, 0.003, 0.003]]], h = (i: number, j: number) => { const s = Math.sin(i * 12.99 + j * 78.2) * 43758.5; return s - Math.floor(s); };
  RINGS.forEach(([r, y, col], j) => { for (let i = 0; i < N; i++) { const a = i / N * 6.2832, k = r * (0.9 + 0.2 * h(i, j)); p.push(Math.cos(a) * k, y + (h(i, j + 9) - 0.5) * 0.5, Math.sin(a) * k); const t = 0.7 + 0.6 * h(i, j + 4); c.push(col[0] * t, col[1] * t, col[2] * t); } });
  for (let i = 0; i < N; i++) { const b = 1 + (i + 1) % N, a = 1 + i; ix.push(0, b, a); for (let j = 0; j < RINGS.length - 1; j++) { const q = j * N; ix.push(a + q, b + q, a + q + N, b + q, b + q + N, a + q + N); } }
  const s = p.length / 3, M = 8; for (const [r, y] of [[0.2, 0], [0.19, 0.55], [0.1, 0.6]] as const) for (let i = 0; i < M; i++) { const a = i / M * 6.2832; p.push(Math.cos(a) * r, y + (y > 0.5 ? (h(i, 30) - 0.5) * 0.2 : 0), Math.sin(a) * r); const w = y > 0.58 ? [0.12, 0.012, 0.01] : [0.36, 0.23, 0.16]; c.push(...w); }
  for (let j = 0; j < 2; j++) for (let i = 0; i < M; i++) { const a = s + j * M + i, b = s + j * M + (i + 1) % M; ix.push(a, a + M, b, b, a + M, b + M); } const o = p.length / 3; p.push(0, 0.42, 0); c.push(0.09, 0.005, 0.005); for (let i = 0; i < M; i++) ix.push(o, s + 2 * M + (i + 1) % M, s + 2 * M + i);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('tone', new BufferAttribute(new Float32Array(c), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
let flesh: MeshStandardNodeMaterial | null = null;
function rawFlesh() { if (flesh) return flesh; const m = flesh = new MeshStandardNodeMaterial({ side: 2, roughness: 0.36, metalness: 0.6 }); /* wet, but it throws back light in its own red, as the blood on him does: a white glint makes glass of it */ m.colorNode = attribute<'vec3'>('tone', 'vec3').mul(vec3(0.42, 0.34, 0.34)); return m; }
