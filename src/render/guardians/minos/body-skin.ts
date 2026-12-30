import { Color, MeshStandardNodeMaterial, type Matrix4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { loadScans, readScan } from '../../skins/scans.ts';
import { mx_noise_float } from '../../noise.ts';
import type { King } from '../nimrod/body-rig.ts';
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { abs, attribute, dot, float, Fn, mix, normalize, smoothstep, transformNormalToView, uniform, uniformArray, varying, vec3 } = T;

export interface Tellings { time: N; rime: N; bled: N; mouth: N }
export const tellings = (): Tellings => ({ time: uniform(0), rime: uniform(0), bled: uniform(0), mouth: uniform(0) });
/** Old skin that has never seen the sun: grey as his scales are grey, cracked like a river bed. */
export function flesh(name: string, bones: Matrix4[], U: Tellings, k: King): MeshStandardNodeMaterial {
  void loadScans(); void name; void k; const m = new MeshStandardNodeMaterial(), B = uniformArray(bones, 'mat4') as N, P = varying(vec3(0)) as N, NN = varying(vec3(0)) as N, W = varying(vec3(0)) as N, rgb = (h: number) => uniform(new Color(h)) as N;
  m.positionNode = Fn(() => { const J = attribute('kJoint', 'uvec4'), w = attribute('kWeight', 'vec4'), M = B.element(J.x).mul(w.x).add(B.element(J.y).mul(w.y)).add(B.element(J.z).mul(w.z)).add(B.element(J.w).mul(w.w)).toVar(), p = attribute('position', 'vec3'), n = attribute('normal', 'vec3'); P.assign(p); NN.assign(n); W.assign(M.mul(T.vec4(n, 0)).xyz); return M.mul(T.vec4(p, 1)).xyz; })();
  const n = normalize(NN), w0 = T.pow(abs(n), vec3(4)), w3 = w0.div(w0.x.add(w0.y).add(w0.z)), slow = mx_noise_float(P.mul(0.35)).mul(0.5).add(0.5), a = readScan('rock', P, w3, slow, 3), lum = dot(a.c, vec3(0.3, 0.59, 0.11));
  let c = mix(rgb(0x4a423d), rgb(0xa79a8a), lum.mul(1.3)) as N; c = mix(c, rgb(0x54302a), smoothstep(0.1, 0.5, mx_noise_float(P.mul(0.8).add(9))).mul(0.4)); c = mix(c, rgb(0x5a0805), U.bled.mul(smoothstep(-0.1, 0.35, mx_noise_float(vec3(P.x.mul(1.2), P.y.mul(0.25), P.z.mul(1.2))))).mul(smoothstep(18, 13, P.y)).mul(0.9)); c = mix(c, rgb(0xb7c8cf), U.rime.mul(smoothstep(0, 0.6, n.y)));
  m.colorNode = c; m.roughnessNode = float(0.72); m.normalNode = transformNormalToView(normalize(W)); m.name = `minos:${name}`; return m;
}
