import { CatmullRomCurve3, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type Object3D } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { A, B, clock, cloak, crowd, flameLook, geo, join, lick, matte, num, once, pool, poolLook, shade, spin, spunNormal, teardrop, tint, vapour, type N } from './west-kit.ts';
import type { Tick } from '../types.ts';
import { mourner } from '../../assets/throng.ts';
import { makeRig, ready } from '../../assets/index.ts';
import { mx_noise_float } from '../../noise.ts';
const { Fn, normalGeometry, normalLocal, texture, uniform, uv, atan, attribute, cameraPosition, cos, float, floor, fract, mix, normalWorld, positionWorld, select, sin, smoothstep, vec3 } = TSL as N;

/** Gold that dazzles without a sky to reflect: a painted glint that slides as they walk. */
const giltGlow = (): N => { const v = cameraPosition.sub(positionWorld).normalize(), n = normalWorld, rim = n.dot(v).oneMinus().clamp(0, 1).pow(3), glint = n.dot(vec3(-0.4, 0.62, 0.67).add(v.mul(0.6)).normalize()).clamp(0, 1).pow(26); return vec3(1, 0.62, 0.17).mul(smoothstep(0.1, 0.3, attribute('color', 'vec3').x)).mul(glint.mul(0.75).add(rim.mul(0.03)).add(0.006)).mul(leaf()); };
/** How much of the gold leaf is still there, 0 to 1. "Without, they gilded are so that it dazzles; But inwardly all leaden" (23.64-65): it has flaked from the hem, and in blisters everywhere, and the lead shows. */
const leaf = (): N => { const p = geo, big = mx_noise_float(p.mul(3.1)), fine = mx_noise_float(p.mul(17)), thin = mx_noise_float(vec3(p.x.mul(9), p.y.mul(1.6), p.z.mul(9))); return smoothstep(-0.2, 0.06, big.add(fine.mul(0.42)).add(thin.mul(0.35)).add(smoothstep(0.05, 0.95, p.y).mul(0.52)).sub(0.24)); };
const gilt = () => { const m = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.45 }), w = mourner('bowed'); if (w) { const on = leaf(), dull = mx_noise_float(geo.mul(6)).mul(0.5).add(0.5), mud = smoothstep(0.34, 0.02, geo.y.add(mx_noise_float(geo.mul(8)).mul(0.16))); m.side = 2; m.normalMap = w.paint.normalMap; const cloth = texture(w.paint.map!, uv()).rgb.mul(1.9), gold = mix(vec3(0.42, 0.19, 0.035), vec3(0.86, 0.47, 0.11), dull), lead = mix(vec3(0.12, 0.126, 0.14), vec3(0.26, 0.268, 0.285), dull);
  m.colorNode = mix(vec3(0.012, 0.01, 0.01), mix(mix(lead, gold, on).mul(cloth), vec3(0.03, 0.024, 0.018), mud.mul(0.85)), attribute('color', 'vec3').x); m.roughnessNode = mix(mix(0.62, 0.78, dull), mix(0.24, 0.5, dull), on).max(mud.mul(0.95)); m.metalnessNode = mix(0.35, 0.6, on).mul(mud.oneMinus()); } m.emissiveNode = giltGlow(); return m; };
