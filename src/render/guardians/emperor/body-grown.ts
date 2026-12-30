/** Lucifer's hand and three faces as grown sculptures (tools/assets/giant.py), put on over the ones made by hand: on the same frames, with the same uniforms, so that neither the rules nor Dante's holds know of it. */
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshStandardNodeMaterial, RepeatWrapping, Vector3, type Texture } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { calm, Chain, cl, fog, grit, mesh, mixn, pic, ramp, relief, sides, sm, spin, told, tri, tsl, V, type N, type Warp } from './body-kit.ts';
import { Hand, stood } from './body-hand.ts';
import type { Heads } from './body-head.ts';
import { swung } from './body-mouth.ts';
import type { Flank } from './body-flank.ts';
import { E } from '../../../sim/guardians/emperor/plan.ts';
import { GASH } from './body-gash.ts';
import { FACES } from '../../props/dis/carved.ts';
import { front, inn, out, type Jaws } from './body-face.ts';
const { abs, attribute, cameraPosition, dot, float, Fn, length, mix, normalGeometry, normalLocal, normalMap, normalWorld, normalize, positionGeometry, positionWorld, texture, transformNormalToView, uv, varying, vec2, vec3 } = tsl;

const DIR = 'assets/body/lucifer/', loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export interface Piece { geometry: BufferGeometry; map: Texture; normal: Texture; orm: Texture }
/** A sculpture as plain numbers, with its three pictures. */
export async function sculpture(name: string): Promise<Piece> {
  const g = await loader.loadAsync(`${DIR}${name}.glb`); g.scene.updateMatrixWorld(true); let o: Mesh | null = null; g.scene.traverse(q => { if ((q as Mesh).isMesh) o = q as Mesh; }); const { geometry, matrixWorld, material } = o! as Mesh, m = material as MeshStandardNodeMaterial;
  for (const k of ['position', 'normal', 'uv']) { const a = geometry.getAttribute(k), n = a.itemSize, f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(i, c); geometry.setAttribute(k, new BufferAttribute(f, n)); }
  geometry.applyMatrix4(matrixWorld); for (const t of [m.map, m.normalMap, m.roughnessMap]) { t!.anisotropy = 8; t!.wrapS = t!.wrapT = RepeatWrapping; } return { geometry, map: m.map!, normal: m.normalMap!, orm: m.roughnessMap! };
}

/** Where on a hand's frames a place is, and how much it goes with its finger: `aGrip`. A finger bends at its joints and is stiff between them; its root goes over into the palm. */
class Grip implements Warp {
  turn: N; private C: { A: N; F: N; Q: N }; private at: N;
  constructor(chain: Chain) { this.C = chain as unknown as { A: N; F: N; Q: N }; this.at = attribute('aGrip', 'vec2'); const [i, f] = this.on(); const Q = this.C.Q, a = Q.element(i), b = Q.element(i.add(1)), q = normalize(mix(a, b, f)), palm = Q.element(1); this.turn = normalize(mix(palm.mul(dot(palm, q).lessThan(0).select(-1, 1)), q, this.at.y)); }
  private on(): [N, N] { const on = this.at.x, i = on.floor(); return [i.toInt(), on.sub(i)]; }
  put(p: N): N { const [i, f] = this.on(), { A, F, Q } = this.C, one = (a: N, r: N, q: N): N => a.xyz.add(spin(normalize(q), p.sub(r.xyz).mul(a.w))), j = i.add(1); return mix(one(A.element(1), F.element(1), Q.element(1)), one(mix(A.element(i), A.element(j), f), mix(F.element(i), F.element(j), f), mix(Q.element(i), Q.element(j), f)), this.at.y); }
}
const TIP = (n: number) => 2 + n * 4;
function gripped(g: BufferGeometry, chain: Chain, flip: boolean) {
  const p = g.getAttribute('position') as BufferAttribute, R = chain.rest, at = new Float32Array(p.count * 2), v = V(), a = V(), d = V(), thick = [1.45, 1.55, 1.5, 1.25, 1.6];
  if (flip) { const n = g.getAttribute('normal') as BufferAttribute; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); } const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const b = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, b); } }
  /* Behind the wrist its edge turns in, on to the arm that goes up into it. */ for (let i = 0; i < p.count; i++) { const k = 1 - 0.3 * sm((-9.2 - p.getZ(i)) / 1.8); p.setX(i, p.getX(i) * k); p.setY(i, (p.getY(i) - 0.3) * k + 0.3); }
  /* The laid hand is stood on inside, and there his boots know how deep the palm lies: 1.6 under the middle. The grown one is a fatter hand. */ if (flip) for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i); if (y < 0) p.setY(i, y * (1 - 0.52 * sm((z + 9.5) / 3) * sm((8 - z) / 4.5) * sm((6.4 - Math.abs(x)) / 1.8))); }
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); let best = 1e9, on = 1, w = 0; for (let n = 0; n < 5; n++) {
      const root = TIP(n), F = [0, 1, 2, 3].map(j => R[root + j].p); d.subVectors(F[3], F[0]).normalize(); const t = a.subVectors(v, F[0]).dot(d), end = F[3].distanceTo(F[0]), off = a.addScaledVector(d, -cl(t, 0, end + 3)).length() / thick[n]; if (off > best) continue; best = off; let j = 0, u = Math.max(0, t); while (j < 2 && u > F[j].distanceTo(F[j + 1])) { u -= F[j].distanceTo(F[j + 1]); j++; }
      const f = cl(u / F[j].distanceTo(F[j + 1]), 0, 0.9999); on = root + j + (j < 2 ? sm((f - 0.7) / 0.3) * 0.9999 : 0); w = sm((t + 0.9) / 1.9) * (1 - sm((off - 1.7) / 0.8 - cl((t - 3) / 3) * 4));
    } at[i * 2] = on; at[i * 2 + 1] = w;
  } g.setAttribute('aGrip', new BufferAttribute(at, 2)); return g;
}

