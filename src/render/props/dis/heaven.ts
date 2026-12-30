/** What he comes out to: the sky of the southern half of the world as it truly stands there in the hour before an Easter dawn, "some of the beauteous things that Heaven doth bear" (34.138), and the mountain of Purgatory against it. The four stars (Purgatorio 1.23) are up to the right of the mountain, and "the beauteous planet, that to love incites" (1.19) is low in the east, on his left hand. Made by tools/places/judecca_sky.py. */
import { BackSide, BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry, RepeatWrapping, SphereGeometry, SRGBColorSpace, TextureLoader, Vector3 } from 'three/webgpu';
import { tsl } from '../../guardians/emperor/body-kit.ts';
import { mx_noise_float } from '../../noise.ts';
const {atan, attribute, color, cross, float, mix, normalize, positionGeometry, positionLocal, smoothstep, texture, time, uv, varying, vec2, vec3 } = tsl;
const DIR = 'assets/places/dis/sky/', R = 480, MOUNT = Math.atan2(-200, 400), SOUTH = MOUNT - 8 * Math.PI / 180;
/** East, where the light is coming from. */ export const DAWN: [number, number, number] = [Math.sin(SOUTH), 0, -Math.cos(SOUTH)];
const picture = (n: string) => { const t = new TextureLoader().load(DIR + n); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };

export function heavens() {
  const m = new MeshBasicNodeMaterial({ side: BackSide, fog: false, depthWrite: false }), d = normalize(positionLocal), h = d.y, east = smoothstep(-0.55, 1, d.dot(vec3(...DAWN))), way = picture('milky.webp'); way.wrapS = RepeatWrapping;
  // The Milky Way goes down behind the mountain. Low over the sea the air drowns it.
  const at = vec2(atan(d.z, d.x).div(Math.PI * 2), h.clamp(0, 1).asin().div(Math.PI / 2)), milk = texture(way, at).level(0).rgb.pow(1.5), air = smoothstep(0.02, 0.34, h);
  const deep = mix(color(0x01030a), color(0x0a1730), smoothstep(0.85, 0, h)), low = smoothstep(0.24, -0.02, h).pow(1.6), dawn = mix(color(0x16263f), color(0xb9785a), east.pow(5)).mul(low).mul(east.mul(0.85).add(0.3)).add(color(0x3f6a94).mul(smoothstep(0.55, 0, h)).mul(east.pow(3)).mul(0.4));
  m.colorNode = deep.add(milk.mul(vec3(0.42, 0.47, 0.62)).mul(air).mul(east.pow(3).mul(0.8).oneMinus())).add(dawn); const sky = new Mesh(new SphereGeometry(495, 48, 32), m); sky.renderOrder = -3; sky.frustumCulled = false;
  // The stars one by one, each with its own strength and colour. A star has no size: the bright ones only spill more light into the eye.
  const N = 5201, g = new InstancedBufferGeometry(), quad = new PlaneGeometry(1, 1), at3 = new Float32Array(N * 3), hue = new Float32Array(N * 4); g.setIndex(quad.index); g.setAttribute('position', quad.getAttribute('position')); g.setAttribute('uv', quad.getAttribute('uv')); g.setAttribute('normal', new BufferAttribute(new Float32Array(12).fill(1), 3));
  const A = new InstancedBufferAttribute(at3, 3), B = new InstancedBufferAttribute(hue, 4); g.setAttribute('aStar', A); g.setAttribute('aHue', B); g.instanceCount = N;
  { const v = new Vector3(...DAWN).setY(0.19).normalize(); at3.set([v.x, v.y, v.z]); hue.set([1, 0.97, 0.88, 1.18]); }   // Venus
  const s = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: 2, side: DoubleSide }), P = attribute('aStar', 'vec3'), C = varying(attribute('aHue', 'vec4')), w = normalize(P), x = normalize(cross(vec3(0, 1, 0), w)), y = cross(w, x), k = attribute('aHue', 'vec4').w, size = mix(float(1.05), float(1.25), k).add(k.pow(4).mul(5.5));
  s.positionNode = w.mul(R).add(x.mul(positionGeometry.x).add(y.mul(positionGeometry.y)).mul(size)); const q = uv().sub(0.5).length().mul(2), lift = varying(w.y), blink = time.mul(C.w.mul(3).add(5)).add(C.w.mul(911)).add(lift.mul(700)).sin().mul(0.16).add(0.92);
  s.colorNode = mix(vec3(1, 1, 1), C.xyz, 0.75).mul(smoothstep(1, 0, q).pow(mix(float(1.6), float(5), C.w)).mul(1.5)).mul(C.w.pow(1.5).mul(2.4).add(0.09)).mul(blink).mul(smoothstep(-0.01, 0.16, lift).mul(0.9).add(0.1)); const stars = new Mesh(g, s); stars.renderOrder = -2; stars.frustumCulled = false;
  const ready = fetch(`${DIR}stars.bin`).then(r => r.arrayBuffer()).then(b => { const v = new DataView(b), n = b.byteLength / 10; for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) at3[(i + 1) * 3 + c] = v.getInt16(i * 10 + c * 2, true) / 32000; for (let c = 0; c < 4; c++) hue[(i + 1) * 4 + c] = v.getUint8(i * 10 + 6 + c) / 255; } A.needsUpdate = B.needsUpdate = true; });
  return { sky, stars, ready };
}

/** "The land ... that whilom here emerged" (34.121-126), heaved up by his fall: a mountain higher than any he had seen (26.133-135). A painting of our own: nobody comes within three hundred metres of it. */
export function purgatory() {
  const m = new MeshBasicNodeMaterial({ fog: false, transparent: true, depthWrite: false }), t = texture(picture('purgatory.webp'), uv()), v = uv().y, grey = t.rgb.dot(vec3(0.35, 0.5, 0.15)), side = smoothstep(0.75, 0.1, uv().x);
  // Night on it, a little of the east along its left flank, and the sea's breath about its foot.
  const lit = mix(vec3(grey, grey, grey), t.rgb, 0.4).mul(mix(vec3(0.075, 0.1, 0.17), vec3(0.34, 0.27, 0.27), side.mul(smoothstep(0.1, 0.45, grey))));
  m.colorNode = mix(lit, vec3(0.028, 0.042, 0.075), smoothstep(0.24, 0, v).mul(0.6).add(0.12)); m.opacityNode = t.a.mul(smoothstep(0.0, 0.13, v.add(mx_noise_float(vec3(uv().x.mul(5), v.mul(16), 0)).mul(0.03)))); const H = 262, o = new Mesh(new PlaneGeometry(H * 0.94, H).translate(0, H / 2, 0), m); o.renderOrder = -1; o.frustumCulled = false; return o;
}
