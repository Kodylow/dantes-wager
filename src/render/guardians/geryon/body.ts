import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardNodeMaterial, Uint16BufferAttribute, Vector3, type Bone, type SkinnedMesh } from 'three/webgpu';
import { attribute, cameraViewMatrix, color, float, floor, fract, fwidth, mix, normalView, positionGeometry, positionView, sin, smoothstep, step, vec2, vec3, vec4 } from 'three/tsl';
import { G } from '../../../sim/guardians/geryon.ts';
import { rng } from '../../../sim/math.ts';
import { noise3, sculpt, type Blob, type BoneDef } from '../sculpt.ts';
import { mx_noise_float, mx_noise_vec3 } from '../../noise.ts';

/** Spine bones, evenly spaced from the end of the neck to the tail's root of the sting. */
export const STEP = 0.9, SPINE = Math.round((G.neck + G.trunk + G.tail) / STEP) + 1, zAt = (i: number) => -G.neck + i * STEP;
/** How thick he is, `z` metres behind the breast: slim at the neck, stalwart at the shoulders, a whip at the end. */
export function girth(z: number) {
  const K: [number, number][] = [[-3.6, 0.3], [-2.6, 0.38], [-1.4, 0.56], [-0.3, 0.9], [1, G.girth], [3, 0.93], [6, 0.84], [9, 0.68], [11, 0.56], [15, 0.4], [20, 0.3], [26, 0.23], [34, 0.19]];
  for (let i = 1; i < K.length; i++) if (z < K[i][0]) { const u = (z - K[i - 1][0]) / (K[i][0] - K[i - 1][0]), e = u * u * (3 - 2 * u); return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * Math.max(0, e); } return 0.19;
}
type N = ReturnType<typeof float>;
/** "The back, and breast, and both the sides it had / Depicted o'er with nooses and with shields" (17.14-15). Cords plait over and under round painted shields, as on a Turkish cloth. */
function cloth() {
  const m = new MeshStandardNodeMaterial(), p = positionGeometry, on = attribute<'float'>('cloth', 'float'), tone = attribute<'vec3'>('tone', 'vec3');
  const ang = p.x.atan(p.y).div(Math.PI) as unknown as N, z = p.z as unknown as N, r = vec2(p.x, p.y).length() as unknown as N;
  // Five bands round him; the middle one runs down his back. Along him the cells shrink with his girth so that shields stay round.
  const B = 0.4, u = ang.div(B), band = floor(u.add(0.5)), y = u.sub(band).mul(2) as unknown as N, half = r.mul(Math.PI * B * 0.5) as unknown as N, L = 1.36, v = z.div(L).add(band.mul(0.5)) as unknown as N, cell = floor(v), c = fract(v).sub(0.5).mul(L) as unknown as N;
  const aa = (d: N, w = 0) => { const f = fwidth(d).mul(0.8).add(0.004 + w); return smoothstep(f.negate(), f, d).oneMinus() as unknown as N; };
  // Two cords, in and out of phase, so that they cross between shields.
  const w1 = sin(v.mul(Math.PI)).mul(0.86) as unknown as N, slope = sin(v.add(0.5).mul(Math.PI)).mul(0.86 * Math.PI / L).mul(half).pow(2).add(1).sqrt(), rope = float(0.085) as unknown as N;
  const d1 = y.sub(w1).abs().mul(half).div(slope) as unknown as N, d2 = y.add(w1).abs().mul(half).div(slope) as unknown as N, over = step(0, sin(v.add(0.5).mul(Math.PI))) as unknown as N;
  const k1 = aa(d1.sub(rope) as unknown as N), k2 = aa(d2.sub(rope) as unknown as N), e1 = aa(d1.sub(rope.add(0.04)) as unknown as N), e2 = aa(d2.sub(rope.add(0.04)) as unknown as N);
  // Shields: a gold boss, a painted field parted in four, a gold rim.
  const q = vec2(y.mul(half), c), rho = q.length() as unknown as N, R = half.mul(0.72).min(0.4) as unknown as N, t = rho.div(R) as unknown as N, sh = aa(t.sub(1) as unknown as N), rim = aa(t.sub(0.83).abs().sub(0.13) as unknown as N), boss = aa(t.sub(0.24) as unknown as N), ring = aa(t.sub(0.54).abs().sub(0.035) as unknown as N);
  const hash = fract(sin(cell.mul(12.9898).add(band.mul(78.233))).mul(4375.85)) as unknown as N, part = step(0, q.x.mul(q.y)), ray = step(0, sin(q.x.atan(q.y).mul(8)));
  // Little nooses in the spaces where the cords meet the next band.
  const qn = vec2(y.abs().sub(1).mul(half), fract(v.add(0.5)).sub(0.5).mul(L).abs().sub(0.13)), nd = qn.length().sub(0.13).abs().sub(0.035) as unknown as N, noose = aa(nd);
  const madder = color(0x5e130f), lapis = color(0x16305f), verd = color(0x1c4c3e), ochre = color(0x8a5f1c), ivory = color(0x9a8258), gold = color(0x9c7230), night = color(0x120d1c), wine = color(0x3a0d16);
  const f1 = mix(mix(madder, lapis, step(0.33, hash)), verd, step(0.66, hash)), f2 = mix(ivory, mix(ochre, madder, step(0.5, hash)), step(0.33, hash)), field = mix(mix(f1, f2, part), mix(f1, f2, ray), step(0.5, fract(hash.mul(7.3))));
  // Ground: small scales, like stitches.
  const sv = z.mul(9), row = floor(sv), su = ang.mul(26).add(row.mul(0.5)), sc = vec2(fract(su).sub(0.5), fract(sv).sub(0.9)).length() as unknown as N, near = smoothstep(0.15, 0.55, fwidth(sv)).oneMinus() as unknown as N, scale = mix(float(0.5), smoothstep(0.35, 0.95, sc), near) as unknown as N;
  const ground = mix(mix(night, wine, step(0.5, fract(band.mul(0.5).abs()))), ivory, 0.02).mul(scale.mul(0.9).add(0.55));
  const twist1 = sin(z.mul(38).add(y.mul(half).mul(38))).mul(0.5).add(0.5), twist2 = sin(z.mul(38).sub(y.mul(half).mul(38))).mul(0.5).add(0.5), tn = smoothstep(0.3, 0.9, fwidth(z.mul(38))).oneMinus();
  const cA = mix(ochre, ivory, 0.35).mul(mix(float(0.78), twist1.mul(0.6).add(0.45), tn)), cB = madder.mul(1.1).mul(mix(float(0.8), twist2.mul(0.6).add(0.5), tn));
  let col = mix(ground, gold, noose) as unknown as ReturnType<typeof vec3>;
  const edge = (a: typeof col, e: N, k: N, c: unknown) => mix(mix(a, vec3(0.008, 0.005, 0.01), e), c as typeof col, k) as unknown as typeof col;
  const lay = (first: typeof col) => mix(edge(edge(first, e1, k1, cA), e2, k2, cB), edge(edge(first, e2, k2, cB), e1, k1, cA), over) as unknown as typeof col;
  col = lay(col); const face = mix(mix(mix(field, vec3(0.01, 0.006, 0.01), ring), gold, rim), gold, boss); col = mix(col, vec3(0.008, 0.005, 0.01), aa(t.sub(1.12) as unknown as N)) as unknown as typeof col; col = mix(col, face, sh) as unknown as typeof col;
  // Belly in pale plates; neck and tail give up the pattern little by little: ash at the throat, horn rings toward the sting.
  const belly = smoothstep(0.8, 0.9, ang.abs()) as unknown as N, plate = smoothstep(0.02, 0.2, fract(z.mul(3))) as unknown as N; col = mix(col, vec3(0.2, 0.15, 0.11).mul(plate.mul(0.8).add(0.2)), belly) as unknown as typeof col;
  const rings = smoothstep(0.1, 0.35, fract(z.div(STEP)).sub(0.5).abs()) as unknown as N, late = smoothstep(16, 23, z) as unknown as N; col = mix(col, mix(vec3(0.035, 0.018, 0.018), vec3(0.34, 0.23, 0.12), rings), late.mul(0.85)) as unknown as typeof col;
  const throat = smoothstep(-3.3, -2.5, z).oneMinus() as unknown as N; col = mix(col, vec3(0.5, 0.45, 0.38), throat) as unknown as typeof col;
  const wear = mx_noise_float(p.mul(1.3)).mul(0.22).add(mx_noise_float(p.mul(6)).mul(0.14)).add(0.95), ao = tone.x.mul(4).clamp(0.25, 1), hair = mx_noise_float(p.mul(vec3(14, 14, 3))).mul(0.5).add(0.9);
  m.colorNode = mix(tone.mul(hair), col.mul(wear).mul(ao), on);
  // Raised cords and bossed shields.
  const bump = (d: N, w: N) => d.div(w).clamp(0, 1).pow(2).oneMinus().max(0).sqrt() as unknown as N, h = mix(mix(scale.mul(0.012), bump(d1, rope).mul(0.05).max(bump(d2, rope).mul(0.05)), k1.max(k2)), t.clamp(0, 1).pow(2).oneMinus().mul(0.05).add(rim.max(boss).mul(0.025)), sh).mul(late.oneMinus()).mul(belly.oneMinus()).mul(throat.oneMinus()).mul(on) as unknown as N;
  const px = positionView.dFdx(), py = positionView.dFdy(), n = normalView, r1 = py.cross(n), r2 = n.cross(px), det = px.dot(r1), grad = r1.mul(h.dFdx()).add(r2.mul(h.dFdy())).mul(det.sign());
  m.normalNode = n.mul(det.abs()).sub(grad.mul(smoothstep(0.012, 0.05, fwidth(z)).oneMinus().mul(1.1).add(0.15))).normalize().add(mx_noise_vec3(p.mul(7)).mul(on.mul(-0.24).add(0.3))).normalize();
  const metal = gold.r.mul(0).add(noose.max(sh.mul(rim.max(boss)))).mul(on).mul(late.oneMinus()).mul(belly.oneMinus()) as unknown as N;
  m.metalnessNode = metal.mul(0.3); m.roughnessNode = on.mul(metal.mul(-0.22).add(-0.3)).add(0.95);
  // A breath of its own light, so that the pattern is never wholly lost in the pit.
  const up = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz, rim2 = n.dot(vec3(0, 0, 1)).oneMinus().clamp(0, 1).pow(3), sky = n.dot(up).mul(0.5).add(0.5);
  m.emissiveNode = mix(tone, col, on).mul(sky.mul(0.05).add(0.015)).add(vec3(0.16, 0.2, 0.3).mul(rim2).mul(sky).mul(on.mul(0.02).add(0.08))).add(col.mul(late).mul(0.3));
  return m;
}
const bone = (colour: number, glow = 0, rough = 0.5) => { const m = new MeshStandardNodeMaterial({ roughness: rough }), n = mx_noise_float(positionGeometry.mul(9)).mul(0.18).add(0.95), t = attribute<'vec3'>('tone', 'vec3'); m.colorNode = t.mul(n); m.emissiveNode = color(colour).mul(glow); return m; };

