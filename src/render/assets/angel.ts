import { AnimationMixer, CylinderGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, Quaternion, PlaneGeometry, AdditiveBlending, Vector3, type AnimationAction, type MeshStandardMaterial, type Node } from 'three/webgpu';
import { cameraPosition, color, float, interleavedGradientNoise, mix, normalView, normalWorld, positionViewDirection, pow, screenCoordinate, output, positionGeometry, cross, smoothstep, texture, uniform, uv, vec3, vec4 } from 'three/tsl';
import { clamp } from '../../sim/math.ts';
import { makeRig, marksOf, ready, type Rig } from './index.ts';
import { FIGURE } from '../body/sever.ts';
import { Wings } from './wings.ts';

const WIND = new Vector3(), A = new Vector3(), B = new Vector3(), Q = new Quaternion(), P = new Quaternion(), S = new Quaternion();
/** Turns a bone until the next one lies in `to`, a direction in the world. `k` 0 to 1. The wrist and the cloth on it go along. */
function aim(bone: Object3D, next: Object3D, to: Vector3, k: number) {
  if (k <= 0) return; next.updateWorldMatrix(true, false); bone.getWorldPosition(A); next.getWorldPosition(B); B.sub(A).normalize(); bone.parent!.getWorldQuaternion(P);
  Q.setFromUnitVectors(B, to).slerp(S.identity(), 1 - k); S.copy(P).invert().multiply(Q).multiply(P); bone.quaternion.premultiply(S); S.identity();
}
/** The one sent from Heaven (9.64-105): a young man in a mantle, taller than any man, barefoot, with a little rod. He is the only thing in Hell with a light of its own that is not fire: white gold, steady, no flicker, no smoke, no spark.
 *  His face is never seen: the light stands thickest there. His wings are shut behind him as he walks and open with the rod. Canto 9 does not mention wings; Purgatorio 2.31-33 gives them to the angel who steers the dead. */
