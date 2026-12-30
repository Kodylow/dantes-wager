import { AdditiveBlending, BoxGeometry, BufferAttribute, type BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, LatheGeometry, LOD, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, Sphere, SphereGeometry, Vector2, Vector3, Object3D } from 'three/webgpu';
import { attribute, cameraPosition, cos, float, mix, normalGeometry, positionGeometry, positionWorld, sin, smoothstep, normalView, time, transformNormalToView, uv, varying, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import level from '../../../levels/malebolge.ts';
import type { Tick } from '../types.ts';
import { mx_noise_float } from '../../noise.ts';

/** TSL's own types are too narrow for swizzled arithmetic, so shader nodes are loose in these files. */
export type N = any;
export type V = [number, number, number];

/** Paint a geometry one colour and strip what would stop it merging. */
export function tint(g: BufferGeometry, hex: number, vary = 0): BufferGeometry {
  const o = g.index ? g.toNonIndexed() : g, c = new Color(hex), n = o.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const k = 1 + vary * Math.sin(i * 12.9898) * 0.5; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; }
  o.setAttribute('color', new BufferAttribute(a, 3)); return o;
}
export const join = (gs: BufferGeometry[]): BufferGeometry => mergeGeometries(gs.map(g => g.index ? g.toNonIndexed() : g))!;
/** Tapered limb between two points, rounded at the near end, and at the far end unless `open`. */
export function limb(a: V, b: V, ra: number, rb: number, seg = 7, open = false): BufferGeometry[] {
  const A = new Vector3(...a), B = new Vector3(...b), d = B.clone().sub(A), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize());
  const c = new CylinderGeometry(rb, ra, d.length(), seg, 1, true).applyQuaternion(q).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  const rings = Math.max(3, seg >> 1), ball = (r: number, at: V) => new SphereGeometry(r, seg, rings).translate(...at); return open ? [c, ball(ra, a)] : [c, ball(ra, a), ball(rb, b)];
}
/** Bare human form from joint positions. Faces are never modelled: the head is a bowed ovoid. */
export interface Joints { hip: V; chest: V; neck: V; head?: V; arms: [V, V, V][]; legs: [V, V, V][]; belly?: number }
/** `d` is the sides per limb: 5 for crowds seen from above, 8 for one alone. */
export function shade(j: Joints, hex = 0x8a7c72, d = 5): BufferGeometry {
  const g: BufferGeometry[] = [...limb(j.hip, j.chest, 0.15, 0.19, d + 2, true), ...limb(j.chest, j.neck, 0.19, 0.06, d + 2, true)];
  if (j.belly) g.push(new SphereGeometry(j.belly, 16, 12).scale(1, 0.9, 1.05).translate((j.hip[0] + j.chest[0]) / 2, (j.hip[1] + j.chest[1]) / 2, (j.hip[2] + j.chest[2]) / 2 - j.belly * 0.35));
  if (j.head) g.push(new SphereGeometry(0.115, d + 3, d).scale(0.88, 1.18, 1).translate(...j.head));
  for (const [s, e, h] of j.arms) g.push(...limb(s, e, 0.055, 0.042, d, true), ...limb(e, h, 0.042, 0.03, d));
  for (const [s, e, f] of j.legs) g.push(...limb(s, e, 0.09, 0.06, d, true), ...limb(e, f, 0.06, 0.038, d));
  return tint(join(g), hex);
}
/** Heavy hooded cloak: a lathe pressed into folds, the hood bowed forward over darkness. Faces -Z. */
export function cloak(outer: number, inner: number, o: { bow?: number; folds?: number; train?: number } = {}): BufferGeometry {
  const { bow = 0.2, folds = 9, train = 0.3 } = o;
  const prof: [number, number][] = [[0.66, 0], [0.6, 0.12], [0.5, 0.45], [0.44, 0.85], [0.42, 1.12], [0.4, 1.3], [0.365, 1.42], [0.31, 1.49], [0.27, 1.55], [0.245, 1.63], [0.235, 1.72], [0.21, 1.82], [0.155, 1.91], [0.08, 1.97], [0.001, 1.99]];
  const g = new LatheGeometry(prof.map(([x, y]) => new Vector2(x, y)), 32), p = g.attributes.position, groove: number[] = [];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(x, z), low = Math.max(0, 1 - y / 1.4), hood = y > 1.54;
    const w = Math.sin(a * folds + Math.sin(a * 2) * 0.8) * 0.6 + Math.sin(a * 5 + 1.3) * 0.4; groove.push(hood ? 1 : 0.62 + 0.38 * Math.min(1, w + 1));
    const f = 1 + w * 0.15 * (hood ? 0.05 : 0.18 + low); x *= f * (y > 1.1 && y < 1.5 ? 1.12 : 1); z *= f * 0.84;
    if (z > 0) z += low * low * train;
    // The hood: pinched to a peak behind, its brow pulled out over the eyes.
    if (hood) { const u = (y - 1.54) / 0.44; if (z < 0) z *= 1.05 + 0.5 * Math.sin(u * 2.4); else z *= 1.12; z += u * 0.03; }
    z -= Math.pow(Math.min(0.75, Math.max(0, y - 0.8)), 2) * bow * 1.8; p.setXYZ(i, x, y - (hood ? bow * 0.3 : 0), z);
  }
  g.computeVertexNormals(); const skin = tint(g, outer), c = skin.attributes.color as BufferAttribute, ix = g.index!; for (let i = 0; i < c.count; i++) { const k = groove[ix.getX(i)]; c.setXYZ(i, c.getX(i) * k, c.getY(i) * k * k, c.getZ(i) * k * k); }
  const face = new SphereGeometry(0.17, 9, 7).scale(0.86, 1.08, 0.34).translate(0, 1.66 - bow * 0.3, -0.225 - bow);
  return join([skin, tint(face, 0x030202), ...[-1, 1].map(s => tint(join(limb([s * 0.33, 1.2, -0.12], [s * 0.1, 0.98, -0.42], 0.11, 0.075, 6, true)), inner))]);
}

