import { BufferAttribute, Color, Group, InstancedMesh, Mesh, Object3D, PlaneGeometry, type Material } from 'three/webgpu';
import type { Solid } from '../../../sim/types.ts';
import type { Form } from '../../../levels/wood/build.ts';
import { WOOD } from '../../../levels/wood.ts';
import { inclined, bole, brake, buttress, crag, fallen, fbm, heave, hewn, incline, limb, Mesher, noise, unit, type Look, type P3 } from './geo.ts';
import { bark, earth, pit, ray, shaft, stone, water } from './mat.ts';
import { Crags, loadCrags, type Dress, type Slab } from './crags.ts';
import { bares, Beds, coarse, cutter, LITTER, loadKit, rounded, sound, sprays, type Plant } from './kit.ts';
import { field } from '../../elements/field.ts';

const LOOK: Partial<Record<Form, Look>> = {
  // Of the ground, colour says shadow, wet and moss, not a hue: see `soil` in kit.ts.
  ground: { base: 0xd8b0a0, high: 0xe8a0c0, soft: 0.2, rough: 0.5, cell: 0.7, top: 0xe8a0a8, topHigh: 0xf090c0, topRough: 0.09 },
  slope: { base: 0xc070a0, high: 0xd880b0, soft: 0.3, rough: 0.9, cell: 0.8, top: 0xe07898, topHigh: 0xec60b0, topRough: 0.09, ledges: 0.3 },
  rock: { base: 0x56504a, high: 0x7d7468, soft: 0.7, rough: 1.7, cell: 1.05, top: 0x5a554d, topHigh: 0x7c7467, ledges: 0.5 },
  cliff: { base: 0x6b6358, high: 0x958a78, soft: 0.5, rough: 0.9, cell: 1.05, top: 0x5f5a51, topHigh: 0x807869, ledges: 0.5 },
  bank: { base: 0x3f3a33, high: 0x5e564a, soft: 1.2, rough: 1.8, cell: 1.15, top: 0x3a352c, topHigh: 0x544d3a, topRough: 0.5, ledges: 0.3, heave: 0.6 },
  stone: { base: 0x6d665a, high: 0x958a78, soft: 0.9, rough: 0.7, cell: 0.42, top: 0x6f695e, topHigh: 0x8d8576, ledges: 0.28 },
};
/** Pools that must be there: x, z, reach. The rest fall where the noise puts them. */
const POOLS = [[6, -20, 3.6], [-5, -22.5, 3.2], [-3, -35, 3], [5.5, -57, 3]] as const;
const PLAY = WOOD.forms.filter(f => f.form !== 'thicket' && f.form !== 'bank').map(f => f.s);
const PLAY_FAST = PLAY.map(s => ({ s, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw), top: s.c.y + s.h.y }));
const BANKS_FAST = WOOD.forms.filter(f => f.form === 'bank').map(({ s }) => ({ s, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw), top: s.c.y + s.h.y }));
const yieldSlice = () => typeof requestAnimationFrame === 'function' ? new Promise<void>(r => { const t = setTimeout(r, 32); requestAnimationFrame(() => { clearTimeout(t); r(); }); }) : Promise.resolve();
const CELL = 40;
interface Part { /** How far its near side stands from the middle line, x = 0. */ side: number; o: Object3D; x: number; z: number; r: number; reach: number }

