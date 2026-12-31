/** Exercise a failed renderer start in a disposable local profile, before the
 * game can construct a new world. Verify the downloaded file and the original. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();
const server = await preview({ configFile: false, build: { outDir: resolve(process.argv[2] ?? 'dist') },
  preview: { host: '127.0.0.1', port: 0, open: false, cors: false } });
let browser;
try {
  browser = await chromium.launch({ channel: process.env.INFERNO_BROWSER });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const checkpoint = JSON.stringify({ level: 'limbo', kept: null });
  await page.addInitScript(save => {
    localStorage.setItem('inferno.save', save);
    Object.defineProperty(window, '__g', { set(game) {
      game.init = async () => { throw new Error('Simulated renderer startup failure'); };
    } });
  }, checkpoint);
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/?open');
  await page.waitForSelector('#opening.failed');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#rescue-journey')]);
  const data = JSON.parse(await readFile(await download.path(), 'utf8'));
  assert.equal(data.format, 'dantes-wager-journey');
  assert.equal(data.keys['inferno.save'], checkpoint);
  assert.equal(data.card.level, 'limbo');
  assert.equal(await page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
    return localStorage.getItem('inferno.save');
  }), checkpoint);
  assert.deepEqual(errors, []);
  console.log('Saved Journey recovered after renderer failure and preserved on page exit');
} finally {
  await browser?.close();
  await server.close();
}
