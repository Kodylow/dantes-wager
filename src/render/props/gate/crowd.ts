import { BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, TetrahedronGeometry, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { PLAN } from '../../../levels/gate.ts';
import { GYRE } from '../../../levels/gate/gyre.ts';
import { BARE, filmed } from '../../assets/crowd.ts';
import { ready } from '../../assets/index.ts';
import { mx_noise_float } from '../../noise.ts';
import { swell } from './acheron.ts';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { Fn, abs, attribute, cos, float, fract, length, max, min, mix, normalLocal, positionGeometry, select, sin, smoothstep, step, texture, uniform, uv, varying, vec2, vec3 } = TSL as unknown as Record<string, N>;

/** The ring: lane 1 runs +X, a bend, lane 2 runs -X, a bend. */
const [A, B] = PLAN.lanes, X = PLAN.bend, ZA = (A.z0 + A.z1) / 2, ZB = (B.z0 + B.z1) / 2, RAD = (ZA - ZB) / 2, ZM = (ZA + ZB) / 2, ARC = Math.PI * RAD;
export const RING = 4 * X + 2 * ARC, SPEED = 8.2;
const TROUGH = 11.2;
/** Same path in JS, for the banner and anything else that must run with them. */
export function ring(s: number, off: number, out = new Vector3()): number {
  s = ((s % RING) + RING) % RING; let yaw: number;
  if (s < 2 * X) { out.set(-X + s, 0, ZA + off); yaw = -Math.PI / 2; }
  else if (s < 2 * X + ARC) { const a = (s - 2 * X) / RAD; out.set(X + Math.sin(a) * (RAD + off), 0, ZM + Math.cos(a) * (RAD + off)); yaw = -Math.PI / 2 - a; }
  else if (s < 4 * X + ARC) { out.set(X - (s - 2 * X - ARC), 0, ZB - off); yaw = Math.PI / 2; }
  else { const a = (s - 4 * X - ARC) / RAD; out.set(-X - Math.sin(a) * (RAD + off), 0, ZM - Math.cos(a) * (RAD + off)); yaw = Math.PI / 2 - a; }
  const l = out.z > ZM ? A : B; let y = PLAN.road;
  if (Math.abs(out.x) < X) { for (const [a, b] of l.gaps) if (out.x > a && out.x < b) { const u = (out.x - a) / (b - a); y += 5.6 * u * (1 - u); } for (const [a, b] of l.pits) if (out.x > a && out.x < b) { const u = (out.x - a) / (b - a); y -= TROUGH * Math.min(1, u * 4) * Math.min(1, (1 - u) * 4); } }
  out.y = y; return yaw;
}
const pathNode = (s0: N, off: N): { p: N; yaw: N } => {
  const s: N = s0.add(2 * RING).mod(RING), a1 = s.sub(2 * X).div(RAD), a2 = s.sub(4 * X + ARC).div(RAD), r = off.add(RAD);
  const p1 = vec3(s.sub(X), 0, off.add(ZA)), p2 = vec3(sin(a1).mul(r).add(X), 0, cos(a1).mul(r).add(ZM)), p3 = vec3(float(X).sub(s.sub(2 * X + ARC)), 0, float(ZB).sub(off)), p4 = vec3(sin(a2).mul(r).negate().sub(X), 0, float(ZM).sub(cos(a2).mul(r)));
  const i1 = s.lessThan(2 * X), i2 = s.lessThan(2 * X + ARC), i3 = s.lessThan(4 * X + ARC), H = Math.PI / 2;
  const p: N = select(i1, p1, select(i2, p2, select(i3, p3, p4))), yaw: N = select(i1, float(-H), select(i2, a1.negate().sub(H), select(i3, float(H), float(H).sub(a2))));
  let y: N = float(PLAN.road); const straight: N = step(abs(p.x), X);
  for (const [l, on] of [[A, step(ZM, p.z)], [B, step(p.z, ZM)]] as [typeof A | typeof B, N][]) {
    for (const [a, b] of l.gaps) { const u: N = p.x.sub(a).div(b - a).clamp(0, 1); y = y.add(u.mul(u.oneMinus()).mul(5.6).mul(on).mul(straight)); }
    for (const [a, b] of l.pits) { const u: N = p.x.sub(a).div(b - a).clamp(0, 1); y = y.sub(min(1, u.mul(4)).mul(min(1, u.oneMinus().mul(4))).mul(TROUGH).mul(on).mul(straight)); }
  }
  return { p: vec3(p.x, y, p.z), yaw };
};
/** A line of march: where a soul with place `s` and offset `off` stands, for the CPU to choose and the GPU to draw. */
interface Way { now: 'run' | 'lost' | 'out' | 'in'; len: number; js: (s: number, off: number, out: Vector3) => unknown; node: (s: N, off: N) => { p: N; yaw: N }; seed: (rand: () => number) => [number, number] }
/** The stragglers: a straight file out of one pit and into another, dividing round the stones. Their `s` runs on the same clock. */
const S = PLAN.stragglers, LINE = 190, LX = S.x1 + 34, ZS = (S.z0 + S.z1) / 2, WIDE = S.lee + 0.7;
function file(s: number, off: number, out: Vector3): number {
  const x = LX - ((s % LINE) + LINE) % LINE; let z = ZS + off; for (const [a, b] of S.stones) { const f = Math.max(0, 1 - Math.abs(x - a - 0.9) / 5), d = z - b; z += Math.max(0, WIDE - Math.abs(d)) * Math.min(1, f * 1.8) * (d < 0 ? -1 : 1); }
  out.set(x, S.y - 21 * Math.min(1, Math.max(0, x - S.x1, S.x0 - x) / 12), z); return Math.PI / 2;
}
const fileNode = (s0: N, off: N): { p: N; yaw: N } => {
  const x: N = float(LX).sub(s0.add(20 * LINE).mod(LINE)); let z: N = float(ZS).add(off);
  for (const [a, b] of S.stones) { const f: N = max(0, float(1).sub(abs(x.sub(a + 0.9)).div(5))), d: N = z.sub(b); z = z.add(max(0, float(WIDE).sub(abs(d))).mul(min(1, f.mul(1.8))).mul(select(d.lessThan(0), float(-1), float(1)))); }
  return { p: vec3(x, float(S.y).sub(min(1, max(max(x.sub(S.x1), float(S.x0).sub(x)), 0).div(12)).mul(21)), z), yaw: float(Math.PI / 2) };
};
/** The two wheels. `s` is an angle here; souls leap where the road is broken and part round the stone in the eddy. */
const wheel = (w: typeof GYRE.outer | typeof GYRE.inner, turn: 1 | -1): Way => {
  const rm = (w.r0 + w.r1) / 2, half = w.step * Math.PI / 360, st = GYRE.stone, inner = w === GYRE.inner, TAU = Math.PI * 2, sa = st.a * Math.PI / 180, spin = turn > 0 ? 'out' : 'in';
  const wrap = (d: number) => ((d % TAU) + TAU * 1.5) % TAU - Math.PI, wrapN = (d: N): N => d.add(TAU * 3.5).mod(TAU).sub(Math.PI);
  return {
    now: spin, len: TAU, js: (a, off, out) => { let y = GYRE.y as number, r = rm + off; for (const g of w.gaps) { const u = wrap(a - g * Math.PI / 180) / half; if (Math.abs(u) < 1) y += 1.4 * (1 - u * u); } if (inner) { const f = Math.max(0, 1 - Math.abs(wrap(a - sa)) * rm / 9), d = off; r += Math.max(0, 5.6 - Math.abs(d)) * Math.min(1, f * 1.8) * (d < 0 ? -1 : 1); } out.set(GYRE.x + Math.cos(a) * r, y, GYRE.z + Math.sin(a) * r); },
    node: (a, off) => {
      let y: N = float(GYRE.y), r: N = off.add(rm); for (const g of w.gaps) { const u: N = wrapN(a.sub(g * Math.PI / 180)).div(half); y = y.add(max(0, u.mul(u).oneMinus()).mul(1.4)); }
      if (inner) { const f: N = max(0, float(1).sub(abs(wrapN(a.sub(sa))).mul(rm / 9))); r = r.add(max(0, float(5.6).sub(abs(off))).mul(min(1, f.mul(1.8))).mul(select(off.lessThan(0), float(-1), float(1)))); }
      return { p: vec3(cos(a).mul(r).add(GYRE.x), y, sin(a).mul(r).add(GYRE.z)), yaw: turn > 0 ? float(Math.PI).sub(a) : a.negate() };
    },
    seed: rand => [rand() * TAU, (rand() - 0.5) * (w.r1 - w.r0 - 2.6)],
  };
};
const rotY = (v: N, a: N): N => { const c = cos(a), s = sin(a); return vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))); };
const rotX = (v: N, a: N): N => { const c = cos(a), s = sin(a); return vec3(v.x, v.y.mul(c).sub(v.z.mul(s)), v.y.mul(s).add(v.z.mul(c))); };

