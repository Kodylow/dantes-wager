/**
 * The seven walls, the courts between them and the road that leads there, from scans. Each wall is one dressed stretch (tools/places/limbo_walls.py) set down
 * twenty-four times round: every stone cut for those that are near, a plain double for the rest.
 */
import { BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, Vector3, type Object3D, type Texture } from 'three/webgpu';
import { tsl, type N } from '../../post/nodes.ts';
import { mx_fractal_noise_float, mx_noise_float } from '../../noise.ts';
import { ramp } from '../../elements/gpu.ts';
import { DOWN, H, pol, PORTALS, R, ROSTRA, SIDES, STAIR, THICK } from '../../../levels/limbo/castle.ts';
import { pair, place, model } from './place.ts';
import { lamplight } from './gates.ts';
import { open as above } from './view.ts';
import { floats } from './shades.ts';
import type { Tick } from '../types.ts';
const { attribute, cameraPosition, cameraViewMatrix, clamp, dot, float, hash, luminance, max, min, mix, normalGeometry, normalMap, normalView, normalWorldGeometry, positionGeometry, positionView, positionWorld, select, sign, smoothstep, sqrt, step, texture, vec2, vec3, vec4 } = tsl;
const COURT = 'assets/places/arena/', rad = (d: number) => d * Math.PI / 180;
/** Nearer than this a stretch is drawn stone by stone. Counted from the nearest point of it. */
const NEAR = 34;

/** Where the grey light from the pit's mouth falls from: `mood.keyDir` in the level. A face turned from it must not show it in its joints. */
const KEY = vec3(0.327, 0.794, 0.513);