export interface Coat { warp: Warp; /** 0 to 1: rime on what looks up. */ frost?: number; /** Size of the grain that is laid over the picture where the lens is near, in metres. */ grain?: number; mask?: (p: N) => N; over?: (o: { c: N; rough: N; glow: N; p: N }) => void; bounce?: number; tint?: N; /** How much of its colour the cold has taken. */ grey?: number; /** How rough it is to the touch, near by; 1 is his hide. */ rub?: number }
/** The sculpture's own colour and relief; from near, where a picture of a thing thirty metres long is a blur, pores and cracks of a hand's breadth; rime on what looks up; and the cold edge all of him has. */
export function coat(P: Piece, o: Coat): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), p = varying(positionGeometry) as N, q = normalize(varying(o.warp.turn!)) as N, n0 = normalize(varying(normalGeometry)) as N, w = sides(n0), far = length(cameraPosition.sub(positionWorld)).toVar(), close = ramp(34, 4, far).toVar(), k = o.grain ?? 1.6, S = pic('pelt'), H = pic('hide');
  m.positionNode = Fn(() => { normalLocal.assign(normalize(spin(o.warp.turn!, normalGeometry))); return o.warp.put(positionGeometry); })();
  const base = texture(P.map, uv()), orm = texture(P.orm, uv()), pore = tri(S, p.div(k), w).b.mul(0.6).add(tri(H, p.div(k * 0.43), w).b.mul(0.4)).toVar(), up = spin(q, n0).y, n = grit(p, w, 0.093), fine = grit(p, w, 0.41), rime = ramp(0.95, 1.7, up.mul(1.05).add(n.g.sub(0.5).mul(0.35)).add(fine.r.sub(0.5).mul(0.9)).add(grit(p, w, 1.7).g.sub(0.5).mul(1.1)).add(pore.sub(0.4).mul(1.1))).mul(o.frost ?? 0.5).toVar();
  const made = tsl.property('vec4', `eGrown${++count}`), glow = tsl.property('vec3', `eGrownGlow${count}`);
  m.colorNode = Fn(() => { const c = mix(mix(base.rgb, vec3(dot(base.rgb, vec3(0.3, 0.6, 0.1))), o.grey ?? 0).mul(o.tint ?? vec3(1, 1, 1)).mul(mix(float(1), pore.mul(1.25).add(0.35), close.mul(0.85))), vec3(0.56, 0.64, 0.71), rime).toVar(), rough = mix(orm.g, float(0.88), rime).toVar(); glow.assign(vec3(0)); o.over?.({ c, rough, glow, p }); made.assign(tsl.vec4(c, rough)); return tsl.vec4(c, 1); })();
  const own = normalMap(texture(P.normal, uv()), vec2(1.5, 1.5)), dent = relief(S, p.div(k), w).mul(1.9).add(relief(H, p.div(k * 0.43), w).mul(3)).mul(close.mul(0.75).add(0.25)).mul(o.rub ?? 1).mul(rime.mul(0.7).oneMinus()); m.normalNode = normalize(own.add(transformNormalToView(spin(q, n0.add(dent)))).sub(transformNormalToView(spin(q, n0)))); m.roughnessNode = made.w; m.metalnessNode = float(0); m.aoNode = orm.r.mul(0.6).add(0.4);
  if (o.mask) m.maskNode = o.mask(p); const eye = normalize(cameraPosition.sub(positionWorld)), edge = dot(normalize(normalWorld), eye).abs().oneMinus().pow(4); m.emissiveNode = vec3(0.5, 0.78, 1).mul(edge).mul(0.16).add(glow).add(made.xyz.mul(normalize(normalWorld).y.mul(-0.4).add(0.6)).mul(vec3(0.8, 0.95, 1.1)).mul(o.bounce ?? 0.2)); return calm(m);
}
let count = 0;

