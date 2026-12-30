/** node src/render/elements/preview/shot.mjs --out shots/el [--webgpu] name=seconds[@js over (t, f) each tick] ...   Each picture goes on from the last. */
import { createServer } from 'vite'; import { createRequire } from 'node:module'; import { mkdirSync, writeFileSync } from 'node:fs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a.splice(i, 2)[1]; }, flag = k => { const i = a.indexOf('--' + k); return i >= 0 && !!a.splice(i, 1); };
const out = opt('out', 'shots/el'), port = +opt('port', 5350), w = +opt('w', 960), extra = opt('q', ''), gpu = flag('webgpu'); mkdirSync(out, { recursive: true });
const srv = await createServer({ server: { port, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const b = await pw.chromium.launch({ args: gpu ? ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan'] : ['--use-gl=angle', '--use-angle=swiftshader'] }), p = await b.newPage({ viewport: { width: w, height: Math.round(w * 9 / 16) } });
p.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 1500)); }); p.on('pageerror', e => console.log('page', String(e)));
await p.goto(`${srv.resolvedUrls.local[0]}src/render/elements/preview/index.html?test${gpu ? '' : '&gl'}${extra ? '&' + extra : ''}`); await p.waitForFunction(() => window.__p, null, { timeout: 60000 });
for (const x of a) { const [name, rest] = [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)], [sec, js] = rest.split('@'), t = Date.now(); await p.evaluate(([s, js]) => window.__p.run(s, js ? new Function('t', 'f', js) : undefined), [+sec, js]); writeFileSync(`${out}/${name}.png`, await p.screenshot({ timeout: 120000 })); console.log(name, Date.now() - t, 'ms'); }
await b.close(); await srv.close();
