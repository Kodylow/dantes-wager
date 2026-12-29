import { AnimationMixer, CylinderGeometry, Mesh, MeshBasicNodeMaterial, Vector3, type AnimationAction, type Object3D } from 'three/webgpu';
import { cameraPosition, color, interleavedGradientNoise, mix, normalWorld, positionWorld, pow, screenCoordinate, uniform, vec3 } from 'three/tsl';
import { clamp } from '../../sim/math.ts';
import { makeRig, marksOf, ready, type Rig } from './index.ts';
import { Wings } from './wings.ts';

const WIND = new Vector3();
/** The one sent from Heaven (9.64-105): a man's shape, hooded, too bright to read, taller than any man, with a little rod. White gold, with no flicker, no smoke and no spark.
 *  His wings are shut behind him as he walks and open with the rod. Canto 9 does not mention wings; Purgatorio 2.31-33 gives them to the angel who steers the dead. */
export class Angel {
  readonly rig: Rig; /** 0 not there to 1 wholly there. */ readonly here = uniform(1); /** 0 walking to 1 with the rod up, all wings open. */ readonly lift = uniform(0); /** Metres a second over the ground; 0 stands. */ pace = 1.5;
  private mixer: AnimationMixer; private walk: AnimationAction; private stand: AnimationAction; private still = 0; private own = 1; private wings: Wings | null = null;
  static fits() { return ready('robed'); }
  constructor(scale = 1.28) {
    const rig = this.rig = makeRig('robed'), H = this.here, L = this.lift;
    const robe = new MeshBasicNodeMaterial({ fog: false }), side = normalWorld.dot(vec3(-0.45, 0.75, 0.48)).mul(0.5).add(0.5), rim = pow(normalWorld.dot(positionWorld.sub(cameraPosition).normalize()).abs().oneMinus(), 2.2);
    robe.colorNode = mix(color(0x5c5040), color(0xf2e6cd), side.mul(side)).mul(1.35).add(color(0xfff0d2).mul(rim).mul(1.6)).mul(L.mul(0.6).add(1)); robe.maskNode = interleavedGradientNoise(screenCoordinate.xy).lessThan(H.mul(1.02));
    rig.root.traverse((o: Object3D) => { const m = o as Mesh; if (m.isMesh) { m.material = robe; m.castShadow = false; } }); rig.root.scale.setScalar(scale);
    if (ready('wings')) { const w = this.wings = new Wings(rig.bone('Chest'), 'white', 2.1, [0, 0.12, 0.12]); w.open = 0.2; w.rate = 1.6; w.snap(); }
    const rod = new Mesh(new CylinderGeometry(0.009, 0.014, 0.95, 8).translate(0, 0.42, 0), robe); rig.bone('RightGrip').add(rod);
    this.mixer = new AnimationMixer(rig.root); const still = (id: string) => { const c = rig.clip(id).clone(); c.tracks = c.tracks.filter(t => t.name !== 'Root.position'); return this.mixer.clipAction(c).play(); }; this.walk = still('hero/walk0'); this.stand = still('hero/idle'); this.stand.setEffectiveWeight(0);
    const m = marksOf('hero/walk0'), pace = m ? Math.hypot(m.travel[0], m.travel[2]) / m.dur : 1.4; this.own = Math.max(0.4, pace * scale); this.update(0);
  }
  update(dt: number, floor = -1e9) {
    WIND.set(0, 0, 0); const l = this.lift.value, to = this.pace > 0.05 && l < 0.5 ? 0 : 1; this.still += (to - this.still) * (dt > 0 ? 1 - Math.exp(-dt * 4) : 1); this.walk.setEffectiveWeight(1 - this.still); this.stand.setEffectiveWeight(this.still); this.walk.setEffectiveTimeScale(clamp(this.pace / this.own, 0.5, 1.6)); this.mixer.update(dt);
    // The rod goes up in his hand, slowly, and nothing stands against it.
    this.rig.bone('RightArm').rotateX(-1.5 * l); this.rig.bone('RightForeArm').rotateX(-0.35 * l); this.rig.update(dt, WIND, floor);
    const w = this.wings; if (w) { w.open = 0.2 + 0.8 * clamp(l * 1.6, 0, 1); w.lift = 16 * l; w.glow(0.22 + 0.4 * l); w.fade(this.here.value); w.update(dt); }
  }
}
