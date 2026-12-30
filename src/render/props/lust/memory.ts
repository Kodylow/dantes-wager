import { DataTexture, DoubleSide, Group, LinearFilter, Mesh, MeshBasicNodeMaterial, PlaneGeometry, RGBAFormat } from 'three/webgpu';
import { color, float, fract, max, mix, normalLocal, positionLocal, sin, smoothstep, step, texture, uniform, uv, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mx_fractal_noise_float } from '../../noise.ts';
import type { Tick } from '../types.ts';
import { READING } from '../../../story/lust/summit.ts';

type P = [number, number];
/** Two profiles, both looking to the right, a head one unit high with the joint of the neck at 0, 0; and the shoulders each sits on. Nobody is seen: only what they throw on the wall. */
const HER: P[] = [[-0.13, -0.45], [-0.15, -0.12], [-0.2, 0.06], [-0.36, 0.02], [-0.5, 0.1], [-0.56, 0.26], [-0.5, 0.42], [-0.47, 0.55], [-0.46, 0.74], [-0.34, 0.93], [-0.12, 1.02], [0.1, 1], [0.23, 0.93], [0.27, 0.88], [0.3, 0.76], [0.312, 0.655], [0.292, 0.595], [0.325, 0.535], [0.372, 0.462], [0.402, 0.424], [0.375, 0.388], [0.335, 0.37], [0.342, 0.342], [0.374, 0.312], [0.342, 0.285], [0.362, 0.255], [0.33, 0.218], [0.322, 0.19], [0.334, 0.14], [0.3, 0.07], [0.2, 0.03], [0.08, 0], [0.03, -0.12], [0.06, -0.45]];
const HIM: P[] = [[-0.16, -0.45], [-0.2, -0.1], [-0.27, 0.12], [-0.42, 0.3], [-0.5, 0.52], [-0.48, 0.75], [-0.36, 0.93], [-0.12, 1.03], [0.12, 1.01], [0.27, 0.92], [0.31, 0.83], [0.335, 0.72], [0.352, 0.645], [0.325, 0.585], [0.36, 0.53], [0.42, 0.455], [0.452, 0.405], [0.42, 0.372], [0.366, 0.358], [0.37, 0.33], [0.398, 0.302], [0.366, 0.276], [0.384, 0.248], [0.352, 0.212], [0.346, 0.185], [0.366, 0.13], [0.33, 0.055], [0.22, 0.01], [0.09, -0.005], [0.05, -0.12], [0.09, -0.45]];
const HER_BUST: P[] = [[-0.1, -0.02], [-0.14, -0.2], [-0.3, -0.38], [-0.6, -0.52], [-0.78, -0.85], [-0.9, -1.6], [0.5, -1.6], [0.5, -1.05], [0.46, -0.72], [0.22, -0.42], [0.08, -0.28], [0.05, -0.02]];
const HIS_BUST: P[] = [[-0.13, -0.02], [-0.2, -0.2], [-0.42, -0.36], [-0.78, -0.5], [-1, -0.85], [-1.1, -1.6], [0.62, -1.6], [0.6, -1], [0.5, -0.62], [0.28, -0.38], [0.12, -0.25], [0.08, -0.02]];
/** A smooth line through the points. */
const curve = (p: P[]) => p.flatMap((b, i) => { const n = p.length, a = p[(i + n - 1) % n], c = p[(i + 1) % n], d = p[(i + 2) % n]; return [0, 0.25, 0.5, 0.75].map(t => [0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)) as P); });
const X0 = -1.25, Y0 = -1.75, WIDE = 2.1, TALL = 3, FAR = 0.25;
/** How far each point is from the edge of each of the four shapes, so that a shadow can be as sharp or as soft as it likes. */
function shapes() {
  const W = 144, H = 206, d = new Uint8Array(W * H * 4), all = [HER, HIM, HER_BUST, HIS_BUST].map(curve);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = X0 + (i + 0.5) / W * WIDE, y = Y0 + (j + 0.5) / H * TALL; all.forEach((p, k) => {
    let near = 9, inside = false; for (let a = 0, b = p.length - 1; a < p.length; b = a++) { const [ax, ay] = p[a], [bx, by] = p[b], ex = bx - ax, ey = by - ay, u = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); near = Math.min(near, Math.hypot(x - ax - ex * u, y - ay - ey * u)); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside; }
    d[(j * W + i) * 4 + k] = Math.max(0, Math.min(255, 127.5 + (inside ? 1 : -1) * near / FAR * 127.5)); }); }
  const t = new DataTexture(d, W, H, RGBAFormat); t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; return t;
}
const ease = (u: number) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const sun = uniform(1), apart = uniform(0.95), hers = uniform(-0.45), his = uniform(-0.45), UNIT = 0.42, NECK = 1.3;

