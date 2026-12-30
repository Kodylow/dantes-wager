/** node tools/lab/skips.mjs [level...] [--scene id] [--port 5310]: plays every scene in a real browser and moves it on the way a player would. By key, click, tap and controller, each line at a press and each scene at once.
 *  Nothing is drawn, so it is quick. Exit code 1 if a scene has no prompt on the screen, or does not give way. */
import { openGame } from './page.mjs';
const argv = process.argv.slice(2), one = argv.indexOf('--scene'), only = one < 0 ? '' : argv.splice(one, 2)[1], flag = argv.indexOf('--port'), port = flag < 0 ? 5310 : +argv.splice(flag, 2)[1], ORDER = ['wood', 'gate', 'limbo', 'lust', 'gluttony', 'avarice', 'styx', 'heresy', 'violence', 'malebolge', 'cocytus', 'dis'];
const { page, load, close, errors } = await openGame({ port, width: 1280, touch: true }), DESK = { width: 1280, height: 720 }, PHONE = { width: 844, height: 390 }, desk = [page, DESK], hand = [page, PHONE]; let bad = 0, tried = 0;
const frames = (p, n, dt = 1 / 30) => p.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__g.frame(dt); }, [n, dt]);
const quiet = async p => { await p.waitForFunction(() => window.__g.sim && !window.__g.opening && !window.__g.stage.loading, null, { timeout: 90000 }); await p.evaluate(() => { const g = window.__g; g.r.setAnimationLoop(null); g.post.render = () => {}; g.pace.frame = () => false; g.paused = false; }); };
/** The last scene of a level ends the level, and so it is opened again. */
const begin = async (p, id) => { if (await p.evaluate(() => window.__g.sim.done)) { await load(id.split(/[.-]/)[0]); await quiet(p); await nopad(p); } await p.evaluate(id => { const g = window.__g; g.director.stop(); g.hud.closePick(); g.sim.cutscene = id; }, id); await frames(p, 13, 1 / 16); };
const state = p => p.evaluate(() => { const g = window.__g, on = document.querySelector('#ui > .skip.on'), W = innerWidth, H = innerHeight; return { scene: g.sim.cutscene, asking: g.hud.choosing, said: document.querySelector('#ui .sub .txt')?.textContent ?? '', prompts: [...on?.querySelectorAll('button') ?? []].filter(b => { const r = b.getBoundingClientRect(); return r.width > 30 && r.height > 25 && r.left >= 0 && r.top >= 0 && r.right <= W && r.bottom <= H && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') === b; }).map(b => b.textContent) }; });
const fail = (id, how, what) => { bad++; console.log(`  ${id}: ${how}: ${what}`); };
/** Over at last: nothing of it playing (the next may have begun), or a question put to the player, which he alone can answer. */
const over = (s, id) => s.scene !== id || s.asking;
const box = (p, sel) => p.evaluate(sel => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
const pad = (p, n) => p.evaluate(n => { window.__pad ??= { connected: true, timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.__pad]; window.__pad.buttons.forEach((b, i) => { b.pressed = i === n; b.value = +b.pressed; }); window.__pad.timestamp++; }, n);
const nopad = p => p.evaluate(() => { navigator.getGamepads = () => []; });

/** Each way to press once: it must bring the next line every time, and the end after the last. */
const LINES = {
  key: [...desk, async p => { await p.keyboard.press('Enter'); }], space: [...desk, async p => { await p.keyboard.press('Space'); }],
  click: [...desk, async p => { await p.mouse.click(500, 300); }], button: [...desk, async p => { const b = await box(p, '.skip .line'); await p.mouse.click(b.x, b.y); }],
  tap: [...hand, async p => { await p.touchscreen.tap(300, 200); }], 'tapped button': [...hand, async p => { const b = await box(p, '.skip .line'); await p.touchscreen.tap(b.x, b.y); }],
  controller: [...desk, async p => { await pad(p, 0); await frames(p, 1); await pad(p, -1); }],
};
const WHOLE = {
  'held key': [...desk, async p => { await p.keyboard.down('Enter'); await frames(p, 13, 1 / 16); await p.keyboard.up('Enter'); }],
  'held mouse': [...desk, async p => { await p.mouse.move(500, 300); await p.mouse.down(); await frames(p, 13, 1 / 16); await p.mouse.up(); }],
  'skip button': [...desk, async p => { const b = await box(p, '.skip .all'); await p.mouse.click(b.x, b.y); await frames(p, 1); }],
  'tapped skip': [...hand, async p => { const b = await box(p, '.skip .all'); await p.touchscreen.tap(b.x, b.y); await frames(p, 1); }],
  'held controller': [...desk, async p => { await pad(p, 1); await frames(p, 13, 1 / 16); await pad(p, -1); }],
};
for (const level of argv.length ? argv : ORDER) {
  if (!await load(level)) { console.log(level, errors); process.exit(1); } await quiet(page);
  const ids = await page.evaluate(async ([l, only]) => { const { SCENES } = await import('/src/story/index.ts'); return Object.values(SCENES).filter(s => !s.talk && (!only || s.id === only) && s.id.split(/[.-]/)[0] === l).map(s => ({ id: s.id, lines: s.shots.filter(x => x.line && !x.on).length })); }, [level, only]); console.log(`${level}: ${ids.length} scenes`);
  for (const { id, lines } of ids) {
    tried++;
    for (const [how, [p, size, press]] of Object.entries(LINES)) {
      await p.setViewportSize(size); await nopad(p); await begin(p, id); let s = await state(p), n = 0; const seen = []; if (over(s, id)) { fail(id, how, 'it was over before anything was pressed'); continue; } if (s.prompts.length !== 2) { fail(id, how, `prompts on the screen: ${s.prompts.join(', ') || 'none'}`); continue; }
      for (; n < lines + 2 && !over(s, id); n++) { seen.push(s.said.slice(0, 24)); await press(p); await frames(p, 2); s = await state(p); if (!over(s, id)) { await frames(p, 3, 1 / 16); s = await state(p); } } if (!over(s, id)) fail(id, how, `still going after ${n} presses for ${lines} lines: ${seen.join(' | ')}`);
    }
    for (const [how, [p, size, press]] of Object.entries(WHOLE)) { await p.setViewportSize(size); await nopad(p); await begin(p, id); await press(p); const s = await state(p); if (!over(s, id)) fail(id, how, 'did not skip it'); }
  }
}
console.log(`${tried} scenes, ${bad} faults${errors.length ? `; ${errors.join('; ')}` : ''}`); await close(); process.exit(bad ? 1 : 0);
