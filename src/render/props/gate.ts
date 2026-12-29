import { Group, HemisphereLight, Mesh, MeshStandardNodeMaterial, PointLight, TetrahedronGeometry, Vector3, type BufferGeometry, type Camera, type Object3D } from 'three/webgpu';
import { float, positionGeometry, sin, step, vec3 } from 'three/tsl';
import type { PropSet, Tick } from './types.ts';
import type { Sim } from '../../sim/sim.ts';
import { PLAN } from '../../levels/gate.ts';
import gate from '../../levels/gate.ts';
import { holds, finish, merge, ruin, sheet, stone, tube } from './gate/shape.ts';
import { matter } from './gate/matter.ts';
import { hornets, ring, RING, runners, SPEED, U, waiting } from './gate/crowd.ts';
import { portal } from './gate/portal.ts';
import { barge, chain, drift, ferryman, RU, water, type Blow } from './gate/river.ts';
import { canyon, land, lid } from './gate/land.ts';
import { hooded } from './gate/bodies.ts';

const H = PLAN.boat, smooth = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HUNG = new Map(gate.movers.map(m => [m.solid, m.id]));
/** The leaves of the doors and the loose yard: each with its chains, following the sim. */
function hung(): { doors: Group; yard: Group; tick: (sim: Sim | null) => void } {
  const doors = new Group(), yard = new Group(), parts = new Map<string, Mesh>();
  for (const s of gate.solids) {
    const id = HUNG.get(s.id); if (!id) continue; const wood = id === 'yard', top = s.c.y + s.h.y, up = wood ? 19 : 11.4, gs = [stone(s, wood ? 'hull' : 'iron')], links: BufferGeometry[] = [];
    if (wood) gs.push(tube([[s.c.x, top - 0.35, s.c.z - 5.5, 0.12], [s.c.x + 0.1, top - 0.3, s.c.z, 0.34], [s.c.x, top - 0.3, s.c.z + 6.2, 0.1]], 7));
    for (const x of [-1, 1]) for (const z of wood ? [-1, 1] : [0]) links.push(...chain(new Vector3(s.c.x + x * (s.h.x - 0.25), top, s.c.z + z * (s.h.z - 0.3)), new Vector3(s.c.x + x * s.h.x * 0.5, top + up, s.c.z + z * 0.5 - (wood ? 0 : 1.9)), 0.16));
    for (const [g, look] of [[gs, wood ? 'hull' : 'iron'], [links, 'iron']] as const) { const m = new Mesh(merge([...g]), matter(look)), o = parts.get(s.id) ?? new Mesh(); m.castShadow = m.receiveShadow = true; o.add(m); parts.set(s.id, o); (wood ? yard : doors).add(o); }
  }
  const home = new Map(gate.solids.map(s => [s.id, s.c]));
  return { doors, yard, tick: sim => { for (const m of sim?.movers ?? []) { const o = parts.get(m.solid), h = home.get(m.solid); if (o && h) o.position.set(m.c.x - h.x, m.c.y - h.y, m.c.z - h.z); } } };
}
/** Solids, merged by look and by stretch of the level so what is behind you is culled. */
function masonry(rand: () => number): { shore: Group; boat: Group } {
  const shore = new Group(), boat = new Group(), bins = new Map<string, BufferGeometry[]>();
  for (const s of gate.solids) {
    if (s.id.startsWith('ward') || HUNG.has(s.id)) continue;
    const look = s.id.split('.')[0], hull = look === 'hull', big = look === 'rock' && s.h.x > 30, k = hull ? 'boat' : s.c.z > 40 ? 'a' : s.c.z > -20 ? 'b' : s.c.z < -195 ? 'e' : s.c.x > 38 ? 'c' : 'd';
    const add = (n: string, g: BufferGeometry) => { const q = `${k}|${n}`; if (!bins.has(q)) bins.set(q, []); bins.get(q)!.push(g); };
    add(look, stone(s, look, { drop: k === 'a' && s.h.y * 2 > 7 ? 48 : k === 'b' && look === 'masonry' && s.h.x > 20 && s.h.z > 5 ? 48 : 0, inward: big && s.c.z > -20 ? 9 : 0 }));
    if (look === 'masonry' && s.h.y > 4 && Math.min(s.h.x, s.h.z) > 1.1 && s.h.x < 20) for (const h of ruin(s, rand)) add(look, h);
    if (s.climb && look !== 'gate') for (const h of holds(s, rand)) add(look === 'hull' ? 'iron' : look, h);
  }
  for (const [k, gs] of bins) { const [bin, look] = k.split('|'), m = new Mesh(merge(gs), matter(look)); m.castShadow = m.receiveShadow = true; (bin === 'boat' ? boat : shore).add(m); }
  return { shore, boat };
}
/** "A banner, which, whirling round, ran on so rapidly": blank, torn, carried by no one. */
function banner(): { g: Group; tick: (s: number) => void } {
  const g = new Group(), m = new MeshStandardNodeMaterial({ roughness: 0.9, side: 2 }), p = positionGeometry as any, w: any = sin(p.x.mul(1.5).add(U.time.mul(-9))).mul(p.x.mul(0.13)); // eslint-disable-line @typescript-eslint/no-explicit-any
  m.colorNode = vec3(0.62, 0.60, 0.54); m.emissiveNode = vec3(0.05, 0.05, 0.047); const lift: any = sin(p.x.mul(0.9).add(U.time.mul(-7))).mul(p.x.mul(0.06)); m.positionNode = p.add(vec3(float(0), lift, w)); // eslint-disable-line @typescript-eslint/no-explicit-any
  m.opacityNode = step(sin(p.y.mul(7)).mul(0.45).add(sin(p.y.mul(17)).mul(0.25)).add(p.x), float(8.2)); m.alphaTest = 0.5;
  const cloth = new Mesh(sheet(44, 10, (u, v) => [u * 9, 9.6 - v * 3.8 * (1 - u * 0.25), 0]), m); cloth.rotation.y = -Math.PI / 2;
  const pole = new Mesh(merge([finish(tube([[0, 0.4, 0, 0.07], [0, 6, 0.1, 0.09], [0, 10.4, 0, 0.05]], 6))]), matter('bone')); cloth.castShadow = true; g.add(cloth, pole);
  return { g, tick: s => { const a = new Vector3(); g.rotation.y = ring(s, 0, a); g.position.copy(a); g.rotation.z = Math.sin(s * 0.4) * 0.06; g.rotation.x = -0.12; } };
}
const world = (rand: () => number): Object3D => {
  const root = new Group(), shore = new Group(), above = new Group(), plain = new Group(), ferry = new Group(); root.add(shore, ferry); shore.add(above, plain);
  const { shore: built, boat } = masonry(rand), swing = hung(); shore.add(built); above.add(canyon(), portal(rand), swing.doors); boat.add(swing.yard); plain.add(land(rand));
  const flag = banner(), wasps = hornets(1500, rand), run = runners(7000, rand); const lost = runners(900, rand, true); plain.add(...run.o, ...lost.o, wasps, flag.g);

  const spots: [number, number, number, number, number][] = [], b = PLAN.bank, clear = (x: number, z: number) => x > -75 && x < -45 && z < -272;
  for (let i = 0; i < 900; i++) { const x = b.x0 + 4 + rand() * (b.x1 - b.x0 - 8), z = b.z0 + 0.8 + rand() ** 1.7 * 40; if (!clear(x, z)) spots.push([x, b.y, z, (rand() - 0.5) * 1.6, -1]); }
  for (let i = 0; i < 260; i++) { const x = b.x0 + 4 + rand() * (b.x1 - b.x0 - 8); if (!clear(x, -300)) spots.push([x, b.y, b.z0 + 0.4, (rand() - 0.5) * 0.4, rand()]); }
  for (let i = 0; i < 26; i++) spots.push([-25 + rand() * 18, -42.5, -249.5 + rand() * 4, (rand() - 0.5) * 2, -1]);
  const crowd = waiting(spots, rand); plain.add(...crowd.o);
  // Passengers, pressed against the ribs, out of the fight.
  const seats: typeof spots = []; for (let i = 0; i < 150; i++) { const s = rand() < 0.5 ? -1 : 1; seats.push([H.x + s * (H.half - 0.15 - rand() * 0.7), H.deck, H.z1 - 1 - rand() * 42, s * Math.PI / 2 + (rand() - 0.5) * 1.6, -1]); }
  const crew = waiting(seats, rand), old = ferryman(), rocks = drift(rand), sea = water(); ferry.add(boat, barge(rand), ...crew.o, old.g); root.add(sea, rocks.o);
  // He who made the great refusal: seated, back turned, unnamed.
  { const c = hooded({ bow: 1.5, seed: 21, arms: false }); c.scale(1.45, 1.3, 1.6); const s = new Mesh(c, matter('bone')); s.castShadow = true; s.position.set(-53, -10.02, -138); s.rotation.y = 1.1; plain.add(s); }
  const dome = lid(U.time, RU.flash, gate.mood.fog); root.add(dome); const back = new PointLight(0xff5a30, 1500, 90, 1.5); back.position.set(0, 50, -44); above.add(back); const verm = new HemisphereLight(0xff3010, 0x5a0a04, 0); root.add(verm);

  // Wasps settling where the player will be if they do not move: one swarm for each strike the sim has called.
  const sting = new MeshStandardNodeMaterial({ color: 0x1a1206, emissive: 0x8a4a10, emissiveIntensity: 0.9 }), swarm = Array.from({ length: 3 }, () => { const m = new Mesh(merge(Array.from({ length: 260 }, () => { const t = new TetrahedronGeometry(0.009 + rand() * 0.009), a = rand() * 6.28, r = 2.3 * Math.sqrt(rand()); t.scale(0.7, 0.7, 2.2); t.rotateY(a); t.translate(Math.cos(a) * r, rand() * 0.9, Math.sin(a) * r); return finish(t); })), sting); m.visible = false; m.frustumCulled = false; root.add(m); return m; });

  const eye = new Vector3(0, 10, 160), dir = new Vector3(0, 0, -1), hero = new Vector3(); let quiet = 0, near = 0, offset = 150, clock = 0, runS = RING * 0.12;
  dome.onBeforeRender = (_r, _s, c: Camera) => { eye.setFromMatrixPosition(c.matrixWorld); dir.set(0, 0, -1).transformDirection(c.matrixWorld); };
  const jambs: Object3D[] = []; above.traverse(o => { if (o.name === 'jamb') jambs.push(o); });
  const tick: Tick = (_t, dt, sim, scene) => {
    clock += dt; swing.tick(sim); const id = scene?.id ?? '', at = scene ? scene.shot + scene.u : 0, P = sim?.player.p ?? eye;
    // The banner leads, the crowd follows at its pace; in the scene it passes on its line.
    runS = (runS + SPEED * dt) % RING; if (id === 'gate.neutrals' && scene!.shot === 6) runS = 112 + 58 * scene!.u; U.run.value = runS; U.lost.value = (U.lost.value as number + SPEED * 0.8 * dt) % 190; U.time.value = clock; RU.time.value = clock; flag.tick(runS);
    hero.set(P.x, P.y + 0.9, P.z); if (scene) hero.copy(eye); U.eye.value.copy(eye); U.hero.value.copy(hero);
    // The barge is still in the sim. Once Dante is aboard, everything that is not the barge begins to pass.
    const swoon = id === 'gate.swoon', ferrying = swoon || !scene && P.z < -326, tr0 = RU.travel.value as number; if (!ferrying) rideT = 0; else rideT += dt; if (swoon && tr0 < 340) RU.travel.value = 340;
    const tr = RU.travel.value = ferrying ? (RU.travel.value as number) + Math.min(1, rideT / 7) ** 2 * 9 * dt : 0; shore.position.z = tr; shore.position.y = -tr * 0.02; shore.visible = tr < 330;
    // He comes out of the dark while he is being described, and is there by the time he speaks.
    const seen = sim?.seenScenes.has('gate.charon') || swoon, far = seen ? 0 : id === 'gate.charon' ? 130 * Math.max(0, 1 - at / 2) ** 1.4 : 130; offset = Math.abs(far - offset) > 60 ? far : offset + (far - offset) * Math.min(1, dt * 3); ferry.position.z = -offset; ferry.visible = eye.z < -200;
    let blow: Blow | null = null, w = 0; for (const s of scene ? [] : sim?.strikes ?? []) { const u = s.t / s.dur; if (P.z < -326) blow = { x: s.p.x, y: s.p.y, z: s.p.z, u }; else if (w < 3) { const m = swarm[w++], r = s.r / 2.3 * (1.8 - 0.8 * u); m.visible = true; m.position.set(s.p.x, s.p.y + (1 - u) * 5, s.p.z); m.scale.set(r, 1 + (1 - u) * 3, r); m.rotation.y = clock * 9; } } for (; w < 3; w++) swarm[w].visible = false;
    near += ((ferry.visible ? 1 : 0) - near) * Math.min(1, dt * 2); quiet += ((swoon && at > 1 ? 1 : 0) - quiet) * Math.min(1, dt); old.tick(clock, dt, near, quiet, blow); rocks.tick(); dome.position.copy(eye);
    const quake = swoon ? smooth(at, 2, 2.5) * (1 - smooth(at, 4.3, 5) * 0.7) : 0, f = RU.flash.value = swoon ? smooth(at, 2.9, 3.6) * (1 - smooth(at, 4.2, 5) * 0.8) : 0; verm.intensity = f * 5; const q = quake * 0.14; root.position.set(Math.sin(clock * 41) * q, Math.sin(clock * 53) * q * 0.7, 0);
    // The bodies in the jambs are all on the outer face.
    for (const o of jambs) o.visible = eye.z > 2;
    above.visible = eye.z > -262; plain.visible = eye.z < 70 && shore.visible; if (eye.z < -190 && shore.visible) crowd.tick(eye, dir); else for (const o of crowd.o) o.visible = false; if (eye.z < -200) crew.tick(eye, dir); if (eye.z < -120 && eye.z > -300) lost.tick(eye, dir); else for (const o of lost.o) o.visible = false; const ringing = wasps.visible = flag.g.visible = eye.z > -300 && eye.z < 8; if (ringing) run.tick(eye, dir); else for (const o of run.o) o.visible = false; sea.visible = eye.z < 8; rocks.o.visible = eye.z < -170;
  };
  let rideT = 0; root.userData.tick = tick;
  return root;
};
const props: PropSet = { 'gate.world': world };
export default props;
