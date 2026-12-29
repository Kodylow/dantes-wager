import { BoxGeometry, DoubleSide, Euler, Group, Matrix4, Mesh, MeshStandardNodeMaterial, PointLight, Quaternion, TorusGeometry, Vector3, type BufferGeometry, type Object3D } from 'three/webgpu';
import { positionGeometry, uniform, vec3 } from 'three/tsl';
import { PLAN } from '../../../levels/gate.ts';
import { part, ready } from '../../assets/index.ts';
import { mx_noise_float } from '../../noise.ts';
import { matter } from './matter.ts';
import { RU } from './river.ts';
import { merge, sheet, tube } from './shape.ts';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const H = PLAN.boat, V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Where the oar is coming down, and how far through its fall it is. */
export interface Blow { x: number; y: number; z: number; u: number; /** He does not strike with it but swings it round, and holds it out at this point. */ held?: true }
/** Metres of him to a metre of man. */
const S = 10.4;
/** He sits half turned from his passengers and looks round at them. */
const TURN = -0.52;
/** As the sculptor left him (tools/assets/ferryman.py prints these): the middle of each fist, the eyes, and the way the face looks. */
const FIST = { Right: V(0.3835, 1.8056, -0.6233), Left: V(-0.1523, 1.3078, -0.389) }, EYES = [V(-0.268, 1.652, 0.004), V(-0.251, 1.628, 0.063)], FACE = V(-0.97, -0.1, 0.2).normalize(), BROW = V(-0.1, 0.92, 0.37), REST = FIST.Left.clone().sub(FIST.Right).normalize(), GAP = FIST.Left.distanceTo(FIST.Right);
const BONES = ['Hips', 'Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Head', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand'] as const;
type Bone = typeof BONES[number];
const UP: Partial<Record<Bone, Bone>> = { Spine1: 'Hips', Spine2: 'Spine1', Chest: 'Spine2', Neck1: 'Chest', Neck2: 'Neck1', Head: 'Neck2', RightShoulder: 'Chest', RightArm: 'RightShoulder', RightForeArm: 'RightArm', RightHand: 'RightForeArm', LeftShoulder: 'Chest', LeftArm: 'LeftShoulder', LeftForeArm: 'LeftArm', LeftHand: 'LeftForeArm' };
const frame = (a: Vector3, b: Vector3) => { const x = a.clone().normalize(), z = a.clone().cross(b).normalize(); return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, z.clone().cross(x), z)); };

/** His bones, and both fists kept on the oar whichever way it goes. At rest no joint is turned, so a joint's turn is also how far its limb has come from the sculpture. */
class Oarsman {
  readonly rest = {} as Record<Bone, Vector3>; private q = {} as Record<Bone, Quaternion>; private p = {} as Record<Bone, Vector3>; private bones = {} as Record<Bone, Object3D>;
  constructor(body: Group) { for (const b of BONES) { const o = body.getObjectByName(b)!, up = UP[b]; this.bones[b] = o; this.rest[b] = up ? this.rest[up].clone().add(o.position) : o.getWorldPosition(new Vector3()); this.q[b] = new Quaternion(); this.p[b] = this.rest[b].clone(); } }
  /** Turns a joint against the one it hangs from. */
  private set(b: Bone, turn: Quaternion): void { const u = UP[b]; this.bones[b].quaternion.copy(turn); if (!u) this.q[b].copy(turn); else { this.q[b].multiplyQuaternions(this.q[u], turn); this.p[b].copy(this.rest[b]).sub(this.rest[u]).applyQuaternion(this.q[u]).add(this.p[u]); } }
  private aim(b: Bone, whole: Quaternion): void { this.set(b, this.q[UP[b]!].clone().invert().multiply(whole)); }
  /** yaw, pitch and roll of the chest over the hips; how far the head is turned; the lower fist, which way the shaft runs down from it, and how far apart the fists are. */
  pose(yaw: number, pitch: number, roll: number, head: number, nod: number, left: Vector3, down: Vector3, gap: number): void {
    const third = new Quaternion().setFromEuler(new Euler(pitch / 3, yaw / 3, roll / 3, 'YXZ')), flat = new Quaternion(); this.set('Hips', flat); for (const b of ['Spine1', 'Spine2', 'Chest'] as const) this.set(b, third);
    for (const [b, k] of [['Neck1', 0.28], ['Neck2', 0.32], ['Head', 0.4]] as const) this.set(b, new Quaternion().setFromEuler(new Euler(nod * k, head * k, 0, 'YXZ')));
    const shaft = new Quaternion().setFromUnitVectors(REST, down);
    for (const s of ['Left', 'Right'] as const) {
      const arm = `${s}Arm` as Bone, fore = `${s}ForeArm` as Bone, hand = `${s}Hand` as Bone, u = this.rest[fore].clone().sub(this.rest[arm]), f = this.rest[hand].clone().sub(this.rest[fore]), l1 = u.length(), l2 = f.length(), fist = s === 'Left' ? left : left.clone().addScaledVector(down, -gap), wrist = this.rest[hand].clone().sub(FIST[s]), grip = shaft.clone();
      this.set(`${s}Shoulder` as Bone, flat); this.set(arm, flat); const from = this.p[arm].clone(), hint = u.clone().applyQuaternion(this.q.Chest); let elbow = from, to = from;
      // The hand may turn about the shaft, so the fist goes round it until the wrist lies in line with the arm.
      for (let i = 0; i < 3; i++) {
        to = wrist.clone().applyQuaternion(grip).add(fist); const n = to.clone().sub(from), d = Math.min(n.length(), (l1 + l2) * 0.995); n.normalize(); to = from.clone().addScaledVector(n, d);
        const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); elbow = from.clone().addScaledVector(n, a).addScaledVector(hint.clone().addScaledVector(n, -hint.dot(n)).normalize(), h);
        const have = f.clone().applyQuaternion(grip), want = to.clone().sub(elbow); have.addScaledVector(down, -have.dot(down)); want.addScaledVector(down, -want.dot(down)); grip.premultiply(new Quaternion().setFromAxisAngle(down, Math.atan2(have.clone().cross(want).dot(down), have.dot(want))));
      }
      const e = elbow.clone().sub(from), w = to.clone().sub(elbow); this.aim(arm, frame(e, w).multiply(frame(u, f).invert())); this.aim(fore, frame(w, e.clone().negate()).multiply(frame(f, u.clone().negate()).invert())); this.aim(hand, grip);
    }
  }
}

