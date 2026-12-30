import { Lawn } from './lawn.ts';
import { ASKS } from '../../fx/asks.ts';
import { Ruin } from './ruin.ts';
import { DANCE, LEAP, SNAG, STEPS, virgil } from '../../../story/wood.ts';
import { AmbientLight, Color, CubeCamera, DirectionalLight, FogExp2, Group, HemisphereLight, Mesh, PlaneGeometry, SphereGeometry, Vector3, type Camera, type Object3D, type Scene, type WebGPURenderer } from 'three/webgpu';
import type { Sim } from '../../../sim/sim.ts';
import WOODS, { TRUST, WOOD } from '../../../levels/wood.ts';
import { MOOD } from '../../post/grade.ts';
import { DEEP, DUSK, LOW, PLACES, RAKE, type PlaceId } from './lattice.ts';
import type { Mood } from '../../../sim/types.ts';
import { beast, type FourFooted, type Gait } from '../../assets/beasts.ts';
import { leopard, lion, wolf } from './beast.ts';
import { fbm, limb, Mesher, noise, type P3 } from './geo.ts';
import { bark, flare, hill, ridge, sky, stone, U } from './mat.ts';
import { makeFigure } from '../../characters.ts';
import { AIRY, airNode, ASIDE, KEY, LIT, loadKit, matterOf, mirror, ROUND, round } from './kit.ts';
import { bounce } from './bounce.ts';
import type { Land } from './land.ts';
import { aimGobo } from '../../stage/gobo.ts';
import { shineFrom } from '../../stage/key.ts';
import { stepCubeFace } from '../../stage/cube.ts';
import type { OnScreen } from '../types.ts';

const ease = (u: number) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-dt * k));
/** Where the lion's weight is built, and half its height. */
const LION_H = 1.5;
/** The light of each region. The first whose test passes wins. */
const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
interface Air { /** Colour of the air about the sun. */ hot?: [number, number, number]; fog: number; d: number; dawn: number; sun: number; fill: number; dusk?: number; /** Mist that lies: how thick, and from what height. */ low?: number; floor?: number; /** Colour of the key light. */ key?: number; /** Cold light into the face of whoever walks towards the sun, low and without shadow: it finds upright things and leaves the ground alone. */ front?: number; /** Light thrown from thing to thing, where it has been worked out (`bounce.ts`). It takes the place of most of the even light. */ thrown?: number; /** Where it comes from, where that is not the level's own. */ from?: readonly [number, number, number] }
/** The level's own `keyDir`. */
const HIGH: [number, number, number] = [-0.34, 0.6, -0.72];
const AIR: [(x: number, y: number, z: number, s: { fled: boolean; met: boolean }) => boolean, Air][] = [
  // Limbo, where she came down: no wind, no hour, and one grey.
  [(_x, y) => y < -200, { fog: 0x26292b, d: 0.03, dawn: 0, sun: 0.35, fill: 1.5, low: 0, floor: -330, key: 0xb9c4cc }],
  // The last of that sun, when Virgil has come: it lies between the trunks in pools, red, and the rest is already night.
  [(_x, _y, _z, s) => s.met, { fog: 0x15121b, d: 0.0065, dawn: 0.05, sun: 3.6, fill: 0.5, thrown: 3, dusk: 1.2, low: 0.012, floor: -9, key: 0xff7f42, from: DUSK, hot: [0.8, 0.22, 0.07] }],
  [(x, _y, z, s) => s.fled && (x < -20 || z > -30), { fog: 0x37303a, d: 0.0065, dawn: 0.12, sun: 3.4, fill: 0.5, thrown: 3, dusk: 1.5, low: 0.02, floor: 4, key: 0xff9a5e, from: DUSK, hot: [0.95, 0.33, 0.12] }],
  [(_x, y, z) => y > 60 && z < -481, { fog: 0x8d9298, d: 0.0032, dawn: 1, sun: 4.4, fill: 2.2, low: 0.01, floor: 60, key: 0xffe2b8 }],
  [(_x, _y, z) => z < -406, { fog: 0x3a424c, d: 0.0024, dawn: 0.85, sun: 4.6, fill: 0.4, thrown: 3, low: 0.02, floor: 14, key: 0xffd9a8, from: RAKE }],
  [(x, y) => x > 52 && y > 8, { fog: 0x33424a, d: 0.0062, dawn: 0.6, sun: 4.4, fill: 0.35, thrown: 3.2, low: 0.035, floor: -8, key: 0xffdf9e, from: DEEP, hot: [0.85, 0.6, 0.3] }],
  [x => x > 52, { fog: 0x1f3334, d: 0.0075, dawn: 0.5, sun: 4.4, fill: 0.35, thrown: 3.4, low: 0.03, floor: -8, key: 0xffdf9e, from: DEEP, hot: [0.62, 0.52, 0.26] }],
  [(_x, y, z) => y > 0.5 && z < -148, { fog: 0x3b4d57, d: 0.0055, dawn: 0.7, sun: 4.6, fill: 0.3, thrown: 3, front: 1.6, low: 0.03, floor: 4, key: 0xffcf9c, from: LOW }],
  /* Where he wakes and first fights the sun stands low behind whoever comes at him, and to one side: it draws steel, hood and shoulders with a warm edge, and the cold air fills the rest. */
  [() => true, { fog: 0x33454e, d: 0.0055, dawn: 0.55, sun: 4.4, fill: 0.25, thrown: 3, front: 2, low: 0.02, key: 0xffc890, from: LOW }],
];
/** Middle of the flight's floor, where the trees come down. */
const LANE: P3[] = WOOD.lane.slice(2, -1).map(p => [p.x, p.y, p.z]);
const LEN = LANE.slice(1).reduce((a, p, i) => [...a, a[i] + Math.hypot(p[0] - LANE[i][0], p[2] - LANE[i][2])], [0]);
const along = (s: number) => { let i = 0; while (i < LEN.length - 2 && LEN[i + 1] < s) i++; const u = Math.max(0, Math.min(1, (s - LEN[i]) / (LEN[i + 1] - LEN[i]))), a = LANE[i], b = LANE[i + 1], l = LEN[i + 1] - LEN[i]; return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] as P3, dx: (b[0] - a[0]) / l, dz: (b[2] - a[2]) / l, up: Math.max(a[1], b[1]) + 3.8 }; };

interface Topple { o: Object3D; pivot: Group; near: number; x: number; z: number; t: number; dur: number; from: number; decor: boolean; /** The solid it is, and since when it has been going down. */ id?: string; gone: number; y: number }

