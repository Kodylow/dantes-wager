import { AnimationMixer, BufferAttribute, BufferGeometry, Euler, Group, InstancedMesh, type Material, Matrix4, Mesh, Quaternion, type SkinnedMesh, Vector3 } from 'three/webgpu';
import { ALBERIGO, BOCCA, BRANCA, BROTHERS, FALL, HOLE, LAKE, matter, OATHS, polar, yawAt } from '../../../levels/cocytus/plan.ts';
import level, { heads } from '../../../levels/cocytus.ts';
import { rng } from '../../../sim/math.ts';
import { makeRig } from '../../assets/index.ts';
import { add, egg, join, limb, skinField } from './sculpt.ts';
import type { Tick } from '../types.ts';
import { pieces } from './giants.ts';
import { locks, shade, visor } from './matter.ts';
type Detail = 'shade' | 'shade-far' | 'shade-mid' | 'shade-dot';
const cache = new Map<string, BufferGeometry>();
/** One of the dead, caught in one moment of a clip and frozen there: y = 0 at the collar, facing -Z. `bow` tips the head further down. */
function frozen(body: Detail, clip: string, at: number, bow = 0): BufferGeometry {
  const key = [body, clip, at, bow].join(), had = cache.get(key); if (had) return had;
  const rig = makeRig(body), mixer = new AnimationMixer(rig.root), act = mixer.clipAction(rig.clip(clip)); let skin!: SkinnedMesh; rig.root.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) skin = o as SkinnedMesh; });
  act.play(); act.time = at * rig.clip(clip).duration; mixer.update(0); rig.root.position.set(0, 0, 0); for (const n of ['Neck1', 'Neck2', 'Head']) rig.bone(n).rotateX(bow / 3); rig.root.updateMatrixWorld(true); skin.skeleton.update();
  const neck = rig.bone('Neck1').getWorldPosition(new Vector3()), src = skin.geometry, P = src.getAttribute('position'), pos = new Float32Array(P.count * 3), v = new Vector3();
  for (let i = 0; i < P.count; i++) { skin.applyBoneTransform(i, v.fromBufferAttribute(P, i)); v.applyMatrix4(skin.matrixWorld).sub(neck); v.toArray(pos, i * 3); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(pos.length).fill(0.92), 3)); g.setIndex(src.index); g.computeVertexNormals();
  const head = rig.bone('Head').getWorldPosition(new Vector3()).sub(neck), low = rig.bone('Neck2').getWorldPosition(new Vector3()).sub(neck); g.userData.head = head; g.userData.up = head.clone().sub(low).normalize();
  cache.set(key, g); return g;
}
const mesh = (g: BufferGeometry, m: Material = shade) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
/** Long hair, for those whose hair the poem speaks of: a giant's, cut down to a man. It falls over the face, and frost has made ropes of it. */
const maned = (o: Mesh) => { const { head, up } = o.geometry.userData as { head: Vector3; up: Vector3 }, h = new Group(), S = 1.1 / 31; h.position.copy(head); h.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), up); h.scale.set(S / 1.2, S, S); void pieces().then(p => { const m = new Mesh(p.crop, locks); m.position.set(0, -15.8, 0.8); m.castShadow = m.receiveShadow = true; h.add(m); }); o.add(h); return o; };
const set = (o: Mesh, a: number, r: number, y: number, yaw = 0, pitch = 0, roll = 0, s = 1) => { const p = polar(a, r, LAKE + y); o.position.set(p.x, p.y, p.z); o.rotation.set(pitch, yaw, roll, 'YXZ'); o.scale.setScalar(s); return o; };

