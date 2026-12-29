import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, IcosahedronGeometry, InstancedMesh, AdditiveBlending, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, PlaneGeometry, SpotLight, type Node } from 'three/webgpu';
import { abs, float, mix, normalView, positionLocal, positionWorld, smoothstep, time, uv, vec3, vertexColor, color } from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';
import { place } from '../malebolge/sets-place.ts';
import type { Tick } from '../types.ts';
import { noise, smooth } from '../malebolge/stone-geo.ts';
import { MATTER, relief } from './mats.ts';
import { block, chain, egg, limb, mirror, sculpt, type Lump, type Vec } from './sculpt.ts';
import { crete as SHOTS } from '../../../story/violence/crete.ts';

/** The hollow of Mount Ida, and in it the Old Man: gold, silver, brass, iron, and one foot of clay. He faces Rome (-Z), so he is seen from behind and below. */
type N = Node<'float'>;
const H = 5;                                                          // metres to one unit of the model: he stands twelve metres tall
const BANDS = { neck: 2.02, fork: 1.2, sole: 0.3 };
function body() {
  const both = (l: Lump[]) => mirror(l), v = (x: number, y: number, z: number): Vec => [x, y, z];
  const l: Lump[] = [
    // Trunk, a heavy old back, and the head bowed a little under its own gold.
    egg(v(0, 1.72, 0.01), v(0.29, 0.26, 0.17), 0.1), egg(v(0, 1.42, 0), v(0.23, 0.22, 0.145), 0.1), egg(v(0, 1.2, 0.01), v(0.24, 0.17, 0.165), 0.08), limb(v(0, 1.9, 0.03), v(0, 2.09, -0.02), 0.1, 0.085, 0.07),
    egg(v(0, 2.24, -0.03), v(0.115, 0.15, 0.135), 0.05), ...chain([v(0, 2.16, -0.13), v(0, 2.02, -0.2), v(0, 1.86, -0.2), v(0, 1.72, -0.17)], [0.08, 0.1, 0.07, 0.015], 0.06), egg(v(0, 2.23, -0.165), v(0.022, 0.04, 0.03), 0.03),
    ...both([egg(v(0.12, 1.79, 0.1), v(0.12, 0.15, 0.07), 0.07), egg(v(0.1, 1.15, 0.1), v(0.12, 0.12, 0.1), 0.06), egg(v(0.13, 1.8, -0.09), v(0.13, 0.09, 0.07), 0.06), egg(v(0.3, 1.86, 0.01), v(0.115, 0.115, 0.11), 0.07)]),
    // Left arm at his side; right hand on a staff that is long gone.
    ...chain([v(-0.33, 1.84, 0.01), v(-0.4, 1.52, 0.04), v(-0.36, 1.22, -0.06)], [0.088, 0.072, 0.05], 0.05), egg(v(-0.355, 1.12, -0.09), v(0.05, 0.085, 0.05), 0.04),
    ...chain([v(0.33, 1.84, 0.01), v(0.45, 1.56, 0.02), v(0.42, 1.48, -0.27)], [0.088, 0.072, 0.048], 0.05), egg(v(0.415, 1.49, -0.34), v(0.055, 0.06, 0.065), 0.04),
    // Legs. The right one bears him.
    ...chain([v(0.12, 1.12, 0.01), v(0.125, 0.66, 0.0), v(0.12, 0.14, 0.05)], [0.14, 0.088, 0.055], 0.05), egg(v(0.13, 0.5, 0.05), v(0.075, 0.17, 0.075), 0.05), limb(v(0.12, 0.055, 0.09), v(0.135, 0.04, -0.17), 0.06, 0.05, 0.05),
    ...chain([v(-0.13, 1.12, 0.01), v(-0.17, 0.67, -0.09), v(-0.18, 0.14, 0.02)], [0.138, 0.086, 0.054], 0.05), egg(v(-0.18, 0.5, 0.0), v(0.073, 0.17, 0.073), 0.05), limb(v(-0.18, 0.05, 0.06), v(-0.22, 0.04, -0.19), 0.055, 0.045, 0.05),
    // A cloth round the hips, knotted behind.
    ...chain([v(-0.2, 1.24, 0.13), v(0, 1.2, 0.19), v(0.2, 1.24, 0.13)], [0.045, 0.06, 0.045], 0.05), ...chain([v(0.03, 1.2, 0.2), v(0.05, 1.0, 0.2), v(0.03, 0.82, 0.17)], [0.055, 0.075, 0.03], 0.05),
    block(v(0, -0.06, 0), v(0.5, 0.08, 0.42), 0.04, 0.02, 0.2),
  ];
  // Hair and beard hang in cords.
  for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 3.7, x = Math.sin(a), z = Math.cos(a); l.push(...chain([v(x * 0.085, 2.35, z * 0.1 - 0.03), v(x * 0.135, 2.2, z * 0.14 - 0.03), v(x * 0.15, 2.05, z * 0.13)], [0.03, 0.034, 0.012], 0.018)); }
  const gold = new Color(0xd9a238), silver = new Color(0xb9bec4), brass = new Color(0x9a6426), iron = new Color(0x3a3a40), clay = new Color(0x9c5636), stone = new Color(0x3a3432), c = new Color();
  return sculpt(l, 0.02, (x, y, z) => {
    const arm = Math.abs(x) > 0.27 && y > 1; if (y < 0.03) return c.copy(stone); if (y > BANDS.neck + (z < -0.1 ? -0.36 : 0) && !arm) return c.copy(gold); if (arm || y > 1.5) return c.copy(silver); if (y > BANDS.fork - 0.16) return c.copy(brass); return c.copy(x > 0.02 && x < 0.24 && y < BANDS.sole ? clay : iron);
  }).scale(H, H, H);
}
/** Metal by its height, cloven by one long crack from the breast to the heel, and wet below it. */
function metal() {
  const m = new MeshStandardNodeMaterial(), p = positionLocal.div(H), n = mx_noise_float(p.mul(9)), f = mx_noise_float(p.mul(34)), tint = vertexColor() as unknown as Node<'vec3'>;
  const clayey = smoothstep(BANDS.sole + 0.02, BANDS.sole - 0.02, p.y).mul(smoothstep(0, 0.02, p.x)), low = smoothstep(0.025, 0.04, p.y), notGold = smoothstep(1.98, 1.9, p.y);
  const line = (s: number, wide: number) => { const a = mx_noise_float(vec3(p.x.mul(3.1).add(s), p.y.mul(1.5), p.z.mul(3.1).sub(s))).add(mx_noise_float(p.mul(13).add(s)).mul(0.13)); return smoothstep(wide, wide * 0.35, abs(a)); };
  const crack = line(2.3, 0.022).max(line(7.9, 0.009)).mul(notGold).mul(low), wet = smoothstep(0.02, 0.4, mx_noise_float(vec3(p.x.mul(24), p.y.mul(1.6).add(time.mul(0.16)), p.z.mul(24)))).mul(notGold).mul(low);
  m.colorNode = mix(tint.mul(n.mul(0.35).add(f.mul(0.14)).add(0.85)), color(0x050608), crack.mul(0.95)); m.metalnessNode = float(0.82).mul(low).mul(clayey.oneMinus()).mul(crack.oneMinus());
  m.roughnessNode = mix(mix(float(0.58).add(n.mul(0.2)), float(0.95), clayey), float(0.2), wet.mul(0.6)); m.emissiveNode = color(0x7fa6b8).mul(wet.mul(crack.add(0.02)).mul(0.25)); m.normalNode = relief(f.mul(0.02).add(n.mul(0.05)).sub(crack.mul(0.16)) as unknown as N, 0.9); return m;
}
const LEDGE = 7;
const floorY = (x: number, z: number) => { const r = Math.hypot(x, z), bed = Math.max(0, 1 - Math.abs(z + 0.5 * Math.sin(x * 0.8)) / 1.3) * smooth(0.6, 2.6, x) * 0.42; return (noise(x * 0.5, 2, z * 0.5) - 0.5) * 0.7 * smooth(2.2, 6, r) + (noise(x * 2, 3, z * 2) - 0.5) * 0.16 * smooth(1.8, 3, r) - bed - 0.12 - smooth(LEDGE, LEDGE + 1.1, x + (noise(0, 5, z * 0.7) - 0.5) * 1.6) * 14; };
export function crete(): Object3D {
  const { root, g, lamp } = place({ id: 'violence.crete', canto: '', teach: { point: '', source: '' }, shots: SHOTS }, { sun: 0.02, fill: 0.16, fog: 0x07090c, thick: 0.018, lamp: 0xffb878 }, run);
  const man = new Mesh(body(), metal()); man.castShadow = man.receiveShadow = true; g.add(man);
  const paint = (q: BufferGeometry) => { const n = q.attributes.position!.count; q.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).fill(0.8), 3)); q.computeVertexNormals(); return q; };
  const ground = new PlaneGeometry(44, 44, 190, 190).rotateX(-Math.PI / 2), gp = ground.attributes.position!; for (let i = 0; i < gp.count; i++) gp.setY(i, floorY(gp.getX(i), gp.getZ(i)));
  const wall = new CylinderGeometry(1, 1, 34, 150, 70, true), w = wall.attributes.position!;
  for (let i = 0; i < w.count; i++) { const y = w.getY(i) + 9, a = Math.atan2(w.getZ(i), w.getX(i)), r = 17 - smooth(2, 26, y) * 12.5 + (noise(Math.cos(a) * 2.4 + 9, y * 0.22, Math.sin(a) * 2.4 + 9) - 0.5) * 7 + (noise(Math.cos(a) * 9 + 9, y * 0.8, Math.sin(a) * 9 + 9) - 0.5) * 2; w.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r); }
  const rock = MATTER.rock!().clone(); rock.side = DoubleSide; for (const q of [ground, wall]) { const m = new Mesh(paint(q), rock); m.receiveShadow = true; g.add(m); }
  // Tears: a pool about his feet, a stream from it, and the edge they go over.
  const water = new MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0, transparent: true }), rip = mx_noise_float(vec3(positionWorld.x.mul(1.6).sub(time.mul(1.1)), positionWorld.y.mul(0.8).add(time.mul(1.6)), positionWorld.z.mul(3.4)));
  water.colorNode = mix(color(0x0a1216), color(0x54707c), smoothstep(0.15, 0.6, rip)); water.emissiveNode = color(0x8fb4c4).mul(smoothstep(0.28, 0.7, rip).mul(0.16)); water.normalNode = relief(rip.mul(0.05) as unknown as N, 1); water.opacityNode = float(0.9);
  const NX = 90, NZ = 8, run2 = new PlaneGeometry(1, 1, NX, NZ), rp = run2.attributes.position!; for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const u = i / NX, s = u * 19 - 2.4, over = Math.max(0, s - LEDGE - 0.35), x = over ? LEDGE + 0.35 + 1.1 * (1 - Math.exp(-over * 0.5)) : s, y = -0.24 - (over ? over ** 1.25 : 0), half = s < 1.9 ? 2.3 * Math.sqrt(Math.max(0.02, 1 - (s / 2.4) ** 2)) + smooth(0, 2, s) * 0.7 : 0.85 + 0.15 * Math.sin(s * 2); rp.setXYZ(j * (NX + 1) + i, x, y + 0.03 * Math.sin(j * 2 + i), (j / NZ * 2 - 1) * half - 0.5 * Math.sin(Math.max(0, s) * 0.8)); }
  run2.computeVertexNormals(); water.side = DoubleSide; const stream = new Mesh(run2, water); stream.receiveShadow = true; g.add(stream);
  // One shaft of day comes in at the top of the mountain and lies on the gold.
  const day = new SpotLight(0xdfe8f2, 0, 60, 0.3, 0.7, 1); day.position.set(-3, 27, 5); day.target.position.set(0, 7, 0); root.add(day, day.target);
  const beam = new Mesh(new CylinderGeometry(1.6, 5.2, 27, 40, 1, true).translate(0, 13.5, 0), new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false })), bm = beam.material as MeshBasicNodeMaterial, bu = uv();
  bm.colorNode = color(0xb8cadb); bm.opacityNode = smoothstep(0, 0.35, bu.y).mul(mx_noise_float(vec3(bu.x.mul(14), bu.y.mul(1.2), time.mul(0.05))).mul(0.5).add(0.6)).mul(smoothstep(0.1, 0.9, abs(normalView.z))).mul(0.055); beam.rotation.set(0.12, 0, 0.1); g.add(beam);
  // They fall one after another, from the breast, the hands and the hips.
  const FROM: [number, number, number][] = [[-0.36, 1.05, -0.09], [0.41, 1.43, -0.34], [0.1, 1.0, 0.2], [-0.16, 1.03, 0.16], [0.04, 0.82, 0.18], [-0.2, 0.6, -0.12], [0.22, 1.02, 0.02], [-0.02, 1.7, -0.19]], n = 40, dm = new MeshStandardNodeMaterial({ color: 0x9fc0d0, roughness: 0.05, metalness: 0 }); dm.emissiveNode = color(0x9fc4d6).mul(0.35);
  const drops = new InstancedMesh(new IcosahedronGeometry(0.035, 1), dm, n), o = new Object3D(); drops.frustumCulled = false; g.add(drops);
  function run(q: { i: number }, t: number) {
    const inside = q.i > 0 && q.i < 6; g.visible = inside; day.intensity = inside ? 170 : 0; lamp.position.set(q.i === 5 ? 9 : 4.5, q.i === 5 ? 2.2 : 3.4, 7); lamp.intensity = inside ? 30 : 0;
    for (let k = 0; k < n; k++) { const p = FROM[k % FROM.length]!, y0 = p[1] * H, f = (t * 0.42 + k * 0.618) % 1.6, y = y0 - 4.9 * f * f; o.position.set(p[0] * H + Math.sin(k * 7) * 0.12, y, p[2] * H + Math.cos(k * 5) * 0.12); o.scale.set(1, 1 + f * 4, 1).multiplyScalar(y > -0.2 ? 1 : 0); o.updateMatrix(); drops.setMatrixAt(k, o.matrix); } drops.instanceMatrix.needsUpdate = true;
  }
  // The first and last shots are beside the stream, in the level's own light.
  const own = root.userData.tick as Tick; root.userData.tick = ((t, dt, sim, on) => own(t, dt, sim, on && on.shot > 0 && on.shot < SHOTS.length - 1 ? on : null)) satisfies Tick; return root;
}
