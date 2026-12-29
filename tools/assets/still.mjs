/** node tools/assets/still.mjs outdir "name=query" ...: photographs duel.html. */
import { createServer } from 'vite'; import { createRequire } from 'node:module'; const { chromium } = createRequire('/')('playwright');
const [dir, ...qs] = process.argv.slice(2), port = 6000 + process.pid % 200, v = await createServer({ server: { port, hmr: false }, logLevel: 'error' }); await v.listen(); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(qs.map(async s => { const i = s.indexOf('='), p = await b.newPage({ viewport: { width: +(process.env.W ?? 1280), height: +(process.env.H ?? 720) } }); p.on('pageerror', e => console.log('PAGE', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 300)));
  await p.goto(`http://localhost:${port}/tools/assets/duel.html?frame&${s.slice(i + 1)}`); await p.waitForFunction('window.ready', null, { timeout: 100000 }); for (let k = 0; k < 4; k++) await p.evaluate(() => window.go(1)); await p.screenshot({ path: `${dir}/${s.slice(0, i)}.png` }); console.log(s.slice(0, i)); }));
await b.close(); await v.close();
