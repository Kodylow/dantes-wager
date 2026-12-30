import { BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, PointLight, Vector4, type BufferGeometry, type Material, type Object3D } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rng } from '../../../sim/math.ts';
import type { Sim } from '../../../sim/sim.ts';
import { CHEST, CRYPTS, PIT } from '../../../levels/heresy/court.ts';
import { mx_noise_float } from '../../noise.ts';
import { Copies, dress, has, single, stood, type Dress } from '../pieces.ts';
import type { Tick } from '../types.ts';
import { Bag, block } from './geo.ts';
import { quads } from './fire.ts';
import { alive, EMBER, FUSED, GHOST, glow, MATTER, RIM, U, VOID } from './matter.ts';

/*
 * The emperor's court. Eight tombs round an eight-sided floor, as his own castle has eight towers round an eight-sided yard; and every wall of it full of the dead.
 */
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { abs, attribute, cameraPosition, cross, float, mix, smoothstep, uniformArray, vec3 } = T;

/** How a tomb stands just now. `lid`: 1 open, 0 shut. `flare`: how high its fire stands. */
export interface Lid { tomb: { id: string }; lid: number; flare: number }
/** The breeds keep the lids once there are men in them; until then every tomb stands open, and burns low. */
const lidsOf = (sim: Sim) => (sim.breeds as unknown as { tombs?: { all: Lid[] } }).tombs?.all;
/** The grown pieces: carved chests and arched lids, some of them cracked across. */
const LOOK: Dress = { tint: [1.02, 0.96, 0.9], foot: 0.35, grain: 1.6 }, GROWN = ['tomb', 'lid', 'lid-cracked'];
const OPEN = 1.5, HINGE = CHEST.l / 2 - 0.35, THICK = 0.32;

