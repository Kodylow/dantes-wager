import { BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, TetrahedronGeometry, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { PLAN } from '../../../levels/gate.ts';
import { GYRE } from '../../../levels/gate/gyre.ts';
import { wretch } from './bodies.ts';
import { mx_noise_float } from '../../noise.ts';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { abs, attribute, cos, float, fract, length, max, min, mix, normalize, positionGeometry, normalGeometry, select, sin, smoothstep, step, transformNormalToView, uniform, varying, vec3 } = TSL as unknown as Record<string, N>;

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

export const U = { run: uniform(0), lost: uniform(0), out: uniform(0), in: uniform(0), time: uniform(0), hero: uniform(new Vector3(0, 999, 0)), eye: uniform(new Vector3(0, 999, 0)) };
/** The dead make way for a living body, and for the eye behind it. */
const part = (p: N): N => { const e: N = U.eye, h: N = U.hero, ab: N = h.xz.sub(e.xz), t: N = p.xz.sub(e.xz).dot(ab).div(max(ab.dot(ab), 0.01)).clamp(0, 1), d: N = p.xz.sub(e.xz.add(ab.mul(t))), l: N = max(length(d), 0.01), k: N = max(0, float(1.75).sub(l)).mul(step(abs(p.y.sub(h.y)), 3.5)); return p.add(vec3(d.x.div(l).mul(k), 0, d.y.div(l).mul(k))); };
/** Ribs, sinew and grime break the light up, so skin does not read as clay. */
const worn = (n: N, seed: N): N => { const p: N = positionGeometry, ribs: N = sin(p.y.mul(74)).mul(smoothstep(1.02, 1.12, p.y)).mul(smoothstep(1.4, 1.3, p.y)).mul(0.5), a: N = mx_noise_float(p.mul(vec3(26, 11, 26)).add(seed.w.mul(20))), b: N = mx_noise_float(p.mul(vec3(17, 9, 17)).add(7)); return n.add(vec3(a.mul(0.5), ribs.add(b.mul(0.3)), b.mul(0.45))); };
const inst = (src: BufferGeometry, n: number, data: Float32Array, more: Record<string, Float32Array> = {}) => {
  const g = new InstancedBufferGeometry(); for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.getAttribute(k)); if (src.index) g.setIndex(src.index);
  g.setAttribute('seed', new InstancedBufferAttribute(data, 4)); for (const k in more) g.setAttribute(k, new InstancedBufferAttribute(more[k], 4)); g.instanceCount = n; return g;
};
const flesh = (seed: N): N => { const p = positionGeometry as N, blood: N = smoothstep(0.25, 0.75, sin(p.y.mul(13).add(seed.w.mul(60)).add(p.x.mul(19))).mul(0.5).add(0.5)).mul(smoothstep(0.7, 1.6, p.y)).mul(step(0.35, fract(seed.w.mul(7.7)))); const grime: N = mx_noise_float(vec3(p.x.mul(7), p.y.mul(5), p.z.mul(7)).add(seed.w.mul(50))).mul(0.5).add(0.5), sc: N = mix(vec3(0.17, 0.165, 0.155), vec3(0.075, 0.066, 0.058), fract(seed.w.mul(13.3))); return mix(sc.mul(grime.mul(0.9).add(0.35)), vec3(0.075, 0.006, 0.004), blood.mul(grime.add(0.25)).clamp(0, 1).mul(0.85)).mul(attribute('ao', 'float') as N).mul(smoothstep(-0.1, 0.9, p.y).mul(0.8).add(0.2)); };

