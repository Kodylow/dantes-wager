import { AdditiveBlending, Box3, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, DataUtils, DoubleSide, Group, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, MeshBasicNodeMaterial, PlaneGeometry, RepeatWrapping, RGBAFormat, Sphere, Vector3, type Node } from 'three/webgpu';
import { attribute, cameraPosition, color, cos, cross, float, fract, normalize, positionLocal, positionWorld, sin, smoothstep, texture, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import level from '../../../levels/lust.ts';
import { AXIS } from '../../../levels/lust/plan.ts';
import { Air } from '../../../sim/flight.ts';
import type { Tick } from '../types.ts';
import { mx_noise_float } from '../../noise.ts';
type R = () => number; type F = Node<'float'>;
const N = 256;
/** A river of air, drawn so that it can be read from outside and felt from within: a faint torn skin, long threads of dust running with it, and brighter ones where it has just opened. */
export function winds(r: R): Group {
  const g = new Group(), clock = uniform(0), all: { id: string; open: { value: number } }[] = [];
  for (const st of level.streams ?? []) {
    const air = new Air(st), L = air.length, data = new Uint16Array(N * 4), open = uniform(0), R0 = air.radius;
    // Positions kept near the axis, where half floats are fine to three centimetres.
    for (let i = 0; i < N; i++) { const p = air.point(st.loop ? L * i / N : L * i / (N - 1)); [p.x - AXIS.x, p.y, p.z - AXIS.z, 1].forEach((v, k) => data[i * 4 + k] = DataUtils.toHalfFloat(v)); }
    const t = new DataTexture(data, N, 1, RGBAFormat, HalfFloatType); t.minFilter = t.magFilter = LinearFilter; t.wrapS = st.loop ? RepeatWrapping : ClampToEdgeWrapping; t.needsUpdate = true;
    const at = (u: F) => texture(t, vec2(st.loop ? u.add(0.5 / N) : u.mul((N - 1) / N).add(0.5 / N), float(0.5))).level(float(0)).xyz.add(vec3(AXIS.x, 0, AXIS.z)), eps = 0.6 / L;
    const ends = (u: F): F => st.loop ? float(1) : smoothstep(0, 6 / L, u).mul(float(1).sub(smoothstep(1 - 6 / L, 1, u)));
    // Threads.
    const A: number[] = [], n = Math.round(L * (st.id === 'gale' ? 2.6 : 3.4)); for (let i = 0; i < n; i++) A.push(r(), r() * 6.283, Math.sqrt(0.12 + r() * 0.88) * R0 * 1.04, 0.7 + r() * 0.6);
    const base = new PlaneGeometry(0.022, 1, 1, 5).rotateX(-Math.PI / 2), q = new InstancedBufferGeometry(); q.index = base.index; q.setAttribute('position', base.getAttribute('position')); q.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(A), 4)); q.instanceCount = n;
    const a = attribute<'vec4'>('aA', 'vec4'), head = fract(a.x.add(clock.mul(air.speed * 1.35 / L).mul(a.w))), len = a.w.mul(3.6 / L), u = head.add(positionLocal.z.mul(len)), c = at(u), d = normalize(at(u.add(eps)).sub(at(u.sub(eps)))), s = normalize(cross(d, vec3(0.001, 1, 0))), v = cross(s, d), ang = a.y.add(u.mul(L * 0.07)).add(clock.mul(0.25));
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }); m.positionNode = c.add(s.mul(cos(ang)).add(v.mul(sin(ang))).mul(a.z)).add(s.mul(positionLocal.x).add(v.mul(positionLocal.y)));
    const tail = varying(positionLocal.z.add(0.5)), end = varying(ends(u)), far = positionWorld.distance(cameraPosition);
    m.colorNode = color(st.off ? 0xd8d0ff : st.id === 'thread' ? 0x9db4d8 : 0xa79fd6).mul(tail.clamp(0.001, 1).pow(1.6)).mul(end).mul(open).mul(smoothstep(0.7, 4, far)).mul(float(1).sub(smoothstep(40, 150, far))).mul(st.off ? 0.75 : 0.5);
    // The shader interpolates the packed samples, including the loop seam. Bound those
    // exact positions, plus the widest orbit, half the ribbon and rounding error.
    const path = new Box3(), point = new Vector3();
    for (let i = 0; i < data.length; i += 4) path.expandByPoint(point.set(
      DataUtils.fromHalfFloat(data[i]) + AXIS.x, DataUtils.fromHalfFloat(data[i + 1]), DataUtils.fromHalfFloat(data[i + 2]) + AXIS.z,
    ));
    const boundingSphere = path.getBoundingSphere(new Sphere());
    boundingSphere.radius += R0 * 1.04 + 0.05;
    // Object bounds leave the geometry centre used for transparent sorting untouched.
    g.add(Object.assign(new Mesh(q, m), { boundingSphere }));
    // Skin: seen edge on, torn into strips, gone when the eye is inside it.
    const seg = Math.round(L / 1.6), ring = 14, pos: number[] = [], uvs: number[] = [], idx: number[] = [];
    for (let i = 0; i <= seg; i++) { const sm = i / seg * L, p = air.point(sm), f = air.frame(sm); for (let j = 0; j <= ring; j++) { const w = j / ring * Math.PI * 2, x = Math.cos(w) * R0, y = Math.sin(w) * R0; pos.push(p.x + f.r.x * x + f.u.x * y, p.y + f.r.y * x + f.u.y * y, p.z + f.r.z * x + f.u.z * y); uvs.push(i / seg, j / ring); if (i < seg && j < ring) { const o = i * (ring + 1) + j; idx.push(o, o + ring + 1, o + 1, o + 1, o + ring + 1, o + ring + 2); } } }
    const tube = new BufferGeometry(); tube.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); tube.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); tube.setIndex(idx); tube.computeVertexNormals();
    const w = uv(), wy = w.y.mul(6.2832), along = w.x.mul(L), torn = mx_noise_float(vec3(cos(wy).mul(2.6), sin(wy).mul(2.6), along.sub(clock.mul(air.speed)).mul(0.11))), fine = mx_noise_float(vec3(cos(wy).mul(7), sin(wy).mul(7), along.sub(clock.mul(air.speed * 1.3)).mul(0.2)));
    const k = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }); k.colorNode = color(0x7f76b4).mul(smoothstep(0.05, 0.75, torn.add(fine.mul(0.5)))).mul(ends(w.x)).mul(open).mul(smoothstep(3, 14, far)).mul(float(1).sub(smoothstep(50, 140, far))).mul(st.off ? 0.34 : 0.2);
    g.add(new Mesh(tube, k)); all.push({ id: st.id, open });
  }
  let first = true;
  const tick: Tick = (_t, dt, sim, scene) => {
    clock.value += dt; const calm = !!scene && (scene.id === 'lust-francesca' || scene.id === 'lust-book');
    for (const s of all) { const want = calm || !sim.isOn(s.id) ? 0 : sim.player.stream === s.id ? 1.25 : 1; s.open.value += (want - s.open.value) * (first ? 1 : 1 - Math.exp(-dt * 1.3)); } first = false;
  }; g.userData.tick = tick; return g;
}
