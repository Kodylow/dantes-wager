import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, LatheGeometry, Mesh, MeshBasicNodeMaterial, SphereGeometry, Vector2, Vector3, type Camera, type Node, type Object3D } from 'three/webgpu';
import { abs, cameraPosition, ceil, cos, dFdx, dFdy, cross, dot, exp2, float, fract, fwidth, length, log2, max, mix, normalWorld, normalize, positionLocal, positionWorld, sin, smoothstep, uniform, vec3 } from 'three/tsl';
import type { Scene } from '../../../story/types.ts';

/* A stage has to know which shot is on, but props only receive the time. The camera tells it: a shot's camera lies exactly on
 * its own from-to line, so its place on that line gives both the shot and how far through it we are. Skipping stays in step. */
let eye: Camera | null = null;
export interface Now { i: number; u: number; t: number; cam: Vector3 }
export function nowIn(s: Scene): Now | null {
  if (!eye) return null; const c = eye.position; let best: Now | null = null, bd = 0.4;
  s.shots.forEach((q, i) => {
    const b = q.to ?? q.from, dx = b.x - q.from.x, dy = b.y - q.from.y, dz = b.z - q.from.z, l2 = dx * dx + dy * dy + dz * dz || 1;
    const e = Math.min(1, Math.max(0, ((c.x - q.from.x) * dx + (c.y - q.from.y) * dy + (c.z - q.from.z) * dz) / l2));
    const d = Math.hypot(c.x - q.from.x - dx * e, c.y - q.from.y - dy * e, c.z - q.from.z - dz * e);
    if (d < bd) { bd = d; const u = 0.5 - Math.sin(Math.asin(1 - 2 * e) / 3); best = { i, u, t: u * q.dur, cam: c }; }   // undoes the rail's smoothstep
  });
  return best;
}
/** A stage: hidden, and free, unless one of its shots is on. */
export function stage(scene: Scene, run: (n: Now, time: number) => void): { root: Group; g: Group } {
  const root = new Group(), g = new Group(); g.visible = false;
  const tri = new BufferGeometry(); tri.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  const spy = new Mesh(tri, new MeshBasicNodeMaterial()); spy.frustumCulled = false; spy.onBeforeRender = (_r, _s, cam) => { if ((cam as { isPerspectiveCamera?: boolean }).isPerspectiveCamera) eye = cam; };
  root.add(spy, g); const at = new Vector3();
  root.userData.tick = (time: number) => { if (eye) spy.visible = false; const n = nowIn(scene); g.visible = !!n; if (n) { root.getWorldPosition(at); run({ ...n, cam: n.cam.clone().sub(at) }, time % 3600); } };
  return { root, g };
}

type N = Node<'float'>; type N3 = Node<'vec3'>;
/** Dore's line: tone is made from ruled ink lines that follow `along` and thicken with the dark. Line pitch holds steady on screen. */
export function ink(lum: N, along: N, pitch: N = fwidth(along) as N, paper = 0xd9d2c0, dark = 0x050608) {
  // Two rulings an octave apart, cross-faded, so the pitch never jumps.
  const w = max(pitch, float(1e-5)), oct = log2(w.mul(2.2)), fine = exp2(ceil(oct)), rule = (period: N) => { const f = abs(fract(along.div(period)).sub(0.5)).mul(2), aa = w.div(period).mul(1.6); return smoothstep(f.sub(aa), f.add(aa), lum); };
  const m = mix(rule(fine as unknown as N), rule(fine.mul(2) as unknown as N), smoothstep(0.3, 1, oct.sub(ceil(oct)).add(1)));
  return mix(vec3(...rgb(dark)), vec3(...rgb(paper)).mul(lum.mul(0.75).add(0.12)), m) as unknown as N3;
}
export const rgb = (h: number): [number, number, number] => { const c = new Color(h); return [c.r, c.g, c.b]; };
export const flatNormal = () => normalize(cross(dFdx(positionWorld), dFdy(positionWorld))) as unknown as N3;
export const uv3 = (x: number, y: number, z: number) => uniform(new Vector3(x, y, z));
export type U3 = ReturnType<typeof uv3>; export type U1 = ReturnType<typeof num>;
export const num = (n: number) => uniform(n);
/** Stone or cloth in ink, lit by one far light, one near lamp and a rim against the dark. */
export function engraved(o: { sun: U3; sunK?: number; lamp?: U3; lampK?: U1; lampR?: number; warm?: number; paper?: number; base?: number; along?: N; flat?: boolean; fadeFrom?: number; fadeTo?: number; tint?: N3 }) {
  const m = new MeshBasicNodeMaterial({ fog: false, side: DoubleSide }), n = o.flat === false ? normalFor() : flatNormal(), p = positionWorld;
  let l: N = max(dot(n, normalize(o.sun)), 0).mul(o.sunK ?? 0.6).add(o.base ?? 0.05) as unknown as N;
  const far = length(cameraPosition.sub(p)), keep = o.fadeTo ? smoothstep(o.fadeTo, o.fadeFrom ?? 0, far) : float(1);
  l = l.mul(keep) as unknown as N;
  const along = o.along ?? (p.y.add(p.x.mul(0.23)).add(p.z.mul(0.31)) as unknown as N);
  let c = ink(l, along, undefined, o.paper) as unknown as N3;
  if (o.tint) c = c.mul(o.tint) as unknown as N3;
  if (o.lamp) { const d = o.lamp.sub(p), r = length(d), k = max(dot(n, d.div(r)), 0).mul(0.85).add(0.15).div(r.mul(r).div((o.lampR ?? 3) ** 2).add(1)).mul(o.lampK ?? 1) as unknown as N; c = c.add(ink(k.min(1.1) as unknown as N, along, undefined, o.warm ?? 0xffa24a, 0x000000)) as unknown as N3; }
  m.colorNode = c; return m;
}
const normalFor = () => flatNormal();