/** One afternoon, with the shutters open: a wall with the sun on it, a book in a red lap, and two shadows. It is the only warm light in this circle, and it is painted: no lamp is spent on it. */
export function memory(): Group {
  const g = new Group(), map = shapes(), p = positionLocal;
  /** One shape, `turn`ed about its neck: 1 in shadow, 0 in the sun. */
  const thrown = (side: 1 | -1, turn: typeof hers | null, k: 'x' | 'y' | 'z' | 'w', soft: number) => {
    const q = vec2(p.x.div(UNIT).add(apart.mul(side)).mul(side), p.y.sub(NECK).div(UNIT)), r = turn ? vec2(q.x.mul(turn.cos()).add(q.y.mul(turn.sin())), q.y.mul(turn.cos()).sub(q.x.mul(turn.sin()))) : q;
    const at = vec2(r.x.sub(X0).div(WIDE), r.y.sub(Y0).div(TALL)), in1 = step(0.005, at.x).mul(step(at.x, 0.995)).mul(step(0.005, at.y)).mul(step(at.y, 0.995));
    return smoothstep(-soft, soft, texture(map, at)[k].mul(2).sub(1).mul(FAR)).mul(in1);
  };
  const shade = max(max(thrown(1, hers, 'x', 0.022), thrown(-1, his, 'y', 0.022)), max(thrown(1, null, 'z', 0.03), thrown(-1, null, 'w', 0.03)));
  // The window: a leaning square of sun, crossed by its bars, and the leaves of something outside moving over it.
  const x = p.x.add(p.y.sub(1.2).mul(0.22)), y = p.y.sub(x.mul(0.1)), edge = (v: typeof x, a: number, b: number, s: number) => smoothstep(a - s, a + s, v).mul(float(1).sub(smoothstep(b - s, b + s, v)));
  const clock = uniform(0), leaf = smoothstep(0.1, 0.45, mx_fractal_noise_float(vec3(x.mul(2.6).add(clock.mul(0.05)), y.mul(2.6).add(sin(clock.mul(0.8)).mul(0.05)), clock.mul(0.09)), 2, 2.1, 0.5, 1)).mul(smoothstep(0.35, 1.3, x.abs().add(y.sub(1).mul(0.5))));
  const bars = float(1).sub(edge(x.abs(), 0, 0.022, 0.012)).mul(float(1).sub(edge(y.sub(1.78).abs(), 0, 0.02, 0.012))), patch = edge(x, -1.12, 1.12, 0.03).mul(edge(y, 0.2, 2.2, 0.03)).mul(bars).mul(float(1).sub(leaf.mul(0.55)));
  const grain = mx_fractal_noise_float(p.mul(vec3(5, 5, 1)), 4, 2.2, 0.55, 1), rough = mx_fractal_noise_float(p.mul(vec3(38, 38, 1)), 2, 2, 0.5, 1), plaster = mix(color(0x8a6a4a), color(0xb08c62), grain.mul(0.5).add(0.5)).mul(rough.mul(0.12).add(1));
  const wall = new MeshBasicNodeMaterial({ fog: false }); wall.colorNode = plaster.mul(vec3(2.5, 1.75, 0.95).mul(patch.mul(float(1).sub(shade.mul(0.93))).mul(sun)).add(vec3(0.16, 0.125, 0.12)));
  g.add(new Mesh(new PlaneGeometry(9, 6).translate(0, 1.2, 0), wall));

  // Her lap: two knees under one gown, lit from the same window, high on the left.
  const lit = vec3(-0.42, 0.7, 0.56), lap = new PlaneGeometry(2.6, 1.5, 110, 60).rotateX(-Math.PI / 2), v = lap.getAttribute('position');
  for (let i = 0; i < v.count; i++) { const a = v.getX(i), b = v.getZ(i), knee = Math.exp(-(((a + 0.27) / 0.2) ** 2)) + Math.exp(-(((a - 0.23) / 0.2) ** 2)), pull = Math.sin(a * 23 + Math.sin(b * 5) * 1.3) * 0.009 + Math.sin(a * 11 - b * 8 + Math.sin(a * 4) * 2) * 0.016 + Math.sin(a * 41 + b * 13) * 0.003; v.setY(i, knee * 0.13 * (1 - 0.35 * Math.max(0, b)) + pull - Math.max(0, Math.abs(a) - 0.45) ** 1.5 * 0.9 - Math.max(0, b - 0.3) ** 2 * 1.4); } lap.computeVertexNormals();
  const gown = new MeshBasicNodeMaterial({ fog: false }), n = normalLocal.normalize(), day = n.dot(lit.normalize()).max(0); gown.colorNode = vec3(0.15, 0.011, 0.009).mul(vec3(2.3, 1.6, 0.9).mul(day.pow(2.6).mul(sun)).add(vec3(0.16, 0.13, 0.14)));
  const knees = new Mesh(lap, gown); knees.position.set(0, 0.76, 1.02); g.add(knees);

  const sheet = (s: number, bow: number) => { const q = new PlaneGeometry(0.19, 0.27, 12, 1).rotateX(-Math.PI / 2), a = q.getAttribute('position'); for (let i = 0; i < a.count; i++) { const u = (a.getX(i) + 0.095) / 0.19; a.setY(i, Math.sin(Math.min(1, u * 1.35) * Math.PI) * 0.028 * bow + 0.012 * (1 - u)); a.setX(i, s * (u * 0.19 + 0.002)); } q.computeVertexNormals(); return q; };
  const t = uv(), hold = step(0.12, t.x).mul(step(t.x, 0.88)).mul(step(0.1, t.y)).mul(step(t.y, 0.9)), row = fract(t.y.mul(22)), word = step(0.16, fract(sin(t.y.mul(22).floor().mul(91.7).add(t.x.mul(17).floor().mul(37.3))).mul(4375.5))), first = step(t.x, 0.3).mul(step(0.12, t.x)).mul(step(0.74, t.y)).mul(step(t.y, 0.9));
  const page = new MeshBasicNodeMaterial({ fog: false, side: DoubleSide }), white = normalLocal.y.abs().mul(0.55).add(normalLocal.x.mul(-0.4)).add(0.3).max(0.1);
  page.colorNode = mix(mix(color(0xd8c39a), color(0x2c1c14), step(0.35, row).mul(step(row, 0.7)).mul(hold).mul(word).mul(0.85)), color(0x9c2016), first).mul(vec3(1.75, 1.35, 0.85).mul(white.mul(sun)).add(vec3(0.2, 0.17, 0.16)));
  const hide = new MeshBasicNodeMaterial({ fog: false, side: DoubleSide }); hide.colorNode = color(0x3a2010).mul(sun.mul(1.1).add(0.2));
  const book = new Group(), back = new Mesh(new PlaneGeometry(0.41, 0.29).rotateX(-Math.PI / 2), hide), turning = new Mesh(sheet(1, 1), page), hinge = new Group(); back.position.y = -0.004; hinge.add(turning); book.add(new Mesh(mergeGeometries([sheet(1, 1), sheet(-1, 1)]), page), back, hinge); g.add(book);

  g.visible = false; let was = 0;
  const tick: Tick = (time, _dt, _sim, scene) => {
    const k = scene?.id === 'lust-book' ? scene.shot - READING : -1; g.visible = k >= 0 && k < 3; if (!g.visible) { was = time; return; }
    const u = scene!.u, s = time - was; clock.value = time; const up = k === 0 ? 0 : k === 1 ? u : 1, near = k === 2 ? ease((u - 0.06) / 0.36) : 0, shake = k === 2 ? (1 - ease((u - 0.36) / 0.1)) * ease(u / 0.1) * 0.012 : 0;
    // They bend over one page; he looks up first, and then she does; and then the page is not being read.
    hers.value = -0.45 + 0.4 * ease((up - 0.5) / 0.26) + 0.1 * near + Math.sin(s * 0.9) * 0.012; his.value = -0.5 + 0.44 * ease((up - 0.2) / 0.26) - 0.1 * near + Math.sin(s * 0.8 + 2) * 0.012 + Math.sin(s * 31) * shake;
    apart.value = 0.93 - 0.07 * (k ? 1 : ease(u)) - 0.1 * (k > 1 ? 1 : k === 1 ? ease(u) : 0) - 0.395 * near;
    // The one leaf turned, and then the book let go of.
    hinge.rotation.z = k === 0 ? Math.PI * ease((u - 0.5) / 0.22) : Math.PI; hinge.position.y = 0.004;
    const go = k === 2 ? Math.max(0, (u - 0.56) / 0.2) : 0, slide = Math.min(1, go * 1.6) ** 2, fall = Math.max(0, go - 0.5); book.position.set(-0.02 + slide * 0.42 + fall * 0.35, 0.905 - slide * 0.12 - fall * fall * 5, 1.06 + slide * 0.04); book.rotation.set(0.32, 0.06 + slide * 0.35, -slide * 0.7 - fall * 1.2);
    sun.value = k === 2 ? 1 - 0.8 * ease((u - 0.78) / 0.2) : 1;
  }; g.userData.tick = tick; return g;
}
