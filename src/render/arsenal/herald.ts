import { AdditiveBlending, AnimationMixer, CircleGeometry, Group, Mesh, MeshBasicNodeMaterial, PointLight, Sprite, SpriteNodeMaterial, CylinderGeometry, Vector3, type AnimationAction, type Scene, type Object3D } from 'three/webgpu';
import { cameraPosition, color, interleavedGradientNoise, mix, normalWorld, positionWorld, pow, screenCoordinate, sin, smoothstep, time, uniform, uv, vec3 } from 'three/tsl';
import type { Sent } from '../../sim/arsenal/index.ts';
import type { Sim } from '../../sim/sim.ts';
import { makeRig, marksOf, ready, type Rig } from '../assets/index.ts';
import { clamp } from '../../sim/math.ts';

const WIND = new Vector3();
/** The one sent from Heaven (9.64-105), walking through a fight: a man's shape, hooded, too bright to read, and taller than any man. White gold, with no flicker, no smoke and no spark. Everything of him is made while the level loads. */
export class Herald {
  root = new Group(); private sent: Sent; private rig: Rig; private mixer: AnimationMixer; private walk: AnimationAction; private stand: AnimationAction; private lamp = new PointLight(0xffe9c4, 0, 34, 1.3); private here = uniform(0); private lift = uniform(0); private k = 0;
  static fits(sim: Sim) { return !!sim.rites.sent && ready('hero'); }
  constructor(scene: Scene, sim: Sim) {
    this.sent = sim.rites.sent!; const rig = this.rig = makeRig('hero'), H = this.here, L = this.lift;
    const robe = new MeshBasicNodeMaterial({ fog: false }), side = normalWorld.dot(vec3(-0.45, 0.75, 0.48)).mul(0.5).add(0.5), rim = pow(normalWorld.dot(positionWorld.sub(cameraPosition).normalize()).abs().oneMinus(), 2.2);
    robe.colorNode = mix(color(0x5c5040), color(0xf2e6cd), side.mul(side)).mul(1.35).add(color(0xfff0d2).mul(rim).mul(1.6)).mul(L.mul(0.6).add(1)); robe.maskNode = interleavedGradientNoise(screenCoordinate.xy).lessThan(H.mul(1.02));
    rig.root.traverse((o: Object3D) => { const m = o as Mesh; if (m.isMesh) { m.material = robe; m.castShadow = false; } }); rig.root.scale.setScalar(1.28);
    const rod = new Mesh(new CylinderGeometry(0.009, 0.014, 0.95, 8).translate(0, 0.42, 0), robe); rig.bone('RightGrip').add(rod);
    const glow = new SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending }), d = uv().sub(0.5).length().mul(2); glow.colorNode = color(0xffe6bd); glow.opacityNode = pow(d.oneMinus().clamp(0, 1), 3).mul(H).mul(L.mul(0.5).add(0.3)); const halo = new Sprite(glow); halo.position.y = 1.7; halo.scale.setScalar(10); halo.renderOrder = 4;
    const ripple = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending }), q = uv().sub(0.5).length().mul(2); ripple.colorNode = color(0xfff0d4); ripple.opacityNode = smoothstep(0.55, 1, sin(q.mul(30).sub(time.mul(4)))).mul(pow(q.oneMinus().clamp(0, 1), 1.6)).mul(H).mul(L.mul(0.7).add(0.35));
    const ring = new Mesh(new CircleGeometry(5, 56).rotateX(-Math.PI / 2), ripple); ring.position.y = 0.04; ring.renderOrder = 3; this.lamp.position.set(0, 2.3, 0); this.root.add(rig.root, halo, ring, this.lamp); scene.add(this.root); this.root.visible = false;
    this.mixer = new AnimationMixer(rig.root); const still = (id: string) => { const c = rig.clip(id).clone(); c.tracks = c.tracks.filter(t => t.name !== 'Root.position'); return this.mixer.clipAction(c).play(); }; this.walk = still('hero/walk0'); this.stand = still('hero/idle'); this.stand.setEffectiveWeight(0);
    const m = marksOf('hero/walk0'), pace = m ? Math.hypot(m.travel[0], m.travel[2]) / m.dur : 1.4; this.walk.setEffectiveTimeScale(clamp(1.5 / Math.max(0.4, pace * 1.28), 0.5, 1.4));
  }
  update(dt: number, away: boolean) {
    const S = this.sent, on = S.here && !away; this.k += ((on ? 1 : 0) - this.k) * (1 - Math.exp(-dt * (on ? 1.4 : 2.2))); this.here.value = this.k; const show = this.k > 0.01; this.root.visible = show; this.lamp.intensity = show ? 130 * this.k * (1 + this.lift.value * 1.6) : 0; if (!show || away) return;
    this.lift.value += ((S.phase === 'rod' ? 1 : 0) - this.lift.value) * (1 - Math.exp(-dt * 2.2)); this.root.position.set(S.p.x, S.p.y, S.p.z); const r = this.rig.root.rotation; r.y += Math.atan2(Math.sin(S.yaw - r.y), Math.cos(S.yaw - r.y)) * (1 - Math.exp(-dt * 3));
    this.walk.setEffectiveWeight(1 - this.lift.value); this.stand.setEffectiveWeight(this.lift.value); this.mixer.update(dt);
    // The rod goes up in his hand, slowly, and nothing stands against it.
    const arm = this.rig.bone('RightArm'), fore = this.rig.bone('RightForeArm'); arm.rotateX(-1.5 * this.lift.value); fore.rotateX(-0.35 * this.lift.value); this.rig.update(dt, WIND, S.p.y);
  }
  dispose() { this.root.removeFromParent(); this.lamp.dispose(); }
}
