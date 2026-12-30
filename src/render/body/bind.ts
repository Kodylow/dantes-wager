/** Two drawn bodies made to touch. After both have been posed for a frame, this bends their real limbs so that a hand is on what it holds, a blade is where it cuts and a boot is on a back, whoever's pose or recording put them near it.
 *  Everything is said in metres against a frame: the stage of the event, or a bone. Bones are set afresh every frame, so nothing gathers. */
import type { Lost } from '../../sim/types.ts';
import type { Kept } from './sever.ts';
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three/webgpu';

export type P3 = readonly [number, number, number];
/** [second, place x y z, the way it points x y z] */
export type Track = readonly (readonly [number, number, number, number, number, number, number])[];
type Who = 'hero' | 'foe' | 'foe2'; type Limb = `${Who}.${'L' | 'R'}`;
interface Span { from: number; to: number; /** Seconds it takes to close and to let go. */ in?: number; out?: number }
/** `frame` and `on` name `stage`, a bone as `foe.Neck1`, or `hero.blade`: the hilt, with -Z along the steel and up as near the stage's as that allows, for whoever is run through and goes where it goes. */
export type Bind = Span & (
  /** A sword is led along a path; whoever holds it follows. `roll`: degrees about its own length. */
  | { do: 'sword'; of: Who; frame: string; keys: Track; /** Degrees it lies over about its own length: 0 is flat, 90 edge up. Left out, it turns as it was held. */ roll?: number }
  /** A hand closes round something long: a hilt (`of`), or a limb, whose length runs along `axis` of its bone and which is `fat` metres thick at the skin. `flip`: the blade comes out by the little finger. */
  | { do: 'grip'; hand: Limb; of?: Who; on?: string; at?: P3; axis?: P3; fat?: number; flip?: boolean; slide?: number }
  /** The end of an arm or a leg goes to a place that may move. `pole`: the way the elbow or knee points, on the stage. `flat`: the sole or palm turns that way, on the stage. */
  | { do: 'reach'; limb: Limb; leg?: boolean; frame: string; keys: Track; pole?: P3; flat?: boolean }
  /** An elbow or knee is forced to point a way, the hand staying where it is. */
  | { do: 'bend'; limb: Limb; leg?: boolean; pole: P3; frame?: string }
  /** A hand goes so much aside of where its own movement takes it, metres on the stage, turned as it was, and the sword in it goes too: what puts a cut that passes beside a neck through it. `node tools/steel.mjs <id> --way` says how much. */
  | { do: 'shift'; hand: Limb; by: P3 }
  /** The hips are carried: put at a place in a frame and turned with it. Keys: place, then turns about up, across and ahead, in degrees. */
  | { do: 'ride'; who: Who; frame: string; keys: Track }
  /** The whole body is moved so that a point of it comes to a point of the other: a neck to a fist. */
  | { do: 'hang'; who: Who; on: string; at?: P3; by: string; off?: P3 }
  /** Fingers close, and nothing else moves. `k`: 1 is a fist. */
  | { do: 'close'; hand: Limb; k?: number }
  /** A sword sits in somebody's hand as it would in his own; the hand is not moved. */
  | { do: 'carry'; of: Who; by: Limb }
  /** What was cut off somebody hangs from a hand (`by`), its middle `off` from there on the stage, and is turned so: degrees about up, across and ahead, from facing down the stage; the last three are metres added to `off`, for what slides. Let go, it flies at `v` metres a second. */
  | { do: 'trophy'; who: Who; part: Lost; by: string; off?: P3; turn?: Track; v?: P3; /** The turns are from how it stood when it was cut, whatever body it was on. */ own?: boolean }
  /** An arm that came off with its sword still in the fist. `by` holds it as it was when it came away; from `take[0]` to `take[1]` it goes over to a hand that wields that sword as its own, `spin` degrees about the hilt, so that the dead arm hangs clear. Let go, it flies at `v`. */
  | { do: 'wield'; who: Who; part: Lost; by: string; hand: Limb; take: readonly [number, number]; spin?: number; v?: P3 }
  /** What was led is left where it last was, in the world. */
  | { do: 'leave'; of: Who }
);
const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** What a hold takes to close and to let go when it does not say: nothing jumps. One that is there from the start closes while the two come together. */ const CLOSE = 0.06, MEET = 0.18; /** A whole body taken up, or put down. */ const BEAR = 0.14;
export const weigh = (s: Span, t: number) => { const i = s.in ?? (s.from <= 0.02 ? MEET : 'do' in s && (s.do === 'ride' || s.do === 'hang') ? BEAR : CLOSE), o = s.out ?? CLOSE; return t < s.from || t > s.to + o ? 0 : ease(i ? (t - s.from) / i : 1) * (1 - (o ? ease((t - s.to) / o) : 0)); };
/** A point of a path. Never overshoots a key. */
export function along(k: Track, t: number, out: number[]): number[] {
  const n = k.length - 1; let i = 0; while (i < n - 1 && t > k[i + 1][0]) i++; const a = k[i], b = k[Math.min(n, i + 1)], h = b[0] - a[0] || 1, u = clamp((t - a[0]) / h), u2 = u * u, u3 = u2 * u;
  const slope = (j: number, c: number) => { if (j <= 0 || j >= n) return 0; const p = (k[j][c] - k[j - 1][c]) / (k[j][0] - k[j - 1][0]), q = (k[j + 1][c] - k[j][c]) / (k[j + 1][0] - k[j][0]); return p * q <= 0 ? 0 : 2 * p * q / (p + q); };
  for (let c = 1; c < 7; c++) out[c - 1] = (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * slope(i, c) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * slope(Math.min(n, i + 1), c); return out;
}
const SIDE = { L: 'Left', R: 'Right' } as const, FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'], v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), q1 = new Quaternion(), q2 = new Quaternion(), m1 = new Matrix4(), ONE = new Vector3(), AHEAD = new Vector3(0, 0, -1);
/** One drawn body and its bones by name. */
export class Doll {
  root: Object3D; blade: Object3D | null; tip = 0.85; private bones = new Map<string, Object3D | null>(); /** Its own size: bones are in its metres, the world in ours. */ s = 1;
  constructor(root: Object3D) { this.root = root; const b = root.userData.blade as { bone: Object3D; tip: number } | undefined; this.blade = b?.bone ?? null; if (b) this.tip = b.tip; }
  bone(n: string) { let b = this.bones.get(n); if (b === undefined) this.bones.set(n, b = this.root.getObjectByName(n) ?? null); return b; }
  pos(n: string, out: Vector3) { const b = this.bone(n); if (!b) return out.copy(this.root.position); b.updateWorldMatrix(true, false); return out.setFromMatrixPosition(b.matrixWorld); }
  rot(n: string, out: Quaternion) { const b = this.bone(n)!; b.updateWorldMatrix(true, false); b.matrixWorld.decompose(v3, out, ONE); this.s = ONE.x; return out; }
  /** Turns a bone to stand so in the world. */
  turn(n: string, q: Quaternion) { const b = this.bone(n)!; b.parent!.updateWorldMatrix(true, false); b.parent!.matrixWorld.decompose(v3, q2, ONE); b.quaternion.copy(q2.invert()).multiply(q); b.updateWorldMatrix(false, false); }
  /** Puts a thing, whatever it hangs from, here in the world. */
  put(o: Object3D, p: Vector3, q: Quaternion) { o.parent!.updateWorldMatrix(true, false); m1.copy(o.parent!.matrixWorld).invert(); o.position.copy(p).applyMatrix4(m1); o.parent!.matrixWorld.decompose(v3, q2, ONE); o.quaternion.copy(q2.invert()).multiply(q); o.updateWorldMatrix(false, true); }
}
/** The sword of each as it is now: grip and way. */
interface Steel { p: Vector3; d: Vector3; q: Quaternion; led: boolean }
export class Binder {
  hero: Doll; foe: Doll; foe2: Doll | null; private all: Who[]; private kept = new Map<Bind, Kept>(); /** Lays hold of a piece of a body. */ keep: ((who: Who, part: Lost, k: Kept) => boolean) | null = null; readonly stage = { p: new Vector3(), q: new Quaternion() }; private steel: Record<Who, Steel>; private was = new Map<Bind, Quaternion>(); private held = new Map<Bind, { p: Vector3; q: Quaternion }>(); private left = new Set<Who>(); private open = new Map<Object3D, Quaternion>();
  /** By how many metres anything missed what it was to reach, by its place in the list: what the keys have to put right. */ miss: number[] = [];
  constructor(hero: Object3D, foe: Object3D, at: { x: number; y: number; z: number }, yaw: number, foe2: Object3D | null = null) { this.hero = new Doll(hero); this.foe = new Doll(foe); this.foe2 = foe2 && new Doll(foe2); this.all = foe2 ? ['hero', 'foe', 'foe2'] : ['hero', 'foe']; this.stage.p.set(at.x, at.y, at.z); this.stage.q.setFromAxisAngle(v1.set(0, 1, 0), yaw); const s = (): Steel => ({ p: new Vector3(), d: new Vector3(0, 0, -1), q: new Quaternion(), led: false }); this.steel = { hero: s(), foe: s(), foe2: s() }; }
  doll(w: Who) { return w === 'hero' ? this.hero : w === 'foe' ? this.foe : this.foe2 ?? this.foe; }
  /** A frame of reference: the stage, or a bone. */
  frame(f: string, p: Vector3, q: Quaternion) { if (f === 'stage') { p.copy(this.stage.p); q.copy(this.stage.q); return; } const [w, b] = f.split('.'), d = this.doll(w as Who); if (b === 'blade') { const s = this.steel[w as Who]; p.copy(s.p); q.setFromUnitVectors(AHEAD, v3.copy(s.d).applyQuaternion(q2.copy(this.stage.q).invert())).premultiply(this.stage.q); return; } if (b === 'tip' || b === 'hilt') { const s = this.steel[w as Who]; p.copy(s.p); if (b === 'tip') p.addScaledVector(s.d, d.tip * d.s); q.copy(this.stage.q); return; } d.rot(b, q); d.pos(b, p); }
  /** Where a point on the stage is in the world. */
  world(a: P3, out: Vector3) { return out.set(a[0], a[1], a[2]).applyQuaternion(this.stage.q).add(this.stage.p); }
  /** Which way the stage faces. */
  turn(out: Quaternion) { return out.copy(this.stage.q); }
  dir(a: P3, out: Vector3) { return out.set(a[0], a[1], a[2]).applyQuaternion(this.stage.q); }
  /** Two bones brought to a point. Returns by how much they fell short. */
  private limb(d: Doll, a: string, b: string, c: string, to: Vector3, pole: Vector3 | null, w: number): number {
    const A = d.pos(a, new Vector3()), B = d.pos(b, new Vector3()), C = d.pos(c, new Vector3()), la = A.distanceTo(B), lb = B.distanceTo(C), T = C.clone().lerp(to, w), n = T.clone().sub(A), full = n.length(), l = clamp(full, Math.abs(la - lb) + 0.01, (la + lb) * 0.999); n.multiplyScalar(1 / (full || 1));
    const now = B.clone().sub(A), side = pole ? now.normalize().lerp(v2.copy(pole).normalize(), w) : now; side.addScaledVector(n, -side.dot(n)); if (side.lengthSq() < 1e-6) side.set(0, -1, 0.3).addScaledVector(n, 0); side.normalize(); const x = (la * la + l * l - lb * lb) / (2 * l), h = Math.sqrt(Math.max(0, la * la - x * x)), E = A.clone().addScaledVector(n, x).addScaledVector(side, h), W = A.clone().addScaledVector(n, l);
    const aim = (name: string, from: Vector3, was: Vector3, goal: Vector3) => { const q = d.rot(name, new Quaternion()); q1.setFromUnitVectors(v1.copy(was).sub(from).normalize(), v2.copy(goal).sub(from).normalize()); d.turn(name, q.premultiply(q1)); };
    aim(a, A, B, E); aim(b, d.pos(b, new Vector3()), d.pos(c, new Vector3()), W); return Math.max(0, full - (la + lb));
  }
  private curl(d: Doll, side: 'Left' | 'Right', k: number, w: number) { for (const f of FINGERS) for (const j of [1, 2]) { const b = d.bone(`${side}${f}${j}`); if (!b) continue; const o = this.open.get(b) ?? b.quaternion.clone(); this.open.set(b, o); const s = side === 'Left' ? 1 : -1, thumb = f === 'Thumb'; q1.setFromAxisAngle(v1.set(thumb ? 0.3 : 0, thumb ? s * 0.8 : 0, thumb ? s * 0.5 : s).normalize(), k * (thumb ? 0.55 : 1.45)); b.quaternion.slerp(q1, w); } }
  /** Closes a hand round a line through `p` along `d`. */
  private close(d: Doll, side: 'L' | 'R', p: Vector3, way: Vector3, fat: number, w: number, out?: Quaternion): number {
    const S = SIDE[side], g = d.bone(`${S}Grip`)!, sx = side === 'L' ? -1 : 1, was = d.rot(`${S}Hand`, new Quaternion()), z = way.clone().normalize().negate(), x = new Vector3(), y = new Vector3(), hq = new Quaternion(), frame = new Quaternion(), to = new Vector3(), sh = d.pos(`${S}Arm`, new Vector3()), pp = p.clone(); let miss = 0;
    if (fat) { const n = sh.clone().sub(p); n.addScaledVector(z, -n.dot(z)).normalize(); pp.addScaledVector(n, fat); }
    for (let i = 0; i < 3; i++) {
      x.copy(d.pos(`${S}Hand`, v1)).sub(d.pos(`${S}ForeArm`, new Vector3())).multiplyScalar(sx); x.addScaledVector(z, -x.dot(z)); if (x.lengthSq() < 1e-6) x.set(sx, 0, 0); x.normalize(); y.crossVectors(z, x); frame.setFromRotationMatrix(m1.makeBasis(x, y, z)); hq.copy(frame).multiply(q1.copy(g.quaternion).invert());
      to.copy(g.position).multiplyScalar(d.s).applyQuaternion(hq).negate().add(pp); miss = this.limb(d, `${S}Arm`, `${S}ForeArm`, `${S}Hand`, to, null, i ? 1 : w); if (w < 1) break;
    }
    d.turn(`${S}Hand`, was.slerp(hq, w)); this.curl(d, S, fat ? 0.75 : 1, w); out?.copy(frame); return miss;
  }
  private natural(w: Who) { const d = this.doll(w), s = this.steel[w]; if (!d.blade) return; const g = d.bone('RightGrip'); if (!g) return; g.updateWorldMatrix(true, false); g.matrixWorld.decompose(s.p, s.q, ONE); d.s = ONE.x; s.d.set(0, 0, -1).applyQuaternion(s.q); }
  private n6 = [0, 0, 0, 0, 0, 0];
  run(list: readonly Bind[], t: number) {
    this.miss.length = 0; for (const w of this.all) { this.doll(w).root.updateWorldMatrix(false, false); this.steel[w].led = false; if (!this.left.has(w)) this.natural(w); }
    const p = new Vector3(), q = new Quaternion(), a = new Vector3(), n = this.n6;
    list.forEach((b, i) => {
      if ((b.do === 'trophy' || b.do === 'wield') && t > b.to) { const k = this.kept.get(b); if (k && !k.free) { k.free = true; this.dir(b.v ?? [0, 0, 0], k.v); } return; }
      const w = weigh(b, t); this.miss[i] = 0; if (!w) return;
      switch (b.do) {
        case 'sword': { const s = this.steel[b.of]; this.left.delete(b.of); along(b.keys, t, n); this.frame(b.frame, p, q); const at = a.set(n[0], n[1], n[2]).applyQuaternion(q).add(p), d = v1.set(n[3], n[4], n[5]).applyQuaternion(q).normalize().clone(); s.p.lerp(at, w); q1.setFromUnitVectors(s.d, d); s.q.premultiply(q2.identity().slerp(q1, w)); if (b.roll !== undefined) { const z = d.clone().negate(), x = new Vector3(0, 1, 0).cross(z).normalize(); if (x.lengthSq() > 0.5) s.q.slerp(q2.setFromRotationMatrix(m1.makeBasis(x, new Vector3().crossVectors(z, x), z)).multiply(q1.setFromAxisAngle(v1.set(0, 0, 1), b.roll * Math.PI / 180)), w); } s.d.set(0, 0, -1).applyQuaternion(s.q); s.led = true; break; }
        case 'grip': {
          const [who, side] = b.hand.split('.') as [Who, 'L' | 'R'], d = this.doll(who); if (b.of) { const s = this.steel[b.of], way = s.d.clone(); if (b.flip) way.negate(); const f = new Quaternion(); this.miss[i] = this.close(d, side, a.copy(s.p).addScaledVector(s.d, b.slide ?? 0), way, 0, w, f); if (w > 0.6) { if (b.flip) f.multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), Math.PI)); s.q.copy(f); } break; }
          this.frame(b.on!, p, q); this.miss[i] = this.close(d, side, a.set(...(b.at ?? [0, 0, 0]) as [number, number, number]).applyQuaternion(q).add(p), v1.set(...(b.axis ?? [1, 0, 0]) as [number, number, number]).applyQuaternion(q).clone(), b.fat ?? 0.03, w); break; }
        case 'reach': { const [who, side] = b.limb.split('.') as [Who, 'L' | 'R'], d = this.doll(who), S = SIDE[side], N = b.leg ? [`${S}Leg`, `${S}Shin`, `${S}Foot`] : [`${S}Arm`, `${S}ForeArm`, `${S}Hand`]; along(b.keys, t, n); this.frame(b.frame, p, q); const to = a.set(n[0], n[1], n[2]).applyQuaternion(q).add(p).clone(), way = v1.set(n[3], n[4], n[5]).applyQuaternion(q).clone(), end = d.rot(N[2], new Quaternion()); this.miss[i] = this.limb(d, N[0], N[1], N[2], to, b.pole ? this.dir(b.pole, new Vector3()) : null, w);
          // The foot's own sole is down; the palm of either hand looks down at rest.
          if (b.flat) { const down = new Vector3(0, -1, 0).applyQuaternion(end); q1.setFromUnitVectors(down, way.normalize()); d.turn(N[2], end.clone().slerp(q1.multiply(end), w)); } else d.turn(N[2], b.leg ? end : d.rot(N[2], end)); break; }
        case 'bend': { const [who, side] = b.limb.split('.') as [Who, 'L' | 'R'], d = this.doll(who), S = SIDE[side], N = b.leg ? [`${S}Leg`, `${S}Shin`, `${S}Foot`] : [`${S}Arm`, `${S}ForeArm`, `${S}Hand`], pole = new Vector3(...b.pole as [number, number, number]); if (b.frame && b.frame !== 'stage') { this.frame(b.frame, p, q); pole.applyQuaternion(q); } else this.dir(b.pole, pole); this.limb(d, N[0], N[1], N[2], d.pos(N[2], new Vector3()), pole, w); break; }
        case 'shift': { const [who, side] = b.hand.split('.') as [Who, 'L' | 'R'], d = this.doll(who), S = SIDE[side], was = d.rot(`${S}Hand`, new Quaternion()), to = d.pos(`${S}Hand`, new Vector3()).add(this.dir(b.by, a).multiplyScalar(w)); this.miss[i] = this.limb(d, `${S}Arm`, `${S}ForeArm`, `${S}Hand`, to, null, 1); d.turn(`${S}Hand`, was); if (side === 'R' && !this.steel[who].led) this.natural(who); break; }
        case 'ride': { const d = this.doll(b.who), h = d.bone('Hips')!, hp = d.pos('Hips', new Vector3()), hq = d.rot('Hips', new Quaternion()); along(b.keys, t, n); this.frame(b.frame, p, q); const R = Math.PI / 180, e = q1.setFromAxisAngle(v1.set(0, 1, 0), n[3] * R).clone().multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), n[4] * R)).multiply(q1.setFromAxisAngle(v1.set(0, 0, 1), n[5] * R)); hp.lerp(a.set(n[0], n[1], n[2]).applyQuaternion(q).add(p), w); hq.slerp(e.premultiply(q), w); d.put(h, hp, hq); if (!this.steel[b.who].led) this.natural(b.who); break; }
        case 'hang': { const d = this.doll(b.who), h = d.bone('Hips')!, hp = d.pos('Hips', new Vector3()), hq = d.rot('Hips', new Quaternion()); this.frame(b.on, p, q); const me = new Vector3(...(b.at ?? [0, 0, 0]) as [number, number, number]).applyQuaternion(q).add(p); this.frame(b.by, p, q); const it = new Vector3(...(b.off ?? [0, 0, 0]) as [number, number, number]).applyQuaternion(q).add(p); hp.addScaledVector(it.sub(me), w); d.put(h, hp, hq); if (!this.steel[b.who].led) this.natural(b.who); break; }
        case 'close': { const [who, side] = b.hand.split('.') as [Who, 'L' | 'R']; this.curl(this.doll(who), SIDE[side], b.k ?? 0.8, w); break; }
        case 'carry': { const s = this.steel[b.of], [who, side] = b.by.split('.') as [Who, 'L' | 'R'], d = this.doll(who); this.left.delete(b.of); d.rot(`${SIDE[side]}Grip`, q); d.pos(`${SIDE[side]}Grip`, p); s.p.lerp(p, w); s.q.slerp(q, w); s.d.set(0, 0, -1).applyQuaternion(s.q); s.led = true; break; }
        case 'trophy': { let k = this.kept.get(b); this.frame(b.by, p, q); const o = this.dir(b.off ?? [0, 0, 0], a); if (!k) { k = { p: new Vector3(), q: new Quaternion(), w: 0, v: new Vector3(), free: false }; if (!this.keep?.(b.who, b.part, k)) return; this.kept.set(b, k); if (b.own) this.was.set(b, this.doll(b.who).rot('Head', new Quaternion())); } along(b.turn ?? [[0, 0, 0, 0, 0, 0, 0]], t, n); const R = Math.PI / 180; k.p.copy(p).add(o).add(this.dir([n[3], n[4], n[5]], v2)); k.q.copy(this.stage.q).multiply(q1.setFromAxisAngle(v1.set(0, 1, 0), n[0] * R)).multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), n[1] * R)).multiply(q1.setFromAxisAngle(v1.set(0, 0, 1), n[2] * R)); const was = this.was.get(b); if (was) k.q.multiply(q1.copy(this.stage.q).invert()).multiply(was); k.w = w; break; }
        case 'wield': {
          let k = this.kept.get(b); if (!k) { k = { p: new Vector3(), q: new Quaternion(), w: 1, v: new Vector3(), free: false }; if (!this.keep?.(b.who, b.part, k)) return; this.kept.set(b, k); this.frame(b.by, p, q); if (k.at && k.hilt) this.held.set(b, { p: k.at.clone().add(k.hilt.p).sub(p).applyQuaternion(q1.copy(q).invert()), q: q1.copy(q).invert().multiply(k.hilt.q).clone() }); }
          const h = this.held.get(b), H = k.hilt; if (!h || !H) break; this.frame(b.by, p, q); const at = h.p.clone().applyQuaternion(q).add(p), turned = q.clone().multiply(h.q), u = ease((t - b.take[0]) / (b.take[1] - b.take[0]));
          if (u > 0) { const [who, side] = b.hand.split('.') as [Who, 'L' | 'R']; this.frame(`${who}.${SIDE[side]}Grip`, p, q); at.lerp(p, u); turned.slerp(q.multiply(q1.setFromAxisAngle(v1.set(0, 0, 1), (b.spin ?? 180) * Math.PI / 180)), u); }
          const is = turned.multiply(H.q.clone().invert()); k.p.copy(at).sub(H.p.clone().applyQuaternion(is)); k.q.copy(is).multiply(k.was!); k.w = 1; break;
        }
        case 'leave': { this.left.add(b.of); this.steel[b.of].led = true; break; }
      }
    });
    for (const w of this.all) { const s = this.steel[w], d = this.doll(w); if (!d.blade) continue; if (!s.led && !this.left.has(w)) this.natural(w); d.put(d.blade, s.p, s.q); }
  }
  /** After the event: a sword that was left lies where it was. */
  rest() { for (const w of this.left) { const d = this.doll(w), s = this.steel[w]; if (d.blade) d.put(d.blade, s.p, s.q); } return this.left.size > 0; }
  point(f: string, out: Vector3) { const q = q1.clone(); this.frame(f, out, q); return out; }
}
