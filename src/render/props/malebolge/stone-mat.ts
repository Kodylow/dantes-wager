import { overlay } from '../../skins/scans.ts';
import { Color, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Vector3, Vector4 } from 'three/webgpu';
import { DEPTH, DIKE, dikeTop, DITCH, FIRST } from '../../../levels/malebolge/layout.ts';
import { abs, attribute, cameraPosition, clamp, distance, dot, float, floor, Fn, fract, fwidth, hash, length, max, min, mix, mx_worley_noise_vec2, normalWorld, normalWorldGeometry, positionLocal, positionWorld, select, sin, smoothstep, sqrt, step, time, uniform, uniformArray, vec2, vec3, vertexColor } from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';

/** The level's key light, for the engraver's hatching: lines thicken where a face turns from it. */
const KEY = uniform(new Vector3(-0.55, 0.7, 0.35).normalize());
/** Antialiased dark line where `d` (distance to a line, in metres) is under `w`; fades before it can shimmer. */
const ink: any = Fn(([d, w]: any) => { const f = fwidth(d).mul(1.2).add(0.0005); return smoothstep(w.add(f), w.sub(f), d).mul(smoothstep(0.35, 0.08, f.div(w.mul(4)).mul(0.35))); });

/** What each ditch throws on its own walls: colour, strength, and the height above the bed where it starts. There are no real lights here. */
const THROW: [number, number, number][] = [[0x5a6a86, 0.5, 0], [0x76701c, 0.95, 4], [0xb0683a, 0.62, 0], [0x3f7f96, 0.65, 0], [0xe07038, 1.0, 4], [0xb08a3a, 0.55, 0], [0x3f7a48, 0.6, 0], [0xff8a2a, 1.3, 0], [0x9c2222, 1.0, 0], [0xa39a4e, 0.7, 0]];
const throws = uniformArray(THROW.map(([c, k]) => { const q = new Color(c); return new Vector4(q.r * k, q.g * k, q.b * k, 0); })), beds = uniformArray(THROW.map(([, , h], i) => dikeTop(i) - DEPTH + h));
export const DANTE = uniform(new Vector3(0, -999, 0)), SENSE = uniform(0);
/** One entry per lie, by its place in LIES: how far it has crumbled, how far it has dropped, how much of it is there. */
export const FATE = Array.from({ length: 48 }, () => new Vector4(0, 0, 1, 0));
const fates: any = uniformArray(FATE), which: any = attribute('lie', 'float'), fate: any = fates.element(which.toInt());
/** Bears until it cracks, shakes, drops and is gone. Under sense it is thin smoke. */
function doom(m: MeshStandardNodeMaterial, colour: any) {
  const p: any = positionWorld, k = fate.x, shake = vec3(sin(time.mul(71).add(which)), sin(time.mul(53).add(which.mul(3))).mul(0.6), sin(time.mul(61).add(which.mul(7)))).mul(k.mul(0.05)), curl: any = mx_noise_float(vec3(p.x.mul(0.9), p.y.mul(0.7).sub(time.mul(0.5)), p.z.mul(0.9)));
  m.positionNode = positionLocal.add(shake).add(vec3(0, fate.y.mul(fate.y).mul(-13), 0)).add(vec3(curl.mul(0.35), 0, curl.mul(-0.3)).mul(SENSE));
  const w: any = mx_worley_noise_vec2(p.mul(1.3).add(which.mul(9))), split = smoothstep(k.mul(0.16), k.mul(0.05), w.y.sub(w.x)).mul(step(0.001, k));
  m.colorNode = mix(colour.mul(split.mul(0.9).oneMinus()), vec3(0.5, 0.52, 0.55), SENSE.mul(0.7));
  const smoke = smoothstep(-0.25, 0.6, curl).mul(0.3).add(0.03); m.opacityNode = fate.z.mul(mix(1, smoke, SENSE)); m.alphaTest = 0.01;
}
/** What the ditch it stands in throws up on a stone. `air`: how open to it each point is. */
export const bedGlow = (stone: any, air: any): any => Fn(() => {
  const p: any = positionWorld, n: any = normalWorldGeometry, t: any = float(FIRST + 6).sub(p.z), i: any = clamp(floor(t.div(DITCH + DIKE)), 0, 9).toInt();
  const deepIn: any = t.sub(floor(t.div(DITCH + DIKE)).mul(DITCH + DIKE)), inn = step(0, t).mul(smoothstep(0, 3, deepIn)).mul(smoothstep(DITCH + 12, DITCH + 9, deepIn)).mul(smoothstep(-470, -380, p.x)).mul(smoothstep(170, 80, p.x)), up: any = p.y.sub((beds as any).element(i));
  const waver = mx_noise_float(vec3(p.x.mul(0.12), time.mul(0.35), p.z.mul(0.12))).mul(0.35).add(0.85), reach = up.max(0).div(4.6).negate().exp().mul(step(-2.5, up));
  // It comes from the middle of the bed, low down, so it rakes over the relief of the walls and does not get into their corners.
  const mid = FIRST - DITCH / 2, from: any = vec3(0, up.negate().add(1.2), float(mid).sub(clamp(floor(t.div(DITCH + DIKE)), 0, 9).mul(DITCH + DIKE)).sub(p.z)).add(vec3(0.01)).normalize(), rake: any = dot(normalWorld, from).mul(0.62).add(0.38).max(0).pow(1.6).mul(1.45).mul(mix(0.25, 1, air));
  return stone.add(0.012).mul(rake).mul((throws as any).element(i).xyz).mul(reach.mul(waver).mul(inn).mul(mix(1, 0.35, smoothstep(0.3, 0.9, n.y))).mul(mix(0.6, 1.25, mx_noise_float(p.mul(0.6)).mul(0.5).add(0.5))).mul(1.35));
})();
const made = new Map<string, MeshStandardNodeMaterial>();
/** Iron-coloured stone (18.2), cut like a Doré plate: strata, cracks, coursed blocks, and hatching in the shade. */
/** `lie`: the same stone, not there. */
/** `laid`: dressed blocks, whose joints and faces come from the scan. */
export function stoneMaterial(lie = false, laid = false) {
  const key = lie ? 'plain' : laid ? 'laid' : 'stone', old = made.get(key); if (old) return old;
  const m = new MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0.05, flatShading: lie, transparent: lie }), aux: any = attribute('aux', 'vec4');
  const stone: any = Fn(() => {
    const p: any = positionWorld, n: any = normalWorldGeometry, wear = aux.x, climb = aux.y, course = aux.z, deep = aux.w;
    const up = smoothstep(0.6, 0.9, n.y), wide = mx_noise_float(p.mul(0.23)).mul(0.5).add(0.5), fine = mx_noise_float(p.mul(2.7)).mul(0.5).add(0.5);
    const c: any = vertexColor().rgb.mul(mix(0.6, 1.3, wide)).mul(mix(0.75, 1.2, fine)).toVar();
    // Beds of rock, tilted a little, some darker than others.
    const bed = p.y.add(p.x.mul(0.05)).add(wide.mul(1.1)), beds = mix(0.72, 1.18, hash(floor(bed.mul(1.6)).add(400)));
    const side = up.oneMinus(), raw = max(course, climb).oneMinus();
    c.mulAssign(mix(1, beds, side.mul(raw)));
    c.mulAssign(ink(abs(fract(bed.mul(1.6)).sub(0.5)).sub(0.5).abs().div(1.6), float(0.02)).mul(side).mul(raw).mul(0.3).oneMinus());
    // Coursed blocks on walls, slabs underfoot.
    const u = select(abs(n.x).greaterThan(abs(n.z)), p.z, p.x), row = floor(p.y.div(0.62)), bu = u.div(1.25).add(hash(row.add(900)).mul(0.9)), wob = fine.mul(0.03);
    const jr = min(fract(p.y.div(0.62)), fract(p.y.div(0.62)).oneMinus()).mul(0.62).add(wob), jc = min(fract(bu), fract(bu).oneMinus()).mul(1.25).add(wob), joint = ink(min(jr, jc), float(0.04));
    const tone = mix(0.72, 1.22, hash(row.mul(37).add(floor(bu)).add(5000)));
    if (!laid) c.mulAssign(mix(1, tone.mul(joint.mul(0.45).oneMinus()), side.mul(course).mul(climb.oneMinus())));
    // Rain has run down it from the lip, for longer than there has been anyone to see.
    else { const h = 0.86, r2 = floor(p.y.div(h)), b2 = u.div(1.9).add(hash(r2.add(700)).mul(0.9)), fy = fract(p.y.div(h)), fx = fract(b2), j2 = min(min(fy, fy.oneMinus()).mul(h), min(fx, fx.oneMinus()).mul(1.9)).add(fine.mul(0.05)).sub(0.02), block = mix(0.8, 1.16, hash(r2.mul(53).add(floor(b2)).add(9000)));
      c.mulAssign(mix(1, block.mul(smoothstep(0.05, 0.005, j2).mul(0.62).oneMinus()), side.mul(climb.oneMinus()))); const run = mx_noise_float(vec3(p.x.mul(3.7), p.y.mul(0.16), p.z.mul(3.7))).mul(0.5).add(0.5); c.mulAssign(mix(1, mix(0.66, 1.08, smoothstep(0.2, 0.75, run)), side.mul(mix(1, 0.4, smoothstep(0, 9, deep))))); }
    // The scan brings the cracks; what is left to do is to break up its evenness underfoot.
    c.mulAssign(mix(1, mix(0.8, 1.16, smoothstep(0.3, 0.7, wide)), up));
    // Worn pale lips, and paler still where hands have climbed.
    c.assign(mix(c, vec3(0.42, 0.40, 0.37).mul(mix(0.6, 1.15, fine)), wear.mul(wear).mul(0.18)));
    // The ditches swallow light.
    c.mulAssign(mix(1, 0.42, smoothstep(2, 20, deep)));
    return c;
  })().toVar();
  m.colorNode = stone;
  m.emissiveNode = bedGlow(stone, attribute('wear', 'vec4').z);
  m.roughnessNode = mix(0.95, 0.62, attribute('aux', 'vec4').x);
  if (laid) overlay(m, 'masonry', { deep: 1.15, strong: 0.95, size: 2.4, shaped: true, worn: 0.7, dirt: 0.6 }); else overlay(m, 'rock', { deep: 1, strong: 0.9, size: 4.2, shaped: true, worn: 0.6, dirt: 0.55 }); if (lie) { doom(m, stone); m.emissiveNode = null; }
  made.set(key, m); return m;
}

