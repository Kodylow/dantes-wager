import { AnimationMixer, BufferAttribute, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, SphereGeometry, Vector3, type Object3D } from 'three/webgpu';
import { attribute, cos, positionGeometry, sin, transformNormalToView, uniform, vec3 } from 'three/tsl';
import { makeRig, ready, type Rig } from '../../assets/index.ts';
import { Many, paceOf } from '../../assets/crowd.ts';
import type { PropSet, Tick } from '../types.ts';
import { Serpent, serpentHide } from './ditches.ts';
import { figure } from './pieces.ts';
import { clock, flameLook, geo, lick, num, teardrop, type N } from './west-kit.ts';

/** What moves in the scenes of story/malebolge/moments.ts and is not a figure of the cast. */
const S = Math.PI, smooth = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }, mid = (a: number, b: number, u: number) => a + (b - a) * u;
/** Nothing is seen of it until its scene is on. dress-sets.ts stands it where the scene is. */
const away = () => { const g = new Group(); g.visible = false; return g; };

/** One straight back in a file of bent ones. He walks at the pace of the lash and does not hurry for it. */
function jason() {
  const root = away(), v = 1.05, bent: [string, number][] = [['shade/plod', -4.4], ['shade/drag', -2.5], ['shade/old', 2.1], ['shade/plod', 3.7], ['shade/drag', 5.4], ['shade/old', 7.3], ['shade/drag', 9.2], ['shade/plod', 10.6], ['shade/old', 12.4], ['shade/drag', -6.3], ['shade/plod', -8]], pace = (clip: string, size: number) => v / size / (paceOf(clip) || v);
  const file = new Many(bent.map(([clip, o], i) => ({ x: 0, y: 0, z: (o > 0 ? 7.5 : 8.2) + (i % 3 - 1) * 0.35, clip, yaw: S / 2, size: 0.94, dark: 0.25, rate: pace(clip, 0.94) })), { shadow: true }); root.add(file.root);
  const him = alone(['shade/walk']); if (him) { him.rig.root.scale.setScalar(1.15); root.add(him.rig.root); }
  root.userData.tick = ((time, _dt, _sim, on) => {
    root.visible = on?.id === 'malebolge-jason'; if (!root.visible) return; const x = [3, -0.5, -3.4, -8][on!.shot]! - on!.u * 7 * v;
    bent.forEach(([, o], i) => file.move(i, { x: x + o, y: on!.shot === 2 && o > 0 || on!.shot === 1 && o < 0 && o > -5 ? -60 : 0 /* the lens is there, or they would hide him */ })); if (him) { him.rig.root.position.set(x, 0, 7.3); him.rig.root.rotation.y = S / 2; him.play('shade/walk', time % 3600 * pace('shade/walk', 1.15)); him.rig.root.updateMatrixWorld(true); him.aim(him.rig.bone('Neck1'), him.rig.bone('Head'), new Vector3(0, 1, 0.02), 1); him.aim(him.rig.bone('Head'), him.crown, new Vector3(0, 1, 0.12), 1); } file.live(time % 3600);
  }) satisfies Tick; return root;
}