interface Look { map: string; dir?: string; scale: number; tint: [number, number, number]; bump: number; rough?: number }
const LOOKS: Record<string, Look> = {
  ashlar: { map: 'stone', dir: COURT, scale: 1.7, tint: [1.08, 1.0, 0.9], bump: 1.2 }, stone: { map: 'stone', dir: COURT, scale: 1.7, tint: [1.12, 1.05, 0.96], bump: 1.1 },
  paving: { map: 'floor', dir: COURT, scale: 3, tint: [0.72, 0.7, 0.68], bump: 1.3 }, line: { map: 'stone', dir: COURT, scale: 1, tint: [0.1, 0.1, 0.11], bump: 0.6 },
};
const relief = (n: Texture, p: N, k: N) => { const s = texture(n, p).xy.mul(2).sub(1).mul(k); return vec3(s, sqrt(float(1).sub(dot(s, s).min(0.95)))).normalize().mul(0.5).add(0.5); };
/** Slopes of a scan turned to the eye, by how its place `p` runs over the face: these pieces carry no measure of their own. */
const lean = (p: N, n: N): N => { const V = positionView, G = normalView, a = V.dFdx(), b = V.dFdy(), s = p.dFdx(), t = p.dFdy(), x = b.cross(G), y = G.cross(a), T = x.mul(s.x).add(y.mul(t.x)), B = x.mul(s.y).add(y.mul(t.y)), k = max(max(dot(T, T), dot(B, B)), 1e-12).inverseSqrt(); return T.mul(n.x.mul(k)).add(B.mul(n.y.mul(k))).add(G.mul(n.z)).normalize(); };
/** Which way the cut and weathered face looks, in the world. */
const facing = (): N => cameraViewMatrix.transpose().mul(vec4(normalView, 0)).xyz.normalize();
/** Air that lies in each court and shows the wall behind it: thick at the foot, thin at the crest. It is what parts one ring from the next when the castle is seen from outside. */
const haze = (w: N, up: N): N => { const far = smoothstep(18, 150, w.sub(cameraPosition).length()); return mix(vec3(0.006, 0.009, 0.016), vec3(0.03, 0.043, 0.07), ramp(15, 1, up)).mul(far).mul(mx_noise_float(vec3(w.x.mul(0.05), w.y.mul(0.12), w.z.mul(0.05))).mul(0.5).add(0.9)); };
/** Scanned stone, what open air each corner of it sees, rain that has run down it for ever, and damp climbing from the foot. */
export async function dress(name: string): Promise<MeshStandardNodeMaterial> {
  const L = LOOKS[name] ?? LOOKS.stone, [c, n] = await pair(L.dir ?? place, L.map), m = new MeshStandardNodeMaterial(); m.name = `limbo:wall:${name}`; const w = positionWorld, up = normalWorldGeometry.y, marks = attribute('color', 'vec4'), open = name === 'ashlar' ? marks.x.mul(0.45).add(0.55) : marks.x.mul(0.9).add(0.1), tone = marks.y;
  // The scan is laid on by where a face looks, begun afresh on every stone.
  const at = positionGeometry, na = normalGeometry.abs(), flat = select(na.y.greaterThan(max(na.x, na.z)), at.xz, select(na.x.greaterThan(na.z), at.zy, at.xy)).toVar(), p = flat.add(vec2(tone.mul(37.7), tone.mul(91.3))).div(L.scale).toVar(), dx = p.dFdx().toVar(), dy = p.dFdy().toVar();
  let q: N = p, own: N = tone, joint: N = float(0), slope: N = vec2(0);
  if (name === 'ashlar') {
    // The face of the wall: courses of squared stone, no two courses broken at the same places, every stone with its own piece of the scan.
    const wob = mx_noise_float(vec3(flat.mul(1.9), 3)).mul(0.035), rise = flat.y.add(wob).div(1.5), t = rise.fract(), tall = float(step(t, 0.6)), v = rise.floor().mul(2).add(mix(t.sub(0.6).div(0.4).add(1), t.div(0.6), tall)), row = v.floor(), deep = mix(float(0.6), float(0.9), tall), shift = hash(row.add(311)), long = shift.mul(0.9).add(1.35), u = flat.x.add(wob.mul(0.8)).div(long).add(shift.mul(7)), k = vec2(u.floor(), row), f = vec2(u.fract(), v.fract()).sub(0.5);
    own = hash(k.x.mul(57.31).add(k.y.mul(113.7)).add(1700)); q = p.add(vec2(own.mul(17.3), own.mul(43.1)));
    const edge = float(0.5).sub(f.abs()).mul(vec2(long, deep)).toVar(), chip = mx_noise_float(vec3(flat.mul(6.5), 9)).mul(0.012).add(0.02), near = min(edge.x, edge.y); joint = ramp(chip.add(0.014), chip.mul(0.35), near);
    slope = sign(f).mul(vec2(ramp(0.075, 0.012, edge.x), ramp(0.075, 0.012, edge.y))).mul(0.85); own = own.mul(1.25).sub(0.1);
  }
  /* Few stones are cracked: on most the scan is read soft, for its stain and its swell alone. */ const sound = name === 'ashlar' ? mix(float(9), float(1), step(0.7, hash(own.mul(4001).floor()))).toVar() : float(1), read = (t: Texture, w = q): N => texture(t, w).grad(dx.mul(sound), dy.mul(sound)), scan = read(c).rgb, nr = read(n);
  let base = scan.mul(vec3(...L.tint)), rough = nr.z;
  const slow = mx_fractal_noise_float(w.mul(vec3(0.13, 0.17, 0.13)), 3), streak = mx_noise_float(vec3(w.x.mul(1.4), w.y.mul(0.09), w.z.mul(1.4))), wet = smoothstep(0, 0.55, streak.add(slow.mul(0.6))).mul(ramp(0.5, 0, up.abs()));
  base = base.mul(slow.mul(0.7).add(1)).mul(own.mul(0.5).add(0.76)).mul(mix(1, 0.6, wet)); rough = mix(rough, rough.mul(0.7), wet);
  // What little grows in this light grows on ledges.
  base = mix(base, vec3(0.062, 0.062, 0.042).mul(luminance(scan).mul(2).add(0.3)), smoothstep(0.1, 0.5, slow.add(smoothstep(0.5, 1, up).mul(0.35))).mul(name === 'paving' ? 0.35 : 0.45));
  base = base.mul(joint.mul(0.82).oneMinus());
  const s = nr.xy.mul(2).sub(1).mul(L.bump).add(slope).mul(ramp(-0.05, 0.3, dot(normalWorldGeometry, KEY)).mul(0.75).add(0.25)), tilt = vec3(s, sqrt(float(1).sub(dot(s, s).min(0.9))));
  m.colorNode = base.mul(open.mul(0.5).add(0.5)); m.aoNode = open; m.emissiveNode = base.mul(vec3(0.05, 0.075, 0.13)).mul(open.mul(open)).mul(0.75).add(base.mul(open).mul(lamplight(w, facing()).fall)).add(haze(w, positionGeometry.y)); m.normalNode = lean(p, tilt); m.roughnessNode = clamp(rough, 0.5, 1); m.metalnessNode = float(0); return m;
}

