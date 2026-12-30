import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import { mx_noise_float } from '../../noise.ts';
import { rng } from '../../../sim/math.ts';
import { PASSAGE } from '../../../sim/guardians/asterion/plan.ts';
import { Mason, now, put, rock, stone, T, V, wob, type Q } from './place-stuff.ts';
const { abs, attribute, float, mix, smoothstep, uv, vec3 } = T;

/** Where the throat of the passage opens on the far side, metres beyond its door. */ export const OUT = 16.5;
const m = PASSAGE.p, Z = m.z - OUT, /** The river, below the ledge. */ DEEP = 15;
const plain = (name: string, colour: Q) => { const k = new MeshBasicNodeMaterial({ side: DoubleSide }); k.fog = false; k.colorNode = colour; k.name = name; return k; }, shown = (g: BufferGeometry, k: MeshBasicNodeMaterial, order = 0) => { const o = new Mesh(g, k); o.frustumCulled = false; o.renderOrder = order; return o; };

/** "The river of blood, within which boiling is whoe'er by violence doth injure others" (12.47-48). What Dante comes out to with the horn in his hand: a ledge, the red water a long way down, and on the other side of it nothing but the night of the seventh circle. */
export class Shore {
  readonly root = new Group();
  constructor() {
    const L = attribute('position', 'vec3') as Q, x = L.x.sub(m.x), z = L.z.sub(Z).negate();
    // The night: burning low down, where the river goes away under it, and black over the mountain.
    const sky = new PlaneGeometry(760, 260, 1, 1).translate(m.x, m.y + 92, Z - 262), h = L.y.sub(m.y - DEEP).div(120), smoke = mx_noise_float(vec3(x.mul(0.011), L.y.mul(0.034).sub(now.mul(0.05)), now.mul(0.02))).add(mx_noise_float(vec3(x.mul(0.03), L.y.mul(0.09).sub(now.mul(0.11)), 4)).mul(0.45)).toVar(), low = T.exp(h.max(0).mul(-4.6)).toVar(), mid = T.exp(abs(x.add(26)).mul(-0.011));
    this.root.add(shown(sky, plain('asterion:evening', vec3(1.5, 0.2, 0.07).mul(low).mul(mid.mul(0.8).add(0.28)).mul(smoke.mul(0.75).add(0.95).max(0.12)).add(vec3(0.02, 0.006, 0.007))), -3));
    // The far bank and what stands on it, one black edge before another.
    const far = (k: number, back: number, y: number, tall: number, shade: Q) => { const p: number[] = [], top = (i: number) => m.y - DEEP + y + tall * (0.5 + 0.5 * wob(i * 0.21, k, 3)) * (0.35 + 0.65 * Math.min(1, Math.abs(i - 41) / 22)) + Math.max(0, wob(i * 1.7, k, 9)) * tall * 0.2, X = (i: number) => m.x + (i - 45) * 7.4; for (let i = 0; i < 90; i++) p.push(X(i), m.y - DEEP - 3, Z - back, X(i + 1), m.y - DEEP - 3, Z - back, X(i + 1), top(i + 1), Z - back, X(i), m.y - DEEP - 3, Z - back, X(i + 1), top(i + 1), Z - back, X(i), top(i), Z - back); const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); this.root.add(shown(g, plain('asterion:bank', shade), -2)); }, foot = smoothstep(9, 0, L.y.sub(m.y - DEEP));
    far(1, 225, 6, 44, vec3(0.17, 0.027, 0.014)); far(2, 172, 2, 26, vec3(0.075, 0.012, 0.008).add(vec3(0.12, 0.012, 0.004).mul(foot))); far(3, 128, 0, 11, vec3(0.018, 0.004, 0.003).add(vec3(0.28, 0.026, 0.007).mul(foot.mul(foot))));
    // The river. It boils, it is thick, and it gives its own light.
    const water = new PlaneGeometry(420, 150, 1, 1).rotateX(-Math.PI / 2).translate(m.x, m.y - DEEP, Z - 74), flow = x.add(now.mul(3.4)), a = mx_noise_float(vec3(flow.mul(0.05), z.mul(0.15), now.mul(0.12))).toVar(), b = mx_noise_float(vec3(flow.mul(0.19).add(a.mul(1.6)), z.mul(0.62), now.mul(0.3))).toVar(), hot = smoothstep(0.02, 0.6, a.mul(0.7).add(b.mul(0.55))).toVar(), boil = smoothstep(0.36, 0.6, mx_noise_float(vec3(flow.mul(0.7), z.mul(1.1), now.mul(1.3)))).mul(smoothstep(-0.1, 0.4, a)), away = smoothstep(0, 130, z);
    this.root.add(shown(water, plain('asterion:river', mix(vec3(0.075, 0.004, 0.003), vec3(1.05, 0.085, 0.022), hot.mul(0.8).add(away.mul(0.45)).clamp(0, 1)).add(vec3(1.5, 0.34, 0.08).mul(boil).mul(0.5))), -1));
    // What goes up from it: three curtains of red steam, thin enough to see the bank by.
    for (const [i, back, hi] of [[0, 34, 16], [1, 70, 24], [2, 110, 30]]) { const g = new PlaneGeometry(330, hi, 1, 1).translate(m.x, m.y - DEEP + hi / 2 - 1, Z - back), k = plain('asterion:reek', vec3(0.85, 0.12, 0.045)); k.transparent = true; k.depthWrite = false; k.blending = AdditiveBlending; const q = uv() as Q; k.opacityNode = smoothstep(-0.15, 0.75, mx_noise_float(vec3(x.mul(0.045).add(i * 9), L.y.mul(0.1).sub(now.mul(0.3)), now.mul(0.07))).add(mx_noise_float(vec3(x.mul(0.13), L.y.mul(0.26).sub(now.mul(0.7)), i)).mul(0.5))).mul(smoothstep(1, 0.25, q.y)).mul(smoothstep(0, 0.06, q.y)).mul(0.2); this.root.add(shown(g, k, 5 + i)); }
    // The ledge: broken off to left and right, and the mouth he comes out by, ragged.
    const M = new Mason(909), r = rng(77); for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, u = r(), q = 0.55 + r() * 1.1; rock(M, i + 610, 1, V(m.x + s * (2.7 + q * 0.55 + r() * 1.6), m.y - q * 0.7 + r() * 0.25, Z - u * 7.5), V(q * 1.2, q * 0.8, q)); }
    for (let i = 0; i < 9; i++) { const q = 0.7 + r() * 0.8; rock(M, i + 650, 1, V(m.x + (r() * 2 - 1) * 2.6, m.y - q * 1.02 - r() * 0.2, Z - 7 - r() * 0.8), V(q * 1.3, q, q)); }
    for (let i = 0; i < 22; i++) { const t = (i + 0.5) / 22 * Math.PI, c = Math.cos(t), s = Math.sin(t), q = 1.1 + r() * 1.3; rock(M, i + 700, 2, V(m.x + Math.sign(c) * Math.abs(c) ** 0.5 * (2.95 + q * 0.75), m.y + s ** 0.6 * (7 + q * 0.55), Z + 0.4 - r() * 1.4), V(q, q * 1.15, q * 1.2)); }
    M.end(0.5); this.root.add(put(M.geometry(), stone(() => ({ pos: attribute('position', 'vec3'), P: attribute('position', 'vec3').sub(vec3(m.x, m.y, Z)), seed: float(0.31), dirt: float(0.1) }), { name: 'ledge', grain: 3.6 }), false));
  }
}
