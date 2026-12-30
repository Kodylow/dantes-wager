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
  // Down the broken road: what light there is stays behind, at the top.
  fall: { sky: 0x1c2839, fog: 0x141c28, thick: 0.014, key: 0x9db4da, sun: 3, dir: [0, 0.62, -0.78], fill: 0x2c3850, much: 0.95, rim: 0xa4c6f4, edge: 3, lamp: 0xffb060, glow: 1.7, tint: 0.08 },
  // And up it again: a strip of day between two walls, and it grows.
  climb: { sky: 0x7088b0, fog: 0x2c3c54, thick: 0.0135, key: 0xcadcf8, sun: 3, dir: [0, 0.62, -0.78], fill: 0x34425a, much: 1, rim: 0xc4dcff, edge: 3.6, lamp: 0xffb060, glow: 1.5, tint: 0.06 },
  // Flat out along the dike in the dark, and the fire is on them.
  ride: { sky: 0x050810, fog: 0x0e1624, thick: 0.01, key: 0x90aad4, sun: 2.5, dir: [-0.7, 0.42, 0.5], fill: 0x2c384e, much: 0.95, rim: 0x9cc4f6, edge: 3.2, lamp: 0xffb060, glow: 1.3, tint: 0.06 },
  // It has all gone quiet about them.
  count: { sky: 0x05070c, fog: 0x0d131d, thick: 0.0135, key: 0xa6b6d2, sun: 2.9, dir: [-0.42, 0.78, 0.3], fill: 0x29313f, much: 0.85, rim: 0x9cc4f6, edge: 2.8, lamp: 0xffb070, glow: 1.5, tint: 0.06 },
  after: { sky: 0x12141a, fog: 0x1d2026, thick: 0.0085, key: 0xb4c2d8, sun: 2.7, dir: [-0.6, 0.5, 0.5], fill: 0x3c4250, much: 1, rim: 0xc4d2ea, edge: 1.8, lamp: 0xffb080, glow: 1.5, tint: 0.12 },
} satisfies Record<string, Act>;
/** What burns, whoever lit it. */ const EMBER = new Color(0xff7a34);
const COLOURS = ['sky', 'fog', 'key', 'fill', 'rim', 'lamp'] as const, SUMS = ['thick', 'sun', 'much', 'edge', 'glow', 'tint'] as const;
const now = (g: Cacus): keyof typeof ACTS => { const R = g.ride; if (g.phase === 'won' || R?.id === 'after' && R.step > 2) return 'after'; if (R?.id === 'after' || R?.id === 'end' && R.step > 5) return 'count'; if (R?.id === 'back' && R.age > 0.7 && g.p.z > 1) return 'climb'; if (R?.id === 'end' || R?.id === 'back') return 'ride'; if (R?.id === 'sky') return 'roof'; if (R?.id === 'tip' && R.step > 0) return R.step < 3 ? 'fall' : 'cave'; if (g.phase === 'blade' || R?.id === 'theft' && R.step === 4) return 'blade'; return g.phase === 'cave' || g.phase === 'roof' ? g.phase : 'road'; };
/** Seven lights, one after another. The lamps are the stage's own; only their colours, their strength and where they stand are moved. */
export class Light {
  private scene: Scene | null = null; private sun: DirectionalLight | null = null; private edge: DirectionalLight | null = null; private hemi: HemisphereLight | null = null; private c = Object.fromEntries(COLOURS.map(k => [k, new Color()])) as Record<typeof COLOURS[number], Color>; private n = Object.fromEntries(SUMS.map(k => [k, 0])) as Record<typeof SUMS[number], number>;
  private dir = new Vector3(0, 1, 0); private t = new Color(); private u2 = new Color(); private d = new Vector3(); private r = new Vector3(); private u = new Vector3(); private at = new Vector3(); private aimed = new Vector3(); private first = true; private mood: Mood; private of: Mood; private told = 0;
  constructor(mood: Mood) { this.of = mood; this.mood = { ...mood, keyDir: { ...mood.keyDir } }; }
  get lamp() { return this.c.lamp; } get glow() { return this.n.glow; }
  private find(from: Object3D) { let o: Object3D | null = from; while (o?.parent) o = o.parent; if (!o || !(o as Scene).isScene) return false; this.scene = o as Scene; for (const k of o.children) { const q = k as DirectionalLight & HemisphereLight; if (q.isHemisphereLight) this.hemi = q; else if (q.isDirectionalLight) { if (q.castShadow) this.sun = q; else this.edge = q; } } const m = this.of, S = this.scene, hex = (c: Color | undefined, or: number) => c?.getHex() ?? or; this.home = { sky: m.sky, fog: m.fog, thick: m.fogDensity, key: m.key, sun: this.sun?.intensity ?? m.sun ?? 2, dir: [m.keyDir.x, m.keyDir.y, m.keyDir.z], fill: m.ambient, much: 1, rim: hex(this.edge?.color, m.key), edge: this.edge?.intensity ?? 0, lamp: 0xffb080, glow: 0, tint: 0 };
    { const { hemi, sun, edge } = this, h = hemi && [hemi.color.clone(), hemi.groundColor.clone(), hemi.intensity] as const, u = sun && [sun.color.clone(), sun.intensity] as const, e = edge && [edge.color.clone(), edge.intensity] as const, bg = (S.background as Color | null)?.isColor ? (S.background as Color).clone() : null, f = S.fog as FogExp2 | null, F = f && [f.color.clone(), f.density] as const, I = S.environmentIntensity, own = [...Env.made].filter(e => e.mood === m).map(e => ({ e, fog: e.fog.value.clone(), density: e.density.value, sky: e.sky.value.clone(), key: e.key.value.clone(), accent: e.accent.value.clone(), ambient: e.ambient.value.clone(), dir: e.keyDir.value.clone() }));
      /* Begins from what the level had. */ this.given = true; for (const q of COLOURS) this.c[q].setHex(this.home[q]); for (const q of SUMS) this.n[q] = this.home[q]; this.dir.set(...this.home.dir).normalize(); this.back = () => { if (h) { hemi.color.copy(h[0]); hemi.groundColor.copy(h[1]); hemi.intensity = h[2]; } if (u) { sun.color.copy(u[0]); sun.intensity = u[1]; } if (e) { edge.color.copy(e[0]); edge.intensity = e[1]; } if (bg) (S.background as Color).copy(bg); if (f && F) { f.color.copy(F[0]); f.density = F[1]; } S.environmentIntensity = I; for (const q of own) { q.e.fog.value.copy(q.fog); q.e.density.value = q.density; q.e.sky.value.copy(q.sky); q.e.key.value.copy(q.key); q.e.accent.value.copy(q.accent); q.e.ambient.value.copy(q.ambient); q.e.keyDir.value.copy(q.dir); } aimGobo(this.d.set(...this.home!.dir).normalize(), 0.5); }; }
    return true; }
  /** What the level had before he came, and the way back to it. */ private home: Act | null = null; private given = false; private back: (() => void) | null = null;
  /** It is over, and the level has its own light again. */ private gone() { if (!this.back) return; this.back(); this.back = null; MOOD.now = null; MOOD.tint = 0; MOOD.moved = true; }
  /** `eye`: where the picture is taken from. `p`: Dante. After the stage has set its lamps for the frame. */
  update(g: Cacus, dt: number, from: Object3D, eye: Vector3, p: V3) {
    if (g.phase === 'sleep') return; const home = g.phase === 'won' && g.pt > 5; if (home && g.pt > 13) { this.gone(); return; }
    if (!this.scene && !this.find(from)) return; const id = now(g), A: Act = home ? this.home! : ACTS[id], k = this.first && !this.given ? 1 : 1 - Math.exp(-dt * (id === 'cave' ? 2.2 : id === 'roof' ? 1.1 : 1.6)); this.first = false; /* The day at the top grows as they come to it. */ const near = id === 'climb' ? Math.min(1, Math.max(0, 1.1 - g.p.z / 58)) ** 1.6 : 1, F = ACTS.fall; for (const q of COLOURS) { this.t.setHex(A[q]); if (near < 1) this.t.lerp(this.u2.setHex(F[q]), 1 - near); this.c[q].lerp(this.t, k); } for (const q of SUMS) this.n[q] += (F[q] + (A[q] - F[q]) * near - this.n[q]) * k; this.d.set(...A.dir); if (!home) { const c = Math.cos(g.spec.yaw), s = Math.sin(g.spec.yaw); this.d.set(A.dir[0] * c + A.dir[2] * s, A.dir[1], A.dir[2] * c - A.dir[0] * s); } this.d.normalize(); this.dir.lerp(this.d, k).normalize();
    const { c, n, dir } = this, S = this.scene!; if ((S.background as Color | null)?.isColor) (S.background as Color).copy(c.sky); const f = S.fog as FogExp2 | null; if (f) { f.color.copy(c.fog); f.density = n.thick; } S.environmentIntensity = 0.75 * n.much;
    for (const e of Env.made) if (e.mood === this.of) { e.fog.value.copy(c.fog); e.density.value = n.thick; e.sky.value.copy(c.sky); e.key.value.copy(c.key); e.accent.value.copy(EMBER); e.ambient.value.copy(c.fill); e.keyDir.value.copy(dir); }
    if (this.hemi) { this.hemi.color.copy(c.fill); this.hemi.groundColor.copy(c.rim).multiplyScalar(0.14); this.hemi.intensity = 1.25 * n.much; }
    if (this.sun) { const s = this.sun, d = dir, r = this.r.set(0, 1, 0).cross(d).normalize(), u = this.u.crossVectors(d, r), a = this.at.set(p.x, p.y, p.z), tx = 72 / 3072, x = a.dot(r), y = a.dot(u); a.addScaledVector(r, Math.round(x / tx) * tx - x).addScaledVector(u, Math.round(y / tx) * tx - y); s.target.position.copy(a); s.position.copy(a).addScaledVector(d, /* Under the hill nothing of what lies on it may stand in the light. */ p.y - g.spec.p.y < -20 ? 17 : 110); s.color.copy(c.key); s.intensity = n.sun; if (this.aimed.distanceToSquared(d) > 1e-5) { this.aimed.copy(d); aimGobo(d, 0.5); } }
    if (this.edge) { const x = p.x - eye.x, z = p.z - eye.z, l = Math.hypot(x, z) || 1; this.edge.position.set(x / l - z / l * 0.75, 0.62, z / l + x / l * 0.75); this.edge.color.copy(c.rim); this.edge.intensity = n.edge; }
    const M = this.mood, far = Math.abs(c.key.r - this.t.setHex(A.key).r) + Math.abs(c.key.b - this.t.b) + Math.abs(n.sun - A.sun); if (MOOD.now !== M || far > 0.004 || this.told > 0) { this.told = far > 0.004 ? 2 : this.told - 1; M.sky = c.sky.getHex(); M.fog = c.fog.getHex(); M.key = c.key.getHex(); M.ambient = c.fill.getHex(); M.accent = EMBER.getHex(); M.sun = n.sun; M.fogDensity = n.thick; M.keyDir.x = dir.x; M.keyDir.y = dir.y; M.keyDir.z = dir.z; MOOD.now = M; MOOD.tint = n.tint; MOOD.moved = true; }
  }
  dispose() { MOOD.now = null; MOOD.tint = 0; MOOD.moved = true; }
}
