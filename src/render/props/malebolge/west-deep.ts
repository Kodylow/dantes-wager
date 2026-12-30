import { AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, Shape, SphereGeometry, Sprite, SpriteNodeMaterial, TorusGeometry, Vector2, Vector3, Euler, BufferGeometry, Object3D } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { A, B, box, clock, crowd, flameLook, geo, join, lick, limb, matte, num, once, pool, spin, teardrop, tint, vapour, type N, type V } from './west-kit.ts';
import { ready } from '../../assets/index.ts';
import { filmed, paceOf } from '../../assets/crowd.ts';
import { Posed } from './figures.ts';
import type { Tick } from '../types.ts';
import { BEACONS, ditch, FILTH_Y, REEK } from '../../../levels/malebolge/layout.ts';
import { mx_noise_float } from '../../noise.ts';
import { overlay } from '../../skins/scans.ts';
import { noise as worn3 } from './stone-geo.ts';
const { atan, attribute, cameraPosition, float, floor, fract, mix, positionLocal, positionWorld, select, sin, smoothstep, uniform, uv, vec2, vec3 } = TSL as N;
const solid = (g: BufferGeometry, mat: N = matte()) => { const m = new Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };

// --- Ditch 9: rust, and everything in two -----------------------------------
/** Old stains drawn on one half of the killing floor. 16 by 24, lies flat. */
export function killingFloor(): Object3D {
  const m = new Mesh(new PlaneGeometry(15.7, 23.6).rotateX(-Math.PI / 2), once('stain', () => {
    const k = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), p = positionWorld.xz, n = mx_noise_float(vec3(p.x.mul(0.22), p.y.mul(0.22), 3)).add(mx_noise_float(vec3(p.x.mul(0.9), p.y.mul(0.5), 7)).mul(0.5)), u = uv().sub(0.5);
    // Drag marks run in arcs around the middle, where he works.
    const r = u.mul(vec2(15.7, 23.6)).length(), arcs = mx_noise_float(vec3(r.mul(2.4), atan(u.y, u.x).mul(1.2), 1)), jag = mx_noise_float(vec3(p.x.mul(0.6), 0, 5)).mul(1.4).add(mx_noise_float(vec3(p.x.mul(3), 0, 9)).mul(0.22)), cut = smoothstep(0.2, 0.06, u.y.mul(23.6).add(jag).abs());
    k.colorNode = mix(mix(vec3(0.13, 0.075, 0.045), vec3(0.05, 0.03, 0.022), smoothstep(-0.2, 0.6, arcs)), vec3(0.004, 0.002, 0.002), cut); k.opacityNode = smoothstep(-0.35, 0.45, n.add(arcs.mul(0.35))).mul(0.82).mul(smoothstep(0.5, 0.42, u.x.abs())).mul(smoothstep(0.5, 0.42, u.y.abs())).max(cut); return k;
  })); m.receiveShadow = true; m.renderOrder = 1; return m;
}
/** The falchion that divides them again each round (28.37-42), standing in the stone, tall as a house. Origin: where it enters. */
export function falchion(): Object3D {
  const s = new Shape(); s.moveTo(-0.55, 0); s.lineTo(-0.62, 7.6); s.lineTo(0.42, 7.6); s.bezierCurveTo(0.75, 5, 1.7, 2.8, 1.95, 0); s.lineTo(1.9, -1.4); s.lineTo(-0.55, -1.4); s.closePath();
  const blade = new ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.16, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -0.05), p = blade.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), edge = Math.max(0, x - (1.7 - y * 0.17)), rust = 0.5 + 0.5 * Math.sin(x * 7 + y * 2.3) * Math.sin(y * 5.1); c[i * 3] = 0.12 + rust * 0.14 + edge * 0.7; c[i * 3 + 1] = 0.085 + rust * 0.05 + edge * 0.72; c[i * 3 + 2] = 0.08 + rust * 0.02 + edge * 0.75; }
  blade.setAttribute('color', new BufferAttribute(c, 3));
  const hilt = join([box(2.5, 0.42, 0.62, -0.1, 7.8, 0, 0x3a2b22), box(0.5, 0.8, 0.5, -1.2, 7.5, 0, 0x3a2b22, [0, 0, 0.3]), tint(new CylinderGeometry(0.2, 0.24, 2.7, 9).translate(-0.1, 9.3, 0), 0x261712), ...[0, 1, 2, 3, 4].map(i => tint(new TorusGeometry(0.24, 0.045, 5, 12).rotateX(1.45).translate(-0.1, 8.4 + i * 0.45, 0), 0x4a3324)), tint(new SphereGeometry(0.4, 10, 8).scale(1, 0.8, 0.8).translate(-0.1, 10.8, 0), 0x3a2b22)]);
  const g = new Group(); g.add(solid(join([blade, hilt]), once('steel', () => new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35 })))); g.rotation.set(0.08, 0, 0.14); const o = new Group(); o.add(g); return o;
}
/** A house standard torn from top to bottom: the father's half and the son's (28.136). */
export function banner(rand: () => number): Object3D {
  const g = new Group(), h = 6.5 + rand() * 2; g.add(solid(join([tint(new CylinderGeometry(0.06, 0.09, h, 7).translate(0, h / 2, 0), 0x241b17), tint(new CylinderGeometry(0.045, 0.045, 2.7, 6).rotateZ(Math.PI / 2).translate(0, h - 0.4, 0), 0x241b17), tint(new CylinderGeometry(0.001, 0.12, 0.5, 6).translate(0, h + 0.25, 0), 0x574a3c)])));
  const m = once('cloth', () => { const k = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 1, alphaTest: 0.5 }), u = uv(), d = u.y.oneMinus(), side = positionLocal.x.sign(), t = clock.mul(1.7).add(side.mul(1.1));
    const rip = d.mul(d).mul(0.42).add(d.mul(0.05)); k.positionNode = vec3(geo.x.add(side.mul(rip.mul(0.5))), geo.y, geo.z.add(sin(d.mul(5).sub(t).add(geo.x.mul(1.3))).mul(d).mul(0.3)));
    const ragged = mx_noise_float(vec3(u.x.mul(9), side, 0)).mul(0.12).add(0.86), tear = mx_noise_float(vec3(d.mul(8), side, 2)).mul(0.13).mul(d).add(0.02); k.opacityNode = select(d.lessThan(ragged).and(geo.x.abs().greaterThan(tear)), 1, 0);
    k.colorNode = mix(select(side.greaterThan(0), vec3(0.23, 0.03, 0.02), vec3(0.17, 0.12, 0.07)), vec3(0.03, 0.02, 0.02), smoothstep(-0.2, 0.7, mx_noise_float(vec3(u.x.mul(4), u.y.mul(5), side))).mul(0.6).add(d.mul(0.25))); return k; });
  const half = (s: number) => new PlaneGeometry(1.2, 4.2, 6, 14).translate(s * 0.6, 0, 0), c = new Mesh(once('cloths', () => join([half(-1), half(1)])), m); c.position.y = h - 2.55; c.castShadow = true; g.add(c); return g;
}
/** The herd of the divided, as black shapes against the red (28.118-120). Shadow only: nothing is shown but the gap. A = [start, lane, speed, gait]. */
export function divided(rand: () => number): Object3D {
  const g = new Group();
  if (ready('shade-far')) {
    // Slow gaits only, "going round the doleful road"; each at the pace his own feet keep.
    const clips = ['shade/plod', 'shade/drag', 'shade/old', 'shade/walk'], film = filmed('shade-far', clips), src = film.geometry, P = src.getAttribute('position'), all = src.index!.array, him = new Posed('shade-far'), rest = (bone: string) => { const sk = him.skin.skeleton; return new Vector3().setFromMatrixPosition(sk.boneInverses[sk.bones.indexOf(him.rig.bone(bone) as never)]!.clone().invert()); }, neck = rest('Neck2').y + 0.02, waist = rest('Hips').y + 0.1;
    const split = new BufferAttribute(new Float32Array(P.count * 3), 3); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); split.setXYZ(i, x + (x < 0 ? -1 : 1) * 0.17 * Math.max(0, y - waist), y, P.getZ(i)); }
    const keep = (ok: (a: number, b: number, c: number) => boolean) => { const ix: number[] = []; for (let i = 0; i < all.length; i += 3) if (ok(all[i]!, all[i + 1]!, all[i + 2]!)) ix.push(all[i]!, all[i + 1]!, all[i + 2]!); return ix; }, low = (i: number) => P.getY(i) < neck, left = (i: number) => P.getX(i) < 0;
    const none = keep((a, b, c) => low(a) || low(b) || low(c)), open = keep((a, b, c) => left(a) === left(b) && left(b) === left(c) || Math.min(P.getY(a), P.getY(b), P.getY(c)) < waist);
    const m = once('divided', () => { const k = new MeshBasicNodeMaterial({ color: 0x030101, side: DoubleSide }), x = clock.mul(A.z.abs()).add(A.x).mod(110).sub(55).mul(A.z.sign()); k.positionNode = spin(film.stand(B.x, B.y, clock.div(B.z).add(A.w)).p, A.z.sign().mul(-Math.PI / 2)).add(vec3(x, 0, A.y)); return k; });
    for (const [ix, at, n] of [[none, P, 26], [open, split, 30]] as const) {
      const body = new BufferGeometry(); body.setIndex(ix); body.setAttribute('position', at); for (const k of ['normal', 'skinIndex', 'skinWeight']) body.setAttribute(k, src.getAttribute(k)); const a: number[][] = [], b: number[][] = [];
      for (let i = 0; i < n; i++) { const c = i % clips.length, [row, count] = film.rows[c]!; a.push([rand() * 110, (rand() - 0.5) * 27, paceOf(clips[c]!) * (rand() < 0.25 ? -1 : 1), rand()]); b.push([row, count, film.seconds[c]!, 0]); } g.add(crowd(body, m, a, b, [0, 1, 0], 62));
    }
  }
  const glow = vapour('redfloor', 0x8a1a08, 112, 30, 0.85, { glow: true, scale: 0.1 }); glow.position.y = 0.1; g.add(glow); const hi = vapour('redhaze', 0x3a0a05, 112, 30, 0.6, { glow: true, scale: 0.07 }); hi.position.y = 4; g.add(hi); return g;
}
/** A great cask that lost its middle stave (28.22). */
export function cask(): Object3D {
  const mk = (from: number, dx: number, tip: number) => { const staves: BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const a = from + (i + 0.5) * Math.PI / 9; staves.push(...[0, 1, 2, 3].map(j => { const y = -1.2 + j * 0.8, r = 0.98 - y * y * 0.16; return box(0.31, 0.82, 0.09, Math.sin(a) * r, y, Math.cos(a) * r, j % 2 ? 0x3b261a : 0x432c1e, [y * -0.24, a, 0]); })); } for (const y of [-0.95, 0.95]) staves.push(tint(new TorusGeometry(0.93, 0.05, 5, 14, Math.PI).rotateX(Math.PI / 2).rotateY(from + Math.PI / 2 + Math.PI).translate(0, y, 0), 0x54301e)); return join(staves).rotateZ(tip).translate(dx, 1, 0); };
  return solid(once('cask', () => join([mk(0, 0.95, -1.1), mk(Math.PI, -0.95, 0.75)])));
}

