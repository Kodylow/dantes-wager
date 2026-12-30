import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, RepeatWrapping, Uint16BufferAttribute, Vector3, type Mesh, type MeshStandardMaterial, type Texture } from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { M } from '../../../sim/guardians/minos/plan.ts';

/** Minos as tools/assets/minos-king.py leaves him: body, head and hand, each grown in a pose of its own. Here every point is given to the bones it goes with, and every bone is told how it lay when he was grown. */
export interface Piece { geometry: BufferGeometry; map: Texture; normal: Texture; orm: Texture }
export interface Figure { names: string[]; rest: Vector3[]; parent: number[]; bind: Matrix4[]; pieces: Record<'king' | 'head' | 'handL' | 'handR', Piece> }
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, ramp = (a: number, b: number, x: number) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); }, S = M.size;

/** How much larger his hands are than they were grown: he judges with them. */
const LARGE = 1.12;
/** The measures of tools/assets/minos-king.py: a place on what was grown, longest side 1, to a place in the fight. */
const ON = { king: (x: number, y: number, z: number) => V((x + 0.022) * 37, (y + 0.33) * 37, (z + 0.12) * 37), head: (x: number, y: number, z: number) => V(x * 17.5, y * 17.5 + 21.5, z * 17.5 + 2), hand: (x: number, y: number, z: number) => V((y + 0.2) * 11.5 * LARGE, -z * 11.5 * LARGE, -x * 11.5 * LARGE) };
/** Shoulder, elbow, wrist as he was grown; the two arms differ. */
const ARM = { L: [ON.king(0.185, 0.05, -0.133), ON.king(0.274, -0.138, -0.155), ON.king(0.378, -0.235, 0.04)], R: [ON.king(-0.225, 0.05, -0.115), ON.king(-0.315, -0.125, -0.15), ON.king(-0.413, -0.245, 0.045)] } as const;
/** How much thicker an arm becomes as it is drawn out to the length the fight asks of it. */
const THICK = 1.18;
const FINGER = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'], JOINT = [
  [[-0.13, -0.03, 0], [-0.24, 0.087, 0.038], [-0.311, 0.167, 0.055], [-0.345, 0.2, 0.065]], [[-0.053, 0.195, -0.06], [-0.047, 0.366, -0.06], [-0.044, 0.446, -0.001], [-0.04, 0.453, 0.095]], [[0.083, 0.2, -0.07], [0.105, 0.36, -0.06], [0.129, 0.446, -0.001], [0.137, 0.449, 0.094]],
  [[0.163, 0.182, -0.04], [0.21, 0.291, -0.02], [0.235, 0.325, 0.061], [0.236, 0.312, 0.11]], [[0.22, 0.076, -0.02], [0.273, 0.189, 0.005], [0.325, 0.175, 0.06], [0.35, 0.144, 0.096]],
].map(f => f.map(p => ON.hand(p[0], p[1], p[2])));
const HINGE = ON.head(0, -0.03, 0.1), OPEN = 0.45, BEARD = [ON.head(0, -0.23, 0.31), ON.head(0, -0.32, 0.31), ON.head(0, -0.4, 0.3)];

