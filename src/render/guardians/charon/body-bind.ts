import { Matrix4, Vector3 } from 'three/webgpu';
import { M } from '../../../sim/guardians/charon/plan.ts';
import { bound, piece, type Piece } from '../minos/body-bind.ts';

/** Charon as tools/assets/charon.py leaves him: one closed skin, in the pose he was grown in. Here every point is given to the bones it goes with, and every bone is told how it lay. */
export interface Figure { names: string[]; rest: Vector3[]; parent: number[]; bind: Matrix4[]; pieces: Record<'whole', Piece> }
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, ramp = (a: number, b: number, x: number) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); }, S = M.size, T = 34, ON = (x: number, y: number, z: number) => V(x * T, y * T, z * T);
/** Shoulder, elbow, wrist as he was grown. */
const ARM = { L: [ON(0.145, 0.285, -0.01), ON(0.2, 0.125, 0), ON(0.212, -0.005, 0.045)], R: [ON(-0.145, 0.285, -0.01), ON(-0.197, 0.13, 0), ON(-0.206, -0.005, 0.042)] } as const;
/** Knuckles, the bend of the fingers and their ends; the root of the thumb, its bend, its end. For his left; the right is its likeness. */
const CLAW = { knuckle: ON(0.216, -0.052, 0.066), bend: ON(0.22, -0.092, 0.074), end: ON(0.18, -0.138, 0.05), root: ON(0.194, -0.035, 0.05), thumb: ON(0.172, -0.072, 0.05), tip: ON(0.165, -0.11, 0.046) };
/** How much larger his hands are than they were grown, and how much thicker an arm is that is drawn out so far. */
const LARGE = 1.35, THICK = 1.12;
/** Where the hair hangs from, and where it bends. */ export const /** Half the way from eye to eye; and how far the middle of his face is from the middle of him. */ EYE = ON(0.0209, 0.4045, 0.0945), ASKEW = 0.13, BEARD = [ON(0, 0.365, 0.05), ON(0, 0.285, 0.09), ON(0, 0.205, 0.095)], MANE = [ON(0, 0.39, -0.05), ON(0, 0.295, -0.09), ON(0, 0.215, -0.1)];