/** The serpents along his back: one shape, many of them, each lashing in its own time. `rush` lays them flat behind him as he gallops. */
function mane(rand: () => number, spine: (k: number) => Vector3, n: number) {
  const K = 26, R = 7, pos: number[] = [], t: number[] = [], ix: number[] = []; for (let i = 0; i <= K; i++) for (let j = 0; j <= R; j++) { pos.push(j / R * S * 2, 0, i / K); t.push(i / K * 20, j); if (i < K && j < R) { const a = i * (R + 1) + j, b = a + R + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(pos.map(() => 1), 3)); g.setAttribute('uv', new Float32BufferAttribute(t, 2)); g.setIndex(ix); g.instanceCount = n;
  const a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const p = spine((i + rand() * 0.6) / n), side = (rand() - 0.5) * 2; a.set([p.x + side * 0.19, p.y - side * side * 0.06, p.z, 0.34 + rand() * 0.42], i * 4); b.set([side * 0.8, 0.5 + rand() * 0.7, 0.5 + rand() * 0.6, rand() * 6.28], i * 4); }
  g.setAttribute('sa', new InstancedBufferAttribute(a, 4)); g.setAttribute('sb', new InstancedBufferAttribute(b, 4));
  const A: N = attribute('sa', 'vec4'), B: N = attribute('sb', 'vec4'), q: N = positionGeometry, s: N = q.z, rush = uniform(0), fast: N = rush;
  const road = (u: N): N => { const w = clock.mul(4.2).add(B.w).sub(u.mul(9)); return A.xyz.add(vec3(B.x.mul(u).add(sin(w).mul(0.3).mul(u)), B.y.mul(u).sub(u.mul(u).mul(fast.mul(0.2).add(0.3))).add(cos(w.mul(0.83)).mul(0.26).mul(u)), B.z.mul(fast.mul(0.55).add(0.4)).mul(u)).mul(A.w)); };
  const c = road(s), T = road(s.add(0.02)).sub(c).normalize(), side = T.cross(vec3(0, 1, 0.01)).normalize(), up = side.cross(T), ring: N = side.mul(cos(q.x)).add(up.mul(sin(q.x)));
  // Thick in the middle, thin at the root and behind the head, and a head at the end of it.
  const head: N = num(1).sub(s.sub(0.94).abs().mul(17)).max(0), tip: N = num(1).sub(s).mul(40).min(1), thick = s.mul(8).min(1).mul(num(1).sub(s.sub(0.55).max(0).mul(1.1))).mul(0.019).add(head.mul(0.014)).mul(tip);
  const m = serpentHide(); m.positionNode = c.add(ring.mul(thick)); m.normalNode = transformNormalToView(ring) as never; const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = true; return { mesh, rush };
}