/** Thousands, in two draw calls: the whole run is a function of place in line and time, so the CPU only chooses who is worth drawing, and how finely. */
const far = (m: MeshStandardNodeMaterial) => { m.emissiveNode = vec3(0.52, 0.55, 0.55).mul(smoothstep(35, 170, length((TSL as unknown as Record<string, N>).positionView))).mul(0.55); };
const WAYS: Record<Way['now'], Way> = {
  run: { now: 'run', len: RING, js: ring, node: (s, off) => pathNode(s, off.clamp(-9.3, 9.3)), seed: rand => { const u = rand(); return [-(RING * 0.009 + u ** 1.25 * RING * 0.945), (rand() + rand() + rand() - 1.5) * 6.4]; } },
  lost: { now: 'lost', len: LINE, js: file, node: fileNode, seed: rand => [-rand() * LINE, (rand() - 0.5) * 11.4] },
  out: wheel(GYRE.outer, 1), in: wheel(GYRE.inner, -1),
};
export function runners(n: number, rand: () => number, on: Way['now'] = 'run'): { o: Mesh[]; tick: (eye: Vector3, dir: Vector3) => void } {
  const d = new Float32Array(n * 4), way = WAYS[on], fine = on === 'out' || on === 'in' ? 34 : 48, close = on === 'out' || on === 'in' ? 14 : 24, near = on === 'lost' ? 150 : on === 'run' ? 200 : 66, a = runner(wretch(), near, false, way), b = runner(wretch(true), n, true, way), c = runner(wretch(true, true), n, true, way), p = new Vector3();
  for (let i = 0; i < n; i++) d.set([...way.seed(rand), rand(), rand()], i * 4);
  const ga = a.geometry as InstancedBufferGeometry, gb = b.geometry as InstancedBufferGeometry, gc = c.geometry as InstancedBufferGeometry, C4 = gc.getAttribute('seed') as InstancedBufferAttribute, A4 = ga.getAttribute('seed') as InstancedBufferAttribute, B4 = gb.getAttribute('seed') as InstancedBufferAttribute;
  let ring1 = close; return { o: [a, b, c], tick: (eye, dir) => {
    let i1 = 0, i2 = 0, i3 = 0; for (let i = 0; i < n; i++) {
      way.js(d[i * 4] + (U[on].value as number), d[i * 4 + 1], p); p.x -= eye.x; p.y -= eye.y; p.z -= eye.z; const l = p.length(); if (l > 420 || l > 14 && p.dot(dir) < l * 0.42 || l > 110 && i % 3 === 0 || l > 150 && i % 3 === 1 || on === 'run' && eye.x < -190 && i % 2) continue; // half lost in the murk already
      if (l < ring1 && i1 < near) { for (let k = 0; k < 4; k++) (A4.array as Float32Array)[i1 * 4 + k] = d[i * 4 + k]; i1++; } else if (l > fine) { for (let k = 0; k < 4; k++) (C4.array as Float32Array)[i3 * 4 + k] = d[i * 4 + k]; i3++; } else { for (let k = 0; k < 4; k++) (B4.array as Float32Array)[i2 * 4 + k] = d[i * 4 + k]; i2++; }
    }
    ring1 = i1 > near * 0.92 ? ring1 * 0.9 : Math.min(close, ring1 * 1.02 + 0.02); // the finest bodies go to the nearest, never to whoever comes first in the list
    ga.instanceCount = i1; gb.instanceCount = i2; gc.instanceCount = i3; c.visible = i3 > 0; a.visible = i1 > 0; b.visible = i2 > 0; C4.needsUpdate = A4.needsUpdate = B4.needsUpdate = true;
  } };
}
function runner(body: BufferGeometry, n: number, pale = false, way: Way = WAYS.run): Mesh {
  const g = inst(body, n, new Float32Array(n * 4)), seed: N = attribute('seed', 'vec4'), limb: N = attribute('limb', 'float');
  const s: N = seed.x.add(U[way.now]).add(sin(U.time.mul(seed.z.mul(0.5).add(0.3)).add(seed.w.mul(40))).mul(way.len > 9 ? 1.6 : 0.04)), { p, yaw } = way.node(s, seed.y);
  const ph: N = U.time.mul(seed.z.mul(2.2).add(9.2)).add(seed.w.mul(40)), sw: N = sin(ph);
  const isL = limb.greaterThan(0.5).and(limb.lessThan(2.5)), isA = limb.greaterThan(2.5), side: N = select(limb.equal(1).or(limb.equal(4)), float(1), float(-1));
  const pivot: N = select(isL, float(0.9), select(isA, float(1.38), float(0))), ang: N = select(isL, sw.mul(side).mul(0.95), select(isA, sw.mul(side).mul(0.8).add(seed.z.greaterThan(0.72).select(float(1.9), float(0.45))), float(0)));
  const turn = (v: N): N => rotX(v, ang), lean: N = seed.z.mul(-0.2).sub(0.24), sc: N = seed.w.mul(0.16).add(0.92);
  // Shin folds behind on the back-swing.
  const g0: N = positionGeometry, fold: N = select(isL, max(0, float(0.46).sub(g0.y)).mul(max(0, cos(ph).mul(side)).mul(1.1)), float(0)), v0 = vec3(g0.x, g0.y.sub(pivot).add(fold.mul(0.5)), g0.z.add(fold));
  let v: N = turn(v0); v = v.add(vec3(0, pivot, 0)); v = rotX(v, lean).mul(sc); v = v.add(vec3(0, abs(cos(ph)).mul(0.09), 0));
  const y2: N = yaw.add(sin(U.time.add(seed.w.mul(30))).mul(0.14)), m = new MeshStandardNodeMaterial({ roughness: 0.75 });
  m.positionNode = rotY(v, y2).add(part(p)); m.normalNode = normalize(varying(transformNormalToView(rotY(rotX(turn(pale ? normalGeometry : worn(normalGeometry, seed)), lean), y2)) as N)) as N; m.colorNode = flesh(seed) as N; if (pale) far(m);
  const o = new Mesh(g, m); o.frustumCulled = false; return o;
}
/** Those who wait: huddled, swaying, some throwing themselves down "one by one". `spots`: x, y, z, yaw; jump < 0 stays. */
export function waiting(spots: [number, number, number, number, number][], rand: () => number): { o: Mesh[]; tick: (eye: Vector3, dir: Vector3) => void } {
  const n = spots.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4); spots.forEach((s, i) => { a.set([s[3], s[4], rand(), rand()], i * 4); b.set([s[0], s[1], s[2], rand()], i * 4); });
  const lod = [waiter(wretch(), Math.min(n, 320)), waiter(wretch(true), n)], at = lod.map(m => ['seed', 'spot'].map(k => m.geometry.getAttribute(k) as InstancedBufferAttribute)), p = new Vector3();
  return { o: lod, tick: (eye, dir) => {
    const c = [0, 0]; for (let i = 0; i < n; i++) { p.set(b[i * 4], b[i * 4 + 1], b[i * 4 + 2]).sub(eye); const l = p.length(); if (l > 260 || l > 14 && p.dot(dir) < l * 0.42) continue; const k = l < 32 && c[0] < Math.min(n, 320) ? 0 : 1, j = c[k]++ * 4; for (let q = 0; q < 4; q++) { (at[k][0].array as Float32Array)[j + q] = a[i * 4 + q]; (at[k][1].array as Float32Array)[j + q] = b[i * 4 + q]; } }
    lod.forEach((m, k) => { (m.geometry as InstancedBufferGeometry).instanceCount = c[k]; m.visible = c[k] > 0; for (const t of at[k]) t.needsUpdate = true; });
  } };
}
function waiter(body: BufferGeometry, n: number): Mesh {
  const g = inst(body, n, new Float32Array(n * 4), { spot: new Float32Array(n * 4) }), seed: N = attribute('seed', 'vec4'), spot: N = attribute('spot', 'vec4'), limb: N = attribute('limb', 'float'), jump: N = step(0, seed.y);
  const cyc: N = fract(U.time.mul(0.075).add(seed.y)), t: N = max(0, cyc.sub(0.72)).mul(13.3).mul(jump), fly: N = min(1, t.mul(4));
  const isL = limb.greaterThan(0.5).and(limb.lessThan(2.5)), isA = limb.greaterThan(2.5), sway: N = sin(U.time.mul(seed.z.mul(0.8).add(0.5)).add(seed.w.mul(40)));
  const pivot: N = select(isL, float(0.9), select(isA, float(1.38), float(0))), ang: N = select(isL, sway.mul(0.05).add(fly.mul(0.5)), select(isA, seed.z.mul(2.2).add(sway.mul(0.12)).add(fly.mul(1.2)), float(0)));
  const stoop: N = seed.w.mul(-0.38).add(sway.mul(0.05)).sub(fly.mul(0.6)), turn = (v: N): N => rotX(v, ang), g0: N = positionGeometry, low: N = smoothstep(0.7, 1, g0.y);
  let v: N = turn(vec3(g0.x, g0.y.sub(pivot), g0.z)).add(vec3(0, pivot, 0)); v = v.sub(vec3(0, 0.9, 0)); v = mix(v, rotX(v, stoop), low).add(vec3(0, 0.9, 0)); v = v.mul(seed.w.mul(0.18).add(0.9));
  const p = vec3(spot.x, spot.y.add(t.mul(3.2)).sub(t.mul(t).mul(5.2)), spot.z.sub(t.mul(4.6))), m = new MeshStandardNodeMaterial({ roughness: 0.75 });
  m.positionNode = rotY(v, seed.x).add(part(p)); m.normalNode = normalize(varying(transformNormalToView(rotY(turn(worn(normalGeometry, seed)), seed.x)) as N)) as N; m.colorNode = flesh(seed) as N;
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
