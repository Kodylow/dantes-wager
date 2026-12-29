import { AdditiveBlending, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, InstancedMesh, MeshBasicNodeMaterial, Object3D, PlaneGeometry, TubeGeometry, Vector3, type Node } from 'three/webgpu';
import { abs, atan, dot, exp, float, length, max, mix, normalize, positionGeometry, positionLocal, positionWorld, sin, smoothstep, uniform, varying, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { voices } from '../../../story/malebolge/voices.ts';
import { cloaked, dome, ease, engraved, flatNormal, hash, ink, mesh, noise, num, rgb, stage, uv3, warp } from './sets-kit.ts';
type N = Node<'float'>;
const scene = voices.find(s => s.id === 'malebolge-thieves')!;
const strip = (g: BufferGeometry) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k); return o; };
const join = (...g: BufferGeometry[]) => mergeGeometries(g.map(strip))!;
const limb = (p: [number, number, number][], r0: number, r1: number) => { const c = new CatmullRomCurve3(p.map(q => new Vector3(...q))), g = new TubeGeometry(c, 20, 1, 12), a = g.attributes.position; for (let i = 0; i <= 20; i++) { const o = c.getPointAt(i / 20), k = r0 + (r1 - r0) * i / 20; for (let j = 0; j <= 12; j++) { const n = i * 13 + j; a.setXYZ(n, o.x + (a.getX(n) - o.x) * k, o.y + (a.getY(n) - o.y) * k, o.z + (a.getZ(n) - o.z) * k); } } return g; };
/** Lean, bare, faceless standing shade: a silhouette of a man, seen from outside the light. */
const man = (arms: number) => { const torso = warp(new CapsuleGeometry(0.17, 0.42, 10, 24), v => { const y = v.y; v.x *= 1.22 + (y > 0.05 ? 0.16 : -0.1); v.z *= 0.82; v.y += 1.2; }); const head = warp(new CapsuleGeometry(0.095, 0.07, 8, 18), v => { v.y += 1.7; v.z = v.z * 1.12 - 0.05; });
  return join(torso, head, limb([[0, 1.45, 0], [0, 1.6, -0.03]], 0.075, 0.06), limb([[-0.1, 0.95, 0], [-0.14, 0.5, -0.05], [-0.15, 0.04, 0.02]], 0.105, 0.045), limb([[0.1, 0.95, 0], [0.17, 0.5, -0.09], [0.16, 0.04, 0.06]], 0.105, 0.045), limb([[-0.22, 1.42, 0], [-0.34 - arms * 0.1, 1.13 + arms * 0.25, -0.06], [-0.27 - arms * 0.2, 0.9 + arms * 0.75, -0.2]], 0.065, 0.035), limb([[0.22, 1.42, 0], [0.36 + arms * 0.08, 1.12 + arms * 0.2, -0.05], [0.3 + arms * 0.2, 0.88 + arms * 0.6, -0.22]], 0.065, 0.035)); };

