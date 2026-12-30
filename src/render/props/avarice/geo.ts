import { Quaternion, BoxGeometry, BufferGeometry, CircleGeometry, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Tick } from '../types.ts';
import * as TSL from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';
import { readScan } from '../../skins/scans.ts';

export type Rand = () => number;
/** Smooth value noise in -1..1, by position, so shared edges move together. */
const h3 = (x: number, y: number, z: number) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
export function noise(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z), m = (a: number, b: number, t: number) => a + (b - a) * t;
  const e = (i: number, j: number) => m(h3(X, Y + i, Z + j), h3(X + 1, Y + i, Z + j), u);
  return m(m(e(0, 0), e(1, 0), v), m(e(0, 1), e(1, 1), v), w);
}
export const fbm = (x: number, y: number, z: number) => noise(x, y, z) * 0.6 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.12;
export function warp(g: BufferGeometry, f: (p: Vector3) => void): BufferGeometry {
  const a = g.getAttribute('position'), p = new Vector3(); for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); f(p); a.setXYZ(i, p.x, p.y, p.z); } a.needsUpdate = true; return g;
}
/** Cut stone: hard facets, like an engraver's plane. */
export function facet(g: BufferGeometry): BufferGeometry { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; }
export function join(list: BufferGeometry[]): BufferGeometry { const l = list.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; }); const m = mergeGeometries(l, false); if (!m) throw new Error('avarice: cannot merge'); return m; }
export const put = (g: BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
  g.applyMatrix4(new Matrix4().makeScale(sx, sy, sz)); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z);
};
export const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
export function boulder(r: number, detail: number, seed: number, rough = 0.22): BufferGeometry {
  return facet(warp(new IcosahedronGeometry(r, detail), p => { const n = p.clone().normalize(), k = 1 + rough * fbm(n.x * 1.7 + seed, n.y * 1.7, n.z * 1.7 - seed); p.multiplyScalar(k); }));
}
/** The same boulder, worn round: for the weights, which have been rolled since the world began. Unit size, pitted, its skin from `WEIGHT`. */
export function worn(detail: number, seed: number, rough = 0.2): BufferGeometry {
  const raw = new IcosahedronGeometry(1, detail); raw.deleteAttribute('uv'); raw.deleteAttribute('normal'); const g = warp(mergeVertices(raw, 1e-4), p => { const n = p.clone().normalize(), f = fbm(n.x * 1.7 + seed, n.y * 1.7, n.z * 1.7 - seed), pit = Math.max(0, fbm(n.x * 5 - seed, n.y * 5, n.z * 5) - 0.12); p.multiplyScalar(1 + rough * f - 0.09 * pit); });
  g.computeVertexNormals(); const out = g.toNonIndexed(); out.setAttribute('uv', new Float32BufferAttribute(new Float32Array(out.getAttribute('position').count * 2), 2)); return out;
}
export function strip(rows: Vector3[][]): BufferGeometry {
  const pos: number[] = [], uv: number[] = [];
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) { const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], d = rows[i + 1][j + 1]; for (const q of [a, c, b, b, c, d]) { pos.push(q.x, q.y, q.z); uv.push(0, 0); } }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
const mats = new Map<string, MeshStandardNodeMaterial>();
export function mat(key: string, make: () => MeshStandardNodeMaterial) { let m = mats.get(key); if (!m) mats.set(key, m = make()); return m; }
/** Struck gold, worn. There is no sky to reflect down here, so it carries a little light of its own. */
export const GOLD = () => mat('gold', () => new MeshStandardNodeMaterial({ color: 0xc9913a, roughness: 0.34, metalness: 0.6, emissive: 0x2a1804, emissiveIntensity: 0.5 }));
type N = any; const { cross, dFdx, dFdy, dot, mix, normalGeometry, normalView, positionGeometry, positionView, sign, smoothstep, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>;
/** Scanned rock that turns with the thing it is on. `size`: how many metres one unit of the shape stands for. */
export const WEIGHT = (size: number) => mat(`weight${size}`, () => {
  const m = new MeshStandardNodeMaterial({ metalness: 0.12 }), p = positionGeometry.mul(size), k = normalGeometry.abs().pow(4), q = readScan('rock', p, k.div(k.x.add(k.y).add(k.z).max(1e-4)), mx_noise_float(p.mul(0.19)).mul(0.5).add(0.5)), lum = dot(q.c, vec3(0.3, 0.59, 0.11));
  // Gold leaf, where hands and chests have not yet worn it away.
  const leaf = smoothstep(0.12, 0.34, mx_noise_float(p.mul(0.55).add(4)).add(lum.mul(0.16)).sub(0.1)); m.colorNode = mix(vec3(0.115, 0.088, 0.062).mul(mix(q.c, vec3(lum), 0.5)), vec3(0.30, 0.185, 0.062).mul(lum.mul(0.5).add(0.5)), leaf); m.roughnessNode = mix(q.r, q.r.mul(0.6), leaf); m.metalnessNode = leaf.mul(0.4).add(0.05);
  // The slope is known in the shape's own space, so it is read off the screen, where the shape is already turned.
  const x = dFdx(positionView), y = dFdy(positionView), n = normalView, a = cross(y, n), b = cross(n, x), det = dot(x, a); m.normalNode = n.mul(det.abs()).sub(a.mul(dot(q.g, dFdx(p))).add(b.mul(dot(q.g, dFdy(p)))).mul(sign(det)).mul(1.1)).normalize(); return m;
});
export const CLOTH = () => mat('cloth', () => new MeshStandardNodeMaterial({ color: 0x6a4312, roughness: 0.95, side: 2 }));
/** One coin, 9 cm across: larger than any mint made them, so that they still read from a leap away. */
export const coin = () => join([put(new CylinderGeometry(0.045, 0.045, 0.009, 9, 1, true), 0, 0, 0), put(new CircleGeometry(0.045, 9), 0, 0.0045, 0, 0, -Math.PI / 2)]);
/** Many small things in patches of ground, so that only the patches near the player are drawn. Turn it by `userData.tick`. */
export function scatter(g: BufferGeometry, m: MeshStandardNodeMaterial, at: Matrix4[], reach: number, shadow = 0): Group {
  const root = new Group(), cells = new Map<string, Matrix4[]>(), size = 26; for (const t of at) { const k = `${Math.floor(t.elements[12] / size)},${Math.floor(t.elements[14] / size)}`; const l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]); }
  const all = [...cells.values()].map(l => { const o = new InstancedMesh(g, m, l.length), c = new Vector3(); l.forEach((t, i) => { o.setMatrixAt(i, t); c.x += t.elements[12] / l.length; c.y += t.elements[13] / l.length; c.z += t.elements[14] / l.length; }); o.computeBoundingSphere(); o.receiveShadow = true; root.add(o); return { o, c }; });
  const tick: Tick = (_t, _dt, sim) => { const p = sim.player.p; for (const { o, c } of all) { const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z); o.visible = d < reach; o.castShadow = d < shadow; } }; root.userData.tick = tick; return root;
}