export const U = { /** Where the barge is drawn. */ hull: uniform(0), run: uniform(0), lost: uniform(0), out: uniform(0), in: uniform(0), time: uniform(0), hero: uniform(new Vector3(0, 999, 0)), eye: uniform(new Vector3(0, 999, 0)) };
/** The dead make way for a living body, and for the eye behind it. */
const part = (p: N): N => { const e: N = U.eye, h: N = U.hero, ab: N = h.xz.sub(e.xz), t: N = p.xz.sub(e.xz).dot(ab).div(max(ab.dot(ab), 0.01)).clamp(0, 1), d: N = p.xz.sub(e.xz.add(ab.mul(t))), l: N = max(length(d), 0.01), k: N = max(0, float(1.75).sub(l)).mul(step(abs(p.y.sub(h.y)), 3.5)); return p.add(vec3(d.x.div(l).mul(k), 0, d.y.div(l).mul(k))); };
const inst = (src: BufferGeometry, n: number, data: Float32Array, more: Record<string, Float32Array> = {}) => {
  const g = new InstancedBufferGeometry(); for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.getAttribute(k)); if (src.index) g.setIndex(src.index);
  g.setAttribute('seed', new InstancedBufferAttribute(data, 4)); for (const k in more) g.setAttribute(k, new InstancedBufferAttribute(more[k], 4)); g.instanceCount = n; return g;
};
/** Skin as it was sculpted and painted, no two men quite alike, with the blood that the wasps draw running down them (3.67). */
const flesh = (o: ReturnType<typeof filmed>, seed: N, up: N, plain = false): N => {
  const tone: N = mix(vec3(0.8, 0.89, 1), vec3(0.36, 0.36, 0.38), fract(seed.w.mul(13.3))), skin: N = (o.look.map ? texture(o.look.map, uv()).rgb : vec3(...BARE)).mul(tone).mul(smoothstep(-0.1, 0.9, up).mul(0.7).add(0.3)); if (plain) return skin;
const at: N = varying(positionGeometry), wound = (k: number): N => mx_noise_float(vec3(at.x.mul(k), at.y.mul(k * 0.7), at.z.mul(k * 0.4)).add(seed.w.mul(50))), hurt: N = smoothstep(0.05, 0.5, wound(3.2).add(wound(13).mul(0.55))).mul(smoothstep(0.35, 0.8, fract(seed.w.mul(7.7)))).mul(smoothstep(0.4, 1.4, up)); const dirt: N = smoothstep(-0.15, 0.5, wound(2.1).add(wound(9).mul(0.5)).add(0.1)); return mix(skin.mul(dirt.mul(-0.55).add(1)), vec3(0.085, 0.005, 0.003), hurt.mul(0.85));
};
/** Which clip is his, by a number from 0 to 1. */
const pick = (list: number[], r: N): N => list.slice(1).reduce((v: N, x, i) => select(r.greaterThan((i + 1) / list.length), float(x), v), float(list[0]) as N);
const BODY = ['shade-far', 'shade-mid', 'shade-dot'] as const;
/** The three thicknesses of one man, or nothing if they were not loaded. */
const men = (clips: string[]) => BODY.every(b => ready(b)) ? BODY.map((b, i) => filmed(b, clips, i === 2)) : [];
/** Legs of a sprint; the arms and heads of men who beat at wasps, plead, or only run. */
const RUN = ['umbra/sprint+shade/flee', 'hero/sprint', 'umbra/sprint+shade/shun', 'umbra/sprint+shade/weep', 'umbra/sprint', 'umbra/sprint+shade/plead'], WAIT = ['shade/idle', 'shade/weep', 'shade/stoop', 'shade/plead', 'shade/watch', 'shade/kneel', 'shade/reach', 'shade/pilgrim'], SINK = ['shade/plead', 'shade/reach', 'shade/weep', 'shade/reach', 'shade/watch'], H = PLAN.boat;