/** The far walls: the same rock read from half a kilometre, where its cracks are the size of houses. */
export function cragMaterial() { const m = new MeshStandardNodeMaterial({ roughness: 0.96, metalness: 0 }); m.colorNode = attribute('color', 'vec3'); return overlay(m, 'rock', { deep: 1.2, strong: 1, size: 70 }); }

/** Stone that is not there: pale, seamless, perfectly ruled. Close up, its hatching slides; at arm's length it is gone. */
/** `real`: the same fair stone where, in the tenth ditch, it can be stood on. */
export function lieMaterial(real = false) {
  const key = real ? 'fair' : 'lie', old = made.get(key); if (old) return old;
  const m = new MeshStandardNodeMaterial({ roughness: 0.34, transparent: !real }), mid: any = real ? null : attribute('mid', 'vec3');
  const p: any = positionWorld, n: any = normalWorldGeometry, near: any = real ? null : distance(mid, DANTE), side = smoothstep(0.6, 0.9, n.y).oneMinus();
  // Polished, unbroken, and veined with gold that creeps once you are near: too fair for this place.
  const slide: any = real ? float(0) : smoothstep(11, 5, near), warp: any = mx_noise_float(p.mul(0.55)).mul(1.6), drift: any = time.mul(slide).mul(0.12);
  const vein = (k: number, w: number): any => smoothstep(w, 0, abs(mx_noise_float(vec3(p.x.mul(k).add(warp), p.y.mul(k * 0.7).add(drift), p.z.mul(k).sub(warp))))), v1 = vein(0.5, 0.05), v2 = vein(1.3, 0.04).mul(0.45);
  const body = mix(vec3(0.2, 0.196, 0.188), vec3(0.3, 0.29, 0.268), mx_noise_float(p.mul(0.35).add(warp)).mul(0.5).add(0.5)).mul(mix(0.8, 1, side.oneMinus()));
  m.colorNode = mix(body, vec3(0.42, 0.31, 0.12), v1.max(v2).mul(slide.mul(0.45).add(0.4)));
  if (!real) doom(m, m.colorNode);
  made.set(key, m); return m;
}

