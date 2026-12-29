import { Group, Mesh, SphereGeometry, type Material } from 'three/webgpu';
import { Mesher, noise, type P3 } from './geo.ts';
import { ember, pelt } from './mat.ts';
import type { FourFooted, Gait } from '../../assets/beasts.ts';

/** One cross-section of a body: z along the spine (-z is the head), centre height, half width, half height. */
type Ring = [z: number, y: number, rx: number, ry: number];
interface Build { body: Ring[]; neck: Ring[]; head: Ring[]; jaw: Ring[]; leg: number; thick: number; shoulder: number; hip: number; wide: number; tail: number; tailR: number; mane?: boolean; /** Mouth closed: no fangs. */ shut?: boolean; ribs?: number; hackles?: number; ear: number; fur: number; belly: number; mat: Material; eye: number }

function loft(m: Mesher, rings: Ring[], b: Build, sides = 18) {
  const n = rings.length - 1, S = (t: number) => { const i = Math.min(n - 1, Math.floor(t * n)), u = t * n - i, a = rings[Math.max(0, i - 1)], p = rings[i], q = rings[i + 1], d = rings[Math.min(n, i + 2)]; return [0, 1, 2, 3].map(k => 0.5 * (2 * p[k] + (q[k] - a[k]) * u + (2 * a[k] - 5 * p[k] + 4 * q[k] - d[k]) * u * u + (3 * p[k] - a[k] - 3 * q[k] + d[k]) * u ** 3)); };
  m.surf(sides, n * 5, (u, v) => {
    const [z, y, rx, ry] = S(v), g = u * 6.2832, c = Math.cos(g), s = Math.sin(g); let e = 1 + noise(c * 3, s * 3, z * 5) * 0.05;
    if (b.ribs && Math.abs(c) > 0.3 && z > -0.45 && z < 0.25) e -= b.ribs * Math.max(0, Math.sin(z * 42)) * Math.abs(c); if (b.hackles && s > 0.75) e += b.hackles * Math.abs(noise(z * 22, 0, 0)) * (z < 0 ? 1.4 : 0.6);
    return [c * rx * e, y + s * ry * e, z];
  }, (u, _v, p) => { const s = Math.sin(u * 6.2832); return [s < -0.35 ? b.belly : b.fur, 0.8 + 0.3 * noise(p[0] * 9, p[1] * 9, p[2] * 9)]; }, true);
}
const mesh = (f: (m: Mesher) => void, mat: Material) => { const m = new Mesher(); f(m); const o = new Mesh(m.build(), mat); o.castShadow = true; return o; };

