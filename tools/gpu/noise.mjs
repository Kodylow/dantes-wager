/** node tools/gpu/noise.mjs [--software]
 *  Milliseconds for twelve readings of noise over a 1080p picture in WebGPU, from near (4 units of noise from top to bottom) to far (1000): nothing, three's own, and src/render/noise.ts. In WebGL the card cannot be waited for finely enough, so it is not offered. */
import { createRequire } from 'node:module'; import { createServer } from 'vite';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const software = process.argv.includes('--software'), srv = await createServer({ server: { port: 5571, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const b = await pw.chromium.launch({ headless: software, channel: software ? undefined : 'chromium', args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', ...(software ? ['--use-gl=angle', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader'] : [])] }), p = await b.newPage(); p.on('pageerror', e => console.log('!', String(e).slice(0, 400))); p.on('console', m => { if (m.type() === 'error') console.log('!', m.text().slice(0, 600)); });
await p.goto(`http://localhost:5571/tools/gpu/noise.html`); await p.waitForFunction(() => window.ready, null, { timeout: 120000 }); p.setDefaultTimeout(600000); const r = await p.evaluate(x => window.trial(x), software);
for (const [k, v] of Object.entries(r)) console.log(k, JSON.stringify(v)); await b.close(); await srv.close();