const cache = new Map<string, N>();
/** Shared geometry and materials, made on first use. */
export const once = <T>(k: string, f: () => T): T => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k) as T; };
export const matte = () => once('matte', () => new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.92 }));
/** Instances placed wholly in the shader from per-instance vec4s, read as `A` and `B`. */
export function crowd(g: BufferGeometry, mat: N, a: number[][], b: number[][] | null, at: V, radius: number, shadow = false): InstancedMesh {
  const o = g.clone(); o.setAttribute('A', new InstancedBufferAttribute(new Float32Array(a.flat()), 4)); if (b) o.setAttribute('B', new InstancedBufferAttribute(new Float32Array(b.flat()), 4));
  const m = new InstancedMesh(o, mat, a.length), I = new Matrix4(); for (let i = 0; i < a.length; i++) m.setMatrixAt(i, I);
  m.boundingSphere = new Sphere(new Vector3(...at), radius); m.castShadow = shadow; return m;
}
export const A = attribute('A', 'vec4') as N, B = attribute('B', 'vec4') as N, clock = time as N, geo = positionGeometry as N;
export const num = (x: number): N => (vec3(x, x, x) as N).x;
export const spin = (p: N, a: N): N => vec3(p.x.mul(cos(a)).add(p.z.mul(sin(a))), p.y, p.z.mul(cos(a)).sub(p.x.mul(sin(a))));
/** Normals after a turn about Y inside the shader. */
export const spunNormal = (a: N): N => transformNormalToView(varying(spin(normalGeometry, a)) as N);

