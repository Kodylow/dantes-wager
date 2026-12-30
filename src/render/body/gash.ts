/** A cut that stands open. The skin is not taken away: inside an egg laid along the cut the eye is followed on into the body, and what it meets on the far side of the egg is drawn there, fat at the lip, then muscle, then rib.
 *  So it has depth from every side, costs no draw and no mesh, and goes with him wherever his skin goes, in life, in his fall, and on a piece of him. Our own, after the thought of Valve's wounds for Left 4 Dead 2 (Vlachos, GDC 2010). */
import { Vector3, Vector4, type Node, type Object3D } from 'three/webgpu';
import { cross, dot, float, normalize, positionView, select, uniform, vec3, vec4 } from 'three/tsl';
import { onlyIf, speck } from './speck.ts';

/** All at rest, in metres. `at`: on his skin. `n`: out of the body. `l`: along the cut. Half its length, half its width, its depth. */
export interface Gash { at: Vector3; n: Vector3; l: Vector3; long: number; wide: number; deep: number }
/** How many stand open on one body; a third closes the oldest. */
export const MOST = 2;
/** How big a blow opens him, by how heavy it is, 0 to 1. A thrust leaves a short deep mouth. */
export const sizeOf = (k: number, thrust: boolean) => thrust ? { long: 0.042 + 0.02 * k, wide: 0.02 + 0.008 * k, deep: 0.1 } : { long: 0.12 + 0.05 * k, wide: 0.024 + 0.014 * k, deep: 0.055 + 0.025 * k };
/** Finds the skin before the line that runs through `q` along `n`: how far out it lies, or null. `skip`: what is not trunk. */
export function skinAt(g: { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number }, q: Vector3, n: Vector3, skip: (x: number, y: number, z: number) => boolean, near = 0.035): number | null {
  let best: number | null = null; for (let i = 0; i < g.count; i++) { const x = g.getX(i), y = g.getY(i), z = g.getZ(i), a = x - q.x, b = y - q.y, c = z - q.z, t = a * n.x + b * n.y + c * n.z; if (best !== null && t <= best || a * a + b * b + c * c - t * t > near * near || skip(x, y, z)) continue; best = t; } return best;
}

