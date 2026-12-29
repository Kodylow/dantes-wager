import { BufferAttribute, BufferGeometry, Group, PointLight } from 'three/webgpu';
import { Build, block, curve, lathe, place, range, tick, tube, type P3, type Rand } from './core.ts';
import { rockGeo } from './stone.ts';

/** Camera-facing flame cards rooted at `at`. Use with material 'flame'; merges with other flames into one draw call. Keep it upright. */
export function flameGeo(rand: Rand, o: { w?: number; h?: number; at?: P3; cards?: number } = {}): BufferGeometry {
  const w = o.w ?? 0.5, h = o.h ?? 1, [x, y, z] = o.at ?? [0, 0, 0], n = o.cards ?? 3, p: number[] = [], s: number[] = [], f: number[] = [];
  for (let i = 0; i < n; i++) { const k = i ? range(rand, 0.5, 0.85) : 1, seed = rand(), dx = i ? range(rand, -0.28, 0.28) * w : 0, dz = i ? range(rand, -0.28, 0.28) * w : 0; for (const [cx, cy] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { p.push(x + dx, y, z + dz); s.push(w * k, h * k, 0); f.push(cx, cy, seed); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(s), 3)); g.setAttribute('form', new BufferAttribute(new Float32Array(f), 3)); return g;
}
/** Warm flickering point light. Lights cost every lit pixel in the level: at most three or four per view. */
export function firelight(rand: Rand, power = 30, reach = 14, color = 0xff7a30): PointLight { const l = new PointLight(color, power, reach, 1.8), s = rand() * 50; return tick(l, t => { t += s; l.intensity = power * (0.82 + 0.1 * Math.sin(t * 11.3) + 0.08 * Math.sin(t * 17.9 + 2) + 0.07 * Math.sin(t * 5.1)); }); }
/** Bare fire: flames over coals. */
export function fire(rand: Rand, o: { w?: number; h?: number; light?: number } = {}): Group { const w = o.w ?? 1.2, h = o.h ?? 2, b = new Build().add('flame', flameGeo(rand, { w, h, cards: 5 })); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = w * 0.13 * Math.sqrt(i); b.add(i % 3 ? 'rock' : 'ember', place(rockGeo(rand, { size: [w * 0.11, w * 0.07, w * 0.11], detail: 2 }), Math.cos(a) * d, w * 0.03, Math.sin(a) * d)); } if (o.light) { const l = firelight(rand, o.light); l.position.y = h * 0.4; b.child(l); } return b.done(); }

