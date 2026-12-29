import { BufferGeometry, Color, Euler, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { hide, join, loft, many, mirror, skinOf, type P3, type Ring } from './east-forms.ts';

/** The Malebranche (21-23): "his shoulders, which sharp-pointed were and high", "with open wings and light upon his feet".
 *  Modelled facing -Z, feet at the origin, about 2.7 m at the horns. Every group of them is one set of instanced parts. */
export type Head = 'mastiff' | 'boar' | 'goat' | 'dragon' | 'vulture';
export const MALEBRANCHE: { name: string; head: Head; s: number; tint: number }[] = [
  { name: 'alichino', head: 'goat', s: 0.98, tint: 0xc8b8b0 }, { name: 'calcabrina', head: 'vulture', s: 1.02, tint: 0xa8a8b8 },
  { name: 'cagnazzo', head: 'mastiff', s: 1.08, tint: 0x8c94b0 }, { name: 'barbariccia', head: 'goat', s: 1.22, tint: 0xb8a898 },
  { name: 'libicocco', head: 'vulture', s: 0.92, tint: 0xc0a088 }, { name: 'draghignazzo', head: 'dragon', s: 1.16, tint: 0x94a890 },
  { name: 'ciriatto', head: 'boar', s: 1.14, tint: 0xb09888 }, { name: 'graffiacane', head: 'mastiff', s: 0.95, tint: 0xb8b0a8 },
  { name: 'farfarello', head: 'dragon', s: 0.88, tint: 0xa898b0 }, { name: 'rubicante', head: 'boar', s: 1.05, tint: 0xf07858 },
  { name: 'malacoda', head: 'goat', s: 1.38, tint: 0x909098 }, { name: 'scarmiglione', head: 'mastiff', s: 1.0, tint: 0xb0a090 },
];
const SKIN = 0x2c2224, DARK = 0x181215, BONE = 0x9a8a72, WEB = 0x3a1c1a, IRON = 0x55565c, WOOD = 0x2e2119;
const HEAD: P3 = [0, 2.16, -0.5];

const spike = (a: P3, b: P3, r: number, col = BONE, c?: P3) => { const m: P3 = c ?? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; return loft([[...a, r], [...m, r * 0.7], [...b, 0.004]], col, { seg: 5, rough: 0.12, sub: 1 }); };
const both = (f: (s: number) => BufferGeometry[]) => [...f(1), ...f(-1)];

function body(): BufferGeometry {
  const g = [
    loft([[0, 1.02, 0.2, 0.1, 0.1], [0, 1.14, 0.16, 0.21, 0.16], [0, 1.38, 0.1, 0.17, 0.14], [0, 1.66, -0.02, 0.34, 0.25], [0, 1.94, -0.16, 0.46, 0.27], [0, 2.1, -0.3, 0.24, 0.2], [0, 2.18, -0.46, 0.13, 0.15], [0, 2.18, -0.56, 0.1, 0.12]], SKIN, { seg: 12, rough: 0.09, sub: 3 }),
    // Tail, low and restless, with a barb.
    loft([[0, 1.1, 0.28, 0.09], [0, 0.82, 0.62, 0.065], [0.12, 0.5, 1.0, 0.05], [0.3, 0.42, 1.42, 0.035], [0.34, 0.62, 1.78, 0.022], [0.3, 0.8, 1.92, 0.07, 0.015], [0.27, 0.98, 2.06, 0.002]], SKIN, { seg: 7, rough: 0.1 }),
  ];
  for (let i = 0; i < 8; i++) { const u = i / 7, y = 1.24 + u * 0.92, z = 0.3 - u * 0.38 + Math.sin(u * 3) * 0.05; g.push(spike([0, y, z], [0, y + 0.14, z + 0.2 + Math.sin(u * Math.PI) * 0.12], 0.05)); }
  g.push(...both(s => {
    const out = [spike([s * 0.4, 1.98, -0.06], [s * 0.62, 2.62, 0.12], 0.15, SKIN, [s * 0.54, 2.26, 0]), spike([s * 0.5, 1.98, -0.02], [s * 0.86, 2.22, 0.16], 0.08)];
    for (let r = 0; r < 5; r++) { const y = 1.86 - r * 0.115, w = 0.4 - r * 0.045; out.push(loft([[s * w, y + 0.06, 0.1, 0.012], [s * (w + 0.03), y, -0.08, 0.026], [s * w * 0.7, y - 0.05, -0.26 + r * 0.035, 0.026], [s * 0.05, y - 0.05, -0.33 + r * 0.05, 0.01]], SKIN, { seg: 4 })); }
    return out;
  }));
  return join(g);
}
/** Heads share a neck joint at HEAD. All snout, horn and tooth: nothing human to meet the eye. */
function head(kind: Head): BufferGeometry {
  const g: BufferGeometry[] = [], L = { mastiff: 0.42, boar: 0.46, goat: 0.5, dragon: 0.62, vulture: 0.4 }[kind], w = { mastiff: 0.17, boar: 0.18, goat: 0.13, dragon: 0.14, vulture: 0.12 }[kind];
  g.push(loft([[0, 0, 0.12, 0.1], [0, 0.08, -0.02, w, 0.15], [0, 0.08, -0.16, w * 0.92, 0.13], [0, 0.0, -0.16 - L * 0.45, w * 0.55, 0.08], [0, kind === 'vulture' ? -0.06 : -0.02, -0.16 - L * 0.85, w * 0.42, 0.055], [0, kind === 'vulture' ? -0.2 : -0.06, -0.18 - L, kind === 'boar' ? w * 0.5 : 0.02, 0.03]], SKIN, { seg: 9, rough: 0.1, sub: 2 }));
  g.push(loft([[0, -0.04, 0, w * 0.7, 0.06], [0, -0.14, -0.16, w * 0.6, 0.04], [0, -0.22, -0.16 - L * 0.55, w * 0.4, 0.025], [0, -0.22, -0.16 - L * 0.85, 0.02, 0.012]], DARK, { seg: 8, rough: 0.1 }));
  g.push(...both(s => {
    const o: BufferGeometry[] = [loft([[s * w * 0.55, 0.115, -0.2, 0.018], [s * w * 0.72, 0.125, -0.245, 0.024, 0.016], [s * w * 0.5, 0.1, -0.3, 0.006]], 0x220800, { seg: 6, glow: 1 }), spike([s * w * 0.2, 0.17, -0.24], [s * w * 1.15, 0.24, -0.16], 0.045, SKIN)];
    for (let t = 0; t < 5; t++) { const z = -0.2 - L * (0.25 + t * 0.14), x = s * w * (0.5 - t * 0.05); if (kind !== 'vulture') o.push(spike([x, -0.05, z], [x * 1.05, -0.13 - (t === 3 ? 0.06 : 0), z - 0.01], 0.014), spike([x * 0.8, -0.2, z], [x * 0.85, -0.12, z - 0.01], 0.012)); }
    const horn = (rs: Ring[]) => o.push(loft(rs, 0x6a5a48, { seg: 6, rough: 0.14, sub: 4 }));
    if (kind === 'goat') { horn([[s * 0.07, 0.16, -0.04, 0.055], [s * 0.16, 0.48, 0.06, 0.05], [s * 0.3, 0.8, 0.3, 0.035], [s * 0.5, 0.98, 0.62, 0.004]]); o.push(spike([s * 0.13, 0.06, 0.02], [s * 0.42, -0.02, 0.12], 0.05, SKIN)); }
    if (kind === 'mastiff') { horn([[s * 0.12, 0.15, 0, 0.06], [s * 0.34, 0.26, 0.1, 0.055], [s * 0.42, 0.06, -0.02, 0.04], [s * 0.34, -0.06, -0.24, 0.004]]); o.push(spike([s * 0.15, 0.14, 0.05], [s * 0.26, 0.5, 0.2], 0.06, SKIN)); }
    if (kind === 'boar') { o.push(loft([[s * 0.1, -0.16, -0.48, 0.032], [s * 0.2, -0.12, -0.6, 0.032], [s * 0.24, 0.08, -0.66, 0.024], [s * 0.2, 0.26, -0.6, 0.003]], BONE, { seg: 7, sub: 4 })); horn([[s * 0.13, 0.16, 0, 0.05], [s * 0.3, 0.34, 0.02, 0.04], [s * 0.34, 0.62, -0.12, 0.004]]); }
    if (kind === 'dragon') { horn([[s * 0.09, 0.14, 0, 0.045], [s * 0.18, 0.2, 0.34, 0.035], [s * 0.2, 0.36, 0.72, 0.004]]); for (let q = 0; q < 3; q++) o.push(spike([s * 0.12, 0.04 - q * 0.05, 0], [s * (0.4 - q * 0.05), 0.12 - q * 0.12, 0.26], 0.035, SKIN)); }
    if (kind === 'vulture') { horn(s > 0 ? [[0.08, 0.15, 0, 0.05], [0.2, 0.42, 0.02, 0.04], [0.16, 0.74, 0.14, 0.004]] : [[-0.08, 0.15, 0, 0.05], [-0.17, 0.3, 0.02, 0.045], [-0.19, 0.36, 0.03, 0.04]]); }
    return o;
  }));
  if (kind === 'goat') for (let b = -1; b <= 1; b++) g.push(spike([b * 0.03, -0.2, -0.48], [b * 0.06, -0.62 + Math.abs(b) * 0.1, -0.42], 0.035, DARK));
  if (kind === 'dragon' || kind === 'boar') for (let i = 0; i < 5; i++) g.push(spike([0, 0.16 - i * 0.01, -0.1 + i * 0.07], [0, 0.36 - i * 0.02, 0.04 + i * 0.09], 0.035, kind === 'boar' ? DARK : SKIN));
  return join(g);
}
function claws(x: number, y: number, z: number, s: number) { const o: BufferGeometry[] = []; for (let i = 0; i < 4; i++) { const a = -0.5 + i * 0.33; o.push(loft([[x, y, z, 0.03], [x + Math.sin(a) * 0.12 * s, y - 0.06, z - 0.12, 0.022], [x + Math.sin(a) * 0.17 * s, y - 0.2, z - 0.17, 0.003]], BONE, { seg: 4, sub: 1 })); } return o; }
const armRings = (hx: number, hy: number, hz: number): Ring[] => [[0, 0.04, 0, 0.12], [0.1, -0.2, 0.08, 0.085], [0.17, -0.46, 0.12, 0.055], [0.17, -0.54, 0.06, 0.065], [(0.17 + hx) / 2, (hy - 0.52) / 2, (hz + 0.06) / 2, 0.055], [hx, hy, hz, 0.04]];
const armR = () => join([loft(armRings(0.12, -0.66, -0.42), SKIN, { seg: 7, rough: 0.12 }), ...claws(0.12, -0.63, -0.42, 0.7)]);
const armL = () => mirror(join([loft(armRings(0.2, -0.86, -0.3), SKIN, { seg: 7, rough: 0.12 }), ...claws(0.2, -0.84, -0.3, 1.6)]));
/** Digitigrade leg from a hip joint, 1.12 m to the ground. */
const leg = () => join([loft([[0, 0.05, 0, 0.13], [0, -0.22, -0.13, 0.13, 0.12], [0, -0.46, -0.22, 0.075], [0, -0.68, 0.02, 0.055], [0, -0.82, 0.14, 0.05], [0, -0.98, 0.04, 0.035], [0, -1.08, -0.06, 0.06, 0.04]], SKIN, { seg: 7, rough: 0.12, sub: 2 }), ...[-0.5, 0, 0.5].map(a => spike([0, -1.07, -0.04], [Math.sin(a) * 0.22, -1.12, -0.28], 0.04)), spike([0, -0.82, 0.14], [0, -0.76, 0.34], 0.03)]);
/** Gaff: held at (0.12, -0.66, -0.42) in the arm's frame, pole upright. */
function gaff(): BufferGeometry {
  const x = 0.12, z = -0.45, t = 1.75;
  return join([loft([[x, -1.7, z, 0.022], [x + 0.02, 0, z, 0.026], [x, t, z, 0.02]], WOOD, { seg: 6, rough: 0.15 }), loft([[x, t - 0.22, z, 0.034], [x, t + 0.1, z, 0.03], [x, t + 0.34, z - 0.06, 0.026], [x, t + 0.44, z - 0.26, 0.024], [x, t + 0.28, z - 0.44, 0.02], [x, t + 0.08, z - 0.4, 0.002]], IRON, { seg: 6, sub: 4 }), spike([x, t + 0.3, z - 0.02], [x, t + 0.78, z + 0.05], 0.03, IRON), spike([x, t + 0.02, z], [x, t - 0.1, z + 0.26], 0.026, IRON, [x, t + 0.06, z + 0.17])]);
}
function whip(): BufferGeometry { const x = 0.12, z = -0.42; return join([loft([[x, -0.8, z + 0.12, 0.03], [x, -0.5, z - 0.2, 0.024]], WOOD, { seg: 6 }), ...[-1, 0, 1].map(s => loft([[x, -0.5, z - 0.2, 0.018], [x + s * 0.12, 0.1, z - 0.8, 0.015], [x + s * 0.3, 0.2, z - 1.6, 0.012], [x + s * 0.42, -0.4, z - 2.3, 0.01], [x + s * 0.6, -0.8, z - 3.1, 0.012], [x + s * 0.6, -0.7, z - 3.5, 0.003]], 0x4a3626, { seg: 5, sub: 4 }))]); }
const ELBOW = 1.62;
/** Bat wing in the XY plane, skin hanging to -Y. Inner half to the elbow, outer half with three long fingers. */
function wingIn(): BufferGeometry {
  const arm: Ring[] = [[0, 0, 0, 0.075], [0.7, 0.3, 0.04, 0.055], [ELBOW, 0.42, 0, 0.05]], ps: [P3, P3][] = [];
  for (let i = 0; i <= 8; i++) { const u = i / 8; ps.push([[u * ELBOW, 0.36 * Math.sin(u * 1.75) + 0.06 * u, 0], [0.06 + u * (ELBOW - 0.06), -0.95 - 0.55 * u + 0.28 * Math.sin(u * Math.PI) * (1 + 0.2 * Math.sin(i * 5)), 0.1]]); }
  return join([loft(arm, SKIN, { seg: 7, rough: 0.12 }), skinOf(ps, WEB, 0.12), loft([[ELBOW, 0.42, 0, 0.035], [ELBOW + 0.02, -0.5, 0.05, 0.022], [ELBOW, -1.5, 0.1, 0.008]], SKIN, { seg: 4 }), spike([ELBOW, 0.42, 0], [ELBOW + 0.02, 0.8, -0.14], 0.05)]);
}
function wingOut(): BufferGeometry {
  const tips: P3[] = [[0, -1.92, 0.1], [0.85, -1.85, 0.08], [1.72, -1.2, 0.05], [2.35, -0.12, 0]], g: BufferGeometry[] = [];
  tips.forEach((t, i) => { if (i) g.push(loft([[0, 0, 0, 0.042], [t[0] * 0.5, t[1] * 0.42 + 0.22, 0.03, 0.026], [...t, 0.005]], SKIN, { seg: 4 })); });
  const mid = (t: P3, u: number): P3 => [t[0] * u, t[1] * u + 0.24 * Math.sin(u * Math.PI) * (t[0] ? 1 : 0), t[2]];
  for (let i = 0; i < 3; i++) {
    const ps: [P3, P3][] = []; for (let k = 0; k <= 7; k++) { const u = k / 7, a = tips[i], b = tips[i + 1], cut = 1 - 0.2 * Math.sin(u * Math.PI) - (k % 2 ? 0.05 : 0), a1 = mid(a, cut), b1 = mid(b, cut); ps.push([[0, 0, 0], [a1[0] + (b1[0] - a1[0]) * u, a1[1] + (b1[1] - a1[1]) * u, 0.08]]); }
    g.push(skinOf(ps, WEB, 0.07));
  }
  return join(g);
}
let parts: Record<string, BufferGeometry> | null = null;
function shapes() {
  if (parts) return parts; const wi = wingIn(), wo = wingOut();
  return parts = { body: body(), armR: armR(), armL: armL(), leg: leg(), wiR: wi, wiL: mirror(wi), woR: wo, woL: mirror(wo), gaff: gaff(), whip: whip(), mastiff: head('mastiff'), boar: head('boar'), goat: head('goat'), dragon: head('dragon'), vulture: head('vulture') };
}
export interface DemonPose { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; beat: number; spread: number; armR: number; armL: number; legR: number; legL: number; nod: number }
export const STAND: DemonPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, beat: 0, spread: 0, armR: 0, armL: 0, legR: 0, legL: 0, nod: 0 };
const M = new Matrix4(), B = new Matrix4(), J = new Matrix4(), Q = new Quaternion(), E = new Euler(), V = new Vector3(), S = new Vector3(), ONE = new Vector3(1, 1, 1);
const joint = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => J.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), ONE);

