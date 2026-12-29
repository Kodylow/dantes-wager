import { CylinderGeometry, Group, InstancedMesh, LatheGeometry, Mesh, Object3D, PlaneGeometry, PointLight, SphereGeometry, TubeGeometry, CatmullRomCurve3, Vector2, type BufferGeometry, type Material } from 'three/webgpu';
import level, { SEA } from '../../../levels/styx.ts';
import { ID, noise, Soup, V } from './build.ts';
import { reekMat, flameMat, ironMat, mistMat, murkMat, spillMat, stoneMat, waterMat, woodMat } from './mats.ts';
import { Many } from '../../assets/crowd.ts';
import { GLOOM, MIRE, RAGE } from './souls.ts';
import { rock } from './world.ts';
import type { Cue } from './cue.ts';
import type { Sim } from '../../../sim/sim.ts';

type Rand = () => number;
/** Distance in plan from the nearest solid that stands out of the water. */
const clearOf = (x: number, z: number) => { let d = 99; for (const s of level.solids) if (s.c.y + s.h.y > -1) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(x - s.c.x) - s.h.x), Math.max(0, Math.abs(z - s.c.z) - s.h.z))); return z < -222 && z > -256 - SEA ? Math.min(d, Math.max(0, Math.abs(x - 15) - 10)) : d; };   // the last part keeps the boat's course open
const still = (g: BufferGeometry, m: Material, shadow = true) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = shadow; return o; };
export function many(g: BufferGeometry, m: Material, at: [number, number, number, number, number][], shadow = false) { const o = new InstancedMesh(g, m, at.length), d = new Object3D(); at.forEach(([x, y, z, yaw, s], i) => { d.position.set(x, y, z); d.rotation.y = yaw; d.scale.setScalar(s); d.updateMatrix(); o.setMatrixAt(i, d.matrix); }); o.castShadow = shadow; o.receiveShadow = true; o.computeBoundingSphere(); if (o.boundingSphere) o.boundingSphere.radius += 3; return o; }

export function flame(h: number): Mesh { const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14; p.push(new Vector2((0.25 + 0.75 * Math.sin(Math.min(1, t * 3.4) * Math.PI * 0.5)) * (1 - t) ** 0.85 * 0.46, t * 1.5)); } const m = new Mesh(new LatheGeometry(p, 12), flameMat); m.scale.set(h * 0.42, h / 1.5, h * 0.42); m.renderOrder = 3; return m; }

