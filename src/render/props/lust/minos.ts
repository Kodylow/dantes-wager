import { BufferAttribute, BufferGeometry, CatmullRomCurve3, ConeGeometry, DoubleSide, Group, LatheGeometry, Matrix4, Mesh, MeshBasicNodeMaterial, Object3D, PlaneGeometry, TorusGeometry, Vector2, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { COILS, coilY, MINOS, PILLAR } from '../../../levels/lust/plan.ts';
import { coarse, noise, tint } from './sculpt.ts';
import { ashlar, crag } from './mason.ts';
import { UNSEEN } from '../../arena/place.ts';
import { hide, masonry, rock } from './matter.ts';
import { ghost, small } from './stone.ts';
import { unpack, url, type Part } from './souls.ts';
import { overlay } from '../../skins/scans.ts';
import { mx_noise_float } from '../../noise.ts';
import type { Tick } from '../types.ts';
import { TURNS } from '../../../story/lust.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type A = any; const T = TSL as unknown as Record<keyof typeof TSL, A>, { color, float, vec3 } = T;
/** What each part of him is made of, in the order of the file: old hide, a robe the wind has eaten, hair, beaten iron. */
const flesh = () => { const m = hide(); m.vertexColors = false; return m; };
const robe = (() => { const m = new MeshStandardNodeMaterial({ side: DoubleSide }), k = T.attribute('aSkin', 'vec2').x, p = T.positionWorld, wear = mx_noise_float(p.mul(0.3)) as A, warp = mx_noise_float(p.mul(vec3(2.4, 0.35, 2.4))) as A; m.colorNode = vec3(0.075, 0.062, 0.07).mul(wear.mul(0.5).add(1)).mul(warp.mul(0.35).add(0.95)).mul(k.mul(k).mul(0.85).add(0.15)); m.roughnessNode = float(0.95); return overlay(m, 'cloth', { size: 3.2, strong: 0.7 }); })();
const hair = (() => { const m = new MeshStandardNodeMaterial(), k = T.attribute('aSkin', 'vec2').x, p = T.positionWorld, lock = mx_noise_float(p.mul(vec3(5, 0.5, 5))) as A; m.colorNode = vec3(0.2, 0.195, 0.2).mul(lock.mul(0.7).add(0.9)).mul(k.mul(k).mul(0.9).add(0.1)); m.roughnessNode = float(0.62); return overlay(m, 'bark', { size: 2.4, strong: 0.8 }); })();
const iron = (() => { const m = new MeshStandardNodeMaterial({ metalness: 0.75 }), k = T.attribute('aSkin', 'vec2').x; m.colorNode = vec3(0.09, 0.088, 0.092).mul(k.mul(0.7).add(0.3)); m.roughnessNode = float(0.42); return overlay(m, 'iron', { size: 2.6 }); })();
/** Minos, forty metres high, seated in judgement. No face: an iron mask under a crown, and a pale light in its slits. Made by tools/places/minos.py. */
export function minos(): Group {
  const g = new Group(), him = new Group(); g.add(him);
  him.userData.ready = (async () => {
    const [{ span, parts }, bin] = await Promise.all([fetch(url('minos.json')).then(r => r.json() as Promise<{ span: number; parts: Part[] }>), fetch(url('minos.bin')).then(r => r.arrayBuffer())]), stuff = [flesh(), robe, hair, iron];
    parts.forEach((p, i) => { const o = new Mesh(unpack(bin, p, span), stuff[i]); o.receiveShadow = true; him.add(o); if (i < 2) { const s = new Mesh(coarse(o.geometry, 0.55, 0.3), ghost); s.castShadow = true; s.layers.set(UNSEEN); him.add(s); } });
  })();
  // What burns behind the mask.
  const H = new Vector3(0, 35, 3.6), up = new Vector3(0, 7.6, 5.6).normalize(), fwd = new Vector3(0, -up.z, up.y), eye = new MeshBasicNodeMaterial({ fog: false }); eye.colorNode = color(0xd2dcf4).mul(1.5); const lamp = new Mesh(new PlaneGeometry(6.6, 1.1), eye); lamp.position.copy(H).addScaledVector(up, 4.95).addScaledVector(fwd, 3.7); lamp.lookAt(lamp.position.clone().add(fwd)); g.add(lamp);
  // His seat: a mass of the hall's own rock, hewn a little, on a stair of ruined courses.
  const box = (id: string, c: [number, number, number], h: [number, number, number]) => small(id, [MINOS.x + c[0], MINOS.y + c[1], MINOS.z + c[2]], h, 0), rocks = [crag(box('seat', [0, 1.5, -3], [14, 6.4, 11]), { cell: 1.1, rough: 1.3, taper: -0.25, down: 0, tint: 0xa6acb8 })], hewn = [ashlar(box('dais', [0, -1.6, 14], [22, 2.4, 22]), { tint: 0xb4b7bf, course: 1.3, worn: 0.12 }), ...[-1, 1].map(s => ashlar(box('arm', [s * 15.6, 3, -2], [2.6, 8.4, 10]), { tint: 0xb4b7bf, course: 1.3, worn: 0.12 }))];
  for (const [q, m] of [[rocks, rock()], [hewn, masonry()]] as const) { const o = new Mesh(mergeGeometries([...q]).translate(-MINOS.x, -MINOS.y, -MINOS.z), m); o.receiveShadow = o.castShadow = true; g.add(o); }
  // Two fires at his feet, in iron bowls a man could lie down in. All the warmth there is in this circle is his, and it is for seeing who comes.
  for (const s of [-1, 1]) {
    const x = s * 15, z = 29, bowl = new LatheGeometry([[0.3, -1.4], [1, -1.5], [2.2, -0.9], [3, 0], [3.3, 0.5], [3.1, 0.55], [2.7, 0.2], [0, -0.5]].map(([a, b]) => new Vector2(a, b)), 26); bowl.setAttribute('aSkin', new BufferAttribute(new Float32Array(bowl.getAttribute('position').count * 2).fill(1), 2));
    const o = new Mesh(bowl, iron); o.position.set(x, 10.4, z); o.castShadow = o.receiveShadow = true; const p = new Mesh(ashlar(box('plinth', [x, 3.4, z], [2.1, 5.8, 2.1]), { tint: 0xb4b7bf, course: 1.2, worn: 0.1 }).translate(-MINOS.x, -MINOS.y, -MINOS.z), masonry()); p.castShadow = p.receiveShadow = true;
    const f = new Object3D(); f.position.set(x, 10.6, z); f.userData.fire = { size: 3, power: 1, great: true, unlit: true }; g.add(o, p, f);
  }
  // The crown: an iron band, and spikes hammered out of it, some bent, some gone.
  const spikes = [new TorusGeometry(4.75, 0.42, 8, 40).scale(1, 1, 2.1).rotateX(Math.PI / 2).toNonIndexed()];
  for (let i = 0; i < 17; i++) { if (i === 4 || i === 11) continue; const a = i / 17 * Math.PI * 2, h = 3 + (i * 7 % 5) * 0.85; spikes.push(new ConeGeometry(0.62, h, 4).scale(1, 1, 0.45).translate(0, h / 2, 0).rotateZ(((i * 5) % 7 - 3) * 0.035).rotateX(0.2).rotateY(a).translate(Math.sin(a) * 4.75, 0.2, Math.cos(a) * 4.75).toNonIndexed()); }
  const cg = mergeGeometries(spikes); cg.setAttribute('aSkin', new BufferAttribute(new Float32Array(cg.getAttribute('position').count * 2).fill(1), 2)); const crown = new Mesh(cg, iron); crown.position.copy(H).addScaledVector(up, 7.0); crown.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), up); crown.castShadow = crown.receiveShadow = true; g.add(crown);
  return g;
}
/** The tail: from his back, behind the pillar, and twice about it. Two coils, for the second circle. The coils are the path. */
export function tail(): Group {
  const pts: Vector3[] = [], M = MINOS, n = COILS.per * COILS.turns, top: number[] = [];
  const lead: [number, number, number, number][] = [[M.x + 1, M.y + 7, M.z - 8, 2.2], [M.x + 9, M.y + 5, M.z - 13, 2], [M.x + 22, M.y + 7, M.z - 11, 1.9], [M.x + 33, M.y + 13, M.z - 4, 1.85], [M.x + 37.5, M.y + 19.5, M.z + 5, 1.8], [M.x + 34.5, M.y + 23.6, M.z + 11, 1.8]];
  for (const [x, y, z] of lead) { pts.push(new Vector3(x, y, z)); }
  for (let i = 0; i < n; i++) { const a = COILS.from + i * 2 * Math.PI / COILS.per, loose = COILS.slack.includes(i), R = COILS.r + (loose ? 3 : 0); pts.push(new Vector3(PILLAR.x + Math.sin(a) * R, coilY(i) - 1.02 - (loose ? 1.9 : 0), PILLAR.z + Math.cos(a) * R)); }
  const a = COILS.from + (n + 1.6) * 2 * Math.PI / COILS.per; pts.push(new Vector3(PILLAR.x + Math.sin(a) * (COILS.r + 1.5), coilY(n) + 0.2, PILLAR.z + Math.cos(a) * (COILS.r + 1.5))); pts.push(new Vector3(PILLAR.x + Math.sin(a + 0.35) * (COILS.r + 3.5), coilY(n) - 2, PILLAR.z + Math.cos(a + 0.35) * (COILS.r + 3.5)));
  const curve = new CatmullRomCurve3(pts), N = 760, R = 24, pos: number[] = [], spine: number[] = [], idx: number[] = [], skin: number[] = [], studs: BufferGeometry[] = [], up = new Vector3(0, 1, 0), F = new Vector3(), S = new Vector3(), U = new Vector3(), q = new Vector3();
  for (let i = 0; i <= N; i++) {
    // Drawn over its bones in rings, each a little unlike the last; between two rings the hide folds in.
    const u = i / N; curve.getPoint(u, q); curve.getTangent(u, F); S.crossVectors(F, up).normalize(); U.crossVectors(S, F); const tip = Math.min(1, (1 - u) * 16), root = 1 + Math.max(0, 0.12 - u) * 7, beat = i * 0.36 + noise(i * 0.06, 1, 1) * 3.2, fold = Math.abs(Math.sin(beat)) ** 0.45;
    for (let j = 0; j < R; j++) {
      const b = j / R * Math.PI * 2, c = Math.cos(b), s = Math.sin(b), sq = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p, side = 1 - Math.max(0, s) ** 2, sag = noise(i * 0.07, b * 1.4, 5) * 0.16 * side, crease = 1 - (1 - fold) * (0.022 + 0.075 * side), w = sq(c, 0.8) * 1.72 * tip * root * (crease + sag), h = sq(s, 0.55) * 1.04 * tip * root * (s > 0.3 ? 1 - 0.03 * (1 - fold) : crease + sag);
      pos.push(q.x + S.x * w + U.x * h, q.y + S.y * w + U.y * h, q.z + S.z * w + U.z * h); spine.push(q.x, q.y, q.z, u); skin.push(0.6 + 0.4 * fold * (s < -0.5 ? 0.6 : 1), 0);
    }
    if (i < N) for (let j = 0; j < R; j++) { const o = i * R, k = (j + 1) % R; idx.push(o + j, o + R + j, o + k, o + k, o + R + j, o + R + k); }
    // Horn along both shoulders of it, off the tread.
    if (i % 13 === 3 && tip === 1) for (const e of [-1, 1]) { const k = 0.2 + 0.1 * noise(i, e, 3) + 0.06, o = new ConeGeometry(k * 0.75, k * 2, 5).translate(0, k * 0.7, 0).rotateZ(-e * 0.95).toNonIndexed(), P = new Vector3().copy(q).addScaledVector(S, e * 1.5 * root).addScaledVector(U, 0.66 * root); o.applyMatrix4(new Matrix4().makeBasis(S, U, F.clone().negate()).setPosition(P)); o.setAttribute('aSpine', new BufferAttribute(new Float32Array(Array.from({ length: o.getAttribute('position').count }, () => [q.x, q.y, q.z, u]).flat()), 4)); studs.push(o); }
  }
  top.length = 0; let geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('aSkin', new BufferAttribute(new Float32Array(skin), 2)); geo.setAttribute('aSpine', new BufferAttribute(new Float32Array(spine), 4)); geo.setIndex(idx); geo.computeVertexNormals(); geo = geo.toNonIndexed(); for (const o of studs) { o.deleteAttribute('uv'); o.setAttribute('aSkin', new BufferAttribute(new Float32Array(o.getAttribute('position').count * 2).fill(0.8), 2)); } geo = mergeGeometries([geo, ...studs]);
  // While he judges it winds: everything past `wound` is drawn in to the line it will lie on, so the end of it runs round the stone like a whip (5.11).
  const wound = T.uniform(2), at4 = T.attribute('aSpine', 'vec4'), pelt = hide().clone() as MeshStandardNodeMaterial, thick = wound.sub(at4.w).mul(22).clamp(0, 1).pow(0.6).mul(T.exp(wound.sub(at4.w).abs().mul(-14)).mul(0.35).add(1)); pelt.positionNode = at4.xyz.add(T.positionLocal.sub(at4.xyz).mul(thick));
  const last = pts.length - 1, lap = (k: number) => (lead.length - 1 + COILS.per * k) / last;
  const m = new Mesh(tint(geo, 0xffffff, 0.12), pelt); m.castShadow = m.receiveShadow = true; const g = new Group(); g.add(m);
  g.userData.tick = ((_t, _dt, _sim, scene) => {
    if (scene?.id !== 'lust-minos' || scene.shot > 2) { wound.value = 2; return; } if (scene.shot < 2) { wound.value = lap(0.05); return; }
    const pass = (a: number, b: number) => { const x = Math.min(1, Math.max(0, (scene.u - a) / (b - a))); return x < 1 ? x * x * (1.9 - 0.9 * x) : 1; }; wound.value = lap(0.05) + (lap(1) - lap(0.05)) * pass(TURNS[0][0], TURNS[0][1]) + (1.06 - lap(1)) * pass(TURNS[1][0], TURNS[1][1]);
  }) satisfies Tick; return g;
}
