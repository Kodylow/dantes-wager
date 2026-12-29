import { BackSide, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Quaternion, SphereGeometry, Vector3, type BufferGeometry, type Object3D } from 'three/webgpu';
import { HEDGES, P, TRUNKS, WAY, Y } from '../../../../levels/violence/places.ts';
import type { Sim } from '../../../../sim/sim.ts';
import { chance, ramp } from '../../../elements/gpu.ts';
import { sceneDistance } from '../../../elements/screen.ts';
import { camRight, drawn, glaze } from '../../../fx/env.ts';
import { readScan } from '../../../skins/scans.ts';
import { tsl, type N } from '../../../post/nodes.ts';
import { card, noise, stand } from '../scan.ts';
const { abs, atan, attribute, cameraPosition, cameraViewMatrix, dot, float, floor, instanceIndex, mix, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, sin, texture, uniform, uv, varying, vec2, vec3, vec4 } = tsl;

/*
 * The wood of those who took their own lives (13.1-9). It is kept plain: one cold light, mist, black thorn, and nobody. No figure and no face is
 * grown into any tree. Only at its end does something low and red show between the trunks, and that is the sand.
 */
const U = { time: uniform(0), shut: uniform(0) };
const north = (z: N): N => ramp(-352, -393, z), coldly = (base: N, cold: N): N => base.mul(cold.mul(cold)).mul(vec3(0.76, 0.9, 1.02)), warmly = (base: N, fire: N, z: N): N => base.mul(fire.mul(fire)).mul(vec3(1, 0.3, 0.09)).mul(north(z));
/** Bark of the thorn: the scan runs with the wood; grey where the light falls, black under, and the leaves of a dusky colour (13.4). */
function bark(m: MeshStandardNodeMaterial) {
  const w = positionWorld, B = attribute('color', 'vec4'), N0 = normalWorldGeometry, k = abs(N0).pow(4), slow = noise(w.xz.mul(0.05).add(w.y.mul(0.07))), q = readScan('bark', w, k.div(k.x.add(k.y).add(k.z).max(1e-4)), slow.r, 0.9), g = q.g.sub(N0.mul(dot(q.g, N0))).mul(1.5), moss = ramp(0.35, 0.95, N0.y.add(noise(w.xz.mul(0.27).add(w.y.mul(0.1))).g.sub(0.5))).mul(ramp(Y.bank + 4.5, Y.bank + 0.2, w.y));
  const base = mix(vec3(0.083, 0.077, 0.07).mul(q.c), vec3(0.07, 0.077, 0.064).mul(q.c.r.mul(0.5).add(0.5)), moss.mul(0.6)).mul(slow.g.mul(0.8).add(0.6));
  m.side = DoubleSide; m.colorNode = base; m.roughnessNode = q.r.clamp(0.5, 1); m.metalness = 0; m.aoNode = float(0.1); m.normalNode = cameraViewMatrix.mul(vec4(N0.sub(g), 0)).xyz.normalize(); m.name = 'violence:thorn';
  m.emissiveNode = coldly(base, B.rgb).mul(1.25).add(warmly(base, B.a, w.z).mul(2.2));
  // They tremble. There is no wind.
  const up = w.y.sub(Y.bank).max(0), s = U.time.mul(1.3).add(positionLocal.x.mul(0.35)).add(positionLocal.z.mul(0.21)); m.positionNode = positionLocal.add(vec3(sin(s), 0, sin(s.mul(1.31).add(2))).mul(positionLocal.y.sub(Y.bank + 2).max(0)).mul(0.0035)); void up;
}
/** Black mould, trodden along the way, drifted with leaves and wet where it lies low. */
function mould(m: MeshStandardNodeMaterial, cold: N, fire: N) {
  const w = positionWorld, p = w.xz.toVar(), slow = noise(p.mul(0.023)), mid = noise(p.mul(0.091)), fine = noise(p.mul(0.37)), q = readScan('earth', w, vec3(0, 1, 0), slow.r), r = readScan('earth', w.add(3.7), vec3(0, 1, 0), slow.b, 0.8), leaf = ramp(0.42, 0.62, mid.g.mul(0.55).add(fine.r.mul(0.5))), wet = ramp(0.5, 0.66, slow.g.mul(0.6).add(mid.r.mul(0.45))).mul(leaf.mul(0.6).oneMinus()), lum = (c: N): N => dot(c, vec3(0.3, 0.59, 0.11));
  let base: N = mix(vec3(0.05, 0.044, 0.038).mul(lum(q.c)), vec3(0.052, 0.043, 0.034).mul(lum(r.c)), leaf).mul(fine.b.mul(0.7).add(0.6)); base = mix(base, base.mul(0.45), wet);
  const grad = mix(q.g, r.g, leaf), n = normalWorldGeometry.sub(vec3(grad.x, 0, grad.z).mul(mix(1.3, 0.5, wet))).normalize(); m.colorNode = base; m.roughnessNode = mix(mix(q.r, r.r, leaf), float(0.24), wet); m.normalNode = cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize();
  m.emissiveNode = coldly(base, cold).mul(1.3).add(warmly(base, fire, w.z).mul(2.4));
}
/** What shows between the trunks: mist, paler towards the gap the light comes down by, and at the end red under it. */
function pall(): Mesh {
  const m = new MeshBasicNodeMaterial(); m.fog = false; m.side = BackSide; m.transparent = true; m.depthWrite = false; const v = positionWorld.sub(cameraPosition).normalize(), t = U.time, q = vec2(atan(v.x, v.z.negate()).mul(0.8), v.y), s = noise(vec2(q.x.mul(0.4).add(t.mul(0.0008)), q.y.mul(0.9).sub(t.mul(0.0005)))), f = noise(vec2(q.x.mul(1.3).sub(t.mul(0.0012)), q.y.mul(2.3))), h = s.r.mul(0.7).add(f.g.mul(0.35)), low = ramp(0.75, -0.05, v.y.add(h.sub(0.5).mul(0.35)));
  m.colorNode = mix(vec3(0.0065, 0.008, 0.0095), vec3(0.052, 0.063, 0.069), low.mul(low)).add(vec3(0.075, 0.088, 0.094).mul(ramp(0.72, 1, dot(v, vec3(-0.45, 0.62, -0.64).normalize()).add(h.sub(0.5).mul(0.16))))).add(vec3(0.2, 0.05, 0.012).mul(ramp(0.2, -0.02, v.y.add(h.sub(0.5).mul(0.15)))).mul(ramp(0.1, 0.95, v.z.negate())).mul(ramp(-338, -388, cameraPosition.z)));
  m.opacityNode = U.shut; const o = new Mesh(new SphereGeometry(180, 32, 20), m); o.name = m.name = 'violence:pall'; o.renderOrder = -6; o.position.set(0, Y.bank, -342); return o;
}
/** Ground mist, knee-high, drawn out in sheets between the trees. */
function mist(): Mesh {
  const n = 96, g = card(n), m = glaze(), i = float(instanceIndex), r = (k: number): N => chance(vec2(i.mod(13), floor(i.div(13))), k), t = U.time, a = t.mul(r(1).mul(0.006).add(0.007)).add(r(2)).fract().toVar(), s = r(3).mul(2.2).add(1.5);
  const at = vec3(r(5).sub(0.5).mul(58).add(a.sub(0.5).mul(9)), float(Y.bank + 0.05).add(s.mul(0.3)), float(-296).sub(r(7).mul(92))), side = vec3(camRight().x, 0, camRight().z).normalize(); m.positionNode = at.add(side.mul(positionGeometry.x.mul(s).mul(4.6))).add(vec3(0, positionGeometry.y.mul(s), 0));
  const u = uv(), v = varying(r(9).mul(40)), age = varying(a), e = positionWorld.distance(cameraPosition), puff = noise(u.mul(vec2(0.55, 0.22)).add(vec2(v, v.mul(1.7).sub(t.mul(0.003))))), d = ramp(0.5, 0.1, abs(u.x.sub(0.5))).mul(ramp(0.5, 0.08, abs(u.y.sub(0.5)))).mul(ramp(0.3, 0.75, puff.r.mul(0.65).add(puff.g.mul(0.4)))).mul(ramp(0, 0.25, age)).mul(ramp(1, 0.7, age)).mul(ramp(1.2, 8, e)).mul(ramp(0, 1.5, sceneDistance(cameraPosition).sub(e))).mul(0.34).toVar();
  m.colorNode = vec4(mix(vec3(0.085, 0.1, 0.107), vec3(0.17, 0.055, 0.02), varying(north(at.z)).mul(0.6)).mul(d), d); const o = drawn(g, m, 13); o.name = m.name = 'violence:woodmist'; return o;
}
interface Tree { m: Matrix4; x: number; z: number; r: number; kind: number }
/** How near a tree must be to be drawn whole, to be drawn at all, and how wide the look is. */
const NEAR = 15, LAST = 70;
export function place(rand: () => number, boxesOf: () => Object3D): Group {
  const o = new Group(), land = new Group(), sky = pall(), air = mist(), skin = new MeshStandardNodeMaterial(); bark(skin); o.add(land, sky, air);
  const built = stand('wood', { ground: (m, T) => mould(m, texture(T('wood-lm'), uv()).rgb, texture(T('wood-fire'), uv()).r), ...Object.fromEntries(['near0', 'near1', 'near2', 'mid0', 'mid1', 'mid2', 'far0', 'far1', 'bush', 'hedge0', 'hedge1', 'litter0', 'litter1'].map(k => [k, () => {}])) }, b => b, Y.bank, [], undefined, ['ground']); land.add(built.root);
  const at = (x: number, y: number, z: number, s: number, h: number, yaw: number, kind: number, r: number): Tree => ({ m: new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw), new Vector3(s, s * h, s)), x, z, r, kind });
  const trees = TRUNKS.map(([x, z, s], i) => at(x, Y.bank, z, s, 0.92 + rand() * 0.2, i * 2.4, i % 3, 5)), wild = Array.from({ length: 128 }, (_, i) => at((i % 2 ? 1 : -1) * (27.5 + Math.pow(rand(), 1.5) * 33), Y.bank + 0.2, -293 - rand() * 98, 0.95 + rand() * 0.6, 1, rand() * 6.28, i % 4 > 1 ? 1 : 0, 6));
  const hedge = HEDGES.flatMap(([x, z, w]) => { const n = Math.round(w / 3.4); return Array.from({ length: n }, (_, i) => at(x - w / 2 + (i + 0.5) * w / n, Y.bank, z, 1, 0.85 + rand() * 0.3, (rand() < 0.5 ? Math.PI : 0) + (rand() - 0.5) * 0.12, i % 2, 3)); }), sides = Array.from({ length: 54 }, (_, i) => at((i % 2 ? 1 : -1) * (26.6 + rand() * 1.6), Y.bank, -293 - (i >> 1) * 3.6 - rand() * 2, 1, 0.7 + rand() * 0.5, Math.PI / 2 + (rand() - 0.5) * 0.5, i % 4 > 1 ? 1 : 0, 3));
  const way = (x: number, z: number) => Math.min(...WAY.slice(1).map(([bx, bz], i) => { const [ax, az] = WAY[i], dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * u, z - az - dz * u); }));
  const litter: Tree[] = []; for (let i = 0; i < 260; i++) { const [tx, tz] = TRUNKS[i % TRUNKS.length], a = rand() * 6.28, d = 0.9 + rand() * 3.4, x = tx + Math.cos(a) * d, z = tz + Math.sin(a) * d; if (way(x, z) < 1.2 || Math.abs(z + 343) < 3.6 || z < -390 || z > -293) continue; litter.push(at(x, Y.bank + 0.03, z, 0.8 + rand() * 0.6, 1, rand() * 6.28, i % 2, 1.5)); }
  const pools: { list: Tree[]; from: number; to: number; meshes: InstancedMesh[]; own: Matrix4[]; shadow: boolean }[] = [];
  const pool = (names: string[], list: Tree[], from: number, to: number, shadow = false) => { const meshes = names.map((n, k) => { const src = built.parts.get(n); if (!src) return null; const m = new InstancedMesh(src.geometry as BufferGeometry, skin, Math.max(1, list.filter(t => t.kind === k).length)); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.count = 0; m.name = `violence:${n}`; land.add(m); return m; }).filter(m => !!m); if (meshes.length === names.length) pools.push({ list, from, to, meshes, own: names.map(n => { const p = built.parts.get(n)!; p.updateWorldMatrix(true, false); return p.matrixWorld.clone(); }), shadow }); };
  o.userData.ready = built.ready.then(() => {
    for (const [k, p] of built.parts) if (k !== 'ground') p.visible = false; pool(['near0', 'near1', 'near2'], trees, 0, NEAR, true); pool(['mid0', 'mid1', 'mid2'], trees, NEAR, LAST); pool(['far0', 'far1'], wild, 0, LAST); pool(['hedge0', 'hedge1'], hedge, 0, LAST); pool(['hedge0', 'hedge1'], sides, 0, 26); pool(['litter0', 'litter1'], litter, 0, 24);
    const b = built.parts.get('bush'); if (b) { const q = new Mesh(b.geometry, skin), g = new Group(); g.position.set(P.bush.x, Y.bank, P.bush.z); q.position.copy(b.position); q.quaternion.copy(b.quaternion); q.scale.copy(b.scale); g.add(q); q.castShadow = q.receiveShadow = true; land.add(g); }
  }).catch(e => { console.error('the wood could not be fetched; its boxes stand in', e); land.add(boxesOf()); });
  const ahead = new Vector3(), put = new Matrix4();
  o.userData.tick = ((t: number, _dt: number, _sim: Sim, eye: Vector3, look: Object3D | null) => {
    o.visible = eye.z < -232 && eye.z > -440; if (!o.visible) return; built.light(o, [skin]); U.time.value = t % 4096; U.shut.value = Math.min(1, Math.max(0, (-291 - eye.z) / 9)) * Math.min(1, Math.max(0, (eye.z + 398) / 8)); sky.visible = U.shut.value > 0; if (U.shut.value >= 1) for (const q of built.far) q.visible = false; air.visible = eye.z < -285 && eye.z > -396;
    if (look) look.getWorldDirection(ahead).setY(0).normalize(); const flat = look && Math.abs(look.getWorldDirection(new Vector3()).y) < 0.75;
    // Only what stands before the camera is drawn, or close enough to throw its shadow there.
    for (const p of pools) { p.meshes.forEach((m, k) => { let n = 0; for (const q of p.list) { if (q.kind !== k) continue; const dx = q.x - eye.x, dz = q.z - eye.z, d = Math.hypot(dx, dz); if (d < p.from || d >= p.to) continue; if (flat && d > q.r + (p.shadow ? 9 : 0) && dx * ahead.x + dz * ahead.z < d * 0.52 - q.r) continue; m.setMatrixAt(n++, put.multiplyMatrices(q.m, p.own[k])); } m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.needsUpdate = true; } }); }
  }) as never; return o;
}
