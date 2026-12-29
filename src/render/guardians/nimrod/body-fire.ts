import { AdditiveBlending, InstancedBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute, Mesh, MeshBasicNodeMaterial, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rng } from '../../../sim/math.ts';
type N = any; const { attribute, cameraWorldMatrix, clamp, float, Fn, fract, max, mix, modelWorldMatrixInverse, mx_noise_float, positionGeometry, sin, smoothstep, step, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } = TSL as unknown as Record<keyof typeof TSL, N>;

/** The kiln, wherever it gets out of him: tongues of flame and sparks from up to `MOUTHS` openings at once, in one draw. */
export const MOUTHS = 14; const TONGUES = 17, SPARKS = 12;
export interface Fire { mesh: Mesh; /** Place, and strength 0 to 1 (a burst goes over). */ at: Vector4[]; /** Which way it blows, as a length in metres; the fourth is how wide the opening is. */ way: Vector4[]; time: { value: number } }
export function kilnFire(): Fire {
  const r = rng(3107), n = MOUTHS * (TONGUES + SPARKS), a = new Float32Array(n * 4), b = new Float32Array(n * 4), at = Array.from({ length: MOUTHS }, () => new Vector4()), way = Array.from({ length: MOUTHS }, () => new Vector4()), time = uniform(0);
  for (let i = 0; i < n; i++) { a.set([i % MOUTHS, i >= MOUTHS * TONGUES ? 1 : 0, r(), r()], i * 4); b.set([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, r()], i * 4); }
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('kSeed', new InstancedBufferAttribute(a, 4)); g.setAttribute('kSide', new InstancedBufferAttribute(b, 4)); g.instanceCount = n;
  const m = new MeshBasicNodeMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false }), S = attribute('kSeed', 'vec4') as N, R = attribute('kSide', 'vec4') as N, A = uniformArray(at, 'vec4') as N, W = uniformArray(way, 'vec4') as N, life = varying(float(0)) as N, power = varying(float(0)) as N, spark = varying(S.y) as N, seed = varying(S.z) as N;
  m.positionNode = Fn(() => {
    const i = S.x.add(0.5).toInt(), o = A.element(i), d = W.element(i), len = d.xyz.length().max(0.01), k = fract(time.mul(mix(S.w.mul(0.5).add(0.75), S.w.mul(0.35).add(0.3), S.y)).add(S.z)).toVar(), rise = k.mul(k); life.assign(k); power.assign(o.w);
    const flame = R.xyz.mul(d.w).mul(float(1).sub(k.mul(0.35))).add(d.xyz.mul(k)).add(vec3(0, rise.mul(len).mul(0.55).add(rise.mul(1.2)), 0)).add(R.yzx.mul(k.mul(len).mul(0.14)));
    const dust = R.xyz.mul(d.w).add(d.xyz.mul(k.mul(1.5))).add(R.zxy.mul(k.mul(len.mul(0.5).add(2.5)))).add(vec3(sin(time.mul(3).add(S.z.mul(40))).mul(k), k.mul(5).sub(rise.mul(3)), 0)), size = mix(sin(k.pow(0.6).mul(3.14)).mul(0.9).add(0.25).mul(d.w.mul(0.75).add(len.mul(0.16))), float(0.09).mul(float(1.2).sub(k)), S.y).mul(step(0.015, o.w)).mul(clamp(o.w.mul(0.6).add(0.5), 0, 1.5));
    const V = (modelWorldMatrixInverse as N).mul(cameraWorldMatrix), q = positionGeometry.xy, a = R.w.sub(0.5).mul(1.3), rx = q.x.mul(a.cos()).sub(q.y.mul(a.sin())), ry = q.x.mul(a.sin()).add(q.y.mul(a.cos())); return o.xyz.add(mix(flame, dust, S.y)).add(V.mul(vec4(rx.mul(size), ry.mul(size).mul(mix(float(1.35), float(1), S.y)), 0, 0)).xyz);
  })();
  const q = uv().sub(0.5).mul(2), wob = mx_noise_float(vec3(q.x.mul(1.4), q.y.mul(0.9).sub(time.mul(2.6)), seed.mul(37).add(time.mul(0.4)))).mul(0.55).add(mx_noise_float(vec3(q.x.mul(3.4), q.y.mul(2.1).sub(time.mul(4.4)), seed.mul(61))).mul(0.3)), body = smoothstep(0.05, 0.75, float(1).sub(q.length().pow(1.4)).add(wob).mul(smoothstep(1, 0.55, q.length()))), hot = body.mul(float(1).sub(life.mul(0.75)));
  const flame = mix(vec3(0.75, 0.05, 0.004), mix(vec3(1, 0.27, 0.035), vec3(1, 0.66, 0.26), smoothstep(0.55, 1, hot)), smoothstep(0.1, 0.55, hot)).mul(hot.mul(hot)).mul(1.5).mul(smoothstep(1, 0.6, life)).mul(smoothstep(0, 0.08, life)), dot2 = smoothstep(1, 0.2, vec2(q).length()).mul(float(1).sub(life));
  m.colorNode = vec4(mix(flame, vec3(1, 0.36, 0.07).mul(dot2).mul(7), spark).mul(clamp(power, 0, 2)), 1); void max; const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'nimrod-fire'; return { mesh, at, way, time: time as unknown as { value: number } };
}
