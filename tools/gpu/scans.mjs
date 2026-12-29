/** node tools/gpu/scans.mjs [--software]
 *  Milliseconds for four layers of scanned rock over a 1080p picture in WebGPU, on level, tilted and cornered faces, near and far: nothing, readScan as it is, and cheaper ways of reading it. */
import { createRequire } from 'node:module'; import { createServer } from 'vite';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const software = process.argv.includes('--software'), srv = await createServer({ server: { port: 5572, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const b = await pw.chromium.launch({ headless: software, channel: software ? undefined : 'chromium', args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', ...(software ? ['--use-gl=angle', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader'] : [])] }), p = await b.newPage(); p.on('pageerror', e => console.log('!', String(e).slice(0, 400))); p.on('console', m => { if (m.type() === 'error') console.log('!', m.text().slice(0, 600)); });
await p.goto(`http://localhost:5572/tools/gpu/scans.html`); await p.waitForFunction(() => window.ready, null, { timeout: 120000 }); p.setDefaultTimeout(600000); const r = await p.evaluate(x => window.trial(x), software);
for (const [k, v] of Object.entries(r)) console.log(k, JSON.stringify(v)); await b.close(); await srv.close();
