/** Where his laid arm is split: the way over it is broken there (`rents` in src/levels/dis.ts), so the skin is torn open there too, down to the ice. The carving was made whole; here it is cut, its edges are frayed, and the raw ends are walled with frozen flesh. The fourth number of the colour says how raw a place is: 1 is skin, 0 is flesh. */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu';
import DIS, { armU, rents } from '../../../levels/dis.ts';
import { armAt } from '../../../levels/dis/shape.ts';
import { World } from '../../../sim/world.ts';

interface Rent { a: Vector3; t: Vector3; n: Vector3; long: number }
/** The two brinks as the rules have them: from the middle of the split outward until there is arm underfoot. */
export function splits(): Rent[] {
  const w = new World(DIS.solids.filter(s => s.id.startsWith('a:hide')));
  return rents.map(([f0, f1]) => {
    const at = (f: number) => { const p = armAt(armU(f)).p; return new Vector3(p.x, p.y, p.z); }, held = (p: Vector3) => { const y = w.ground(p.x, p.z, p.y + 1.5)?.y; return y !== undefined && y > p.y - 1.5; }, mid = (f0 + f1) / 2;
    const out = (d: number) => { for (let f = mid; f > f0 - 0.05 && f < f1 + 0.05; f += d * 0.0004) if (held(at(f))) return at(f); return at(d < 0 ? f0 : f1); };
    const a = out(-1), b = out(1), t = new Vector3(b.x - a.x, 0, b.z - a.z), long = t.length(); t.divideScalar(long); return { a, t, n: new Vector3(t.z, 0, -t.x), long };
  });
}
const hash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), m = (p: number, q: number, k: number) => p + (q - p) * k; return m(m(hash(i, j), hash(i + 1, j), a), m(hash(i, j + 1), hash(i + 1, j + 1), a), b) - 0.5; };
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A corner: where, which way it looks, and the four numbers of its colour. */
type Corner = number[];
const between = (p: Corner, q: Corner, k: number) => p.map((x, i) => x + (q[i] - x) * k);

