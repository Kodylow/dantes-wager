import { openGame } from './lab/page.mjs';
const { page, load, close } = await openGame({ port: 5551, width: 480 });
await load('gym'); await load('wood');
const o = await page.evaluate(async () => { const g = window.__g, out = []; const sc = g.scene ?? g.stage?.scene ?? g.post.scene; const cam = g.rail.cam;
 let list = []; sc.traverse(m => { if (m.isMesh) for (const q of [m.material].flat()) if (q.isMeshPhysicalNodeMaterial || q.isMeshPhysicalMaterial || q.isMeshStandardNodeMaterial) list.push([m, q]); });
 const seen = new Set; for (const [m, q] of list) { if (seen.has(q)) continue; seen.add(q); try { const s = await g.r.debug.getShaderAsync(sc, cam, m); const v = s.vertexShader.split('\n').filter(l => /^\s*(smooth |flat |centroid )?(out|varying) /.test(l) || /@location\(.*@?(interpolate)?.*nodeVarying/.test(l)); out.push([v.length, m.name, q.name, q.type, m.type, v.map(x => x.trim()).join(' | '), v.length > 13 ? s.vertexShader.slice(s.vertexShader.indexOf('void main')) : '']); } catch (e) { out.push([-1, m.name, String(e).slice(0, 100)]); } }
 return [Object.keys(g).join(), ...out.sort((a, b) => b[0] - a[0])]; });
import { writeFileSync } from 'fs'; writeFileSync('/tmp/h11/vary.json', JSON.stringify(o, null, 1)); console.log(o.length, o[0].slice(0, 200)); for (const r of o.slice(1, 9)) console.log(r.slice(0, 6).join(' ; ').slice(0, 900)); await close();
