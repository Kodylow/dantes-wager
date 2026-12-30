import { type MeshStandardMaterial, type Node, Vector3, AdditiveBlending, BackSide, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, SpriteNodeMaterial } from 'three/webgpu';
import { cameraPosition, color, exp, float, hash, instanceIndex, max, mix, normalView, normalWorld, positionGeometry, positionLocal, positionWorld, pow, reflect, sin, smoothstep, texture, time, uniform, uv, vec2, vec3, vertexColor } from 'three/tsl';
import { overlay } from '../../skins/scans.ts';
import { mx_fractal_noise_float, mx_noise_float, mx_noise_vec3 } from '../../noise.ts';

/** Shared dials turned by the story. */
export const dial = { /** Metres from the gate out to which the host on the walls has gone up in light. */ reach: uniform(0), /** How much of the three over the lintel is gone, 0 to 1. */ undone: uniform(0), /** Seconds since the gate went; the seams of the whole wall flash as it runs along them. */ blast: uniform(-1), furies: uniform(0), gate: uniform(0.15), hush: uniform(0), lamp: uniform(new Vector3(0, -50, 0)), lampOn: uniform(0), /** How hard the boat is running, and how far the water has slid past it in a scene. */ run: uniform(0), flow: uniform(0) };
const SEA = 150, WEST = 100;

/** Vertex-coloured matter: grain, damp near the waterline, and broken normals so that nothing reads as a clean box. */
function matter(rough: number, grain: number, scale: number, metal = 0, damp = 1, bump = 1) {
  const m = new MeshStandardNodeMaterial({ roughness: rough, metalness: metal, vertexColors: true }), p = positionWorld;
  const n = mx_fractal_noise_float(p.mul(scale), 4, 2.4, 0.6, 1), wet = smoothstep(1.3, -0.1, p.y.add(n.mul(0.8))).mul(smoothstep(-2.5, -0.5, p.y)).mul(damp);
  const streak = mx_noise_float(vec3(p.x.mul(2.4), p.y.mul(0.22), p.z.mul(2.4))).add(mx_noise_float(vec3(p.x.mul(0.8), p.y.mul(7), p.z.mul(0.8))).mul(0.6));
  m.colorNode = vertexColor().rgb.mul(n.mul(grain).add(0.95).max(0.12)).mul(streak.mul(0.35).add(0.92)).mul(mix(float(1), float(0.4), wet));
  m.roughnessNode = mix(float(rough).add(n.mul(0.12)), float(0.46), wet);
  m.normalNode = normalView.add(mx_noise_vec3(p.mul(scale * 1.7)).mul(0.3 * bump)).add(mx_noise_vec3(p.mul(scale * 5.3)).mul(0.26 * bump)).normalize();
  return m;
}
/** Iron that has stood in bad air for ever: rust comes up in fields and runs down from them, and what is not rust is nearly black. */
function rusted(m: MeshStandardNodeMaterial) {
  const p = positionWorld, field = smoothstep(-0.12, 0.42, mx_fractal_noise_float(p.mul(vec3(0.55, 0.3, 0.55)), 3, 2.3, 0.6, 1).add(mx_noise_float(p.mul(4.1)).mul(0.22))), c = m.colorNode as Node<'vec3'>;
  m.colorNode = mix(c.mul(vec3(0.5, 0.49, 0.52)), c.mul(vec3(0.95, 0.5, 0.33)), field); m.roughnessNode = (m.roughnessNode as Node<'float'>).add(field.mul(0.3)).clamp(0.2, 1); return m;
}
export const stoneMat = overlay(matter(0.94, 0.2, 0.9, 0, 1, 0.45), 'masonry'), woodMat = overlay(matter(0.88, 0.22, 0.9, 0, 1, 0.35), 'wood'), ironMat = overlay(rusted(matter(0.52, 0.22, 0.8, 0.4, 1, 0.25)), 'iron'), bodyMat = matter(0.72, 0.35, 5, 0, 0, 0.3);

