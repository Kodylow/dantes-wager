/**
 * "People were there with solemn eyes and slow, of great authority in their countenance" (4.112). Carved saints and one seated philosopher, scanned,
 * their colours taken off: what is left is the bearing. None of them turns to look at you.
 */
import { BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, type Texture } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tsl } from '../../post/nodes.ts';
import { mx_noise_float } from '../../noise.ts';
import { DAIS, H, pol, SEAT } from '../../../levels/limbo/castle.ts';
import type { Tick } from '../types.ts';
import { byFire, CASTS, guessed, model, place, tex } from './place.ts';
import type { Rand } from './mass.ts';
const { cameraPosition, dot, interleavedGradientNoise, screenCoordinate, float, instanceIndex, mix, normalMap, normalView, positionGeometry, positionLocal, positionViewDirection, positionWorld, sin, smoothstep, sqrt, texture, time, uv, vec3 } = tsl;

export type Who = 'homer' | 'horace' | 'ovid' | 'lucan' | 'queen' | 'master' | 'vestal';
export const WHO: Who[] = ['homer', 'horace', 'ovid', 'lucan', 'queen', 'master', 'vestal'];
/** Within this many metres a figure is drawn in full. */ const NEAR = 13;
interface Spot { who: Who; m: Matrix4; x: number; y: number; z: number }