/** Sky dome that rides with the camera. `glow` lights the horizon toward one direction. */
export function dome(r: number, glowDir: U3, glow: U1, low: number | U1, high: number): Mesh {
  const m = new MeshBasicNodeMaterial({ fog: false, side: BackSide, depthWrite: false }), d = normalize(positionLocal);
  const band = smoothstep(0.55, -0.02, d.y), toward = max(dot(d, normalize(glowDir)), 0).pow(5);
  const l = band.mul(low).add(high).add(toward.mul(glow)) as unknown as N;
  m.colorNode = ink(l, d.y.add(sin(d.x.mul(5)).mul(0.02)).add(sin(d.z.mul(7).add(d.x.mul(3))).mul(0.013)).mul(60) as unknown as N, fwidth(d.y.mul(60)) as unknown as N, 0xaeb4bd, 0x06070a);
  const s = new Mesh(new SphereGeometry(r, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Cheap smooth noise for shaping geometry. */
export function noise(x: number, y: number, z: number): number { const f = (a: number) => a - Math.floor(a), s = (a: number) => a * a * (3 - 2 * a), ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), u = s(f(x)), v = s(f(y)), w = s(f(z)), h = (a: number, b: number, c: number) => hash(a + b * 57 + c * 113), L = (a: number, b: number, t: number) => a + (b - a) * t; return L(L(L(h(ix, iy, iz), h(ix + 1, iy, iz), u), L(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), u), v), L(L(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), u), L(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), u), v), w) * 2 - 1; }
export function warp<T extends BufferGeometry>(g: T, fn: (v: Vector3) => void): T { const p = g.attributes.position, v = new Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); } p.needsUpdate = true; g.computeVertexNormals(); return g; }
/** Hooded, cloaked figure, feet at 0, facing -Z. `head: false` leaves an empty collar. */
export function cloaked(h = 1.75, o: { hunch?: number; head?: boolean; seed?: number; flare?: number; stride?: number } = {}): BufferGeometry {
  const { hunch = 0.12, head = true, seed = 1, flare = 1, stride = 0 } = o, k = h / 1.75;
  const pts: [number, number][] = [[0.4 * flare, 0], [0.36 * flare, 0.3], [0.27, 0.8], [0.26, 1.1], [0.29, 1.32], [0.24, 1.43], [0.12, 1.49], ...(head ? [[0.145, 1.55], [0.165, 1.63], [0.145, 1.73], [0.08, 1.8], [0.001, 1.82]] as [number, number][] : [[0.09, 1.52], [0.075, 1.47], [0.001, 1.44]] as [number, number][])];
  const fine: Vector2[] = []; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 3; j++) { const t = j / 3; fine.push(new Vector2(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t)); } fine.push(new Vector2(...pts[pts.length - 1]));
  return warp(new LatheGeometry(fine, 28), v => {
    const a = Math.atan2(v.z, v.x), y = v.y, cloth = Math.max(0, 1.4 - y) / 1.4, f = 1 + Math.sin(a * 6 + seed * 4 + y * 1.5) * 0.09 * cloth + Math.sin(a * 11 + seed) * 0.05 * cloth;
    v.x *= f * (y > 0.9 && y < 1.45 ? 1.18 : 1); v.z *= f * (y > 0.9 && y < 1.45 ? 0.82 : 1);
    v.z -= hunch * (y / 1.5) ** 2 + stride * Math.sin(y * 2) * cloth * Math.sign(v.x) * 0.3; v.y -= hunch * 0.35 * (y / 1.8) ** 4; v.multiplyScalar(k);
  });
}
/** Tongue of flame: teardrop that leans and licks with `t`. Additive. `sway` is how hard it waves. */
export function flameMat(t: U1, sway: U1, k = 1) {
  const m = new MeshBasicNodeMaterial({ fog: false, transparent: true, blending: AdditiveBlending, depthWrite: false }), y = positionLocal.y, q = y.mul(y);
  m.positionNode = positionLocal.add(vec3(sin(y.mul(1.7).sub(t.mul(4.1))).mul(sway).mul(q).mul(0.014).add(sin(y.mul(5).sub(t.mul(9))).mul(0.03).mul(y)), 0, cos(y.mul(2.1).sub(t.mul(3.3))).mul(sway).mul(q).mul(0.009)));
  const view = normalize(cameraPosition.sub(positionWorld)), f = abs(dot(normalize(normalWorld), view)), hot = f.mul(f);
  m.colorNode = mix(vec3(0.75, 0.09, 0.012), vec3(1, 0.6, 0.2), hot).mul(hot.mul(0.75).add(0.12)).mul(k); return m;
}
export function flameGeo(h: number, r: number, seg = 40): BufferGeometry { const pts: Vector2[] = []; for (let i = 0; i <= seg; i++) { const t = i / seg; pts.push(new Vector2(r * Math.sin(Math.PI * Math.pow(1 - t, 1.7)) ** 0.8 * (1 - t * 0.15) + 0.0005, t * h)); } return new LatheGeometry(pts, 24); }
export const mesh = (g: BufferGeometry, m: Mesh['material'], x = 0, y = 0, z = 0, to?: Object3D) => { const o = new Mesh(g, m); o.position.set(x, y, z); to?.add(o); return o; };
export const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