/** The same skin with its places told as the heights are asked by: 1 for the palm, more for a finger. */
const asked = (g: BufferGeometry) => { const q = new BufferGeometry(), a = g.getAttribute('aGrip'), on = new Float32Array(a.count); for (let i = 0; i < a.count; i++) on[i] = a.getY(i) > 0.5 && a.getX(i) > 1.999 ? a.getX(i) : 1; q.setAttribute('position', g.getAttribute('position')); q.setAttribute('aOn', new BufferAttribute(on, 1)); q.setIndex(g.index); return q; };
/** What the hand keeps to itself, and this must read: the wound's edge and its uniforms. */
interface Inner { edge(p: N): N; gap(p: N): N; bare: N; heal: N; fast: N; skin: Mesh; under: Mesh | null; root: Group; chain: Chain; other: boolean }
/** Puts the grown hide on a hand. `torn` is the same hand with its back laid open, and is seen where the wound's mask has taken the hide away. */
export function wearHand(hand: Hand, whole: Piece, torn: Piece | null) {
  const h = hand as unknown as Inner, wound = !!h.under, g = gripped(whole.geometry.clone(), h.chain, h.other), warp = new Grip(h.chain); h.skin.geometry.dispose(); (h.skin.material as MeshStandardNodeMaterial).dispose(); h.skin.geometry = g;
  h.skin.material = coat(whole, { warp, frost: 0.8, grey: 0.6, tint: vec3(0.8, 0.88, 1), mask: wound ? p => h.gap(p).lessThan(0.5) : undefined, over: wound ? ({ c, rough, glow, p }) => {
    // Wet round the wound's lip; and the ice that shuts it, and that holds it to the lake, as the hide before this one had them.
    const e = h.edge(p), wet = ramp(0, 0.42, e).mul(ramp(0, 0.15, h.bare)); c.assign(mix(c, vec3(0.085, 0.03, 0.03), wet.mul(0.8))); rough.assign(mix(rough, float(0.22), wet)); GASH.hand.over({ c, rough, glow, p }, h.heal.oneMinus().mul(ramp(0.5, 1, p.y)));
    const on = p.z.add(7).div(25), run = h.heal.mul(1.12).sub(on), ring = ramp(0.25, 0.75, e).max(ramp(0.44, 0.6, fog(p.xz.mul(0.13).add(p.yy.mul(0.1))).r).mul(0.7)).mul(ramp(0, 0.1, run)).mul(ramp(0, 0.1, h.heal)).toVar(); ring.mulAssign(fog(p.xz.mul(0.7).add(p.yy.mul(0.5))).g.mul(0.9).add(0.35).min(0.92)); c.assign(mix(c, vec3(0.27, 0.4, 0.47), ring)); rough.assign(mix(rough, float(0.12), ring)); glow.addAssign(vec3(0.05, 0.12, 0.15).mul(ring)).addAssign(vec3(0.42, 0.68, 0.8).mul(ramp(0.045, 0, abs(run))).mul(ramp(0, 0.05, h.heal)).mul(ramp(1, 0.97, h.heal)));
    const up = on.oneMinus().add(fog(p.xz.mul(0.09)).g.sub(0.5).mul(0.35)), F = h.fast.mul(1.3).sub(up), crust = ramp(0, 0.12, F).mul(ramp(0.3, 0.62, fog(p.xz.mul(0.17).add(p.yy.mul(0.13))).r.add(0.12))).mul(ramp(0.9, 0.35, h.bare.mul(ramp(0.2, 0.6, e)))); c.assign(mix(c, mix(vec3(0.16, 0.27, 0.33), vec3(0.62, 0.7, 0.75), fog(p.xz.mul(0.5)).g), crust)); rough.assign(mix(rough, float(0.25), crust)); glow.addAssign(vec3(0.4, 0.66, 0.78).mul(ramp(0.06, 0, abs(F))).mul(ramp(0, 0.05, h.fast)).mul(ramp(1, 0.9, h.fast)));
  } : undefined });
  if (wound && torn) {
    const old = h.under!, m = coat(torn, { warp, frost: 0, grain: 0.9, bounce: 0.35, rub: 0.3, /* it goes on a little way under the lip of the hide */ mask: p => h.edge(p).greaterThan(tsl.mix(float(1.02), float(0.32), h.bare).sub(0.3)), over: ({ c, rough, glow, p }) => { const wet = ramp(0.35, 0.6, fog(p.xz.mul(0.21).add(p.yy.mul(0.3))).r); rough.assign(mix(rough.max(0.42), float(0.3), wet.mul(0.8))); c.mulAssign(vec3(0.78, 0.58, 0.6)); c.assign(c.mul(c).mul(0.9).add(c.mul(0.45))); GASH.hand.over({ c, rough, glow, p }, float(1), vec3(0.03, 0.006, 0.008)); } }), n = mesh(gripped(torn.geometry.clone().translate(0, -0.12, 0), h.chain, h.other), m, 'hand-bone'); n.visible = old.visible; h.root.remove(old); old.geometry.dispose(); h.root.add(n); h.under = n; stood(asked(g), asked(n.geometry));
  }
}

