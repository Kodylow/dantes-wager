/** node tools/gpu/parts.mjs <level> [--points 0,5,15] [--api webgpu] [--channel chrome] [--port 5520] [--out shots/gpu] [--only image,surfaces] [--software]
 *  What each part of the picture costs on a real graphics card: stops at some points of the route, leaves one part out at a time, and times the frame without it: first with the game held still, then with the bot playing on.
 *  Every part is timed beside the whole picture, turn about, so a card that warms up or a browser that wanders cannot be mistaken for a saving. Writes <out>/parts.json and <out>/parts.md. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { createServer } from 'vite';
import { LEVELS } from '../../src/levels/index.ts'; import { flag, has, levelsFrom, whole } from '../lab/args.ts'; import { playTo } from '../lab/page.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const [id] = levelsFrom(process.argv[2]), n = LEVELS[id].route.length, at = flag('points', [0, 0.33, 0.66, 1].map(k => Math.round(k * (n - 1))).join()).split(',').map(Number), api = flag('api', 'webgpu'), out = flag('out', 'shots/gpu'), software = has('software'), channel = flag('channel', '') || (software ? undefined : 'chromium');
const srv = await createServer({ server: { port: whole('port', 5520), hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const browser = await pw.chromium.launch({ headless: software || process.platform === 'linux', channel, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...(software ? ['--use-webgpu-adapter=swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] : [])] });
const page = await browser.newPage({ viewport: software ? { width: 320, height: 180 } : { width: 1920, height: 1080 } }), errors = []; page.setDefaultTimeout(600000); page.on('pageerror', e => errors.push(String(e.stack ?? e).slice(0, 400)));
await page.addInitScript(() => localStorage.setItem('inferno.quality', 'high')); const load = async () => { await page.goto(`${srv.resolvedUrls.local[0]}?test&warm&level=${id}${api === 'webgl' ? '&gl' : ''}`); await page.waitForFunction(() => window.__g && !window.__g.stage.loading && !window.__g.opening); };

/** In the page. */
const weigh = async ([brief, moving, only]) => {
  const g = window.__g, gpu = g.r.backend.device, gl = gpu ? null : document.getElementById('view').getContext('webgl2'), px = new Uint8Array(4), e = g.fx.elements, scene = g.stage.scene, { field } = await import('/src/render/elements/field.ts');
  const done = () => { if (gpu) return gpu.queue.onSubmittedWorkDone(); const was = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was); return Promise.resolve(); };
  g.paused = !moving; const batch = async () => { if (moving) { while (g.sim.cutscene) g.sim.endCutscene(); g.sim.player.hp = 100; } const a = performance.now(), F = brief ? 1 : 6; let cpu = 0; for (let k = 0; k < F; k++) { g.r._nodes.nodeFrame.update(); const c = performance.now(); g.frame(1 / 60); cpu += performance.now() - c; } await done(); return [(performance.now() - a) / F, cpu / F]; };
  /** Each part: how to leave it out, handing back how to put it in again. */
  const parts = new Map([['nothing (how far the timing wanders)', () => () => {}]]), swap = (o, k, v) => { const own = Object.hasOwn(o, k), was = o[k]; o[k] = v; return () => { if (own) o[k] = was; else delete o[k]; }; }, none = () => {};
  if (e) {
    if (!field.steps) throw Error('the ground field is not where this tool expects it');
    parts.set('work: ground field', () => { const back = field.steps.map(s => swap(s, 'into', none)); return () => back.forEach(f => f()); });
    parts.set('work: ground survey (CPU)', () => swap(field, 'survey', none)); parts.set('work: small fires', () => swap(e.hearths, 'step', none)); if (e.blaze) parts.set('work: great fire', () => swap(e.blaze, 'step', none));
    parts.set('work: matter and casts (CPU)', () => swap(e.loose, 'draw', none));
  }
  // What is done to the finished picture. Each keeps the last thing it drew, so only its own cost goes.
  (g.post.parts ?? []).forEach((q, i) => { if (i && q.updateBefore) parts.set(`after: ${i} ${q.constructor.name}${q.name ? ` ${q.name}` : ''}`, () => swap(q, 'updateBefore', none)); }); parts.set('after: all of it, and the picture drawn plain', () => swap(g.post.rp, 'render', () => g.r.render(scene, g.post.cam)));
  parts.set('work: shadows', () => swap(g.stage.sun.shadow, 'autoUpdate', false));
  // The final image, and what the surfaces cost: the same scene with one plain material on everything, and with a quarter of the pixels.
  const { SETTINGS } = await import('/src/render/post/quality.ts'), H = { ...SETTINGS.high }, redo = o => { Object.assign(SETTINGS.high, H, o); g.post.setQuality('low'); g.post.setQuality('high'); }, set = o => () => { redo(o); return () => redo({}); };
  parts.set('image: mist', set({ mist: 0 })); parts.set('image: occlusion', set({ ao: 0 })); parts.set('image: shafts of light', set({ shafts: 0 })); parts.set('image: three quarters of the pixels', set({ scale: 0.5 }));
  parts.set('image: high over medium, the default', () => { g.post.setQuality('medium'); return () => g.post.setQuality('high'); });
  const { MeshStandardNodeMaterial } = await import('/node_modules/.vite/deps/three_webgpu.js'), plain = new MeshStandardNodeMaterial(); parts.set('surfaces: everything but plain light', () => swap(scene, 'overrideMaterial', plain));
  // Whatever is in the scene, by the name of its thing or its stuff. Hidden through its layers, for many parts set `visible` themselves each frame.
  // In play, the clear and glowing things count even while they are off: a blow turns them on.
  const groups = new Map(), seen = new Set(); scene.traverseVisible(o => seen.add(o)); scene.traverse(o => { if (!o.isMesh && !o.isPoints && !o.isLine) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!seen.has(o) && !(moving && m.transparent)) return; const k = (o.name || m.name || o.parent?.name)?.replace(/[\d.]+$/, '') || `${o.type}, drawn at ${o.renderOrder}`; (groups.get(k) ?? groups.set(k, []).get(k)).push(o); });
  for (const [k, l] of groups) parts.set(`draw: ${k}`, () => { const was = l.map(o => o.layers.mask); l.forEach(o => { o.layers.mask = 0; }); return () => l.forEach((o, i) => { o.layers.mask = was[i]; }); });
  if (only) for (const k of [...parts.keys()]) if (!only.split(',').some(o => k.startsWith(o))) parts.delete(k);
  const mid = l => [...l].sort((a, b) => a - b)[l.length >> 1], rounds = brief ? 1 : moving ? 3 : 5, rows = []; for (let k = 0; k < (brief ? 1 : 4); k++) await batch();
  const whole = []; for (const [name, leave] of parts) { if (g.opening || g.sim.done) break; /* The bot played on to the end of the level: what follows would time an empty screen. */
    const all = [], less = []; for (let k = 0; k < rounds; k++) { all.push(await batch()); const back = leave(); await batch(); less.push(await batch()); back(); await batch(); } whole.push(...all);
    rows.push({ name, saves: +(mid(all.map(x => x[0])) - mid(less.map(x => x[0]))).toFixed(2), cpu: +(mid(all.map(x => x[1])) - mid(less.map(x => x[1]))).toFixed(2) }); await new Promise(requestAnimationFrame);
  }
  if (!whole.length) return null; /* The level was over before anything could be timed. */
  return { frame: +mid(whole.map(x => x[0])).toFixed(2), cpu: +mid(whole.map(x => x[1])).toFixed(2), rows: rows.sort((a, b) => b.saves - a.saves) };
};
const said = []; for (const i of at) { await load(); if (!(await page.evaluate(playTo, [i, false])).ok) { errors.push(`the bot could not reach point ${i}`); break; } for (const moving of [false, true]) { const r = await page.evaluate(weigh, [software, moving, flag('only', '')]); if (!r) { console.log(`${id} ${i}, ${moving ? 'in play' : 'held still'}: the level was over, nothing timed`); continue; } said.push({ point: i, moving, ...r }); console.log(`${id} ${i}, ${moving ? 'in play' : 'held still'}: ${r.frame} ms a frame, ${r.cpu} of it CPU\n${r.rows.slice(0, 16).map(x => `  ${String(x.saves).padStart(6)}  ${String(x.cpu).padStart(6)}  ${x.name}`).join('\n')}`); } }
mkdirSync(out, { recursive: true }); writeFileSync(`${out}/parts.json`, JSON.stringify({ level: id, api, points: said, errors }, null, 1));
writeFileSync(`${out}/parts.md`, `# What each part costs: ${id}, ${api}\n${software ? 'Drawn in software: these numbers say nothing about the game.' : 'Milliseconds a frame saved by leaving the part out, on the card and on the processor.'}\n${said.map(p => `\n**Point ${p.point}, ${p.moving ? 'in play' : 'held still'}: ${p.frame} ms a frame, ${p.cpu} ms CPU**\n\n| Part | Saves | CPU |\n| --- | --- | --- |\n${p.rows.filter((x, i) => i < 20 || x.name.startsWith('nothing')).map(x => `| ${x.name} | ${x.saves} | ${x.cpu} |`).join('\n')}\n`).join('')}`);
for (const e of errors) console.log(`  ! ${e}`); if (errors.length) process.exitCode = 1; await browser.close(); await srv.close();
