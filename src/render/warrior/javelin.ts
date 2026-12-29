import { AdditiveBlending, DoubleSide, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Quaternion, Vector3, type Object3D, type Scene } from 'three/webgpu';
import { uniform, uv, vec3 } from 'three/tsl';
import type { Sim } from '../../sim/sim.ts';
import { spear } from '../arsenal/spear.ts';

const Z = new Vector3(0, 0, -1), D = new Vector3(), P = new Vector3(), Q = new Quaternion(), S = new Vector3(), E = new Vector3();
/** The spear, wherever it is: in his fist, across his back, in the air, or standing in whatever stopped it. */
export class Javelin {
  private body = spear(); private scene: Scene; private back: Object3D | null; private wake: Mesh; private glow = uniform(0); private on = ''; private shake = 0; private roll = 0; private out = 1;
  constructor(scene: Scene, me: Object3D) {
    this.scene = scene; this.back = me.getObjectByName('Chest') ?? null; const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }), u = uv(), edge = u.x.sub(0.5).abs().mul(2).oneMinus().pow(2.5); m.colorNode = vec3(0.62, 1, 0.72).mul(edge.mul(u.y.pow(1.6))).mul(this.glow); m.opacityNode = edge.mul(this.glow).clamp(0, 1);
    this.wake = new Mesh(new PlaneGeometry(1, 1), m); this.wake.frustumCulled = false; this.wake.visible = false; scene.add(this.wake);
  }
  update(sim: Sim, grip: Object3D, seen: boolean, dt: number) {
    const W = sim.warrior, S0 = W.spear, o = this.body; if (!W.forms.spear) { o.visible = false; return; } const where = S0.phase !== 'hand' ? 'world' : W.armed === 'spear' && !sim.cutscene && !sim.player.fin ? 'fist' : 'back';
    if (where !== this.on) { this.on = where; o.removeFromParent(); o.scale.setScalar(1); o.position.set(0, 0, 0); o.quaternion.identity(); if (where === 'fist') grip.add(o); else if (where === 'back' && this.back) { this.back.add(o); o.position.set(0.02, 0.06, 0.175); o.rotation.set(0.95, 0.12, 0.5, 'ZXY'); } else this.scene.add(o); }
    /* Two metres of shaft across his back would go through whoever he holds: while he finishes a man it is gone from there, the way it comes and goes to his hand. */
    if (where === 'back') { const fin = !!sim.player.fin; this.out = Math.min(1, Math.max(0, this.out + dt * (fin ? -9 : 4))); o.scale.setScalar(Math.max(0.001, this.out)); } else this.out = 1;
    o.visible = (where === 'world' || seen) && this.out > 0; const fly = S0.phase === 'out' || S0.phase === 'home'; this.wake.visible = fly; if (where !== 'world') return;
    D.set(S0.dir.x, S0.dir.y, S0.dir.z); P.set(S0.p.x, S0.p.y, S0.p.z); o.quaternion.setFromUnitVectors(Z, D);
    if (S0.phase === 'home') { this.roll += dt * 24; } else this.roll = 0; // It comes home butt first, end over end, and turns point-up into the hand.
    if (S0.phase === 'home') { S.set(D.z, 0, -D.x).normalize(); o.quaternion.premultiply(Q.setFromAxisAngle(S, -this.roll)); }
    this.shake = S0.phase === 'stuck' ? this.shake + dt : 0; if (S0.phase === 'stuck') { S.set(D.z, 0, -D.x).normalize(); o.quaternion.premultiply(Q.setFromAxisAngle(S, Math.sin(this.shake * 58) * 0.07 * Math.exp(-this.shake * 5))); }
    o.position.copy(P).addScaledVector(E.set(0, 0, -1).applyQuaternion(o.quaternion), S0.phase === 'stuck' ? -1.36 : S0.phase === 'out' ? -0.4 : 0);
    if (fly) { const l = Math.min(6, 0.6 + S0.t * 26); this.glow.value = S0.phase === 'out' ? 2.4 : 1.4; this.wake.position.copy(P).addScaledVector(D, -l / 2); this.wake.quaternion.setFromUnitVectors(E.set(0, 1, 0), D); this.wake.scale.set(0.2, l, 1); }
  }
  dispose() { this.body.removeFromParent(); this.wake.removeFromParent(); this.wake.geometry.dispose(); }
}
