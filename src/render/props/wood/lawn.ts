import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Vector3, type Object3D } from 'three/webgpu';
import { attribute, cameraPosition, color, float, mix, normalWorld, positionLocal, positionWorld, sin, smoothstep, time, uniform, uv, vec3 } from 'three/tsl';
import type { OnScreen } from '../types.ts';
import { FLOWER, HER, LADIES, LAWN } from '../../../story/wood/canto2.ts';
import { Beatrice } from './beatrice.ts';
import { fbm } from './geo.ts';
import { loadKit } from './kit.ts';

const ease = (u: number) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
/** Where her light falls and how far it has spread over the grass; how sure it is, for it trembles when she weeps. */
const LIGHT = { at: uniform(new Vector3()), wide: uniform(0), power: uniform(1), open: uniform(0) };

/** Lucy: a woman under a long veil (beatrice.glb), seen only as the light she is made of: she is brightest at the breast, and the folds are what is left of shape. Her face is under the veil, and nobody sees it. */
function lady() {
  const TALL = 1.75, g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(9, 3)); g.setAttribute('normal', new Float32BufferAttribute(9, 3)); g.setAttribute('fold', new Float32BufferAttribute(3, 1)); // One empty triangle, until she is fetched.
  const form = uniform(1), m = new MeshBasicNodeMaterial({ fog: false, transparent: true }), h = positionLocal.y.div(TALL), sway = float(1).sub(h).pow(2), to = cameraPosition.sub(positionWorld).normalize(), face = normalWorld.dot(to).abs(), fo = attribute<'float'>('fold', 'float');
  m.positionNode = positionLocal.add(vec3(sin(time.mul(0.9).add(positionLocal.y.mul(3)).add(positionLocal.z.mul(4))).mul(0.03), 0, sin(time.mul(0.7).add(positionLocal.x.mul(5))).mul(0.03)).mul(sway));
  const heart = smoothstep(0.62, 0, h.sub(0.78).abs()), shape = normalWorld.y.mul(0.22).add(normalWorld.x.mul(0.2)).add(0.62).add(fo.mul(0.42));
  m.colorNode = mix(color(0xffc98a), color(0xfff3dc), heart).mul(shape.clamp(0.12, 1.4)).mul(heart.mul(1.15).add(0.5)).mul(mix(float(1.25), float(0.85), face)).mul(LIGHT.power);
  /* The hem is lost in the grass, and all of her can be lost in the light. */ m.opacityNode = smoothstep(0.02, 0.2, h).mul(form); const o = new Mesh(g, m); o.userData.form = form; return o;
}
/** How far each point of the cloth stands out of its neighbours or lies in behind them, from -1 to 1: the depth of a fold, which no lamp is there to show. */
function folds(g: BufferGeometry) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.index!, N = p.count; let v = new Float32Array(N);
  const near: Set<number>[] = Array.from({ length: N }, () => new Set()); for (let i = 0; i < ix.count; i += 3) for (let k = 0; k < 3; k++) { const a = ix.getX(i + k), b = ix.getX(i + (k + 1) % 3); near[a].add(b); near[b].add(a); }
  for (let i = 0; i < N; i++) { let s = 0, l = 0; for (const q of near[i]) { const x = p.getX(i) - p.getX(q), y = p.getY(i) - p.getY(q), z = p.getZ(i) - p.getZ(q); s += x * n.getX(i) + y * n.getY(i) + z * n.getZ(i); l += Math.hypot(x, y, z); } v[i] = l ? s / l : 0; }
  for (let r = 0; r < 3; r++) v = v.map((x, i) => { let s = x, k = 1; for (const q of near[i]) { s += v[q]; k++; } return s / k; });
  g.setAttribute('fold', new Float32BufferAttribute(v.map(x => Math.max(-1, Math.min(1, x * 5))), 1)); return g;
}
/** Air that has caught her light. */
function halo(size: number, k: number) {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }), d = uv().sub(0.5).length().mul(2); m.colorNode = color(0xffdfae); m.opacityNode = float(1).sub(d).max(0).pow(2.4).mul(k).mul(LIGHT.power); const o = new Mesh(new PlaneGeometry(size, size), m); o.renderOrder = 5; return o;
}
/** Thirteen hundred years of one grey, until she stands on it. */
const greened = (k: number) => { const d = positionWorld.xz.sub(LIGHT.at.xz).length(), n = sin(positionWorld.x.mul(1.9)).add(sin(positionWorld.z.mul(2.3).add(1))).mul(0.35), on = smoothstep(LIGHT.wide.add(0.9), LIGHT.wide.sub(0.9), d.add(n)), near = smoothstep(9, 0.5, d).mul(LIGHT.power); return { on, near: near.mul(k) }; };
function meadow(rand: () => number) {
  const g = new Group(), R = 70, S = 90, p: number[] = [], ix: number[] = [], high = (x: number, z: number) => fbm(x * 0.08, 3, z * 0.08) * 0.5 * Math.min(1, Math.max(0, Math.hypot(x, z) - 4) / 8);
  for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) { const x = (i / S * 2 - 1) * R, z = (j / S * 2 - 1) * R; p.push(x, high(x, z) - 0.02, z); } for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals(); const e = greened(0.5), m = new MeshStandardNodeMaterial({ roughness: 1 }); m.colorNode = mix(color(0x3a3b3b), color(0x2f4a1c), e.on); m.emissiveNode = color(0xffcf8c).mul(e.near).mul(0.12); const floor = new Mesh(q, m); floor.receiveShadow = true; g.add(floor);
  // Blades: seven to a tuft, bent all one way as if by a wind that stopped.
  const v: number[] = [], t: number[] = []; for (let b = 0; b < 7; b++) { const a = b * 2.4, x = Math.cos(a) * 0.05 * (b % 3), z = Math.sin(a) * 0.05 * (b % 3), l = 0.16 + (b % 4) * 0.045, cx = Math.cos(a) * 0.009, cz = Math.sin(a) * 0.009, bx = 0.05 + Math.cos(a) * 0.05, bz = Math.sin(a) * 0.06; const P = [[x - cx, 0, z - cz], [x + cx, 0, z + cz], [x + bx * 0.35 - cx * 0.7, l * 0.6, z + bz * 0.35 - cz * 0.7], [x + bx * 0.35 + cx * 0.7, l * 0.6, z + bz * 0.35 + cz * 0.7], [x + bx, l, z + bz]]; for (const i of [0, 1, 2, 2, 1, 3, 2, 3, 4]) { v.push(...P[i]); t.push(P[i][1] / 0.3); } }
  const tuft = new BufferGeometry(); tuft.setAttribute('position', new Float32BufferAttribute(v, 3)); tuft.setAttribute('tip', new Float32BufferAttribute(t, 1)); tuft.setAttribute('normal', new Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const gm = new MeshStandardNodeMaterial({ roughness: 0.9, side: DoubleSide }), ge = greened(1), tip = attribute<'float'>('tip', 'float'); gm.colorNode = mix(color(0x4b4d4c), color(0x4f7d28), ge.on).mul(tip.mul(0.9).add(0.35)); gm.emissiveNode = mix(color(0x9a917f), color(0xb9c06a), ge.on).mul(ge.near).mul(tip).mul(0.34);
  const n = 9000, im = new InstancedMesh(tuft, gm, n), M = new Matrix4(), T = new Matrix4(); for (let i = 0; i < n; i++) { const r = 13 * Math.sqrt(rand()) * (i % 5 ? 1 : 1.7), a = rand() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.7 + rand() * 0.8; M.makeRotationY((rand() - 0.5) * 2.2); M.scale(new Vector3(s, s * (0.8 + rand() * 0.6), s)); T.makeTranslation(x, high(x, z) - 0.02, z); im.setMatrixAt(i, T.multiply(M)); } im.frustumCulled = false; g.add(im); return g;
}
/** Six white petals that were shut by the cold. */
function flower() {
  const g = new Group(), stem = new MeshStandardNodeMaterial({ color: 0x3d5a2a, roughness: 0.8, side: DoubleSide }), white = new MeshStandardNodeMaterial({ roughness: 0.55, side: DoubleSide }), v: number[] = [], w: number[] = [], ix: number[] = [], N = 6, L = 10, A = 6;
  for (let k = 0; k < N; k++) { const o = v.length / 3, a = k / N * 6.283; for (let j = 0; j <= L; j++) for (let i = 0; i <= A; i++) { const t = j / L, s = i / A * 2 - 1, wide = Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1)) * 0.017; v.push(s * wide, t, a); w.push(t, s * s * 0.006); } for (let j = 0; j < L; j++) for (let i = 0; i < A; i++) { const p = o + j * (A + 1) + i, q = p + A + 1; ix.push(p, q, p + 1, q, q + 1, p + 1); } }
  const b = new BufferGeometry(); b.setAttribute('position', new Float32BufferAttribute(v, 3)); b.setAttribute('leaf', new Float32BufferAttribute(w, 2)); b.setAttribute('normal', new Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); b.setIndex(ix);
  // Each petal is bent outward along its own length as the flower opens.
  const at = attribute<'vec3'>('position', 'vec3'), leaf = attribute<'vec2'>('leaf', 'vec2'), t = at.y, bend = mix(float(0.12), float(1.25), LIGHT.open), th = t.mul(bend).add(LIGHT.open.mul(0.25)), r = th.sin().mul(t).mul(0.052).add(0.003).add(leaf.y), y = th.mul(0.8).cos().mul(t).mul(0.055), c = at.z.cos(), s = at.z.sin(); white.positionNode = vec3(c.mul(r).sub(s.mul(at.x)), y, s.mul(r).add(c.mul(at.x))); white.colorNode = mix(color(0xd9c9a0), color(0xf6f1e6), smoothstep(0, 0.35, t)); white.emissiveNode = color(0xfff2dc).mul(LIGHT.open.mul(0.3).add(0.04)); const cup = new Mesh(b, white); cup.frustumCulled = false; cup.name = 'cup';
  const sv: number[] = [], si: number[] = []; for (let j = 0; j <= 8; j++) for (let i = 0; i <= 5; i++) { const u = j / 8, a = i / 5 * 6.283; sv.push(Math.cos(a) * 0.0032 + Math.sin(u * 1.6) * 0.03, u * 0.19, Math.sin(a) * 0.0032); } for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) { const p = j * 6 + i, q = p + 6; si.push(p, p + 1, q, q, p + 1, q + 1); } for (const a of [0.6, 2.9, 4.6]) { const o = sv.length / 3; sv.push(0, 0, 0, Math.cos(a) * 0.07 - Math.sin(a) * 0.01, 0.07, Math.sin(a) * 0.07 + Math.cos(a) * 0.01, Math.cos(a) * 0.07 + Math.sin(a) * 0.01, 0.07, Math.sin(a) * 0.07 - Math.cos(a) * 0.01, Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15); si.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const sg = new BufferGeometry(); sg.setAttribute('position', new Float32BufferAttribute(sv, 3)); sg.setIndex(si); sg.computeVertexNormals(); const st = new Mesh(sg, stem); st.castShadow = true; g.add(st, cup); cup.position.set(0.03, 0.19, 0); return g;
}

