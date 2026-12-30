/** node tools/gpu/run.mjs <level,level|all> [--api webgpu,webgl] [--points 4] [--seconds 6] [--size 1920x1080] [--quality high] [--film 6] [--channel chrome] [--port 5500] [--out shots/gpu] [--software]
 *  Plays each level on a real graphics card and records what a person would get: stills, a short film, frame times, load time and every browser error.
 *  Refuses to run without a card, because software numbers mean nothing; --software only checks that the tool itself works.
 *  Writes <out>/index.html, <out>/report.md, <out>/results.json, <out>/<api>/<level>-<point>.jpg and .webm. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { createServer } from 'vite';
import { LEVELS } from '../../src/levels/index.ts'; import { flag, has, levelsFrom, whole } from '../lab/args.ts'; import { playTo } from '../lab/page.mjs'; import { report } from './report.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const ids = levelsFrom(process.argv[2]), out = flag('out', 'shots/gpu'), apis = flag('api', 'webgpu,webgl').split(','), most = whole('points', 4), seconds = whole('seconds', 6), film = +flag('film', '6'), quality = flag('quality', 'high'), [width, height] = flag('size', '1920x1080').split('x').map(Number), software = has('software'), channel = flag('channel', '') || undefined;
if (apis.some(a => a !== 'webgpu' && a !== 'webgl') || !(width > 0 && height > 0)) { console.error('--api takes webgpu and webgl; --size looks like 1920x1080'); process.exit(1); }
const srv = await createServer({ server: { port: whole('port', 5500), hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const linux = process.platform === 'linux', awake = ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'];
const args = software ? [...awake, '--use-webgpu-adapter=swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] : linux ? [...awake, '--enable-features=Vulkan', '--use-angle=vulkan', '--disable-vulkan-surface'] : awake;
const results = [];

/** In the page: which card is drawing, or null for WebGPU that is not there. */
const card = async api => {
  if (api === 'webgpu') { const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!a) return null; const i = a.info; return { name: [i.vendor, i.architecture, i.device, i.description].filter(Boolean).join(' '), soft: !!i.isFallbackAdapter }; }
  const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return null; const x = gl.getExtension('WEBGL_debug_renderer_info'); return { name: String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), soft: false };
};
/** In the page: plays on with the bot. First at the screen's own pace, for smoothness; then six frames at a time as fast as the card can finish them, for the true cost: asking after each single frame
 *  would mostly time how often the browser listens for the answer. */
