import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, TubeGeometry, Vector3, type Object3D } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { A, B, clock, crowd, flameLook, geo, join, lick, num, once, pool, teardrop, tint, type N } from './west-kit.ts';
import { overlay } from '../../skins/scans.ts';
import { galley } from './pieces.ts';
import { dikeTop, ditch, SHIP } from '../../../levels/malebolge/layout.ts';
import level from '../../../levels/malebolge.ts';
import type { Tick } from '../types.ts';
const { attribute, positionLocal, sin, uniform, smoothstep, vec3 } = TSL as N;

/** Half her length and half her beam where she rides the water, for the fires along it. */
const L = 10.6, beam = (t: number) => 3.5 * Math.max(0, 1 - Math.abs(t) ** 4.4) ** 0.6;
type P3 = [number, number, number];
const rope = (pts: P3[], r: number, seg = 20, rad = 7) => new TubeGeometry(new CatmullRomCurve3(pts.map(p => new Vector3(...p))), seg, r, rad);
const DARK = 0x2a2019, WORN = 0x4c3b2c, CHAR = 0x120e0c;

/** What still stands on her: a mast that carries what is left of the sail. Nothing is in the way of a fight. */
function rig(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  // The mast stands far aft, raked, its yard hanging by one end.
  const mast: P3[] = [[-7.9, -0.4, 0], [-8.1, 4, 0.05], [-8.5, 9.6, 0.2]]; parts.push(tint(rope(mast, 0.21, 16, 9), DARK), tint(rope([[-8.2, 7.2, -4.2], [-8.3, 8.4, 0.1], [-8.1, 9, 3.6]], 0.13, 14, 7), DARK));
  for (const [z, x] of [[-3, -5.6], [3, -5.6], [-2.6, -9.2], [2.6, -9.2]]) parts.push(tint(rope([[-8.5, 9.3, 0.2], [(x - 8.5) / 2, 4.7, z * 0.52], [x, 0.5, z]], 0.035, 10, 5), CHAR));
  return join(parts);
}
/** The sail in rags: strips of it, some short, all scorched at the foot. */
function rags(rand: () => number): BufferGeometry {
  const parts: BufferGeometry[] = []; for (let i = 0; i < 11; i++) { if (i === 4 || i === 8) continue; const h = 1.3 + rand() * 2.1, z = -3.8 + i * 0.7, top = 7.35 + i * 0.15, g = new PlaneGeometry(0.72, h, 3, 14).rotateY(Math.PI / 2).translate(-8.05, top - h / 2, z), p = g.attributes.position as BufferAttribute; for (let j = 0; j < p.count; j++) { const d = (top - p.getY(j)) / h; p.setZ(j, z + (p.getZ(j) - z) * (1 - d * d * (0.4 + rand() * 0.5))); p.setX(j, p.getX(j) + Math.sin(d * 3) * 1.1); } g.computeVertexNormals(); parts.push(tint(g, i % 2 ? 0x4a4038 : 0x3a302a)); } return join(parts);
}
const oars = (o: number): BufferGeometry => join(Array.from({ length: 7 }, (_, i) => i).filter(i => i !== (o > 0 ? 2 : 5)).flatMap(i => { const x = -5.4 + i * 1.8; return [tint(new CylinderGeometry(0.06, 0.075, 5.6, 6).rotateX(Math.PI / 2).translate(x, 0, o * 2.55), WORN), tint(new BoxGeometry(0.34, 0.05, 1.5).translate(x, 0, o * 5.9), DARK)]; }));