/** The lid, hung at its head: a long gable with a border, a boss at every corner, and a carved ring on it that nobody has filled. The under side is what the fire shows, so it is panelled too. */
function lid(): BufferGeometry {
  const M = MATTER.tomb, S = MATTER.slab, b = new Bag(), L = CHEST.l + 0.1, W = CHEST.w + 0.12, mid = 0.35 - L / 2 + 0.05, at = (m: Material, w: number, h: number, d: number, x: number, y: number, z: number, c = 0.05) => b.add(m, block(w, h, d, c), x, y, mid + z);
  at(M, W, THICK * 0.62, L, 0, THICK * 0.31, 0, 0.07); at(M, W - 0.5, THICK * 0.4, L - 0.5, 0, THICK * 0.72, 0, 0.1); at(S, 0.34, 0.2, L - 0.9, 0, THICK * 0.92, 0, 0.08);
  for (const x of [-1, 1]) for (const z of [-1, 1]) at(S, 0.36, 0.34, 0.36, x * (W / 2 - 0.16), THICK * 0.55, z * (L / 2 - 0.16), 0.09);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; b.add(S, block(0.5, 0.1, 0.16, 0.03), Math.sin(a) * 0.6, THICK * 0.98, mid + 0.9 + Math.cos(a) * 0.6, a); }
  for (const x of [-1, 1]) at(S, 0.24, 0.22, L - 0.5, x * (W / 2 - 0.5), -0.04, 0, 0.05); for (const z of [-1, -0.33, 0.33, 1]) at(S, W - 0.9, 0.2, 0.24, 0, -0.04, z * (L / 2 - 0.5), 0.05);
  return (b.into(new Group()).children as Mesh[]).reduce<BufferGeometry[]>((a, m) => [...a, m.geometry], [])[0];
}
/** The chest without its lid: walls you can see are thick, a plinth, and a bed of fire. Head at +z, foot at -z. */
function chest(add: (m: Material, g: BufferGeometry, x: number, y: number, z: number, cast?: boolean) => void, r: () => number) {
  const { w, l } = CHEST, h = CHEST.h - THICK, wall = 0.34, M = MATTER.tomb, S = MATTER.slab;
  add(S, block(w + 0.3, 0.2, l + 0.3, 0.06), 0, 0.1, 0); add(S, block(w + 0.12, 0.12, l + 0.12, 0.04), 0, 0.25, 0);
  for (const s of [-1, 1]) { add(M, block(wall, h - 0.02, l, 0.06), s * (w - wall) / 2, h / 2, 0); add(M, block(w - wall * 1.6, h - 0.02, wall, 0.06), 0, h / 2, s * (l - wall) / 2); }
  // Little arches down each side, one or two of them broken through, with the fire in them.
  const n = 5; for (const s of [-1, 1]) { for (let i = 0; i <= n; i++) add(S, block(0.12, h - 0.34, 0.16, 0.03), s * (w / 2 + 0.03), h / 2 + 0.08, (i / n - 0.5) * (l - 0.5)); add(S, block(0.14, 0.12, l - 0.2, 0.04), s * (w / 2 + 0.02), h - 0.1, 0); for (let i = 0; i < n; i++) add(r() < 0.3 ? EMBER : VOID, block(0.03, h - 0.42, 0.34, 0.01), s * (w / 2 + 0.004), h / 2 + 0.06, ((i + 0.5) / n - 0.5) * (l - 0.5), false); }
  add(EMBER, block(w - wall * 2, 0.06, l - wall * 2, 0.01), 0, 0.42, 0, false);
}
/** One wall of the pit: a columbarium. Rubble to climb by, pilasters, and between them two rows of niches, some sealed, some burnt out, some not. `ry` turns its face from +z. */
function wall(bag: Bag, x: number, z: number, ry: number, len: number, r: () => number) {
  const c = Math.cos(ry), s = Math.sin(ry), y0 = PIT.floor, H = PIT.rim - y0, add = (m: Material, g: BufferGeometry, a: number, y: number, out: number, cast = true) => bag.add(m, g, x + a * c + out * s, y0 + y, z - a * s + out * c, ry, cast);
  add(MATTER.iron, block(len, H + 0.2, 0.5, 0.05), 0, H / 2 - 0.3, -0.12); add(MATTER.slab, block(len, 0.42, 0.34, 0.08), 0, 0.2, 0.14); add(MATTER.road, block(len, 0.18, 0.2, 0.05), 0, 2.02, 0.2);
  const n = Math.round(len / 3.2), one = len / n;
  for (let i = 0; i <= n; i++) { const a = Math.max(0.3, Math.min(len - 0.3, i * one)) - len / 2; add(MATTER.road, block(0.56, H - 0.5, 0.36, 0.06), a, H / 2, 0.2); add(MATTER.slab, block(0.78, 0.26, 0.5, 0.06), a, H - 0.52, 0.22); }
  // The niches are as long as a man lying down is wide at the shoulder and the head: low, dark, three high.
  for (let i = 0; i < n; i++) for (const y of [0.86, 1.52, 2.6]) { const mid = (i + 0.5) * one - len / 2; add(MATTER.slab, block(one - 0.5, 0.13, 0.3, 0.04), mid, y - 0.35, 0.24); add(MATTER.slab, block(0.16, 0.6, 0.24, 0.04), mid, y, 0.2); if (y > 2) add(MATTER.slab, block(one - 0.5, 0.15, 0.26, 0.05), mid, y + 0.36, 0.22);
    for (const k of [-1, 1]) {
      const w = one / 2 - 0.42, a = mid + k * (w / 2 + 0.08), h = 0.58, q = r(), low = h * (0.4 + r() * 0.35);
      add(q < 0.2 ? EMBER : VOID, block(w, h, 0.03, 0.01), a, y, 0.145, false); // the hole
      if (q > 0.66) add(MATTER.road, block(w - 0.03, h - 0.03, 0.07, 0.03), a, y, 0.18, false); else if (q > 0.42) add(MATTER.road, block(w * 0.55, h - 0.05, 0.07, 0.03), a - k * w * 0.2, y, 0.18, false); else if (q < 0.2) add(MATTER.road, block(w - 0.02, low, 0.06, 0.03), a, y - (h - low) / 2, 0.185, false);
    } }
  // The coping he runs to, stone by stone, with the line of fire let into it that every edge in this city has.
  const m = Math.round(len / 1.35); for (let i = 0; i < m; i++) { const w = len / m; add(MATTER.slab, block(w - 0.03, 0.34, 0.92, 0.07), (i + 0.5) * w - len / 2, H - 0.165 - r() * 0.012, -0.14 + r() * 0.05); } add(RIM, block(len - 0.4, 0.024, 0.04, 0.004), 0, H + 0.012, -0.36, false);
}

