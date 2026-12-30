import { Group, Matrix4, Vector3 } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import { G, type Geryon } from '../../sim/guardians/geryon.ts';
import { clamp, lerp } from '../../sim/math.ts';
import type { GuardianRig } from './index.ts';
import { makeFigure } from '../characters.ts';
import { makeBody, SPINE, STEP, zAt } from './geryon/body.ts';
import { Course } from './geryon/course.ts';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), smooth = (u: number) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };
/** "The image of deceit" (17.7). Everything is read from the sim: the spine from `spine`, the signs from `face` and `sting`. */
export function geryonRig(g: Geryon, _sim: Sim): GuardianRig {
  const root = new Group(), body = makeBody(), course = new Course(g), virgil = makeFigure('virgil'), man = new Group(), TRUNK = Math.round((G.neck + G.trunk) / STEP);
  man.add(virgil.root); root.add(body.mesh, body.head, body.sting, man, course.root); root.userData.tris = () => body.tris + course.tris;
  const pts = Array.from({ length: SPINE }, () => V()), up = V(), t = V(), x = V(), m = new Matrix4();
  /** The tail's way through the air, from its root. He bears it like a scorpion: up behind, over the riders, the fork before their eyes. Coordinates are the rider's own: right, up, back. */
  const tail = (clock: number) => {
    const s = g.sting, qv = g.quiver * 0.09, jx = Math.sin(clock * 47) * qv, jy = Math.sin(clock * 53 + 1) * qv, sway = Math.sin(clock * 0.9) * (1 - Math.min(1, Math.hypot(s.x, s.y))), over = g.state === 'rest' || g.state === 'mount' ? 0 : g.state === 'shove' ? smooth((g.t - 1.5) / 4) : g.state === 'won' ? 1 - smooth(g.t / 1.4) : 1, n = Math.min(1, Math.hypot(s.x, s.y));
    const A = [V(0.5, 0.9, 14.8), V(1.2, 4.6, 17.4), V(1, 8.9, 15), V(0.5, 10.6, 8.2), V(-s.x * 0.9 + sway * 0.5, 8.7 - s.y * 0.7, 0.4), V(s.x * 0.7 + Math.abs(s.y) * 1.2 + sway, 6.7 - s.y * 0.5 + (1 - n) * 1.9, -2.4), V(s.x * 3.1 + Math.abs(s.y) * 1.5 + sway * 1.5 + jx, 5.8 + s.y * 1.7 + (1 - n) * 1.9 + jy, -3.2 - (1 - n) * 1.6)];
    // Down in the void when he lies on the brink, the fork curled up (17.25-26).
    const R = [V(0.6, -4.6, 14.6), V(1.6, -7.2, 16.4), V(3.2, -8.1, 18.6), V(4.6, -7, 20.4), V(5, -5, 20.8), V(4.6, -3.2, 20), V(4.1 + jx * 3, -2, 18.7 + jy * 3)];
    const H = [V(0, 0, 14.4), V(0.4, -0.1, 17), V(-0.4, 0.1, 19.6), V(0.3, 0, 22), V(-0.3, 0.1, 24.4), V(0.2, 0, 26), V(0, 0.2, 28)];
    const back = Math.max(smooth(g.hidden), g.state === 'won' ? smooth(g.t / 1.4) : 0); let P = A.map((a, i) => a.clone().lerp(R[i], over < 1 && g.state !== 'won' ? 1 - over : 0).lerp(H[i], back));
    if (g.stoop > 0.01) P = P.map((a, i) => a.lerp(H[i].clone().setY(H[i].y + 1.5 + i * 0.3), smooth(g.stoop) * 0.55));
    if (g.strike > 0 && back < 0.5) { const k = smooth(g.strike), aside = g.strike < 1 && strikeWas > g.strike ? 1 : 0; P[4].lerp(V(aside * 1.6, 6.6, 3.4), k); P[5].lerp(V(aside * 2.2, 5.2, 2.6), k); P[6].lerp(V(aside * 2.6, 3.3, 1.8), k); } strikeWas = g.strike; return P;
  };
  let strikeWas = 0, clock = 0;
  const frame = (o: Vector3, yaw: number, p: Vector3) => { const c = Math.cos(yaw), s = Math.sin(yaw); return V(o.x + p.x * c + p.z * s, o.y + p.y, o.z - p.x * s + p.z * c); };
  const cat = (P: Vector3[], u: number, out: Vector3) => { const f = Math.min(P.length - 1.0001, u * (P.length - 1)), i = Math.floor(f), w = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], h = (j: 'x' | 'y' | 'z') => 0.5 * (2 * b[j] + (c[j] - a[j]) * w + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * w * w + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * w ** 3); return out.set(h('x'), h('y'), h('z')); };
  return {
    root,
    update(sim, dt) {
      clock = sim.time; if (g.state === 'won' && g.t > 6) root.visible = false;
      for (let i = 0; i <= TRUNK; i++) { const p = g.spine(zAt(i)); pts[i].set(p.x, p.y, p.z); }
      // The tail hangs in the rider's frame, softly joined to the last of the trunk.
      const o = g.spine(G.seat), yaw = g.yaw + (g.look - g.yaw) * 0.6, O = V(o.x, o.y, o.z), K = [pts[TRUNK - 1].clone(), pts[TRUNK].clone(), ...tail(clock).map(p => frame(O, yaw, p.setZ(p.z - G.seat)))], gone = g.state === 'won' ? smooth(g.t / 1.4) : 0, N = 90; if (gone > 0) for (let i = 2; i < K.length; i++) { const p = g.spine(G.trunk + (i - 1) * 2.9); K[i].lerp(V(p.x, p.y, p.z), gone); }
      const len = [0], line = [cat(K, 0, V())];
      for (let i = 1; i <= N; i++) { line.push(cat(K, i / N, V())); len.push(len[i - 1] + line[i].distanceTo(line[i - 1])); }
      const l0 = len[Math.round(N / (K.length - 1))], cnt = SPINE - 1 - TRUNK; let j = 1; for (let i = 1; i <= cnt; i++) { const want = l0 + (len[N] - l0) * i / cnt; while (j < N && len[j] < want) j++; pts[TRUNK + i].copy(line[j - 1]).lerp(line[j], clamp((want - len[j - 1]) / Math.max(1e-4, len[j] - len[j - 1]), 0, 1)); }
      // Frames slide along the chain without twisting; the trunk banks with the lean.
      const bank = g.leanX * 0.5 * (1 - g.stoop), rx = Math.cos(yaw), rz = -Math.sin(yaw); up.set(rx * bank, 1, rz * bank).normalize();
      for (let i = 0; i < SPINE; i++) { t.copy(pts[Math.min(SPINE - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); up.addScaledVector(t, -up.dot(t)).normalize(); x.copy(up).cross(t).normalize(); m.makeBasis(x, up, t); body.bones[i].position.copy(pts[i]); body.bones[i].quaternion.setFromRotationMatrix(m); }
      m.makeBasis(x, up, t); body.sting.position.copy(pts[SPINE - 1]); body.sting.quaternion.setFromRotationMatrix(m);
      // The face keeps its level, whatever the body does.
      const h = pts[0], w1 = g.spine(-G.neck - 0.4), fx = g.face.x, fy = g.face.y; body.head.position.set(lerp(h.x, w1.x, 0.6), h.y + 0.42, lerp(h.z, w1.z, 0.6)); body.head.rotation.set((fy > 0 ? 0.55 : 0.4) * fy - 0.05 + g.stoop * -0.35 - g.stall * 0.45, yaw - fx * 1.32 - (Math.abs(fy) > 0.05 ? fy * 0.75 : 0), -fx * 0.12, 'YXZ');
      // Paws: they draw the air to him, stroke by stroke (17.105); fold in the fall; rest on the border when he lies.
      const aground = g.state === 'rest' || g.state === 'mount' ? 1 : g.state === 'shove' ? 1 - smooth(g.t / 1.6) : 0, ph = clock * 4.19, tuck = Math.max(g.stoop, g.state === 'won' ? smooth((g.t - 0.6) * 2) : 0) * (1 - aground), free = (1 - aground) * (1 - tuck);
      body.arm.forEach((a, i) => {
        const k = i ? 1 : -1, c = Math.sin(ph + (i ? 0.5 : 0)), reach = Math.max(0, c), pull = Math.max(0, -c), jab = g.jolt < 0.6 ? Math.sin(g.jolt * 9) * 0.5 : 0;
        a.up.rotation.set(aground * -0.18 + tuck * 0.35 + jab, k * (free * (reach * 0.65 - pull * 0.55) + aground * 0.5 - tuck * 0.95), k * (free * (0.32 + reach * 0.15 - pull * 0.35) + aground * 0.55 - tuck * 0.35));
        a.fore.rotation.set(free * (0.25 + reach * 0.35 - pull * 0.45) + aground * 0.5 - tuck * 0.2, k * (free * (-0.25 + pull * 0.5) + tuck * -2.0 - aground * 0.1), 0);
        a.paw.rotation.set(free * (0.35 - pull * 1.1 + reach * 0.25) + aground * -0.35 + tuck * 0.9, 0, 0);
      });
      // Virgil, midway, between the rider and the sting (17.83-84).
      const v = g.spine(G.virgil); man.visible = g.state !== 'won'; man.position.set(v.x, v.y + G.girth - 0.98, v.z); man.rotation.set(-0.12 - g.stoop * 0.35, g.yawAt(G.virgil), -bank * 0.6, 'YXZ'); virgil.pose(aground > 0 && g.state === 'rest' ? 'stand' : 'embrace', clock);
      if (g.state === 'land' || g.state === 'won') man.visible = g.state === 'land';
      body.mesh.updateMatrixWorld(true); course.update(dt, clock);
    },
    dispose() { root.traverse(o => { const g = (o as unknown as { geometry?: { dispose(): void } }).geometry; g?.dispose(); }); },
  };
}