export class Angel {
  readonly rig: Rig; /** 0 not there to 1 wholly there. */ readonly here = uniform(1); /** 0 walking to 1 with the rod up, all wings open. */ readonly lift = uniform(0); /** Metres a second over the ground; 0 stands. */ pace = 1.5;
  /** 0 to 1: his left hand waves the foul air from his face (9.82-83). `beat` is where in the wave he is, in turns. */ fan = 0; beat = 0;
  /** 0 to 1: the rod is held out before him, level, towards what it touches. */ rod = 0;
  /** 0 shut to 1 at full stretch. Left out, they follow the rod. */ spread: number | null = null;
  private mixer: AnimationMixer; private walk: AnimationAction; private stand: AnimationAction; private still = 0; private own = 1; private wings: Wings | null = null; private face: Mesh; private glare: { value: number }; private heart: Vector3; private tip = new Object3D();
  static fits() { return ready('lucan') || ready('robed'); }
  constructor(scale = 1.36) {
    const rig = this.rig = makeRig(ready('lucan') ? 'lucan' : 'robed'), H = this.here, L = this.lift, there = interleavedGradientNoise(screenCoordinate.xy).lessThan(H.mul(1.02));
    let robe: MeshStandardNodeMaterial | null = null;
    rig.root.traverse((o: Object3D) => {
      const m = o as Mesh; if (!m.isMesh) return; m.castShadow = false; if (robe) { m.material = robe; return; }
      // White linen and skin with the light coming through them from within. The folds are kept: what faces away from the light above him is a warm shade and not grey.
      const src = m.material as MeshStandardMaterial; robe = new MeshStandardNodeMaterial({ fog: false, side: src.side, alphaTest: src.alphaTest, normalMap: src.normalMap, roughness: 0.62, metalness: 0 });
      const tex = src.map ? texture(src.map, uv()) : null, raw = tex ? tex.rgb : vec3(0.5), thread = smoothstep(0.05, 0.3, raw.dot(vec3(0.3, 0.6, 0.1))).mul(0.55).add(0.5), n = normalView, side = normalWorld.dot(vec3(-0.35, 0.82, 0.45)).mul(0.5).add(0.5), rim = pow(n.dot(positionViewDirection).abs().oneMinus(), 2.6);
const cloth: Node<'vec3'> = mix(color(0xd2ae7c), color(0xfff2da), smoothstep(0.1, 0.85, side)).mul(thread), own = cloth.mul(side.mul(side).mul(0.62).add(0.3)).add(color(0xffdfa8).mul(rim).mul(0.55)).mul(L.mul(0.3).add(1));
      // The lamp he carries for the place stands within arm's reach of him and would burn the folds away, so he takes next to nothing from any lamp.
      robe.colorNode = cloth; if (tex) robe.opacityNode = tex.a; robe.maskNode = there; robe.outputNode = vec4(own.add(output.rgb.mul(0.05)), FIGURE); m.material = robe;
    });
    rig.root.scale.setScalar(scale);
    if (ready('wings')) { const w = this.wings = new Wings(rig.bone('Chest'), 'white', 2.25, [0, 0.12, 0.12]); w.open = 0.12; w.rate = 1.6; w.snap(); }
    const gold = new MeshBasicNodeMaterial({ fog: false }); gold.colorNode = color(0xffe6b0).mul(L.mul(1.2).add(1.3)); gold.maskNode = there; const rod = new Mesh(new CylinderGeometry(0.007, 0.012, 0.95, 8).translate(0, 0.42, 0), gold); this.tip.position.set(0, 0.895, 0); rig.bone('RightGrip').add(rod, this.tip);
    // Turned to the eye, and a hand's breadth nearer to it than his brow, so that from every side it is light and never a face.
    const light = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending }), d = uv().sub(0.5).length().mul(2), glare = uniform(1), heart = uniform(new Vector3()), to = cameraPosition.sub(heart).normalize(), across = cross(vec3(0, 1, 0), to).normalize(), above = cross(to, across); this.glare = glare; this.heart = heart.value;
    light.positionNode = heart.add(to.mul(0.3 * scale)).add(across.mul(positionGeometry.x)).add(above.mul(positionGeometry.y)); light.colorNode = mix(color(0xffcf86), color(0xfffaf0), pow(d.oneMinus().clamp(0, 1), 2)).mul(1.5); light.opacityNode = pow(d.oneMinus().clamp(0, 1), 3).add(smoothstep(0.36, 0.14, d).mul(0.95)).min(float(1)).mul(glare).mul(H);
    this.face = new Mesh(new PlaneGeometry(0.72 * scale, 0.72 * scale), light); this.face.frustumCulled = false; this.face.renderOrder = 5; this.face.matrixAutoUpdate = this.face.matrixWorldAutoUpdate = false; this.rig.root.add(this.face);
    const has = (n: string) => !!rig.root.getObjectByName(n); this.mixer = new AnimationMixer(rig.root); const still = (id: string) => { const c = rig.clip(id).clone(); c.tracks = c.tracks.filter(t => t.name !== 'Root.position' && has(t.name.slice(0, t.name.lastIndexOf('.')))); return this.mixer.clipAction(c).play(); }; this.walk = still('hero/walk0'); this.stand = still('hero/idle'); this.stand.setEffectiveWeight(0);
    const m = marksOf('hero/walk0'), pace = m ? Math.hypot(m.travel[0], m.travel[2]) / m.dur : 1.4; this.own = Math.max(0.4, pace * scale); this.update(0);
  }
  /** Goes at once to what is asked, for the first moment of a shot. */
  snap() { if (this.wings) { this.set(); this.wings.snap(); } this.still = this.pace > 0.05 ? 0 : 1; this.rig.reset(); }
  private set() { const w = this.wings!, l = this.spread ?? this.lift.value; w.open = 0.12 + 0.88 * clamp(l * 1.6, 0, 1); w.lift = 18 * l; w.glow(0.02 + 0.2 * l); }
  update(dt: number, floor = -1e9) {
    WIND.set(0, 0, 0); const l = this.lift.value, to = this.pace > 0.05 && l < 0.5 ? 0 : 1; this.still += (to - this.still) * (dt > 0 ? 1 - Math.exp(-dt * 4) : 1); this.walk.setEffectiveWeight(1 - this.still); this.stand.setEffectiveWeight(this.still); this.walk.setEffectiveTimeScale(clamp(this.pace / this.own, 0.5, 1.6)); this.mixer.update(dt);
    const b = (n: string) => this.rig.bone(n), root = this.rig.root, dir = (x: number, y: number, z: number) => new Vector3(x, y, z).normalize().applyQuaternion(root.getWorldQuaternion(new Quaternion()));
    root.updateWorldMatrix(true, true); const rod = Math.max(this.rod, l);
    // The rod goes out in his hand, slowly, and nothing stands against it.
    if (rod > 0) { const up = l * 0.35; aim(b('RightArm'), b('RightForeArm'), dir(0.12, -0.42 + up, -1), rod); aim(b('RightForeArm'), b('RightHand'), dir(-0.1, 0.06 + up, -1), rod); aim(b('RightHand'), b('RightMiddle1'), dir(-0.05, 0.02 + up, -1), rod); }
    // It hangs forward and down as he walks, a thing he carries and is not thinking of.
    aim(b('RightGrip'), this.tip, dir(0.1 - 0.29 * rod, (-0.75 + 0.76 * rod) + l * 0.35, -0.7 - 0.3 * rod), 1);
    // As one clears smoke: the elbow stays low, the hand goes across before the face and back.
    if (this.fan > 0) { const s = Math.sin(this.beat * Math.PI * 2), k = this.fan; aim(b('LeftArm'), b('LeftForeArm'), dir(-0.34 - 0.1 * s, -0.55, -0.62), k); aim(b('LeftForeArm'), b('LeftHand'), dir(0.42 - 0.62 * s, 0.86, -0.42), k); aim(b('LeftHand'), b('LeftMiddle1'), dir(0.3 - 1.0 * Math.sin(this.beat * Math.PI * 2 - 0.7), 0.8, -0.35), k); }
    this.rig.update(dt, WIND, floor); this.heart.copy(b('Head').getWorldPosition(A)); this.heart.y += 0.1 * this.rig.root.scale.y; this.face.matrixWorld.identity(); this.glare.value = 0.85 + 0.15 * l;
    const w = this.wings; if (w) { this.set(); w.fade(this.here.value); w.update(dt); }
  }
}
