import { Color, MeshStandardNodeMaterial, type Matrix4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';
import { loadScans, readScan } from '../../skins/scans.ts';
import type { Piece } from '../minos/body-bind.ts';
import { ASKEW, EYE } from './body-bind.ts';
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { abs, attribute, dot, float, Fn, mix, normalize, smoothstep, uniform, uniformArray, varying, vec3 } = T;

export interface Tellings { time: N; /** Where the river stands on him, in his own ship's frame. */ water: N; /** The coals of his eyes, his left and his right. */ coals: N[]; fury: N }
export const tellings = (): Tellings => ({ time: uniform(0), water: uniform(-3), coals: [uniform(1), uniform(1)], fury: uniform(0) });
/** The sculpture's own colour and relief, the grain of an old hide near by; black and shining where the river has been; and eyes that are embers (3.109). */
export function hide(name: string, piece: Piece, bones: Matrix4[], U: Tellings): MeshStandardNodeMaterial {
  void loadScans(); const m = new MeshStandardNodeMaterial({ side: 2 }), B = uniformArray(bones, 'mat4') as N, P = varying(T.positionGeometry) as N, NN = varying(T.normalGeometry) as N, W = varying(vec3(0, 1, 0)) as N, at = varying(vec3(0, 0, 0)) as N, rgb = (h: number) => uniform(new Color(h)) as N;
  m.positionNode = Fn(() => { const J = attribute('kJoint', 'uvec4'), w = attribute('kWeight', 'vec4'), M = B.element(J.x).mul(w.x).add(B.element(J.y).mul(w.y)).add(B.element(J.z).mul(w.z)).add(B.element(J.w).mul(w.w)).toVar(), n = normalize(M.mul(T.vec4(T.normalGeometry, 0)).xyz), p = M.mul(T.vec4(T.positionGeometry, 1)).xyz.toVar(); W.assign(n); T.normalLocal.assign(n); at.assign(p); return p; })();
  const base = T.texture(piece.map, T.uv()), orm = T.texture(piece.orm, T.uv()), n = normalize(NN), w0 = T.pow(abs(n), vec3(4)), w3 = w0.div(w0.x.add(w0.y).add(w0.z)), a = readScan('rock', P, w3, mx_noise_float(P.mul(0.4)).mul(0.5).add(0.5), 1.4), lum = dot(a.c, vec3(0.3, 0.59, 0.11)), far = T.length(T.cameraPosition.sub(T.positionWorld)), close = smoothstep(26, 5, far);
  // Where the locks lie. Between them the bake left dead black specks: a hair is never darker than its own shadow.
  const u = P.div(34), ax = abs(u.x), hairy = smoothstep(0.118, 0.092, ax).mul(T.max(smoothstep(0.056, 0.074, u.z).mul(smoothstep(0.12, 0.17, u.y)), smoothstep(-0.062, -0.084, u.z).mul(smoothstep(0.16, 0.2, u.y)))).max(smoothstep(0.315, 0.35, u.y)).mul(float(1).sub(smoothstep(2.2, 1.7, abs(P.x.sub(0.13))).mul(smoothstep(12, 12.6, P.y)).mul(smoothstep(16.4, 15.8, P.y)).mul(smoothstep(1.6, 2.2, P.z)))).toVar(), dead = smoothstep(0.24, 0.12, dot(base.rgb, vec3(0.3, 0.59, 0.11))).mul(hairy).toVar(), strand = mx_noise_float(P.mul(vec3(2.6, 0.5, 2.6))).mul(0.08).add(0.36), skin = mix(base.rgb, T.max(base.rgb, vec3(strand, strand.mul(0.97), strand.mul(0.92))), hairy).mul(hairy.mul(-0.28).add(1));
  let c = skin.mul(mix(float(1), lum.mul(1.3).add(0.5), close.mul(0.5))) as N;
  // The river he stands in clings to him: wet to his breast and running down from it.
  const run = mx_noise_float(vec3(P.x.mul(0.9), P.y.mul(0.16).add(U.time.mul(0.25)), P.z.mul(0.9))), wet = smoothstep(9, 0, at.y.sub(U.water).add(run.mul(3))).mul(smoothstep(0.55, 0.3, dot(skin, vec3(0.3, 0.59, 0.11))).mul(0.45).add(0.55)).toVar(), film = smoothstep(0.12, 0.3, run).mul(wet);
  c = mix(c, c.mul(vec3(0.42, 0.45, 0.48)), wet.mul(0.8)); m.colorNode = c; m.roughnessNode = mix(mix(orm.g.max(0.4), float(0.75), dead), float(0.2), T.max(wet.mul(0.7), film)); m.metalnessNode = float(0); m.aoNode = mix(orm.r.mul(0.75).add(0.25), float(0.85), T.max(dead, hairy.mul(0.4))); m.normalNode = T.normalMap(T.vec4(mix(T.texture(piece.normal, T.uv()).rgb, vec3(0.5, 0.5, 1), dead), 1), T.vec2(1.4, 1.4)).mul(T.faceDirection); // a fold is lit as its outside is
  { const e = (s: number) => T.length(P.sub(vec3(EYE.x * s + ASKEW, EYE.y, EYE.z)).mul(vec3(1, 1.25, 0.8))), L = smoothstep(0.42, 0.12, e(1)).mul(U.coals[0]), R = smoothstep(0.42, 0.12, e(-1)).mul(U.coals[1]), glow = smoothstep(1.5, 0.3, e(1)).mul(U.coals[0]).add(smoothstep(1.5, 0.3, e(-1)).mul(U.coals[1])), beat = mx_noise_float(vec3(P.x.mul(5), P.y.mul(5), U.time.mul(1.3))).mul(0.3).add(0.85); m.emissiveNode = rgb(0xff4a12).mul(L.add(R)).mul(beat).mul(U.fury.mul(6).add(7)).add(rgb(0xff5a20).mul(base.rgb).mul(glow).mul(beat).mul(U.fury.mul(0.9).add(0.8))); }
  m.name = `charon:${name}`; return m;
}