/** Ditch 6. The slow round of the hypocrites. Origin: middle of the round, on the floor. A = [phase, lane, gait, height]. */
export function procession(rand: () => number): Object3D {
  const L = 44, R = 8.2, H = Math.PI * R, per = 2 * L + 2 * H, count = 44, a: number[][] = [];
  for (let i = 0; i < count; i++) a.push([(i + rand() * 0.45) * per / count, (rand() - 0.5) * 2.2, rand() * 6.28, 0.96 + rand() * 0.16]);
  const m = once('gilt-walk', () => {
    const k = gilt(), beat = clock.mul(1.5).add(A.z), s = A.x.add(clock.mul(0.42)).add(sin(beat).mul(0.16)).mod(per), r = A.y.add(R);
    // Down one side, round, back up the other, round.
    const a2 = s.sub(L).div(R), u3 = s.sub(L + H), a4 = s.sub(2 * L + H).div(R), on = (x: number) => s.lessThan(x);
    const pos = select(on(L), vec3(float(L / 2).sub(s), 0, r), select(on(L + H), vec3(sin(a2).mul(r).negate().sub(L / 2), 0, cos(a2).mul(r)), select(on(2 * L + H), vec3(u3.sub(L / 2), 0, r.negate()), vec3(sin(a4).mul(r).add(L / 2), 0, cos(a4).mul(r).negate()))));
    const yaw = select(on(L), float(Math.PI / 2), select(on(L + H), a2.add(Math.PI / 2), select(on(2 * L + H), float(-Math.PI / 2), a4.sub(Math.PI / 2))));
    const q = geo.mul(A.w), step = sin(beat), sway = vec3(q.x.add(step.mul(q.y).mul(0.035)), q.y.add(step.abs().mul(0.025)), q.z.sub(q.y.mul(q.y).mul(cos(beat)).mul(0.018)));
    if (mourner('bowed')) k.positionNode = Fn(() => { normalLocal.assign(spin(normalGeometry, yaw)); return spin(sway, yaw).add(pos); })(); else { k.positionNode = spin(sway, yaw).add(pos); k.normalNode = spunNormal(yaw); } return k;
  });
  const g = new Group(), poses = ['bowed', 'grieving', 'stand'] as const, worn = poses.map(p => mourner(p, '-mid')); if (!worn[0]) return crowd(cloak(0xc98a24, 0x4a4c52), m, a, null, [0, 1, 0], 36, true);
  worn.forEach((w, i) => g.add(crowd(w!.geometry, m, a.filter((_, j) => [0, 1, 0, 2, 1][j % 5] === i), null, [0, 1, 0], 36, true))); return g;
}
/** One gilded friar standing still, for scenes and for the roadside. Faces -Z. */
export const friar = (): Object3D => { const m = new Mesh(once('friar', () => mourner('bowed')?.geometry ?? cloak(0xc98a24, 0x4a4c52)), once('gilt', gilt)); m.castShadow = true; return m; };
/** Caiaphas: "One crucified with three stakes on the ground" (23.111), naked across the path where all must step on him (23.118-120), his head turned from us. One of the dead, laid on his back and his limbs drawn out to the stakes. */
export function staked(): Object3D {
  const g = new Group(), wood = join([[-0.8, -0.5, 0.2], [0.8, -0.5, -0.16], [0.01, 0.93, 0.1]].flatMap(([x, z, lean], i) => [tint(new CylinderGeometry(0.034, 0.022, 0.4, 7, 3).rotateZ(lean).rotateY(i * 2.1).translate(x, 0.14, z), 0x2a2320), tint(new TorusGeometry(0.036, 0.011, 5, 9).rotateX(Math.PI / 2).rotateZ(lean).rotateY(i * 2.1).translate(x + Math.cos(i * 2.1) * -lean * 0.18, 0.32, z), 0x4a4038)]));
  const stakes = new Mesh(wood, matte()); stakes.castShadow = true; g.add(stakes);
  if (ready('shade')) {
    const rig = makeRig('shade'), r = rig.root, to = new Vector3(), from = new Vector3(), a = new Quaternion(), b = new Quaternion(), turn = new Quaternion(); r.rotation.set(-Math.PI / 2, Math.PI, 0, 'XYZ'); r.updateMatrixWorld(true);
    { const h = rig.bone('Hips').getWorldPosition(from).y, z = rig.bone('LeftArm').getWorldPosition(to).z; r.position.set(0, 0.12 - h, -0.4 - z); r.updateMatrixWorld(true); }
    const aim = (bone: string, child: string, x: number, y: number, z: number, roll = 0) => {
      const o = rig.bone(bone); o.updateWorldMatrix(true, true); o.getWorldPosition(from); rig.bone(child).getWorldPosition(to); to.sub(from).normalize(); const way = new Vector3(x, y, z).normalize(); turn.setFromUnitVectors(to, way).premultiply(new Quaternion().setFromAxisAngle(way, roll)); o.getWorldQuaternion(a); o.parent!.getWorldQuaternion(b); o.quaternion.copy(b.invert().multiply(turn).multiply(a)); o.updateWorldMatrix(false, true);
    };
    // He writhes on the ground (23.112): the back lifts off it, and one knee.
    aim('Spine1', 'Spine2', 0.1, 0.22, -1); aim('Chest', 'Neck1', -0.06, -0.12, -1); aim('Neck1', 'Neck2', 0.12, 0.05, -1); aim('Neck2', 'Head', 0.25, 0.1, -1);
    { const h = rig.bone('Head'), axis = new Vector3(0, 0, -1); h.getWorldQuaternion(a); h.parent!.getWorldQuaternion(b); h.quaternion.copy(b.invert().multiply(new Quaternion().setFromAxisAngle(axis, 1.05)).multiply(a)); }
    for (const S of ['Left', 'Right'] as const) {
      const X = Math.sign(rig.bone(`${S}Arm`).getWorldPosition(from).x) || 1, stake = new Vector3(X * 0.8, 0.1, -0.5), at = (n: string) => rig.bone(n).getWorldPosition(new Vector3()), long = (n: string, m: string) => at(n).distanceTo(at(m));
      const reach = (up: string, low: string, end: string, goal: Vector3, pole: Vector3) => { const o = at(up), l1 = long(up, low), l2 = long(low, end), d = goal.clone().sub(o), L = Math.min(d.length(), (l1 + l2) * 0.995), along = (l1 * l1 - l2 * l2 + L * L) / (2 * L), out = Math.sqrt(Math.max(0, l1 * l1 - along * along)); d.normalize(); const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), k = d.clone().multiplyScalar(along).addScaledVector(p, out); aim(up, low, k.x, k.y, k.z); const e = goal.clone().sub(at(low)); aim(low, end, e.x, e.y, e.z); };
      reach(`${S}Arm`, `${S}ForeArm`, `${S}Hand`, stake, new Vector3(0, 0.2, 1)); reach(`${S}Leg`, `${S}Shin`, `${S}Foot`, new Vector3(X * 0.035, X > 0 ? 0.13 : 0.2, 0.86), new Vector3(X * 0.5, 1, 0)); aim(`${S}Foot`, `${S}ToeBase`, -X * 0.25, 0.75, 0.6);
    }
    r.updateMatrixWorld(true); r.traverse(o => { if ((o as Mesh).isMesh) { (o as Mesh).material = once('staked-skin', () => { const k = ((o as Mesh).material as MeshStandardNodeMaterial).clone(), n = normalWorld; k.emissiveNode = (k.map ? texture(k.map, uv()).rgb : vec3(0.3)).mul(vec3(1, 0.66, 0.28)).mul(n.y.max(0).mul(0.9).add(n.x.abs().mul(0.5)).add(0.12)); return k; }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); g.add(r);
  }
  // The light off so much gilding pools where every one of them must step.
  const p = pool(0xffa02c, 6.5, 0.27); p.position.y = 0.05; g.add(p); return g;
}

// --- Ditch 7 ------------------------------------------------------------------
const scales = () => once('scales', () => {
  const k = new MeshStandardNodeMaterial({ roughness: 0.42, metalness: 0.15 });
  const s = geo.x, dart = clock.mul(B.y).add(B.x), hop = floor(dart).add(smoothstep(0.55, 0.95, fract(dart))).mul(B.z);     // lies still, then darts
  const along = hop.add(A.x).mod(80).sub(40), wave = s.mul(5.2).sub(hop.mul(2.4)).sub(clock.mul(0.7)).add(B.x), amp = smoothstep(0, 0.25, s).mul(0.42).add(0.05);
  const rad = smoothstep(0, 0.12, s).mul(smoothstep(1, 0.35, s).mul(0.75).add(0.25)).mul(B.w), head = smoothstep(0.12, 0.05, s).mul(smoothstep(-0.01, 0.03, s)).mul(B.w).mul(1.15), w = rad.max(head);
  const p = vec3(s.mul(-3.8).add(1.9), geo.y.mul(w).mul(0.85).add(w.mul(0.8)).add(smoothstep(0.16, 0, s).mul(sin(clock.mul(0.9).add(B.x)).mul(0.14).add(0.22))), geo.z.mul(w).add(sin(wave).mul(amp)));
  k.positionNode = spin(p, A.w).add(vec3(cos(A.w).mul(along), A.y, sin(A.w).mul(along).negate().add(A.z))); k.normalNode = spunNormal(A.w);
  const band = sin(s.mul(70)).mul(cos(atan(geo.y, geo.z).mul(3)));
  k.colorNode = mix(mix(vec3(0.035, 0.05, 0.04), vec3(0.16, 0.2, 0.1), smoothstep(0, 0.5, band)), vec3(0.24, 0.21, 0.13), smoothstep(-0.2, -0.8, geo.y));
  k.emissiveNode = vec3(1, 0.32, 0.05).mul(smoothstep(0.062, 0.05, s).mul(smoothstep(0.036, 0.046, s)).mul(smoothstep(0.62, 0.78, geo.z.abs())).mul(smoothstep(0, 0.3, geo.y)).mul(3)); return k;
});
/** Serpents that lie like roots, then dart. Origin: middle of the bed. */
export function serpents(rand: () => number): Object3D {
  // The tube runs along x from 0 (head) to 1 (tail); the shader bends it.
  const g = once('snake', () => new CylinderGeometry(1, 1, 1, 8, 44, true).rotateZ(Math.PI / 2).translate(0.5, 0, 0)), a: number[][] = [], b: number[][] = [];
  for (let i = 0; i < 46; i++) { a.push([rand() * 80, 0, (rand() - 0.5) * 26, (rand() < 0.5 ? 0 : Math.PI) + (rand() - 0.5) * 0.16]); b.push([rand() * 9, 0.12 + rand() * 0.2, 2 + rand() * 5, 0.09 + rand() * rand() * 0.2]); }
  return crowd(g, scales(), a, b, [0, 0, 0], 48);
}
/** A knot of them, reared. For stone tops and column feet. */
export function coil(): Object3D {
  const mk = (r: number, turns: number, rear: number, rad: number, ph: number) => {
    const p: Vector3[] = []; for (let i = 0; i <= 34; i++) { const u = i / 34, a = u * turns * 6.283 + ph, k = r * (1 - u * 0.62); p.push(new Vector3(Math.cos(a) * k, rad + u * u * 0.5, Math.sin(a) * k)); }
    const e = p[34]; p.push(new Vector3(e.x * 0.5, e.y + rear * 0.5, e.z * 0.5), new Vector3(0, e.y + rear, -0.12), new Vector3(0, e.y + rear * 1.08, -0.4));
    return join([tint(new TubeGeometry(new CatmullRomCurve3(p), 90, rad, 8), 0x3b4630, 0.6), tint(new SphereGeometry(rad * 1.35, 9, 7).scale(0.95, 0.62, 1.5).translate(0, e.y + rear * 1.08, -0.5), 0x4a5238)]);
  };
  const m = new Mesh(once('coil', () => join([mk(0.75, 2.4, 0.8, 0.1, 1), mk(0.55, 1.7, 0.45, 0.075, 4).translate(0.35, 0.05, 0.3)])), matte()); m.castShadow = true; return m;
}
/** The one who burns to ash and draws together again (24.97-105). A ten second round, or wherever `when` says he is in it: whole to 0.42, ash from 0.6 to 0.72, whole again at 0.9. */
export function phoenix(rand: () => number, when: N = fract(clock.div(10)), key = ''): Object3D {
  const g = new Group(), src = shade({ hip: [0, 0.95, 0], chest: [0, 1.32, 0.03], neck: [0, 1.52, 0], head: [0.02, 1.7, 0.03], arms: [[[-0.2, 1.42, 0], [-0.34, 1.62, -0.05], [-0.2, 1.88, -0.08]], [[0.2, 1.42, 0], [0.4, 1.55, 0], [0.3, 1.84, -0.1]]], legs: [[[-0.1, 0.92, 0], [-0.14, 0.5, -0.08], [-0.16, 0.03, 0.05]], [[0.1, 0.92, 0], [0.18, 0.5, 0.02], [0.22, 0.03, 0.16]]] });
  const sm = new MeshSurfaceSampler(new Mesh(src)) as N; sm.setRandomGenerator?.(rand); sm.build(); const p = new Vector3(), a: number[][] = [], b: number[][] = [];
  for (let i = 0; i < 1100; i++) { sm.sample(p); const r = 0.75 * Math.sqrt(rand()), t = rand() * 6.283; a.push([p.x, p.y, p.z, rand()]); b.push([Math.cos(t) * r, 0.02 + (0.75 - r) * 0.42 * rand(), Math.sin(t) * r, rand() * 6.28]); }
  const m = once('ash' + key, () => {
    const k = new MeshStandardNodeMaterial({ roughness: 1 }), c = when;
    const fall = smoothstep(0.42, 0.52, c.sub(A.y.mul(0.05)).sub(A.w.mul(0.05)).add(0.05)), rise = smoothstep(0.72, 0.9, c.sub(A.w.mul(0.06))), down = fall.mul(rise.oneMinus()), air = down.mul(down.oneMinus()).mul(4);
    const drift = vec3(sin(B.w.add(clock)).mul(0.35), A.w.mul(0.5), cos(B.w.mul(2).add(clock)).mul(0.35)).mul(air), burn = smoothstep(0.26, 0.42, c.add(A.w.mul(0.04))).mul(smoothstep(0.66, 0.5, c)).add(air.mul(0.8));
    k.positionNode = spin(geo.mul(down.mul(0.3).add(0.85).mul(key ? 0.6 : 1)), B.w).add(mix(A.xyz, B.xyz, down)).add(drift);
    k.colorNode = mix(vec3(0.3, 0.25, 0.22), vec3(0.1, 0.095, 0.1), down); k.emissiveNode = vec3(1, 0.34, 0.06).mul(burn.mul(A.w.mul(1.6).add(0.5))); return k;
  });
  g.add(crowd(new IcosahedronGeometry(0.036, 0), m, a, b, [0, 1, 0], 2.5));
  g.add(new Mesh(once('ash-tear', () => teardrop(0.6, 2.4, 14)), once('ash-fire' + key, () => { const k = new MeshBasicNodeMaterial(), h = geo.y.div(2.4), c = when; flameLook(k, h, num(0), 0.45); k.positionNode = lick(geo.mul(smoothstep(0.28, 0.4, c).mul(smoothstep(0.58, 0.5, c))), h, num(0), num(0.16)); return k; }))); return g;
}
/** Those who run with hands bound behind them (24.92-96). A = [start, lane, direction, gait]. */
export function runners(rand: () => number): Object3D {
  const body = shade({ hip: [0, 0.92, 0], chest: [0, 1.28, -0.16], neck: [0, 1.46, -0.24], head: [0, 1.6, -0.3], arms: [[[-0.19, 1.36, -0.16], [-0.27, 1.12, 0.12], [-0.05, 0.98, 0.2]], [[0.19, 1.36, -0.16], [0.27, 1.12, 0.12], [0.05, 0.98, 0.2]]], legs: [[[-0.1, 0.9, 0], [-0.12, 0.52, -0.1], [-0.12, 0.06, 0]], [[0.1, 0.9, 0], [0.12, 0.52, -0.1], [0.12, 0.06, 0]]] }, 0x6d625a);
  const bind = tint(new TorusGeometry(0.21, 0.045, 6, 16).rotateX(1.3).translate(0, 1.02, 0.02), 0x2c3a24), a: number[][] = []; for (let i = 0; i < 16; i++) a.push([rand() * 84, (rand() - 0.5) * 24, rand() < 0.5 ? 1 : -1, rand() * 6.28]);
  return crowd(join([body, bind]), once('runner', () => { const k = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.9 }), x = clock.mul(2.6).add(A.x).mod(84).sub(42), s = sin(clock.mul(7).add(A.w)), low = smoothstep(0.95, 0.1, geo.y), q = vec3(geo.x, geo.y.add(s.abs().mul(0.07)), geo.z.add(select(geo.x.greaterThan(0), s, s.negate()).mul(low).mul(0.5))), yaw = A.z.mul(-Math.PI / 2); k.positionNode = spin(q, yaw).add(vec3(x.mul(A.z), 0, A.y)); k.normalNode = spunNormal(yaw); return k; }), a, null, [0, 0, 0], 48);
}
export const darkness = (): Object3D => { const g = new Group(); [[0.25, 1], [0.8, 1], [1.6, 0.85], [2.7, 0.75], [4.2, 0.6], [6.2, 0.45]].forEach(([y, d], i) => { const m = vapour('dark' + i, 0x05070a, 100, 30, d, { scale: 0.16 }); m.position.y = y; g.add(m); }); return g; };

