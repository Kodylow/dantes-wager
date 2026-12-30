import { BackSide, Group, Mesh, MeshBasicNodeMaterial, SphereGeometry, type MeshStandardNodeMaterial, type Object3D, type Texture, type Vector3 } from 'three/webgpu';
import { P, Y } from '../../../levels/violence/places.ts';
import { FOOT, STACKS } from '../../../levels/violence/brink.ts';
import { ramp } from '../../elements/gpu.ts';
import { tsl, type N } from '../../post/nodes.ts';
import { readScan } from '../../skins/scans.ts';
import { Copies, dress, has, joined, stood } from '../pieces.ts';
import { noise, stand } from './scan.ts';
import { ember, U } from './sand/light.ts';
const { abs, attribute, cameraPosition, cameraViewMatrix, dot, float, mix, normalMap, normalWorldGeometry, positionWorld, sqrt, texture, uniform, uv, vec2, vec3, vec4 } = tsl;

/*
 * The edge of the abyss: "the margin, which of stone encloses the sand" (17.24), and before it the great well, "all of stone and of an iron colour, as is
 * the circle that around it turns" (18.2-3). Behind him everything burns; before him is nothing but cold air. Rock and light are made by
 * tools/places/violence.py and violence_floor.py from the sim's own boxes. The nests and the foot of clay (14.110) are ours.
 */
const A = { time: uniform(0), /** How much of the picture's sky is the well's. */ open: uniform(0) };
/** Cold comes down the well; warmth comes from behind, off the sand. */
const lit = (base: N, cold: N, fire: N): N => base.mul(cold.mul(cold).max(0.03).mul(vec3(0.4, 0.58, 0.94))).add(base.mul(fire.mul(fire)).mul(vec3(1, 0.34, 0.085)).mul(U.flicker).mul(1.15));
const rough = (w: N, k: N, slow: N, size: number): N => readScan('rock', w, k.div(k.x.add(k.y).add(k.z).max(1e-4)), slow, size);

