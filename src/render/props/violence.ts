import { Color, DirectionalLight, DoubleSide, Euler, FogExp2, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Object3D, PlaneGeometry, PointLight, Quaternion, SphereGeometry, Vector3, type Camera, type PerspectiveCamera, type Scene, TubeGeometry, CatmullRomCurve3 } from 'three/webgpu';
import type { OnScreen as Now, PropSet, Tick } from './types.ts';
import { Geryon } from '../../sim/guardians/geryon.ts';
import { geryonRig } from '../guardians/geryon.ts';
import type { Sim } from '../../sim/sim.ts';
import { HEADS } from '../../levels/violence.ts';
import { FALL, FIELD, LEES, P, RING, WALLS, Y } from '../../levels/violence/places.ts';
import { SCENES as FILM } from '../../story/violence/film.ts';
import { capaneus, centaurs, Crowd, harpyGeo, headGeo, kings, usurerGeo, woundGeo } from './violence/beasts.ts';
import { bark, blood, bubble, fall, flame, flat, hide, MATTER, snowMat, vapour } from './violence/mats.ts';
import { curtain, land, rubble } from './violence/land.ts';
import { thorn, wood } from './violence/trees.ts';

/** Set dressing for this level. Keys are Prop.kind values, prefixed with the level id. */
const V = (x: number, y: number, z: number) => new Vector3(x, y, z), clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Where the picture is taken from, one frame late: fog, light and crowds follow it. */
let cam: PerspectiveCamera | null = null;
const eye = V(0, 0, 0);
const scene = (o: Object3D) => { let p: Object3D | null = o; while (p.parent) p = p.parent; return p as Scene; };

