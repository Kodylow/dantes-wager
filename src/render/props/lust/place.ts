import poem from '../../../../content/poem/longfellow.json' with { type: 'json' };
import { AdditiveBlending, BackSide, CanvasTexture, PointLight, BufferAttribute, BufferGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Vector2, type Node, type Object3D } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { atan, color, cos, exp, float, fract, mix, positionWorld, sin, smoothstep, step, texture, uniform, uv, vec3 } from 'three/tsl';
import { AXIS, SUMMIT } from '../../../levels/lust/plan.ts';
import { rock } from './matter.ts';
import { small } from './stone.ts';
import { crag } from './mason.ts';
import { fbm, tint } from './sculpt.ts';
import { flow } from './shades.ts';
import { mx_noise_float } from '../../noise.ts';
import { needles, walls as cliffs, type Spire, type Wall } from './cliffs.ts';
import { dress, has, joined, stood } from '../pieces.ts';
import { LOOK } from './pieces.ts';
import type { Tick } from '../types.ts';
type R = () => number; type F = Node<'float'>;
/** The hall of Minos: two walls that leave the frame, engaged columns, a floor worn by the queue, and the face it shows the storm. */
export function hall(r: R): Group {
  const g = new Group(), inner = new Group(), face: Wall[] = [], great: Wall[] = [], walls: BufferGeometry[] = [];
  for (const [x, w] of [[-56, 10], [62, 10]] as const) for (let i = 0; i < 4; i++) great.push([[x + r() * 5, -26 + r() * 9, -88 - i * 30], [w + r() * 4, 60, 16.5], (r() - 0.5) * 0.3]);
  great.push([[72, -20, -30], [9, 70, 50], 0.15], [[-28, 14, -36], [19, 90, 50], 0.03]);
  // The face shown to the storm, with the one way through.
  face.push([[4, 62, -195], [130, 27, 7]], [[-88, -20, -196], [46, 66, 7], 0.05], [[90, -20, -196], [50, 66, 7], -0.05], [[-4, -78, -195], [46, 34, 5]], [[-29, 14, -194.4], [17.6, 60, 4]], [[21, 14, -194.4], [17.6, 60, 4]]);
  // The pillars are lengths of his own tail that have stood so long that they are stone.
  const pillars: Spire[] = []; for (const x of [-42, 48]) for (let i = 0; i < 4; i++) pillars.push({ x: x + (r() - 0.5) * 5, z: -98 - i * 27, base: -64, top: -20 + r() * 34, r: 3.3 + r() * 0.8, bend: (r() - 0.5) * 3, toward: [1, 0], even: true });
  // Over the way through, a gate that was old before the storm, and the rock that sits on it.
  const over = new Mesh(crag(small('lintel', [-4, 40, -195], [10, 27.5, 3.6], 0), { cell: 1.2, rough: 1.4, taper: 0, down: 0, tint: 0x8e939e, round: 0.12 }), rock()); over.receiveShadow = true; g.add(over); if (has('arch')) { const m = new Mesh(joined('arch', [stood('arch', [-4, -23.6, -194.6], [17, 37.5, 7.5])]), dress('arch', LOOK)); m.receiveShadow = true; g.add(m); }
  const f = new PlaneGeometry(130, 130, 56, 56).rotateX(-Math.PI / 2), p = f.getAttribute('position'); for (let k = 0; k < p.count; k++) p.setY(k, fbm(p.getX(k) * 0.08, 0, p.getZ(k) * 0.08) * 1.6 + fbm(p.getX(k) * 0.4, 3, p.getZ(k) * 0.4) * 0.35 - 0.5); f.computeVertexNormals(); f.translate(0, -60, -135); f.setAttribute('uv', new BufferAttribute(new Float32Array(p.count * 2).fill(1), 2)); walls.push(tint(f, 0x8f949f, 0.2));
  const a = new Mesh(mergeGeometries(walls), rock()); a.receiveShadow = true; inner.add(a); inner.name = 'inner'; const c = cliffs(face), d = cliffs(great); inner.add(d, needles(pillars)); g.add(inner, c); g.userData.ready = Promise.all([c.userData.ready, d.userData.ready]); g.userData.tick = ((...q) => { c.userData.tick(...q); if (inner.visible) d.userData.tick(...q); }) satisfies Tick; return g;
}
const bent = (x: number, z: number, base: number, top: number, r: number, bend: number, toward?: [number, number]): Spire => ({ x, z, base, top, r, bend, toward });
export function spires(r: R): Group {
  const g = new Group(), list: Spire[] = [], S = SUMMIT, X = AXIS.x, Z = AXIS.z, polar = (a: number, d: number): [number, number] => [X + Math.sin(a) * d, Z + Math.cos(a) * d];
  for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2 + r() * 0.1, d = 74 + r() * 26, [x, z] = polar(a, d); if (z > -204 && Math.abs(x - X) < 30 || Math.hypot(x - 41, z + 201) < 14 || x < -55 && Math.abs(z + 265) < 28) continue; list.push(bent(x, z, -90, -44 + r() * 52, 3 + r() * 4, 7 + r() * 12)); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + 0.2, [x, z] = polar(a, 29 + r() * 3); if (x < X - 14 && z > Z - 24 && z < Z + 20 || x > X + 14 && Math.abs(z - Z) < 16) continue; list.push(bent(x, z, -90, -24 + r() * 14, 3 + r() * 2, 5)); }
  for (const [sx, sz, h] of [[1, 1, 9], [-1, -1, 21], [1, -1, 15]]) list.push(bent(X + sx * 20.2, Z + sz * 20.2, -88, h, 4.2, 6));
  // The last ledges: a throat of leaning stone, down toward the rain.
  for (const [x, z, t, d, b] of [[-68, -248, -30, 1.8, 2], [-89, -248, -36, 1.6, 2], [-67, -277, -34, 1.6, 2], [-92, -279, -28, 2.4, 5], [-99, -257, -31, 2.4, 8], [-104, -277, -34, 2.2, 6], [-116, -259, -26, 3, 11], [-114, -278, -30, 3, 10]] as const) { const s = z > -264 ? -1 : 1; list.push(bent(x, z, -90, t, d, b, [0.25, s * 0.97])); }
  // A broken crown about the summit: ribs that lean in over the one still place.
  for (const [x, z, h, b, tx, tz] of [[-8.4, -10.4, 12, 5, 0.6, 0.8], [-4.6, -11, 14.5, 6.5, 0.2, 1], [0.6, -10.8, 11, 5, -0.1, 1], [4.3, -10.2, 13, 6, -0.6, 0.8], [-8.4, 10.2, 7, 3, 0.7, -0.7], [-4, 10.6, 4.4, 1.6, 0.2, -1], [1.6, 10.4, 8, 3.4, -0.2, -1]]) list.push(bent(S.x + x, S.z + z * 0.8, S.y - 1.4, S.y + h, 0.95, b, [tx, tz]));
  const crown = tint(crag(small('root', [S.x - 2.5, S.y - 7.6, S.z], [6.3, 6, 8.6], 0), { cell: 0.8, rough: 1, taper: 0.62, down: 0, tint: 0xc6ccd8 }), 0xc6ccd8), b = new Mesh(crown, rock()); b.castShadow = b.receiveShadow = true; g.add(needles(list), b); return g;
}
/** Where the lightning is, as an angle about the axis and a height, and how bright. */
const bolt = { a: uniform(0), y: uniform(40), k: uniform(0) };
/** The storm itself: a wall of torn cloud wound about the axis, each fold lit from the one far quarter where light gets in, and now and then from within. Two skins at different speeds give it depth. */
export function funnel(): Group {
  const g = new Group(), P = positionWorld, dx = P.x.sub(AXIS.x), dz = P.z.sub(AXIS.z), ang = atan(dx, dz), SUN = -0.94;
  const make = (k: number, spin: number, alpha: boolean): Object3D => {
    const pts = [[104, -130], [108, -60], [117, 0], [133, 50], [160, 105], [215, 165], [300, 200]].map(([x, y]) => new Vector2(x * k, y)), m = new MeshBasicNodeMaterial({ side: BackSide, fog: false, transparent: alpha, depthWrite: !alpha });
    const a = ang.add(flow.mul(spin)).add(P.y.mul(0.0085)).toVar(), at = (r: number, h: number, up: F | number) => vec3(cos(a).mul(r), P.y.mul(h).add(up), sin(a).mul(r));
    // Slow masses bend the smaller ones; the smallest are torn long by the wind.
    const slow = mx_noise_float(at(2.3, 0.02, 0)).toVar(), mid = mx_noise_float(at(5.2, 0.075, slow.mul(1.6))).toVar(), low = mx_noise_float(at(5.2, 0.075, slow.mul(1.6).add(0.42))), fine = mx_noise_float(at(13, 0.24, mid.mul(1.9))).toVar(), wisp = mx_noise_float(at(27, 0.75, fine.mul(1.5)));
    const billow = float(1).sub(mid.abs().mul(2.4)).toVar(), n = slow.mul(0.62).add(billow.mul(0.34)).add(fine.mul(0.3)).add(wisp.mul(0.13)).add(0.16).clamp(0, 1).toVar();
    // Its upper side takes the light, by how fast it thins upward.
    const lift = low.sub(mid).mul(2.6).add(fine.mul(0.8)).add(0.3).clamp(0, 1), quarter = cos(ang.sub(SUN)).mul(0.5).add(0.5), high = smoothstep(-80, 130, P.y), sun = quarter.pow(2).mul(high.mul(1.2).add(0.08)), body = mix(color(0x04050a), color(0x232a40), n.mul(high.mul(0.8).add(0.35))), edge = mix(color(0x3f4664), color(0xb9c6e6), sun);
    const off = cos(ang.sub(bolt.a)).sub(1).mul(26), up = P.y.sub(bolt.y).mul(0.021), flash = exp(off.sub(up.mul(up))).mul(bolt.k);
    m.colorNode = body.add(edge.mul(lift.mul(n).mul(sun.mul(2.3).add(0.34)))).add(color(0xaebcf0).mul(flash.mul(n.mul(1.5).add(0.08)).mul(lift.add(0.35)))); // The hall of Minos lies within the storm's width: nothing of the cloud is drawn on that side of its wall.
    const beyond = step(P.z, -192); m.alphaTest = alpha ? 0 : 0.5; m.opacityNode = !alpha ? beyond : beyond.mul(smoothstep(0.4, 0.68, n)).mul(0.8).mul(high.mul(0.6).add(0.4));
    const o = new Mesh(new LatheGeometry(pts, 72), m); o.position.set(AXIS.x, 0, AXIS.z); o.renderOrder = alpha ? 1 : -1; return o;
  };
  g.add(make(1, 0.045, false), make(0.9, 0.075, true)); return g;
}
let next = 3, struck = 9;
/** Sheet lightning, deep in the cloud: two soft beats, seldom. */
export const thunder = (dt: number, calm: boolean) => {
  struck += dt; next -= dt; if (next < 0) { const h = Math.sin(bolt.a.value * 91.7 + bolt.y.value * 13.1) * 43758.5, r = h - Math.floor(h); next = 5 + r * 8; struck = calm ? 9 : 0; bolt.a.value = (bolt.a.value + 1.3 + r * 3.4) % 6.283; bolt.y.value = 10 + r * 75; }
  const beat = (t: number, k: number) => t < 0 ? 0 : Math.min(1, t / 0.05) * Math.exp(-t * k); bolt.k.value = beat(struck, 7) * 0.7 + beat(struck - 0.42, 3.2);
};
/** The book. Two leaves open, ruled with lines too small to read, on a broken stone. */
export function book(): Group {
  const g = new Group(), leaf = (s: number) => { const q = new PlaneGeometry(0.42, 0.6, 14, 1).rotateX(-Math.PI / 2), p = q.getAttribute('position'); for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + 0.21) / 0.42; p.setY(i, Math.sin(Math.min(1, u * 1.35) * Math.PI) * 0.055 * (1 - u * 0.4) + 0.05 * (1 - u) + 0.02); p.setX(i, s * (u * 0.42 + 0.004)); } if (s < 0) { const id = q.index!; for (let i = 0; i < id.count; i += 3) { const t = id.getX(i); id.setX(i, id.getX(i + 1)); id.setX(i + 1, t); } } q.computeVertexNormals(); return q; };
  const page = new MeshStandardNodeMaterial({ roughness: 0.9, side: DoubleSide }), t = uv(), col = step(0.12, t.x).mul(step(t.x, 0.88)).mul(step(0.1, t.y)).mul(step(t.y, 0.9)), row = fract(t.y.mul(26)), word = step(0.16, fract(sin(t.y.mul(26).floor().mul(91.7).add(t.x.mul(21).floor().mul(37.3))).mul(4375.5)));
  page.colorNode = mix(vec3(0.62, 0.56, 0.47), vec3(0.1, 0.07, 0.08), step(0.35, row).mul(step(row, 0.72)).mul(col).mul(word).mul(0.8)); page.emissiveNode = color(0xb9a98a).mul(0.05);
  const cover = new MeshStandardNodeMaterial({ color: 0x3a1716, roughness: 0.7 }); const pages = new Mesh(mergeGeometries([leaf(1), leaf(-1)]), page), back = new Mesh(new PlaneGeometry(0.92, 0.66).rotateX(-Math.PI / 2), cover); pages.position.y = 0.44; back.position.y = 0.435; const o = new Group(); o.add(pages, back); o.rotation.y = 0.5; pages.castShadow = true; g.add(o); return g;
}
void float;
/** How brightly the carved words show, 0 to 1. */
export const seen = uniform(0);
/** Three of her lines, cut in the floor about the book. In each, Love does the deed; that word is cut deepest. Nothing else is said. */
export function words(): Group {
  const g = new Group(); if (typeof document === 'undefined') return g;
  [100, 103, 106].forEach((n, i) => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 160; const x = c.getContext('2d')!, line = (poem as Record<string, string[]>)['5'][n - 1].replace(/[“”]/g, ''), rest = line.slice(4);
    x.textBaseline = 'middle'; const big = 'italic 108px Georgia, "Times New Roman", serif', small = 'italic 84px Georgia, "Times New Roman", serif'; x.font = big; const a = x.measureText('Love').width; x.font = small; const w = a + x.measureText(rest).width, o = (2048 - w) / 2;
    x.fillStyle = 'rgb(255,0,0)'; x.font = big; x.fillText('Love', o, 80); x.fillStyle = 'rgb(105,0,0)'; x.font = small; x.fillText(rest, o + a, 84);
    const t = new CanvasTexture(c); t.anisotropy = 8; const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), k = texture(t).r; m.colorNode = color(0xd9ceff).mul(k.pow(1.4)).mul(seen).mul(1.7);
    const p = new Mesh(new PlaneGeometry(7.4, 0.58).rotateX(-Math.PI / 2), m); p.position.set(-0.2, 0.05, 1.5 + i * 0.95); p.renderOrder = 2; g.add(p);
  }); return g;
}
/** A cold light that belongs to the two alone, so they stand clear of the crowd that hangs behind them. */
export function halo(): Group { const l = new PointLight(0xcfd8ff, 0, 7, 1.6); l.position.set(-6.4, 4.2, -5); const g = new Group(); g.add(l); return g; }
