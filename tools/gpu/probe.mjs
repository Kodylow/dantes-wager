/** Trial: what is left of a frame's cost at a small size, and which kind of work it is. node tools/gpu/probe.mjs slaughter [--software] */
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import { has, whole } from '../lab/args.ts';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const software = has('software'), srv = await createServer({ server: { port: whole('port', 5560), hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const b = await pw.chromium.launch({ headless: software, channel: software ? undefined : 'chromium', args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])] });
const p = await b.newPage({ viewport: software ? { width: 192, height: 108 } : { width: 1920, height: 1080 } }); p.setDefaultTimeout(400000); p.on('pageerror', e => console.log('!', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('!', m.text().slice(0, 200)); });
await p.addInitScript(() => { localStorage.setItem('inferno.quality', 'high'); window.__n = {}; if (!window.GPUCommandEncoder) return; const c = (P, k) => { const f = P[k]; P[k] = function (...a) { __n[k] = (__n[k] ?? 0) + 1; return f.apply(this, a); }; }; c(GPUCommandEncoder.prototype, 'beginRenderPass'); c(GPUCommandEncoder.prototype, 'beginComputePass'); c(GPUCommandEncoder.prototype, 'copyTextureToTexture'); c(GPUQueue.prototype, 'submit'); c(GPUQueue.prototype, 'writeBuffer'); c(GPUQueue.prototype, 'writeTexture'); c(GPUDevice.prototype, 'createBindGroup'); });
await p.goto(`${srv.resolvedUrls.local[0]}?test&warm&level=slaughter${software ? '&gl' : ''}`); await p.waitForFunction(() => window.__g?.sim && !window.__g.stage.loading && !window.__g.opening);
const say = await p.evaluate(async quick => {
  const g = window.__g, s = g.sim, { Bot, EXPERT } = await import('/src/bot/bot.ts'), next = () => new Promise(requestAnimationFrame), dev = g.r.backend.device, px = new Uint8Array(4), gl = dev ? null : document.getElementById('view').getContext('webgl2');
  g.bot = new Bot(s, EXPERT, 1); g.paused = false; for (let i = 0; i < (quick ? 60 : 600); i++) { if (s.cutscene) s.endCutscene(); s.player.hp = 100; g.frame(1 / 60); if (i % 3 === 0) await next(); }
  s.step = () => []; const done = async () => { if (dev) await dev.queue.onSubmittedWorkDone(); else { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } };
  const time = async n => { const a = performance.now(); let c = 0; for (let k = 0; k < n; k++) { g.r._nodes.nodeFrame.update(); const t = performance.now(); g.frame(1 / 60); c += performance.now() - t; } await done(); return [(performance.now() - a) / n, c / n]; };
  const med = l => [...l].sort((x, y) => x - y)[l.length >> 1], out = [], scene = g.stage.scene, off = [];
  const cost = async name => { await time(4); const l = []; for (let i = 0; i < (quick ? 1 : 9); i++) { l.push(await time(quick ? 2 : 8)); await next(); } for (const k in window.__n) window.__n[k] = 0; const before = g.info(); g.r._nodes.nodeFrame.update(); g.frame(1 / 60); const i = g.info(); out.push(`${name.padEnd(46)} ${med(l.map(x => x[0])).toFixed(1).padStart(6)} ms, cpu ${med(l.map(x => x[1])).toFixed(1).padStart(5)}  calls ${i.calls} tris ${(i.tris / 1e6).toFixed(2)}M ${JSON.stringify(window.__n)}`); };
  const size = k => { g.pace.scale = k; g.resize(); };
  size(1); await cost('whole, 1920x1080'); size(0.5); await cost('whole, 960x540'); size(0.25); await cost('whole, 480x270');
  const E = g.fx.elements, sun = g.stage.sun; const lamps = []; scene.traverse(o => { if (o.isLight && o.castShadow) lamps.push(o); });
  const upd = E.update.bind(E); const mask = f => { const was = []; scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine) && f(o)) { was.push([o, o.layers.mask]); o.layers.mask = 0; } }); return () => was.forEach(([o, m]) => { o.layers.mask = m; }); };
  const path = o => { let t = ''; for (; o; o = o.parent) t += o.name + ' '; return t; };
  // Turn about: one thing left out, then the whole again.
  const without = async (name, leave) => { const back = leave(); await cost(`480x270 without ${name}`); back(); };
  await without('shadows', () => { const was = lamps.map(l => l.shadow.autoUpdate); lamps.forEach(l => { l.shadow.autoUpdate = false; }); return () => lamps.forEach((l, i) => { l.shadow.autoUpdate = was[i]; }); });
  await without('lamp shadows only', () => { const q = lamps.filter(l => l !== sun); q.forEach(l => { l.shadow.autoUpdate = false; }); return () => q.forEach(l => { l.shadow.autoUpdate = true; }); });
  await without('elements worked out', () => { E.update = () => {}; return () => { E.update = upd; }; });
  await without('the horde drawn', () => mask(o => /horde/.test(path(o)))); await without('scenery', () => mask(o => /scenery/.test(path(o)))); await without('anything drawn', () => mask(() => true));
  await without('ragdolls', () => { const w = g.legion.wreck, u = w.update; w.update = () => {}; return () => { w.update = u; }; });
  const post = g.post, r0 = post.render; await without('the picture at all', () => { post.render = () => {}; return () => { post.render = r0; }; }); await cost('480x270 whole again');
  { post.render = () => {}; E.update = () => {}; await cost('nothing but the game itself'); post.render = r0; E.update = upd; } size(1); await cost('whole, 1920x1080 again'); return out;
}, software); console.log(say.join('\n')); await b.close(); await srv.close();