/** Thousands, in two draw calls: the whole run is a function of place in line and time, so the CPU only chooses who is worth drawing, and how finely. */
const far = (m: MeshStandardNodeMaterial) => { m.emissiveNode = vec3(0.52, 0.55, 0.55).mul(smoothstep(35, 170, length((TSL as unknown as Record<string, N>).positionView))).mul(0.55); };
const WAYS: Record<Way['now'], Way> = {
  run: { now: 'run', len: RING, js: ring, node: (s, off) => pathNode(s, off.clamp(-9.3, 9.3)), seed: rand => { const u = rand(); return [-(RING * 0.009 + u ** 1.25 * RING * 0.945), (rand() + rand() + rand() - 1.5) * 6.4]; } },
  lost: { now: 'lost', len: LINE, js: file, node: fileNode, seed: rand => [-rand() * LINE, (rand() - 0.5) * 11.4] },
  out: wheel(GYRE.outer, 1), in: wheel(GYRE.inner, -1),
};
export function runners(n: number, rand: () => number, on: Way['now'] = 'run'): { o: Mesh[]; tick: (eye: Vector3, dir: Vector3) => void } {
  const d = new Float32Array(n * 4), way = WAYS[on], fine = on === 'out' || on === 'in' ? 24 : 27, close = on === 'out' || on === 'in' ? 8 : 12, near = on === 'lost' ? 40 : on === 'run' ? 56 : 24, m = men(RUN), p = new Vector3();
  for (let i = 0; i < n; i++) d.set([...way.seed(rand), rand(), rand()], i * 4); if (!m.length) return { o: [], tick() {} };
  const [a, b, c] = m.map((x, i) => runner(x, i ? n : near, i, way)) as [Mesh, Mesh, Mesh];
  const ga = a.geometry as InstancedBufferGeometry, gb = b.geometry as InstancedBufferGeometry, gc = c.geometry as InstancedBufferGeometry, C4 = gc.getAttribute('seed') as InstancedBufferAttribute, A4 = ga.getAttribute('seed') as InstancedBufferAttribute, B4 = gb.getAttribute('seed') as InstancedBufferAttribute;
  let ring1 = close; return { o: [a, b, c], tick: (eye, dir) => {
    let i1 = 0, i2 = 0, i3 = 0; for (let i = 0; i < n; i++) {
      way.js(d[i * 4] + (U[on].value as number), d[i * 4 + 1], p); p.x -= eye.x; p.y -= eye.y; p.z -= eye.z; const l = p.length(); if (l > 420 || l > 14 && p.dot(dir) < l * 0.42 || l > 62 && i % 4 < 1 || l > 105 && i % 4 < 2 || l > 150 && i % 4 < 3 || on === 'run' && eye.x < -190 && i % 2) continue; // half lost in the murk already
      if (l < ring1 && i1 < near) { for (let k = 0; k < 4; k++) (A4.array as Float32Array)[i1 * 4 + k] = d[i * 4 + k]; i1++; } else if (l > fine) { for (let k = 0; k < 4; k++) (C4.array as Float32Array)[i3 * 4 + k] = d[i * 4 + k]; i3++; } else { for (let k = 0; k < 4; k++) (B4.array as Float32Array)[i2 * 4 + k] = d[i * 4 + k]; i2++; }
    }
    ring1 = i1 > near * 0.92 ? ring1 * 0.9 : Math.min(close, ring1 * 1.02 + 0.02); // the finest bodies go to the nearest, never to whoever comes first in the list
    ga.instanceCount = i1; gb.instanceCount = i2; gc.instanceCount = i3; c.visible = i3 > 0; a.visible = i1 > 0; b.visible = i2 > 0; C4.needsUpdate = A4.needsUpdate = B4.needsUpdate = true;
  } };
}
function runner(man: ReturnType<typeof filmed>, n: number, lod: number, way: Way): Mesh {
  const g = inst(man.geometry, n, new Float32Array(n * 4)), seed: N = attribute('seed', 'vec4'), kind: N = fract(seed.z.mul(5.7).add(seed.w));
  const s: N = seed.x.add(U[way.now]).add(sin(U.time.mul(seed.z.mul(0.5).add(0.3)).add(seed.w.mul(40))).mul(way.len > 9 ? 1.6 : 0.04)), { p, yaw } = way.node(s, seed.y);
  // The sprint covers 7.45 m in a second as it was recorded.
  const beat: N = U.time.mul(way.now === 'lost' ? 0.9 : 1.08).mul(seed.z.mul(0.14).add(0.94)).add(seed.w.mul(40)), { p: v0, n: n0 } = man.stand(pick(man.rows.map(r => r[0]), kind), pick(man.rows.map(r => r[1]), kind), beat.div(pick(man.seconds, kind)) as N) as { p: N; n: N };
  const lean: N = seed.z.mul(-0.12), y2: N = yaw.add(sin(U.time.add(seed.w.mul(30))).mul(0.14)), m = new MeshStandardNodeMaterial({ roughness: 0.75, ...man.look.map ? { side: 2, alphaTest: 0.5 } as const : {} });
  m.positionNode = Fn(() => { normalLocal.assign(rotY(rotX(n0, lean), y2)); return rotY(rotX(v0, lean).mul(seed.w.mul(0.16).add(0.92)), y2).add(part(p)); })();
  m.colorNode = flesh(man, seed, varying(v0.y) as N, lod === 2) as N; if (!lod) m.normalMap = man.look.normalMap; if (lod === 2) far(m);
  if (man.look.map) m.opacityNode = texture(man.look.map, uv()).a; const o = new Mesh(g, m); o.frustumCulled = false; o.castShadow = o.receiveShadow = false; return o;
}
/** Those who wait: huddled, swaying, some throwing themselves down "one by one". `spots`: x, y, z, yaw; jump < 0 stays.
 *  `afloat`: they stand in the river to the breast, and the last number is how fast each is carried along X, from one bound to the other; where the barge lies they go under. */
