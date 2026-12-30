import { BoxGeometry, Group, Mesh, MeshStandardNodeMaterial, PointLight, Vector3, type BufferGeometry } from 'three/webgpu';
import { positionWorld, uniform, vec3 } from 'three/tsl';
import gate, { BARS, LAMPS, PLAN } from '../../../levels/gate.ts';
import { BAY } from '../../../levels/gate/shore.ts';
import type { Sim } from '../../../sim/sim.ts';
import { hooded } from './bodies.ts';
import { dress, has, joined, stood } from '../pieces.ts';
import { matter } from './matter.ts';
import { chain, RU } from './river.ts';
import { finish, merge, noise, sheet, tube } from './shape.ts';
import { mx_noise_float } from '../../noise.ts';

/** A drowned boat going round for ever: a raft of planks on broken ribs, and two who have stopped looking up. Its own origin is the middle of the deck. */
function hulk(rand: () => number): Group {
  const g = new Group(), h = BAY.hulk, wood: BufferGeometry[] = [], n = 9;
  for (let i = 0; i < n; i++) { const w = h * 2 / n, x = -h + (i + 0.5) * w, a = h + (rand() - 0.3) * 1.1, b = h + (rand() - 0.3) * 1.1, p = new BoxGeometry(w * 0.93, 0.22, a + b, 1, 1, 6); p.rotateZ((rand() - 0.5) * 0.05); p.translate(x, -0.13 + rand() * 0.03, (a - b) / 2); wood.push(finish(p)); }
  for (const s of [-1, 1]) {
    wood.push(sheet(16, 6, (u, v) => [s * (h * (1 - (Math.abs(u * 2 - 1) ** 3) * 0.3) + Math.sin(v * Math.PI) * 0.5), 0.35 - v * 3.4 + noise(u * 9, v * 3, s) * 0.25, (u - 0.5) * (h * 2 + 2.4)], s > 0));
    for (let i = 0; i < 5; i++) { const z = -h + 0.4 + i * (h * 2 - 0.8) / 4, up = 0.45 + rand() * 0.75; wood.push(tube([[s * (h - 0.5), -2.6, z, 0.2], [s * (h + 0.45), -0.7, z, 0.24], [s * (h + 0.5), 0.3, z, 0.18], [s * (h + 0.1), up, z + (rand() - 0.5) * 0.5, 0.05]], 6)); }
  }
  wood.push(tube([[0, -2.8, -h - 0.4, 0.4], [0, 0, -h - 1.3, 0.3], [0, 0.8, -h - 1.5, 0.2], [0.1, 1.3, -h - 1.2, 0.07]], 7));
  const grown = has('shade-b'), dead = grown ? [joined('shade-b', [-1, 1].map(s => stood('shade-b', [s * (h - 0.75), -0.05, -h + 0.9 + rand() * 0.8], [0.8, 1.74, 0.72], rand() * 6, false, [0.12, 0])))] : [-1, 1].map(s => { const c = hooded({ bow: 1.3, seed: 60 + Math.floor(rand() * 90), arms: false }); c.scale(1.05, 0.95, 1.1); c.rotateY(rand() * 6); c.translate(s * (h - 0.75), 0, -h + 0.9 + rand() * 0.8); return c; });
  const a = new Mesh(merge(wood), matter('hull')), b = new Mesh(grown ? dead[0] : merge(dead), grown ? dress('shade-b', { tint: [0.5, 0.52, 0.55], grey: 0.6, open: true }) : matter('bone')); a.castShadow = b.castShadow = a.receiveShadow = true; g.add(a, b); return g;
}
/** The bay of the three lamps: what floats in it, what burns in it, and the grille that opens for it. */
export function bay(rand: () => number): { g: Group; tick: (sim: Sim | null, blend: number, dt: number, scene: boolean) => void } {
  const g = new Group(), model = [hulk(rand), hulk(rand)], boats = gate.movers.filter(m => m.id.startsWith('hulk')).map((m, i) => { const o = model[i % 2].clone(), s = gate.solids.find(q => q.id === m.solid)!; o.position.set(s.c.x, s.c.y + s.h.y, s.c.z); o.rotation.y = i < 2 ? 0 : Math.PI; g.add(o); return { id: m.id, o, up: s.h.y }; });
  // Each lamp is a basket of iron on a post, big enough to be seen from the far bank.
  const iron: BufferGeometry[] = [], lamps = LAMPS.map((p, i) => {
    const y = p.y; iron.push(tube([[p.x, y - 0.3, p.z, 0.3], [p.x, y + 0.4, p.z, 0.13], [p.x, y + 2.1, p.z, 0.1], [p.x, y + 2.3, p.z, 0.32]], 8));
    for (let j = 0; j < 8; j++) { const a = j / 8 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); iron.push(tube([[p.x + c * 0.2, y + 2.25, p.z + s * 0.2, 0.05], [p.x + c * 0.62, y + 2.7, p.z + s * 0.62, 0.05], [p.x + c * 0.66, y + 3.5, p.z + s * 0.66, 0.05], [p.x + c * 0.8, y + 3.9, p.z + s * 0.8, 0.015]], 5)); }
    const lit = uniform(0), m = new MeshStandardNodeMaterial({ color: 0x050403, roughness: 1 }), q = positionWorld as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    m.emissiveNode = vec3(1, 0.36, 0.08).mul(mx_noise_float(vec3(q.x.mul(3), q.y.mul(2).sub(RU.time.mul(4)), q.z.mul(3))).mul(1.1).add(0.9)).mul(lit).mul(2.6) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    const fire = new Mesh(merge([0, 1, 2, 3, 4].map(j => { const a = j * 1.26, r = j ? 0.24 : 0; return tube([[p.x + Math.cos(a) * r, y + 2.4, p.z + Math.sin(a) * r, 0.24], [p.x + Math.cos(a) * r * 1.2, y + 3.0, p.z + Math.sin(a) * r * 1.2, 0.2], [p.x + Math.cos(a) * r * 0.4, y + (j ? 3.7 : 4.5), p.z + Math.sin(a) * r * 0.4, 0.02]], 6); })), m); g.add(fire);
    return { id: ['lampW', 'lampN', 'lampC'][i], p, lit, fire };
  });
  const posts = new Mesh(merge(iron), matter('iron')); posts.castShadow = true; g.add(posts);
  const glow = new PointLight(0xffa050, 0, 46, 1.6), eye = new Vector3(); g.add(glow);
  // The grille on the margin, and its wings down either side.
  const top = -20;
  const s = gate.solids.find(q => q.id === BARS)!, x0 = s.c.x - s.h.x, x1 = s.c.x + s.h.x, low = s.c.y - s.h.y, y0 = top - 0.4, y1 = s.c.y + s.h.y, z = s.c.z, rods: BufferGeometry[] = [];
  for (let i = 0; i <= 32; i++) { const x = x0 + (x1 - x0) * i / 32, big = i % 8 === 0, foot = Math.abs(x - s.c.x) > 6.9 ? low : y0; rods.push(tube([[x, foot, z, big ? 0.17 : 0.08], [x, y1 - 0.2, z, big ? 0.17 : 0.08], [x, y1 + (big ? 1.2 : 0.5), z, 0.01]], 6)); }
  for (const y of [y0 + 0.5, (y0 + y1) / 2 + 0.6, y1 - 0.4]) rods.push(tube([[x0, y, z, 0.11], [x1, y, z, 0.11]], 6)); for (const y of [-24, -28, -32]) for (const e of [-1, 1]) rods.push(tube([[s.c.x + e * 7, y, z, 0.11], [s.c.x + e * s.h.x, y, z, 0.11]], 6)); rods.push(...chain(new Vector3(-62, y0 + 2.4, z + 0.25), new Vector3(-58, y0 + 2.6, z + 0.25), 0.16));
  const bars = new Mesh(merge(rods), matter('iron')); bars.castShadow = true; g.add(bars); let drop = 0;
  return { g, tick: (sim, blend, dt, scene) => {
    for (const b of boats) { const m = sim?.movers.find(q => q.id === b.id); if (m) b.o.position.set(m.prev.x + (m.c.x - m.prev.x) * blend, m.c.y + b.up, m.prev.z + (m.c.z - m.prev.z) * blend); }
    let best = Infinity, on = 0; const P = sim?.player.p; if (P) eye.set(P.x, P.y, P.z);
    for (const l of lamps) { const to = sim?.fired.has(l.id) ? 1 : 0; l.lit.value += (to - l.lit.value) * Math.min(1, dt * 2); l.fire.visible = l.lit.value > 0.01; const d = eye.distanceToSquared(l.p as Vector3); if (to && d < best) { best = d; on = l.lit.value; glow.position.set(l.p.x, l.p.y + 3.4, l.p.z); } }
    glow.intensity = 260 * on; drop += ((sim?.hidden.has(BARS) ? 1 : 0) - drop) * Math.min(1, dt * 1.6); bars.position.y = -drop * 7; bars.visible = drop < 0.97 && !scene;
  } };
}
export const inBay = (x: number, z: number) => Math.abs(x - BAY.x) < 9 && z < PLAN.bank.z0 + 9;