export function court(): Object3D {
  const g = new Group(), bag = new Bag(), r = rng(1194), X = PIT.w / 2, Z = PIT.d / 2; // the year he was born
  bag.add(MATTER.crag, block(42.6, 17, 32.6, 0.2), -74, PIT.rim - 8.72, -258); // its rock is in rock.ts
  for (const s of [-1, 1]) { bag.add(MATTER.road, block(44, 0.4, 8, 0.04), -74, PIT.rim - 0.2, -258 + s * 13); bag.add(MATTER.road, block(9, 0.4, 18, 0.04), -74 + s * 17.5, PIT.rim - 0.2, -258); }
  bag.add(MATTER.road, block(PIT.w, 0.4, PIT.d, 0.02), PIT.x, PIT.floor - 0.2, PIT.z);
  wall(bag, PIT.x, PIT.z + Z, Math.PI, PIT.w, r); wall(bag, PIT.x, PIT.z - Z, 0, PIT.w, r); wall(bag, PIT.x - X, PIT.z, Math.PI / 2, PIT.d, r); wall(bag, PIT.x + X, PIT.z, -Math.PI / 2, PIT.d, r);
  // His eight sides, laid in the floor.
  for (const [R, w, m, y] of [[5.6, 0.62, MATTER.slab, -0.05], [2.3, 0.4, MATTER.slab, -0.05]] as const) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, L = 2 * R * Math.tan(Math.PI / 8) + w * 0.4; bag.add(m, block(L, 0.13, w, 0.03), PIT.x + Math.sin(a) * R, PIT.floor + y, PIT.z + Math.cos(a) * R, a, false); }
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; bag.add(MATTER.slab, block(0.42, 0.13, 3.1, 0.03), PIT.x + Math.sin(a) * 4.2, PIT.floor - 0.052, PIT.z + Math.cos(a) * 4.2, a, false); }

  // His crown: a ring of fire behind stone teeth round the head of his tower, to be known by from anywhere in the field.
  for (const [x, z, n, onX] of [[0, -4.12, 8, true], [0, 4.12, 8, true], [-5.12, 0, 6, false], [5.12, 0, 6, false]] as const) for (let i = 0; i < n; i++) {
    const o = ((i + 0.5) / n - 0.5) * (onX ? 9.6 : 7.6), put = (m: Material, w: number, h: number, d: number, y: number, a = o, cast = true) => bag.add(m, block(onX ? w : d, h, onX ? d : w, 0.03), -74 + x + (onX ? a : 0), y, -240 + z + (onX ? 0 : a), 0, cast);
    put(EMBER, 0.42, 1.5 + (i % 2) * 0.5, 0.1, 25.2, o, false); put(MATTER.slab, 0.26, 2.6, 0.42, 25.2, o - 0.6); put(MATTER.slab, 1.2, 0.26, 0.5, 23.9);
  }

  // The chests, each in its place; one drawing for all eight lids.
  const M = new Matrix4(), R = new Matrix4(), hung = CRYPTS.map(c => new Matrix4().makeRotationY(c.yaw).setPosition(c.c.x, c.c.y + CHEST.h - THICK, c.c.z).multiply(new Matrix4().makeTranslation(0, 0, HINGE)));
  const grown = has(...GROWN); if (grown) { g.add(new Copies('tomb', CRYPTS.map(c => stood('tomb', [c.c.x, c.c.y - 0.03, c.c.z], [CHEST.l + 0.25, CHEST.h - THICK + 0.1, CHEST.w + 0.25], c.yaw + Math.PI / 2)), LOOK, 16)); for (const c of CRYPTS) bag.add(EMBER, block(CHEST.w - 0.8, 0.06, CHEST.l - 0.9, 0.01), c.c.x, c.c.y + 0.4, c.c.z, c.yaw, false); }
  else for (const c of CRYPTS) { const own = new Matrix4().makeRotationY(c.yaw).setPosition(c.c.x, c.c.y, c.c.z); chest((m, q, x, y, z, cast = true) => bag.add(m, q.translate(x, y, z).applyMatrix4(own), 0, 0, 0, 0, cast, `${Math.round(c.c.x / 130)},${Math.round(c.c.z / 125)}`), r); }
  bag.fuse(g, FUSED, GHOST);
  // The lids, sound and cracked by turns, all swung by their own matrices.
  const mid = 0.35 - CHEST.l / 2, sets = (grown ? ['lid', 'lid-cracked'] : ['']).map((name, k, all) => {
    const own = CRYPTS.map((_, i) => i).filter(i => i % all.length === k), q = new InstancedMesh(name ? (single(name).children[0] as Mesh).geometry : lid(), name ? dress(name, LOOK) : MATTER.tomb, own.length), set = name ? stood(name, [0, -0.02, mid], [CHEST.l + 0.15, 0.46, CHEST.w + 0.16], Math.PI / 2) : new Matrix4();
    q.castShadow = q.receiveShadow = true; q.frustumCulled = false; g.add(q); return { q, own, set };
  });

  // The fire in them, as high as each stands just now.
  const EACH = 44, now = CRYPTS.map(() => new Vector4(1, 0.25, 0, 0)), S = uniformArray(now, 'vec4'), t = U.fire as N, m = glow(), pc = attribute('corner', 'vec2'), ps = attribute('seed', 'vec4'), ph = attribute('position', 'vec3'), of = S.element(attribute('which', 'float').toInt()), open = smoothstep(0.15, 0.75, of.x), flare = of.y;
  const high = ps.x.mul(0.8).add(0.55).mul(flare.mul(3.4).add(0.85)).mul(open), side = cross(vec3(0, 1, 0), cameraPosition.sub(ph)).normalize();
  m.positionNode = ph.add(side.mul(pc.x.sub(0.5).mul(ps.y.mul(0.6).add(0.75)).mul(flare.mul(0.5).add(1)))).add(vec3(0, pc.y.mul(high), 0));
  const curl = (mx_noise_float as N)(vec3(pc.x.mul(2.2).add(ps.y.mul(40)), pc.y.mul(2.1).sub(t.mul(ps.z.mul(1.1).add(1.9))), t.mul(0.5).add(ps.w.mul(20)))), torso = abs(pc.x.sub(0.5).add(curl.mul(0.42).mul(pc.y.add(0.12)))).mul(2), brim = float(0.95).sub(pc.y.mul(0.85)), body = smoothstep(brim, brim.sub(0.6), torso).mul(smoothstep(0, 0.1, pc.y)).mul(smoothstep(1, 0.5, pc.y));
  m.colorNode = mix(vec3(0.8, 0.075, 0.008), vec3(1.5, 0.58, 0.12), body.mul(float(1.15).sub(pc.y))).mul(body).mul(open).mul(flare.mul(0.45).add(0.4)).mul(smoothstep(1, 3.5, cameraPosition.distance(ph))).mul(smoothstep(120, 60, cameraPosition.distance(ph))).mul((U.still as N).mul(-0.8).add(1)).mul(alive(ph.x)); m.fog = false;
  const flames = quads(CRYPTS.length * EACH, 77, (i, q) => { const c = CRYPTS[Math.floor(i / EACH)], a = (q() - 0.5) * (CHEST.w - 1), b = (q() - 0.5) * (CHEST.l - 1.1), k = Math.cos(c.yaw), s = Math.sin(c.yaw); return [c.c.x + a * k + b * s, c.c.y + 0.4, c.c.z - a * s + b * k]; });
  flames.setAttribute('which', new BufferAttribute(Float32Array.from({ length: CRYPTS.length * EACH * 4 }, (_, i) => Math.floor(i / 4 / EACH)), 1));
  const f = new Mesh(flames, m); f.frustumCulled = false; g.add(f);
  // Two lights carry what six fires throw on these walls, each standing among those that burn on its side.
  const lamps = [-1, 1].map(s => { const l = new PointLight(0xff7a2c, 0, 22, 1.9); l.position.set(PIT.x + s * 7, PIT.floor + 2.6, PIT.z); g.add(l); return { l, own: CRYPTS.flatMap((c, i) => i < 6 && (c.c.x - PIT.x) * s > 0 ? [i] : []) }; });

  g.userData.tick = ((time, _dt, sim) => {
    const all = lidsOf(sim); CRYPTS.forEach((c, i) => { const q = all?.find(o => o.tomb.id === c.id); now[i].x = q?.lid ?? 1; now[i].y = q?.flare ?? 0.25; });
    for (const { q, own, set } of sets) { own.forEach((i, k) => q.setMatrixAt(k, M.multiplyMatrices(hung[i], R.makeRotationX(OPEN * now[i].x)).multiply(set))); q.instanceMatrix.needsUpdate = true; }
    lamps.forEach(({ l, own }, j) => { let sum = 0, x = 0, z = 0; for (const i of own) { const k = now[i].x * (0.35 + now[i].y); sum += k; x += CRYPTS[i].c.x * k; z += CRYPTS[i].c.z * k; } l.intensity = sum * 34 * (1 + Math.sin(time * 9 + j * 2) * 0.05 + Math.sin(time * 23 + j) * 0.04) * (1 - U.still.value * 0.8); if (sum > 0.01) l.position.set(x / sum * 0.75 + PIT.x * 0.25, l.position.y, z / sum); });
  }) satisfies Tick;
  return g;
}