// --- Ditch 8 ------------------------------------------------------------------
/** The valley of flames, "as many" as the glow-worms (26.25-33). Origin: middle of the bed. A = [start, lane, speed, phase], B.x = height. */
export function fireflies(rand: () => number): Object3D {
  const g = new Group(), L = 170, a: number[][] = [], b: number[][] = [];
  for (let i = 0; i < 380; i++) { a.push([rand() * L, (rand() - 0.5) * 25, (rand() < 0.5 ? 1 : -1) * (0.35 + rand() * 0.6), rand() * 6.28]); b.push([0.8 + rand() * 0.75, 0, 0, 0]); }
  const path = () => vec3(clock.mul(A.z).add(A.x).mod(L).sub(L / 2), 0, sin(clock.mul(0.21).add(A.w)).mul(1.1).add(A.y));
  g.add(crowd(teardrop(0.42, 2.1, 7), once('fly', () => { const k = new MeshBasicNodeMaterial(), h = geo.y.div(2); flameLook(k, h, A.w); k.positionNode = lick(geo, h, A.w, num(0.2)).mul(B.x).add(path()); return k; }), a, b, [0, 1, 0], 118));
  const pools = crowd(new PlaneGeometry(5, 5).rotateX(-Math.PI / 2), once('fly-pool', () => { const src = poolLook(0xff6a1c, 0.3), k = src.clone(); k.colorNode = src.colorNode; k.opacityNode = src.opacityNode; k.positionNode = geo.mul(sin(clock.mul(5).add(A.w)).mul(0.08).add(1)).add(path()).add(vec3(0, 0.06, 0)); return k; }), a, b, [0, 1, 0], 118); pools.renderOrder = 1; g.add(pools); return g;
}
const tongue = (ph: number, r: number, h: number, lean: number, hot = 1, wave?: N): Mesh => { const make = () => { const k = new MeshBasicNodeMaterial(), u = geo.y.div(h); flameLook(k, u, num(ph), hot); const p = lick(geo, u, num(ph), wave ? wave.mul(r) : num(r * 0.55)); k.positionNode = p.add(vec3(u.mul(u).mul(lean), 0, 0)); return k; }; const m = new Mesh(teardrop(r, h, 28), wave ? make() : once(`tongue${ph}|${r}|${h}|${lean}|${hot}`, make)); m.renderOrder = 3; return m; };
/** How hard a speaking flame waves in each shot of its scene; `rest` at any other time. Nothing here depends on play. */
const speaks = (o: Object3D, wave: N, id: string, rest: number, shots: number[]) => { o.userData.tick = ((_t, dt, _s, scene) => { const to = scene?.id === id ? shots[scene.shot] ?? rest : rest; wave.value += (to - wave.value) * Math.min(1, dt * 4); }) satisfies Tick; };
/** One flame with a soul in it: bright core, dim mantle, light at its foot. */
export function flame(): Object3D { const g = new Group(), p = pool(0xff7a24, 6, 0.55); p.position.y = 0.06; g.add(tongue(1, 0.42, 2.3, 0.1), tongue(2.2, 0.2, 1.4, 0, 1.4), p); return g; }
/** Guido's flame. It says it would stand still if it thought we could carry word back, and does; then it talks (27.58-66). */
export function lonely(scene = 'malebolge-guido'): Object3D { const g = new Group(), w = uniform(0.35) as N, p = pool(0xff7a24, 6, 0.55); p.position.y = 0.06; g.add(tongue(1, 0.42, 2.5, 0.05, 1, w), tongue(2.2, 0.2, 1.5, 0, 1.4, w), p); speaks(g, w, scene, 0.35, [0.02, 1.7, 0.35]); return g; }
/** Ulysses and Diomed: "so cleft / At top" (26.52-53). The greater horn stands over the lesser. */
export function horned(): Object3D {
  const g = new Group(), big = tongue(3, 0.62, 4.6, -0.75, 1.1), small = tongue(5.1, 0.5, 3.1, 0.85), p = pool(0xff7a24, 11, 0.55); big.position.x = -0.22; small.position.x = 0.26; p.position.y = 0.06; g.add(big, small, tongue(7, 0.4, 1.7, 0, 1.5), p); return g;
}
