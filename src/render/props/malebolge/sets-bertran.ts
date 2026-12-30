import { AdditiveBlending, Color, ConeGeometry, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import { abs, cameraPosition, dot, float, Fn, materialColor, normalWorld, normalWorldGeometry, normalize, positionLocal, positionWorld, smoothstep, time as clock, uniform, vec3 } from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';
import { voices } from '../../../story/malebolge/voices.ts';
import { Many, paceOf } from '../../assets/crowd.ts';
import { part, ready } from '../../assets/index.ts';
import { Actor } from '../../body/actor.ts';
import type { Key } from '../../body/anim.ts';
import { CAST } from '../../body/cast.ts';
import { ease, hash } from './sets-kit.ts';
import { arch, ditch, place, stone } from './sets-place.ts';
import { Soup } from './stone-geo.ts';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const scene = voices.find(s => s.id === 'malebolge-bertran')!;

/** The ninth ditch, where those who divided others are divided. One comes up it without a head, and holds the head out before him by the hair to see by (28.118-142; bodies by tools/assets/bertran.py). */
export function bertranSet() {
  const { root, g, lamp } = place(scene, { sun: 0.16, fill: 0.7, fog: 0x10131a, thick: 0.024, lamp: 0xffa04a }, run);
  // Dante and Virgil stand on a fallen block of the bridge.
  const rock = new Soup(), ground = ditch(rock, { half: 13, near: 34, far: -46, seed: 28, rocks: 110, floor: (x, z, y) => { const r = Math.hypot((x - 0.6) * 0.8, z - 8.7), k = 1 - ease(2.5, 3.5, r); return y * (0.25 + 0.75 * ease(0.6, 2.4, Math.abs(x))) * (1 - k * 0.8) + k * 1.18; } }); g.add(stone(rock));
  const vault = new Soup(); arch(vault, { half: 15, z: 16.5, deep: 4.2, thick: 1.5, spring: 1.5, rise: 9.5, from: -1, to: -0.16, seed: 3 }); arch(vault, { half: 15, z: 16.5, deep: 4.2, thick: 1.5, spring: 1.5, rise: 9.5, from: 0.42, to: 1, seed: 8 }); g.add(stone(vault, true));

  // The others go round the same way, for ever.
  const how = ['shade/drag~', 'shade/plod~', 'shade/old~', 'shade/monk~'], herd = new Many(Array.from({ length: 46 }, (_, k) => ({ x: 0, y: 0, z: 0, clip: how[k % 4]!, size: 0.94 + hash(k + 2) * 0.16, yaw: k % 2 ? 0 : Math.PI, rate: 0.5 / paceOf(how[k % 4]!) })), { coat: [0x3a0806, 0.35], light: 1.3, end: 60 }); g.add(herd.root);

  // He walks with it held out, stops at the bridge's foot, and lifts it to them.
  const key: Key = { y: 0.93, ch: [-0.05, -0.12, 0], R: [0.24, 1.4, -0.5], L: [-0.3, 1.0, -0.12], curl: [0.35, 1], sw: [0, 0.1] }, him = ready('bertran') ? new Actor({ ...CAST.bertran!(), poses: { stand: key } }) : new Actor(CAST.bertran!()), hung = new Group(); g.add(him.root, hung);
  // A lamp like this throws no shadow of its own here, so his is worked out: a post as wide as he is, where he stands, and nothing lit that is turned aside.
  const glow = uniform(new Vector3()), post = uniform(new Vector3()), shine = uniform(new Color()); (lamp as N).colorNode = Fn(() => {
    const p = positionWorld as N, d = p.sub(glow), far = d.length(), v = post.sub(glow), k = v.x.mul(d.x).add(v.z.mul(d.z)).div(d.x.mul(d.x).add(d.z.mul(d.z)).max(1e-4)), miss = v.xz.sub(d.xz.mul(k)).length(), high = glow.y.add(d.y.mul(k)).sub(post.y);
    const behind = smoothstep(0, 0.05, k).mul(smoothstep(0, 0.12, far.mul(float(1).sub(k)).sub(0.2))).mul(smoothstep(0.24, 0.12, miss)).mul(smoothstep(1.75, 1.6, high)); return (shine as N).mul(behind.oneMinus()).mul(smoothstep(-0.02, 0.22, dot(normalWorldGeometry as N, d.div(far).negate())));
  })() as N;
  const fist = him.root.getObjectByName('RightMiddle1'), at = new Vector3();
  if (ready('bertran-head')) { const head = part('bertran-head'); head.traverse(o => { const m = o as Mesh; if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; const c = m.material as MeshStandardNodeMaterial; if (c.userData.lit) return; c.userData.lit = true; c.side = DoubleSide;
    // What the script painted pure orange is the fire inside, looking out.
    const q = materialColor as N, hot = smoothstep(0.18, 0.7, q.r.sub(q.b.mul(1.4)).sub(q.g.mul(0.6))), flicker = (mx_noise_float(vec3(clock.mul(2.3), 3, 7)) as N).mul(0.35).add(1); c.emissiveNode = vec3(1, 0.42, 0.1).mul(hot).mul(flicker).mul(9); c.normalScale.multiplyScalar(0.6); }); head.scale.setScalar(1.12); hung.add(head); }
  const beamMat = new MeshBasicNodeMaterial({ fog: false, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }); { const v = normalize(cameraPosition.sub(positionWorld)) as N, f = abs(dot(normalWorld as N, v)) as N, y = positionLocal.y as N, dust = (mx_noise_float((positionWorld as N).mul(1.1).add(vec3(0, clock.mul(-0.12), clock.mul(0.08)))) as N).mul(0.7).add(0.75).clamp(0.1, 1.5); beamMat.colorNode = vec3(1, 0.56, 0.22).mul(f.mul(f)).mul(smoothstep(-3.6, 3.6, y).pow(2.6)).mul(dust).mul(0.2); }
  const beam = new Mesh(new ConeGeometry(1.7, 7.2, 40, 1, true), beamMat); beam.position.set(0, -0.25, -3.72); beam.rotation.x = Math.PI / 2; beam.renderOrder = 4; beam.frustumCulled = false; hung.add(beam);

  const way = (i: number, u: number) => i === 0 ? -10 + 2.6 * u : i === 1 ? -7.4 + 2 * u : i === 2 ? -3.6 + 2 * u : i < 6 ? 0 : -1 - 5 * u; let shown = -1, then = 0; const aside = new Set<number>(), last = new Vector3();
  function run(n: { i: number; u: number; t: number; cam: Vector3 }, time: number) {
    const i = n.i, u = n.u, z = way(i, u), moving = i < 3 || i === 6, lift = i < 3 ? 0 : i === 3 ? ease(0.05, 0.7, u) : i < 6 ? 1 : 0, yaw = i === 6 ? 0 : Math.PI, sway = moving ? Math.sin(time * 2.6) : Math.sin(time * 0.9) * 0.25;
    key.R = [0.24 - lift * 0.06, 1.4 + lift * 0.5, -0.5 - lift * 0.02]; key.ch = [-0.05 + lift * 0.1, -0.12 - lift * 0.12, 0];
    him.root.rotation.y = yaw;
    // At a cut he is already in stride: first seen far off, so that he does not run to his new place, then walked in unseen.
    if (i !== shown || Math.abs(time - then) > 0.5) { him.root.position.set(0, 500, z); him.pose('stand', time - 25 / 30); for (let k = 24; k > 0; k--) { const q = way(i, u - k / 30 / (n.t / Math.max(u, 1e-3) || 6)); him.root.position.set(0, ground(0, q), q); him.pose('stand', time - k / 30); } } const cut = i !== shown || last.distanceTo(n.cam) > 0.7; last.copy(n.cam); if (cut) aside.clear(); shown = i; then = time;
    him.root.position.set(0, ground(0, z), z); him.pose('stand', time); him.root.updateMatrixWorld(true);
    // The head keeps the beat of his walk a moment late, and looks where he would.
    if (fist) { fist.getWorldPosition(at); g.worldToLocal(at); } else at.set(0.24, 1.6, z + 0.6); hung.position.copy(at); hung.position.y -= 0.03; hung.rotation.set(sway * 0.09 + lift * 0.10, yaw + Math.sin(time * 0.6) * (lift ? 0.06 : 0.24), sway * 0.05);
    hung.updateMatrixWorld(true); lamp.position.copy(root.worldToLocal(hung.localToWorld(at.set(0, -0.3, -1.15)))); hung.localToWorld(glow.value.set(0, -0.3, -1.15)); post.value.copy(him.root.getWorldPosition(at)); lamp.intensity = 17 * (1 + Math.sin(time * 8.3) * Math.sin(time * 3.1) * 0.07); shine.value.copy(lamp.color).multiplyScalar(lamp.intensity);
    herd.souls.forEach((_, k) => { const side = k % 2 ? 1 : -1, x = side * (2.6 + hash(k) * 6.4), len = 64, p = ((hash(k + 0.5) * len + time * 0.5) % len) - 32, Z = side > 0 ? -p - 6 : p - 6, off = Z > 3.6 && Math.abs(x) < 5.4 ? 3.2 : 0, X = x + side * off * ease(3.6, 5.4, Z);
      // Whoever walks close by the lens as a picture opens is left out of it, or his back fills it.
      if (cut && Math.hypot(X - n.cam.x, Z - n.cam.z) < 5) aside.add(k); herd.move(k, { x: X, y: ground(X, Z) - (aside.has(k) ? 40 : 0), z: Z }); }); herd.live(time);
  }
  return root;
}
