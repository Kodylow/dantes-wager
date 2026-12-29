import { AdditiveBlending, BackSide, BufferAttribute, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3, Euler, type BufferGeometry, type Object3D } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { A, box, clock, crowd, flameLook, geo, join, lick, limb, matte, num, once, pool, shade, spin, teardrop, tint, vapour, type N, type V } from './west-kit.ts';
const { atan, attribute, cameraPosition, float, floor, fract, mix, mx_noise_float, normalView, positionLocal, positionWorld, select, sin, smoothstep, uv, vec2, vec3 } = TSL as N;
const solid = (g: BufferGeometry, mat: N = matte()) => { const m = new Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };

// --- Ditch 9: rust, and everything in two -----------------------------------
/** Old stains and one long cleft drawn on the killing floor. 32 by 24, lies flat. */
export function killingFloor(): Object3D {
  const m = new Mesh(new PlaneGeometry(31.6, 23.6).rotateX(-Math.PI / 2), once('stain', () => {
    const k = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), p = positionWorld.xz, n = mx_noise_float(vec3(p.x.mul(0.22), p.y.mul(0.22), 3)).add(mx_noise_float(vec3(p.x.mul(0.9), p.y.mul(0.5), 7)).mul(0.5)), u = uv().sub(0.5);
    // Drag marks run in arcs around the middle, where he works.
    const r = u.mul(vec2(31.6, 23.6)).length(), arcs = mx_noise_float(vec3(r.mul(2.4), atan(u.y, u.x).mul(1.2), 1)), jag = mx_noise_float(vec3(p.x.mul(0.6), 0, 5)).mul(1.4).add(mx_noise_float(vec3(p.x.mul(3), 0, 9)).mul(0.22)), cut = smoothstep(0.2, 0.06, u.y.mul(23.6).add(jag).abs());
    k.colorNode = mix(mix(vec3(0.21, 0.045, 0.022), vec3(0.09, 0.018, 0.014), smoothstep(-0.2, 0.6, arcs)), vec3(0.004, 0.002, 0.002), cut); k.opacityNode = smoothstep(-0.35, 0.45, n.add(arcs.mul(0.35))).mul(0.82).mul(smoothstep(0.5, 0.42, u.x.abs())).mul(smoothstep(0.5, 0.42, u.y.abs())).max(cut); return k;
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
  const g = new Group(), arms = (s: number): Parameters<typeof shade>[0]['arms'][0] => [[s * 0.2, 1.36, 0], [s * 0.28, 1.08, 0.02], [s * 0.25, 0.86, -0.06]], leg = (s: number): Parameters<typeof shade>[0]['legs'][0] => [[s * 0.1, 0.9, 0], [s * 0.12, 0.48, -0.04], [s * 0.12, 0.05, 0]];
  const base = { hip: [0, 0.92, 0] as V, chest: [0, 1.28, 0] as V, neck: [0, 1.46, 0] as V, arms: [arms(-1), arms(1)], legs: [leg(-1), leg(1)] };
  const none = shade(base, 0), whole = shade({ ...base, head: [0.02, 1.62, -0.04] }, 0), p = whole.attributes.position;
  for (let i = 0; i < p.count; i += 3) { const s = Math.sign(p.getX(i) + p.getX(i + 1) + p.getX(i + 2)); for (let j = i; j < i + 3; j++) if (p.getY(j) > 1) p.setX(j, p.getX(j) + s * 0.13 * (p.getY(j) - 1)); }
  const m = once('divided', () => { const k = new MeshBasicNodeMaterial({ color: 0x030101 }), x = clock.mul(A.z).add(A.x).mod(110).sub(55), s = sin(clock.mul(2.2).add(A.w)), low = smoothstep(0.95, 0.1, geo.y); k.positionNode = spin(vec3(geo.x.add(s.mul(geo.y).mul(0.05)), geo.y, geo.z.add(select(geo.x.greaterThan(0), s, s.negate()).mul(low).mul(0.26))), A.z.sign().mul(-Math.PI / 2)).add(vec3(x, 0, A.y)); return k; });
  for (const [body, n] of [[none, 26], [whole, 30]] as const) { const a: number[][] = []; for (let i = 0; i < n; i++) a.push([rand() * 110, (rand() - 0.5) * 27, 0.5 + rand() * 0.25, rand() * 6.28]); g.add(crowd(body, m, a, null, [0, 1, 0], 62)); }
  const glow = vapour('redfloor', 0x8a1a08, 112, 30, 0.85, { glow: true, scale: 0.1 }); glow.position.y = 0.1; g.add(glow); const hi = vapour('redhaze', 0x3a0a05, 112, 30, 0.6, { glow: true, scale: 0.07 }); hi.position.y = 4; g.add(hi); return g;
}
/** A great cask that lost its middle stave (28.22). */
export function cask(): Object3D {
  const mk = (from: number, dx: number, tip: number) => { const staves: BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const a = from + (i + 0.5) * Math.PI / 9; staves.push(...[0, 1, 2, 3].map(j => { const y = -1.2 + j * 0.8, r = 0.98 - y * y * 0.16; return box(0.31, 0.82, 0.09, Math.sin(a) * r, y, Math.cos(a) * r, j % 2 ? 0x3b261a : 0x432c1e, [y * -0.24, a, 0]); })); } for (const y of [-0.95, 0.95]) staves.push(tint(new TorusGeometry(0.93, 0.05, 5, 14, Math.PI).rotateX(Math.PI / 2).rotateY(from + Math.PI / 2 + Math.PI).translate(0, y, 0), 0x54301e)); return join(staves).rotateZ(tip).translate(dx, 1, 0); };
  return solid(once('cask', () => join([mk(0, 0.95, -1.1), mk(Math.PI, -0.95, 0.75)])));
}

// --- Ditch 10: counterfeits and fevers --------------------------------------
const SICK = () => [
  shade({ hip: [0, 0.17, 0.1], chest: [0.02, 0.2, -0.32], neck: [0.05, 0.2, -0.52], head: [0.12, 0.17, -0.68], arms: [[[-0.2, 0.2, -0.4], [-0.45, 0.1, -0.2], [-0.36, 0.06, 0.08]], [[0.22, 0.2, -0.4], [0.46, 0.12, -0.6], [0.3, 0.07, -0.84]]], legs: [[[-0.1, 0.16, 0.14], [-0.2, 0.3, 0.52], [-0.12, 0.07, 0.9]], [[0.1, 0.16, 0.14], [0.26, 0.12, 0.5], [0.16, 0.07, 0.9]]] }, 0x7f7a5c),
  shade({ hip: [0, 0.17, 0.2], chest: [0, 0.3, -0.2], neck: [0, 0.36, -0.4], head: [0.02, 0.28, -0.55], arms: [[[-0.2, 0.3, -0.26], [-0.34, 0.16, -0.5], [-0.24, 0.05, -0.78]], [[0.2, 0.3, -0.26], [0.36, 0.14, -0.42], [0.36, 0.05, -0.72]]], legs: [[[-0.1, 0.16, 0.24], [-0.24, 0.12, 0.62], [-0.1, 0.06, 0.96]], [[0.1, 0.16, 0.24], [0.2, 0.12, 0.64], [0.28, 0.06, 0.98]]] }, 0x8d7c5a),
  shade({ hip: [0, 0.18, 0], chest: [0, 0.56, 0.16], neck: [0, 0.72, 0.12], head: [0.04, 0.82, 0], arms: [[[-0.2, 0.62, 0.12], [-0.34, 0.4, -0.1], [-0.12, 0.42, -0.3]], [[0.2, 0.62, 0.12], [0.36, 0.42, -0.08], [0.14, 0.5, -0.26]]], legs: [[[-0.1, 0.16, -0.05], [-0.22, 0.5, -0.36], [-0.18, 0.06, -0.58]], [[0.1, 0.16, -0.05], [0.24, 0.42, -0.4], [0.2, 0.06, -0.66]]] }, 0x74705a)];
/** "One of the other lay" (29.67-69). Origin: middle of the bed. `heaps` are [x, y, z, half width] on local coordinates; the middle road stays clear. */
export function sick(rand: () => number): Object3D {
  const g = new Group(), heaps: number[][] = [[-18, 1.2, 3, 1.7], [10, 1.2, -7, 1.7], [-22, 1.2, -7, 1.7], [14, 1.2, 6, 1.7], [-34, 0, 2, 4], [30, 0, 6, 4], [34, 0, -6, 4], [-12, 0, 11, 2.6], [2, 0, 11.5, 2.4], [-10, 0, -11.5, 2.4]], q = new Quaternion(), M = new Matrix4(), e = new Euler(), one = new Vector3(1, 1, 1);
  once('sick', SICK).forEach((b, k) => { const n = 46, m = new InstancedMesh(b, matte(), n); for (let i = 0; i < n; i++) { const [x, y, z, r] = heaps[(i + k * 3) % heaps.length], a = rand() * 6.283, d = Math.sqrt(rand()) * r, up = Math.max(0, 1 - d / r) * 0.75 * (r > 2 ? 1.5 : 1); q.setFromEuler(e.set((rand() - 0.5) * 0.5, rand() * 6.283, (rand() - 0.5) * 0.7)); m.setMatrixAt(i, M.compose(new Vector3(x + Math.cos(a) * d, y + up * rand() * 1.4, z + Math.sin(a) * d), q, one)); } m.castShadow = true; m.computeBoundingSphere(); g.add(m); });
  return g;
}
const coinLit = () => once('coin-lit', () => { const k = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6 }); k.emissiveNode = attribute('color', 'vec3').mul(vec3(1, 0.72, 0.34)).mul(smoothstep(1.7, 0, geo.y)).mul(0.5); return k; });
/** Sinon of Troy, propped on one arm, who "from acute fever" smokes "like unto a wet hand in winter" (30.92-99). */
export function sinon(): Object3D {
  const g = new Group(); g.add(solid(join([shade({ hip: [0, 0.2, 0.1], chest: [0.08, 0.6, 0.34], neck: [0.1, 0.8, 0.36], head: [0.14, 0.97, 0.3], arms: [[[-0.14, 0.7, 0.32], [-0.4, 0.42, 0.42], [-0.44, 0.05, 0.5]], [[0.28, 0.68, 0.3], [0.44, 0.62, -0.04], [0.42, 0.9, -0.3]]], legs: [[[-0.1, 0.18, 0], [-0.24, 0.42, -0.4], [-0.22, 0.06, -0.74]], [[0.1, 0.18, 0], [0.26, 0.14, -0.48], [0.22, 0.07, -0.94]]] }, 0x8b8a78, 8), tint(new SphereGeometry(0.16, 9, 7).scale(1, 1, 1.1).translate(0.14, 1, 0.36), 0x24201d)]), coinLit()));
  const reek = new Mesh(new LatheGeometry([[0.34, 0], [0.42, 0.4], [0.5, 1], [0.66, 1.8], [0.9, 2.8]].map(([r, y]) => new Vector2(r, y)), 20, 0), once('reek', () => { const k = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }), h = geo.y.div(2.8), n = mx_noise_float(vec3(geo.x.mul(2.4), geo.y.mul(1.3).sub(clock.mul(0.55)), geo.z.mul(2.4))); k.positionNode = lick(geo, h, num(4), num(0.3)); k.colorNode = vec3(0.34, 0.35, 0.31); k.opacityNode = n.mul(0.6).add(0.35).clamp(0, 1).mul(smoothstep(1, 0.25, h)).mul(smoothstep(0, 0.15, h)).mul(normalView.z.abs()).mul(0.55); return k; })); reek.position.set(0.05, 0.35, 0.15); reek.renderOrder = 3; g.add(reek); return g;
}
/** Master Adam, "made in fashion of a lute" (30.49-54): seated, unable to stir, head fallen back into shadow. */
export function adam(): Object3D {
  const b = shade({ hip: [0, 0.3, 0.1], chest: [0, 0.92, 0.26], neck: [0, 1.12, 0.3], head: [0.02, 1.3, 0.36], belly: 0.56, arms: [[[-0.24, 0.98, 0.22], [-0.62, 0.72, 0], [-0.52, 0.72, -0.36]], [[0.24, 0.98, 0.22], [0.66, 0.6, 0.06], [0.84, 0.2, -0.16]]], legs: [[[-0.16, 0.22, 0], [-0.44, 0.22, -0.56], [-0.5, 0.07, -1]], [[0.16, 0.22, 0], [0.4, 0.26, -0.58], [0.38, 0.07, -1.04]]] }, 0x9a8a63, 8);
  const cap = tint(new SphereGeometry(0.17, 10, 8).scale(1, 1.1, 1.1).translate(0.02, 1.35, 0.4), 0x2a241f), rock = join([box(1.7, 1.1, 0.7, 0.1, 0.42, 1, 0x3a3732, [0.22, 0.2, 0.08]), box(0.9, 0.7, 0.8, -0.8, 0.22, 0.85, 0x322f2b, [0.1, -0.5, 0.2])]); return solid(join([b, cap, rock]), coinLit());
}
/** Florins with "three carats of impurity" (30.90). Bright, and worth nothing. */
export function coins(rand: () => number): Object3D {
  const g = once('coin', () => new CylinderGeometry(0.075, 0.075, 0.014, 10)), m = new InstancedMesh(g, once('florin', () => { const k = new MeshStandardNodeMaterial({ color: 0xc79a35, roughness: 0.3, metalness: 0.4 }), id = positionWorld.xz.mul(6), f = floor(id); k.emissiveNode = vec3(1, 0.7, 0.24).mul(sin(clock.mul(1.3).add(f.x.mul(12.9)).add(f.y.mul(78.2))).max(0).pow(14).mul(1.8).add(0.1)); return k; }), 240), q = new Quaternion(), e = new Euler(), M = new Matrix4(), one = new Vector3(1, 1, 1);
  for (let i = 0; i < 240; i++) { const r = Math.pow(rand(), 1.6) * 2.4, a = rand() * 6.283; q.setFromEuler(e.set((rand() - 0.5) * 0.9, 0, (rand() - 0.5) * 0.9)); m.setMatrixAt(i, M.compose(new Vector3(Math.cos(a) * r, 0.03 + Math.max(0, 0.34 - r * 0.3) * rand(), Math.sin(a) * r), q, one)); } m.computeBoundingSphere(); return m;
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
export const plague = (): Object3D => { const g = new Group(); [[0.7, 0.36], [2.6, 0.26], [6, 0.18]].forEach(([y, d], i) => { const m = vapour('plague' + i, 0x4d5226, 112, 30, d, { scale: 0.1, speed: 0.04 }); m.position.y = y; g.add(m); }); return g; };

// --- The brink ----------------------------------------------------------------
/** The counterfeit well: lamps, a carved kerb, a stair of light going down. All of it lies flat on solid stone. */
export function falseWell(): Object3D {
  const g = new Group(), R = 2.6, parts: BufferGeometry[] = [];
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; parts.push(box(0.78, 0.07, 0.62, Math.cos(a) * (R + 0.3), 0.035, Math.sin(a) * (R + 0.3), i % 2 ? 0x9c8450 : 0x7e693e, [0, Math.PI / 2 - a, 0])); }
  const lamps: V[] = [[-3.7, 0, -3.7], [3.7, 0, -3.7], [-3.7, 0, 3.7], [3.7, 0, 3.7]];
  for (const [x, , z] of lamps) { for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; parts.push(...limb([x + Math.cos(a) * 0.4, 0.03, z + Math.sin(a) * 0.4], [x, 1.5, z], 0.035, 0.03, 5).map(q => tint(q, 0x8a6f3a))); } parts.push(tint(new LatheGeometry([[0.03, 1.45], [0.2, 1.52], [0.34, 1.72], [0.3, 1.74], [0.001, 1.6]].map(([a, b]) => new Vector2(a, b)), 14).translate(x, 0, z), 0xa58542)); }
  g.add(solid(join(parts), once('gilt-stone', () => new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }))));
  const eye = new Mesh(new PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), once('stairwell', () => {
    // A spiral stair painted in perspective: treads crowd together toward a bright heart.
    const k = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), p = uv().sub(0.5).mul(2), r = p.length().max(0.001), depth = r.log2().negate(), a = atan(p.y, p.x).div(6.2831853), t = fract(depth.mul(4).add(a.mul(1))), edge = smoothstep(0, 0.08, t).mul(smoothstep(1, 0.55, t).mul(0.75).add(0.25));
    k.colorNode = mix(vec3(0.3, 0.16, 0.05), vec3(1.25, 0.88, 0.42), smoothstep(0.2, 3.4, depth)).mul(edge.mul(0.8).add(0.12)).add(vec3(1, 0.8, 0.45).mul(smoothstep(0.2, 0, r))); k.opacityNode = smoothstep(1, 0.985, r); return k;
  })); eye.position.y = 0.045; eye.renderOrder = 1; g.add(eye);
  const shaft = new Mesh(new CylinderGeometry(R * 1.12, R * 0.92, 7, 28, 1, true).translate(0, 3.5, 0), once('shaft', () => { const k = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: BackSide, blending: AdditiveBlending }), y = geo.y.div(7); k.colorNode = vec3(1, 0.7, 0.32); k.opacityNode = smoothstep(1, 0, y).pow(2).mul(0.2).mul(smoothstep(3, 7, cameraPosition.xz.sub(vec2(-300, -446)).length())).mul(mx_noise_float(vec3(positionWorld.x, positionWorld.y.mul(0.3).add(clock.mul(0.15)), positionWorld.z)).mul(0.4).add(0.8)); return k; })); shaft.renderOrder = 2; g.add(shaft);
  const fire = once('lamp-tear', () => teardrop(0.17, 0.8, 9)), fm = once('lamp-fire', () => { const k = new MeshBasicNodeMaterial(), h = geo.y.div(0.8); flameLook(k, h, num(2), 1.1); k.positionNode = lick(geo, h, num(2), num(0.07)); return k; });
  for (const [x, , z] of lamps) { const f = new Mesh(fire, fm); f.position.set(x, 1.62, z); f.renderOrder = 3; g.add(f); } const l = pool(0xffa040, 15, 0.34); l.position.y = 0.03; g.add(l); return g;
}
/** The true way down: broken steps, a rusted chain, no light at all. Origin: on the lip; the drop is toward -Z. */
export function trueWell(): Object3D {
  const p: BufferGeometry[] = []; for (const s of [-1, 1]) { p.push(...limb([s * 2.1, 0, -2.2], [s * 2.2, 1.25, -2.3], 0.1, 0.075, 6).map(g => tint(g, 0x2f2622))); for (let i = 0; i < 9; i++) p.push(tint(new TorusGeometry(0.1, 0.026, 5, 9).rotateY(i % 2 ? 1.57 : 0).rotateX(1).translate(s * 2.2, 1.12 - Math.sin(i / 8 * 2.2) * 0.55, -2.4 - i * 0.17), 0x3b2c24)); }
  for (let i = 0; i < 4; i++) p.push(box(3.4 - i * 0.2, 0.3, 0.7, i % 2 ? 0.12 : -0.1, 0.02 - i * 0.38, -3.9 - i * 0.65, 0x34363a, [0.03, 0.05 * (i % 2 ? 1 : -1), 0.03])); return solid(join(p));
}
/** A giant, seen from the navel up over the rim, who from here is a tower (31.31-45). Courses of muscle read as courses of stone. Height 26. */
export function giant(): Object3D {
  return solid(once('giant', () => {
    const torso = new LatheGeometry([[5.2, -14], [5.1, 0], [4.9, 5], [5.4, 9], [6.2, 12.6], [6.35, 14.6], [5.6, 16.4], [3.6, 17.6], [2.2, 18.3], [2.05, 19.2], [2.35, 20.6], [2.45, 22.2], [2.1, 23.6], [1.2, 24.5], [0.001, 24.8]].map(([r, y]) => new Vector2(r, y)), 28), p = torso.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), body = y < 18, f = body ? 1 - Math.max(0, Math.cos(a * 2)) * 0.08 : 1; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f * (body ? 0.9 : 1) + (y > 18 ? (y - 18) * 0.1 : 0)); }
    torso.computeVertexNormals(); const g: BufferGeometry[] = [torso];
    // Arms bound hard to the sides, so the outline stays a wall; matted hair breaks the top like a ruined parapet.
    for (const s of [-1, 1]) g.push(...limb([s * 5.6, 14.2, 0.2], [s * 6, 7, 0.6], 1.8, 1.35, 12), ...limb([s * 6, 7, 0.6], [s * 3.6, 0, 3.6], 1.35, 1, 12));
    for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 2.15 * Math.sqrt(i / 40); g.push(new CylinderGeometry(0.3, 0.5, 1.1 + Math.sin(i * 7) * 0.25, 5).rotateY(i).translate(Math.cos(a) * r, 24.5 - r * r * 0.42, Math.sin(a) * r + 0.6)); }
    return tint(join(g), 0x3d3f45, 0);
  }), once('giant-skin', () => { const k = new MeshStandardNodeMaterial({ roughness: 1 }), y = geo.y, row = floor(y.div(0.9)), a = atan(geo.x, geo.z).mul(4.5).add(row.mod(2).mul(0.5)), seam = smoothstep(0.07, 0.02, fract(y.div(0.9)).min(fract(y.div(0.9)).oneMinus())).max(smoothstep(0.05, 0.015, fract(a).min(fract(a).oneMinus()))), n = mx_noise_float(geo.mul(0.5)); k.colorNode = mix(vec3(0.085, 0.088, 0.1), vec3(0.03, 0.031, 0.037), seam.mul(0.95)).mul(n.mul(0.6).add(1)); return k; }));
}
/** "Less than night, and less than day" (31.10): a grey band behind the giants. It fades out for anyone still far up the ditches. */
export function dusk(): Object3D {
  const g = new Group(), m = new Mesh(new CylinderGeometry(190, 190, 110, 40, 1, true, Math.PI * 0.55, Math.PI * 0.9).translate(0, 25, 0), once('dusk', () => { const k = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: false }), y = uv().y, far = cameraPosition.sub(vec3(-300, -40, -470)).length(), drift = mx_noise_float(vec3(uv().x.mul(9).add(clock.mul(0.01)), y.mul(5), 1)); k.colorNode = mix(vec3(0.3, 0.33, 0.38), vec3(0.09, 0.1, 0.13), smoothstep(0.2, 0.75, y)); k.opacityNode = smoothstep(0, 0.22, y).mul(smoothstep(1, 0.4, y)).mul(drift.mul(0.35).add(0.8)).mul(smoothstep(0, 0.35, uv().x)).mul(smoothstep(1, 0.65, uv().x)).mul(smoothstep(170, 70, far)); return k; })); m.renderOrder = -2; g.add(m);
  [[-3, 0.8], [2, 0.6], [7, 0.4]].forEach(([y, d], i) => { const v = vapour('brink' + i, 0x59616d, 260, 120, d, { scale: 0.035, speed: 0.03 }); v.position.set(0, y, -60); g.add(v); }); return g;
}