// --- Ditch 10: counterfeits and fevers --------------------------------------
/** What lies under a cloth: [x, height of centre, z, radius]. */
type Lump = [number, number, number, number];
const along = (p: V, q: V, ra: number, rb: number, n = 4): Lump[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, ra + (rb - ra) * t]; });
/** Cloth thrown over lumps: it takes their tops, hangs in folds between them, and spreads into a ragged hem. */
function shroud(lumps: Lump[], size: number, n: number, hex: number, fall = 1.9, seed = 0): BufferGeometry {
  const g = new PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, dark: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); let h = -9, hx = 0, hz = 0;
    for (const [lx, ly, lz, r] of lumps) { const d = Math.hypot(x - lx, z - lz), e = r * 0.85, y = d < e ? ly + Math.sqrt(r * r - d * d) : (ly + r * 0.53) * Math.exp(-(d - e) * fall / (ly + r * 0.53)) - (d - e) * 0.09; if (y > h) { h = y; hx = lx; hz = lz; } }
    const a = Math.atan2(x - hx, z - hz), d = Math.hypot(x - hx, z - hz), k = Math.min(1, Math.max(0, d - 0.06) * 2.6);
    // Folds: pinched ridges that fan out from whatever holds the cloth up, and break where two bodies meet.
    const w = 1 - Math.abs(Math.sin(a * 4.5 + seed + hx * 5 + Math.sin(d * 5 + a * 2) * 0.55)) * 1.5, c = 1 - Math.abs(Math.sin(a * 8 + hz * 7 + seed + d * 2)) * 1.4, f = (w * 0.105 + c * 0.05) * k * Math.min(1, h * 3 + 0.3);
    h += f + Math.sin(x * 5.1 + z * 3.3 + seed) * 0.02; dark.push(Math.min(1.25, Math.max(0.3, 0.8 + f * 6)) * (0.6 + 0.4 * Math.min(1, Math.max(0, h) * 2.5)));
    p.setY(i, h < 0.03 ? 0.012 + Math.max(-0.08, h * 0.1) : h);
  }
  const ix = g.index!, keep: number[] = []; for (let i = 0; i < ix.count; i += 3) { const t = [0, 1, 2].map(j => ix.getX(i + j)); if (t.some(q => p.getY(q) > 0.0)) keep.push(...t); }
  g.setIndex(keep); g.computeVertexNormals(); const o = tint(g, hex), c = o.attributes.color as BufferAttribute; for (let i = 0; i < c.count; i++) { const k = dark[keep[i]]; c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } return o;
}
/** The one thing left showing: a hand, open on the ground, wrist lost in cloth. */
const hand = (x: number, y: number, z: number, yaw: number, s = 1): BufferGeometry => {
  const f: BufferGeometry[] = [new SphereGeometry(0.05, 8, 6).scale(0.85, 0.42, 1.1), ...limb([0, 0.005, 0.03], [0, 0.03, 0.2], 0.03, 0.04, 6, true)];
  for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.024, l = 0.075 - Math.abs(i - 1.4) * 0.012; f.push(...limb([u, 0.008, -0.045], [u * 1.35, 0.022, -0.045 - l * 0.55], 0.0125, 0.011, 5), ...limb([u * 1.35, 0.022, -0.045 - l * 0.55], [u * 1.5, -0.006, -0.05 - l * 1.1], 0.011, 0.008, 5)); }
  f.push(...limb([0.04, 0, 0], [0.075, 0.008, -0.05], 0.015, 0.01, 5)); return tint(join(f).scale(s, s, s).rotateY(yaw).translate(x, y, z), 0x8a7f62);
};
const bent: Lump[] = [...along([0, 0.2, 0.42], [0, 0.42, 0.05], 0.2, 0.22), ...along([0, 0.42, 0.05], [0, 0.2, -0.38], 0.22, 0.13), ...along([0.12, 0.14, 0.4], [0.2, 0.1, -0.05], 0.12, 0.1)];
const flat: Lump[] = [...along([0, 0.15, 0.2], [0.04, 0.17, -0.42], 0.15, 0.17), [0.1, 0.14, -0.68, 0.12], ...along([-0.08, 0.13, 0.2], [-0.2, 0.26, 0.52], 0.1, 0.07), ...along([-0.2, 0.26, 0.52], [-0.12, 0.06, 0.92], 0.07, 0.06), ...along([0.1, 0.12, 0.2], [0.18, 0.06, 0.95], 0.1, 0.06)];
const shift = (l: Lump[], x: number, y: number, z: number, a: number): Lump[] => l.map(([px, py, pz, r]) => [x + px * Math.cos(a) + pz * Math.sin(a), y + py, z + pz * Math.cos(a) - px * Math.sin(a), r]);
const cloth = () => once('shroud', () => new MeshStandardNodeMaterial({ vertexColors: true, roughness: 1, side: DoubleSide }));
/** "One of the other lay" (29.67-69), under one cloth or several. Origin: middle of the bed; the middle road stays clear. */
export function sick(rand: () => number): Object3D {
  const g = new Group(), M = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), col = [0x6b6650, 0x5c5a49, 0x757058];
  const pile = (k: number) => { const l: Lump[] = []; for (let i = 0; i < 6; i++) { const a = i * 2.4 + k, r = i < 4 ? 0.95 : 0.3; l.push(...shift(i % 3 ? flat : bent, Math.cos(a) * r, i < 4 ? 0 : 0.42, Math.sin(a) * r, a * 1.7 + k)); } return join([shroud(l, 4.4, 40, col[k], 2.1, k * 3), hand(1.72, 0.05, 0.5, -1.4 + k, 1.25), hand(-1.1, 0.05, -1.62, 0.3 - k, 1.25)]); };
  const one = (l: Lump[], k: number) => join([shroud(l, 2.4, 24, col[k], 2, k * 5), hand(0.5, 0.05, -0.62, -0.5, 1.2)]);
  const lay = (key: string, geo: () => BufferGeometry, at: number[][]) => { const m = new InstancedMesh(once(key, geo), cloth(), at.length); at.forEach(([x, y, z, s], i) => m.setMatrixAt(i, M.compose(new Vector3(x, y, z), q.setFromAxisAngle(up, rand() * 6.283), new Vector3(s, s * (0.85 + rand() * 0.35), s)))); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); };
  const heaps: number[][][] = [[[-32, 1.2, 3, 0.85], [-40, 0, 2, 1.3], [35, 0, -8, 1.3], [8, 0, -11.5, 1]], [[3, 1.2, -8, 0.85], [35, 0, 6, 1.25], [-12, 0, 11.4, 1]], [[-34, 1.2, -7, 0.85], [25, 0, 13, 0.8], [20, 0, -11.4, 1], [-45, 0, -4, 1.2]]];
  heaps.forEach((h, k) => lay('pile' + k, () => pile(k), h)); const lone: number[][][] = [[], []];
  for (let i = 0; i < 30; i++) lone[i % 2].push([rand() < 0.5 ? -32 - rand() * 14 : 20 + rand() * 16, 0, (rand() < 0.5 ? -1 : 1) * (10.5 + rand() * 3), 0.95 + rand() * 0.2]);
  lay('lone0', () => one(bent, 0), lone[0]); lay('lone1', () => one(flat, 2), lone[1]); return g;
}
/** Skin of the fevered, lit from below by the false gold they lie among. */
const fevered = (him: Posed, key: string, tint: N, rough: number) => once(key, () => him.look(vec3(1, 0.72, 0.34).mul(smoothstep(1.4, 0, positionWorld.y.sub(ditch(10).floor))).mul(0.34).add(0.05), tint, rough));
/** Sinon of Troy, propped on one arm, who "from acute fever" smokes "like unto a wet hand in winter" (30.92-99). His feet point to -Z. */
export function sinon(): Object3D {
  const g = new Group();
  if (ready('shade')) {
    const him = new Posed(); him.aim('Hips', 'Spine1', 0.12, 0.62, 0.78).put('Hips', 0, 0.13, 0).aim('Spine2', 'Chest', 0.16, 0.7, 0.7).aim('Chest', 'Neck1', 0.1, 0.8, 0.55).aim('Neck1', 'Neck2', -0.1, 0.9, -0.1).aim('Neck2', 'Head', -0.2, 0.9, -0.35).spin('Head', 0, 1, 0, 0.5);
    for (const S of ['Left', 'Right'] as const) { const X = Math.sign(him.at(`${S}Arm`).x) || 1, near = X > 0;
      if (near) him.reach(`${S}Arm`, `${S}ForeArm`, `${S}Hand`, new Vector3(0.36, 0.07, 0.72), new Vector3(0.6, 0, 1)); else him.reach(`${S}Arm`, `${S}ForeArm`, `${S}Hand`, new Vector3(-0.24, 0.52, -0.36), new Vector3(-1, 0.1, 0));
      him.reach(`${S}Leg`, `${S}Shin`, `${S}Foot`, near ? new Vector3(0.24, 0.1, -0.84) : new Vector3(-0.2, 0.1, -0.52), new Vector3(X * 0.35, 1, -0.2)).aim(`${S}Foot`, `${S}ToeBase`, X * 0.3, near ? 0.5 : 0.05, -0.8); }
    g.add(solid(him.bake(), fevered(him, 'sinon-skin', vec3(1.15, 0.95, 0.85), 0.34)));
  }
  // The steam of him: soft, torn, and gone before it is above a man's head.
  const reek = new Sprite(once('reek', () => { const k = new SpriteNodeMaterial({ transparent: true, depthWrite: false }) as N, u = uv(), y = u.y, x = u.x.sub(0.5).add(sin(y.mul(5).sub(clock.mul(0.8))).mul(0.07).mul(y)).div(y.mul(0.24).add(0.13)), n = mx_noise_float(vec3(u.x.mul(5), y.mul(4).sub(clock.mul(0.5)), clock.mul(0.13))).mul(0.6).add(mx_noise_float(vec3(u.x.mul(12), y.mul(9).sub(clock.mul(0.9)), 3)).mul(0.35)).add(0.42).clamp(0, 1); k.colorNode = vec3(0.36, 0.37, 0.33); k.opacityNode = n.mul(n).mul(x.mul(x).mul(-1.6).exp()).mul(smoothstep(1, 0.3, y)).mul(smoothstep(0, 0.22, y)).mul(0.62); return k; }));
  reek.scale.set(2, 2.6, 1); reek.position.set(0.04, 1.6, 0.2); reek.renderOrder = 2; g.add(reek); return g;
}
/** Master Adam, "made in fashion of a lute, if he had only had the groin cut off" (30.49-51): set down against a rock, unable to stir, the dropsy in his belly "so hard" that it sounds like a drum (30.102-103). His feet point to -Z. */
export function adam(): Object3D {
  const g = new Group(), crag = (r: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, hex: number, k: number) => { const o = tint(new IcosahedronGeometry(r, 9), hex), p = o.attributes.position, c = o.attributes.color, v = new Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = worn3(v.x * 1.9 + k, v.y * 1.9, v.z * 1.9), b = worn3(v.x * 6 + k, v.y * 6, v.z * 6), f = Math.round((a + b * 0.2) * 7) / 7; v.multiplyScalar(0.72 + f * 0.3 + a * 0.16 + b * 0.08); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz); const d = 0.55 + a * 0.5 + b * 0.35; c.setXYZ(i, c.getX(i) * d, c.getY(i) * d, c.getZ(i) * d); } o.computeVertexNormals(); return o.translate(x, y, z); };
  g.add(solid(join([crag(1, 0.1, 0.3, 1.42, 1.15, 0.95, 0.72, 0x4a4640, 1), crag(0.7, -1.05, 0.1, 1.15, 0.9, 0.85, 0.9, 0x403c37, 7)]), once('adam-rock', () => { const k = overlay(new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95 }), 'rock', { size: 2.2 }); k.emissiveNode = attribute('color', 'vec3').mul(vec3(1, 0.7, 0.3)).mul(smoothstep(1.1, 0, geo.y)).mul(smoothstep(1.4, 0.5, geo.z)).mul(0.22); return k; })));
  if (ready('shade')) {
    const him = new Posed(); him.aim('Hips', 'Spine1', 0, 0.8, 0.6).put('Hips', 0, 0.15, 0.2).aim('Spine2', 'Chest', 0, 0.85, 0.5).aim('Chest', 'Neck1', 0, 0.95, 0.3).aim('Neck1', 'Neck2', 0.22, 0.8, -0.3).aim('Neck2', 'Head', 0.4, 0.75, -0.4).spin('Head', 1, 0, 0, -0.45).spin('Head', 0, 1, 0, -0.35);
    for (const S of ['Left', 'Right'] as const) { const X = Math.sign(him.at(`${S}Arm`).x) || 1;
      if (X > 0) him.reach(`${S}Arm`, `${S}ForeArm`, `${S}Hand`, new Vector3(0.66, 0.07, 0.12), new Vector3(1, 0, 0.8)); else him.reach(`${S}Arm`, `${S}ForeArm`, `${S}Hand`, new Vector3(-0.33, 0.6, -0.12), new Vector3(-1, 0.1, 0.3)).aim(`${S}Hand`, `${S}Middle1`, 0.75, 0.05, -0.65);
      him.reach(`${S}Leg`, `${S}Shin`, `${S}Foot`, new Vector3(X * 0.6, 0.1, -0.62), new Vector3(X * 0.8, 1, 0)).aim(`${S}Foot`, `${S}ToeBase`, X * 0.5, 0.6, -0.6); }
    // The water in him: all of it before the spine, between the ribs and the groin, and the skin drawn round over it as over a drum.
    const low = him.at('Hips'), top = him.at('Chest'), up = top.clone().sub(low).normalize(), tall = top.distanceTo(low), out = new Vector3(0, up.z, -up.y).normalize(); if (out.z > 0) out.negate();
    const heart = low.clone().addScaledVector(up, tall * 0.4).addScaledVector(out, 0.13), R = 0.33, d = new Vector3();
    g.add(solid(him.bake(p => { d.copy(p).sub(low); const h = d.dot(up) / tall, f = d.dot(out), x = d.x; if (h < -0.22 || h > 1.25 || Math.abs(x) > 0.3) return; const s = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, k = s(-0.22, 0.2, h) * s(1.25, 0.4, h) * s(-0.09, 0.05, f) * s(0.3, 0.12, Math.abs(x)); d.copy(p).sub(heart).addScaledVector(out, 0.1); const n = d.length() || 1; d.divideScalar(n); p.lerp(d.multiplyScalar(R).add(heart), k * 0.95); }), fevered(him, 'adam-skin', vec3(1.35, 1.2, 0.85), 0.42)));
  }
  return g;
}
/** Florins with "three carats of impurity" (30.90). Bright, and worth nothing. */
export function coins(rand: () => number): Object3D {
  const g = once('coin', () => new CylinderGeometry(0.042, 0.042, 0.007, 14)), m = new InstancedMesh(g, once('florin', () => { const k = new MeshStandardNodeMaterial({ color: 0xc79a35, roughness: 0.3, metalness: 0.4 }), id = positionWorld.xz.mul(6), f = floor(id); k.emissiveNode = vec3(1, 0.7, 0.24).mul(sin(clock.mul(1.3).add(f.x.mul(12.9)).add(f.y.mul(78.2))).max(0).pow(14).mul(1.8).add(0.1)); return k; }), 560), q = new Quaternion(), e = new Euler(), M = new Matrix4(), one = new Vector3(1, 1, 1);
  for (let i = 0; i < 560; i++) { const r = Math.pow(rand(), 1.6) * 2.4, a = rand() * 6.283; q.setFromEuler(e.set((rand() - 0.5) * 0.9, 0, (rand() - 0.5) * 0.9)); m.setMatrixAt(i, M.compose(new Vector3(Math.cos(a) * r, 0.03 + Math.max(0, 0.34 - r * 0.3) * rand(), Math.sin(a) * r), q, one)); } m.computeBoundingSphere(); return m;
}
/** A way out that is only a picture of one: gilt arch, warm light, painted stair. Faces +Z, set against the bank. */
export function gate(): Object3D {
  const arch: BufferGeometry[] = [], c = 0x8f7340; for (const s of [-1, 1]) arch.push(box(0.55, 3.4, 0.5, s * 1.55, 1.7, 0.2, c), box(0.8, 0.3, 0.75, s * 1.55, 0.15, 0.25, c), box(0.8, 0.28, 0.75, s * 1.55, 3.45, 0.25, c));
  for (let i = 0; i < 9; i++) { const a = (i + 0.5) * Math.PI / 9; arch.push(box(0.62, 0.52, 0.5, Math.cos(a) * 1.6, 3.55 + Math.sin(a) * 1.6, 0.2, i % 2 ? c : 0xa58a55, [0, 0, a - Math.PI / 2])); }
  const g = new Group(); g.add(solid(join(arch), once('gilt-stone', () => new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }))));
  const s = new Shape(); s.moveTo(-1.35, 0); s.lineTo(-1.35, 3.5); s.absarc(0, 3.5, 1.35, Math.PI, 0, true); s.lineTo(1.35, 0); s.closePath();
  const pic = new Mesh(new ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 16 }), once('painted', () => { const k = new MeshBasicNodeMaterial(), y = geo.y.div(4.85), t = fract(y.mul(11).pow(0.9)), w = smoothstep(float(1.35).sub(y.mul(0.75)), float(1.25).sub(y.mul(0.75)), geo.x.abs()), day = smoothstep(0.35, 1, y); k.colorNode = mix(vec3(0.07, 0.035, 0.015), mix(vec3(0.35, 0.17, 0.05), vec3(1, 0.78, 0.42), day).mul(t.mul(0.55).add(0.45)), w.mul(0.85).add(0.15)); return k; })); pic.position.z = 0.04; g.add(pic);
  const l = pool(0xffa850, 8, 0.4); l.position.set(0, 0.07, 1.6); g.add(l); return g;
}
/** Sick air, open over the hole in the floor, where the cold of the well shines up. Offsets match the two pieces of bed in west.ts. */
export const plague = (): Object3D => {
  const g = new Group(); [[0.7, 0.36], [2.6, 0.26], [6, 0.18]].forEach(([y, d], i) => { for (const [x, w] of [[-38, 34], [38.5, 35]]) { const m = vapour('plague' + i, 0x4d5226, w, 30, d, { scale: 0.1, speed: 0.04 }); m.position.set(x, y, 0); g.add(m); } });
  for (const [y, d] of [[-7, 0.5], [-13, 0.85]]) { const m = vapour('wellshine' + y, 0x5f8fb8, 42, 21, d, { scale: 0.12, speed: 0.06 }); m.position.set(0, y, -4.5); g.add(m); }
  return g;
};

