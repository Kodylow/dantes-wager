/** Gives the head of a grown body the whole of itself: horns, ears and jaw whose points had been tied in part to the shoulders, and were drawn out into slabs when he moved. `node tools/assets/nod.mjs <body.glb> <gltf-transform folder>`
 *  And gives the round of each shoulder to its arm by how far out it lies: points that hung from the trunk alone were left behind when the arm rose, with a sheet of skin between.
 *  What counts as head lies ahead of a plane through throat and nape, and above the breast: the same that src/render/body/sever.ts cuts along (HUNCH). */
import { pathToFileURL } from 'node:url';
const [file, kit] = process.argv.slice(2), from = p => import(pathToFileURL(`${kit}/${p}`).href), here = p => import(new URL(`../../node_modules/${p}`, import.meta.url).href);
const { NodeIO } = await from('core/dist/index.js'), { ALL_EXTENSIONS } = await from('extensions/dist/index.js'), { MeshoptDecoder, MeshoptEncoder } = await here('meshoptimizer/index.js'), T = await here('three/build/three.module.js');
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), d = await io.read(file);
const NECK = 2.135, LEAN = -1.376, /** The round of the shoulder: all trunk within the one, all arm beyond the other. The joint is at 0.5. */ INNER = 0.32, OUTER = 0.7, /** Under the arm the flank keeps its own this much further out, or it is hauled up with the hand. */ PIT = 0.17, rise = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
for (const n of d.getRoot().listNodes()) {
  const m = n.getMesh(), sk = n.getSkin(); if (!m || !sk) continue; const J = sk.listJoints(), ib = sk.getInverseBindMatrices(), M = J.map((j, i) => new T.Matrix4().fromArray(j.getWorldMatrix()).multiply(new T.Matrix4().fromArray(ib.getElement(i, [])))), at = n => J.findIndex(j => j.getName() === n), head = at('Head'), limb = J.map(j => /Arm|Hand|Thumb|Index|Middle|Ring|Pinky|Little/.test(j.getName())), upper = [at('LeftArm'), at('RightArm')];
  for (const p of m.listPrimitives()) {
    const P = p.getAttribute('POSITION'), JI = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'); let moved = 0;
    for (let i = 0; i < P.getCount(); i++) {
      const w = W.getElement(i, []), j = JI.getElement(i, []), v = new T.Vector3().fromArray(P.getElement(i, [])), r = new T.Vector3(); w.forEach((x, a) => { if (x) r.addScaledVector(v.clone().applyMatrix4(M[j[a]]), x); });
      const k = rise(0, 0.07, Math.min(r.y - NECK + r.z * LEAN, r.y - NECK - 0.8 * r.z + 0.09)), out = Math.abs(r.x), arm = k <= 0 && out > INNER && r.y > 1.45; if (k <= 0 && !arm) continue;
      const was = new Map(); w.forEach((x, a) => was.set(j[a], (was.get(j[a]) ?? 0) + x * (1 - k))); if (k > 0) was.set(head, (was.get(head) ?? 0) + k);
      if (arm) { const pit = PIT * rise(1.92, 1.7, r.y), want = rise(INNER + pit, OUTER + pit, out); let has = 0; for (const [b, x] of was) if (limb[b]) has += x; for (const [b, x] of was) was.set(b, limb[b] ? (has > 0 ? x * Math.min(1, want / has) : 0) : x * (has < 1 ? (1 - want) / (1 - has) : 0)); const own = upper[r.x < 0 ? 0 : 1]; if (has < want) was.set(own, (was.get(own) ?? 0) + want - has); } const best = [...was].sort((a, b) => b[1] - a[1]).slice(0, 4); while (best.length < 4) best.push([0, 0]);
      // Whole steps of a 255th that add up, so that nothing is pulled out of place.
      const sum = best.reduce((s, b) => s + b[1], 0), q = best.map(b => Math.round(b[1] / sum * 255)); q[0] += 255 - q.reduce((a, b) => a + b, 0); JI.setElement(i, best.map(b => b[0])); W.setElement(i, q.map(x => x / 255)); moved++;
    }
    console.log(m.getName(), moved, 'of', P.getCount(), 'points');
  }
}
await io.write(file, d);
