import { AmbientLight, Color, DirectionalLight, FogExp2, Group, HemisphereLight, Mesh, MeshStandardNodeMaterial, PlaneGeometry, SphereGeometry, Vector3, type Camera, type Object3D, type Scene } from 'three/webgpu';
import type { Sim } from '../../../sim/sim.ts';
import { WOOD } from '../../../levels/wood.ts';
import { leopard, lion, wolf } from './beast.ts';
import { fbm, limb, Mesher, noise, type P3 } from './geo.ts';
import { bark, flare, hill, sky, U } from './mat.ts';
import type { Land } from './land.ts';
import type { OnScreen } from '../types.ts';

const ease = (u: number) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-dt * k));
/** The light of each region. The first whose test passes wins. */
interface Air { fog: number; d: number; dawn: number; sun: number; fill: number; dusk?: number }
const AIR: [(x: number, y: number, z: number, s: { fled: boolean; met: boolean }) => boolean, Air][] = [
  [(_x, _y, _z, s) => s.met, { fog: 0x1d1613, d: 0.019, dawn: 0.05, sun: 0.35, fill: 2.9, dusk: 1 }],
  [(x, _y, z, s) => s.fled && (x < -20 || z > -30), { fog: 0x2c2326, d: 0.0115, dawn: 0.1, sun: 1.1, fill: 3.2, dusk: 1.5 }],
  [(_x, y, z) => y > 60 && z < -481, { fog: 0xb98a56, d: 0.005, dawn: 1, sun: 4.2, fill: 2.9 }],
  [(_x, _y, z) => z < -406, { fog: 0x5a4a3e, d: 0.0075, dawn: 0.8, sun: 3, fill: 2.9 }],
  [(x, y) => x > 52 && y > 8, { fog: 0x3d3a38, d: 0.011, dawn: 0.5, sun: 2.2, fill: 2.9 }],
  [x => x > 52, { fog: 0x0e1718, d: 0.021, dawn: 0.16, sun: 1.2, fill: 2.9 }],
  [(_x, y, z) => y > 0.5 && z < -148, { fog: 0x6d563f, d: 0.0085, dawn: 0.8, sun: 3.2, fill: 2.9 }],
  [() => true, { fog: 0x141c1e, d: 0.0155, dawn: 0.22, sun: 1.7, fill: 2.6 }],
];
/** Middle of the flight's floor, for the wolf to shadow. */
const LANE: P3[] = [[-9.5, 68.6, -567], [-30, 63, -535], [-33, 59.4, -529], [-41, 57, -490], [-51, 47.5, -445], [-54, 47.5, -426], [-52, 42, -385], [-60, 32, -340], [-62, 29, -310], [-62, 29, -293], [-51, 23, -250], [-46, 15, -205], [-46.5, 13.6, -182], [-57, 10, -140], [-62, 6.4, -100], [-61, 6.4, -80], [-55, 5.6, -40], [-46, 5.2, 0]];
const LEN = LANE.slice(1).reduce((a, p, i) => [...a, a[i] + Math.hypot(p[0] - LANE[i][0], p[2] - LANE[i][2])], [0]);
const along = (s: number) => { let i = 0; while (i < LEN.length - 2 && LEN[i + 1] < s) i++; const u = Math.max(0, Math.min(1, (s - LEN[i]) / (LEN[i + 1] - LEN[i]))), a = LANE[i], b = LANE[i + 1], l = LEN[i + 1] - LEN[i]; return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] as P3, dx: (b[0] - a[0]) / l, dz: (b[2] - a[2]) / l, up: Math.max(a[1], b[1]) + 3.8 }; };
const progress = (x: number, z: number) => { let best = Infinity, s = 0; for (let i = 0; i < LANE.length - 1; i++) { const a = LANE[i], b = LANE[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - a[0] - dx * u, z - a[2] - dz * u); if (d < best) { best = d; s = LEN[i] + (LEN[i + 1] - LEN[i]) * u; } } return s; };

interface Topple { o: Object3D; pivot: Group; near: number; x: number; z: number; t: number; dur: number; from: number; decor: boolean }