// --- The brink ----------------------------------------------------------------
/** The counterfeit well: lamps, a carved kerb, a stair of light going down. All of it lies flat on solid stone. */
export function falseWell(): Object3D {
  const g = new Group(), R = 2.6, parts: BufferGeometry[] = [];
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; parts.push(box(0.78, 0.07, 0.62, Math.cos(a) * (R + 0.3), 0.035, Math.sin(a) * (R + 0.3), i % 2 ? 0x9c8450 : 0x7e693e, [0, Math.PI / 2 - a, 0])); }
  const lamps: V[] = [[-3.7, 0, -3.7], [3.7, 0, -3.7], [-3.7, 0, 3.7], [3.7, 0, 3.7]];
  for (const [x, , z] of lamps) { for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; parts.push(...limb([x + Math.cos(a) * 0.4, 0.03, z + Math.sin(a) * 0.4], [x, 1.5, z], 0.035, 0.03, 5).map(q => tint(q, 0x8a6f3a))); } parts.push(tint(new LatheGeometry([[0.03, 1.45], [0.2, 1.52], [0.34, 1.72], [0.3, 1.74], [0.001, 1.6]].map(([a, b]) => new Vector2(a, b)), 14).translate(x, 0, z), 0xa58542)); }
  g.add(solid(join(parts), once('gilt-stone', () => new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }))));
  const lit = once('well-lit', () => uniform(1)) as N;
  const eye = new Mesh(new PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), once('stairwell', () => {
    // A spiral stair painted in perspective: treads crowd together toward a bright heart.
    const k = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), p = uv().sub(0.5).mul(2), r = p.length().max(0.001), depth = r.log2().negate(), a = atan(p.y, p.x).div(6.2831853), t = fract(depth.mul(4).add(a.mul(1))), edge = smoothstep(0, 0.08, t).mul(smoothstep(1, 0.55, t).mul(0.75).add(0.25));
    k.colorNode = mix(vec3(0.3, 0.16, 0.05), vec3(1.25, 0.88, 0.42), smoothstep(0.2, 3.4, depth)).mul(edge.mul(0.8).add(0.12)).add(vec3(1, 0.8, 0.45).mul(smoothstep(0.2, 0, r))).mul(1.5).mul(lit); k.opacityNode = smoothstep(1, 0.985, r).mul(lit.mul(0.75).add(0.25)); return k;
  })); eye.position.y = 0.045; eye.renderOrder = 1; g.add(eye);
  const shaft = new Mesh(new CylinderGeometry(R * 1.12, R * 0.92, 7, 28, 1, true).translate(0, 3.5, 0), once('shaft', () => { const k = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: BackSide, blending: AdditiveBlending }), y = geo.y.div(7); k.colorNode = vec3(1, 0.7, 0.32).mul(1.4); k.opacityNode = smoothstep(1, 0, y).pow(2).mul(0.2).mul(lit).mul(smoothstep(3, 7, cameraPosition.xz.sub(vec2(-300, -446)).length())).mul(mx_noise_float(vec3(positionWorld.x, positionWorld.y.mul(0.3).add(clock.mul(0.15)), positionWorld.z)).mul(0.4).add(0.8)); return k; })); shaft.renderOrder = 2; g.add(shaft);
  const fire = once('lamp-tear', () => teardrop(0.17, 0.8, 9)), fm = once('lamp-fire', () => { const k = new MeshBasicNodeMaterial(), h = geo.y.div(0.8); flameLook(k, h, num(2), 1.1); k.positionNode = lick(geo.mul(lit.mul(0.85).add(0.15)), h, num(2), num(0.07)); return k; });
  for (const [x, , z] of lamps) { const f = new Mesh(fire, fm); f.position.set(x, 1.62, z); f.renderOrder = 3; g.add(f); } const l = pool(0xffa040, 15, 0.34), lm = l.material as MeshBasicNodeMaterial; l.position.y = 0.03; g.add(l);
  l.material = once('well-pool', () => { const k = lm.clone(); k.colorNode = (lm.colorNode as N).mul(lit); k.opacityNode = lm.opacityNode; return k; });
  // Sense sees through it: the light was never there, only a painted floor.
  g.userData.tick = ((_t, dt, sim) => { lit.value += ((sim.sensing ? 0.03 : 1) - lit.value) * Math.min(1, dt * 7); }) satisfies Tick; return g;
}
/** The true way down: broken steps, a rusted chain, no light at all. Origin: on the lip; the drop is toward -Z. */
export function trueWell(): Object3D {
  const p: BufferGeometry[] = []; for (const s of [-1, 1]) { p.push(...limb([s * 2.1, 0, -2.2], [s * 2.2, 1.25, -2.3], 0.1, 0.075, 6).map(g => tint(g, 0x2f2622))); for (let i = 0; i < 9; i++) p.push(tint(new TorusGeometry(0.1, 0.026, 5, 9).rotateY(i % 2 ? 1.57 : 0).rotateX(1).translate(s * 2.2, 1.12 - Math.sin(i / 8 * 2.2) * 0.55, -2.4 - i * 0.17), 0x3b2c24)); }
  for (let i = 0; i < 4; i++) p.push(box(3.4 - i * 0.2, 0.3, 0.7, i % 2 ? 0.12 : -0.1, 0.02 - i * 0.38, -3.9 - i * 0.65, 0x34363a, [0.03, 0.05 * (i % 2 ? 1 : -1), 0.03])); return solid(join(p));
}
/** A giant over the rim, who from here is a tower (31.20-31). Square in plan, coursed like masonry, crowned like a keep; the haze sits on his shoulders. Height 26. */
export function giant(): Object3D {
  const m = solid(once('giant', () => {
    const torso = new LatheGeometry([[5.3, -14], [5.2, 0], [5, 5], [5.05, 10], [5.3, 13], [5.2, 15], [4.9, 16.4], [4.3, 17.6], [3.7, 18.6], [3.35, 19.6], [3.1, 21], [3.15, 23.2], [3.4, 23.3], [3.4, 24.3], [2.7, 24.35], [0.001, 24.2]].map(([r, y]) => new Vector2(r, y)), 40), p = torso.attributes.position;
    // Circles pressed toward squares: a keep's plan, and a chest's.
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 / Math.pow(Math.pow(Math.abs(Math.sin(a)), 6) + Math.pow(Math.abs(Math.cos(a)), 6), 1 / 6), f = 1 + (k - 1) * 0.75; p.setX(i, p.getX(i) * f * 0.93); p.setZ(i, p.getZ(i) * f * (y < 18 ? 0.8 : 0.93) + (y > 18 ? 0.5 : 0)); }
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (worn3(x * 0.55, y * 0.5, z * 0.55) - 0.5) * 0.11 - Math.max(0, worn3(x * 0.3 + 9, y * 0.22, z * 0.3) - 0.62) * 0.5; p.setX(i, x * k); p.setZ(i, z * k); }
    torso.computeVertexNormals(); const g: BufferGeometry[] = [torso];
    // Arms bound hard to the sides read as corner buttresses.
    for (const s of [-1, 1]) g.push(...limb([s * 5, 13.6, 0.2], [s * 5.1, 6, 0.5], 1.15, 1, 8), ...limb([s * 5.1, 6, 0.5], [s * 4.2, -4, 2], 1, 0.9, 8));
    for (let i = 0; i < 12; i++) { const e = (i % 3 - 1) * 2.15, o = 2.95, [x, z] = [[e, o], [o, -e], [-e, -o], [-o, e]][Math.floor(i / 3)], h = [1.35, 1.1, 0.35, 1.5, 0.8, 1.3, 0.2, 1.4, 1.2, 0.55, 1.45, 0.9][i]; g.push(new BoxGeometry(1.2 - (i % 4) * 0.1, h, 1.1).rotateY((i % 3 - 1) * 0.06).translate(x, 24.2 + h / 2, z + 0.5)); } return tint(join(g), 0x3d3f45);
  }), once('giant-skin', () => {
    const k = new MeshStandardNodeMaterial({ roughness: 1 }), y = geo.y, row = floor(y.div(1.1)), a = atan(geo.x, geo.z).mul(4.5).add(row.mod(2).mul(0.5)), seam = smoothstep(0.07, 0.02, fract(y.div(1.1)).min(fract(y.div(1.1)).oneMinus())).max(smoothstep(0.05, 0.015, fract(a).min(fract(a).oneMinus()))), n = mx_noise_float(geo.mul(0.5));
    const w = positionWorld, drift = mx_noise_float(vec3(w.x.mul(0.05).add(clock.mul(0.03)), w.y.mul(0.13), w.z.mul(0.05))), bank = smoothstep(8, 13, y.add(drift.mul(3))).mul(smoothstep(20.5, 16.5, y.add(drift.mul(3)))).mul(0.9).max(smoothstep(6, -2, y).mul(0.75)).max(0.26);
    k.colorNode = mix(vec3(0.07, 0.073, 0.083), vec3(0.03, 0.031, 0.037), seam.mul(0.7)).mul(n.mul(0.4).add(1)).mul(bank.oneMinus()); k.emissiveNode = vec3(0.125, 0.14, 0.166).mul(bank); return overlay(k, 'masonry', { size: 7, deep: 1.4 });
  })); m.castShadow = false; return m;
}
/** "Less than night, and less than day" (31.10): a grey band behind the giants. It fades out for anyone still far up the ditches. */
export function dusk(): Object3D {
  const g = new Group(), m = new Mesh(new CylinderGeometry(190, 190, 110, 40, 1, true, Math.PI * 0.55, Math.PI * 0.9).translate(0, 25, 0), once('dusk', () => { const k = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: false }), y = uv().y, far = cameraPosition.sub(vec3(-300, -40, -470)).length(), drift = mx_noise_float(vec3(uv().x.mul(9).add(clock.mul(0.01)), y.mul(5), 1)); k.colorNode = mix(vec3(0.3, 0.33, 0.38), vec3(0.09, 0.1, 0.13), smoothstep(0.2, 0.75, y)); k.opacityNode = smoothstep(0, 0.22, y).mul(smoothstep(1, 0.4, y)).mul(drift.mul(0.35).add(0.8)).mul(smoothstep(0, 0.35, uv().x)).mul(smoothstep(1, 0.65, uv().x)).mul(smoothstep(170, 70, far)); return k; })); m.renderOrder = -2; g.add(m);
  [[-3, 0.8], [2, 0.6], [7, 0.4]].forEach(([y, d], i) => { const v = vapour('brink' + i, 0x59616d, 260, 120, d, { scale: 0.035, speed: 0.03 }); v.position.set(0, y, -60); g.add(v); }); return g;
}

