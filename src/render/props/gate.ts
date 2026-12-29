import { Group, HemisphereLight, Mesh, MeshStandardNodeMaterial, Vector3, type BufferGeometry, type Camera, type Object3D } from 'three/webgpu';
import { float, positionGeometry, sin, step, vec3 } from 'three/tsl';
import type { PropSet } from './types.ts';
import type { Sim } from '../../sim/sim.ts';
import { PLAN } from '../../levels/gate.ts';
import gate from '../../levels/gate.ts';
import { holds, finish, merge, ruin, sheet, stone, tube } from './gate/shape.ts';
import { matter } from './gate/matter.ts';
import { hornets, ring, RING, runners, SPEED, U, waiting } from './gate/crowd.ts';
import { portal } from './gate/portal.ts';
import { barge, drift, ferryman, RU, water } from './gate/river.ts';
import { canyon, land, lid } from './gate/land.ts';
import { posed, wretch } from './gate/bodies.ts';

const H = PLAN.boat;
/** Solids, merged by look and by stretch of the level so what is behind you is culled. */
function masonry(rand: () => number): { shore: Group; boat: Group } {
  const shore = new Group(), boat = new Group(), bins = new Map<string, BufferGeometry[]>();
  for (const s of gate.solids) {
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
  const { shore: built, boat } = masonry(rand); shore.add(built); above.add(canyon(), portal(rand)); plain.add(land(rand));
  const flag = banner(), wasps = hornets(1500, rand), run = runners(8500, rand); plain.add(...run.o, wasps, flag.g);

  const spots: [number, number, number, number, number][] = [], b = PLAN.bank, clear = (x: number, z: number) => x > -75 && x < -45 && z < -272;
  for (let i = 0; i < 900; i++) { const x = b.x0 + 4 + rand() * (b.x1 - b.x0 - 8), z = b.z0 + 0.8 + rand() ** 1.7 * 40; if (!clear(x, z)) spots.push([x, b.y, z, (rand() - 0.5) * 1.6, -1]); }
  for (let i = 0; i < 260; i++) { const x = b.x0 + 4 + rand() * (b.x1 - b.x0 - 8); if (!clear(x, -300)) spots.push([x, b.y, b.z0 + 0.4, (rand() - 0.5) * 0.4, rand()]); }
  for (let i = 0; i < 26; i++) spots.push([-104 + rand() * 16, -42.5, -251.5 + rand() * 4, (rand() - 0.5) * 2, -1]);
  const crowd = waiting(spots, rand); plain.add(crowd);
  // Passengers, pressed against the ribs, out of the fight.
  const seats: typeof spots = []; for (let i = 0; i < 150; i++) { const s = rand() < 0.5 ? -1 : 1; seats.push([H.x + s * (H.half - 0.15 - rand() * 0.7), H.deck, H.z1 - 1 - rand() * 42, s * Math.PI / 2 + (rand() - 0.5) * 1.6, -1]); }
  const crew = waiting(seats, rand), old = ferryman(), rocks = drift(rand), sea = water(); ferry.add(boat, barge(rand), crew, old.g); root.add(sea, rocks.o);
  // He who made the great refusal: seated, back turned, unnamed.
  { const s = new Mesh(finish(posed(wretch(), () => 0.5)), matter('bone')); s.position.set(-53.2, -10.35, -138.4); s.rotation.set(-0.35, 0.9, 0); plain.add(s); }
  const dome = lid(U.time, RU.flash, gate.mood.fog); root.add(dome); const verm = new HemisphereLight(0xff3010, 0x5a0a04, 0); root.add(verm);

  // The camera is the one thing a prop can always see. Sim, when it is given, only sharpens the timing.
  const eye = new Vector3(0, 10, 160), dir = new Vector3(), hero = new Vector3(); let aboard = 0, quiet = 0, near = 0, offset = 150, clock = 0, runS = RING * 0.12, scene = '', sceneT = 0;
  dome.onBeforeRender = (_r, _s, c: Camera) => { eye.setFromMatrixPosition(c.matrixWorld); dir.set(0, 0, -1).transformDirection(c.matrixWorld); };
  root.userData.tick = (_t: number, dt: number, sim?: Sim) => {
    clock += dt; const cut = sim?.cutscene ?? '';
    if (cut !== scene) { scene = cut; sceneT = 0; if (cut === 'gate.neutrals') runS = RING - 300; } sceneT += dt;
    // The current carries the crowd at one speed; the banner leads it.
    runS = (runS + SPEED * dt) % RING; U.run.value = runS; U.time.value = clock; RU.time.value = clock; flag.tick(runS);
    U.eye.value.copy(eye); hero.copy(eye).addScaledVector(dir, 4.6); hero.y -= 1; if (sim && !cut) hero.copy(sim.player.p as Vector3); U.hero.value.copy(hero);
    const onBoat = eye.z < -314 && eye.y < -15 && !(cut === 'gate.charon'), port = eye.x < -80 && eye.z < -312 && eye.y > -50 && eye.y < -38 && (cut === 'gate.swoon' || !cut && !sim && eye.x < -88);
    aboard = onBoat ? aboard + dt : eye.z > -300 ? 0 : aboard; const v = Math.min(1, aboard / 7) ** 2; RU.travel.value = aboard ? (RU.travel.value as number) + v * 9 * dt : 0;
    const tr = RU.travel.value as number; shore.position.z = tr; shore.position.y = -tr * 0.02; shore.visible = tr < 330;
    // He comes out of the dark as you reach the margin, and is there by the time he speaks.
    if (eye.z < -268 && eye.y > -40 || onBoat) offset *= Math.exp(-dt * (onBoat ? 30 : 0.42)); else if (eye.z > -240) offset = 150; if (offset < 0.05) offset = 0; ferry.position.z = -offset; ferry.visible = eye.z < -200;
    near += ((ferry.visible ? 1 : 0) - near) * Math.min(1, dt * 2); quiet += ((port || (RU.flash.value as number) > 0.05 ? 1 : 0) - quiet) * Math.min(1, dt); old.tick(clock, dt, near, quiet); rocks.tick(); dome.position.copy(eye);
    const f = RU.flash.value as number; RU.flash.value = port ? Math.min(1, f + dt * (0.3 + f)) : Math.max(0, f - dt * 0.12); verm.intensity = f * f * 9; const q = f * 0.16; root.position.set(Math.sin(clock * 41) * q, Math.sin(clock * 53) * q * 0.7, 0);
    above.visible = eye.z > -262; plain.visible = eye.z < 70 && shore.visible; crowd.visible = eye.z < -190; const ringSeen = wasps.visible = flag.g.visible = eye.z > -300 && eye.z < 8; if (ringSeen) run.tick(eye, dir); else for (const o of run.o) o.visible = false; sea.visible = rocks.o.visible = eye.z < -170;
  };
  return root;
};
const props: PropSet = { 'gate.world': world };
export default props;