const names: string[] = [], rest: Vector3[] = [], parent: number[] = [], bind: Matrix4[] = [], id = (n: string) => names.indexOf(n), bone = (n: string, pa: string, at: Vector3, lay?: Matrix4) => { names.push(n); parent.push(id(pa)); rest.push(at); bind.push(lay ?? new Matrix4().makeTranslation(at)); };
const frame = (x: Vector3, y: Vector3, z: Vector3, at: Vector3) => new Matrix4().makeBasis(x, y, z).setPosition(at);
bone('Hips', '', V(0, -1.2, 0)); bone('Spine1', 'Hips', V(0, 2.1, 0)); bone('Spine2', 'Spine1', V(0, 5.4, 0)); bone('Chest', 'Spine2', V(0, 8.7, 0)); bone('Neck1', 'Chest', V(0, 15.2, 0.8)); bone('Neck2', 'Neck1', V(0, 17.2, 1.5)); bone('Head', 'Neck2', V(0, 19.4, 2.2));
bone('Jaw', 'Head', HINGE.clone(), new Matrix4().makeRotationX(OPEN).setPosition(HINGE));
{ const d = BEARD[0].clone().sub(HINGE).applyQuaternion(new Quaternion().setFromAxisAngle(V(1), -OPEN)).add(HINGE); BEARD.forEach((b, i) => bone(`Beard_${i}`, i ? `Beard_${i - 1}` : 'Jaw', d.clone().add(b).sub(BEARD[0]), new Matrix4().makeTranslation(b))); }
for (const h of ['L', 'R'] as const) {
  const s = h === 'L' ? 1 : -1, w = h === 'L' ? 'Left' : 'Right', [a, e, q] = ARM[h], up = V(s * S.half, S.shoulder, 0), wrist = V(s * (S.half + S.upper + S.fore), S.shoulder, 0);
  bone(`${w}Shoulder`, 'Chest', V(s * 2.6, 13.6, 0));
  // Like body.ts lays them: X down the bone, Z from the elbow's point towards the arm's inside, and on the forearm half way to the thumb.
  const along = q.clone().sub(a).normalize(), pole = e.clone().sub(a); pole.addScaledVector(along, -pole.dot(along)).normalize(); const lay = (from: Vector3, to: Vector3, long: number, inn: Vector3) => { const X = to.clone().sub(from), n = X.length(); X.multiplyScalar(s / n); const Z = inn.clone().addScaledVector(X, -inn.dot(X)).normalize(), Y = Z.clone().cross(X); return frame(X.multiplyScalar(n / long), Y.divideScalar(THICK), Z.divideScalar(THICK), from); };
  const fd = q.clone().sub(e).normalize(), i1 = pole.clone().negate().addScaledVector(fd, pole.dot(fd)).normalize(), th = V(0, 1, 0.3); th.addScaledVector(fd, -th.dot(fd)).normalize();
  bone(`${w}Arm`, `${w}Shoulder`, up, lay(a, e, S.upper, pole.clone().negate())); bone(`${w}ForeArm`, `${w}Arm`, V(s * (S.half + S.upper), S.shoulder, 0), lay(e, q, S.fore, i1.multiplyScalar(0.5).addScaledVector(th, 0.5))); bone(`${w}Hand`, `${w}ForeArm`, wrist, new Matrix4());
  FINGER.forEach((f, k) => { const J = JOINT[k].map(p => V(p.x * s, p.y, p.z)); let at = J[0].clone().add(wrist); for (let j = 0; j < 3; j++) {
    const X = J[j + 1].clone().sub(J[j]), n = X.length(), pa = j ? `${w}${f}${j}` : `${w}Hand`; if (k === 0) bone(`${w}${f}${j + 1}`, pa, J[j].clone().add(wrist), new Matrix4().makeTranslation(J[j]));
    else { X.multiplyScalar(s / n); const Z = V(0, 0, 1).addScaledVector(X, -X.z).normalize(); bone(`${w}${f}${j + 1}`, pa, at.clone(), frame(X, Z.clone().cross(X), Z, J[j])); at = at.clone().add(V(s * n, 0, 0)); }
  } });
}

/** Up to four bones for every point; what `share` hands out is kept if it is among the four greatest. */
export function bound(g: BufferGeometry, share: (p: Vector3, give: (bone: number, w: number) => void) => void, bones = names.length) {
  const P = g.getAttribute('position'), n = P.count, J = new Uint16Array(n * 4), W = new Float32Array(n * 4), p = V(), w = new Float32Array(bones); for (let i = 0; i < n; i++) {
    w.fill(0); share(p.fromBufferAttribute(P, i), (b, k) => { if (k > 0) w[b] += k; }); let t = 0; for (let q = 0; q < 4; q++) { let m = 0; for (let b = 1; b < w.length; b++) if (w[b] > w[m]) m = b; J[i * 4 + q] = m; t += W[i * 4 + q] = w[m]; w[m] = 0; } for (let q = 0; q < 4; q++) W[i * 4 + q] /= t || 1;
  } g.setAttribute('kJoint', new Uint16BufferAttribute(J, 4)); g.setAttribute('kWeight', new BufferAttribute(W, 4)); return g;
}
const B = Object.fromEntries(names.map((n, i) => [n, i])) as Record<string, number>, d0 = V(), d1 = V();
/** Along the spine, 0 the hips to 3 the breast. */
const SPINE = ['Hips', 'Spine1', 'Spine2', 'Chest'].map(n => B[n]);
function king(p: Vector3, give: (b: number, w: number) => void) {
  const h = p.x > 0 ? 'L' : 'R', w = h === 'L' ? 'Left' : 'Right', x = Math.abs(p.x), [a, e, q] = ARM[h], up = d0.subVectors(e, a), n = up.length(); up.divideScalar(n); const t = d1.subVectors(p, a).dot(up) / n;
  const low = ramp(6.6, 7.7, x - Math.max(0, 4 - p.y) * 0.35), high = ramp(-0.3, 0.42, t) * ramp(4.6, 7.8, x), k = ramp(9.6, 12.4, p.y), arm = low * (1 - k) + high * k, way = d0.clone().add(d1.subVectors(q, e).normalize()).normalize(), fore = ramp(-1.7, 1.7, d1.subVectors(p, e).dot(way));
  give(B[`${w}Arm`], arm * (1 - fore)); give(B[`${w}ForeArm`], arm * fore); const own = 1 - arm, neck = ramp(14.6, 17, p.y) * ramp(6, 4, x) * (p.z < -3 ? 0.45 : 0.85), yoke = ramp(2.5, 7.5, x) * ramp(8.5, 12.5, p.y) * 0.75; give(B.Neck1, own * neck); give(B[`${w}Shoulder`], own * (1 - neck) * yoke);
  const s = cl((p.y + 0.6) / 3, 0, 2.9999), i = Math.floor(s), f = ramp(0, 1, s - i), r = own * (1 - neck) * (1 - yoke); give(SPINE[i], r * (1 - f)); give(SPINE[i + 1], r * f);
}
function head(p: Vector3, give: (b: number, w: number) => void) {
  const x = Math.abs(p.x) / 17.5, y = (p.y - 21.5) / 17.5, z = (p.z - 2) / 17.5, phi = Math.atan2(-(y + 0.03), z - 0.1), hang = ramp(-0.2, -0.27, y) * ramp(0.16, 0.22, z) * ramp(0.27, 0.19, x), jaw = ramp(0.2, 0.48, phi) * ramp(0.1, 0.22, z) * ramp(0.32, 0.2, x);
  // The collar lies on his breast and the neck comes up out of it; the hair of his nape lies on his back.
  const still = z > -0.04 ? ramp(0.2, 0.03, y + 0.2 + 1.08 * z) * (1 - hang) * Math.max(ramp(0.22, 0.17, z), ramp(0.2, 0.26, x)) : ramp(-0.02, -0.36, y) * 0.8, go = 1 - still; give(B.Chest, still * still); give(B.Neck1, still * go); give(B.Neck2, still * go); 
  const b = cl((-y - 0.24) / 0.085, 0, 1.9999), i = Math.floor(b), f = ramp(0, 1, b - i), face = go * go + 0; give(B[`Beard_${i}`], face * jaw * hang * (1 - f)); give(B[`Beard_${i + 1}`], face * jaw * hang * f); give(B.Jaw, face * jaw * (1 - hang)); give(B.Head, face * (1 - jaw));
}
const near = (p: Vector3, a: Vector3, b: Vector3) => { const d = d0.subVectors(b, a), u = cl(d1.subVectors(p, a).dot(d) / d.lengthSq()); return d1.copy(a).addScaledVector(d, u).distanceTo(p); };
const hand = (s: number) => { const w = s > 0 ? 'Left' : 'Right', J = JOINT.map(f => f.map(p => V(p.x * s, p.y, p.z))), o = V(), knuck = J.slice(1).map(f => f[0].clone()); return (p: Vector3, give: (b: number, w: number) => void) => {
  let palm = 9; for (const k of knuck) palm = Math.min(palm, near(p, o, k)); palm = Math.min(palm, near(p, o, J[0][0])); const put = (b: number, d: number) => give(b, 1 / (0.02 + d ** 6)); put(B[`${w}Hand`], palm * 0.9); for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) put(B[`${w}${FINGER[k]}${j + 1}`], near(p, J[k][j], J[k][j + 1]));
}; };