/** What a foot, a blade or a rolling weight does to loose coin near `x, z`: `far` metres round it, flung along `vx, vz` with a kick upward. */
export type Stir = (x: number, y: number, z: number, far: number, vx: number, vz: number, up: number, share: number) => void;
/** The coins of a `scatter` that can be struck off the ground. Each flies, rings down and stays where it stops, so a room remembers who has run through it. Nothing here is known to the rules of the game. */
export function loosen(root: Group, floor: (x: number, y: number, z: number) => number): { stir: Stir; fly: (dt: number) => void } {
  type Coin = { o: InstancedMesh; i: number; x: number; y: number; z: number }; interface Flight { c: Coin; k: number; v: Vector3; q: Quaternion; axis: Vector3; spin: number; low: number; bounces: number }
  const cells = new Map<string, Coin[]>(), key = (x: number, z: number) => `${Math.floor(x)},${Math.floor(z)}`, drop = (c: Coin) => { const k = key(c.x, c.z), l = cells.get(k); if (l) l.push(c); else cells.set(k, [c]); }, m = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3(), turn = new Quaternion(), flat = new Quaternion(), up = new Vector3(0, 1, 0), E = new Vector3(), flying: Flight[] = [], MOST = 220; let luck = 7;
  // Its own dice: the picture may differ from one play to the next, the game may not.
  const dice = () => { luck = Math.imul(luck ^ luck >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((luck ^ luck >>> 13) >>> 0) / 4294967296; };
  root.updateWorldMatrix(true, false); const out = root.matrixWorld.clone(), back = out.clone().invert();
  for (const o of root.children as InstancedMesh[]) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.premultiply(out); p.setFromMatrixPosition(m); drop({ o, i, x: p.x, y: p.y, z: p.z }); } if (o.boundingSphere) o.boundingSphere.radius += 5; }
  return {
    stir(x, y, z, far, vx, vz, lift, share) {
      for (let i = Math.floor(x - far); i <= Math.floor(x + far); i++) for (let j = Math.floor(z - far); j <= Math.floor(z + far); j++) {
        const l = cells.get(`${i},${j}`); if (!l) continue;
        for (let n = l.length - 1; n >= 0 && flying.length < MOST; n--) {
          const c = l[n]!, dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz); if (d > far || Math.abs(c.y - y) > 0.8 || dice() > share) continue; l[n] = l[l.length - 1]!; l.pop();
          c.o.getMatrixAt(c.i, m); m.premultiply(out).decompose(p, q, s); const w = 1 - d / far * 0.6, side = 1.1 / Math.max(0.15, d);
          flying.push({ c, k: s.x, v: new Vector3((vx + dx * side) * w * (0.5 + dice() * 0.7), lift * w * (0.5 + dice() * 0.9), (vz + dz * side) * w * (0.5 + dice() * 0.7)), q: q.clone(), axis: new Vector3(dice() - 0.5, dice() * 0.3, dice() - 0.5).normalize(), spin: 9 + dice() * 22, low: floor(c.x, c.y + 0.6, c.z), bounces: 0 });
        }
      }
    },
    fly(dt) {
      const h = Math.min(dt, 0.05); if (h <= 0) return;
      for (let n = flying.length - 1; n >= 0; n--) {
        const f = flying[n]!, c = f.c, ox = c.x, oz = c.z; f.v.y -= 12 * h; c.x += f.v.x * h; c.y += f.v.y * h; c.z += f.v.z * h; if (Math.floor(ox * 2) !== Math.floor(c.x * 2) || Math.floor(oz * 2) !== Math.floor(c.z * 2)) f.low = floor(c.x, c.y + 0.4, c.z);
        f.q.premultiply(turn.setFromAxisAngle(f.axis, f.spin * h)); let still = false;
        if (c.y < f.low + 0.02 && f.v.y < 0) { c.y = f.low + 0.02; f.bounces++; f.v.set(f.v.x * 0.55, -f.v.y * 0.38, f.v.z * 0.55); f.spin *= 0.6; still = f.v.y < 0.5 || f.bounces > 4; }
        // It comes to rest on its face, a little askew.
        if (still) f.q.setFromUnitVectors(up, E.set((dice() - 0.5) * 0.24, 1, (dice() - 0.5) * 0.24).normalize()).multiply(flat.setFromAxisAngle(up, dice() * 6.28));
        const gone = c.y < f.low - 30 || f.low < -900 && c.y < -80; c.o.setMatrixAt(c.i, m.compose(p.set(c.x, c.y, c.z), f.q, s.setScalar(gone ? 0 : f.k)).premultiply(back)); c.o.instanceMatrix.needsUpdate = true;
        if (still || gone) { flying[n] = flying[flying.length - 1]!; flying.pop(); if (!gone) drop(c); }
      }
    },
  };
}