export function waiting(spots: [number, number, number, number, number][], rand: () => number, afloat?: { x0: number; x1: number }): { o: Mesh[]; tick: (eye: Vector3, dir: Vector3) => void } {
  const n = spots.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4); spots.forEach((s, i) => { a.set([s[3], s[4], rand(), rand()], i * 4); b.set([s[0], s[1], s[2], rand()], i * 4); });
  const m = men(afloat ? SINK : WAIT), gone = (i: number) => afloat ? afloat.x0 + (b[i * 4]! - afloat.x0 + (U.time.value as number) * a[i * 4 + 1]!) % (afloat.x1 - afloat.x0) : b[i * 4]!; if (!m.length) return { o: [], tick() {} }; const most = [Math.min(n, 44), Math.min(n, 230), n], lod = m.map((x, i) => waiter(x, most[i], i, afloat)), at = lod.map(m => ['seed', 'spot'].map(k => m.geometry.getAttribute(k) as InstancedBufferAttribute)), p = new Vector3(), away = new Float32Array(n), order = spots.map((_, i) => i);
  return { o: lod, tick: (eye, dir) => {
    for (let i = 0; i < n; i++) { p.set(gone(i), b[i * 4 + 1], b[i * 4 + 2]).sub(eye); const l = p.length(); away[i] = l > 260 || l > 110 && i % 3 > 0 || l > 60 && i % 3 > 1 || l > 6 && p.dot(dir) < l * 0.42 ? 1e9 : l; } order.sort((i, j) => away[i] - away[j]);
    const c = [0, 0, 0]; for (const i of order) { const l = away[i]; if (l > 1e8) break; const k = l < 14 && c[0] < most[0] ? 0 : l < 44 && c[1] < most[1] ? 1 : 2, j = c[k]++ * 4; for (let q = 0; q < 4; q++) { (at[k][0].array as Float32Array)[j + q] = a[i * 4 + q]; (at[k][1].array as Float32Array)[j + q] = b[i * 4 + q]; } }
    lod.forEach((m, k) => { (m.geometry as InstancedBufferGeometry).instanceCount = c[k]; m.visible = c[k] > 0; for (const t of at[k]) t.needsUpdate = true; });
  } };
}
function waiter(man: ReturnType<typeof filmed>, n: number, lod: number, afloat?: { x0: number; x1: number }): Mesh {
  const g = inst(man.geometry, n, new Float32Array(n * 4), { spot: new Float32Array(n * 4) }), seed: N = attribute('seed', 'vec4'), spot: N = attribute('spot', 'vec4'), jump: N = afloat ? float(0) : step(0, seed.y);
  const cyc: N = fract(U.time.mul(0.075).add(seed.y)), t: N = max(0, cyc.sub(0.72)).mul(13.3).mul(jump), fly: N = min(1, t.mul(4)), { p: v0, n: n0 } = man.stand(pick(man.rows.map(r => r[0]), seed.z), pick(man.rows.map(r => r[1]), seed.z), U.time.mul(seed.w.mul(0.3).add(0.85)).div(pick(man.seconds, seed.z)).add(seed.w.mul(40)) as N) as { p: N; n: N };
  const hip = vec3(0, 0.9, 0), v: N = rotX(v0.sub(hip), fly.mul(-0.7)).add(hip).mul(seed.w.mul(0.18).add(0.9));
  let p: N = vec3(spot.x, spot.y.add(t.mul(3.2)).sub(t.mul(t).mul(5.2)), spot.z.sub(t.mul(4.6))); const m = new MeshStandardNodeMaterial({ roughness: 0.75, ...man.look.map ? { side: 2, alphaTest: 0.5 } as const : {} });
  if (afloat) { const x: N = spot.x.sub(afloat.x0).add(U.time.mul(seed.y)).mod(afloat.x1 - afloat.x0).add(afloat.x0), dx: N = abs(x.sub(H.x)).sub(H.half + 1), dz: N = abs(spot.z.sub(U.hull).sub((H.z0 + H.z1) / 2 - 6)).sub((H.z1 - H.z0) / 2 + 12); p = vec3(x, spot.y.add(swell(vec2(x, spot.z), U.time)).add(sin(U.time.mul(0.5).add(seed.w.mul(50))).mul(0.2)).sub(smoothstep(4, 0, max(dx, dz)).mul(3)).sub(smoothstep(12, 0, min(x.sub(afloat.x0), float(afloat.x1).sub(x))).mul(step(0.01, seed.y)).mul(3)), spot.z); }
  m.positionNode = Fn(() => { normalLocal.assign(rotY(rotX(n0, fly.mul(-0.7)), seed.x)); return rotY(v, seed.x).add(part(p)); })(); m.colorNode = flesh(man, seed, varying(v0.y) as N, lod === 2) as N; if (!lod) m.normalMap = man.look.normalMap; if (man.look.map) m.opacityNode = texture(man.look.map, uv()).a;
  const o = new Mesh(g, m); o.frustumCulled = false; return o;
}
/** Gadflies and hornets: specks that hang about the running heads. */
export function hornets(n: number, rand: () => number): Mesh {
  const d = new Float32Array(n * 4); for (let i = 0; i < n; i++) d.set([-rand() * RING, (rand() - 0.5) * 19, rand(), rand()], i * 4);
  const g = inst(new TetrahedronGeometry(0.02), n, d), seed: N = attribute('seed', 'vec4'), { p } = pathNode(seed.x.add(U.run.mul(0.93)), seed.y), t: N = U.time.mul(seed.z.mul(3).add(3)).add(seed.w.mul(90));
  const m = new MeshStandardNodeMaterial({ color: 0x0c0a06, roughness: 0.3 }); m.emissiveNode = vec3(0.5, 0.26, 0.05).mul(step(0.6, seed.w)).mul(0.5) as N;
  m.positionNode = (positionGeometry as N).mul(vec3(1, 1, 2.2)).add(p).add(vec3(sin(t).mul(0.9).add(sin(t.mul(2.7)).mul(0.3)), sin(t.mul(1.7)).mul(0.5).add(seed.z.mul(1.6)).add(1.2), cos(t.mul(1.3)).mul(0.9))) as N;
  const o = new Mesh(g, m); o.frustumCulled = false; return o;
}