interface Skull { root: Group; jaws: Jaws; breath: N; cut: N; scar: N; hair(p: N): N }
/** How far forward each grown face's own tongue is cut away: Dante stands where it would be. */ const TONGUE = [10.5, 13.8, 13.8];
/** Where the middle of a ball lies in a grown face, whose lids stand round it. */ const BALL = 14.1;
/** What of the carved head a grown face stands in place of, in the face's own measures. */
export const COVER = { x: 14, top: 40, low: -31, back: -6 };
/** Leaves out the triangles that `keep` will not have. */
function thinned(g: BufferGeometry, keep: (a: number, b: number, c: number) => boolean) { const ix = g.index!, left: number[] = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (keep(a, b, c)) left.push(a, b, c); } g.setIndex(left); }
/** Puts grown faces over the carved ones: red, pale, black. Each comes in its face's own measures (body-face.ts), mouth open as carved. The carved mouth behind the lips, its teeth, the eyes, the crown of ice and the men are kept; the carved skin that a face covers is taken out. */
export function wearFaces(heads: Heads, faces: Piece[], keep: (p: Vector3, i: number) => boolean = p => Math.abs(p.x) > COVER.x || p.y > COVER.top || p.y < COVER.low || p.z < COVER.back) {
  const h = heads as unknown as Skull, of = (n: string) => (h.root.getObjectByName(`emperor-${n}`) as Mesh).geometry, v = V(), a = V();
  { const g = of('heads'), p = g.getAttribute('position'); thinned(g, (x, y, z) => { a.set(0, 0, 0); for (const k of [x, y, z]) a.add(v.fromBufferAttribute(p, k)); a.divideScalar(3); return faces.every((_, f) => keep(inn(f, v.copy(a)), f)); }); }
  // Their own lips and teeth are better than ours, and so are their lids; the throat, the tongue, what drips and the ball that looks at him stay. The rows of teeth stay in the numbers, for what stands on them asks there.
  { const g = of('mouths'), K = g.getAttribute('aKind'); thinned(g, x => { const k = Math.round(K.getX(x)); return Math.round(K.getY(x)) >= faces.length || k === 2 || k === 3 && Math.round(K.getY(x)) !== 1 || k === 4 || k === 6; }); }
  { const g = of('eyes'), p = g.getAttribute('position'), E = g.getAttribute('aEye'), F = g.getAttribute('aFace'), is = (k: number) => E.getW(k) > 0.8 && E.getW(k) < 1.3; thinned(g, (x, y, z) => Math.round(F.getW(x)) >= faces.length || is(x) && is(y) && is(z)); for (let k = 0; k < p.count; k++) { const f = Math.round(F.getW(k)); if (f >= faces.length) continue; const back = inn(f, v.fromBufferAttribute(E, k)).z - BALL; out(f, a.set(0, 0, -back * FACES[f].s), true); p.setXYZ(k, p.getX(k) + a.x, p.getY(k) + a.y, p.getZ(k) + a.z); E.setXYZ(k, E.getX(k) + a.x, E.getY(k) + a.y, E.getZ(k) + a.z); } p.needsUpdate = E.needsUpdate = true; }
  faces.forEach((P, i) => {
    const g = P.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal'), J = new Float32Array(p.count * 2); for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k); J[k * 2] = i; J[k * 2 + 1] = sm((-8.2 - v.y - Math.abs(v.x) * 0.1) / 2.8) * sm((v.z + 1) / 7) * sm((v.y + 34) / 8); out(i, v); p.setXYZ(k, v.x, v.y, v.z); v.fromBufferAttribute(n, k); out(i, v, true); n.setXYZ(k, v.x, v.y, v.z); }
    if (!i) h.root.userData.front = front(g); g.setAttribute('aJaw', new BufferAttribute(J, 2)); const F = FACES[i], c = Math.cos(F.yaw), s = Math.sin(F.yaw), own = (p: N): N => { const q = p.sub(vec3(...F.at)).div(F.s); return vec3(q.x.mul(c).sub(q.z.mul(s)), q.y, q.z.mul(c).add(q.x.mul(s))); };
    const breath = h.breath.element(i).x, m = coat(P, { warp: h.jaws, frost: 0.5, grain: 2.3, bounce: 0.3, grey: 0.35, tint: vec3(0.72, 0.7, 0.74), mask: p => { const q = own(p), at = vec2(q.x, q.y.add(9)), on = length(at.div(vec2(6.6, 5.8))).greaterThan(1).or(q.z.greaterThan(10.5)).or(q.z.lessThan(-1)).and(/* a tongue that stands as far forward as the teeth */ length(at.div(vec2(5.4, 4.4))).greaterThan(1).or(q.z.greaterThan(TONGUE[i]))); if (i) return on; const b = p.sub(vec3(0, 14, 16)), r = length(vec2(b.x, b.z.min(0))), k = fog(p.xz.mul(0.09)).r.sub(0.5).mul(2.4); return on.and(h.cut.lessThan(0.02).or(b.y.add(k.mul(0.4)).lessThan(-0.35)).or(r.greaterThan(k.add(8.4).mul(h.cut)))); },
      over: ({ c, rough, glow, p }) => { const q = own(p), rim = ramp(1.5, 1, length(vec2(q.x.div(5.45), q.y.add(8.9).div(4.65)))).mul(ramp(-1, 3, q.z)); c.assign(mix(c, c.mul(vec3(0.5, 0.3, 0.3)), rim.mul(0.7))); rough.assign(mix(rough, float(0.25), rim.mul(0.8))); if (i < 2) glow.addAssign(vec3(...(i ? [1.5, 1.15, 0.42] : [2.6, 0.32, 0.05]) as [number, number, number]).mul(rim.pow(3)).mul(breath).mul(0.5)); else c.mulAssign(breath.mul(0.85).oneMinus()); GASH.face.over({ c, rough, glow, p }, float(1), vec3(0.05, 0.008, 0.008), vec3(1.9, 0.35, 0.08)); if (!i) { const k = h.hair(p); glow.addAssign(vec3(1.9, 1.5, 0.85).mul(k).mul(h.scar).mul(1.6)); c.mulAssign(k.mul(0.7).oneMinus()); } } }); m.side = DoubleSide;
    h.root.add(mesh(g, m, `face-${i}`));
  });
}