/** Oil alight on the floor of the third ditch, "upon the outer surface only" (19.29). Out for good once its font is broken. */
export function oil(): Object3D {
  const g = new Group(); for (const [y, hex, d] of [[0.08, 0xff6a1c, 0.9], [0.45, 0xffa040, 0.55], [0.95, 0xd8480c, 0.35]]) { const m = vapour('oil' + y, hex, 25, 26, d, { glow: true, scale: 0.55, speed: 0.55 }); m.position.y = y; g.add(m); }
  g.userData.tick = (_t: number, _dt: number, sim: { isOn(id: string): boolean }) => { g.visible = sim.isOn('oil'); }; return g;
}

/** The breath of the second ditch, "that with the eyes and nostrils wages war" (18.108), round the last pier of the arch. Its top is where it starts to hurt. */
export function reek(): Object3D {
  const g = new Group(), low = FILTH_Y + 1.5; let y = low, was = 0;
  for (const [dy, hex, w, d] of [[0.3, 0x6e6a40, 40, 0.45], [-0.6, 0x55502c, 44, 0.65], [-1.7, 0x3c391d, 47, 0.85], [-3.2, 0x282612, 50, 0.95], [-6, 0x1b190b, 52, 1]]) { const m = vapour('reek' + dy, hex, w, w * 0.7, d, { scale: 0.26, speed: 0.4 }); m.position.y = dy; g.add(m); }
  g.position.y = y; g.userData.tick = (_t: number, _dt: number, sim: { time: number; isOn(id: string): boolean; player: { p: { z: number } } }) => {
    const dt = Math.max(0, sim.time - was); was = sim.time;
    const n = REEK.findLastIndex((_, i) => sim.isOn('reek' + i)), to = n < 0 ? low : REEK[n]; y += Math.sign(to - y) * Math.min(Math.abs(to - y), dt * (to < y ? 30 : n < 1 ? 6 : 1.6)); g.position.y = y; g.visible = Math.abs(sim.player.p.z + 65) < 60;
  }; return g;
}

