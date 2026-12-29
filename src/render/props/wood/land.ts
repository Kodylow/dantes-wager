import { BufferAttribute, Color, Group, InstancedMesh, Mesh, Object3D, PlaneGeometry, type BufferGeometry, type Material } from 'three/webgpu';
import type { Solid } from '../../../sim/types.ts';
import type { Form } from '../../../levels/wood/build.ts';
import { WOOD } from '../../../levels/wood.ts';
import { bole, crag, fallen, fbm, hewn, incline, limb, Mesher, noise, unit, type Look, type P3 } from './geo.ts';
import { bark, earth, foliage, leaf, pit, ray, shaft, stone, water } from './mat.ts';

const LOOK: Partial<Record<Form, Look>> = {
  ground: { base: 0x2c241c, high: 0x4a3b28, soft: 0.2, rough: 0.5, cell: 1.5, top: 0x2a231c, topHigh: 0x40362a, topRough: 0.09 },
  slope: { base: 0x4a443e, high: 0x6f6558, soft: 0.3, rough: 0.35, cell: 1.1, top: 0x4d473e, topHigh: 0x6a6153, topRough: 0.07 },
  rock: { base: 0x45413d, high: 0x6d655a, soft: 0.7, rough: 0.7, cell: 0.95, top: 0x545049, topHigh: 0x746c5f, ledges: 0.25 },
  cliff: { base: 0x665c50, high: 0x8d8170, soft: 0.5, rough: 0.35, cell: 0.8, top: 0x57524a, topHigh: 0x787062, ledges: 0.35 },
  bank: { base: 0x353029, high: 0x524a3e, soft: 1.2, rough: 1.3, cell: 1.2, top: 0x2f2a1e, topHigh: 0x4a432c, topRough: 0.5 },
  stone: { base: 0x7a705f, high: 0xa09378, soft: 0.5, rough: 0.3, cell: 0.45, top: 0x7b746a, topHigh: 0x989080, ledges: 0.12 },
};
const PLAY = WOOD.forms.filter(f => f.form !== 'thicket' && f.form !== 'bank').map(f => f.s);
const CELL = 64;
interface Part { o: Object3D; x: number; z: number; r: number }

/** Everything that stands still. Merged by place and by matter, so a view costs few draw calls. */
export class Land {
  root = new Group(); parts: Part[] = []; falling = new Map<string, Mesh>(); gates = new Map<string, Mesh>(); boughs = new Map<string, Mesh>(); crowns: { id: string; dead: Mesh; beam: Mesh; leak: Mesh }[] = []; private into: Mesher | null = null;
  private cells = new Map<string, { m: Mesher; mat: Material; x: number; z: number }>();
  private r: () => number; private live: Solid[] = [];
  constructor(rand: () => number) { this.r = rand; this.solids(); for (const q of WOOD.ramps) incline(this.at(q.form === 'ground' ? earth : stone, (q.a[0] + q.b[0]) / 2, (q.a[2] + q.b[2]) / 2), q, LOOK[q.form]!); this.terrain(); this.roots(); this.shafts(); this.crowned(); this.mouth(); for (const c of this.cells.values()) if (c.m.tris) this.add(new Mesh(c.m.build(), c.mat), c.mat !== earth); this.trees(); this.floor(); }
  private at(mat: Material, x: number, z: number) { if (this.into) return this.into; const i = Math.round(x / CELL), j = Math.round(z / CELL), k = `${mat.id}:${i}:${j}`; let c = this.cells.get(k); if (!c) this.cells.set(k, c = { m: new Mesher(), mat, x: i * CELL, z: j * CELL }); return c.m; }
  private add(o: Mesh | InstancedMesh, cast: boolean) { o.castShadow = cast; o.receiveShadow = true; const s = o instanceof InstancedMesh ? (o.computeBoundingSphere(), o.boundingSphere!) : o.geometry.boundingSphere!; this.parts.push({ o, x: s.center.x, z: s.center.z, r: s.radius }); this.root.add(o); }
  /** Hide what the fog hides. */
  cull(x: number, z: number, far: number) { for (const p of this.parts) p.o.visible = Math.hypot(p.x - x, p.z - z) - p.r < far; }

