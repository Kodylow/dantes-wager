import { readFileSync } from 'node:fs';
import type { SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { expect, it } from 'vitest';
import { stillOf } from './index.ts';
import { bodyOf, SUITS } from './suits.ts';

/** What the Hawk leaves out for his living face are squares of his own picture. In a set's picture the same squares hold gloves, thighs and skirts, and for a while all ten were seen without them. */
it.each(SUITS.filter(s => s !== 'hawk' && s !== 'pilgrim'))('%s is seen whole, and has no head but the living one', async suit => {
  const b = readFileSync(`public/assets/body/${bodyOf(suit)}.glb`), at = b.readUInt32LE(12), J = JSON.parse(b.toString('utf8', 20, 20 + at)); delete J.images; delete J.textures; delete J.samplers; for (const m of J.materials) for (const k in m) if (k !== 'name') delete m[k]; J.extensionsUsed = J.extensionsRequired = ['EXT_meshopt_compression', 'KHR_mesh_quantization'];
  const said = JSON.stringify(J), head = Buffer.from(said.padEnd(Math.ceil(said.length / 4) * 4)), all = Buffer.concat([b.subarray(0, 20), head, b.subarray(20 + at)]); all.writeUInt32LE(all.length, 8); all.writeUInt32LE(head.length, 12);
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer, ''); let skin!: SkinnedMesh; g.scene.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) skin = o as SkinnedMesh; });
  const names = skin.skeleton.bones.map(o => o.name), s = skin.geometry.getAttribute('skinIndex'), w = skin.geometry.getAttribute('skinWeight'), n = { Left: 0, Right: 0 };
  for (let i = 0; i < s.count; i++) { let most = 0; for (let k = 1; k < 4; k++) if (w.getComponent(i, k) > w.getComponent(i, most)) most = k; const of = /^(Left|Right)(Index|Middle|Ring|Pinky|Thumb)/.exec(names[s.getComponent(i, most)]!); if (of) n[of[1] as 'Left']++; }
  expect(Math.min(n.Left, n.Right)).toBeGreaterThan(200); expect(stillOf(suit)!.still).toEqual([]);
});
