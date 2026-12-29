/** The people of the first circle. None of them ever turns to look at you. */
import { BufferGeometry, Group, InstancedMesh, MeshStandardNodeMaterial, Object3D } from 'three/webgpu';
import { float, instanceIndex, mix, positionGeometry, positionLocal, positionWorld, sin, smoothstep, time, vec3, vertexColor } from 'three/tsl';
import { APART, H, LAST, SEAT, DAIS, looks, pol, STAIR } from '../../../levels/limbo/castle.ts';
import { ORPHEUS } from '../../../levels/limbo/descent.ts';
import { Mass, rgb, shade, type Rand, type RGB } from './mass.ts';
import { mx_noise_float } from '../../noise.ts';

const CLOTH = rgb(0x8f919b);
type Kind = 'stand' | 'bowed' | 'child' | 'seated';
/** A robe with nothing showing in the hood. Folds are cut into the cloth, deeper toward the hem. */
function robe(kind: Kind, rand: Rand, c: RGB, fine: boolean): BufferGeometry {
  const m = new Mass(), N = fine ? 32 : 10, seat = kind === 'seated', bow = kind === 'bowed' ? 0.16 : seat ? 0.06 : 0.03;
  const prof: [number, number, number][] = seat ? [[0.52, 0, -0.34], [0.5, 0.3, -0.32], [0.46, 0.52, -0.24], [0.33, 0.62, -0.04], [0.27, 0.9, 0.02], [0.27, 1.12, 0.01], [0.13, 1.25, -0.01]] : [[0.4, 0, 0], [0.34, 0.35, 0], [0.28, 0.75, 0], [0.23, 1.05, 0], [0.25, 1.3, 0], [0.24, 1.42, 0], [0.12, 1.54, 0]];
  const ph = rand() * 6, folds = 6 + Math.floor(rand() * 3), pt = (i: number, j: number) => { const [r, y, z] = prof[i], q = j / N * Math.PI * 2, deep = 0.16 * (1 - y / 1.5), k = r * (1 + deep * Math.sin(q * folds + ph) * (0.6 + 0.4 * Math.sin(q * 3 + ph * 2))), lean = -bow * Math.max(0, y - 0.7); return [Math.sin(q) * k * 1.12, y, Math.cos(q) * k * 0.86 + z + lean]; };
  for (let i = 0; i + 1 < prof.length; i++) for (let j = 0; j < N; j++) m.quad(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), shade(c, (0.5 + 0.5 * prof[i][1] / 1.4) * (0.95 + 0.07 * Math.sin(j / N * Math.PI * 2 * folds + ph))));
  // Hood: an open cowl round a black hollow, falling straight into the shoulders, with a slack point behind.
  const hy = seat ? 1.36 : 1.66, hz = (seat ? -0.02 : 0) - bow * 1.05, tip = kind === 'bowed' ? 0.5 : 0.12, S = fine ? 16 : 7, H0: [number, number, number][] = [[0.215, -0.27, 0.02], [0.17, -0.15, 0.01], [0.158, -0.03, 0], [0.15, 0.06, 0], [0.12, 0.14, 0.015], [0.065, 0.195, 0.045], [0, 0.215, 0.075]], hood = (i: number, j: number) => { const [r, y, b] = H0[i], open = i > 0 && i < 5 ? 0.8 : 0.98, q = -Math.PI * open + j / S * Math.PI * 2 * open; return [Math.sin(q) * r, hy + y, hz + Math.cos(q) * r * 1.12 + b - tip * Math.max(0, y + 0.15) * 0.5]; };
  for (let i = 0; i + 1 < H0.length; i++) for (let j = 0; j < S; j++) m.quad(hood(i, j), hood(i, j + 1), hood(i + 1, j + 1), hood(i + 1, j), shade(c, 0.8 + 0.03 * i));
  m.lathe(0, hz - 0.02 - tip * 0.06, [[0, hy - 0.2], [0.13, hy - 0.12], [0.125, hy + 0.05], [0, hy + 0.09]], 8, [0.003, 0.003, 0.005]);
  // Sleeves: folded in front, or resting on the knees.
  for (const s of [-1, 1]) m.tube(seat ? [[s * 0.25, 1.08, 0], [s * 0.31, 0.84, -0.06], [s * 0.17, 0.66, -0.36]] : [[s * 0.23, 1.38, -bow * 0.6], [s * 0.29, 1.1, -0.06], [s * 0.05, 1.0, -0.27]], 0.085, 0.1, fine ? 7 : 4, shade(c, 0.85));
  return m.build(true);
}
const soulMat = (warm: number) => {
  const m = new MeshStandardNodeMaterial({ roughness: 1 }), i = float(instanceIndex), ph = i.mul(2.399), up = smoothstep(0.1, 1.7, positionGeometry.y);
  // They breathe together, slowly: the sigh that makes the air tremble.
  const sigh = sin(time.mul(1.428).add(ph.mul(0.12))); m.positionNode = positionLocal.add(vec3(sin(time.mul(0.6).add(ph)).mul(0.035).mul(up), sigh.mul(0.012).mul(up), sin(time.mul(0.43).add(ph.mul(1.7))).mul(0.03).mul(up)));
  const n = mx_noise_float(positionWorld.mul(vec3(2, 0.7, 2))).mul(0.5).add(0.5); m.colorNode = vertexColor().rgb.mul(mix(float(0.7), float(1.1), n)); m.emissiveNode = vertexColor().rgb.mul(vec3(0.02, 0.028, 0.045)).mul(up).mul(warm); m.opacityNode = smoothstep(0, 0.55, positionGeometry.y.add(n.mul(0.35)).sub(0.1)); m.alphaTest = 0.35; return m;
};