/** Iron baskets of fire: the one warm thing on the cold dikes. The elements draw and light them. */
export function beacons(): Object3D {
  const g = new Group(), parts: BufferGeometry[] = [new LatheGeometry([[0, -0.62], [0.16, -0.6], [0.36, -0.44], [0.42, -0.4], [0.36, -0.36], [0, -0.42]].map(([x, y]) => new Vector2(x, y)), 14), new TorusGeometry(0.62, 0.035, 5, 20).rotateX(Math.PI / 2), new TorusGeometry(0.52, 0.025, 5, 18).rotateX(Math.PI / 2).translate(0, -0.22, 0), new CylinderGeometry(0.09, 0.16, 0.34, 8).translate(0, -0.76, 0)];
  for (let i = 0; i < 9; i++) { const a = i * 0.698; parts.push(new CylinderGeometry(0.022, 0.028, 0.56, 5).rotateZ(-0.42).translate(0.5, -0.16, 0).rotateY(a)); }
  const iron = join(parts.map(q => tint(q, 0x1d1b1a))), m = new InstancedMesh(iron, once('beacon-iron', () => new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.7 })), BEACONS.length); m.castShadow = true;
  BEACONS.forEach(([x, y, z, s], i) => { m.setMatrixAt(i, new Matrix4().makeScale(s * 1.25, s * 1.25, s * 1.25).setPosition(x, y, z)); const o = new Object3D(); o.position.set(x, y - 0.3 * s, z); o.userData.fire = { size: s, power: 1 }; g.add(o); });
  m.computeBoundingSphere(); g.add(m);
  // The elements let a fire go past 75 m. From there on it is a plain tongue of light, so that the next one can be seen from the last.
  const far = new InstancedMesh(teardrop(0.5, 2.4, 9), once('beacon-far', () => { const k = new MeshBasicNodeMaterial({ fog: false }); flameLook(k, geo.y.div(2.4).clamp(0, 1), A_(positionWorld), 1.3); return k; }), BEACONS.length), M = new Matrix4(); far.frustumCulled = false; g.add(far);
  g.userData.tick = (t: number, _dt: number, sim: { player: { p: { x: number; y: number; z: number } } }) => BEACONS.forEach(([x, y, z, s], i) => { const p = sim.player.p, d = Math.hypot(x - p.x, y - p.y, z - p.z), k = d > 73 && d < 190 ? s * (1 + 0.12 * Math.sin(t * 9 + i * 5) + 0.08 * Math.sin(t * 23 + i)) : 0; far.setMatrixAt(i, M.makeScale(s && k ? s * 1.1 : 0, k, s && k ? s * 1.1 : 0).setPosition(x, y - 0.3 * s, z)); far.instanceMatrix.needsUpdate = true; });
  return g;
}
const A_ = (p: N): N => p.x.add(p.z);
