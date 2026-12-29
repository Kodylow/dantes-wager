import { BufferAttribute, BufferGeometry, CatmullRomCurve3, ConeGeometry, Group, Mesh, TorusGeometry, Vector3 } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { COILS, coilY, MINOS, PILLAR } from '../../../levels/lust/plan.ts';
import { fbm, limb, sculpt, smin, tint } from './sculpt.ts';
import { hide } from './matter.ts';
type P = [number, number, number];
/** Minos, forty metres high, seated in judgement. No face: a crown, a beard, and dark between them. */
export function minos(): Group {
  const g = new Group(), body = (x: number, y: number, z: number) => {
    let d = limb(x, y, z, [0, 8, -1], [0, 19, -1], 8, 7.2); const L = (a: P, b: P, r: number, q: number, k = 3) => { d = smin(d, limb(x, y, z, a, b, r, q), k); };
    L([0, 19, -1], [0, 27, 1.5], 7.4, 7.8, 4); L([-8.5, 29.5, 1.5], [8.5, 29.5, 1.5], 4.3, 4.3, 4); // chest and shoulders
    L([0, 30, 1], [0, 34.5, 5], 3.6, 3.1, 3); L([0, 35.6, 6], [0, 36.6, 6.4], 3.1, 2.9, 1.5); // neck and head, bowed
    for (const [x0, l, y1] of [[0, 9, 33], [-1.4, 6, 32], [1.5, 7, 32.4], [0.7, 8, 32]] as const) L([x0, y1, 8], [x0 * 1.6, 33 - l * 1.6, 10.5], 1.3, 0.35, 1.2); // beard
    L([10, 29, 1.5], [14.5, 19, 4], 3.3, 2.7, 2.5); L([14.5, 19, 4], [10.5, 13.6, 14], 2.6, 1.8, 2); L([10.5, 13.6, 14], [9.6, 12.8, 17.5], 1.8, 1.2, 1); // arm at rest on the knee
    L([-10, 29, 1.5], [-17, 23, 6], 3.3, 2.7, 2.5); L([-17, 23, 6], [-15, 27, 16], 2.6, 1.7, 2); L([-15, 27, 16], [-14.4, 26, 20], 1.6, 1.3, 1); L([-14.4, 26, 20], [-14.2, 23.6, 23.5], 0.75, 0.45, 0.6); // the arm that sends them down
    L([5, 8, 0], [8.5, 10.5, 14], 5, 4, 3); L([-5, 8, 0], [-8.5, 10.5, 14], 5, 4, 3); L([8.5, 10.5, 14], [8, 0, 16], 3.6, 2.6, 2); L([-8.5, 10.5, 14], [-8, 0, 16], 3.6, 2.6, 2);
    for (let i = 0; i < 9; i++) L([0, 11 + i * 2.2, -8.2 + Math.max(0, i - 4) * 0.55], [0, 12 + i * 2.2, -8.3 + Math.max(0, i - 4) * 0.55], 0.75, 0.75, 1.4); // spine
    for (const s of [-1, 1]) { L([s * 2.4, 27, -5.4], [s * 7.4, 23.6, -4.2], 1.5, 1.1, 2); for (let i = 0; i < 5; i++) L([s * 1.6, 22 - i * 2.1, -7.4], [s * 6.9, 20 - i * 2.2, -3], 0.55, 0.45, 1.1); }
    return d + fbm(x * 0.35, y * 0.28, z * 0.35) * 0.9;
  };
  const m = new Mesh(tint(sculpt(body, [-22, -1, -13], [20, 42, 26], 0.62), 0xffffff, 0.15), hide()); m.castShadow = m.receiveShadow = true; g.add(m);
  const seat = (x: number, y: number, z: number) => { let d = limb(x, y, z, [-9, 1, -2], [9, 1, -2], 8.5); d = smin(d, limb(x, y, z, [0, -2, 6], [0, -2, 22], 9, 5), 4); return d + fbm(x * 0.2, y * 0.35, z * 0.2) * 5; };
  const s = new Mesh(tint(sculpt(seat, [-26, -2, -18], [26, 13, 34], 1.1), 0x8a8294, 0.2), hide()); s.receiveShadow = true; g.add(s);
  const spikes = [tint(new TorusGeometry(3.5, 0.5, 8, 28).rotateX(Math.PI / 2 - 0.12).toNonIndexed(), 0xffffff)];
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, h = 3 + (i * 7 % 4) * 0.8; spikes.push(tint(new ConeGeometry(0.62, h, 5).translate(0, h / 2, 0).rotateX(0.16).rotateY(a).translate(Math.sin(a) * 3.4, 0, Math.cos(a) * 3.4).toNonIndexed(), 0xffffff)); }
  const crown = new Mesh(mergeGeometries(spikes), new MeshStandardNodeMaterial({ color: 0x17141c, metalness: 0.85, roughness: 0.42 })); crown.position.set(0, 38, 6.3); crown.castShadow = true; g.add(crown);
  return g;
}
/** The tail: from his back, behind the pillar, and twice about it. Two coils, for the second circle. The coils are the path. */
export function tail(): Group {
  const pts: Vector3[] = [], M = MINOS, n = COILS.per * COILS.turns, top: number[] = [];
  const lead: [number, number, number, number][] = [[M.x + 1, M.y + 7, M.z - 8, 2.2], [M.x + 9, M.y + 5, M.z - 13, 2], [M.x + 22, M.y + 7, M.z - 11, 1.9], [M.x + 33, M.y + 13, M.z - 4, 1.85], [M.x + 37.5, M.y + 19.5, M.z + 5, 1.8], [M.x + 34.5, M.y + 23.6, M.z + 11, 1.8]];
  for (const [x, y, z] of lead) { pts.push(new Vector3(x, y, z)); }
  for (let i = 0; i < n; i++) { const a = COILS.from + i * 2 * Math.PI / COILS.per, loose = COILS.slack.includes(i), R = COILS.r + (loose ? 3 : 0); pts.push(new Vector3(PILLAR.x + Math.sin(a) * R, coilY(i) - 1.02 - (loose ? 1.9 : 0), PILLAR.z + Math.cos(a) * R)); }
  const a = COILS.from + (n + 1.6) * 2 * Math.PI / COILS.per; pts.push(new Vector3(PILLAR.x + Math.sin(a) * (COILS.r + 1.5), coilY(n) + 0.2, PILLAR.z + Math.cos(a) * (COILS.r + 1.5))); pts.push(new Vector3(PILLAR.x + Math.sin(a + 0.35) * (COILS.r + 3.5), coilY(n) - 2, PILLAR.z + Math.cos(a + 0.35) * (COILS.r + 3.5)));
  const curve = new CatmullRomCurve3(pts), N = 560, R = 18, pos: number[] = [], idx: number[] = [], up = new Vector3(0, 1, 0), T = new Vector3(), S = new Vector3(), U = new Vector3(), q = new Vector3();
  for (let i = 0; i <= N; i++) {
    const u = i / N; curve.getPoint(u, q); curve.getTangent(u, T); S.crossVectors(T, up).normalize(); U.crossVectors(S, T); const tip = Math.min(1, (1 - u) * 16), root = 1 + Math.max(0, 0.12 - u) * 7, scale = 0.5 + 0.5 * Math.abs(Math.sin(i * 0.56)), ridge = 1 - 0.07 * (1 - scale);
    for (let j = 0; j < R; j++) { const b = j / R * Math.PI * 2, c = Math.cos(b), s = Math.sin(b), sq = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p, w = sq(c, 0.8) * 1.72 * tip * root * ridge, h = sq(s, 0.55) * 1.04 * tip * root * (s > 0.3 ? 1 - 0.03 * (1 - scale) : ridge); pos.push(q.x + S.x * w + U.x * h, q.y + S.y * w + U.y * h, q.z + S.z * w + U.z * h); }
    if (i < N) for (let j = 0; j < R; j++) { const o = i * R, k = (j + 1) % R; idx.push(o + j, o + k, o + R + j, o + k, o + R + k, o + R + j); }
  }
  top.length = 0; const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new Mesh(tint(geo, 0xffffff, 0.12), hide()); m.castShadow = m.receiveShadow = true; const g = new Group(); g.add(m); return g;
}
