/** node tools/gpu/reads.mjs [level,level] [--port 5890]: how many pictures each material reads at once, the greediest first, and which go over sixteen.
 *  Sixteen is all that WebGPU promises (`maxSampledTexturesPerShaderStage`). One more and the whole scene goes missing there, while the photographs, which are taken in WebGL, still look right. Shadows and lit surroundings count too. No card is needed. */
import { openGame } from '../lab/page.mjs'; import { LEVELS } from '../../src/levels/index.ts';
const a = process.argv.slice(2), port = a.includes('--port') ? +a[a.indexOf('--port') + 1] : 5890, ids = !a[0] || a[0].startsWith('--') ? Object.keys(LEVELS) : a[0].split(','), MOST = 16; let bad = 0;
for (const id of ids) {
  const { page: p, load, close, errors } = await openGame({ port, width: 320 }); p.setDefaultTimeout(600000); await p.addInitScript(() => localStorage.setItem('inferno.quality', 'high'));
  if (!await load(id)) { console.log(`✗ ${id}: ${errors[0]}`); bad++; await close(); continue; }
  const reads = await p.evaluate(async () => {
    const g = window.__g, N = g.r._nodes, was = N.getForRender, most = new Map(), passed = new Map(), code = new Map(); g.paused = true;
    const see = (o, s) => { const seen = new Set((s?.fragmentShader?.match(/^\s*uniform\s.*sampler.*$|^.*var \w+ : texture_(?!storage).*$/gm) ?? [])), outs = s?.vertexShader?.match(/@location\( ?\d+ ?\)[^,;]*nodeVarying[^,;]*|^.*@location.*v_\w+.*$/gm) ?? []; const k = o.material.name || `${o.material.type} on ${o.object.name || o.object.parent?.name || 'a nameless thing'}`; if ((most.get(k)?.length ?? -1) < seen.size) most.set(k, [...seen]); if (new Set(outs).size > (passed.get(k)?.length ?? 0)) { passed.set(k, [...new Set(outs)]); code.set(k, s.vertexShader); } };
    N.getForRender = function (o, ...r) { const s = was.call(this, o, ...r); if (s?.then) s.then(q => see(o, q)); else see(o, s); return s; };
    const end = Date.now() + 240000; do { g.frame(1 / 60); await new Promise(f => setTimeout(f, 100)); } while (g.stage.loading && Date.now() < end); await g.legion?.coming; while (g.sim.cutscene) g.sim.endCutscene();
    // A level's own look about: every part of it is shown for one frame, wherever it stands.
    const hid = []; g.stage.scene.traverse(o => { if (o.isMesh && o.frustumCulled) { hid.push(o); o.frustumCulled = false; } }); g.paused = false; g.frame(1 / 60); g.paused = true; for (const o of hid) o.frustumCulled = true; await new Promise(f => setTimeout(f, 500));
    window.__passed = [...passed].map(([k, l]) => [k, l.length, code.get(k)]).sort((x, y) => y[1] - x[1]); return [...most].map(([k, l]) => [k, l.length]).sort((x, y) => y[1] - x[1]);
  });
  const hands = await p.evaluate(() => window.__passed); if (hands[0]?.[1]) { console.log(`${id}: passed from vertex to pixel, at most 16: ${hands.slice(0, 12).map(([k, n]) => `${k} ${n}`).join(', ')}`); if (hands[0][1] > MOST) { bad++; if (a.includes('--code')) console.log(hands[0][2]); } }
  const over = reads.filter(([, n]) => n > MOST); if (over.length) bad++; console.log(`${over.length ? '✗' : '✓'} ${id}: ${(over.length ? over : reads.slice(0, 3)).map(([k, n]) => `${k} ${n}`).join(', ')} (${reads.length} materials)`); await close();
}
process.exitCode = bad ? 1 : 0;
