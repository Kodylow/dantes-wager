/** Opens the game in a headless browser for photographs. Shared by tools/shot.mjs and tools/lab/pictures.mjs. */
import { createServer } from 'vite'; import { createRequire } from 'node:module';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
export async function openGame({ port = 5300, width = 960, webgpu = false } = {}) {
  const srv = await createServer({ server: { port, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
  const browser = await pw.chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width, height: Math.round(width * 9 / 16) } }), errors = [];
  page.on('console', m => { if (m.type() === 'error' || /unknown prop|missing scene/.test(m.text())) errors.push(m.text()); }); page.on('pageerror', e => errors.push(String(e)));
  return {
    browser, page, errors,
    /** False when the game never starts; the reason is then in `errors`. */
    load: async level => { await page.goto(`${srv.resolvedUrls.local[0]}?test&level=${level}${webgpu ? '' : '&gl'}`); return page.waitForFunction(() => window.__g, null, { timeout: 90000 }).then(() => true, () => { errors.push(`${level}: the game did not start within 90 s`); return false; }); },
    close: async () => { await browser.close(); await srv.close(); },
  };
}
/** Runs in the page. Plays on from wherever the bot is now to route point `n`, unrendered. Game.ff starts a new bot at point 0 on every call,
 *  which walks back through one-way drops, so one bot is kept for the whole visit. Returns false if it cannot get there. */
export const playTo = n => {
  const g = window.__g, s = g.sim; if (!window.__bot || window.__botSim !== s) { g.ff(0); window.__bot = g.bot; window.__botSim = s; }
  const bot = window.__bot, end = s.tick + 60 * 1800;
  while (bot.i < n && s.tick < end && bot.stuck <= 14 && s.deaths <= 25 && !s.done) { if (s.cutscene) { s.endCutscene(); continue; } s.step(bot.think()); }
  while (s.cutscene) s.endCutscene();
  g.ff(0); g.bot = bot; return bot.i >= n;
};
