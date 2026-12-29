import { Group, type Object3D, type SkinnedMesh, Sphere, Vector3 } from 'three/webgpu';
import type { Tick } from '../types.ts';
import { MALEBRANCHE as GUARD } from '../../../levels/malebolge/chase.ts';
import { dikeTop, dikeZ, ditch, PITCH_Y } from '../../../levels/malebolge/layout.ts';
import { Demons, STAND, type DemonPose } from './malebranche.ts';
import { HALT } from '../../../story/malebolge/ditches.ts';

/** The Malebranche as one company, where the story stages them: under the bridge, on parade, and at last halted on the rim.
 *  Everything here is picture. It reads the sim and moves nobody. */
const TOP = dikeTop(5), MID = dikeZ(5), BRIDGE = -6, D = ditch(5), RIM = ditch(6).za, EDGE = GUARD.ledge.c.x;
const CODA = 10, N = 12;
interface Goal { x: number; y: number; z: number; air: number; yaw?: number; face?: { x: number; z: number }; quick?: number; arm?: number; lean?: number; hide?: boolean; exact?: boolean }
interface Fly { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; air: number; roll: number; ph: number; arm: number; lean: number; stride: number }
type Phase = 'lurk' | 'parade' | 'graft' | 'rim';
/** Lengths of the shots these entrances were timed to. If a shot is recut, its action stretches with it. */
const CUES: Record<string, number[]> = { 'malebolge-malacoda': [5, 5.5, 5, 7, 6, 6, 4.5], 'malebolge-rim': [6, 6, 6.5], 'malebolge-grafter': [1, 1, 1, 1, 1, 1] };
const cue = (id: string, shot: number, u: number) => { const c = CUES[id]; return c.slice(0, shot).reduce((a, b) => a + b, 0) + u * (c[shot] ?? 4); };
const turnTo = (a: number, b: number, k: number) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * k; };
const heading = (dx: number, dz: number) => Math.atan2(-dx, -dz);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), ease = (u: number) => u * u * (3 - 2 * u);
const hash = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