/** The blow that broke the gate, going out through the iron at forty-five metres a second as white light in every joint. */
const shock = (p: Node<'vec3'>) => { const d = p.sub(vec3(-84 - WEST, 9, -322 - SEA)).length(), w = d.sub(dial.blast.mul(45)).div(11); return color(0xffe2a8).mul(exp(w.mul(w).negate()).mul(14).add(smoothstep(0, -3, w).mul(exp(dial.blast.mul(-0.9))).mul(1.1))).mul(smoothstep(-0.01, 0.01, dial.blast)).mul(smoothstep(6, 1.5, dial.blast)); };
/** Iron with the fire eternal behind it (8.73–75). Close to, it shows only through the joints of the plates; far off the
 *  joints are finer than a pixel, so the light passes to the plates themselves and the walls glow "vermilion". */
export const hotMat = new MeshBasicNodeMaterial({ fog: false });
/** The city's own plate. It ignores the fog, because the poem sees it from the far side of the marsh. */
export const cityMat = matter(0.62, 0.35, 1.2, 0.35, 1, 0.4); cityMat.fog = false;
{
  const p = positionWorld, n = mx_fractal_noise_float(p.mul(0.35).add(vec3(0, time.mul(-0.12), 0)), 2, 2, 0.5, 1).mul(0.5).add(0.6), far = smoothstep(25, 130, p.sub(cameraPosition).length());
  hotMat.colorNode = mix(color(0x4a0802), color(0xff5a1c), n.clamp(0, 1)).mul(n.mul(1.5).add(0.25)).mul(far.mul(-0.88).add(1)).add(shock(p));
  const lick = mx_fractal_noise_float(vec3(p.x.mul(0.11), p.y.mul(0.03).sub(time.mul(0.03)), p.z.mul(0.11)), 4, 2.3, 0.6, 1).mul(0.5).add(0.5);
  const height = smoothstep(30, 6, p.y).mul(0.5).add(smoothstep(46, 100, p.y).mul(0.2)).add(0.1), heat = lick.mul(height).clamp(0, 1);
  cityMat.emissiveNode = mix(color(0x140304), color(0xd8380f), heat.pow(1.5)).mul(vertexColor().rgb.x.mul(9).add(0.2)).mul(mix(float(0.12), float(0.85), far)).add(shock(p).mul(vertexColor().rgb.x).mul(0.5));
}

const lights: [number, number, number, number, number][] = [[10, 37.5, -208, 0xff9a4a, 1.5], [14, 37.5, -208, 0xff9a4a, 1.5], [-84 - WEST, 20, -322 - SEA, 0xff3a12, 5], [-45, 14, -268 - SEA, 0xff3a12, 2.2], [40, 30, -320 - SEA, 0xff3a12, 3], [-110, 34, -320 - SEA, 0xff3a12, 3], [-20, 34, -320 - SEA, 0xff3a12, 2.4]];
/** Black water. The long broken reflections are what sells the distance. */
export const waterMat = new MeshBasicNodeMaterial({ side: DoubleSide });
{
  const p = positionWorld, t = time, q = p.xz, away = p.sub(cameraPosition).length();
  /* Thick water: slow swells, a cross chop, and close to the eye the small creases that break a light into pieces. */
  const swell = mx_noise_vec3(vec3(q.x.mul(0.42).add(t.mul(0.05)), t.mul(0.2), q.y.mul(0.55))).mul(0.06), chop = mx_noise_vec3(vec3(q.x.mul(1.7).sub(t.mul(0.1)), t.mul(0.42), q.y.mul(2.6))).mul(smoothstep(110, 12, away).mul(0.07).add(0.035)), crease = mx_noise_vec3(vec3(q.x.mul(5.7), t.mul(0.8), q.y.mul(8.3))).mul(smoothstep(34, 4, away).mul(0.075));
  const field = mx_fractal_noise_float(vec3(q.x.mul(0.16), t.mul(0.015), q.y.mul(0.1)), 3, 2.1, 0.55, 1), curd = mx_noise_float(vec3(q.x.mul(1.9), 7, q.y.mul(1.9))).add(mx_noise_float(vec3(q.x.mul(6.3), 3, q.y.mul(6.3))).mul(0.45)), scum = smoothstep(0.08, 0.5, field).mul(smoothstep(-0.2, 0.22, curd));
  const wob = swell.add(chop).add(crease).mul(scum.mul(-0.8).add(1)), N = vec3(wob.x, 1, wob.z).normalize(), eye = p.sub(cameraPosition).normalize(), r = reflect(eye, N) as unknown as Node<'vec3'>;
  // Darker than perse (7.103). It gives back the reek over it, brightest low down, the dark of the cliffs above that, and one cold light.
  const graze = pow(eye.dot(N).abs().oneMinus().clamp(0, 1), 4), up = r.y.abs(), sky = mix(color(0x4a4752), color(0x0b0a10), smoothstep(0.02, 0.34, up.add(mx_noise_float(vec3(r.x.mul(5), r.z.mul(5), 1)).mul(0.05)))), moon = pow(r.dot(vec3(-0.55, 0.8, 0.2).normalize()).max(0), 60).mul(0.5);
  const silt = mix(color(0x100f0d), color(0x211e17), curd.mul(0.5).add(0.5)).mul(field.mul(0.5).add(0.8)), clean = vec3(0.0015, 0.0012, 0.0027).add(sky.mul(graze.mul(0.85).add(0.05))).add(color(0x8a88a8).mul(moon)), base = mix(clean, silt, scum.mul(0.85)).add(silt.mul(smoothstep(0.02, 0.1, scum).mul(smoothstep(0.5, 0.1, scum))).mul(0.35));
  let glow: Node<'vec3'> = vec3(0);
  const add = (at: Node<'vec3'>, c: Node<'vec3'>, tight: number, far: number) => {
    const L = at.sub(p), d = L.length(), l = L.div(d), a = vec2(r.x, r.z).normalize().sub(vec2(l.x, l.z).normalize()), dy = r.y.sub(l.y);
    glow = glow.add(c.mul(exp(a.dot(a).mul(-tight).sub(dy.mul(dy).mul(26)))).mul(exp(d.mul(-1 / far))));
  };
  for (const [x, y, z, c, k] of lights) add(vec3(x, y, z), color(c).mul(k * 0.7), 170, 150);
  add(dial.lamp, vec3(1, 0.93, 0.78).mul(dial.lampOn).mul(4), 60, 40);
  /* However many fires stand in a line, their path on the water stays below them in brightness. */ glow = glow.div(glow.x.max(glow.y).max(glow.z).mul(0.9).add(1));
  waterMat.colorNode = base.add(glow.mul(scum.mul(-0.75).add(1)).mul(smoothstep(-0.2, 0.2, cameraPosition.y)).mul(0.42));
}

