import { AdditiveBlending, Color, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, type Material, type Node } from 'three/webgpu';
import { Fn, attribute, cameraPosition, cos, cross, exp, float, materialColor, mix, modelWorldMatrix, modelWorldMatrixInverse, normalLocal, normalize, positionGeometry, positionLocal, sin, smoothstep, time, uniform, vec3, vec4 } from 'three/tsl';
import { skin } from '../materials.ts';
import { mx_noise_float } from '../noise.ts';

type F = Node<'float'>; type V = Node<'vec3'>; type V4 = Node<'vec4'>;
const form = () => attribute('form', 'vec3') as unknown as V;
const rgb = (h: number) => uniform(new Color(h)) as unknown as V;

/** Wind: vertices move along their own normal and drift sideways, by the metres stored in form.y. The normal tilts with the ripple so folds catch light. */
const windy = () => Fn(() => {
  const k = form().y, p = positionLocal as unknown as V, n = normalLocal as unknown as V, w = modelWorldMatrix.mul(vec4(p, 1)) as unknown as V4, t = (time as unknown as F).add(w.x.add(w.z).mul(0.21)).toVar();
  const q1 = vec3(1.1, 1.9, 0.7), q2 = vec3(2.9, -1.3, 2.1), a = p.dot(q1).sub(t.mul(2.1)).toVar(), b = p.dot(q2).add(t.mul(3.3)).toVar(), gust = sin(t.mul(0.43)).mul(0.35).add(0.65).toVar();
  const h = sin(a).mul(0.65).add(sin(b).mul(0.35)).mul(gust), g = q1.mul(cos(a).mul(0.65)).add(q2.mul(cos(b).mul(0.35))).mul(gust).mul(k);
  const moved = p.add(n.mul(h.mul(k))).add(vec3(sin(t.mul(0.9)), 0, cos(t.mul(0.7))).mul(k.mul(0.35)));
  (normalLocal as unknown as { assign(x: unknown): void }).assign(normalize(n.sub(g.sub(n.mul(g.dot(n))))));
  return moved;
})();

/** Level skin with baked cavities and per-piece tone multiplied in. */
function carved(name: string, tint?: number, wind = false, calm = 0): Material {
  const m = skin(name).clone() as MeshStandardNodeMaterial, f = form(), k = f.x.mul(f.z.mul(0.6).add(0.7)); let c = (m.colorNode ?? materialColor) as unknown as V4;
  if (tint !== undefined) c = c.mul(vec4(rgb(tint).mul(2), 1)) as V4;
  if (calm) c = mix(c, vec4(rgb(0x8a8a8a), 1).mul(vec4(rgb(tint ?? 0x808080), 1)), calm) as V4;
  m.colorNode = vec4(c.xyz.mul(k), 1); m.aoNode = m.aoNode ? (m.aoNode as unknown as F).mul(f.x.min(1)) : f.x.min(1); if (wind) { m.positionNode = windy(); m.userData.pad = 0.6; } m.name = `form:${name}`; return m;
}
/** Matte stuff with streaked grain: `s` is noise cells per metre on each axis. */
function plain(dark: number, light: number, s: [number, number, number], rough: number, wind = false, both = false): Material {
  const m = new MeshStandardNodeMaterial({ roughness: rough }), f = form(), p = (positionGeometry as unknown as V).mul(vec3(...s)), n = (mx_noise_float(p) as unknown as F).mul(0.5).add(mx_noise_float(p.mul(3.7)).mul(0.35)).add(0.5).clamp(0, 1);
  m.colorNode = vec4(mix(rgb(dark), rgb(light), n).mul(f.x.mul(f.z.mul(0.7).add(0.65))), 1); m.aoNode = f.x.min(1); if (wind) { m.positionNode = windy(); m.userData.pad = 0.8; } if (both) m.side = DoubleSide; return m;
}
/** Cold dead skin with rime on every upward face. */
function frosted(): Material {
  const m = carved('flesh', 0x9fb4bd) as MeshStandardNodeMaterial, n = (normalLocal as unknown as V).toVarying().y, p = positionGeometry as unknown as V, k = smoothstep(0.3, 0.62, n.add((mx_noise_float(p.mul(16)) as unknown as F).mul(0.3)).add((mx_noise_float(p.mul(61)) as unknown as F).mul(0.22))) as F, c = (m.colorNode as unknown as V4).xyz;
  m.colorNode = vec4(mix(mix(c, rgb(0x6f8b99), 0.45), rgb(0xe4eef2), k).mul(form().x.clamp(0, 1)), 1); m.roughnessNode = mix(float(0.45), float(0.9), k); m.name = 'form:frosted'; return m;
}
function flame(): Material {
  // Each card's four vertices sit at the flame's root: form = (corner x, corner y, seed), normal = (width, height, 0).
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false }), f = form(), size = attribute('normal', 'vec3') as unknown as V, root = positionGeometry as unknown as V;
  m.positionNode = Fn(() => { const eye = (modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)) as unknown as V4).xyz.sub(root), r = normalize(cross(vec3(0, 1, 0), eye)); return root.add(r.mul(f.x.mul(size.x).mul(0.5))).add(vec3(0, 1, 0).mul(f.y.mul(size.y))); })();
  const v = f.toVarying() as unknown as V, x = v.x, y = v.y, s = v.z.mul(37), t = (time as unknown as F).mul(v.z.mul(0.5).add(1.1));
  const n1 = mx_noise_float(vec3(x.mul(1.6).add(s), y.mul(1.5).sub(t.mul(1.5)), s.add(t.mul(0.35)))) as unknown as F, n2 = mx_noise_float(vec3(x.mul(3.6).sub(s), y.mul(3.1).sub(t.mul(2.9)), s.sub(t.mul(0.5)))) as unknown as F;
  const bx = x.add(n1.mul(y.mul(1.1).add(0.08))).add(n2.mul(y.mul(0.5).add(0.06))).abs(), wide = y.oneMinus().pow(0.8).mul(smoothstep(-0.12, 0.2, y)).mul(0.78), d = wide.sub(bx).div(wide.max(0.05)).add(n2.mul(0.8)).sub(y.mul(0.2)) as F;
  const i = smoothstep(0, 0.6, d).mul(smoothstep(1, 0.8, y)).mul(smoothstep(0, 0.06, y)) as F, hot = i.mul(y.mul(0.75).oneMinus()) as F, dist = (modelWorldMatrix.mul(vec4(root, 1)) as unknown as V4).xyz.sub(cameraPosition).length().toVarying() as F;
  m.colorNode = vec4(mix(mix(vec3(0.32, 0.02, 0.002), vec3(0.85, 0.2, 0.018), smoothstep(0.05, 0.45, hot)), vec3(1.5, 0.72, 0.17), smoothstep(0.5, 1, hot)).mul(i).mul(exp(dist.mul(-0.006))), 1); m.userData.pad = 3; return m;
}
function glow(color: number, power: number): Material {
  const m = new MeshBasicNodeMaterial({ side: DoubleSide }), z = form().z, t = time as unknown as F; m.colorNode = vec4(rgb(color).mul(power).mul(z.mul(0.9).add(0.35)).mul(sin(t.mul(z.mul(5).add(1.3)).add(z.mul(80))).mul(0.16).add(0.88)).mul(form().x.clamp(0, 1)), 1); return m;
}

