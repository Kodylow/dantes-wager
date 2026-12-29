/**
 * tools/horde/wreck.html : the dead and the broken, for looking at.
 * ?show=strip&ways=left,up,round : one body dying of each, five moments of it.   ?show=heap : forty.
 * ?show=smash&kind=rack : a body goes through it. &go plays it on; otherwise window.go(ticks) steps it. tools/horde/shots.mjs takes the pictures.
 */
import * as T from 'three/webgpu'; import { color, float, frontFacing, mix, mx_noise_float, positionWorld, select, texture, uv, vec3 } from 'three/tsl';
import type { Lost } from '../../src/sim/types.ts'; import type { Way } from '../../src/sim/combat/moves.ts';
import { bring, clipIds, makeRig, type CreatureId } from '../../src/render/assets/index.ts'; import { loadScans, overlay } from '../../src/render/skins/scans.ts';
import { isLower, limbOf, Wreck, type Frame } from '../../src/render/horde/wreck.ts';
const q = new URLSearchParams(location.search), show = q.get('show') ?? 'heap', BODY = (q.get('body') ?? 'fiend-far') as CreatureId, r = new T.WebGPURenderer({ antialias: true, forceWebGL: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.toneMapping = T.AgXToneMapping; r.toneMappingExposure = 1.25; document.body.append(r.domElement);
await Promise.all([r.init(), bring([BODY]), loadScans(), Wreck.load()]);
const scene = new T.Scene(); scene.background = new T.Color(0x140f10); scene.fog = new T.Fog(0x140f10, 9, 42); const cam = new T.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 120);
const sun = new T.DirectionalLight(0xffb070, 6); sun.position.set(-7, 9, -7); sun.castShadow = true; sun.shadow.normalBias = 0.02; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 }); const back = new T.DirectionalLight(0x86a6ff, 1.6); back.position.set(6, 5, 9); scene.add(sun, back, new T.HemisphereLight(0x8c93b0, 0x4a2c1c, 1.5));
const stone = new T.MeshStandardNodeMaterial({ roughness: 0.85 }); stone.colorNode = mix(color(0x3a322e), color(0x57493f), mx_noise_float(positionWorld.mul(0.7)).mul(0.5).add(0.5)); overlay(stone, 'masonry', { size: 2.6, deep: 1.4, strong: 1 });
const FLOOR = { id: 'floor', c: { x: 0, y: -1, z: 0 }, h: { x: 30, y: 1, z: 30 }, yaw: 0 }, STEP = { id: 'step', c: { x: 3.4, y: 0.3, z: -3 }, h: { x: 1.6, y: 0.3, z: 2.2 }, yaw: 0.2 };
const solid = (s: typeof FLOOR) => { const m = new T.Mesh(new T.BoxGeometry(s.h.x * 2, s.h.y * 2, s.h.z * 2), stone); m.position.set(s.c.x, s.c.y, s.c.z); m.rotation.y = s.yaw; m.castShadow = s.id !== 'floor'; m.receiveShadow = true; scene.add(m); return s; };
const source = makeRig(BODY); let skin!: T.SkinnedMesh; source.root.traverse(o => { if ((o as T.SkinnedMesh).isSkinnedMesh) skin = o as T.SkinnedMesh; }); const bones = skin.skeleton.bones, n = bones.length;
const frame: Frame = { names: bones.map(b => b.name), parents: bones.map(b => bones.indexOf(b.parent as T.Bone)), inverses: new Float32Array(skin.skeleton.boneInverses.flatMap(m => m.elements)) };
const old = skin.material as T.MeshStandardMaterial, hide = new T.MeshStandardNodeMaterial({ map: old.map, normalMap: old.normalMap, roughnessMap: old.roughnessMap, metalnessMap: old.metalnessMap, side: T.DoubleSide }); hide.colorNode = select(frontFacing, texture(old.map!, uv()).rgb, vec3(0.16, 0.008, 0.006)); hide.roughnessNode = select(frontFacing, float(0.72), float(0.3));
const clips = clipIds().filter(c => c.startsWith('umbra/') && /light|heavy|swing|slash|attack|guard|walk|idle|run|stab/i.test(c)), all = clips.length ? clips : clipIds();
/** Stands him in a fighting pose and reads his bones. */
function stand(i: number, x: number, y: number, z: number, yaw: number, size: number): Float32Array { const clip = source.clip(all[i % all.length]!), m = new T.AnimationMixer(source.root), a = m.clipAction(clip); a.play(); a.time = clip.duration * ((0.3 + i * 0.618) % 1); m.update(0); source.bone('Root').position.set(0, 0, 0); source.root.position.set(x, y, z); source.root.rotation.y = yaw; source.root.scale.setScalar(size); source.root.updateMatrixWorld(true); const o = new Float32Array(bones.flatMap(b => b.matrixWorld.elements)); a.stop(); m.uncacheClip(clip); return o; }
/** One body in the picture, its triangles parted where it was cut. */
class Shown {
  mesh: T.SkinnedMesh; private rows = new Float32Array(n * 12);
  constructor(lost: Lost[] = []) {
    const g = skin.geometry.clone(), ji = g.attributes.skinIndex!, jw = g.attributes.skinWeight!, sideOf = (name: string) => { const l = limbOf(name); return l && lost.includes(l) ? l : lost.includes('half') && isLower(name) ? 'low' : ''; }, side = (v: number) => { let best = 0, w = 0; for (let k = 0; k < 4; k++) if (jw.getComponent(v, k) > w) { w = jw.getComponent(v, k); best = ji.getComponent(v, k); } return sideOf(frame.names[best]!); };
    if (lost.length) { const idx = g.index!, part = Array.from({ length: g.attributes.position!.count }, (_, v) => side(v)), keep: number[] = []; for (let i = 0; i < idx.count; i += 3) { const [a, b, c] = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]; if (part[a] === part[b] && part[b] === part[c]) keep.push(a, b, c); } g.setIndex(keep);
      // A corner by the cut lets go of the bones on the other side.
      const nw = new Float32Array(part.length * 4); part.forEach((mine, v) => { let sum = 0; for (let k = 0; k < 4; k++) { const w = sideOf(frame.names[ji.getComponent(v, k)]!) === mine ? jw.getComponent(v, k) : 0; nw[v * 4 + k] = w; sum += w; } for (let k = 0; k < 4; k++) nw[v * 4 + k]! /= sum || 1; }); g.setAttribute('skinWeight', new T.BufferAttribute(nw, 4)); }
    const s = new T.Skeleton(bones.map(() => new T.Bone()), bones.map(() => new T.Matrix4())); s.update = () => {}; this.mesh = new T.SkinnedMesh(g, hide); this.mesh.bindMode = 'detached'; this.mesh.bind(s, new T.Matrix4()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  put(rows = this.rows): void { const m = this.mesh.skeleton.boneMatrices!; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) for (let c = 0; c < 4; c++) m[i * 16 + c * 4 + a] = rows[i * 12 + a * 4 + c]!; for (let i = 0; i < n; i++) m[i * 16 + 15] = 1; }
  follow(w: Wreck, h: number): void { w.pose(h, this.rows, 0); this.put(); }
}
const ready = () => { (window as unknown as { ready: boolean }).ready = true; };
if (show === 'strip') {
  solid(FLOOR); const ways = (q.get('ways') ?? 'left,up,round').split(',') as Way[], T5 = [0, 0.13, 0.3, 0.6, 1], lost = (q.get('lost')?.split(',') ?? []) as Lost[], force = +(q.get('force') ?? 9), i = +(q.get('pose') ?? 3), W = innerWidth / 5, Hh = innerHeight / ways.length;
  const rows = ways.map(way => { const w = new Wreck([FLOOR], frame), h = w.fall({ bones: stand(i, 0, 0, 0, Math.PI, 1), vel: { x: 0, y: 0, z: 0 }, blow: way as string === 'none' ? null : { x: 0.5, z: -0.87, force, way }, lost, size: 1 }); let t = 0; return T5.map(to => { while (t < to - 1e-4) { w.update(1 / 60); t += 1 / 60; } const s = new Shown(lost); s.follow(w, h); return s; }); });
  const sheet = document.createElement('canvas'), ink = sheet.getContext('2d')!; sheet.width = innerWidth; sheet.height = innerHeight; r.setSize(W, Hh); cam.aspect = W / Hh; cam.fov = 38; cam.position.set(6.2, 1.8, 3); cam.lookAt(0.9, 1.15, -1.6); cam.updateProjectionMatrix(); const frameNow = () => new Promise(f => requestAnimationFrame(f));
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < 5; x++) { const m = rows[y]![x]!.mesh; scene.add(m); for (let k = 0; k < 2; k++) { await frameNow(); r.render(scene, cam); ink.drawImage(r.domElement, x * W, y * Hh); } m.removeFromParent(); }
  r.domElement.replaceWith(sheet);
  ready();
} else {
  solid(FLOOR); solid(STEP); const w = new Wreck([FLOOR, STEP], frame), shown = new Map<number, Shown>(), bodies: { h: number; s: Shown }[] = [], kill = (i: number, x: number, y: number, z: number, way: Way | null, force: number, dir: [number, number], lost: Lost[] = [], vel = { x: 0, y: 0, z: 0 }) => { const size = 0.95 + (i * 0.37 % 1) * 0.12, h = w.fall({ bones: stand(i, x, y, z, i * 2.4, size), vel, blow: way && { x: dir[0], z: dir[1], force, way }, lost, size }), s = new Shown(lost); scene.add(s.mesh); shown.set(h, s); bodies.push({ h, s }); return h; };
  const WAYS: Way[] = ['left', 'right', 'up', 'down', 'thrust', 'round'], LOSE: Lost[][] = [[], [], ['armL'], [], ['head'], [], [], ['half'], [], ['legR']]; let tick = 0, killed = 0; const N = +(q.get('n') ?? 40), every = +(q.get('every') ?? 6);
  cam.position.set(+(q.get('cx') ?? 4.6), +(q.get('cy') ?? 2), +(q.get('cz') ?? 5.4)); cam.lookAt(+(q.get('lx') ?? 0), +(q.get('ly') ?? 0.7), +(q.get('lz') ?? -0.6));
  const step = () => { if (tick % every === 0 && killed < N) { const i = killed++, a = i * 2.4, far = 1.5 + (i * 0.618 % 1) * 1.4; kill(i, Math.cos(a) * far, 0, Math.sin(a) * far, WAYS[i % 6]!, 3.5 + (i * 0.37 % 1) * 5, [-Math.cos(a + 0.5), -Math.sin(a + 0.5)], LOSE[i % 10]); } tick++; w.update(1 / 60); };
  const draw = async () => { for (const b of bodies) b.s.follow(w, b.h); r.render(scene, cam); document.title = `calls ${r.info.render.drawCalls} tris ${r.info.render.triangles} awake ${w.awake}`; };
  (window as unknown as { go: (k: number) => Promise<string> }).go = async k => { for (let i = 0; i < k; i++) step(); await draw(); await new Promise(f => requestAnimationFrame(f)); await draw(); return document.title; }; await draw(); ready();
  if (q.has('go')) r.setAnimationLoop(() => { step(); for (const b of bodies) b.s.follow(w, b.h); r.render(scene, cam); });
}