/** Reek of the morass (8.12): low sheets that break over the water. */
export const mistMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
{
  const p = positionWorld, n = mx_fractal_noise_float(vec3(p.x.mul(0.045).add(time.mul(0.02)), p.y, p.z.mul(0.06).add(time.mul(0.03))), 4, 2.1, 0.55, 1), near = p.sub(cameraPosition).length(), clear = smoothstep(2, 16, p.xz.sub(dial.lamp.xz).length());
  mistMat.colorNode = mix(color(0x2c2935), color(0x5a3b34), smoothstep(-250, -430, p.z)); mistMat.opacityNode = smoothstep(-0.05, 0.55, n).mul(0.34).mul(smoothstep(3, 14, near)).mul(mix(float(1), clear, dial.lampOn)).mul(smoothstep(390, 260, p.sub(vec3(-25, 0, -190)).length()));
}
/** Water torn by the hull. It lies where it was torn, and the hull runs on through it. */
export const wakeMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
{
  const p = positionWorld, z = p.z.sub(dial.flow), n = mx_noise_float(vec3(p.x.mul(1.5), z.mul(0.14), 3)).add(mx_noise_float(vec3(p.x.mul(4), z.mul(0.4), 9)).mul(0.5)), side = p.x.sub(12).abs();
  wakeMat.colorNode = color(0x8f8b96); wakeMat.opacityNode = smoothstep(0.18, 0.7, n).mul(smoothstep(17, 4.5, side)).mul(uv().y.mul(3).clamp(0, 1)).mul(uv().y.oneMinus().mul(3).clamp(0, 1)).mul(0.36).mul(dial.run);
}
/** The mire in the drowned hull: thick, slow, and never quite still. */
export const reekMat = new MeshStandardNodeMaterial({ roughness: 0.4 });
{ const p = positionWorld, n = mx_fractal_noise_float(vec3(p.x.mul(0.8), time.mul(0.07), p.z.mul(0.8)), 4, 2.2, 0.55, 1); reekMat.colorNode = mix(color(0x0b0c08), color(0x3b3a26), smoothstep(-0.25, 0.6, n)); reekMat.roughnessNode = smoothstep(-0.2, 0.5, n).mul(0.25).add(0.62); reekMat.normalNode = normalView.add(mx_noise_vec3(vec3(p.x.mul(1.3), time.mul(0.15), p.z.mul(1.3))).mul(0.35)).normalize(); }
/** A bubble in it (7.119): a skin of the same mud, thin and pale at the rim, with one cold light on its shoulder. */
export const bubbleMat = new MeshBasicNodeMaterial();
{ const n = normalWorld, eye = positionWorld.sub(cameraPosition).normalize(), rim = pow(n.dot(eye).abs().oneMinus().clamp(0, 1), 2.2), glint = pow(reflect(eye, n).dot(vec3(-0.4, 0.88, 0.25).normalize()).max(0), 40);
  bubbleMat.colorNode = mix(color(0x17170f), color(0x2c2b1e), n.y.clamp(0, 1)).add(color(0x5d5f50).mul(rim).mul(0.55)).add(color(0xaeb8b0).mul(glint).mul(0.6)); }
