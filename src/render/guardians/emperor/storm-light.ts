import { Color, FogExp2, Group, InstancedBufferAttribute, type Mesh, PointLight, Vector3, type DirectionalLight, type HemisphereLight, type Scene } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import { E } from '../../../sim/guardians/emperor/plan.ts';
import type { Mood, V3 } from '../../../sim/types.ts';
import { drawn, Env, glaze, noise, ramp, strip } from '../../fx/env.ts';
import { MOOD } from '../../post/grade.ts';
import { aimGobo } from '../../stage/gobo.ts';
import { FROM, FALL, PACE, sparks } from './place-stuff.ts';
type N = any; const { attribute, cross, float, Fn, normalize, positionGeometry, sin, uniform, uv, varying, vec3, vec4 } = TSL as unknown as Record<keyof typeof TSL, N>;

/** The light of one hour. `fog`: r, g, b, thickness. `dir`: towards the light. `rim` stands behind whoever is looked at; `lamp` is Dante's own; `gold`: how strongly the wound in the brow shines into the air. */
interface Hour { fog: [number, number, number, number]; key: number; sun: number; dir: [number, number, number]; fill: number; much: number; rim: number; edge: number; lamp: number; glow: number; gold: number; /** The light stands right behind his head, wherever Dante is: how far below or over it, as a share of its height. */ behind?: number; /** How far the air itself lights up towards the light, 0 to 1: it must not drown him. */ beam: number }
/** He is always between Dante and the light, so that he wins as a shape; the faces are lit from before them only when Dante is among them. */
const HOURS: Record<string, Hour> = {
  still: { beam: 0.12, behind: 0.85, fog: [0.05, 0.068, 0.088, 0.0042], key: 0xa9c4de, sun: 1.4, dir: [-0.42, 0.42, -0.8], fill: 0x3d4c5e, much: 0.95, rim: 0xcfe2f4, edge: 2, lamp: 0xbcd4ee, glow: 1, gold: 0.1 },
  pale: { beam: 0.3, fog: [0.36, 0.36, 0.34, 0.0082], key: 0xf4eedd, sun: 1.5, dir: [-0.2, 0.85, -0.5], fill: 0x8f9088, much: 1.35, rim: 0xffffff, edge: 1.2, lamp: 0xff9d7c, glow: 0.9, gold: 0 },
  red: { beam: 0.75, behind: 0.8, fog: [0.07, 0.014, 0.009, 0.0056], key: 0xff4a1c, sun: 2.5, dir: [0.35, 0.36, -0.86], fill: 0x4a2024, much: 0.95, rim: 0xff8a5a, edge: 2.4, lamp: 0xff9a78, glow: 1, gold: 0 },
  black: { beam: 0.08, behind: 1, fog: [0.0012, 0.0026, 0.003, 0.012], key: 0x2c4046, sun: 0.1, dir: [-0.3, 0.6, -0.74], fill: 0x081013, much: 0.4, rim: 0x86f0e2, edge: 1.1, lamp: 0x7fe6da, glow: 1.3, gold: 0 },
  eyes: { beam: 0.1, behind: 0.95, fog: [0.03, 0.043, 0.06, 0.0036], key: 0xb4cdec, sun: 1.5, dir: [-0.5, 0.44, -0.74], fill: 0x36475e, much: 0.95, rim: 0xd4e6ff, edge: 1.5, lamp: 0xffb494, glow: 1, gold: 0.5 },
  stars: { beam: 0.35, fog: [0.078, 0.033, 0.02, 0.0034], key: 0xff9a5a, sun: 2.1, dir: [-0.32, 0.72, -0.6], fill: 0x3a3440, much: 0.95, rim: 0xffb27a, edge: 1.9, lamp: 0x9cc4ff, glow: 1.2, gold: 0.35 },
  beast: { beam: 0.25, fog: [0.05, 0.0095, 0.008, 0.0034], key: 0xd4e0f4, sun: 2, dir: [-0.72, 0.5, 0.3], fill: 0x46465a, much: 0.85, rim: 0xff6a44, edge: 2.2, lamp: 0xffa184, glow: 1, gold: 0.55 },
  jaws: { beam: 0.12, fog: [0.045, 0.01, 0.009, 0.0042], key: 0xd4def0, sun: 2.7, dir: [-0.5, 0.5, 0.68], fill: 0x453c48, much: 0.85, rim: 0xffd0b0, edge: 2.6, lamp: 0xffb698, glow: 2.4, gold: 0.7 },
  wound: { beam: 0.15, fog: [0.035, 0.034, 0.04, 0.0036], key: 0x9db4dc, sun: 1.05, dir: [-0.6, 0.6, -0.5], fill: 0x2c3444, much: 0.75, rim: 0xa8c8ff, edge: 2, lamp: 0xffb070, glow: 1.5, gold: 0.6 },
  descent: { beam: 0.35, fog: [0.008, 0.02, 0.036, 0.011], key: 0x8cc4ff, sun: 2, dir: [0.55, 0.62, 0.5], fill: 0x1f3a5c, much: 1, rim: 0xa4e0ff, edge: 3, lamp: 0xffb084, glow: 3.2, gold: 0 },
  turn: { beam: 0.2, fog: [0.012, 0.028, 0.052, 0.006], key: 0xa4ccff, sun: 1, dir: [0.3, 0.8, 0.5], fill: 0x2a4468, much: 1.05, rim: 0xc4e6ff, edge: 0.9, lamp: 0xffb084, glow: 1.3, gold: 0 },
  won: { beam: 0.12, fog: [0.02, 0.045, 0.088, 0.0016], key: 0xb8d2ff, sun: 2.2, dir: [-0.5, 0.5, 0.6], fill: 0x31486c, much: 1.05, rim: 0xe4f0ff, edge: 1.8, lamp: 0xffd0a8, glow: 0.8, gold: 0 },
};
export function hourOf(g: Emperor): string {
  if (g.phase === 'gales') return g.beat === 'blow' || g.beat === 'opening' && g.faces[0] === 'black' ? g.faces[0] : 'still'; /* The black wind sends its darkness ahead of it. */ if (g.phase === 'eyes') return g.ride?.id === 'lift' ? 'beast' : g.act?.kind === 'stars' || g.embers.length > 2 ? 'stars' : 'eyes';
  if (g.phase === 'beast') return g.ride?.id === 'jaws' ? 'jaws' : 'beast'; if (g.ride?.id === 'turn') return 'turn'; return g.phase === 'wound' || g.phase === 'descent' || g.phase === 'won' ? g.phase : 'still';
}
const COLOURS = ['key', 'fill', 'rim', 'lamp'] as const, SUMS = ['sun', 'much', 'edge', 'glow', 'gold', 'beam'] as const, GOLD = 0xffb648, FIRE = 0xff7a2a;
/** The lamps are the stage's own and two made with the level; only their colours, strength and places move. */
export class Hours {
  readonly root = new Group(); /** The world's. */ readonly free = new Group(); /** What the light makes of a white thing, about 1. */ readonly pale: [number, number, number] = [0.5, 0.6, 0.7]; readonly fog = new Color(0.09, 0.115, 0.14);
  private lamp = new PointLight(0xffffff, 0, 11, 2); private fire = new PointLight(GOLD, 0, 60, 2); private rays: Mesh; private on = uniform(0) as N; private from = uniform(new Vector3()) as N; private look = uniform(new Vector3()) as N; private T = uniform(0) as N;
  private scene: Scene | null = null; private sun: DirectionalLight | null = null; private rim: DirectionalLight | null = null; private hemi: HemisphereLight | null = null; private mood: Mood; private of: Mood;
  private c = Object.fromEntries(COLOURS.map(k => [k, new Color()])) as Record<typeof COLOURS[number], Color>; private n = Object.fromEntries(SUMS.map(k => [k, 0])) as Record<typeof SUMS[number], number>; private thick = 0.0045; private dir = new Vector3(0, 1, 0); private t = new Color(); private d = new Vector3(); private r = new Vector3(); private u = new Vector3(); private at = new Vector3(); private aimed = new Vector3(); private first = true; private told = 0; private down = new Vector3(-0.32, 1, -0.42).normalize();
  constructor(mood: Mood) {
    this.of = mood; this.mood = { ...mood, keyDir: { ...mood.keyDir } }; void FROM;
    // Blades of light that stand in the air over the scar, each breathing by itself, fanned up and out before his face.
    const g = strip(1, 10), n = 18, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const f = (i * 0.618034) % 1, h = (i * 0.754878) % 1; a.set([(f - 0.5) * 1.9, 0.35 + h * 1.15, 0.15 + ((i * 0.569840) % 1) * 1.1, h], i * 4); } g.setAttribute('iR', new InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const m = glaze(), R = attribute('iR', 'vec4'), v = varying(R.w), q = varying(uv()); m.name = 'emperor:rays'; m.positionNode = Fn(() => { const d = normalize(R.xyz), o = this.from.add(vec3(R.x.mul(1.5), 0, R.w.sub(0.5).mul(3))), l = positionGeometry.y.add(0.5), long = R.w.mul(26).add(20), c = o.add(d.mul(l.mul(long))), s = normalize(cross(d, this.look.sub(c))); return c.add(s.mul(positionGeometry.x.mul(l.mul(long).mul(0.24).add(0.5)))); })();
    m.colorNode = Fn(() => { const x = q.x.sub(0.5).abs().mul(2), dust = noise().sample(vec3(q.x.mul(0.2).add(v), q.y.mul(0.5).sub(this.T.mul(0.012)), 0).xy).r, breath = sin(this.T.mul(v.mul(0.7).add(0.35)).add(v.mul(40))).mul(0.35).add(0.65), k = ramp(1, 0, x).pow(1.6).mul(ramp(1, 0.1, q.y).pow(1.7)).mul(ramp(0, 0.05, q.y)).mul(dust.mul(0.8).add(0.5)).mul(breath).mul(this.on); return vec4(vec3(1, 0.6, 0.2).mul(k).mul(0.13), float(0)); })();
    this.rays = drawn(g, m, 18); this.rays.name = 'emperor-rays'; this.root.add(this.rays); this.free.add(this.lamp, this.fire);
  }
  private shore: Mesh | null = null; private floes: Mesh | null = null; private fallen: Mesh | null = null; private find() { let o = this.root.parent; while (o?.parent) o = o.parent; if (!o || !(o as Scene).isScene) return false; this.scene = o as Scene; for (const k of o.children) { const q = k as DirectionalLight & HemisphereLight; if (q.isHemisphereLight) this.hemi = q; else if (q.isDirectionalLight) { if (q.castShadow) this.sun = q; else this.rim = q; } } o.traverse(q => { if (q.name === 'solids:ice') this.shore = q as Mesh; if (q.name === 'emperor:floes') this.floes = q as Mesh; if (q.name === 'emperor:fallen') this.fallen = q as Mesh; }); return true; }
  /** `eye`: where the picture is taken from, `p`: Dante, both in the world. After the stage has set its lamps for the frame. `blow` lights the ice for a moment. */
  update(g: Emperor, dt: number, eye: Vector3, p: V3, look: V3, spark: number) {
    if (!this.scene && !this.find()) return; const id = hourOf(g), H = HOURS[id], rate = g.phase === 'gales' ? g.beat === 'blow' ? 3.4 : g.beat === 'opening' ? 2.2 : 1.1 : g.phase === 'won' ? 3 : 1.6, k = this.first ? 1 : 1 - Math.exp(-dt * rate); this.first = false; this.T.value += dt;
    for (const q of COLOURS) this.c[q].lerp(this.t.setHex(H[q]), k); for (const q of SUMS) this.n[q] += (H[q] - this.n[q]) * k; this.fog.lerp(this.t.setRGB(H.fog[0], H.fog[1], H.fog[2]), k); this.thick += (H.fog[3] - this.thick) * k; this.d.set(...H.dir); if (H.behind) { const m = g.mine(p), y = (E.heads.y + g.heave - m.y) * H.behind, w = g.world({ x: 0, y: m.y + y, z: 0 }); this.d.set(w.x - p.x, w.y - p.y, w.z - p.z); } this.d.normalize(); this.dir.lerp(this.d, k).normalize();
    const { c, n, dir, fog, thick } = this, S = this.scene!; if ((S.background as Color | null)?.isColor) (S.background as Color).copy(fog); const f = S.fog as FogExp2 | null; if (f) { f.color.copy(fog); f.density = thick; } S.environmentIntensity = 0.6 * n.much;
    for (const e of Env.made) if (e.mood === this.of) { e.fog.value.copy(fog); e.density.value = thick; e.sky.value.copy(fog).multiplyScalar(0.7); e.key.value.copy(c.key).multiplyScalar(g.phase === 'won' || id === 'turn' ? 0.2 : 0.7); e.accent.value.copy(c.rim); e.ambient.value.copy(c.fill); /* The smoke of the sky lights up towards the light and hangs before him: for it, the light is overhead. */ e.keyDir.value.set(dir.x, dir.y + 2.5, dir.z).normalize(); }
    // Only what is near him needs a shadow: the rest is a tenth of the picture's triangles drawn twice for nothing.
    if (this.floes) this.floes.castShadow = g.phase === 'gales' || g.phase === 'mill'; if (this.fallen) this.fallen.castShadow = g.phase === 'descent';
    if (this.shore) { this.shore.castShadow = false; this.shore.visible = g.phase === 'gales' || g.phase === 'mill' || g.phase === 'sleep' || g.phase === 'eyes' && g.ride?.id !== 'lift'; } // Eighty thousand triangles of the bank he came from: nothing lies in its shadow, and once he is on the arm nobody sees it.
    if (this.hemi) { this.hemi.color.copy(c.fill); this.hemi.groundColor.copy(c.fill).multiplyScalar(0.35); this.hemi.intensity = 1.35 * n.much; }
    for (const [i, q] of (['r', 'g', 'b'] as const).entries()) this.pale[i] = c.key[q] * n.sun * 0.16 + c.fill[q] * n.much * 0.9 + fog[q] * 0.5;
    if (this.sun) { const s = this.sun, d = dir, r = this.r.set(0, 1, 0).cross(d).normalize(), u = this.u.crossVectors(d, r), a = this.at.set(p.x, p.y, p.z), tx = 72 / 3072, x = a.dot(r), y = a.dot(u); a.addScaledVector(r, Math.round(x / tx) * tx - x).addScaledVector(u, Math.round(y / tx) * tx - y); s.target.position.copy(a); s.position.copy(a).addScaledVector(d, 62); s.color.copy(c.key); s.intensity = n.sun; if (this.aimed.distanceToSquared(d) > 1e-5) { this.aimed.copy(d); aimGobo(d, 0.4); } }
    // Behind him from wherever he is looked at, high and to one side: an edge of light down one shoulder and along the cloak, always.
    const x = p.x - eye.x, z = p.z - eye.z, l = Math.hypot(x, z), a = l > 1.5 ? 1 / l : 0, fx = a ? x * a : -1, fz = a ? z * a : 0; if (this.rim) { this.rim.position.set(fx - fz * 0.75, 0.62, fz + fx * 0.75); this.rim.color.copy(c.rim); this.rim.intensity = n.edge; }
    this.lamp.color.copy(c.lamp); this.lamp.intensity = 13 * n.glow; this.lamp.position.set(p.x - fx * 1.3 + fz * 1.7, p.y + 2.7, p.z - fz * 1.3 - fx * 1.7);
    // One warm lamp: the scar, or the nearest thing that falls burning.
    const w = g.spec.p; let best = 1e9, lit = 0; const F = this.fire; if (g.phase === 'eyes') { const me = g.mine(p); for (let i = 0; i < sparks.length; i++) { const q = sparks[i]; if (q.z <= 0) continue; const h = i < FALL ? q.z * PACE : 0, d = Math.hypot(q.x - me.x, q.y - me.z) + h * 0.35; if (d < best) { best = d; const o = g.world({ x: q.x + this.down.x * h, y: this.down.y * h + 2.4, z: q.y + this.down.z * h }); F.position.set(o.x, o.y, o.z); lit = i < FALL ? 900 + 60 * h : 260 * (0.8 + 0.2 * Math.sin(this.T.value * 13 + i * 3)); } } }
    if (lit) { F.color.setHex(FIRE); F.distance = 90; F.intensity = lit; } else { const o = g.world({ x: E.brow.c.x, y: E.brow.c.y + g.heave + (g.phase === 'wound' ? 1.1 : 2.5), z: E.brow.c.z + (g.phase === 'wound' ? -1.5 : 9) }); F.color.setHex(GOLD); F.position.set(o.x, o.y, o.z); F.distance = 70; F.intensity = g.phase === 'gales' || g.phase === 'won' || g.phase === 'descent' ? 0 : n.gold * (g.phase === 'wound' ? 40 + 190 * g.light : 500); }
    void w; const gold = n.gold * (g.phase === 'wound' ? 0.45 + g.light * 1.1 + spark : 1); this.on.value = gold; this.rays.visible = gold > 0.02; this.from.value.set(E.brow.c.x, E.brow.c.y + g.heave - (g.phase === 'wound' ? 0.3 : 0), E.brow.c.z); this.look.value.set(look.x, look.y, look.z);
    const M = this.mood, far = Math.abs(c.key.r - this.t.setHex(H.key).r) + Math.abs(c.key.b - this.t.b) + Math.abs(n.sun - H.sun) + Math.abs(fog.r - H.fog[0]); if (MOOD.now !== M || far > 0.004 || this.told > 0) { this.told = far > 0.004 ? 2 : this.told - 1; M.sky = M.fog = fog.getHex(); M.key = c.key.getHex(); M.ambient = c.fill.getHex(); M.accent = c.rim.getHex(); M.sun = n.sun * n.beam; M.fogDensity = thick * (0.35 + 0.65 * n.beam); M.keyDir.x = dir.x; M.keyDir.y = dir.y; M.keyDir.z = dir.z; MOOD.now = M; MOOD.tint = 0.12; MOOD.moved = true; }
  }
  dispose() { MOOD.now = null; MOOD.tint = 0; MOOD.moved = true; this.rays.geometry.dispose(); (this.rays.material as { dispose(): void }).dispose(); }
}