/** Where things sit on the centaur, in his own metres: he faces -Z and his hooves are on y = 0. */
const NAPE = new Vector3(0, 1.86, -0.42), RUMP = new Vector3(0, 1.42, 0.98), WITHERS = new Vector3(0, 1.36, -0.12), BIG = 1.55;
/** Cacus. "Serpents as he had all along his back, as far as where our countenance begins. Upon the shoulders, just behind the nape, with wings wide open was a dragon lying" (25.19-23). */
function cacus(rand: () => number) {
  const root = away(), him = new Group(), beast = new Many([{ x: 0, y: 0, z: 0, clip: 'centaur/march', size: BIG }], { body: 'centaur', clips: ['centaur/march', 'centaur/stern', 'centaur/stand'], shadow: true, light: 0.42 }); root.add(him); him.add(beast.root);
  const own = new Group(); own.scale.setScalar(BIG); him.add(own);
  const snakes = mane(rand, k => k < 0.62 ? new Vector3().lerpVectors(RUMP, WITHERS, k / 0.62) : new Vector3().lerpVectors(WITHERS, NAPE, (k - 0.62) / 0.38), 170); own.add(snakes.mesh);
  const dragon = new Group(); dragon.position.copy(NAPE).add(new Vector3(0, 0.02, 0.1)); own.add(dragon); const wings: Group[] = [];
  const body = figure('dragon', (m, z) => { m.scale.setScalar(0.62 / z.y); m.rotation.y = S; m.position.set(0, 0.34, 0.02); }); dragon.add(body);
  const pair = figure('wing', (m, z) => { const e = wings.length ? 1 : -1, arm = new Group(), k = 1.7 / z.x; arm.position.set(e * 0.1, 0.24, 0.1); m.scale.set(-e * k, k, k); m.position.set(e * 0.85, -z.y * k * 0.75, 0); arm.add(m); wings.push(arm); dragon.add(arm); }, 2); dragon.add(pair);
  // His breath: tongues that leave the jaws one behind another and swell as they go.
  const breath = new Group(), fm = new MeshBasicNodeMaterial(), h: N = geo.y; flameLook(fm, h, num(3), 1.2); fm.positionNode = lick(geo, h, num(3), num(0.2)); const tongues = Array.from({ length: 9 }, () => { const m = new Mesh(teardrop(0.24, 1, 10), fm); m.renderOrder = 4; m.frustumCulled = false; breath.add(m); return m; }); breath.position.set(0, 0.62, -0.34); dragon.add(breath);
  const thief = new Group(), man = new Many([{ x: 0, y: 0, z: 0, clip: 'shade/flee', yaw: -S / 2 }], { body: 'shade', clips: ['shade/flee'], shadow: true }), bind = [new Serpent({ side: 1, turns: 1.7, low: 0.8, top: 1.5, from: 2.4 }, serpentHide()), new Serpent({ side: -1, turns: 1.6, low: 0.5, top: 1.2, from: 0.5 }, serpentHide())]; thief.add(man.root, ...bind.map(b => b.mesh)); root.add(thief);
  let gait = 0;
  root.userData.tick = ((time, dt, _sim, on) => {
    root.visible = on?.id === 'malebolge-cacus'; if (!root.visible) return; const { shot, u } = on!, t = time % 3600;
    thief.visible = shot === 0; if (shot === 0) { thief.position.set(-6 + 17 * u, 0, 0.4 - 0.5 * u); man.live(t); bind.forEach((b, i) => b.pose(4.7 - i * 0.4, t, 1)); }
    him.visible = shot > 0; if (!him.visible) return;
    const stop = smooth(0, 0.3, u), x = [0, mid(-36, -8.5, u), mid(-14, -1.5, u), mid(-8, -1.2, 1 - (1 - Math.min(1, u / 0.3)) ** 2), -1.2, -1.2, mid(-1.2, 34, u * u)][shot]!, going = [0, 1, 1, 1 - stop, 0, 0, smooth(0.02, 0.2, u)][shot]!, turned = shot === 5 ? smooth(0, 0.35, u) : shot === 4 ? 0 : shot === 6 ? 1 - smooth(0, 0.18, u) : 0;
    gait += dt * going; him.position.set(x, going * Math.abs(Math.sin(gait * 8.4)) * 0.22, 0.6); him.rotation.set(0, -S / 2 + 0.75 * turned, 0); own.rotation.x = going * Math.sin(gait * 8.4 + 0.8) * 0.05;
    beast.move(0, { clip: going > 0.05 ? 'centaur/march' : 'centaur/stern', rate: going > 0.05 ? 2.6 : 1 }); beast.live(t); snakes.rush.value = going;
    const open = shot === 3 ? smooth(0.3, 0.45, u) : shot === 1 ? 0.45 : shot === 2 ? 0.35 : 0.8, beat = Math.sin(t * (going > 0.1 ? 5 : 1.7)) * (going > 0.1 ? 0.28 : 0.1); wings.forEach((w, i) => { const e = i ? 1 : -1; w.rotation.set(-0.25, e * (0.95 * (1 - open)), e * (mid(0.95, 0.42, open) + beat)); });
    const fire = shot === 3 ? smooth(0.38, 0.44, u) * (1 - smooth(0.78, 0.9, u)) : shot === 1 ? smooth(0.55, 0.62, u) * (1 - smooth(0.85, 0.95, u)) : 0; breath.visible = fire > 0.01; body.rotation.y = breath.rotation.y = shot === 3 ? mid(-0.9, 0.9, smooth(0.4, 0.8, u)) : 0;
    tongues.forEach((m, i) => { const k = (t * 1.9 + i / 9) % 1; m.position.set(Math.sin(i * 7 + t * 3) * 0.12 * k, -0.5 * k * k, -k * 3.2); m.rotation.set(-S / 2 - 0.15 + 0.5 * k, 0, Math.sin(i * 3) * 0.3); m.scale.setScalar((0.35 + 1.6 * k) * fire * (1 - k * k * 0.6) + 0.001); });
  }) satisfies Tick; return root;
}

