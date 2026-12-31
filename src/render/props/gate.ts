import { launch } from '../../launch.ts';
import { BoxGeometry, type DirectionalLight, Group, HemisphereLight, type Light, Mesh, MeshStandardNodeMaterial, PointLight, TetrahedronGeometry, Vector2, Vector3, type BufferGeometry, type Camera, type Object3D } from 'three/webgpu';
import { float, positionGeometry, sin, step, vec3 } from 'three/tsl';
import type { PropSet, Tick } from './types.ts';
import type { Sim } from '../../sim/sim.ts';
import { BARS, PLAN, YARDS } from '../../levels/gate.ts';
import gate from '../../levels/gate.ts';
import { ACROSS, BANNER, CHARON, CHEST, FOLDED, LAND, OAR, OAR2, READ, SWOON, UNREAD } from '../../story/gate.ts';
import { holds, finish, merge, sheet, stone, tube } from './gate/shape.ts';
import { matter, READING } from './gate/matter.ts';
import { BRIDGE, STOPS } from '../../levels/gate/barge.ts';
import { GYRE, polar } from '../../levels/gate/gyre.ts';
import { hornets, ring, RING, runners, SPEED, U, waiting } from './gate/crowd.ts';
import { portal } from './gate/portal.ts';
import { barge, chain, drift, lantern, RU, swimmers, water } from './gate/river.ts';
import { ferryman, type Blow } from './gate/charon.ts';
import { bay, inBay } from './gate/bay.ts';
import { land, lid } from './gate/land.ts';
import { ashlar, ground, Mason, Shade, shadows } from './gate/ashlar.ts';
import { basin, cliffs, crags } from './gate/cliff.ts';
import { BAY as BAY_AT } from '../../levels/gate/shore.ts';
import { hooded } from './gate/bodies.ts';
import { Copies, has, stood } from './pieces.ts';
import { ship } from './gate/ship.ts';