/** Where the lip bears each of the three men, how high he is held (his own measures), and what he has become: raw, frozen, burnt. */
const MEN: { at: [number, number, number]; hold: number; jaw: number; tint: [number, number, number]; frost: number; blood: number }[] = [{ at: [0.3, -11.4, 12.6], hold: 0, jaw: 0.95, tint: [0.95, 0.62, 0.55], frost: 0.05, blood: 0.62 }, { at: [-0.6, -11.6, 12.9], hold: 0.35, jaw: 0.7, tint: [0.8, 0.9, 1], frost: 0.7, blood: 0.25 }, { at: [0.8, -11.6, 12.9], hold: 0.35, jaw: 0.7, tint: [0.42, 0.4, 0.42], frost: 0.1, blood: 0.35 }];
/** Judas, Cassius and Brutus (34.61-67) as grown men, where the carved ones hung, and stirred by the same rule. */
export function wearMen(heads: Heads, men: Piece[]) {
  const h = heads as unknown as Skull, old = h.root.getObjectByName('emperor-sinners') as Mesh, P0 = varying(positionGeometry) as N, stir = swung(P0, attribute('aBody', 'vec4') as N, attribute('aHand', 'vec2') as N), v = V(); h.root.remove(old); old.geometry.dispose();
  const warp: Warp = { turn: h.jaws.turn, put: p => h.jaws.put(p).add(stir) };
  men.forEach((P, i) => {
    const g = P.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal'), M = MEN[i], J = new Float32Array(p.count * 2), B = new Float32Array(p.count * 4), H = new Float32Array(p.count * 2); for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k); J.set([i, M.jaw], k * 2); B.set([i, Math.max(0, i ? M.hold - v.y : v.z - 0.12), cl(v.x * 9, -1, 1), 0], k * 4); v.multiplyScalar(4.3).add(new Vector3(...M.at)); out(i, v); p.setXYZ(k, v.x, v.y, v.z); v.fromBufferAttribute(n, k); out(i, v, true); n.setXYZ(k, v.x, v.y, v.z); }
    g.setAttribute('aJaw', new BufferAttribute(J, 2)); g.setAttribute('aBody', new BufferAttribute(B, 4)); g.setAttribute('aHand', new BufferAttribute(H, 2));
    h.root.add(mesh(g, coat(P, { warp, frost: M.frost, grain: 0.7, grey: 0.35, bounce: 0.35, rub: 0.5, tint: vec3(...M.tint), over: ({ c, rough, p }) => { const wet = ramp(0.62 - M.blood * 0.25, 0.7 - M.blood * 0.2, fog(p.xy.mul(0.19).add(p.zz.mul(0.13))).r.mul(0.6).add(fog(p.xz.mul(0.53).add(p.yy.mul(0.21))).g.mul(0.4))).mul(M.blood + 0.3); c.assign(mix(c, vec3(0.085, 0.008, 0.007), wet)); rough.assign(mix(rough, float(0.28), wet)); } }), `man-${i}`));
  });
}