/** Torch. `mount`: 'wall' puts the wall at z = 0 with the torch leaning out towards -Z; 'stand' is a floor pole; 'hand' has its grip at the origin. `light` adds a point light of that power. */
export function torch(rand: Rand, o: { mount?: 'wall' | 'stand' | 'hand'; h?: number; light?: number } = {}): Group {
  const m = o.mount ?? 'wall', b = new Build(), head = (y: number, z: number) => {
    b.add('iron', place(lathe([[0.03, 0], [0.05, 0.03], [0.045, 0.1], [0.1, 0.2], [0.115, 0.27], [0.1, 0.28], [0.06, 0.2]], 10, { crease: 0.4 }), 0, y, z)); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; b.add('iron', tube([[Math.cos(a) * 0.09, y + 0.18, z + Math.sin(a) * 0.09], [Math.cos(a) * 0.135, y + 0.3, z + Math.sin(a) * 0.135], [Math.cos(a) * 0.1, y + 0.45, z + Math.sin(a) * 0.1]], t => 0.011 * (1.15 - t), 4)); }
    b.add('ember', place(rockGeo(rand, { size: [0.08, 0.07, 0.08], detail: 3 }), 0, y + 0.27, z)).add('flame', flameGeo(rand, { w: 0.42, h: 0.95, at: [0, y + 0.22, z], cards: 3 })); if (o.light) { const l = firelight(rand, o.light, 11); l.position.set(0, y + 0.55, z - 0.1); b.child(l); }
  };
  if (m === 'stand') { const h = o.h ?? 1.9; b.add('iron', tube([[0, 0.12, 0], [0, h * 0.5, 0], [0, h, 0]], 0.022, 6), place(lathe([[0.05, 0], [0.055, 0.03], [0.02, 0.07]], 8), 0, h * 0.5)); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; b.add('iron', tube([[0, 0.3, 0], [Math.cos(a) * 0.16, 0.2, Math.sin(a) * 0.16], [Math.cos(a) * 0.3, 0.02, Math.sin(a) * 0.3]], 0.015, 5)); } head(h, 0); }
  else if (m === 'hand') { b.add('wood', tube([[0, -0.12, 0], [0.005, 0.2, 0], [0, 0.42, 0]], t => 0.022 + t * 0.012, 7)); head(0.38, 0); }
  else { b.add('iron', place(block(rand, 0.13, 0.42, 0.03, 0.2, 1), 0, 0, -0.015), tube([[0, -0.12, 0], [0, -0.13, -0.16], [0, -0.03, -0.27]], 0.016, 6), tube([[0, 0.12, 0], [0, 0.1, -0.12], [0, 0.13, -0.27]], 0.013, 6)).add('wood', tube([[0, -0.25, -0.23], [0, 0.05, -0.27], [0, 0.28, -0.31]], t => 0.02 + t * 0.012, 7)); head(0.26, -0.31); } return b.done();
}
/** Iron fire-basket, on three clawed legs or hung by chains (`hung`, origin at the hook, 0.5 + h below it). */
export function brazier(rand: Rand, o: { r?: number; h?: number; hung?: boolean; light?: number } = {}): Group {
  const r = o.r ?? 0.55, h = o.h ?? 1.1, b = new Build(), y = o.hung ? -h - 0.5 : h, I = 'iron';
  b.add(I, place(lathe([[r * 0.12, -r * 0.62], [r * 0.4, -r * 0.55], [r * 0.78, -r * 0.3], [r, 0], [r * 1.1, r * 0.03], [r * 1.1, r * 0.1], [r * 0.98, r * 0.1], [r * 0.7, -r * 0.2], [0.01, -r * 0.3]], 20, { crease: 0.5 }), 0, y));
  const n = 9; for (let i = 0; i < n; i++) { const a = i / n * 6.283, c = Math.cos(a), s = Math.sin(a); b.add(I, tube([[c * r, y, s * r], [c * r * 1.16, y + r * 0.35, s * r * 1.16], [c * r * 1.22, y + r * 0.8, s * r * 1.22]], t => r * 0.045 * (1.05 - t), 5)); } b.add(I, tube(Array.from({ length: 25 }, (_, i): P3 => [Math.cos(i / 24 * 6.283) * r * 1.16, y + r * 0.36, Math.sin(i / 24 * 6.283) * r * 1.16]), r * 0.035, 5));
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.5, c = Math.cos(a), s = Math.sin(a); if (o.hung) b.add(I, tube([[c * r * 1.05, y, s * r * 1.05], [c * r * 0.5, y + (h + 0.5) * 0.5, s * r * 0.5], [0, 0, 0]], 0.014, 4)); else b.add(I, tube(curve([[c * r * 0.6, y - r * 0.45, s * r * 0.6], [c * r * 0.95, y * 0.62, s * r * 0.95], [c * r * 0.7, y * 0.25, s * r * 0.7], [c * r * 1.1, 0.03, s * r * 1.1]], 14), t => r * (0.075 - 0.02 * t), 6)); }
  b.add('ember', ...Array.from({ length: 12 }, (_, i) => { const d = Math.sqrt(i / 12) * r * 0.8, a = i * 2.4; return place(rockGeo(rand, { size: [r * 0.19, r * 0.13, r * 0.19], detail: 2 }), Math.cos(a) * d, y + r * (0.08 - d / r * 0.12), Math.sin(a) * d); })).add('flame', flameGeo(rand, { w: r * 2, h: r * 3.6, at: [0, y - r * 0.05, 0], cards: 5 }));
  if (o.light) { const l = firelight(rand, o.light); l.position.set(0, y + r * 1.3, 0); b.child(l); } return b.done();
}
