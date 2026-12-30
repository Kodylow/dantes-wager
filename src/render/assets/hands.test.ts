import { readFileSync } from 'node:fs';
import type { SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { expect, it } from 'vitest';
import { stillOf } from './index.ts';

/** A living face takes the place of the head and eyes that a body was built with, and they are left out by where they lie in its picture. For a while that square held his gloves as well, and Dante fought without hands. */
it.each(['hawk', 'hawk-bare2'])('%s keeps every finger when his old head is left out', async file => {
  const b = readFileSync(`public/assets/body/${file}.glb`), at = b.readUInt32LE(12), J = JSON.parse(b.toString('utf8', 20, 20 + at)); delete J.images; delete J.textures; delete J.samplers; for (const m of J.materials) for (const k in m) if (k !== 'name') delete m[k]; delete J.extensionsUsed; delete J.extensionsRequired; J.extensionsUsed = J.extensionsRequired = ['EXT_meshopt_compression', 'KHR_mesh_quantization'];
  const head = Buffer.from(JSON.stringify(J).padEnd(Math.ceil(JSON.stringify(J).length / 4) * 4)), rest = b.subarray(20 + at), all = Buffer.concat([b.subarray(0, 20), head, rest]); all.writeUInt32LE(all.length, 8); all.writeUInt32LE(head.length, 12);
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer, ''); let skin!: SkinnedMesh; g.scene.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) skin = o as SkinnedMesh; });
  const names = skin.skeleton.bones.map(o => o.name), q = skin.geometry, t = q.getAttribute('uv'), s = q.getAttribute('skinIndex'), w = q.getAttribute('skinWeight'), fingers = { Left: 0, Right: 0 }, gone: string[] = [];
  for (let i = 0; i < t.count; i++) {
    let most = 0; for (let k = 1; k < 4; k++) if (w.getComponent(i, k) > w.getComponent(i, most)) most = k; const n = names[s.getComponent(i, most)]!, of = /^(Left|Right)(Index|Middle|Ring|Pinky|Thumb)/.exec(n); if (!of) continue; fingers[of[1] as 'Left']++;
    const x = t.getX(i), y = t.getY(i); if (stillOf('hawk')!.still.some(r => x >= r[0] && y >= r[1] && x <= r[2] && y <= r[3])) gone.push(n);
  }
  expect(Math.min(fingers.Left, fingers.Right)).toBeGreaterThan(200); expect(gone).toEqual([]);
});
