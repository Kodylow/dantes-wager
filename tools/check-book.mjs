/** Exercise the Book against a release in a fresh browser, without a playthrough.
 * INFERNO_BROWSER=chrome node tools/check-book.mjs dist shots/book */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();
const out = resolve(process.argv[3] ?? 'shots/book');
await mkdir(out, { recursive: true });
const server = await preview({ configFile: false, build: { outDir: resolve(process.argv[2] ?? 'dist') },
  preview: { host: '127.0.0.1', port: 0, open: false, cors: false } });
let browser;
try {
  browser = await chromium.launch({ channel: process.env.INFERNO_BROWSER, args: ['--enable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e); });
  await page.addInitScript(() => {
    if (localStorage.getItem('inferno.book')) return;
    localStorage.setItem('inferno.ui', JSON.stringify({ reached: 11 }));
    localStorage.setItem('inferno.save', JSON.stringify({ level: 'wood', kept: null }));
    localStorage.setItem('inferno.book', JSON.stringify({ v: 2, got: {
      wood: { w1: 12, w2: 9, w3: 9, p1: 1, t3: 3 }, gate: { p1: 1 },
    } }));
  });
  const click = label => page.locator('[data-key="' + label + '"]').click();
  const snap = async name => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: out + '/' + name + '.png' });
  };
  const book = async () => {
    await page.waitForSelector('.home.ready');
    await page.keyboard.press('Enter');
    await click('Settings');
    await click('tab-book');
    await page.waitForSelector('.reader .leaf');
  };
  const story = () => page.evaluate(() => ['inferno.book', 'inferno.save'].map(k => localStorage.getItem(k)));
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/?open');
  await book();
  const before = await story();
  await snap('chapters');
  assert.ok(await page.locator('.reader .leaf').evaluate(e => e.scrollWidth <= e.clientWidth + 1));
  await click('More verse');
  assert.ok(await page.locator('.reader .leaf').evaluate(e => e.scrollTop > 0));
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.reader .leaf').evaluate(e => e.scrollTop), 0);
  await click('Cantos');
  await click('canto-2');
  assert.match(await page.locator('.reader-count').innerText(), /^Page 10 of /);
  assert.ok(await page.locator('.leaf mark').innerText());
  await click('Bookmark');
  await snap('cantos');
  await click('Find');
  const input = page.locator('.reader textarea');
  await input.pressSequentially('all hope abandon');
  await click('line-3-9');
  assert.match(await page.locator('.leaf mark').innerText(), /All hope abandon/);
  await click('Deeds');
  assert.equal(await page.locator('.margin .hands li').count(), 9);
  await snap('find');
  await click('More margin');
  assert.ok(await page.locator('.reader .margin').evaluate(e => e.scrollTop > 0));
  await input.fill('3.136');
  assert.equal(await page.locator('.reader-link').count(), 0);
  await input.fill('1.2');
  await input.press('Enter');
  assert.match(await page.locator('.leaf mark').innerText(), /forest dark/);
  await click('Marks');
  await click('line-1-136');
  assert.match(await page.locator('.reader-count').innerText(), /^Page 10 of /);
  assert.deepEqual(await story(), before);
  console.log('Found written verses, checked all nine deeds and followed a bookmark');
  await page.reload();
  await book();
  assert.match(await page.locator('.reader-count').innerText(), /^Page 10 of /);
  assert.equal(await page.locator('[data-key="Bookmark"]').getAttribute('aria-pressed'), 'true');
  await click('Marks');
  await click('Bookmark');
  assert.equal(await page.locator('.reader-link').count(), 0);
  await click('First');
  assert.match(await page.locator('.reader-count').innerText(), /^Page 1 of /);
  await click('Latest');
  assert.match(await page.locator('.reader-count').innerText(), /^Page (\d+) of \1$/);
  await page.setViewportSize({ width: 390, height: 844 });
  await click('Chapters');
  await snap('narrow');
  await click('First');
  await click('More verse');
  assert.ok(await page.locator('.reader .leaf').evaluate(e => e.scrollTop > 0));
  assert.ok(await page.locator('.book .sheet').evaluate(s => s.scrollWidth <= s.clientWidth + 1));
  assert.deepEqual(await story(), before);
  assert.deepEqual(errors, []);
  console.log('Resumed after reload, removed a bookmark, jumped to both ends and kept the Journey intact');
} finally {
  await browser?.close();
  await server.close();
}