/** A slow boiling skin. Bubbles swell, dome and burst (21.19-21). `size` in metres, `rate` in bubbles per second per cell. */
function boil(size: number, rate: number, big: number) {
  const p: any = positionWorld, q: any = p.xz.div(size), cell: any = floor(q), id: any = hash(cell.x.mul(157).add(cell.y.mul(113)).add(40000)), ph = fract(time.mul(rate).mul(id.mul(0.7).add(0.6)).add(id.mul(17)));
  const at = vec2(hash(id.mul(9973).add(3)), hash(id.mul(7919).add(5))).mul(0.4).add(0.3), d: any = fract(q).sub(at), alive: any = step(0.45, hash(id.mul(5113).add(1)));
  const R: any = smoothstep(0, 0.8, ph).mul(big).mul(step(ph, 0.93)).mul(alive).add(0.0001), r: any = length(d).div(R), dome: any = step(r, 1), ring: any = smoothstep(0.16, 0.02, abs(length(d).sub(ph.sub(0.93).max(0).mul(5)))).mul(step(0.93, ph)).mul(alive);
  const nrm = vec3(d.x.div(R), sqrt(max(0, float(1).sub(r.mul(r)))).add(0.25), d.y.div(R)).normalize();
  return { dome, ring, nrm, r };
}
/** Unlit, so no sun can bleach it: near black, with a heat of its own under the seams and round the bubbles. */
export function sinkMaterial(o: { base: number; hi: number; glow: number; size: number; rate: number }) {
  const m = new MeshBasicNodeMaterial(), rgb = (h: number) => { const c = new Color(h); return vec3(c.r, c.g, c.b); };
  m.colorNode = Fn(() => {
    const p: any = positionWorld, near: any = distance(p, cameraPosition), close: any = smoothstep(60, 14, near), b = boil(o.size, o.rate, 0.27), s = boil(o.size * 0.37, o.rate * 1.8, 0.24), eye: any = cameraPosition.sub(p).normalize(), half: any = KEY.add(eye).normalize();
    const w: any = mx_noise_float(vec3(p.x.mul(0.16), time.mul(0.05), p.z.mul(0.34))), f: any = mx_noise_float(vec3(p.x.mul(0.7).add(w.mul(3)), time.mul(0.13), p.z.mul(0.7)));
    const seam = smoothstep(0.07, 0, abs(f)), hot = smoothstep(0.0, 0.55, w), c: any = rgb(o.base).mul(mix(0.7, 1.4, smoothstep(-0.4, 0.5, f))).toVar();
    c.addAssign(rgb(o.hi).mul(seam).mul(0.25).mul(mix(0.4, 1, close)));
    c.addAssign(rgb(o.glow).mul(seam.mul(hot).mul(0.9).add(hot.mul(hot).mul(0.07))));
    for (const [q, k] of [[b, 1], [s, 0.5]] as const) {
      const on: any = q.dome.mul(close), rim = smoothstep(0.62, 1, q.r).mul(on);
      c.assign(mix(c, rgb(o.base).mul(0.6), on.mul(0.8)));
      c.addAssign(rgb(o.glow).mul(rim.add(q.ring.mul(close).mul(0.6))).mul(0.55 * k));
      c.addAssign(rgb(o.hi).mul(dot(q.nrm, half).max(0).pow(28)).mul(on).mul(2.2 * k));
    }
    return c;
  })();
  return m;
}
