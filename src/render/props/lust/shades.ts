import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Sphere, Vector3, type Node } from 'three/webgpu';
import { attribute, cameraPosition, color, cos, cross, float, mix, mod, normalLocal, positionLocal, positionWorld, sin, smoothstep, step, transformNormalToView, uniform, varying, vec3, vec4 } from 'three/tsl';
import level from '../../../levels/lust.ts';
import { MINOS } from '../../../levels/lust/plan.ts';
import { Crowd, Many, paceOf, type Skin, type Soul as Soul2 } from '../../assets/crowd.ts';
import { ready } from '../../assets/index.ts';
import { mx_noise_float } from '../../noise.ts';
import type { Tick } from '../types.ts';
import { rim } from './matter.ts';
import { carried, load, type Soul } from './souls.ts';
type R = () => number; type N = Node<'vec3'>; type F = Node<'float'>;
/** Shared clocks. `flow` is how far the storm has turned; `gust` is sim time, so what warns the player never drifts from the wind. */
export const flow = uniform(0), idle = uniform(0), gust = uniform(0);
/** Seconds of warning before a gust arrives. The brief asks for one full second. */
export const LEAD = 1.15;

/** Naked and bloodless, in that colourless light. */
const PALE: Skin = { light: 3.6, tint: 0xb9bcc6 }, WAITS = ['shade/plod', 'shade/monk', 'shade/old', 'shade/stoop', 'shade/weep', 'shade/plead', 'shade/pilgrim', 'shade/shun'];
const ghost = (glow = 0.5) => { const m = new MeshStandardNodeMaterial({ color: 0x86838a, roughness: 0.9 }); m.emissiveNode = rim(0x8c96b4, glow * 0.12, 2.2); return m; };
/** The judged, on their way down: each follows the mover that strikes the player, head first and turning, with a shadow on whatever lies below. */
export function flung(): Group {
  const g = new Group(), movers = level.movers.filter(q => q.solid.startsWith('flung')).map((q, i) => { const o = new Group(); if (ready('shade-far')) { const c = new Crowd([{ x: 0, y: -1.05, z: 0, clip: 'shade/fall', at: i * 1.1, rate: 1.3 }], { body: 'shade-far', ...PALE }); o.add(c.mesh); o.userData.live = (t: number) => c.update(t); } o.scale.setScalar(1.25); g.add(o); return { id: q.solid, o }; });
  const tick: Tick = (time, _dt, sim) => { for (const [i, q] of movers.entries()) { const s = sim.movers.find(x => x.solid === q.id); if (!s) continue; q.o.position.set(s.c.x, s.c.y, s.c.z); q.o.rotation.set(Math.PI + Math.sin(time * 1.7 + i) * 0.5, time * 2.6 + i * 2, 0); q.o.userData.live?.(time); } }; g.userData.tick = tick; return g;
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
export function river(r: R): Group {
  const g = new Group(), all: Soul[] = [];
  // radius, height, thickness across, thickness up, how many, clumps, tilt, speed
  const bands: [number, number, number, number, number, number, number, number][] = [
    [26.5, 13, 2.2, 3.2, 170, 5, 3, 1.15], [47, 2, 5, 3.5, 230, 6, 5, 1], [31, 55, 6, 3, 300, 4, 6, 0.95], [52, -44, 7, 5, 420, 5, 5, 0.9],
    [74, 16, 8, 6, 600, 7, 10, 0.72], [88, 48, 10, 9, 560, 6, 14, 0.6], [80, -38, 9, 8, 560, 6, 8, 0.66], [66, 84, 14, 8, 600, 5, 12, 0.55], [40, 72, 1.2, 0.8, 130, 1, 9, 0.85],
  ];
  bands.forEach(([R0, y, w, h, n, clumps, tilt, sp], b) => { for (let i = 0; i < n; i++) {
    const line = b === bands.length - 1, a = line ? i / n * 3.4 : (Math.floor(r() * clumps) / clumps) * Math.PI * 2 + (r() + r() * r() * 1.4) * 1.1 / clumps * 6, gx = (r() + r() + r() - 1.5) / 1.5, gy = (r() + r() + r() - 1.5) / 1.5;
    all.push({ a, r: R0 + gx * w, y: y + gy * h, sp: sp * (line ? 1 : 0.94 + r() * 0.12), seed: r() * 6.28, size: 1.1 + r() * 0.35, tilt, wave: b * 1.7 });
  } });
  let sort = () => {}; g.userData.tick = (() => sort()) satisfies Tick;
  g.userData.ready = load().then(b => { const c = carried(all, b, flow, idle); g.add(c); sort = c.userData.sort as () => void; });
  return g;
}
/** Before Minos: thousands, waiting, moving up one place at a time. */
export function queue(r: R): Group {
  const n = 1700, L = 62, pace = 0.42, who: Soul2[] = [], own: { w: number; x: number; k: number }[] = [];
  for (let i = 0; i < n; i++) { const w = 5 + 12 * r(), clip = WAITS[Math.floor(r() * WAITS.length)]; own.push({ w: r() * L, x: (r() + r() - 1) * w, k: r() * 6.28 }); who.push({ x: 0, y: MINOS.y, z: 0, clip, size: 0.98 + r() * 0.12, rate: (paceOf(clip) > 0.05 ? pace / paceOf(clip) : 1) * (0.9 + r() * 0.2) }); }
  // Nearest to the judge they press together. The river of them has no end that anyone can see.
  const many = new Many(who, { ...PALE, fine: 0.55 }), g = many.root; g.userData.tick = ((time) => {
    own.forEach((o, i) => { const d = (o.w + idle.value * pace) % L, u = Math.min(1, Math.max(0, (d - 35) / 25)), pinch = 1 - u * u * (3 - 2 * u) * 0.6, s = many.souls[i]; s.x = MINOS.x + o.x * pinch + Math.sin(idle.value * 0.5 + o.k) * 0.1; s.z = -80 - d; s.yaw = Math.sin(o.k * 5) * 0.25; }); many.live(time);
  }) satisfies Tick;
  return g;
}
/** Everything that tells the player when to leap: shades and streaks that come ahead of the wind, and rags on the standing stones. */
export function gusts(r: R): Group {
  const g = new Group(), up = new Vector3(0, 1, 0), S: Record<string, number[]> = { aA: [], aB: [] }, W: Record<string, number[]> = { aA: [], aB: [] }, SPEED = 21, BACK = 26;
  const push = (o: Record<string, number[]>, c: Vector3, d: Vector3, w: (typeof level.winds)[number], delay: number, size: number, code: number) => { o.aA.push(c.x, c.y, c.z, (w.phase % w.period + w.period) % w.period - delay); o.aB.push(Math.atan2(d.x, d.z), code + d.y * 0, w.period, size); };
  for (const w of level.winds) if (!w.id) {
    const d = new Vector3(w.dir.x, w.dir.y, w.dir.z), lift = d.y > 0.5, side = lift ? new Vector3(1, 0, 0) : new Vector3().crossVectors(d, up).normalize(), v = lift ? new Vector3(0, 0, 1) : up, c = new Vector3(w.zone.c.x, w.zone.c.y - (lift ? 0 : 2), w.zone.c.z), k = w.strength / 12;
    if (!lift && w.strength < 14) for (let i = 0; i < 9 * k; i++) { const s = r() < 0.5 ? -1 : 1, a = 4 + r() * 5, b = r() < 0.35 ? -4 - r() * 6 : 3.4 + r() * 5; push(S, c.clone().addScaledVector(side, r() < 0.3 ? s * (r() * 3) : s * a).addScaledVector(v, r() < 0.3 ? 5 + r() * 3 : b), d, w, r() * r() * w.on, 0.95 + r() * 0.4, 0); }
    for (let i = 0; i < 60 * Math.min(1.4, k); i++) push(W, c.clone().addScaledVector(side, (r() * 2 - 1) * (lift ? 3 : 5)).addScaledVector(v, lift ? (r() * 2 - 1) * 3 : -2 + r() * 6), d, w, 0.55 + r() * w.on, 0.6 + r(), lift ? 1 : 0);
  }
  // u runs from -BACK to +BACK metres along the wind. A body crosses the gap's near edge just as the wind arrives.
  const place = (at: (k: string) => Node<'vec4'>) => { const a = at('aA'), b = at('aB'), t = mod(gust.add(a.w).add(LEAD), b.z), u = t.mul(SPEED).sub(BACK), h = vec3(sin(b.x), 0, cos(b.x)), dir = mix(h, vec3(0, 1, 0), b.y), on = step(u, BACK).mul(smoothstep(-BACK, -BACK + 5, u)).mul(smoothstep(BACK, BACK - 7, u)); const p = vec3(a.x, a.y, a.z).add(dir.mul(u.mul(mix(float(1), float(0.45), b.y)))); /* None goes by so near that it fills the eye. */ return { p, f: dir.add(vec3(0, sin(a.x.mul(3)).mul(0.2), 0.001)), roll: a.x.mul(3).add(u.mul(0.05)), size: b.w.mul(on).mul(smoothstep(3.5, 8, p.distance(cameraPosition))) }; };
  g.userData.ready = load().then(b => { g.add(flock(b.mid[2], S, ghost(0.9), place)); });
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
  const m = new MeshStandardNodeMaterial({ roughness: 1, side: DoubleSide }), weave = mx_noise_float(vec3(positionLocal.x.mul(5), l.mul(6), c.z)), fray = mx_noise_float(vec3(positionLocal.x.mul(7), l.mul(2.5), c.z.add(4))); m.colorNode = color(0x57535a).mul(weave.mul(0.5).add(0.9)).mul(float(1).sub(l.mul(0.45)));
  // Torn: it frays along both edges, and the more the further it hangs.
  m.opacityNode = step(positionLocal.x.abs().mul(2), fray.mul(1.1).add(1.05).sub(l.mul(0.75))); m.alphaTest = 0.5;
  m.positionNode = vec4(a.xyz.add(along.mul(l).mul(b.w)).add(side.mul(flap)).add(mix(vec3(sin(c.x.add(1.57)), 0, cos(c.x.add(1.57))), vec3(0, 1, 0), k).mul(x.mul(c.y).mul(2))), 1).xyz;
  const o = new Mesh(g, m); o.frustumCulled = false; return o;
}
/** Beyond the storm's edge the third circle begins: the first of the endless rain, over the last ledges. */
export function rain(r: R): Mesh {
  const A: number[] = [], B: number[] = []; for (let i = 0; i < 900; i++) { A.push(-84 - r() * 44, -58, -302 + (r() - 0.5) * 34, r() * 40); B.push(0, 0.1 + r() * 0.12, 0.35 + r() * 0.4, 0); }
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }); m.colorNode = color(0x6d7088).mul(smoothstep(1.5, 9, positionWorld.distance(cameraPosition)).mul(0.3));
  const drops = flock(new BoxGeometry(0.02, 0.02, 3), { aA: A, aB: B }, m, at => { const a = at('aA'), b = at('aB'), d = mod(a.w.add(idle.mul(19)), 40); return { p: vec3(a.x.add(d.mul(b.y)), a.y.add(40).sub(d), a.z), f: vec3(b.y, -1, 0), roll: float(0), size: b.z.mul(1.4) }; });
  // Forty metres down with up to 8.8 metres of drift, plus the longest half-streak.
  drops.frustumCulled = true;
  return Object.assign(drops, { boundingSphere: new Sphere(new Vector3(-101.6, -38, -302), Math.hypot(26.4, 20, 17) + 1.6) });
}
