// node arrays.mjs <body.glb> <out>: a body as plain arrays for drape.py. Needs, outside this repository: npm i @gltf-transform/core @gltf-transform/extensions meshoptimizer
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer'; import { writeFileSync } from 'node:fs';
await MeshoptDecoder.ready; const d = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(process.argv[2]); const r = d.getRoot(), out = process.argv[3];
const n = r.listNodes().find(n => n.getMesh()), p = n.getMesh().listPrimitives()[0], sk = n.getSkin(), arr = {};
for (const s of p.listSemantics()) { const a = p.getAttribute(s), k = a.getElementSize(), f = new Float32Array(a.getCount() * k), e = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); f.set(e, i * k); } arr[s] = k; writeFileSync(`${out}.${s}.f32`, Buffer.from(f.buffer)); }
writeFileSync(`${out}.idx.u32`, Buffer.from(new Uint32Array(p.getIndices().getArray()).buffer)); const ib = sk?.getInverseBindMatrices(), js = sk?.listJoints() ?? [];
writeFileSync(out + '.skin.json', JSON.stringify({ arr, meshWorld: n.getWorldMatrix(), joints: js.map((j, i) => ({ name: j.getName(), parent: j.getParentNode()?.getName(), t: j.getTranslation(), r: j.getRotation(), world: j.getWorldMatrix(), inv: ib.getElement(i, []) })) }));
r.listTextures().forEach((t, i) => writeFileSync(`${out}-tex${i}.webp`, t.getImage()));
