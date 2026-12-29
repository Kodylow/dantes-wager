/** Temporary: load time with shaders built abreast against one after another, on one machine, turn about. */
import { createServer } from 'vite'; import { createRequire } from 'node:module'; import { cpus } from 'node:os'; const pw = createRequire(import.meta.url)('playwright');
const srv = await createServer({ server: { port: 5700, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen(); console.log('cores', cpus().length);
const once = async (id, api, how) => {
  const b = await pw.chromium.launch({ headless: false, channel: 'chromium', args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1920, height: 1080 } }), errs = []; p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 200)); }); p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  const t = Date.now(); await p.goto(`${srv.resolvedUrls.local[0]}?test&quality=high&level=${id}&warm=${how}${api === 'webgl' ? '&gl' : ''}`); await p.waitForFunction(() => window.__g && !window.__g.opening, null, { timeout: 180000 }); const load = (Date.now() - t) / 1000;
  // Whatever was missed shows as a long first second of play.
  const worst = await p.evaluate(async () => { const g = window.__g; g.ff(0); let l = await new Promise(requestAnimationFrame), w = 0; for (let k = 0; k < 90; k++) { while (g.sim.cutscene) g.sim.endCutscene(); g.frame(1 / 60); const t = await new Promise(requestAnimationFrame); w = Math.max(w, t - l); l = t; } return Math.round(w); });
  const marks = await p.evaluate(() => performance.getEntriesByType('mark').map(m => `${m.name} ${(m.startTime / 1000).toFixed(1)}`).join(', ')); console.log(`${id} ${api} ${how}: ${marks}; load ${load.toFixed(1)} s, worst frame after ${worst} ms ${[...new Set(errs)].join(' | ')}`); await b.close();
};
const [, , id, how] = process.argv; await fetch(srv.resolvedUrls.local[0] + 'src/main.ts').then(r => r.text());
// The Mac keeps built shaders, so only the first of these is what a new player waits for.
for (let k = 0; k < 2; k++) await once(id, 'webgpu', how);
await srv.close();

