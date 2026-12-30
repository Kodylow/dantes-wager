import { BackSide, Group, InstancedBufferAttribute, InstancedMesh, Mesh, Matrix4, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, SphereGeometry, Vector3, Vector4, type Object3D, type Texture } from 'three/webgpu';
import level, { HEADS, MATTER as OF } from '../../../../levels/violence.ts';
import { QUAY, Y } from '../../../../levels/violence/places.ts';
import type { Sim } from '../../../../sim/sim.ts';
import { chance, ramp } from '../../../elements/gpu.ts';
import { field, liquidAt } from '../../../elements/field.ts';
import { sceneDistance } from '../../../elements/screen.ts';
import { camRight, drawn, glaze } from '../../../fx/env.ts';
import { readScan } from '../../../skins/scans.ts';
import { tsl, type N } from '../../../post/nodes.ts';
import { card, noise, stand } from '../scan.ts';
const { abs, atan, attribute, cameraPosition, cameraViewMatrix, dot, exp, float, floor, fract, instanceIndex, max, min, mix, normalWorld, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, pow, reflect, select, step, texture, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } = tsl;

/*
 * Phlegethon, "the river of blood, within which boiling is whoe'er by violence doth injure others" (12.47-48). Two lights: the cold one that
 * comes down the shaft of Hell, and the fire of the burning sand, far off beyond the wood, on the smoke over it and down the whole length of
 * the river. The blood is black until it gives one of them back.
 */
const U = { time: uniform(0), shut: uniform(1), flicker: uniform(1) }, NEAR = -199;
/** Everything that stands in the river: middle, half width and half depth; and how high it comes out. */
export const STAND = level.solids.filter(s => s.c.z < -200 && s.c.z > -292 && ['king', 'masonry'].includes(OF.get(s.id)!) && s.c.y + s.h.y > Y.blood - 0.1), boxes = uniformArray(STAND.map(s => new Vector4(s.c.x, s.c.z, s.h.x, s.h.z)), 'vec4') as N, tops = uniformArray(STAND.map(s => s.c.y + s.h.y), 'float') as N;

/** Hell as the river sees it, along a direction: cold smoke above, and low in the north the glow of the burning sand. */
const heaven = (v: N, fine: boolean): N => {
  const north = ramp(-0.35, 1, v.z.negate()), up = v.y.max(0.02), p = cameraPosition.xz.add(v.xz.mul(float(62).div(up))), a = noise(p.mul(0.0019).add(U.time.mul(0.0006))), h = fine ? a.r.mul(0.6).add(noise(p.mul(0.0061).sub(U.time.mul(0.0014)).add(a.g.mul(0.1))).r.mul(0.5)) : a.r.mul(1.1);
  const roof = mix(vec3(0.009, 0.011, 0.017), vec3(0.034, 0.036, 0.046), ramp(0.25, 1, h)).add(vec3(0.11, 0.019, 0.006).mul(ramp(0.3, 1.05, h)).mul(north.mul(0.95).add(0.05)));
  const q = vec2(atan(v.x, v.z.negate()).mul(0.7), v.y), s = noise(vec2(q.x.mul(0.31).add(U.time.mul(0.0009)), q.y.mul(1.5).sub(U.time.mul(0.0012)))), bank = fine ? s.r.mul(0.65).add(noise(vec2(q.x.mul(0.93), q.y.mul(2.9).sub(U.time.mul(0.003)))).r.mul(0.45)) : s.r.mul(1.1);
  const low = mix(vec3(0.02, 0.014, 0.016), vec3(0.4, 0.072, 0.013), north.mul(north).mul(ramp(0.3, -0.03, v.y.add(bank.sub(0.55).mul(0.3))))).mul(bank.mul(0.8).add(0.5)); return mix(low, roof, ramp(0.06, 0.34, v.y));
};
const baked = (base: N, cold: N, fire: N, _w: N): N => { const seen = fire.mul(fire).mul(0.5); return base.mul(cold.mul(cold).mul(vec3(0.74, 0.86, 1.1)).mul(0.85).add(vec3(1, 0.26, 0.07).mul(seen.mul(2.6)).mul(U.flicker))); };
/** What the river has done to stone: a dark wet skin of it as high as the swell throws, and runs drying above that. */
const stain = (base: N, rough: N, w: N): [N, N] => {
  const up = w.y.sub(Y.blood), wave = noise(vec2(w.x.add(w.z).mul(0.09), U.time.mul(0.013))).r.mul(0.35), wet = ramp(0.55, 0.12, up.sub(wave).sub(noise(w.xz.mul(0.37)).g.mul(0.35))).mul(step(w.z, NEAR + 3)), run = ramp(0.42, 0.72, noise(vec2(w.x.add(w.z.mul(0.8)).mul(0.43), w.y.mul(0.035))).r).mul(ramp(2.6, 0.3, up)).mul(step(w.z, NEAR + 3)).mul(0.85), k = max(wet, run);
  return [mix(base, vec3(0.05, 0.0045, 0.0035), k), mix(rough, float(0.16), wet).toVar()];
};