export function souls(): Group {
  const G = new Group(), near = new Group(), far = new Group(), rand = rng(3133), kinds: [string, number, number][] = [['shade/stoop', 0.2, 0.5], ['shade/weep', 0.4, 0.2], ['shade/gaze', 0.5, -0.2], ['shade/drown', 0.3, 0], ['shade/reach', 0.6, 0]], of = (b: Detail) => kinds.map(([c, u, bow]) => frozen(b, c, u, bow)), coarse = of('shade-far'), some = of('shade-mid'), specks = of('shade-dot');
  G.add(near, far); const put = new Map<string, Matrix4[]>(), stone = level.solids.filter(s => matter.get(s.id) === 'ice' || matter.get(s.id) === 'rock');
  const inside = (x: number, z: number) => stone.some(s => { const dx = x - s.c.x, dz = z - s.c.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return Math.abs(dx * c - dz * n) < s.h.x + 0.5 && Math.abs(dx * n + dz * c) < s.h.z + 0.5; });
  const close = polar(BROTHERS.a, BROTHERS.r); /* Those under the two brothers are seen from an arm's length in their scene. */
  const drop = (zone: string, k: number, x: number, y: number, z: number, e: Euler, s: number) => { const id = `${zone !== 'caina' || Math.hypot(x - close.x, z - close.z) > 6 ? zone : 'brothers'}:${k}:${y < 0 ? 'deep' : ''}`; (put.get(id) ?? put.set(id, []).get(id)!).push(new Matrix4().compose(new Vector3(x, LAKE + y, z), new Quaternion().setFromEuler(e), new Vector3(s, s, s))); };
  // Those the player can stumble on: bowed, "as far down as where shame appears" (32.34).
  for (const h of heads) { const p = polar(h.a, h.r); drop(h.a < 175 ? 'caina' : 'antenora', h.a < 175 ? 0 : 1, p.x, 0.36, p.z, new Euler(0, rand() * 6.28, (rand() - 0.5) * 0.2, 'YXZ'), 1.25); }
  // And the thousand beneath the glass (32.70), fewer and stranger as you go in.
  const field = (zone: string, a0: number, a1: number, r0: number, r1: number, n: number, supine: boolean) => { for (let i = 0; i < n; i++) { const a = a0 + rand() * (a1 - a0), r = r0 + rand() * (r1 - r0), p = polar(a, r); if (inside(p.x, p.z)) continue; const deep = (supine ? 0.22 : 0.4) + rand() ** 1.7 * 1.5, k = supine ? 2 : deep > 0.8 ? 3 + Math.floor(rand() * 2) : Math.floor(rand() * 2); drop(zone, k, p.x, -deep, p.z, supine ? new Euler(1.45 + rand() * 0.25, rand() * 6.28, 0, 'YXZ') : new Euler((rand() - 0.3) * 1.5, rand() * 6.28, (rand() - 0.5) * 0.9, 'YXZ'), 1.1 + rand() * 0.2); } };
  field('caina', 84, 180, 81, 108, 130, false); field('antenora', 164, 262, 55, 77, 120, false); field('ptolomea', 0, 360, 10, 50, 130, true);
  field('ptolomea', 310, 341, 57, 79, 46, true); /* "Not downward turned, but all of them reversed": under the hall. */ field('caina', 110, 126, 88, 97, 26, false); field('caina', 144, 178, 84, 96, 34, false); field('antenora', 233, 262, 60, 70, 24, false); field('ptolomea', 256, 304, 14, 46, 60, true);
  const sets = [...put].map(([id, ms]) => { const deep = id.endsWith('deep'), k = +id.split(':')[1], [fine, rough] = ([[deep && !id.startsWith('brothers') ? some : coarse, near], [specks, far]] as const).map(([set, to]) => { const m = new InstancedMesh(set[k], shade, ms.length); ms.forEach((x, i) => m.setMatrixAt(i, x)); m.receiveShadow = true; m.computeBoundingSphere(); to.add(m); return m; }); return { ms, fine, rough, reach: deep ? 18 : 28 }; });
  // Only those about him are drawn with care: from the rim the lake is forty metres down, and across it, or through a metre of ice, a rougher cut of the same bodies will do.
  const about = (all: boolean, x: number, y: number, z: number) => { for (const { ms, fine, rough, reach } of sets) { let n = 0, f = 0; for (const M of ms) { const e = M.elements; if (all || Math.hypot(e[12] - x, e[13] - y, e[14] - z) < reach) fine.setMatrixAt(n++, M); else rough.setMatrixAt(f++, M); } fine.count = n; rough.count = f; fine.visible = n > 0; rough.visible = f > 0; fine.instanceMatrix.needsUpdate = rough.instanceMatrix.needsUpdate = true; } };
  let was: { all: boolean; x: number; y: number; z: number } | null = null;
  G.userData.ready = pieces().then(() => {}); G.userData.tick = ((_t, _dt, sim, scene) => { pair.visible = !sim.fired.has('rams'); /* They have got up. */ const p = sim.player.p, all = !!scene; if (was && was.all === all && (all || Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z) < 2)) return; was = { all, x: p.x, y: p.y, z: p.z }; about(all, p.x, p.y, p.z); }) as Tick;
  // The two brothers, breast to breast, their hair grown together (32.41–42).
  const fineA = frozen('shade', 'shade/gaze', 0.5, 0.75), fineB = frozen('shade', 'shade/gaze', 0.2, 0.9), bald = frozen('shade', 'shade/old', 0.3, 0.5), up = frozen('shade', 'shade/gaze', 0.5, -0.15);
  const y0 = yawAt(BROTHERS.a), pair = new Group(); pair.add(set(maned(mesh(fineA)), BROTHERS.a + 0.13, BROTHERS.r, 0.26, y0 + 1.57, 0, 0, 1.3), set(maned(mesh(fineB)), BROTHERS.a - 0.14, BROTHERS.r, 0.24, y0 - 1.57, 0, 0, 1.3)); G.add(pair, set(mesh(bald), BROTHERS.a + 0.3, BROTHERS.r - 1, 0.3, y0 + 2.6, 0, 0, 1.3));
  G.add(set(maned(mesh(fineA)), BOCCA.a, BOCCA.r, 0.24, yawAt(BOCCA.a) + 2.3, 0.1, 0, 1.3), set(mesh(bald), BOCCA.a - 2, BOCCA.r - 0.7, 0.28, 1, 0, 0, 1.3), set(mesh(bald), BOCCA.a + 2.6, BOCCA.r - 0.9, 0.2, 4, 0.1, 0, 1.25));
  // "Two frozen in one hole, so that one head a hood was to the other" (32.125–126).
  // Both face the same way: Ruggieri in front and lower, Ugolino's mouth at "where the brain is to the nape united" (32.129).
  const y1 = yawAt(HOLE.a) + 1.57; G.add(set(mesh(bald), HOLE.a + 0.34, HOLE.r + 0.02, 0.04, y1, -0.1, 0.06, 1.3), set(maned(mesh(fineB)), HOLE.a, HOLE.r, 0.3, y1 - 0.06, -0.12, -0.05, 1.3));
  G.add(set(mesh(bald), BRANCA.a, BRANCA.r + 1.2, FALL.top + 0.3, yawAt(BRANCA.a) + 0.5, 0, 0, 1.3));
  // Alberigo, face to the dark, with "the manner of a crystal visor" (33.98).
  const y2 = yawAt(ALBERIGO.a), al = set(mesh(up), ALBERIGO.a, ALBERIGO.r, 0.02, y2 + 0.6, 1.4, 0, 1.3), ice = new Mesh(skinField(join([add(egg([0.036, 0.29, -0.11], [0.034, 0.024, 0.03]), 0.03), add(egg([-0.036, 0.29, -0.11], [0.034, 0.024, 0.03]), 0.03), add(limb([-0.05, 0.27, -0.1], [-0.08, 0.21, -0.07], 0.012, 0.005), 0.02), add(limb([0.05, 0.27, -0.1], [0.085, 0.2, -0.06], 0.012, 0.005), 0.02)]), [-0.12, 0.15, -0.17], [0.12, 0.36, -0.04], 0.008, 0.1), visor); al.add(ice); G.add(al, set(mesh(up), ALBERIGO.a + 3.4, ALBERIGO.r + 1.6, 0, y2 + 2, 1.45, 0, 1.3));
  for (const [a, r] of [[262, 41], [280, 43], [287, 39], [301, 29], [286, 25], [258, 30], [252, 37], [266, 44], ...OATHS.map(o => [o.a, o.r])]) G.add(set(mesh(coarse[2]), a, r, 0, a, 1.45, 0, 1.3));
  return G;
}
