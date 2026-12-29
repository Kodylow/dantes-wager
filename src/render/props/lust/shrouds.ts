import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import { attribute, mix, smoothstep, uv, vec3 } from 'three/tsl';
import level from '../../../levels/lust.ts';
import { mx_noise_float } from '../../noise.ts';
import type { Tick } from '../types.ts';

/** The winding sheets of the Carried. They stream out behind whoever the wind has, so that the way he is going can be read from across the crown, and wrap the Clasped in one another; on the ground they drag. */
const N = 15, PER = 3, LEN = 0.27;
export function shrouds(r: () => number): Mesh {
  const who = level.enemies.filter(e => e.breed === 'carried' || e.breed === 'clasped'), n = who.length * PER, pos = new Float32Array(n * N * 6), uvs = new Float32Array(n * N * 4), hue = new Float32Array(n * N * 6), idx: number[] = [], P = new Float32Array(n * N * 3), seeds = Array.from({ length: n }, () => r() * 50);
  who.forEach((e, w) => { for (let k = 0; k < PER; k++) for (let i = 0; i < N; i++) { const o = (w * PER + k) * N + i; for (let s = 0; s < 2; s++) { uvs[(o * 2 + s) * 2] = s; uvs[(o * 2 + s) * 2 + 1] = i / (N - 1); hue[(o * 2 + s) * 3] = e.breed === 'clasped' ? 1 : 0; hue[(o * 2 + s) * 3 + 1] = w * 7.3 + k * 3.1; } if (i < N - 1) idx.push(o * 2, o * 2 + 1, o * 2 + 2, o * 2 + 1, o * 2 + 3, o * 2 + 2); } });
  const g = new BufferGeometry(), a = new BufferAttribute(pos, 3); a.setUsage(DynamicDrawUsage); g.setAttribute('position', a); g.setAttribute('uv', new BufferAttribute(uvs, 2)); g.setAttribute('hue', new BufferAttribute(hue, 3)); g.setIndex(idx); g.computeVertexNormals();
  const h = attribute<'vec3'>('hue', 'vec3'), v = uv(), m = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.95 }), weave = mx_noise_float(vec3(v.x.mul(9), v.y.mul(30), h.y)), tear = mx_noise_float(vec3(v.x.mul(5), v.y.mul(5), h.y.add(9)));
  const cloth = mix(vec3(0.17, 0.17, 0.185), vec3(0.3, 0.022, 0.02), h.x).mul(weave.mul(0.35).add(0.85)); m.colorNode = cloth; m.emissiveNode = cloth.mul(0.05);
  // Whole at the shoulder, rags at the end.
  m.opacityNode = smoothstep(0.02, 0.1, tear.mul(0.75).add(0.62).sub(v.y.mul(0.72)).sub(v.x.sub(0.5).abs().mul(v.y).mul(0.7))); m.alphaTest = 0.5;
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false; const on = new Uint8Array(who.length); let ids = new Map<string, number>();
  mesh.userData.tick = ((time, dt, sim) => {
    if (ids.size !== sim.enemies.length) ids = new Map(sim.enemies.map((e, i) => [e.id, i])); let any = false; const T = sim.time;
    who.forEach((spawn, w) => {
      const e = sim.enemies[ids.get(spawn.id) ?? -1], /* In a finisher his body is drawn where the hands are, not where he stands: no cloth is left behind in the air. */ here = !!e && e.state !== 'dormant' && e.state !== 'held' && !(e.state === 'dead' && e.t > 40); if (!here) { if (on[w]) { on[w] = 0; pos.fill(0, w * PER * N * 6, (w + 1) * PER * N * 6); any = true; } return; } any = true;
      const up = !!e.wing?.up, dead = e.state === 'dead' || e.state === 'down', yaw = e.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), v = e.wing?.v ?? { x: 0, y: 0, z: 0 }, floor = sim.world.ground(e.p.x, e.p.z, e.p.y + 0.6, 0)?.y ?? -99;
      for (let k = 0; k < PER; k++) {
        const q = (w * PER + k) * N, sd = seeds[w * PER + k]!, side = (k - 1) * 0.17, ax = e.p.x - fz * side - fx * (up ? 0.05 : 0.16), ay = e.p.y + (dead ? 0.22 : up ? 1.05 : 1.38) - Math.abs(k - 1) * 0.06, az = e.p.z + fx * side - fz * (up ? 0.05 : 0.16), len = LEN * (up ? 1 : 0.42) * (0.85 + (sd % 1) * 0.4);
        const fresh = !on[w] || Math.hypot(P[q * 3]! - ax, P[q * 3 + 1]! - ay, P[q * 3 + 2]! - az) > 4; P[q * 3] = ax; P[q * 3 + 1] = ay; P[q * 3 + 2] = az;
        for (let i = 1; i < N; i++) {
          const o = (q + i) * 3, b = o - 3; if (fresh) { P[o] = ax; P[o + 1] = ay - i * 0.02; P[o + 2] = az; }
          const u = i / N, wave = Math.sin(T * 9 - i * 0.9 + sd) * u, wv = Math.cos(T * 7.3 - i * 0.7 + sd * 2) * u; // air drags it: back along his way when he flies, down when he does not
          P[o]! += dt * (up ? -v.x * 0.12 + wave * 2.6 - fz * side * 6 : wave * 0.25); P[o + 1]! += dt * (up ? -v.y * 0.1 + wv * 2.2 - 0.3 : -3.4); P[o + 2]! += dt * (up ? -v.z * 0.12 + wv * 2 + fx * side * 6 : wv * 0.25);
          if (P[o + 1]! < floor + 0.03) P[o + 1] = floor + 0.03 + k * 0.01; const dx = P[o]! - P[b]!, dy = P[o + 1]! - P[b + 1]!, dz = P[o + 2]! - P[b + 2]!, l = Math.hypot(dx, dy, dz) || 1, c = Math.min(1, len / l); P[o] = P[b]! + dx * c; P[o + 1] = P[b + 1]! + dy * c; P[o + 2] = P[b + 2]! + dz * c;
        }
        for (let i = 0; i < N; i++) {
          const o = (q + i) * 3, j = Math.max(1, i) * 3 + q * 3, dx = P[j]! - P[j - 3]!, dy = P[j + 1]! - P[j - 2]!, dz = P[j + 2]! - P[j - 1]!, l = Math.hypot(dx, dy, dz) || 1, tw = Math.sin(T * 3 + sd - i * 0.35) * 0.9 * (up ? 1 : 0.2) + (k - 1) * 0.5;
          // Across the way it runs, and turning as it goes.
          let sx = dz, sz = -dx; const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl; if (sl < 0.02) { sx = -fz; sz = fx; } const cx = (dy * sz) / l, cy = (dz * sx - dx * sz) / l, cz = -(dy * sx) / l, C = Math.cos(tw), S = Math.sin(tw), half = 0.15 + 0.14 * Math.sin(Math.min(1, i / N * 1.5) * 1.57), X = (sx * C + cx * S) * half, Y = cy * S * half, Z = (sz * C + cz * S) * half, z = (q + i) * 6;
          pos[z] = P[o]! - X; pos[z + 1] = P[o + 1]! - Y; pos[z + 2] = P[o + 2]! - Z; pos[z + 3] = P[o]! + X; pos[z + 4] = P[o + 1]! + Y; pos[z + 5] = P[o + 2]! + Z;
        }
      } on[w] = 1;
    });
    mesh.visible = any; if (any) { a.needsUpdate = true; g.computeVertexNormals(); g.getAttribute('normal').needsUpdate = true; } void time;
  }) satisfies Tick;
  return mesh;
}