/** Bearing at which each wall is crossed: no crenels stand there. */
const GATES = [0, 0, 0, 135, 0, 0, 0, 0]; for (const [n, a, r, t] of PORTALS) if (n !== 3) GATES[n] = a + Math.atan2(t, r) * 180 / Math.PI; else GATES[3] = ROSTRA.a + Math.atan2(t, r) * 180 / Math.PI;
const apart = (a: number, b: number) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
const bare = (i: number, a: number) => apart(a, GATES[i]) < (i === 1 ? 20 : 13) || i < 6 && apart(a, DOWN) < 8.5;

interface Set { at: Vector3; half: number; m: Matrix4; inverse: Matrix4; close?: boolean }
export function walls() {
  const g = new Group(), sorts: { near: InstancedMesh[]; far: InstancedMesh[]; sets: Set[] }[] = []; g.name = 'limbo:walls';
  const build = async () => {
    const scene = await model('walls'), mats = new Map<string, Promise<MeshStandardNodeMaterial>>(), take = (name: string) => { let q = mats.get(name); if (!q) mats.set(name, q = dress(name)); return q; };
    const pieces = new Map<string, Mesh[]>(); scene.traverse((o: Object3D) => { const m = o as Mesh; if (!m.isMesh) return; let top: Object3D = m; while (top.parent && top.parent !== scene) top = top.parent; const l = pieces.get(top.name) ?? []; l.push(m); pieces.set(top.name, l); });
    for (const i of [1, 11, 2, 3, 4, 5, 6, 7]) for (const kind of ['w', 'c']) {
      const ring = i === 11 ? 1 : i, sets: Set[] = [], half = i === 11 ? 33 : R[ring] * Math.tan(Math.PI / SIDES); if (!pieces.has(`${kind}${i}-near`)) continue;
      for (let j = 0; j < SIDES; j++) { const a = j * 360 / SIDES; if (i === 11 ? j > 0 : ring === 1 && !j) continue; if (kind === 'c' && bare(ring, a)) continue; const p = pol(a, R[ring] - THICK / 2 - (i === 11 ? 0.05 : 0), 0, H[ring - 1]), m = new Matrix4().makeRotationY(rad(a)).setPosition(p.x, p.y, p.z); sets.push({ at: new Vector3(p.x, H[ring], p.z), half, m, inverse: m.clone().invert() }); }
      if (!sets.length) continue; const make = async (w: string) => Promise.all((pieces.get(`${kind}${i}-${w}`) ?? []).map(async m => {
        const geo = floats(m.geometry as BufferGeometry, ['position', 'normal', 'color']).applyMatrix4(m.matrixWorld), q = new InstancedMesh(geo, await take((m.material as MeshStandardNodeMaterial).name), sets.length); q.castShadow = q.receiveShadow = true; q.name = `limbo:${kind}${i}-${w}`; sets.forEach((s, k) => q.setMatrixAt(k, s.m)); g.add(q); return q; }));
      const [near, far] = await Promise.all([make('near'), make('far')]); sorts.push({ near, far, sets });
    }
    g.add(...await floors());
  };
  const was = new Vector3(1e6, 0, 0), local = new Vector3(), part = (at: { x: number; y: number; z: number }) => {
    if (was.distanceToSquared(at as Vector3) < 4) return; was.set(at.x, at.y, at.z);
    for (const { near, far, sets } of sorts) {
      // Most stretches stay in the same tier even when Dante crosses a whole court.
      let changed = false;
      for (const s of sets) {
        local.set(at.x, at.y, at.z).applyMatrix4(s.inverse);
        const close = Math.hypot(Math.max(0, Math.abs(local.x) - s.half), local.z, Math.max(0, Math.abs(at.y - s.at.y) - 9)) < NEAR;
        if (s.close !== close) { s.close = close; changed = true; }
      }
      if (!changed) continue;
      for (const [batch, close] of [[near, true], [far, false]] as const) {
        let n = 0;
        for (const s of sets) if (s.close === close) {
          for (const q of batch) q.setMatrixAt(n, s.m);
          n++;
        }
        for (const q of batch) {
          q.count = n; q.visible = n > 0;
          // Refit after compaction. Each camera (including the light) tests its own frustum.
          if (n) { q.instanceMatrix.needsUpdate = true; q.computeBoundingSphere(); }
        }
      }
    }
  };
  const tick: Tick = (_t, _dt, sim) => part(sim.player.p); g.userData.tick = tick; g.userData.ready = build(); return g;
}

