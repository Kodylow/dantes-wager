/** node tools/shot.mjs <level> [--at 0,3,7] [--scene id:shot,...] [--w 960] [--port 5300] [--out shots] [--webgpu]
 *  Bot-plays to each route index and photographs it. Any console error fails the run. Pick your own --port when working in parallel. */
import { createServer } from 'vite'; import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, level = a[0] ?? 'gym', out = opt('out', 'shots'), w = +opt('w', 960); mkdirSync(out, { recursive: true });
const srv = await createServer({ server: { port: +opt('port', 5300), hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const b = await pw.chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] }), p = await b.newPage({ viewport: { width: w, height: Math.round(w * 9 / 16) } }), errs = [];
p.on('console', m => { if (m.type() === 'error' || /unknown prop|missing scene/.test(m.text())) errs.push(m.text()); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto(`${srv.resolvedUrls.local[0]}?test&level=${level}${a.includes('--webgpu') ? '' : '&gl'}`); await p.waitForFunction(() => window.__g, null, { timeout: 60000 }).catch(() => {});
const snap = async (name, fn, arg) => { const t = Date.now(), i = await p.evaluate(fn, arg); await p.screenshot({ path: `${out}/${name}.png` }); console.log(name, JSON.stringify(i), `${Date.now() - t}ms`); };
try {
  const scenes = opt('scene', '');
  if (scenes) for (const s of scenes.split(',')) { const [id, i] = s.split(':'); await snap(`${id}-${i}`, async ([id, i]) => { const g = window.__g; g.showShot(id, +i); for (let k = 0; k < 4; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } return g.info(); }, [id, i]); }
  else for (const n of opt('at', '0').split(',').map(Number)) await snap(`${level}-${n}`, async n => { const g = window.__g; if (n) g.ff(n); for (let k = 0; k < 8; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } return g.info(); }, n);
} catch (e) { errs.push(String(e)); }
await b.close(); await srv.close(); if (errs.length) { console.error('ERRORS\n' + [...new Set(errs)].slice(0, 12).join('\n')); process.exit(1); }
