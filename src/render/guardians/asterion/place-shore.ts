import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry, type Matrix4 } from 'three/webgpu';
import { mx_noise_float } from '../../noise.ts';
import { dress, has, joined, stood } from '../../props/pieces.ts';
import { rng } from '../../../sim/math.ts';
import { PASSAGE } from '../../../sim/guardians/asterion/plan.ts';
import { Mason, now, put, rock, stone, T, V, wob, type Q } from './place-stuff.ts';
const { abs, attribute, float, mix, smoothstep, uv, vec3 } = T;

/** Where the throat of the passage opens on the far side, metres beyond its door. */ export const OUT = 16.5;
const m = PASSAGE.p, Z = m.z - OUT, /** The river, below the ledge. */ DEEP = 15;
const plain = (name: string, colour: Q) => { const k = new MeshBasicNodeMaterial({ side: DoubleSide }); k.fog = false; k.colorNode = colour; k.name = name; return k; }, shown = (g: BufferGeometry, k: MeshBasicNodeMaterial, order = 0) => { const o = new Mesh(g, k); o.frustumCulled = false; o.renderOrder = order; return o; };

/** The rock of the ledge and of the mouth: scanned boulders of the Dark Wood without their moss, and the cliffs of this same circle. Five draws. */
function scanned(): Mesh[] {
  const r = rng(77), lie: Record<string, Matrix4[]> = { 'cliff-a': [], 'cliff-b': [], 'wood/boulder0': [], 'wood/boulder1': [], 'wood/boulder2': [] }, set = (n: string, ...a: [[number, number, number], [number, number, number], number, boolean?, [number, number]?]) => lie[n].push(stood(n, ...a)); let k = 0;
  const heap = (x: number, y: number, z: number, s: number) => set(`wood/boulder${k++ % 3}`, [x, y, z], [s * (0.9 + r() * 0.4), s * (0.6 + r() * 0.35), s * (0.9 + r() * 0.4)], r() * 6.28, false, [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5]);
  // Along both sides of the way and round the end of it they lie over its edge, great ones below and small ones between.
  for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const z = Z - 0.2 - i * 0.92; heap(m.x + s * (3.05 + r() * 0.35), m.y - 0.75 - r() * 0.3, z + r() * 0.3, 1.5 + r() * 0.8); heap(m.x + s * (4.3 + r() * 0.7), m.y - 1.8 - r() * 0.7, z, 2.3 + r() * 1.2); if (i % 2) heap(m.x + s * (2.45 + r() * 0.15), m.y - 0.1, z + 0.4, 0.35 + r() * 0.3); } set('cliff-b', [m.x + s * 4.2, m.y - 0.7, Z - 3.6], [10, 16, 3.4], s * Math.PI / 2, true); }
  for (let i = 0; i < 7; i++) heap(m.x + (i - 3) * 0.95 + (r() - 0.5) * 0.3, m.y - 0.95 - r() * 0.25, Z - 7.6 - r() * 0.5, 1.4 + r() * 0.6); for (let i = 0; i < 6; i++) heap(m.x + (i - 2.5) * 1.5, m.y - 2.4 - r() * 0.6, Z - 8.4, 2.4 + r()); set('cliff-a', [m.x, m.y - 0.9, Z - 7.6], [10, 15, 3], Math.PI, true);
  // The mouth: the cliff stands forward of the throat on either hand, one slab before another, and hangs over it.
  for (const s of [-1, 1]) { set('cliff-a', [m.x + s * 6.1, m.y - 2.5, Z - 0.1], [6.8, 11.5, 3.2], s > 0 ? Math.PI : 0, false, [0, s * -0.05]); set('cliff-b', [m.x + s * 5.2, m.y - 3, Z + 1.6], [5, 15, 3], s > 0 ? 0.2 : Math.PI - 0.2); set('cliff-b', [m.x + s * 12.5, m.y - 9, Z + 0.4], [12, 26, 5], s * 0.3); heap(m.x + s * 3.3, m.y - 0.5, Z - 0.3, 2.1); }
  set('cliff-a', [m.x + 0.4, m.y + 6.5, Z + 0.3], [9, 7, 3.4], Math.PI, false, [0.12, 0.04]); set('cliff-b', [m.x - 1, m.y + 10.5, Z + 1.4], [19, 17, 5], 0);
  const look = { tint: [0.62, 0.6, 0.62] as [number, number, number], grey: 0.85, grain: 2.2 };
  return Object.entries(lie).map(([n, at]) => { const o = new Mesh(joined(n, at), dress(n, look)); o.name = `asterion:ledge:${n}`; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; });
}