const names: string[] = [], rest: Vector3[] = [], parent: number[] = [], bind: Matrix4[] = [], id = (n: string) => names.indexOf(n), bone = (n: string, pa: string, at: Vector3, lay?: Matrix4) => { names.push(n); parent.push(id(pa)); rest.push(at); bind.push(lay ?? new Matrix4().makeTranslation(at)); };
const frame = (x: Vector3, y: Vector3, z: Vector3, at: Vector3) => new Matrix4().makeBasis(x, y, z).setPosition(at);
bone('Hips', '', V()); bone('Spine1', 'Hips', V(0, 2.6, 0)); bone('Spine2', 'Spine1', V(0, 5.2, 0)); bone('Chest', 'Spine2', V(0, 7.8, 0)); bone('Neck', 'Chest', V(0, 10.9, 0.2)); bone('Head', 'Neck', V(0, 12.4, 0.6));
BEARD.forEach((b, i) => bone(`Beard${i}`, i ? `Beard${i - 1}` : 'Head', b)); MANE.forEach((b, i) => bone(`Mane${i}`, i ? `Mane${i - 1}` : 'Head', b));
/** In the frame of a hand, fingers +X (his right: -X), back +Y, thumb +Z: where each part of the claw begins. */
export const HAND: Record<'L' | 'R', Vector3[]> = { L: [], R: [] };
for (const h of ['L', 'R'] as const) {
  const s = h === 'L' ? 1 : -1, w = h === 'L' ? 'Left' : 'Right', [a, e, q] = ARM[h], up = V(s * S.half, S.shoulder, 0); bone(`${w}Shoulder`, 'Chest', V(s * 2.2, 9.6, 0));
  const along = q.clone().sub(a).normalize(), pole = V(s * 0.6, 0, -0.8); pole.addScaledVector(along, -pole.dot(along)).normalize(); const lay = (from: Vector3, to: Vector3, long: number, inn: Vector3) => { const X = to.clone().sub(from), n = X.length(); X.multiplyScalar(s / n); const Z = inn.clone().addScaledVector(X, -inn.dot(X)).normalize(), Y = Z.clone().cross(X); return frame(X.multiplyScalar(n / long), Y.divideScalar(THICK), Z.divideScalar(THICK), from); };
  const m = (p: Vector3) => V(p.x * s, p.y, p.z), F = m(CLAW.knuckle).sub(q).normalize(), back = V(s * 0.35, 0, 1); back.addScaledVector(F, -back.dot(F)).normalize(); const X = F.clone().multiplyScalar(s), th = X.clone().cross(back), fd = q.clone().sub(e).normalize(), i1 = pole.clone().negate().addScaledVector(fd, pole.dot(fd)).normalize(), t1 = th.clone().addScaledVector(fd, -th.dot(fd)).normalize();
  bone(`${w}Arm`, `${w}Shoulder`, up, lay(a, e, S.upper, pole.clone().negate())); bone(`${w}ForeArm`, `${w}Arm`, V(s * (S.half + S.upper), S.shoulder, 0), lay(e, q, S.fore, i1.multiplyScalar(0.5).addScaledVector(t1, 0.5)));
  const wrist = V(s * (S.half + S.upper + S.fore), S.shoulder, 0), k = 1 / LARGE, H = (at: Vector3) => frame(X.clone().multiplyScalar(k), back.clone().multiplyScalar(k), th.clone().multiplyScalar(k), at), own = H(q), inv = own.clone().invert(); bone(`${w}Hand`, `${w}ForeArm`, wrist, own);
  for (const [n, p] of [['Fingers', CLAW.knuckle], ['Tips', CLAW.bend], ['Thumb', CLAW.root], ['ThumbTip', CLAW.thumb]] as const) { const at = m(p), l = at.clone().applyMatrix4(inv); HAND[h].push(l); bone(`${w}${n}`, n === 'Tips' ? `${w}Fingers` : n === 'ThumbTip' ? `${w}Thumb` : `${w}Hand`, wrist.clone().add(l), H(at)); }
}
const B = Object.fromEntries(names.map((n, i) => [n, i])) as Record<string, number>, d0 = V(), d1 = V(), SPINE = ['Hips', 'Spine1', 'Spine2', 'Chest'].map(n => B[n]);
const near = (p: Vector3, a: Vector3, b: Vector3) => { const d = d0.subVectors(b, a), u = cl(d1.subVectors(p, a).dot(d) / d.lengthSq()); return d1.copy(a).addScaledVector(d, u).distanceTo(p); };
function robe(p: Vector3, give: (b: number, w: number) => void) {
  const h = p.x > 0 ? 'L' : 'R', s = p.x > 0 ? 1 : -1, w = h === 'L' ? 'Left' : 'Right', x = Math.abs(p.x), [a, e, q] = ARM[h], up = d0.subVectors(e, a), n = up.length(); up.divideScalar(n); const t = d1.subVectors(p, a).dot(up) / n, low = ramp(4.35, 4.95, x), high = ramp(-0.2, 0.35, t) * ramp(3.4, 5.2, x), k = ramp(5.5, 8, p.y), arm = (p.y < -6 ? 0 : 1) * (low * (1 - k) + high * k), way = d0.clone().add(d1.subVectors(q, e).normalize()).normalize(), fore = ramp(-1.3, 1.3, d1.subVectors(p, e).dot(way)), palm = ramp(-0.7, 0.7, d1.subVectors(p, q).dot(d0.subVectors(q, e).normalize()));
  give(B[`${w}Arm`], arm * (1 - fore)); give(B[`${w}ForeArm`], arm * fore * (1 - palm));
  if (arm * fore * palm > 0) { const m = (v: Vector3) => V(v.x * s, v.y, v.z), C = { a: m(CLAW.knuckle), b: m(CLAW.bend), c: m(CLAW.end), d: m(CLAW.root), e: m(CLAW.thumb), f: m(CLAW.tip) }, L: [string, number][] = [['Hand', Math.min(near(p, q, C.a), near(p, q, C.d))], ['Fingers', near(p, C.a, C.b)], ['Tips', near(p, C.b, C.c)], ['Thumb', near(p, C.d, C.e)], ['ThumbTip', near(p, C.e, C.f)]].map(([n, d]) => [n as string, 1 / (0.02 + (d as number) ** 5)]), sum = L.reduce((q, [, k]) => q + k, 0); for (const [n, k] of L) give(B[w + n], arm * fore * palm * k / sum); }
  const own = 1 - arm, neck = ramp(10.6, 12, p.y) * ramp(3.6, 2, x), yoke = ramp(1.8, 5, x) * ramp(7, 10, p.y) * 0.75; give(B.Neck, own * neck); give(B[`${w}Shoulder`], own * (1 - neck) * yoke); const u = cl(p.y / 2.6, 0, 2.9999), i = Math.floor(u), f = ramp(0, 1, u - i), r = own * (1 - neck) * (1 - yoke); give(SPINE[i], r * (1 - f)); give(SPINE[i + 1], r * f);
}
function hair(p: Vector3, give: (b: number, w: number) => void) {
  const x = Math.abs(p.x) / T, y = p.y / T, z = p.z / T, hang = ramp(0.375, 0.335, y), front = ramp(-0.01, 0.045, z), lies = hang * ramp(0.075, 0.125, x) * ramp(0.27, 0.31, y) * ramp(0.09, 0.05, Math.abs(z)) * 0.85, go = hang * (1 - lies); give(B.Head, 1 - hang); give(B.Chest, lies);
  for (const [n, k] of [['Beard', front], ['Mane', 1 - front]] as const) { const b = cl((0.345 - y) / 0.075, 0, 1.9999), i = Math.floor(b), f = ramp(0, 1, b - i); give(B[`${n}${i}`], go * k * (1 - f)); give(B[`${n}${i + 1}`], go * k * f); }
}
/** How much of a point is his white hair: it is one skin with the robe, and is told from it by where it lies. */
const white = (p: Vector3) => { const x = Math.abs(p.x) / T, y = p.y / T, z = p.z / T; return Math.max(ramp(0.3, 0.34, y), ramp(0.118, 0.092, x) * Math.max(ramp(0.052, 0.074, z) * ramp(0.1, 0.15, y), ramp(-0.062, -0.084, z) * ramp(0.14, 0.19, y))); };
function whole(p: Vector3, give: (b: number, w: number) => void) { const h = white(p); if (h < 0.999) robe(p, (b, w) => give(b, w * (1 - h))); if (h > 0.001) hair(p, (b, w) => give(b, w * h)); }
let asked: Promise<Figure> | null = null;
/** Fetched once. The level's loading screen waits for it. */
export const fetchCharon = (): Promise<Figure> => asked ??= piece('charon-whole').then(w => { bound(w.geometry, whole, names.length); return { names, rest, parent, bind, pieces: { whole: w } }; });
