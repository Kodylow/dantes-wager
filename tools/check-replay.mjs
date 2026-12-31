/** Exercise the two chapters with guardian detours and preserve the original save.
 * INFERNO_BROWSER=chrome node tools/check-replay.mjs dist */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();
const server = await preview({ configFile: false, build: { outDir: resolve(process.argv[2] ?? 'dist') },
  preview: { host: '127.0.0.1', port: 0, open: false, cors: false } });
let browser;
try {
  browser = await chromium.launch({ channel: process.env.INFERNO_BROWSER, args: ['--enable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(180000);
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e); });
  await page.addInitScript(() => {
    localStorage.setItem('inferno.ui', JSON.stringify({ reached: 5 }));
    localStorage.setItem('inferno.save', JSON.stringify({ level: 'limbo', kept: null }));
  });
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/?open');
  await page.waitForSelector('.home.ready');
  await page.keyboard.press('Enter');
  const click = label => page.locator('[data-key="' + label + '"]').click();
  const stored = () => page.evaluate(() => ['save', 'book', 'known', 'choices', 'rivals'].map(k => localStorage.getItem('inferno.' + k)));
  await page.evaluate(() => { window.__g.warms = false; });
  await click('Settings');
  await page.locator('.row', { hasText: 'Air controls' }).click();
  await page.locator('.row', { hasText: 'Incoming blows' }).locator('input[value=quiet]').check();
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('inferno.ui')));
  assert.equal(prefs.airKeys, true);
  assert.equal(prefs.warnings, 'quiet');
  await click('Back');
  const original = await stored();
  await click('Choose a canto');
  await click('gluttony');
  await click('Move my Journey here');
  assert.match(await page.locator('.menu.chapter').innerText(), /Replace my checkpoint/);
  assert.deepEqual(await stored(), original);
  await click('Back');
  await page.waitForSelector('.menu.cantos');
  assert.deepEqual(await stored(), original);
  await click('Back');
  console.log('Saved guidance options and cancelled a checkpoint move');
  for (const stages of [['gate', 'arena-charon'], ['gluttony', 'arena-worm', 'gluttony']]) {
    await click('Choose a canto');
    await click(stages[0]);
    await page.waitForSelector('.menu.chapter');
    const before = await stored();
    assert.equal(JSON.parse(before[0]).level, 'limbo');
    await click('Replay this canto');
    for (const id of stages) {
      await page.waitForFunction(id => {
        const g = window.__g;
        return g.id === id && !g.opening && !g.paused;
      }, id);
      await page.evaluate(() => {
        const g = window.__g, s = g.sim;
        if (g.saves) throw new Error('Replay has write access');
        g.ff(0);
        const start = Math.max(0, ...Object.entries(s.level.doors ?? {}).filter(([id]) => s.fired.has(id)).map(([, d]) => d.i));
        if (start) g.bot.at(start);
        for (let i = 0; !s.done && i < 108000; i++) {
          if (s.cutscene) s.endCutscene();
          for (const e of s.step(g.bot.think())) {
            if (e.t === 'checkpoint' || e.t === 'next') g.tell(e);
            else g.book.read(e, g.look);
          }
          if (g.owed) g.save();
        }
        if (!s.done) throw new Error('Replay stalled in ' + g.id);
      });
      assert.deepEqual(await stored(), before);
      console.log('Completed', id);
    }
    await page.waitForSelector('.home.open');
    assert.equal(await page.evaluate(() => window.__g.id), 'limbo');
    assert.deepEqual(await stored(), before);
    console.log('Returned to Limbo with original save');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
