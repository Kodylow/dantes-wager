/** node tools/horde/shots.mjs outdir "name=query#ticks,ticks" ... : photographs wreck.html, one picture after each lot of ticks. */
import { createServer } from 'vite'; import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; const { chromium } = createRequire('/')('playwright');
const [dir, ...jobs] = process.argv.slice(2), port = +(process.env.PORT ?? 5480); mkdirSync(dir, { recursive: true });
const v = await createServer({ server: { port, strictPort: true, hmr: false }, logLevel: 'error' }); await v.listen(); const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? (await import('node:fs')).existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const j of jobs) {
  const i = j.indexOf('='), name = j.slice(0, i), [query, ticks] = j.slice(i + 1).split('#'), p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }); p.on('pageerror', e => console.log('PAGE', e.message)); p.on('console', m => ['error', "warning"].includes(m.type()) && !/404/.test(m.text()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.text().slice(0, 300)));
  await p.goto(`http://localhost:${port}/tools/horde/wreck.html?${query}`); await p.waitForFunction('window.ready', null, { timeout: 240000 });
  if (!ticks) { await p.screenshot({ path: `${dir}/${name}.png` }); console.log(name); } else { let k = 0; for (const n of ticks.split(',')) { const t = await p.evaluate(n => window.go(n), +n); await p.screenshot({ path: `${dir}/${name}-${k++}.png` }); console.log(name, k, t); } }
  await p.close();
}
await b.close(); await v.close();
