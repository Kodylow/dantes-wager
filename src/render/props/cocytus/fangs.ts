import { type BufferGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three/webgpu';
import { color, positionGeometry, smoothstep, uniform } from 'three/tsl';
import { FANGS, LAKE as L, polar, yawAt } from '../../../levels/cocytus/plan.ts';
import * as F from '../../forms.ts';
import type { Tick } from '../types.ts';
import { hung } from './matter.ts';

type P3 = [number, number, number];
/** How long a blade of it takes to come down, from the roof to the floor. */ const FALLS = 0.42, LIES = 1.6, SPLINTERS = 40;

/** The hall of hanging ice before the first voice. A lid has frozen between the walls, and it hangs with blades; a fight shakes them loose. Each one is seen trembling, with its dust coming down, before it goes. */
export function fangs(rand: () => number): Group {
  const G = new Group(), { a0, a1, y } = FANGS, r0 = FANGS.r0 - 6, r1 = FANGS.r1 + 5, at = (u: number, v: number) => polar(a0 + (a1 - a0) * u, r0 + (r1 - r0) * v), top = L + y;
  // The underside sags where the most water ran, and those are the places it hangs from.
  const sag = (x: number, z: number) => { const n = F.noise(x * 0.11, 3.1, z * 0.11), m = F.noise(x * 0.34, 9.7, z * 0.34); return Math.max(0, n) * 3.2 + (1 - Math.abs(m)) ** 3 * 1.1; };
  /** It is broken away round the edge, and in two places right through. */
  const whole = (u: number, v: number) => { const p = at(u, v), e = Math.min(u, 1 - u) * 36, n = F.noise(p.x * 0.16, 20.5, p.z * 0.16) * 3.4; return Math.min(1, Math.max(0, (e - 2.6 + n) / 2.4)) * Math.min(1, Math.max(0, (0.52 - F.noise(p.x * 0.13, 41, p.z * 0.13)) * 5)); };
  const NU = 72, NV = 40, lid = (side: 1 | -1) => F.finish(F.sheet(NU, NV, (u, v): P3 => { const p = at(side > 0 ? u : 1 - u, v), k = whole(side > 0 ? u : 1 - u, v), s = sag(p.x, p.z), mid = top + 2.4; return [p.x, side > 0 ? mid - k * (2.4 + s) : mid + k * (1.1 + F.noise(p.x * 0.2, 60, p.z * 0.2) * 1.2), p.z]; }), 0.9, 0.55, 0.7);
  const parts: BufferGeometry[] = [];
  const blades: { x: number; y: number; z: number; l: number }[] = [];
  for (let i = 0, n = 0; i < 900 && n < 170; i++) {
    const u = rand(), v = 0.17 + rand() * 0.68, p = at(u, v), s = sag(p.x, p.z); if (whole(u, v) < 0.85 || rand() > 0.12 + s * 0.3) continue; n++;
    const l = Math.min(7.2, 0.9 + rand() ** 2 * 2.6 + s * (0.5 + rand() * 1.1)), h = top - s + 0.35; blades.push({ x: p.x, y: h, z: p.z, l });
    parts.push(F.place(F.dripGeo(rand, l, 0.09 + l * (0.05 + rand() * 0.025)), p.x, h, p.z, rand() * 6.3, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.06));
    for (let j = 0, m = 1 + Math.floor(rand() * 4); j < m; j++) { const a = rand() * 6.3, d = 0.25 + rand() * 0.8, q = l * (0.18 + rand() * 0.4); parts.push(F.place(F.dripGeo(rand, q, 0.05 + q * 0.05), p.x + Math.cos(a) * d, h + 0.05, p.z + Math.sin(a) * d, a)); }
  }
  const roof = new Mesh(F.merge([lid(1), lid(-1)]), hung), hangs = new Mesh(F.merge(parts), hung); roof.receiveShadow = hangs.receiveShadow = true; G.add(roof, hangs);

  // The way out is shut by the same thing, let down to the floor like a portcullis; when the last of them is dead it lets go and drops.
  const bars: BufferGeometry[] = [], out = polar(FANGS.gate, 65.5, L), gate = new Group(); for (let i = 0; i < 46; i++) { const x = -3.5 + 7 * (i + rand() * 0.8) / 46, l = i % 3 === 0 ? 12.6 + rand() * 0.8 : 5 + rand() * 7.5; bars.push(F.place(F.dripGeo(rand, l, 0.24 + rand() * 0.2 + l * 0.012), x, 13, (i % 3 - 1) * 0.42 + (rand() - 0.5) * 0.2, rand() * 6.3)); }
  for (let i = 0; i < 26; i++) { const h = 0.6 + rand() * 2.6; bars.push(F.place(F.dripGeo(rand, h, 0.3 + h * 0.08), -3.5 + 7 * rand(), 0, (rand() - 0.5) * 1.1, rand() * 6.3, Math.PI)); }
  const curtain = new Mesh(F.merge(bars), hung); curtain.castShadow = curtain.receiveShadow = true; gate.position.set(out.x, out.y, out.z); gate.rotation.y = yawAt(FANGS.gate) + Math.PI / 2; gate.add(curtain); G.add(gate); let gone = 0;

  // The ones that come down. Each keeps its place in the sim's list only while it is called, so it is known by the call itself.
  const great = [0, 1, 2].map(() => F.merge([0, 1, 2, 3].map(j => { const l = j ? 1.3 + rand() * 1.6 : 4.4, d = j ? 0.42 : 0, a = j * 2.1; return F.place(F.dripGeo(rand, l, j ? 0.17 : 0.4), Math.cos(a) * d, l, Math.sin(a) * d); }))); // its point is at the origin
  const disc = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), M = new Matrix4(), Q = new Quaternion(), S = new Vector3(), V = new Vector3(), O = new Vector3();
  const bits = new InstancedMesh(F.crystalGeo(rand, 0.42, 0.075), hung, 4 * SPLINTERS); bits.instanceMatrix.setUsage(DynamicDrawUsage); bits.castShadow = true; bits.receiveShadow = true; bits.frustumCulled = false; G.add(bits); M.makeScale(0, 0, 0); for (let i = 0; i < bits.count; i++) bits.setMatrixAt(i, M);
  const pool = Array.from({ length: 4 }, (_, k) => {
    const near = uniform(0), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), r = positionGeometry.xz.length();
    // The shade of it on the ice: wide and faint when it lets go, small and black when it lands. No ring is painted on the floor.
    m.colorNode = color(0x010304); m.opacityNode = smoothstep(1, near.mul(-0.55).add(0.7), r).mul(near.mul(0.62).add(0.2));
    const mark = new Mesh(disc, m), blade = new Mesh(great[k % 3]!, hung); mark.renderOrder = 2; blade.castShadow = true; mark.visible = blade.visible = false; G.add(mark, blade);
    const fly = Array.from({ length: SPLINTERS }, () => { const a = rand() * 6.3, s = 1.5 + rand() * 5.5; return { x: Math.cos(a) * s, y: 1.5 + rand() * 5.5, z: Math.sin(a) * s, spin: new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(), w: 4 + rand() * 12, k: 0.25 + rand() ** 2 * 1.3 }; });
    return { near, mark, blade, fly, call: null as object | null, p: new Vector3(), from: 0, lies: 0, yaw: rand() * 6.3 };
  });
  const mid = polar(FANGS.mid.a, FANGS.mid.r);
  G.userData.tick = ((time, dt, sim, scene) => {
    const P = scene?.eye ?? sim.player.p; G.visible = P.y < -12 && Math.hypot(P.x - mid.x, P.z - mid.z) < 90; if (!G.visible) return;
    gone = sim.isOn('gate0') ? 0 : gone + dt; curtain.visible = gone < 1.2; curtain.position.y = -9.8 * gone * gone * 1.1;
    const calls = sim.strikes.filter(s => s.id === 'fangs' || s.id === 'fangs-stray');
    for (const s of calls) if (!pool.some(p => p.call === s)) { const p = pool.find(q => !q.call && q.lies <= 0) ?? pool.find(q => !q.call); if (!p) continue; p.call = s; p.lies = 0; p.p.set(s.p.x, s.p.y, s.p.z); const b = blades.reduce((m, q) => Math.hypot(q.x - s.p.x, q.z - s.p.z) < Math.hypot(m.x - s.p.x, m.z - s.p.z) ? q : m); p.from = b.y - s.p.y - 4.4; }
    pool.forEach((p, k) => {
      const s = calls.find(q => q === p.call), left = s ? s.dur - s.t : 0;
      if (p.call && !s) { p.call = null; p.lies = LIES; }
      p.lies = Math.max(0, p.lies - dt); p.mark.visible = !!s; p.blade.visible = !!s;
      if (s) {
        p.near.value = s.t / s.dur; p.mark.position.set(p.p.x, p.p.y + 0.05, p.p.z); p.mark.scale.setScalar(s.r * (1.15 - 0.45 * p.near.value));
        const u = Math.max(0, 1 - left / FALLS), shake = left > FALLS ? 0.05 * (1 - left / s.dur) : 0; p.blade.position.set(p.p.x + Math.sin(time * 71 + k) * shake, p.p.y + p.from * (1 - u * u) - 0.3 * u, p.p.z + Math.cos(time * 83 + k) * shake); p.blade.rotation.set(0, p.yaw, 0);
      }
      const t = LIES - p.lies; for (let i = 0; i < SPLINTERS; i++) {
        const f = p.fly[i]!; if (p.lies <= 0) M.makeScale(0, 0, 0); else { const land = f.y / 9.8 * 2 + 0.12, q = Math.min(t, land), slide = t > land ? (1 - Math.exp(-(t - land) * 3)) / 3 * 0.5 : 0; O.set(p.p.x + f.x * (q + slide), p.p.y + Math.max(0.05, 0.4 + f.y * q - 9.8 * q * q), p.p.z + f.z * (q + slide)); Q.setFromAxisAngle(f.spin, f.w * q + k); if (t > land) Q.multiply(new Quaternion().setFromAxisAngle(V.set(f.z, 0, -f.x).normalize(), 0.4)); S.setScalar(f.k * Math.min(1, p.lies * 2.5)); M.compose(O, Q, S); }
        bits.setMatrixAt(k * SPLINTERS + i, M);
      }
    }); bits.instanceMatrix.needsUpdate = true;
  }) as Tick;
  return G;
}