/** Distance from `p` to the nearest thing that stands in the river. */
const ashore = (p: N): N => { let d: N = float(99); for (let i = 0; i < STAND.length; i++) { const b = boxes.element(i), q = abs(p.sub(b.xy)).sub(b.zw); d = min(d, tsl.length(q.max(0)).add(max(q.x, q.y).min(0))); } return d; };
/** Bubbles, each square of the lattice blowing one, letting it stand, and bursting it into a ring: x, y slope, z height, w how lately it burst. */
const boil = (p: N, size: number, layer: number): N => {
  const cell = floor(p.div(size)), r = chance(cell, layer), t = U.time.mul(r.mul(0.35).add(0.28)).add(r.mul(19)), turn = floor(t).mod(53), a = fract(t), c = cell.add(vec2(chance(cell.add(turn), layer + 3), chance(cell.add(turn), layer + 7)).mul(0.44).add(0.28)).mul(size), o = p.sub(c), d = tsl.length(o).max(0.001), full = size * 0.24, big = chance(cell.add(turn), layer + 11).mul(0.75).add(0.25).mul(full), R = big.mul(ramp(0, 0.55, a)).mul(step(a, 0.62)).max(0.001);
  const x = d.div(R), dome = step(x, 1).mul(step(a, 0.62)), slope = x.mul(dome).mul(1.35), ring = step(0.62, a).mul(ramp(1, 0.66, a)), rd = d.sub(a.sub(0.62).mul(size * 1.05)).div(size * 0.045), wave = exp(rd.mul(rd).negate()).mul(ring), dir = o.div(d);
  return vec4(dir.mul(slope.add(wave.mul(rd).mul(-0.9))), dome, wave);
};
function blood(m: MeshStandardNodeMaterial) {
  const w = positionWorld, p = w.xz.toVar(), eye = w.distance(cameraPosition).toVar(), t = U.time, near = ramp(38, 5, eye), slow = noise(p.mul(0.013).add(vec2(t.mul(0.0011), 0)));
  const layer = (f: number, x: number, z: number, k: number, r = 0.0): N => { const q = noise(vec2(p.x.mul(1 - r).sub(p.y.mul(r)), p.y.mul(1 - r).add(p.x.mul(r))).mul(f).add(vec2(t.mul(x), t.mul(z)))); return vec2(q.r.sub(0.5), q.g.sub(0.5)).mul(k); };
  const far = ramp(120, 20, eye).mul(0.75).add(0.25), e = 0.1, ripple = vec2(liquidAt(p.add(vec2(e, 0))).x.sub(liquidAt(p.sub(vec2(e, 0))).x), liquidAt(p.add(vec2(0, e))).x.sub(liquidAt(p.sub(vec2(0, e))).x)).div(e * 2);
  const shore = ashore(p).min(float(NEAR).sub(p.y).add(noise(vec2(p.x.mul(0.05), 0.3)).r.sub(0.5).mul(2.2)).max(0.0)).toVar(), hell = ramp(8, 2.5, tsl.length(p.sub(vec2(-31, QUAY.z)).mul(vec2(1, 0.75)))), fierce = ramp(0.4, 0.68, slow.r.mul(0.6).add(noise(p.mul(0.047).sub(t.mul(0.002))).g.mul(0.5))).max(ramp(1.8, 0.2, shore).mul(0.7)).max(hell);
  const b1 = boil(p, 1.9, 0).toVar(), b2 = boil(p.add(0.71), 0.83, 1).toVar(), b3 = boil(p.add(3.3), 0.31, 2).toVar(), k1 = fierce.mul(step(chance(floor(p.div(1.9)), 21), 0.62)), k2 = fierce.mul(ramp(60, 25, eye)), k3 = fierce.mul(ramp(16, 6, eye)).mul(step(chance(floor(p.add(3.3).div(0.31)), 23), 0.3)).mul(ramp(0.5, 0.62, noise(p.mul(0.23).add(t.mul(0.003))).r));
  const waves = layer(0.021, 0.004, 0.003, 0.16).add(layer(0.067, -0.009, 0.007, 0.2, 0.3)).add(layer(0.21, 0.02, -0.024, 0.18, 0.62).mul(far)).add(layer(0.7, -0.05, -0.04, 0.13, 0.45).mul(near)), slope = waves.mul(1.25).add(ripple.mul(0.9)).add(b1.xy.mul(k1)).add(b2.xy.mul(k2)).add(b3.xy.mul(k3).mul(0.7)).toVar();
  const n = vec3(slope.x, 1, slope.y).normalize().toVar(), V = w.sub(cameraPosition).normalize().toVar(), R0 = reflect(V, n), R = vec3(R0.x, abs(R0.y).max(0.01), R0.z).normalize().toVar(), fres = float(0.035).add(float(0.965).mul(pow(float(1).sub(dot(n, V.negate()).clamp(0, 1)), 5))).toVar();
  // The stones and the kings stand in it upside down.
  let hid: N = float(0); for (let i = 0; i < STAND.length; i++) { const b = boxes.element(i), a = b.xy.sub(b.zw.mul(0.94)).sub(p).div(R.xz), c = b.xy.add(b.zw.mul(0.94)).sub(p).div(R.xz), lo = max(min(a.x, c.x), min(a.y, c.y)), hi = min(max(a.x, c.x), max(a.y, c.y)), y = float(Y.blood).add(R.y.mul(lo)); hid = max(hid, step(lo, hi).mul(step(0, lo)).mul(ramp(tops.element(i).add(0.5), tops.element(i).sub(0.4), y))); }
  const sky = mix(heaven(R, false), vec3(0.03, 0.021, 0.02), hid.mul(0.93));
  // Scum: clots that draw out into threads where the river drags them, and a froth where it beats on stone or has just burst.
  const drag = noise(p.mul(0.09).add(t.mul(0.004))).rg.sub(0.5).mul(0.35), s1 = noise(vec2(p.x.mul(0.055), p.y.mul(0.12)).add(drag).add(vec2(t.mul(0.004), 0))), s2 = noise(vec2(p.x.mul(0.17), p.y.mul(0.38)).add(drag.mul(2.4)).add(vec2(t.mul(0.009), 0))), clot = ramp(0.6, 0.78, s1.r.mul(0.55).add(s2.b.mul(0.55))).mul(ramp(90, 30, eye).mul(0.8).add(0.2)), froth = ramp(0.9, 0.05, shore.add(noise(p.mul(0.33).add(t.mul(0.01))).r.sub(0.5).mul(1.3))).mul(ramp(0.35, 0.7, noise(p.mul(0.37).add(drag.mul(1.5)).add(t.mul(0.012))).b.mul(0.62).add(noise(vec2(p.y.mul(0.83).add(p.x.mul(0.31)), p.x.mul(0.87).sub(p.y.mul(0.27))).add(drag)).g.mul(0.4)).add(s2.g.mul(0.18)))).max(b1.w.mul(k1).mul(0.12)).max(b2.w.mul(k2).mul(0.08)).max(ramp(0.05, 0.3, tsl.length(ripple)).mul(0.6)).min(1);
  const base = mix(mix(vec3(0.024, 0.0011, 0.0008), vec3(0.046, 0.0055, 0.004), clot), vec3(0.17, 0.024, 0.016), froth.mul(froth).mul(0.8));
  // Thin blood lets light through: crests, and the skins of bubbles, show red against it.
  const dome = b1.z.mul(k1).max(b2.z.mul(k2)).max(b3.z.mul(k3).mul(0.6)), back = pow(dot(V, vec3(0, -0.12, -1).normalize()).max(0), 2), thin = ramp(0.1, 0.55, tsl.length(waves)).mul(0.45).add(dome.mul(ramp(0.35, 1.1, tsl.length(slope)))), glow = vec3(0.34, 0.02, 0.008).mul(thin).mul(back.mul(1.5).add(0.28)).mul(clot.mul(0.6).oneMinus());
  m.colorNode = base; m.normalNode = cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize(); m.roughnessNode = mix(mix(float(0.13), float(0.42), clot), float(0.7), froth); m.aoNode = float(0.12);
  m.emissiveNode = sky.mul(fres).mul(mix(1, 0.35, clot.max(froth))).add(glow).add(base.mul(vec3(0.16, 0.15, 0.17).add(vec3(0.75, 0.2, 0.05).mul(0.3))));
}
/** The bank: rock that has split into slabs, caked with what the river throws up. The blood stands in its cracks and hollows, still wet, and gives the sky back. `split` is the floor of the brink, laid out half as large again. */
function bank(m: MeshStandardNodeMaterial, cold: N, fire: N, split: Texture) {
  split.anisotropy = 8; const w = positionWorld, p = w.xz.toVar(), slow = noise(p.mul(0.021)), mid = noise(p.mul(0.083)), fine = noise(p.mul(0.43)), q = readScan('rock', w, vec3(0, 1, 0), slow.r, 2.3), g = readScan('masonry', w.mul(1.9), vec3(0, 1, 0), slow.b), lum = (c: N): N => dot(c, vec3(0.3, 0.59, 0.11)), eye = w.distance(cameraPosition);
  const h = texture(split, vec2(p.x.add(49).div(98), p.y.add(172).div(-28))), here = ramp(-171, -175, p.y), slab = h.xy.sub(0.5).mul(2).mul(here), crack = h.z.mul(here).toVar(), near = ramp(-189, -198.5, p.y.add(mid.r.sub(0.5).mul(7))), stones = ramp(0.42, 0.52, mid.g.mul(0.5).add(slow.g.mul(0.4)).add(fine.r.sub(0.5).mul(0.35)));
  // How high the ground stands against what lies in it: a hollow fills from its cracks outward, and grit breaks the edge.
  const low = noise(p.mul(0.047).add(0.4)).r.mul(0.7).add(noise(p.mul(0.16)).g.mul(0.35)).add(near.mul(0.12)).add(crack.mul(0.13)).add(fine.g.sub(0.5).mul(0.05)).add(lum(q.c).sub(0.4).mul(-0.05)).toVar(), open = ramp(-172, -180, p.y);
  const pool = ramp(0.645, 0.66, low).mul(open).max(ramp(-0.12, -0.5, w.y.sub(Y.bank))).max(ramp(0.45, 0.75, crack).mul(ramp(0.5, 0.58, low)).mul(open)).toVar(), rim = ramp(0.585, 0.645, low).mul(open).mul(pool.oneMinus()), damp = max(near.mul(0.8), ramp(0.5, 0.62, low)).mul(pool.oneMinus()).toVar();
  let base: N = mix(vec3(0.045, 0.034, 0.029).mul(lum(q.c).mul(1.5).sub(0.12).max(0.12)), vec3(0.055, 0.044, 0.038).mul(lum(g.c).mul(1.4).sub(0.1).max(0.12)), stones).mul(fine.b.mul(0.5).add(0.72)); base = base.mul(crack.mul(-0.82).add(1));
  base = mix(base, base.mul(vec3(0.62, 0.2, 0.16)), damp.mul(0.9)); /* dried at the edge it is brighter than wet */ base = mix(base, vec3(0.062, 0.0052, 0.0034), rim.mul(rim).mul(0.85)); base = mix(base, vec3(0.013, 0.0007, 0.0005), pool);
  const grad = mix(q.g, g.g, stones), wav = noise(p.mul(0.6).add(U.time.mul(0.012))).rg.sub(0.5).mul(0.11).add(noise(p.mul(1.7).sub(U.time.mul(0.02))).gr.sub(0.5).mul(0.06)), ground = vec3(slab.x.negate(), 0, slab.y).mul(1.25).sub(vec3(grad.x, 0, grad.z).mul(ramp(26, 4, eye).mul(0.9).add(0.55)));
  const n = mix(normalWorldGeometry.add(ground), vec3(wav.x, 1, wav.y), pool).normalize().toVar(), V = w.sub(cameraPosition).normalize(), R = reflect(V, n), rough = mix(mix(mix(q.r, g.r, stones), float(0.45), damp.mul(0.8)), float(0.2), pool);
  const fres = float(0.04).add(float(0.96).mul(pow(float(1).sub(dot(n, V.negate()).clamp(0, 1)), 5))); m.colorNode = base; m.normalNode = cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize(); m.roughnessNode = rough; m.aoNode = float(0.12).mul(crack.mul(-0.7).add(1));
  m.emissiveNode = baked(base, cold, fire, w).add(heaven(vec3(R.x, abs(R.y).max(0.01), R.z), false).mul(fres).mul(max(pool.mul(1.9), damp.mul(0.45))).mul(fire.mul(1.4).clamp(0.7, 1)));
}
/** The scan of the bank dips up to 12 cm under the ground that feet, the dead and the cracks lie on, and all of them seemed to float. What is a dip and not a slope is drawn up to it. */
function evened(root: Object3D) {
  const v = new Vector3(), back = new Matrix4(); root.updateMatrixWorld(true); root.traverse(q => {
    const m = q as Mesh; if (!m.isMesh || (m.material as MeshStandardNodeMaterial).name !== 'violence:river:sand') return; const p = m.geometry.attributes.position!; back.copy(m.matrixWorld).invert();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); const h = v.y - Y.bank; if (h > 0.12 || h < -0.2 || v.z < -199.2 || v.z > -168) continue; v.y = Y.bank + (h + 0.055) * 0.35 * (h < -0.12 ? (h + 0.2) / 0.08 : 1) + (h < -0.12 ? h * (1 - (h + 0.2) / 0.08) : 0); v.applyMatrix4(back); p.setXYZ(i, v.x, v.y, v.z); }
    p.needsUpdate = true;
  });
}
/** Great bubbles standing out of the blood: thin red skins, with the whole sky small in each. */
function bubbles(rand: () => number): InstancedMesh {
  const n = 420, g = new SphereGeometry(1, 12, 6, 0, 6.3, 0, 1.6), seat = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const h = i < 90; seat.set([h ? -31 + (rand() - 0.5) * 9 : (rand() - 0.5) * 84, Y.blood - 0.03, h ? QUAY.z + (rand() - 0.5) * 12 : -201 - rand() * 90, 0.07 + rand() * rand() * (h ? 0.7 : 0.55)], i * 4); } g.setAttribute('seat', new InstancedBufferAttribute(seat, 4));
  const m = new MeshBasicNodeMaterial(), S = attribute('seat', 'vec4'), h = chance(vec2(float(instanceIndex), 3)), t = U.time.mul(h.mul(0.5).add(0.3)).add(h.mul(31)), a = fract(t), turn = floor(t).mod(41), shift = vec2(chance(vec2(turn, float(instanceIndex)), 1), chance(vec2(turn, float(instanceIndex)), 2)).sub(0.5).mul(3), size = S.w.mul(ramp(0, 0.8, a)).mul(step(a, 0.94)).mul(step(1, ashore(S.xz.add(shift))));
  m.positionNode = positionLocal.mul(size).mul(vec3(1, float(0.8).add(a.mul(0.25)), 1)).add(vec3(S.x.add(shift.x), S.y, S.z.add(shift.y))); const N0 = normalWorld, V = positionWorld.sub(cameraPosition).normalize(), R = reflect(V, N0), f = float(1).sub(dot(N0, V.negate()).clamp(0, 1)), fres = float(0.05).add(pow(f, 4).mul(0.95));
  m.colorNode = vec3(0.012, 0.0008, 0.0006).add(vec3(0.17, 0.01, 0.004).mul(pow(f, 1.6)).mul(ramp(-0.2, 1, V.z.negate()).mul(0.8).add(0.25))).add(heaven(vec3(R.x, abs(R.y).max(0.01), R.z), false).mul(fres)).add(vec3(0.5, 0.58, 0.7).mul(pow(dot(R, vec3(-0.63, 0.63, 0.44)).max(0), 160)).mul(0.9)); m.name = 'violence:bubbles'; const o = new InstancedMesh(g, m, n); o.frustumCulled = false; return o;
}
/** Steam off the whole river, low and slow; it is grey against the cold and red against the fire. */
function steam(): Mesh {
  const n = 150, g = card(n), m = glaze(), i = float(instanceIndex), r = (k: number): N => chance(vec2(i.mod(17), floor(i.div(17))), k), t = U.time, a = t.mul(r(1).mul(0.018).add(0.02)).add(r(2)).fract().toVar(), hot = i.lessThan(22), s = a.mul(r(3).mul(7).add(5)).add(r(4).mul(3).add(3)).mul(select(hot, 0.55, 1)).toVar();
  const at = vec3(select(hot, float(-31).add(r(5).sub(0.5).mul(8)), r(5).sub(0.5).mul(132)).add(a.sub(0.5).mul(r(8).sub(0.5)).mul(14)), float(Y.blood + 0.1).add(a.mul(r(6).mul(4).add(1.6))).add(s.mul(0.14)), select(hot, float(QUAY.z).add(r(7).sub(0.5).mul(11)), float(-203).sub(r(7).mul(92)))), side = vec3(camRight().x, 0, camRight().z).normalize(); m.positionNode = at.add(side.mul(positionGeometry.x.mul(s).mul(2.3))).add(vec3(0, positionGeometry.y.mul(s), 0));
  const u = uv(), v = varying(r(9).mul(40)), age = varying(a), e = positionWorld.distance(cameraPosition), puff = noise(u.mul(vec2(0.5, 0.3)).add(vec2(v, v.mul(1.7).sub(t.mul(0.009))))), curl = noise(u.mul(vec2(1.2, 0.7)).add(vec2(v.mul(3), t.mul(-0.022)))), edge = ramp(0.5, 0.3, abs(u.x.sub(0.5))).mul(ramp(0.5, 0.3, abs(u.y.sub(0.5)))), d = ramp(0.52, 0.05, tsl.length(u.sub(0.5)).add(puff.r.sub(0.5).mul(0.5))).mul(curl.g.mul(0.9).add(0.25)).mul(edge).mul(ramp(0, 0.2, age)).mul(ramp(1, 0.4, age)).mul(ramp(1.5, 9, e)).mul(ramp(0, 2.2, sceneDistance(cameraPosition).sub(e))).mul(varying(select(hot, 0.5, 0.27))).toVar();
  const V = positionWorld.sub(cameraPosition).normalize(), into = ramp(-0.2, 1, V.z.negate()); m.colorNode = vec4(mix(vec3(0.05, 0.054, 0.064), vec3(0.25, 0.05, 0.015), into.mul(into).mul(0.62)).mul(puff.g.mul(0.9).add(0.45)).mul(d), d); const o = drawn(g, m, 13); o.name = m.name = 'violence:riversteam'; return o;
}
export function place(rand: () => number, boxesOf: () => Object3D): Group {
  const o = new Group(), land = new Group(); const g = new PlaneGeometry(260, 116, 1, 1); g.rotateX(-Math.PI / 2); const bm = new MeshStandardNodeMaterial(); bm.name = 'violence:blood'; bm.metalness = 0; blood(bm); const river = new Mesh(g, bm); river.position.set(0, Y.blood, -249); river.receiveShadow = true;
  const dome = new MeshBasicNodeMaterial(); dome.fog = false; dome.side = BackSide; dome.transparent = true; dome.depthWrite = false; dome.colorNode = heaven(positionWorld.sub(cameraPosition).normalize(), true); dome.opacityNode = U.shut; dome.name = 'violence:riversky'; const sky = new Mesh(new SphereGeometry(230, 32, 20), dome); sky.position.set(0, Y.bank, -236); sky.renderOrder = -5;
  const boiling = bubbles(rand), mist = steam(); o.add(land, river, sky, boiling, mist);
  const built = stand('river', { sand: (m, T) => bank(m, texture(T('river-lm'), uv()).rgb, texture(T('river-fire'), uv()).r, T('brink-floor')) }, baked, Y.bank, ['marble-c', 'marble-n', 'brink-floor'], stain); land.add(built.root); o.userData.ready = built.ready.then(() => evened(built.root)).catch(e => { console.error('the river could not be fetched; its boxes stand in', e); land.add(boxesOf()); });
  const heads: Mesh[] = []; let beat = 0;
  o.userData.tick = ((t: number, dt: number, sim: Sim, eye: Vector3) => {
    const seen = eye.z < -140 && eye.z > -330; o.visible = seen; if (!seen) { for (const q of built.far) q.visible = true; return; } built.light(o, [bm]); built.within(eye, eye.z < -302 ? 52 : 400); boiling.visible = mist.visible = eye.z > -312; U.time.value = t % 4096; U.flicker.value = 1 + 0.05 * Math.sin(t * 1.7) + 0.04 * Math.sin(t * 3.1 + 1); U.shut.value = Math.min(1, Math.max(0, (-146 - eye.z) / 18)) * Math.min(1, Math.max(0, (eye.z + 312) / 14)); sky.visible = U.shut.value > 0; for (const q of built.far) q.visible = U.shut.value < 1;
    const bob = built.parts.get('bob'); if (bob && !heads.length) { bob.visible = false; HEADS.forEach((_, i) => { const m = new Mesh(bob.geometry, bob.material); m.scale.copy(bob.scale); m.rotation.y = i * 2.1; m.receiveShadow = m.castShadow = true; heads.push(m); land.add(m); }); }
    beat += dt; const stir = beat > 0.12; if (stir) beat = 0; HEADS.forEach((h, i) => { const f = sim.moverOf(h.solid), m = heads[i]; if (!m) return; m.visible = !!f; if (!f) return; m.position.set(f.c.x, f.c.y + 4.5, f.c.z); if (stir && Math.abs(f.vel.y) > 0.2) field.stamp({ x: f.c.x, z: f.c.z, r: 2.6, ripple: 0.05 * Math.sign(f.vel.y) }); });
    if (stir) for (const id of ['nessus', 'nessus2']) { const f = sim.moverOf(id); if (f && Math.hypot(f.vel.x, f.vel.z) > 0.3) field.stamp({ x: f.c.x, z: f.c.z, r: 1.3, long: 1.6, yaw: Math.atan2(f.vel.x, f.vel.z), ripple: -0.09 }); }
  }) as never; return o;
}
