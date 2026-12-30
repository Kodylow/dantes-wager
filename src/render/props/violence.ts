import { peltReady } from '../body/pelt.ts';
import { Color, DirectionalLight, DoubleSide, Euler, FogExp2, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, Object3D, PlaneGeometry, PointLight, Quaternion, SphereGeometry, Vector3, type Camera, type PerspectiveCamera, type Scene, TubeGeometry, CatmullRomCurve3 } from 'three/webgpu';
import type { OnScreen as Now, PropSet, Tick } from './types.ts';
import { Geryon } from '../../sim/guardians/geryon.ts';
import { geryonRig } from '../guardians/geryon.ts';
import type { Sim } from '../../sim/sim.ts';

import { CENTAURS, P, RING, Y } from '../../levels/violence/places.ts';
import level from '../../levels/violence.ts';
import { MOOD } from '../post/grade.ts';
import { shineFrom } from '../stage/key.ts';
import { brink } from './violence/brink.ts';
import { crete } from './violence/crete.ts';
import { filmed } from '../../story/violence/film.ts';
import { brunetto } from '../../story/violence/brunetto.ts';
import { Dogs, Pack, harpyGeo, woundGeo } from './violence/beasts.ts';
import { look, Many, paceOf, type Soul } from './violence/souls.ts';
import { bark, blood, fall, flame, flat, hide, MATTER, vapour } from './violence/mats.ts';
import { AT_BRINK, curtain, IN_RIVER, IN_WOOD, land, ON_SAND, rubble } from './violence/land.ts';
import { place as thornwood } from './violence/wood/place.ts';
import { place as burning } from './violence/sand/place.ts';
import { CALL } from './violence/sand/light.ts';
import { place as phlegethon, STAND } from './violence/river/place.ts';

/** Set dressing for this level. Keys are Prop.kind values, prefixed with the level id. */
const V = (x: number, y: number, z: number) => new Vector3(x, y, z), clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Where the picture is taken from, one frame late: fog, light and crowds follow it. */
let cam: PerspectiveCamera | null = null;
const eye = V(0, 0, 0);
const scene = (o: Object3D) => { let p: Object3D | null = o; while (p.parent) p = p.parent; return p as Scene; };