/** Three lands, five airs. Fog, sky and light pass from one to the next along the way down. */
const AIRS: { z: number; fog: number; den: number; sky: number; sun: number; sunK: number; amb: number; low: number; ambK: number }[] = [
  { z: -60, fog: 0x1d1214, den: 0.0065, sky: 0x120b0d, sun: 0xffbe98, sunK: 3.7, amb: 0x64586a, low: 0x3a160f, ambK: 1.7 },
  { z: -160, fog: 0x2a0f0d, den: 0.0085, sky: 0x180808, sun: 0xff9a70, sunK: 2.8, amb: 0x54444c, low: 0x5a140a, ambK: 1.5 },
  { z: -285, fog: 0x250b0a, den: 0.012, sky: 0x150606, sun: 0xff9070, sunK: 2.2, amb: 0x4a3c44, low: 0x5a140a, ambK: 1.4 },
  { z: -303, fog: 0x15181a, den: 0.03, sky: 0x0d1011, sun: 0xb4c6cc, sunK: 3.2, amb: 0x5c6c74, low: 0x24231e, ambK: 2.1 },
  { z: -385, fog: 0x1a1816, den: 0.026, sky: 0x100f0e, sun: 0xccbcac, sunK: 3.1, amb: 0x62666a, low: 0x2e1e14, ambK: 2 },
  { z: -398, fog: 0x3c170a, den: 0.0085, sky: 0x210c06, sun: 0xffb070, sunK: 3.1, amb: 0x5c4440, low: 0x8a3410, ambK: 1.6 },
  { z: -548, fog: 0x32130a, den: 0.0085, sky: 0x1a0a06, sun: 0xffa868, sunK: 2.8, amb: 0x54444a, low: 0x702a10, ambK: 1.5 },
  { z: -582, fog: 0x1c1a24, den: 0.0075, sky: 0x100f16, sun: 0xc4cbe4, sunK: 2.6, amb: 0x565c74, low: 0x5a2414, ambK: 1.9 },
];
const air = () => {
  const o = new Group(), probe = new Mesh(new SphereGeometry(0.001, 3, 2), flat(0, 'probe')); probe.frustumCulled = false; probe.onBeforeRender = (_r, _s, c: Camera) => { if ((c as PerspectiveCamera).isPerspectiveCamera) { cam = c as PerspectiveCamera; eye.setFromMatrixPosition(c.matrixWorld); } }; o.add(probe);
  let sun: DirectionalLight | null = null, sky: HemisphereLight | null = null, z = NaN; const a = new Color(), mixTo = (t: Color, p: number, q: number, u: number) => t.setHex(p).lerp(a.setHex(q), u);
  o.userData.tick = ((_t, dt) => {
    const s = scene(o); if (!sun) for (const c of s.children) { if ((c as DirectionalLight).isDirectionalLight) sun ??= c as DirectionalLight; if ((c as HemisphereLight).isHemisphereLight) sky ??= c as HemisphereLight; }
    if (!cam) return; z = Math.abs(z - eye.z) < 14 ? z + (eye.z - z) * (1 - Math.exp(-dt * 3)) : eye.z;
    let i = 0; while (i < AIRS.length - 2 && AIRS[i + 1].z > z) i++; const p = AIRS[i], q = AIRS[i + 1], u = clamp01((p.z - z) / (p.z - q.z)), L = (m: number, n: number) => m + (n - m) * u;
    const f = s.fog as FogExp2 | null; if (f?.color) { mixTo(f.color, p.fog, q.fog, u); if ('density' in f) f.density = L(p.den, q.den); } if ((s.background as Color | null)?.isColor) mixTo(s.background as Color, p.sky, q.sky, u);
    if (sun) { mixTo(sun.color, p.sun, q.sun, u); sun.intensity = L(p.sunK, q.sunK); } if (sky) { mixTo(sky.color, p.amb, q.amb, u); mixTo(sky.groundColor, p.low, q.low, u); sky.intensity = L(p.ambK, q.ambK); }
  }) as Tick; return o;
};
/** Something that exists only while the film is running past it, or while `play` says so. `move` is told the shot and how far through it we are. */
const BACK = 1.9;
const actor = (body: Object3D, on: (n: Now, o: Object3D, time: number) => boolean, play?: (sim: Sim, o: Object3D, time: number, dt: number) => boolean) => { const o = new Group(); o.add(body); body.visible = false; o.userData.tick = ((time, dt, sim, n) => { body.visible = n ? on(n, body, time) : !sim.cutscene && !!play?.(sim, body, time, dt); }) as Tick; return o; };
/** The guardian's own body, held as he lies on the brink, for the scenes to move about. The same beast in the film and in the hand. */
const likeness = () => {
  const g = new Geryon({ kind: 'geryon', id: 'likeness', mount: { c: V(0, 0, 0), h: V(1, 1, 1) }, p: V(0, 0, 0), yaw: 0, centre: V(28, -100, 0), radius: 28, turns: 4.5, land: V(28, -100, 8) }), clock = { time: 0 } as Sim, rig = geryonRig(g, clock), body = new Group(); rig.root.children.slice(3).forEach(c => c.removeFromParent());
  body.add(rig.root); return { body, live: (t: number, ridden: boolean) => { rig.root.position.set(0, 0.6, ridden ? -1.85 : 1.9); (clock as { time: number }).time = t; rig.update(clock, 1 / 60); } };
};
const cards = (hex: number, key: string, k: number, list: [number, number, number, number, number, number][]) => { const m = new InstancedMesh(new PlaneGeometry(1, 1), vapour(hex, key, k), list.length), q = new Quaternion(); list.forEach(([x, y, z, w, h, r], i) => m.setMatrixAt(i, new Matrix4().compose(V(x, y + h / 2, z), q.setFromEuler(new Euler(0, r, 0)), V(w, h, 1)))); m.computeBoundingSphere(); m.renderOrder = 2; return m; };
const plane = (w: number, d: number, x: number, y: number, z: number, m: ReturnType<typeof blood>) => { const g = new PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); const o = new Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = true; return o; };

/** Leaves torn off by the chase. Each heap is gone once gathered; the last lies under the bush when they are given back. */
const leaves = (i: number) => (rand: () => number) =>{ const o = new Group(), count = 80, g = new PlaneGeometry(0.16, 0.06, 4, 1); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setY(j, Math.abs(p.getX(j)) * 0.9 - Math.abs(p.getZ(j)) * 0.6); const mat = flat(0x34100c, 'leaf', 0.03); mat.side = DoubleSide; const m = new InstancedMesh(g, mat, count); for (let j = 0; j < count; j++) { const a = rand() * 6.28, d = Math.sqrt(rand()) * 1.15; m.setMatrixAt(j, new Matrix4().compose(V(Math.cos(a) * d, 0.03 + rand() * 0.06, Math.sin(a) * d), new Quaternion().setFromEuler(new Euler(rand() * 1.4 - 0.7, rand() * 6.28, rand() * 1.4 - 0.7)), V(1, 1, 1).multiplyScalar(0.8 + rand() * 0.9))); } o.add(m); o.userData.tick = ((_t, _d, sim, n) => { m.visible = i < 3 ? !sim.fired.has(`leaf${i}`) && (sim.seenScenes.has('violence.hounds') || n?.id === 'violence.hounds' && n.shot > 2) : sim.fired.has('leaves') || n?.id === 'violence.hounds' && n.shot > 2; }) as Tick; return o; };