/** How high her boards lie above her keel, in metres. */
const BOARDS = 4.12;
/** The ship of Ulysses: "of the oars made wings for our mad flight" (26.125). She rides on the deck the game moves, blended like any other moving stone. */
export function madShip(rand: () => number): Object3D {
  const wood = once('ship-wood', () => { const m = new MeshStandardNodeMaterial({ roughness: 0.82 }), p: N = positionLocal, low = smoothstep(0.4, -2.8, p.y); m.colorNode = attribute('color', 'vec3').mul(1.55);
    // Fire from the valley under her gets up between the strakes.
    m.emissiveNode = vec3(1, 0.24, 0.04).mul(low.pow(2)).mul(sin(clock.mul(2.3).add(p.x.mul(1.7))).mul(0.18).add(0.42)); return overlay(m, 'wood', { travels: true, size: 1.7, deep: 1.4, strong: 0.95 }); });
  const cloth = once('ship-sail', () => { const m = new MeshStandardNodeMaterial({ side: 2, roughness: 0.95 }), h = smoothstep(7.8, 4, geo.y); m.colorNode = attribute('color', 'vec3').mul(TSL.mx_noise_float(geo.mul(vec3(1, 1.4, 5))).mul(0.45).add(TSL.mx_noise_float(geo.mul(vec3(3, 26, 30))).mul(0.25)).add(0.75)).mul(smoothstep(3.8, 7, geo.y).mul(0.85).add(0.15)); m.alphaTest = 0.5; m.opacityNode = smoothstep(-0.42, -0.38, TSL.mx_noise_float(geo.mul(vec3(1, 0.9, 1.6)).add(3.7)).add(smoothstep(4, 7.5, geo.y).mul(0.35))); m.positionNode = geo.add(vec3(sin(clock.mul(2.1).add(geo.y.mul(1.3)).add(geo.z.mul(2))).mul(0.34).mul(h), 0, sin(clock.mul(1.7).add(geo.y)).mul(0.1).mul(h))); return m; });
  const root = new Group(), ship = new Group(), wide = new Group(), body = new Mesh(rig(), wood), hull = galley(), sail = new Mesh(rags(rand), cloth); body.castShadow = body.receiveShadow = sail.castShadow = true; body.name = 'malebolge:ship'; wide.scale.set(SHIP.long / 14, 1, SHIP.wide / 6.4); wide.add(body, sail); ship.add(wide, hull); hull.position.y = -BOARDS;
  const row = [-1, 1].map(o => { const m = new Mesh(oars(o), wood); m.position.set(0, 0.5, o * 3.55); wide.add(m); return m; });
  // Flames stand along her waterline, a lamp of the same at the stern. A = [x, y, z, phase], B.x = size.
  const a: number[][] = [], b: number[][] = []; for (let i = 0; i < 34; i++) { const t = -0.94 + 1.88 * rand(), o = i % 2 ? 1 : -1; a.push([t * L, -2.9 + rand() * 0.6, o * (beam(t) * 1.02 + 0.75), rand() * 6.28]); b.push([0.7 + rand() * 0.6, 0, 0, 0]); } a.push([-9.3, 4.9, 0, 1]); b.push([0.55, 0, 0, 0]);
  const fire = crowd(teardrop(0.42, 2.1, 8), once('ship-fire', () => { const k = new MeshBasicNodeMaterial(), h = geo.y.div(2.1); flameLook(k, h, A.w); k.positionNode = lick(geo, h, A.w, num(0.3)).mul(B.x).add(A.xyz); return k; }), a, b, [0, 0, 0], 14); fire.renderOrder = 3; wide.add(fire);
  const glow = pool(0xff6a1c, 26, 0.4); glow.position.y = -3; ship.add(glow); root.add(ship);
  const home = level.solids.find(s => s.id === SHIP.id)!; let part = null as Object3D | null, sunk = 0, raised = 1;
  root.userData.tick = ((time, dt, sim) => {
    if (!part) { // The moving solid is drawn as a plain box: she takes its place, and so is carried exactly as he is.
      let top: Object3D = root; while (top.parent) top = top.parent;
      top.traverse(q => { const m = q as Mesh; if (part || !m.isMesh || !m.name.startsWith('solids:')) return; m.geometry.computeBoundingBox(); const box = m.geometry.boundingBox!, c = box.getCenter(new Vector3()); if (Math.hypot(c.x - home.c.x, c.z - home.c.z) < 0.6 && Math.abs(box.max.y - home.c.y - home.h.y) < 0.6) { m.visible = false; part = m.parent; } });
      const to = part as Object3D | null; if (!to) return; ship.position.set(home.c.x, home.c.y + home.h.y, home.c.z); to.add(ship);
    }
    const m = sim.movers.find(q => q.solid === SHIP.id)!; ship.visible = m.clock > 0 && m.c.y > home.c.y - 31.5; if (!ship.visible) { sunk = 0; return; }
    // Off she goes by the head once she has touched the bank: only in the picture, and only when nobody should still be aboard.
    const down = sim.fired.has('founders'); sunk = down ? Math.min(1, sunk + dt * 0.7) : 0; ship.rotation.z = -sunk * sunk * 0.9; const pull = down ? 0 : m.on ? 1 : 0.15;
    // The oars on the side of the wall and of the bank are shipped, blades up, whenever she lies there.
    const up = !m.on && !sim.fired.has('aboard') || sim.fired.has('berth3') || sim.fired.has('cast2') && m.c.z < home.c.z - 0.5; raised += ((up ? 1 : 0) - raised) * Math.min(1, dt * 3);
    row.forEach((r, i) => { const o = i ? 1 : -1, k = i ? 0 : raised; r.rotation.x = o * ((0.3 + Math.sin(time * 2.4) * 0.13 * pull) * (1 - k) - 1.15 * k); r.rotation.y = Math.cos(time * 2.4) * 0.05 * pull * o; });
  }) as Tick; return root;
}