const H = PLAN.boat, smooth = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const AFLOAT = new Set(gate.movers.filter(m => m.id.startsWith('sail')).map(m => m.solid)), HUNG = new Map([...gate.movers.filter(m => !AFLOAT.has(m.solid) && !m.id.startsWith('hulk')).map(m => [m.solid, m.id] as const), [YARDS.lashed, 'lashed'], [YARDS.stub, 'stub'], [YARDS.ladder, 'ladder']]);
/** Drawn by `gate/bay.ts`. */
const BAY = new Set([BARS, ...gate.movers.filter(m => m.id.startsWith('hulk')).map(m => m.solid)]);
/** The leaves of the doors and the loose yard: each with its chains, following the sim. */
function hung(): { doors: Group; yard: Group; aboard: Group; tick: (sim: Sim | null) => void } {
  const doors = new Group(), yard = new Group(), aboard = new Group(), parts = new Map<string, Mesh>();
  for (const s of gate.solids) {
    const id = HUNG.get(s.id); if (!id) continue; const wood = id === 'yard' || id === 'lashed' || id === 'stub', top = s.c.y + s.h.y, up = wood ? 19 : 11.4, gs = [stone(s, wood ? 'hull' : 'iron')], links: BufferGeometry[] = [];
    if (wood) gs.push(tube([[s.c.x, top - 0.35, s.c.z - 5.5, 0.12], [s.c.x + 0.1, top - 0.3, s.c.z, 0.34], [s.c.x, top - 0.3, s.c.z + 6.2, 0.1]], 7));
    if (id !== 'ladder') for (const x of [-1, 1]) for (const z of wood ? [-1, 1] : [0]) links.push(...chain(new Vector3(s.c.x + x * (s.h.x - 0.25), top, s.c.z + z * (s.h.z - 0.3)), new Vector3(s.c.x + x * s.h.x * 0.5, top + up, s.c.z + z * 0.5 - (wood ? 0 : 1.9)), 0.16));
    for (const [g, look] of [[gs, wood ? 'hull' : 'iron'], [links, 'iron']] as const) { if (!g.length) continue; const m = new Mesh(merge([...g]), matter(look)), o = parts.get(s.id) ?? new Mesh(); m.castShadow = m.receiveShadow = true; o.add(m); parts.set(s.id, o); (AFLOAT.has(s.id) ? aboard : wood ? yard : doors).add(o); }
  }
  const home = new Map(gate.solids.map(s => [s.id, s.c]));
  return { doors, yard, aboard, tick: sim => { if (sim) for (const [i, o] of parts) o.visible = !sim.hidden.has(i); for (const m of sim?.movers ?? []) { const o = parts.get(m.solid), h = home.get(m.solid); if (o && h && !AFLOAT.has(m.solid)) o.position.set(m.c.x - h.x, m.c.y - h.y, m.c.z - h.z); } } };
}
/** Everything that stands still and is seen as what it is. */
const FAST = gate.solids.filter(s => !s.id.startsWith('ward') && !HUNG.has(s.id) && !BAY.has(s.id) && !s.id.startsWith('hull'));
const stretch = (s: { c: { x: number; z: number } }) => s.c.z > 40 ? 'a' : s.c.z > -20 ? 'b' : s.c.x < -178 ? 'g' : s.c.z < -400 ? 'f' : s.c.z < -195 ? 'e' : s.c.x > 38 ? 'c' : 'd';
/** Solids, merged by look and by stretch of the level so what is behind you is culled. */
function masonry(rand: () => number): { shore: Group; boat: Group; rock: ReturnType<typeof crags> } {
  const shore = new Group(), boat = new Group(), bins = new Map<string, BufferGeometry[]>(), boards = new Mason(new Shade([]));
  // The road and the Gate are laid stone by stone (ashlar.ts), in three stretches.
  const shade = new Shade(FAST.filter(s => !(s.id.startsWith('rock') && s.c.z > -20))), laid = new Map<string, Mason>(), mason = (k: string) => { let m = laid.get(k); if (!m) laid.set(k, m = new Mason(shade)); return m; };
  for (const s of gate.solids) {
    if (s.id.startsWith('ward') || HUNG.has(s.id) || BAY.has(s.id) || s.id.startsWith('rock') && s.h.x > 30 && s.c.z > -20 /* the cliffs' own: cliff.ts */) continue;
    if (/^(masonry|gate|bone)/.test(s.id)) {
      const own = s.id.startsWith('gate'), words = own && s.h.x > 25, m = mason(own ? 'gate|b' : `masonry|${stretch(s)}`), wide = s.h.x > 20 && s.h.z > 5;
      m.lay(s, words ? { course: 2.38, long: 7.6, rough: 0.35, gone: 0, rows: [0.56, 0.98, ...Array.from({ length: 10 }, () => 2.38)] } : own ? { course: 2.1, long: 3.4, fine: 60, gone: 0.006 } : { course: 0.95, long: 1.9, fine: s.c.z > 40 || s.c.z < -20 ? 14 : 24, drop: s.c.z > -20 && (wide || s.c.z > 40 && s.h.y > 3.5) ? 40 : 0, gone: s.climb ? 0 : s.c.z < -20 ? 0.075 : 0.03, ruined: !s.climb && s.c.z < -20 });
      // What has fallen from a ruin lies at its foot in the river, clear of all that sails.
      if (!own && s.c.z < -296 && s.c.y - s.h.y < PLAN.water) for (let i = 0, n = Math.round((s.h.x + s.h.z) * 2.2); i < n; i++) {
        const e = rand() * 4, u = rand() * 2 - 1, d = 0.2 + rand() ** 2 * 2.6, x = s.c.x + (e < 2 ? u * s.h.x : (e < 3 ? 1 : -1) * (s.h.x + d)), z = s.c.z + (e < 2 ? (e < 1 ? 1 : -1) * (s.h.z + d) : u * s.h.z), r = Math.hypot(x - BAY_AT.x, z - BAY_AT.z), k = 1.15 - d * 0.22; if (Math.abs(x - H.x) < 17 || r > 14 && r < 26) continue;
        const hy = (0.3 + rand() * 0.4) * k, y = PLAN.water - 0.35 + rand() * 1.3 * k; m.lay({ id: 'fallen', c: { x, y, z }, h: { x: (0.5 + rand() * 0.6) * k, y: hy, z: (0.4 + rand() * 0.4) * k }, yaw: rand() * 6 } as typeof s, { course: 3, long: 4, rough: 1.5, gone: 0 });
      }
      if (s.climb && !own) for (const h of holds(s, rand)) m.take(h); continue;
    }
    const wood = s.id.startsWith('hull') && s.h.y > 0.9 && !(s.h.x > 12 && s.h.y < 4); if (wood) boards.lay(s, { course: 0.42, long: 3.6, rough: 0.3, gone: 0.004, fine: 60, skip: [4] });
    const look = s.id.split('.')[0], hull = look === 'hull', big = look === 'rock' && s.h.x > 30, k = hull ? 'boat' : stretch(s);
    const add = (n: string, g: BufferGeometry) => { const q = `${k}|${n}`; if (!bins.has(q)) bins.set(q, []); bins.get(q)!.push(g); };
    add(look, stone(s, look, { drop: k === 'a' && s.h.y * 2 > 7 ? 48 : k === 'b' && look === 'masonry' && s.h.x > 20 && s.h.z > 5 ? 48 : 0, inward: big && s.c.z > -20 ? 9 : 0, inset: look === 'rock' ? 0.8 : wood ? 0.3 : 0 }));
    // What binds a mast that is built of many timbers.
    if (wood && s.h.x < 3 && s.h.y > 3) for (let y = s.c.y - s.h.y + 1.1; y < s.c.y + s.h.y - 0.3; y += 2.3) { const b = new BoxGeometry(s.h.x * 2 + 0.3, 0.24, s.h.z * 2 + 0.3); b.rotateY(s.yaw); b.translate(s.c.x, y, s.c.z); add('iron', finish(b)); }
    if (s.climb && look !== 'gate' && look !== 'rock') for (const h of holds(s, rand)) add(look === 'hull' ? 'iron' : look, h);
  }
  for (const [k, gs] of bins) { const [bin, look] = k.split('|'), m = new Mesh(merge(gs), look === 'rock' || look === 'road' ? ground(look) : matter(look)); m.castShadow = m.receiveShadow = true; m.name = `${look}|${bin}`; (bin === 'boat' ? boat : shore).add(m); }
  for (const [k, m] of laid) for (const far of [false, true]) { const o = new Mesh(m.build(far), ashlar(k.startsWith('gate') ? 'gate' : 'masonry')); o.receiveShadow = true; o.name = far ? k + '|far' : k; o.geometry.computeBoundingBox(); shore.add(o); if (!far && launch.query.has('count')) console.warn('laid', k, m.triangles); }
  const oak = new Mesh(boards.build(), ashlar('timber')); oak.receiveShadow = true; oak.name = 'timber'; boat.add(oak);
  shore.add(shadows(FAST.filter(s => !s.id.startsWith('road') && !(s.id.startsWith('rock') && s.c.z > -20 && s.h.x > 30))));
  const rocks = FAST.filter(s => s.id.startsWith('rock') && !(s.h.x > 30 && s.c.z > -20)), rock = crags(rocks, FAST); shore.add(rock.g);
  return { shore, boat, rock };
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
  const { shore: built, boat, rock } = masonry(rand), swing = hung(); shore.add(built); const walls = cliffs(), hollow = basin(); root.add(hollow.g); above.add(walls, portal(rand), swing.doors); boat.add(swing.aboard); root.add(swing.yard); plain.add(land(rand));
  const flag = banner(), wasps = hornets(1500, rand), run = runners(7000, rand); const lost = runners(900, rand, 'lost'), wheelOut = runners(2300, rand, 'out'), into = runners(960, rand, 'in'); plain.add(...run.o, ...lost.o, ...wheelOut.o, ...into.o, wasps, flag.g);

  const spots: [number, number, number, number, number][] = [], b = PLAN.bank, clear = (x: number, z: number) => x > -75 && x < -45 && z < -272;
  // They stand in knots, thick at the water and thin behind, every one of them turned to it (3.70-78).
  const knots = Array.from({ length: 34 }, () => [b.x0 + 6 + rand() * (b.x1 - b.x0 - 12), 2 + rand() ** 1.5 * 27, 3 + rand() * 6] as const); for (const [x, z, r] of [[-12, 27, 5], [-30, 22, 4], [-3, 14, 6], [18, 24, 7], [-84, 26, 5], [-97, 33, 4], [-118, 24, 6]] as const) knots.push([x, z, r], [x, z, r]);
  for (let i = 0; i < 2300; i++) { const [kx, kz, kr] = knots[Math.floor(rand() * knots.length)]!, a = rand() * 6.283, q = kr * Math.sqrt(rand()), press = i % 5 < 2, x = press ? b.x0 + 4 + rand() * (b.x1 - b.x0 - 8) : kx + Math.cos(a) * q * 1.5, z = b.z0 + Math.max(0.7, press ? 0.7 + rand() ** 2 * 9 : kz + Math.sin(a) * q); if (x > b.x0 + 3 && x < b.x1 - 3 && !clear(x, z) && !inBay(x, z)) spots.push([x, b.y, z, (rand() - 0.5) * 1.1, -1]); }
  for (let i = 0; i < 260; i++) { const x = b.x0 + 4 + rand() * (b.x1 - b.x0 - 8); if (!clear(x, -300) && !inBay(x, -300)) spots.push([x, b.y, b.z0 + 0.4, (rand() - 0.5) * 0.4, rand()]); }
  for (let i = 0; i < 26; i++) spots.push([-25 + rand() * 18, -42.5, -249.5 + rand() * 4, (rand() - 0.5) * 2, -1]);
  const crowd = waiting(spots, rand), eddy = bay(rand); root.add(eddy.g); plain.add(...crowd.o);
  // Passengers, pressed against the ribs, out of the fight.
  const seats: typeof spots = []; for (let i = 0; i < 150; i++) { const s = rand() < 0.5 ? -1 : 1; seats.push([H.x + s * (H.half - 0.15 - rand() * 0.7), H.deck, H.z1 - 1 - rand() * 42, s * Math.PI / 2 + (rand() - 0.5) * 1.6, -1]); }
  const crew = waiting(seats, rand), old = ferryman(), teeth = drift(rand), rocks = teeth.o, sea = water(teeth.feet), swim = swimmers(rand), lamp = lantern(); ferry.add(boat, barge(rand), ship(rand), ...crew.o, old.g, lamp.g); root.add(sea, rocks, ...swim.o);
  // What holds the nets up: a windlass at each of three places, and a chain drawn tight from it across the whole wheel.
  const taut = GYRE.held.map(([a, r, y], i) => { const p = polar(a, r, y), n = gate.solids.find(s => s.id === gate.movers.find(m => m.id === `net${i + 1}`)!.solid)!, top = new Vector3(n.c.x, n.c.y + n.h.y + 34, n.c.z), post = new Mesh(merge([tube([[p.x, p.y - 0.3, p.z, 0.42], [p.x, p.y + 1.4, p.z, 0.3], [p.x, p.y + 3, p.z, 0.36], [p.x, p.y + 3.2, p.z, 0.1]], 8), tube([[p.x - 0.9, p.y + 1.2, p.z, 0.1], [p.x + 0.9, p.y + 1.2, p.z, 0.1]], 5)]), matter('iron')), m = new Mesh(merge(chain(new Vector3(p.x, p.y + 2.7, p.z), top, 0.3)), matter('iron')); post.castShadow = true; plain.add(post, m); return { id: `chain${i + 1}`, m }; });
  // What holds the barge to the bridge, until it is loosed.
  const snag = (['chainW', 'chainE'] as const).map((id, i) => { const s = i ? 1 : -1, z = -351.5 + STOPS[1], top = i ? new Vector3(-31, BRIDGE.pillar[2] + 0.4, z) : new Vector3(-86, BRIDGE.tower[2] + 0.4, z), m = new Mesh(merge(chain(top, new Vector3(H.x + s * (H.half + 0.6), H.deck + 0.4, z + 5), 0.26)), matter('iron')); root.add(m); return { id, m }; });
  // He who made the great refusal: bowed, back turned, unnamed.
  const carved = (name: string, at: [number, number, number], h: number, yaw: number) => plain.add(new Copies(name, [stood(name, at, [h * 0.46, h, h * 0.38], yaw)], { tint: [0.74, 0.78, 0.84], grey: 0.7, grain: 2.4, open: true }, 26));
  const grown = has('shade-a', 'shade-b', 'mourner-a', 'mourner-b'); if (grown) carved('shade-b', [-53, -10.02, -138], 2.25, 1.1 + Math.PI); else { const c = hooded({ bow: 1.5, seed: 21, arms: false }); c.scale(1.45, 1.3, 1.6); const s = new Mesh(c, matter('bone')); s.castShadow = true; s.position.set(-53, -10.02, -138); s.rotation.y = 1.1; plain.add(s); }
  // And one that runs with the crowd, a head and shoulders over it, its wings folded round it like a coat: seen once, as he is named.
  const folded = hooded({ bow: 0.7, seed: 44, arms: false }); folded.scale(1.9, 3.5, 1.9); const coat = new Mesh(folded, matter('bone')); coat.visible = false; plain.add(coat);
  // Angels who took no side: three, backs turned, on the pinnacle over the wheel.
  for (const i of [-1, 0, 1]) { if (grown) { const p = polar(93, 88.4, -18); carved(['mourner-a', 'shade-b', 'mourner-b'][i + 1]!, [p.x + i * 1.6, p.y - 0.04, p.z], i ? 2.9 : 3.4, i * 0.2); continue; } const c = hooded({ bow: 0.35 + Math.abs(i) * 0.2, seed: 40 + i, arms: false }), s = new Mesh(c, matter('bone')), p = polar(93, 88.4, -18); c.scale(1.5, i ? 2.3 : 2.7, 1.5); s.castShadow = true; s.position.set(p.x + i * 1.5, p.y, p.z); s.rotation.y = Math.PI + i * 0.2; plain.add(s); }
  const dome = lid(U.time, RU.flash, gate.mood.fog); root.add(dome); const back = new PointLight(0xff5a30, 2100, 110, 1.5); back.position.set(0, 20, -30); above.add(back); const verm = new HemisphereLight(0xff3010, 0x5a0a04, 0); root.add(verm);

  // Wasps settling where the player will be if they do not move: one swarm for each strike the sim has called.
  const sting = new MeshStandardNodeMaterial({ color: 0x1a1206, emissive: 0x8a4a10, emissiveIntensity: 0.9 }), swarm = Array.from({ length: 3 }, () => { const m = new Mesh(merge(Array.from({ length: 260 }, () => { const t = new TetrahedronGeometry(0.009 + rand() * 0.009), a = rand() * 6.28, r = 2.3 * Math.sqrt(rand()); t.scale(0.7, 0.7, 2.2); t.rotateY(a); t.translate(Math.cos(a) * r, rand() * 0.9, Math.sin(a) * r); return finish(t); })), sting); m.visible = false; m.frustumCulled = false; root.add(m); return m; });

  const flat = new Vector2(), eye = new Vector3(0, 10, 160), dir = new Vector3(0, 0, -1), hero = new Vector3(), local = new Vector3(), sky: [Light, number][] = [], home = gate.solids.find(s => s.id === gate.movers.find(m => m.id === 'sail0')!.solid)!.c.z; const quiet: [number, number] = [0, 0], walk = new Vector3(); let near = 0, offset = 150, clock = 0, late = 0, last = 0, dark = 0, runS = RING * 0.12;
  dome.onBeforeRender = (_r, _s, c: Camera) => { eye.setFromMatrixPosition(c.matrixWorld); dir.set(0, 0, -1).transformDirection(c.matrixWorld); };
  const jambs: Object3D[] = []; above.traverse(o => { if (o.name === 'jamb') jambs.push(o); });
  const tick: Tick = (_t, dt, sim, scene) => {
    if (scene?.eye && scene.look) { eye.copy(scene.eye); dir.copy(scene.look).sub(eye).normalize(); }
    clock += dt; swing.tick(sim); const id = scene?.id ?? '', at = scene ? scene.shot + scene.u : 0, P = sim?.player.p ?? eye;
    // The banner leads, the crowd follows at its pace; in the scene it passes on its line.
    runS = (runS + SPEED * dt) % RING; if (id === 'gate.neutrals' && scene!.shot === BANNER) runS = 112 + 58 * scene!.u; U.run.value = runS; U.lost.value = (U.lost.value as number + SPEED * 0.8 * dt) % 190; for (const [u, w] of [[U.out, GYRE.outer], [U.in, GYRE.inner]] as const) u.value = ((u.value as number) + (w === GYRE.outer ? 1 : -1) * SPEED * dt * 2 / (w.r0 + w.r1)) % (Math.PI * 2); U.time.value = clock; RU.time.value = clock; flag.tick(runS);
    hero.set(P.x, P.y + 0.9, P.z); if (scene) hero.copy(eye); U.eye.value.copy(eye); U.hero.value.copy(hero);
    // The barge sails in the sim. Between two ticks it is drawn where it will be, on the same count of time as the player is, or the deck would shake underfoot.
    const swoon = id === 'gate.swoon', hull = sim?.movers.find(m => m.id === 'sail0'), t0 = sim?.tick ?? 0; if (hull) late = Math.min(1 / 60, Math.max(0, late + (scene ? 0 : dt) - (t0 - last) / 60)); last = t0;
    const a = scene ? 1 : late * 60, ship = swoon ? STOPS[3] : hull ? hull.prev.z + (hull.c.z - hull.prev.z) * a - home : 0; RU.ship.value = ship; eddy.g.visible = eye.z < -190 && shore.visible; eddy.tick(sim, a, dt, !!scene); RU.way.value = Math.min(1, Math.abs(hull?.vel.z ?? 0) / 4);
    shore.visible = eye.z > -690; for (const c of taut) c.m.visible = !sim?.fired.has(c.id); for (const c of snag) c.m.visible = !sim?.fired.has(c.id) && eye.z < -300;
    // The wind takes the lantern in mid-leg, and the light goes out of the whole river until somebody lights it again.
    const out = !!sim?.fired.has('free') && !sim.fired.has('lantern') && ship < STOPS[1] - 28; dark += ((out ? 1 : 0) - dark) * Math.min(1, dt * (out ? 1.6 : 3)); lamp.tick(clock, 1 - dark); if (!sky.length) { let o: Object3D | null = root; while (o?.parent) o = o.parent; const far: Object3D[] = []; o?.traverse(q => { if (q.userData.common) far.push(q); }); for (const i of [0, 3]) if (far[i]) far[i].visible = false; /* The shared pit and its walkers: this hollow has walls of its own (cliff.ts). */ o?.traverse(q => { const l = q as Light; if (l !== verm && ((l as DirectionalLight).isDirectionalLight || (l as HemisphereLight).isHemisphereLight)) sky.push([l, l.intensity]); }); } for (const [l, full] of sky) l.intensity = full * (1 - dark * 0.85);
    // He comes out of the dark while he is being described, and is there by the time he speaks.
    const seen = sim?.seenScenes.has('gate.charon') || swoon, far = seen ? 0 : id === 'gate.charon' ? 130 * Math.max(0, 1 - Math.max(0, at - CHARON.comes) / 1.4) ** 1.4 : 130; offset = Math.abs(far - offset) > 60 ? far : offset + (far - offset) * Math.min(1, dt * 3); ferry.position.z = ship - offset; RU.hull.value = U.hull.value = ferry.position.z; RU.eye.value.set(eye.x, Math.min(eye.z, -310)); ferry.visible = eye.z < -200;
    let blow: Blow | null = null, w = 0; for (const s of scene ? [] : sim?.strikes ?? []) { const u = s.t / s.dur; if (P.z < -326) blow = { x: s.p.x, y: s.p.y, z: s.p.z, u }; else if (w < 3) { const m = swarm[w++], r = s.r / 2.3 * (1.8 - 0.8 * u); m.visible = true; m.position.set(s.p.x, s.p.y + (1 - u) * 5, s.p.z); m.scale.set(r, 1 + (1 - u) * 3, r); m.rotation.y = clock * 9; } } for (; w < 3; w++) swarm[w].visible = false;
    if (id === 'gate.charon' && scene!.shot === CHARON.strikes) { const i = scene!.u < 0.44 ? 0 : 1, from = i ? 0.46 : 0.06, u = (scene!.u - from) / (LAND[i] - from); if (u > 0 && u < 1) blow = { ...(i ? OAR2 : OAR), u }; }
    near += ((ferry.visible ? 1 : 0) - near) * Math.min(1, dt * 2); if (id === 'gate.charon' && scene!.shot === CHARON.holds) blow = { ...ACROSS, u: Math.min(1, scene!.u / 0.3), held: true }; if (swoon && at > SWOON.oar[0] && at < SWOON.oar[1] + 1) blow = { ...CHEST, u: Math.min(1, at / 0.24), held: true };
    for (const i of [0, 1] as const) quiet[i] = swoon ? smooth(at, SWOON.eyes[i], SWOON.eyes[i] + 0.09) : 0; old.tick(clock, dt, near, quiet, blow); dome.position.copy(eye);
    const quake = swoon ? smooth(at, SWOON.quake, SWOON.quake + 0.5) * (1 - smooth(at, SWOON.quake + 2, SWOON.quake + 3) * 0.7) : 0, f = RU.flash.value = swoon ? smooth(at, SWOON.quake + 0.9, SWOON.quake + 1.6) * (1 - smooth(at, SWOON.quake + 2.2, SWOON.quake + 3) * 0.8) : 0; verm.intensity = f * 5; const q = quake * 0.14; root.position.set(Math.sin(clock * 41) * q, Math.sin(clock * 53) * q * 0.7, 0);
    // The writing is dark, and lights as it is read aloud; and goes out behind them.
    if (id === 'gate.inscription') { let r = 0; for (const [k, [a, b]] of Object.entries(READ)) if (scene!.shot >= +k) r = a - 1 + (b - a + 1) * (scene!.shot > +k ? 1 : Math.min(1, scene!.u / 0.8)); READING.read.value = r; READING.sunk.value = 0; READING.out.value = scene!.shot === UNREAD ? smooth(scene!.u, 0.3, 0.95) : 0; } else { READING.read.value = 99; READING.out.value = 0; READING.sunk.value = sim?.seenScenes.has('gate.inscription') ? 1 : 0; READING.hand.value.set(P.x, P.y + 1.2, P.z); }
    coat.visible = id === 'gate.neutrals' && scene!.shot === FOLDED; if (coat.visible) { const u = scene!.u, s = 156 + 40 * u; coat.rotation.y = ring(s, 3.4, walk); coat.position.copy(walk); coat.position.y += 0.05 + Math.abs(Math.sin(clock * 5)) * 0.09; coat.rotation.z = Math.sin(clock * 5) * 0.03; }
    // The bodies in the jambs are all on the outer face.
    for (const o of jambs) o.visible = eye.z > 2;
    // What lies past the Gate is not seen from before it, nor the road from below.
    for (const o of built.children) { const k = o.name.split('|')[1]; if (!k) continue; o.visible = k === 'a' || k === 'b' ? eye.z > -262 : eye.z < 24 && (k !== 'c' && k !== 'd' && k !== 'g' || eye.z > -345); const g = (o as Mesh).geometry.boundingBox; if (g && /^(gate|masonry)/.test(o.name)) o.visible &&= g.distanceToPoint(eye) > 42 === o.name.endsWith('|far'); }
    hollow.g.visible = eye.z < 6; if (hollow.g.visible) hollow.share(eye.x, eye.z, flat.set(dir.x, dir.z).normalize(), 0.35);
    if (shore.visible) rock.share(eye.x, eye.z, flat.set(dir.x, dir.z).normalize(), 0.35);
    above.visible = eye.z > -262; if (above.visible) walls.share(eye.x, eye.y, eye.z, flat.set(dir.x, dir.z).normalize(), 0.35); plain.visible = eye.z < 70 && eye.y < 40 && shore.visible; if (eye.z < -190 && shore.visible) crowd.tick(eye, dir); else for (const o of crowd.o) o.visible = false; if (eye.z < -200) crew.tick(local.copy(eye).setZ(eye.z - ferry.position.z), dir); if (eye.z < -120 && eye.z > -300) lost.tick(eye, dir); else for (const o of lost.o) o.visible = false; const ringing = wasps.visible = flag.g.visible = eye.z > -300 && eye.z < 8; if (ringing) run.tick(eye, dir); else for (const o of run.o) o.visible = false; for (const w of [wheelOut, into]) if (ringing && eye.x < -95) w.tick(eye, dir); else for (const o of w.o) o.visible = false; sea.visible = eye.z < 8; if (eye.z < -240) swim.tick(eye, dir); else for (const o of swim.o) o.visible = false; rocks.visible = eye.z < -170;
  };
  root.userData.tick = tick;
  return root;
};
const props: PropSet = { 'gate.world': world };
export default props;
