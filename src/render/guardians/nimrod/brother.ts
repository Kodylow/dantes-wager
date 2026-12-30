import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, TorusGeometry, Vector3, Vector4, type BufferAttribute } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Nimrod } from '../../../sim/guardians/nimrod.ts';
import { K } from '../../../sim/guardians/nimrod.ts';
import { N as PLAN } from '../../../sim/guardians/nimrod/plan.ts';
import { mx_noise_float } from '../../noise.ts';
import type { NimrodPart } from '../nimrod.ts';
import { fetchFar } from './body-head.ts';
import { Bones, fetchKing, type King } from './body-rig.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const { cos, dot, float, Fn, mix, normalGeometry, normalView, positionGeometry, positionViewDirection, pow, sin, smoothstep, transformNormalToView, uniform, varying, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>;

const BIG = 1.65;
/** Ephialtes, "far more fierce and large", "Behind the right arm, and in front the other, / With chains, that held him so begirt about / From the neck down, that on the part uncovered / It wound itself as far as the fifth gyre" (31.84-90). He is the great dark shape of Nimrod's own sculpture, set once and never bent again: only wrung, chain and all, when he shakes himself. He gets no arm free. */
function bound(k: King, face: BufferGeometry): { man: BufferGeometry; chain: BufferGeometry } {
  const b = new Bones(k), q = new Quaternion(), X = new Vector3(), way = (n: string, x: number, y: number, z: number) => dirs.set(b.id(n), new Vector3(x, y, z).normalize()), dirs = new Map<number, Vector3>();
  way('LeftArm', 0.3, -0.94, 0.2); way('LeftForeArm', -0.88, 0.08, 0.5); way('RightArm', -0.34, -0.9, -0.3); way('RightForeArm', 0.84, -0.06, -0.55); way('Head', 0, 0, 0);
  const turn = k.names.map(() => new Quaternion()), T = new Matrix4(); for (let i = 0; i < k.names.length; i++) { const p = k.parent[i], d = dirs.get(i); if (p >= 0) turn[i].copy(turn[p]); if (d && d.lengthSq() > 0.1) turn[i].copy(q.setFromUnitVectors(X.set(k.names[i].startsWith('Left') ? 1 : -1, 0, 0), d)); if (k.names[i] === 'Head') turn[i].setFromAxisAngle(X.set(1, 0, 0), 0.3); const at = p < 0 ? k.rest[i].clone() : k.rest[i].clone().sub(k.rest[p]).applyMatrix4(b.m[p]); b.m[i].makeRotationFromQuaternion(turn[i]).setPosition(at); } b.bake(); void T;
  const S = k.mesh.get('shade')!, P = S.getAttribute('position') as BufferAttribute, O = S.getAttribute('normal') as BufferAttribute, J = S.getAttribute('kJoint') as BufferAttribute, W = S.getAttribute('kWeight') as BufferAttribute, p = new Float32Array(P.count * 3), o = new Float32Array(P.count * 3), v = new Vector3(), a = new Vector3();
  for (let i = 0; i < P.count; i++) { a.set(0, 0, 0); X.set(0, 0, 0); for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j); if (!w) continue; const m = b.skin[J.getComponent(i, j)]; a.addScaledVector(v.fromBufferAttribute(P, i).applyMatrix4(m), w); X.addScaledVector(v.fromBufferAttribute(O, i).transformDirection(m), w); } a.toArray(p, i * 3); X.normalize().toArray(o, i * 3); }
  const bare = new BufferGeometry(); bare.setAttribute('position', new Float32BufferAttribute(p, 3)); bare.setAttribute('normal', new Float32BufferAttribute(o, 3)); bare.setIndex(S.index); const h = face.clone(); h.deleteAttribute('uv'); h.applyMatrix4(b.skin[b.id('Head')]); const man = mergeGeometries([bare, h])!;
  // How far out he goes at each height and in each direction: the chain lies on that.
  const A = 40, H = 26, reach = new Float32Array(A * H), bin = (x: number, y: number, z: number) => [Math.floor((Math.atan2(x, z) / (Math.PI * 2) + 1) * A) % A, Math.floor(y + 4)]; for (let i = 0; i < p.length; i += 3) { const [t, h] = bin(p[i], p[i + 1], p[i + 2]); if (h >= 0 && h < H) reach[h * A + t] = Math.max(reach[h * A + t], Math.hypot(p[i], p[i + 2])); }
  const far = (t: number, y: number) => { let r = 0; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const h = Math.floor(y + 4) + j; if (h >= 0 && h < H) r = Math.max(r, reach[h * A + (Math.floor((t / (Math.PI * 2) + 1) * A) + i + A * 8) % A]); } return Math.max(5, r); };
  const link = new TorusGeometry(0.95, 0.27, 4, 7), links: BufferGeometry[] = [], pts: Vector3[] = [], L = 620; for (let i = 0; i <= L; i++) { const u = i / L, t = u * 5 * Math.PI * 2, y = 16.6 - 15.4 * u + 1.1 * Math.sin(t + 0.6); let r = 0; for (let j = -3; j <= 3; j++) r += far(t + j * 0.09, y) / 7; r += 0.15; pts.push(new Vector3(Math.sin(t) * r, y, Math.cos(t) * r)); }
  let run = 0, n = 0; const m = new Matrix4(), t = new Vector3(), up = new Vector3(), side = new Vector3(); for (let i = 1; i < pts.length; i++) { run += pts[i].distanceTo(pts[i - 1]); if (run < 1.5) continue; run = 0; t.subVectors(pts[i], pts[i - 1]).normalize(); up.set(pts[i].x, 0, pts[i].z).normalize(); side.crossVectors(t, up).normalize(); up.crossVectors(side, t); if (n++ % 2) { const s = side.clone(); side.copy(up); up.copy(s).negate(); } m.makeBasis(t.clone().multiplyScalar(1.2), side.clone().multiplyScalar(0.85), up).setPosition(pts[i]); links.push(link.clone().applyMatrix4(m)); }
  const chain = mergeGeometries(links.map(g => { g.deleteAttribute('uv'); return g; }))!; return { man, chain };
}

