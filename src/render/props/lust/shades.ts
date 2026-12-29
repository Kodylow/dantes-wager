import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, OctahedronGeometry, PlaneGeometry, Quaternion, Vector3, type Node } from 'three/webgpu';
import { attribute, cameraPosition, color, cos, cross, float, mix, mod, normalLocal, positionLocal, positionWorld, sin, smoothstep, step, transformNormalToView, uniform, varying, vec3, vec4 } from 'three/tsl';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import level from '../../../levels/lust.ts';
import { AXIS, MINOS } from '../../../levels/lust/plan.ts';
import { limb, sculpt, smin } from './sculpt.ts';
import type { Tick } from '../types.ts';
import { rim } from './matter.ts';
type P = [number, number, number]; type R = () => number; type N = Node<'vec3'>; type F = Node<'float'>;
/** Shared clocks. `flow` is how far the storm has turned; `gust` is sim time, so what warns the player never drifts from the wind. */
export const flow = uniform(0), idle = uniform(0), gust = uniform(0);
/** Seconds of warning before a gust arrives. The brief asks for one full second. */
export const LEAD = 1.15;

/** A naked, draped body as one skin. Local +Z is headward. Faces are only a turn of the head into shadow. */
function shade(kind: number, cell: number, fat = 0): BufferGeometry {
  const f = (x: number, y: number, z: number) => {
    // Pelvis, waist, ribs: a long, arched back.
    let d = limb(x, y, z, [0, -0.02, 0], [0, 0.05, 0.2], 0.115, 0.085); const L = (a: P, b: P, r: number, q: number, k = 0.05) => { d = smin(d, limb(x, y, z, a, b, r, q), k); };
    L([0, 0.05, 0.2], [0, 0.02, 0.44], 0.09, 0.14, 0.08); L([-0.16, 0.02, 0.5], [0.16, 0.02, 0.5], 0.065, 0.065, 0.06); L([0, 0.02, 0.52], [0, [0.1, -0.1, 0.14][kind], 0.66], 0.05, 0.05, 0.03); L([0, [0.1, -0.1, 0.14][kind], 0.7], [0, [0.13, -0.15, 0.17][kind], 0.78], 0.085, 0.075, 0.02);
    for (const s of [-1, 1]) {
      const A: P[] = kind === 0 ? [[s * 0.21, 0.02, 0.5], [s * 0.46, 0.12 * s, 0.34], [s * 0.66, 0.1, 0.08]] : kind === 1 ? [[s * 0.2, 0, 0.5], [s * 0.3, -0.24, 0.6], [s * 0.05, -0.23, 0.8]] : [[s * 0.21, 0.02, 0.5], [s * 0.34, 0.12, 0.78], [s > 0 ? 0.42 : -0.2, 0.26, 1.08]];
      L(A[0], A[1], 0.055, 0.042); L(A[1], A[2], 0.042, 0.03);
      const K: P = kind === 1 ? [s * 0.14, -0.34, -0.12] : kind === 2 ? [s * 0.13, -0.16 * s, -0.42] : [s * 0.17, -0.12 - 0.08 * s, -0.4], H: P = kind === 1 ? [s * 0.12, -0.2, -0.56] : kind === 2 ? [s * 0.12, 0.04, -0.88] : [s * 0.2, 0.1 + 0.08 * s, -0.8];
      L([s * 0.085, -0.02, -0.02], K, 0.09, 0.06); L(K, H, 0.058, 0.034); L(H, [H[0], H[1] - 0.03, H[2] - 0.13], 0.034, 0.028);
    }
    L([0, [0.16, -0.08, 0.2][kind], 0.72], [0.1, 0.24, 0.34], 0.05, 0.022, 0.03); // hair, blown back
    return d - fat;
  };
  return sculpt(f, [-0.8, -0.55, -1.15], [0.8, 0.42, 1.25], cell);
}
/** The same body at a distance: a few tapered limbs, sixty triangles, for the thousands far off. */
function distant(): BufferGeometry {
  const seg = (a: P, b: P, ra: number, rb: number, n: number) => { const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); return new CylinderGeometry(rb, ra, l, n, 1, true).translate(0, l / 2, 0).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize())).translate(...a); };
  const g = mergeGeometries([seg([0, 0, 0], [0, 0.04, 0.5], 0.12, 0.2, 4), seg([0, 0.04, 0.5], [0, 0.06, 0.62], 0.2, 0.05, 4), new OctahedronGeometry(0.13).translate(0, 0.06, 0.72), seg([0, 0, 0.05], [-0.05, 0.1, -1.2], 0.16, 0.01, 3), seg([0.19, 0.03, 0.46], [0.42, 0.2, 0.9], 0.065, 0.03, 3), seg([-0.19, 0.03, 0.46], [-0.5, 0.1, 0.05], 0.065, 0.03, 3), seg([0.09, 0, 0], [0.2, -0.12, -0.85], 0.1, 0.03, 3), seg([-0.09, 0, 0], [-0.22, 0.1, -0.7], 0.1, 0.03, 3)].map(q => q.index ? q.toNonIndexed() : q));
  return mergeVertices(g);
}
/** Upright, for the queue. */
function waiting(cell: number): BufferGeometry {
  return sculpt((x, y, z) => { let d = limb(x, y, z, [0, 0.1, 0], [0, 1.25, 0], 0.27, 0.17); d = smin(d, limb(x, y, z, [-0.17, 1.3, 0], [0.17, 1.3, 0], 0.08), 0.1); d = smin(d, limb(x, y, z, [0, 1.4, 0], [0, 1.56, -0.1], 0.07, 0.115), 0.05); for (const s of [-1, 1]) d = smin(d, limb(x, y, z, [s * 0.2, 1.28, 0], [s * 0.1, 0.95, -0.24], 0.06, 0.05), 0.06); return d - 0.02; }, [-0.5, -0.05, -0.55], [0.5, 1.85, 0.45], cell);
}
const ghost = (glow = 0.5) => { const m = new MeshStandardNodeMaterial({ color: 0xb0a9b8, roughness: 0.9 }); m.emissiveNode = rim(0x8f88b8, glow * 0.22, 2.2); return m; };
/** The judged, on their way down: each follows the mover that strikes the player, head first and turning, with a shadow on whatever lies below. */
export function flung(): Group {
  const g = new Group(), m = ghost(1.1), movers = level.movers.filter(q => q.solid.startsWith('flung')).map((q, i) => { const o = new Mesh(shade(i % 3, 0.13, 0.02), m); o.scale.setScalar(1.25); g.add(o); return { id: q.solid, o }; });
  const tick: Tick = (time, _dt, sim) => { for (const [i, q] of movers.entries()) { const s = sim.movers.find(x => x.solid === q.id); if (!s) continue; q.o.position.set(s.c.x, s.c.y, s.c.z); q.o.rotation.set(Math.PI / 2 + Math.sin(time * 1.7 + i) * 0.5, time * 2.6 + i * 2, 0); } }; g.userData.tick = tick; return g;
}
/** Many copies of one body. `place` gives each its position, heading, roll and size on the GPU. */
function flock(base: BufferGeometry, data: Record<string, number[]>, m: MeshStandardNodeMaterial | MeshBasicNodeMaterial, place: (a: (k: string) => Node<'vec4'>) => { p: N; f: N; roll: F; size: F }): Mesh {
  const g = new InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal'] as const) g.setAttribute(k, base.getAttribute(k)); let n = 0;
  for (const k in data) { g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(data[k]), 4)); n = data[k].length / 4; } g.instanceCount = n;
  const { p, f, roll, size } = place(k => attribute<'vec4'>(k, 'vec4')), F = f.normalize(), s0 = cross(F, vec3(0.031, 1, 0.017)).normalize(), u0 = cross(s0, F), c = cos(roll), s = sin(roll), S = s0.mul(c).add(u0.mul(s)), U = u0.mul(c).sub(s0.mul(s));
  const L = positionLocal; m.positionNode = p.add(S.mul(L.x).add(U.mul(L.y)).add(F.mul(L.z)).mul(size));
  if (m instanceof MeshStandardNodeMaterial) m.normalNode = transformNormalToView(varying(S.mul(normalLocal.x).add(U.mul(normalLocal.y)).add(F.mul(normalLocal.z)))).normalize();
  const o = new Mesh(g, m); o.frustumCulled = false; return o;
}
/** The river of the dead: bands like starlings, and one long line like cranes, all turning about the tower. */
/** Which meshes are drawn from low on the rim, and which from high on the tower. */
export const bodies: { low: Mesh[]; high: Mesh[] } = { low: [], high: [] };
export function river(r: R): Group {
  const g = new Group(), set = () => ({ a: [] as number[], b: [] as number[] }), low = [set(), set(), set()], high = [set(), set(), set()], lowFar = set(), highFar = set(), far = set();
  // radius, height, thickness across, thickness up, how many, clumps, tilt, speed, which part of the climb passes close to it
  const bands: [number, number, number, number, number, number, number, number, 'low' | 'high' | ''][] = [
    [26.5, 13, 2.2, 3.2, 170, 5, 3, 1.15, 'low'], [47, 2, 5, 3.5, 230, 6, 5, 1, 'low'], [31, 55, 6, 3, 300, 4, 6, 0.95, 'high'], [52, -44, 7, 5, 420, 5, 5, 0.9, ''],
    [74, 16, 8, 6, 600, 7, 10, 0.72, ''], [88, 48, 10, 9, 560, 6, 14, 0.6, ''], [80, -38, 9, 8, 560, 6, 8, 0.66, ''], [66, 84, 14, 8, 600, 5, 12, 0.55, ''], [40, 72, 1.2, 0.8, 130, 1, 9, 0.85, 'high'],
  ];
  bands.forEach(([R0, y, w, h, n, clumps, tilt, sp, close], b) => { for (let i = 0; i < n; i++) {
    const line = b === bands.length - 1, a = line ? i / n * 3.4 : (Math.floor(r() * clumps) / clumps) * Math.PI * 2 + (r() + r() * r() * 1.4) * 1.1 / clumps * 6, gx = (r() + r() + r() - 1.5) / 1.5, gy = (r() + r() + r() - 1.5) / 1.5;
    const A = [a, R0 + gx * w, y + gy * h, sp * (line ? 1 : 0.94 + r() * 0.12)], B = [r() * 6.28, 1.25 + r() * 0.45, tilt, b * 1.7];
    for (const s of close === 'low' ? [low[i % 3], lowFar] : close === 'high' ? [high[i % 3], highFar] : [far]) { s.a.push(...A); s.b.push(...B); }
  } });
  const place = (at: (k: string) => Node<'vec4'>) => {
    const A = at('aA'), B = at('aB'), ang = A.x.sub(flow.mul(A.w).mul(float(0.16))), wave = sin(ang.mul(2).add(B.w)), breathe = sin(flow.mul(0.6).add(B.x.mul(3)));
    const R1 = A.y.add(breathe.mul(1.1)), y = A.z.add(wave.mul(B.z)).add(cos(idle.mul(0.7).add(B.x)).mul(0.18)), dy = cos(ang.mul(2).add(B.w)).mul(B.z).mul(2).div(R1);
    // The storm turns the way the player goes round: against the clock of `ang`.
    return { p: vec3(sin(ang).mul(R1).add(AXIS.x), y, cos(ang).mul(R1).add(AXIS.z)), f: vec3(cos(ang).negate(), dy.negate().add(sin(B.x.mul(7)).mul(0.35)), sin(ang)).add(vec3(sin(B.x.mul(3)), 0, cos(B.x.mul(5))).mul(0.35)), roll: B.x.add(flow.mul(0.35).mul(sin(B.x.mul(9)))), size: B.y };
  };
  // Full bodies where the player passes close; the same souls as far figures from elsewhere.
  bodies.low = []; bodies.high = []; const near = ghost(), dim = ghost(0.7), one = (q: { a: number[]; b: number[] }, base: BufferGeometry, m: MeshStandardNodeMaterial) => { const o = flock(base, { aA: q.a, aB: q.b }, m, place); g.add(o); return o; }, thin = distant();
  for (let k = 0; k < 3; k++) { const base = shade(k, 0.118, 0.018); bodies.low.push(one(low[k], base, near)); bodies.high.push(one(high[k], base, near)); }
  bodies.high.push(one(lowFar, thin, dim)); bodies.low.push(one(highFar, thin, dim)); one(far, thin, dim); return g;
}
/** Before Minos: thousands, waiting, moving up one place at a time. */
export function queue(r: R): Group {
  const g = new Group(), A: number[] = [], B: number[] = [], n = 1700, L = 62;
  for (let i = 0; i < n; i++) { const w = 5 + 12 * r(), x = (r() + r() - 1) * w; A.push(MINOS.x + x, MINOS.y, -88 + 4, r() * L); B.push(r() * 6.28, 1.05 + r() * 0.35, x, 0); }
  g.add(flock(waiting(0.19), { aA: A, aB: B }, ghost(0.55), at => { const a = at('aA'), b = at('aB'), d = mod(a.w.add(idle.mul(0.42)), L), sway = sin(idle.mul(1.1).add(b.x)).mul(0.07), pinch = float(1).sub(smoothstep(35, 60, d).mul(0.6)); return { p: vec3(float(MINOS.x).add(b.z.mul(pinch)).add(sway), a.y, float(-80).sub(d)), f: vec3(sin(b.x.mul(5)).mul(0.25), 0, -1).negate(), roll: sway, size: b.y }; }));
  return g;
}
/** Everything that tells the player when to leap: shades and streaks that come ahead of the wind, and rags on the standing stones. */
export function gusts(r: R): Group {
  const g = new Group(), up = new Vector3(0, 1, 0), S: Record<string, number[]> = { aA: [], aB: [] }, W: Record<string, number[]> = { aA: [], aB: [] }, SPEED = 21, BACK = 26;
  const push = (o: Record<string, number[]>, c: Vector3, d: Vector3, w: (typeof level.winds)[number], delay: number, size: number, code: number) => { o.aA.push(c.x, c.y, c.z, (w.phase % w.period + w.period) % w.period - delay); o.aB.push(Math.atan2(d.x, d.z), code + d.y * 0, w.period, size); };
  for (const w of level.winds) {
    const d = new Vector3(w.dir.x, w.dir.y, w.dir.z), lift = d.y > 0.5, side = lift ? new Vector3(1, 0, 0) : new Vector3().crossVectors(d, up).normalize(), v = lift ? new Vector3(0, 0, 1) : up, c = new Vector3(w.zone.c.x, w.zone.c.y - (lift ? 0 : 2), w.zone.c.z), k = w.strength / 12;
    if (!lift && w.strength < 14) for (let i = 0; i < 9 * k; i++) { const s = r() < 0.5 ? -1 : 1, a = 4 + r() * 5, b = r() < 0.35 ? -4 - r() * 6 : 3.4 + r() * 5; push(S, c.clone().addScaledVector(side, r() < 0.3 ? s * (r() * 3) : s * a).addScaledVector(v, r() < 0.3 ? 5 + r() * 3 : b), d, w, r() * r() * w.on, 0.95 + r() * 0.4, 0); }
    for (let i = 0; i < 60 * Math.min(1.4, k); i++) push(W, c.clone().addScaledVector(side, (r() * 2 - 1) * (lift ? 3 : 5)).addScaledVector(v, lift ? (r() * 2 - 1) * 3 : -2 + r() * 6), d, w, 0.55 + r() * w.on, 0.6 + r(), lift ? 1 : 0);
  }
  // u runs from -BACK to +BACK metres along the wind. A body crosses the gap's near edge just as the wind arrives.
  const place = (at: (k: string) => Node<'vec4'>) => { const a = at('aA'), b = at('aB'), t = mod(gust.add(a.w).add(LEAD), b.z), u = t.mul(SPEED).sub(BACK), h = vec3(sin(b.x), 0, cos(b.x)), dir = mix(h, vec3(0, 1, 0), b.y), on = step(u, BACK).mul(smoothstep(-BACK, -BACK + 5, u)).mul(smoothstep(BACK, BACK - 7, u)); return { p: vec3(a.x, a.y, a.z).add(dir.mul(u.mul(mix(float(1), float(0.45), b.y)))), f: dir.add(vec3(0, sin(a.x.mul(3)).mul(0.2), 0.001)), roll: a.x.mul(3).add(u.mul(0.05)), size: b.w.mul(on) }; };
  g.add(flock(shade(2, 0.14, 0.024), S, ghost(0.9), place));
  const sm = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }); sm.colorNode = color(0x8d84c4).mul(smoothstep(3, 14, positionWorld.distance(cameraPosition)).mul(0.22));
  const streak = new BoxGeometry(0.012, 0.012, 3.4); g.add(flock(streak, W, sm, place)); g.add(rags(r)); return g;
}
/** Rags tied to the standing stones. They hang in the lull, stir a second before the gust, and stream when it blows. */
function rags(r: R): Mesh {
  const base = new PlaneGeometry(1, 1, 2, 18).translate(0, -0.5, 0), A: number[] = [], B: number[] = [], C: number[] = []; let n = 0;
  for (const s of level.solids) if (s.id.startsWith('menhir')) {
    const w = level.winds.filter(q => Math.abs(q.dir.y) < 0.5 && q.period !== 4).sort((p, q) => Math.hypot(p.zone.c.x - s.c.x, p.zone.c.z - s.c.z) - Math.hypot(q.zone.c.x - s.c.x, q.zone.c.z - s.c.z))[0];
    for (let i = 0; i < 8; i++) { const yaw = r() * 6.28; A.push(s.c.x + Math.sin(yaw) * 0.45, s.c.y + s.h.y - 0.25 - i * 0.11, s.c.z + Math.cos(yaw) * 0.45, w.phase); B.push(Math.atan2(w.dir.x, w.dir.z), w.on, w.period, 1.6 + r() * 1.9); C.push(yaw, 0.03 + r() * 0.07, r() * 6, 0); n++; }
  }
  const g = new InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.getAttribute('position') as BufferAttribute); g.setAttribute('normal', base.getAttribute('normal') as BufferAttribute); g.setAttribute('uv', base.getAttribute('uv') as BufferAttribute);
  for (const [k, d] of [['aA', A], ['aB', B], ['aC', C]] as const) g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(d), 4)); g.instanceCount = n;
  const a = attribute<'vec4'>('aA', 'vec4'), b = attribute<'vec4'>('aB', 'vec4'), c = attribute<'vec4'>('aC', 'vec4'), t = mod(gust.add(a.w).add(LEAD), b.z), l = positionLocal.y.negate(), x = positionLocal.x.mul(float(1).sub(l.mul(0.6)));
  const warn = smoothstep(0, 0.5, t).mul(0.42), full = smoothstep(LEAD - 0.12, LEAD + 0.12, t), out = float(1).sub(smoothstep(b.y.add(LEAD), b.y.add(LEAD + 0.6), t)), k = warn.add(full.mul(0.58)).mul(out);
  const dir = vec3(sin(b.x), 0, cos(b.x)), side = vec3(cos(b.x), 0, sin(b.x).negate()), along = mix(vec3(0, -1, 0), dir.add(vec3(0, -0.12, 0)), k).normalize(), flap = sin(l.mul(7).sub(gust.mul(17)).add(c.z)).mul(l).mul(k.mul(0.26).add(0.02));
  const m = new MeshStandardNodeMaterial({ color: 0xa39ba8, roughness: 1, side: DoubleSide }); m.emissiveNode = color(0x6a6078).mul(0.35);
  m.positionNode = vec4(a.xyz.add(along.mul(l).mul(b.w)).add(side.mul(flap)).add(mix(vec3(sin(c.x.add(1.57)), 0, cos(c.x.add(1.57))), vec3(0, 1, 0), k).mul(x.mul(c.y).mul(2))), 1).xyz;
  const o = new Mesh(g, m); o.frustumCulled = false; return o;
}
/** Beyond the storm's edge the third circle begins: the first of the endless rain, over the last ledges. */
export function rain(r: R): Mesh {
  const A: number[] = [], B: number[] = []; for (let i = 0; i < 900; i++) { A.push(-84 - r() * 44, -58, -302 + (r() - 0.5) * 34, r() * 40); B.push(0, 0.1 + r() * 0.12, 0.35 + r() * 0.4, 0); }
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }); m.colorNode = color(0x6d7088).mul(smoothstep(1.5, 9, positionWorld.distance(cameraPosition)).mul(0.3));
  return flock(new BoxGeometry(0.02, 0.02, 3), { aA: A, aB: B }, m, at => { const a = at('aA'), b = at('aB'), d = mod(a.w.add(idle.mul(19)), 40); return { p: vec3(a.x.add(d.mul(b.y)), a.y.add(40).sub(d), a.z), f: vec3(b.y, -1, 0), roll: float(0), size: b.z.mul(1.4) }; });
}