const props: PropSet = {
  'violence.air': air,
  'violence.land': () => land(),
  'violence.rubble': rand => rubble(rand),
  /** The walls of the seventh circle, and the great shaft at its middle. */
  'violence.walls': () => {
    const o = new Group(), add = (g: ReturnType<typeof curtain>, m = MATTER.rock()) => { const q = new Mesh(g, m); q.receiveShadow = true; o.add(q); };
    add(curtain([[-34, 26], [-40, -20], [-62, -90], [-78, -190]], -75, u => 44 - u * 40, 5), MATTER.rock()); add(curtain([[34, 26], [40, -20], [62, -90], [78, -190]], -75, u => 40 - u * 34, 5, 5, 16, true));
    add(curtain([[-78, -190], [-88, -300], [-84, -400], [-92, -480], [-78, -575]], -62, u => 4 - 22 * Math.sin(u * 3.1), 5)); add(curtain([[78, -190], [88, -300], [84, -400], [92, -480], [78, -575]], -62, u => 6 - 22 * Math.sin(u * 3.1), 5, 5, 16, true));
    add(curtain([[34, 26], [10, 14], [-10, 14], [-34, 26]], -26, () => 46, 4));
    // The mountainside behind the landslide: what fell, still lying as it fell (12.4-10, 12.44-45).
    add(curtain([[-60, -76], [-30, -71], [34, -71], [60, -76]], -60, () => 2, 3, 4, 20, true));
    const ring: [number, number][] = []; for (let i = 0; i <= 40; i++) { const a = -2.35 + i / 40 * (Math.PI * 2 - 1.58); ring.push([P.well.x + Math.sin(a) * 50, P.well.z - Math.cos(a) * 50]); } add(curtain(ring, Y.floor - 4, () => -34, 4, 4, 34), MATTER.floor()); return o;
  },
  'violence.river': rand => {
    const o = new Group(); o.add(plane(190, 92, 0, Y.blood, -246, blood()));
    const n = 260, ball = new SphereGeometry(1, 10, 6, 0, 6.3, 0, 1.6), seat = new Float32Array(n * 4), m = new InstancedMesh(ball, bubble(), n); for (let i = 0; i < n; i++) seat.set([(rand() - 0.5) * 84, Y.blood - 0.03, -201 - rand() * 90, 0.08 + rand() * rand() * 0.42], i * 4); ball.setAttribute('seat', new InstancedBufferAttribute(seat, 4)); m.frustumCulled = false; o.add(m);
    const mist: [number, number, number, number, number, number][] = []; for (let i = 0; i < 22; i++) mist.push([(rand() - 0.5) * 120, Y.blood - 0.6, -204 - rand() * 86, 26 + rand() * 20, 5 + rand() * 6, (rand() - 0.5) * 0.8]); o.add(cards(0x7a2218, 'steam', 0.34, mist)); return o;
  },
  /** Those who stand in it, to the brow, the throat, the chest: deeper by what they did (12.103-125). */
  'violence.boiled': rand => {
    const o = new Group(), c = new Crowd(58, false, 0.35, 1.35); c.root.position.y = 0; const at: [number, number, number, number][] = []; for (let i = 0; i < 58; i++) { const z = -203 - rand() * 87, u = (-203 - z) / 87; let x = (rand() - 0.5) * 74; if (Math.abs(x + 6) < 6) x += 12; at.push([x, z, Y.blood - 1.72 + u * 0.75, rand() * 6.28]); }
    o.add(c.root); o.userData.tick = ((t: number) => { if (eye.z < -300 || eye.z > -120) { c.root.visible = false; return; } c.root.visible = true; at.forEach(([x, z, y, r], i) => c.set(i, x + Math.sin(t * 0.3 + i) * 0.4, y + Math.sin(t * 0.9 + i * 2.1) * 0.09, z, r + Math.sin(t * 0.4 + i) * 0.4, t * 0.12 + i * 0.3, 0.5)); c.flush(); }) as Tick; return o;
  },
  'violence.kings': () => { const o = kings(); o.userData.tick = (() => { for (const m of o.children) m.visible = eye.z > -325; }) as Tick; return o; },
  /** "Centaurs in file were running, armed with arrows" (12.56). They have stopped to look at you. */
  'violence.centaurs': () => { const o = new Group(), b = Y.bank; o.add(centaurs([[P.chiron.x, b, P.chiron.z - 1.5, Math.PI - 0.9], [P.chiron.x - 3.2, b, P.chiron.z + 1.2, Math.PI - 1.2], [P.chiron.x + 2.8, b, P.chiron.z - 4, Math.PI - 0.5], [22, b + 2.4, -183, Math.PI + 0.5], [17, b + 2.4, -185, Math.PI + 0.3], [-26, b + 2, -181, Math.PI - 0.7], [27, b, -194, Math.PI + 0.9], [-29.5, b, -194, Math.PI - 1]])); o.userData.tick = (() => { o.children[0].visible = eye.z > -300 && eye.z < -90; }) as Tick; return o; },
  /** Nessus, breast-deep at the ford. His back is the solid the player stands on; it moves in the sim and he is drawn under it. */
  'violence.nessus': () => { const o = new Group(), m = centaurs([[0, 0, 0, 0]]); m.frustumCulled = false; o.add(m); o.userData.tick = ((t: number, _d: number, sim: Sim) => { const f = sim.moverOf(sim.fired.has('met') ? 'nessus2' : 'nessus'); if (!f) return; const go = Math.hypot(f.vel.x, f.vel.z); o.position.set(f.c.x, f.c.y + 0.7 - BACK + Math.sin(t * (go > 0.2 ? 5 : 1.3)) * (go > 0.2 ? 0.05 : 0.02), f.c.z); if (go > 0.3) { const want = Math.atan2(-f.vel.x, -f.vel.z), d = Math.atan2(Math.sin(want - o.rotation.y), Math.cos(want - o.rotation.y)); o.rotation.y += d * Math.min(1, _d * 4); } }) as Tick; return o; },
  'violence.wood': rand => { const o = wood(rand); o.userData.tick = (() => { for (const m of o.children) { const ahead = eye.z - m.userData.z; m.visible = ahead < 72 && ahead > -34; m.castShadow = m.userData.near && Math.abs(ahead - 6) < 27; } }) as Tick; return o; },
  'violence.harpies': () => { const at: [number, number, number, number][] = [[-10, 6.2, -327, 2.6], [14, 5.9, -312, 0.4], [-19, 6, -341, 3.4], [15, 6.4, -350, 0.2], [-14, 5.7, -380, 2.9], [2, 5.8, -321, 1.2]], o = new Group(), m = new InstancedMesh(harpyGeo(), hide('harpy'), at.length), M = new Matrix4(); o.add(m); o.userData.tick = ((t: number) => { at.forEach(([x, y, z, r], i) => m.setMatrixAt(i, M.makeRotationY(r + Math.sin(t * 0.23 + i * 2) * 0.25).setPosition(x, Y.bank + y + Math.sin(t * 0.7 + i) * 0.03, z))); m.instanceMatrix.needsUpdate = true; }) as Tick; return o; },
  'violence.leaves0': leaves(0), 'violence.leaves1': leaves(1), 'violence.leaves2': leaves(2), 'violence.leaves3': leaves(3),
  'violence.shaft': () => { const o = new Group(); o.add(cards(0x7f908a, 'shaft', 0.09, [[7.4, Y.bank - 0.5, -333.8, 9, 13, 0.25], [8.6, Y.bank - 0.5, -335.4, 7, 13, -0.4], [-9, Y.bank - 0.5, -353.8, 10, 11, 0.1]])); return o; },
  /** The torn bush: low, broken, still standing. */
  'violence.bush': () => { const o = new Group(); for (const [x, z, y, k] of [[0, 0, 0, 0.3], [0.5, -0.4, 2, 0.26], [-0.5, -0.3, 4, 0.28]]) { const m = new Mesh(thorn(41 + y), bark(0.2)); m.scale.setScalar(k); m.position.set(x, 0, z); m.rotation.y = y; m.castShadow = true; o.add(m); } return o; },
  /** Where the branchlet broke: one stub, and what ran from it (13.34, 13.43). */
  'violence.wound': () => { const o = new Group(), m = new Mesh(woundGeo(), hide('sap', { rough: 0.75, grain: 40 })); o.add(m); o.userData.tick = ((_t, _d, sim, n) => { m.visible = n?.id === 'violence.pier' ? n.shot >= 2 : sim.seenScenes.has('violence.pier'); }) as Tick; return o; },
  /** The chase: two who run and what runs after them. It passes. We do not watch it end. */
  'violence.hounds': () => { const men = new Crowd(2, false, 0.6), dogs = new Crowd(9, true), o = new Group(); o.add(men.root, dogs.root); const lane = (d: number) => V(-30 + d, Y.bank, -351 + Math.sin(d * 0.16) * 2.4 - d * 0.16);
    return actor(o, (n, _o, t) => { if (n.id !== 'violence.hounds' || n.shot > 2) return false; const head = [[-6, 24], [14, 52], [30, 70]][n.shot], d = head[0] + (head[1] - head[0]) * n.u, put = (c: Crowd, i: number, dd: number, side: number, sp: number) => { const p = lane(dd), q = lane(dd + 0.5); c.set(i, p.x, p.y, p.z + side, Math.atan2(-(q.x - p.x), -(q.z - p.z)), t * sp + i * 0.37, 1); }; put(men, 0, d + 4, 0, 1.7); put(men, 1, d, 0.9, 1.6); for (let i = 0; i < 9; i++) put(dogs, i, d - 5 - i * 1.25, Math.sin(i * 2.4) * 1.5, 2.2); men.flush(); dogs.flush(); return true; }); },
  'violence.brook': rand => {
    const o = new Group(); for (const [a, b] of [[-396, -428], [-484, -512]]) o.add(plane(3.2, a - b, P.brook, Y.dike - 0.72, (a + b) / 2, blood(3)));
    // Where the dike is down the stream spreads thin over the sand and hisses.
    o.add(plane(4.6, 56, P.brook, Y.sand + 0.03, -456, blood(3)), plane(3.6, 40, P.brook, Y.sand + 0.03, -532, blood(3)));
    const g = new PlaneGeometry(9, 104, 16, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + 52) / 104; p.setX(i, p.getX(i) * (1 + (1 - v) * 0.9)); p.setZ(i, -Math.pow(1 - v, 0.6) * 9 + Math.sin(p.getX(i)) * 0.4); } g.computeVertexNormals(); const f = new Mesh(g, fall()); f.position.set(P.brook, -98, -574); f.rotation.y = Math.PI; o.add(f, plane(4, 22, P.brook, Y.verge + 0.04, -562, blood(3)));
    const mist: [number, number, number, number, number, number][] = []; for (let i = 0; i < 14; i++) mist.push([P.brook + (rand() - 0.5) * 6, Y.dike - 1.5, -402 - i * 9.5, 13, 4.5, 1.2 + rand() * 0.7]); for (let i = 0; i < 9; i++) mist.push([(rand() - 0.5) * 34, Y.floor - 3, -582 - rand() * 22, 34, 26, rand() - 0.5]); o.add(cards(0x54302a, 'mist', 0.36, mist)); return o;
  },
  'violence.snow': () => { const m = new InstancedMesh(new PlaneGeometry(1, 1), snowMat([46, 26, 46], { x: 84, z0: -556, z1: -399, y0: Y.sand, y1: 0 }), 2600); m.frustumCulled = false; m.renderOrder = 3; const o = new Group(); o.add(m); o.userData.tick = (() => { m.visible = eye.z < -340 && eye.z > -610; }) as Tick; return o; },
  /** "Others went about continually" (14.24): a herd that walks its ring for ever, far out on the sand. */
  'violence.herds': rand => { const n = 64, c = new Crowd(n, false, 0.35, 1.35), o = new Group(), at = Array.from({ length: n }, (_, i) => ({ r: 11 + rand() * 7, a: rand() * 6.28, k: i % 3, s: 0.95 + rand() * 0.15 })), hub = [[-52, -452], [44, -505], [-58, -528]]; o.add(c.root); o.userData.tick = ((t: number) => { c.root.visible = eye.z < -380 && eye.z > -600; if (!c.root.visible) return; at.forEach((q, i) => { const a = q.a + t * 1.7 / q.r, [x, z] = hub[q.k]; c.set(i, x + Math.cos(a) * q.r, Y.sand, z + Math.sin(a) * q.r * 0.8, Math.atan2(Math.sin(a), -Math.cos(a) * 0.8), t * 0.85 + i * 0.31, 0.35, q.s); }); c.flush(); }) as Tick; return o; },
  /** After Brunetto turns back, his band runs beside you, and he is "the one who wins, and not the one who loses" (15.124). */
  'violence.race': () => { const c = new Crowd(7, false, 0.5), o = new Group(); o.add(c.root); let from = 0; const LAG = [0, 3.4, 5.1, 6.6, 8.3, 9.1, 12], run = (z: number, t: number) => { LAG.forEach((l, i) => c.set(i, -25 - (i % 3) * 1.5 - i * 0.3, Y.sand, z + l, 0, t * 1.75 + i * 0.29, 1)); c.flush(); };
    return actor(o, (n, _o, t) => { if (n.id !== 'violence.brunetto' || n.shot < 8) return false; run(-500 - n.u * 26, t); return true; }, (s, _o, t, dt) => { if (!s.seenScenes.has('violence.brunetto') || s.player.p.z < -556) { from = 0; return false; } if (!from) from = -508; from = Math.max(-600, Math.min(from - dt * 2.2, s.player.p.z - 6)); if (from < -548) return false; run(from, t); return true; }); },
  'violence.usurers': () => { const o = new Group(), g = usurerGeo(), at: [number, number, number][] = [[6, -569.4, 0.2], [8.3, -569.9, -0.1], [10.2, -569.2, 0.3], [12.9, -569.8, 0], [15, -569.3, -0.2], [17.6, -570, 0.1], [-8, -569.6, -0.2], [-10.4, -569.3, 0.2]], m = new InstancedMesh(g, hide('usurer'), at.length), q = new Quaternion(); o.add(m); o.userData.tick = ((t: number) => { at.forEach(([x, z, r], i) => m.setMatrixAt(i, new Matrix4().compose(V(x, Y.verge, z), q.setFromEuler(new Euler(Math.sin(t * 1.1 + i * 1.7) * 0.05, r + Math.sin(t * 0.6 + i) * 0.08, 0)), V(1.05, 1.05, 1.05)))); m.instanceMatrix.needsUpdate = true; }) as Tick; m.frustumCulled = false; return o; },
  /** The field where the fire falls all at once. What the eye needs: sheets of it while it falls, light under the rocks while they kindle, the two walls until each is drowned, and the stream that drowns them. */
  'violence.field': rand => {
    const o = new Group(), sheet: [number, number, number, number, number, number][] = [], under: typeof sheet = [];
    for (let i = 0; i < 90; i++) { const x = FIELD.x0 + rand() * 120, z = FIELD.z0 + rand() * (FIELD.z1 - FIELD.z0); if (LEES.some(l => Math.abs(l[0] - x) < l[2] / 2 + 3 && Math.abs(l[1] - z) < l[3] / 2 + 3) || x > -3 && x < 29 && z < -447) continue; sheet.push([x, Y.sand - 0.3, z, 3 + rand() * 3, 2.4 + rand() * 3, rand() * 3.1]); }
    for (const [x, z, w, d] of LEES) for (let i = 0; i < 9; i++) under.push([x + (rand() - 0.5) * w * 0.9, Y.sand - 0.25, z + (rand() - 0.5) * d * 0.9, 1.6, 0.9 + rand() * 0.6, rand() * 3.1]);
    const put = (l: typeof sheet) => { const m = cards(0xff5a18, 'flame', 1, l); m.material = flame(); o.add(m); return m; }, falls = put(sheet), kindle = put(under);
    const walls = WALLS.map(z => put(Array.from({ length: 44 }, (_, i) => [-60 + i * 2.8, Y.sand - 0.4, z + (rand() - 0.5) * 0.8, 5, 5.4 + rand() * 2.4, (rand() - 0.5) * 0.5] as [number, number, number, number, number, number])));
    const runs = [plane(32, 2.6, -32, Y.sand + 0.05, WALLS[0], blood(3)), plane(66, 2.6, 17, Y.sand + 0.05, WALLS[1], blood(3)), plane(3, 26, P.sluiceW.x, Y.sand + 0.06, -466, blood(3)), plane(3, 10, P.sluiceE.x, Y.sand + 0.06, -477, blood(3))]; o.add(...runs);
    o.userData.tick = ((_t, _d, sim) => { const near = eye.z < -388 && eye.z > -560, h = sim.hazards.find(q => q.id === 'fall'), k = sim.hazards.find(q => q.id.startsWith('kindle')), up = h?.phase === 'on' ? Math.min(1, (FALL.on - h.left) * 4, h.left * 4) : h?.phase === 'warn' ? 0.16 : 0;
      falls.visible = near && up > 0; falls.scale.y = Math.max(0.01, up); falls.position.y = Y.sand * (1 - falls.scale.y); kindle.visible = near && k?.phase === 'on'; walls.forEach((w, i) => { w.visible = near && sim.isOn(`wall${i}`); }); const a = sim.fired.has('sluiceW'), b = sim.fired.has('sluiceE'); runs[0].visible = runs[2].visible = near && a; runs[1].visible = runs[3].visible = near && b; }) as Tick; return o;
  },
  /** Three who go round, and look at you as they go, "so that in opposite wise his neck and feet continual journey made" (16.25-27). */
  'violence.wheel': () => { const c = new Crowd(3, false, 0.35), o = new Group(); o.add(c.root); const turn = (t: number) => { for (let i = 0; i < 3; i++) { const a = Math.PI + t * 7.4 / RING + i * Math.PI * 2 / 3; c.set(i, P.wheel.x + Math.cos(a) * RING, Y.sand, P.wheel.z - Math.sin(a) * RING, Math.atan2(Math.sin(a), Math.cos(a)), t * 1.75 + i * 0.3, 1, 1.04); } c.flush(); };
    return actor(o, (n, _o, t) => { if (n.id !== 'violence.wheel') return false; turn(t); return true; }, (s, _o, t) => { if (!s.seenScenes.has('violence.brunetto') || s.player.p.z < -556) return false; turn(t); return true; }); },
  /** The one who stands alone, sunk to the throat. */
  'violence.guy': () => { const c = new Crowd(1, false, 0.2), o = new Group(); c.legless(); o.add(c.root); o.userData.tick = ((t: number) => { c.root.visible = eye.z < -225 && eye.z > -310; if (!c.root.visible) return; c.set(0, P.guy.x - 6, Y.blood - 0.8 + Math.sin(t * 0.7) * 0.04, P.guy.z - 5, 0.6, 0, 0, 1.15); c.flush(); }) as Tick; return o; },
  'violence.horn': () => { const o = new Group(), pts = Array.from({ length: 12 }, (_, i) => V(-0.7 + i * 0.13, 1.25 + Math.sin(i / 11 * 2.4) * 0.35, 0)), post = new Mesh(new TubeGeometry(new CatmullRomCurve3([V(0, 0, 0), V(0.02, 1.3, 0)]), 4, 0.09, 6), bark(0.2)), horn = new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 24, 0.09, 8), flat(0xb8a27a, 'horn', 0.12)); o.add(post, horn); o.position.set(P.horn.x + 1.3, P.horn.y, P.horn.z - 1.5); o.rotation.y = 0.8; return o; },
  /** The heads that rise and sink. Their crowns are solids that move in the sim. */
  'violence.heads': () => { const o = new Group(), g = headGeo(), at = HEADS.map((_, i) => { const m = new Mesh(g, MATTER.king()); m.rotation.y = i * 2.1 + 0.4; m.castShadow = m.receiveShadow = true; o.add(m); return m; }); o.userData.tick = ((_t, _d, sim) => { HEADS.forEach((h, i) => { const f = sim.moverOf(h.solid); at[i].visible = !!f && eye.z < -150 && eye.z > -330; if (f) at[i].position.set(f.c.x, f.c.y + 4.5, f.c.z); }); }) as Tick; return o; },
  /** The purses their eyes feed on, the one thing here with colour (17.55-65). */
  'violence.purses': () => { const o = new Group(), g = new SphereGeometry(0.17, 10, 8); g.scale(1, 1.15, 0.6); ([[0xc99a22, 'lion'], [0xa01a12, 'goose'], [0xd9d4c6, 'sow']] as const).forEach(([hex, key], i) => { const m = new Mesh(g, flat(hex, key, 0.25)); m.position.set([17.85, 10.45, 6.25][i], Y.verge + 0.5, [-570.3, -569.5, -569.7][i]); o.add(m); }); return o; },
  'violence.capaneus': () => { const o = new Group(); o.add(capaneus()); return o; },
  /** The cord, gathered up and coiled, going down into the deep (16.111-114). */
  'violence.cord': () => { const g = new Group(), pts = Array.from({ length: 90 }, (_, i) => { const a = i / 89 * 17, r = 0.2 + 0.05 * Math.sin(a * 0.7); return V(Math.cos(a) * r, i * 0.0025 + Math.sin(a * 2.3) * 0.035, Math.sin(a) * r); }); pts.push(V(-0.02, 0.1, -0.42), V(0.1, -0.05, -0.62)); g.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 260, 0.026, 6), flat(0xc9b48a, 'cord', 0.35)));
    return actor(g, (n, o, t) => { if (n.id !== 'violence.cord' || n.shot !== 2) return false; const d = n.u * n.u * 46; o.position.set(P.cord.x, Y.verge + 1.6 - d, -573.5 - n.u * 3.5); o.scale.setScalar(2); o.rotation.set(0.7 + t * 1.2, t * 2, 0); return true; }); },
  'violence.geryon': () => { const { body: m, live } = likeness(), o = actor(m, (n, o, t) => {
      const s = FILM[n.id][n.shot].geryon; if (!s) return false; const to = s.to ?? s.p, k = s.ease ? n.u * n.u * (3 - 2 * n.u) : n.u; o.position.set(s.p.x + (to.x - s.p.x) * k, s.p.y + (to.y - s.p.y) * k, s.p.z + (to.z - s.p.z) * k); o.rotation.set(s.pitch ?? 0, s.yaw, s.roll ?? 0, 'YXZ'); live(t, n.id === 'violence.mount' || n.id === 'violence.flight'); return true;
    });
    // In play he is the guardian's own rig. He is not to be seen before he is called (16.121-136), nor twice while a scene shows him.
    const film = o.userData.tick as Tick; o.userData.tick = ((time, dt, sim, n) => { film(time, dt, sim, n); let top: Object3D = o; while (top.parent) top = top.parent; const rig = top.children.find(q => q.name === 'guardian:geryon'); if (rig) rig.visible = !n && sim.seenScenes.has('violence.cord'); }) as Tick; return o; },
  /** Fires on the floor of the next circle, seen from above (17.122). */
  'violence.fires': rand => { const o = new Group(), list: [number, number, number, number, number, number][] = []; for (let i = 0; i < 26; i++) { const a = rand() * 6.28, r = 41 + rand() * 8; if (Math.hypot(P.well.x + Math.cos(a) * r - 18, P.well.z + Math.sin(a) * r + 664) < 13) continue; list.push([P.well.x + Math.cos(a) * r, Y.floor - 1, P.well.z + Math.sin(a) * r, 5 + rand() * 6, 6 + rand() * 9, -a + 1.57]); } const m = cards(0xff5a18, 'flame', 1, list); m.material = flame(); o.add(m); const l = new PointLight(0xff5520, 0, 110, 1.2); l.position.set(P.well.x - 6, Y.floor + 16, P.well.z - 34); o.add(l); o.userData.tick = ((t: number) => { l.intensity = eye.z < -560 ? 330 + Math.sin(t * 7) * 24 + Math.sin(t * 11.3) * 18 : 0; }) as Tick; return o; },
};
export default props;