/** One body of the damned moved by its own bones, so that something can be taken off it. */
function alone(clips: string[]): { rig: Rig; play: (clip: string, at: number) => void; aim: (b: Object3D, child: Object3D, to: Vector3, k: number) => void; crown: Group } | null {
  if (!ready('shade')) return null; const rig = makeRig('shade'), mixer = new AnimationMixer(rig.root), acts = new Map(clips.map(c => { const clip = rig.clip(c).clone(); clip.tracks = clip.tracks.filter(t => t.name !== 'Root.position'); return [c, mixer.clipAction(clip)]; }));
  /** Turns a bone so that its child lies that way from it, in his own axes: he faces -Z. */
  const crown = new Group(); crown.position.set(0, 0.2, 0); rig.bone('Head').add(crown);
  const aim = (b: Object3D, child: Object3D, to: Vector3, k: number) => { rig.root.updateMatrixWorld(true); const a = b.getWorldPosition(new Vector3()), was = child.getWorldPosition(new Vector3()).sub(a).normalize(), want = was.clone().lerp(to.clone().transformDirection(rig.root.matrixWorld), k).normalize(), q = b.getWorldQuaternion(b.quaternion.clone()), turn = q.clone().setFromUnitVectors(was, want), pq = b.parent!.getWorldQuaternion(q.clone()); b.quaternion.copy(pq.invert().multiply(turn.multiply(q))); };
  return { rig, aim, crown, play: (clip, at) => { mixer.stopAllAction(); const a = acts.get(clip)!; a.reset().play(); mixer.setTime(at % a.getClip().duration); } };
}
/** Mosca, "who both his hands dissevered had, the stumps uplifting through the murky air" (28.103-104). Seen from behind and from below. */
function mosca() {
  const root = away(), it = alone(['shade/idle', 'shade/plead', 'shade/drag']); if (!it) return root; const { rig, play, aim, crown } = it; root.add(rig.root);
  const raw = new MeshStandardNodeMaterial({ color: 0x520a08, roughness: 0.22 }), hands = ['LeftHand', 'RightHand'].map(n => rig.bone(n)), ends = hands.map(h => { const g = new SphereGeometry(0.04, 14, 10), p = g.getAttribute('position') as BufferAttribute; for (let i = 0; i < p.count; i++) { const k = 1 + 0.22 * Math.sin(i * 12.9); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.45, p.getZ(i) * k); } g.computeVertexNormals(); const m = new Mesh(g, raw); m.castShadow = true; m.position.copy(h.position); h.parent!.add(m); return m; }); void ends;
  const arm = (side: 'Left' | 'Right', k: number, t: number) => { // Both arms go up, the elbows a little bent, whatever the rest of him is doing.
    const e = side === 'Left' ? 1 : -1, up = rig.bone(side + 'Arm'), low = rig.bone(side + 'ForeArm');
    const shiver = Math.sin(t * 9 + e) * 0.015; aim(up, low, new Vector3(-e * 0.62, 0.74 + shiver, -0.3), k); aim(low, rig.bone(side + 'Hand'), new Vector3(-e * 0.1 + shiver, 1, -0.16), k);
  };
  root.userData.tick = ((time, _dt, _sim, on) => {
    root.visible = on?.id === 'malebolge-mosca'; if (!root.visible) return; const { shot, u } = on!, t = time % 3600, gone = shot === 3 ? smooth(0.12, 1, u) : 0, k = shot === 0 ? smooth(0.05, 0.4, u) : shot === 1 ? 1 : shot === 2 ? 0.7 : 1 - smooth(0, 0.16, u);
    play(gone > 0 ? 'shade/drag' : 'shade/idle', t); rig.root.position.set(-4.7 * gone, 0, 3.6 * gone); rig.root.rotation.y = gone > 0 ? S - 0.92 * smooth(0.1, 0.25, u) : 0.02; hands.forEach(h => h.scale.setScalar(0.02)); rig.root.updateMatrixWorld(true); if (gone === 0) { aim(rig.bone('Neck1'), rig.bone('Head'), new Vector3(0, 1, 0.1), k); aim(rig.bone('Head'), crown, new Vector3(0, 1, 0.25), k); } if (k > 0) { arm('Left', k, t); arm('Right', k, t); }
  }) satisfies Tick; return root;
}