/** "The river of blood, within which boiling is whoe'er by violence doth injure others" (12.47-48). What Dante comes out to with the horn in his hand: a ledge, the red water a long way down, and on the other side of it nothing but the night of the seventh circle. */
export class Shore {
  readonly root = new Group();
  constructor() {
    const L = attribute('position', 'vec3') as Q, x = L.x.sub(m.x), z = L.z.sub(Z).negate();
    // Everything far stands round him in rings, well inside the wall of the pit, so that no edge of it is ever seen: the night, burning low down where the river goes away under it, and black over the mountain.
    const ring = (back: number, y0: number, top: (a: number, i: number) => number, n: number) => { const p: number[] = [], at = (i: number, y: number) => { const a = (i / n * 2 - 1) * 1.85; return [m.x + Math.sin(a) * back, y, Z + 6 - Math.cos(a) * back]; }, T0 = (i: number) => top((i / n * 2 - 1) * 1.85, i); for (let i = 0; i < n; i++) p.push(...at(i, y0), ...at(i + 1, y0), ...at(i + 1, T0(i + 1)), ...at(i, y0), ...at(i + 1, T0(i + 1)), ...at(i, T0(i))); const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); return g; }, B0 = m.y - DEEP - 3;
    const X = T.atan(x, z.add(6)).mul(215).toVar(), h = L.y.sub(m.y - DEEP).div(120), smoke = mx_noise_float(vec3(X.mul(0.011).add(now.mul(0.012)), L.y.mul(0.034).sub(now.mul(0.05)), now.mul(0.02))).add(mx_noise_float(vec3(X.mul(0.03).add(now.mul(0.03)), L.y.mul(0.09).sub(now.mul(0.11)), 4)).mul(0.45)).toVar(), low = T.exp(h.max(0).mul(-4.6)).toVar(), mid = T.exp(abs(X.add(26)).mul(-0.009));
    this.root.add(shown(ring(215, B0, () => m.y + 260, 60), plain('asterion:evening', vec3(1.5, 0.2, 0.07).mul(low).mul(mid.mul(0.8).add(0.28)).mul(smoke.mul(0.75).add(0.95).max(0.12)).add(vec3(0.02, 0.006, 0.007))), -3));
    // The far bank and what stands on it, one black edge before another.
    const far = (k: number, back: number, y: number, tall: number, shade: Q) => this.root.add(shown(ring(back, B0, (a, i) => m.y - DEEP + y + tall * (0.5 + 0.5 * wob(i * 0.13, k, 3)) * (0.35 + 0.65 * Math.min(1, Math.abs(a + 0.12) / 0.8)) + Math.max(0, wob(i * 0.9, k, 9)) * tall * 0.16 + wob(i * 2.3, k, 5) * tall * 0.035, 220), plain('asterion:bank', shade), -2)), foot = smoothstep(9, 0, L.y.sub(m.y - DEEP));
    far(1, 200, 6, 40, vec3(0.17, 0.027, 0.014)); far(2, 165, 2, 24, vec3(0.075, 0.012, 0.008).add(vec3(0.12, 0.012, 0.004).mul(foot))); far(3, 126, 0, 11, vec3(0.018, 0.004, 0.003).add(vec3(0.28, 0.026, 0.007).mul(foot.mul(foot))));
    // The river. It boils, it is thick, and it gives its own light.
    const water = new PlaneGeometry(430, 216, 1, 1).rotateX(-Math.PI / 2).translate(m.x, m.y - DEEP, Z - 107), flow = x.add(now.mul(6.5)), a = mx_noise_float(vec3(flow.mul(0.05), z.mul(0.15), now.mul(0.16))).toVar(), b = mx_noise_float(vec3(flow.mul(0.19).add(a.mul(1.6)), z.mul(0.62), now.mul(0.42))).toVar(), hot = smoothstep(0.02, 0.6, a.mul(0.7).add(b.mul(0.55))).toVar(), boil = smoothstep(0.36, 0.6, mx_noise_float(vec3(flow.mul(0.7), z.mul(1.1), now.mul(1.7)))).mul(smoothstep(-0.1, 0.4, a)), away = smoothstep(0, 130, z);
    this.root.add(shown(water, plain('asterion:river', mix(vec3(0.075, 0.004, 0.003), vec3(1.05, 0.085, 0.022), hot.mul(0.8).add(away.mul(0.45)).clamp(0, 1)).add(vec3(1.5, 0.34, 0.08).mul(boil).mul(0.6))), -1));
    // What goes up from it: curtains of red steam, thin enough to see the bank by.
    for (const [i, back, hi, much] of [[0, 14, 17, 0.2], [1, 34, 21, 0.3], [2, 64, 27, 0.3], [3, 105, 32, 0.24]]) { const g = new PlaneGeometry(330, hi, 1, 1).translate(m.x, m.y - DEEP + hi / 2 - 1, Z - back), k = plain('asterion:reek', vec3(0.85, 0.12, 0.045)); k.transparent = true; k.depthWrite = false; k.blending = AdditiveBlending; const q = uv() as Q, s = 34 / (back + 14); k.opacityNode = smoothstep(-0.1, 0.8, mx_noise_float(vec3(x.mul(0.045 + 0.03 * s).add(i * 9).add(now.mul(0.1)), L.y.mul(0.1).sub(now.mul(0.42)), now.mul(0.1))).add(mx_noise_float(vec3(x.mul(0.13 + 0.09 * s).add(now.mul(0.2)), L.y.mul(0.24).sub(now.mul(0.95)), i)).mul(0.5))).mul(smoothstep(1, 0.25, q.y)).mul(smoothstep(0, 0.06, q.y)).mul(much); this.root.add(shown(g, k, 5 + i)); }
    // The ledge: broken off to left and right, and the mouth he comes out by, ragged.
    if (has('cliff-a', 'cliff-b', 'wood/boulder0', 'wood/boulder1', 'wood/boulder2')) { this.root.add(...scanned()); return; }
    const M = new Mason(909), r = rng(77); for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, u = r(), q = 0.55 + r() * 1.1; rock(M, i + 610, 1, V(m.x + s * (2.7 + q * 0.55 + r() * 1.6), m.y - q * 0.7 + r() * 0.25, Z - u * 7.5), V(q * 1.2, q * 0.8, q)); }
    for (let i = 0; i < 9; i++) { const q = 0.7 + r() * 0.8; rock(M, i + 650, 1, V(m.x + (r() * 2 - 1) * 2.6, m.y - q * 1.02 - r() * 0.2, Z - 7 - r() * 0.8), V(q * 1.3, q, q)); }
    for (let i = 0; i < 22; i++) { const t = (i + 0.5) / 22 * Math.PI, c = Math.cos(t), s = Math.sin(t), q = 1.1 + r() * 1.3; rock(M, i + 700, 2, V(m.x + Math.sign(c) * Math.abs(c) ** 0.5 * (2.95 + q * 0.75), m.y + s ** 0.6 * (7 + q * 0.55), Z + 0.4 - r() * 1.4), V(q, q * 1.15, q * 1.2)); }
    M.end(0.5); this.root.add(put(M.geometry(), stone(() => ({ pos: attribute('position', 'vec3'), P: attribute('position', 'vec3').sub(vec3(m.x, m.y, Z)), seed: float(0.31), dirt: float(0.1) }), { name: 'ledge', grain: 3.6 }), false));
  }
}