/** A company of demons. `who` indexes MALEBRANCHE. Call `set` for each and `commit` once per frame. */
export class Demons {
  root = new Group(); n: number; who: number[]; private tool: string; private m: Record<string, InstancedMesh> = {}; private slot: number[] = [];
  constructor(who: number[], tool: 'gaff' | 'whip' = 'gaff', shadow = true) {
    this.who = who; this.n = who.length; this.tool = tool; const g = shapes(), flesh = hide('demon', 0.7, 0xff8a50, 0.3, 0xff4a10), count: Record<string, number> = {};
    for (const w of who) { const h = MALEBRANCHE[w].head; this.slot.push(count[h] = (count[h] ?? -1) + 1); }
    const add = (k: string, n: number) => { const i = this.m[k] = many(g[k], flesh, n, shadow && !(k in count) && !k.startsWith('arm')); this.root.add(i); };
    for (const k of ['body', 'armR', 'armL', 'wiR', 'wiL', 'woR', 'woL', tool]) add(k, this.n);
    add('leg', this.n * 2); for (const h in count) add(h, count[h] + 1);
    who.forEach((w, i) => { const c = new Color(MALEBRANCHE[w].tint); for (const k in this.m) { if (k === tool) continue; if (k === 'leg') { this.m.leg.setColorAt(i * 2, c); this.m.leg.setColorAt(i * 2 + 1, c); } else if (k in count) { if (k === MALEBRANCHE[w].head) this.m[k].setColorAt(this.slot[i], c); } else this.m[k].setColorAt(i, c); } });
  }
  /** spread 0 folds the wings into two high points, 1 opens them; beat is the stroke angle. */
  set(i: number, p: DemonPose) {
    const d = MALEBRANCHE[this.who[i]], m = this.m, put = (k: string, at: number) => m[k].setMatrixAt(at, M.multiplyMatrices(B, J));
    B.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.pitch, p.yaw, p.roll, 'YXZ')), S.set(d.s, d.s, d.s));
    J.identity(); put('body', i);
    joint(...HEAD, p.nod); put(d.head, this.slot[i]);
    joint(0.4, 1.96, -0.12, p.armR); put('armR', i); put(this.tool, i);
    joint(-0.4, 1.96, -0.12, p.armL); put('armL', i);
    joint(0.16, 1.12, 0.14, p.legR); put('leg', i * 2); joint(-0.16, 1.12, 0.14, p.legL); put('leg', i * 2 + 1);
    const k = 1 - p.spread, up = k * 0.95 + p.spread * 0.12, back = -p.beat - k * 0.85, fold = -k * 2.35, tip = -p.beat * 0.7;
    for (const s of [1, -1]) {
      const a = joint(s * 0.2, 1.92, 0.12, 0, s * back, s * up).clone(); M.multiplyMatrices(B, a); m[s > 0 ? 'wiR' : 'wiL'].setMatrixAt(i, M);
      const e = joint(s * ELBOW, 0.42, 0, 0, s * tip, s * fold); M.multiplyMatrices(B, a.multiply(e)); m[s > 0 ? 'woR' : 'woL'].setMatrixAt(i, M);
    }
  }
  commit() { for (const k in this.m) this.m[k].instanceMatrix.needsUpdate = true; }
  /** For companies that never travel, so whole groups can be culled. */
  settle() { for (const k in this.m) { this.m[k].computeBoundingSphere(); this.m[k].boundingSphere!.radius += 3; this.m[k].frustumCulled = true; } }
}
/** One demon as an ordinary object, breathing where it stands. `who` is an index or name in MALEBRANCHE. */
export function makeDemon(who: number | string = 10, pose: Partial<DemonPose> = {}): Group {
  const i = typeof who === 'number' ? who : Math.max(0, MALEBRANCHE.findIndex(d => d.name === who)), d = new Demons([i]), q = { ...STAND, ...pose };
  d.set(0, q); d.commit(); d.settle();
  d.root.userData.tick = (t: number) => { const b = Math.sin(t * 1.3 + i * 2.1); d.set(0, { ...q, nod: q.nod + b * 0.07, armL: q.armL + b * 0.05, beat: q.beat + b * 0.05 }); d.commit(); };
  return d.root;
}
