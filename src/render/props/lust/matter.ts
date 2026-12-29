import { overlay } from '../../skins/scans.ts';
import { DoubleSide, MeshStandardNodeMaterial, type Material, type Node } from 'three/webgpu';
import { abs, bumpMap, fwidth, float, fract, mix, normalWorldGeometry, positionWorld, smoothstep, uv, vec3, vec2, vertexColor, floor, color, normalView, positionViewDirection } from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';
const cache = new Map<string, Material>();
const once = <M extends Material>(k: string, f: () => M): M => { let m = cache.get(k); if (!m) cache.set(k, m = f()); return m as M; };
/** A cold edge where a surface turns away: it lifts figures and ledges off the dark, as Doré's gravers did with white line. */
export const rim = (hex: number, k: number, pow = 3) => color(hex).mul(float(1).sub(normalView.dot(positionViewDirection).clamp(0, 1)).pow(pow).mul(k));

/** Engraver's line: courses of fine cuts that follow the form. They fade before they can shimmer. */
const cuts = (bend: Node<'float'>, per = 7) => { const q = positionWorld.y.mul(per).add(positionWorld.x.add(positionWorld.z).mul(per * 0.22)).add(bend.mul(3.2)), w = fwidth(q), l = abs(fract(q).sub(0.5)).mul(2); return mix(float(1), smoothstep(0.1, 0.5, l), float(0.3).mul(float(1).sub(smoothstep(0.45, 0.75, abs(normalWorldGeometry.y)))).mul(float(1).sub(smoothstep(0.18, 0.55, w)))); };
/** Living rock: strata, broken grain, pale dust where feet can stand. Vertex colour carries the tint. */
export const rock = (cut = true) => once('rock' + cut, () => {
  const m = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.94 }), p = positionWorld;
  const big = mx_noise_float(p.mul(0.35)), fine = mx_noise_float(p.mul(vec3(2.1, 5.2, 2.1))), grit = mx_noise_float(p.mul(7.3)), strata = mx_noise_float(vec3(p.x.mul(0.12), p.y.mul(1.7).add(big.mul(1.2)), p.z.mul(0.12)));
  const h = strata.mul(0.6).add(fine.mul(0.4)).add(big.mul(0.4)).add(grit.mul(0.16)), top = smoothstep(0.75, 0.97, normalWorldGeometry.y);
  m.colorNode = mix(vec3(0.075, 0.07, 0.085), vec3(0.4, 0.38, 0.415), h.mul(0.62).add(0.42).clamp(0, 1).pow(1.25)).mul(mix(float(1), float(1.3), top)).mul(cut ? cuts(big) : float(1));
  m.normalNode = bumpMap(h, float(2.4)); m.emissiveNode = rim(0x6b6590, 0.05); return overlay(m, 'rock');
});
/** Dressed stone. uv is in metres on every face, so courses keep their size. */
export const masonry = () => once('masonry', () => {
  const m = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.88 }), q = uv(), p = positionWorld, row = floor(q.y.div(0.92)), bx = q.x.div(2.05).add(row.mul(0.5)).add(fract(row.mul(0.37)).mul(0.6));
  const f = vec2(fract(bx), fract(q.y.div(0.92))), joint = smoothstep(0, 0.035, f.x).mul(smoothstep(1, 0.965, f.x)).mul(smoothstep(0, 0.07, f.y)).mul(smoothstep(1, 0.93, f.y));
  const per = fract(floor(bx).mul(12.9898).add(row.mul(78.233)).sin().mul(43758.5453)), worn = mx_noise_float(p.mul(0.9)), grain = mx_noise_float(p.mul(3.1)).add(mx_noise_float(p.mul(8.7)).mul(0.5)), stain = mx_noise_float(vec3(p.x.mul(0.7), p.y.mul(0.16), p.z.mul(0.7)));
  const jt = mix(joint, float(1), smoothstep(-0.05, 0.45, worn)), h = jt.mul(0.6).add(grain.mul(0.25)).add(per.mul(0.25)), top = smoothstep(0.75, 0.97, normalWorldGeometry.y);
  m.colorNode = vec3(0.34, 0.325, 0.35).mul(per.mul(0.38).add(0.66)).mul(jt.mul(0.62).add(0.38)).mul(stain.mul(0.5).add(0.9)).mul(grain.mul(0.22).add(1)).mul(mix(float(1), float(1.45), top));
  m.normalNode = bumpMap(h, float(1.7)); /* Climbable stone keeps a little light of its own, so a way up is never lost in shadow. */ const warm = vertexColor().r.sub(vertexColor().b).mul(9).clamp(0, 1); m.emissiveNode = rim(0x6b6590, 0.04).add(m.colorNode!.mul(warm).mul(vec3(1, 0.9, 0.8)).mul(0.13)); return overlay(m, 'masonry');
});
/** Wind-scoured rock no hand can hold: dark, wet, vertical flutes. */
export const slick = () => once('slick', () => {
  const m = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 }), p = positionWorld, fl = mx_noise_float(vec3(p.x.mul(1.6), p.y.mul(0.05), p.z.mul(1.6)));
  m.colorNode = vec3(0.07, 0.065, 0.1).mul(fl.mul(0.5).add(1)).mul(mix(float(1), float(3), smoothstep(0.75, 0.97, normalWorldGeometry.y))); m.normalNode = bumpMap(fl, float(2.2)); return overlay(m, 'rock');
});
/** Hide of Minos: grey, creased, old. */
export const hide = () => once('hide', () => {
  const m = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.72 }), p = positionWorld, a = mx_noise_float(p.mul(vec3(0.5, 1.5, 0.5))), b = mx_noise_float(p.mul(3.3));
  m.colorNode = mix(vec3(0.085, 0.07, 0.085), vec3(0.25, 0.205, 0.225), a.mul(0.6).add(b.mul(0.25)).add(0.45).clamp(0, 1)).mul(cuts(a, 5)); m.normalNode = bumpMap(a.add(b.mul(0.45)), float(2.4)); m.emissiveNode = rim(0x7d74a0, 0.1, 2.5); return m;
});
export const cloth = () => once('cloth', () => new MeshStandardNodeMaterial({ color: 0x8c8496, roughness: 1, side: DoubleSide }));