/** Three lands, five airs. Fog, sky and light pass from one to the next along the way down. */
const AIRS: { z: number; /** The air when one looks back the way he came. */ back?: number; /** 1: the light comes up out of the well before him, and the fire behind him lights his back. */ well?: number; fog: number; den: number; sky: number; sun: number; sunK: number; amb: number; low: number; ambK: number }[] = [
  { z: -60, fog: 0x1d1214, den: 0.0065, sky: 0x120b0d, sun: 0xffbe98, sunK: 3.7, amb: 0x64586a, low: 0x3a160f, ambK: 1.7 },
  { z: -160, fog: 0x170b0b, den: 0.0072, sky: 0x0d0709, sun: 0xb8c8e6, sunK: 2.1, amb: 0x46505f, low: 0x4a1a0e, ambK: 1.4 },
  { z: -285, fog: 0x1b0c0a, den: 0.0085, sky: 0x0d0709, sun: 0xb8c8e6, sunK: 2, amb: 0x46505f, low: 0x4a1a0e, ambK: 1.4 },
  { z: -303, fog: 0x15181a, den: 0.03, sky: 0x0d1011, sun: 0xb4c6cc, sunK: 3.2, amb: 0x5c6c74, low: 0x24231e, ambK: 2.1 },
  { z: -385, fog: 0x1a1816, den: 0.026, sky: 0x100f0e, sun: 0xccbcac, sunK: 3.1, amb: 0x62666a, low: 0x2e1e14, ambK: 2 },
  { z: -398, fog: 0x2b0f06, den: 0.0098, sky: 0x0b0608, sun: 0xb4c6e8, sunK: 1.9, amb: 0x3e4a60, low: 0x7a2c0e, ambK: 1.3 },
  { z: -540, fog: 0x260e08, den: 0.0092, sky: 0x0a0608, sun: 0xb4c6e8, sunK: 1.9, amb: 0x3e465a, low: 0x6a2810, ambK: 1.3 },
  { z: -555, well: 1, fog: 0x0e1824, back: 0x2a120a, den: 0.0085, sky: 0x04070c, sun: 0xa9c6f4, sunK: 3.4, amb: 0x31465f, low: 0x2a1a16, ambK: 1.25 },
  { z: -600, well: 1, fog: 0x0f1b28, back: 0x1a1414, den: 0.0078, sky: 0x04070c, sun: 0xa9c6f4, sunK: 3.4, amb: 0x34495f, low: 0x1c1a20, ambK: 1.3 },
];
const air = () => {
  const o = new Group(), probe = new Mesh(new SphereGeometry(0.001, 3, 2), flat(0, 'probe')); probe.frustumCulled = false; probe.onBeforeRender = (_r, _s, c: Camera) => { if ((c as PerspectiveCamera).isPerspectiveCamera) { cam = c as PerspectiveCamera; eye.setFromMatrixPosition(c.matrixWorld); look(cam); } }; o.add(probe);
  let sun: DirectionalLight | null = null, sky: HemisphereLight | null = null, rim: DirectionalLight | null = null, z = NaN, turned = 0; const a = new Color(), f1 = new Color(), WELL = V(0.5, 0.62, -0.6).normalize(), OWN = V(level.mood.keyDir.x, level.mood.keyDir.y, level.mood.keyDir.z).normalize(), dir = V(0, 0, 0), over = V(0, 0, 0), ahead = V(0, 0, 0), was = new Color(), cold = { ...level.mood, key: 0xa9c6f4, keyDir: WELL, fog: 0x0e1824, fogDensity: 0.0085, ambient: 0x31465f, accent: 0x5a2a14, mist: 0.6 }; const away = V(0, 0, 0); let wasK = 0;
  probe.geometry.addEventListener('dispose', () => { if (MOOD.now === cold) { MOOD.now = null; MOOD.moved = true; } }); const mixTo = (t: Color, p: number, q: number, u: number) => t.setHex(p).lerp(a.setHex(q), u);
  o.userData.tick = ((_t, dt) => {
    const s = scene(o); if (!sun) for (const c of s.children) { if ((c as DirectionalLight).isDirectionalLight) c.castShadow ? sun ??= c as DirectionalLight : rim ??= c as DirectionalLight; if ((c as HemisphereLight).isHemisphereLight) sky ??= c as HemisphereLight; }
    if (!cam) return; z = Math.abs(z - eye.z) < 14 ? z + (eye.z - z) * (1 - Math.exp(-dt * 3)) : eye.z;
    let i = 0; while (i < AIRS.length - 2 && AIRS[i + 1].z > z) i++; const p = AIRS[i], q = AIRS[i + 1], u = clamp01((p.z - z) / (p.z - q.z)), L = (m: number, n: number) => m + (n - m) * u, w = L(p.well ?? 0, q.well ?? 0);
    const deep = clamp01((Y.verge - 12 - eye.y) / 40), back = clamp01(cam.getWorldDirection(ahead).z * 0.7 + 0.45) * (1 - deep); turned += (back - turned) * (1 - Math.exp(-dt * 5)); // the air burns behind him and is cold before him
    const f = s.fog as FogExp2 | null; if (f?.color) { mixTo(f.color, p.fog, q.fog, u); mixTo(f1, p.back ?? p.fog, q.back ?? q.fog, u); f.color.lerp(f1, turned); if ('density' in f) f.density = L(p.den, q.den); } if ((s.background as Color | null)?.isColor) mixTo(s.background as Color, p.sky, q.sky, u);
    if (sun) { mixTo(sun.color, p.sun, q.sun, u); sun.intensity = L(p.sunK, q.sunK) * (1 - 0.8 * Math.sin(Math.PI * w)); if (w > 0) shineFrom(sun, dir.copy(OWN).lerp(over.set(0, 1, 0), Math.min(1, w * 2)).lerp(WELL, Math.max(0, w * 2 - 1)), over.copy(sun.target.position)); }
    if (rim) { if (!wasK) { was.copy(rim.color); wasK = rim.intensity; away.copy(rim.position); } rim.color.copy(was).lerp(a.setHex(0xff7426), w); /* the fire is far above whoever goes down */ rim.intensity = wasK + (2.6 - 1.9 * deep - wasK) * w; rim.position.copy(away).lerp(over.set(-0.25, 0.3, 1), w); }
    if ((w > 0.5) !== (MOOD.now === cold)) { MOOD.now = w > 0.5 ? cold : null; MOOD.moved = true; }
    if (sky) { mixTo(sky.color, p.amb, q.amb, u); mixTo(sky.groundColor, p.low, q.low, u); sky.intensity = L(p.ambK, q.ambK); }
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

/** A scanned place asks where the picture is taken from. */
const seen = (o: Object3D) => { const tick = o.userData.tick as (t: number, dt: number, sim: Sim, eye: Vector3, look: Object3D | null) => void; o.userData.tick = ((t, dt, sim) => tick(t, dt, sim, eye, cam)) as Tick; return o; };
const props: PropSet = {
  'violence.air': air, 'violence.crete': crete,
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
    const sides = o.children.slice(2, 4); o.userData.tick = (() => { for (const q of sides) q.visible = eye.z > -165; }) as Tick; return o;
  },
  /** Seen only by whoever stands near: the plain is wide and dim. */
  'violence.brink': () => seen(brink(() => land(AT_BRINK))),
  /** The river of blood: its bank, what stands in it, and the blood. */
  'violence.river': rand => seen(phlegethon(rand, () => land(IN_RIVER))),
  /** Those who stand in it, to the brow, the throat, the chest: deeper by what they did (12.103-125). */
  'violence.boiled': rand => {
    /** How deep each stands, to the line the blood makes on him. */
    const CLIPS: [string, number][] = [['shade/sunk', 1.15], ['shade/drown', 1.5], ['shade/sunk', 1.1], ['shade/reach', 1.35], ['shade/sunk', 1.2], ['shade/drown', 1.45], ['shade/plead', 1.3], ['shade/shun', 1.3]], souls: Soul[] = []; for (let i = 0; i < 92; i++) { const z = -203 - Math.pow(rand(), 1.3) * 87, u = (-203 - z) / 87; let x = 0, at = z, n = 0; do { x = i % 3 ? -7 + (rand() - 0.5) * 34 : (rand() - 0.5) * 78; at = Math.max(-291, Math.min(-202, z + n * (rand() - 0.5) * 4)); } while (++n < 30 && STAND.some(s => Math.abs(x - s.c.x) < s.h.x + 0.7 && Math.abs(at - s.c.z) < s.h.z + 0.7)); souls.push({ x, z: at, y: Y.blood - CLIPS[i % CLIPS.length][1] + u * (i % 8 > 5 ? 0.6 : 0.12), yaw: rand() * 6.28, clip: CLIPS[i % CLIPS.length][0], rate: 0.75 + rand() * 0.4 }); }
    const c = new Many(souls.map(s => ({ ...s })), { fine: 0.45 }); /* the bank before them is thick with those who climbed out */ c.root.userData.tick = ((t: number) => { c.root.visible = eye.z > -300 && eye.z < -120; if (!c.root.visible) return; c.live(t); souls.forEach((q, i) => c.move(i, { y: q.y + Math.sin(t * 0.9 + i * 2.1) * 0.09, x: q.x + Math.sin(t * 0.3 + i) * 0.4 })); }) as Tick; return c.root;
  },
  /** "Centaurs in file were running, armed with arrows" (12.56). They have stopped to look at you. */
  'violence.centaurs': () => {
    const S = 1.25, REST = ['centaur/beard', 'centaur/stern', 'centaur/stand', 'centaur/aim', 'centaur/stern', 'centaur/aim'], DRAW = 'centaur/draw', souls = CENTAURS.map((c, i) => ({ x: c.x, y: c.y, z: c.z, yaw: c.yaw, size: S, clip: REST[i]! })), near: Soul[] = souls.slice(0, 3), far: Soul[] = souls.slice(3); let shooting = false;
    const o = new Group(), all = [new Many(near, { body: 'centaur', clips: [DRAW], shadow: true }), new Many(far, { body: 'centaur', clips: [DRAW] })]; o.add(...all.map(c => c.root)); o.userData.tick = ((t: number, _dt: number, sim: Sim, now?: unknown) => { /* They shoot at whoever lifts himself out of the blood (12.73-75), each in his own time. */ const f = !now && sim.fired.has('bankWave') && !sim.seenScenes.has('violence.chiron'); if (f !== shooting) { shooting = f; REST.forEach((clip, i) => all[i < 3 ? 0 : 1]!.move(i % 3, f ? { clip: DRAW, rate: 0.7 + (i * 0.618 % 1) * 0.3 } : { clip, rate: 1 })); } for (const c of all) { c.root.visible = eye.z > -262 && eye.z < -110; c.live(t); } /* a centaur is 27,000 triangles: one throws his shadow only for who stands by him */ const by = Math.hypot(eye.x - P.chiron.x, eye.z - P.chiron.z) < 10; for (const m of all[0].root.children) m.castShadow = by; }) as Tick; return o;
  },
  /** Nessus, breast-deep at the ford. His back is the solid the player stands on; it moves in the sim and he is drawn under it. */
  'violence.nessus': () => { const c = new Many([{ x: 0, y: 0, z: 0, size: 1.25, at: 0, clip: 'centaur/stand' }], { body: 'centaur', clips: ['centaur/stand', 'centaur/wade'] }), o = new Group(); o.add(c.root); let yaw = 0; o.userData.tick = ((t: number, dt: number, sim: Sim) => { o.visible = eye.z > -320 && eye.z < -110; const f = sim.moverOf(sim.fired.has('met') ? 'nessus2' : 'nessus'); if (!f) return; const go = Math.hypot(f.vel.x, f.vel.z); if (go > 0.3) { const want = Math.atan2(-f.vel.x, -f.vel.z), d = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)); yaw += d * Math.min(1, dt * 4); } c.move(0, { x: f.c.x, y: f.c.y + 0.7 - BACK, z: f.c.z, yaw, clip: go > 0.2 ? 'centaur/wade' : 'centaur/stand' }); c.live(t); }) as Tick; return o; },
  /** The wood of thorn: the trees, their ground, the mist and the torn bush. */
  'violence.wood': rand => seen(thornwood(rand, () => land(IN_WOOD))),
  'violence.harpies': () => { const at: [number, number, number, number][] = [[-10, 6.2, -327, 2.6], [14, 5.9, -312, 0.4], [-19, 6, -341, 3.4], [15, 6.4, -350, 0.2], [-14, 5.7, -380, 2.9], [2, 5.8, -321, 1.2]], o = new Group(), m = new InstancedMesh(harpyGeo(), hide('harpy'), at.length), M = new Matrix4(); o.add(m); o.userData.tick = ((t: number) => { at.forEach(([x, y, z, r], i) => m.setMatrixAt(i, M.makeRotationY(r + Math.sin(t * 0.23 + i * 2) * 0.25).setPosition(x, Y.bank + y + Math.sin(t * 0.7 + i) * 0.03, z))); m.instanceMatrix.needsUpdate = true; }) as Tick; return o; },
  'violence.leaves0': leaves(0), 'violence.leaves1': leaves(1), 'violence.leaves2': leaves(2), 'violence.leaves3': leaves(3),
  'violence.shaft': () => { const o = new Group(); o.add(cards(0x7f908a, 'shaft', 0.09, [[7.4, Y.bank - 0.5, -333.8, 9, 13, 0.25], [8.6, Y.bank - 0.5, -335.4, 7, 13, -0.4], [-9, Y.bank - 0.5, -353.8, 10, 11, 0.1]])); return o; },
  /** Where the branchlet broke: one stub, and what ran from it (13.34, 13.43). */
  'violence.wound': () => { const o = new Group(), m = new Mesh(woundGeo(), hide('sap', { rough: 0.75, grain: 40 })); o.add(m); o.userData.tick = ((_t, _d, sim, n) => { m.visible = n?.id === 'violence.pier' ? n.shot >= 2 : sim.seenScenes.has('violence.pier'); }) as Tick; return o; },
  /** The chase: two who run and what runs after them. It passes. We do not watch it end. */
  'violence.hounds': () => { const men = new Many([0, 1].map(i => ({ x: 0, y: 0, z: 0, clip: 'shade/flee', at: i * 0.6, rate: 2.2 - i * 0.2 })), { body: 'shade', shadow: true }), pack = peltReady() ? new Pack(9) : null, dogs = pack ? null : new Dogs(9), o = new Group(); o.add(men.root, (pack ?? dogs)!.root); const lane = (d: number) => V(-30 + d, Y.bank, -351 + Math.sin(d * 0.16) * 2.4 - d * 0.16);
    return actor(o, (n, _o, t) => { if (n.id !== 'violence.hounds' || n.shot > 2) return false; const head = [[-6, 24], [14, 52], [30, 70]][n.shot], d = head[0] + (head[1] - head[0]) * n.u, way = (dd: number) => { const p = lane(dd), q = lane(dd + 0.5); return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(-(q.x - p.x), -(q.z - p.z)) }; }; [d + 4, d].forEach((dd, i) => { const w = way(dd); men.move(i, { ...w, z: w.z + i * 0.9 }); }); men.live(t); for (let i = 0; i < 9; i++) { const w = way(d - 5 - i * 1.25); const z = w.z + Math.sin(i * 2.4) * 1.5; pack?.set(i, w.x, w.y, z, w.yaw, t); dogs?.set(i, w.x, w.y, z, w.yaw, t * 2.2 + i * 0.37, 1); } dogs?.flush(); return true; }); },
  'violence.brook': rand => {
    const o = new Group(); for (const [a, b] of [[-396, -428], [-484, -512]]) o.add(plane(3.2, a - b, P.brook, Y.dike - 0.72, (a + b) / 2, blood(3)));
    const g = new PlaneGeometry(9, 104, 16, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + 52) / 104; p.setX(i, p.getX(i) * (1 + (1 - v) * 0.9)); p.setZ(i, -Math.pow(1 - v, 0.6) * 9 + Math.sin(p.getX(i)) * 0.4); } g.computeVertexNormals(); const f = new Mesh(g, fall()); f.position.set(P.brook, -98, -574); f.rotation.y = Math.PI; o.add(f);
    // Cold breath of the well, standing between the stacks and before the far wall.
    const mist: [number, number, number, number, number, number][] = []; for (let i = 0; i < 16; i++) { const far = i > 8; mist.push(far ? [-34 + (i - 9) * 20 + rand() * 9, -94 + rand() * 14, -632 - rand() * 34, 74, 52, rand() - 0.5] : [(rand() - 0.5) * 72, Y.verge - 34 + rand() * 7, -583 - rand() * 24, 46, 34, rand() - 0.5]); } o.add(cards(0x2a3c50, 'mist', 0.3, mist)); return o;
  },
  /** The burning sand: ground, stone, cliffs, everything that falls on it and burns there. */
  'violence.snow': () => { return seen(burning(() => land(ON_SAND))); },
  /** "Supine upon the ground some folk were lying; and some were sitting all drawn up together, and others went about continually" (14.22-24). */
  'violence.herds': rand => { const n = 48, STILL = ['shade/lie', 'shade/seat', 'shade/seat', 'shade/writhe', 'shade/seat', 'shade/weep'], CLIPS = ['shade/walk', 'shade/plod', 'shade/drag', 'shade/shun', 'shade/monk'], hub = [[-52, -452], [44, -505], [-58, -528]], at = Array.from({ length: n }, (_, i) => ({ r: 11 + rand() * 7, a: rand() * 6.28, k: i % 3 })), c = new Many([...at.map((_, i) => { const clip = CLIPS[i % CLIPS.length]; return { x: 0, y: Y.sand, z: 0, clip, size: 0.95 + rand() * 0.15, rate: 1.7 / Math.max(0.3, paceOf(clip)) }; }), ...Array.from({ length: 24 }, (_, i) => { const [x, z] = hub[i % 3], a = rand() * 6.28, r = 2 + rand() * 7; return { x: x + Math.cos(a) * r, y: Y.sand, z: z + Math.sin(a) * r, yaw: rand() * 6.28, clip: STILL[i % 6] }; })]); c.root.userData.tick = ((t: number) => { c.root.visible = eye.z < -380 && eye.z > -600; if (!c.root.visible) return; at.forEach((q, i) => { const a = q.a + t * 1.7 / q.r, [x, z] = hub[q.k]; c.move(i, { x: x + Math.cos(a) * q.r, z: z + Math.sin(a) * q.r * 0.8, yaw: Math.atan2(Math.sin(a), -Math.cos(a) * 0.8) }); }); c.live(t); }) as Tick; return c.root; },
  /** Brunetto's company: they pass below the dike, staring up "as an old tailor at the needle's eye" (15.21), go on without him, and in the end run; and then run beside you. */
  'violence.race': () => {
    const LAG = [0, 3.4, 5.1, 6.6, 8.3, 9.1, 12], CLIP = { plod: ['shade/plod', 'shade/drag', 'shade/walk'], gaze: ['shade/gaze', 'shade/shun', 'shade/gaze'], run: ['shade/run', 'shade/flee', 'shade/run'] }, RATE = { plod: 0.55, gaze: 0.8, run: 1.5 };
    const c = new Many(LAG.map((_, i) => ({ x: -25 - (i % 3) * 1.5 - i * 0.3, y: Y.sand, z: 0, clip: CLIP.run[i % 3]!, rate: RATE.run })), { body: 'shade', shadow: true, clips: [...CLIP.plod, ...CLIP.gaze] }), o = new Group(); o.add(c.root); let from = 0, how = '';
    const go = (z: number, t: number, as: keyof typeof CLIP = 'run') => { if (as !== how) { how = as; LAG.forEach((_, i) => c.move(i, { clip: CLIP[as][i % 3]!, rate: RATE[as] * (0.94 + (i % 4) * 0.05) })); } LAG.forEach((l, i) => c.move(i, { z: z + l })); c.live(t); };
    return actor(o, (n, _o, t) => { const b = n.id === 'violence.brunetto' && brunetto[n.shot]?.band; if (!b) return false; go(b.from + (b.to - b.from) * n.u, t, b.go); return true; }, (s, _o, t, dt) => { if (!s.seenScenes.has('violence.brunetto') || s.player.p.z < -556) { from = 0; return false; } if (!from) from = -508; from = Math.max(-600, Math.min(from - dt * 2.2, s.player.p.z - 6)); if (from < -548) return false; go(from, t); return true; });
  },
  'violence.usurers': () => { const at: [number, number, number][] = [[6, -569.4, 0.2], [8.3, -569.9, -0.1], [10.2, -569.2, 0.3], [12.9, -569.8, 0], [15, -569.3, -0.2], [17.6, -570, 0.1], [-8, -569.6, -0.2], [-10.4, -569.3, 0.2]], c = new Many(at.map(([x, z, yaw], i) => ({ x, y: Y.verge, z, yaw, size: 1.05, clip: 'shade/seat', rate: 0.75 + (i % 3) * 0.12 })), { body: 'shade', shadow: true }); c.root.userData.tick = ((t: number) => { c.root.visible = eye.z < -505 && eye.z > -600; if (c.root.visible) c.live(t); }) as Tick; return c.root; },
  /** Three who go round, and look at you as they go, "so that in opposite wise his neck and feet continual journey made" (16.25-27). */
  'violence.wheel': () => { const c = new Many([0, 1, 2].map(i => ({ x: 0, y: Y.sand, z: 0, clip: 'shade/gaze', at: i * 0.4, rate: 1.7, size: 1.04 })), { body: 'shade', shadow: true }), o = new Group(); o.add(c.root); const turn = (t: number) => { for (let i = 0; i < 3; i++) { const a = Math.PI + t * 7.4 / RING + i * Math.PI * 2 / 3; c.move(i, { x: P.wheel.x + Math.cos(a) * RING, z: P.wheel.z - Math.sin(a) * RING, yaw: Math.atan2(Math.sin(a), Math.cos(a)) }); } c.live(t); };
    return actor(o, (n, _o, t) => { if (n.id !== 'violence.wheel') return false; turn(t); return true; }, (s, _o, t) => { if (!s.seenScenes.has('violence.brunetto') || s.player.p.z < -556) return false; turn(t); return true; }); },
  /** The one who stands alone, sunk to the throat. */
  'violence.guy': () => { const c = new Many([{ x: P.guy.x - 6, y: Y.blood - 1.5, z: P.guy.z - 5, yaw: 0.6, size: 1.15, clip: 'shade/pilgrim', rate: 0.5 }], { body: 'shade' }); c.root.userData.tick = ((t: number) => { c.root.visible = eye.z < -225 && eye.z > -310; if (c.root.visible) c.live(t); }) as Tick; return c.root; },
  'violence.horn': () => { const o = new Group(), pts = Array.from({ length: 12 }, (_, i) => V(-0.7 + i * 0.13, 1.25 + Math.sin(i / 11 * 2.4) * 0.35, 0)), post = new Mesh(new TubeGeometry(new CatmullRomCurve3([V(0, 0, 0), V(0.02, 1.3, 0)]), 4, 0.09, 6), bark(0.2)), horn = new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 24, 0.09, 8), flat(0xb8a27a, 'horn', 0.12)); o.add(post, horn); o.position.set(P.horn.x + 1.3, P.horn.y, P.horn.z - 1.5); o.rotation.y = 0.8; return o; },
  /** The purses their eyes feed on, the one thing here with colour (17.55-65). */
  'violence.purses': () => { const o = new Group(), g = new SphereGeometry(0.17, 10, 8); g.scale(1, 1.15, 0.6); ([[0xc99a22, 'lion'], [0xa01a12, 'goose'], [0xd9d4c6, 'sow']] as const).forEach(([hex, key], i) => { const m = new Mesh(g, flat(hex, key, 0.25)); m.position.set([17.85, 10.45, 6.25][i], Y.verge + 0.5, [-570.3, -569.5, -569.7][i]); o.add(m); }); return o; },
  'violence.capaneus': () => { const c = new Many([{ x: 0, y: 0, z: 0, yaw: -Math.PI / 2, size: 5.4, clip: 'shade/prop', rate: 0.6 }], { body: 'shade', shadow: true }), beds = [[-5.6, -1.3, 1.5], [-3.2, -1.9, 2.1], [-0.4, -1.7, 1.4], [2.2, -1.9, 2.4], [4.6, -1.2, 1.6], [5.1, 1.6, 1.1], [-5.7, 1.8, 0.9]].map(([x, z, size]) => { const q = new Group(); q.position.set(x!, 0, z!); c.root.add(q); return q.userData.fire = { size, power: 0 }; }); let call = 0; /* what lands there burns on round him, and he lies in it */ c.root.userData.tick = ((t: number, dt: number, _s: Sim, n?: Now) => { /* what he shouts for comes down on him, and he does not turn his head */ const w = n?.id === 'violence.capaneus' ? [0, 0.1, 0.35, 1, 0.7, 0.45][n.shot] ?? 0 : 0; call += (w - call) * (1 - Math.exp(-dt * 2.5)); CALL.fire = call > 0.01 ? call : 0; c.root.visible = eye.z < -380 && eye.z > -560; for (const f of beds) f.power = c.root.visible ? 0.6 + call * 0.4 : 0; if (c.root.visible) c.live(t); }) as Tick; return c.root; },
  /** The cord, gathered up and coiled, going down into the deep (16.111-114). */
  'violence.cord': () => { const g = new Group(), pts = Array.from({ length: 90 }, (_, i) => { const a = i / 89 * 17, r = 0.2 + 0.05 * Math.sin(a * 0.7); return V(Math.cos(a) * r, i * 0.0025 + Math.sin(a * 2.3) * 0.035, Math.sin(a) * r); }); pts.push(V(-0.02, 0.1, -0.42), V(0.1, -0.05, -0.62)); g.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 260, 0.026, 6), flat(0xc9b48a, 'cord', 0.35)));
    return actor(g, (n, o, t) => { if (n.id !== 'violence.cord' || n.shot !== 2) return false; const d = n.u * n.u * 46; o.position.set(P.cord.x, Y.verge + 1.6 - d, -573.5 - n.u * 3.5); o.scale.setScalar(2); o.rotation.set(0.7 + t * 1.2, t * 2, 0); return true; }); },
  'violence.geryon': () => { const { body: m, live } = likeness(), o = actor(m, (n, o, t) => {
      const s = filmed(n.id, n.shot)?.geryon; if (!s) return false; const to = s.to ?? s.p, k = s.ease ? n.u * n.u * (3 - 2 * n.u) : n.u; o.position.set(s.p.x + (to.x - s.p.x) * k, s.p.y + (to.y - s.p.y) * k, s.p.z + (to.z - s.p.z) * k); o.rotation.set(s.pitch ?? 0, s.yaw, s.roll ?? 0, 'YXZ'); live(t, n.id === 'violence.mount' || n.id === 'violence.flight'); return true;
    });
    // In play he is the guardian's own rig. He is not to be seen before he is called (16.121-136), nor twice while a scene shows him.
    const film = o.userData.tick as Tick; o.userData.tick = ((time, dt, sim, n) => { film(time, dt, sim, n); let top: Object3D = o; while (top.parent) top = top.parent; const rig = top.children.find(q => q.name === 'guardian:geryon'); if (rig) { rig.visible = !n && sim.seenScenes.has('violence.cord'); const g = sim.guardians.all.find(q => q instanceof Geryon); rig.children[rig.children.length - 1].visible = !!g && g.state !== 'rest'; /* the ledges of the flight are not seen from the brink */ } }) as Tick; return o; },
  /** Fires on the floor of the next circle, seen from above (17.122). */
  'violence.fires': rand => { const o = new Group(), list: [number, number, number, number, number, number][] = []; for (let i = 0; i < 26; i++) { const a = rand() * 6.28, r = 41 + rand() * 8; if (Math.hypot(P.well.x + Math.cos(a) * r - 18, P.well.z + Math.sin(a) * r + 664) < 13) continue; list.push([P.well.x + Math.cos(a) * r, Y.floor - 1, P.well.z + Math.sin(a) * r, 5 + rand() * 6, 6 + rand() * 9, -a + 1.57]); } const m = cards(0xff5a18, 'flame', 1, list); m.material = flame(); o.add(m); const l = new PointLight(0xff5520, 0, 110, 1.2); l.position.set(P.well.x - 6, Y.floor + 16, P.well.z - 34); o.add(l); o.userData.tick = ((t: number) => { l.intensity = eye.z < -560 ? 330 + Math.sin(t * 7) * 24 + Math.sin(t * 11.3) * 18 : 0; }) as Tick; return o; },
};
export default props;