export interface Body { mesh: SkinnedMesh; bones: Bone[]; arm: { up: Bone; fore: Bone; paw: Bone }[]; head: Group; sting: Group; tris: number }
export function makeBody(): Body {
  const r = rng(1700), bones: BoneDef[] = [], blobs: Blob[] = [], FUR = 0x2a1a12;
  for (let i = 0; i < SPINE; i++) bones.push({ name: `s${i}`, at: [0, 0, zAt(i)] });
  for (let i = 0; i < SPINE - 1; i++) blobs.push({ bone: `s${i}`, a: [0, 0, zAt(i)], b: [0, 0, zAt(i + 1)], ra: girth(zAt(i)), rb: girth(zAt(i + 1)), k: 0.12, tint: 0xffffff });
  const chest = `s${Math.round(G.neck / STEP)}`;
  for (const k of [-1, 1]) {
    const n = k < 0 ? 'l' : 'r', S: [number, number, number] = [k * 0.7, -0.05, 0.1], E: [number, number, number] = [k * 1.95, -0.5, 0.55], W: [number, number, number] = [k * 2.3, -1.15, -1.0], F: [number, number, number] = [k * 2.35, -1.35, -1.6];
    bones.push({ name: `u${n}`, at: S, parent: chest }, { name: `f${n}`, at: E, parent: `u${n}` }, { name: `p${n}`, at: W, parent: `f${n}` });
    blobs.push({ bone: `u${n}`, a: S, b: E, ra: 0.6, rb: 0.4, k: 0.4, tint: FUR }, { bone: `u${n}`, a: [k * 1.0, 0.15, 0.15], b: [k * 1.6, -0.15, 0.4], ra: 0.42, rb: 0.3, k: 0.3, tint: FUR }, { bone: `f${n}`, a: E, b: W, ra: 0.42, rb: 0.27, k: 0.25, tint: FUR }, { bone: `f${n}`, a: [k * 2.1, -0.6, 0.2], b: [k * 2.25, -0.95, -0.5], ra: 0.36, rb: 0.24, k: 0.2, tint: FUR });
    blobs.push({ bone: `p${n}`, a: W, b: F, ra: 0.33, rb: 0.42, k: 0.2, tint: FUR, flat: [1.15, 0.7, 1] });
    for (let t = 0; t < 4; t++) { const a = (t - 1.5) * 0.34; blobs.push({ bone: `p${n}`, a: [F[0] + Math.sin(a) * 0.25, F[1], F[2] - 0.12], b: [F[0] + Math.sin(a) * 0.62, F[1] - 0.06, F[2] - 0.25 - Math.cos(a) * 0.36], ra: 0.17, rb: 0.14, k: 0.09, tint: 0x20130d }); }
  }
  const relief = (x: number, y: number, z: number) => {
    if (Math.abs(x) > 1.05) return noise3(x * 3, y * 3, z * 1.6) * 0.05 + noise3(x * 8, y * 8, z * 4) * 0.02;
    // Shoulders and ribs under the painted skin; toward the sting he is jointed like a scorpion.
    const joint = Math.max(0, Math.min(1, (z - 13) / 6)), a = Math.abs((z / STEP) % 1 - 0.5) * 2; return (z > 0.6 && z < 9 ? Math.sin(z * 6) * 0.012 * (1 - Math.abs(y)) : 0) + noise3(x * 1.4, y * 1.4, z * 0.7) * 0.035 * (1 - joint) + joint * (0.5 - a ** 3) * 0.1;
  };
  const s = sculpt({ bones, blobs, cell: 0.082, relief, colour: 0xffffff, rand: r, tufts: [{ bones: ['ul', 'ur', 'fl', 'fr'], count: 3000, len: 0.42, width: 0.05, flow: [0, -0.35, 0.95], lift: 0.4, tint: 0x3a2417 }, { bones: ['pl', 'pr'], count: 500, len: 0.22, width: 0.04, flow: [0, 0.1, 1], lift: 0.35, tint: 0x2e1c12 }] });
  // Along the trunk, weights slide evenly from bone to bone: a hose, not a chain of cans.
  const g = s.mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex as Uint16BufferAttribute, sw = g.attributes.skinWeight as Float32BufferAttribute, tone = g.attributes.tone as Float32BufferAttribute, on = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    let arm = 0; for (let q = 0; q < 4; q++) if (si.array[i * 4 + q] >= SPINE) arm += sw.array[i * 4 + q];
    const z = pos.getZ(i), white = Math.min(1, tone.getZ(i) / Math.max(0.02, tone.getX(i))); on[i] = arm > 0.75 ? 0 : arm > 0.02 ? Math.max(0, Math.min(1, (white - 0.55) * 2.6)) : 1;
    if (arm > 0.02) { for (let q = 0; q < 4; q++) if (si.array[i * 4 + q] < SPINE) (si.array as Uint16Array)[i * 4 + q] = Math.round(G.neck / STEP); continue; }
    const f = Math.max(0, Math.min(SPINE - 1.001, (z + G.neck) / STEP)), k = Math.floor(f); si.setXYZW(i, k, k + 1, 0, 0); sw.setXYZW(i, 1 - f + k, f - k, 0, 0);
  }
  g.setAttribute('cloth', new BufferAttribute(on, 1)); s.mesh.material = cloth();
  const arm = ['l', 'r'].map(n => ({ up: s.bone[`u${n}`], fore: s.bone[`f${n}`], paw: s.bone[`p${n}`] }));
  // Claws, riding on the paws.
  const horn = new MeshStandardNodeMaterial({ color: 0x15100d, roughness: 0.3 }); let tris = s.tris;
  for (const [i, k] of [-1, 1].entries()) { const list: [Vector3[], number][] = []; for (let t = 0; t < 4; t++) { const a = (t - 1.5) * 0.34, o = new Vector3(k * 0.05 + Math.sin(a) * 0.6, -0.24, -0.82 - Math.cos(a) * 0.36), d = new Vector3(Math.sin(a), 0, -Math.cos(a)); list.push([[o, o.clone().addScaledVector(d, 0.24).add(new Vector3(0, 0.05, 0)), o.clone().addScaledVector(d, 0.45).add(new Vector3(0, -0.06, 0)), o.clone().addScaledVector(d, 0.56).add(new Vector3(0, -0.28, 0))], 0.095]); } const c = new Mesh(horns(list), horn); c.castShadow = true; arm[i].paw.add(c); tris += c.geometry.index!.count / 3; }
  const head = makeHead(), sting = makeSting();
  return { mesh: s.mesh, bones: bones.slice(0, SPINE).map(b => s.bone[b.name]), arm, head, sting, tris };
}
/** Tapering curved horns through control points. */
function horns(list: [Vector3[], number][]) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], RN = 8, SN = 7;
  for (const [pts, r0] of list) {
    const first = pos.length / 3, at = (u: number) => { const f = Math.min(pts.length - 1.001, u * (pts.length - 1)), i = Math.floor(f), w = f - i, g = (k: number) => pts[Math.max(0, Math.min(pts.length - 1, k))], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); const h = (p: number, q: number, s: number, t: number) => 0.5 * (2 * q + (s - p) * w + (2 * p - 5 * q + 4 * s - t) * w * w + (3 * q - p - 3 * s + t) * w ** 3); return new Vector3(h(a.x, b.x, c.x, d.x), h(a.y, b.y, c.y, d.y), h(a.z, b.z, c.z, d.z)); };
    for (let i = 0; i <= RN; i++) { const u = i / RN, p = at(u), t = at(Math.min(1, u + 0.03)).sub(at(Math.max(0, u - 0.03))).normalize(), x = new Vector3(0.3, 1, 0.2).cross(t).normalize(), y = t.clone().cross(x), r = r0 * (1 - u ** 1.6) + 0.004; for (let j = 0; j < SN; j++) { const a = j / SN * Math.PI * 2, n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); nor.push(n.x, n.y, n.z); if (i < RN) { const q = first + i * SN + j, w = first + i * SN + (j + 1) % SN; idx.push(q, w, q + SN, w, w + SN, q + SN); } } }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
