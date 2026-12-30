import { MeshBasicNodeMaterial, PlaneGeometry, BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry } from 'three/webgpu';
import gate, { PLAN } from '../../../levels/gate.ts';
import { ashlar, Mason, Shade } from './ashlar.ts';
import { INSCRIPTION } from '../../../levels/gate/inscription.ts';
import { carve, width } from './letters.ts';
import { ember, matter } from './matter.ts';
import { finish, merge, noise, sheet, tube } from './shape.ts';
import { hooded, posed, wretch } from './bodies.ts';
import * as TSL from 'three/tsl';
import { mx_fractal_noise_float } from '../../noise.ts';
import { U } from './crowd.ts';
import { chain } from './river.ts';
import { Copies, has, stood } from '../pieces.ts';

const G = PLAN.gate;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const T = TSL as unknown as Record<keyof typeof TSL, any>;
/** Everything carved: grown whole from pictures of our own, and all of one stone. */
function carved(): Group {
  const g = new Group(), F = G.face, put = (name: string, at: Matrix4[], reach: number, grain = 2.4) => { const o = new Copies(name, at, { tint: [0.74, 0.78, 0.84], grey: 0.75, grain, open: true }, reach, false); g.add(o); };
  // The doorposts: the damned, climbing over one another. They hold what the hands of the climber do not need.
  const panel = (x: number, y: number, w: number, h: number) => ({ x, y, w, h }), set: Record<string, Matrix4[]> = { a: [], b: [], c: [] };
  [panel(20.4, 2.9, 10.6, 12.4), panel(20.4, 15.7, 10.6, 12.4), panel(-23.1, 2.9, 5.5, 9), panel(-20, 12.5, 11.6, 15.6), panel(-11.2, 22.5, 4.6, 5.8)].forEach((p, i) => set['abcab'[i]!]!.push(stood(`relief-${'abcab'[i]}`, [p.x, p.y, F + 0.25], [p.w, p.h, 2.2])));
  for (const k of 'abc') put(`relief-${k}`, set[k]!, 40);
  put('frieze-a', [stood('frieze-a', [20.4, 0.1, F + 0.2], [11, 2.7, 1.5]), stood('frieze-a', [-18, 59.95, 2.1], [8, 2.3, 0.8])], 30); put('frieze-b', [stood('frieze-b', [-23.1, 0.1, F + 0.2], [5.8, 2.7, 1.5]), stood('frieze-b', [18, 59.95, 2.1], [8, 2.3, 0.8])], 30);
  // They carry the words on their necks.
  const low = 28.5, tall = 4.75; put('atlas-a', [-23.2, -11.4, 23].map(x => stood('atlas-a', [x, low, F + 0.9], [4.4, tall, 2.7]))  , 30); put('atlas-b', [-17.4, 17.6].map(x => stood('atlas-b', [x, low, F + 0.9], [4.4, tall, 2.7])), 30);
  // Over the arch three who point down; one at each shoulder.
  put('shade-a', [stood('shade-a', [0, 86.1, -2.2], [7.8, 17.5, 6]), stood('shade-a', [6.9, 86.1, -3], [7, 16, 5.4], -0.45)], 50); put('shade-b', [stood('shade-b', [-6.9, 86.1, -3], [7, 16, 5.4], 0.45)], 50);
  // And all down the road, out of the dark below it, colossal mourners who bow over whoever walks there.
  const row = (name: string, list: [number, number, number][]) => put(name, [...list.map(([s, z, h]) => stood(name, [s * 30, -34, z], [h * 0.46, h, h * 0.36], s * -Math.PI / 2 + s * 0.35)), stood(name, [name.endsWith('a') ? -18 : 18, 72.2, -2.4], [6.6, 14, 5], name.endsWith('a') ? 0.2 : -0.2)], 26, 5);
  row('mourner-a', [[-1, 116, 50], [1, 80, 52], [-1, 44, 51]]); row('mourner-b', [[1, 119, 49], [-1, 79, 50], [1, 45, 50]]);
  return g;
}
/** Slow smoke lit from beneath, seen only from without. */
function smoulder(i: number): MeshBasicNodeMaterial {
  const back = i === 2, m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), p = T.positionLocal, w = T.positionWorld, t = U.time, n = mx_fractal_noise_float(T.vec3(p.x.mul(0.07).add(i * 7), p.y.mul(0.04).sub(t.mul(0.05 + i * 0.02)), t.mul(0.02).add(i * 3)), 4).mul(0.5).add(0.5);
  const side = T.smoothstep(27, 16, p.x.abs()), far = T.smoothstep(3, 22, T.cameraPosition.z.sub(w.z)), heart = T.exp(p.x.div(9).pow(2).add(p.y.add(27).div(17).pow(2)).negate()).toVar(), body = T.smoothstep(0.3, 0.75, n);
  m.colorNode = T.mix(T.vec3(0.012, 0.011, 0.013), T.mix(T.vec3(0.16, 0.022, 0.006), T.vec3(1.1, 0.3, 0.07), heart.mul(heart)), heart.mul(back ? 1 : 0.55).mul(body.mul(0.75).add(0.25))); m.opacityNode = (back ? T.float(0.96) : body.mul(0.55)).mul(side).mul(far); return m;
}
/** Everything on the Gate that is not a surface to stand on. */
export function portal(rand: () => number): Group {
  const g = new Group(), F = G.face + 0.02, letters: BufferGeometry[] = [], glow: BufferGeometry[] = [], cap = 1.42, pitch = 2.38;
  INSCRIPTION.forEach((t, i) => { const y = 57.2 - i * pitch, k = Math.min(1, 45.5 / (width(t) * cap)); /* A cut as deep as a hand, burnt black, and the fire at the bottom of it. */ const a = carve(t, cap * k, 0.082, 0, true), b = carve(t, cap * k, 0.036, 0, true); a.translate(0, y, F + 0.075); b.translate(0, y, F + 0.085); letters.push(finish(a, 0.06)); glow.push(finish(b)); });
  const L = new Mesh(merge(letters), matter('iron')), E = new Mesh(merge(glow), ember()); g.add(E, L);

  const trim: BufferGeometry[] = [], block = (x: number, y: number, z: number, w: number, h: number, d: number, ao = 1) => { const b = new BoxGeometry(w, h, d, Math.ceil(w / 3), Math.ceil(h / 3), 1), p = b.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + noise(p.getX(i) + x, p.getY(i) + y, z) * 0.06, p.getY(i), p.getZ(i) + noise(p.getX(i) + x, p.getY(i) + y, z + 7) * 0.06); b.computeVertexNormals(); b.translate(x, y, z); trim.push(finish(b, ao)); };
  // Frame of the tablet; stepped reveal round the door, so its depth reads from a hundred metres.
  for (const s of [-1, 1]) { block(s * 24.4, 47, F + 0.35, 2.4, 26, 1.1); block(s * 24.4, 60.4, F + 0.4, 3.4, 1.2, 1.7); for (let i = 0; i < 4; i++) block(s * (8.5 + i * 0.95), 16.5 + i * 0.4, F + 0.15 + i * 0.16, 0.7, 33 + i * 0.8, 0.5 + i * 0.3, 0.65 + i * 0.12); }
  for (let i = 0; i < 40; i++) block(-23.4 + i * 1.2, 33.05, 5.6, 0.55, 0.7, 0.9, 0.7);
  // The arch over the crown: the hole you dive through.
  for (let i = 0; i < 21; i++) { const a = (i + 0.5) / 21 * Math.PI, w = new BoxGeometry(3.4 + (i === 10 ? 1.4 : (i % 2) * 0.35), 1.42, 7.6 + (i === 10 ? 0.8 : 0)); w.translate(8.75, 0, 0); w.rotateZ(a); w.translate(0, 76, -2); trim.push(finish(w, 0.95)); }
  block(0, 85.6, -2, 27, 1.5, 8.6); for (const s of [-1, 1]) { block(s * 9.5, 80.4, -2, 6.4, 1, 9.2); block(s * 18, 66.5, -2.6, 7, 9.5, 5.5); block(s * 18, 71.8, -2.6, 8, 1.1, 6.6); }
  // Three who point down (figures grown on a card, or where those cannot be had, cut in code), colossal, over the arch; and one at each shoulder.
  const shade = (x: number, y: number, z: number, yaw: number, h: number, seed: number) => { const f = hooded({ bow: 0.6, seed }); f.scale(h, h, h); f.rotateY(yaw); f.translate(x, y, z); trim.push(f); };
  const grown = has('relief-a', 'relief-b', 'relief-c', 'frieze-a', 'frieze-b', 'atlas-a', 'atlas-b', 'shade-a', 'shade-b', 'mourner-a', 'mourner-b'); if (!grown) { shade(0, 86.2, -2.4, Math.PI, 17, 1); shade(-6.6, 86.2, -3.4, Math.PI + 0.5, 15.5, 5); shade(6.6, 86.2, -3.4, Math.PI - 0.5, 15.5, 9); shade(-18, 72.3, -2.6, Math.PI + 0.25, 13, 12); shade(18, 72.3, -2.6, Math.PI - 0.25, 13, 17); } else g.add(carved());
  const worked = new Mason(new Shade(gate.solids.filter(s => s.c.z > -20 && /^(masonry|gate)/.test(s.id)))); worked.take(merge(trim), 0.5); const T = new Mesh(worked.build(), ashlar('gate')); T.receiveShadow = true; g.add(T);

  // The air inside is never quite dark: smoke that takes a dull red from far below, hung in the doorway and in the arch.
  for (const [i, z] of [-9, -15, -23].entries()) { const o = new Mesh(new PlaneGeometry(56, 100), smoulder(i)); o.position.set(0, 34, z); o.renderOrder = 5 - i; o.name = 'smoulder'; g.add(o); }
  // Nothing is written on the inner side: only ribs of stone, and the light of the arch running down them.
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = s * (10.5 + i * 3.05 + (i > 4 ? 0.4 : 0)), h = 104 - i * 5 - rand() * 9; block(x, -48 + h / 2, -8.9 - (i % 2) * 0.5, 1.5, h, 2.2 + (i % 2)); block(x, -48 + h + 0.6, -9.1 - (i % 2) * 0.5, 2.3, 1.3, 3.2 + (i % 2)); }
  for (let i = 0; i < 6; i++) block(0, 37 + i * 4.1, -8.6, 17 - i * 0.7, 0.8, 1.5 + (i % 2) * 0.6);

  // The jambs are bodies, half drowned in the stone, climbing and never arriving.
  const src = wretch(), M = new Matrix4(), Q = new Quaternion(), ax = new Vector3(0, 0, 1);
  for (let k = 0; k < (grown ? 0 : 6); k++) {
    const n = 62, m = new InstancedMesh(posed(src, rand), matter('gate'), n);
    for (let i = 0; i < n; i++) { const s = rand() < 0.5 ? -1 : 1, under = rand() < 0.16, x = under ? (rand() - 0.5) * 15 : s * (12.6 + rand() * 12.6), y = under ? 34.6 + rand() : -4 + rand() ** 0.8 * 37, c = 1.5 + rand() * 1.0; Q.setFromAxisAngle(ax, (rand() - 0.5) * 2.4 + (rand() < 0.2 ? Math.PI : 0)); if (rand() < 0.6) Q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI + (rand() - 0.5))); M.compose(new Vector3(x, y - c * 0.9, under ? 4.1 : F + 0.02 - rand() * 0.18), Q, new Vector3(c, c, c * 0.95)); m.setMatrixAt(i, M); }
    m.castShadow = false; m.receiveShadow = true; m.name = 'jamb'; g.add(m);
  }
  // What the doors left: chains to the lintel, hinges, a torn leaf.
  const iron: BufferGeometry[] = []; for (const [x, l] of [[-6.4, 15], [1.4, 8], [7.2, 11]]) iron.push(...chain(new Vector3(x, 34 - l, 3), new Vector3(x, 34, 3), 0.14));
  for (const s of [-1, 1]) for (const y of [5, 15, 26]) iron.push(finish(tube([[s * 8.6, y, 4.6, 0.3], [s * 7.4, y + 0.1, 4.8, 0.26], [s * 6.2, y - 0.2, 5.3, 0.12]], 7)));
  iron.push(finish(sheet(10, 16, (u, v) => { const n = noise(u * 5, v * 7, 2); return [-7.9 + u * 4.4 * (0.75 + 0.3 * n), 4 - v * 13, 3.4 - u * 2.4 + n * 0.2]; }), 0.9), finish(sheet(10, 16, (u, v) => { const n = noise(u * 5, v * 7, 2); return [-7.9 + u * 4.4 * (0.75 + 0.3 * n), 4 - v * 13, 3.2 - u * 2.4 + n * 0.2]; }, true), 0.9));
  const I = new Mesh(merge(iron), matter('iron')); I.castShadow = true; g.add(I);
  return g;
}
