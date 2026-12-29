/** view.html?body=/assets/body/hero.glb&clips=/assets/anim/x.glb&clip=hero/light1&n=8&yaw=30&w=1600&h=420 : one clip as a strip of poses, for looking at a body in motion without the game. */
import * as T from 'three/webgpu'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'; import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const q = new URLSearchParams(location.search), s = (k: string, d: string) => q.get(k) ?? d, W = +s('w', '1600'), H = +s('h', '420'), n = +s('n', '8');
const r = new T.WebGPURenderer({ antialias: true, forceWebGL: true }); r.setSize(W, H); r.shadowMap.enabled = true; r.toneMapping = T.AgXToneMapping; r.toneMappingExposure = 1.1; document.body.append(r.domElement); await r.init();
const scene = new T.Scene(); scene.background = new T.Color(0x4a4d52); scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment()).texture; scene.environmentIntensity = .45;
const sun = new T.DirectionalLight(0xfff0dd, 4); sun.position.set(4, 7, -5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 6, bottom: -6 }); sun.shadow.normalBias = .03; const rim = new T.DirectionalLight(0x88aaff, 3); rim.position.set(-4, 4, 6); scene.add(sun, rim);
const floor = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x55524d, roughness: 1 })); floor.receiveShadow = true; scene.add(floor);
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), step = +s('step', '1.5'), yaw = +s('yaw', '30') * Math.PI / 180, span = step * n, cam = new T.OrthographicCamera(-span / 2, span / 2, span * H / W * .93, -span * H / W * .07, .1, 100); cam.position.set(0, +s('up', '1.2'), -20); cam.lookAt(0, 0, 0); if (q.get('zoom')) { cam.zoom = +q.get('zoom')!; cam.position.x += +s('px', '0'); cam.position.y += +s('py', '0'); cam.updateProjectionMatrix(); }
const clips = q.get('clips') ? (await L.loadAsync(q.get('clips')!)).animations : []; const clip = clips.find(c => c.name === q.get('clip')) ?? clips[0];
const weapon = q.get('weapon') ? (await L.loadAsync(q.get('weapon')!)).scene : null;
for (let i = 0; i < n; i++) {
  const g = await L.loadAsync(s('body', '/assets/body/hero.glb')), o = g.scene; o.traverse(c => { c.castShadow = c.receiveShadow = true; c.frustumCulled = false; }); const turn = new T.Group(); turn.position.x = (n / 2 - i - .5) * step; turn.rotation.y = yaw + (q.get('spin') ? i / n * Math.PI * 2 : 0); turn.add(o); scene.add(turn);
  if (weapon) o.getObjectByName('RightGrip')?.add(weapon.clone());
  if (q.get('foe')) {   // the other body, face to face at `gap` metres, on the same clock: foe=body&fclip=id&gap=1.2&fweapon=
    const f = (await L.loadAsync(q.get('foe')!)).scene, c = clips.find(x => x.name === q.get('fclip')); f.traverse(x => { x.castShadow = x.receiveShadow = true; x.frustumCulled = false; }); const at = new T.Group(); at.position.z = -+s('gap', '1.2'); at.rotation.y = Math.PI; at.add(f); turn.add(at);
    const t = +s('from', '0') + (+s('to', '' + clip!.duration * .9999) - +s('from', '0')) * (n > 1 ? i / (n - 1) : 0); if (q.get('fweapon')) { const w = (await L.loadAsync(q.get('fweapon')!)).scene; if (t < +s('took', '99')) f.getObjectByName('RightGrip')?.add(w); else o.getObjectByName('LeftGrip')?.add(w); }
    if (c) { const hip = f.getObjectByName('Hips')!, rest = hip.position.y, m = new T.AnimationMixer(f); m.clipAction(c).play(); m.setTime(Math.min(t, c.duration * .9999)); hip.position.multiplyScalar(rest); }
  }
  if (clip) { const hip = o.getObjectByName('Hips')!, rest = hip.position.clone(), m = new T.AnimationMixer(o); m.clipAction(clip).play(); m.setTime(+s('from', '0') + (+s('to', '' + clip.duration * .9999) - +s('from', '0')) * (n > 1 ? i / (n - 1) : 0)); hip.position.multiplyScalar(rest.y); if (!q.get('root')) o.getObjectByName('Root')!.position.set(0, 0, 0); }
}
await r.compileAsync(scene, cam); r.render(scene, cam); await new Promise(f => setTimeout(f, 300)); r.render(scene, cam); (window as any).ready = clip?.name ?? 'rest';