type F = Node<'float'>; type V = Node<'vec3'>; type V4 = Node<'vec4'>;
const ramp = (a: number, b: number, x: F) => { const t = x.sub(a).div(b - a).clamp(0, 1); return t.mul(t).mul(t.mul(-2).add(3)); };
/** For the material of a body whose place at rest is `g`. */
export function gashed(g: V, of: (o: Object3D | null | undefined) => readonly Gash[] | undefined) {
  const at = (i: number, f: (x: Gash, v: Vector4) => void) => uniform(new Vector4()).onObjectUpdate(({ object }, self) => { const x = of(object)?.[i]; if (x) f(x, self.value); else self.value.set(0, 0, 0, 0); }) as unknown as V4;
  const G = [0, 1].map(i => ({ a: at(i, (x, v) => v.set(x.at.x, x.at.y, x.at.z, x.long)), n: at(i, (x, v) => v.set(x.n.x, x.n.y, x.n.z, x.deep)), l: at(i, (x, v) => v.set(x.l.x, x.l.y, x.l.z, x.wide)) })), any = G[0].a.w.greaterThan(0) as unknown as Node<'bool'>;
  // How the skin turns and stretches from where it was at rest to where it is seen: known from two neighbours on the screen, whatever bones have done to it. Asked for outside every branch.
  const gx = g.dFdx().toVar() as unknown as V, gy = g.dFdy().toVar() as unknown as V, px = positionView.dFdx().toVar() as unknown as V, py = positionView.dFdy().toVar() as unknown as V;
  const carry = (v: V, x: V, y: V, X: V, Y: V): V => { const e = dot(x, x), f = dot(x, y), h = dot(y, y), d = e.mul(h).sub(f.mul(f)).max(1e-16), p = dot(v, x), q = dot(v, y); return X.mul(h.mul(p).sub(f.mul(q)).div(d)).add(Y.mul(e.mul(q).sub(f.mul(p)).div(d))).add(normalize(cross(X, Y)).mul(dot(v, normalize(cross(x, y))))) as unknown as V; };
  const into = (v: V, q: typeof G[number]): V => vec3(dot(v, q.l.xyz).div(q.a.w.max(1e-3)), dot(v, cross(q.n.xyz, q.l.xyz)).div(q.l.w.max(1e-3)), dot(v, q.n.xyz).div(q.n.w.max(1e-3))) as unknown as V;
  /** How far from the middle of each cut, 1 at its lip. The lip is torn, not ruled. */
  const far = onlyIf(any, float(9) as unknown as F, () => { const tear = speck(g.mul(55)).x.mul(0.16).add(speck(g.mul(21)).y.mul(0.14)), k = (q: typeof G[number]) => select(q.a.w.greaterThan(0), into(g.sub(q.a.xyz) as unknown as V, q).length().add(tear), float(9)); const a = k(G[0]).toVar(), b = k(G[1]).toVar(); return select(a.lessThanEqual(b), a, b.add(100)) as unknown as F; }).toVar() as unknown as F;
  const second = far.greaterThan(50), near = select(second, far.sub(100), far) as unknown as F, open = near.lessThan(1).and(any) as unknown as Node<'bool'>, pick = (k: 'a' | 'n' | 'l'): V4 => select(second, G[1][k], G[0][k]) as unknown as V4;
  /** Where the eye meets the inside, at rest, and how deep that lies, 0 at the skin and 1 at the bottom. */
  const met = onlyIf(open, vec4(0, 0, 0, 0) as unknown as V4, () => {
    const q = { a: pick('a').toVar(), n: pick('n').toVar(), l: pick('l').toVar() } as unknown as typeof G[number], d = carry(normalize(positionView) as unknown as V, px, py, gx, gy).toVar() as unknown as V, o = into(g.sub(q.a.xyz) as unknown as V, q).toVar(), r = into(d, q).toVar(), A = dot(r, r).max(1e-6), B = dot(o, r), C = dot(o, o).sub(1).min(0), t = B.negate().add(B.mul(B).sub(A.mul(C)).max(0).sqrt()).div(A); return vec4(g.add(d.mul(t)), o.z.add(r.z.mul(t)).negate().clamp(0, 1)) as unknown as V4;
  }).toVar() as unknown as V4;
  const p = met.xyz as unknown as V, deep = met.w as unknown as F;
  /** Meat, and how much of it is bone. */
  const inner = onlyIf(open, vec4(0, 0, 0, 0) as unknown as V4, () => {
    const n = speck(p.mul(vec3(30, 95, 30))).toVar(), big = speck(p.mul(17)).toVar(), strands = n.x.mul(0.6).add(n.y.mul(0.4)).mul(0.5).add(0.5), fat = ramp(0.26, 0.06, deep.add(big.x.mul(0.09))), red = mix3(vec3(0.03, 0.0012, 0.0014), vec3(0.17, 0.011, 0.009), strands as unknown as F);
    // A rib to every three and a half centimetres, sloping down as they come forward, from the breast to the end of the cage.
    const row = p.y.mul(28.5).add(p.x.abs().mul(9)).add(p.z.mul(7)).add(big.y.mul(0.3)).fract().sub(0.5).abs(), cage = ramp(1.14, 1.18, p.y).mul(ramp(1.5, 1.45, p.y)), bone = ramp(0.2, 0.12, row).mul(cage).mul(ramp(0.5, 0.72, deep)).mul(ramp(-0.75, -0.35, big.z)), shade = deep.mul(0.62).oneMinus();
    return vec4(mix3(mix3(red, vec3(0.2, 0.075, 0.035), fat.mul(0.7) as unknown as F), vec3(0.13, 0.066, 0.036).mul(strands.mul(0.5).add(0.55)), bone as unknown as F).mul(shade), bone) as unknown as V4;
  }).toVar() as unknown as V4;
  const isOpen = select(open, float(1), float(0)) as unknown as F, lip = onlyIf(any, float(0) as unknown as F, () => ramp(2.5, 1.1, near.add(speck(g.mul(33)).x.mul(0.5)) as unknown as F) as unknown as F);
  return {
    /** 1 where he stands open. */ isOpen, /** 1 at the torn lip, falling away over the skin beside it. */ lip, colour: inner.xyz as unknown as V, bone: inner.w as unknown as F,
    /** The inside catches the light by its own shape. `skin`: what is there otherwise. */
    normal: (skin: V): V => onlyIf(open, skin, () => { const n = pick('n').toVar(), l = pick('l').toVar(), a = pick('a').toVar(), h = p.sub(a.xyz), m = cross(n.xyz, l.xyz), R = a.w.mul(a.w), W = l.w.mul(l.w), D = n.w.mul(n.w), rough = speck(p.mul(80)).xyz.mul(0.35); return normalize(carry(normalize(l.xyz.mul(dot(h, l.xyz).div(R)).add(m.mul(dot(h, m).div(W))).add(n.xyz.mul(dot(h, n.xyz).div(D))).negate()).add(rough) as unknown as V, gx, gy, px, py)) as unknown as V; }),
  };
}
const mix3 = (a: unknown, b: unknown, k: F): V => (a as V).mul(k.oneMinus()).add((b as V).mul(k)) as unknown as V;
