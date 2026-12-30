/** node tools/gpu/live.mjs <level> [--api webgpu] [--seconds 40] [--size 1920x1080] [--port 5540] [--out shots/gpu] [--software] [--versus here] [--duel]
 *  What a player gets while the fight runs: the bot plays on in real time, at the screen's own pace, with the picture shrunk when the card falls behind, just as in the game. Writes <out>/live.md.
 *  --versus <word>: plays it as it is and with ?word in the address, in turn, twice each after a round that is not counted, on this one machine, for two machines differ by more than most changes. Writes live-<api>-versus.md.
 *  --duel: not the bot, but the one fight of tools/duel/hand.ts, five demons in the first clearing.
 *  Says how long the slow frames were and what was happening in each: which part of the processor's work, shaders being built, or the card still busy. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { createServer } from 'vite'; import { flag, has, levelsFrom, whole } from '../lab/args.ts';
/* What the browser itself says of its graphics process: whether it fell over, or was stopped for taking too long. The page is only told that the card is gone. */
const heard = [], tell = process.stderr.write.bind(process.stderr); process.env.DEBUG = 'pw:browser'; process.stderr.write = (s, ...a) => { const t = String(s); if (!t.includes('pw:browser')) return tell(s, ...a); if (/gpu.process|GPU process|watchdog|hung|gpu_|metal|dawn/i.test(t) && !/<launching>|vaapi/.test(t)) heard.push(t.replace(/^\S+ pw:browser /, '').trim().slice(0, 400)); return true; };
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const [id] = levelsFrom(process.argv[2]), software = has('software'), api = flag('api', 'webgpu'), out = flag('out', 'shots/gpu'), [width, height] = flag('size', '1920x1080').split('x').map(Number);
const srv = await createServer({ server: { port: whole('port', 5540), hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const b = await pw.chromium.launch({ headless: software || process.platform === 'linux', channel: software ? undefined : 'chromium', args: ['--enable-logging=stderr', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : process.platform === 'linux' ? ['--no-sandbox', '--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface'] : [])] });
const errors = [], versus = flag('versus', '');
async function play(extra, seconds) {
const p = await b.newPage({ viewport: software ? { width: 160, height: 90 } : { width, height } }); p.setDefaultTimeout(300000); p.on('pageerror', e => errors.push(e.message.slice(0, 300))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 300)); });
await p.addInitScript(() => localStorage.setItem('inferno.quality', 'high')); await p.goto(`${srv.resolvedUrls.local[0]}?test&warm&fits&level=${id}${api === 'webgl' ? '&gl' : ''}${extra}`);
await p.waitForFunction(() => window.__g?.sim && !window.__g.stage.loading && !window.__g.opening);
const r = await p.evaluate(async ([seconds, duel]) => {
  const { Bot, EXPERT } = await import('/src/bot/bot.ts'), g = window.__g; let T, hand; if (duel) { const { LEVELS } = await import('/src/levels/index.ts'); T = await import('/tools/duel/hand.ts'); LEVELS.duel = { ...T.staged(LEVELS[duel]), id: duel }; await g.load('duel'); while (g.stage.loading) await new Promise(requestAnimationFrame); while (g.sim.cutscene) g.sim.endCutscene(); hand = new T.Hand(g.sim); g.ctl.read = () => hand.think(g.rail.yaw); }
  const s = g.sim, gpu = g.r.backend.device, parts = {}; let built = 0;
  /** Weighs a call, the inner ones taken out of the outer. */
  const weigh = (o, k, name) => { if (!o) return; const f = o[k]; o[k] = function (...a) { const t = performance.now(), x = f.apply(this, a); parts[name] = (parts[name] ?? 0) + performance.now() - t; return x; }; };
  weigh(s, 'step', 'sim'); weigh(g.legion, 'update', 'horde'); weigh(g.fx, 'update', 'effects'); weigh(g.fx.elements, 'update', 'elements'); weigh(g.post, 'render', 'draw'); weigh(g.stage, 'update', 'stage'); weigh(g.audio, 'update', 'sound'); weigh(g.hud, 'update', 'hud');
  const B = g.r.backend, mk = B.createRenderPipeline; B.createRenderPipeline = function (...a) { built++; return mk.apply(this, a); };
  if (!duel) g.bot = new Bot(s, EXPERT, 1); g.paused = false; const rows = [], next = () => new Promise(requestAnimationFrame), t0 = await next(); let last = t0, gap = 16.7, wait = 0, behind = 0;
  while (last - t0 < seconds * 1000) {
    if (hand?.over) break; while (s.cutscene) s.endCutscene(); s.player.hp = 100; for (const k in parts) parts[k] = 0; built = 0; const a = performance.now(); g.frame(gap / 1000); const cpu = performance.now() - a;
    if (gpu) { behind++; void gpu.queue.onSubmittedWorkDone().then(() => { behind--; wait = performance.now() - a; }); }
    const t = await next(); gap = t - last; last = t; const i = g.info(); rows.push({ at: +((t - t0) / 1000).toFixed(1), gap, cpu, card: wait, behind, built, awake: s.enemies.filter(e => e.state !== 'dormant' && e.state !== 'dead').length, scale: g.pace.scale, calls: i.calls, tris: i.tris, state: s.player.state, ...parts });
    if (g.pace.frame(gap)) g.resize();
  }
  const at = (k, q, l = rows) => { const o = l.map(x => x[k] ?? 0).sort((x, y) => x - y); return +o[Math.min(o.length - 1, Math.floor(o.length * q))].toFixed(1); }, keys = ['gap', 'cpu', 'card', 'sim', 'horde', 'effects', 'elements', 'stage', 'draw', 'sound', 'hud', 'awake', 'calls', 'tris', 'scale'];
  return { settled: g.settled.map(x => Math.round(x)), n: rows.length, fps: +(1000 * rows.length / (last - t0)).toFixed(1), parts: keys.map(k => [k, at(k, 0.5), at(k, 0.9), at(k, 0.99), at(k, 1)]), slow: [...rows].sort((x, y) => y.gap - x.gap).slice(0, 14).sort((x, y) => x.at - y.at), rows };
}, [seconds, has('duel') ? id : '']); await p.screenshot({ path: `${out}/live-${api}.jpg`, type: 'jpeg', quality: 85, timeout: 60000 }).catch(() => {}); await p.close(); return r;
}
mkdirSync(out, { recursive: true }); const secs = whole('seconds', 40);
if (versus) {
  await play('', 10); const runs = []; for (const way of ['', versus, '', versus]) { const r = await play(way ? `&${way}` : '', secs); runs.push([way || 'as it is', r]); console.log(way || 'as it is', r.fps); }
  const show = ['gap', 'cpu', 'card', 'sim', 'horde', 'effects', 'elements', 'draw', 'scale', 'calls', 'tris'], cell = (r, k) => r.parts.find(x => x[0] === k).slice(1, 4).join(' / ');
  const text = `# As it is against ?${versus}: ${id}, ${api}\nMilliseconds: middle / 90% / 99%\n\n| | ${runs.map(x => x[0]).join(' | ')} |\n|${' --- |'.repeat(runs.length + 1)}\n| frames a second | ${runs.map(x => x[1].fps).join(' | ')} |\n${show.map(k => `| ${k} | ${runs.map(x => cell(x[1], k)).join(' | ')} |`).join('\n')}\n${errors.map(e => `\n! ${e}`).join('')}\n`;
  writeFileSync(`${out}/live-${api}-versus.md`, text); console.log(text); await b.close(); await srv.close(); process.exit(errors.length ? 1 : 0);
}
const r = await play('', secs); await b.close(); await srv.close();
const n = x => typeof x === 'number' ? +x.toFixed(1) : x ?? '', cols = ['at', 'gap', 'cpu', 'card', 'behind', 'built', 'sim', 'horde', 'effects', 'elements', 'stage', 'draw', 'awake', 'scale', 'state'];
const text = `# In play: ${id}, ${api}, ${software ? 'drawn in software, so the numbers say nothing about the game' : `${width}x${height}`}\n${r.n} frames, ${r.fps} a second\n\nBehind the cover, ms a frame: ${r.settled.join(' ')}\n\n| ms | middle | 90% | 99% | worst |\n| --- | --- | --- | --- | --- |\n${r.parts.map(x => `| ${x.join(' | ')} |`).join('\n')}\n\nThe slowest frames (card: how long the card took to finish the last frame it handed back; behind: frames it still owed; built: shaders made):\n\n| ${cols.join(' | ')} |\n|${' --- |'.repeat(cols.length)}\n${r.slow.map(x => `| ${cols.map(c => n(x[c])).join(' | ')} |`).join('\n')}\n${errors.map(e => `\n! ${e}`).join('')}\n`;
writeFileSync(`${out}/live-${api}.md`, text); writeFileSync(`${out}/live-${api}.json`, JSON.stringify(r.rows)); console.log(text); if (errors.length) { process.exitCode = 1; console.log(`What the browser said of the card:\n${[...new Set(heard)].slice(-30).join('\n') || 'nothing'}`); }