/** The valley once she has sailed: tall fires leaning round the place where she turns, and a hedge of them along the bank he came from, where there is no longer any way back. Origin: under the middle of the turn, on the bed. */
export function whirl(rand: () => number): Object3D {
  const rise = uniform(0) as N, a: number[][] = [], b: number[][] = [], base = dikeTop(7) - ditch(8).floor;
  // A = [x, foot, z, phase], B = [thickness, height, lean in x, lean in z].
  for (let i = 0; i < 64; i++) { const t = i / 64 * 6.283 + rand() * 0.08, R = 17 + rand() * 9, x = Math.cos(t) * R, z = Math.max(-10.6, Math.min(12.4, Math.sin(t) * R)); if (Math.abs(x) < 15 && Math.abs(z) < 9) continue; const h = 27 + rand() * 13; a.push([x, 0, z, rand() * 6.28]); b.push([1.7 + rand() * 1.3, h, -Math.sin(t) * 5, Math.cos(t) * 2.4]); }
  for (let x = -96; x < 25; x += 1.7 + rand() * 0.8) { const h = 9 + rand() * 6; a.push([x, base - 4 - rand() * 2, 13.4 + rand() * 1.4, rand() * 6.28]); b.push([1 + rand() * 0.8, h, (rand() - 0.5) * 2, 0]); }
  const fire = crowd(teardrop(1, 1, 9), once('whirl-fire', () => { const k = new MeshBasicNodeMaterial(), h = geo.y;
    // So tall a fire tears as it climbs, and is red before it is gone. Laid over what is behind it, not added to it, or pale rock washes it out.
    const n = TSL.mx_noise_float(vec3(geo.x.mul(1.6).add(A.w.mul(3)), geo.y.mul(B.y).mul(0.3).sub(clock.mul(2.2)), geo.z.mul(1.6))).mul(0.5).add(TSL.mx_noise_float(vec3(geo.x.mul(4), geo.y.mul(B.y).mul(0.9).sub(clock.mul(3.4)), geo.z.mul(4).add(A.w))).mul(0.28)) as N;
    k.transparent = true; k.depthWrite = false; k.colorNode = TSL.mix(vec3(2.6, 1.15, 0.24), vec3(1.1, 0.13, 0.015), smoothstep(-0.1, 0.75, h.sub(n.mul(0.6)))); k.opacityNode = smoothstep(0, 0.4, n.add(0.95).sub(h.mul(1.05))).mul((TSL.normalView as N).z.abs().pow(1.3)).mul(0.9); const q = lick(vec3(geo.x.mul(B.x), geo.y.mul(B.y).mul(rise), geo.z.mul(B.x)), h, A.w, num(1.1)); k.positionNode = q.add(vec3(B.z, 0, B.w).mul(h.mul(h)).mul(rise)).add(A.xyz); return k; }), a, b, [-30, 12, 0], 80); fire.renderOrder = 3;
  const root = new Group(); root.add(fire);
  root.userData.tick = ((_t, _dt, sim) => { const on = sim.fired.has('aboard'), t = Math.min(1, Math.max(0, (sim.movers.find(q => q.solid === SHIP.id)!.clock - 5) / 2.6)); rise.value = on ? t * t * (3 - 2 * t) : 0; fire.visible = on && sim.player.p.z > -372; }) as Tick; return root;
}
