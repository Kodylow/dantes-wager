/** Check the title download and count actual 3D draws beneath the menus.
 * Run after building, with INFERNO_BROWSER=chrome and Playwright installed. */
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
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' });
  page.setDefaultTimeout(300000);
  let movie = false;
  page.on('request', r => { if (r.url().includes('reel.mp4')) movie = true; });
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/?open');
  await page.waitForSelector('.home.ready');
  assert.equal(movie, false, 'The movie competed with startup');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.home.open');
  await page.waitForFunction(() => document.querySelector('.reel video').currentTime > 0.1);
  console.log('Title film playing after startup');
  await page.evaluate(() => {
    const g = window.__g, draw = g.frame.bind(g);
    window.draws = 0;
    g.frame = dt => { window.draws++; draw(dt); };
  });
  await page.waitForTimeout(1500);
  const covered = await page.evaluate(() => window.draws);
  console.log('3D frames beneath film in 1.5 s', covered);
  assert.equal(covered, 0);
  await page.locator('[data-key="Settings"]').click();
  await page.waitForSelector('.menu.settings');
  const data = await page.evaluate(async () => {
    const n = window.draws, start = performance.now();
    await new Promise(r => setTimeout(r, 3000));
    return { frames: window.draws - n, ms: performance.now() - start };
  });
  console.log('Settings', data);
  assert(data.frames > 0 && data.frames <= Math.ceil(data.ms / 250) + 1);
} finally {
  await browser?.close();
  await server.close();
}