/** A fallen trunk is round where its box is flat. */
const LOGS = WOOD.forms.filter(f => f.form === 'log').map(({ s }) => s);
export const round = (x: number, z: number, y: number) => { for (const s of LOGS) { if (Math.abs(s.c.y + s.h.y - y) > 0.1) continue; const dx = x - s.c.x, dz = z - s.c.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw), a = dx * c - dz * n, b = dx * n + dz * c; if (Math.abs(a) > s.h.x + 0.1 || Math.abs(b) > s.h.z + 0.1) continue; const R = Math.min(s.h.x, s.h.z), u = Math.min(1, Math.abs(s.h.x > s.h.z ? b : a) / R); return -R * (1 - Math.sqrt(1 - u * u)); } return 0; };
/** Everything that stands still. Merged by place and by matter, so a view costs few draw calls. */
export class Land {
  root = new Group(); parts: Part[] = []; falling = new Map<string, Mesh>(); gates = new Map<string, Mesh>(); boughs = new Map<string, Mesh>(); crowns: { id: string; dead: Mesh; beam: Mesh; leak: Mesh }[] = []; private into: Mesher | null = null;
  private cells = new Map<string, { m: Mesher; mat: Material; x: number; z: number; small: boolean }>();
  private r: () => number; private live: Solid[] = []; private stood: Record<'snag' | 'twisted' | 'boulder' | 'stump', Solid[]> = { stump: [], snag: [], twisted: [], boulder: [] }; /** Fallen trunks, in lengths laid end to end. */ private lain: Plant[] = [];
  constructor(rand: () => number) {
    this.r = rand; field.soft = (x, z, y) => this.soft(x, z, y); field.round = round; field.litter = LITTER;
    this.solids();
    for (const q of WOOD.ramps) if (q.w < 4) buttress(this.at(bark, (q.a[0] + q.b[0]) / 2, (q.a[2] + q.b[2]) / 2), q); else incline(this.at(earth, (q.a[0] + q.b[0]) / 2, (q.a[2] + q.b[2]) / 2), q, LOOK[q.form]!);
    this.shafts(); this.crowned(); this.mouth();
    this.root.userData.ready = this.finish();
  }
  private async finish() {
    await this.terrain();
    let slice = performance.now();
    for (const c of this.cells.values()) {
      if (c.m.tris) this.add(new Mesh(c.m.build(), c.mat), c.mat !== earth && !c.small, c.small ? 62 : Infinity);
      if (performance.now() - slice > 12) { await yieldSlice(); slice = performance.now(); }
    }
    await this.trees();
  }
  /** `small`: things too slight to be missed far off or to throw a shadow worth its cost. */
  private at(mat: Material, x: number, z: number, small = false) { if (this.into) return this.into; const i = Math.round(x / CELL), j = Math.round(z / CELL), k = `${mat.id}:${i}:${j}:${small}`; let c = this.cells.get(k); if (!c) this.cells.set(k, c = { m: new Mesher(), mat, x: i * CELL, z: j * CELL, small }); return c.m; }
  private add(o: Mesh | InstancedMesh, cast: boolean, reach = Infinity) { o.castShadow = cast; o.receiveShadow = true; const s = o instanceof InstancedMesh ? (o.computeBoundingSphere(), o.boundingSphere!) : o.geometry.boundingSphere!; let side = 0; if (!(o instanceof InstancedMesh)) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox!; side = Math.max(b.min.x, -b.max.x); } this.parts.push({ o, x: s.center.x, z: s.center.z, r: s.radius, reach, side }); this.root.add(o); }
  /** Hide what the fog hides. */
  been = false;
  cull(x: number, z: number, far: number) {
    // On his first way through, between the thorn walls, the wood seems to go on for ever: the rock and ruin of later places, which stand behind those walls, are not drawn. He comes back that way at the end, down from the lip of it, and by then it is there.
    if (z < -150) this.been = true; const walled = !this.been && Math.abs(x) < 32; for (const p of this.parts) p.o.visible = Math.hypot(p.x - x, p.z - z) - p.r < Math.min(far, p.reach) && !(walled && p.side > 28 && p.z > -150);
  }

  private solids() {
    const drop = new Set(WOOD.falls.map(f => f.id));
    for (const { s, form } of WOOD.forms) {
      const { x, z } = s.c, k = LOOK[form];
      if (form === 'ground') this.plot(s); else if (k && this.dressed(s, form)) { hewn(this.at(stone, x, z), s, { ...k, dark: 0.25 }, 34, 0.95); if (!k.heave) this.turf(s); if (form === 'bank') this.crest(s, true); }
      else if (k) { hewn(this.at(stone, x, z), s, k, 34); if (form === 'bank' || form === 'rock') this.crest(s, form === 'bank'); if (s.climb) this.holds(s); if (form === 'cliff' || form === 'rock' || form === 'slope') this.lip(s, k); }
      else if (form === 'trunk') { /* Those he climbs in the first woods stand against the light, seen from far off: sculpted ones. The old way is still gone through, unseen, so that chance falls the same for all that comes after. */ const far = !!s.climb && z > -150; if (far) { this.stood.stump.push(s); this.torn(s); } bole(far ? new Mesher() : this.at(bark, x, z), far ? new Mesher() : this.at(earth, x, z), s, this.r, !!s.climb, s.c.y - s.h.y < 5 || s.c.x < 90); if (s.climb) this.crown(s); }
      else if (form === 'giant') this.live.push(s); else if (form === 'snag' || form === 'twisted' || form === 'boulder') this.stood[form].push(s);
      else if (form === 'stump' && s.h.y < 2.1) this.stood.stump.push(s); else if (form === 'stump') bole(this.at(bark, x, z), this.at(earth, x, z), s, this.r, true);
      else if (form === 'log') { if (drop.has(s.id)) { const m = new Mesher(); fallen(m, s, this.r, true); limb(m, [0, 0, s.h.z * 0.9], [0.5, 0.2, 1], 7, 0.35, this.r, 1); const o = new Mesh(m.build(), bark); o.castShadow = o.receiveShadow = true; o.position.set(s.c.x, s.c.y, s.c.z); o.rotation.y = s.yaw; this.root.add(o); this.falling.set(s.id, o); } else this.lay(s); }
      else if (form === 'root') this.root1(s);
      else if (form === 'bough') this.raft(s);
      else if (form === 'thicket') { if (!WOOD.gates.includes(s.id)) { this.thorns(s); continue; } this.into = new Mesher(); this.thorns(s); const o = new Mesh(this.into.build().translate(-s.c.x, s.h.y - s.c.y, -s.c.z), bark); this.into = null; o.castShadow = !s.id.startsWith('light'); o.position.set(s.c.x, s.c.y - s.h.y, s.c.z); this.root.add(o); this.gates.set(s.id, o); }
      else if (form === 'water') { const o = new Mesh(new PlaneGeometry(s.h.x * 2, s.h.z * 2).rotateX(-Math.PI / 2).translate(x, s.c.y + s.h.y + 0.12, z), water); o.geometry.computeBoundingSphere(); this.add(o, false); }
    }
  }
  /** Boxes of rock that wear scanned panels; crags.ts. */
  private dress: Dress[] = [];
  private dressed(s: Solid, form: Form) {
    if (!['cliff', 'rock', 'bank', 'stone', 'slope'].includes(form) || s.h.y < 0.7) return false; const top = s.c.y + s.h.y, c = Math.cos(s.yaw), n = Math.sin(s.yaw), trod = WOOD.route.some(p => Math.abs(p.y - top) < 0.8 && Math.abs((p.x - s.c.x) * c - (p.z - s.c.z) * n) < s.h.x + 0.5 && Math.abs((p.x - s.c.x) * n + (p.z - s.c.z) * c) < s.h.z + 0.5);
    this.dress.push({ s, held: !!s.climb || trod || form !== 'bank' && form !== 'rock', earth: form === 'bank' }); return true;
  }
  /** One figure of a fallen oak is 10.6 m long, 2.84 wide and 2.6 high; a longer trunk is two or more, broken where they meet. */
  private lay(s: Solid) {
    const cross = s.h.x > s.h.z, W = cross ? s.h.z : s.h.x, L = cross ? s.h.x : s.h.z, k = W * 2 / 2.7, one = 10.4 * k, n = Math.max(1, Math.round(2 * L / (one * 0.88))), at = this.local(s), step = n > 1 ? (2 * L - one) / (n - 1) : 0;
    for (let i = 0; i < n; i++) { const l = n > 1 ? -L + one / 2 + i * step : 0, p = at(cross ? l : 0, 0, cross ? 0 : l), g = k * (n > 1 ? 1 - 0.05 * (i % 2) : Math.max(0.8, 2 * L / one)); this.lain.push({ x: p[0], y: s.c.y + s.h.y - 2.44 * g, z: p[2], s: g, yaw: s.yaw + (cross ? Math.PI / 2 : 0) + (i % 2 ? Math.PI : 0), tilt: 0, roll: (this.r() - 0.5) * 0.05 }); }
  }
  private local(s: Solid) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return (x: number, y: number, z: number): P3 => [s.c.x + x * c + z * n, y, s.c.z - x * n + z * c]; }
  /** Dead boughs out of a climbable trunk, kept clear of the crown where feet go. */
  private crown(s: Solid) { const at = this.local(s), top = s.c.y + s.h.y, m = this.at(bark, s.c.x, s.c.z), h = 2 * s.h.y; for (let i = 0; i < Math.min(5, h / 3); i++) { const g = this.r() * 6.28, y = top - 1.6 - this.r() * Math.min(9, h * 0.6), c = Math.cos(g), n = Math.sin(g), k = 0.9 / Math.max(Math.abs(c) / s.h.x, Math.abs(n) / s.h.z); limb(m, at(c * k, y, n * k), unit([c, 0.15, n]), 3 + this.r() * 3.5, 0.24, this.r, 2, 0x332a22); } }
  /** What was left standing when the trunk broke: long splinters of heartwood on the two sides that no leap crosses, so that from far off it is a ruined tree and not a block. */
  private torn(s: Solid) {
    const at = this.local(s), top = s.c.y + s.h.y, m = this.at(bark, s.c.x, s.c.z), k = s.h.x / 1.8, any = (n: number) => 0.5 + 0.5 * Math.sin(n * 78.233 + s.c.z * 12.9898 + s.c.x * 3.7) * Math.cos(n * 39.42 + s.c.x);
    for (const side of [0, 1]) for (let i = 0, n = 8, high = side ? 1 : 0.55; i < n; i++) {
      const u = (i + 0.5) / n * 2 - 1, g = side * Math.PI + u * 0.72 + (any(i + side * 20) - 0.5) * 0.12, c = Math.cos(g), z = Math.sin(g), R = s.h.x * (1.02 + 0.1 * any(i * 3 + side)), tall = (0.35 + 2.3 * any(i * 7 + side * 31) ** 1.6 * (1 - 0.6 * u * u)) * high * k, lean = 0.1 + 0.25 * any(i * 5 + side * 11), wide = (0.24 + 0.16 * any(i * 11 + side)) * k;
      m.tube([-1.1, -0.1, 0.35, 0.7, 1].map(t => { const y = t < 0 ? t : t * tall, q = R + (t < 0 ? 0 : lean * tall * t * t * 0.5); return at(c * q, top + y, z * q); }), t => wide * (t < 0.5 ? 1 : Math.max(0.03, 1 - (t - 0.5) * 1.9)) * (0.85 + 0.3 * noise(t * 6, i, s.c.z)), 6, 0x4a3c2f);
    }
  }
  /** A vaulting root: one thick writhing arm with lesser ones about it. */
  private root1(s: Solid) {
    const at = this.local(s), m = this.at(bark, s.c.x, s.c.z), top = s.c.y + s.h.y, R = 0.42;
    void R; const r = this.r; for (let k = 0; k < 7; k++) {
      const main = k === 0, rad = main ? Math.min(0.5, s.h.y * 0.75) : 0.12 + r() * 0.2, pts: P3[] = [], ph = r() * 9, z0 = main ? 0 : (r() - 0.5) * 0.5, from = main ? -1 : -1 + r() * 0.7, to = main ? 1 : from + 0.7 + r() * 0.9; let i = 0;
      for (const n = 18; i <= n; i++) { const u = from + (to - from) * i / n, e = Math.max(0, Math.abs(u) - 0.86) * 7, y = main ? top - rad - 0.02 + noise(u * 4, 1, s.c.z) * 0.05 : top - rad - 0.1 - Math.abs(Math.sin(i / n * 7 + ph)) * (s.h.y * 1.5 - 0.35); pts.push(at(u * (s.h.x + 1.1), Math.max(top - 2 * s.h.y, y - e), z0 + Math.sin(u * 6 + ph) * (main ? 0.08 : 0.4))); }
      m.tube(pts, t => rad * (0.85 + 0.3 * noise(t * 7, k, s.c.z)) * (1 - Math.abs(t - 0.45) * 0.5), main ? 18 : 9, 0x4a3c2f);
    }
  }
  /** Wall of thorn. Those that never open are set out with the rest of what the wood repeats; one that can die is its own piece. */
  private walls: { x: number; y: number; z: number; yaw: number; h: number }[] = [];
  private thorns(s: Solid) {
    const at = this.local(s), bot = s.c.y - s.h.y + 1, H = 2 * s.h.y - 1, r = this.r, alongX = s.h.x > s.h.z, len = 2 * Math.max(s.h.x, s.h.z), wide = Math.min(s.h.x, s.h.z), yaw = s.yaw + (alongX ? 0 : Math.PI / 2);
    if (!this.into) { for (let l = -len / 2 + 1; l < len / 2; l += 3) for (const e of [-1, 1]) { const a = e * Math.max(0, wide - 1.2) * 0.7 + (r() - 0.5) * 0.3, p = at(alongX ? l : a, bot, alongX ? a : l); this.walls.push({ x: p[0], y: bot, z: p[2], yaw: yaw + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * 0.3, h: H }); if (wide < 1.4) break; } return; }
    for (let l = -len / 2 + 1; l < len / 2; l += 2.4) for (let y = bot; y < bot + H - 3; y += 3) { const f = r() < 0.5 ? -1 : 1; brake(this.into, r, 22, 5, 8, true, (x, h, z) => at(alongX ? l + x * f : z * wide * 0.7, y + h * 1.05, alongX ? z * wide * 0.7 : l + x * f)); }
  }
  /** Worn stones shouldering through every edge and lying at its foot, so that no ledge ends in a ruled line. Low enough to walk over. */
  private lip(s: Solid, k: Look) {
    const at = this.local(s), m = this.at(stone, s.c.x, s.c.z, true), top = s.c.y + s.h.y, r = this.r, lo = new Color(k.top), hi = new Color(k.topHigh), c = new Color();
    for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const half = nz ? s.h.x : s.h.z; for (let l = -half; l < half; l += 0.6 + r() ** 2 * 4.6) for (const foot of r() < 0.35 ? [false, true] : [false]) {
        const w = foot ? 0.4 + r() ** 2 * 1.1 : 0.25 + r() ** 1.6 * 1.25, y = foot ? top - 2 * s.h.y : top, out = foot ? w * 0.5 : -w * 0.7, p = at(nz ? l : nx * (s.h.x + out), 0, nz ? nz * (s.h.z + out) : l), g = r() * 6.28, H = foot ? w * 0.7 : 0.08 + r() * 0.13; if (foot && 2 * s.h.y > 9.9) continue;
        m.surf(7, 4, (u, v) => { const a = -u * 6.2832 + g, e = w * (v < 0.5 ? 1 : 1 - (v - 0.5) * 1.5) * (0.85 + 0.3 * noise(Math.cos(a) * 1.4 + p[0], v * 2, Math.sin(a) * 1.4 + p[2])) * (v === 1 ? 0.05 : 1); return [p[0] + Math.cos(a) * e, y - 0.3 + (0.3 + H) * Math.min(1, v * 1.34), p[2] + Math.sin(a) * e]; }, (_u, v) => [c.copy(lo).lerp(hi, r() * 0.7).getHex(), 0.55 + 0.45 * v], true);
      }
    }
  }
  /** Roots spilling over the lip of a bank. */
  private crest(s: Solid, roots: boolean) {
    // Broken skyline, so that no wall of rock ends in a ruled line.
    if (s.h.x > 5 && s.c.y + s.h.y > 15) { const q = this.local(s), n = Math.round((s.h.x + s.h.z) / 1.6); for (let i = 0; i < n; i++) { const back = s.c.z < -550 || s.c.z < -436 && s.c.x > 60, x = (this.r() * 2 - 1) * s.h.x, w = 1 + this.r() * 2.6; if (back && Math.abs(x) < 6 || s.c.z > -215 && s.c.z < -213 || s.c.y + s.h.y < 20 && s.c.z > -230) continue; const c = q(x, 0, s.h.z * (0.75 - this.r() * 1.6)), h = 0.7 + this.r() ** 2 * 3.4, y = s.c.y + s.h.y; if (this.play.some(o => o !== s && o.c.y + o.h.y > y - 1 && Math.abs(o.c.x - c[0]) < o.h.x + 2 && Math.abs(o.c.z - c[2]) < o.h.z + 2) || y === 41 || y === 52) continue; crag(this.at(stone, c[0], c[2]), c[0], y, c[2], w * 0.6, h, LOOK.rock!); } }
    // Roots let go of the edge and hang down the face, thin and close to it, in handfuls.
    if (!roots) return; const at = this.local(s), m = this.at(bark, s.c.x, s.c.z, true), top = s.c.y + s.h.y, r = this.r; for (let i = 0; i < s.h.z / 2.4; i++) for (const e of [-1, 1]) {
      const z0 = (r() * 2 - 1) * s.h.z * 0.95; for (let n = 1 + Math.floor(r() * 4); n > 0; n--) { let z = z0 + (r() - 0.5) * 1.6, x = 0, y = top + 0.03; const R = 0.03 + r() ** 3 * 0.09, l = 1.2 + r() * 3.4, k = 9, pts: P3[] = [at(e * (s.h.x - 1), top - 0.04, z + (r() - 0.5)), at(e * (s.h.x - 0.3), y, z)]; for (let j = 0; j < k; j++) { x = 0.12 - 0.4 * Math.min(1, j / 4) + (r() - 0.5) * 0.12; z += (r() - 0.5) * 0.26; y -= l / k; pts.push(at(e * (s.h.x + x), y, z)); } m.tube(pts, t => R * (1.1 - t * 0.9), 5, 0x4a3b2e, 0.8); }
    }
  }

  // --- the land beyond the path ---------------------------------------------------------------
  private rim = WOOD.forms.filter(f => f.form === 'thicket' || f.form === 'bank').flatMap(({ s }) => { const at = this.local(s), n = Math.ceil(Math.max(s.h.x, s.h.z) / 12), out: P3[] = []; for (let i = -n; i <= n; i++) { const u = i / n; out.push(at(s.h.x > s.h.z ? u * s.h.x : 0, 0, s.h.x > s.h.z ? 0 : u * s.h.z)); } const y = s.c.y + s.h.y; return out.map(p => [p[0], y - 9, p[2]] as P3); });
  private play = PLAY;
  /** Signed distance to the nearest walkable footprint, and its height. */
  private near(x: number, z: number) { let d = Infinity, y = 0; for (const p of PLAY_FAST) { const s = p.s, dx = x - s.c.x, dz = z - s.c.z; if (Math.abs(dx) > 90 || Math.abs(dz) > 90) continue; const e = Math.hypot(Math.max(0, Math.abs(dx * p.cos - dz * p.sin) - s.h.x), Math.max(0, Math.abs(dx * p.sin + dz * p.cos) - s.h.z)); if (e < d - 0.01 || e < 0.01 && d < 0.01 && p.top < y) { d = e; y = p.top; } } return { d, y }; }
  /** Height of the ways about here, each counting for more the nearer it is, so that the land between two of them slopes and does not step. */
  private about(x: number, z: number) { let a = 0, w = 0; for (const p of PLAY_FAST) { const s = p.s, dx = x - s.c.x, dz = z - s.c.z; if (Math.abs(dx) > 90 || Math.abs(dz) > 90) continue; const e = Math.hypot(Math.max(0, Math.abs(dx * p.cos - dz * p.sin) - s.h.x), Math.max(0, Math.abs(dx * p.sin + dz * p.cos) - s.h.z)), q = 1 / (e + 0.1) ** 4; a += p.top * q; w += q; } return a / w; }
  private height(x: number, z: number) {
    let a = 0, w = 0; for (const p of this.rim) { const q = 1 / ((p[0] - x) ** 2 + (p[2] - z) ** 2 + 30) ** 1.6; a += p[1] * q; w += q; }
    const wild = a / w + fbm(x * 0.03, 0, z * 0.03) * 7, n = this.near(x, z), k = Math.min(1, Math.max(0, (n.d - 4) / 14)); let y = n.d === Infinity ? wild : Math.min(wild, (n.y - 15) * (1 - k) + (wild + 1) * k);
    // A bank is the cut edge of a hillside, not a wall: behind it the land stands as high as its brink, and goes on up. Nothing of it comes nearer the way than the bank's own back.
    const way = n.d > 2.7 && n.d < 40 ? this.offWay(x, z) : 0; if (way > 7.2) { let e = 1e9, top = 0; for (const b of BANKS_FAST) { const s = b.s, dx = x - s.c.x, dz = z - s.c.z; if (Math.abs(dx) > 60 || Math.abs(dz) > 60) continue; const l = Math.hypot(Math.max(0, Math.abs(dx * b.cos - dz * b.sin) - s.h.x), Math.max(0, Math.abs(dx * b.sin + dz * b.cos) - s.h.z)); if (l < e) { e = l; top = b.top; } } if (e < 34) { const f = Math.max(0, (e - 12) / 22), hill = Math.min(top - 0.5 + e * 0.16 + fbm(x * 0.07, 4, z * 0.07) * 2.2 * Math.min(1, Math.max(0, e - 4) / 14), this.about(x, z) - 0.6 + Math.min(4, (n.d - 2.7) * 0.95) + n.d * 0.2); y = Math.max(y, (hill * (1 - f * f) + y * f * f - y) * Math.min(1, (way - 7.2) / 1.8) + y); } }
    return y;
  }
  /** The height the hillsides are drawn at, between the points where they are cut. */
  private cut = new Map<string, number>();
  private drawn(x: number, z: number) { const q = 1.75, i = Math.floor(x / q), j = Math.floor(z / q), u = x / q - i, v = z / q - j, at = (a: number, b: number) => { const k = `${a}:${b}`; let y = this.cut.get(k); if (y === undefined) this.cut.set(k, y = this.height(a * q, b * q)); return y; }; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; }
  /** Metres from the line the traveller takes. */
  private offWay(x: number, z: number) { let d = Infinity; const R = WOOD.route; for (let i = 1; i < R.length; i++) { const a = R[i - 1], b = R[i], ux = b.x - a.x, uz = b.z - a.z, l = ux * ux + uz * uz, t = l ? Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / l)) : 0; d = Math.min(d, Math.hypot(a.x + ux * t - x, a.z + uz * t - z)); } return d; }
  private async terrain() {
    const T = 42; let slice = performance.now();
    for (let gz = -18; gz < 5; gz++) {
      for (let gx = -6; gx < 6; gx++) { const mx = gx * T + 14 + T / 2, mz = gz * T + T / 2, C = this.near(mx, mz).d < 34 && BANKS_FAST.some(f => Math.abs(f.s.c.x - mx) < 48 && Math.abs(f.s.c.z - mz) < 48) ? 24 : 12, S = T / C;
        const x0 = gx * S * C + 14, z0 = gz * S * C; this.at(earth, x0 + S * C / 2, z0 + S * C / 2).surf(C, C, (u, v) => { const x = x0 + u * S * C, z = z0 + (1 - v) * S * C; return [x, this.height(x, z), z]; }, (_u, _v, p) => [noise(p[0] * 0.1, 0, p[2] * 0.1) > 0 ? 0xc8a0c0 : 0xb0b0a0, 0.9]);
      }
      if (performance.now() - slice > 12) { await yieldSlice(); slice = performance.now(); }
    }
  }
  /** Trunks that stand in the open floor: x, z, half their width. */
  private feet = WOOD.forms.filter(f => f.form === 'giant' || f.form === 'trunk' || f.form === 'stump' || f.form === 'twisted' || f.form === 'snag').map(({ s }) => [s.c.x, s.c.z, Math.max(s.h.x, s.h.z)] as const);
  /** The floor's small rise and fall above its solid's flat top, how wet it is there, and how much light reaches it. Never more than a hand's breadth, or feet would sink. */
  private lie(s: Solid, x: number, z: number, edge: number) {
    let near = 9; for (const f of this.feet) near = Math.min(near, Math.hypot(f[0] - x, f[1] - z) - f[2]); let wet = Math.max(0, -fbm(x * 0.11, 9 + s.c.y, z * 0.11) * 2.2 + 0.12); for (const [a, b, r] of POOLS) wet = Math.max(wet, 1.25 - Math.hypot(a - x, (b - z) * 1.3) / r * (0.95 + 0.35 * noise(x * 0.7, 2, z * 0.7)));
    // No water where he first fights: a pool there is a black hole underfoot from every side but one. The floor is damp and no more, and pools begin where the fight ends.
    const out = Math.max(Math.abs(x) - 11, Math.abs(z - 0.5) - 10.5); if (out < 2) wet = Math.min(wet, 0.3 + 0.7 * Math.max(0, out / 2));
    const mound = Math.exp(-Math.max(0, near) / 0.9), k = Math.max(0, Math.min(1, (wet - 0.35) / 0.35)), y = fbm(x * 0.42, 3, z * 0.42) * 0.13 + fbm(x * 1.3, 5, z * 1.3) * 0.045 + mound * 0.16; wet = Math.max(0, Math.min(1, wet)) * (1 - mound) * Math.min(1, edge / 1.4);
    return { y: Math.max(-0.075, y * (1 - k) - 0.085 * k) - Math.max(0, 0.45 - edge) * 0.32, wet, dim: (1 - 0.6 * Math.exp(-Math.max(0, near) / 0.8)) * (1 - 0.3 * Math.exp(-edge / 0.6)), moss: 0.35 + 0.4 * mound + 0.35 * Math.exp(-edge / 0.9) + 0.2 * noise(x * 0.3, 1, z * 0.3) };
  }
  /** One stretch of open floor: hummocks, sunk pools and, where it breaks off, a bank of earth held up by roots. */
  private plot(s: Solid) {
    const at = this.local(s), top = s.c.y + s.h.y, step = Math.max(0.56, Math.sqrt(4 * s.h.x * s.h.z / 8500)), nu = Math.round(2 * s.h.x / step), nv = Math.round(2 * s.h.z / step), m = this.at(earth, s.c.x, s.c.z), r = this.r;
    const rim = (x: number, z: number): P3 => { const e = Math.min(s.h.x - Math.abs(x), s.h.z - Math.abs(z)), n = noise(x * 0.8, 4, z * 0.8) * 0.16 + noise(x * 0.25, 6, z * 0.25) * 0.14, k = Math.max(0, 1 - e / 1.6); return [x - Math.sign(x) * (Math.abs(x) > s.h.x - 1.6 ? k * (0.12 + n) : 0), 0, z - Math.sign(z) * (Math.abs(z) > s.h.z - 1.6 ? k * (0.12 + n) : 0)]; };
    { const o = m.pos.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const x = (i / nu * 2 - 1) * s.h.x, z = (1 - j / nv * 2) * s.h.z, q = rim(x, z), w = at(q[0], 0, q[2]), l = this.lie(s, w[0], w[2], Math.min(s.h.x - Math.abs(x), s.h.z - Math.abs(z))); m.pos.push(w[0], top + l.y, w[2]); m.col.push(l.dim, l.wet, Math.min(1, l.moss)); m.uv.push(0, 0); }
      const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * w + i; m.idx.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); } }
    const deep = Math.min(2 * s.h.y, 5); for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const half = nz ? s.h.x : s.h.z, n = Math.round(half * 2 / 0.5), out = (l: number, v: number): P3 => { const q = nz ? rim(l * nz, s.h.z * nz) : rim(s.h.x * nx, -l * nx), w = at(q[0], 0, q[2]), y = top - deep * (1 - v), e = v > 0.99 ? 0 : 0.1 - Math.sin(v * 3.14) * 0.5 + (1 - v) * 0.5 + fbm(w[0] * 0.5, y * 0.7, w[2] * 0.5) * 0.9 - (v > 0.8 ? 0.15 : 0); return at(q[0] + nx * e * 0.6, v > 0.99 ? top - 0.144 + this.lie(s, w[0], w[2], 9).y * 0 : y, q[2] + nz * e * 0.6); };
      m.surf(n, 7, (u, v) => out((u * 2 - 1) * half, v), (_u, v) => [0xe8c890, 0.25 + 0.6 * v]);
      if (s.h.x < 60) for (let l = -half + 1; l < half - 1; l += 0.12 + r() ** 3 * 4) { const w = out(l, 1), pts: P3[] = [[w[0] - (nz ? 0 : nx * 0.8), top - 0.05, w[2] - nz * 0.8], [w[0], top - 0.02, w[2]]]; let x = w[0], z = w[2], y = top - 0.05; const c = Math.cos(s.yaw), a = Math.sin(s.yaw), ox = nx * c + nz * a, oz = -nx * a + nz * c, k = 3 + Math.floor(r() * 4), R = 0.025 + r() ** 4 * 0.24; for (let i = 0; i < k; i++) { x += ox * 0.16 * (i < 2 ? 1 : -0.1) + (r() - 0.5) * 0.3; z += oz * 0.16 * (i < 2 ? 1 : -0.1) + (r() - 0.5) * 0.3; y -= 0.25 + r() * 0.3; pts.push([x, y, z]); } this.at(bark, s.c.x, s.c.z, true).tube(pts, t => R * (1.1 - t * 0.85), 5, 0x4a3b2e, 0.9); }
    }
  }
  /** Tops of rock that carry earth. */
  private turfed: Solid[] = [];
  private brink(s: Solid, x: number, z: number) { return Math.min(s.h.x - Math.abs(x - s.c.x), s.h.z - Math.abs(z - s.c.z)); }
  /** Earth on a rock's top. It thins out raggedly short of the brink, where the rock comes over from the face, and dips under it. */
  private sod(s: Solid, x: number, z: number, edge: number) { const l = this.lie(s, x, z, 9), k = Math.max(0, 1 - edge / (0.75 + noise(x * 0.9, 21, z * 0.9) * 0.5)); return { ...l, y: Math.max(-0.05, l.y * 0.6) - k * k * 0.3, wet: l.wet * 0.55, k }; }
  private turf(s: Solid) {
    if (s.h.x < 1 || s.h.z < 1) return; if (!s.yaw) this.turfed.push(s); const at = this.local(s), top = s.c.y + s.h.y, step = Math.max(0.6, Math.sqrt(4 * s.h.x * s.h.z / 4200)), nu = Math.ceil(2 * s.h.x / step), nv = Math.ceil(2 * s.h.z / step), m = this.at(earth, s.c.x, s.c.z), o = m.pos.length / 3, w = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const x = (i / nu * 2 - 1) * (s.h.x - 0.25), z = (1 - j / nv * 2) * (s.h.z - 0.25), q = at(x, 0, z), l = this.sod(s, q[0], q[2], Math.min(s.h.x - Math.abs(x), s.h.z - Math.abs(z)) - 0.25); m.pos.push(q[0], top + l.y, q[2]); m.col.push(l.dim * (1 - 0.35 * l.k), l.wet, Math.min(1, l.moss * 0.8)); m.uv.push(0, 0); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * w + i; m.idx.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
  }
  /** Where one can lay things on an incline. */
  private on(q: typeof WOOD.ramps[number], s: number, d: number): P3 { const L = Math.hypot(q.b[0] - q.a[0], q.b[2] - q.a[2]), fx = (q.b[0] - q.a[0]) / L, fz = (q.b[2] - q.a[2]) / L, x = q.a[0] + fx * d + fz * s, z = q.a[2] + fz * d - fx * s; return [x, inclined(q, s, d, x, z), z]; }
  /** Height of the drawn floor at a place in the open, or null where nobody walks. */
  private stand(x: number, z: number): number | null { let high: number | null = null; for (const s of this.turfed) { const e = this.brink(s, x, z), y = s.c.y + s.h.y; if (e > 0.6 && (high === null || y > high)) high = y + this.sod(s, x, z, e - 0.25).y; } if (high !== null) return high; for (const { s, form } of WOOD.forms) { if (form !== 'ground' || s.yaw) continue; const ex = s.h.x - Math.abs(x - s.c.x), ez = s.h.z - Math.abs(z - s.c.z); if (ex > 0.3 && ez > 0.3) { const l = this.lie(s, x, z, Math.min(ex, ez)); return l.wet > 0.62 ? null : s.c.y + s.h.y + l.y; } } return null; }
  private open = WOOD.forms.filter(f => f.form === 'ground' && !f.s.yaw).map(f => f.s);
  /** For whatever falls or treads there: see `field.soft`. */
  private soft(x: number, z: number, y: number) { for (const s of this.open) { const top = s.c.y + s.h.y; if (Math.abs(top - y) > 0.5) continue; const ex = s.h.x - Math.abs(x - s.c.x), ez = s.h.z - Math.abs(z - s.c.z); if (ex > 0 && ez > 0) { const l = this.lie(s, x, z, Math.min(ex, ez)); return { up: l.y, wet: l.wet }; } } return null; }
  /** What the wood repeats, set out now and drawn once the scans are here. */
  readonly beds = new Beds();
  private async trees() {
    const r = this.r, oak: Plant[][] = [[], []], great: Plant[][] = [[], [], [], []], /** Whole trees as pictures. */ far: Plant[][] = [[], [], [], []], bramble: Plant[][] = [[], [], [], []], pole: Plant[][] = [[], [], [], []], w = (n: number) => (r() - 0.5) * n;
    let slice = performance.now(); const tick = async () => { if (performance.now() - slice > 12) { await yieldSlice(); slice = performance.now(); } };
    for (let z = -640; z < 170; z += 8.5) { for (let x = -120; x < 170; x += 8.5) {
      const px = x + w(7), pz = z + w(7), { d, y: py } = this.near(px, pz); if (d < 5 || d > 62) continue; const y = this.height(px, pz), high = y > 48; if (d < 13 && py > y + 5) continue; // no crown across a high path
      if (high && r() < 0.75 || pz < -538 || pz < -30 && pz > -640 && Math.abs(px) < 16 - pz * 0.02 && y < 20 && pz > -110) continue; const s = 0.62 + r() ** 2 * 0.6; if (d > (pz > -95 && px > -40 ? 20 : 9)) far[Math.floor(r() * 4)].push({ x: px, y: y - 0.25, z: pz, s: 27 * s, yaw: 0 }); if (d > 9 && d < 40) for (let j = 0; j < 2; j++) { const x = px + w(8), z = pz + w(8); if (this.near(x, z).d > 6) pole[Math.floor(r() * 4)].push({ x, y: this.height(x, z) - 0.3, z, s: 15 + r() * 9, yaw: 0 }); } else great[Math.floor(r() * 3)].push({ x: px, y: y - 0.1, z: pz, s, yaw: r() * 6.28, tilt: w(0.09), roll: w(0.09) });
    } await tick(); }
    this.live.forEach((s, i) => { let foot = s.c.y - s.h.y; for (const q of WOOD.forms) if (q.form !== 'giant' && q.form !== 'thicket' && q.form !== 'water') { const t = q.s.c.y + q.s.h.y; if (t > foot && t < foot + 4 && Math.abs(q.s.c.x - s.c.x) < q.s.h.x && Math.abs(q.s.c.z - s.c.z) < q.s.h.z) foot = t; } oak[i % 2].push({ x: s.c.x, y: foot - 0.04, z: s.c.z, s: Math.max(s.h.x, s.h.z) / 1.45, yaw: r() * 6.28 }); });
    // Lean trees stand in the thorns, close enough to shut the sky.
    const thorn: Plant[][] = [[], []]; this.walls.forEach((p, i) => { thorn[i % 2].push({ x: p.x, y: p.y - 0.1, z: p.z, s: 1.1 + r() * 0.45, yaw: p.yaw }); if (i % 3 === 0 && p.h > 7) far[Math.floor(r() * 4)].push({ x: p.x + w(0.6), y: p.y - 0.3, z: p.z + w(0.6), s: 8 + r() ** 2 * 9, yaw: 0 }); if (p.h > 5) bramble[Math.floor(r() * 4)].push({ x: p.x + w(1), y: p.y - 0.1, z: p.z + w(1), s: 2.6 + r() * 1.9, yaw: 0 }); });
    // Where the way goes up among the branches, the crowns are kept out of it: the tree is bare, or if the road is hard by, one whose first bough is far above.
    for (const l of great.slice(0, 3)) for (let i = l.length - 1; i >= 0; i--) { const p = l[i]; let near = 99; for (const q of WOOD.route) if (q.y > p.y + 5 * p.s && q.y < p.y + 38 * p.s) near = Math.min(near, Math.hypot(q.x - p.x, q.z - p.z)); if (near < 15 * p.s + 4) p.bare = true; if (near < 9 * p.s + 3) { l.splice(i, 1); great[3].push(p); } }
    // Ferns crowd the feet of the trees; dead wood and mossed stones lie where nobody runs.
    const fern: Plant[][] = [[], [], [], []], weed: Plant[][] = [[], [], []], rock: Plant[][] = [[], [], [], []], branch: Plant[][] = [[], [], []], fall: Plant[][] = [[], [], []], grass: Plant[][] = [[], [], []], sprout: Plant[][] = [[], [], []], stump: Plant[] = [], /** Stumps nobody stands on: broken, not sawn. */ torn: Plant[] = [], trunk: Plant[] = [], one = <T>(l: T[]) => l[Math.floor(r() * l.length)];
    const route = WOOD.route, clear = (x: number, z: number, d: number) => route.every(q => Math.hypot(q.x - x, q.z - z) > d);
    // Along the brink of every bank, things that hang over it, so that it ends in leaves and not in a line.
    for (const { s, form } of WOOD.forms) { if (form !== 'bank') continue; const at = this.local(s), top = s.c.y + s.h.y, K = LOOK.bank!.heave!; for (const e of [-1, 1]) for (let z = -s.h.z + 0.5; z < s.h.z; z += 0.5 + r() ** 2 * 2.6) { const q = at(e * (s.h.x - 0.5 - r() * 1.3), 0, z), y = top + heave(q[0], top, q[2]) * K - 0.1, k = r(); if (k < 0.62) one(fern).push({ x: q[0], y, z: q[2], s: 0.8 + r() * 1.1, yaw: r() * 6.28, tilt: w(0.5), roll: w(0.5) }); else if (k < 0.8) one(weed).push({ x: q[0], y, z: q[2], s: 0.7 + r() * 0.7, yaw: r() * 6.28 }); else one(branch).push({ x: q[0], y: y + 0.1, z: q[2], s: 1 + r() * 1.4, yaw: r() * 6.28, tilt: w(0.4), roll: w(0.4) }); } }
    for (const { s, form } of WOOD.forms) {
      if (form !== 'ground' && !this.turfed.includes(s) || s.yaw || s.h.x < 2) continue; const area = 4 * s.h.x * s.h.z, spot = (): [number, number] => [s.c.x + (r() * 2 - 1) * (s.h.x - 0.4), s.c.z + (r() * 2 - 1) * (s.h.z - 0.4)];
      const lay = (n: number, l: Plant[][], size: () => number, d: number, sink: number, tilt = 0.15) => { for (let i = 0; i < n; i++) { const [x, z] = spot(), y = this.stand(x, z); if (y === null || !clear(x, z, d)) continue; const to = one(l), k = size(); to.push({ x, y: y - sink - (l === rock ? k * 0.38 : 0), /* a loose stone lies half in the leaves: set on top of them, a square one looks like a box */ z, s: k, yaw: r() * 6.28, tilt: w(tilt), roll: w(tilt) }); } };
      for (const f of this.feet) { if (Math.abs(f[0] - s.c.x) > s.h.x || Math.abs(f[1] - s.c.z) > s.h.z) continue; for (let i = 0; i < 7; i++) { const a = r() * 6.28, e = f[2] + 0.7 + r() ** 1.5 * 2.6, x = f[0] + Math.cos(a) * e, z = f[1] + Math.sin(a) * e, y = this.stand(x, z); if (y !== null && clear(x, z, 1)) one(fern).push({ x, y: y - 0.03, z, s: 0.8 + r() * 0.8, yaw: r() * 6.28, tilt: w(0.2), roll: w(0.2) }); } }
      // Clumps, not a sprinkling: a patch of ferns, then bare floor.
      for (let i = 0; i < area / 85; i++) { const [cx, cz] = spot(), n = 3 + Math.floor(r() * 8); for (let j = 0; j < n; j++) { const x = cx + w(4), z = cz + w(4), y = this.stand(x, z); if (y !== null && clear(x, z, 1.2)) one(fern).push({ x, y: y - 0.03, z, s: 0.55 + r() * 0.9, yaw: r() * 6.28, tilt: w(0.25), roll: w(0.25) }); } }
      // Loose leaves, thick in the hollows and thin where feet go, and what grows up through them.
      for (let i = 0; i < area * (form === 'ground' ? 2.6 : 1.3); i++) { const [x, z] = spot(), y = this.stand(x, z); if (y === null || fbm(x * 0.33, 7, z * 0.33) + r() * 0.6 < 0.02) continue; const l = one(fall), k = 0.55 + r() * 0.56, a = r() * 6.28, q = w(0.08), t = w(0.08); l.push({ x, y: y - 0.016, z, s: k, yaw: a, tilt: q, roll: t });
        // Each has a twin a step away, no draw of the lot, so that nothing else in the wood moves for it.
        const u = x + Math.cos(a * 3) * 0.6, v = z + Math.sin(a * 3) * 0.6, h = this.stand(u, v); if (i % 3 && h !== null) l.push({ x: u, y: h - 0.02, z: v, s: 1.55 - k, yaw: a * 5, tilt: t, roll: q }); }
      for (let i = 0; i < area / 9; i++) { const [cx, cz] = spot(), l = r() < 0.6 ? grass : sprout; for (let j = 0, n = 2 + r() * 5; j < n; j++) { const x = cx + w(1.5), z = cz + w(1.5), y = this.stand(x, z); if (y !== null && clear(x, z, 0.6)) one(l).push({ x, y: y - 0.02, z, s: 0.5 + r() * 0.7, yaw: r() * 6.28, tilt: w(0.3), roll: w(0.3) }); } }
      lay(area / 70, weed, () => 0.45 + r() * 0.4, 2.5, 0.03); lay(area / 14, branch, () => 0.6 + r() * 0.9, 0.5, 0.02, 0.1); lay(area / 26, rock, () => 0.07 + r() ** 2 * 0.17, 0.6, 0.01, 0.6);
      for (const e of [-1, 1]) for (let q = -s.h.x + 2; q < s.h.x - 2; q += 0.5 + r() ** 2 * 5) { const x = s.c.x + q, z = s.c.z + e * (s.h.z - 0.5 - r() * 0.8), y = this.stand(x, z); if (y !== null && clear(x, z, 1.6)) one(fern).push({ x, y: y - 0.03, z, s: 0.6 + r() * 0.9, yaw: r() * 6.28, tilt: e * 0.25 }); }
      if (form !== 'ground') continue; // Against the thorns, where the way is shut anyway, things may be large.
      for (const e of [-1, 1]) for (let z = -s.h.z; z < s.h.z; z += 1.1) { const x = s.c.x + e * (s.h.x - 3.1 - r() * 1.6), q = s.c.z + z, y = this.stand(x, q); if (y === null) continue; const k = r(); if (k < 0.3) one(rock).push({ x: x + e, y: y - 0.12, z: q, s: 0.3 + r() * 0.55, yaw: r() * 6.28, tilt: w(0.5), roll: w(0.5) }); else if (k < 0.36) torn.push({ x: x + e * 0.8, y: y - 0.3, z: q, s: 0.55 + r() * 0.45, yaw: r() * 6.28 }); else if (k < 0.42) trunk.push({ x: x + e * 1.2, y: y - 0.05, z: q, s: 0.8 + r() * 0.6, yaw: 1.57 + w(0.8), tilt: w(0.2) }); else if (k < 0.7) one(weed).push({ x: x + e * 0.8, y, z: q, s: 0.8 + r() * 0.6, yaw: r() * 6.28 }); else one(fern).push({ x, y: y - 0.03, z: q, s: 0.9 + r() * 0.9, yaw: r() * 6.28, tilt: w(0.2), roll: w(0.2) }); }
    }
    // Round the first fight: bracken, waist high, gone to gold and rust. It crowds the feet of the trees and the hollows between them, and stops where the fight begins. Placed by a count of its own, so that chance falls the same for the rest.
    const bracken: Plant[][] = [[], [], []]; { let n = 0; const q = () => { const v = Math.sin(++n * 78.233) * 43758.5453; return v - Math.floor(v); };
      const set = (x: number, z: number, big: number) => { const open = Math.max(Math.abs(x) - 13, z > 0 ? z - 13 : -12 - z), y = this.stand(x, z) ?? this.height(x, z); if (open < 0 || y > 2 || y < -1 || !clear(x, z, 2.4) || Math.abs(x) < 5 && z > -80 || this.feet.some(f => Math.hypot(f[0] - x, f[1] - z) < f[2] + 0.15)) return; const s = big * (0.75 + q() * 0.6) * Math.min(1, 0.5 + open * 0.14); bracken[Math.floor(q() * 3)].push({ x, y: y - 0.06, z, s, tall: 1.5 + q() * 0.7, yaw: q() * 6.28, tilt: (q() - 0.5) * 0.3, roll: (q() - 0.5) * 0.3 }); };
      for (const f of this.feet) if (Math.abs(f[0]) < 36 && f[1] < 32 && f[1] > -84) for (let i = 0; i < 12 + f[2] * 6; i++) { const a = q() * 6.283, e = f[2] + 0.3 + q() ** 1.6 * 2.4; set(f[0] + Math.cos(a) * e, f[1] + Math.sin(a) * e, 2); }
      for (let i = 0; i < 3400; i++) { const x = (q() - 0.5) * 68, z = 30 - q() * 108; if (fbm(x * 0.11, 23, z * 0.11) + q() * 0.3 > 0.1) set(x, z, 2.2); } }
    // The inclines carry what the level floor carries.
    const slabs: Slab[] = []; for (const q of WOOD.ramps) {
      if (q.w < 4) continue; const L = Math.hypot(q.b[0] - q.a[0], q.b[2] - q.a[2]), area = L * q.w, put = (n: number, l: Plant[][], size: () => number, d: number, sink: number, tilt: number) => { for (let i = 0; i < n; i++) { const [x, y, z] = this.on(q, (r() - 0.5) * (q.w - 0.6), r() * L); if (clear(x, z, d)) one(l).push({ x, y: y - sink, z, s: size(), yaw: r() * 6.28, tilt: w(tilt), roll: w(tilt) }); } };
      put(area, fall, () => 0.8 + r() * 0.6, 0, 0.005, 0.3); put(area / 12, branch, () => 0.6 + r() * 0.9, 0.5, 0.02, 0.2); put(area / 12, rock, () => 0.06 + r() ** 2 * 0.14, 0.5, 0.01, 0.6); put(area / 9, grass, () => 0.5 + r() * 0.7, 0.8, 0.02, 0.3); put(area / 22, fern, () => 0.5 + r() * 0.7, 1.4, 0.03, 0.3);
      const S = (q.b[1] - q.a[1]) / L, gx = (q.b[0] - q.a[0]) / L * S, gz = (q.b[2] - q.a[2]) / L * S; for (let i = 0; i < area / 40; i++) { const e = (r() - 0.5) * (q.w - 3), d = 2 + r() * (L - 4), [x, , z] = this.on(q, e, d); if (this.offWay(x, z) < 2.6) continue; slabs.push({ x, z, y: q.a[1] + (q.b[1] - q.a[1]) * Math.max(0, Math.min(1, (d / L - 0.02) / 0.96)), gx, gz, s: 0.45 + r() * 0.6 }); }
      // Along either side lies what the banks have let fall: a great stone here and there, and a tail of chips down the slope from it.
      const down = Math.sign(q.a[1] - q.b[1]) || 1; for (const e of [-1, 1]) for (let d = 1; d < L - 1; d += 1.2 + r() ** 2 * 6) { const big = 0.22 + r() ** 2 * 0.6; for (let i = 0; i < 7; i++) { const [x, y, z] = this.on(q, e * (q.w / 2 - 0.25 - (i ? r() * 1.5 : big * 0.3)), Math.max(0, Math.min(L, d + down * (i ? 0.3 + r() * 2.4 : 0)))); if (!clear(x, z, 1.5)) continue; one(rock).push({ x, y: y - big * (i ? 0.02 : 0.25), z, s: i ? big * (0.1 + r() ** 2 * 0.35) : big, yaw: r() * 6.28, tilt: w(0.7), roll: w(0.7) }); } }
    }
    for (const s of this.turfed) for (let i = 0; i < 4 * s.h.x * s.h.z / 24; i++) { const x = s.c.x + (r() - 0.5) * 2 * (s.h.x - 1.6), z = s.c.z + (r() - 0.5) * 2 * (s.h.z - 1.6), y = s.c.y + s.h.y, up = this.stand(x, z); if (s.h.x > 2 && s.h.z > 2 && up !== null && Math.abs(up - y) < 0.5) slabs.push({ x, z, y, gx: 0, gz: 0, s: 0.4 + r() * 0.6 }); }
    // At the foot of every wall, its own broken stone.
    for (const { s } of this.dress) { if (s.h.x < 2 && s.h.z < 2) continue; const at = this.local(s); for (const [ex, ez] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const W = ez ? s.h.x : s.h.z, o = ez ? s.h.z : s.h.x; for (let l = -W; l < W; l += 0.8 + r() ** 2 * 5) { const big = 0.2 + r() ** 2 * 0.75; for (let i = 0; i < 6; i++) { const e = i ? 0.2 + r() ** 1.5 * 2.2 : big * 0.35, t = l + (i ? w(1.8) : 0), q = at(ez ? t : ex * (o + e), 0, ez ? ez * (o + e) : t), y = this.stand(q[0], q[2]); if (y === null || y > s.c.y + s.h.y - 0.8 || !clear(q[0], q[2], i ? 0.8 : 1.3)) continue; one(rock).push({ x: q[0], y: y - (i ? 0.01 : big * 0.22), z: q[2], s: i ? big * (0.1 + r() ** 2 * 0.35) : big, yaw: r() * 6.28, tilt: w(0.7), roll: w(0.7) }); } } } }
    // A brink that hands must find cannot itself be ragged, so stones lie sunk along it and hang a little over, and no line from above is ruled. A count of its own, so that chance falls the same for the rest.
    { let n = 0; const q = () => { const v = Math.sin(++n * 78.233) * 43758.5453; return v - Math.floor(v); };
      for (const { s, held } of this.dress) { if (!held || s.id === 'end' || Math.max(s.h.x, s.h.z) < 3) continue; const at = this.local(s), top = s.c.y + s.h.y; for (const [ex, ez] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const W = ez ? s.h.x : s.h.z, o = ez ? s.h.z : s.h.x; for (let l = -W + q(); l < W; l += 0.5 + q() ** 2 * 2.6) {
        const big = 0.3 + q() ** 2 * 0.6, e = o - 0.28 - q() * 0.3, t = Math.min(W, l), p = at(ez ? t : ex * e, 0, ez ? ez * e : t), way = this.offWay(p[0], p[2]), k = way < 1.6 ? Math.min(big, 0.28) : big, out = at(ez ? t : ex * (o + 1), 0, ez ? ez * (o + 1) : t), next = this.stand(out[0], out[2]); if (next !== null && next > top - 0.8) continue;
        one(rock).push({ x: p[0], y: top - 0.1 - k * (0.5 + q() * 0.2), z: p[2], s: k, yaw: q() * 6.28, tilt: (q() - 0.5) * 0.7, roll: (q() - 0.5) * 0.7 });
      } } } }
    // Hillsides hard by the way: fern, stone and dead wood, thick enough that no bare slope is seen from it.
    await tick();
    for (let z = -590; z < 20; z += 1.6) { for (let x = -112; x < -24; x += 1.6) { const px = x + w(1.6), pz = z + w(1.6), way = this.offWay(px, pz); if (way < 7.3 || way > 17 || this.near(px, pz).d < 1) continue; const y = this.height(px, pz), k = r(), n = noise(px * 0.2, 5, pz * 0.2); if (y < -12 || k > 0.62 + n * 0.3) continue; if (k < 0.3) one(fern).push({ x: px, y: y - 0.05, z: pz, s: 0.8 + r() * 1.1, yaw: r() * 6.28, tilt: w(0.5), roll: w(0.5) }); else if (k < 0.42) one(rock).push({ x: px, y: y - 0.12, z: pz, s: 0.15 + r() ** 2 * 0.7, yaw: r() * 6.28, tilt: w(0.7), roll: w(0.7) }); else if (k < 0.5) one(branch).push({ x: px, y: y + 0.03, z: pz, s: 0.8 + r(), yaw: r() * 6.28, tilt: w(0.5), roll: w(0.5) }); else one(weed).push({ x: px, y: y - 0.05, z: pz, s: 0.5 + r() * 0.6, yaw: r() * 6.28 }); } await tick(); }
    // Where such a hillside is steep the earth has slid off it, and it is rock.
    for (let z = -590; z < 20; z += 1.5) { for (let x = -112; x < -24; x += 1.5) {
      const px = x + w(1), pz = z + w(1), way = this.offWay(px, pz); if (way < 6.6 || way > 14 || this.near(px, pz).d < 0.2) continue; const gx = this.drawn(px + 0.5, pz) - this.drawn(px - 0.5, pz), gz = this.drawn(px, pz + 0.5) - this.drawn(px, pz - 0.5), S = Math.hypot(gx, gz); if (S < 0.55 || r() > S) continue;
      // The steeper, the more of them it takes, one over another.
      for (let i = 0, n = Math.max(1, Math.round(S * 0.65)); i < n; i++) { const t = ((i + 0.5) / n - 0.5) * 1.5, X = px + gx / S * t, Z = pz + gz / S * t, y = this.drawn(X, Z); if (y > -14) slabs.push({ x: X, y, z: Z, gx, gz, s: 0.75 + r() * 0.45, out: 0.7 }); }
    } await tick(); }
    // Behind the high places in the east the hill is cut sheer, and stands over them: that is rock too, seen from right across the floor.
    for (let z = -470; z < -170; z += 1.6) { for (let x = 24; x < 150; x += 1.6) {
      const px = x + w(1.2), pz = z + w(1.2), n = this.near(px, pz); if (n.d < 0.4 || n.d > 11) continue; const gx = (this.drawn(px + 1.5, pz) - this.drawn(px - 1.5, pz)) / 3, gz = (this.drawn(px, pz + 1.5) - this.drawn(px, pz - 1.5)) / 3, S = Math.hypot(gx, gz), y = this.drawn(px, pz); if (S < 0.9 || y < Math.min(n.y, 20) - 2) continue;
      const g = Math.min(1, 2.4 / S); slabs.push({ x: px, y, z: pz, gx: gx * g, gz: gz * g, s: 1 + r() * 0.5, out: 0.7, afar: true });
    } await tick(); }
    // Under each giant its sculpted foot, a little sunk, for a skin of earth lies between the roots.
    const feet = oak.flat().map(p => ({ ...p, y: p.y - 0.06 * p.s })), stood = (l: Solid[], size: (s: Solid) => number, sink: number): Plant[] => l.map(s => ({ x: s.c.x, y: (this.stand(s.c.x, s.c.z) ?? s.c.y - s.h.y + 0.4) - sink, z: s.c.z, s: size(s), yaw: r() * 6.28 }));
    const twisted = stood(this.stood.twisted, s => s.h.x / 1.4, 0.15), snag = stood(this.stood.snag, s => s.h.x / 1.15, 0.12), stones: Plant[][] = [[], [], []]; stood(this.stood.boulder, s => s.h.x / 0.95, 0.12).forEach((p, i) => stones[i % 3].push(p));
    // Thin trees crowd each broken trunk, so that it is one of many and not a post.
    for (const { s, form } of WOOD.forms) if (form === 'trunk' && s.c.z > -120) for (const e of [-1, 1]) for (let i = 0; i < 2; i++) { const x = s.c.x + e * (s.h.x + 1 + r() * 2.4), z = s.c.z - 1 + w(3), y = s.c.y - s.h.y; pole[Math.floor(r() * 4)].push({ x, y: y - 0.2, z, s: 14 + r() * 7, yaw: 0 }); if (i) bramble[Math.floor(r() * 4)].push({ x, y: y - 0.1, z: z + 1, s: 1.8 + r(), yaw: 0 }); }
    // Behind him as he wakes a lane runs into the dark, shut by thorns until the end: undergrowth hides the raw ends of its banks.
    // Behind the thorns of the first clearing the wood goes on, tall, and shuts out the rock of the ravine beyond.
    for (const e of [-1, 1]) for (let z = 28; z > -86; z -= 1.9) { const x = e * (34 + r() * 11), q = z + w(2); far[Math.floor(r() * 4)].push({ x, y: Math.max(-0.3, this.height(x, q) - 0.4), z: q, s: 17 + r() * 8, yaw: 0 }); }
    for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { const x = e * (6.9 + i * 1.15 + r() * 0.6), z = 26.1 + w(0.9); bramble[i % 4].push({ x, y: -0.1, z, s: i < 5 ? 4 + r() * 1.6 : 2.8 + r() * 1.6, yaw: 0 }); if (i % 2 === 0) far[(i / 2) % 4].push({ x, y: -0.3, z: z - 0.5, s: 11 + r() * 7, yaw: 0 }); pole[i % 4].push({ x: x + w(1), y: -0.3, z: z + 0.6, s: 13 + r() * 8, yaw: 0 }); }
    // South of the clearing, behind the thorns and the banks of that lane, tall wood in four rows: a fight turns every way, and no side of it may end in bare sky. Placed by a count of its own, so that chance falls the same for the rest.
    { let n = 0; const q = () => { const v = Math.sin(++n * 12.9898) * 43758.5453; return v - Math.floor(v); }; for (let row = 0; row < 4; row++) for (let x = -46; x <= 46; x += 2.6) { const X = x + q() * 2, z = 31.5 + row * 6 + q() * 3, s = 15 + row * 2 + q() * 9, k = Math.floor(q() * 4); if (Math.abs(X) < 11.5) continue; (q() < 0.3 ? pole : far)[k].push({ x: X, y: -0.4, z, s, yaw: 0 }); }
      // And far down that lane, over the mouth it ends in, the tallest of all, so that the way itself closes in trees and not in cloud.
      for (let x = -26; x <= 26; x += 3.4) far[Math.floor(q() * 4)].push({ x: x + q() * 2, y: -2, z: 122 + q() * 9, s: 30 + q() * 12, yaw: 0 });
      // The steps he climbs to the leopard stand against the sky behind the hounds: trees on every shelf and along every top, so that a hill in a wood is seen and not a stair of blocks.
      for (const [x0, x1, z0, z1, y, step, tall] of [[-21, -7, -223, -210, 27, 2.1, 9], [7, 21, -224, -211, 25, 2.1, 8], [-11, 11, -219, -212, 17.5, 2.4, 9], [21, 51, -218, -212, 17.4, 2.8, 8], [-18, -7, -207, -197, 13, 2.2, 9], [-18, -14, -193, -182, 6, 1.6, 10], [14, 18, -193, -182, 6, 1.6, 10], [-55, -38, -210, -202, 28, 2.6, 9]] as const)
        for (let x = x0; x <= x1; x += step) for (let row = 0; row < 2; row++) { const X = x + (q() - 0.5) * step, z = z0 + (z1 - z0) * (row + q()) / 2, k = Math.floor(q() * 4), s = tall * (0.6 + q() * 0.8), wild = q(); if (this.offWay(X, z) < (y < 7 ? 5 : 9)) continue; (wild < 0.6 ? far : bramble)[k].push({ x: X, y: y - 0.3, z, s: wild < 0.6 ? s : s * 0.35, yaw: 0 }); }
      // On the lane's own banks, 9 m up, and where they end towards the clearing.
      for (const e of [-1, 1]) for (let i = 0; i < 12; i++) far[Math.floor(q() * 4)].push({ x: e * (7.6 + q() * 2.4), y: 8.6, z: 28.5 + i * 1.7, s: 9 + q() * 7, yaw: 0 }); for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const x = e * (7 + i * 1.1); bramble[i % 4].push({ x, y: -0.1, z: 26.2 + q() * 0.4, s: 5 + q() * 3, yaw: 0 }); far[i % 4].push({ x: x + q(), y: -0.3, z: 25.7, s: 13 + q() * 6, yaw: 0 }); } }
    // Nothing tall stands in the way she hunts him down: he would run through it, and the lens behind him. Taken out last, so that chance has fallen the same for all the rest.
    { const way = WOOD.lane, off = (x: number, z: number, y: number, s: number) => { let d = 99; for (let i = 1; i < way.length; i++) { const a = way[i - 1], b = way[i], X = b.x - a.x, Z = b.z - a.z, u = Math.max(0, Math.min(1, ((x - a.x) * X + (z - a.z) * Z) / (X * X + Z * Z || 1))), h = a.y + (b.y - a.y) * u; if (y < h + 2.5 && y + s > h + 0.5) d = Math.min(d, Math.hypot(a.x + X * u - x, a.z + Z * u - z)); } return d; };
      for (const [set, wide, tall] of [[great, 4.6, 26], [far, 4.2, 1], [pole, 3.2, 1], [bramble, 2.6, 1]] as const) for (const l of set) for (let i = l.length - 1; i >= 0; i--) if (off(l[i].x, l[i].z, l[i].y, l[i].s * tall) < wide) l.splice(i, 1); }
    const brakes = [0, 1].flatMap(i => [[`thorn${i}-near`, 34, 5, 9, true], [`thorn${i}-far`, 24, 4, 8, false]] as const).map(([n, a, b, c, d]) => { const m = new Mesher(); brake(m, r, a, b, c, d); return [n, m.build()] as const; });
    const leaves = [0, 1, 2, 3].map(() => sprays(r, 190)), gaps = [0, 1, 2, 3].map(() => sprays(r, 44)); this.root.add(this.beds.root);
    // Either end of an incline is a broken edge too, where the way leaps a gap.
    for (const q of WOOD.ramps) if (q.w >= 9) for (const e of [0, 1]) { const [x, y, z] = this.on(q, 0, e ? Math.hypot(q.b[0] - q.a[0], q.b[2] - q.a[2]) - 0.7 : 0.7); void y; this.dress.push({ s: { id: 'end', c: { x, y: (e ? q.b : q.a)[1] - 0.04 - q.h / 2 - 2, z }, h: { x: q.w / 2, y: q.h / 2 + 2, z: 0.7 }, yaw: Math.atan2(q.b[0] - q.a[0], q.b[2] - q.a[2]) }, held: true, earth: false }); }
    const crags = new Crags(this.dress, WOOD.forms, (x, z) => this.height(x, z), r); this.root.add(crags.root); this.beds.also.push(crags); crags.lay(slabs, r);
    const [{ shapes: k }, panels] = await Promise.all([loadKit(), loadCrags(), cutter.ready]);
    await yieldSlice(); crags.fill(panels); await yieldSlice();
    /* His way goes up among the boughs of the great trees, and the lens a metre from them. From the middle distance their own near shape, thinned; the kit's far ones break into shards. */ for (const n of [...k.keys()]) if (/^tree\d+c?-near$/.test(n) && !k.get(n)!.userData.round) { const g = sound(k.get(n)!), o = rounded(g); o.userData.round = true; k.set(n.replace('near', 'far'), coarse(g, 0.45)); k.set(n, o); await yieldSlice(); }
    for (const [n, g] of brakes) k.set(n, g); if (k.size < 9) return; /* Cut from the near shape, for the kit's own far ones break into flat shards; it throws the shadow too, and must fit what it falls on. */ for (const n of ['oakfoot', 'oaklog', 'twisted', 'snag', 'oakstump']) { k.set(`${n}-far`, coarse(k.get(`${n}-near`)!, 0.35)); await yieldSlice(); } thorn.forEach((l, i) => this.beds.plant(l, { near: `thorn${i}-near`, far: `thorn${i}-far`, swap: 10, reach: 40 }, k)); great.forEach((l, i) => this.beds.plant(l, { near: `tree${i}-near`, far: `tree${i}-far`, swap: 22, dim: `tree${i}-dim`, fade: 32, reach: 110, shade: 'far' }, k, leaves[i], gaps[i]));
    await yieldSlice();
    bares().forEach(([n, g], i) => { k.set(n, g); this.beds.plant([far, bramble, pole][i >> 2][i % 4], { near: n, reach: i < 4 ? 130 : i < 8 ? 60 : 90, face: true }, k); });
    oak.forEach((l, i) => this.beds.plant(l, { near: `tree${i}c-near`, far: `tree${i}c-far`, swap: 22, reach: 110, shade: 'far' }, k, leaves[i], gaps[i])); this.beds.plant(feet, { near: 'oakfoot-near', far: 'oakfoot-far', swap: 90, steady: true, reach: 110, shade: 'near' }, k);
    this.beds.plant(this.lain, { near: 'oaklog-near', far: 'oaklog-far', swap: 70, steady: true, reach: 90, shade: 'near' }, k); this.beds.plant(twisted, { near: 'twisted-near', far: 'twisted-far', swap: 70, steady: true, reach: 90, shade: 'near' }, k); this.beds.plant([...snag, ...torn], { near: 'snag-near', far: 'snag-far', swap: 60, steady: true, reach: 70, shade: 'near' }, k); stones.forEach((l, i) => this.beds.plant(l, { near: `boulder${i}-near`, far: `boulder${i}-far`, swap: 18, reach: 60, shade: 'far' }, k));
    await yieldSlice();
    bracken.forEach((l, i) => { k.set(`bracken${i}`, k.get(['fern1', 'fern2', 'fern0'][i])!); k.set(`bracken${i}-far`, coarse(k.get(['fern1', 'fern2', 'fern0'][i])!, 0.3)); this.beds.plant(l, { near: `bracken${i}`, far: `bracken${i}-far`, swap: 11, reach: 60, shade: 'far' }, k); });
    fern.forEach((l, i) => { const n = i % 2 ? 'fern0' : 'fern3'; if (!k.has(`${n}-far`)) k.set(`${n}-far`, coarse(k.get(n)!, 0.45)); this.beds.plant(l, { near: `fern${i}`, far: `${n}-far`, swap: 9, reach: 34 }, k); }); weed.forEach((l, i) => { k.set(`weed${i}-far`, coarse(k.get(`weed${i}`)!, 0.4)); this.beds.plant(l, { near: `weed${i}`, far: `weed${i}-far`, swap: 7, reach: 28 }, k); }); /* The third scan is a squared block: small and alone among leaves it looks like a box. */ rock[0].push(...rock[2].filter(p => p.s < 0.3)); rock[2] = rock[2].filter(p => p.s >= 0.3); rock.forEach((l, i) => { k.set(`rock${i}-far`, coarse(k.get(`rock${i}`)!, 0.5)); this.beds.plant(l, { near: `rock${i}`, far: `rock${i}-far`, swap: 16, reach: 42, bySize: true }, k); }); branch.forEach((l, i) => this.beds.plant(l, { near: `branch${i}`, reach: 26 }, k));
    await yieldSlice();
    fall.forEach((l, i) => this.beds.plant(l, { near: `fall${i}-near`, far: `fall${i}-far`, swap: 4.5, reach: 17, low: true }, k)); grass.forEach((l, i) => { k.set(`grass${i}-far`, coarse(k.get(`grass${i}`)!, 0.4)); this.beds.plant(l, { near: `grass${i}`, far: `grass${i}-far`, swap: 5.5, reach: 12, low: true }, k); }); sprout.forEach((l, i) => { k.set(`sprout${i}-far`, coarse(k.get(`sprout${i}`)!, 0.4)); this.beds.plant(l, { near: `sprout${i}`, far: `sprout${i}-far`, swap: 4.5, reach: 9, low: true }, k); });
    // The figure is cut nearly level 2.9 high; whatever is left of it goes down into water or earth.
    for (const s of this.stood.stump) { const k = s.h.x / 0.98, tall = Math.max(1, (2 * s.h.y + 0.2) / (2.91 * k)); stump.push({ x: s.c.x, y: s.c.y + s.h.y - 2.91 * k * tall, z: s.c.z, s: k, tall, yaw: s.c.x * 7.3 + s.c.z }); }
    this.beds.plant(stump, { near: 'oakstump-near', far: 'oakstump-far', swap: 60, steady: true, reach: 110, shade: 'near' }, k); this.beds.plant(trunk, { near: 'trunk', reach: 45, shade: 'self' }, k);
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
    const at = this.local(s), m = this.at(stone, s.c.x, s.c.z, true), top = s.c.y + s.h.y, r = this.r, H = Math.min(2 * s.h.y, 16); for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const half = nz ? s.h.x : s.h.z, n = Math.min(80, half * 2 * H / 4.2); for (let i = 0; i < n; i++) { const u = (r() * 2 - 1) * half * 0.94, y = top - 0.5 - r() * (H - 0.8), l = 0.25 + r() * 0.75, q = (e: number, dy: number): P3 => { const w = (nz ? s.h.z : s.h.x) + 0.02, t = u + e * l; return at(nz ? t : nx * w, y + dy, nz ? nz * w : t); }; /* a tongue of the rock itself, thick where it leaves the face, worn flat on top */ const g = r() * 9; m.surf(5, 4, (a, b) => { const A = a * 2 - 1, B = b * 3.1416, w = Math.sqrt(Math.max(0, 1 - A * A)), out = Math.sin(B) * w * (0.17 + 0.09 * noise(A * 2.7, g, b * 3)), p = q(A, 0); return [p[0] + (nz ? 0 : nx * out), 0, p[2] + (nz ? nz * out : 0)].map((c, i) => { const n = nz ? [0, 0, nz * out] : [nx * out, 0, 0]; void c; const o = at((nz ? u + A * l : nx * ((s.h.x) - 0.06)) + n[0], y + (B < 1.571 ? -0.34 : 0.05) * Math.abs(Math.cos(B)) * w * (0.7 + 0.6 * noise(A * 3.1 + g, b * 2, 1)) + noise(A * 2 + g, 3, y) * 0.1, (nz ? nz * (s.h.z - 0.06) : u + A * l) + n[2]); return o[i]; }) as P3; }, (_a, b) => [0x8f8574, 0.35 + 0.65 * b]); } }
  }
  /** A moving bough: limbs grown into a floor, hung in long creepers. Built round its own centre. */
  private raft(s: Solid) {
    const m = new Mesher(), r = this.r, X = s.h.x, Z = s.h.z, T = s.h.y;
    for (const across of [false, true]) { const half = across ? Z : X, long = across ? X : Z, n = Math.round(half * 2 / 0.62); for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n * 2 - 1) * half * 0.94, R = 0.3 + r() * 0.1, pts: P3[] = []; for (const j of [0, 0.12, 0.5, 1, 2, 3, 4, 5, 5.5, 5.88, 6]) { const l = (j / 3 - 1) * (long + 0.35), y = T - R - (across ? 0.42 : 0.02) - (j > 0.4 && j < 5.6 ? 0 : 0.05); pts.push(across ? [l, y, a + noise(i, j, 1) * 0.14] : [a + noise(i, j, 2) * 0.14, y, l]); } m.tube(pts, t => t === 0 || t === 1 ? 0.03 : R * (0.8 + 0.3 * Math.sin(t * 3.14)), 7, across ? 0x4a3b2c : r() < 0.3 ? 0x7a664e : 0x64523f); } }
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
      const d = Math.hypot(86 - x, -252 - z), [ox, oz] = id === 'light-king' ? /* The tree itself stands between this one and the glade: down past its side, or its boughs cut the light into plates. */ [-0.8, 0.6] : [(86 - x) / d, (-252 - z) / d], off = id === 'light-king' ? 3.5 : 0, leak = ray2([x + ox * off, y + 22, z + oz * off], [x + ox * (7 + off), -8, z + oz * (7 + off)], 0.7, 1.7); this.root.add(leak);
      beam.visible = false; this.root.add(beam); this.crowns.push({ id, dead, beam, leak });
    }
  }
  /** Morning falling through the few gaps it finds. */
  private shafts() {
    const m = new Mesher(), uvs: number[] = []; for (const [x, y, z, s] of [[6, -2, -112, 1.4], [-10, 6, -186, 1.6], [70, -8, -214, 1], [98, -8, -240, 1.2], [10, 18, -432, 1.5], [0, 64, -520, 2], [12, 64, -500, 1.8]]) { for (let i = 0; i < 3; i++) { const g = new PlaneGeometry(2.4 * s, 26 * s).translate(0, 11 * s, 0).rotateY(i * 1.05 + 0.3).rotateX(-0.5).translate(x + i * 0.9, y, z), p = g.attributes.position.array, o = m.pos.length / 3; m.pos.push(...p); m.col.push(...new Array(12).fill(1)); uvs.push(...g.attributes.uv.array); m.idx.push(...[...g.index!.array].map(q => q + o)); } }
    const g = m.build(); g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); const o = new Mesh(g, shaft); o.frustumCulled = false; this.root.add(o);
  }
}
