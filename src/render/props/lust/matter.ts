import { readScan } from '../../skins/scans.ts';
import * as TSL from 'three/tsl';
import { DoubleSide, MeshStandardNodeMaterial, type Material } from 'three/webgpu';
import { color, float, normalView, positionViewDirection, vec3 } from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';
const cache = new Map<string, Material>();
const once = <M extends Material>(k: string, f: () => M): M => { let m = cache.get(k); if (!m) cache.set(k, m = f()); return m as M; };
/** A cold edge where a surface turns away: it lifts figures and ledges off the dark, as Doré's gravers did with white line. */
export const rim = (hex: number, k: number, pow = 3) => color(hex).mul(float(1).sub(normalView.dot(positionViewDirection).clamp(0, 1)).pow(pow).mul(k));

// TSL's published types do not follow long chains; see post/nodes.ts.
type A = any; const T = TSL as unknown as Record<keyof typeof TSL, A>;
const toView = (v: A) => T.cameraViewMatrix.mul(T.vec4(v, 0)).xyz, planes = (n: A) => { const k = n.abs().pow(4); return k.div(k.x.add(k.y).add(k.z).max(1e-4)); };
/** `travels`: for what moves (it never turns), the scan goes with it. Storm-cut rock: a scanned face at two sizes, wet and dark where water runs down it, scoured pale where feet stand. `uv.y` is how open the place is. */
export const rock = (travels = false) => once('rock' + travels, () => {
  const m = new MeshStandardNodeMaterial({ vertexColors: true }), p = travels ? T.positionLocal : T.positionWorld, n = T.normalWorldGeometry, w = planes(n), slow = mx_noise_float(p.mul(0.17)).mul(0.5).add(0.5) as A, q = readScan('rock', p, w, slow, 4.6), d = readScan('rock', p.yzx.mul(1.03).add(3.7), w.yzx, slow.oneMinus(), 1.05), open = T.uv().y;
  const run = T.smoothstep(0.02, 0.38, mx_noise_float(p.mul(vec3(0.8, 0.06, 0.8)))).mul(T.smoothstep(0.7, 0.35, n.y)), lum = T.luminance(q.c), top = T.smoothstep(0.72, 0.95, n.y), rel = q.g.add(d.g.zxy.mul(0.4)), W = n.add(rel.sub(n.mul(rel.dot(n))).mul(1.25)).normalize();
  const c = vec3(0.17, 0.174, 0.182).mul(T.mix(q.c, vec3(lum), 0.55)).mul(T.luminance(d.c).mul(0.55).add(0.45)).mul(slow.mul(0.5).add(0.72)).mul(T.mix(1, 0.4, run)).mul(T.mix(1, 1.5, top));
  m.colorNode = c.mul(open.mul(0.75).add(0.25)); m.aoNode = open; m.normalNode = toView(W).normalize(); m.roughnessNode = T.clamp(q.r.mul(T.mix(T.mix(0.86, 1.05, top), 0.5, run)).sub(lum.sub(1).mul(0.12)), T.mix(0.3, 0.72, top), 1); return m;
});
/** Dressed stone, block by block: `uv.x` moves each block to a place of its own in the scan. */
export const masonry = (travels = false) => once('masonry' + travels, () => {
  const m = new MeshStandardNodeMaterial({ vertexColors: true }), id = T.uv().x, open = T.uv().y, pw = travels ? T.positionLocal : T.positionWorld, p = pw.add(vec3(id.mul(7.31), id.mul(3.77), id.mul(5.19))), n = T.normalWorldGeometry, w = planes(n), slow = mx_noise_float(pw.mul(0.23)).mul(0.5).add(0.5) as A;
  const q = readScan('masonry', p, w, slow, 2.6), d = readScan('rock', p, w, slow.oneMinus(), 1.3), run = T.smoothstep(0.05, 0.42, mx_noise_float(pw.mul(vec3(1.1, 0.07, 1.1)))).mul(T.smoothstep(0.7, 0.35, n.y)), lum = T.luminance(q.c), top = T.smoothstep(0.75, 0.97, n.y);
  const rel = q.g.add(d.g.mul(0.55)), W = n.add(rel.sub(n.mul(rel.dot(n))).mul(1.1)).normalize(); // The hand of the mason still shows on the sheltered faces; the open ones are scoured back to bone.
  m.colorNode = vec3(0.235, 0.235, 0.24).mul(T.mix(q.c, vec3(lum), 0.45)).mul(T.luminance(d.c).mul(0.35).add(0.65)).mul(T.mix(1, 0.46, run)).mul(slow.mul(0.35).add(0.82)).mul(T.mix(1, 1.3, top)).mul(open.mul(0.85).add(0.15));
  m.aoNode = open; m.normalNode = toView(W).normalize(); m.roughnessNode = T.clamp(q.r.mul(T.mix(0.92, 0.55, run)), 0.35, 1); return m;
});
/** Wind-scoured rock no hand can hold: black, wet, fluted from top to bottom. */
export const slick = () => once('slick', () => {
  const m = new MeshStandardNodeMaterial({ vertexColors: true }), p = T.positionWorld, n = T.normalWorldGeometry, w = planes(n), slow = mx_noise_float(p.mul(0.2)).mul(0.5).add(0.5) as A, q = readScan('rock', p.mul(vec3(1.4, 0.22, 1.4)), w, slow, 3), top = T.smoothstep(0.75, 0.97, n.y), W = n.add(q.g.sub(n.mul(q.g.dot(n))).mul(1.3)).normalize();
  m.colorNode = vec3(0.1, 0.106, 0.122).mul(T.luminance(q.c)).mul(T.mix(1, 2.6, top)).mul(T.uv().y); m.normalNode = toView(W).normalize(); m.roughnessNode = T.clamp(q.r.mul(0.42), 0.16, 0.6); return m;
});
/** `rest`: for what writhes; the scan keeps to the place each point has when it lies still. Hide of Minos: grey, creased, old, scarred by the same wind; veins of darker blood under it. */
export const hide = (rest = false) => once('hide' + rest, () => {
  const m = new MeshStandardNodeMaterial({ vertexColors: true }), p = rest ? T.attribute('aRest', 'vec3') : T.positionWorld, n = T.normalWorldGeometry, w = planes(rest ? T.attribute('aWay', 'vec3') : n), slow = mx_noise_float(p.mul(0.21)).mul(0.5).add(0.5) as A, q = readScan('rock', p, w, slow, 5.4), d = readScan('masonry', p.yzx, w.yzx, slow.oneMinus(), 1.7), k = T.attribute('aSkin', 'vec2').x, lum = T.luminance(q.c);
  const vein = T.smoothstep(0.82, 1, mx_noise_float(p.mul(vec3(0.55, 0.3, 0.55)).add(slow)).abs().oneMinus()), blotch = mx_noise_float(p.mul(0.6)), rel = q.g.mul(0.6).add(d.g.zxy.mul(0.5)), W = n.add(rel.sub(n.mul(rel.dot(n))).mul(0.8)).normalize(), top = T.smoothstep(0.3, 1, n.y);
  m.colorNode = T.mix(vec3(0.2, 0.158, 0.145), vec3(0.3, 0.27, 0.255), slow.add(blotch.mul(0.5)).clamp(0, 1)).mul(T.mix(1, lum, 0.55)).mul(T.luminance(d.c).mul(0.5).add(0.5)).mul(T.mix(vec3(1), vec3(0.62, 0.55, 0.66), vein.mul(0.6))).mul(top.mul(0.2).add(0.9)).mul(k.mul(k).mul(0.88).add(0.12)); m.aoNode = k;
  m.normalNode = toView(W).normalize(); m.roughnessNode = T.clamp(q.r.mul(0.7), 0.38, 0.9); return m;
});
export const cloth = () => once('cloth', () => new MeshStandardNodeMaterial({ color: 0x8c8496, roughness: 1, side: DoubleSide }));