/** Ephialtes in the fog beside the court, and the stones that his shaking brings down on it. */
export function nimrodBrother(g: Nimrod): NimrodPart {
  const root = new Group(), body = new Group(), wrung = new Vector4(), w = uniform(wrung) as N, awake = uniform(0) as N, meshes: Mesh[] = []; root.name = 'nimrod-brother'; let over = false, clock = 0, force = 0;
  const stuff = (iron: boolean) => {
    const m = new MeshStandardNodeMaterial({ roughness: iron ? 0.6 : 0.95, metalness: iron ? 0.5 : 0, fog: false }), n = varying(vec3(0, 1, 0)) as N, P = varying(positionGeometry) as N, turned = (q: N, a: N): N => { const c = cos(a), s = sin(a); return vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s))); };
    m.positionNode = Fn(() => { const p = (positionGeometry as N).toVar(), k = smoothstep(-2, 20, p.y).toVar(), a = w.x.mul(k); n.assign(turned(normalGeometry, a)); return turned(p, a).add(vec3(w.y.mul(k), w.z.mul(k), w.w.mul(k).mul(k))); })();
    const slow = mx_noise_float(P.mul(iron ? 1.4 : 0.35)).mul(0.5).add(0.5); m.normalNode = transformNormalToView(n.normalize()); m.colorNode = mix(vec3(0.006, 0.006, 0.007), iron ? vec3(0.06, 0.052, 0.045) : vec3(0.022, 0.019, 0.018), slow);
    // The mist is paler than he is: a black shape in it that sinks away towards the waist. The ice behind him has his edges.
    m.emissiveNode = mix(vec3(0.045, 0.055, 0.07), vec3(0.004, 0.005, 0.007), smoothstep(-3, 15, P.y)).add(vec3(0.06, 0.08, 0.105).mul(pow(float(1).sub(dot(normalView, positionViewDirection).abs()), 4)).mul(smoothstep(-4, 16, P.y)).mul(iron ? 0.9 : 0.6).mul(awake.mul(2.2).add(1))); return m;
  };
  const B = PLAN.brother; body.position.set(B.p.x, B.p.y, B.p.z); body.rotation.y = B.yaw; body.scale.setScalar(BIG); root.add(body);
  void Promise.all([fetchKing(), fetchFar()]).then(([k, face]) => { if (over) return; const { man, chain } = bound(k, face); for (const [geo, iron] of [[man, false], [chain, true]] as const) { const m = new Mesh(geo, stuff(iron)); m.name = iron ? 'ephialtes-chain' : 'ephialtes'; m.frustumCulled = false; meshes.push(m); body.add(m); } }).catch(e => console.error('Ephialtes could not be made', e));

  // What falls: blocks off the rim. They are drawn from the first frame on, very small and under the floor, so that no blow has to wait for a shader.
  const rock = mergeVertices((() => { const q = new IcosahedronGeometry(1, 7); q.deleteAttribute('normal'); q.deleteAttribute('uv'); return q; })(), 1e-4), rp = rock.attributes.position, flat = [[0.8, 0.5, 0.33, 0.72], [-0.7, 0.3, 0.65, 0.7], [0.1, -0.95, 0.3, 0.6], [-0.2, 0.85, -0.5, 0.74], [0.35, 0.1, -0.93, 0.68], [-0.9, -0.35, -0.25, 0.76], [0.55, -0.4, 0.73, 0.78]], wave = (x: number, y: number, z: number) => Math.sin(x * 3.1 + y * 1.7) * Math.sin(y * 3.7 - z * 2.3) * Math.sin(z * 2.9 + x * 1.1);
  for (let i = 0; i < rp.count; i++) { const v = new Vector3().fromBufferAttribute(rp, i); for (const [a, b, c, d] of flat) { const l = Math.hypot(a, b, c), k = (v.x * a + v.y * b + v.z * c) / l - d; if (k > 0) v.addScaledVector(new Vector3(a / l, b / l, c / l), -k * 0.94); } v.multiplyScalar(1 + 0.1 * wave(v.x * 1.6, v.y * 1.6, v.z * 1.6) + 0.035 * wave(v.x * 5, v.y * 5 + 2, v.z * 5)); rp.setXYZ(i, v.x * 1.25, v.y * 0.95, v.z); } rock.computeVertexNormals();
  const rm = new MeshStandardNodeMaterial({ roughness: 0.96 }), RP = positionGeometry as N, grain = mx_noise_float(RP.mul(9)).mul(0.5).add(0.5); rm.colorNode = mix(vec3(0.035, 0.028, 0.026), vec3(0.16, 0.115, 0.09), grain).mul(mx_noise_float(RP.mul(2.3)).mul(0.35).add(0.8)); const rocks = new InstancedMesh(rock, rm, K.shake.stones); rocks.name = 'nimrod-rubble'; rocks.castShadow = true; rocks.receiveShadow = true; rocks.frustumCulled = false; rocks.instanceMatrix.setUsage(DynamicDrawUsage); root.add(rocks);
  const M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), S = new Vector3(), ax = new Vector3();
  return {
    root,
    update(_sim, dt) {
      clock += dt; const q = g.shake, to = q ? q.t < 0.25 ? q.t * 4 : q.t < 2.3 ? 1 : Math.max(0, 1 - (q.t - 2.3)) : 0; force += (to - force) * (1 - Math.exp(-dt * 7)); (awake as { value: number }).value = force;
      // Slow and huge at rest; and then he wrenches against it, left, right, and up.
      const heave = Math.sin(clock * 5.2) * 0.62 + Math.sin(clock * 8.3 + 1) * 0.38, jar = Math.sin(clock * 47) * 0.05; wrung.set(0.04 * Math.sin(clock * 0.31) + force * (0.34 * heave + jar), 0.3 * Math.sin(clock * 0.23) + force * 1.9 * Math.sin(clock * 4.1 + 0.7), 0.25 * Math.sin(clock * 0.8) + force * (0.9 * Math.abs(heave) + jar * 4), 0.4 * Math.sin(clock * 0.27) + force * 2.2 * Math.sin(clock * 3.3));
      for (let i = 0; i < K.shake.stones; i++) {
        const s = q?.stones[i], left = s ? s.land - q!.t : 9; if (!s || s.down || left > 1.15) { M.makeScale(0.001, 0.001, 0.001).setPosition(0, -40, 0); rocks.setMatrixAt(i, M); continue; }
        // Thrown off the rim on his side; it comes the last of the way almost straight down.
        const h = left * 30 + 9 * left * left, big = 1.5 + 0.35 * ((i * 7) % 3); P.set(s.p.x + B.p.x * 0.05 * left, 0.6 + h, s.p.z + B.p.z * 0.1 * left - 5 * left); Q.setFromAxisAngle(ax.set(Math.sin(i * 2.1), 0.5, Math.cos(i * 1.7)).normalize(), left * (4 + i) + i); M.compose(P, Q, S.setScalar(big)); rocks.setMatrixAt(i, M);
      }
      rocks.instanceMatrix.needsUpdate = true; rocks.visible = clock < 1 || !!q;
    },
    dispose() { over = true; for (const m of [...meshes, rocks]) { m.geometry.dispose(); (m.material as MeshStandardNodeMaterial).dispose(); } rocks.dispose(); },
  };
}
