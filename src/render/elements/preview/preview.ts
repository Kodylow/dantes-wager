import { BoxGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, NoToneMapping, PerspectiveCamera, PlaneGeometry, PointLight, RenderPipeline, Scene, WebGPURenderer } from 'three/webgpu';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { pass } from 'three/tsl';
import { tsl, type N } from '../../post/nodes.ts';
import { offscreen } from '../gpu.ts';
import { Blaze } from '../fire.ts';
/** A bare stage for looking at one element at a time: ?gl for the fallback, ?what=fire. */
const q = new URLSearchParams(location.search), canvas = document.getElementById('view') as HTMLCanvasElement, r = new WebGPURenderer({ canvas, antialias: true, forceWebGL: q.has('gl') }); await r.init(); r.setSize(innerWidth, innerHeight); r.toneMapping = NoToneMapping; r.shadowMap.enabled = true;
const scene = new Scene(), cam = new PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200); scene.background = new Color(0x05060a); cam.position.set(0, 2, 8); cam.lookAt(0, 1.8, 0);
scene.add(new HemisphereLight(0x33405a, 0x100a08, 0.6)); const sun = new DirectionalLight(0x8fb0ff, 0.7); sun.position.set(-4, 8, 3); scene.add(sun);
const stone = new MeshStandardMaterial({ color: 0x6b625c, roughness: 0.9 }), floor = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), stone); scene.add(floor);
for (const [x, z] of [[-3, -2], [3, -2.5], [0.9, 1.2]]) { const b = new Mesh(new BoxGeometry(0.5, x === 0.9 ? 0.8 : 4, 0.5), stone); b.position.set(x, x === 0.9 ? 0.4 : 2, z); scene.add(b); }
const blaze = new Blaze(!q.has('coarse')); scene.add(blaze.mesh); const f = blaze.fluid; f.at.value.set(0, 0, 0);
[[0, 0, 0.8], [0.6, 0.25, 0.5], [-0.65, -0.15, 0.5], [0.05, -0.6, 0.45]].forEach(([x, z, s], i) => { f.sources[i].set(x, 0.12, z, s); f.power[i].set(1.1, 1.2, 0, 0); });
const lamp = new PointLight(0xff7a2a, 60, 30, 2); lamp.position.set(0, 1.4, 0); scene.add(lamp);
const rp = new RenderPipeline(r), sp = pass(scene, cam) as N, c = sp.getTextureNode('output'), gl = bloom(c, 0.35, 0.6, 1) as N;
rp.outputNode = tsl.Fn(() => { const x = c.rgb.add(gl.rgb).mul(0.55).toVar(); const y = x.mul(x.mul(2.51).add(0.03)).div(x.mul(x.mul(2.43).add(0.59)).add(0.14)).clamp(0, 1); return tsl.vec4(y, 1); })();
let t = 0; const api = {
  blaze, cam, r, async run(sec: number, each?: (t: number, f: typeof blaze.fluid) => void) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { t += 1 / 60; each?.(t, f); offscreen(r, () => blaze.step(r, 1 / 60, 1)); if (i % 10 === 9) await new Promise(requestAnimationFrame); } rp.render(); await new Promise(requestAnimationFrame); },
};
Object.assign(window, { __p: api });
if (!q.has('test')) { let last = performance.now(); r.setAnimationLoop(now => { offscreen(r, () => blaze.step(r, Math.min((now - last) / 1000, 0.05))); last = now; rp.render(); }); }
