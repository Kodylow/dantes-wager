/** Matter of Judecca. Patterns are cut from object space, so they turn with the world. */
import { overlay } from '../../skins/scans.ts';
import { AdditiveBlending, BackSide, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { abs, cameraPosition, color, dot, float, mix, normalize, normalLocal, normalWorld, oneMinus, positionLocal, positionWorld, sin, smoothstep, vec3 } from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';

const P = positionLocal, std = (o: object) => new MeshStandardNodeMaterial(o);
const n = (s: number | [number, number, number], off = 0): Node<'float'> => mx_noise_float(Array.isArray(s) ? P.mul(vec3(...s)).add(off) : P.mul(s).add(off));
const rim = oneMinus(abs(dot(normalize(cameraPosition.sub(positionWorld)), normalWorld))).pow(3);
/** Engraver's lines: fine strokes that follow the form, thinning to nothing in the light. */
const strokes = (density: number, bend: Node<'float'>) => smoothstep(0.15, 0.9, sin(P.y.mul(density).add(bend)).mul(0.5).add(0.5));

function make() {
  const crack = smoothstep(0.0, 0.06, abs(n(0.11)).add(abs(n(0.5, 4)).mul(0.25))), up = smoothstep(0.35, 0.9, normalLocal.y);
  /** Driven snow: patches broken by grain, streaked down the wind, never a soft blot. */
  const drift = (cover: number) => smoothstep(0.0, 0.22, n([0.5, 0.5, 0.16], 6).add(n([2.2, 2.2, 0.8], 2).mul(0.45)).add(n(6.5).mul(0.28)).add(cover));
  const ice = std({ roughness: 0.32, metalness: 0.05 }); { const body = mix(color(0x0c1a26), color(0x35556b), n(0.35).mul(0.5).add(0.5)); ice.colorNode = mix(body.mul(crack.mul(0.65).add(0.35)), color(0x8ba6b6), up.mul(drift(0.1).mul(0.5).add(0.14))); ice.emissiveNode = color(0x27485e).mul(rim.mul(0.5)); }
  /** The lake itself: glass, so the shades show through "like unto straws in glass" (34.12). */
  const glass = std({ roughness: 0.14, metalness: 0.1, transparent: true, depthWrite: false }); { const snow = smoothstep(-0.05, 0.4, n([0.09, 0.09, 0.03], 3)).mul(drift(-0.05)), line = oneMinus(crack); glass.colorNode = mix(color(0x16303f), color(0x9db4c0), snow.add(line.mul(0.5)).clamp(0, 1)); glass.opacityNode = float(0.42).add(snow.mul(0.5)).add(line.mul(0.25)).add(rim.mul(0.3)).clamp(0, 1); }
  const deep = std({ roughness: 1 }); deep.colorNode = mix(color(0x01040a), color(0x0b2030), n(0.09).mul(0.5).add(0.5));
  const strand = n([2.6, 0.16, 2.6]).mul(0.6).add(n([7, 0.45, 7], 5).mul(0.4)).mul(0.5).add(0.5);
  const fell = std({ roughness: 0.95 }); fell.colorNode = mix(color(0x0a0706), color(0x4a3a2f), strand.pow(1.6)).add(color(0x9fb4c0).mul(up.mul(drift(-0.12)).mul(0.42))); fell.emissiveNode = color(0x2a3a46).mul(rim.mul(0.4));
  const hair = std({ roughness: 0.9, side: DoubleSide }); hair.colorNode = mix(color(0x080505), color(0x57443a), n(0.5).mul(0.35).add(0.4)); hair.emissiveNode = color(0x2a3a46).mul(rim.mul(0.12));
  const wrinkle = strokes(4.2, n(0.6).mul(6)).mul(smoothstep(-0.3, 0.5, n(0.28, 11))), vein = smoothstep(0.0, 0.1, abs(n(0.16, 9)));
  const hideOf = (lo: number, hi: number) => { const m = std({ roughness: 0.78 }); m.colorNode = mix(color(lo), color(hi), n(0.22).mul(0.3).add(wrinkle.mul(0.22)).add(n(1.8, 5).mul(0.22)).add(0.34).clamp(0, 1)).mul(vein.mul(0.4).add(0.6)).add(color(0x8fa6b4).mul(up.mul(drift(-0.05)).mul(0.42))); m.emissiveNode = color(0x2c4354).mul(rim.mul(0.35)); return overlay(m, 'rock', { travels: true, size: 4.5 }); };
  const rock = std({ roughness: 0.96 }); { const s = strokes(8, n([0.3, 0.7, 0.3]).mul(9)).mul(smoothstep(-0.2, 0.7, n(0.45, 7))), grain = n(5).mul(0.5).add(n(1.6, 3).mul(0.5)); rock.colorNode = mix(color(0x120e0d), color(0x62554b), grain.mul(0.35).add(0.52).sub(s.mul(0.4)).clamp(0, 1)).add(color(0x75675a).mul(up.mul(grain.mul(0.3).add(0.28)))); }
  const sand = std({ roughness: 1 }); sand.colorNode = mix(color(0x2b2c33), color(0x7b7a80), n(0.6).mul(0.3).add(n(4).mul(0.2)).add(0.4));
  const web = std({ roughness: 0.7, side: DoubleSide }); web.colorNode = mix(color(0x07080b), color(0x2a2a32), vein.mul(n(0.12).mul(0.4).add(0.5))); web.emissiveNode = color(0x1d3240).mul(smoothstep(0.1, 0.9, n(0.07, 2).mul(0.5).add(0.5)).mul(0.55));
  const shade = std({ roughness: 1 }); shade.colorNode = mix(color(0x3b4a52), color(0x9fb0b4), n(1.4).mul(0.5).add(0.5)); shade.emissiveNode = color(0x25404c).mul(0.7);
  const water = std({ roughness: 0.08, metalness: 0.3, color: 0x5f7886, emissive: 0x18262e }); const dark = new MeshBasicNodeMaterial({ color: 0x020304 });
  const pool = std({ roughness: 0.12, metalness: 0.5 }); pool.colorNode = mix(color(0x04070a), color(0x1c2b34), smoothstep(0.1, 0.8, n(0.6)));
  const eye = std({ color: 0x4a5352, roughness: 0.45, emissive: 0x0b1112 });
  const blood = std({ color: 0x2c0506, roughness: 0.25, emissive: 0x120000 });
  const glow = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, side: DoubleSide });
  overlay(rock, 'rock', { travels: true }); overlay(sand, 'sand', { travels: true });
  return { ice, glass, deep, fell, hair, hide: hideOf(0x15110f, 0x6f625a), brow: [hideOf(0x1d0403, 0x8a2016), hideOf(0x2a2618, 0xb3a878), hideOf(0x07080a, 0x3a3c42)], rock, sand, web, shade, water, pool, eye, dark, blood, glow };
}
export type Matter = ReturnType<typeof make>;
let cache: Matter | null = null; export const matter = () => cache ??= make();
export { BackSide };
