/** node src/render/guardians/preview/shot.mjs <kind> --port 53xx [--out shots/<you>] <when> ...
 *  <when> is `name=expr` or `name=expr@ex,ey,ez>lx,ly,lz[,fov]`: play until the JS expression over `s` (the sim) and `g` (the guardian) holds, then photograph,
 *  from the follow camera or from a fixed one. Coordinates may be expressions in s and g too. With none, one picture at the start and every 20 s.
 *  Shots are taken in order in one playthrough. Prefix the expression with `+` to add seconds: `later=+1.5`. */
import { createServer } from 'vite'; import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a.splice(i, 2)[1]; }, port = +opt('port', 5390), out = opt('out', 'shots/guardians'), w = +opt('w', 960), seed = opt('seed', '1'), kind = a.shift() ?? 'cerberus'; mkdirSync(out, { recursive: true });
const shots = a.length ? a : ['start=true', ...[20, 40, 60, 80].map(t => `t${t}=s.time>=${t}`)];
const srv = await createServer({ server: { port, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] }), p = await b.newPage({ viewport: { width: w, height: Math.round(w * 9 / 16) } }), errs = [];
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(String(e)));
await p.route('**/preview/assets/**', r => r.continue({ url: r.request().url().replace('/src/render/guardians/preview/assets/', '/assets/') })); await p.goto(`${srv.resolvedUrls.local[0]}src/render/guardians/preview/index.html?test&gl&kind=${kind}&seed=${seed}`); await p.waitForFunction(() => window.__p, null, { timeout: 90000 }).catch(() => {});
try {
  for (const x of shots) {
    const i = x.indexOf('='), name = x.slice(0, i), [when, cam] = x.slice(i + 1).split('@'), t = Date.now();
    const info = await p.evaluate(async ([when, cam]) => {
      const { sim: s, until, draw } = window.__p, g = s.guardians.all[0], t0 = s.time, f = when.startsWith('+') ? () => s.time >= t0 + +when.slice(1) : new Function('s', 'g', `return ${when}`);
      until(() => f(s, g)); const ev = c => new Function('s', 'g', `return [${c}]`)(s, g); let eye, look; if (cam) [eye, look] = cam.split('>').map(ev); let r; for (let k = 0; k < 6; k++) { r = draw(1 / 60, eye, look, look?.[3]); await new Promise(requestAnimationFrame); } return r;
    }, [when, cam]);
    await p.screenshot({ path: `${out}/${kind}-${name}.png` }); console.log(name, JSON.stringify(info), `${Date.now() - t}ms`);
  }
} catch (e) { errs.push(String(e)); }
await b.close(); await srv.close(); if (errs.length) { console.error('ERRORS\n' + [...new Set(errs)].slice(0, 12).join('\n')); process.exit(1); }