/** "The face was as the face of a just man" (17.10): a pale mask that never moves, bearded like a carved prophet, eyes lowered. */
function makeHead() {
  const S = 0xe8dcc6, B = 0xcfc0a4, D = 0x8d7c66, b = (a: number[], c: number[] | undefined, ra: number, rb: number | undefined, o: Partial<Blob> = {}): Blob => ({ bone: 'h', a: a as [number, number, number], b: c as [number, number, number] | undefined, ra, rb, k: 0.12, tint: S, ...o }), two = (f: (k: number) => Blob[]) => [-1, 1].flatMap(f);
  const m = sculpt({ bones: [{ name: 'h', at: [0, 0, 0] }], cell: 0.03, colour: S, rand: rng(3), relief: (x, y, z) => y < -0.18 && z < 0.12 ? Math.sin(x * 34 + Math.sin(y * 9) * 1.6) * 0.012 : y > 0.32 || z > 0.14 ? Math.sin(Math.atan2(x, 0.35) * 22 + y * 3) * 0.012 : 0, blobs: [
    b([0, 0.2, 0.08], undefined, 0.47, undefined, { flat: [0.84, 1.02, 0.98] }), b([0, -0.06, -0.12], [0, -0.3, -0.14], 0.31, 0.22), b([0, 0.34, -0.2], undefined, 0.24, undefined, { flat: [1.15, 0.8, 0.8] }),
    b([0, 0.12, -0.4], [0, -0.09, -0.54], 0.055, 0.075, { k: 0.07 }), b([0, 0.24, -0.34], [0, 0.12, -0.4], 0.07, 0.06, { k: 0.08 }),
    ...two(k => [b([k * 0.07, 0.19, -0.38], [k * 0.27, 0.17, -0.28], 0.055, 0.05, { k: 0.09 }), b([k * 0.2, -0.05, -0.29], [k * 0.27, 0, -0.18], 0.1, 0.09, { k: 0.14 }), b([k * 0.15, 0.08, -0.36], undefined, 0.085, undefined, { cut: true, k: 0.07 }), b([k * 0.15, 0.075, -0.315], undefined, 0.075, undefined, { k: 0.02, flat: [1.2, 0.72, 0.8], tint: B }), b([k * 0.05, -0.09, -0.46], undefined, 0.045, undefined, { k: 0.04 }),
      // Moustache, beard in two locks, long hair laid back.
      b([k * 0.03, -0.16, -0.44], [k * 0.2, -0.3, -0.33], 0.055, 0.035, { k: 0.05, tint: B }), b([k * 0.06, -0.33, -0.36], [k * 0.05, -0.82, -0.44], 0.15, 0.035, { k: 0.1, tint: B }), b([k * 0.24, -0.18, -0.15], [k * 0.1, -0.58, -0.33], 0.12, 0.08, { k: 0.1, tint: B }),
      b([k * 0.3, 0.36, 0], [k * 0.38, -0.3, 0.18], 0.17, 0.13, { k: 0.1, tint: D }), b([k * 0.38, -0.25, 0.18], [k * 0.3, -0.62, 0.42], 0.13, 0.05, { k: 0.1, tint: D })]),
    b([0, -0.2, -0.45], undefined, 0.05, undefined, { k: 0.04, flat: [1.5, 0.6, 0.8], tint: 0xb89a84 }), b([0, 0.42, 0.18], [0, -0.35, 0.42], 0.36, 0.24, { k: 0.15, tint: D }), b([0, 0.52, -0.1], [0, 0.6, 0.2], 0.2, 0.25, { k: 0.12, tint: D }),
  ] });
  m.mesh.material = bone(0xe8dcc6, 0.055, 0.42); const g = new Group(); g.add(m.mesh); m.mesh.scale.setScalar(1.3); return g;
}
/** "Contorting upwards the envenomed fork" (17.26). Points along +Z of its group. */
function makeSting() {
  const H = 0x8f6434, m = sculpt({ bones: [{ name: 't', at: [0, 0, 0] }], cell: 0.045, colour: H, rand: rng(4), relief: (x, y, z) => noise3(x * 6, y * 6, z * 6) * 0.02, blobs: [
    { bone: 't', a: [0, 0, -0.15], b: [0, 0, 0.45], ra: 0.26, rb: 0.46, k: 0.15, tint: H }, { bone: 't', a: [0, 0, 0.45], b: [0, 0, 0.95], ra: 0.44, rb: 0.3, k: 0.12, tint: 0xa87c46 },
    ...[-1, 1].flatMap(k => [{ bone: 't', a: [k * 0.16, 0, 0.85], b: [k * 0.5, 0.02, 1.45], ra: 0.24, rb: 0.17, k: 0.12, tint: 0x5e3218 }, { bone: 't', a: [k * 0.5, 0.02, 1.45], b: [k * 0.74, 0.12, 2.3], ra: 0.17, rb: 0.11, k: 0.08, tint: 0x24110a }, { bone: 't', a: [k * 0.74, 0.12, 2.3], b: [k * 0.7, 0.0, 3.2], ra: 0.11, rb: 0.02, k: 0.05, tint: 0x1a0c08 }] as Blob[]),
  ] });
  m.mesh.material = bone(0xc89050, 0.05, 0.35); const g = new Group(); g.add(m.mesh);
  const drop = new MeshStandardNodeMaterial({ color: 0x120800 }); drop.emissiveNode = color(0xffb347).mul(1.7); const tips = new Mesh(horns([-1, 1].map(k => [[new Vector3(k * 0.71, 0.04, 2.95), new Vector3(k * 0.7, 0, 3.15), new Vector3(k * 0.66, -0.04, 3.36)], 0.055] as [Vector3[], number])), drop); g.add(tips);
  return g;
}
