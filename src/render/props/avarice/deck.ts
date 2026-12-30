import { BoxGeometry, BufferAttribute, type BufferGeometry, Group, Mesh, MeshStandardNodeMaterial, SphereGeometry } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TSL from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';
import { readScan } from '../../skins/scans.ts';
import { worn } from '../../skins/wear.ts';
import { box, fbm, join, put, warp } from './geo.ts';
import { scanned } from './place.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const { abs, attribute, dot, mix, modelViewMatrix, normalLocal, normalView, positionLocal, smoothstep, vec3, vec4 } = TSL as unknown as Record<keyof typeof TSL, N>;

/** One board, its length along z and its top at `y`, sawn by hand: never quite straight, its edges worn round, its ends ragged. It takes its own stretch of the wood, and has a tone of its own. */
function board(w: number, h: number, l: number, x: number, y: number, i: number): BufferGeometry {
  const s = new BoxGeometry(w, h, l, 6, 2, Math.max(8, Math.round(l * 5))), at = [0, 0.05, 0.28, 0.5, 0.72, 0.95, 1], e = Math.min(0.024, h * 0.3);
  warp(s, p => {
    const u = Math.round((p.x / w + 0.5) * 6), rim = u === 0 || u === 6, skin = Math.abs(p.y) > h * 0.4, end = Math.abs(p.z) > l / 2 - 0.001, z = p.z; p.x = (at[u]! - 0.5) * w;
    const gone = Math.max(0.15, fbm(i * 7.1 + u, z * 1.6, 2) * 0.6 + 0.45) * e;
    if (rim) { p.x -= Math.sign(p.x) * gone * 0.5; if (skin) p.y -= Math.sign(p.y) * gone; }
    if (end) { p.z += fbm(p.x * 9 + i * 3.3, i, 5) * 0.06; if (skin) p.y *= 0.8; }
    p.x += fbm(i * 5.7, z * 0.4, 1) * 0.014; p.y += fbm(i * 3.9, z * 0.5, 8) * 0.014 - (skin && u === 3 ? 0.005 : 0);
  });
  s.computeVertexNormals(); const n = s.getAttribute('position').count, own = new Float32Array(n * 4), tone = 1 + fbm(i * 1.93, 4.1, 0.7) * 1.3; for (let v = 0; v < n; v++) own.set([i * 0.417, 0, i * 1.731, tone], v * 4);
  s.deleteAttribute('uv'); s.setAttribute('grain', new BufferAttribute(own, 4)); return s.translate(x, y - h / 2, 0);
}
/** Old oak, grey where the weather has it and brown where feet have been. */
function oak(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), own = attribute('grain', 'vec4'), n = normalLocal, k = abs(n).pow(4), slow = mx_noise_float(positionLocal.mul(0.7)).mul(0.5).add(0.5).toVar(); m.name = 'avarice:oak';
  // The scan's grain runs along z on what faces up. A side is read as though it had been laid flat, or its grain would stand upright.
  const side = k.x.greaterThan(k.y).toVar(), at = positionLocal.add(own.xyz), q = readScan('wood', side.select(at.yxz, at), side.select(k.yxz, k).div(k.x.add(k.y).add(k.z).max(1e-4)), slow), lum = dot(q.c, vec3(0.3, 0.59, 0.11)), use = worn(mix(vec3(lum), q.c, 0.6).mul(mix(vec3(0.15, 0.105, 0.066), vec3(0.21, 0.118, 0.052), slow)).mul(own.w), q.r, TSL.float(0), { mark: q.mark, slow, rubbed: 0.5 });
  m.colorNode = use.base; m.roughnessNode = use.rough.clamp(0.4, 1); m.metalnessNode = TSL.float(0); m.aoNode = use.open.mul(mix(0.4, 1, smoothstep(-0.1, -0.03, positionLocal.y))).clamp(0.02, 1);
  const lean = side.select(q.g.yxz, q.g), g = lean.sub(n.mul(dot(lean, n))); m.normalNode = normalView.sub(modelViewMatrix.mul(vec4(g, 0)).xyz).normalize(); return m;
}
/** A floor of boards nailed over three beams and bound with iron, `w` along x and `d` along z, its top at the origin. */
export function deck(w: number, d: number): Group {
  const root = new Group(), wood = oak(), boards: BufferGeometry[] = [], iron: BufferGeometry[] = [], T = 0.1, beams = [-0.4, 0, 0.4].map(b => b * d), wide = [0.29, 0.24, 0.33, 0.27, 0.31, 0.25];
  const kinds: number[] = []; for (let sum = 0; ; ) { const b = wide[kinds.length % wide.length]!; if (sum + b > w + 0.1) break; kinds.push(b); sum += b; } const fit = w / kinds.reduce((a, b) => a + b, 0);
  let x = -w / 2; kinds.forEach((b, i) => {
    const s = b * fit, long = d - 0.05 + fbm(i * 2.7, 1, 3) * 0.16; boards.push(board(s - 0.03, T, long, x + s / 2, fbm(i * 4.3, 6, 2) * 0.008, i));
    for (const z of beams) for (const o of [-0.28, 0.28]) iron.push(put(new SphereGeometry(0.02, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), x + s / 2 + o * s, -0.004, z + fbm(i, o * 9, z) * 0.05, i, 0, 0, 1, 0.5, 1)); x += s;
  });
  for (const a of [-1, 1]) boards.push(board(0.2, 0.42, d - 0.3, a * (w / 2 - 0.16), -T, 60 + a)); // one under either edge
  // The beams lie the other way: the same boards, thicker, in a mesh that is turned.
  const under = new Mesh(mergeGeometries(beams.map((z, i) => board(0.3, 0.36, w + 0.12, z, -T - 0.04, 40 + i)))!, wood), over = new Mesh(mergeGeometries(boards)!, wood); under.rotation.y = Math.PI / 2;
  // Straps round the four corners, where the ropes take hold, and a ring on each.
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const X = b * (w / 2 - 0.3), Z = a * (d / 2 - 0.3); iron.push(put(box(0.09, 0.014, 0.62), X, 0.006, Z), put(box(0.62, 0.014, 0.09), X, 0.012, Z), put(box(0.02, 0.4, 0.09), b * (w / 2 + 0.012), -0.2, Z), put(new SphereGeometry(0.085, 10, 7), X, 0.02, Z)); }
  const nails = new Mesh(join(iron), scanned('iron')); for (const o of [over, under, nails]) { o.castShadow = o.receiveShadow = true; root.add(o); } return root;
}