/** The guardian's own picture, by the name his rig carries. */
const find = (o: Object3D) => { while (o.parent) o = o.parent; return o.getObjectByName('guardian:malebranche') ?? null; };
/** His ten are 21,000 triangles each. Those out of view are not drawn, and only the nearest few, within reach of the eye, throw a shadow. */
const thrift = (ten: Object3D, p: { x: number; z: number }) => {
  const all = ten.children.filter(o => (o as SkinnedMesh).isSkinnedMesh) as SkinnedMesh[], far = (m: SkinnedMesh) => Math.hypot(m.position.x - p.x, m.position.z - p.z);
  for (const m of all) if (!m.userData.thrift) { m.userData.thrift = true; m.frustumCulled = true; m.boundingSphere = new Sphere(new Vector3(0, 1.6, 0), 4); }
  all.sort((a, b) => far(a) - far(b)).forEach((m, i) => { m.castShadow = i < 4 && far(m) < 20; });
};
export function flock(): Object3D {
  const co = new Demons(Array.from({ length: N }, (_, i) => i)), root = new Group(); root.add(co.root);
  const f: Fly[] = Array.from({ length: N }, (_, i) => ({ x: BRIDGE, y: TOP - 6, z: MID, vx: 0, vy: 0, vz: 0, yaw: 0, air: 0, roll: 0, ph: i * 1.9, arm: 0, lean: 0, stride: 0 }));
  const pose: DemonPose = { ...STAND };
  let phase: Phase | null = null, ten: Object3D | null = null, clock = 0;

  const lurk = (i: number): Goal => {                                 // hung on the pier and the bank like bats, only the eyes showing
    if (i < 6) { const s = i % 2 ? 1 : -1; return { x: BRIDGE + s * 2.5, y: TOP - 3.6 - Math.floor(i / 2) * 2.7, z: D.za - 11 - (i % 3) * 0.6 + 0.6, air: 0.15, yaw: s * Math.PI / 2, lean: 0.12 }; }
    return { x: BRIDGE + (i - 8.5) * 2.7, y: TOP - 4.2 - (i % 2) * 2.1, z: D.zb + 0.75, air: 0.15, yaw: 0, lean: 0.12 };
  };
  const parade = (i: number): Goal => {
    const t = clock, up = clamp((t - 5.25 - (i * 5 % 12) * 0.13) / 1.05, 0, 1), /* All the irons at once, and stopped a hand from him (21.70-72). */ go = clamp((t - 8.35) / 0.28, 0, 1) * clamp((11.4 - t) / 0.8, 0, 1), face = { x: BRIDGE, z: MID + 4.6 };
    if (i === CODA) return { x: BRIDGE - 0.2, y: TOP, z: MID - 0.6 - 1.2 * (1 - up) + go * 0.9, air: 1 - up, face, arm: t > 14 ? 0.5 : go * -1.25, lean: go * 0.3, quick: go ? 16 : undefined };
    const k = i > CODA ? 9.6 : i, g: Goal = { x: BRIDGE - 8.2 + k * 1.72, y: TOP, z: MID - 1.5 - (k % 2) * 1.6 - Math.abs(k - 4.8) * 0.05, air: 0, face, arm: -0.75 * clamp(1 - (t - 14) / 2, 0, 1) - 0.15 * hash(i) };
    if (up < 1) { g.y = TOP - 5 * (1 - ease(up)) + Math.sin(up * Math.PI) * (4.6 + 2.4 * hash(i, 3)); g.z -= 3 * (1 - up); g.air = 1 - up * up; g.quick = 14; }
    if (go) { const d = Math.hypot(face.x - g.x, face.z - g.z) || 1; g.x += (face.x - g.x) / d * Math.max(0, d - 4.6) * go * 0.45; g.z += (face.z - g.z) / d * 1.5 * go; g.arm = (g.arm ?? 0) + (-1.3 - (g.arm ?? 0)) * go; g.lean = 0.35 * go; g.quick = 16; }
    if (t > 33 && i < 6) { g.x = BRIDGE - 15 - i * 3.6 - (t - 33) * 1.5; g.z = MID + (i % 2 ? 2.4 : -2.4); g.face = undefined; g.yaw = Math.PI / 2; g.arm = 0; g.quick = 20; }
    return g;
  };
  /** Ten round one man on the edge, and then none of them looking (22.97-132). The clock counts shots. */
  const RING: [number, number][] = [[1.7, 1.3], [3.3, 1.2], [-2, 1], [0.1, 2.3], [-3.4, 2.6], [-0.4, -0.6], [4.6, -0.2], [-4.4, 4.2], [-2.9, -0.9], [2.4, -1]];
  const graft = (i: number): Goal => {
    if (i >= 10) return { x: HALT.x, y: -200, z: HALT.z, air: 0, exact: true };
    const t = clock, [rx, rz] = RING[i], man = { x: HALT.x, z: HALT.z + 5 }, away = t > 3 && t < 3.55, g: Goal = { x: HALT.x + rx, y: TOP, z: HALT.z + rz, air: 0, face: man, arm: -0.5 - 0.35 * hash(i) };
    if (i === 2 && t >= 1 && t < 2) { g.arm = -0.9 - 0.2 * Math.sin(t * 24); g.lean = -0.18; }
    if (i === 0 && t >= 2 && t < 3) { g.air = clamp((t - 2.3) / 0.2, 0, 1) * 0.55; g.y += g.air * 0.7; g.arm = -1.2; g.quick = 8; }
    // "Each to the other side his eyes averted" (22.119).
    if (away) { g.face = undefined; g.yaw = heading(rx, rz - 5) + (hash(i, 2) - 0.5); g.arm = -0.1; }
    else if (t >= 3.55 && t < 4) { g.z += 1.6; g.arm = -1.3; g.lean = 0.3; g.quick = 9; }
    else if (t >= 4 && t < 5) {
      if (i === 0) { const u = t - 4, k = clamp(u / 0.42, 0, 1), up = clamp((u - 0.42) / 0.58, 0, 1); return { x: HALT.x + 0.4 + up * 3, y: PITCH_Y + 0.7 + 9 * (1 - k * k) + 7 * up * up, z: HALT.z + 9.5 + k * 2 - up * 3, air: 1, yaw: Math.PI, arm: -1.3, lean: 0.7 * (1 - k), exact: true }; }
      g.z = HALT.z + 6; g.x = HALT.x + (i - 5) * 1.25; g.face = { x: HALT.x, z: HALT.z + 14 }; g.lean = 0.4;
    } else if (t >= 5) { g.z = HALT.z + 3.4 + (i % 3) * 0.9; g.x = HALT.x + (i - 5) * 1.2; g.face = t > 5.42 + hash(i) * 0.12 ? { x: HALT.x + 5.2, z: HALT.z - 1.8 } : { x: HALT.x, z: HALT.z + 14 }; g.arm = t > 5.5 ? -1 : -0.2; g.lean = t > 5.5 ? 0.3 : 0; g.quick = 8; }
    return g;
  };
  /** "The power of thence departing took from all" (23.57). */
  const rim = (i: number, t: number): Goal => {
    const k = i - 2; if (i < 2) return { x: -58 + i * 1.6, y: PITCH_Y - 1.7, z: MID + 21, air: 0.8, yaw: 2 + i * 2, hide: true };
    const x = EDGE - 9 + k * 2.05; if (i % 4 === 3) return { x, y: TOP + 3.4 + Math.sin(t * 1.1 + i) * 0.7, z: RIM + 2.4 + Math.sin(t * 0.6 + i) * 0.6, air: 1, yaw: 0, arm: -0.9, lean: 0.3 };
    return { x, y: TOP + (Math.abs(x - EDGE) < 3 ? 0.4 : 0), z: RIM + 0.7, air: 0.25, yaw: Math.sin(t * 0.4 + i) * 0.25, arm: -0.7 - 0.4 * Math.sin(t * 0.9 + i * 1.3), lean: -0.35 };
  };

  const tick: Tick = (time, dt, sim, scene) => {
    dt = Math.min(dt, 0.05);
    const cut = scene && CUES[scene.id] ? scene : null;
    // The guardian brings his own ten to the walk, the hunt and the bank. This company, a fifth of the weight, plays what is staged: under the bridge, on parade, and halted on the rim until he has gone on.
    const mine = !!cut || !sim.seenScenes.has('malebolge-malacoda') || sim.seenScenes.has('malebolge-rim'), next: Phase = cut?.id === 'malebolge-rim' || !cut && sim.seenScenes.has('malebolge-rim') ? 'rim' : cut?.id === 'malebolge-grafter' ? 'graft' : cut ? 'parade' : 'lurk';
    ten ??= root.parent ? find(root) : null; if (ten) { ten.visible = !mine; if (!mine) thrift(ten, sim.player.p); }
    root.visible = mine && (!!cut || Math.abs(sim.player.p.z - MID) < (next === 'rim' ? 62 : 80));
    if (!root.visible) { phase = null; return; }
    let jump = next !== phase; const fresh = phase === null; const was = clock; phase = next; clock = cut ? cue(cut.id, cut.shot, cut.u) : 0; if (cut && (next === 'graft' ? Math.floor(clock) !== Math.floor(was) : Math.abs(clock - was) > 0.6)) jump = true;
    for (let i = 0; i < N; i++) {
      const q = f[i], g = next === 'lurk' ? lurk(i) : next === 'parade' ? parade(i) : next === 'graft' ? graft(i) : rim(i, time);
      const snap = fresh || jump, k = snap || g.exact ? 1 : 1 - Math.exp(-dt * (g.quick ?? 3.2));
      const ox = q.x, oy = q.y, oz = q.z; q.x += (g.x - q.x) * k; q.y += (g.y - q.y) * k; q.z += (g.z - q.z) * k;
      if (snap || dt <= 0) { q.vx = q.vy = q.vz = 0; q.air = g.air; } else { const m = 1 - Math.exp(-dt * 8); q.vx += ((q.x - ox) / dt - q.vx) * m; q.vy += ((q.y - oy) / dt - q.vy) * m; q.vz += ((q.z - oz) / dt - q.vz) * m; }
      const sp = Math.hypot(q.vx, q.vz), want = g.yaw ?? (g.face && (sp < 2.2 || g.air > 0.5) ? heading(g.face.x - q.x, g.face.z - q.z) : sp > 0.4 ? heading(q.vx, q.vz) : q.yaw), old = q.yaw;
      q.yaw = snap ? want : turnTo(q.yaw, want, 1 - Math.exp(-dt * 7)); q.air += (g.air - q.air) * (1 - Math.exp(-dt * 6)); q.arm += ((g.arm ?? 0) - q.arm) * (snap ? 1 : 1 - Math.exp(-dt * 16)); q.lean += ((g.lean ?? 0) - q.lean) * (snap ? 1 : 1 - Math.exp(-dt * 6));
      const bank = dt > 0 ? clamp(Math.atan2(Math.sin(q.yaw - old), Math.cos(q.yaw - old)) / dt * 0.35, -0.9, 0.9) : 0; q.roll += (bank * q.air - q.roll) * (1 - Math.exp(-dt * 5));
      q.ph += dt * (q.air > 0.5 ? 8.5 + clamp(q.vy, -4, 5) * 0.9 : 1.6); q.stride += sp * dt * 2.3;
      const fly = q.air, fast = clamp(sp / 9, 0, 1), beat = Math.sin(q.ph), walk = Math.sin(q.stride) * clamp(sp / 2, 0, 1) * (1 - fly) * 0.55, br = Math.sin(time * 1.4 + i * 2.1);
      pose.x = q.x; pose.y = g.hide && next === 'rim' ? -200 : q.y - beat * 0.18 * fly; pose.z = q.z; pose.yaw = q.yaw; pose.roll = q.roll; pose.pitch = -fly * (0.18 + 0.8 * fast) + q.lean;
      pose.spread = clamp(fly * 1.25, 0.03 + Math.max(0, br) * 0.04, 1); pose.beat = fly * (0.12 + beat * 0.72) + (1 - fly) * br * 0.04;
      pose.armR = q.arm; pose.armL = fly * -0.9 * (0.6 + 0.4 * beat) + (1 - fly) * (br * 0.08 - walk); pose.legR = walk + fly * (0.35 + beat * 0.1); pose.legL = -walk + fly * (0.7 - beat * 0.1); pose.nod = fly * 0.55 * fast + br * 0.06 - (1 - fly) * 0.1;
      co.set(i, pose);
    }
    co.commit();
  };
  root.userData.tick = tick; return root;
}