/** The two things Canto 2 needs that the wood has not: the place she came down to, and one flower. */
export class Lawn {
  readonly root = new Group(); private field: Object3D; private she = new Beatrice(); private second = lady(); private airs = [halo(5.5, 0.5), halo(2.2, 0.35), halo(3.4, 0.4)]; private bloom = flower(); private cut = -1; private him = new Vector3(LAWN.x, LAWN.y + 1.62, LAWN.z);
  constructor(rand: () => number) { this.field = meadow(rand); this.field.position.set(LAWN.x, LAWN.y, LAWN.z); this.bloom.position.set(FLOWER.x, FLOWER.y, FLOWER.z); this.root.add(this.field, this.she.root, this.second, ...this.airs, this.bloom); this.tick(0, 0, null, new Vector3()); 
    /* Lucy is only light, and no one sees her face. */ void loadKit().then(k => { const g = k.shapes.get('lady'); if (g) this.second.geometry = folds(g); }); }
  /** The second light comes to stand by the first from the shot in which Beatrice names it. */
  tick(t: number, dt: number, scene: OnScreen | null, cam: Vector3) {
    const n = (scene?.shot ?? 0) + (scene?.id === 'wood.ladies' ? LADIES : 0), on = (scene?.id === 'wood.errand' || scene?.id === 'wood.ladies') && n !== 13 && n !== 15, u = scene?.u ?? 0, two = on && n === 12; for (const o of [this.field, this.she.root, this.airs[0], this.airs[1]]) o.visible = on; this.second.visible = this.airs[2].visible = two;
    this.bloom.visible = scene?.id === 'wood.answer' && n > 1; LIGHT.open.value = n < 3 ? 0 : n > 3 ? 1 : ease((u - 0.25) / 0.5); if (!on) return;
    const come = n ? 1 : ease((u - 0.42) / 0.4), weeps = n === 14 ? ease((u - 0.2) / 0.35) : 0, x = LAWN.x + HER.x, y = LAWN.y, fall = (1 - come) * 7, z = LAWN.z + HER.z; LIGHT.power.value = come * (1 + 0.04 * Math.sin(t * 1.7) + weeps * 0.16 * Math.sin(t * 9) * Math.sin(t * 5.3)); LIGHT.at.value.set(x, 0, z); LIGHT.wide.value = n ? 3.6 + Math.min(n, 8) * 0.5 : come * 3.6;
    /* She faces Virgil, and at the end turns from him to her own left, so that the tears are seen by us and not by him. */ const key = scene?.said?.who === 'Beatrice' ? scene.said.key : '', now = this.cut !== Math.floor(n * 1e3) || dt > 0.2, R = this.she.root; this.cut = Math.floor(n * 1e3);
    R.position.set(x, y - 0.045, z); R.rotation.y = Math.PI / 2 + 0.27 + weeps * 0.55; R.visible = come > 0.8; if (now) this.she.light(cam, n === 14 ? 1 : -1); // A light comes down, and then somebody is standing in it.
    this.she.tick(dt, { turn: weeps * 0.7, bow: weeps * 0.16 + (key === '2.64.65.beatrice' ? 0.1 : 0), mood: n === 14 || key === '2.61.63.beatrice' || key === '2.64.65.beatrice' ? 'sorrow' : 'love', said: key ? scene!.said : null, eyes: weeps > 0.05 ? null : this.him, weeps: n === 14 ? ease((u - 0.1) / 0.8) : 0, glow: LIGHT.power.value * (1 + 7 * (1 - ease((come - 0.8) / 0.2))) }, now);
    this.airs[0].position.set(x, y + 1.2 + fall, z); this.airs[1].position.set(x, y + 1.45 + fall, z); const v = two ? ease(u / 0.35) : 0; this.second.position.set(x + 1.3, LAWN.y, z - 1.1); this.second.userData.form.value = ease((v - 0.8) / 0.2); if (v <= 0.8) this.second.visible = false; this.second.rotation.y = 1.9; this.airs[2].position.copy(this.second.position).y += 1.3 + (1 - v) * 9; /* Her own light stands behind her: air that shines before a face hides it. */ for (const a of this.airs) { a.lookAt(cam); a.translateZ(-0.7); }
  }
}