/** Stands in for the sculpted beasts (../../assets/beasts.ts) when their files do not come. A four-footed beast, one unit from chest to rump, head towards -z. Scale the root. */
export class Beast implements FourFooted {
  root = new Group(); private trunk = new Group(); private neck = new Group(); private head = new Group(); private jaw = new Group(); private legs: { up: Group; low: Group; foot: Group; front: boolean; side: number }[] = []; private tail: Group[] = []; private ph = 0; private b: Build; private w = { run: 0, prowl: 0, crouch: 0, roar: 0, up: 0 };
  constructor(b: Build) {
    this.b = b; const L = b.leg; this.root.add(this.trunk); this.trunk.position.y = L;
    this.trunk.add(mesh(m => loft(m, b.body, b), b.mat));
    this.neck.position.set(0, b.neck[0][1], b.neck[0][0]); this.trunk.add(this.neck); const nz = b.neck[0][0], ny = b.neck[0][1], rel = (r: Ring[], z: number, y: number) => r.map(q => [q[0] - z, q[1] - y, q[2], q[3]] as Ring);
    this.neck.add(mesh(m => { loft(m, rel(b.neck, nz, ny), b); if (b.mane) this.mane(m); }, b.mat));
    const e = b.neck[b.neck.length - 1]; this.head.position.set(0, e[1] - ny, e[0] - nz); this.neck.add(this.head);
    this.head.add(mesh(m => { loft(m, b.head, b, 14); for (const s of [-1, 1]) this.earOn(m, s); if (!b.shut) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.tube([[s * (0.035 - i * 0.006), -0.045, -0.25 - 0.0 + i * 0.05], [s * (0.035 - i * 0.006), -0.045 - (i ? 0.02 : 0.055), -0.25 + i * 0.05]], t => 0.008 * (1 - t) + 0.001, 4, 0xcfc3a6); }, b.mat));
    const eye = ember(b.eye); for (const s of [-1, 1]) { const o = new Mesh(new SphereGeometry(0.011, 8, 6), eye); o.position.set(s * 0.05, 0.035, -0.125); o.scale.set(1, 0.6, 1.2); this.head.add(o); }
    this.jaw.position.set(0, -0.045, -0.06); this.jaw.add(mesh(m => loft(m, b.jaw, b, 10), b.mat)); this.head.add(this.jaw);
    const T = b.thick, up = mesh(m => m.tube([[-0, 0.13, 0.01], [0, 0.09, 0.01], [0, 0, 0.015], [0, -L * 0.14, 0.01], [0, -L * 0.32, 0], [0, -L * 0.5, 0]], t => T * [0.25, 1.35, 1.95, 1.7, 1.15, 0.78][Math.round(t * 5)], 10, b.fur), b.mat).geometry, low = mesh(m => m.tube([[0, 0.02, 0], [0, -L * 0.2, 0], [0, -L * 0.4, 0]], t => T * (0.8 - t * 0.28), 8, b.fur, 0.85), b.mat).geometry, paw = mesh(m => { m.tube([[0, 0.02, 0.02], [0, -L * 0.05, -0.02], [0, -L * 0.08, -0.09]], t => T * (0.6 + t * 0.35), 8, b.fur, 0.7); for (const s of [-1, 0, 1]) m.tube([[s * T * 0.5, -L * 0.08, -0.1], [s * T * 0.6, -L * 0.1, -0.14]], t => 0.012 * (1 - t) + 0.002, 4, 0x15100c); }, b.mat).geometry;
    for (const front of [true, false]) for (const side of [-1, 1]) {
      const u = new Group(), l = new Group(), f = new Group(), M = (g: Group, q: typeof up) => { const o = new Mesh(q, b.mat); o.castShadow = true; g.add(o); }; M(u, up); M(l, low); M(f, paw);
      u.position.set(side * b.wide, 0, front ? b.shoulder : b.hip); l.position.y = -L * 0.5; f.position.y = -L * 0.4; u.add(l); l.add(f); this.trunk.add(u); this.legs.push({ up: u, low: l, foot: f, front, side });
    }
    let p: Group = this.trunk; const last = b.body[b.body.length - 1], seg = b.tail / 5;
    for (let i = 0; i < 5; i++) { const g = new Group(); g.position.set(0, i ? 0 : last[1] + 0.02, i ? seg : last[0] - 0.02); const r = b.tailR * (b.hackles ? 1 + Math.sin(i * 0.8) * 0.6 : 1 - i * 0.1); g.add(mesh(m => m.tube([[0, 0, -0.01], [0, 0, seg * 0.5], [0, 0, seg * 1.05]], t => r * (i === 4 ? (b.mane ? 1.9 : 1) * (1.1 - t) : 1), 7, b.fur, 0.8), b.mat)); p.add(g); p = g; this.tail.push(g); }
  }
  private earOn(m: Mesher, s: number) { const e = this.b.ear; m.tube([[s * 0.055, 0.075, -0.03], [s * (0.065 + e * 0.1), 0.08 + e * 0.5, -0.02], [s * (0.07 + e * 0.15), 0.085 + e, -0.03]], t => 0.03 * (1 - t) + 0.003, 5, this.b.fur, 0.7); }
  private mane(m: Mesher) {
    const h = [0x3a2413, 0x4e3119, 0x24160c, 0x6a4522], q = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < 1500; i++) { const a = q(i, 1) * 6.2832, t = q(i, 2), r = 0.1 + t * 0.1, c = Math.cos(a), s = Math.sin(a), z = -0.31 + t * 0.46, y = 0.17 - t * 0.17, l = 0.13 + q(i, 3) * 0.1 + (s < 0 ? 0.08 : 0), d = (q(i, 4) - 0.5) * 0.12, p: P3 = [c * r, y + s * r, z];
      m.tube([p, [c * (r + l * 0.5) + d * 0.5, y + s * (r + l * 0.4), z + 0.04], [c * (r + l * 0.66) + d, y + s * (r + l * 0.5) - 0.09, z + 0.13 + q(i, 5) * 0.06]], e => 0.014 * (1 - e * e) + 0.002, 3, h[i % 4], 0.6 + t * 0.4 + q(i, 6) * 0.3); }
  }
  /** `speed` in body lengths a second. `look` turns the head, in radians. */
  update(g: Gait, dt: number, t: number, speed = 0, look = 0) {
    if (g === 'spring') { g = 'run'; speed = 1.2; }
    const w = this.w, to = (k: keyof typeof w, v: number) => { w[k] += (v - w[k]) * (1 - Math.exp(-dt * 5)); }, L = this.b.leg; to('run', +(g === 'run')); to('prowl', +(g === 'prowl')); to('crouch', g === 'crouch' ? 1 : g === 'prowl' ? 0.35 : 0); to('roar', +(g === 'roar')); to('up', +(g === 'roar' || g === 'stand'));
    this.ph += dt * (g === 'run' ? Math.max(1.6, speed * 0.75) : speed * 1.15) * 6.2832; const P = this.ph, br = Math.sin(t * 1.7) * 0.012, gal = Math.sin(P);
    this.trunk.position.y = L * (1 - w.crouch * 0.28) + br * 0.5 + w.run * (0.08 * Math.cos(P)); this.trunk.rotation.x = w.run * gal * 0.13 - w.crouch * 0.05 + w.roar * 0.07;
    for (const l of this.legs) {
      const f = l.front, walk = P + (f ? 0 : 1.5708) + (l.side > 0 ? 3.1416 : 0), run = P + (f ? 0 : 2.6) + l.side * 0.22, a = Math.sin(walk) * 0.42 * w.prowl + Math.sin(run) * (f ? 0.95 : 0.85) * w.run, lift = Math.max(0, Math.cos(walk)) * 0.6 * w.prowl + Math.max(0, Math.cos(run)) * 1.2 * w.run;
      const c = w.crouch * 0.75; l.up.rotation.x = -a + (f ? c * 0.7 - 0.06 : -c * 0.8 + 0.18); l.low.rotation.x = f ? -lift - c * 1.3 + 0.08 : lift * 0.8 + c * 1.5 - 0.5; l.foot.rotation.x = f ? c * 0.6 + lift * 0.4 : -c * 0.7 + 0.32 - lift * 0.4;
    }
    this.neck.rotation.set(w.crouch * -0.35 + w.up * 0.12 + w.roar * 0.4 + br * 2 - w.run * gal * 0.12, look * 0.5, 0); this.head.rotation.set(w.crouch * 0.3 - w.roar * 0.1, look * 0.5, 0); this.jaw.rotation.x = -(w.roar * 0.65 + w.run * 0.25 + 0.04 + (g === 'roar' ? Math.sin(t * 38) * 0.03 : 0));
    this.tail.forEach((s, i) => { s.rotation.set((i ? 0.12 : 0.7) * (1 - w.run) - w.run * 0.1, Math.sin(t * 1.3 - i * 0.7) * 0.2, 0); });
  }
}
const cat = { head: [[0.08, 0.02, 0.07, 0.08], [0, 0.03, 0.095, 0.1], [-0.08, 0.02, 0.092, 0.085], [-0.15, -0.01, 0.062, 0.055], [-0.22, -0.02, 0.05, 0.042], [-0.25, -0.03, 0.022, 0.02]] as Ring[], jaw: [[0.02, 0, 0.05, 0.03], [-0.08, -0.015, 0.045, 0.026], [-0.16, -0.01, 0.036, 0.02], [-0.18, -0.005, 0.012, 0.01]] as Ring[] };
export const leopard = () => new Beast({ ...cat, body: [[-0.56, 0.06, 0.07, 0.1], [-0.42, 0.03, 0.15, 0.17], [-0.2, -0.01, 0.15, 0.18], [0.1, 0.02, 0.125, 0.14], [0.35, 0.05, 0.14, 0.16], [0.5, 0.05, 0.09, 0.12], [0.57, 0.06, 0.03, 0.04]], neck: [[-0.42, 0.08, 0.1, 0.12], [-0.55, 0.15, 0.085, 0.1], [-0.68, 0.2, 0.08, 0.085]], leg: 0.55, thick: 0.045, shoulder: -0.38, hip: 0.4, wide: 0.1, tail: 0.95, tailR: 0.028, ear: 0.04, fur: 0xb07a3a, belly: 0xcdb488, mat: pelt(true, 0xffc070, 0.35), eye: 0xd8ff60 });
export const lion = () => new Beast({ ...cat, body: [[-0.56, 0.08, 0.09, 0.13], [-0.42, 0.03, 0.19, 0.22], [-0.2, -0.01, 0.18, 0.21], [0.1, 0.03, 0.135, 0.15], [0.35, 0.05, 0.15, 0.17], [0.5, 0.05, 0.1, 0.13], [0.57, 0.06, 0.03, 0.04]], neck: [[-0.42, 0.1, 0.13, 0.15], [-0.55, 0.2, 0.12, 0.13], [-0.7, 0.28, 0.1, 0.1]], leg: 0.6, thick: 0.058, shoulder: -0.38, hip: 0.4, wide: 0.12, tail: 0.85, tailR: 0.026, mane: true, ear: 0.03, fur: 0x9a6d38, belly: 0xb89562, mat: pelt(false, 0xffb050, 0.3), eye: 0xffa030 });
/** "with all hungerings / Seemed to be laden in her meagreness" (1.49-50): all rib, spine and leg. */
export const wolf = (shut = false) => new Beast({ shut, body: [[-0.55, 0.08, 0.05, 0.09], [-0.42, 0.04, 0.105, 0.17], [-0.2, 0, 0.115, 0.18], [0.08, 0.07, 0.075, 0.1], [0.3, 0.09, 0.085, 0.1], [0.48, 0.07, 0.07, 0.1], [0.56, 0.05, 0.02, 0.03]], neck: [[-0.42, 0.1, 0.08, 0.12], [-0.56, 0.15, 0.07, 0.1], [-0.72, 0.17, 0.066, 0.08]], head: [[0.08, 0.01, 0.06, 0.07], [0, 0.03, 0.08, 0.08], [-0.09, 0.02, 0.068, 0.062], [-0.17, -0.015, 0.038, 0.036], [-0.29, -0.03, 0.03, 0.028], [-0.32, -0.035, 0.012, 0.012]], jaw: [[0.02, 0, 0.04, 0.026], [-0.1, -0.012, 0.03, 0.02], [-0.21, -0.008, 0.022, 0.014], [-0.23, -0.004, 0.008, 0.006]], leg: 0.72, thick: 0.034, shoulder: -0.38, hip: 0.4, wide: 0.075, tail: 0.6, tailR: 0.032, ribs: 0.2, hackles: 0.4, ear: 0.11, fur: 0x2a2725, belly: 0x37322f, mat: pelt(false, 0x9fb0c0, 0.3), eye: 0xff5a20 });