/** Seconds she is to be seen in the first clearing. */ const WATCH = 10.5;
/** Everything that moves, and the light. Reads the sim, never writes to it. */
export class Life {
  private renderer: WebGPURenderer | null = null; private cube = new CubeCamera(0.3, 400, mirror); private cubeFace = 0; private fwd = new Vector3(0, 0, -1); private look = new Vector3(); private from = new Vector3(...HIGH);
  root = new Group(); private cam = new Vector3(0, 2, 18); private scene: Scene | null = null; private sun: DirectionalLight | null = null; private front: DirectionalLight | null = null; /** Which way round the cold light stands. */ private cold = 0; private fill: HemisphereLight | AmbientLight | null = null;
  private leo: FourFooted = beast('leopard') ?? leopard(); private leon: FourFooted = beast('lion') ?? lion(); private she: FourFooted = beast('wolf') ?? wolf(); private grey: FourFooted = beast('wolf', true) ?? wolf(true); private boulders = new Map<string, Mesh>(); private dome: Mesh; private mount: Mesh; private ridges = new Group(); private virgil = makeFigure('virgil'); private guide: Object3D; private star = new Group(); private topples: Topple[] = []; private ruin!: Ruin; private last = new Vector3(0, 0, 14); private col = new Color(); private first = true;
  private lawn: Lawn;
  /** The branch that stops a man walking in his sleep. */ private bar!: Mesh; private stub!: Mesh;
  private leoX = 0; private blow: object | null = null; private spring: { from: Vector3; to: Vector3; t: number; dur: number } | null = null; private gap = 99; private watch = 0; /** Her side of the way, and the spring she is in. */ private side = 1; private shy = 0; private come = 0; private bound: { from: Vector3; to: Vector3; t: number; dur: number; wait: number; high: number } | null = null; private clock = 0; private guideP = new Vector3(0, 0, 36);
  private mood: Mood = { ...WOODS.mood, fog: 0x1b303d, key: 0xf2c79a, keyDir: { x: LOW[0], y: LOW[1], z: LOW[2] }, sun: 4 }; private tone = { fog: new Color(0x1b303d), key: new Color(0xf2c79a) }; private thrown = bounce(); private lit: PlaceId = 'woods'; private land: Land; private shot: OnScreen | null = null;
  constructor(land: Land, rand: () => number) {
    this.land = land;
    this.dome = new Mesh(new SphereGeometry(480, 32, 20), sky); this.dome.frustumCulled = false; this.dome.geometry.addEventListener('dispose', () => { MOOD.mist = 1; if (MOOD.now === this.mood) { MOOD.now = null; MOOD.moved = true; } }); this.dome.renderOrder = -10; this.dome.onBeforeRender = (r, s, c: Camera) => { this.renderer = r as unknown as WebGPURenderer;  if ((c as Camera & { isPerspectiveCamera?: boolean }).isPerspectiveCamera) { this.cam.setFromMatrixPosition(c.matrixWorld); this.fwd.set(0, 0, -1).transformDirection(c.matrixWorld); this.scene = s as Scene; } };
    this.mount = new Mesh(undefined, hill); void loadKit().then(k => { const g = k.shapes.get('mountain'); if (g) this.mount.geometry = g; }); this.mount.renderOrder = -9;
    void loadKit().then(k => { for (let i = 0; i < 6; i++) { const g = k.shapes.get(`ridge${i}`); if (g) { const o = new Mesh(g, ridge); o.renderOrder = -9.5; this.ridges.add(o); } } }); this.root.add(this.ridges);
    this.leo.root.scale.setScalar(2.3); this.leon.root.scale.setScalar(4); this.she.root.scale.setScalar(6);
    this.leon.root.position.set(86, 27, -438.6); this.leon.root.rotation.y = Math.PI; this.guide = this.virgil.root; this.guide.visible = false;
    for (const [w, h, a] of [[7, 7, 0], [1.1, 26, 0], [26, 1.1, 0], [0.8, 13, 0.785], [0.8, 13, -0.785]]) { const o = new Mesh(new PlaneGeometry(w, h).rotateZ(a), flare); this.star.add(o); }
    { const m = new Mesher(); m.surf(20, 14, (u, v) => { const a = u * 6.2832, b = (v - 0.5) * 3.1416, x = Math.cos(b) * Math.cos(a), y = Math.sin(b), z = -Math.cos(b) * Math.sin(a), r = 1.35 + fbm(x * 1.7, y * 1.7, z * 1.7) * 0.5; return [x * r, y * r, z * r]; }, (_u, _v, p) => [0x8d8170, 0.75 + noise(p[0] * 3, p[1] * 3, p[2] * 3) * 0.25], true); const g = m.build(); for (const i of [0, 1]) for (const n of [0, 1]) { const o = new Mesh(g, stone); o.castShadow = o.receiveShadow = true; this.root.add(o); this.boulders.set(`shed-${i}${n}`, o); } }
    this.grey.root.scale.setScalar(2.1); this.grey.root.position.set(111, 26, -401.4); this.grey.root.rotation.y = Math.PI; this.grey.root.traverse(o => { const m = o as Mesh; if (m.isMesh) { m.material = stone; m.castShadow = true; } }); for (let i = 0; i < 40; i++) this.grey.update('sit', 0.1, 0);
    { const post = new Mesher(), m = new Mesher(), B = SNAG.at, on = (p: P3): P3 => [p[0] - B.x, p[1] - B.y, p[2] - B.z]; post.tube([[2.3, -0.2, 13.7], [2.15, 0.9, 13.75], [2.2, 1.9, 13.7], [1.95, 3.1, 13.55]], t => 0.085 - t * 0.05, 7, 0x2c251f); post.tube([[2.17, 1.45, 13.74], [1.7, 1.48, 13.82], [B.x, B.y, B.z]], t => 0.042 - t * 0.012, 6, 0x2c251f);
      m.tube([[B.x, B.y, B.z], [0.7, 1.33, 14.02], [0, 1.3, 14.0], [-0.7, 1.42, 13.9]].map(p => on(p as P3)), t => 0.03 - t * 0.018, 6, 0x2c251f); limb(m, on([0.9, 1.36, 13.98]), [-0.4, 0.8, -0.5], 0.8, 0.02, rand, 1, 0x2c251f, 4); limb(m, on([-0.1, 1.31, 14]), [-0.6, -0.5, -0.4], 0.8, 0.02, rand, 1, 0x2c251f, 4); limb(post, [2.2, 2, 13.7], [0.6, 0.9, 0.1], 0.8, 0.02, rand, 1, 0x2c251f, 4); limb(post, [2, 2.7, 13.6], [-0.8, 0.6, 0.1], 0.8, 0.02, rand, 1, 0x2c251f, 4);
      this.bar = new Mesh(m.build(), bark); this.stub = new Mesh(post.build(), bark); this.bar.castShadow = this.stub.castShadow = true; this.root.add(this.bar, this.stub); }
    this.lawn = new Lawn(rand); this.thrown.light.userData.ready = this.thrown.ready; this.root.add(this.thrown.light, this.lawn.root, this.grey.root, this.star, this.dome, this.mount, this.leo.root, this.leon.root, this.she.root);
    for (const f of WOOD.falls) { const o = land.falling.get(f.id)!, s = WOOD.forms.find(q => q.s.id === f.id)!.s; this.hinge(o, s.yaw, s.h.z, s.h.y, f.near, s.c.x - Math.sin(s.yaw) * s.h.z, s.c.z - Math.cos(s.yaw) * s.h.z, 1.45, false, f.id); }
    // Trees that come down across the banks overhead as the player runs beneath.
    const m = new Mesher(), pts: P3[] = []; for (let i = 0; i <= 8; i++) pts.push([noise(i, 0, 3) * 0.5, noise(i, 5, 3) * 0.3, 15 - i * 4]); m.tube(pts, t => 1.1 - t * 0.65, 10, 0x3b3128); for (let i = 0; i < 8; i++) limb(m, pts[4 + i % 5], [rand() - 0.5, rand() - 0.3, -0.5], 6, 0.3, rand, 2, 0x2c251f, 4); for (let i = 0; i < 9; i++) limb(m, [0, 0, 14.6], [rand() - 0.5, rand() - 0.5, 0.7], 3, 0.28, rand, 1, 0x3a2f26, 4);
    const g = m.build(); { const r = new Mesher(); r.surf(9, 7, (u, v) => { const a = u * 6.2832, b = (v - 0.5) * 3.1416, x = Math.cos(b) * Math.cos(a), y = Math.sin(b), z = -Math.cos(b) * Math.sin(a), k = 0.85 + fbm(x * 1.3 + 7, y * 1.3, z * 1.3) * 0.7; return [x * k, y * k * 0.8, z * k]; }, (_u, _v, p) => [0x6f6556, 0.7 + noise(p[0] * 3, p[1] * 3, p[2] * 3) * 0.3], true); this.ruin = new Ruin(r.build(), stone, g, bark, rand); this.root.add(this.ruin.root); }
    void loadKit().then(({ shapes: k }) => { const a = k.get('boulder0-far'), b = k.get('boulder1-near'); if (!a || !b) return; const great = round(b), m = matterOf('boulder1-near'); this.ruin.dress(round(a), matterOf('boulder0-far'), great, m); for (const o of this.boulders.values()) { o.geometry = great; o.material = m; o.scale.setScalar(1.5); } });
    for (let i = 0; i < 26; i++) { const a = along(16 + i * 18.5); if (a.p[2] > -276 && a.p[2] < -250) continue; const sd = i % 2 ? 1 : -1, o = new Mesh(g, bark), yaw = Math.atan2(a.dx, a.dz) + sd * 1.5708 + (rand() - 0.5) * 0.5; o.castShadow = true; o.position.set(a.p[0], a.up + 0.9, a.p[2]); o.rotation.y = yaw; this.root.add(o); this.hinge(o, yaw, 14, 0.9, 30, a.p[0], a.p[2], 1.5, true); }
  }
  /** Hang `o` from its far foot so it can stand up and fall into place. */
  private hinge(o: Object3D, yaw: number, half: number, down: number, near: number, x: number, z: number, dur: number, decor: boolean, id?: string) {
    const p = new Group(), at = o.position.clone(); p.position.set(at.x + Math.sin(yaw) * half, at.y - down, at.z + Math.cos(yaw) * half); p.rotation.order = 'YXZ'; p.rotation.y = yaw; this.root.add(p); o.position.set(0, down, -half); o.rotation.set(0, 0, 0); p.add(o); this.topples.push({ o, pivot: p, near, x, z, t: dur, dur, from: 1.35, decor, id, gone: 0, y: at.y - down });
  }
  tick(time: number, dt: number, sim: Sim, scene: OnScreen | null) {
    if (scene?.eye && scene.look) { this.cam.copy(scene.eye as Vector3); this.fwd.set(scene.look.x - scene.eye.x, scene.look.y - scene.eye.y, scene.look.z - scene.eye.z).normalize(); } // else the first picture after a cut is dressed for the one before it
    this.lawn.tick(time, dt, scene, this.cam);
    this.reflect(); this.shot = scene; const P = !sim.cutscene ? sim.player.p : null, f = P ?? this.cam, jump = this.first || Math.hypot(f.x - this.last.x, f.z - this.last.z) > 12; this.first = false; this.last.set(f.x, f.y, f.z);
    const seen = (s: string) => !!sim.seenScenes.has(`wood.${s}`), on = (s: string) => sim.cutscene === `wood.${s}`, fled = seen('wolf') || on('virgil') || on('road'), met = seen('virgil') || on('places') || on('refusal') || on('errand') || on('ladies') || !!sim.cutscene?.startsWith('wood.answer');
    if (fled) this.land.been = true; // also for whoever takes the game up again on the way home
    this.dome.position.copy(this.cam); const near = Math.max(0, Math.min(1, -f.z / 570)), big = 0.95 + near * 0.45; this.mount.scale.set(big * 0.9, big * 0.62, big * 0.9); /* Between the clearing and the climb the rock ahead would hide it, just where he first lifts his eyes to it: it stands higher there. */ const step = (a: number, b: number) => { const t = Math.max(0, Math.min(1, (this.cam.z - a) / (b - a))); return t * t * (3 - 2 * t); }, lift = 52 * step(-25, -62) * step(-215, -160); this.mount.position.set(this.cam.x + 14, this.cam.y - 42 * big + lift, this.cam.z - 470); this.mount.visible = !met; this.ridges.position.set(this.cam.x, this.cam.y * 0.94 - 26, this.cam.z); this.ridges.scale.set(1, 0.52, 1); this.ridges.visible = !met;
    // One star, seen only from above the wood, and again when Virgil says who sent him (2.55).
    const dusk = on('answer') || on('answer-sent') || on('refusal') || (on('errand') || on('ladies')) && this.cam.y > -100; this.star.visible = dusk || !fled && f.x > 50 && f.z < -195 && f.z > -345; this.star.position.set(dusk ? 0 : 99.5, dusk ? 46 : 100, dusk ? 140 : -328); this.star.lookAt(this.cam); this.star.scale.setScalar((dusk ? 0.45 : 0.8) * (1 + 0.07 * Math.sin(time * 1.9)));
    this.grey.root.visible = this.cam.x > 88 && this.cam.y > 18 && Math.hypot(this.cam.x - 111, this.cam.z + 401) < 60;
    /* In play nothing hides him; where the lens has gone off to look at him from afar, the picture is made and stands. */ ASIDE.at.value.set(sim.player.p.x, sim.player.p.y + 1.15, sim.player.p.z); ASIDE.k.value = scene?.eye || sim.cutscene ? 0 : 1 - smooth((this.cam.distanceTo(ASIDE.at.value) - 7.5) / 2.5);
    this.close(sim, jump ? 99 : dt); this.glade(sim, dt); this.air(f, { fled, met: met || on('virgil') || on('road'), foes: sim.enemies.filter(e => Math.hypot(e.p.x - f.x, e.p.z - f.z) < 40).length, wall: sim.player.state === 'climb' && sim.player.climb ? Math.atan2(sim.player.climb.nx, sim.player.climb.nz) : null }, jump ? 99 : dt); this.beasts(time, dt, f, { fled, met, on, seen }, sim); this.fall(f, dt, fled, jump, sim); this.ruin.update(jump ? 99 : dt, sim, sim.chases.find(q => q.on), this.she.root.position, this.gap < 40); this.lead(time, dt, f, met, seen('answer') ? 111.5 : seen('errand') ? 102.2 : seen('places') ? 70 : 35.5, sim, jump);
  }
  /** What still water mirrors: one picture of the wood from where Dante wakes, taken one face per frame as soon as the trees stand. */
  private reflect() {
    if (this.cubeFace >= 6 || !this.renderer || !this.scene || this.land.beds.empty) return;
    if (this.cubeFace === 0) this.cube.position.set(0, 1.1, 2);
    this.land.beds.update(0, 2, 0, -1, 130);
    const done = stepCubeFace(this.cube, this.renderer, this.scene, this.cubeFace++);
    /* Skin, steel and wool stand in the same light as the trees. */
    if (done) this.scene.environment = mirror.texture;
  }
  /** Thorns that shut a way draw down into the ground when it opens. */
  private close(sim: Sim, dt: number) { for (const [id, o] of this.land.gates) { const open = sim.hidden.has(id); if (dt > 9) o.scale.y = open ? 0 : 1; else o.scale.y = open ? Math.max(0, o.scale.y - dt / (id.startsWith('wall') ? 0.45 : 2.6)) : 1; o.visible = o.scale.y > 0.01 && Math.hypot(o.position.x - this.cam.x, o.position.z - this.cam.z) < 130; if (o.scale.y < 0.01) o.scale.y = 0.001; } }
  /** Boughs where the sim has them; each crown's dead bough falls once, and its light stays. */
  private glade(sim: Sim, dt: number) {
    const near = (x: number, z: number, d: number) => Math.hypot(x - this.cam.x, z - this.cam.z) < d;
    for (const c of WOOD.crowns) { const o = this.land.gates.get(c[0])!; o.visible = o.scale.y > 0.01 && near(o.position.x, o.position.z, 75); }
    for (const m of sim.movers) { const o = this.land.boughs.get(m.solid); if (o) { o.position.set(m.c.x, m.c.y, m.c.z); o.visible = near(m.c.x, m.c.z, 90); } }
    for (const [id, o] of this.land.boughs) if (id.startsWith('step')) { const gone = sim.hidden.has(id), k = sim.crumbling.get(id) ?? 0; o.visible = !gone && near(o.position.x, o.position.z, 60); o.rotation.z = k ? Math.sin(k * 40) * 0.04 : 0; }
    for (const [id, o] of this.boulders) { const m = sim.movers.find(q => q.mover.id === id)!; o.visible = near(m.c.x, m.c.z, 110) && Math.hypot(m.c.x - this.cam.x, m.c.y - this.cam.y, m.c.z - this.cam.z) > 3.1; /* it goes by the lens, not into it */ o.position.set(m.c.x, m.c.y, m.c.z); o.rotation.x = m.travel / 1.3; }
    for (const c of this.land.crowns) { const open = sim.hidden.has(c.id), a = c.dead.rotation; a.z = open ? Math.min(1.9, a.z + (0.15 + a.z * 2.4) * dt) : 0; c.dead.visible = a.z < 1.85 && near(c.dead.position.x, c.dead.position.z, 110); c.beam.visible = open && near(86, -260, 110); c.leak.visible = !open && near(86, -250, 80) && this.cam.y < 45; }
  }
  private air(f: { x: number; y: number; z: number }, s: { fled: boolean; met: boolean; foes: number; /** Which way the face he climbs looks. */ wall: number | null }, dt: number) {
    const base = AIR.find(q => q[0](f.x, f.y, f.z, s))![1], k = 0.9, fear = Math.max(0, Math.min(1, (17 - this.gap) / 13)), a = fear ? { ...base, d: base.d + fear * 0.02, sun: base.sun * (1 - fear * 0.6), fill: base.fill * (1 - fear * 0.45) } : base; /* the light goes as she gains */ U.dawn.value = damp(U.dawn.value, a.dawn, k, dt); U.dusk.value = damp(U.dusk.value, a.dusk ?? 0, k, dt); /* At dusk and on the climbs it is a breath over the ground; as thick as by day it drowned the chase in milk. */ MOOD.mist = a.dusk ? 0.22 : s.wall !== null ? 0.12 : a.from ? 1 : 0.5; this.land.cull(this.cam.x, this.cam.z, Math.min(170, (f.x > 20 && f.z < -175 && f.z > -440 ? 1.1 : 1.62) / a.d)); this.land.beds.update(this.cam.x, this.cam.z, this.fwd.x, this.fwd.z, 130, (f.x > 52 && f.z > -312 || f.y > 5 && f.z > -92 && f.z < -55 ? 0.62 : 0.84) * (1 - Math.min(4, s.foes) * 0.09)); /* a fight brings its own bodies to draw */
    if (!this.scene) { let top: Object3D = this.root; while (top.parent) top = top.parent; if ((top as Scene).isScene) this.scene = top as Scene; } // before the first picture, so that none is ever drawn in another place's air
    if (!this.scene) return; if (!this.scene.fogNode) this.scene.fogNode = airNode() as never;
    // The picture's own parts (light standing in the air, the shade where things touch, the grade) must know which sun this is.
    { const own = !!a.from; AIRY.sun.value.copy(this.from).normalize(); AIRY.seen.value = damp(AIRY.seen.value, own ? 1 : 0, k, dt); this.grade(a, dt); }
    const e = 1 - Math.exp(-dt * k), c = this.col.setHex(a.fog); AIRY.cold.value.lerp(this.look.set(c.r, c.g, c.b), e); AIRY.warm.value.lerp(this.look.fromArray(a.hot ?? [0.95, 0.56, 0.27]), e); AIRY.thin.value = damp(AIRY.thin.value, a.d, k, dt); AIRY.low.value = damp(AIRY.low.value, a.low ?? 0.02, k, dt); AIRY.floor.value = damp(AIRY.floor.value, a.floor ?? 0, k, dt); AIRY.dawn.value = damp(AIRY.dawn.value, a.from ? Math.max(a.dawn, 0.55) : a.dawn, k, dt);
    const g = this.scene.fog as FogExp2 | null; if (g) { g.color.lerp(this.col.setHex(a.fog), 1 - Math.exp(-dt * k)); g.density = damp(g.density, a.d, k, dt); }
    if (!this.sun) for (const o of this.scene.children) if (o.userData.common) o.visible = false; // the walls and vault of the pit: the wood stands under the open sky
    // Each place has its own. One gives way to the next where both know the ground he is on, so that nothing jumps.
    const P = PLACES, inside = (id: PlaceId) => { const q = P[id]; return f.x > q.lo[0] + 4 && f.x < q.hi[0] - 4 && f.z > q.lo[2] + 4 && f.z < q.hi[2] - 4 && f.y > q.lo[1] && f.y < q.hi[1]; }, here: PlaceId | null = s.met ? inside('home') ? 'home' : null : s.fled ? this.lit === 'home' && inside('home') ? 'home' : inside('chase') ? 'chase' : inside('home') ? 'home' : null : inside('woods') ? 'woods' : f.z > -406 && inside('ravine') ? 'ravine' : inside('climb') ? 'climb' : null;
    if (s.fled) { void this.thrown.ask('chase'); void this.thrown.ask('home'); } else if (f.z < -150) { void this.thrown.ask('ravine'); void this.thrown.ask('climb'); void this.thrown.ask('chase'); }
    // Two that know different suns do not meet: the light sinks for half a second, and rises as the other.
    const other = !!here && here !== this.lit && P[here].sun !== P[this.lit].sun && dt < 9; if (here && (!other || this.thrown.light.intensity < 0.3) && this.thrown.lay(here)) this.lit = here;
    let even = a.fill; { const t = here && here === this.lit ? a.thrown ?? 0 : 0, l = this.thrown.light; l.intensity = damp(l.intensity, t, other ? 5 : k, dt); even = a.thrown && !t && !other ? 2 : a.fill; this.scene.environmentIntensity = damp(this.scene.environmentIntensity, t ? 1 : 2.6, k, dt); ROUND.value = damp(ROUND.value, t ? 0.35 : 2.4, k, dt); }
    if (!this.sun) this.scene.traverse(o => { if (o instanceof DirectionalLight) { if (!this.sun) this.sun = o; else this.front ??= o; } if (o instanceof HemisphereLight) this.fill ??= o; }); if (this.sun) { this.sun.intensity = damp(this.sun.intensity, a.sun * 2.5, k, dt); this.sun.color.lerp(this.col.setHex(a.key ?? 0xcfdde8), e); this.from.lerp(this.look.fromArray(a.from ?? HIGH), e).normalize(); shineFrom(this.sun, this.from, f); aimGobo(this.from, 0.35); if (this.front) { const q = this.front, sunward = Math.atan2(this.from.x, this.from.z);
      /* Where the lens looks at the sun, the cold light falls into their faces. Where it turns away there is no low sun to draw an edge, so the cold light goes round behind them, to the side the sun is not on, and draws it instead. */
      const eye = Math.atan2(this.fwd.x, this.fwd.z), off = wrap(sunward - eye), turned = a.front ? smooth(Math.abs(off) / 1.5) : 0, /* On a wall in shadow it rakes across from the side the lens is not on, so that every ledge has an edge and he stands off the stone. */ wall = s.wall, aim = wall !== null ? wall - Math.sign(wrap(eye + Math.PI - wall) || 1) : a.front ? eye - Math.sign(off || 1) * (Math.PI - 2.5 * turned) : sunward + Math.PI;
      this.cold += wrap(aim - this.cold) * (dt > 9 ? 1 : 1 - Math.exp(-dt * 3)); q.intensity = damp(q.intensity, wall !== null ? 7.5 : (a.front ?? 0.55) * (1 + 0.9 * turned), wall !== null ? 4 : k, dt); q.color.lerp(this.col.setHex(a.front || wall !== null ? 0x9db8d2 : 0x63503c), e); q.position.set(Math.sin(this.cold), wall !== null ? 0.5 : 0.22 + 0.2 * turned, Math.cos(this.cold)); } KEY.value.copy(this.sun.position).sub(this.sun.target.position).normalize(); LIT.value.set(this.sun.color.r, this.sun.color.g, this.sun.color.b).multiplyScalar(this.sun.intensity * 0.3); } if (this.fill) this.fill.intensity = damp(this.fill.intensity, even * 1.55, k, dt);
  }
  /** What the finishing of the picture goes by here. It turns from one place's light to the next as slowly as the air does: changed at once, the whole picture would jump. */
  private grade(a: Air, dt: number) {
    const L = WOODS.mood, own = !!a.from, clear = a.from === LOW && a.thrown === 3 && a.front === 2, m = this.mood, T = this.tone, e = 1 - Math.exp(-dt * 0.9), was = [m.fog, m.key, m.sun, m.keyDir.x, m.keyDir.z];
    T.fog.lerp(this.col.setHex(clear ? 0x1b303d : own ? a.fog : L.fog), e); T.key.lerp(this.col.setHex(clear ? 0xf2c79a : own ? a.key ?? L.key : L.key), e); m.fog = T.fog.getHex(); m.key = T.key.getHex(); m.sun = damp(m.sun ?? 4, clear ? 4 : own ? a.sun : L.sun ?? 3.4, 0.9, dt); m.keyDir = { x: this.from.x, y: this.from.y, z: this.from.z };
    if (MOOD.now !== m || m.fog !== was[0] || m.key !== was[1] || Math.abs(m.sun - was[2]!) > 1e-4 || Math.abs(m.keyDir.x - was[3]!) + Math.abs(m.keyDir.z - was[4]!) > 1e-5) { MOOD.now = m; MOOD.moved = true; }
  }
  private beasts(t: number, dt: number, f: { x: number; y: number; z: number }, s: { fled: boolean; met: boolean; on(q: string): boolean; seen(q: string): boolean }, sim: Sim) {
    this.snag(s.on('waking') ? this.shot : null, s.seen('waking') && !s.on('waking')); if (s.on('virgil') || s.on('road')) this.stub.visible = this.bar.visible = false; // out of the way of the lens
    // The leopard: "never moved she from before my face" (1.34). On the ledges she keeps level with you, springs, and then walks the last log herself.
    const L = this.leo, at0 = L.root.position, walk = sim.movers.find(m => m.id === 'leopard-walk')!, hunting = s.seen('leopard') && !s.on('leopard') && f.x > 9 && f.z < -176 && f.y > 8; L.root.visible = f.z > -262 && f.x < 60 && !s.fled;
    if (hunting) {
      const blow = sim.strikes[sim.strikes.length - 1]; if (blow && blow !== this.blow) { this.blow = blow; this.spring = { from: at0.clone(), to: new Vector3(blow.p.x, blow.p.y, blow.p.z), t: 0, dur: blow.dur }; }
      const q = this.spring, home = new Vector3(Math.max(23, Math.min(49, f.x + 1)), 17.4, -211.8); let yaw = Math.atan2(-(f.x - at0.x), -(f.z - at0.z)), gait: Gait = 'crouch', pace = 0;
      if (q) { q.t += dt; const back = q.t > q.dur + 0.45, u = back ? Math.min(1, (q.t - q.dur - 0.45) / 0.75) : Math.min(1, Math.max(0, q.t / q.dur - 0.35) / 0.65), a = back ? q.to : q.from, b = back ? home : q.to; at0.lerpVectors(a, b, u); at0.y += Math.sin(u * Math.PI) * 4; if (u > 0 && u < 1) { yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); gait = 'spring'; pace = u; } if (back && u >= 1) this.spring = null; }
      else if (walk.on) { const go = Math.hypot(walk.vel.x, walk.vel.z) > 0.6; at0.lerp(new Vector3(walk.c.x, walk.c.y - 0.9, walk.c.z), 1 - Math.exp(-dt * 12)); if (go) { yaw = Math.atan2(-walk.vel.x, -walk.vel.z); gait = 'prowl'; pace = 1.7; } }
      else { const d = home.clone().sub(at0), far = d.length(); at0.addScaledVector(d, Math.min(1, dt * (far > 12 ? 5 : 3))); if (Math.abs(d.x) > 0.8) { yaw = d.x > 0 ? -Math.PI / 2 : Math.PI / 2; gait = 'prowl'; pace = 1.4; } }
      L.root.rotation.y += Math.atan2(Math.sin(yaw - L.root.rotation.y), Math.cos(yaw - L.root.rotation.y)) * (1 - Math.exp(-dt * 8)); L.update(gait, dt, t, pace); this.leoX = 7;
    } else {
      this.spring = null; const want = Math.max(-7.5, Math.min(7.5, s.on('leopard') ? (this.shot?.shot === 3 ? DANCE(this.shot.u) * 1.25 : 1.4) : f.x)), v = Math.max(-1, Math.min(1, (want - this.leoX) * 1.2)) * 3.4; if (Math.abs(want - this.leoX) > 0.15) this.leoX += v * dt;
      const held = s.on('leopard') && this.shot?.shot !== 3; if (held) this.leoX = 1.4; const go = !held && Math.abs(v) > 0.7, yaw = go ? (v > 0 ? -Math.PI / 2 - 0.25 : Math.PI / 2 + 0.25) : held ? Math.PI + 0.95 : Math.PI; L.root.rotation.y = damp(L.root.rotation.y < 0 && yaw === Math.PI ? L.root.rotation.y + 2 * Math.PI : L.root.rotation.y, yaw, 5, dt); at0.set(this.leoX, 17.5, -210.6); L.update(go ? 'prowl' : 'crouch', dt, t, Math.abs(v) / 2.3, go ? (v > 0 ? 0.9 : -0.9) : 0);
    }
    // The lion: his breath is the wind in the ravine (1.48), so he roars exactly when it blows. He is wherever his last charge has him.
    const N = this.leon, at = N.root.position; N.root.visible = f.z < -330 && f.x > 0 && !s.fled; const blow = sim.level.winds.some(w => sim.blowing(w));
    if (N.root.visible) {
      const id = [...WOOD.lions].reverse().find(q => sim.movers.find(m => m.id === q)!.on) ?? WOOD.lions[0], M = sim.movers.find(m => m.id === id)!, built = WOOD.forms.find(q => q.s.id === M.solid)!.s.c, top = built.y - LION_H, y = M.c.y - LION_H;
      const path = M.mover.path, x = M.c.x - built.x, z = M.c.z - built.z, leg = path.reduce((b, p, i) => Math.hypot(p.x - x, p.z - z) < Math.hypot(path[b].x - x, path[b].z - z) ? i : b, 0), next = path[(leg + 1) % path.length], going = Math.hypot(M.vel.x, M.vel.z) > 1, high = y > 25.5;
      const toMe = Math.atan2(-(f.x - M.c.x), -(f.z - M.c.z)), yaw = going ? Math.atan2(-M.vel.x, -M.vel.z) : high || !M.on ? toMe : Math.atan2(-(next.x - x), -(next.z - z)), turn = Math.atan2(Math.sin(yaw - N.root.rotation.y), Math.cos(yaw - N.root.rotation.y));
      const u = Math.max(0, Math.min(1, (top - y) / (top - 20))); at.set(M.c.x, y + Math.sin(u * Math.PI) * 3.4, M.c.z); N.root.rotation.y += turn * (1 - Math.exp(-dt * 7));
      N.update(s.on('lion') ? (t % 5 > 2.6 ? 'roar' : 'stand') : going ? 'run' : high ? (blow ? 'roar' : 'stand') : 'crouch', dt, t, going ? 2.6 : 0);
    }
    this.hunt(t, dt, sim, s, f);
  }
  /** The branch that woke him: it gives a little, breaks in his hand, and lies where it fell. */
  private snag(shot: OnScreen | null, over: boolean) {
    const o = this.bar, B = SNAG.at, near = Math.hypot(this.cam.x - B.x, this.cam.z - B.z) < 60; o.visible = this.stub.visible = near; if (!near) return;
    const n = over ? 9 : shot?.shot ?? 0, u = n > SNAG.shot ? 1 : n < SNAG.shot ? 0 : shot!.u, bend = ease((u - SNAG.push) / (SNAG.snap - SNAG.push)) * (n < SNAG.shot ? 0 : 1), fall = Math.min(1, Math.max(0, (u - SNAG.snap) * 7.5 / 0.52)), down = fall * fall, slide = Math.min(1, Math.max(0, (u - SNAG.snap) * 7.5 / 0.7));
    o.rotation.set(-0.5 * down, SNAG.turn * bend - 0.35 * slide, 0.12 * down); o.position.set(B.x - 0.1 * slide, B.y - 1.36 * down, B.z - 0.35 * slide);
  }
  /** The she-wolf comes over the crest by degrees, then runs down whoever flees: she is drawn exactly where the chase has her. */
  private hunt(t: number, dt: number, sim: Sim, s: { fled: boolean; met: boolean; on(q: string): boolean; seen(q: string): boolean }, f: { x: number; z: number }) {
    const W = this.she, r = W.root; r.visible = true; this.gap = 99; r.scale.setScalar(6);
    if (s.on('wolf')) { // First the light alone; then she tops the rise behind it.
      const q = (this.shot?.shot ?? 0) + (this.shot?.u ?? 0), z = q < 1 ? -600 : q < 2 ? -596 + ease(q - 1) * 12 : q < 3 ? -584 + (q - 2) : q < 4 ? -573 : q < 5 ? -573 + 1.1 * ease((q - 4.14) / 0.4) : q < 6 ? -571.9 : -571.9 + 5.2 * (ease((q - 6.1) / 0.4) * 0.5 + ease((q - 6.55) / 0.4) * 0.5); r.visible = q >= 1; r.rotation.set(0, Math.PI, 0);
      // The fourth shot is hers. She gathers, runs the length of the shelf, leaves it over his head and lands a yard from him (the beats in src/story/wood.ts keep this time).
      if (q >= 3 && q < 4) { const u = q - 3, [go, off, land] = LEAP, run = Math.max(0, Math.min(1, (u - go) / (off - go))), air = Math.max(0, Math.min(1, (u - off) / (land - off))), lift = 0.9 * 4 * air * (1 - air); r.position.set(4, 76 - 4 * air ** 2 + lift, -586 + 9.6 * run ** 1.6 + 3.4 * air); W.update(u < go ? 'crouch' : u < off ? 'run' : u < land ? 'spring' : u < land + 0.08 ? 'crouch' : 'roar', dt, t, u < off ? 1.9 : 0); return; }
      r.position.set(4, q >= 4 ? 72 : 76 - Math.max(0, -588 - z) * 0.75, z); W.update(q < 2.6 || q > 6.05 || q > 4.14 && q < 4.56 ? 'prowl' : 'crouch', dt, t, 0.3); return;
    }
    if (s.on('ahead')) { const q = (this.shot?.shot ?? 0) + (this.shot?.u ?? 0), z = -239 - q * 6.5, w = (-236 - z) / 18; r.scale.setScalar(4.6); r.position.set(-49.3 - 4.2 * w, Math.min(25.5, 21.8 + 3.6 * w), z); r.rotation.y = 0.23; W.update('prowl', dt, t, 0.5); return; }
    if (s.on('virgil') || s.on('road')) { // She stops where the light of him begins, comes one step when he smiles, and will not meet Virgil's eye.
      const n = (this.shot?.shot ?? 0) + (s.on('road') ? virgil.length : 0), u = this.shot?.u ?? 0, k = n < 1 ? u : 1, step = n < STEPS ? 0 : n > STEPS ? 1 : ease((u - 0.3) / 0.4), x = n < 1 ? -30 + 12 * k : -18 + 4 * step, z = 16.5 - 0.5 * step; r.visible = n < virgil.length + 4; r.scale.setScalar(3.6); r.position.set(x, 0, z); r.rotation.y = Math.atan2(-(-2 - x), -(14 - z)); W.update(n < 1 ? 'run' : n === STEPS ? 'prowl' : n > virgil.length + 1 ? 'crouch' : 'stand', dt, t, n < 1 ? 1.6 : n === STEPS ? 0.4 : 0, n > virgil.length ? -0.4 : -0.15); return; }
    if (s.met) { r.position.set(-44, 13, 23.2); r.rotation.y = -1.37; r.visible = !s.seen('refusal'); W.update('stand', dt, t, 0, -0.3); return; }
    // Cut off, she stands across the gap; then she is ahead, coming on by degrees (1.59).
    const c = sim.chases.find(q => q.on);
    if (this.brink(t, dt, sim) || this.rim(t, dt, sim)) return;
    // She stands on the lip and looks on while the dead of the wood do her work; and when the last is down she comes herself.
    if (!c && sim.fired.has('home')) { this.come = sim.fired.has('alone') ? this.come + dt : 0; const w = Math.min(1, this.come / 5), x = -36 + 9 * w, y = 5 * (1 - ease((w - 0.35) / 0.3)); r.scale.setScalar(4); r.position.set(x, y, 12.5 + w); r.rotation.y = Math.atan2(-(f.x - x), -(f.z - 12.5 - w)); W.update(w > 0 && w < 1 ? w > 0.35 && w < 0.65 ? 'crouch' : 'prowl' : 'stand', dt, t, w > 0 ? 0.5 : 0, -0.2); return; }
    if (!c && sim.fired.has('wolf')) { r.scale.setScalar(4.6); r.position.set(-62, 29.1, -318); r.rotation.y = Math.atan2(-(f.x + 62), -(f.z + 318)); W.update('crouch', dt, t, 0); return; }
    // In the first clearing: the men who came at him are what she has left of them (1.51, 1.96). As the last one falls she stands on the great log against the light, looks at him, and goes.
    if (!c && !s.fled && !s.seen('wolf')) {
      const foes = sim.enemies.filter(e => Math.hypot(e.p.x, e.p.z) < 16 && Math.abs(e.p.y) < 3), over = foes.length > 2 && foes.every(e => e.state === 'dead'); this.watch = over ? this.watch + dt : 0; const u = this.watch - 0.6;
      if (u > 0 && u < WATCH && !sim.cutscene) { const come = ease(Math.min(1, u / 3.4)), go = ease(Math.max(0, (u - 7.5) / 3)), x = 12.5 - 6.5 * come + 7 * go; r.scale.setScalar(4.2); r.visible = true; r.position.set(x, 1.9 + (x > 10.4 ? (10.4 - x) * 0.9 : 0), -13 + (2 - x) * 0.12); r.rotation.y = u < 3.2 ? 1.45 : u < 7.5 ? Math.atan2(-(f.x - x), -(f.z + 13)) : -1.7; W.update(u < 3.2 || u > 7.5 ? 'prowl' : 'stand', dt, t, u < 3.2 || u > 7.5 ? 0.5 : 0, -0.2); return; }
    }
    if (!c) { r.visible = false; this.bound = null; return; }
    this.gap = c.u - c.s; r.scale.setScalar(5.6); if (c.id === 'wolf' || c.id === 'wolf-again') { this.harry(t, dt, sim, c);
      // Over him or past him, but never through the lens.
      const hx = -Math.sin(r.rotation.y), hz = -Math.cos(r.rotation.y), on = Math.max(0, Math.min(3.4, (this.cam.x - r.position.x) * hx + (this.cam.z - r.position.z) * hz)); /* the part of her that is nearest, hips to jaws */ const dx = r.position.x + hx * on - this.cam.x, dz = r.position.z + hz * on - this.cam.z, dy = r.position.y + 1.6 + on * 0.35 - this.cam.y, d = Math.hypot(dx, dy, dz), want = 4.6 - d; this.shy = damp(this.shy, want > 0 ? want : 0, want > 0 ? 30 : 5, dt); if (this.bound) r.position.y += this.shy; else { const l = Math.hypot(dx, dz) || 1; r.position.x += dx / l * this.shy; r.position.z += dz / l * this.shy; } return; } const jump = Math.hypot(r.position.x - c.p.x, r.position.z - c.p.z) > 14, turn = Math.atan2(Math.sin(c.yaw - r.rotation.y), Math.cos(c.yaw - r.rotation.y));
    if (jump) { r.position.set(c.p.x, c.p.y, c.p.z); r.rotation.y = c.yaw; } else { r.position.x = damp(r.position.x, c.p.x, 14, dt); r.position.z = damp(r.position.z, c.p.z, 14, dt); r.position.y = damp(r.position.y, c.p.y, 7, dt); r.rotation.y += turn * (1 - Math.exp(-dt * 6)); }
    const slow = c.id === 'wolf-ahead' || c.id === 'wolf-up'; W.update(slow ? 'prowl' : 'run', dt, t, slow ? 0.6 : 1.9);
  }
  /** The flight. While he keeps his distance she is not behind him but beside and a little before, on the open side, and springs across his way; where the ground breaks off she is over it in one bound and stands waiting.
   *  Let him slow, and she turns, and is where the chase has her: at his back. */
  /** A rotten log under his feet: it groans and shakes for as long as it will still bear him, then goes down whole, with the splinters after it. */
  private rot(q: Topple, sim: Sim, dt: number) {
    const left = sim.armed.get(`crack-${q.id}`), out = sim.hidden.has(q.id!), p = q.pivot, at = { x: q.x, y: q.y + 1, z: q.z };
    if (!out) { q.gone = 0; const k = left === undefined ? 0 : Math.max(0, 1 - left / 2.3), j = k * 0.05; p.position.y = q.y - k * k * 0.12 + Math.sin(q.t * 90 + left! * 55 || 0) * j * 0.5; p.rotation.z = Math.sin((left ?? 0) * 47) * j; if (k > 0 && Math.random() < dt * 9 * k) { ASKS.bursts.push({ p: at, what: 'dust', size: 0.8, n: 4, wide: 1.6 }); ASKS.noises.push({ name: 'timber', p: at, db: -4 + k * 6, rate: 1.5 + Math.random() * 0.6 }); } return; }
    if (!q.gone) { ASKS.bursts.push({ p: at, what: 'dust', size: 2.6, n: 14, wide: 3 }); ASKS.jolts.push({ k: 0.9, p: at }); ASKS.noises.push({ name: 'collapse', p: at, db: 5 }, { name: 'timber', p: at, db: 7, rate: 0.9 }); }
    q.gone += dt; p.position.y = q.y - 8 * q.gone * q.gone; p.rotation.z = q.gone * 0.35; p.rotation.x += q.gone * 0.5; if (q.gone > 3) q.o.visible = false;
  }
  /** Her part in what comes at him: she drops back, gathers, and goes over his head, or is at his heels as the tree comes down. */
  private perilous(t: number, dt: number, sim: Sim): boolean {
    const n = sim.perils.now, r = this.she.root; r.rotation.order = 'YXZ'; r.rotation.x = 0; if (!n || n.peril.kind === 'brink') { this.after = null; return false; } const at = r.position, P = sim.player.p, fx = -Math.sin(n.yaw), fz = -Math.cos(n.yaw), rx = -fz * n.peril.side, rz = fx * n.peril.side, secs = n.peril.secs, go = secs - 0.44, floor = (x: number, y: number, z: number) => sim.world.ground(x, z, y + 3, 0.3)?.y ?? y;
    if (this.after !== n) { this.after = n; this.off.copy(at).sub(P as Vector3); this.bound = null; ASKS.noises.push({ name: 'g_snarl', p: { x: at.x, y: at.y + 3, z: at.z }, db: 5 }); } r.rotation.y = n.yaw;
    if (n.peril.kind === 'trunk' || n.t < go) { const k = ease(Math.min(1, n.t / Math.min(go, 0.6))), b = n.peril.kind === 'trunk' ? 5.8 : 11.5, x = P.x + this.off.x * (1 - k) + (-fx * b + rx * 1.6) * k, z = P.z + this.off.z * (1 - k) + (-fz * b + rz * 1.6) * k; at.set(x, damp(at.y, floor(x, P.y, z), 14, dt), z); this.she.update(n.t < go - 0.1 || n.peril.kind === 'trunk' ? 'run' : 'crouch', dt, t, 1.9, n.peril.kind === 'trunk' ? 0.2 : -0.1); this.leapt.copy(at); return n.t < secs + 0.35 || n.peril.kind !== 'trunk'; }
    // Over him: she leaves the ground behind his back and meets it well in front.
    const u = Math.min(1, (n.t - go) / 0.86), ex = n.p.x + fx * 8.5 - rx * 1.2, ez = n.p.z + fz * 8.5 - rz * 1.2, ey = floor(ex, n.p.y, ez), A = this.leapt; at.set(A.x + (ex - A.x) * u, A.y + (ey - A.y) * u + Math.sin(u * Math.PI) * 0.8, A.z + (ez - A.z) * u); r.rotation.y = Math.atan2(-(ex - A.x), -(ez - A.z)); r.rotation.x = -0.72 * Math.sin(Math.min(1, u * 1.25) * Math.PI) ** 0.7; /* She comes at him head first, not standing up in the air. */ this.she.update('spring', dt, t, u);
    if (u >= 1 && !this.landed) { this.landed = true; const p = { x: ex, y: ey, z: ez }; ASKS.bursts.push({ p, what: 'dust', size: 3.4, n: 12, wide: 2.6 }); ASKS.jolts.push({ k: 0.9, p }); ASKS.noises.push({ name: 'g_slam', p, db: 5 }, { name: 'g_roar', p, db: 5, rate: 1.1 }); } if (u < 1) this.landed = false; return true;
  }
  /** The end of the flight: she throws herself after him to the very lip, it breaks under her paws, and she stands over him and roars. There she stays (see `home`). */
  private brow: { from: Vector3; to: Vector3; yaw: number; t: number; go: number; hit: boolean } | null = null;
  private brink(t: number, dt: number, sim: Sim): boolean {
    const n = sim.perils.now, r = this.she.root, at = r.position, P = sim.player.p; r.rotation.order = 'YXZ'; if (P.x < -60 || P.z < -30 || sim.cutscene) { this.brow = null; return false; }
    if (n?.peril.kind === 'brink' && !this.brow) { const fx = -Math.sin(n.yaw), fz = -Math.cos(n.yaw), L = sim.perils.lip(n), sx = -fz * n.peril.side * -1.8, sz = fx * n.peril.side * -1.8; this.brow = { from: new Vector3(L.x - fx * 25 + sx, L.y, L.z - fz * 25 + sz), to: new Vector3(L.x - fx * 3.6 + sx, L.y, L.z - fz * 3.6 + sz), yaw: n.yaw, t: 0, go: n.peril.secs + 0.2, hit: false }; }
    const B = this.brow; if (!B) return false; if (dt < 1) B.t += dt; if (B.t > B.go + 4.2) { this.brow = null; return false; } r.visible = true; r.scale.setScalar(5.6 - 1.6 * ease((B.t - B.go - 2.6) / 1.4)); r.rotation.set(0, B.yaw, 0); if (this.front) { this.front.intensity = Math.max(this.front.intensity, 2.6 * (1 - ease((B.t - B.go - 2.4) / 1.5))); this.front.position.set(-Math.sin(B.yaw) - Math.cos(B.yaw) * 0.7, 0.6, -Math.cos(B.yaw) + Math.sin(B.yaw) * 0.7); } // the last light of the clearing on both of them
    if (B.t < B.go) { const u = B.t / B.go; at.lerpVectors(B.from, B.to, u * 0.42); this.she.update('run', dt, t, 1.9, 0); return true; }
    const u = Math.min(1, (B.t - B.go) / 0.42); at.lerpVectors(B.from, B.to, 0.42 + 0.58 * u); at.y += Math.sin(u * Math.PI) * 0.9; if (u < 1) { r.rotation.x = -0.6 * Math.sin(u * Math.PI) ** 0.7; this.she.update('spring', dt, t, u); return true; }
    if (!B.hit) { B.hit = true; const p = { x: B.to.x, y: B.to.y, z: B.to.z }; ASKS.bursts.push({ p, what: 'dust', size: 3.8, n: 16, wide: 3.4 }); ASKS.jolts.push({ k: 1, p }); ASKS.noises.push({ name: 'collapse', p, db: 6 }, { name: 'g_roar', p, db: 9, rate: 0.9 }); this.ruin.brow(p, B.yaw); }
    const w = B.t - B.go - 0.42; this.she.update(w < 0.3 ? 'crouch' : w < 2.8 ? 'roar' : 'stand', dt, t, 0, 0); return true;
  }
  /** Before he knows of her: a black shape on the shelf above that puts its weight to a tree or a stone, looks after it, and is gone. */
  private above: { at: Vector3; yaw: number; t: number; go: number; of: object } | null = null;
  private rim(t: number, dt: number, sim: Sim): boolean {
    const n = sim.perils.now, r = this.she.root; if (n && !n.peril.chase && this.above?.of !== n) { const p = sim.perils.rim(n), yaw = n.yaw + Math.PI / 2 * n.peril.side; if (p) { this.above = { at: new Vector3(p.x + Math.sin(yaw) * 0.8 + Math.sin(n.yaw) * 5, p.y, p.z + Math.cos(yaw) * 0.8 + Math.cos(n.yaw) * 5), yaw, t: 0, go: n.peril.secs, of: n }; ASKS.noises.push({ name: 'g_snarl', p: { ...p }, db: 3, rate: 0.7 }); } }
    const A = this.above; if (!A) return false; if (dt < 1) A.t += dt; const back = Math.max(0, A.t - A.go - 0.7); if (back > 2.6 || sim.cutscene) { this.above = null; return false; }
    r.visible = true; r.scale.setScalar(5.4); r.rotation.order = 'YXZ'; r.rotation.set(0, A.yaw + 2.4 * ease(back / 0.9), 0); r.position.set(A.at.x + Math.sin(A.yaw) * back * 2.6, A.at.y, A.at.z + Math.cos(A.yaw) * back * 2.6); this.she.update(back > 0 ? 'prowl' : 'crouch', dt, t, back > 0 ? 0.8 : 0, -0.3); return true;
  }
  private after: object | null = null; private off = new Vector3(); private leapt = new Vector3(); private landed = false;
  private harry(t: number, dt: number, sim: Sim, c: Sim['chases'][number]) {
    const W = this.she, r = W.root, at = r.position, P = sim.player.p, near = ease((this.gap - 9) / 7), Y = (x: number, y: number, z: number) => { const g = sim.world.ground(x, z, y + 2.5, 0.3); return g && g.y > y - 2.2 ? g.y : null; };
    // Where she would be: the first firm ground on her side, from a few metres before him on.
    let to = new Vector3(c.p.x, Y(c.p.x, c.p.y, c.p.z) ?? c.p.y, c.p.z); if (near > 0) for (let s = c.u - this.gap * (1 - near) + 9 * near, end = Math.min(c.path.length, s + 36); s < end; s += 1.5) { const q = c.path.at(s), yaw = c.path.yaw(s), x = q.x + Math.cos(yaw) * 4.7 * near * this.side, z = q.z - Math.sin(yaw) * 4.7 * near * this.side, y = Y(x, q.y, z); if (y !== null) { to = new Vector3(x, y, z); break; } if (near < 0.5) break; }
    if (this.perilous(t, dt, sim)) return;
    const far = Math.hypot(to.x - at.x, to.z - at.z), turn = (yaw: number, k: number) => { r.rotation.y += Math.atan2(Math.sin(yaw - r.rotation.y), Math.cos(yaw - r.rotation.y)) * (1 - Math.exp(-dt * k)); };
    if (far > 45) { at.copy(to); this.bound = null; r.rotation.y = c.yaw; }
    const blow = sim.strikes.find(k => k.id === 'fall'); if (!blow) this.blow = null; else if (blow !== this.blow) { this.blow = blow; this.bound = { from: at.clone(), to: new Vector3(blow.p.x, blow.p.y, blow.p.z), t: 0, dur: blow.dur, wait: 0.45, high: 1.7 }; this.side = -this.side; }
    else if (!this.bound && far > 8) this.bound = { from: at.clone(), to, t: 0, dur: 0.25 + far / 21, wait: 0.1, high: 1.2 + far * 0.13 };
    const b = this.bound; if (b) {
      b.t += dt; const u = Math.max(0, Math.min(1, (b.t / b.dur - b.wait) / (1 - b.wait))), dx = b.to.x - b.from.x, dz = b.to.z - b.from.z, run = Math.min(1, b.t / b.dur / b.wait);
      // She gathers without stopping: a few paces on beside him, and off the ground.
      if (u <= 0) { const v = 6 * dt; at.x += -Math.sin(c.yaw) * v; at.z += -Math.cos(c.yaw) * v; at.y = damp(at.y, Y(at.x, at.y, at.z) ?? at.y, 12, dt); b.from.copy(at); turn(Math.atan2(-dx, -dz), 4 + run * 8); W.update('run', dt, t, 1.5); return; }
      at.lerpVectors(b.from, b.to, u); at.y += Math.sin(u * Math.PI) * b.high; turn(Math.atan2(-dx, -dz), 14); W.update('spring', dt, t, u); if (b.t >= b.dur) this.bound = null; return;
    }
    const step = Math.min(far, dt * Math.min(15, 3 + far * 5)), going = dt > 0 ? step / dt : 0; if (far > 0.01) { at.x += (to.x - at.x) / far * step; at.z += (to.z - at.z) / far * step; } at.y = damp(at.y, Y(at.x, at.y, at.z) ?? to.y, 14, dt);
    turn(going > 1.5 && near > 0.5 ? Math.atan2(-(to.x - at.x), -(to.z - at.z)) : Math.atan2(-(P.x - at.x), -(P.z - at.z)), 9); W.update(going > 3 ? 'run' : going > 0.4 ? 'prowl' : 'crouch', dt, t, going > 3 ? Math.min(1.9, going / 4.2) : going / 4.2);
  }
  /** Trees stand until the flight reaches them, then come down in front of the player. */
  private fall(f: { x: number; y: number; z: number }, dt: number, fled: boolean, jump: boolean, sim: Sim) {
    for (const q of this.topples) { const d = Math.hypot(f.x - q.x, f.z - q.z); q.o.visible = fled && Math.hypot(this.cam.x - q.x, this.cam.z - q.z) < 120; if (!fled) q.t = 0; else if (jump && d < q.near) q.t = q.dur; else if (d < q.near || q.t > 0) { const was = q.t; q.t = Math.min(q.dur + 0.5, q.t + dt); if (was < q.dur && q.t >= q.dur) { const at = { x: q.x, y: q.pivot.position.y, z: q.z }; ASKS.bursts.push({ p: at, what: 'dust', size: 3, n: 9, wide: 2.4 }); ASKS.jolts.push({ k: 0.75, p: at }); ASKS.noises.push({ name: 'timber', p: at, db: 4, rate: 1.1 }, { name: 'g_slam', p: at, db: 2 }); } }
      const u = Math.min(1, q.t / q.dur), e = u ** 2.6, b = q.t > q.dur ? Math.sin((q.t - q.dur) * 26) * Math.exp(-(q.t - q.dur) * 9) * 0.03 : 0; q.pivot.rotation.x = q.from * (1 - e) + Math.max(0, b); if (q.id) this.rot(q, sim, dt); }
  }
  /** Virgil goes ahead, and waits. "Then he moved on, and I behind him followed." (1.136) */
  private lead(t: number, dt: number, f: { x: number; y: number; z: number }, met: boolean, max: number, sim: Sim, jump: boolean) {
    const g = this.guide; g.visible = met && !sim.cutscene; if (!g.visible) return; if (this.scene && g.parent !== this.scene) this.scene.add(g); const to = Math.min(max, Math.max(this.guideP.z, f.z + 7)), sp = Math.min(6.5, Math.max(0, to - this.guideP.z) * 2); if (jump) this.guideP.z = Math.max(this.guideP.z, Math.min(max, to)); this.guideP.z += sp * dt; const z = this.guideP.z;
    const [gx, gy] = tread(z); g.position.set(gx, gy, z); g.rotation.y = damp(g.rotation.y, sp > 0.5 ? Math.PI : 0.25, 4, dt); this.virgil.pose('stand', this.clock += Math.min(dt, 0.1));
  }
}
/** Where Virgil walks: down the slope, then from one sound bough to the next. */
const WALK: [number, number, number][] = [[42.4, 0, 0], [78, 0, -5.4], ...TRUST.map(([z, y, c]) => [z, c * 3.9, y] as [number, number, number]), [98.5, 0, -8.8], [101, 0, -9]];
function tread(z: number): [number, number] { if (z <= 42.4) return [Math.sin(z * 0.08) * 1.2, 0]; let i = 0; while (i < WALK.length - 2 && WALK[i + 1]![0] < z) i++; const a = WALK[i]!, b = WALK[i + 1]!, u = Math.min(1, (z - a[0]) / (b[0] - a[0])); return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u + (z > 78 && z < 98 ? Math.sin(u * Math.PI) * 0.3 : 0)]; }