/** What stands still in its own measures. */
const still: Warp = { turn: tsl.vec4(0, 0, 0, 1), put: (p: N) => p };
/** The chest, the shoulders and the back in the ice. */
export function wearTrunk(old: Mesh, P: Piece) { old.geometry.dispose(); old.geometry = P.geometry; const m = coat(P, { warp: still, frost: 0.85, grain: 3.4, bounce: 0.34, grey: 0.25, tint: vec3(0.82, 0.86, 0.94) }); m.side = DoubleSide; old.material = m; }

/** How high the soles are, and how far apart the feet come: they were grown side by side. */
const LEGS = { top: 136, part: 21, lean: 0.17, yaw: 0.3 };
/** The two legs that come up out of the floor of the cave, soles to the sky. From the thigh up each leans away from the other. */
export function wearLegs(flank: Flank, P: Piece) {
  const old = flank.root.getObjectByName('emperor-legs')! as Group; for (const o of [...old.children] as Mesh[]) { o.geometry.dispose(); old.remove(o); }
  // Grown side by side, their skins had run together: every face goes with the leg it is more on, and a point both have is made twice.
  const from = P.geometry, p0 = from.getAttribute('position') as BufferAttribute, ix = from.index!, twin = [new Map<number, number>(), new Map<number, number>()], keep: number[] = [], side: number[] = [], index = new Uint32Array(ix.count);
  for (let i = 0; i < ix.count; i += 3) { const a = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], k = a.reduce((n, q) => n + p0.getX(q), 0) > 0 ? 1 : 0; a.forEach((q, j) => { let n = twin[k].get(q); if (n === undefined) { twin[k].set(q, n = keep.length); keep.push(q); side.push(k * 2 - 1); } index[i + j] = n; }); }
  const g = new BufferGeometry(); for (const name of Object.keys(from.attributes)) { const a = from.getAttribute(name) as BufferAttribute, d = new Float32Array(keep.length * a.itemSize); keep.forEach((q, n) => { for (let c = 0; c < a.itemSize; c++) d[n * a.itemSize + c] = a.getComponent(q, c); }); g.setAttribute(name, new BufferAttribute(d, a.itemSize)); } g.setIndex(new BufferAttribute(index, 1)); from.dispose(); g.computeBoundingBox();
  const p = g.getAttribute('position') as BufferAttribute, n = g.getAttribute('normal') as BufferAttribute, low = g.boundingBox!.min.y, tall = g.boundingBox!.max.y - low, q = V();
  // Each leans out from the thigh, and turns its foot out as the feet of the dead do.
  for (let i = 0; i < p.count; i++) { const s = side[i], h = cl((p.getY(i) - low) / tall - 0.12) / 0.88, lean = s * LEGS.lean * Math.min(1, h * 2.5), yaw = s * LEGS.yaw * sm((h - 0.35) / 0.5), mid = s * 11, put = (x: number, y: number, z: number) => { q.set(x * Math.cos(yaw) + z * Math.sin(yaw), y, z * Math.cos(yaw) - x * Math.sin(yaw)); return q.set(q.x * Math.cos(lean) + q.y * Math.sin(lean), q.y * Math.cos(lean) - q.x * Math.sin(lean), q.z); }; put(n.getX(i), n.getY(i), n.getZ(i)); n.setXYZ(i, q.x, q.y, q.z); put(p.getX(i) - mid, 0, p.getZ(i)); p.setXYZ(i, mid + q.x + s * LEGS.part * h ** 1.25, p.getY(i) - low + q.y + LEGS.top - tall, q.z); }
  const m = coat(P, { warp: still, frost: 0.5, grain: 3, bounce: 0.35, rub: 0.35, over: ({ c, rough, p }) => {
    // Down the locks run single hairs, black at the root of the fell and white with rime at its ends: the sculpture has the locks, not the hairs.
    const fell = ramp(90, 82, p.y), at = p.x.add(p.z.mul(0.8)), hair = fog(vec2(at.mul(0.55).add(p.y.mul(0.012)), p.y.mul(0.018))).g.mul(0.6).add(fog(vec2(at.mul(0.17), p.y.mul(0.011).add(0.4))).r.mul(0.4)).toVar(); c.mulAssign(mix(float(1), mix(0.1, 1.05, ramp(0.36, 0.62, hair)), fell)); rough.assign(mix(rough, float(0.9), fell));
  } }); m.side = DoubleSide; const o = mesh(g, m, 'legs', true); o.position.y = E.hip - 6; o.rotation.y = Math.atan2(E.flank.x, E.flank.z + 24 - old.position.z); /* the toes toward him who looks */ old.add(o);
}

