import { readFileSync } from 'node:fs'; import { expect, test } from 'vitest'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'; import { MeshBasicMaterial, type Mesh } from 'three';
// @ts-expect-error a plain script
import { hash, listed, unpicture } from '../tools/store.mjs';

const body = readFileSync('public/assets/body/umbra-hood.glb');
const read = async (b: Buffer) => { const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => ({ name: 'no pictures here', loadMaterial: async () => new MeshBasicMaterial() })).parseAsync(new Uint8Array(b).buffer, ''), out: string[] = []; g.scene.traverse(o => { const m = o as Mesh; if (m.isMesh) for (const [k, a] of Object.entries(m.geometry.attributes)) out.push(`${m.name} ${k} ${a.count} ${hash(Buffer.from(a.array.buffer as ArrayBuffer, a.array.byteOffset, a.array.byteLength))}`); }); return out; };
test('a body gives up its pictures whole and keeps every corner', async () => {
  const pics: Buffer[] = [], thin = unpicture(body, (b: Buffer) => { pics.push(Buffer.from(b)); return `../in/${pics.length}.webp`; })!;
  expect(pics.length).toBe(3); for (const p of pics) { expect(p.toString('latin1', 0, 4)).toBe('RIFF'); expect(p.readUInt32LE(4) + 8).toBeLessThanOrEqual(p.length + 1); }
  expect(thin.length).toBeLessThan(body.length - pics.reduce((a, p) => a + p.length, 0) + 512); expect(thin.readUInt32LE(8)).toBe(thin.length);
  const was = await read(body); expect(was.length).toBeGreaterThan(4); expect(await read(thin)).toEqual(was);
  expect(unpicture(thin, () => '')).toBeNull();
});
test('reads what the store answers, plain or quoted', () => {
  const a = { opaque_id: 'a'.repeat(32), url: '/_blob/x', sha256: '1'.repeat(64), source_sha256: '2'.repeat(64) }, b = { ...a, opaque_id: 'b'.repeat(32), sha256: '3'.repeat(64) }, want = { [a.sha256]: a.opaque_id, [b.sha256]: b.opaque_id };
  expect(listed(JSON.stringify({ assets: [a, b] }))).toEqual(want); expect(listed(JSON.stringify(JSON.stringify([a, b])))).toEqual(want); expect(listed('')).toEqual({});
});