interface Spot { x: number; y: number; z: number; yaw: number; s: number; k: Kind }
export function souls(rand: Rand) {
  const g = new Group(), spots: Spot[] = [], put = (x: number, y: number, z: number, yaw: number, k: Kind = 'stand', s = 0.94 + rand() * 0.14) => spots.push({ x, y, z, yaw, s: k === 'child' ? s * 0.6 : s, k });
  // The forest of thick-crowded ghosts (4.66), parted only where the road runs. All of them face the light.
  const free = (x: number, z: number) => Math.abs(x) > 2.1 + Math.max(0, z - 236) * 0.8 && !(Math.abs(x - STAIR.x) < 5.5 && z > 180 && z < 200) && !(x < 1 && x > STAIR.x - 4 && z > 193 && z < 203) && !(Math.abs(z - 232) < 1 && Math.abs(x - 1) < 5.4) && !(Math.abs(z - 214) < 1 && Math.abs(x + 2) < 5.9);
  for (let i = 0; i < 1500 && spots.length < 470; i++) { const x = (rand() + rand() - 1) * 56, z = 187 + rand() * 60; if (!free(x, z)) continue; if (spots.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.8)) continue; const q = rand(); put(x, 0, z, (rand() - 0.5) * 0.7 + Math.atan2(x, z) * 1, q < 0.52 ? 'stand' : q < 0.86 ? 'bowed' : 'child'); }
  for (let i = 0; i < 130; i++) { const a = 25 + rand() * 310, r = 178 + rand() * 26, p = pol(a, r); put(p.x, 0, p.z, a * Math.PI / 180 + (rand() - 0.5) * 0.6, rand() < 0.5 ? 'stand' : 'bowed'); }
  // In the courts, in ones and twos, keeping to the outer walls.
  for (let ring = 1; ring <= 6; ring++) for (let i = 0; i < 15 - ring; i++) {
    const a = rand() * 360, r = [0, 143.5, 122.5, 101, 81, 61.6, 41.5][ring], p = pol(a, r); if (looks.some(l => l.style !== 'terrace' && l.style !== 'wall' && Math.hypot(l.s.c.x - p.x, l.s.c.z - p.z) < Math.max(l.s.h.x, l.s.h.z) + 1.4 && Math.abs(l.s.c.y - H[ring]) < l.s.h.y + 3)) continue;
    if (ring === 5 && Math.abs(((a - 346) % 360 + 540) % 360 - 180) < 30) continue;
    const yaw = a * Math.PI / 180 + (rand() - 0.5) * 1.5; put(p.x, H[ring], p.z, yaw); if (rand() < 0.6) { const q = pol(a, r, 1.05); put(q.x, H[ring], q.z, yaw + 0.5, rand() < 0.4 ? 'bowed' : 'stand'); }
  }
  // The meadow: four companies, each on its dais, and between them others in slow groups.
  const S = H[7], place = (c: keyof typeof DAIS, out: number, t: number, turn: number, kind: Kind = 'stand', size = 1, up = 0) => { const p = pol(DAIS[c], SEAT.r + out, t); put(p.x, SEAT.y + up, p.z, DAIS[c] * Math.PI / 180 + turn, kind, size); };
  place('heroes', 1.1, 0.1, 0.2, 'stand', 1.02); place('heroes', 1, -1.1, -0.5, 'stand', 1.1); place('heroes', 1.3, 1.2, 0.7, 'stand', 1.08); place('heroes', 0.4, -1.9, 0.1, 'stand', 1.1);
  place('others', 1.6, 0, 0, 'seated', 1.05); place('others', 1.6, 1.05, 0.15, 'seated', 0.92); place('others', 1.5, -1.6, -0.5, 'stand', 1.08); place('others', 0.6, -2, 0.4, 'stand', 1.04);
  place('makers', 1.4, -1.1, -1.2); place('makers', 1.5, 1.1, 1.3); place('makers', 0.5, -1.7, -0.9, 'bowed'); place('makers', 0.6, 1.9, 1.1); place('makers', 2.1, 0.3, 2.9);
  place('family', 1.5, 0, 0, 'seated', 1.12, 0.26); place('family', 0.9, -1.35, -2.1); place('family', 0.9, 1.35, 2.1); place('family', 1.2, -2.5, -1.9, 'seated'); place('family', 1.2, 2.6, 1.2, 'stand'); place('family', -0.1, -2.7, -2.4, 'seated');
  for (const [a, r, n] of [[20, 7.5, 4], [84, 21.8, 3], [112, 22, 3], [160, 22, 3], [235, 14, 4], [282, 8, 3], [346, 21.8, 3], [100, 7.5, 3]]) for (let i = 0; i < n; i++) { const q = i / n * Math.PI * 2 + rand(), p = pol(a, r), x = p.x + Math.sin(q) * (0.9 + rand() * 0.4), z = p.z + Math.cos(q) * (0.9 + rand() * 0.4); put(x, S, z, q, rand() < 0.75 ? 'stand' : 'seated'); }
  { const p = pol(ORPHEUS.a, ORPHEUS.r + 0.4, -0.3); put(p.x, ORPHEUS.y, p.z, ORPHEUS.a * Math.PI / 180 + Math.PI, 'seated', 1.05); }
  { const p = pol(APART.a, APART.r + 1.9, -0.9); put(p.x, APART.y, p.z, APART.a * Math.PI / 180 + Math.PI, 'seated', 1.05); } void LAST;
  const o = new Object3D(), mat = soulMat(1); const close = (s: Spot) => s.y > 50 || s.z > 226 && Math.abs(s.x) < 16 || s.z > 0 && Math.abs(s.x) < 6;
  for (const k of ['stand', 'bowed', 'child', 'seated'] as Kind[]) for (const fine of [true, false]) { const list = spots.filter(s => s.k === k && close(s) === fine); if (!list.length) continue; const im = new InstancedMesh(robe(k, rand, CLOTH, fine), mat, list.length); list.forEach((s, i) => { o.position.set(s.x, s.y - 0.02, s.z); o.rotation.y = s.yaw; o.scale.set(s.s, s.s * (0.97 + rand() * 0.07), s.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = im.receiveShadow = false; im.frustumCulled = false; g.add(im); }
  return g;
}