/** Coin that answers to whatever moves through it. `bed`: how high the heap it lies on stands, in the group's own space. Feet send it skipping ahead; a landing throws up a crown of it; a blade swept low takes a share along; a weight ploughs a furrow. */
export function stirred(lie: Group, bed?: (x: number, z: number) => number): Group {
  let loose: ReturnType<typeof loosen> | undefined, fell = 0, cut = ''; const reach = lie.userData.tick as Tick, at = new Vector3();
  const tick: Tick = (t, dt, sim, scene) => {
    reach(t, dt, sim, scene); if (scene) return; loose ??= loosen(lie, (x, y, z) => { const g = sim.world.ground(x, z, y, 0.02)?.y ?? -999; return bed && g > -900 ? Math.max(g, lie.localToWorld(lie.worldToLocal(at.set(x, 0, z)).setY(bed(at.x, at.z))).y) : g; }); const P = sim.player, { x, y, z } = P.p, v = Math.hypot(P.vel.x, P.vel.z), fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    if (P.state === 'ground' && v > 2) loose.stir(x, y, z, 0.42, P.vel.x * 0.42, P.vel.z * 0.42, 1.5, 0.3); if (P.state === 'dodge') loose.stir(x, y, z, 0.8, P.vel.x * 0.4, P.vel.z * 0.4, 1.7, 0.35);
    if (P.state === 'air' || P.state === 'dive') fell = Math.max(fell, -P.vel.y); else { if (fell > 3 && P.on) loose.stir(x, y, z, Math.min(2.6, 0.7 + fell * 0.1), 0, 0, Math.min(5, 1 + fell * 0.22), 0.85); fell = 0; }
    const now = P.state === 'attack' && P.act && P.act.t > 0.12 ? `${P.act.id}${P.combo}` : ''; if (now && now !== cut) loose.stir(x + fx * 1.1, y, z + fz * 1.1, 1.3, fx * 2.2, fz * 2.2, 2.4, 0.4); cut = now;
    for (const e of sim.enemies) if (e.speed > 2 && e.state !== 'dead' && e.state !== 'dormant' && Math.hypot(e.p.x - x, e.p.z - z) < 24) loose.stir(e.p.x, e.p.y, e.p.z, 0.4, -Math.sin(e.yaw) * e.speed * 0.4, -Math.cos(e.yaw) * e.speed * 0.4, 1.4, 0.2);
    for (const o of sim.movers) { if (Math.hypot(o.vel.x, o.vel.z) < 1.5 || Math.hypot(o.c.x - x, o.c.z - z) > 30) continue; const w = sim.world.solid(o.solid); if (w?.skin === 'weight' && !sim.hidden.has(o.solid)) loose.stir(o.c.x, o.c.y - w.h.y, o.c.z, w.h.x * 0.7, o.vel.x * 0.5, o.vel.z * 0.5, 2.4, 0.5); }
    loose.fly(dt);
  }; lie.userData.tick = tick; return lie;
}
