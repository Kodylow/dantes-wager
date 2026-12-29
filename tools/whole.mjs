/** node tools/whole.mjs <level> [--mode dry|words|sound|film] [--from 0] [--to <frame>] [--fps 60] [--w 1600] [--quality high] [--seed 1] [--warm 150: frames drawn before the first one kept] [--answer scene:option,...] [--port 5481] [--out shots/whole/wood]
 *  Films a whole level as it is played, from its first second to its last: the bot plays, and the cutscenes run where they come, begun once and never cut short.
 *  Every part begins by playing the level from the start undrawn, so parts filmed on different machines join without a seam. `--from` and `--to` count frames of the whole film.
 *    dry    finds out how long the film is and what is on at each moment: <out>.json
 *    words  the captions, names and titles as the game writes them, as clear pictures with their times: <out>.words/   (the marks and bars of play are left out)
 *    sound  the whole sound, voices, music and blows: <out>.wav
 *    film   frames [from, to) of the picture: <out>.<from>.mp4
 *  tools/whole.join.mjs puts them together. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { dirname } from 'node:path'; import { spawn } from 'node:child_process'; import { openGame } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, level = a[0], mode = opt('mode', 'film'), out = opt('out', `shots/whole/${level}`), fps = +opt('fps', 60), from = +opt('from', 0), to = +opt('to', 1e9); mkdirSync(dirname(out), { recursive: true });
const { page, errors, load, close } = await openGame({ port: +opt('port', 5481), width: +opt('w', 1600) });
page.on('console', m => { if (m.text().startsWith('whole:')) console.log(m.text()); });
// Everything left to chance falls the same way in every part.
await page.addInitScript(() => { let s = 7; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; localStorage.clear(); });
if (!await load(level)) { console.error(errors); await close(); process.exit(1); }
await page.evaluate(async ({ fps, seed, answers, quality, draws }) => {
  const g = window.__g, { Bot, EXPERT } = await import('/src/bot/bot.ts'), s = g.sim, frame = g.frame.bind(g), render = g.post.render, W = window.__w = { n: 0, over: 0, log: [], scene: '' };
  g.paused = true; await g.legion?.coming; for (let n = 0; g.stage.loading && n < 600; n++) await new Promise(r => setTimeout(r, 50));
  if (quality) g.post.setQuality(quality); g.frame = () => {}; g.load = async () => {}; const bot = new Bot(s, EXPERT, seed); bot.lies = []; g.bot = bot; g.meets.on = true; g.hud.wantCard = true;
  // The clock of wind, water and cloth goes with the film and not with the machine.
  let clock = performance.now(); performance.now = () => clock; const nodes = g.r._nodes?.nodeFrame, dt = 1 / fps; let asked = null; const choose = g.hud.choose.bind(g.hud);
  g.hud.choose = (c, done) => { choose(c, done); asked = { id: s.cutscene, at: W.n }; };
  const R = g.r, busy = ['render', 'renderAsync', 'compute', 'computeAsync', 'clear', 'copyTextureToTexture', 'copyFramebufferToTexture'].filter(k => R[k]), was = Object.fromEntries(busy.map(k => [k, R[k]]));
  const idle = on => { for (const k of busy) R[k] = on ? () => {} : was[k]; }; // nobody is looking: the card rests, once it has had each effect's first frame
  W.step = draw => {
    idle(!draw && (!draws || W.n > 3));
    if (W.over > 1.8 * fps) return null; clock += dt * 1000; g.post.render = draw ? render : () => {}; if (draw) nodes?.update();
    if (asked) { const i = Math.max(0, SCENE(asked.id).choice.options.findIndex(o => o.id === answers[asked.id])), b = document.querySelectorAll('.pick .answers button')[i], t = (W.n - asked.at) / fps; if (t > 3.2) b?.focus(); if (t > 4.4) { asked = null; b?.click(); } }
    g.paused = false; if (!s.done) frame(dt); else { W.over++; g.audio.update(s, dt); } if (!s.cutscene && !s.done) { const m = g.meets.look(); if (m) s.cutscene = m.id; } g.paused = true; g.post.render = render;
    const id = s.done ? 'end' : g.director.scene?.id ?? ''; if (id !== W.scene) { W.scene = id; W.log.push([W.n, id, s.tick, +s.time.toFixed(2), bot.i, s.deaths]); } W.n++; return s.tick;
  };
  const { SCENES } = await import('/src/story/index.ts'); const SCENE = id => SCENES[id];
  W.pic = () => { const c = g.r.domElement, v = +(c.style.opacity || 1) * (W.over ? Math.max(0, 1 - W.over / (1.2 * fps)) : 1); if (v >= 1) return c.toDataURL('image/jpeg', 0.93); const b = W.b ??= document.createElement('canvas'); b.width = c.width; b.height = c.height; const x = b.getContext('2d', { alpha: false }); x.globalAlpha = v; x.drawImage(c, 0, 0); return b.toDataURL('image/jpeg', 0.93); };
}, { fps, seed: +opt('seed', 1), quality: opt('quality', ''), draws: mode === 'film', answers: Object.fromEntries(opt('answer', 'wood.refusal:afraid').split(',').map(x => x.split(':'))) });
const t0 = Date.now(), spent = () => ((Date.now() - t0) / 1000).toFixed(0);
if (mode === 'dry' || mode === 'film') {
  const skip = mode === 'dry' ? to : Math.max(0, from - +opt('warm', 150)), ticks = [];
  for (let i = 0; i < skip;) { const got = await page.evaluate(n => { const o = []; for (let k = 0; k < n; k++) { const t = window.__w.step(false); if (t === null) return { o, end: true }; o.push(t); } return { o }; }, Math.min(60, skip - i)); ticks.push(...got.o); i += 60; if (i % 12000 === 0) console.log(`${i} frames played, ${spent()} s`); if (got.end) break; }
  if (mode === 'film') {
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-crf', '16', `${out}.${String(from).padStart(6, '0')}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] }); let shown = 0;
    for (let i = skip; i < to; i++) { const got = await page.evaluate(keep => { const t = window.__w.step(true); return t === null ? null : [t, keep ? window.__w.pic() : '']; }, i >= from); if (!got) break; ticks.push(got[0]); if (i < from) continue; if (!ff.stdin.write(Buffer.from(got[1].split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); if (++shown % 300 === 0) console.log(`${shown} drawn, ${spent()} s`); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  const log = await page.evaluate(() => window.__w.log); for (const l of log) console.log((l[0] / fps).toFixed(1).padStart(7), l[1] || '(play)', ...l.slice(2)); writeFileSync(mode === 'dry' ? `${out}.json` : `${out}.${String(from).padStart(6, '0')}.json`, JSON.stringify({ level, fps, from: mode === 'dry' ? 0 : from, frames: ticks.length, log, ticks }));
}
if (mode === 'words') {
  const dir = `${out}.words`; mkdirSync(dir, { recursive: true });
  await page.addStyleTag({ content: 'html,body{background:transparent!important}#view{visibility:hidden!important}*,*::before,*::after{transition:none!important;animation:none!important}#ui>*{visibility:hidden!important}#ui>:is(.bars,.sub,.pick.on,.meet.on,.card,.obj){visibility:visible!important}.skip{display:none!important}' });
  const look = () => page.evaluate(n => { const q = c => document.querySelector('#ui>.' + c), on = e => e && e.classList.contains('on') ? e.innerHTML : '', key = () => { const k = document.querySelector('.pick.on button:focus'); return [document.getElementById('ui').classList.contains('scene'), q('sub').className + q('sub').innerHTML, on(q('pick')) && (k?.textContent ?? '-'), on(q('meet')), on(q('card')), on(q('obj'))].join('|'); }; for (let k = 0; k < n; k++) { if (window.__w.step(false) === null) return null; const now = key(); if (now !== window.__was) { window.__was = now; return { n: window.__w.n - 1, now }; } } return {}; }, 300);
  const list = []; for (let got; (got = await look()) && !(got.n >= to);) if (got.n !== undefined) { const file = `${String(got.n).padStart(6, '0')}.png`; await page.screenshot({ path: `${dir}/${file}`, omitBackground: true, animations: 'disabled' }); list.push({ at: got.n, file }); if (list.length % 25 === 0) console.log(`${list.length} captions, frame ${got.n}, ${spent()} s`); }
  writeFileSync(`${dir}/list.json`, JSON.stringify({ fps, frames: await page.evaluate(() => window.__w.n), list }));
}
if (mode === 'sound') {
  const frames = to; if (frames > 1e8) throw new Error('--to: how many frames, from the dry run'); const got = await page.evaluate(async ({ frames, fps, every }) => {
    const g = window.__g, SR = 48000, c = new OfflineAudioContext(2, Math.ceil(frames / fps * SR), SR), au = g.audio, W = window.__w, now = performance.now; au.level(g.id); au.start(c); au.update(g.sim, 1 / 60); await au.k.music.ready; await au.bank.record(c); await new Promise(r => setTimeout(r, 6000));
    let failed = 0; for (let i = 0; i < frames; i += every) void c.suspend(i / fps).then(async () => { for (let k = 0; k < every; k++) W.step(false); await new Promise(r => setTimeout(r)); if (i % 3600 === 0) console.log(`whole: ${i} frames heard`); }).catch(e => { if (failed++ < 5) console.error(String(e?.stack ?? e)); }).then(() => c.resume());
    const b = await c.startRendering(), { measure } = await import('/src/audio/score/check.dev.ts'), m = measure(b, 0), L = b.getChannelData(0), R = b.getChannelData(1); window.__pcm = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { window.__pcm[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; window.__pcm[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; } return { bytes: window.__pcm.byteLength, lufs: m.lufs, peak: m.peak, played: W.n, log: W.log };
  }, { frames, fps, every: 2 });
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + got.bytes, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(got.bytes, 40); const parts = [h], size = 3 << 22;
  for (let i = 0; i < got.bytes; i += size) parts.push(Buffer.from(await page.evaluate(([i, n]) => { const u = new Uint8Array(window.__pcm.buffer, i, Math.min(n, window.__pcm.byteLength - i)); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode.apply(null, u.subarray(k, k + 32768)); return btoa(s); }, [i, size]), 'base64'));
  writeFileSync(`${out}.wav`, Buffer.concat(parts)); writeFileSync(`${out}.sound.json`, JSON.stringify(got)); console.log(`${out}.wav: ${got.lufs.toFixed(1)} LUFS, peak ${got.peak.toFixed(1)}, ${got.played} frames`);
}
console.log(`${mode} done in ${spent()} s`); await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n').slice(0, 4000)); process.exit(1); }
