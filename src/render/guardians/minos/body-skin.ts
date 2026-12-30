import { Color, MeshStandardNodeMaterial, type Matrix4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { loadScans, readScan } from '../../skins/scans.ts';
import { mx_noise_float } from '../../noise.ts';
import type { Piece } from './body-bind.ts';
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { abs, attribute, dot, float, Fn, mix, normalize, smoothstep, uniform, uniformArray, varying, vec3 } = T;

export interface Tellings { time: N; rime: N; bled: N; mouth: N }
export const tellings = (): Tellings => ({ time: uniform(0), rime: uniform(0), bled: uniform(0), mouth: uniform(0) });
/** Old skin that has never seen the sun. The sculpture's own colour and relief; from near, where a picture of a thing thirty metres high is a blur, the grain of stone laid over it; rime on what looks up; and his blood, down from his mouth. */
export function flesh(name: string, piece: Piece, bones: Matrix4[], U: Tellings): MeshStandardNodeMaterial {
  void loadScans(); const m = new MeshStandardNodeMaterial(), B = uniformArray(bones, 'mat4') as N, P = varying(T.positionGeometry) as N, NN = varying(T.normalGeometry) as N, W = varying(vec3(0, 1, 0)) as N, rgb = (h: number) => uniform(new Color(h)) as N, hand = name.startsWith('hand');
  m.positionNode = Fn(() => { const J = attribute('kJoint', 'uvec4'), w = attribute('kWeight', 'vec4'), M = B.element(J.x).mul(w.x).add(B.element(J.y).mul(w.y)).add(B.element(J.z).mul(w.z)).add(B.element(J.w).mul(w.w)).toVar(), n = normalize(M.mul(T.vec4(T.normalGeometry, 0)).xyz); W.assign(n); T.normalLocal.assign(n); return M.mul(T.vec4(T.positionGeometry, 1)).xyz; })();
  const base = T.texture(piece.map, T.uv()), orm = T.texture(piece.orm, T.uv()), n = normalize(NN), w0 = T.pow(abs(n), vec3(4)), w3 = w0.div(w0.x.add(w0.y).add(w0.z)), slow = mx_noise_float(P.mul(0.35)).mul(0.5).add(0.5), a = readScan('rock', P, w3, slow, 1.1), lum = dot(a.c, vec3(0.3, 0.59, 0.11)), far = T.length(T.cameraPosition.sub(T.positionWorld)), close = smoothstep(30, 5, far);
  const grey = dot(base.rgb, vec3(0.3, 0.6, 0.1)), up = normalize(W).y; let c = mix(base.rgb, vec3(grey).mul(vec3(1.03, 1, 0.93)), 0.45) as N; c = c.mul(mix(float(1), lum.mul(1.5).add(0.45), close.mul(0.7)));
  const run = smoothstep(-0.1, 0.35, mx_noise_float(vec3(P.x.mul(1.2), P.y.mul(hand ? 1.2 : 0.25), P.z.mul(1.2)))), where = hand ? float(0.8) : smoothstep(21.5, 18.5, P.y).mul(smoothstep(4, 14, P.y)).mul(smoothstep(6, 2.5, abs(P.x))).mul(smoothstep(0, 3, P.z)), blood = U.bled.mul(run).mul(where).mul(0.9).toVar(), rime = U.rime.mul(smoothstep(0, 0.6, up)).toVar();
  c = mix(c, rgb(0x4a0604), blood); c = mix(c, rgb(0xb7c8cf), rime); m.colorNode = c; m.roughnessNode = mix(mix(orm.g.max(0.35), float(0.24), blood), float(0.85), rime); m.metalnessNode = float(0); m.aoNode = orm.r.mul(0.7).add(0.3); m.normalNode = T.normalMap(T.texture(piece.normal, T.uv()), T.vec2(1.4, 1.4)); m.name = `minos:${name}`; return m;
}