/** The courts: old paving that has sunk, with earth come up between and over it. And the road through the forest, of the same stones. */
async function floors(): Promise<Mesh[]> {
  const [c, n] = await pair(COURT, 'floor'), [tc, tn] = await pair('assets/skins/', 'earth'), m = new MeshStandardNodeMaterial(), w = positionWorld, xz = w.xz, open = attribute('open', 'float'), way = attribute('way', 'float'); m.name = 'limbo:courts';
  const p = xz.div(3.2), slow = mx_fractal_noise_float(vec3(xz.mul(0.09), 1), 3), fine = mx_noise_float(vec3(xz.mul(0.9), 4)), stone = texture(c, p).rgb, lum = luminance(stone), q = xz.div(2.3), turned = vec2(xz.x.mul(0.31).sub(xz.y.mul(0.23)), xz.x.mul(0.23).add(xz.y.mul(0.31))), soil = mix(texture(tc, q).rgb, texture(tc, turned).rgb, smoothstep(-0.25, 0.3, fine.add(slow.mul(0.5))));
  // Where feet have gone the stones are bare; elsewhere the earth has them, joints first.
  const laid = smoothstep(-0.12, 0.16, slow.mul(0.9).add(fine.mul(0.16)).add(way.mul(0.55)).add(lum.sub(0.25).mul(0.5)).add(0.02));
  const away = smoothstep(9, 38, positionView.length()), dust = mix(luminance(soil).mul(4), float(0.95), away.mul(0.85)).mul(fine.mul(0.25).add(slow.mul(0.6)).add(1)), earth = vec3(0.072, 0.06, 0.05).mul(dust), moss = mix(earth, vec3(0.054, 0.055, 0.038).mul(dust), smoothstep(0, 0.4, slow.add(0.1)));
  // Rain that has nowhere to go stands in the sunk places of the courts, and has the lamps in it.
  const lies = ramp(0.27, 0.36, mx_noise_float(vec3(xz.mul(0.21), 11)).add(fine.mul(0.1)).sub(lum.sub(0.25).mul(0.8))).mul(above.oneMinus()).mul(step(7, w.y)).mul(step(w.y, 11.9).add(step(12.1, w.y)));
  const wet = ramp(173.4, 170.8, w.xz.length().add(fine.mul(1.1))).mul(step(w.y, 1));
  m.colorNode = mix(moss, stone.mul(vec3(0.66, 0.64, 0.62)).mul(slow.mul(0.5).add(0.95)), laid).mul(open.mul(0.6).add(0.4)).mul(max(wet.mul(0.55), lies.mul(0.8)).oneMinus()); m.aoNode = open; m.metalnessNode = float(0);
  m.normalNode = normalMap(mix(mix(relief(tn, q, away.oneMinus().mul(1.3).add(0.1)), relief(n, p, 1.35), laid), vec3(0.5, 0.5, 1), lies.mul(0.93))); m.roughnessNode = clamp(mix(float(0.95), texture(n, p).z.mul(smoothstep(-0.2, 0.3, slow).mul(0.35).add(0.7)), laid).mul(wet.mul(0.65).oneMinus()).mul(lies.mul(0.85).oneMinus()), 0.12, 1);
  { const { fall, shine } = lamplight(w, facing(), lies.mul(0.8).add(0.03)); m.emissiveNode = m.colorNode!.mul(fall).mul(open).add(shine) as typeof m.emissiveNode; }
  const out: Mesh[] = [], lay = (P: number[], O: number[], W: number[], ix: number[], cut = false) => {
    const e = new BufferGeometry(), U = new Float32Array(P.length / 3 * 2); for (let i = 0; i < P.length / 3; i++) { U[2 * i] = P[3 * i] / 3.2; U[2 * i + 1] = P[3 * i + 2] / 3.2; } e.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); e.setAttribute('uv', new BufferAttribute(U, 2)); e.setAttribute('open', new BufferAttribute(new Float32Array(O), 1)); e.setAttribute('way', new BufferAttribute(new Float32Array(W), 1)); e.setIndex(ix); e.computeVertexNormals();
    let q = m; if (cut) { q = m.clone() as MeshStandardNodeMaterial; q.name = 'limbo:road'; const { x, z0, z1, w: wide } = STAIR, mouth = step(w.x.sub(x).abs(), wide / 2).mul(step(z0, w.z)).mul(step(w.z, z1)); q.opacityNode = step(above, 0.4).mul(ramp(92, 78, w.x.abs().add(fine.mul(5))).mul(ramp(260, 250, w.z.add(fine.mul(4))))).mul(mouth.oneMinus()); q.alphaTest = 0.5; } const o = new Mesh(e, q); o.receiveShadow = true; out.push(o); return o;
  };
  const P: number[] = [], O: number[] = [], W: number[] = [], ix: number[] = [], AROUND = 192;
  for (let i = 1; i < 7; i++) { const r0 = R[i + 1] - 1.2, r1 = R[i] - THICK + 0.3, n = 7, first = P.length / 3; for (let j = 0; j <= AROUND; j++) for (let k = 0; k <= n; k++) { const u = k / n, s = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2, r = r0 + (r1 - r0) * s, a = j / AROUND * 360, x = pol(a, r, 0, H[i]), d = Math.min(r - r0 - 0.9, r1 - r - 0.3); P.push(x.x, H[i] + 0.004, x.z); O.push(Math.min(1, 0.35 + Math.max(0, d) * 0.28)); W.push(Math.max(0, 1 - Math.abs(u - 0.5) * 3)); } for (let j = 0; j < AROUND; j++) for (let k = 0; k < n; k++) { const a = first + j * (n + 1) + k, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } }
  lay(P, O, W, ix);
  // The shelf he comes in by: bare earth, through which the rock stands (verge.ts).
  { const P: number[] = [], O: number[] = [], W: number[] = [], ix: number[] = [], n = 14; for (let j = 0; j <= n; j++) for (let k = 0; k <= n; k++) { P.push((k / n - 0.5) * 59.4, 12.006, 300.3 + (j / n - 0.5) * 39.2); O.push(1); W.push(-1.6); } for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) { const a = j * (n + 1) + k, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } lay(P, O, W, ix); }
  { const P: number[] = [], O: number[] = [], W: number[] = [], ix: number[] = [], nx = 60, nz = 34; for (let j = 0; j <= nz; j++) for (let k = 0; k <= nx; k++) { const u = k / nx * 2 - 1, x = Math.sign(u) * u * u * 95, z = 146 + j / nz * 116; P.push(x, 0.01, z); O.push(Math.min(1, 0.4 + Math.max(0, Math.hypot(x, z) - 150.5) * 0.2)); W.push(Math.max(-0.9, 0.75 - Math.abs(x) / 4.2)); } for (let j = 0; j < nz; j++) for (let k = 0; k < nx; k++) { const a = j * (nx + 1) + k, b = a + nx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } lay(P, O, W, ix, true); }
  return out;
}
