import { BufferAttribute, Group, Mesh, MeshStandardNodeMaterial, TextureLoader, type BufferGeometry, type Object3D } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as TSL from 'three/tsl';
import { mx_noise_float as soft } from '../../noise.ts';
import { readScan } from '../../skins/scans.ts';
import { Bag, block } from './geo.ts';
import { LAND, MATTER, U, alive } from './matter.ts';

/* The hooded stone mourners, the only witnesses here: "no one keepeth guard" (10.9). Two were carved in courses of block and worn by tools/places/heresy_mourner.py. */
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { attribute, cameraViewMatrix, dot, float, luminance, mix, normalize, positionWorld, sin, smoothstep, uv, vec2, vec3, vec4, varying, texture } = T;
const DIR = 'assets/places/heresy/', loud = soft as N;
/** Place, height of the foot, turn and scale (1 is five metres), and which of the two carvings. */
const AT: [x: number, y: number, z: number, turn: number, k: number, kind: number][] = [
  [-19.6, 20, -135, Math.PI, 1.25, 0], [7.6, 20, -135, Math.PI, 1.25, 1], [-6, 20, -135, Math.PI, 1.5, 0], [-21.4, 4, -298.4, 0.25, 1.3, 0], [1.4, 4, -298.4, -0.25, 1.3, 1], [-74, -9, -304, 0, 4.2, 1], [-118, -11, -228, Math.PI, 4.6, 0], [-60.6, 9, -245.2, 0.5, 0.55, 0],
  [-30, -11, -226, 1.4, 5.5, 0], [24, -11, -232, -1.3, 5.5, 1], [-171, -11, -304, 0, 5, 0], [-203, -11, -256, Math.PI, 5.4, 1], [-162, -11, -250, Math.PI, 4.4, 0], [-20, -11, -178, Math.PI, 4.6, 0], [-32, -11, -96, 0.55, 4.4, 0],
];
function weathered(n: N, l: N): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), p = positionWorld, t = varying(attribute('tTurn', 'vec2')), b = n.sample(uv()).xyz.mul(2).sub(1), own = normalize(vec3(b.x, b.z, b.y.negate()));
  const world0 = vec3(own.x.mul(t.x).add(own.z.mul(t.y)), own.y, own.z.mul(t.x).sub(own.x.mul(t.y))), w = world0.abs().pow(4), li = l.sample(uv()), ao = li.x, slow = loud(p.mul(0.11)).mul(0.5).add(0.5), patch = loud(p.mul(vec3(0.7, 0.18, 0.7))).mul(0.5).add(0.5);
  const g = readScan('rock', p, w.div(w.x.add(w.y).add(w.z)), slow, 2.4), world = normalize(world0.sub(g.g.sub(world0.mul(dot(g.g, world0))).mul(0.7)));
  // Rubbed edges are pale and smoother; hollows hold soot; rain draws dark runs down him, and ash lies on whatever faces the sky.
  const rubbed = smoothstep(0.54, 0.8, li.y).mul(0.6).add(smoothstep(0.56, 0.85, li.z).mul(0.5)), sunk = smoothstep(0.5, 0.2, li.y), runs = smoothstep(0.6, 0.35, patch).mul(smoothstep(0.7, 0.2, world0.y)), dust = smoothstep(0.45, 0.9, world0.y).mul(slow.mul(0.7).add(0.2));
  const rock = mix(vec3(luminance(g.c)), g.c, 0.4).mul(mix(vec3(0.13, 0.112, 0.102), vec3(0.225, 0.2, 0.182), slow)).mul(float(1).sub(runs.mul(0.45))).mul(float(1).sub(sunk.mul(0.6))), stone = mix(rock.mul(rubbed.mul(0.6).add(1)), vec3(0.19, 0.182, 0.178).mul(luminance(g.c).mul(0.5).add(0.5)), dust);
  m.colorNode = stone.mul(ao.mul(0.65).add(0.35)); m.aoNode = ao.max(0.02); m.roughnessNode = g.r.mul(0.4).add(0.55).sub(rubbed.mul(0.14)).clamp(0.4, 1); m.normalNode = cameraViewMatrix.mul(vec4(world, 0)).xyz.normalize();
  // The fires he stands among light him from below.
  const lit = LAND.map.sample(p.xz.add(world0.xz.mul(4)).sub(vec2(LAND.x, LAND.z)).div(vec2(LAND.w, LAND.d))).level(3), rise = p.y.add(9).max(0).mul(-0.13).exp(), warm = lit.x.mul(lit.x).mul(LAND.top).mul(rise).mul(float(0.6).sub(world.y.mul(0.5)).max(0)).mul(ao);
  m.emissiveNode = stone.mul(vec3(1, 0.3, 0.055)).mul(warm).mul(4).mul(sin(U.fire.mul(6.1).add(p.x.mul(0.3))).mul(0.08).add(1)).mul(float(1).sub(U.still.mul(0.6))).mul(alive(p.x)); return m;
}
export function mourners(): Object3D {
  const g = new Group(), feet = new Bag(); for (const [x, y, z, a, k] of AT) if (k > 3) feet.add(MATTER.tomb, block(3.4 * k, 1.5, 3.2 * k, 0.2), x, y - 0.7, z, a, false); feet.into(g);
  g.userData.ready = (async () => {
    const tl = new TextureLoader(), get = async (n: string) => { const t = await tl.loadAsync(`${DIR}${n}.webp`); t.flipY = false; t.anisotropy = 8; return texture(t); };
    const [file, n, l] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}mourners.glb`), get('mourners-n'), get('mourners-l')]), m = weathered(n, l), bag = new Bag();
    file.scene.updateMatrixWorld(true); const cut = (name: string) => { const o = file.scene.getObjectByName(name) as Mesh, q = o.geometry.clone() as BufferGeometry; for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') q.deleteAttribute(a); for (const a of Object.keys(q.attributes)) { const v = q.getAttribute(a), f = new Float32Array(v.count * v.itemSize); for (let i = 0; i < v.count; i++) for (let c = 0; c < v.itemSize; c++) f[i * v.itemSize + c] = v.getComponent(i, c); q.setAttribute(a, new BufferAttribute(f, v.itemSize)); } return q.applyMatrix4(o.matrixWorld); };
    const kinds = [cut('mourner0'), cut('mourner1')];
    for (const [x, y, z, a, k, kind] of AT) { const q = kinds[kind].clone().scale(k, k, k), turn = new Float32Array(q.getAttribute('position').count * 2); for (let i = 0; i < turn.length; i += 2) { turn[i] = Math.cos(a); turn[i + 1] = Math.sin(a); } q.setAttribute('tTurn', new BufferAttribute(turn, 2)); bag.add(m, q, x, y, z, a, true); }
    bag.into(g);
  })().catch(e => console.error('The mourners could not be fetched', e));
  return g;
}
