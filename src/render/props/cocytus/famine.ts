import { type Camera, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry, type PerspectiveCamera } from 'three/webgpu';
import { abs, color, float, floor, fract, length, max, min, mix, mx_noise_float, positionLocal, smoothstep, uniform, uv, vec2, vec3 } from 'three/tsl';
import { MEW } from '../../../levels/cocytus/plan.ts';
import scenes, { FAMINE } from '../../../story/cocytus.ts';
type N = any; // eslint-disable-line @typescript-eslint/no-explicit-any
/** The prison of Famine (33.22–75). One room, one slit, one patch of light on a wall, and the shadows of five who sit in it.
 *  What happens is told by which shadows are still upright. Nothing else is ever shown. */
export function famine(): Group {
  const G = new Group(), day = uniform(0), sway = uniform(0), sill = uniform(1), slide = uniform(0), up = [0, 1, 2, 3, 4].map(() => uniform(1));
  const u: N = uv(), stones = (w: number, h: number): N => { const p: N = vec2(u.x.mul(w), u.y.mul(h)), row = floor(p.y.div(0.42)), c = vec2(fract(p.x.div(0.9).add(row.mul(0.5))), fract(p.y.div(0.42))), j = smoothstep(0, 0.035, c.x).mul(smoothstep(0, 0.035, c.x.oneMinus())).mul(smoothstep(0, 0.07, c.y)).mul(smoothstep(0, 0.07, c.y.oneMinus())), t = mx_noise_float(vec3(floor(p.x.div(0.9).add(row.mul(0.5))).mul(5.1), row.mul(3.7), 0)).mul(0.22), g = mx_noise_float(vec3(p.x, p.y, 0).mul(5)).mul(0.14).add(mx_noise_float(vec3(p.x, p.y, 2).mul(17)).mul(0.1)); return j.mul(0.6).add(0.4).mul(t.add(g).add(0.75)); };
  const panel = (w: number, h: number, c: N, x: number, y: number, z: number, rx = 0, ry = 0) => { const m = new MeshBasicNodeMaterial(); m.colorNode = c; m.fog = false; const o = new Mesh(new PlaneGeometry(w, h), m); o.position.set(MEW.x + x, MEW.y + y, MEW.z + z); o.rotation.set(rx, ry, 0); G.add(o); return o; };
  const dark = color(0x07090d), lit = color(0x8d8f86);
  // The wall that takes the light: x -2.7..2.7, y 0..5.
  const px: N = u.x.sub(0.5).mul(5.4), py: N = u.y.mul(5), ell = (cx: N, cy: N, rx: N, ry: N): N => length(vec2(px.sub(cx).div(rx), py.sub(cy).div(ry))).sub(1).mul(min(rx, ry)), soft = (d: N, k = 0.09): N => smoothstep(k, -k * 0.4, d);
  let shadow: N = float(0);
  const sit: [number, number][] = [[-1.42, 0.92], [-0.72, 0.8], [0.02, 1.16], [0.8, 0.86], [1.45, 0.76]]; // the father in the middle is the tallest
  sit.forEach(([x, s], i) => { const k: N = up[i], fall: N = k.oneMinus(), cx: N = float(x).add(sway.mul(0.02 * (i - 2))), side = i < 2 ? 1 : -1; // knees drawn up, head sunk toward the father
    const back = ell(cx, float(0.2).add(k.mul(0.36 * s)), float(0.235 * s).add(fall.mul(0.42)), float(0.13).add(k.mul(0.56 * s))), knees = ell(cx.add(0.2 * side * s), float(0.16).add(k.mul(0.26 * s)), float(0.17 * s).add(fall.mul(0.2)), float(0.12).add(k.mul(0.34 * s))), headD = ell(cx.add(0.07 * side).add(fall.mul(0.62 * side)), float(0.16).add(k.mul(1.12 * s)), float(0.125 * s + 0.015), float(0.16 * s + 0.015));
    shadow = max(shadow, max(max(soft(back, 0.05), soft(knees, 0.07)), soft(headD, 0.04)).mul(k.mul(0.45).add(0.55))); });
  const skew: N = px.sub(slide).sub(py.sub(1.3).mul(0.16)), beam: N = smoothstep(2.25, 1.7, abs(skew)).mul(smoothstep(2.75, 2.2, py)).mul(smoothstep(0.02, 0.35, py)).mul(day), slitD: N = max(abs(px).sub(0.13), abs(py.sub(4.05)).sub(0.42)), sky: N = mix(color(0x3f5a78), color(0xcfdbe6), smoothstep(0.13, 0.07, length(vec2(px.add(0.02), py.sub(4.2)))));
  const wall: N = mix(dark, lit, beam.mul(shadow.mul(0.93).oneMinus()).add(0.045)).mul(stones(5.4, 5));
  panel(5.4, 5, mix(wall.add(color(0x8fb0d0).mul(smoothstep(0.55, 0, slitD)).mul(0.1)), sky.mul(day.mul(0.75).add(0.25)), smoothstep(0.015, -0.015, slitD)), 0, 2.5, -3);
  for (const s of [-1, 1]) panel(7, 5, mix(dark, lit, day.mul(0.05).add(0.02)).mul(stones(7, 5)), s * 2.7, 2.5, 0, 0, -s * Math.PI / 2);
  panel(5.4, 7, mix(dark, lit, float(0.02)).mul(stones(5.4, 7)), 0, 5, 0, Math.PI / 2);
  const fl: N = positionLocal; panel(5.4, 7, mix(dark, lit, smoothstep(1.9, 0.6, abs(fl.x.sub(slide))).mul(smoothstep(3.4, 1.2, fl.y)).mul(smoothstep(-1.4, 1.6, fl.y)).mul(day).mul(0.55).add(0.03)).mul(stones(5.4, 7)), 0, 0, 0, -Math.PI / 2);
  // The under door, and the line of day beneath it that goes out when it is locked.
  const dx: N = u.x.mul(5.4).sub(1.1), dy: N = u.y.mul(5), door: N = smoothstep(0.01, -0.01, max(abs(dx).sub(0.55), abs(dy.sub(1)).sub(1))), plank: N = smoothstep(0, 0.05, fract(dx.mul(4.5))).mul(0.7).add(0.3).mul(mx_noise_float(vec3(dx.mul(14), dy.mul(1.2), 0)).mul(0.3).add(0.8)), bar: N = smoothstep(0.075, 0.055, min(abs(dy.sub(0.45)), abs(dy.sub(1.6)))).mul(0.5), under: N = smoothstep(0.05, 0.0, dy).mul(smoothstep(0.55, 0.45, abs(dx)));
  const back: N = mix(mix(color(0x0d1117), color(0x39424c), 0.35).mul(stones(5.4, 5)), mix(color(0x241d18), color(0x0c0d10), bar.mul(2)).mul(plank).mul(1.5), door);
  panel(5.4, 5, back.add(color(0xffd9a0).mul(under.mul(sill)).mul(2)).add(color(0xffd9a0).mul(smoothstep(0.6, 0, dy)).mul(smoothstep(1, 0.2, abs(dx))).mul(sill).mul(0.12)), 0, 2.5, 3, 0, Math.PI);
  let cam: Camera | null = null; const eye = new Mesh(new PlaneGeometry(0.001, 0.001), new MeshBasicNodeMaterial()); eye.frustumCulled = false; eye.onBeforeRender = (_r, _s, c) => { if ((c as PerspectiveCamera).isPerspectiveCamera) cam = c; }; G.add(eye);
  const shots = scenes.find(s => s.id === 'cocytus-ugolino')!.shots;
  // [shadows upright, light, where the patch has crept to]
  const state: Record<number, [number[], number, number]> = { [FAMINE.first]: [[1, 1, 1, 1, 1], 0.35, 0.3], [FAMINE.door]: [[1, 1, 1, 1, 1], 0.5, 0], [FAMINE.five]: [[1, 1, 1, 1, 1], 1, 0], [FAMINE.asks]: [[1, 1.18, 1, 1, 1], 0.95, 0.12], [FAMINE.silent]: [[0.94, 0.96, 0.97, 0.95, 0.94], 0.8, 0.5], [FAMINE.gaddo]: [[0.9, 0.9, 0.94, 0, 0.9], 0.75, 0.35], [FAMINE.three]: [[0, 0, 0.88, 0, 0], 0.62, 0.15], [FAMINE.empty]: [[0, 0, 0.4, 0, 0], 0.6, 0], [FAMINE.dark]: [[0, 0, 0.3, 0, 0], 0.5, 0] };
  G.userData.tick = (time: number) => {
    G.visible = true; if (!cam) return; const c = cam.position; if (Math.abs(c.x - MEW.x) > 30) return; sway.value = Math.sin(time * 0.7);
    let bi = FAMINE.first, bu = 0, bd = 9; for (const k of Object.keys(state)) { const s = shots[+k], f = s.from, t = s.to ?? f, dx = t.x - f.x, dy = t.y - f.y, dz = t.z - f.z, w = Math.max(0, Math.min(1, ((c.x - f.x) * dx + (c.y - f.y) * dy + (c.z - f.z) * dz) / (dx * dx + dy * dy + dz * dz || 1))), d = Math.hypot(c.x - f.x - dx * w, c.y - f.y - dy * w, c.z - f.z - dz * w); if (d < bd) { bd = d; bi = +k; bu = w; } }
    const [k, l, x] = state[bi]; k.forEach((v, i) => { up[i].value = v; }); day.value = bi === FAMINE.dark ? l * (1 - bu) ** 2 : l; slide.value = x + (bu - 0.5) * 0.12; sill.value = bi === FAMINE.door ? (bu < 0.45 ? 1 : 0) : 0;
  };
  return G;
}