/** A hand of his by itself, for another place: its `root` goes into a scene, and `pose(at, turn, curl, 0)` lays it. Made at loading, never in play. */
export async function handCopy(name = 'hand-far'): Promise<Hand> { const h = new Hand(false, name); wearHand(h, await sculpture('hand'), null); return h; }

/** What is baked and joined. The carved piece stays where a name is empty: when its .glb is there, name it here. `face-black` comes third among the faces; then `leg`, and the men `man-red`, `man-pale`, `man-black`. */
const IN = { hand: 'hand', bare: 'hand-bare', faces: ['face-red', 'face-pale', 'face-black'], trunk: 'trunk', leg: 'legs', men: ['man-red', 'man-pale', 'man-black'] };
/** All of him that is grown. Load it with the rest of him (`await grown()`), then put it on once: nothing is made in the fight. */
export async function grown() { const one = (n: string) => n ? sculpture(n) : null, [hand, bare, trunk, leg, faces, men] = await Promise.all([sculpture(IN.hand), sculpture(IN.bare), one(IN.trunk), one(IN.leg), Promise.all(IN.faces.map(sculpture)), Promise.all(IN.men.map(sculpture))]); return { hand, bare, trunk, leg, faces, men }; }
export function wear(body: { heads: Heads; hand: Hand; laid: { hand: Hand }; trunk: Mesh | null; flank: Flank }, G: Awaited<ReturnType<typeof grown>>) { wearHand(body.hand, G.hand, G.bare); wearHand(body.laid.hand, G.hand, null); wearFaces(body.heads, G.faces); if (G.men.length) wearMen(body.heads, G.men); if (body.trunk && G.trunk) wearTrunk(body.trunk, G.trunk); if (G.leg) wearLegs(body.flank, G.leg); }
void Vector3; void mixn; void grit; void vec2; void told;
