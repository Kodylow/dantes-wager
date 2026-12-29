import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Vector3, type MeshStandardMaterial, type Node, type PerspectiveCamera } from 'three/webgpu';
import { Fn, attribute, cos, fract, mix, normalLocal, normalGeometry, positionGeometry, sin, smoothstep, texture, time, uniform, uv, vec3, vertexColor } from 'three/tsl';
import { part, ready } from './index.ts';
import type { Tick } from '../props/types.ts';

/** How one of them stands: hands folded; bent over with the hands to the face; looking up; one hand to the brow; sitting on something 0.46 m high; on the knees. */
export type Stance = 'stand' | 'bowed' | 'lifted' | 'grieving' | 'seated' | 'kneeling';
/** `yaw` 0 faces -Z, as everybody does. `size` 0.6 is a child. */
export interface Mourner { x: number; y: number; z: number; yaw: number; pose: Stance; size?: number }
/** How near is near: the finest body within `fine` metres and for no more than `most[0]` of them, the middling one within `mid` and for no more than `most[1]`, and nobody past `end`. */
export interface Reach { fine?: number; mid?: number; end?: number; most?: [number, number] }
const KINDS = ['', '-mid', '-far'] as const;
/** The file holds positions as whole numbers, to be stretched by the mesh's own matrix. Here they are in metres. */
function metres(m: Mesh): BufferAttribute { const p = m.geometry.getAttribute('position'), v = new Vector3(), a = new Float32Array(p.count * 3); m.updateWorldMatrix(true, false); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(a, i * 3); return new BufferAttribute(a, 3); }
/** The dead who only wait: hooded mourners, sculpted (tools/assets/throng.py), hundreds at eighteen draw calls or fewer. They breathe and sway a little and never show a face. Nobody comes if `throng` was not loaded (CAST in ./index.ts).
 *  Which of them are drawn, and how finely, is chosen anew whenever the eye has moved. */