/** Who stands where. The scans face +Z: a yaw of 0 looks away from the gate of a bearing of 0. */
export function company(rand: Rand): Spot[] {
  const out: Spot[] = [], o = new Object3D(), put = (who: Who, x: number, y: number, z: number, yaw: number, s = 1) => { o.position.set(x, y - 0.01, z); o.rotation.set((rand() - 0.5) * 0.03, yaw, (rand() - 0.5) * 0.03); o.scale.set(s, s * (0.97 + rand() * 0.06), s); o.updateMatrix(); out.push({ who, m: o.matrix.clone(), x, y, z }); };
  /** On a company's dais: `out` metres from its middle toward the wall, `t` along it, `turn` from facing the fire. */
  const on = (c: keyof typeof DAIS, who: Who, r: number, t: number, turn = 0, s = 1, up = 0) => { const p = pol(DAIS[c], SEAT.r + r, t); put(who, p.x, SEAT.y + up, p.z, DAIS[c] * Math.PI / 180 + turn, s); };
  on('heroes', 'homer', 1.1, 0.1, 0.15, 1.04); on('heroes', 'queen', 0.9, -1.15, -0.4, 1.02); on('heroes', 'horace', 1.2, 1.25, 0.6, 1.05); on('heroes', 'lucan', 0.3, -2, 0.2);
  on('others', 'master', 1.45, 0.1, 0.05, 1.02); on('others', 'vestal', 0.7, 1.15, 0.5, 1.05); on('others', 'queen', 1.5, -1.5, -0.5, 1.02); on('others', 'ovid', 0.5, -2, 0.4);
  on('makers', 'horace', 1.4, -1.1, -1.2); on('makers', 'ovid', 1.5, 1.1, 1.3); on('makers', 'lucan', 0.4, -1.8, -0.9); on('makers', 'queen', 0.6, 1.9, 1.1, 0.98);
  on('family', 'master', 1.45, 0, 0, 1.12, 0.24); on('family', 'horace', 0.9, -1.5, -1.9); on('family', 'lucan', 0.9, 1.5, 1.9); on('family', 'homer', 1.1, -2.7, -1.5, 0.98); on('family', 'ovid', 1.2, 2.7, 1.2); on('family', 'vestal', -0.5, -2.7, -2.2, 1.05);
  // On the grass, "speaking seldom, and with gentle voices": twos and threes, turned to one another and never to you.
  const talk = (a: number, r: number, who: Who[], gap = 0.85, turn = rand() * 6.28) => { const p = pol(a, r); who.forEach((w, i) => { const q = turn + i / who.length * 6.2832; put(w, p.x + Math.sin(q) * gap, H[7], p.z + Math.cos(q) * gap, q + (rand() - 0.5) * 0.5, 0.98 + rand() * 0.06); }); };
  talk(236, 12.4, ['horace', 'ovid', 'lucan'], 0.95, 0.4); talk(20, 8.6, ['lucan', 'queen'], 0.7, 1.2); talk(100, 9.2, ['ovid', 'horace'], 0.75, 0.2); talk(84, 21.6, ['queen', 'vestal'], 0.8, 2); talk(114, 21.6, ['horace', 'lucan', 'ovid'], 0.9);
  talk(163, 21.8, ['queen', 'lucan'], 0.8); talk(284, 9.4, ['homer', 'horace'], 0.8, 2.6); talk(345, 21.4, ['ovid', 'queen'], 0.8); talk(212, 10.6, ['queen'], 0, 4.1); talk(226, 21.4, ['ovid', 'horace'], 0.8, 1); return out;
}
/** The files are packed in whole numbers; moving them needs real ones. */
export function floats(g: BufferGeometry, keep = ['position', 'normal', 'uv']) { const o = new BufferGeometry(); for (const n of keep) { const a = g.getAttribute(n); if (!a) continue; const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); o.setAttribute(n, new BufferAttribute(f, a.itemSize)); } o.setIndex(g.index); return o; }
const figure = (scene: Object3D, n: string) => { let q: Mesh | undefined; scene.traverse(o => { if ((o as Mesh).isMesh && (o.name === n || o.parent?.name === n)) q = o as Mesh; }); if (!q) throw new Error(`no figure ${n}`); const k = floats(q.geometry); k.applyMatrix4(q.matrixWorld); return k; };
/** `low`: for the dark below the summit, under the level's own light. */
function cloth(n: Texture, low = false) {
  const m = new MeshStandardNodeMaterial({ roughness: 0.82 }), t = texture(n, uv()), s = t.xy.mul(2).sub(1), id = float(instanceIndex); m.name = 'limbo:shade';
  // They breathe, and shift their weight as people do who have stood a long time and will stand longer.
  const up = smoothstep(0.05, 1.7, positionGeometry.y), ph = id.mul(2.399); m.positionNode = positionLocal.add(vec3(sin(time.mul(0.37).add(ph)).mul(0.022), sin(time.mul(1.43).add(ph)).mul(0.004), sin(time.mul(0.29).add(ph.mul(1.7))).mul(0.018)).mul(up.mul(up)));
  m.normalNode = normalMap(vec3(s, sqrt(float(1).sub(dot(s, s).min(0.95)))).normalize().mul(0.5).add(0.5)); const ao = t.z.mul(t.z), wear = mx_noise_float(positionWorld.mul(vec3(3.1, 1.1, 3.1))).mul(0.5).add(0.5);
  // Neither sorrowful nor glad (4.84): grey, with a little of the cold still in it where the fire does not reach.
  const c = mix(vec3(0.075, 0.08, 0.095), vec3(0.2, 0.195, 0.195), wear.mul(0.5).add(0.4)).mul(mix(0.45, 1, ao)).mul(mix(0.72, 1, up)); m.colorNode = low ? c.mul(1.05) : c; if (!low) { m.lightsNode = byFire(); m.envNode = vec3(0); }
  // One who stands between you and the eye of the camera thins to nothing: they are only shades.
  m.maskNode = positionWorld.sub(cameraPosition).length().sub(1).div(1.5).greaterThan(interleavedGradientNoise(screenCoordinate.xy));
  const rim = float(1).sub(dot(normalView, positionViewDirection).clamp(0, 1)).pow(3.2); m.emissiveNode = low ? c.mul(vec3(0.045, 0.06, 0.095)).mul(ao).mul(up).add(vec3(0.03, 0.045, 0.08).mul(rim).mul(ao).mul(0.5)) : c.mul(guessed(positionWorld).mul(1.15)).mul(ao).add(vec3(0.05, 0.075, 0.13).mul(rim).mul(ao).mul(0.9)); return m;
}
export function shades(rand: Rand) {
  const g = new Group(), spots = company(rand), far: Record<string, InstancedMesh> = {}, near: Record<string, InstancedMesh> = {}; let age = 9;
  g.userData.ready = (async () => {
    const [scene, ...maps] = await Promise.all([model('shades'), ...WHO.map(w => tex(`${place}${w}-n.webp`, { wrap: false }))]), ghost = new MeshBasicNodeMaterial(); ghost.colorWrite = ghost.depthWrite = ghost.depthTest = false; const sides: BufferGeometry[][] = [[], [], [], []];
    const find = (n: string) => figure(scene, n);
    WHO.forEach((w, i) => {
      const list = spots.filter(s => s.who === w); if (!list.length) return; const mat = cloth(maps[i]), full = find(`${w}-near`), thin = find(`${w}-far`);
      const a = near[w] = new InstancedMesh(full, mat, list.length), b = far[w] = new InstancedMesh(thin, mat.clone(), list.length);
      for (const q of [a, b]) { q.frustumCulled = false; q.receiveShadow = true; g.add(q); } for (const s of list) { const k = Math.abs(s.x) > Math.abs(s.z) ? s.x > 0 ? 0 : 1 : s.z > 0 ? 2 : 3, t = new BufferGeometry(); t.setAttribute('position', thin.getAttribute('position')); t.setIndex(thin.index); sides[k].push(t.clone().applyMatrix4(s.m)); }
    });
    // What throws their shadows stands still, and is parted by quarter, since a lamp looks six ways at once.
    for (const q of sides) if (q.length) { const o = new Mesh(mergeGeometries(q)!, ghost); o.castShadow = true; o.layers.set(CASTS); g.add(o); } age = 9;
  })();
  const tick: Tick = (_t, dt, sim, scene) => {
    const P = sim.player.p; g.visible = Math.hypot(P.x, P.z) < 60 && P.y > H[7] - 6 || !!scene; if (!g.visible || (age += dt) < 0.3) return; age = 0;
    for (const w of WHO) { const a = near[w], b = far[w]; if (!a) continue; let i = 0, j = 0; for (const s of spots) if (s.who === w) { if (scene || Math.hypot(P.x - s.x, P.y - s.y, P.z - s.z) < NEAR) a.setMatrixAt(i++, s.m); else b.setMatrixAt(j++, s.m); } a.count = i; b.count = j; a.visible = i > 0; b.visible = j > 0; a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true; }
  };
  g.userData.tick = tick; return g;
}
/** The same seven carvings among the crowds below, where the fire does not reach: `who` gives the places of each. */
export function strangers(who: Map<Who, Matrix4[]>) {
  const g = new Group(), sets: { near: InstancedMesh; far: InstancedMesh; at: Matrix4[] }[] = []; g.name = 'limbo:strangers'; let age = 9;
  g.userData.ready = (async () => {
    const list = [...who], [scene, ...maps] = await Promise.all([model('shades'), ...list.map(([w]) => tex(`${place}${w}-n.webp`, { wrap: false }))]);
    list.forEach(([w, at], i) => { const m = cloth(maps[i], true), make = (n: string) => { const q = new InstancedMesh(figure(scene, `${w}-${n}`), m, at.length); at.forEach((t, k) => q.setMatrixAt(k, t)); q.frustumCulled = false; q.castShadow = n === 'near'; q.receiveShadow = true; q.name = `limbo:stranger:${w}-${n}`; g.add(q); return q; }; sets.push({ near: make('near'), far: make('far'), at }); }); age = 9;
  })();
  const tick: Tick = (_t, dt, sim, scene) => {
    if ((age += dt) < 0.25) return; age = 0; const P = sim.player.p, up = P.y > H[7] - 1 && !scene;
    for (const { near, far, at } of sets) { let a = 0, b = 0; if (!up) for (const m of at) { const e = m.elements, d = Math.hypot(e[12] - P.x, e[13] - P.y, e[14] - P.z); if (d < 15) near.setMatrixAt(a++, m); else if (d < 130 || scene) far.setMatrixAt(b++, m); } near.count = a; far.count = b; near.visible = a > 0; far.visible = b > 0; near.instanceMatrix.needsUpdate = far.instanceMatrix.needsUpdate = true; }
  };
  g.userData.tick = tick; return g;
}
