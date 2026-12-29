/** node tools/gpu/profile.mjs <level> [--from 0] [--seconds 6] [--api webgpu] [--port 5530] [--out shots/gpu] [--software]
 *  Where the processor's time goes while the fight moves: the bot plays on, in real frames, and every function is weighed. Writes <out>/profile.md: milliseconds a frame spent in each function itself, and in it with all it calls.
 *  Held still, a scene costs the processor little; what a moving fight adds shows only here. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { createServer } from 'vite'; import { flag, has, levelsFrom, whole } from '../lab/args.ts';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const [id] = levelsFrom(process.argv[2]), software = has('software'), api = flag('api', 'webgpu'), out = flag('out', 'shots/gpu'), from = +flag('from', '6'), seconds = +flag('seconds', '6');
const srv = await createServer({ server: { port: whole('port', 5530), hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const b = await pw.chromium.launch({ headless: software, channel: software ? undefined : 'chromium', args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])] });
const p = await b.newPage({ viewport: software ? { width: 96, height: 54 } : { width: 1920, height: 1080 } }); p.setDefaultTimeout(600000); p.on('pageerror', e => console.log('  !', e.message.slice(0, 200)));
// In software the drawing itself would swamp everything, and leave too few frames to weigh. So nothing is filled in there: every call is made, and draws nothing.
if (software) await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer', 'clear', 'clearBufferfv', 'generateMipmap']) P[k] = () => { window.__calls = (window.__calls ?? 0) + 1; }; });
await p.goto(`${srv.resolvedUrls.local[0]}?test&warm&level=${id}${api === 'webgl' ? '&gl' : ''}`); await p.waitForFunction(() => window.__g?.sim && !window.__g.stage.loading && !window.__g.opening);
const c = await p.context().newCDPSession(p);
await p.evaluate(async from => { const g = window.__g, { Bot, EXPERT } = await import('/src/bot/bot.ts'); g.bot = new Bot(g.sim, EXPERT, 1); while (g.sim.time < from || g.sim.cutscene) { if (g.sim.cutscene) g.sim.endCutscene(); else g.sim.step(g.bot.think()); } g.paused = false; for (let i = 0; i < 20; i++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } }, from);
await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 250 }); await c.send('Profiler.start');
const r = await p.evaluate(async seconds => {
  const g = window.__g, w = [], end = performance.now() + seconds * 1000; let last = performance.now(), gap = 16.7;
  while (performance.now() < end) { while (g.sim.cutscene) g.sim.endCutscene(); g.sim.player.hp = 100; const a = performance.now(); g.frame(gap / 1000); w.push(performance.now() - a); const t = await new Promise(requestAnimationFrame); gap = t - last; last = t; }
  const o = [...w].sort((a, b) => a - b), at = q => o[Math.min(o.length - 1, Math.floor(o.length * q))].toFixed(1); return { n: w.length, said: `${w.length} frames in ${seconds} s; the processor took ${at(0.5)} ms at the middle, ${at(0.9)} at the ninetieth, ${at(1)} at worst; game time ${g.sim.time.toFixed(1)}` };
}, seconds);
const { profile } = await c.send('Profiler.stop'); await b.close(); await srv.close();
const nodes = new Map(profile.nodes.map(n => [n.id, n])), up = new Map(); for (const n of profile.nodes) for (const k of n.children ?? []) up.set(k, n.id);
const self = new Map(), all = new Map(), name = n => `${n.callFrame.functionName || '(unnamed)'} ${n.callFrame.url.split('/').slice(-2).join('/').split('?')[0]}:${n.callFrame.lineNumber + 1}`, add = (m, k, d) => m.set(k, (m.get(k) ?? 0) + d);
profile.samples.forEach((s, i) => { const d = profile.timeDeltas[i] / 1000 / r.n; let n = nodes.get(s); add(self, name(n), d); const seen = new Set(); while (n) { const k = name(n); if (!seen.has(k)) { seen.add(k); add(all, k, d); } n = nodes.get(up.get(n.id)); } });
const table = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([k, v]) => `${v.toFixed(2).padStart(7)}  ${k}`).join('\n'), text = `# The processor in play: ${id}, ${api}\n${r.said}\n\nIn the function itself, ms a frame:\n\n\`\`\`\n${table(self, 30)}\n\`\`\`\n\nWith all it calls:\n\n\`\`\`\n${table(all, 90)}\n\`\`\`\n`;
mkdirSync(out, { recursive: true }); writeFileSync(`${out}/profile.md`, text); console.log(text);