export function marsh(r: Rand, cue: Cue): Group {
  const g = new Group();
  const water = new Mesh(new PlaneGeometry(1000, 900, 1, 1).rotateX(-Math.PI / 2), waterMat); water.position.set(0, 0, -230); water.receiveShadow = true; g.add(water);
  for (const y of [0.7, 1.7]) { const m = new Mesh(new PlaneGeometry(700, 660).rotateX(-Math.PI / 2), mistMat); m.position.set(-25, y, -215); m.renderOrder = 2; g.add(m); }

  // The malign gray shores (7.108): the wall of the circle above, and the gully the fount has cut in it.
  const cliff = new Soup();
  rock(cliff, [-62, -2, 63], [66, 118, 92], 3.4, 9, 0x716b78); rock(cliff, [-60, -2, 6], [-12.5, 96, 66], 3, 4.5, 0x78717e); rock(cliff, [13, -2, 10], [64, 88, 66], 3, 4.5, 0x78717e);
  rock(cliff, [-150, -2, -4], [-56, 84, 80], 5, 12, 0x645f6e); rock(cliff, [60, -2, -2], [170, 92, 80], 5, 12, 0x645f6e);
  rock(cliff, [-34, -2, -7], [-11, 62, 9], 2.4, 4, 0x78717e); rock(cliff, [15, -2, -9], [38, 55, 12], 2.4, 4, 0x78717e);
  g.add(still(cliff.geometry(), stoneMat));
  // The fount boils and pours itself along a gully (7.101–102).
  const path = new CatmullRomCurve3([V(-7.6, 47, 63), V(-7.8, 42.2, 56), V(-7.4, 41.4, 42), V(-6.6, 33, 35), V(-1, 31, 27), V(1.2, 30, 19), V(-1.6, 24, 13), V(-3.4, 22, 6), V(-4.4, 9, -2), V(-4.8, 0.4, -10), V(-5, 0.1, -20)]);
  const spill = still(new TubeGeometry(path, 90, 1.5, 9), spillMat); spill.scale.y = 1; g.add(spill);

  const gully = new PointLight(0xb8b4d8, 620, 75, 1.5); gully.position.set(6, 58, 26); g.add(gully);

  // Reeds, stakes and drowned rigging along the road, so the water has a scale.
  const reeds = new Soup(), junk = new Soup();
  for (let i = 0; i < 780; i++) { const x = -70 + r() * 200, z = -28 - r() * 375, d = clearOf(x, z); if (d < 1.2 || d > 13 || noise(x * 0.09, 2, z * 0.09) < 0.5) continue; for (let j = 0; j < 7; j++) { const a = V(x + r() * 1.3, -0.2, z + r() * 1.3), h = 0.7 + r() * 1.5, q = a.clone().add(V((r() - 0.5) * 0.6, h * 0.7, (r() - 0.5) * 0.6)); reeds.bar(a, q, 0.018, 0.014, 0xa3977a, 0.7 + r() * 0.5, 3); reeds.bar(q, q.clone().add(V((r() - 0.5) * 0.9, h * (r() * 0.5 - 0.12), (r() - 0.5) * 0.9)), 0.014, 0.003, 0xa3977a, 0.7, 3); } }
  g.add(still(reeds.geometry(), woodMat, false));
  // Wrecks nobody will reach: ribs, masts, rags of sail. Placed clear of every leap.
  const wreck = (x: number, z: number, yaw: number, L: number, lean: number) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), at = (l: number, y: number, w: number) => { const X = w + y * lean, Z = l; return V(x + X * c + Z * s, y - 0.6, z - X * s + Z * c); };
    for (let i = 0; i < 13; i++) for (const sd of [-1, 1]) { const t = i / 12, l = (t - 0.5) * L, w = Math.sin(Math.PI * (0.12 + t * 0.8)) * L * 0.16, h = (3 + Math.abs(t - 0.5) * 5) * (0.5 + r() * 0.6); let p = at(l, -1, sd * w * 0.6); for (let j = 1; j <= 4; j++) { const u = j / 4, q = at(l, h * u, sd * w * (0.6 + 0.5 * Math.sin(u * 2.2))); junk.bar(p, q, 0.2 - u * 0.09, 0.18 - u * 0.09, 0x6d5a4b, 0.8, 5); p = q; } }
    junk.bar(at(-L / 2, 0.2, 0), at(L / 2 + 2, 3.4, 0), 0.34, 0.16, 0x5f4d40, 0.8, 6);
    for (const l of [-L * 0.2, L * 0.16]) { const h = L * (0.5 + r() * 0.35), b = at(l, 0, 0), t = at(l + (r() - 0.5) * 3, h, 0), y1 = b.clone().lerp(t, 0.78), a = at(l, h * 0.78, -L * 0.2), e = at(l, h * 0.72, L * 0.2); junk.bar(b, t, 0.26, 0.1, 0x6d5a4b, 0.8, 6); a.x += y1.x - b.x; junk.bar(a, e, 0.1, 0.1, 0x6d5a4b, 0.8, 5); for (let k = 0; k < 6; k++) { const u = k / 6, v0 = a.clone().lerp(e, u), v1 = a.clone().lerp(e, u + 0.15), dr = V((r() - 0.5) * 1.4, -h * (0.15 + r() * 0.35), (r() - 0.5) * 1.4), p = v0.clone().add(dr); junk.tri(v0, v1, p, 0x8d7f70, 0.5); junk.tri(p, v1, v0, 0x8d7f70, 0.5); } junk.bar(t, at(l + L * 0.3, 0.6, L * 0.13), 0.02, 0.02, 0x8d7f70, 0.6, 3); junk.bar(t, at(l + L * 0.3, 0.6, -L * 0.13), 0.02, 0.02, 0x8d7f70, 0.6, 3); }
  };
  for (const [x, z, a, L, q] of [[-24, -74, 0.7, 26, 0.2], [90, -74, -0.5, 30, -0.25], [108, -112, 0.9, 24, 0.3], [-20, -132, 2.2, 34, -0.2], [118, -140, 0.3, 30, 0.2], [70, -212, 1.2, 32, -0.3], [-42, -178, 0.2, 28, 0.25], [-60, -226, 1.4, 30, 0.2], [48, -240, 0.6, 26, -0.2], [104, -205, 2, 28, 0.2], [8, -122, 1.1, 18, 0.35], [-16, -282, 0.5, 26, 0.3], [46, -296, 2.4, 32, -0.25], [-34, -322, 1.7, 28, 0.2], [58, -352, 0.9, 30, 0.25]]) wreck(x, z, a, L, q);
  // Masts and a broken stern over the hulls we do walk on.
  for (const [x, y, z, h, dx, dz] of [[27, 1.7, -58, 15, -2, 1], [53, 1.7, -155, 12, 2, 0], [60, 6.6, -187.4, 13, -2, -1]]) { const a = V(x, y - 1, z), t = V(x + dx, y + h, z + dz); junk.bar(a, t, 0.24, 0.09, 0x6d5a4b, 0.85, 7); junk.bar(a.clone().lerp(t, 0.72).add(V(-3, 0.3, 0)), a.clone().lerp(t, 0.72).add(V(3, -0.4, 0)), 0.09, 0.07, 0x6d5a4b, 0.8, 5); junk.bar(t, V(x + 4, y, z + 2.4), 0.02, 0.02, 0x8d7f70, 0.7, 3); }
  g.add(still(junk.geometry(), woodMat));

  // Wrath above the water: knots of them, each tearing the next (7.112–114).
  const wild: [number, number, number, number, number][][] = [[], [], []];
  const knot = (x: number, z: number, n: number, R: number) => { for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * R, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (clearOf(px, pz) < 1.1 || Math.hypot(px - 60, pz + 113) < 30) continue; wild[i % 3 === 2 ? 1 : i % 3].push([px, -0.12 - r() * 0.5, pz, Math.atan2(px - x, pz - z) + (r() - 0.5) * 1.6, 0.95 + r() * 0.25]); } };
  knot(-13, -62, 26, 4.4); knot(-8, -220, 24, 3.6);
  for (const [x, z] of [[1, -254], [28, -262], [-1, -272], [29, -284], [-1, -300], [30, -312], [30, -327], [31, -358], [-2, -368], [27, -380], [1, -388]]) knot(x, z, 7, 2.6);   // they crowd the course of the boat
  for (let i = 0; i < 76; i++) { const x = -60 + r() * 180, z = -34 - r() * 380, d = clearOf(x, z); if (d > 3.5 && d < 26) knot(x, z, 4 + Math.floor(r() * 5), 1.8 + r()); }
  // Hips deep in it, and never two of them in time.
  const angry = new Many(wild.flat().map(([x, y, z, yaw, s], i) => ({ x, y: y - 0.86 * s, z, yaw, size: s, clip: RAGE[i % RAGE.length], rate: 0.8 + r() * 0.5 })), { ...MIRE, end: 130 }); g.add(angry.root); angry.root.userData.tick = (t: number) => angry.live(t);

  // Sullenness beneath it: fixed in the mire, upright, going nowhere (7.121).
  const under: [number, number, number, number, number][] = []; for (let i = 0; i < 150; i++) { const x = 50 + r() * 26, z = -100 - r() * 26; if (Math.hypot(x - 53, z + 101) < 3.4 || Math.hypot(x - 59.4, z + 105.5) < 1.5) continue; under.push([x, -9 - r() * 0.45, z, r() * 6.28, 1 + r() * 0.2]); }
  under.push([61, -8.7, -108.6, 2.6, 1.2], [62.9, -8.8, -110.4, 1.9, 1.2], [59.6, -8.8, -111, 3.4, 1.15]);
  const sunk = new Many(under.map(([x, y, z, yaw, s], i) => ({ x, y: y - 0.72, z, yaw, size: s, clip: GLOOM[i % GLOOM.length], rate: 0.5 + r() * 0.3 })), { ...MIRE, light: 0.9 }); g.add(sunk.root); sunk.root.userData.tick = (t: number, _dt: number, sim: Sim) => { /* The water hides them, so they are drawn only for an eye beneath it. */ sunk.root.visible = cue.id === 'styx.sullen' || sim.player.p.y < -3; if (sunk.root.visible) sunk.live(t); };
  const bed = new Soup(); rock(bed, [40, -11, -138], [88, -8.6, -88], 1.6, 2, 0x5c524d); g.add(still(bed.geometry(), stoneMat));
  const murk = new Mesh(new CylinderGeometry(30, 30, 12, 24, 1, true), murkMat); murk.position.set(60, -6.05, -113); g.add(murk); murk.userData.tick = () => { murk.visible = cue.id === 'styx.sullen' && (cue.shot === 1 || cue.shot === 2); };
  const lamp = new PointLight(0xa9c0ae, 420, 34, 1.7); lamp.position.set(66, -1.2, -116); g.add(lamp);
  const inHold = new PointLight(0x93b2a4, 26, 9, 1.4); inHold.position.set(30, -2.4, -121); g.add(inHold);
  // The bubbles they make (7.119).
  const at: [number, number, number, number, number][] = []; for (let i = 0; i < 360; i++) { const x = -20 + r() * 130, z = -30 - r() * 370; if (clearOf(x, z) > 0.6 && clearOf(x, z) < 9) at.push([x, 0, z, 0, 0.05 + r() * 0.13]); }
  for (let i = 0; i < 70; i++) at.push([24.6 + r() * 10.8, -5.07, -109 - r() * 21, 0, 0.05 + r() * 0.12]);
  const reek = new Mesh(new PlaneGeometry(12, 25.4).rotateX(-Math.PI / 2), reekMat); reek.position.set(30, -5.07, -119.8); reek.receiveShadow = true; g.add(reek);   // ankle deep, and it keeps what stops
  const bub = many(new SphereGeometry(1, 9, 5, 0, 6.3, 0, 1.6), waterMat, at), d = new Object3D(); g.add(bub); let turn = 0;
  bub.userData.tick = (t: number) => { for (let i = turn; i < at.length; i += 4) { const q = at[i], u = (t * 0.45 + i * 0.37) % 1.6; d.position.set(q[0], u > 1 ? q[1] - 1 : q[1], q[2]); d.scale.setScalar(q[4] * Math.min(1, u * 1.4) + 0.001); d.updateMatrix(); bub.setMatrixAt(i, d.matrix); } turn = (turn + 1) % 4; bub.instanceMatrix.needsUpdate = true; };

  // The two flamelets (8.4) in iron cressets.
  const iron = new Soup();
  for (const x of [8.2, 15.8]) { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; iron.bar(V(x + Math.cos(a) * 0.35, 33.9, -210 + Math.sin(a) * 0.3), V(x + Math.cos(a) * 0.6, 36.1, -210 + Math.sin(a) * 0.6), 0.075, 0.06, 0x6b6670, 1, 4); } iron.box(ID, x, 35.4, -210, 0.5, 0.06, 0.4, 0x6b6670, 1); const f = flame(2.7); f.position.set(x, 35.5, -210); g.add(f); }
  g.add(still(iron.geometry(), ironMat));
  const fire = new PointLight(0xff7a34, 130, 60, 1.5); fire.position.set(12, 38.5, -209); g.add(fire); fire.userData.tick = (t: number) => { fire.intensity = 130 + Math.sin(t * 11) * 12 + Math.sin(t * 23.7) * 9; };
  // The drowned king, off the road: a throne on a spire and what is left on it.
  const king = new Soup(); king.box(ID, -6, 27.5, -100, 0.75, 0.5, 0.6, 0x958a83, 0.8); king.box(ID, -6, 29, -100.5, 0.75, 1.9, 0.14, 0x958a83, 0.7); for (const s of [-1, 1]) { king.box(ID, -6 + s * 0.68, 28.3, -100, 0.1, 0.3, 0.55, 0x958a83, 0.9); king.bar(V(-6 + s * 0.6, 30.8, -100.5), V(-6 + s * 0.75, 31.7, -100.5), 0.12, 0.02, 0x958a83, 0.9, 5); } for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; king.bar(V(-6 + Math.cos(a) * 0.12, 29.02, -99.84 + Math.sin(a) * 0.13), V(-6 + Math.cos(a) * 0.17, 29.3, -99.84 + Math.sin(a) * 0.18), 0.035, 0.006, 0xa88a45, 1, 4); }
  g.add(still(king.geometry(), stoneMat)); const him = new Many([{ x: -6, y: 27.98, z: -99.95, yaw: Math.PI, clip: 'shade/seat', rate: 0.5 }], { ...MIRE, shadow: true, end: 60 }); g.add(him.root); him.root.userData.tick = (t: number) => him.live(t);
  return g;
}
