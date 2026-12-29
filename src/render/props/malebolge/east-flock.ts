import { AdditiveBlending, Group, InstancedMesh, MeshBasicNodeMaterial, Matrix4, PlaneGeometry, type Object3D } from 'three/webgpu';
import { color, float, smoothstep, uv } from 'three/tsl';
import type { Strike } from '../../../sim/sim.ts';
import type { Tick } from '../types.ts';
import level from '../../../levels/malebolge.ts';
import { MALEBRANCHE as GUARD } from '../../../levels/malebolge/chase.ts';
import { dikeTop, dikeZ, ditch, PITCH_Y } from '../../../levels/malebolge/layout.ts';
import { Demons, STAND, type DemonPose } from './malebranche.ts';

/** The Malebranche as one company, following the story: under the bridge, on parade, as escort, as hunters, and at last halted on the rim.
 *  Everything here is picture. It reads the sim and moves nobody. */
const TOP = dikeTop(5), MID = dikeZ(5), BRIDGE = -6, D = ditch(5), RIM = ditch(6).za, EDGE = GUARD.ledge.c.x;
const ALI = 0, CALC = 1, CODA = 10, SCAR = 11, N = 12;
interface Goal { x: number; y: number; z: number; air: number; yaw?: number; face?: { x: number; z: number }; quick?: number; arm?: number; lean?: number; hide?: boolean }
interface Fly { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; air: number; roll: number; ph: number; arm: number; lean: number; stride: number; hit: number; strike: Strike | null }
type Phase = 'lurk' | 'parade' | 'escort' | 'sport' | 'hunt' | 'halt' | 'rim';
/** Lengths of the shots these entrances were timed to. If a shot is recut, its action stretches with it. */
const CUES: Record<string, number[]> = { 'malebolge-malacoda': [5, 5.5, 5, 7, 6, 6, 4.5], 'malebolge-sport': [5, 5, 5, 4], 'malebolge-slide': [3.6, 5.4], 'malebolge-rim': [6, 6.5] };
const cue = (id: string, shot: number, u: number) => { const c = CUES[id]; return (id === 'malebolge-rim' ? 9 : 0) + c.slice(0, shot).reduce((a, b) => a + b, 0) + u * (c[shot] ?? 4); };
const turnTo = (a: number, b: number, k: number) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * k; };
const heading = (dx: number, dz: number) => Math.atan2(-dx, -dz);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), ease = (u: number) => u * u * (3 - 2 * u);
const hash = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Where the road runs at a given x, so that hunters can lie in wait along it. */
function road(x: number) { const p = GUARD.path; for (let i = 0; i < p.length - 1; i++) if (x <= p[i].x && x >= p[i + 1].x) { const u = (p[i].x - x) / (p[i].x - p[i + 1].x); return { y: p[i].y + (p[i + 1].y - p[i].y) * u, z: p[i].z + (p[i + 1].z - p[i].z) * u }; } const e = x > p[0].x ? p[0] : p[p.length - 1]; return { y: e.y, z: e.z }; }
interface Perch { x: number; y: number; z: number; air: number }
/** One place to wait every few metres: the corner of a wall or tower beside the road, never on its line. Where there is none, the air. */
function perches(): Perch[] {
  const out: Perch[] = [], last = GUARD.path[GUARD.path.length - 1].x - 14;
  for (let x = GUARD.path[GUARD.betray].x - 12, n = 0; x > last; x -= 7, n++) {
    const r = road(x); let best: Perch | null = null, score = 9;
    for (const s of level.solids) {
      const top = s.c.y + s.h.y; if (s.yaw || top < r.y - 0.5 || top > r.y + 7 || Math.min(s.h.x, s.h.z) < 0.3) continue;
      for (const side of [-1, 1]) { const px = clamp(x, s.c.x - s.h.x + 0.3, s.c.x + s.h.x - 0.3), pz = s.c.z + side * Math.max(0, s.h.z - 0.5), l = Math.abs(pz - road(px).z), c = Math.abs(px - x) + Math.abs(l - 3.6) * 0.8 + (side === (n % 2 ? 1 : -1) ? 0 : 1.2); if (l > 2.3 && l < 8 && pz > RIM + 0.4 && c < score && !level.solids.some(o => o !== s && Math.abs(o.c.x - px) < o.h.x && Math.abs(o.c.z - pz) < o.h.z && o.c.y + o.h.y > top + 0.1 && o.c.y - o.h.y < top + 2)) { score = c; best = { x: px, y: top, z: pz, air: 0.2 }; } }
    }
    const side = n % 2 ? 1 : -1; out.push(best ?? { x, y: r.y + 0.9, z: Math.max(RIM + 1, r.z + side * 4.4), air: 1 });
  }
  return out;
}
export function flock(): Object3D {
  const co = new Demons(Array.from({ length: N }, (_, i) => i)), root = new Group(); root.add(co.root);
  const f: Fly[] = Array.from({ length: N }, (_, i) => ({ x: BRIDGE, y: TOP - 6, z: MID, vx: 0, vy: 0, vz: 0, yaw: 0, air: 0, roll: 0, ph: i * 1.9, arm: 0, lean: 0, stride: 0, hit: 0, strike: null }));
  const ember = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), r = uv().sub(0.5).length().mul(2);
  ember.colorNode = color(0xff3a10); ember.opacityNode = smoothstep(0.62, 0.95, r).mul(float(1).sub(smoothstep(0.95, 1, r))).mul(0.55).add(float(1).sub(r).clamp(0, 1).mul(0.16));
  const marks = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), ember, 6); marks.frustumCulled = false; root.add(marks);
  const seenStrikes = new WeakSet<Strike>(), M = new Matrix4(), pose: DemonPose = { ...STAND };
  let slow = 0, phase: Phase | null = null, clock = 0, heroX = 0, heroZ = 0, dirX = -1;

  const lurk = (i: number): Goal => {                                 // hung on the pier and the bank like bats, only the eyes showing
    if (i < 6) { const s = i % 2 ? 1 : -1; return { x: BRIDGE + s * 2.5, y: TOP - 3.6 - Math.floor(i / 2) * 2.7, z: D.za - 11 - (i % 3) * 0.6 + 0.6, air: 0.15, yaw: s * Math.PI / 2, lean: 0.12 }; }
    return { x: BRIDGE + (i - 8.5) * 2.7, y: TOP - 4.2 - (i % 2) * 2.1, z: D.zb + 0.75, air: 0.15, yaw: 0, lean: 0.12 };
  };
  const parade = (i: number): Goal => {
    const t = clock, up = clamp((t - 4.4 - i * 0.12) / 1.6, 0, 1), face = { x: BRIDGE, z: MID + 4.6 };
    if (i === CODA) return { x: BRIDGE - 0.2, y: TOP, z: MID - 0.6 - 1.2 * (1 - up), air: 1 - up, face, arm: t > 14 ? 0.5 : 0 };
    const k = i > CODA ? 9.6 : i, g: Goal = { x: BRIDGE - 8.2 + k * 1.72, y: TOP, z: MID - 1.5 - (k % 2) * 1.6 - Math.abs(k - 4.8) * 0.05, air: 0, face, arm: -0.75 * clamp(1 - (t - 14) / 2, 0, 1) - 0.15 * hash(i) };
    if (up < 1) { g.y = TOP - 5 * (1 - ease(up)) + Math.sin(up * Math.PI) * 2.6; g.z -= 3 * (1 - up); g.air = 1 - up * up; g.quick = 9; }
    if (t > 33 && i < 6) { g.x = BRIDGE - 15 - i * 3.6 - (t - 33) * 1.5; g.z = MID + (i % 2 ? 2.4 : -2.4); g.face = undefined; g.yaw = Math.PI / 2; g.arm = 0; g.quick = 20; }
    return g;
  };
  const escort = (i: number, t: number): Goal => {                    // two files that keep step, a little too close
    if (i === CODA) return { x: BRIDGE + 2.6, y: TOP, z: MID - 2.4, air: 0, face: { x: heroX, z: heroZ } };
    if (i === SCAR) return { x: BRIDGE + 5.2, y: TOP, z: MID + 3.4, air: 0, face: { x: heroX, z: heroZ }, arm: -0.4 };
    const side = i % 2 ? 1 : -1, off = [-8.5, -4.4, -0.4, 3.6, 7.4][i >> 1] + hash(i) * 1.4 + Math.sin(t * 0.5 + i * 2) * 0.8;
    const x = clamp(heroX + off, D.x0 + 298, BRIDGE - 1.5), vault = Math.max(0, 1 - Math.abs(x + 34) / 1.5), jab = Math.max(0, Math.sin(t * 0.8 + i * 2.4) - 0.8) * 5;
    return { x, y: TOP + vault * 1.1, z: MID + side * (5.3 - jab * 0.8), air: vault * 0.6, face: { x: heroX, z: heroZ }, arm: -0.25 - jab * 0.8 };
  };
  const sport = (i: number): Goal => {
    const t = clock;
    if (i === ALI || i === CALC) {                                    // "And grappled with him right above the moat" (22.138)
      const u = clamp((t - 5.2) / 4.6, 0, 1), a = t * 3.1 + (i ? Math.PI : 0), sink = clamp((t - 9.6) / 5, 0, 1);
      return { x: -58 + Math.cos(a) * 1.0, y: Math.max(TOP - 2 - u * u * 13 - sink * 1.6, PITCH_Y - 2.4), z: MID + 21 + Math.sin(a) * 1.0, air: 1, face: { x: -58, z: MID + 21 }, arm: -0.8, quick: 14 };
    }
    const k = i - 2, a = k / 10;
    if (t < 10) return { x: -40 - (k % 5) * 2, y: TOP + (k > 6 ? (k - 6) * 1.9 : 0), z: MID + 5.4 - Math.floor(k / 5) * 2.4, air: k > 6 ? 1 : 0, face: { x: -58, z: MID + 21 }, arm: -0.3 * hash(i) };
    if (t < 15) return { x: -51 + (k % 5) * 2.1, y: TOP + Math.max(0, t - 12 - a) * 1.2, z: MID + 5 - (k % 4) * 2.7, air: clamp((t - 11.4 - a * 2) / 1.2, 0, 1), face: { x: -60, z: MID }, arm: -0.6 };
    const u = clamp((t - 15) / 4, 0, 1); return { x: -26 - k * 1.1 - ease(u) * 25, y: TOP + 3 + (k * 7 % 5) * 1.25, z: MID - 6 + k * 1.35, air: 1, yaw: Math.PI / 2, arm: -0.9, quick: 12 };
  };
  /** The pack overtakes. Everything here is placed on the road ahead, because a chase you cannot see is only a run. */
  const waits = perches();
  const hunt = (i: number, t: number, cx: number, cy: number, cz: number, slow: number): Goal => {
    const k = i - 2, ahead = (d: number) => { const x = Math.max(cx - d, GUARD.path[GUARD.path.length - 1].x - 6); return { x, ...road(x) }; };
    if (k < 2) {                                                      // two that cross low from flank to flank, half a beat apart
      const a = t * 1.25 + k * Math.PI / 2, r = ahead(10.5 + k * 3), s = Math.sin(a);
      return { x: r.x, y: Math.max(r.y, cy - 1) + 2.7 + s * s * -1.1 + k * 0.5, z: Math.max(RIM + 1, r.z + s * 6.2), air: 1, quick: 7, arm: -0.9, yaw: Math.cos(a) > 0 ? Math.PI - 0.5 : 0.5 };
    }
    if (k < 5) {                                                      // three that land ahead, wait, and leap off as you come
      let j = waits.findIndex(w => w.x < cx - 7.5); if (j < 0) j = waits.length - 1; while (j < waits.length - 1 && j % 3 !== k - 2) j++;
      const w = waits[j], near = clamp(1 - (cx - w.x - 7.5) / 4.5, 0, 1), side = Math.sign(w.z - road(w.x).z) || 1;
      return { x: w.x, y: w.y + near * 1.6, z: w.z + side * near * 1.2, air: Math.max(w.air, near), face: { x: cx, z: cz }, quick: 4.2, arm: -0.9 + 0.5 * Math.sin(t * 2 + i), lean: w.air < 1 ? -0.3 : 0.25 };
    }
    if (k === 5) { const r = ahead(12.5); return { x: r.x, y: Math.max(PITCH_Y + 1.3, r.y - 6.5 + Math.sin(t * 1.3) * 1.2), z: Math.max(r.z + 8.5, D.zb + 5) + Math.sin(t * 0.9) * 1.5, air: 1, quick: 6, arm: -0.6, yaw: Math.PI / 2 }; }
    if (k < 8) {                                                      // two at your back, who close when you slow
      const s = k === 6 ? 1 : -1; return { x: cx + 8 - slow * 5.9, y: cy + 3.4 - slow * 2.9 + Math.sin(t * 2 + i) * 0.2, z: Math.max(RIM + 0.8, cz + s * (3.4 - slow * 0.9)), air: 1, quick: 5, face: { x: cx, z: cz }, arm: -0.6 - slow * (0.6 + 0.4 * Math.sin(t * 6 + i)), lean: slow * 0.2 };
    }
    const h = 5.6 + (k - 8) * 1.3, w = Math.sin(t * 0.8 + k * 2.6), sun = level.mood.keyDir, r = ahead(6 + 3 * Math.cos(t * 0.7 + k * 2));     // two between the light and the road, so their wings pass over it
    return { x: r.x + sun.x / sun.y * h, y: r.y + h, z: Math.max(RIM + 1, r.z + sun.z / sun.y * h + w * 3), air: 1, quick: 5, yaw: Math.PI / 2 - w * 0.4, arm: -0.4 };
  };
  /** "The power of thence departing took from all" (23.57). */
  const rim = (i: number, t: number): Goal => {
    const k = i - 2; if (i < 2) return { x: -58 + i * 1.6, y: PITCH_Y - 1.7, z: MID + 21, air: 0.8, yaw: 2 + i * 2, hide: true };
    const x = EDGE - 9 + k * 2.05; if (i % 4 === 3) return { x, y: TOP + 3.4 + Math.sin(t * 1.1 + i) * 0.7, z: RIM + 2.4 + Math.sin(t * 0.6 + i) * 0.6, air: 1, yaw: 0, arm: -0.9, lean: 0.3 };
    return { x, y: TOP + (Math.abs(x - EDGE) < 3 ? 0.4 : 0), z: RIM + 0.7, air: 0.25, yaw: Math.sin(t * 0.4 + i) * 0.25, arm: -0.7 - 0.4 * Math.sin(t * 0.9 + i * 1.3), lean: -0.35 };
  };

  const tick: Tick = (time, dt, sim, scene) => {
    dt = Math.min(dt, 0.05);
    const saw = (id: string) => sim.seenScenes.has(id), cut = scene && CUES[scene.id] ? scene : null, P = sim.player;
    const next: Phase = cut ? (cut.id === 'malebolge-malacoda' ? 'parade' : cut.id === 'malebolge-sport' ? 'sport' : 'halt') : saw('malebolge-slide') ? (saw('malebolge-rim') ? 'rim' : 'halt') : saw('malebolge-sport') ? 'hunt' : saw('malebolge-malacoda') ? 'escort' : 'lurk';
    if (P.vel.x < -2) dirX += (-1 - dirX) * dt * 2; else if (P.vel.x > 2) dirX += (1 - dirX) * dt * 2; heroX = P.p.x; heroZ = P.p.z;
    // Once the guardian wakes he brings his own ten; this company keeps only the scenes.
    const g = (sim as unknown as { guardians?: { spec: { kind: string } }[] }).guardians;
    root.visible = !!cut || !((next === 'escort' || next === 'hunt') && g?.some(b => b.spec.kind === GUARD.kind)) && Math.abs(P.p.z - MID) < 80;
    if (!root.visible) { phase = null; return; }
    const pace = Math.hypot(P.vel.x, P.vel.z); slow += ((pace < 5 ? 1 : 0) - slow) * (1 - Math.exp(-dt * 1.6));
    let jump = next !== phase; const fresh = phase === null; const was = clock; phase = next; clock = cut ? cue(cut.id, cut.shot, cut.u) : 0; if (cut && Math.abs(clock - was) > 0.6) jump = true;
    const strikes = next === 'hunt' ? sim.strikes : [];
    for (const s of strikes) if (!seenStrikes.has(s)) {               // the nearest free hunter takes the blow
      seenStrikes.add(s); let b = -1, bd = Infinity; f.forEach((q, i) => { if (i < 2 || q.strike || q.hit > 0) return; const d = Math.hypot(q.x - s.p.x, q.y - s.p.y - 4, q.z - s.p.z); if (d < bd) { bd = d; b = i; } }); if (b >= 0) f[b].strike = s;
    }
    for (let i = 0; i < N; i++) {
      const q = f[i]; let g: Goal;
      switch (next) {
        case 'lurk': g = lurk(i); break; case 'parade': g = parade(i); break; case 'escort': g = escort(i, time); break; case 'sport': g = sport(i); break;
        case 'hunt': g = i < 2 ? { ...rim(i, time), hide: false } : hunt(i, sim.time, sim.player.p.x, sim.player.p.y, sim.player.p.z, slow); break;
        case 'halt': g = clock < 3.4 && i > 1 ? { ...rim(i, time), y: TOP + 2.5 + hash(i) * 4, z: RIM + 4 + (3.4 - clock) * 3.2 + hash(i, 4) * 3, x: EDGE - 4 + (i - 2) * 1.9 + (3.4 - clock) * 1.5, air: 1, arm: -0.9, lean: 0 } : rim(i, time); break;
        default: g = rim(i, time);
      }
      if (q.strike) {
        const s = q.strike, u = Math.min(1, s.t / s.dur), side = q.z < s.p.z ? -1 : 1, drop = u * u * u;
        g = { x: s.p.x + dirX * 2.1, y: s.p.y + 4.6 - drop * 4.2, z: s.p.z + side * 1.9, air: 1, face: s.p, quick: 7 + u * 12, arm: u < 0.6 ? 0.9 * u / 0.6 : 0.9 - 2.5 * ((u - 0.6) / 0.4), lean: 0.35 - drop * 0.5 };
        if (s.t >= s.dur || !strikes.includes(s)) { q.strike = null; q.hit = 0.4; }
      } else if (q.hit > 0) { q.hit -= dt; g = { x: q.x, y: q.y, z: q.z, air: 1, yaw: q.yaw, arm: -1.6, lean: -0.15 }; }
      const far = Math.hypot(g.x - q.x, g.y - q.y, g.z - q.z), lost = next === 'hunt' && i > 1 && far > 34, snap = fresh || lost || jump && (next !== 'hunt' || far > 45) && !(next === 'escort' && far < 20), k = snap ? 1 : 1 - Math.exp(-dt * (g.quick ?? 3.2));
      // Changing places, they climb out and round, never through the runner or the lens.
      if (next === 'hunt' && i > 1 && !snap && far > 6 && !q.strike) { const c = Math.max(0, 1 - Math.abs(q.x - heroX - 2) / 9), o = q.z < heroZ ? -1 : 1; g.y = Math.max(g.y, sim.player.p.y + 5.2 * c); g.z = Math.max(RIM + 1, g.z + (heroZ + o * 5 - g.z) * c); g.air = 1; }
      const ox = q.x, oy = q.y, oz = q.z; q.x += (g.x - q.x) * k; q.y += (g.y - q.y) * k; q.z += (g.z - q.z) * k;
      if (snap || dt <= 0) { q.vx = q.vy = q.vz = 0; q.air = g.air; } else { const m = 1 - Math.exp(-dt * 8); q.vx += ((q.x - ox) / dt - q.vx) * m; q.vy += ((q.y - oy) / dt - q.vy) * m; q.vz += ((q.z - oz) / dt - q.vz) * m; }
      const sp = Math.hypot(q.vx, q.vz), want = g.yaw ?? (g.face && (sp < 2.2 || g.air > 0.5) ? heading(g.face.x - q.x, g.face.z - q.z) : sp > 0.4 ? heading(q.vx, q.vz) : q.yaw), old = q.yaw;
      q.yaw = snap ? want : turnTo(q.yaw, want, 1 - Math.exp(-dt * 7)); q.air += (g.air - q.air) * (1 - Math.exp(-dt * 6)); q.arm += ((g.arm ?? 0) - q.arm) * (snap ? 1 : 1 - Math.exp(-dt * 16)); q.lean += ((g.lean ?? 0) - q.lean) * (snap ? 1 : 1 - Math.exp(-dt * 6));
      const bank = dt > 0 ? clamp(Math.atan2(Math.sin(q.yaw - old), Math.cos(q.yaw - old)) / dt * 0.35, -0.9, 0.9) : 0; q.roll += (bank * q.air - q.roll) * (1 - Math.exp(-dt * 5));
      q.ph += dt * (q.air > 0.5 ? 8.5 + clamp(q.vy, -4, 5) * 0.9 : 1.6); q.stride += sp * dt * 2.3;
      const fly = q.air, fast = clamp(sp / 9, 0, 1), beat = Math.sin(q.ph), walk = Math.sin(q.stride) * clamp(sp / 2, 0, 1) * (1 - fly) * 0.55, br = Math.sin(time * 1.4 + i * 2.1);
      pose.x = q.x; pose.y = g.hide && next === 'rim' ? -200 : q.y - beat * 0.18 * fly; pose.z = q.z; pose.yaw = q.yaw; pose.roll = q.roll; pose.pitch = -fly * (0.18 + 0.8 * fast) * (q.strike || q.hit > 0 ? 0.35 : 1) + q.lean;
      pose.spread = clamp(fly * 1.25, 0.03 + Math.max(0, br) * 0.04, 1); pose.beat = fly * (0.12 + beat * 0.72) + (1 - fly) * br * 0.04;
      pose.armR = q.arm; pose.armL = fly * -0.9 * (0.6 + 0.4 * beat) + (1 - fly) * (br * 0.08 - walk); pose.legR = walk + fly * (0.35 + beat * 0.1); pose.legL = -walk + fly * (0.7 - beat * 0.1); pose.nod = fly * 0.55 * fast + br * 0.06 - (1 - fly) * 0.1;
      co.set(i, pose);
    }
    co.commit();
    for (let i = 0; i < 6; i++) { const s = strikes[i]; if (s) { const u = s.t / s.dur, z = s.r * (1.7 - 0.7 * u); M.makeScale(z, 1, z).setPosition(s.p.x, s.p.y + 0.07, s.p.z); } else M.makeScale(0, 0, 0); marks.setMatrixAt(i, M); }
    marks.instanceMatrix.needsUpdate = true;
  };
  root.userData.tick = tick; return root;
}