/** "An old man, hoary with the hair of eld", from the waist up as high as a house, and round about his eyes wheels of flame. The body is cut from a scan of the Louvre's Neptune; the robe and the oar are ours. */
export function ferryman(): { g: Group; tick: (t: number, dt: number, near: number, quiet: [number, number], blow: Blow | null) => void } {
  const g = new Group(), man = new Group(); g.position.set(H.x, H.castle - 9, -386.5); g.rotation.y = Math.PI; g.add(man); man.scale.setScalar(S); man.rotation.y = TURN;
  man.name = 'charon'; if (!ready('charon')) return { g, tick: () => {} };
  const body = part('charon'); body.updateMatrixWorld(true); const him = new Oarsman(body); man.add(body);
  // At his size one point of the shadow map is as wide as his hand, and his beard's shadow lies on his chest like a tear. The hollows are painted on him instead.
  body.traverse(o => { o.receiveShadow = false; });
  // Eyes: two wheels, spokes and rim, turning against each other.
  const head = body.getObjectByName('Head')!, eye = () => { const fire = uniform(1), flame = new MeshStandardNodeMaterial({ color: 0, side: DoubleSide }); flame.emissiveNode = vec3(1, 0.22, 0.04).mul(mx_noise_float((positionGeometry as N).mul(90).add(vec3(0, RU.time.mul(-3), 0))).mul(0.8).add(1.2)).mul(fire).mul(5) as N; return { fire, flame }; }, lights = [eye(), eye()];
  const wheel = (flame: MeshStandardNodeMaterial) => { const p: BufferGeometry[] = [new TorusGeometry(0.024, 0.0026, 6, 30), new TorusGeometry(0.011, 0.0018, 5, 18)]; for (let i = 0; i < 9; i++) { const b = new BoxGeometry(0.0026, 0.017, 0.0018); b.translate(0, 0.015, 0); b.rotateZ(i / 9 * Math.PI * 2); p.push(b); } return new Mesh(merge(p), flame); };
  const look = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(BROW.clone().cross(FACE).normalize(), FACE.clone().cross(BROW.clone().cross(FACE)).normalize(), FACE)), eyes = EYES.map((e, i) => { const socket = new Group(), w = wheel(lights[i].flame); socket.position.copy(e).sub(him.rest.Head).addScaledVector(FACE, 0.02); socket.quaternion.copy(look); socket.add(w); head.add(socket); return w; });
  const lamp = new PointLight(0xff4a18, 28, 22, 1.7); lamp.position.copy(EYES[0]).add(EYES[1]).multiplyScalar(0.5).sub(him.rest.Head).addScaledVector(FACE, 0.14); head.add(lamp);
  // Oar: a loom like a felled tree. Its own place is the lower fist, and it runs down from there.
  const oar = new Group(), blade = (k: number, flip = false) => sheet(6, 12, (u, v) => { const x = (u - 0.5) * 2, w = Math.sin(Math.min(1, v * 1.7 + 0.12) * Math.PI * 0.5) * 1.9 * (1 - v * v * 0.3); return [x * w, -20 - v * 9, k * 0.34 * (1 - x * x) * (1 - v)]; }, flip), shaft = new Mesh(merge([tube([[0.05, 11.5, 0, 0.2], [0, 8, 0, 0.19], [0, 0, 0, 0.2], [0.05, -3, 0, 0.3], [-0.1, -14, 0, 0.36], [0, -21, 0, 0.5]], 9), blade(1), blade(-1, true)]), matter('hull')); shaft.castShadow = true; oar.add(shaft); oar.scale.setScalar(1 / S); man.add(oar);
  const down = V(0, -1, 0), row = REST.clone(), to = V(0, 0, 0), last = V(0, 0, 0), left = FIST.Left.clone(), way = REST.clone(), want = V(0, 0, 0), at = V(0, 0, 0); let held = 0, reach = 1, fight = 0, high = 0;
  return { g, tick: (t, dt, near, quiet, blow) => {
    const st = t * 0.62, pull = Math.sin(st), dip = Math.cos(st), ease = (r: number) => Math.min(1, dt * r);
    // "Beats with his oar whoever lags behind": the sim says where and when, the oar is lifted, waits, and lands on the tick.
    if (blow?.held) { held = 0.45; const k = blow.u * blow.u * (3 - 2 * blow.u); high = 0.2 * (1 - k); last.set(blow.x, blow.y, blow.z); to.set(blow.x + (1 - k) * 15, blow.y + (1 - k) * 9, blow.z - (1 - k) * 5); } else if (blow) { held = 0.45; const lift = blow.u < 0.35 ? blow.u / 0.35 : blow.u < 0.8 ? 1 : 1 - ((blow.u - 0.8) / 0.2) ** 2; high = lift; last.set(blow.x, blow.y, blow.z); to.set(blow.x, blow.y + lift * 34, blow.z); } else if (held > 0) { held -= dt; high = 0; to.copy(last); }
    fight += ((held > 0 ? 1 : 0) - fight) * ease(held > 0 ? 6 : 2);
    // Rowing: the fists go round, and the blade is drawn back through the water and lifted forward over it.
    at.copy(FIST.Left).add(V(0.02 + pull * 0.03, dip * 0.035, pull * 0.06)); row.copy(REST).applyEuler(new Euler(dip * 0.07, 0.24 + pull * 0.16, 0)); left.copy(at); let gap = GAP, long = 1;
    if (fight > 0.01) { const up = V(-0.05, 1.36 + high * 0.24, -0.70 + high * 0.08); left.lerp(up, fight); gap += (0.46 - GAP) * fight; man.worldToLocal(want.copy(to)).sub(left); long = held > 0 ? want.length() * S / 27 : reach; if (held > 0) row.lerp(want.normalize(), fight).normalize(); else row.lerp(way, fight).normalize(); }
    way.lerp(row, blow && blow.u > 0.75 ? 1 : ease(held > 0 ? 7 : 3)).normalize(); reach += (long - reach) * ease(held > 0 ? 8 : 2);
    const yaw = -0.12 + pull * 0.07 + fight * 0.5, lean = pull * 0.05 * (1 - fight) + fight * (high * 0.16 - 0.14 * (1 - high));
    him.pose(yaw, lean, pull * 0.03 * (1 - fight), Math.max(-1.05, -0.98 - yaw) + Math.sin(t * 0.21) * 0.05, -0.05 - (quiet[0] + quiet[1]) * 0.06, left, way, gap);
    oar.position.copy(left); oar.quaternion.setFromUnitVectors(down, way); oar.scale.set(1 / S, reach / S, 1 / S);
    eyes[0].rotation.z = t * 1.3; eyes[1].rotation.z = -t * 1.3; const f = 0.85 + 0.15 * Math.sin(t * 7.3) * Math.sin(t * 3.1); lights.forEach((l, i) => { l.fire.value = f * (1 - quiet[i] * 0.985); }); lamp.intensity = 28 * f * near * (1 - (quiet[0] + quiet[1]) * 0.47);
  } };
}