  private solids() {
    const drop = new Set(WOOD.falls.map(f => f.id));
    for (const { s, form } of WOOD.forms) {
      const { x, z } = s.c, k = LOOK[form];
      if (k) { hewn(this.at(form === 'ground' ? earth : stone, x, z), s, k, form === 'ground' ? 8 : 34); if (form === 'bank' || form === 'rock') this.crest(s); if (s.climb) this.holds(s); if (form === 'cliff' || form === 'rock' || form === 'slope') this.lip(s, k); }
      else if (form === 'trunk') { bole(this.at(bark, x, z), s, this.r, !!s.climb, s.c.y - s.h.y < 5 || s.c.x < 90); if (s.climb) this.crown(s); }
      else if (form === 'giant') { bole(this.at(bark, x, z), s, this.r, false); this.live.push(s); }
      else if (form === 'stump') bole(this.at(bark, x, z), s, this.r, true);
      else if (form === 'log') { if (drop.has(s.id)) { const m = new Mesher(); fallen(m, s, this.r, true); limb(m, [0, 0, s.h.z * 0.9], [0.5, 0.2, 1], 7, 0.35, this.r, 1); const o = new Mesh(m.build(), bark); o.castShadow = o.receiveShadow = true; o.position.set(s.c.x, s.c.y, s.c.z); o.rotation.y = s.yaw; this.root.add(o); this.falling.set(s.id, o); } else fallen(this.at(bark, x, z), s, this.r); }
      else if (form === 'root') this.root1(s);
      else if (form === 'bough') this.raft(s);
      else if (form === 'thicket') { if (!WOOD.gates.includes(s.id)) { this.thorns(s); continue; } this.into = new Mesher(); this.thorns(s); const o = new Mesh(this.into.build().translate(-s.c.x, s.h.y - s.c.y, -s.c.z), bark); this.into = null; o.castShadow = !s.id.startsWith('light'); o.position.set(s.c.x, s.c.y - s.h.y, s.c.z); this.root.add(o); this.gates.set(s.id, o); }
      else if (form === 'water') { const o = new Mesh(new PlaneGeometry(s.h.x * 2, s.h.z * 2).rotateX(-Math.PI / 2).translate(x, s.c.y + s.h.y + 0.12, z), water); o.geometry.computeBoundingSphere(); this.add(o, false); }
    }
  }
  private local(s: Solid) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return (x: number, y: number, z: number): P3 => [s.c.x + x * c + z * n, y, s.c.z - x * n + z * c]; }
  /** Dead boughs out of a climbable trunk, kept clear of the crown where feet go. */
  private crown(s: Solid) { const at = this.local(s), top = s.c.y + s.h.y, m = this.at(bark, s.c.x, s.c.z), h = 2 * s.h.y; for (let i = 0; i < Math.min(5, h / 3); i++) { const g = this.r() * 6.28, y = top - 1.6 - this.r() * Math.min(9, h * 0.6), c = Math.cos(g), n = Math.sin(g), k = 0.9 / Math.max(Math.abs(c) / s.h.x, Math.abs(n) / s.h.z); limb(m, at(c * k, y, n * k), unit([c, 0.15, n]), 3 + this.r() * 3.5, 0.24, this.r, 2, 0x332a22); } }
  /** A vaulting root: one thick writhing arm with lesser ones about it. */
  private root1(s: Solid) {
    const at = this.local(s), m = this.at(bark, s.c.x, s.c.z), top = s.c.y + s.h.y, R = 0.42;
    for (const [q, r, dz] of [[1, R, 0], [0.7, 0.24, 0.42], [0.6, 0.2, -0.42]]) { const pts: P3[] = []; for (let i = 0; i <= 14; i++) { const u = i / 14 * 2 - 1, e = Math.max(0, Math.abs(u) - 0.88) * 9; pts.push(at(u * (s.h.x + 1.2) * (0.75 + 0.25 * q), top - r - (1 - q) * 0.5 - e * 0.9 + noise(u * 5, q * 9, s.c.z) * (q === 1 ? 0.04 : 0.2), dz + noise(u * 4, 5, s.c.x + q) * 0.16)); } m.tube(pts, () => r, 9, q === 1 ? 0x6d5a44 : 0x3d3227); }
    hewn(this.at(earth, s.c.x, s.c.z), { ...s, h: { x: s.h.x, y: s.h.y - 0.3, z: s.h.z * 0.7 }, c: { ...s.c, y: s.c.y - 0.3 } }, { ...LOOK.ground!, rough: 0.2, cell: 0.7 });
  }
  /** Wall of thorn: crowded dead stems and long barbed canes. */
  private thorns(s: Solid) {
    const at = this.local(s), bot = s.c.y - s.h.y, H = 2 * s.h.y, r = this.r, alongX = s.h.x > s.h.z, len = 2 * Math.max(s.h.x, s.h.z), wide = Math.min(s.h.x, s.h.z), put = (l: number, y: number, a: number): P3 => alongX ? at(l, y, a) : at(a, y, l);
    for (let l = -len / 2; l < len / 2; l += 1.5) {
      const c = at(alongX ? l : 0, 0, alongX ? 0 : l), m = this.at(bark, c[0], c[2]);
      for (const row of [-0.75, 0.55]) { const a = row * wide + (r() - 0.5), q = l + r() * 1.3, h = H * (0.9 + r() * 0.9), R = 0.16 + r() ** 2 * 0.42, pts: P3[] = []; let x = q, z = a; for (let i = 0; i <= 5; i++) { pts.push(put(x, bot + h * i / 5, z)); x += (r() - 0.5) * 1.1; z += (r() - 0.5) * 0.7; } m.tube(pts, t => R * (1 - t * 0.7), 6, r() < 0.5 ? 0x2b241f : 0x3a3028); }
      for (let i = 0; i < 2; i++) { let p = put(l + r() * 2, bot + H * 0.15 + r() * H * 0.45, (r() < 0.5 ? -1 : 1) * wide * (0.6 + r() * 0.4)); const pts = [p], d = r() * 6.28; for (let j = 0; j < 6; j++) { p = [p[0] + Math.cos(d + j * 0.7) * 0.9, Math.max(bot, p[1] + (r() - 0.45) * 1.2), p[2] + Math.sin(d + j * 0.7) * 0.9]; pts.push(p); } m.tube(pts, t => 0.055 * (1 - t * 0.6), 3, 0x3f3026); for (const b of pts) for (let j = 0; j < 2; j++) { const e = r() * 6.28; m.tube([b, [b[0] + Math.cos(e) * 0.28, b[1] + (r() - 0.3) * 0.3, b[2] + Math.sin(e) * 0.28]], t => 0.03 * (1 - t) + 0.002, 3, 0x554434); } }
    }
  }
  /** Worn stones shouldering through every edge and lying at its foot, so that no ledge ends in a ruled line. Low enough to walk over. */
  private lip(s: Solid, k: Look) {
    const at = this.local(s), m = this.at(stone, s.c.x, s.c.z), top = s.c.y + s.h.y, r = this.r, lo = new Color(k.top), hi = new Color(k.topHigh), c = new Color();
    for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const half = nz ? s.h.x : s.h.z; for (let l = -half; l < half; l += 0.6 + r() ** 2 * 4.6) for (const foot of r() < 0.35 ? [false, true] : [false]) {
        const w = foot ? 0.4 + r() ** 2 * 1.1 : 0.25 + r() ** 1.6 * 1.25, y = foot ? top - 2 * s.h.y : top, out = foot ? w * 0.5 : -w * 0.7, p = at(nz ? l : nx * (s.h.x + out), 0, nz ? nz * (s.h.z + out) : l), g = r() * 6.28, H = foot ? w * 0.7 : 0.08 + r() * 0.13; if (foot && 2 * s.h.y > 9.9) continue;
        m.surf(7, 4, (u, v) => { const a = -u * 6.2832 + g, e = w * (v < 0.5 ? 1 : 1 - (v - 0.5) * 1.5) * (0.85 + 0.3 * noise(Math.cos(a) * 1.4 + p[0], v * 2, Math.sin(a) * 1.4 + p[2])) * (v === 1 ? 0.05 : 1); return [p[0] + Math.cos(a) * e, y - 0.3 + (0.3 + H) * Math.min(1, v * 1.34), p[2] + Math.sin(a) * e]; }, (_u, v) => [c.copy(lo).lerp(hi, r() * 0.7).getHex(), 0.55 + 0.45 * v], true);
      }
    }
  }
  /** Roots spilling over the lip of a bank. */
  private crest(s: Solid) {
    // Broken skyline, so that no wall of rock ends in a ruled line.
    if (s.h.x > 5 && s.c.y + s.h.y > 15) { const q = this.local(s), n = Math.round((s.h.x + s.h.z) / 1.6); for (let i = 0; i < n; i++) { const back = s.c.z < -550 || s.c.z < -436 && s.c.x > 60, x = (this.r() * 2 - 1) * s.h.x, w = 1 + this.r() * 2.6; if (back && Math.abs(x) < 6 || s.c.z > -215 && s.c.z < -213 || s.c.y + s.h.y < 20 && s.c.z > -230) continue; const c = q(x, 0, s.h.z * (0.75 - this.r() * 1.6)), h = 0.7 + this.r() ** 2 * 3.4, y = s.c.y + s.h.y; if (this.play.some(o => o !== s && o.c.y + o.h.y > y - 1 && Math.abs(o.c.x - c[0]) < o.h.x + 2 && Math.abs(o.c.z - c[2]) < o.h.z + 2) || y === 41 || y === 52) continue; crag(this.at(stone, c[0], c[2]), c[0], y, c[2], w * 0.6, h, LOOK.rock!); } }
    const at = this.local(s), m = this.at(bark, s.c.x, s.c.z), top = s.c.y + s.h.y, r = this.r; for (let i = 0; i < s.h.z / 2.2; i++) for (const e of [-1, 1]) { const z = (r() * 2 - 1) * s.h.z * 0.95, l = 1.5 + r() * 4, pts: P3[] = [at(e * s.h.x * 0.5, top + 0.2, z)]; for (let j = 0; j < 5; j++) pts.push(at(e * (s.h.x + 0.05 + r() * 0.12), top - l * j / 4, z + (r() - 0.5) * 1.6)); m.tube(pts, t => 0.2 * (1 - t * 0.85), 5, 0x322921); } }

  // --- the land beyond the path ---------------------------------------------------------------
  private rim = WOOD.forms.filter(f => f.form === 'thicket' || f.form === 'bank').flatMap(({ s }) => { const at = this.local(s), n = Math.ceil(Math.max(s.h.x, s.h.z) / 12), out: P3[] = []; for (let i = -n; i <= n; i++) { const u = i / n; out.push(at(s.h.x > s.h.z ? u * s.h.x : 0, 0, s.h.x > s.h.z ? 0 : u * s.h.z)); } const y = s.c.y + s.h.y; return out.map(p => [p[0], y - 9, p[2]] as P3); });
  private play = PLAY;
  /** Signed distance to the nearest walkable footprint, and its height. */
  private near(x: number, z: number) { let d = Infinity, y = 0; for (const s of this.play) { const dx = x - s.c.x, dz = z - s.c.z; if (Math.abs(dx) > 90 || Math.abs(dz) > 90) continue; const c = Math.cos(s.yaw), n = Math.sin(s.yaw), e = Math.hypot(Math.max(0, Math.abs(dx * c - dz * n) - s.h.x), Math.max(0, Math.abs(dx * n + dz * c) - s.h.z)), t = s.c.y + s.h.y; if (e < d - 0.01 || e < 0.01 && d < 0.01 && t < y) { d = e; y = t; } } return { d, y }; }
  private height(x: number, z: number) {
    let a = 0, w = 0; for (const p of this.rim) { const q = 1 / ((p[0] - x) ** 2 + (p[2] - z) ** 2 + 30) ** 1.6; a += p[1] * q; w += q; }
    const wild = a / w + fbm(x * 0.03, 0, z * 0.03) * 7, n = this.near(x, z), k = Math.min(1, Math.max(0, (n.d - 4) / 14)); return n.d === Infinity ? wild : Math.min(wild, (n.y - 15) * (1 - k) + (wild + 1) * k);
  }
  private terrain() {
    const S = 7, C = 6; for (let gz = -18; gz < 5; gz++) for (let gx = -6; gx < 6; gx++) {
      const x0 = gx * S * C + 14, z0 = gz * S * C; this.at(earth, x0 + S * C / 2, z0 + S * C / 2).surf(C, C, (u, v) => { const x = x0 + u * S * C, z = z0 + (1 - v) * S * C; return [x, this.height(x, z), z]; }, (_u, _v, p) => [noise(p[0] * 0.1, 0, p[2] * 0.1) > 0 ? 0x2b2519 : 0x1d1a15, 0.9]);
    }
  }
  /** Two hundred years of oaks, seen as mass: three shapes, instanced by place. */
  private trees() {
    const kinds = [0, 1].map(k => { const m = new Mesher(), r = this.r, H = 26 + k * 5, pts: P3[] = []; let x = 0, z = 0; for (let i = 0; i <= 8; i++) { pts.push([x, H * i / 8 - 2.5, z]); x += (r() - 0.5) * 1.5; z += (r() - 0.5) * 1.5; } m.tube(pts, t => (1.25 - k * 0.15) * (1 - t * 0.78) + Math.max(0, 0.16 - t) * 6, 9, 0x2a241f);
      for (let i = 0; i < 6; i++) { const j = 2 + Math.floor(r() * 6.9), g = i * 2.4 + r(); limb(m, pts[j], unit([Math.cos(g), 0.35, Math.sin(g)]), 10 - j * 0.6, 0.42 - j * 0.03, r, 1, 0x241f1b, 3); } return m.build(); });
    // Foliage as torn dark rags: enough to close the roof of the wood.
    const rag = (() => { const m = new Mesher(), r = this.r; for (let i = 0; i < 86; i++) { const g = r() * 6.28, e = r() ** 0.5, y = 15 + r() * 15, R = 8.5 * e * (1 - Math.abs(y - 21) / 14), p: P3 = [Math.cos(g) * R, y, Math.sin(g) * R], s = 0.9 + r() * 1.3, a = r() * 6.28, q = (k: number, l: number): P3 => [p[0] + Math.cos(a + k) * s * l, p[1] + (r() - 0.6) * s, p[2] + Math.sin(a + k) * s * l], o = [m.vert(p, 0x1b2016), m.vert(q(0, 1), 0x2b301c, 0.7 + r() * 0.6), m.vert(q(1.1, 1.3), 0x23281a), m.vert(q(2.2, 1), 0x1a1d14)]; m.idx.push(o[0], o[1], o[2], o[0], o[2], o[3]); } return m.build(); })();
    const spots = new Map<string, [number, number, number, number, number, number][]>(), r = this.r;
    for (let z = -640; z < 170; z += 8.5) for (let x = -120; x < 170; x += 8.5) {
      const px = x + (r() - 0.5) * 7, pz = z + (r() - 0.5) * 7, { d, y: py } = this.near(px, pz); if (d < 5 || d > 62) continue; const y = this.height(px, pz), high = y > 48; if (d < 13 && py > y + 5) continue; // no crown across a high path
      if (high && r() < 0.75 || pz < -538) continue;
      const k = `${Math.round(px / 72)}:${Math.round(pz / 72)}`; let l = spots.get(k); if (!l) spots.set(k, l = []); l.push([px, y, pz, 0.7 + r() * 0.6, r() * 6.28, Math.floor(r() * 2)]);
    }
    for (const s of this.live) { const k = `${Math.round(s.c.x / 72)}:${Math.round(s.c.z / 72)}`, l = spots.get(k) ?? []; spots.set(k, l); l.push([s.c.x, s.c.y - s.h.y + 2.5, s.c.z, 1.32, r() * 6.28, 0]); }
    const o = new Object3D(); for (const l of spots.values()) { const inst = (g: BufferGeometry, mat: Material, q: typeof l, cast: boolean) => { if (!q.length) return; const m = new InstancedMesh(g, mat, q.length); q.forEach((t, i) => { o.position.set(t[0], t[1], t[2]); o.rotation.set((t[3] - 1) * 0.12, t[4], (t[4] - 3) * 0.03); o.scale.setScalar(t[3]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); this.add(m, cast); }; for (let k = 0; k < 2; k++) inst(kinds[k], bark, l.filter(t => t[5] === k), false); inst(rag, foliage, l, false); }
  }
  /** Great roots and boulders strewn over the open floor, too low to matter underfoot. */
  private roots() {
    const r = this.r; for (const { s, form } of WOOD.forms) { if (form !== 'ground') continue; const at = this.local(s), top = s.c.y + s.h.y, n = s.h.x * s.h.z / 34; for (let i = 0; i < n; i++) { const p = at((r() * 2 - 1) * s.h.x * 0.94, top, (r() * 2 - 1) * s.h.z * 0.96), g = r() * 6.28, l = 2 + r() * 6, pts: P3[] = []; let a = g, x = p[0], z = p[2]; for (let j = 0; j <= 7; j++) { pts.push([x, top - 0.1 + Math.sin(j / 7 * 3.14) * 0.1, z]); a += (r() - 0.5) * 0.9; x += Math.cos(a) * l / 7; z += Math.sin(a) * l / 7; } this.at(bark, p[0], p[2]).tube(pts, t => 0.15 * (1 - t * 0.7), 5, 0x3b3026); } }
  }
  /** Dead leaves on the ground. */
  private floor() {
    const m = new Mesher(), r = this.r; for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 3, z = (r() - 0.5) * 3, s = 0.07 + r() * 0.09, a = r() * 6.28, y = 0.03 + r() * 0.05, h = [0x6a4a26, 0x7d5a2e, 0x4a3822, 0x8a6a3a][i % 4], c = Math.cos(a) * s, n = Math.sin(a) * s, o = [m.vert([x - c, y, z - n], h), m.vert([x + n * 0.6, y + 0.04, z - c * 0.6], h), m.vert([x + c, y, z + n], h), m.vert([x - n * 0.6, y + 0.03, z + c * 0.6], h)]; m.idx.push(o[0], o[1], o[2], o[0], o[2], o[3]); }
    const g = m.build(), o = new Object3D(), cells = new Map<string, P3[]>();
    for (const { s, form } of WOOD.forms) { if (form !== 'ground') continue; const at = this.local(s), n = Math.ceil(s.h.x * s.h.z * 0.3); for (let i = 0; i < n; i++) { const p = at((r() * 2 - 1) * Math.max(0, s.h.x - 1.4), s.c.y + s.h.y, (r() * 2 - 1) * Math.max(0, s.h.z - 1.4)), k = `${Math.round(p[0] / 60)}:${Math.round(p[2] / 60)}`; let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(p); } }
    for (const l of cells.values()) { const q = new InstancedMesh(g, leaf, l.length), c = new Color(); l.forEach((p, i) => { o.position.set(...p); o.rotation.set(0, r() * 6.28, 0); o.scale.setScalar(0.8 + r() * 0.5); o.updateMatrix(); q.setMatrixAt(i, o.matrix); q.setColorAt(i, c.setScalar(0.6 + r() * 0.7)); }); this.add(q, false); }
  }
  /** The mouth of the deep and savage way: leaning stones round a dark with no back wall. */
  private mouth() {
    const m = new Mesher(), o = m.vert([0, -9, 116.7], 0), n = 24; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, e = 1 + noise(i, 3, 3) * 0.08; m.vert([Math.cos(a) * 4 * e, -9 + Math.sin(a) ** 0.7 * 8.6 * e, 116.7], 0); if (i) m.idx.push(o, o + i, o + i + 1); }
    const hole = new Mesh(m.build(), pit), s = this.at(stone, 0, 116); this.add(hole, false); hole.receiveShadow = false;
    for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI, w = 0.9 + this.r() * 0.7; crag(s, Math.cos(a) * 5.6, -9 + Math.sin(a) ** 0.7 * 9.2 - 0.4, 116.2 - this.r() * 0.5, w, 1.8 + this.r() * 1.6, LOOK.rock!); }
    for (let i = 0; i < 9; i++) { const x = (this.r() - 0.5) * 7; limb(this.at(bark, 0, 116), [x, 0.6 + this.r(), 115.8], unit([(this.r() - 0.5) * 0.6, -1, -0.15]), 2.5 + this.r() * 3, 0.13, this.r, 1, 0x2b231d); }
  }
  /** Pale worn ledges, so that a face that can be climbed says so. */
  private holds(s: Solid) {
    const at = this.local(s), m = this.at(stone, s.c.x, s.c.z), top = s.c.y + s.h.y, r = this.r, H = Math.min(2 * s.h.y, 16); for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const half = nz ? s.h.x : s.h.z, n = Math.min(110, half * 2 * H / 3.4); for (let i = 0; i < n; i++) { const u = (r() * 2 - 1) * half * 0.94, y = top - 0.5 - r() * (H - 0.8), l = 0.25 + r() * 0.75, q = (e: number, dy: number): P3 => { const w = (nz ? s.h.z : s.h.x) + 0.02, t = u + e * l; return at(nz ? t : nx * w, y + dy, nz ? nz * w : t); }; m.tube([q(-1, 0), q(-0.3, 0.05), q(0.4, -0.02), q(1, 0.04)], t => 0.03 + 0.1 * Math.sin(t * 3.1416), 5, 0xb3a386, 0.75 + r() * 0.4); } }
  }
  /** A moving bough: limbs grown into a floor, hung in long creepers. Built round its own centre. */
  private raft(s: Solid) {
    const m = new Mesher(), r = this.r, X = s.h.x, Z = s.h.z, T = s.h.y;
    for (const across of [false, true]) { const half = across ? Z : X, long = across ? X : Z, n = Math.round(half * 2 / 0.62); for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n * 2 - 1) * half * 0.94, R = 0.3 + r() * 0.1, pts: P3[] = []; for (let j = 0; j <= 6; j++) { const l = (j / 3 - 1) * (long + 0.35), y = T - R - (across ? 0.42 : 0.02) - (j % 6 ? 0 : 0.18); pts.push(across ? [l, y, a + noise(i, j, 1) * 0.14] : [a + noise(i, j, 2) * 0.14, y, l]); } m.tube(pts, t => R * (0.75 + 0.35 * Math.sin(t * 3.14)), 7, across ? 0x4a3b2c : r() < 0.3 ? 0x7a664e : 0x64523f); } }
    for (const [x, z] of s.id.startsWith('step') ? [] : [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const pts: P3[] = []; for (let j = 0; j <= 7; j++) pts.push([x * X * (0.96 + noise(j, x, z) * 0.12), T - 0.5 + j * 3.4, z * Z * (0.96 + noise(j, z, x) * 0.12)]); m.tube(pts, () => 0.09, 5, 0x55452f); }
    for (let i = 0; i < 10; i++) limb(m, [(r() * 2 - 1) * X, 0, (r() * 2 - 1) * Z], unit([(r() - 0.5) * 1.6, -0.8, (r() - 0.5) * 1.6]), 1.4 + r() * 1.6, 0.13, r, 1, 0x33291f, 4);
    if (T > 0.8) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; m.tube([[Math.cos(a) * X * 0.95, T - 0.7, Math.sin(a) * Z * 0.95], [Math.cos(a) * X * 0.8 + 1, T - 2, Math.sin(a) * Z * 0.8], [X * 0.5 + Math.cos(a) * 0.7, T - 3.6, Math.sin(a) * 0.9], [X + 1.5, T - 6.5, Math.sin(a) * 1.2]], () => 0.5, 6, 0x54412f); } // the fist of limbs a great crown stands on
    const o = new Mesh(m.build(), bark); o.castShadow = o.receiveShadow = true; o.position.set(s.c.x, s.c.y, s.c.z); this.root.add(o); this.boughs.set(s.id, o);
  }
  /** On each crown a dead bough that keeps the light out, and the light it keeps out. */
  private crowned() {
    for (const [id, x, y, z] of WOOD.crowns) {
      const m = new Mesher(), r = this.r; for (let i = 0; i < 4; i++) limb(m, [(r() - 0.5) * 0.5, -0.4, (r() - 0.5) * 0.5], unit([(r() - 0.5) * 0.9, 1, (r() - 0.5) * 0.9]), 4 + r() * 2.4, 0.24, r, 2, 0xa8977c, 5);
      const dead = new Mesh(m.build(), bark); dead.position.set(x, y - 1, z); dead.castShadow = true; this.root.add(dead);
      // From above the leaves, over the crown, down to the thorns.
      const ray2 = (top: number[], foot: number[], w0: number, w1: number) => {
        const dx = foot[0]! - top[0]!, dz = foot[2]! - top[2]!, l = Math.hypot(dx, dz) || 1, b = new Mesher(), uvs: number[] = [];
        for (const [ax, ay, az] of [[-dz / l, 0, dx / l], [dx / l, 0, dz / l]] as P3[]) { const o = b.pos.length / 3; for (const [e, p, w] of [[1, top, w0], [0, foot, w1]] as [number, number[], number][]) for (const q of [-1, 1]) { b.pos.push(p[0]! + ax * w * q, p[1]! + ay * w * q, p[2]! + az * w * q); b.col.push(1, 1, 1); uvs.push((q + 1) / 2, e); } b.idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
        const g = b.build(); g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); return new Mesh(g, ray);
      };
      const gate = WOOD.forms.find(f => f.s.id === id)!.s, foot = [gate.c.x, gate.c.y - gate.h.y + 2, gate.c.z], top = [x + (x - foot[0]!) * 0.5, y + (y - foot[1]!) * 0.5 + 5, z + (z - foot[2]!) * 0.5], beam = ray2(top, foot, 1.6, 3.4);
      // Until it is broken, a thread of light slips past the bough and down the tree: that is how you know which three.
      const d = Math.hypot(86 - x, -252 - z), leak = ray2([x, y + 22, z], [x + (86 - x) / d * 7, -8, z + (-252 - z) / d * 7], 0.7, 1.7); this.root.add(leak);
      beam.visible = false; this.root.add(beam); this.crowns.push({ id, dead, beam, leak });
    }
  }
  /** Morning falling through the few gaps it finds. */
  private shafts() {
    const m = new Mesher(), uvs: number[] = []; for (const [x, y, z, s] of [[-7, 0, 6, 1], [9, 0, -33, 1.2], [-8, 0, -58, 1], [6, -2, -112, 1.4], [-10, 6, -186, 1.6], [70, -8, -214, 1], [98, -8, -240, 1.2], [10, 18, -432, 1.5], [0, 64, -520, 2], [12, 64, -500, 1.8]]) { for (let i = 0; i < 3; i++) { const g = new PlaneGeometry(2.4 * s, 26 * s).translate(0, 11 * s, 0).rotateY(i * 1.05 + 0.3).rotateX(-0.5).translate(x + i * 0.9, y, z), p = g.attributes.position.array, o = m.pos.length / 3; m.pos.push(...p); m.col.push(...new Array(12).fill(1)); uvs.push(...g.attributes.uv.array); m.idx.push(...[...g.index!.array].map(q => q + o)); } }
    const g = m.build(); g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); const o = new Mesh(g, shaft); o.frustumCulled = false; this.root.add(o);
  }
}
