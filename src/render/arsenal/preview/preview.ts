/** Bench for the weapons: `window.__film(name)` draws a strip of frames. See shot.mjs. */
import { Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Scene, SpotLight, Vector3, WebGPURenderer, ACESFilmicToneMapping, CapsuleGeometry } from 'three/webgpu';
import { ARMS, FOES } from '../../../sim/arsenal/index.ts';
import type { Hit } from '../../../sim/combat/moves.ts';
import { CHAIN, Lash, SCOURGE } from '../lash.ts';
import { spear } from '../spear.ts';
import { kindle } from '../ember.ts';
import { AnimationMixer, Group, PointLight } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Crack } from '../strand.ts';
const r = new WebGPURenderer({ canvas: document.getElementById('view') as HTMLCanvasElement, antialias: true, forceWebGL: true }); r.shadowMap.enabled = true; r.shadowMap.type = PCFSoftShadowMap; r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.3; await r.init();
const crack = (h: Hit): Crack => ({ way: h.way, at: (h.from + h.to) / 2, reach: h.reach, pulls: h.push < 0 && h.way !== 'round' });
const CLIPS: Record<string, { make: typeof CHAIN; hit: Hit; dur: number }> = { ring1: { make: CHAIN, hit: ARMS.ring1.hits[0], dur: 1.1 }, ring2: { make: CHAIN, hit: ARMS.ring2.hits[0], dur: 1.1 }, noose: { make: CHAIN, hit: ARMS.noose.hits[0], dur: 1.2 }, peel: { make: CHAIN, hit: ARMS.peel.hits[0], dur: 1.2 }, crack: { make: SCOURGE, hit: FOES.scourger.moves.crack.hits[0], dur: 1.5 } };
const world = () => {
  const s = new Scene(); s.background = new Color(0x23262c); const key = new DirectionalLight(0xffe2bd, 4.2); key.position.set(4, 7, 3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); const rim = new SpotLight(0x8fb4ff, 300, 30, 0.9, 0.6); rim.position.set(-5, 5, -7); s.add(key, rim, rim.target, new HemisphereLight(0x8c9cb8, 0x3a2c22, 1.4));
  const g = new Mesh(new PlaneGeometry(60, 60), new MeshStandardMaterial({ color: 0x57524b, roughness: 0.95 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; s.add(g); return s;
};
const still = async (draw: () => void) => { for (let i = 0; i < 2; i++) { await new Promise(requestAnimationFrame); draw(); } };
Object.assign(window, {
  /** A strip of the blow, seen from the side, or from above. */
  __film: async (name: string, W = 480, H = 270, cols = 4, frames = 12, view = 'side') => {
    const c = CLIPS[name], s = world(), l = new Lash(c.make), foe = new Mesh(new CapsuleGeometry(0.34, 1.1, 8, 20), new MeshStandardMaterial({ color: 0x4a4440, roughness: 0.8 })), me = foe.clone(), b = crack(c.hit), pull = b.pulls; foe.castShadow = me.castShadow = true; s.add(l.root, foe, me); me.position.set(0, 0.9, 0.35);
    const cam = new PerspectiveCamera(36, W / H, 0.1, 60); if (view === 'top') { cam.position.set(0, 11, -2.2); cam.up.set(0, 0, -1); } else cam.position.set(6.6, 2.4, 1.2); cam.lookAt(0, 0.8, view === 'top' ? -2.21 : -2.4);
    r.setPixelRatio(1); r.setSize(W, H, false); const out = document.createElement('canvas'), x = out.getContext('2d')!; out.width = W * cols; out.height = H * Math.ceil(frames / cols); const start = new Vector3(0, 0.9, -Math.min(b.reach, 6));
    foe.position.copy(start); const hand = { x: 0.3, y: 1.2, z: -0.25 }; for (let i = 0; i < 90; i++) l.update(1 / 60, hand, 0, () => 0);
    let k = 0; const every = c.dur / (frames - 1);
    for (let i = 0; i <= c.dur * 60 + 1 && k < frames; i++) {
      const t = i / 60, a = Math.max(0, Math.min(1, t / b.at)), lift = Math.sin(a * Math.PI); hand.x = 0.3 + 0.15 * lift; hand.y = 1.2 + 0.55 * lift * (b.way === 'thrust' ? 1 : 0.4); hand.z = -0.25 + 0.4 * lift - 0.4 * a + (pull && t > b.at ? Math.min(0.55, (t - b.at) * 2.4) : 0);
      if (pull && t > b.at) foe.position.z = Math.min(-1.2, start.z + 5.2 * (1 - Math.exp(-(t - b.at) * 7)));
      l.update(1 / 60, hand, 0, () => 0, b, t, pull && t >= b.at ? foe.position : null); if (t < k * every - 1e-6) continue;
      await still(() => r.render(s, cam)); x.drawImage(r.domElement, (k % cols) * W, Math.floor(k / cols) * H); x.fillStyle = '#fff'; x.font = '13px sans-serif'; x.fillText(`${name} ${t.toFixed(2)}${t >= c.hit.from && t <= c.hit.to ? '  HIT' : ''}`, (k % cols) * W + 6, Math.floor(k / cols) * H + 16); k++;
    }
    return out.toDataURL('image/jpeg', 0.9);
  },
  /** Ember, from the tools thread's umbra: banked, drawing breath, letting go, and being put out. */
  __ember: async (W = 1600, H = 760, near = false) => {
    const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), [b, a] = await Promise.all([L.loadAsync('/assets/body/umbra.glb'), L.loadAsync('/assets/anim/umbra.glb')]), s = world(); s.background = new Color(0x0c0d10); s.traverse(o => { if (o instanceof DirectionalLight) o.intensity = 1.1; if (o instanceof HemisphereLight) o.intensity = 0.5; });
    const looks: [number, number, number, number][] = near ? [[0.15, 0, 0.3, 0.35]] : [[0, 0, 0, 0.5], [0.45, 0, 1.0, 0.2], [1, 0, 1.42, 0.1], [0.1, 0.5, 2.6, -0.4], [0, 1, 2.9, 2.6]];
    looks.forEach(([heat, quench, t, yaw], i) => {
      const o = clone(b.scene) as Group, turn = new Group(), hip = o.getObjectByName('Hips')!, rest = hip.position.y; turn.add(o); turn.position.x = (i - (looks.length - 1) / 2) * 1.75; turn.rotation.y = Math.PI + yaw; o.traverse(c => { c.castShadow = c.receiveShadow = true; c.frustumCulled = false; }); s.add(turn);
      const mix = new AnimationMixer(o); mix.clipAction(a.animations.find(c => c.name === 'umbra/high')!).play(); mix.setTime(t); hip.position.multiplyScalar(rest); o.getObjectByName('Root')!.position.set(0, 0, 0);
      const e = kindle(o, i); e.heat = heat; e.quench = quench; e.update(1.3); const l = new PointLight(0xff6a20, 1.6 * (0.4 + heat) * (1 - quench), 6); l.position.set(0, 0.35, 0.9); turn.add(l); l.position.applyAxisAngle(new Vector3(0, 1, 0), Math.PI);
    });
    const cam = new PerspectiveCamera(near ? 24 : 28, W / H, 0.05, 60); cam.position.set(near ? 0.5 : 0, near ? 1.5 : 1.5, near ? 2.9 : 9.6); cam.lookAt(0, near ? 1.35 : 0.95, 0); r.setPixelRatio(1); r.setSize(W, H, false); await r.compileAsync(s, cam); await still(() => r.render(s, cam)); return r.domElement.toDataURL('image/jpeg', 0.92);
  },
  __still: async (what: string, W = 1280, H = 720) => {
    const s = world(), cam = new PerspectiveCamera(30, W / H, 0.02, 60); r.setPixelRatio(1); r.setSize(W, H, false);
    if (what === 'spear') { const g = spear(); g.position.set(0, 0.5, 0); g.rotation.y = 0.5; s.add(g); const g2 = spear(); g2.position.set(0.5, 0.42, 0.85); g2.rotation.set(0.05, 1.2, 0.6); s.add(g2); cam.position.set(-1.5, 0.95, -0.75); cam.lookAt(-0.55, 0.47, -1.15); }
    else { for (const [m, x] of [[CHAIN, -0.4], [SCOURGE, 0.5]] as const) { const l = new Lash(m); s.add(l.root); for (let i = 0; i < 200; i++) l.update(1 / 60, { x: x + Math.sin(Math.min(i, 120) * 0.05) * 0.12, y: 0.95, z: 0 }, 0, () => 0); } cam.position.set(0.2, 1, 2.1); cam.lookAt(0.05, 0.42, 0); }
    await still(() => r.render(s, cam)); return r.domElement.toDataURL('image/png');
  },
});