/** Living rock, split into slabs. Dry and dusted with ash and embers on the side of the sand; black and wet where the breath of the well strikes it; and the red stream over it, as wide as it likes. */
function floor(m: MeshStandardNodeMaterial, map: Texture) {
  map.anisotropy = 8; const w = positionWorld, p = w.xz.toVar(), B = attribute('color', 'vec4'), at = vec2(p.x.add(35).div(70), p.y.add(552).div(-20)), h = texture(map, at), s = h.xy.sub(0.5).mul(2), crack = h.z;
  const slow = noise(p.mul(0.023)), mid = noise(p.mul(0.083)), fine = noise(p.mul(0.31)), q = rough(w, vec3(0, 1, 0), slow.r, 2.3), eye = w.distance(cameraPosition), t = A.time;
  const cold = ramp(-557, -571, p.y.add(mid.r.sub(0.5).mul(9))), dust = ramp(-559.5, -551.5, p.y.add(mid.g.sub(0.5).mul(7))).mul(ramp(0.25, 0.75, fine.r.add(crack.mul(0.6)))).max(crack.mul(ramp(-568, -554, p.y)).mul(0.9)).clamp(0, 1);
  const rag = mid.b.sub(0.5).mul(2.2).add(fine.g.sub(0.5).mul(0.8)).sub(crack.mul(0.8)), bank = abs(p.x.sub(P.brook)).add(rag).sub(1.25).toVar(), blood = ramp(0.1, -0.12, bank), shore = ramp(1.5, 0, bank);
  let base: N = q.c.mul(mix(vec3(0.115, 0.108, 0.108), vec3(0.2, 0.19, 0.188), slow.g.mul(1.5).sub(0.25).clamp(0, 1))).mul(fine.b.mul(0.5).add(0.72)); base = base.mul(crack.mul(-0.75).add(1)); base = mix(base, base.mul(vec3(0.36, 0.42, 0.5)), cold);
  base = mix(base, vec3(0.13, 0.082, 0.05).mul(q.c.r.mul(0.5).add(0.6)), dust.mul(0.8)); base = mix(base, vec3(0.05, 0.007, 0.005), shore.mul(0.85)); base = mix(base, vec3(0.05, 0.0028, 0.0016), blood);
  const flow = noise(vec2(p.x.mul(0.35), p.y.mul(0.13).add(t.mul(0.13)))).rg.sub(0.5).add(noise(vec2(p.x.mul(1), p.y.mul(0.43).add(t.mul(0.26)))).gr.sub(0.5).mul(0.6));
  let n: N = vec3(s.x.negate(), 1, s.y).mul(vec3(1.1, 1, 1.1)).sub(vec3(q.g.x, 0, q.g.z).mul(ramp(18, 3, eye).mul(0.5).add(0.2))); n = mix(n, vec3(flow.x.mul(0.22), 1, flow.y.mul(0.22)), blood.mul(0.92)).normalize();
  const film = cold.mul(ramp(0.3, 0.62, mid.g.mul(0.6).add(fine.r.mul(0.45)))); m.colorNode = base; m.roughnessNode = mix(mix(q.r.mul(0.25).add(0.62), float(0.24), film.mul(crack.mul(0.5).add(0.5)).mul(0.9)), float(0.12), blood.max(shore.mul(0.6))); m.normalNode = cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize(); m.aoNode = float(0.25);
  // Embers that have blown over the edge lie in the cracks nearest the sand and breathe.
  const live = ramp(0.55, 0.95, noise(p.mul(1.9)).a.mul(0.6).add(noise(p.mul(0.2).add(t.mul(0.02))).r.mul(0.55))).mul(crack.mul(0.8).add(0.05)).mul(ramp(-561, -552.5, p.y)).mul(shore.oneMinus());
  m.emissiveNode = lit(base, B.rgb, B.a).add(ember(live.mul(1.1)).mul(0.5)).add(vec3(0.12, 0.008, 0.002).mul(blood).mul(ramp(0.55, 0.8, flow.x.add(0.5))));
}
/** Under the edge the rock is of an iron colour too, wet, with dark runs down it: only the tops are dusted pale. */
const face = (base: N, rough: N, w: N): [N, N] => {
  const steep = ramp(0.62, 0.3, normalWorldGeometry.y).mul(ramp(Y.verge + 6, Y.verge - 0.6, w.y).mul(0.35).add(0.65)), run = ramp(0.35, 0.75, noise(vec2(w.x.add(w.z).mul(0.21), w.y.mul(0.017))).r), l = dot(base, vec3(0.3, 0.59, 0.11));
  return [mix(base, vec3(l).mul(vec3(0.3, 0.335, 0.4)).mul(run.mul(-0.55).add(1)), steep), mix(rough, mix(float(0.75), float(0.42), run), steep)];
};
/** Walls of the well. The scan gives their form, a second reading of it their grain; far off they are only shapes in blue air. */
function iron(m: MeshStandardNodeMaterial, c: Texture, nr: Texture) {
  const w = positionWorld, B = attribute('color', 'vec4'), u = uv(), n0 = texture(nr, u), u2 = u.mul(4.7).add(vec2(0.31, 0.17)), n1 = texture(nr, u2), eye = w.distance(cameraPosition), near = ramp(150, 30, eye), slow = noise(w.xz.add(w.y.mul(0.6)).mul(0.011)), run = ramp(0.45, 0.8, noise(vec2(w.x.add(w.z).mul(0.09), w.y.mul(0.008))).r).mul(ramp(0.7, 0.2, normalWorldGeometry.y));
  const lum = (v: N): N => dot(v, vec3(0.3, 0.59, 0.11)), c0 = texture(c, u).rgb, g = lum(texture(c, u2).rgb), base = mix(vec3(lum(c0)), c0, 0.35).mul(vec3(0.32, 0.335, 0.37)).mul(mix(float(1), g.div(0.32).clamp(0.4, 1.7), near.mul(0.8))).mul(slow.g.mul(0.8).add(0.6)).mul(run.mul(-0.5).add(1));
  const s = n0.xy.mul(2).sub(1).mul(1.2).add(n1.xy.mul(2).sub(1).mul(near).mul(0.9)); m.normalNode = normalMap(vec3(s, sqrt(float(1).sub(dot(s, s).min(0.9)))).normalize().mul(0.5).add(0.5)); m.colorNode = base; m.roughnessNode = mix(n0.z.mul(0.4).add(0.55), float(0.5), run).clamp(0.45, 1); m.aoNode = float(0.15); m.emissiveNode = lit(base, B.rgb, B.a);
}
/** Cold light stands over the well and falls down it. Behind, the smoke of the plain is still red. */
function sky(): Mesh {
  const m = new MeshBasicNodeMaterial(); m.fog = false; m.side = BackSide; m.transparent = true; m.depthWrite = false; const v = positionWorld.sub(cameraPosition).normalize(), t = A.time, q = vec2(v.x, v.z.add(v.y.mul(0.8))), a = noise(q.mul(0.24).add(vec2(t.mul(0.0009), t.mul(-0.0006)))), b = noise(q.mul(vec2(0.7, 0.95)).add(vec2(t.mul(-0.0014), a.g.mul(0.3)))), h = a.r.mul(0.65).add(b.r.mul(0.45));
  const gap = ramp(0.55, 1, dot(v, vec3(0.42, 0.66, -0.62).normalize()).add(h.sub(0.5).mul(0.5))), cold = mix(vec3(0.0035, 0.005, 0.0085), vec3(0.03, 0.043, 0.066), ramp(0.3, 0.8, h).mul(ramp(-0.1, 0.5, v.y))).add(vec3(0.1, 0.145, 0.21).mul(gap.mul(gap)).mul(ramp(0.25, 0.7, h).mul(0.7).add(0.3)));
  const warm = mix(vec3(0.012, 0.008, 0.01), vec3(0.17, 0.047, 0.012), ramp(0.3, 0.85, h).mul(ramp(0.5, -0.02, v.y))); m.colorNode = mix(cold, warm, ramp(-0.1, 0.6, v.z)); m.opacityNode = A.open; const o = new Mesh(new SphereGeometry(420, 32, 20), m); o.name = m.name = 'violence:well'; o.renderOrder = -4; o.frustumCulled = false; return o;
}
export function brink(boxes: () => Object3D): Group {
  const o = new Group(), dome = sky(); o.add(dome);
  const built = stand('brink', { floor: (m, T) => floor(m, T('brink-floor')), cliff: (m, T) => iron(m, T('cliff-c'), T('cliff-n')) }, (base, cold, fire) => lit(base, cold, fire), Y.verge - 9, ['brink-floor'], face, ['cliff'], false);
  o.add(built.root); o.userData.ready = built.ready.catch(e => { console.error('the brink could not be fetched; its boxes stand in', e); o.add(boxes()); });
  if (has('foot', 'nest')) {
    o.add(new Copies('nest', STACKS.filter(s => s[0].startsWith('nest')).map(([, x, up, z], i) => stood('nest', [x + 0.4, Y.verge + up - 0.06, z - 1.1], [6, 0.8, 5.4], i * 2.1)), { grey: 0.2, tint: [1.5, 1.4, 1.3] }, 18));
    const clay = new Mesh(joined('foot', [stood('foot', [FOOT.x, Y.verge - 0.25, FOOT.z], [2.5, 10.4, 9.6], FOOT.yaw, false, [0, 0.05])]), dress('foot', { grey: 0.25, tint: [0.8, 0.74, 0.72], foot: 1.4, grain: 1.1 })); clay.castShadow = clay.receiveShadow = true; clay.name = 'foot of clay'; o.add(clay);
  }
  // The last of the fire, all along the edge of the sand: flames behind whoever fights here, and light on them.
  const fires = Array.from({ length: 22 }, (_, i) => { const h = Math.abs(Math.sin(i * 91.7) * 437.5) % 1, x = -58 + i * 5.4 + h * 2.6, q = new Group(); q.position.set(x, Y.sand, -549.4 + h * 1.6); const f = q.userData.fire = { size: 1.1 + h * 1.2, power: 0 }; o.add(q); return { f, on: Math.abs(x - P.brook) > 4 }; });
  o.userData.tick = ((t: number, _dt: number, _sim: unknown, eye: Vector3) => {
    o.visible = eye.z < -505; for (const { f, on } of fires) f.power = on && eye.z < -536 && eye.y > -60 ? 1 : 0; if (!o.visible) return; built.light(o); A.time.value = t % 4096; A.open.value = Math.min(1, Math.max(0, (-520 - eye.z) / 14)); dome.visible = A.open.value > 0; dome.position.copy(eye);
    built.within(eye, eye.z > -540 ? 70 : 400);
  }) as never; return o;
}

