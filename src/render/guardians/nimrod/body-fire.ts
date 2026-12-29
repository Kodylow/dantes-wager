import { AdditiveBlending, InstancedBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute, Mesh, MeshBasicNodeMaterial, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rng } from '../../../sim/math.ts';
import { mx_noise_float } from '../../noise.ts';
type N = any; const { attribute, cameraWorldMatrix, clamp, float, Fn, fract, mix, modelWorldMatrixInverse, positionGeometry, sin, smoothstep, step, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } = TSL as unknown as Record<keyof typeof TSL, N>;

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
    const start = R.xyz.mul(d.w).mul(0.8), swirl = R.yzx.mul(k.mul(len).mul(0.16)), flame = start.add(d.xyz.mul(k)).add(vec3(0, rise.mul(clamp(len.mul(0.55), 0, 1.3)).add(rise.mul(1.2)).mul(clamp(float(3).div(len), 0.15, 1)), 0)).add(swirl);
    const dust = R.xyz.mul(d.w).add(d.xyz.mul(k.mul(1.5))).add(R.zxy.mul(k.mul(len.mul(0.5).add(2.5)))).add(vec3(sin(time.mul(3).add(S.z.mul(40))).mul(k), k.mul(5).sub(rise.mul(3)), 0)), on = step(0.015, o.w).mul(clamp(o.w.mul(0.6).add(0.5), 0, 1.5));
    // A tongue lies along the way it is blown and is drawn out by it; it never faces you like a coin.
    const V = (modelWorldMatrixInverse as N).mul(cameraWorldMatrix), q = positionGeometry.xy, back = V.mul(vec4(0, 0, 1, 0)).xyz, go = d.xyz.div(len).add(vec3(0, k.mul(1.3).add(0.35).mul(clamp(float(2.2).div(len), 0.08, 1)), 0)).add(R.yzx.mul(0.35)).normalize(), wide = TSL.cross(go as never, back as never) as N, across = wide.div(wide.length().max(0.15)), fat = sin(k.pow(0.5).mul(3.14)).mul(1.05).add(0.5).mul(d.w.mul(0.5).add(len.mul(0.09))), tall = len.mul(0.42).add(d.w.mul(1.1)).mul(k.mul(0.9).add(0.55)).mul(S.w.mul(0.7).add(0.6));
    const tongue = flame.add(across.mul(q.x.mul(fat))).add(go.mul(q.y.add(0.8).mul(tall))), mote = dust.add(V.mul(vec4(q.x.mul(0.07), q.y.mul(0.07), 0, 0)).xyz).add(go.mul(q.y.mul(0.22))); return o.xyz.add(mix(tongue, mote, S.y).mul(on));
  })();
  const q = uv().sub(0.5).mul(2), y = uv().y, s37 = seed.mul(37), lick = mx_noise_float(vec3(s37, y.mul(1.7).sub(time.mul(2.7)), time.mul(0.6))).mul(y.mul(0.95).add(0.1)), x = q.x.add(lick), torn = mx_noise_float(vec3(x.mul(2.6).add(s37), y.mul(1.5).sub(time.mul(3.1)), seed.mul(9))).mul(0.62).add(mx_noise_float(vec3(x.mul(6).add(s37), y.mul(3.4).sub(time.mul(5)), seed.mul(5))).mul(0.34));
  const hull = float(1).sub(y).pow(0.75).mul(smoothstep(0, 0.16, y)).mul(0.8).sub(x.abs()), shape = hull.add(torn.mul(y.mul(0.8).add(0.35))).sub(life.mul(0.34)).sub(y.mul(0.1)), inside = smoothstep(0, 0.07, shape).mul(smoothstep(1, 0.72, q.x.abs())).mul(smoothstep(1, 0.9, y)), hot = clamp(shape.mul(1.9).add(0.22).sub(y.mul(0.35)), 0, 1);
  const flame = mix(vec3(0.5, 0.035, 0.003), mix(vec3(1, 0.2, 0.022), vec3(1, 0.66, 0.26), smoothstep(0.45, 0.95, hot)), smoothstep(0.08, 0.5, hot)).mul(hot.mul(1.5).add(0.25)).mul(inside).mul(smoothstep(1, 0.7, life)).mul(smoothstep(0, 0.06, life)), dot2 = smoothstep(1, 0.2, vec2(q).length()).mul(float(1).sub(life));
  m.colorNode = vec4(mix(flame, vec3(1, 0.36, 0.07).mul(dot2).mul(7), spark).mul(clamp(power, 0, 2)), 1); const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'nimrod-fire'; return { mesh, at, way, time: time as unknown as { value: number } };
}
