import { AdditiveBlending, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Sphere, Vector3 } from 'three/webgpu';
import { attribute, cameraPosition, color, cos, float, fract, positionLocal, positionWorld, sin, smoothstep, uniform, uv, varying, vec3 } from 'three/tsl';
import level from '../../../levels/lust.ts';
import { mx_noise_float } from '../../noise.ts';
import type { Tick } from '../types.ts';

/** Where the storm breaks up through the crown. Before it rises the dust runs in a ring upon the floor; then it stands to its full height, and falls in again. */
export function columns(r: () => number): Group {
  const g = new Group(), clock = uniform(0), all: { i: number; tall: { value: number }; open: { value: number } }[] = [];
  level.winds.forEach((w, i) => {
    if (!w.id || w.dir.y < 0.5) return; const { c, h } = w.zone, H = h.y * 2 + 3, R = h.x, tall = uniform(0), open = uniform(0), one = new Group(); one.position.set(c.x, c.y - h.y, c.z);
    const A: number[] = [], n = 170; for (let q = 0; q < n; q++) A.push(r() * 6.283, Math.sqrt(0.06 + r() * 0.94) * R, r(), 0.55 + r() * 0.75);
    const base = new PlaneGeometry(0.07, 1, 1, 14), q = new InstancedBufferGeometry(); q.index = base.index; q.setAttribute('position', base.getAttribute('position')); q.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(A), 4)); q.instanceCount = n;
    const a = attribute<'vec4'>('aA', 'vec4'), u = fract(a.z.add(clock.mul(a.w).mul(0.85))), v = u.add(positionLocal.y.mul(0.15)).clamp(0, 1), y = v.mul(tall).mul(H), turn = a.x.add(v.mul(1.9).mul(tall)).add(clock.mul(float(2.6).sub(tall.mul(1.4)))).add(positionLocal.y.mul(tall.oneMinus()).mul(0.5)), rad = a.y.mul(float(1.25).sub(v.mul(0.3)));
    const dir = vec3(cos(turn), 0, sin(turn)), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }); m.positionNode = dir.mul(rad).add(vec3(0, y.add(0.12), 0)).add(vec3(sin(turn).negate(), 0, cos(turn)).mul(positionLocal.x));
    const fade = varying(smoothstep(0, 0.08, v).mul(smoothstep(1, 0.6, v))), tail = varying(positionLocal.y.add(0.5)), soft = varying(positionLocal.x.mul(28.57)), far = positionWorld.distance(cameraPosition); m.colorNode = color(0xc9c2f2).mul(fade).mul(tail.clamp(0.001, 1).pow(1.4)).mul(smoothstep(1, 0, tail.sub(0.8).mul(5).clamp(0, 1))).mul(smoothstep(1, 0, soft.abs())).mul(open).mul(smoothstep(1.5, 9, far)).mul(0.13);
    // Enclose both the floor ring and the fully raised column. Keep transparent sort
    // centres on the original geometry, as for the streams.
    const half = (H + 0.12) / 2;
    const boundingSphere = new Sphere(new Vector3(0, half, 0), Math.hypot(half, R * 1.3 + 0.04));
    one.add(Object.assign(new Mesh(q, m), { boundingSphere }));
    const tube = new CylinderGeometry(R * 1.05, R * 1.3, 1, 28, 10, true).translate(0, 0.5, 0), w2 = uv(), ang = w2.x.mul(6.2832), up = w2.y.mul(H), torn = mx_noise_float(vec3(cos(ang).mul(1.8), up.mul(0.16).sub(clock.mul(1.9)), sin(ang).mul(1.8).add(clock.mul(0.5)))), k = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
    k.positionNode = positionLocal.mul(vec3(1, tall.mul(H).add(0.05), 1)); k.colorNode = color(0x6f68a8).mul(smoothstep(0.1, 0.75, torn)).mul(smoothstep(0, 0.1, w2.y)).mul(smoothstep(1, 0.55, w2.y)).mul(open).mul(smoothstep(2, 9, far)).mul(0.6); one.add(Object.assign(new Mesh(tube, k), { boundingSphere }));
    g.add(one); all.push({ i, tall, open });
  });
  g.userData.tick = ((_t, dt, sim) => { clock.value += dt; g.visible = false; for (const o of all) { const w = sim.level.winds[o.i]!, on = sim.isOn(w.id!), blow = on && sim.blowing(w), left = w.period - (sim.clock + w.phase) % w.period, warn = on && !blow && left < 1.3, e = (x: { value: number }, to: number, s: number) => { x.value += (to - x.value) * (1 - Math.exp(-dt * s)); }; e(o.tall, blow ? 1 : warn ? 0.07 : 0.03, blow ? 5 : 3); e(o.open, blow ? 1 : warn ? 0.9 : on ? 0.16 : 0, 5); if (o.open.value > 0.01) g.visible = true; } }) satisfies Tick; return g;
}