/** Drifting sheet of vapour, lying flat. It fades at its rim and near the eye, so no edge ever shows. */
export function vapour(key: string, hex: number, w: number, d: number, dens: number, o: { glow?: boolean; scale?: number; speed?: number } = {}): Mesh {
  const mat = once('vap' + key, () => {
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }); if (o.glow) m.blending = AdditiveBlending;
    const p = (positionWorld as N).mul(o.scale ?? 0.12), t = clock.mul(o.speed ?? 0.06);
    const n = (mx_noise_float(vec3(p.x.add(t), p.z.sub(t.mul(0.4)), p.y.add(t.mul(0.7)))) as N).add((mx_noise_float(vec3(p.x.mul(2.7).sub(t), p.z.mul(2.7), p.y.add(t.mul(1.3)))) as N).mul(0.5));
    const e = (uv() as N).sub(0.5).abs().mul(2), rim = (smoothstep(1, 0.55, e.x) as N).mul(smoothstep(1, 0.6, e.y)), near = smoothstep(0.6, 5, (cameraPosition as N).sub(positionWorld).length());
    m.colorNode = vec3(...new Color(hex).toArray()); m.opacityNode = n.mul(0.6).add(0.45).clamp(0, 1).mul(rim).mul(near).mul(dens); return m;
  });
  const q = new Mesh(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat); q.renderOrder = 2; return q;
}
/** Fire: a teardrop whose tip wanders. */
export const teardrop = (r = 0.34, h = 1.9, seg = 10): BufferGeometry => new LatheGeometry([[0.001, 0], [0.62, 0.04], [0.95, 0.14], [1, 0.25], [0.86, 0.4], [0.6, 0.56], [0.36, 0.72], [0.16, 0.87], [0.001, 1]].map(([x, y]) => new Vector2(x * r, y * h)), seg);
/** A flame torn as it climbs: blue and thin at its root, yellow in the heart, red where it breaks up. Its outline is soft, so that no drop is seen. */
export function flameLook(m: MeshBasicNodeMaterial, h: N, ph: N, hot = 1) {
  const rush = (a: number, b: number, v: number) => mx_noise_float(vec3(geo.x.mul(a), geo.y.mul(b).sub(clock.mul(v)), geo.z.mul(a).add(ph))) as N, n = (rush(3.2, 1.7, 2.6).mul(0.6).add(rush(8.5, 3.6, 4.4).mul(0.4)) as N);
  const face = (normalView as N).z.abs() as N, body = (smoothstep(-0.05, 0.6, n.mul(1.15).add(1.02).sub(h.mul(1.25)).sub((float(1).sub(face) as N).mul(0.75))) as N), heart = body.mul(smoothstep(0.8, 0.1, h)).mul(face.pow(2)) as N;
  const c = mix(mix(vec3(0.75, 0.07, 0.01), vec3(1.5, 0.34, 0.045), body), vec3(1.9, 1.12, 0.42), heart.pow(1.6)) as N;
  m.transparent = true; m.depthWrite = false; m.blending = AdditiveBlending; m.colorNode = c.mul(n.mul(0.35).add(1)).mul(hot); m.opacityNode = body.mul(face.pow(1.5)).mul(smoothstep(0, 0.2, h)).mul(0.92);
}
export const lick = (p: N, h: N, ph: N, amp: N): N => p.add((vec3((sin(clock.mul(3.1).add(ph).add(h.mul(3))) as N).mul(amp), 0, (cos(clock.mul(2.3).add(ph.mul(1.7)).add(h.mul(2.4))) as N).mul(amp)) as N).mul(h.mul(h)));
/** Pool of light on the ground beneath a fire: we cannot afford a real lamp for each. */
export const poolLook = (hex: number, k: number) => once(`pool${hex}|${k}`, () => { const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), r = (uv() as N).sub(0.5).length().mul(2); m.colorNode = vec3(...new Color(hex).toArray()); m.opacityNode = (smoothstep(1, 0, r) as N).pow(2).mul(k); return m; });
export const pool = (hex: number, size: number, k = 0.5) => { const q = new Mesh(new PlaneGeometry(size, size).rotateX(-Math.PI / 2), poolLook(hex, k)); q.renderOrder = 1; return q; };
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number, r: V = [0, 0, 0]) => tint(new BoxGeometry(w, h, d).rotateX(r[0]).rotateY(r[1]).rotateZ(r[2]).translate(x, y, z), hex);
/** Draw a prop only while the camera is within `far` metres of it, and let it cast shadows only within `near`. */
export const within = (far: number, make: (rand: () => number) => Object3D, near = 0) => (rand: () => number): Object3D => {
  const o = make(rand), l = new LOD(), quiet = (q: Object3D) => { q.traverse(m => { m.castShadow = false; }); return q; };
  if (near) { l.addLevel(o, 0); l.addLevel(quiet(o.clone()), near); } else l.addLevel(quiet(o), 0);
  l.addLevel(new Object3D(), far); return l;
};

/** Rides whichever half of the ninth floor it stands on, as the floor comes apart. */
export const cloven = (make: (r: () => number) => Object3D) => (r: () => number): Object3D => {
  const root = new Group(), o = make(r), own = o.userData.tick as Tick | undefined; root.add(o); let side = '', yaw = 0;
  root.userData.tick = ((time, dt, sim, scene) => {
    if (!side) { const p = root.parent; let q: Object3D | null = root; while (q && !q.position.x) q = q.parent; if (!q || !p) return; side = q.position.x < level.solids.find(s => s.id === 'floor1')!.c.x - 8 ? 'floor-1' : 'floor1'; yaw = q.rotation.y; o.userData.s = q.scale.x; }
    const m = sim.movers.find(m => m.solid === side), home = level.solids.find(s => s.id === side)!.c.x, d = ((m?.c.x ?? home) - home) / (o.userData.s as number); o.position.set(d * Math.cos(yaw), 0, d * Math.sin(yaw)); own?.(time, dt, sim, scene);
  }) as Tick; return root;
};