/** One closed skin as tools/assets/giant.py leaves it: `file` in public/assets/body. */
export async function piece(file: string): Promise<Piece> {
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL(`assets/body/${file}.glb`, new URL(import.meta.env.BASE_URL, document.baseURI)).href); g.scene.updateMatrixWorld(true); let o: Mesh | null = null; g.scene.traverse(q => { if ((q as Mesh).isMesh) o = q as Mesh; });
  const { geometry: from, matrixWorld, material } = o! as Mesh, m = material as MeshStandardMaterial, geometry = new BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = from.getAttribute(k), n = a.itemSize, f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(i, c); geometry.setAttribute(k, new BufferAttribute(f, n)); }
  geometry.setIndex(from.index); geometry.applyMatrix4(matrixWorld); for (const t of [m.map, m.normalMap, m.roughnessMap]) { t!.anisotropy = 8; t!.wrapS = t!.wrapT = RepeatWrapping; } return { geometry, map: m.map!, normal: m.normalMap!, orm: m.roughnessMap! };
}
/** The arm goes into the iron at the wrist, which was made for a thinner one. */
function cuffed(g: BufferGeometry) { const P = g.getAttribute('position'), p = V(), d = V(), o = V(); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const [, e, w] = ARM[p.x > 0 ? 'L' : 'R']; if (p.distanceTo(w) > 7) continue; d.subVectors(w, e).normalize(); const t = o.subVectors(p, w).dot(d); if (t < -4) continue; o.copy(w).addScaledVector(d, t); const k = 1 - 0.36 * ramp(-3.6, -0.6, t); p.sub(o).multiplyScalar(k).add(o); P.setXYZ(i, p.x, p.y, p.z); } return g; }
/** The other hand, as a glass shows it. */
function mirrored(g: BufferGeometry) { const o = g.clone(); for (const k of ['position', 'normal']) { const a = o.getAttribute(k); for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); } const ix = o.index!; for (let i = 0; i < ix.count; i += 3) { const b = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, b); } return o; }

let asked: Promise<Figure> | null = null;
/** Fetched once. The level's loading screen waits for it. */
export const fetchMinos = (): Promise<Figure> => asked ??= Promise.all(['king', 'head', 'hand'].map(n => piece(`minos-${n}`))).then(([k, f, l]) => {
  cuffed(k.geometry); l.geometry.scale(LARGE, LARGE, LARGE); const r = { ...l, geometry: bound(mirrored(l.geometry), hand(-1)) }; bound(k.geometry, king); bound(f.geometry, head); bound(l.geometry, hand(1)); return { names, rest, parent, bind, pieces: { king: k, head: f, handL: l, handR: r } };
});
