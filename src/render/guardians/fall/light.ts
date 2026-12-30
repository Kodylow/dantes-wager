/** The light of the fall: a cold day that was over them going out, and the fires under them coming up. The lamps are the stage's own; only their colours, strength and places are moved. */
import { Color, FogExp2, Group, PointLight, Vector3, type DirectionalLight, type HemisphereLight, type Object3D, type Scene } from 'three/webgpu';
import type { GeryonFall } from '../../../sim/guardians/geryon-fall.ts';
import type { Mood, V3 } from '../../../sim/types.ts';
import { Env } from '../../fx/env.ts';
import { MOOD } from '../../post/grade.ts';
import { aimGobo } from '../../stage/gobo.ts';
import { cl, mixn, U } from './kit.ts';
interface Look { sky: number; fog: number; key: number; sun: number; fill: number; much: number; rim: number; edge: number }
const LOOKS: Record<string, Look> = {
  brink: { sky: 0x0b0e16, fog: 0x161a26, key: 0xb9cdf2, sun: 3.6, fill: 0x46536e, much: 1.15, rim: 0xff7a35, edge: 1.5 },
  fall: { sky: 0x07090f, fog: 0x1b1114, key: 0xb4caf4, sun: 4.0, fill: 0x3c4762, much: 1.15, rim: 0xff7a30, edge: 2.6 },
  hide: { sky: 0x140805, fog: 0x2a1008, key: 0xffc090, sun: 3, fill: 0x6a3218, much: 1.3, rim: 0xff7020, edge: 2.6 },
  walls: { sky: 0x080709, fog: 0x1c1210, key: 0xc4d0ee, sun: 4, fill: 0x4c4850, much: 1.0, rim: 0xff8a48, edge: 3.2 },
  neck: { sky: 0x0a0605, fog: 0x24110a, key: 0xa8bbe8, sun: 3.8, fill: 0x5c5860, much: 1.2, rim: 0xff8a48, edge: 3.4 },
  foot: { sky: 0x120906, fog: 0x2b160d, key: 0xc6d2ee, sun: 3.4, fill: 0x54505c, much: 1.2, rim: 0xff7a30, edge: 3 },
};
const COLOURS = ['sky', 'fog', 'key', 'fill', 'rim'] as const, SUMS = ['sun', 'much', 'edge'] as const;
export class Light {
  /** Two lamps that go with Dante: the fires below on the side of him that is seen, and the cold day on his shoulders. */ readonly lamps = new Group(); private warm = new PointLight(0xff9a58, 0, 9, 2); private cool = new PointLight(0xa8c4ff, 0, 9, 2);
  private scene: Scene | null = null; private sun: DirectionalLight | null = null; private rim: DirectionalLight | null = null; private hemi: HemisphereLight | null = null; private c = Object.fromEntries(COLOURS.map(k => [k, new Color()])) as Record<typeof COLOURS[number], Color>; private n = { sun: 3, much: 1, edge: 1 }; private t = new Color(); private dir = new Vector3(-0.3, 0.86, 0.42).normalize(); private r = new Vector3(); private u = new Vector3(); private a = new Vector3(); private first = true; private mood: Mood; private of: Mood; private told = 0; private hid: Object3D[] = []; private aimed = false; /** A flash on all of it, dying. */ flash = 0;
  constructor(mood: Mood) { this.of = mood; this.mood = { ...mood, keyDir: { ...mood.keyDir } }; this.lamps.add(this.warm, this.cool); }
  private find(root: Object3D) { let o: Object3D | null = root; while (o?.parent) o = o.parent; if (!o || !(o as Scene).isScene) return false; this.scene = o as Scene; /* Hell's common sky and its sea of smoke would stand inside the shaft. */ for (const k of o.children) if (k.userData.common && k.visible) { k.visible = false; this.hid.push(k); } for (const k of o.children) { const q = k as DirectionalLight & HemisphereLight; if (q.isHemisphereLight) this.hemi = q; else if (q.isDirectionalLight) { if (q.castShadow) this.sun = q; else this.rim = q; } } return true; }
  update(g: GeryonFall, root: Object3D, dt: number, eye: Vector3, p: V3) {
    if (!this.scene && !this.find(root)) return; const R = g.ride, skin = R?.id === 'skin' && (R.step === 1 || R.step === 0 && R.t > 1 || R.step === 2 && R.t < 0.2), foot = g.phase === 'won' || R?.id === 'end' && R.step > 5, L = LOOKS[skin ? 'hide' : foot ? 'foot' : g.phase === 'sleep' || g.phase === 'lie' ? 'brink' : g.phase === 'walls' ? 'walls' : g.phase === 'neck' ? 'neck' : 'fall'], k = this.first ? 1 : 1 - Math.exp(-dt * (skin ? 7 : 2)); this.first = false; this.flash *= Math.exp(-dt * 9);
    for (const q of COLOURS) this.c[q].lerp(this.t.setHex(L[q]), k); for (const q of SUMS) this.n[q] += (L[q] - this.n[q]) * k; const { c, n } = this, S = this.scene!, heat = cl(1.12 - g.floor / 1500) ** 1.4; U.heat.value += (cl(heat + (foot ? 0.1 : 0)) - U.heat.value) * k; const h = U.heat.value as number;
    (S.background as Color | null)?.isColor && (S.background as Color).copy(c.sky); const f = S.fog as FogExp2 | null; if (f) { f.color.copy(c.fog); f.density = 0.006; } S.environmentIntensity = 0.8 * n.much;
    for (const e of Env.made) if (e.mood === this.of) { e.fog.value.copy(c.fog); e.density.value = 0.006; e.sky.value.copy(c.sky); e.key.value.copy(c.key); e.accent.value.copy(c.rim); e.ambient.value.copy(c.fill); e.keyDir.value.copy(this.dir); }
    if (this.hemi) { this.hemi.color.copy(c.fill); this.hemi.groundColor.copy(c.rim).multiplyScalar(0.16 + 0.5 * h); this.hemi.intensity = 1.3 * n.much + this.flash * 3; }
    if (this.sun) { const s = this.sun, d = this.dir, r = this.r.set(0, 1, 0).cross(d).normalize(), u = this.u.crossVectors(d, r), a = this.a.set(p.x, p.y, p.z), tx = 72 / 3072, x = a.dot(r), y = a.dot(u); a.addScaledVector(r, Math.round(x / tx) * tx - x).addScaledVector(u, Math.round(y / tx) * tx - y); s.target.position.copy(a); s.position.copy(a).addScaledVector(d, 60); s.color.copy(c.key); s.intensity = n.sun + this.flash * 5; if (!this.aimed) { this.aimed = true; aimGobo(d, 0.1); } }
    { const x = eye.x - p.x, z = eye.z - p.z, l = Math.hypot(x, z) || 1, sits = g.phase === 'hang' || R?.id === 'seat' || R?.id === 'pale' || R?.id === 'end' && R.step > 4, on = g.phase === 'sleep' || g.phase === 'lie' && !R ? 0 : sits ? 0.62 : skin ? 1.5 : R?.id === 'end' && R.step < 5 ? 2.6 : g.phase === 'won' ? 0.3 : g.phase === 'walls' || g.phase === 'neck' ? 1.5 : 1.1, a = x / l, b = z / l; /* Never down in what he sits on. */ this.warm.position.set(p.x + a * 1.9 - b * 1.3, p.y + ((sits && g.phase !== 'hang') || g.phase === 'won' ? 2.3 : -0.7), p.z + b * 1.9 + a * 1.3); this.warm.intensity += (on * (30 + 18 * h) - this.warm.intensity) * k; this.cool.position.set(p.x - a * 1.2 + b * 1.5, p.y + 3, p.z - b * 1.2 - a * 1.5); this.cool.intensity += (on * 15 - this.cool.intensity) * k; }
    // From under him and beyond him: the fires draw his edge wherever the lens is.
    if (this.rim) { const x = p.x - eye.x, z = p.z - eye.z, l = Math.hypot(x, z) || 1; this.rim.position.set(x / l * 0.8 - z / l * 0.45, mixn(0.1, -0.7, h), z / l * 0.8 + x / l * 0.45); this.rim.color.copy(c.rim); this.rim.intensity = n.edge * (0.7 + 0.8 * h); }
    const M = this.mood, far = Math.abs(c.key.r - this.t.setHex(L.key).r) + Math.abs(c.fog.r - this.t.setHex(L.fog).r) * 3; if (MOOD.now !== M || far > 0.004 || this.told > 0) { this.told = far > 0.004 ? 2 : this.told - 1; M.sky = c.sky.getHex(); M.fog = c.fog.getHex(); M.key = c.key.getHex(); M.ambient = c.fill.getHex(); M.accent = c.rim.getHex(); M.sun = n.sun; M.fogDensity = 0.0035; MOOD.now = M; MOOD.tint = 0.08; MOOD.moved = true; }
  }
  dispose() { for (const k of this.hid) k.visible = true; MOOD.now = null; MOOD.tint = 0; MOOD.moved = true; }
}