export function throng(who: Mourner[], o: { cloth?: number; dark?: number; glow?: number; shadow?: boolean } & Reach = {}): Group {
  const g = new Group(); g.name = 'throng'; if (!ready('throng') || !who.length) return g; const src = part('throng'), named = (n: string) => src.getObjectByName(n) as Mesh, old = named('stand').material as MeshStandardMaterial;
  const place = attribute<'vec4'>('soulPlace', 'vec4'), look = attribute<'vec4'>('soulLook', 'vec4'), seed = look.z, up = smoothstep(0.1, 1.7, positionGeometry.y), m = new MeshStandardNodeMaterial({ normalMap: old.normalMap, roughness: 0.94, side: 2 });
  const spin = (v: Node<'vec3'>) => { const c = cos(place.w), s = sin(place.w); return vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))); }, ph = seed.mul(39.7);
  // They breathe together, slowly, and each sways in a time of his own.
  const p = positionGeometry, sway = vec3(sin(time.mul(0.6).add(ph)).mul(0.032), sin(time.mul(1.428).add(ph.mul(0.12))).mul(0.01), sin(time.mul(0.43).add(ph.mul(1.7))).mul(0.028)).mul(up);
  m.positionNode = Fn(() => { normalLocal.assign(spin(normalGeometry)); return spin(p.mul(vec3(look.x, look.y, look.x)).add(sway)).add(place.xyz); })();
  const a = uniform(new Color(o.cloth ?? 0xffffff)), b = uniform(new Color(o.dark ?? 0x9a8f88)), wool = texture(old.map!, uv()).rgb.mul(mix(a, b, fract(seed.mul(7.31)).pow(2))).mul(fract(seed.mul(3.17)).mul(0.35).add(0.75)), hollow = vertexColor().r;
  m.colorNode = wool.mul(hollow.mul(0.99).add(0.01)); if (o.glow) m.emissiveNode = wool.mul(vec3(0.02, 0.028, 0.045)).mul(up).mul(hollow).mul(o.glow);
  const poses = [...new Set(who.map(w => w.pose))], sets = new Map<string, { place: InstancedBufferAttribute; look: InstancedBufferAttribute; geo: InstancedBufferGeometry; mesh: Mesh; n: number }>(), [m0, m1] = o.most ?? [16, 80], fine = o.fine ?? 10, mid = o.mid ?? 28, end = o.end ?? 1e9;
  for (const pose of poses) for (const k of KINDS) {
    const have = who.filter(w => w.pose === pose).length, cap = k === '' ? Math.min(m0, have) : k === '-mid' ? Math.min(m1, have) : have, geo = new InstancedBufferGeometry(), from = named(pose + k), s = from.geometry; geo.setIndex(s.index); for (const n of ['normal', 'uv', 'color']) geo.setAttribute(n, s.getAttribute(n)); geo.setAttribute('position', metres(from));
    const add = (n: string) => { const q = new InstancedBufferAttribute(new Float32Array(cap * 4), 4); geo.setAttribute(n, q); return q; }, one = { place: add('soulPlace'), look: add('soulLook'), geo, mesh: new Mesh(geo, m), n: 0 }; geo.instanceCount = 0; one.mesh.name = pose + k; one.mesh.frustumCulled = false; one.mesh.castShadow = !!o.shadow && k === ''; one.mesh.receiveShadow = true; sets.set(pose + k, one); g.add(one.mesh);
  }
  // The dark where each one meets the ground.
  const mark = new InstancedBufferGeometry(), flat = new PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), under = new InstancedBufferAttribute(new Float32Array(who.length * 4), 4), stain = new MeshBasicNodeMaterial({ color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mark.setIndex(flat.index); for (const n of ['position', 'uv']) mark.setAttribute(n, flat.getAttribute(n)); mark.setAttribute('soulPlace', under); mark.instanceCount = 0; stain.positionNode = positionGeometry.mul(vec3(place.w, 1, place.w)).add(place.xyz).add(vec3(0, 0.035, 0)); stain.opacityNode = smoothstep(1, 0.42, uv().sub(0.5).length().mul(2)).mul(0.62);
  const feet = new Mesh(mark, stain); feet.name = 'feet'; feet.frustumCulled = false; feet.renderOrder = 1; g.add(feet);
  const eye = new Vector3(), dir = new Vector3(), was = new Vector3(1e9, 0, 0), wasDir = new Vector3(), order = who.map((_, i) => i), far = new Float32Array(who.length), rnd = who.map((_, i) => (i * 0.61803) % 1); let cam: PerspectiveCamera | null = null;
  // Something always drawn, to learn from whose eye.
  const spy = new Mesh(new BoxGeometry(1e-4, 1e-4, 1e-4), m); spy.frustumCulled = false; spy.onBeforeRender = (_r, _s, c) => { if ((c as PerspectiveCamera).isPerspectiveCamera) cam = c as PerspectiveCamera; }; g.add(spy);
  const choose = () => {
    if (!cam) return; cam.getWorldDirection(dir); eye.setFromMatrixPosition(cam.matrixWorld).add(dir); g.worldToLocal(dir.copy(eye)); g.worldToLocal(eye.setFromMatrixPosition(cam.matrixWorld)); dir.sub(eye).normalize(); if (eye.distanceToSquared(was) < 0.04 && dir.dot(wasDir) > 0.9995) return; was.copy(eye); wasDir.copy(dir);
    // A long lens brings the far ones near. Whoever is well outside the picture is not drawn.
    const half = Math.tan(cam.fov * Math.PI / 360), zoom = Math.min(1, half / Math.tan(Math.PI / 6)), wide = Math.cos(Math.min(1.5, Math.atan(half * Math.hypot(1, cam.aspect)) + 0.06)), left = [m0, m1]; let drawn = 0; for (const s of sets.values()) s.n = 0;
    who.forEach((w, i) => { const x = w.x - eye.x, y = w.y + 0.9 - eye.y, z = w.z - eye.z, d = Math.hypot(x, y, z); far[i] = d > end || x * dir.x + y * dir.y + z * dir.z < d * wide - 1.5 ? Infinity : d * zoom; }); order.sort((a, b) => far[a] === far[b] ? 0 : far[a] - far[b]);
    for (const i of order) { const d = far[i]; if (d === Infinity) break; const w = who[i], k = d < fine && left[0]-- > 0 ? '' : d < mid && left[1]-- > 0 ? '-mid' : '-far', s = sets.get(w.pose + k)!, q = s.n++, z = w.size ?? 1; s.place.setXYZW(q, w.x, w.y, w.z, w.yaw); s.look.setXYZW(q, z, z * (0.97 + 0.07 * rnd[i]), rnd[i], 0); if (d < 60) under.setXYZW(drawn++, w.x, w.y, w.z, z); }
    mark.instanceCount = drawn; feet.visible = drawn > 0; under.needsUpdate = true;
    for (const s of sets.values()) { s.geo.instanceCount = s.n; s.mesh.visible = s.n > 0; s.place.needsUpdate = s.look.needsUpdate = true; }
  };
  g.userData.tick = (() => choose()) satisfies Tick; return g;
}
/** One mourner's shape in metres and what is painted on him, for a level that moves them in a way of its own. Vertex colour is white on cloth and black inside the hood. Null if `throng` was not loaded. */
export function mourner(pose: Stance, how: '' | '-mid' | '-far' = ''): { geometry: BufferGeometry; paint: MeshStandardMaterial } | null {
  if (!ready('throng')) return null; const m = part('throng').getObjectByName(pose + how) as Mesh, g = new BufferGeometry(); g.setIndex(m.geometry.index); for (const n of ['normal', 'uv', 'color']) g.setAttribute(n, m.geometry.getAttribute(n)); g.setAttribute('position', metres(m)); return { geometry: g, paint: m.material as MeshStandardMaterial };
}
