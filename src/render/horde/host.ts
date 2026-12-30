/** Many fighting bodies in one draw call. Each has two moments of recorded motion laid over one another, may have lost limbs, and may be on fire, frozen or wet with blood. */
import { DataTexture, InstancedBufferGeometry, Matrix4, Mesh, MeshStandardNodeMaterial, Vector3, Vector4, Float32BufferAttribute, type BufferGeometry, type MeshStandardMaterial } from 'three/webgpu';
import { Fn, If, attribute, cos, dot, float, floor, fract, instanceIndex, int, interleavedGradientNoise, screenCoordinate, ivec2, mix, normalGeometry, normalLocal, normalView, normalWorld, positionGeometry, positionViewDirection, select, sin, smoothstep, step, texture, textureLoad, time, uniformArray, uv, varying, vec3, vec4 } from 'three/tsl';
import type { Lost } from '../../sim/types.ts';
import { sheet, type Film } from './film.ts';
import { grain } from './grain.ts';

/** The parts a body can come apart into. 0 is the hips and whatever is left. */
export const PARTS = ['hips', 'head', 'armL', 'armR', 'legL', 'legR', 'chest'] as const;
/** The bone each part hangs from, and the bone it leaves behind. */
const OWN = ['Hips', 'Neck2', 'LeftArm', 'RightArm', 'LeftLeg', 'RightLeg', 'Spine2'], LEFT = ['Hips', 'Neck1', 'LeftShoulder', 'RightShoulder', 'Hips', 'Hips', 'Spine1'];
const part = (n: string) => /Neck2|Head/.test(n) ? 1 : /^Left(Arm|Fore|Hand|Thumb|Index|Middle|Ring|Pinky)/.test(n) ? 2 : /^Right(Arm|Fore|Hand|Thumb|Index|Middle|Ring|Pinky)/.test(n) ? 3 : /^Left(Leg|Shin|Foot|Toe)/.test(n) ? 4 : /^Right(Leg|Shin|Foot|Toe)/.test(n) ? 5 : /Spine2|Chest|Neck1|Shoulder/.test(n) ? 6 : 0;
const bit = (...p: number[]) => p.reduce((a, b) => a | 1 << b, 0), UPPER = bit(1, 2, 3, 6), LOWER = bit(0, 4, 5), ALL = UPPER | LOWER;
export interface Shard { mask: number; /** The part whose cut end everything hidden is drawn in to, or -1 on the body itself. */ piece: number }
const WHOLE: Shard[] = [{ mask: 0, piece: -1 }], cuts = new Map<string, Shard[]>();
/** The body without what it lost, and each lost piece by itself. */
export function shards(lost: readonly Lost[]): Shard[] {
  if (!lost.length) return WHOLE; const key = lost.join(), had = cuts.get(key); if (had) return had; const half = lost.includes('half'), off = lost.filter(l => l !== 'half').map(l => PARTS.indexOf(l as typeof PARTS[number])), gone = bit(...off), out: Shard[] = [];
  if (half) { out.push({ mask: UPPER | gone, piece: -1 }, { mask: LOWER | gone, piece: 6 }); } else out.push({ mask: gone, piece: -1 }); for (const p of off) out.push({ mask: ALL & ~(1 << p), piece: p }); cuts.set(key, out); return out;
}
export interface Look { x: number; y: number; z: number; size: number; yaw: number; /** Rows of the film (fractions lie between two), and how much of the second. */ a: number; b: number; mix: number; shard: Shard; wet: number; seed: number; flash: number; char: number; /** How far the glow in what is charred has died, 0 to 1. */ cool: number; frost: number; /** How long dead, 0 to 1; below 0, how far it is seen through. */ gone: number; /** Where he was opened, on the body as it was sculpted, and how far the blood has got from there in metres. 0: nowhere. */ hx: number; hy: number; hz: number; run: number }
const WIDE = 5;
export class Host {
  readonly mesh: Mesh; n = 0; private souls: DataTexture; private d: Float32Array; private most: number;
  /** `from`: the film, or the rows of the fallen. `held`: this geometry is carried by one bone and not skinned. */
  constructor(geo: BufferGeometry, src: MeshStandardMaterial, F: Film, from: DataTexture, most: number, name: string, held?: { bone: string; at: Matrix4 } | null, shade = false, /** It may be seen through. That costs the card its best trick, so only a few are drawn this way. */ veil = false) {
    const still = from !== F.tex; // The fallen have one row each, and nothing to lie between.

    this.most = most; this.d = new Float32Array(WIDE * most * 4); this.souls = sheet(this.d, WIDE, most); const g = new InstancedBufferGeometry(); g.instanceCount = 0; g.setIndex(geo.index); for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) { const a = geo.getAttribute(k); if (a) g.setAttribute(k, a as never); }
    if (held) { const p = geo.getAttribute('position'), n = p.count, i = F.names.indexOf(held.bone), v = new Vector3(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), q = geo.getAttribute('normal'), to = F.binds[i]!.clone().multiply(held.at); for (let k = 0; k < n; k++) { v.fromBufferAttribute(p, k).applyMatrix4(to).toArray(P, k * 3); v.fromBufferAttribute(q, k).transformDirection(to).toArray(N, k * 3); } g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3)); }
    const one = held ? F.names.indexOf(held.bone) : -1, count = g.getAttribute('position').count, own = new Float32Array(count), ji = g.getAttribute('skinIndex'), jw = g.getAttribute('skinWeight'); if (held) own.fill(part(held.bone)); else for (let i = 0; i < count; i++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) if (jw!.getComponent(i, k) > w) { w = jw!.getComponent(i, k); b = ji!.getComponent(i, k); } own[i] = part(F.names[b]!); } g.setAttribute('part', new Float32BufferAttribute(own, 1));
    // Which part each of the four bones that move a corner belongs to: a bone on the far side of a cut must not pull on this side.
    if (!held) { const kin = new Float32Array(count * 4); for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) kin[i * 4 + k] = part(F.names[ji!.getComponent(i, k)]!); g.setAttribute('kin', new Float32BufferAttribute(kin, 4)); }
    const at = (n: string) => F.names.indexOf(n), stump = uniformArray(OWN.map(n => { const v = new Vector3().setFromMatrixPosition(F.binds[at(n)]!); return new Vector4(v.x, v.y, v.z, 0); })), ends = uniformArray(OWN.map((n, i) => new Vector4(at(n), at(LEFT[i]!), 0, 0)));
    const S = (k: number) => textureLoad(this.souls, ivec2(k, int(instanceIndex))), s0 = S(0).toVar(), s1 = S(1).toVar(), s2 = S(2).toVar(), s3 = S(3).toVar(), hurt = varying(vec4(0), 'vHurt'), gore = varying(float(0), 'vGore'), state = varying(vec4(0), 'vState'), look = varying(float(0), 'vWet'), rest = varying(vec3(0), 'vRest'), seed = varying(float(0), 'vSeed');
    const m = new MeshStandardNodeMaterial({ map: src.map, normalMap: src.normalMap, roughnessMap: src.roughnessMap, metalnessMap: src.metalnessMap, roughness: src.roughness, metalness: src.metalness, side: src.side });
    m.positionNode = Fn(() => {
      const fa = floor(s1.y), pa = fract(s1.y), fb = floor(s1.z), pb = fract(s1.z), w = s1.w;
      const line = (bone: unknown, k: number) => { const x = (bone as ReturnType<typeof int>).mul(3).add(k), A = (still ? textureLoad(from, ivec2(x, int(fa))) : mix(textureLoad(from, ivec2(x, int(fa))), textureLoad(from, ivec2(x, int(fa).add(1))), pa)).toVar(); if (!still) If(w.greaterThan(0.001), () => { A.assign(mix(A, mix(textureLoad(from, ivec2(x, int(fb))), textureLoad(from, ivec2(x, int(fb).add(1))), pb), w)); }); return A; };
      const mine = int(attribute<'float'>('part', 'float').add(0.5)), hidden = int(s2.x).shiftRight(mine).bitAnd(int(1)).equal(int(1)), /* Some are gaunt and some are gross. */ p = vec4(positionGeometry.add(normalGeometry.mul(held ? 0 : fract(s2.w.mul(11.7)).pow(2).mul(0.034).sub(0.007))), 1).toVar(), r0 = vec4(0).toVar(), r1 = vec4(0).toVar(), r2 = vec4(0).toVar();
      If(hidden, () => { const piece = s2.y.greaterThan(-0.5), which = select(piece, int(s2.y.add(0.5)), mine), e = ends.element(which) as unknown as ReturnType<typeof vec4>, b = int(select(piece, e.x, e.y).add(0.5)); p.assign(vec4((stump.element(which) as unknown as ReturnType<typeof vec4>).xyz, 1)); r0.assign(line(b, 0)); r1.assign(line(b, 1)); r2.assign(line(b, 2)); })
        .Else(() => { if (one >= 0) { r0.assign(line(int(one), 0)); r1.assign(line(int(one), 1)); r2.assign(line(int(one), 2)); } else { const J = attribute<'uvec4'>('skinIndex', 'uvec4'), W = attribute<'vec4'>('skinWeight', 'vec4'), K = attribute<'vec4'>('kin', 'vec4'), all = float(0).toVar(); for (const c of ['x', 'y', 'z', 'w'] as const) If(W[c].greaterThan(0.01).and(int(s2.x).shiftRight(int(K[c].add(0.5))).bitAnd(int(1)).equal(int(0))), () => { const b = int(J[c]); r0.addAssign(line(b, 0).mul(W[c])); r1.addAssign(line(b, 1).mul(W[c])); r2.addAssign(line(b, 2).mul(W[c])); all.addAssign(W[c]); }); r0.divAssign(all.max(0.001)); r1.divAssign(all.max(0.001)); r2.divAssign(all.max(0.001)); } });
      gore.assign(select(hidden, float(1), float(0))); state.assign(s3); hurt.assign(S(4)); look.assign(s2.z); seed.assign(s2.w); rest.assign(positionGeometry);
      const turn = (v: ReturnType<typeof vec3>) => { const c = cos(s1.x), s = sin(s1.x); return vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))); }, q = vec4(normalGeometry, 0);
      normalLocal.assign(turn(vec3(dot(r0, q), dot(r1, q), dot(r2, q))).normalize()); return turn(vec3(dot(r0, p), dot(r1, p), dot(r2, p))).mul(s0.w).add(s0.xyz);
    })();
    // --- the surface: hide, blood, cinders, ice ---
    const base = src.map ? texture(src.map, uv()).rgb : vec3(0.3), n1 = grain(rest.mul(11).add(seed.mul(17))), n2 = grain(rest.mul(34).add(seed.mul(5))), cut = smoothstep(0.02, 0.25, gore), off = rest.sub(hurt.xyz), /* From the wound outward, and further down than up. */ way = off.mul(vec3(1.25, select(off.y.lessThan(0), float(0.55), float(1.5)), 0.8)).length().div(hurt.w.max(0.001)), soaked = look.add(float(1).sub(smoothstep(0.15, 1, way)).mul(step(0.001, hurt.w)).mul(0.85)).min(0.9), wet = smoothstep(float(1.02).sub(soaked), float(1.12).sub(soaked), n1.mul(0.75).add(n2.mul(0.35))).max(cut), char = state.y.fract().sub(0.005).max(0).div(0.98), cool = state.y.floor().div(15), frost = state.z, rim = float(1).sub(normalView.dot(positionViewDirection).abs());
    const kind = fract(seed.mul(7.3)), tint = mix(mix(vec3(1.05, 0.9, 0.82), vec3(0.55, 0.54, 0.62), smoothstep(0.2, 0.45, kind)), mix(vec3(1.5, 1.32, 1.16), vec3(1.15, 0.5, 0.36), smoothstep(0.78, 0.9, kind)), smoothstep(0.55, 0.7, kind)).mul(mix(float(0.7), float(1.2), fract(seed.mul(3.1)))), /* Ash and bone: his cloak is the one red thing in the crowd, and the blood he spills. */ ash = base.dot(vec3(0.3, 0.55, 0.15)), hide = mix(base, vec3(ash), 0.72).mul(mix(tint, vec3(tint.dot(vec3(0.34, 0.33, 0.33))), 0.6)).mul(vec3(0.86, 0.95, 1.02)), /* Dark, as blood is on a dark hide: bright, it hid Dante's cloak among eighty red men. */ blood = mix(vec3(0.026, 0.0016, 0.0018), vec3(0.082, 0.005, 0.0045), n2);
    m.colorNode = mix(mix(mix(hide, blood, wet.mul(0.92)), vec3(0.018, 0.014, 0.012), char.mul(0.9)), mix(vec3(0.36, 0.55, 0.7), vec3(0.85, 0.94, 1), n2), frost.mul(0.8));
    const rough = src.roughnessMap ? texture(src.roughnessMap, uv()).g.mul(src.roughness) : float(src.roughness); m.roughnessNode = mix(mix(rough, float(0.34), wet.mul(0.75)), float(0.16), frost.mul(0.7));
    // The red eye in the sculpture gives light.
    const eye = smoothstep(0.25, 0.5, base.r.sub(base.g.max(base.b).mul(2.2))), ember = smoothstep(0.55, 0.8, grain(rest.mul(18).add(vec3(0, time.mul(0.4), 0))));
    m.emissiveNode = (one >= 0 ? vec3(0) : vec3(3.4, 0.4, 0.08).mul(eye).mul(float(1).sub(state.w.max(0)))).add(vec3(1, 0.17, 0.02).mul(ember.mul(char).mul(cool.oneMinus().pow(2)).mul(1.5))).add(vec3(1, 0.42, 0.22).mul(rim.mul(rim)).mul(state.x.mul(0.045)))/* The night sky on whatever is turned up and away: soft, or they are drawn in white lines. */.add(vec3(0.034, 0.043, 0.066).mul(rim.mul(rim)).mul(normalWorld.y.mul(0.65).add(0.35).max(0)));
    // Whoever stands between the eye and Dante is seen through.
    if (veil) m.maskNode = interleavedGradientNoise(screenCoordinate.xy).greaterThan(state.w.negate().max(0));
    this.mesh = new Mesh(g, m); this.mesh.name = name; this.mesh.userData.places = (put: (x: number, y: number, z: number) => void) => { for (let i = 0; i < this.n; i++) put(this.d[i * WIDE * 4]!, this.d[i * WIDE * 4 + 1]!, this.d[i * WIDE * 4 + 2]!); }; this.mesh.castShadow = shade || !/near|veil|far|arms/.test(name); this.mesh.receiveShadow = !shade; /* The living throw the shadow of a plain one. */ if (shade) m.colorWrite = m.depthWrite = false; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  put(o: Look) {
    if (this.n >= this.most) return; const d = this.d, i = this.n++ * WIDE * 4; d[i] = o.x; d[i + 1] = o.y; d[i + 2] = o.z; d[i + 3] = o.size; d[i + 4] = o.yaw; d[i + 5] = o.a; d[i + 6] = o.b; d[i + 7] = o.mix;
    d[i + 8] = o.shard.mask; d[i + 9] = o.shard.piece; d[i + 10] = o.wet; d[i + 11] = o.seed; d[i + 12] = o.flash; d[i + 13] = Math.round(Math.min(1, o.cool) * 15) + 0.005 + Math.min(1, o.char) * 0.98; /* two in one: no attribute is left */ d[i + 14] = o.frost; d[i + 15] = o.gone; d[i + 16] = o.hx; d[i + 17] = o.hy; d[i + 18] = o.hz; d[i + 19] = o.run;
  }
  end() { (this.mesh.geometry as InstancedBufferGeometry).instanceCount = this.n; this.mesh.visible = this.n > 0; this.souls.needsUpdate = true; }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); this.souls.dispose(); }
}
