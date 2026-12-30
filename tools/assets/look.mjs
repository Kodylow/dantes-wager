/** node tools/assets/look.mjs out.png "body=..&clip=.." ["..." more strips, stacked]  : photographs view.html. */
import { createServer } from 'vite'; import { createRequire } from 'node:module'; const { chromium } = createRequire('/')('playwright'); import { writeFileSync } from 'node:fs';
const [out, ...qs] = process.argv.slice(2), port = 5400 + Math.floor(process.pid % 400), v = await createServer({ server: { port, hmr: false }, logLevel: 'error' }); await v.listen();
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); 
const one = async (q, i) => { const p = await b.newPage({ viewport: { width: +(new URLSearchParams(q).get('w') ?? 1600), height: +(new URLSearchParams(q).get('h') ?? 420) } }); p.on('console', m => m.type() === 'error' && console.log('ERR', m.text().slice(0, 300))); p.on('pageerror', e => console.log('PAGE', e.message.slice(0, 300)));
  await p.goto(`http://localhost:${port}/tools/assets/${process.env.PAGE ?? "view"}.html?${q}`); await p.waitForFunction('window.ready', null, { timeout: 90000 }).catch(e => console.log('TIMEOUT')); await p.screenshot({ path: qs.length > 1 ? out.replace('.png', `-${i}.png`) : out }); await p.close(); }, left = qs.map((q, i) => [q, i]);
await Promise.all([0, 1, 2].map(async () => { for (let n; n = left.shift();) await one(...n); }));   // three at a time
await b.close(); await v.close();
