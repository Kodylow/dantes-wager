import { AdditiveBlending, Color, ConeGeometry, FogExp2, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, SpotLight, Vector3, type DirectionalLight, type HemisphereLight, type Scene } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Asterion } from '../../../sim/guardians/asterion.ts';
import type { Mood, V3 } from '../../../sim/types.ts';
import { Env } from '../../fx/env.ts';
import { MOOD } from '../../post/grade.ts';
import { aimGobo } from '../../stage/gobo.ts';
type N = any; const { cameraPosition, float, normalWorld, positionWorld, smoothstep, uniform, uv, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>;

/** The light of one act. `rim` stands behind whoever is looked at; `lamp` is Dante's own. */
interface Act { sky: number; fog: number; thick: number; key: number; sun: number; dir: [number, number, number]; fill: number; much: number; rim: number; edge: number; lamp: number; glow: number; shaft: number }
const ACTS: Record<string, Act> = {
  // A night without a moon: slate and steel, and the only warm things in it are the red cow and his cloak.
  cow: { sky: 0x141c2a, fog: 0x1c2838, thick: 0.0125, key: 0x8fb4ea, sun: 3.4, dir: [-0.8, 0.42, 0.3], fill: 0x3d5270, much: 1.15, rim: 0xbcd6ff, edge: 2.2, lamp: 0xff8a66, glow: 1.5, shaft: 0 },
  // The Labyrinth burns its own oil.
  maze: { sky: 0x2b1805, fog: 0x4a2e0c, thick: 0.0062, key: 0xffb648, sun: 4.4, dir: [-0.74, 0.5, 0.36], fill: 0x6b4c22, much: 1.2, rim: 0xffa030, edge: 2, lamp: 0xff8c5c, glow: 1, shaft: 0 },
  // The sun on the edge of the pit, through all he has broken.
  horns: { sky: 0x6e1c0a, fog: 0x4c2e26, thick: 0.0165, key: 0xff9460, sun: 4.4, dir: [-0.88, 0.27, 0.3], fill: 0x54484e, much: 1.7, rim: 0xa9c8ff, edge: 2, lamp: 0xffa88c, glow: 1.9, shaft: 0 },
  // It has gone down. One hole in the smoke, over the two of them.
  fists: { sky: 0x030406, fog: 0x07090d, thick: 0.012, key: 0x7d8ea8, sun: 0.3, dir: [-0.72, 0.58, 0.4], fill: 0x1d2530, much: 0.5, rim: 0xdfe9ff, edge: 0.8, lamp: 0xff8a68, glow: 1.2, shaft: 1 },
  // Night has come down on the mountain, and the only light is from under it.
  slide: { sky: 0x260e0a, fog: 0x21130f, thick: 0.0075, key: 0xa9b9dc, sun: 2.3, dir: [-0.72, 0.5, 0.4], fill: 0x3c4a66, much: 1, rim: 0xff8a3c, edge: 3.2, lamp: 0xff9a78, glow: 2.2, shaft: 0 },
};
const TINT: Record<string, number> = { cow: 0.34, maze: 0.22, horns: 0.06, fists: 0.16, slide: 0.12 }, COLOURS = ['sky', 'fog', 'key', 'fill', 'rim', 'lamp'] as const, SUMS = ['thick', 'sun', 'much', 'edge', 'glow', 'shaft'] as const;

/** Five acts, five lights. The lamps are the stage's own and one shaft made with the level; only their colours, strength and place are moved. */
export class Arc {
  readonly root = new Group(); private spot = new SpotLight(0xf3ecdc, 0, 60, 0.235, 0.55, 2); private beam: Mesh; private on = uniform(0) as N;
  private scene: Scene | null = null; private sun: DirectionalLight | null = null; private rim: DirectionalLight | null = null; private hemi: HemisphereLight | null = null;
  private c = Object.fromEntries(COLOURS.map(k => [k, new Color()])) as Record<typeof COLOURS[number], Color>; private n = Object.fromEntries(SUMS.map(k => [k, 0])) as Record<typeof SUMS[number], number>; private dir = new Vector3(0, 1, 0); private t = new Color(); private d = new Vector3(); private r = new Vector3(); private u = new Vector3(); private at = new Vector3(); private aimed = new Vector3(); private tint = 0; private first = true; private mood: Mood; private of: Mood; private clock = 0; private told = 0;
  constructor(mood: Mood) {
    this.of = mood; this.mood = { ...mood, keyDir: { ...mood.keyDir } };
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }), v = cameraPosition.sub(positionWorld).normalize(), face = normalWorld.dot(v).abs(); m.fog = false; m.colorNode = vec3(0.62, 0.68, 0.8).mul(this.on); m.opacityNode = smoothstep(0.02, 0.75, face).mul(face).mul(smoothstep(0, 0.35, uv().y)).mul(float(0.05)); m.name = 'asterion:shaft';
    this.beam = new Mesh(new ConeGeometry(6.4, 27, 40, 1, true).translate(0, 13.5, 0), m); this.beam.frustumCulled = false; this.root.add(this.spot, this.spot.target, this.beam);
  }
  /** What the light of the act makes of a pale stone, about 1 in the middle. */ readonly pale = [1, 1, 1] as [number, number, number];
  get lamp() { return this.c.lamp; } get glow() { return this.n.glow; }
  private find() { let o = this.root.parent; while (o?.parent) o = o.parent; if (!o || !(o as Scene).isScene) return false; this.scene = o as Scene; for (const k of o.children) { const q = k as DirectionalLight & HemisphereLight; if (q.isHemisphereLight) this.hemi = q; else if (q.isDirectionalLight) { if (q.castShadow) this.sun = q; else this.rim = q; } } return true; }
  /** `eye`: where the picture is taken from. `p`: Dante. After the stage has set its lamps for the frame. */
  /** 1: he is fast in a pier, and the pale stone beside the lens must not outshine them. */ private held = 0;
  update(g: Asterion, dt: number, eye: Vector3, p: V3, home: V3) {
    this.held += ((g.act?.kind === 'stuck' || g.act?.kind === 'unhorn' ? 1 : 0) - this.held) * (1 - Math.exp(-dt * 5));
    if (!this.scene && !this.find()) return; const A = ACTS[g.phase === 'sleep' ? 'cow' : g.phase === 'won' ? 'slide' : g.phase] ?? ACTS.cow, k = this.first ? 1 : 1 - Math.exp(-dt * (g.phase === 'maze' ? 0.9 : 1.6)); this.first = false; this.clock += dt;
    for (const q of COLOURS) this.c[q].lerp(this.t.setHex(A[q]), k); for (const q of SUMS) this.n[q] += (A[q] - this.n[q]) * k; this.d.set(...A.dir).normalize(); this.dir.lerp(this.d, k).normalize(); this.tint += (TINT[g.phase === 'sleep' ? 'cow' : g.phase === 'won' ? 'slide' : g.phase] - this.tint) * k;
    const { c, n, dir } = this, S = this.scene!; (S.background as Color | null)?.isColor && (S.background as Color).copy(c.sky); const f = S.fog as FogExp2 | null; if (f) { f.color.copy(c.fog); f.density = n.thick; } S.environmentIntensity = 0.75 * n.much;
    for (const e of Env.made) if (e.mood === this.of) { e.fog.value.copy(c.fog); e.density.value = n.thick; e.sky.value.copy(c.sky); e.key.value.copy(c.key); e.accent.value.copy(c.rim); e.ambient.value.copy(c.fill); e.keyDir.value.copy(dir); }
    if (this.hemi) { this.hemi.color.copy(c.fill); this.hemi.groundColor.copy(c.rim).multiplyScalar(0.12); this.hemi.intensity = 1.25 * n.much; }
    { const s = 0.17 * n.sun, h = 0.75 * n.much; this.pale[0] = c.key.r * s + c.fill.r * h; this.pale[1] = c.key.g * s + c.fill.g * h; this.pale[2] = c.key.b * s + c.fill.b * h; }
    if (this.sun) { // As the stage lays it, in whole texels, but from where this act wants it.
      const s = this.sun, d = dir, r = this.r.set(0, 1, 0).cross(d).normalize(), u = this.u.crossVectors(d, r), a = this.at.set(p.x, p.y, p.z), tx = 72 / 3072, x = a.dot(r), y = a.dot(u); a.addScaledVector(r, Math.round(x / tx) * tx - x).addScaledVector(u, Math.round(y / tx) * tx - y); s.target.position.copy(a); s.position.copy(a).addScaledVector(d, 110); s.color.copy(c.key); s.intensity = n.sun * (1 - 0.62 * this.held); if (this.aimed.distanceToSquared(d) > 1e-5) { this.aimed.copy(d); aimGobo(d, 0.5); }
    }
    // Behind him from wherever he is looked at, high and to one side: an edge of light down one shoulder and along the cloak, always.
    if (this.rim) { const x = p.x - eye.x, z = p.z - eye.z, l = Math.hypot(x, z) || 1; this.rim.position.set(x / l - z / l * 0.75, 0.62, z / l + x / l * 0.75); this.rim.color.copy(c.rim); this.rim.intensity = n.edge; }
    this.on.value = n.shaft * (0.9 + 0.1 * Math.sin(this.clock * 0.9)); this.beam.visible = n.shaft > 0.01; this.spot.intensity = 2400 * n.shaft; const w = g.world(g.p), mx = (w.x + p.x) / 2, mz = (w.z + p.z) / 2; this.spot.position.x += (mx + 5 - this.spot.position.x) * Math.min(1, dt * 1.5); this.spot.position.z += (mz + 3 - this.spot.position.z) * Math.min(1, dt * 1.5); this.spot.position.y = home.y + 26; this.spot.target.position.set(this.spot.position.x - 5, home.y, this.spot.position.z - 3); this.beam.position.set(this.spot.target.position.x, home.y, this.spot.target.position.z);
    // The picture is graded to the act as well. Told only while something changes.
    const M = this.mood, far = Math.abs(c.key.r - this.t.setHex(A.key).r) + Math.abs(c.key.b - this.t.b) + Math.abs(n.sun - A.sun); if (MOOD.now !== M || far > 0.004 || this.told > 0) { this.told = far > 0.004 ? 2 : this.told - 1; M.sky = c.sky.getHex(); M.fog = c.fog.getHex(); M.key = c.key.getHex(); M.ambient = c.fill.getHex(); M.accent = c.rim.getHex(); M.sun = n.sun; M.fogDensity = n.thick; M.keyDir.x = dir.x; M.keyDir.y = dir.y; M.keyDir.z = dir.z; MOOD.now = M; MOOD.tint = this.tint; MOOD.moved = true; }
  }
  dispose() { MOOD.now = null; MOOD.tint = 0; MOOD.moved = true; this.spot.dispose(); this.beam.geometry.dispose(); (this.beam.material as MeshBasicNodeMaterial).dispose(); }
}
