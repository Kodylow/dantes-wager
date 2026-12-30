/** node tools/gpu/press.mjs <out> level:scene:shot[:share] ...: what pressing the pictures on the card (src/render/press.ts) saves and what it costs the eye.
 *  Every shot is drawn with whole pictures, with whole ones again (what two drawings of the same differ by anyway) and with pressed ones. Says the memory and the loading time of each.
 *  Needs a real card: INFERNO_CARD=1, on a Mac or through tools/card/run.sh. `level:near:0` (1, 2) is Dante's breast (his blade, his face) at arm's length, where he stands at the start. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame } from '../lab/page.mjs';
const [out = 'shots/press', ...asked] = process.argv.slice(2), was = process.env.INFERNO_ADDRESS ?? '', by = new Map(); mkdirSync(out, { recursive: true });
for (const a of asked) { const [level, scene, shot, share] = a.split(':'); by.set(level, [...by.get(level) ?? [], [scene, +shot, +(share ?? 0.5)]]); }
const { page, errors, load, close } = await openGame({ port: 5394, width: 1920, webgpu: true }); page.setDefaultTimeout(400000); let bad = 0;
await page.addInitScript(() => { const D = GPUDevice.prototype, make = D.createTexture, T = GPUTexture.prototype, end = T.destroy, held = new Map(); window.__held = { now: 0, most: 0 };
  const size = t => { let n = 0; const f = t.format, bits = /^bc7/.test(f) ? 8 : /32float/.test(f) ? (/rgba/.test(f) ? 128 : /rg/.test(f) ? 64 : 32) : /16float/.test(f) ? (/rgba/.test(f) ? 64 : /rg32/.test(f) ? 32 : 32) : /^r8/.test(f) ? 8 : 32; for (let i = 0; i < t.mipLevelCount; i++) n += Math.max(1, t.width >> i) * Math.max(1, t.height >> i) * t.depthOrArrayLayers * t.sampleCount * bits / 8; return n / 1e6; };
  D.createTexture = function (d) { const t = make.call(this, d), n = size(t), h = window.__held; held.set(t, n); h.now += n; h.most = Math.max(h.most, h.now); return t; };
  T.destroy = function () { window.__held.now -= held.get(this) ?? 0; held.delete(this); return end.call(this); }; });
for (const [level, shots] of by) {
  const pics = {}; for (const way of ['whole', 'again', 'pressed']) {
    process.env.INFERNO_ADDRESS = was + (way === 'pressed' ? '' : '&without=press'); const t = Date.now(); if (!await load(level)) { bad++; console.log(level, 'did not start', errors.splice(0).join('\n')); continue; }
    await page.waitForFunction(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); return !g.stage.loading; }, null, { polling: 300 }); await page.evaluate(() => window.__g.r.backend.device.queue.onSubmittedWorkDone()); const secs = (Date.now() - t) / 1e3;
    pics[way] = []; for (const [scene, i, u] of shots) pics[way].push(await page.evaluate(async ([id, i, u]) => { const g = window.__g; g.paused = false;
      if (id !== 'near') { window.__near = null; g.showShot(id, i, u); }
      else { // Dante himself, at arm's length: 0 his breast, 1 the hand and the blade, 2 his face.
        while (g.sim.cutscene) g.sim.endCutscene(); if (!window.__near) { const R = g.rail, follow = R.follow; window.__nearFollow = R.follow = function (...q) { follow.apply(this, q); if (!window.__near) return; const P = g.sim.player.p; let best = null, far = 9; g.stage.scene.traverse(o => { if (o.name !== window.__near.bone) return; o.updateWorldMatrix(true, false); const m = o.matrixWorld.elements, d = Math.hypot(m[12] - P.x, m[13] - P.y - 1, m[14] - P.z); if (d < far) { far = d; best = m; } }); if (!best) return; const C = R.cam, [f, r, y] = window.__near.off, Y = g.sim.player.yaw; C.fov = 40; C.position.set(best[12] - Math.sin(Y) * f + Math.cos(Y) * r, best[13] + y, best[14] - Math.cos(Y) * f - Math.sin(Y) * r); C.lookAt(best[12], best[13] + window.__near.up, best[14]); C.updateProjectionMatrix(); }; }
        window.__near = [{ bone: 'Chest', off: [0.95, 0.25, 0.15], up: 0.05 }, { bone: 'RightGrip', off: [0.75, 0.6, 0.25], up: -0.15 }, { bone: 'Head', off: [0.55, 0.15, 0.08], up: 0.08 }][i]; } for (let k = 0; k < 12; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } g.frame(0); return g.r.domElement.toDataURL('image/png'); }, [scene, i, u]));
    const h = await page.evaluate(() => window.__held), e = [...new Set(errors.splice(0))]; if (e.length) { bad++; console.log(e.slice(0, 4).join('\n').slice(0, 1500)); }
    console.log(`${level} ${way}: ${h.now.toFixed(0)} MB of pictures, ${h.most.toFixed(0)} at most; there in ${secs.toFixed(1)} s`);
  }
  for (const [k, [scene, i]] of shots.entries()) { if (!pics.pressed || !pics.again) continue;
    const d = await page.evaluate(async urls => { const get = async u => { const b = await createImageBitmap(await (await fetch(u)).blob()), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d'); x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height).data; }, [a, b, c] = await Promise.all(urls.map(get)), off = (x, y) => { let s = 0, far = 0; for (let j = 0; j < x.length; j += 4) { const m = Math.max(Math.abs(x[j] - y[j]), Math.abs(x[j + 1] - y[j + 1]), Math.abs(x[j + 2] - y[j + 2])); s += m; if (m > 12) far++; } return [(s / (x.length / 4)).toFixed(2), (far / (x.length / 4) * 100).toFixed(2)]; }; return { again: off(a, b), pressed: off(a, c) }; }, ['whole', 'again', 'pressed'].map(w => pics[w][k]));
    for (const w of ['whole', 'pressed']) writeFileSync(`${out}/${scene}-${i}-${w}.png`, Buffer.from(pics[w][k].split(',')[1], 'base64'));
    console.log(`${scene} ${i}: differs from whole by ${d.pressed[0]} of 255 at the middle, ${d.pressed[1]}% of points by over 12; whole drawn twice: ${d.again[0]}, ${d.again[1]}%`); }
}
await close(); process.exit(bad ? 1 : 0);
