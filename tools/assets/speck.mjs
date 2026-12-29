/** node speck.mjs <node_modules with @gltf-transform> <unpacked body> <out.glb> <triangles> : a body for the far end of a crowd. No texture and no seams, so it can be far thinner than `gltf-transform simplify` leaves it. */
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const [, , mods, src, out, n] = process.argv, from = createRequire(`${mods}/x.js`), get = id => import(pathToFileURL(from.resolve(id)).href);
const { NodeIO } = await get('@gltf-transform/core'), { ALL_EXTENSIONS } = await get('@gltf-transform/extensions'), { weld, simplify, prune, normals } = await get('@gltf-transform/functions'), { MeshoptSimplifier, MeshoptDecoder } = await get('meshoptimizer');
await MeshoptSimplifier.ready; const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(src);
for (const m of doc.getRoot().listMaterials()) m.setBaseColorTexture(null).setNormalTexture(null).setMetallicRoughnessTexture(null).setAlphaMode('OPAQUE');
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { p.setAttribute('TEXCOORD_0', null); p.setAttribute('NORMAL', null); // one point, one joint list: seams go when only the place counts
  const P = p.getAttribute('POSITION'), at = new Map(), I = p.getIndices(), key = i => P.getElement(i, []).map(v => Math.round(v * 1e4)).join(); I.setArray(new Uint32Array(Array.from(I.getArray(), i => { const k = key(i); if (!at.has(k)) at.set(k, i); return at.get(k); }))); }
const count = () => doc.getRoot().listMeshes()[0].listPrimitives()[0].getIndices().getCount() / 3; await doc.transform(prune(), weld());
await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: +n / count(), error: 1 }), normals({ overwrite: true }), weld(), prune()); console.log('LEFT', count()); await new NodeIO().registerExtensions(ALL_EXTENSIONS).write(out, doc);