/** Everything that moves, and the light. Reads the sim, never writes to it. */
export class Life {
  root = new Group(); private cam = new Vector3(0, 2, 18); private scene: Scene | null = null; private sun: DirectionalLight | null = null; private fill: HemisphereLight | AmbientLight | null = null;
  private leo = leopard(); private leon = lion(); private she = wolf(); private dome: Mesh; private mount: Mesh; private guide: Group; private star = new Group(); private topples: Topple[] = []; private last = new Vector3(0, 0, 14); private col = new Color(); private first = true;
  private leoX = 0; private sheS = -20; private side = 1; private sideV = 1; private guideP = new Vector3(0, 0, 36);
  private land: Land; private shot: OnScreen | null = null;
  constructor(land: Land, rand: () => number) {
    this.land = land;
    this.dome = new Mesh(new SphereGeometry(480, 32, 20), sky); this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.dome.onBeforeRender = (_r, s, c: Camera) => { if ((c as Camera & { isPerspectiveCamera?: boolean }).isPerspectiveCamera) { this.cam.setFromMatrixPosition(c.matrixWorld); this.scene = s as Scene; } };
    this.mount = new Mesh(mountain(), hill); this.mount.frustumCulled = false; this.mount.renderOrder = -9;
    this.leo.root.scale.setScalar(2.3); this.leon.root.scale.setScalar(4); this.she.root.scale.setScalar(6);
    this.leon.root.position.set(86, 27, -438.6); this.leon.root.rotation.y = Math.PI; this.guide = shade(); this.guide.visible = false;
    for (const [w, h, a] of [[7, 7, 0], [1.1, 26, 0], [26, 1.1, 0], [0.8, 13, 0.785], [0.8, 13, -0.785]]) { const o = new Mesh(new PlaneGeometry(w, h).rotateZ(a), flare); this.star.add(o); }
    this.root.add(this.star, this.dome, this.mount, this.leo.root, this.leon.root, this.she.root, this.guide);
    for (const f of WOOD.falls) { const o = land.falling.get(f.id)!, s = WOOD.forms.find(q => q.s.id === f.id)!.s; this.hinge(o, s.yaw, s.h.z, s.h.y, f.near, s.c.x - Math.sin(s.yaw) * s.h.z, s.c.z - Math.cos(s.yaw) * s.h.z, 1.45, false); }
    // Trees that come down across the banks overhead as the player runs beneath.
    const m = new Mesher(), pts: P3[] = []; for (let i = 0; i <= 8; i++) pts.push([noise(i, 0, 3) * 0.5, noise(i, 5, 3) * 0.3, 15 - i * 4]); m.tube(pts, t => 1.1 - t * 0.65, 10, 0x3b3128); for (let i = 0; i < 8; i++) limb(m, pts[4 + i % 5], [rand() - 0.5, rand() - 0.3, -0.5], 6, 0.3, rand, 2, 0x2c251f, 4); for (let i = 0; i < 9; i++) limb(m, [0, 0, 14.6], [rand() - 0.5, rand() - 0.5, 0.7], 3, 0.28, rand, 1, 0x3a2f26, 4);
    const g = m.build(); for (let i = 0; i < 12; i++) { const a = along(22 + i * 40), sd = i % 2 ? 1 : -1, o = new Mesh(g, bark), yaw = Math.atan2(a.dx, a.dz) + sd * 1.5708 + (rand() - 0.5) * 0.5; o.castShadow = true; o.position.set(a.p[0], a.up + 0.9, a.p[2]); o.rotation.y = yaw; this.root.add(o); this.hinge(o, yaw, 14, 0.9, 30, a.p[0], a.p[2], 1.5, true); }
  }
  /** Hang `o` from its far foot so it can stand up and fall into place. */
  private hinge(o: Object3D, yaw: number, half: number, down: number, near: number, x: number, z: number, dur: number, decor: boolean) {
    const p = new Group(), at = o.position.clone(); p.position.set(at.x + Math.sin(yaw) * half, at.y - down, at.z + Math.cos(yaw) * half); p.rotation.order = 'YXZ'; p.rotation.y = yaw; this.root.add(p); o.position.set(0, down, -half); o.rotation.set(0, 0, 0); p.add(o); this.topples.push({ o, pivot: p, near, x, z, t: dur, dur, from: 1.35, decor });
  }
  tick(time: number, dt: number, sim: Sim, scene: OnScreen | null) {
    this.shot = scene; const P = !sim.cutscene ? sim.player.p : null, f = P ?? this.cam, jump = this.first || Math.hypot(f.x - this.last.x, f.z - this.last.z) > 12; this.first = false; this.last.set(f.x, f.y, f.z);
    const seen = (s: string) => !!sim.seenScenes.has(`wood.${s}`), on = (s: string) => sim.cutscene === `wood.${s}`, fled = seen('wolf') || on('virgil'), met = seen('virgil') || on('refusal') || !!sim.cutscene?.startsWith('wood.answer');
    this.dome.position.copy(this.cam); this.mount.position.set(this.cam.x, this.cam.y - 62, this.cam.z - 430); this.mount.visible = !met;
    // One star, seen only from above the wood, and again when Virgil says who sent him (2.55).
    const dusk = on('answer'); this.star.visible = dusk || !fled && f.x > 50 && f.z < -195 && f.z > -345; this.star.position.set(dusk ? 0 : 99.5, dusk ? 46 : 100, dusk ? 140 : -328); this.star.lookAt(this.cam); this.star.scale.setScalar((dusk ? 0.45 : 0.8) * (1 + 0.07 * Math.sin(time * 1.9)));
    this.air(f, { fled, met }, jump ? 99 : dt); this.beasts(time, dt, f, { fled, met, on, seen }, sim); this.fall(f, dt, fled, jump); this.lead(time, dt, f, met, seen('answer'), sim, jump);
  }
  private air(f: { x: number; y: number; z: number }, s: { fled: boolean; met: boolean }, dt: number) {
    const a = AIR.find(q => q[0](f.x, f.y, f.z, s))![1], k = 0.9; U.dawn.value = damp(U.dawn.value, a.dawn, k, dt); U.dusk.value = damp(U.dusk.value, a.dusk ?? 0, k, dt); this.land.cull(this.cam.x, this.cam.z, Math.min(170, 1.62 / a.d));
    if (!this.scene) return; const g = this.scene.fog as FogExp2 | null; if (g) { g.color.lerp(this.col.setHex(a.fog), 1 - Math.exp(-dt * k)); g.density = damp(g.density, a.d, k, dt); }
    if (!this.sun) this.scene.traverse(o => { if (o instanceof DirectionalLight) this.sun ??= o; if (o instanceof HemisphereLight) this.fill ??= o; }); if (this.sun) this.sun.intensity = damp(this.sun.intensity, a.sun, k, dt); if (this.fill) this.fill.intensity = damp(this.fill.intensity, a.fill, k, dt);
  }
  private beasts(t: number, dt: number, f: { x: number; y: number; z: number }, s: { fled: boolean; met: boolean; on(q: string): boolean; seen(q: string): boolean }, sim: Sim) {
    // The leopard: "never moved she from before my face" (1.34).
    const L = this.leo, want = Math.max(-7.5, Math.min(7.5, s.on('leopard') ? Math.sin(t * 0.45) * 4 : f.x)), v = Math.max(-1, Math.min(1, (want - this.leoX) * 1.2)) * 3.4; L.root.visible = f.z > -262 && f.x < 60 && !s.fled; if (Math.abs(want - this.leoX) > 0.15) this.leoX += v * dt;
    const go = Math.abs(v) > 0.7, yaw = go ? (v > 0 ? -Math.PI / 2 - 0.25 : Math.PI / 2 + 0.25) : Math.PI; L.root.rotation.y = damp(L.root.rotation.y < 0 && yaw === Math.PI ? L.root.rotation.y + 2 * Math.PI : L.root.rotation.y, yaw, 5, dt); L.root.position.set(this.leoX, 17.5, -210.6); L.update(go ? 'prowl' : 'crouch', dt, t, Math.abs(v) / 2.3, go ? (v > 0 ? 0.9 : -0.9) : 0);
    // The lion: his breath is the wind in the ravine (1.48), so he roars exactly when it blows.
    const N = this.leon; N.root.visible = f.z < -330 && f.x > 0 && !s.fled; const blow = sim.level.winds.some(w => sim.blowing(w)); if (N.root.visible) { N.root.rotation.y = Math.PI + Math.max(-0.5, Math.min(0.5, (f.x - 86) * 0.02)); N.update(s.on('lion') ? (t % 5 > 2.6 ? 'roar' : 'stand') : blow ? 'roar' : 'stand', dt, t); }
    this.hunt(t, dt, f, s);
  }
  /** The she-wolf comes over the crest by degrees, then runs the banks beside whoever flees. */
  private hunt(t: number, dt: number, f: { x: number; y: number; z: number }, s: { fled: boolean; met: boolean; on(q: string): boolean; seen(q: string): boolean }) {
    const W = this.she, r = W.root; r.visible = true;
    if (s.on('wolf')) { // First the light alone; then she tops the rise behind it.
      const q = (this.shot?.shot ?? 0) + (this.shot?.u ?? 0), z = q < 1 ? -600 : q < 2 ? -596 + ease(q - 1) * 12 : q < 3 ? -584 + (q - 2) : q < 4 ? -583 + (q - 3) * 3.5 : -579.5, moving = q < 2.6 || q > 3 && q < 4; r.visible = q >= 1; r.position.set(4, 76 - Math.max(0, -588 - z) * 0.75, z); r.rotation.y = Math.PI; W.update(moving ? 'prowl' : 'crouch', dt, t, 0.3); return;
    }
    if (!s.fled) { r.visible = false; r.position.set(4, 76, -588); this.sheS = -20; return; }
    if (s.met || s.on('virgil')) { r.position.set(-44, 13, 23.2); r.rotation.y = -1.37; r.visible = !s.seen('refusal'); W.update('stand', dt, t, 0, -0.3); return; }
    const down = f.x < -6, p = down ? progress(f.x, f.z) : -30;
    if (!down) { const to = Math.min(-534, -578 + Math.max(0, f.z + 566) * 0.9); r.position.set(4, 0, damp(r.position.z > -520 || r.position.z < -590 ? -578 : r.position.z, to, 2.5, dt)); const z = r.position.z; r.position.y = z < -576 ? 76 : z < -562 ? 72 : 64 + 8 * Math.max(0, (-531 - z) / 31); r.rotation.y = Math.PI; W.update('run', dt, t, 1.6); this.sheS = -10; return; }
    const lead = p + 30 + Math.sin(t * 0.6) * 9; if (Math.abs(lead - this.sheS) > 45) this.sheS = lead; const was = this.sheS; this.sheS = damp(this.sheS, Math.min(lead, LEN[LEN.length - 1] + 6), 2, dt); this.side = Math.floor(this.sheS / 95) % 2 ? 1 : -1; this.sideV = damp(this.sideV, this.side, 2.6, dt);
    const a = along(this.sheS), off = this.sideV * 9.2, x = a.p[0] + a.dz * off, z = a.p[2] - a.dx * off, y = a.up + (1 - this.sideV ** 2) * 3.4, move = Math.max(0.5, (this.sheS - was) / Math.max(dt, 1e-3)); r.position.x = x; r.position.z = z; r.position.y = Math.abs(r.position.y - y) > 15 ? y : damp(r.position.y, y, 6, dt);
    r.rotation.y = Math.atan2(-a.dx, -a.dz) + (this.side - this.sideV) * -0.45; W.update('run', dt, t, move / 6, Math.sign(this.sideV) * 2.3);
  }
  /** Trees stand until the flight reaches them, then come down in front of the player. */
  private fall(f: { x: number; y: number; z: number }, dt: number, fled: boolean, jump: boolean) {
    for (const q of this.topples) { const d = Math.hypot(f.x - q.x, f.z - q.z); q.o.visible = fled && Math.hypot(this.cam.x - q.x, this.cam.z - q.z) < 120; if (!fled) q.t = 0; else if (jump && d < q.near) q.t = q.dur; else if (d < q.near || q.t > 0) q.t = Math.min(q.dur + 0.5, q.t + dt);
      const u = Math.min(1, q.t / q.dur), e = u ** 2.6, b = q.t > q.dur ? Math.sin((q.t - q.dur) * 26) * Math.exp(-(q.t - q.dur) * 9) * 0.03 : 0; q.pivot.rotation.x = q.from * (1 - e) + Math.max(0, b); }
  }
  /** Virgil goes ahead, and waits. "Then he moved on, and I behind him followed." (1.136) */
  private lead(t: number, dt: number, f: { x: number; y: number; z: number }, met: boolean, sworn: boolean, sim: Sim, jump: boolean) {
    const g = this.guide; g.visible = met && !sim.cutscene; if (!g.visible) return; const max = sworn ? 111.5 : 70, to = Math.min(max, Math.max(this.guideP.z, f.z + 7)), sp = Math.min(6.5, Math.max(0, to - this.guideP.z) * 2); if (jump) this.guideP.z = Math.max(this.guideP.z, Math.min(max, to)); this.guideP.z += sp * dt; const z = this.guideP.z;
    g.position.set(Math.sin(z * 0.08) * 1.2, z < 42.4 ? 0 : z > 100 ? -9 : -9 * (z - 42.4) / 57.6, z); g.rotation.y = damp(g.rotation.y, sp > 0.5 ? Math.PI : 0.25, 4, dt); g.position.y += Math.abs(Math.sin(t * 5)) * 0.03 * Math.min(1, sp);
  }
}
/** A hooded, toga'd back. No face: the hood is empty dark. */
function shade() {
  const g = new Group(), m = new Mesher(), folds = (a: number, y: number) => 1 + 0.09 * Math.sin(a * 9 + y * 2) + 0.05 * Math.sin(a * 17 - y * 3);
  m.surf(40, 26, (u, v) => { const a = -u * 6.2832, y = 1.62 * v, r = (0.36 - 0.1 * v + (v > 0.82 ? -(v - 0.82) * 0.55 : 0)) * folds(a, y) * (1 + 0.25 * (1 - v) ** 3); return [Math.cos(a) * r * 1.1, y, Math.sin(a) * r * 0.82]; }, (u, _v, p) => [0xb9b2a0, 0.55 + 0.45 * folds(-u * 6.2832, p[1])], true);
  m.surf(24, 14, (u, v) => { const a = -u * 6.2832, b = v * 3.1416, s = Math.sin(b), front = Math.max(0, -Math.sin(a)) * s; return [Math.cos(a) * 0.17 * s, 1.72 - Math.cos(b) * 0.2, Math.sin(a) * (0.19 - front * 0.12) * s + 0.02]; }, (u, _v) => [Math.sin(-u * 6.2832) < -0.55 ? 0x070606 : 0xb9b2a0, 0.9], true);
  const o = new Mesh(m.build(), new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, side: 2 })); o.castShadow = true; g.add(o); return g;
}
/** Far shoulders in the light, foot in the dark. Built once, never approached. */
function mountain() {
  const m = new Mesher(), H = 235, ridge = (x: number, z: number) => {
    const r = Math.hypot(x * 0.82, z * 1.2) / 330, s = Math.max(0, 1 - r), a = Math.atan2(z, x), spur = 1 - Math.abs(noise(a * 3.1, r * 2.2, 1)), crag = 1 - Math.abs(fbm(x * 0.021, 4, z * 0.021)) * 2.4;
    return H * (s ** 1.7 * 0.8 + 0.2 * s) + spur * 46 * s * Math.min(1, r * 4) + crag * 30 * s ** 0.7 + fbm(x * 0.07, 2, z * 0.07) * 13 * s;
  };
  m.surf(190, 90, (u, v) => { const x = (u * 2 - 1) * 400, z = (1 - v * 2) * 200 - 60; return [x, ridge(x, z) - 34, z]; }, (_u, _v, p) => {
    const e = 2.4, dx = ridge(p[0] + e, p[2]) - ridge(p[0] - e, p[2]), dz = ridge(p[0], p[2] + e) - ridge(p[0], p[2] - e), l = Math.hypot(dx, 2 * e, dz), lit = Math.max(0, (-dx * 0.86 + 2 * e * 0.42) / l), h = Math.max(0, Math.min(1, (p[1] - 40) / 130));
    return [new Color(0x2e2630).lerp(new Color(0x7a5a4a), h * 0.6).lerp(new Color(0xffc98a), ease(h * 1.3) * lit ** 1.5 * 1.25).lerp(new Color(0x8a6448), Math.max(0, 1 - p[1] / 60) * 0.7).getHex(), 1];
  }); return m.build();
}
