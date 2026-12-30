import { DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Quaternion, type Material } from 'three/webgpu';
import { M, onBack } from '../../../sim/guardians/worm/plan.ts';
import { RIDES, type Worm } from '../../../sim/guardians/worm.ts';
import type { Sim } from '../../../sim/sim.ts';
import { rng } from '../../../sim/math.ts';
import { ready } from '../../assets/index.ts';
import { makeFigure, type Rig } from '../../characters.ts';
import type { WormPart } from '../worm.ts';
import { cl, sm, V } from './shared.ts';

/** "And my Conductor, with his spans extended, / Took of the earth, and with his fists well filled, / He threw it into those rapacious gullets" (6.25-27). Seen from behind, on the dog's back, with the first of the two mouths over him. */
const N = 46, THROW = 0.62, WAY = new Quaternion(), S = V(), A = V(), B = V(), P = V(), m = new Matrix4();
export const wormGuide = (g: Worm): WormPart => new Conductor(g);
class Conductor implements WormPart {
  readonly root = new Group(); private man: Rig | null = ready('virgil') ? makeFigure('virgil') : null; private clods: InstancedMesh; private of: { a: number; b: number; c: number; r: number; late: number }[]; private life = 0; private g: Worm;
  constructor(g: Worm) {
    this.g = g; const r = rng(626), mat = new MeshStandardNodeMaterial({ color: 0x1c1712, roughness: 0.95 }); this.of = Array.from({ length: N }, (_, i) => ({ a: r() * 6.28, b: r() * 2 - 1, c: r(), r: i < 5 ? 0.11 + 0.06 * r() : 0.02 + 0.05 * r() * r(), late: r() * 0.16 }));
    this.clods = new InstancedMesh(new IcosahedronGeometry(1, 1), mat, N); this.clods.instanceMatrix.setUsage(DynamicDrawUsage); this.clods.frustumCulled = false; this.clods.castShadow = true; this.root.add(this.clods); if (this.man) this.root.add(this.man.root); this.root.visible = false;
  }
  update(_: Sim, dt: number) {
    const g = this.g, R = g.ride, cue = R?.id === 'earth' ? RIDES.earth[R.step].cue : ''; this.life += dt; this.root.visible = cue === 'scoop' || cue === 'first' || cue === 'leap'; if (!this.root.visible || !R) return;
    const to = g.frame.heads[g.fed], foot = onBack(g.seat0, 2), side = Math.sign(M.shoulders[g.fed].x - foot.x) || 1, t = cue === 'first' ? R.t : cue === 'leap' ? 9 : -1; A.set(foot.x + side * 2.7, M.back.y, Math.min(foot.z + 3.4, M.back.c.z + M.back.l - 1)); const yaw = Math.atan2(-(to.p.x - A.x), -(to.p.z - A.z));
    if (this.man) {
      // He stoops with Dante, rises on to the throw, and stands with his arms out after it.
      const wind = sm((t + 0.4) / 0.6), cast = sm((t - THROW + 0.2) / 0.24), rest = sm((t - THROW - 0.5) / 0.9), lean = -0.18 * wind * (1 - cast) + 0.32 * cast * (1 - 0.7 * rest); A.z += 0.5 * cast; this.man.root.position.copy(A); this.man.root.rotation.set(-lean, yaw, 0, 'YXZ'); this.man.pose(t < -0.3 ? 'kneel' : cast < 0.4 ? 'hands' : rest < 0.7 ? 'reach' : 'embrace', this.life);
    }
    B.set(to.p.x + to.d.x * 1.6, to.p.y - 0.5, to.p.z + to.d.z * 1.6); const f = V(-Math.sin(yaw), 0, -Math.cos(yaw)), hand = V(A.x + f.x * 0.75, A.y + 1.5, A.z + f.z * 0.75), all = A.distanceTo(B) / 15;
    this.of.forEach((o, i) => {
      const u = (t - THROW - o.late) / all, w = cl(u), wide = 0.15 + 0.9 * w * (1 - 0.5 * w); P.lerpVectors(hand, B, w); P.x += Math.cos(o.a) * wide * o.b; P.y += Math.sin(o.a) * wide * o.b + 1.6 * Math.sin(w * Math.PI) - (u > 1 ? 3 * (u - 1) ** 2 : 0); P.z += (o.c - 0.5) * wide;
      WAY.setFromAxisAngle(S.set(Math.cos(o.a), o.b, Math.sin(o.a)).normalize(), o.a + this.life * 7 * o.b); this.clods.setMatrixAt(i, m.compose(P, WAY, S.setScalar(t < THROW + o.late || u > 1.08 ? 0 : o.r).multiply(V(1, 0.7, 1.15))));
    }); this.clods.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.clods.geometry.dispose(); (this.clods.material as Material).dispose(); this.clods.dispose(); }
}
