/** node tools/varyings.mjs [level...]: how many things each material passes from corner to pixel.
 *  A card takes sixteen (WebGPU's limit); one material over it and the whole picture is lost, and drawing in software never says so.
 *  Counted here in WebGL; on a card light and shadow add two, so more than fourteen fails. */
import { openGame } from './lab/page.mjs';
const { page, load, close } = await openGame({ port: 5552, width: 320 }), MOST = 14; let bad = 0;
const ids = process.argv.slice(2).filter(x => !x.startsWith('-')), all = ids.length ? ids : await load('gym') && await page.evaluate(async () => Object.keys((await import('/src/levels/index.ts')).LEVELS));
for (const id of all) {
  if (!await load(id)) { console.log(id, 'did not load'); bad++; continue; }
  const o = await page.evaluate(async () => { const g = window.__g, sc = g.scene ?? g.stage?.scene ?? g.post.scene, seen = new Set, list = [], out = []; sc.traverse(m => { if (m.isMesh || m.isSprite || m.isPoints || m.isLine) for (const q of [m.material].flat()) if (q && !seen.has(q)) { seen.add(q); list.push([m, q]); } });
    for (const [m, q] of list) { const had = m.material; m.material = q; try { const s = await g.r.debug.getShaderAsync(sc, g.rail.cam, m); out.push([(s.vertexShader.match(/^\s*(?:(?:smooth|flat|centroid|highp|mediump) )*out /gm) ?? []).length, `${m.name || m.parent?.name || '?'} / ${q.name || q.type}`]); } catch (e) { out.push([99, `${m.name} / ${q.name}: ${String(e).slice(0, 90)}`]); } m.material = had; } return out.sort((a, b) => b[0] - a[0]); });
  const over = o.filter(x => x[0] > MOST); bad += over.length; console.log(`${over.length ? '✗' : ' '} ${id.padEnd(14)} ${o.length} materials, most ${o[0]?.[0]} (${o[0]?.[1]})`); for (const x of over.slice(0, 8)) console.log('   ', x[0], x[1]);
}
await close(); process.exit(bad ? 1 : 0);