/** The road the serpent takes: over the ground in a hard weave, then up and around the man. */
const APPROACH = 9.5, TURN = 2.7, RISE = 1.32, LEN = 6.4;
function road(d: number, out: Vector3) {
  if (d < APPROACH) { const k = 1 - d / APPROACH, w = Math.sin(d * 1.5) * 0.7 * Math.min(1, k * 3); return out.set(-0.36 - k * 6.6 + w * 0.4, 0.13, 0.05 + k * 5.2 + w); }
  const h = d - APPROACH, a = h * TURN * Math.PI * 2 / 6.2, y = 0.13 + h / 6.2 * RISE, r = 0.36 - 0.06 * Math.min(1, h / 4) + (y < 0.9 ? 0 : 0.02); return out.set(-Math.cos(a) * r, y, 0.05 - Math.sin(a) * r * 0.92);
}
export function thievesSet() {
  const sun = uv3(0.5, 0.8, -0.45), ember = uv3(0, 0, 0), emberK = num(0.5), melt = uniform(0), burn = uniform(-1), walk = new Group(), { root, g } = stage(scene, run); g.add(walk);
  const rock = engraved({ sun, sunK: 0.36, base: 0.0, lamp: ember, lampK: emberK, lampR: 2.6, warm: 0xff7a30, paper: 0x9aa09f, fadeFrom: 3, fadeTo: 21 });
  // The pit: a floor of broken slabs, steps of bank, and columns that once held something up.
  const floor = warp(new PlaneGeometry(70, 70, 170, 170).rotateX(-Math.PI / 2), v => { const r = Math.hypot(v.x, v.z); v.y = (noise(v.x * 0.9, 1, v.z * 0.9) * 0.16 + noise(v.x * 3, 2, v.z * 3) * 0.05) * Math.min(1, r / 3 + 0.25) + Math.max(0, r - 13) ** 1.3 * 0.55 * (0.7 + noise(v.x * 0.25, 7, v.z * 0.25) * 0.6); });
  const ledge = warp(new CylinderGeometry(2.6, 3.8, 4.6, 40, 14), v => { const k = 1 + noise(v.x * 0.6, v.y * 0.8, v.z * 0.6) * 0.2; if (v.y < 2.25) { v.x *= k; v.z *= k; } }); ledge.translate(-7.2, 0.9, 8.4);
  const col = (x: number, z: number, h: number, tilt: number, s: number) => { const c = warp(new CylinderGeometry(0.62, 0.72, h, 40, 20), v => { const a = Math.atan2(v.z, v.x), f = 1 - Math.abs(Math.sin(a * 10)) * 0.07; v.x *= f; v.z *= f; if (v.y > h / 2 - 0.05) v.y -= noise(v.x * 2 + s, 0, v.z * 2) * 0.7 + 0.3; }); c.rotateZ(tilt); c.translate(x, h / 2 - 0.1 - Math.abs(tilt) * h * 0.3, z); return c; };
  mesh(join(floor, ledge, col(-4.2, -6.5, 5.5, 0.04, 1), col(3.8, -7.4, 8, -0.03, 2), col(7.4, -2.6, 3.2, 0.08, 3), col(-7.5, -1.5, 7, -0.05, 4), col(1, -9.5, 2.2, 0.02, 5), col(6.2, 4.2, 4.6, 1.48, 6)), rock, 0, 0, 0, g);
  g.add(dome(60, uv3(0, 1, 0), num(0.02), 0.1, 0.012));

  // Wax: both skins are drawn toward one shared shape, and their colours run together from the ground up.
  const wax = (skin: number, scales: boolean) => {
    const m = new MeshBasicNodeMaterial({ fog: false, side: DoubleSide }), p = positionLocal, y = p.y, a = atan(p.z, p.x), r = length(p.xz);
    const env = smoothstep(-0.2, 0.7, y).mul(-0.16).add(0.46).add(smoothstep(0.7, 1.2, y).mul(0.14)).sub(smoothstep(1.3, 1.62, y).mul(0.26)).sub(smoothstep(1.62, 1.86, y).mul(0.17)).add(sin(a.mul(2).add(y.mul(4))).mul(0.05)).add(sin(a.mul(3).sub(y.mul(7))).mul(0.03));
    const k = float(melt).mul(smoothstep(0.9, 0.2, r)), to = max(env, 0.02).div(max(r, 0.03)), bow = smoothstep(0.8, 1.8, y).mul(0.22);
    m.positionNode = vec3(mix(p.x, p.x.mul(to), k), mix(y, y.mul(0.97), k), mix(p.z, p.z.mul(to).sub(bow), k));
    const n = flatNormal(), w = positionWorld, d = ember.sub(w), dl = length(d), local = varying(y) as unknown as N, front = smoothstep(0.35, -0.25, local.sub(burn).add(sin(a.mul(5)).mul(0.07)));
    const lum = max(dot(n, normalize(sun)), 0).mul(0.75).add(0.1) as unknown as N, line = (scales ? w.y.mul(1.3).add(w.x.mul(1.1)).sub(w.z.mul(1.1)) : w.y.add(w.x.mul(0.2))) as unknown as N;
    const base = ink(lum, line, undefined, skin), brown = ink(lum.mul(0.85) as unknown as N, line, undefined, 0x8a5a34), edge = smoothstep(0.25, 0, abs(front.sub(0.5)));
    m.colorNode = mix(base, brown, front).add(vec3(...rgb(0xff5a18)).mul(edge).mul(0.4)).add(ink(max(dot(n, d.div(dl)), 0).mul(emberK).div(dl.mul(dl).mul(0.1).add(1)) as unknown as N, line, undefined, 0xff8a3c, 0)); return m;
  };
  mesh(man(0.55), wax(0x6e5a4b, false), 0, 0, 0, walk);
  const RG = 150, RD = 14, pos = new Float32Array((RG + 1) * (RD + 1) * 3), ix: number[] = []; for (let i = 0; i < RG; i++) for (let j = 0; j < RD; j++) { const a = i * (RD + 1) + j, b = a + RD + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const sg = new BufferGeometry(); sg.setAttribute('position', new BufferAttribute(pos, 3)); sg.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length), 3)); sg.setIndex(ix); const hide = wax(0x5f6f62, true), snake = mesh(sg, hide, 0, 0, 0, walk); snake.frustumCulled = false;
  const feet = new InstancedMesh(join(limb([[0, 0, 0], [0.16, 0.05, 0], [0.24, -0.1, -0.05]], 0.05, 0.025), limb([[0.24, -0.1, -0.05], [0.3, -0.12, -0.14]], 0.02, 0.006), limb([[0.24, -0.1, -0.05], [0.34, -0.12, -0.06]], 0.02, 0.006), limb([[0.24, -0.1, -0.05], [0.31, -0.12, 0.03]], 0.02, 0.006)), engraved({ sun, sunK: 0.6, base: 0.05, paper: 0x5f6f62 }), 6); feet.frustumCulled = false; walk.add(feet);
  // The last light, low behind the columns, that he walks away into.
  const dusk = new MeshBasicNodeMaterial({ fog: false, transparent: true, blending: AdditiveBlending, depthWrite: false }), dr = length(positionGeometry.xy.mul(vec2(0.8, 1.25)));
  dusk.colorNode = ink(exp(dr.mul(-2.6)).mul(1.15).mul(smoothstep(1, 0.55, dr)) as unknown as N, positionWorld.y as unknown as N, undefined, 0xff9a50, 0x000000).mul(smoothstep(1, 0.6, dr)); const glow = mesh(new PlaneGeometry(2, 2), dusk, 0.8, 2.2, -11.5, g); glow.scale.set(9, 6, 1);
  const c = new Vector3(), q = new Vector3(), T = new Vector3(), B = new Vector3(), M = new Vector3(), up = new Vector3(0, 1, 0), o = new Object3D();
  const thick = (s: number) => { const t = 1 - s; return s < 0.045 ? 0.075 + 0.075 * Math.sin(s / 0.045 * Math.PI / 2) : s < 0.09 ? 0.15 - (s - 0.045) / 0.045 * 0.045 : 0.105 + 0.035 * Math.sin(Math.min(1, s * 1.6) * Math.PI) - 0.1 * (1 - Math.min(1, t * 3)); };
  function serpent(head: number, squeeze: number) {
    for (let i = 0; i <= RG; i++) { const s = i / RG, d = head - s * LEN; road(d, c); road(d + 0.04, q); T.subVectors(q, c).normalize(); B.crossVectors(T, up).normalize(); M.crossVectors(B, T); const r = thick(s) * (1 - squeeze * 0.15); for (let j = 0; j <= RD; j++) { const a = j / RD * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8, k = (i * (RD + 1) + j) * 3; pos[k] = c.x + B.x * x + M.x * y; pos[k + 1] = c.y + B.y * x + M.y * y; pos[k + 2] = c.z + B.z * x + M.z * y; } }
    sg.attributes.position.needsUpdate = true;
    for (let i = 0; i < 6; i++) { const pair = Math.floor(i / 2), side = i % 2 ? 1 : -1, d = head - LEN * (0.14 + pair * 0.24); road(d, c); road(d + 0.05, q); o.position.copy(c); o.lookAt(q); o.rotateY(Math.PI); o.scale.set(side * 1.25, 1.25, 1.25); o.updateMatrix(); feet.setMatrixAt(i, o.matrix); } feet.instanceMatrix.needsUpdate = true;
  }
  // The other two, who only watch.
  const pale = engraved({ sun, sunK: 0.5, base: 0.03, lamp: ember, lampK: emberK, lampR: 2, paper: 0x4c423a }), a1 = mesh(man(0.1), pale, 3.2, 0, -2.5, g), a2 = mesh(man(0.8), pale, 2.3, 0, 2.9, g); a1.rotation.y = 2.22; a2.rotation.y = 0.7;
  const crowd = new InstancedMesh(cloaked(1.6, { hunch: 0.16 }), engraved({ sun, sunK: 0.5, base: 0.03, paper: 0x8a8f92, fadeFrom: 6, fadeTo: 30 }), 14); crowd.frustumCulled = false; g.add(crowd);

  function run(n: { i: number; u: number }, time: number) {
    root.getWorldPosition(ember.value); ember.value.y += 0.25; ember.value.x -= 2.6; ember.value.z += 1.6; emberK.value = 0.42 + Math.sin(time * 6) * 0.05 + (n.i === 4 ? 0.4 : 0);
    const full = APPROACH + 6.2, i = n.i, head = i === 0 ? 1.2 + n.u * 0.8 : i === 1 ? 2 + (APPROACH + 0.6) * ease(0.12, 0.85, n.u) : i === 2 ? APPROACH + 2.6 + 3.6 * ease(0, 0.75, n.u) : full;
    serpent(head + (i === 2 || i === 3 ? Math.sin(time * 1.7) * 0.04 : 0), i >= 2 ? 1 : 0); snake.visible = i > 0; feet.visible = i > 0 && i < 5;
    melt.value = i < 3 ? 0 : i === 3 ? 0.62 * ease(0.1, 1, n.u) : i === 4 ? 0.62 + 0.3 * n.u : i === 5 ? 0.92 + 0.08 * n.u : 1; feet.scale.setScalar(1); if (i === 4) feet.visible = n.u < 0.5;
    burn.value = i < 3 ? -1 : i === 3 ? -0.6 + 0.6 * n.u : i === 4 ? 0 + 1.5 * n.u : i === 5 ? 1.5 + 0.7 * n.u : 2.6;
    const s = i === 6 ? n.u : 0; walk.position.set(s * 0.35, i === 6 ? Math.abs(Math.sin(time * 1.6)) * 0.05 : 0, -s * 2.4); glow.visible = i === 6; if (i === 6) { root.getWorldPosition(ember.value); ember.value.x += walk.position.x + 1.1; ember.value.y += 2.1; ember.value.z += walk.position.z - 1.5; emberK.value = 1.7; }; walk.rotation.set(0, i === 6 ? -0.15 + Math.sin(time * 1.6) * 0.06 : 0, i === 6 ? Math.sin(time * 1.6) * 0.085 : i === 2 || i === 3 ? Math.sin(time * 2.1) * 0.03 : 0);
    a1.rotation.y = 2.22 + Math.sin(time * 0.7) * 0.05; a1.rotation.x = i >= 5 ? 0.08 : 0; a2.rotation.x = i >= 1 ? 0.1 : 0;
    for (let k = 0; k < 14; k++) { const a = k * 0.45 + time * 0.03, r = 12.4 + hash(k) * 3; o.position.set(Math.cos(a) * r, 0.1 + Math.max(0, r - 13) * 0.5, Math.sin(a) * r); o.rotation.set(0, -a, 0); o.scale.setScalar(1); o.updateMatrix(); crowd.setMatrixAt(k, o.matrix); } crowd.instanceMatrix.needsUpdate = true;
  }
  return root;
}