/** Capocchio and Griffolino leaning on each other (29.73), and the two who come for them. 0 Capocchio, 1 Griffolino, 2 Schicchi, 3 Myrrha. */
function biters() {
  const root = away(), lot = new Many([{ x: 0, y: 0, z: -1, clip: 'shade/seat', yaw: 2.7 }, { x: 0.85, y: 0, z: -0.9, clip: 'shade/seat', yaw: 3.4, size: 0.96 }, { x: -9, y: 0, z: -1, clip: 'shade/crawl', yaw: -S / 2 }, { x: -11, y: 0, z: 1, clip: 'shade/crawl', yaw: -S / 2, size: 0.93 }], { body: 'shade', clips: ['shade/seat', 'shade/lie', 'shade/crawl', 'shade/run', 'shade/prop', 'shade/kneel'], shadow: true }); root.add(lot.root);
  root.userData.tick = ((time, _dt, _sim, on) => {
    root.visible = on?.id === 'malebolge-biters'; if (!root.visible) return; const { shot, u } = on!, crawl = { clip: 'shade/crawl', rate: 3.4 }, t = time % 3600, bit = shot > 2 || shot === 2 && u > 0.14, haul = shot === 2 ? smooth(0.2, 1, u) * 0.62 : 1, nigh = shot > 3 ? -2.6 : 0;
    if (bit) lot.move(0, { clip: 'shade/lie', x: -0.4 - 6.4 * haul, z: -0.8 + 2.2 * haul + nigh, yaw: S / 2 - 0.3, dark: 0 }); else lot.move(0, { clip: 'shade/seat', x: 0, z: -1, yaw: 2.7 });
    lot.move(1, { clip: shot > 1 ? 'shade/prop' : 'shade/seat' });
    // Low and fast on hands and knees; then the teeth, and backward with what is in them.
    const near = shot === 1 ? smooth(0.1, 1, u) * 0.8 : shot === 2 ? 0.8 + 0.2 * smooth(0, 0.14, u) : shot === 0 ? 0 : 1;
    lot.move(2, bit ? { ...crawl, rate: shot === 2 ? -2.6 : shot === 5 ? 3.6 : 0.5, x: -2.05 - 6.4 * haul + (shot === 5 ? 3.2 + 1.3 * u : 0), z: -0.5 + 2.2 * haul + nigh - (shot === 5 ? 2.3 * u : 0), yaw: shot === 5 ? 0 : -S / 2 - 0.3 } : { ...crawl, x: mid(-13, -1.3, near), z: mid(-2, -0.8, near) + Math.sin(near * 9) * 0.5, yaw: -S / 2 });
    lot.move(3, shot > 3 ? { clip: 'shade/crawl', rate: shot === 5 ? 3.8 : 0.15, x: -8 + (shot === 5 ? 0.9 * u : 0), z: 3 + nigh - (shot === 5 ? 5 * u : 0), yaw: shot === 5 ? 0 : S * 0.86 } : { ...crawl, x: mid(-15.5, -7.8, near), z: mid(2.4, 2.8, near) + Math.sin(near * 8 + 2) * 0.6, yaw: -S / 2 + 0.25 });
    lot.live(t);
  }) satisfies Tick; return root;
}
export const moments: PropSet = { 'malebolge:jason': jason, 'malebolge:cacus': cacus, 'malebolge:mosca': mosca, 'malebolge:biters': biters };
