import { AdditiveBlending, CircleGeometry, Group, Mesh, MeshBasicNodeMaterial, PointLight, Sprite, SpriteNodeMaterial, type Scene } from 'three/webgpu';
import { color, pow, sin, smoothstep, time, uv } from 'three/tsl';
import type { Sent } from '../../sim/arsenal/index.ts';
import type { Sim } from '../../sim/sim.ts';
import { Angel } from '../assets/angel.ts';

/** The one sent from Heaven (9.64-105), walking through a fight: a man's shape, hooded, too bright to read, and taller than any man. White gold, with no flicker, no smoke and no spark. Everything of him is made while the level loads. */
export class Herald {
  root = new Group(); private sent: Sent; private angel = new Angel(); private lamp = new PointLight(0xffe9c4, 0, 34, 1.3); private k = 0;
  static fits(sim: Sim) { return !!sim.rites.sent && Angel.fits(); }
  constructor(scene: Scene, sim: Sim) {
    this.sent = sim.rites.sent!; const H = this.angel.here, L = this.angel.lift;
    const glow = new SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending }), d = uv().sub(0.5).length().mul(2); glow.colorNode = color(0xffe6bd); glow.opacityNode = pow(d.oneMinus().clamp(0, 1), 3).mul(H).mul(L.mul(0.5).add(0.3)); const halo = new Sprite(glow); halo.position.y = 1.7; halo.scale.setScalar(10); halo.renderOrder = 4;
    const ripple = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending }), q = uv().sub(0.5).length().mul(2); ripple.colorNode = color(0xfff0d4); ripple.opacityNode = smoothstep(0.55, 1, sin(q.mul(30).sub(time.mul(4)))).mul(pow(q.oneMinus().clamp(0, 1), 1.6)).mul(H).mul(L.mul(0.7).add(0.35));
    const ring = new Mesh(new CircleGeometry(5, 56).rotateX(-Math.PI / 2), ripple); ring.position.y = 0.04; ring.renderOrder = 3; this.lamp.position.set(0, 2.3, 0); this.root.add(this.angel.rig.root, halo, ring, this.lamp); scene.add(this.root); this.root.visible = false;
  }
  update(dt: number, away: boolean) {
    const S = this.sent, on = S.here && !away; this.k += ((on ? 1 : 0) - this.k) * (1 - Math.exp(-dt * (on ? 1.4 : 2.2))); this.angel.here.value = this.k; const show = this.k > 0.01; this.root.visible = show; this.lamp.intensity = show ? 130 * this.k * (1 + this.angel.lift.value * 1.6) : 0; if (!show || away) return;
    this.angel.lift.value += ((S.phase === 'rod' ? 1 : 0) - this.angel.lift.value) * (1 - Math.exp(-dt * 2.2)); this.root.position.set(S.p.x, S.p.y, S.p.z); const r = this.angel.rig.root.rotation; r.y += Math.atan2(Math.sin(S.yaw - r.y), Math.cos(S.yaw - r.y)) * (1 - Math.exp(-dt * 3));
    this.angel.update(dt, S.p.y);
  }
  dispose() { this.root.removeFromParent(); this.lamp.dispose(); }
}
