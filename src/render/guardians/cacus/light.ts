import { Color, FogExp2, Vector3, type DirectionalLight, type HemisphereLight, type Object3D, type Scene } from 'three/webgpu';
import type { Cacus } from '../../../sim/guardians/cacus.ts';
import type { Mood, V3 } from '../../../sim/types.ts';
import { Env } from '../../fx/env.ts';
import { MOOD } from '../../post/grade.ts';
import { aimGobo } from '../../stage/gobo.ts';

/** The light of one act. `rim` stands behind whoever is looked at; `lamp` is Dante's own. */
interface Act { sky: number; fog: number; thick: number; key: number; sun: number; dir: [number, number, number]; fill: number; much: number; rim: number; edge: number; lamp: number; glow: number; tint: number }
const ACTS = {
  // Iron and ash, under no sky at all. All that is warm is Dante's lamp and what the dragon leaves behind it.
  road: { sky: 0x04070e, fog: 0x0b1422, thick: 0.0125, key: 0x8ea8d0, sun: 2.5, dir: [-0.62, 0.55, 0.42], fill: 0x26324a, much: 0.95, rim: 0x9cc4f6, edge: 3.2, lamp: 0xffb060, glow: 1.3, tint: 0.1 },
  // What was his is burning, and it is the only light he gives.
  blade: { sky: 0x05070d, fog: 0x101522, thick: 0.013, key: 0x7f98c4, sun: 2.1, dir: [-0.72, 0.42, 0.42], fill: 0x283048, much: 0.9, rim: 0x94baf0, edge: 3.2, lamp: 0xffb060, glow: 1.3, tint: 0.1 },
  // Night in a cave. What light there is he makes.
  cave: { sky: 0x070505, fog: 0x1a100d, thick: 0.024, key: 0x8f9cb4, sun: 0.25, dir: [-0.3, 0.9, 0.2], fill: 0x54403c, much: 0.85, rim: 0xff7a3a, edge: 1.5, lamp: 0xffa468, glow: 2.6, tint: 0.14 },
  // The hill is off: cold light, straight down.
  roof: { sky: 0x101a2a, fog: 0x1b2636, thick: 0.012, key: 0xb8ccea, sun: 4.6, dir: [0.34, 0.86, 0.3], fill: 0x3a465c, much: 1.05, rim: 0xb0d0fa, edge: 2.8, lamp: 0xffb060, glow: 1.3, tint: 0.08 },
  // Flat out along the dike in the dark, and the fire is on them.
  ride: { sky: 0x050810, fog: 0x0e1624, thick: 0.01, key: 0x90aad4, sun: 2.5, dir: [-0.7, 0.42, 0.5], fill: 0x2c384e, much: 0.95, rim: 0x9cc4f6, edge: 3.2, lamp: 0xffb060, glow: 1.3, tint: 0.06 },
  // It has all gone quiet about them.
  count: { sky: 0x05070c, fog: 0x0d131d, thick: 0.0135, key: 0xa6b6d2, sun: 2.9, dir: [-0.42, 0.78, 0.3], fill: 0x29313f, much: 0.85, rim: 0x9cc4f6, edge: 2.8, lamp: 0xffb070, glow: 1.5, tint: 0.06 },
  after: { sky: 0x12141a, fog: 0x1d2026, thick: 0.0085, key: 0xb4c2d8, sun: 2.7, dir: [-0.6, 0.5, 0.5], fill: 0x3c4250, much: 1, rim: 0xc4d2ea, edge: 1.8, lamp: 0xffb080, glow: 1.5, tint: 0.12 },
} satisfies Record<string, Act>;
/** What burns, whoever lit it. */ const EMBER = new Color(0xff7a34);
const COLOURS = ['sky', 'fog', 'key', 'fill', 'rim', 'lamp'] as const, SUMS = ['thick', 'sun', 'much', 'edge', 'glow', 'tint'] as const;
const now = (g: Cacus): keyof typeof ACTS => { const R = g.ride; if (g.phase === 'won' || R?.id === 'after' && R.step > 2) return 'after'; if (R?.id === 'after' || R?.id === 'end' && R.step > 5) return 'count'; if (R?.id === 'end' || R?.id === 'back' && R.step > 1) return 'ride'; if (R?.id === 'sky') return 'roof'; if (R?.id === 'tip' && R.step > 0) return 'cave'; if (g.phase === 'blade' || R?.id === 'theft' && R.step === 4) return 'blade'; return g.phase === 'cave' || g.phase === 'roof' ? g.phase : 'road'; };
/** Seven lights, one after another. The lamps are the stage's own; only their colours, their strength and where they stand are moved. */
export class Light {
  private scene: Scene | null = null; private sun: DirectionalLight | null = null; private edge: DirectionalLight | null = null; private hemi: HemisphereLight | null = null; private c = Object.fromEntries(COLOURS.map(k => [k, new Color()])) as Record<typeof COLOURS[number], Color>; private n = Object.fromEntries(SUMS.map(k => [k, 0])) as Record<typeof SUMS[number], number>;
  private dir = new Vector3(0, 1, 0); private t = new Color(); private d = new Vector3(); private r = new Vector3(); private u = new Vector3(); private at = new Vector3(); private aimed = new Vector3(); private first = true; private mood: Mood; private of: Mood; private told = 0;
  constructor(mood: Mood) { this.of = mood; this.mood = { ...mood, keyDir: { ...mood.keyDir } }; }
  get lamp() { return this.c.lamp; } get glow() { return this.n.glow; }
  private find(from: Object3D) { let o: Object3D | null = from; while (o?.parent) o = o.parent; if (!o || !(o as Scene).isScene) return false; this.scene = o as Scene; for (const k of o.children) { const q = k as DirectionalLight & HemisphereLight; if (q.isHemisphereLight) this.hemi = q; else if (q.isDirectionalLight) { if (q.castShadow) this.sun = q; else this.edge = q; } } return true; }
  /** `eye`: where the picture is taken from. `p`: Dante. After the stage has set its lamps for the frame. */
  update(g: Cacus, dt: number, from: Object3D, eye: Vector3, p: V3) {
    if (!this.scene && !this.find(from)) return; const id = now(g), A = ACTS[id], k = this.first ? 1 : 1 - Math.exp(-dt * (id === 'cave' ? 2.2 : id === 'roof' ? 1.1 : 1.6)); this.first = false; for (const q of COLOURS) this.c[q].lerp(this.t.setHex(A[q]), k); for (const q of SUMS) this.n[q] += (A[q] - this.n[q]) * k; const turned = g.turned ? -1 : 1; this.d.set(A.dir[0] * turned, A.dir[1], A.dir[2] * turned).normalize(); this.dir.lerp(this.d, k).normalize();
    const { c, n, dir } = this, S = this.scene!; if ((S.background as Color | null)?.isColor) (S.background as Color).copy(c.sky); const f = S.fog as FogExp2 | null; if (f) { f.color.copy(c.fog); f.density = n.thick; } S.environmentIntensity = 0.75 * n.much;
    for (const e of Env.made) if (e.mood === this.of) { e.fog.value.copy(c.fog); e.density.value = n.thick; e.sky.value.copy(c.sky); e.key.value.copy(c.key); e.accent.value.copy(EMBER); e.ambient.value.copy(c.fill); e.keyDir.value.copy(dir); }
    if (this.hemi) { this.hemi.color.copy(c.fill); this.hemi.groundColor.copy(c.rim).multiplyScalar(0.14); this.hemi.intensity = 1.25 * n.much; }
    if (this.sun) { const s = this.sun, d = dir, r = this.r.set(0, 1, 0).cross(d).normalize(), u = this.u.crossVectors(d, r), a = this.at.set(p.x, p.y, p.z), tx = 72 / 3072, x = a.dot(r), y = a.dot(u); a.addScaledVector(r, Math.round(x / tx) * tx - x).addScaledVector(u, Math.round(y / tx) * tx - y); s.target.position.copy(a); s.position.copy(a).addScaledVector(d, 110); s.color.copy(c.key); s.intensity = n.sun; if (this.aimed.distanceToSquared(d) > 1e-5) { this.aimed.copy(d); aimGobo(d, 0.5); } }
    if (this.edge) { const x = p.x - eye.x, z = p.z - eye.z, l = Math.hypot(x, z) || 1; this.edge.position.set(x / l - z / l * 0.75, 0.62, z / l + x / l * 0.75); this.edge.color.copy(c.rim); this.edge.intensity = n.edge; }
    const M = this.mood, far = Math.abs(c.key.r - this.t.setHex(A.key).r) + Math.abs(c.key.b - this.t.b) + Math.abs(n.sun - A.sun); if (MOOD.now !== M || far > 0.004 || this.told > 0) { this.told = far > 0.004 ? 2 : this.told - 1; M.sky = c.sky.getHex(); M.fog = c.fog.getHex(); M.key = c.key.getHex(); M.ambient = c.fill.getHex(); M.accent = EMBER.getHex(); M.sun = n.sun; M.fogDensity = n.thick; M.keyDir.x = dir.x; M.keyDir.y = dir.y; M.keyDir.z = dir.z; MOOD.now = M; MOOD.tint = n.tint; MOOD.moved = true; }
  }
  dispose() { MOOD.now = null; MOOD.tint = 0; MOOD.moved = true; }
}
