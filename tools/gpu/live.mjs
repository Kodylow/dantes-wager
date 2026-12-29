/** node tools/gpu/live.mjs <level> [--api webgpu] [--seconds 40] [--size 1920x1080] [--port 5540] [--out shots/gpu] [--turns] [--software]
 *  What a player gets while the fight runs: the bot plays on in real time, at the screen's own pace, with the picture shrunk when the card falls behind, just as in the game. Writes <out>/live.md.
 *  Says how long the slow frames were and what was happening in each: which part of the processor's work, shaders being built, or the card still busy.
 *  --turns shows the interface, hides it, and hides the kill count, three seconds each, over and over in the one fight: machines differ too much to compare one with another. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { createServer } from 'vite'; import { flag, has, levelsFrom, whole } from '../lab/args.ts';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const [id] = levelsFrom(process.argv[2]), software = has('software'), api = flag('api', 'webgpu'), out = flag('out', 'shots/gpu'), [width, height] = flag('size', '1920x1080').split('x').map(Number);
const srv = await createServer({ server: { port: whole('port', 5540), hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const b = await pw.chromium.launch({ headless: software, channel: software ? undefined : 'chromium', args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])] });
const p = await b.newPage({ viewport: software ? { width: 160, height: 90 } : { width, height } }), errors = []; p.setDefaultTimeout(300000); p.on('pageerror', e => errors.push(e.message.slice(0, 300))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 300)); });
await p.addInitScript(() => localStorage.setItem('inferno.quality', 'high')); await p.goto(`${srv.resolvedUrls.local[0]}?test&warm&fits&level=${id}${api === 'webgl' ? '&gl' : ''}`);
await p.waitForFunction(() => window.__g?.sim && !window.__g.stage.loading && !window.__g.opening);
const r = await p.evaluate(async ([seconds, some]) => {
  const { Bot, EXPERT } = await import('/src/bot/bot.ts'), g = window.__g, s = g.sim, gpu = g.r.backend.device, parts = {}; let built = 0;
  /** Weighs a call, the inner ones taken out of the outer. */
  const weigh = (o, k, name) => { if (!o) return; const f = o[k]; o[k] = function (...a) { const t = performance.now(), x = f.apply(this, a); parts[name] = (parts[name] ?? 0) + performance.now() - t; return x; }; };
  weigh(s, 'step', 'sim'); weigh(g.legion, 'update', 'horde'); weigh(g.fx, 'update', 'effects'); weigh(g.fx.elements, 'update', 'elements'); weigh(g.post, 'render', 'draw'); weigh(g.stage, 'update', 'stage'); weigh(g.audio, 'update', 'sound'); weigh(g.hud, 'update', 'hud');
  const B = g.r.backend, mk = B.createRenderPipeline; B.createRenderPipeline = function (...a) { built++; return mk.apply(this, a); };
  const turns = some ? [['all of it', ''], ['no interface', '#ui{display:none!important}'], ['no kill count', '.toll{display:none!important}']] : [], sheet = document.head.appendChild(document.createElement('style')); let turn = null, was = -1;
  g.bot = new Bot(s, EXPERT, 1); g.paused = false; const rows = [], next = () => new Promise(requestAnimationFrame), t0 = await next(); let last = t0, gap = 16.7, wait = 0, behind = 0;
  while (last - t0 < seconds * 1000) {
    while (s.cutscene) s.endCutscene(); s.player.hp = 100; for (const k in parts) parts[k] = 0; built = 0; const a = performance.now(); g.frame(gap / 1000); const cpu = performance.now() - a;
    if (gpu) { behind++; void gpu.queue.onSubmittedWorkDone().then(() => { behind--; wait = performance.now() - a; }); }
    const t = await next(); gap = t - last; last = t; const i = g.info();
    // The half second after a change is not counted.
    if (turns.length) { const w = (t - t0) / 3000, q = Math.floor(w), [name, css] = turns[q % turns.length]; turn = w % 1 > 0.2 ? name : null; if (q !== was) { was = q; sheet.textContent = css; } }
    rows.push({ turn, at: +((t - t0) / 1000).toFixed(1), gap, cpu, card: wait, behind, built, awake: s.enemies.filter(e => e.state !== 'dormant' && e.state !== 'dead').length, scale: g.pace.scale, calls: i.calls, tris: i.tris, state: s.player.state, ...parts });
    if (g.pace.frame(gap)) g.resize();
  }
  const at = (k, q, l = rows) => { const o = l.map(x => x[k] ?? 0).sort((x, y) => x - y); return +o[Math.min(o.length - 1, Math.floor(o.length * q))].toFixed(1); }, keys = ['gap', 'cpu', 'card', 'sim', 'horde', 'effects', 'elements', 'stage', 'draw', 'sound', 'hud', 'awake', 'calls', 'tris', 'scale'];
  return { settled: (g.settled ?? []).map(x => Math.round(x)), n: rows.length, fps: +(1000 * rows.length / (last - t0)).toFixed(1), parts: keys.map(k => [k, at(k, 0.5), at(k, 0.9), at(k, 0.99), at(k, 1)]), slow: [...rows].sort((x, y) => y.gap - x.gap).slice(0, 14).sort((x, y) => x.at - y.at), rows };
}, [whole('seconds', 40), has('turns')]); mkdirSync(out, { recursive: true }); await p.screenshot({ path: `${out}/live-${api}.jpg`, type: 'jpeg', quality: 85, timeout: 60000 }).catch(() => {}); await b.close(); await srv.close();
const n = x => typeof x === 'number' ? +x.toFixed(1) : x ?? '', cols = ['at', 'gap', 'cpu', 'card', 'behind', 'built', 'sim', 'horde', 'effects', 'elements', 'stage', 'draw', 'awake', 'scale', 'state'];
const text = `# In play: ${id}, ${api}, ${software ? 'drawn in software, so the numbers say nothing about the game' : `${width}x${height}`}\n${r.n} frames, ${r.fps} a second\n\nBehind the cover, ms a frame: ${r.settled.join(' ')}\n\n| ms | middle | 90% | 99% | worst |\n| --- | --- | --- | --- | --- |\n${r.parts.map(x => `| ${x.join(' | ')} |`).join('\n')}\n\nThe slowest frames (card: how long the card took to finish the last frame it handed back; behind: frames it still owed; built: shaders made):\n\n| ${cols.join(' | ')} |\n|${' --- |'.repeat(cols.length)}\n${r.slow.map(x => `| ${cols.map(c => n(x[c])).join(' | ')} |`).join('\n')}\n${errors.map(e => `\n! ${e}`).join('')}\n`;
writeFileSync(`${out}/live-${api}.md`, text); writeFileSync(`${out}/live-${api}.json`, JSON.stringify(r.rows)); console.log(text);
for (const k of new Set(r.rows.map(x => x.turn).filter(Boolean))) { const l = r.rows.filter(x => x.turn === k).map(x => x.gap).sort((x, y) => x - y); console.log(`${k.padEnd(14)} ${(1000 * l.length / l.reduce((x, y) => x + y, 0)).toFixed(1)} a second, middle ${Math.round(l[l.length >> 1])} ms, 90% ${Math.round(l[Math.floor(l.length * 0.9)])}, worst ${Math.round(l.at(-1))}`); } if (errors.length) process.exitCode = 1;
