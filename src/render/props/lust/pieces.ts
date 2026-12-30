import { Group, InstancedMesh, Matrix4 } from 'three/webgpu';
import type { Solid } from '../../../sim/types.ts';
import level from '../../../levels/lust.ts';
import { AXIS } from '../../../levels/lust/plan.ts';
import type { Tick } from '../types.ts';
import { Copies, dress, has, joined, single, stood, type Dress } from '../pieces.ts';
import { flow } from './shades.ts';

/** The storm has washed the colour out of all of it, and it is wet. */
export const LOOK: Dress = { tint: [0.46, 0.48, 0.55], grey: 0.35, grain: 1.3 }, HANG = ['float-a', 'float-b'], MEN = ['menhir-a', 'menhir-b', 'menhir-d'];
const hangs = (id: string) => id.startsWith('isle-') || id.startsWith('float'), stands = (id: string) => id.startsWith('menhir');
/** Whether a grown figure stands in for this stone, so that nothing need be carved for it. */
export const grown = (s: Solid) => hangs(s.id) && has(...HANG) || stands(s.id) && has(...MEN, 'menhir-c');
/** The floors the storm has torn loose, each with the ruin it was torn from hanging below, and the stones that stand along the way. */
export function figures(): Group {
  const g = new Group(); g.name = 'grown'; const at = new Map<string, ReturnType<typeof stood>[]>(), put = (n: string, m: ReturnType<typeof stood>) => { const l = at.get(n); if (l) l.push(m); else at.set(n, [m]); }; let h = 0, k = 0;
  for (const s of level.solids) {
    if (!grown(s)) continue; const w = s.h.x * 2, d = s.h.z * 2;
    /* The other has a hole in its floor. */ if (s.id === 'isle-flung') { put('float-a', stood('float-a', [s.c.x, s.c.y + s.h.y + 0.02, s.c.z], [w * 1.03, d * 1.18, d * 1.03], s.yaw, true)); continue; }
    if (hangs(s.id)) put(HANG[h++ % 2]!, stood(HANG[(h - 1) % 2]!, [s.c.x, s.c.y + s.h.y + 0.02, s.c.z], [w * 1.03, Math.max(w, d) * 1.18, d * 1.03], s.yaw + (Math.abs(w - d) < 1.2 ? (h % 4) * Math.PI / 2 : (h % 2) * Math.PI), true));
    else if (d > w * 2) put('menhir-c', stood('menhir-c', [s.c.x, s.c.y - s.h.y - 0.25, s.c.z], [d * 1.08, s.h.y * 2 + 0.35, w * 1.35], s.yaw + Math.PI / 2));
    else { const n = MEN[k++ % 3]!; put(n, stood(n, [s.c.x, s.c.y - s.h.y - 0.3, s.c.z], [w * 1.15, s.h.y * 2 + 0.5, d * 1.2], s.yaw, false, [0.05, 0.07])); }
  }
  // The great drum of the tower was shored up once, by whoever thought that it could be.
  if (has('buttress')) for (const [x, z, yaw] of [[-12, 1, 0], [-3, 1, 0], [6, 1, 0], [15, 1, 0], [-12, -1, Math.PI], [-2, -1, Math.PI], [9, -1, Math.PI], [1, -11, Math.PI / 2], [1, 9, Math.PI / 2]] as const) {
    const side = yaw === Math.PI / 2, X = side ? AXIS.x + 18.9 : AXIS.x + x, Z = side ? AXIS.z + z : AXIS.z + z * 18.9; put('buttress', stood('buttress', [X, -29, Z], [3.6, 20.4, 3.4], yaw));
  }
  for (const [n, l] of at) g.add(new Copies(n, l, LOOK, n.startsWith('float') ? 26 : 18, false)); return g;
}
/** What else was torn from the tower, still going round it: corners, a gate, lengths of wall, turned any way up. Nothing can reach them. */
export function wreck(r: () => number): Group {
  const g = new Group(), kinds = ['corner', 'arch', 'wall', 'float-b', 'corner', 'wall'].filter(n => has(n)), at = new Map<string, ReturnType<typeof stood>[]>(), isles = level.solids.filter(s => s.id.startsWith('isle-')); if (!kinds.length) return g;
  const SIZE: Record<string, [number, number, number]> = { corner: [7, 12, 7], arch: [9, 9.6, 2.9], wall: [9.5, 8.6, 3], 'float-b': [8, 10, 8] };
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2 + r() * 0.2, d = 58 + r() * 18, x = AXIS.x + Math.sin(a) * d, z = AXIS.z + Math.cos(a) * d, y = 12 + r() * 44, k = 0.7 + r() * 0.8; if (z > -212 || isles.some(s => Math.hypot(s.c.x - x, s.c.z - z) < 19)) continue;
    const n = kinds[i % kinds.length]!, s = SIZE[n]!, m = stood(n, [x, y, z], [s[0] * k, s[1] * k, s[2] * k], r() * 6.28, false, [(r() - 0.5) * 1.1, (r() - 0.5) * 1.1]), l = at.get(n); if (l) l.push(m); else at.set(n, [m]);
  }
  const hub = new Group(), all = new Group(); hub.position.set(AXIS.x, 0, AXIS.z); all.position.set(-AXIS.x, 0, -AXIS.z); hub.add(all); for (const [n, l] of at) all.add(new Copies(n, l, { ...LOOK, grain: undefined }, 12, false)); g.add(hub);
  const tick: Tick = () => { const t = flow.value; hub.rotation.y = Math.sin(t * 0.021) * 0.06; hub.position.y = Math.sin(t * 0.17) * 0.7; }; g.userData.tick = tick; return g;
}
/** What hangs under the one floor that travels. */
export const under = (s: Solid): Group | null => { if (!has('float-b')) return null; const g = single('float-b', { ...LOOK, grain: undefined }), w = s.h.x * 1.86; g.children[0]!.applyMatrix4(stood('float-b', [s.c.x, s.c.y + s.h.y - 0.55, s.c.z], [w, w * 1.2, w], s.yaw, true)); return g; };
/** The teeth as the wind leaves rock: thin beds laid on each other, worn to a waist and wide again, course over course down into the dark. Null where the figures could not be had. */
export function stacks(teeth: Solid[]): { root: Group; put(i: number, x: number, y: number): void; done(): void } | null {
  if (!has('tooth-a', 'tooth-b')) return null; const root = new Group(), kinds = ['tooth-a', 'tooth-b'], T = 10.5;
  const all = kinds.map((n, q) => {
    const mine = teeth.map((_, i) => i).filter(i => i % 2 === q), one: Matrix4[] = []; for (let k = 0, y = 0, w = 2.5; y < 96; k++) { const h = T * (0.86 + ((k * 7) % 5) * 0.07); one.push(stood(n, [0, -y, 0], [w, h + 0.5, w], k * 2.3 + q, true, [((k * 5) % 3 - 1) * 0.03, ((k * 3) % 4 - 1.5) * 0.025])); y += h * 0.74; w = Math.min(6, w * 1.13); }
    const o = new InstancedMesh(joined(n, one, 2), dress(n, LOOK), mine.length); o.receiveShadow = o.castShadow = true; o.frustumCulled = false; root.add(o); return { mine, o };
  });
  const M = new Matrix4();
  return { root, put: (i, x, y) => { const s = teeth[i]!, k = all[i % 2]!; k.o.setMatrixAt(k.mine.indexOf(i), M.makeRotationY(s.yaw).setPosition(s.c.x + x, s.c.y + s.h.y + y + 0.02, s.c.z)); }, done: () => { for (const k of all) k.o.instanceMatrix.needsUpdate = true; } };
}