/** Boiling water in the gully. */
export const spillMat = new MeshStandardNodeMaterial({ roughness: 0.62, side: DoubleSide });
{ const u = uv(), n = mx_fractal_noise_float(vec3(u.x.mul(75).sub(time.mul(2.6)), u.y.mul(16), time.mul(0.4)), 4, 2.3, 0.62, 1); spillMat.colorNode = mix(color(0x08070c), color(0x5c5966), smoothstep(0.12, 0.75, n)); spillMat.normalNode = normalView.add(mx_noise_vec3(vec3(u.x.mul(150).sub(time.mul(5)), u.y.mul(20), time)).mul(0.5)).normalize(); }

export const flameMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false });
{
  const y = positionGeometry.y, k = y.mul(y), t = time.mul(3.2).add(positionWorld.x.mul(0.7)); flameMat.positionNode = positionLocal.add(vec3(mx_noise_float(vec3(t, y.mul(1.6).sub(t), 1)).mul(k).mul(0.42), 0, mx_noise_float(vec3(4, y.mul(1.6).sub(t), t)).mul(k).mul(0.42)));
  flameMat.colorNode = mix(color(0xffa648), color(0xe02a04), smoothstep(0, 0.9, y)).mul(mx_noise_float(vec3(t, y.mul(3).sub(t.mul(1.4)), 5)).mul(0.5).add(0.72)); flameMat.opacityNode = smoothstep(1.55, 0.2, y).mul(0.8).mul(smoothstep(90, 150, positionWorld.sub(cameraPosition).length()));
}
/** The glow of the city on the reek above it. */
export const hazeMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending });
{ const u = uv(), n = mx_fractal_noise_float(vec3(u.x.mul(14), u.y.mul(3).sub(time.mul(0.03)), 2), 3, 2, 0.55, 1).mul(0.5).add(0.6); hazeMat.colorNode = color(0xb02a10).mul(n); hazeMat.opacityNode = pow(u.y.oneMinus(), 2.2).mul(smoothstep(0, 0.45, u.x)).mul(smoothstep(1, 0.55, u.x)).mul(0.5); }
/** Light standing in the open gate. */
export const beyondMat = new MeshBasicNodeMaterial({ fog: false });
{ const p = positionWorld, n = mx_fractal_noise_float(vec3(p.x.mul(0.3), p.y.mul(0.2).sub(time.mul(0.35)), 1), 3, 2, 0.5, 1).mul(0.5).add(0.6); beyondMat.colorNode = mix(color(0xff7a2a), color(0x5a0c03), smoothstep(2, 17, p.y)).mul(n.mul(1.6)).add(color(0xffe3b0).mul(n.mul(0.5).add(0.7)).mul(exp(dial.blast.max(0).mul(-0.28))).mul(smoothstep(-0.01, 0.01, dial.blast)).mul(3.2)); }