const cache = new Map<string, Material>();
const once = (k: string, f: () => Material) => { let m = cache.get(k); if (!m) { m = f(); m.name ||= `form:${k}`; cache.set(k, m); } return m; };
const NAMED: Record<string, () => Material> = {
  iron: () => carved('iron', 0x6c737c, true, 0.3), wood: () => carved('bark', 0x7a6048, true, 0.45), 'pale-wood': () => carved('bark', 0xb8a48a, true, 0.4),
  statuary: () => { const m = carved('marble') as MeshStandardNodeMaterial; m.normalNode = null; return m; },
  bone: () => plain(0x5e4f3c, 0xd8c9a8, [3, 9, 3], 0.8), rope: () => plain(0x2a1f15, 0x84694a, [22, 22, 22], 1, true), snow: () => plain(0x8fa3b0, 0xe8f0f4, [2, 2, 2], 0.9),
  frosted: frosted,  gilt: () => carved('iron', 0x8c7448, false, 0.35), void: () => plain(0x020203, 0x060507, [1, 1, 1], 1), silhouette: () => plain(0x0b090c, 0x1b161a, [0.05, 0.2, 0.05], 1), flame, ember: () => glow(0xff4a10, 2.4), window: () => glow(0xff5a18, 1.7),
};
/** Shared material for geometry made by this library (it reads the `form` attribute). Level skins: rock masonry ice iron earth marble bark flesh sand. Ours: wood pale-wood bone rope snow frosted statuary gilt void silhouette flame ember window. */
export function mat(name: string): Material { return once(name, () => NAMED[name] ? NAMED[name]() : carved(name)); }
/** Two-sided wind-blown cloth of a given colour. */
export function cloth(color = 0x4a1512): Material { return once(`cloth${color}`, () => { const c = new Color(color); return plain(c.clone().multiplyScalar(0.35).getHex(), c.getHex(), [9, 0.8, 9], 0.95, true, true); }); }
/** Any level skin or ours, tinted: 0x808080 leaves it unchanged. */
export function tinted(name: string, tint: number): Material { return once(`${name}*${tint}`, () => carved(name, tint)); }
/** Steady self-lit colour, for lamps, signals and hot metal. */
export function lit(color: number, power = 2): Material { return once(`lit${color},${power}`, () => glow(color, power)); }