/** The arm with its splits cut out of it. */
export function torn(g: BufferGeometry): BufferGeometry {
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color'), I = g.index!, keep: number[] = [], soup: Corner[] = [], R = splits();
  const corner = (i: number): Corner => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), C.getX(i), C.getY(i), C.getZ(i), 1];
  const REACH = 3.4, WIDE = 19;
  R.forEach((r, k) => {
    const s = (p: Corner) => (p[0] - r.a.x) * r.t.x + (p[2] - r.a.z) * r.t.z, o = (p: Corner) => (p[0] - r.a.x) * r.n.x + (p[2] - r.a.z) * r.n.z;
    const fray = (p: Corner, e: number) => 0.5 * noise(o(p) * 0.55 + k * 9 + e * 5, p[1] * 0.5) + 0.32 * noise(o(p) * 1.9 + e * 3, p[1] * 1.7 + k);
    /** Above nought inside the split. Its near brink is 0, its far one 1. */
    const field = (p: Corner, e: number) => e ? r.long - s(p) + fray(p, 1) : s(p) + fray(p, 0);
    const near = (p: Corner) => s(p) > -REACH && s(p) < r.long + REACH && Math.abs(o(p)) < WIDE;
    const edges: [Corner, Corner][][] = [[], []];
    const cut = (T: Corner[], e: number): Corner[][] => {
      const d = T.map(p => field(p, e)); if (d.every(x => x <= 0)) return [T]; if (d.every(x => x > 0)) return [];
      const ring: Corner[] = [], brink: Corner[] = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (d[i] <= 0) ring.push(T[i]); if (d[i] <= 0 !== d[j] <= 0) { const m = between(T[i], T[j], d[i] / (d[i] - d[j])); ring.push(m); brink.push(m); } }
      if (brink.length === 2) edges[e].push([brink[0], brink[1]]); return ring.length === 4 ? [[ring[0], ring[1], ring[2]], [ring[0], ring[2], ring[3]]] : [ring];
    };
    const raw = (p: Corner) => { const d = Math.max(field(p, 0) < r.long / 2 ? field(p, 0) : -9, field(p, 1) < r.long / 2 ? field(p, 1) : -9), q = p.slice(); q[9] = 1 - 0.75 * smooth(-1.1 - 1.2 * noise(o(p) * 1.3, s(p) * 0.6), 0, d); return q; };
    const take = (T: Corner[], deep: number) => {
      let far = 0, at = 0; for (let i = 0; i < 3; i++) { const q = T[(i + 1) % 3], l = Math.hypot(T[i][0] - q[0], T[i][1] - q[1], T[i][2] - q[2]); if (l > far) { far = l; at = i; } }
      if (far > 0.55 && deep < 16) { const m = between(T[at], T[(at + 1) % 3], 0.5), q = T[(at + 2) % 3]; take([T[at], m, q], deep + 1); take([m, T[(at + 1) % 3], q], deep + 1); return; }
      // What lies on this side of the middle meets the near brink, the rest the far one.
      const e = s(T[0]) + s(T[1]) + s(T[2]) < r.long * 1.5 ? 0 : 1; for (const t of cut(T, e)) soup.push(...t.map(raw));
    };
    for (let t = 0; t < I.count; t += 3) { const T = [I.getX(t), I.getX(t + 1), I.getX(t + 2)], Q = T.map(corner); if (R.findIndex(x => Q.some(p => { const l = (p[0] - x.a.x) * x.t.x + (p[2] - x.a.z) * x.t.z; return l > -REACH && l < x.long + REACH && Math.abs((p[0] - x.a.x) * x.n.x + (p[2] - x.a.z) * x.n.z) < WIDE; })) === k && Q.some(near)) take(Q, 0); }
    // The raw ends: from the torn edge inward in rings, hollowed, and roped with frozen sinew.
    edges.forEach((E, e) => {
      const c = e ? r.a.clone().addScaledVector(r.t, r.long) : r.a.clone(), into = e ? 1 : -1; c.y -= 5; const RINGS = 12;
      const spot = (p: Corner, u: number): Vector3 => { const x = p[0] + (c.x - p[0]) * u, y = p[1] + (c.y - p[1]) * u, z = p[2] + (c.z - p[2]) * u, q = [x, y, z], w = o(q), rope = Math.abs(noise(w * 0.9 + 0.2 * y + e * 7, y * 0.16 + k * 3)) * 2, d = into * (smooth(0, 0.25, u) * (0.55 + 0.9 * rope + 0.7 * noise(w * 0.35, y * 0.3 + e)) + 0.25 * noise(w * 2.3, y * 0.9) * smooth(0, 0.1, u)); return new Vector3(x + r.t.x * d, y, z + r.t.z * d); };
      const full = (p: Corner, u: number): Corner => { const v = spot(p, u), i = Math.min(1, u * 4); return [v.x, v.y, v.z, -into * r.t.x, 0.15, -into * r.t.z, 0.95 - 0.2 * i, 0.95 - 0.2 * i, 0.55 + 0.2 * noise(o(p) * 2, p[1]), 0]; };
      for (const [p, q] of E) for (let i = 0; i < RINGS; i++) {
        const u0 = i / RINGS, u1 = (i + 1) / RINGS, A = full(p, u0), B = full(q, u0), D = full(p, u1), F = full(q, u1), T = i === RINGS - 1 ? [[A, B, D]] : [[A, B, D], [B, F, D]];
        for (const t of T) soup.push(...t.map(x => x.slice()));
      }
    });
  });
  for (let t = 0; t < I.count; t += 3) { const T = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; if (!R.some(x => T.some(i => { const l = (P.getX(i) - x.a.x) * x.t.x + (P.getZ(i) - x.a.z) * x.t.z; return l > -REACH && l < x.long + REACH && Math.abs((P.getX(i) - x.a.x) * x.n.x + (P.getZ(i) - x.a.z) * x.n.z) < WIDE; }))) keep.push(...T); }
  // The flesh gets its normals from its own shape, joined where corners meet.
  const sum = new Map<string, Vector3>(), key = (p: Corner) => `${Math.round(p[0] * 200)},${Math.round(p[1] * 200)},${Math.round(p[2] * 200)}`, a = new Vector3(), b = new Vector3();
  for (let i = 0; i < soup.length; i += 3) { const T = soup.slice(i, i + 3); if (T.some(p => p[9] > 0)) continue; a.set(T[1][0] - T[0][0], T[1][1] - T[0][1], T[1][2] - T[0][2]); b.set(T[2][0] - T[0][0], T[2][1] - T[0][1], T[2][2] - T[0][2]); a.cross(b); if (a.x * T[0][3] + a.z * T[0][5] < 0) { a.negate(); [soup[i + 1], soup[i + 2]] = [soup[i + 2], soup[i + 1]]; } for (const p of T) { const h = key(p), n = sum.get(h); if (n) n.add(a); else sum.set(h, a.clone()); } }
  for (const p of soup) if (p[9] === 0) { a.copy(sum.get(key(p))!); if (a.lengthSq() > 1e-12) { a.normalize(); p[3] = a.x; p[4] = a.y; p[5] = a.z; } }
  const n = P.count + soup.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const c = i < P.count ? corner(i) : soup[i - P.count]; pos.set(c.slice(0, 3), i * 3); nor.set(c.slice(3, 6), i * 3); col.set(c.slice(6, 10), i * 4); }
  const h = new BufferGeometry(); h.setAttribute('position', new BufferAttribute(pos, 3)); h.setAttribute('normal', new BufferAttribute(nor, 3)); h.setAttribute('color', new BufferAttribute(col, 4)); h.setIndex(keep.concat(soup.map((_, i) => P.count + i))); return h;
}