/** The thousand on the wall (8.82): shapes with a coal where the eyes would be. They drop out of sight when the messenger comes. */
export const hostMat = new MeshBasicNodeMaterial({ vertexColors: true, fog: false });
{
  // The light opens them where they stand, one after another outward from him, and nothing falls.
  const h = hash(instanceIndex), t = time.mul(h.add(0.6)).add(h.mul(40)), d = positionLocal.sub(vec3(-84, 24, -321)).length(), gone = smoothstep(0, 5, dial.reach.sub(d).sub(h.mul(9))), k = gone.toVarying(), n = mx_noise_float(positionGeometry.mul(7).add(h.toVarying().mul(30))).mul(0.5).add(0.5);
  hostMat.positionNode = positionLocal.add(vec3(sin(t).mul(positionGeometry.y).mul(0.07), max(sin(t.mul(1.7)), 0).mul(0.18).add(gone.mul(gone).mul(positionGeometry.y.mul(0.9).add(0.4))), 0));
  hostMat.maskNode = k.mul(1.3).lessThan(n.add(0.28)); hostMat.colorNode = vertexColor().rgb.add(mix(color(0xffb45a), color(0xfff1cc), k).mul(smoothstep(0, 0.35, k)).mul(8));
}
/** The one light in Hell that is not fire. */
export const graceMat = new MeshBasicNodeMaterial({ fog: false });
{ const side = normalWorld.dot(vec3(-0.45, 0.75, 0.48)).mul(0.5).add(0.5), rim = pow(normalWorld.dot(positionWorld.sub(cameraPosition).normalize()).abs().oneMinus(), 2.2); graceMat.colorNode = mix(color(0x4d4538), color(0xe8dcc4), side.mul(side)).add(color(0xfff0d2).mul(rim).mul(0.55)); }
export const haloMat = new SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending });
{ const d = uv().sub(0.5).length().mul(2); haloMat.colorNode = color(0xffe6bd); haloMat.opacityNode = pow(d.oneMinus().clamp(0, 1), 3).mul(smoothstep(0.35, 0.6, uv().y)).mul(0.2); }   // Gone by his feet, or the water cuts it in a hard line.
export const ringMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending });
{ const d = uv().sub(0.5).length().mul(2), w = sin(d.mul(26).sub(time.mul(5))); ringMat.colorNode = color(0xfff0d4); ringMat.opacityNode = smoothstep(0.1, 1, w).mul(pow(d.oneMinus().clamp(0, 1), 1.8)).mul(0.26); }
/** The three over the gate, when the light reaches them. */
function dissolve(m: MeshStandardNodeMaterial) { const n = mx_noise_float(positionGeometry.mul(8)).mul(0.5).add(0.5).add(positionGeometry.y.mul(0.12)), k = dial.undone.mul(1.45); m.maskNode = k.lessThan(n.add(0.2)); m.emissiveNode = mix(color(0xffa040), color(0xfff0cc), smoothstep(0.3, 0, n.add(0.2).sub(k))).mul(smoothstep(0.45, 0, n.add(0.2).sub(k))).mul(smoothstep(0, 0.1, k)).mul(5); }
/** Snakes for hair. */
export const furyMat = bodyMat.clone();
{ const p = positionGeometry, k = smoothstep(1.72, 2.6, p.y.add(vec2(p.x, p.z).length().mul(0.8))), t = time.mul(2.2).add(positionWorld.x); furyMat.positionNode = positionLocal.add(vec3(sin(t.add(p.y.mul(7))), sin(t.mul(1.3).add(p.x.mul(8))), sin(t.mul(0.8).add(p.y.mul(6)))).mul(k).mul(0.1)); dissolve(furyMat); }
/** What the sullen see when they look up and out. */
export const murkMat = new MeshBasicNodeMaterial({ side: BackSide, fog: false }); murkMat.colorNode = mix(color(0x040605), color(0x18211d), smoothstep(-9, 0, positionWorld.y));

let gored: MeshStandardNodeMaterial | null = null;
/** The Furies' cloth, "stained with blood" (9.38): black wool, wet red down the front of it. */
export function gore(from: MeshStandardMaterial): MeshStandardNodeMaterial {
  if (gored) return gored; const m = gored = new MeshStandardNodeMaterial({ side: DoubleSide, normalMap: from.normalMap }), p = positionGeometry, run = mx_noise_float(vec3(p.x.mul(9), p.y.mul(1.3), p.z.mul(9))).add(mx_noise_float(p.mul(3.1)).mul(0.8)), wet = smoothstep(-0.05, 0.4, run.add(p.y.mul(0.35)).sub(0.3)), wool = texture(from.map!, uv()).rgb;
  m.colorNode = mix(wool.mul(vec3(0.07, 0.055, 0.055)), vec3(0.055, 0.002, 0.0015), wet).mul(vertexColor().r.mul(0.99).add(0.01)); m.roughnessNode = mix(float(0.95), float(0.62), wet); dissolve(m); return m;
}