const measure = async seconds => {
  const g = window.__g, s = g.sim, gpu = g.r.backend.device, gl = gpu ? null : document.getElementById('view').getContext('webgl2'), px = new Uint8Array(4);
  // Reading the screen waits for the card. The game may have left another target bound, where this read would fail and wait for nothing.
  const settle = () => { const was = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was); };
  // Six frames go out between two screen refreshes, and three.js would draw the scene only for the first unless told that each is a new one.
  const done = () => gpu ? gpu.queue.onSubmittedWorkDone() : (settle(), Promise.resolve()), next = () => new Promise(requestAnimationFrame);
  const clear = () => { while (s.cutscene) s.endCutscene(); }; g.paused = false; clear();
  const t0 = performance.now(); g.frame(1 / 60); await done(); const first = performance.now() - t0; let last = await next(); const gaps = [], cpu = [], cost = []; let calls = 0, tris = 0; const end = last + seconds * 1000;
  while (last < end) { clear(); const a = performance.now(); g.frame(Math.min(0.1, (gaps.at(-1) ?? 16.7) / 1000)); cpu.push(performance.now() - a); g.clock(); const i = g.info(); calls = Math.max(calls, i.calls); tris = Math.max(tris, i.tris); const t = await next(); gaps.push(t - last); if (g.pace?.frame(g.busy > 0 ? g.busy : t - last)) g.resize(); last = t; }
  // The smoothness above is what a player gets, who has the picture shrunk when the card falls behind. The cost below is of the whole picture.
  const share = g.pace?.scale ?? 1; if (share < 1) { g.pace.scale = 1; g.resize(); }
  await done(); const stop = performance.now() + seconds * 500; while (performance.now() < stop) { clear(); const a = performance.now(); for (let k = 0; k < 6; k++) { g.r._nodes.nodeFrame.update(); g.frame(1 / 60); } await done(); cost.push((performance.now() - a) / 6); if (cost.length % 5 === 0) await next(); }
  const at = (l, q) => { const o = [...l].sort((x, y) => x - y); return o.length ? +o[Math.min(o.length - 1, Math.floor(o.length * q))].toFixed(2) : null; };
  return { share: +share.toFixed(2), fps: +(1000 * gaps.length / gaps.reduce((a, v) => a + v, 0)).toFixed(1), gap50: at(gaps, 0.5), gap95: at(gaps, 0.95), gap99: at(gaps, 0.99), overBudget: gaps.filter(x => x > 1000 / 60 + 0.5).length, hitches: gaps.filter(x => x > 50).length, cpu50: at(cpu, 0.5), cpu99: at(cpu, 0.99), cost50: at(cost, 0.5), cost95: at(cost, 0.95), first: +first.toFixed(1), frames: gaps.length, calls, tris };
};
/** In the page: films the canvas while the bot plays, and hands the film back as base64. */
const shoot = async seconds => {
  const g = window.__g, s = g.sim, type = ['video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!type) return null;
  const rec = new MediaRecorder(document.getElementById('view').captureStream(30), { mimeType: type, videoBitsPerSecond: 8e6 }), bits = []; rec.ondataavailable = e => bits.push(e.data); const over = new Promise(r => { rec.onstop = r; });
  rec.start(); let last = performance.now(); const end = last + seconds * 1000; while (last < end) { while (s.cutscene) s.endCutscene(); const t = await new Promise(requestAnimationFrame); g.frame(Math.max(0, t - last) / 1000); last = t; } rec.stop(); await over;
  const b = new Uint8Array(await new Blob(bits).arrayBuffer()); let x = ''; for (let i = 0; i < b.length; i += 32768) x += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(x);
};

for (const api of apis) {
  mkdirSync(`${out}/${api}`, { recursive: true });
  for (const id of ids) {
    // A fresh browser each time, so that one level's lost card or leaked memory cannot spoil the next one's numbers.
    const browser = await pw.chromium.launch({ headless: linux || software, channel: channel ?? (software ? undefined : 'chromium'), args }), errors = [], row = { api, level: id, points: [], errors }; results.push(row);
    try {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 }); page.setDefaultTimeout(180000);
      page.on('console', m => { if (/Failed to load resource/.test(m.text())) return; if (m.type() === 'error' || /unknown prop|missing scene|WebGPU|WGSL|GL_INVALID|device lost/i.test(m.text())) errors.push(m.text().slice(0, 600)); }); page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`${r.status()} ${new URL(r.url()).pathname}`); }); page.on('pageerror', e => errors.push(String(e.stack ?? e).slice(0, 600)));
      await page.addInitScript(q => { try { localStorage.setItem('inferno.quality', q); } catch { /* private mode */ } }, quality);
      const t0 = Date.now(); await page.goto(`${srv.resolvedUrls.local[0]}?test&warm&level=${id}${api === 'webgl' ? '&gl' : ''}`);
      const seen = await page.evaluate(card, api); row.card = seen?.name ?? 'none';
      if (!seen) { errors.push(`this browser offers no ${api}`); continue; }
      if (!software && (seen.soft || /swiftshader|llvmpipe|software|basic render/i.test(seen.name))) { console.error(`${api} is drawn in software here (${seen.name}). Run this where there is a graphics card, or pass --software to check the tool.`); process.exitCode = 1; continue; }
      await page.waitForFunction(() => window.__g && !window.__g.stage.loading && !window.__g.opening, null, { timeout: 180000 });
      row.used = await page.evaluate(() => window.__g.r.backend.isWebGPUBackend ? 'webgpu' : 'webgl'); if (row.used !== api) errors.push(`asked for ${api}, the game drew with ${row.used}`);
      row.quality = await page.evaluate(q => { const p = window.__g.post; p.setQuality(q); return p.quality; }, quality);
      const n = LEVELS[id].route.length, at = [...new Set(Array.from({ length: Math.min(most, n) }, (_, k) => Math.round(k * (n - 1) / Math.max(1, Math.min(most, n)))))]; row.load = Date.now() - t0;
      for (const i of at) {
        if (!(await page.evaluate(playTo, [i, false])).ok) { errors.push(`the bot could not reach point ${i}`); break; }
        const m = await page.evaluate(measure, seconds), name = `${api}/${id}-${i}`; writeFileSync(`${out}/${name}.jpg`, await page.screenshot({ type: 'jpeg', quality: 88, timeout: 60000 }));
        const v = film > 0 ? await page.evaluate(shoot, film) : null; if (v) writeFileSync(`${out}/${name}.webm`, Buffer.from(v, 'base64'));
        row.points.push({ point: i, still: `${name}.jpg`, film: v ? `${name}.webm` : null, ...m });
        console.log(`${api} ${id} ${i}: ${m.fps} fps at ${Math.round(m.share * 100)}% of the width, frame ${m.cost50} ms (95%: ${m.cost95}), cpu ${m.cpu50} ms, ${m.hitches} hitches, ${m.calls} calls, ${(m.tris / 1e6).toFixed(2)}M`);
      }
    } catch (e) { errors.push(String(e).slice(0, 600)); }
    finally { await browser.close().catch(() => {}); row.errors = [...new Set(errors)].filter(e => e.trim()).slice(0, 12); for (const e of row.errors) console.log(`  ! ${api} ${id}: ${e.slice(0, 300)}`); writeFileSync(`${out}/results.json`, JSON.stringify(results, null, 1)); }
  }
}
await srv.close(); report(out, results, { width, height, quality, software });
