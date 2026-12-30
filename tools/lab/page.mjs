/** Opens the game in a headless browser for photographs. Shared by tools/shot.mjs and tools/lab/pictures.mjs. */
import { createServer } from 'vite'; import { createRequire } from 'node:module';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
export async function openGame({ port = 5300, width = 960, height = Math.round(width * 9 / 16), webgpu = false, warm = false, touch = false } = {}) {
  const srv = await createServer({ server: { port, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
  /* With INFERNO_CARD set, on a machine that has a graphics card, that card draws and WebGPU is used. */ const card = !!process.env.INFERNO_CARD, soft = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--use-gl=angle', '--use-angle=swiftshader'];
  const browser = await pw.chromium.launch(card ? { headless: process.platform === 'linux', channel: 'chromium', args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...process.platform === 'linux' ? ['--no-sandbox', '--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface'] : []] } : { args: soft }); webgpu ||= card;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch }), errors = [];
  page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  page.on('console', m => { if (/Failed to load resource/.test(m.text())) return; /* said better above */ if (m.type() === 'error' || /unknown prop|missing scene/.test(m.text())) errors.push(m.text()); }); page.on('pageerror', e => errors.push(String(e)));
  return {
    browser, page, errors,
    /** False when the game never starts; the reason is then in `errors`. */
    /* The falling dead are worked out in the page (`here`), since tools step many frames at once; `beside` leaves them to their worker. */ load: async (level, beside = false) => { await page.goto(`${srv.resolvedUrls.local[0]}?test${beside ? '' : '&here'}${warm ? '&warm' : ''}${process.env.INFERNO_ADDRESS ?? ''}&level=${level}${webgpu ? '' : '&gl'}`, { timeout: 120000 }); return page.waitForFunction(() => window.__g, null, { timeout: 90000 }).then(() => true, () => { errors.push(`${level}: the game did not start within 90 s`); return false; }); },
    close: async () => { await browser.close(); await srv.close(); },
  };
}
/** Runs in the page. Plays on from wherever the bot is now to route point `n`, unrendered. Game.ff starts a new bot at point 0 on every call,
 *  which walks back through one-way drops, so one bot is kept for the whole visit. With `stop`, it halts
 *  at the start of each cutscene, so that it can be photographed with the player where the scene really happens.
 *  Returns { scene } there, { ok: true } on arrival, or { ok: false } if it cannot get there. */
export const playTo = ([n, stop]) => {
  const g = window.__g, s = g.sim; if (!window.__bot || window.__botSim !== s) { g.ff(0); window.__bot = g.bot; window.__botSim = s; }
  const bot = window.__bot, end = s.tick + 60 * 1800;
  let scene = null;
  while (bot.i < n && s.tick < end && bot.stuck <= 14 && s.deaths <= 25 && (!s.done || g.on(bot))) { if (s.cutscene) { if (stop) { scene = s.cutscene; break; } s.endCutscene(); continue; } s.step(bot.think()); }
  if (stop && s.cutscene) scene = s.cutscene; else while (s.cutscene) s.endCutscene();
  g.ff(0); g.bot = bot; return scene ? { scene } : { ok: bot.i >= n };
};
/** Runs in the page. Waits until everything asked of the graphics card is really drawn: a software renderer can fall many seconds behind,
 *  and a screenshot taken meanwhile waits in the same queue and times out. */
const drawn = () => { const gl = document.getElementById('view').getContext('webgl2'); if (!gl) return;
  // The game may have left another target bound, where this read would fail and wait for nothing.
  const was = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was); };
/** Photographs the page. When the browser cannot (seen only on GitHub's machines), takes the game's own canvas instead, which has no captions. */
export async function photograph(page, type = 'jpeg') {
  const t = Date.now(); await page.evaluate(drawn); const waited = Date.now() - t;
  if (waited > 5000) console.log(`  drawing was ${(waited / 1000).toFixed(0)}s behind`);
  // On a rented card the browser's own screenshot can't see the canvas and comes out black: there the canvas itself is taken, without captions.
  if (!(process.env.INFERNO_CARD && process.platform === 'linux')) try { return await page.screenshot({ type, ...type === 'jpeg' && { quality: 80 }, timeout: 15000 }); } catch (e) { if (e?.name !== 'TimeoutError') throw e; console.log('  the browser gave no screenshot in 15s; taking the canvas instead, without captions'); }
  const url = await page.evaluate(type => { const g = window.__g, was = g.paused; g.paused = true; g.frame(0.0001); g.paused = was; return document.getElementById('view').toDataURL(`image/${type}`, 0.8); }, type);
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}
